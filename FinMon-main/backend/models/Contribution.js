const mongoose = require('mongoose');

const contributionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  savingsGoalId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SavingsGoal',
    required: true,
    index: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  type: {
    type: String,
    enum: ['manual', 'automatic', 'plaid_detected'],
    default: 'manual'
  },
  source: {
    type: String,
    enum: ['cash', 'transfer', 'direct_deposit', 'investment_return', 'other'],
    default: 'transfer'
  },
  description: {
    type: String,
    trim: true,
    maxlength: 200
  },
  contributionDate: {
    type: Date,
    default: Date.now,
    required: true
  },
  // For Plaid-detected contributions
  transactionId: {
    type: String,
    sparse: true
  },
  plaidAccountId: {
    type: String,
    sparse: true
  },
  // For automatic contributions
  isRecurring: {
    type: Boolean,
    default: false
  },
  recurringFrequency: {
    type: String,
    enum: ['weekly', 'biweekly', 'monthly'],
    sparse: true
  },
  nextScheduledDate: {
    type: Date,
    sparse: true
  },
  // Metadata
  isVerified: {
    type: Boolean,
    default: true
  },
  notes: {
    type: String,
    trim: true,
    maxlength: 500
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
contributionSchema.index({ userId: 1, contributionDate: -1 });
contributionSchema.index({ savingsGoalId: 1, contributionDate: -1 });
contributionSchema.index({ userId: 1, savingsGoalId: 1 });
contributionSchema.index({ transactionId: 1 }, { sparse: true });

// Static method to calculate total contributions for a goal
contributionSchema.statics.getTotalForGoal = async function(savingsGoalId) {
  const result = await this.aggregate([
    { $match: { savingsGoalId: new mongoose.Types.ObjectId(savingsGoalId), isVerified: true } },
    { $group: { _id: null, total: { $sum: '$amount' } } }
  ]);
  
  return result.length > 0 ? result[0].total : 0;
};

// Static method to get contribution statistics for a user
contributionSchema.statics.getUserStats = async function(userId, startDate, endDate) {
  const matchConditions = { 
    userId: new mongoose.Types.ObjectId(userId), 
    isVerified: true 
  };
  
  if (startDate && endDate) {
    matchConditions.contributionDate = {
      $gte: new Date(startDate),
      $lte: new Date(endDate)
    };
  }
  
  const stats = await this.aggregate([
    { $match: matchConditions },
    {
      $group: {
        _id: null,
        totalContributions: { $sum: '$amount' },
        contributionCount: { $sum: 1 },
        averageContribution: { $avg: '$amount' },
        lastContribution: { $max: '$contributionDate' }
      }
    }
  ]);
  
  return stats.length > 0 ? stats[0] : {
    totalContributions: 0,
    contributionCount: 0,
    averageContribution: 0,
    lastContribution: null
  };
};

// Static method to get monthly contribution averages
contributionSchema.statics.getMonthlyAverages = async function(userId, months = 6) {
  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - months);
  
  const monthlyStats = await this.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        contributionDate: { $gte: startDate },
        isVerified: true
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$contributionDate' },
          month: { $month: '$contributionDate' }
        },
        monthlyTotal: { $sum: '$amount' },
        contributionCount: { $sum: 1 }
      }
    },
    {
      $group: {
        _id: null,
        averageMonthly: { $avg: '$monthlyTotal' },
        months: { $push: { month: '$_id', total: '$monthlyTotal' } }
      }
    }
  ]);
  
  return monthlyStats.length > 0 ? monthlyStats[0] : {
    averageMonthly: 0,
    months: []
  };
};

// Method to schedule next contribution for recurring contributions
contributionSchema.methods.scheduleNext = function() {
  if (!this.isRecurring || !this.recurringFrequency) return;
  
  const nextDate = new Date(this.contributionDate);
  
  switch (this.recurringFrequency) {
    case 'weekly':
      nextDate.setDate(nextDate.getDate() + 7);
      break;
    case 'biweekly':
      nextDate.setDate(nextDate.getDate() + 14);
      break;
    case 'monthly':
      nextDate.setMonth(nextDate.getMonth() + 1);
      break;
  }
  
  this.nextScheduledDate = nextDate;
};

// Pre-save middleware
contributionSchema.pre('save', function(next) {
  // Schedule next contribution if recurring
  if (this.isRecurring && this.isNew) {
    this.scheduleNext();
  }
  
  next();
});

// Post-save middleware to update savings goal
contributionSchema.post('save', async function(doc) {
  try {
    const SavingsGoal = mongoose.model('SavingsGoal');
    const goal = await SavingsGoal.findById(doc.savingsGoalId);
    
    if (goal) {
      // Recalculate current amount
      const totalContributions = await this.constructor.getTotalForGoal(doc.savingsGoalId);
      goal.currentAmount = totalContributions;
      goal.lastContributionDate = doc.contributionDate;
      
      // Update projected completion date
      const monthlyStats = await this.constructor.getMonthlyAverages(doc.userId, 3);
      goal.updateProjectedCompletion(monthlyStats.averageMonthly);
      
      await goal.save();
    }
  } catch (error) {
    console.error('Error updating savings goal after contribution:', error);
  }
});

module.exports = mongoose.model('Contribution', contributionSchema);
