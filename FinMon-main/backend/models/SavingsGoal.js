const mongoose = require('mongoose');

const savingsGoalSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500
  },
  targetAmount: {
    type: Number,
    required: true,
    min: 0
  },
  currentAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  targetDate: {
    type: Date,
    required: true
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  category: {
    type: String,
    enum: ['emergency', 'vacation', 'house', 'car', 'education', 'retirement', 'other'],
    default: 'other'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isCompleted: {
    type: Boolean,
    default: false
  },
  completedAt: {
    type: Date
  },
  autoContributionEnabled: {
    type: Boolean,
    default: false
  },
  autoContributionAmount: {
    type: Number,
    min: 0
  },
  autoContributionFrequency: {
    type: String,
    enum: ['weekly', 'biweekly', 'monthly'],
    default: 'monthly'
  },
  lastContributionDate: {
    type: Date
  },
  projectedCompletionDate: {
    type: Date
  },
  monthlyRecommendation: {
    type: Number,
    min: 0
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
savingsGoalSchema.index({ userId: 1, isActive: 1 });
savingsGoalSchema.index({ userId: 1, targetDate: 1 });
savingsGoalSchema.index({ userId: 1, priority: 1 });

// Virtual for progress percentage
savingsGoalSchema.virtual('progressPercentage').get(function() {
  if (this.targetAmount === 0) return 0;
  return Math.min(Math.round((this.currentAmount / this.targetAmount) * 100), 100);
});

// Virtual for remaining amount
savingsGoalSchema.virtual('remainingAmount').get(function() {
  return Math.max(this.targetAmount - this.currentAmount, 0);
});

// Virtual for days remaining
savingsGoalSchema.virtual('daysRemaining').get(function() {
  const now = new Date();
  const target = new Date(this.targetDate);
  const diffTime = target - now;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for status
savingsGoalSchema.virtual('status').get(function() {
  if (this.isCompleted) return 'completed';
  
  const daysRemaining = this.daysRemaining;
  const progressPercentage = this.progressPercentage;
  
  if (daysRemaining < 0) return 'overdue';
  if (progressPercentage >= 100) return 'achieved';
  if (daysRemaining <= 30 && progressPercentage < 80) return 'behind';
  if (progressPercentage >= 80) return 'on_track';
  return 'active';
});

// Method to calculate monthly savings needed
savingsGoalSchema.methods.calculateMonthlySavingsNeeded = function() {
  const remainingAmount = this.remainingAmount;
  const daysRemaining = this.daysRemaining;
  
  if (daysRemaining <= 0 || remainingAmount <= 0) return 0;
  
  const monthsRemaining = Math.max(daysRemaining / 30, 1);
  return Math.ceil(remainingAmount / monthsRemaining);
};

// Method to update projected completion date
savingsGoalSchema.methods.updateProjectedCompletion = function(averageMonthlyContribution) {
  if (averageMonthlyContribution <= 0 || this.remainingAmount <= 0) {
    this.projectedCompletionDate = null;
    return;
  }
  
  const monthsNeeded = Math.ceil(this.remainingAmount / averageMonthlyContribution);
  const projectedDate = new Date();
  projectedDate.setMonth(projectedDate.getMonth() + monthsNeeded);
  
  this.projectedCompletionDate = projectedDate;
};

// Pre-save middleware to update calculations
savingsGoalSchema.pre('save', function(next) {
  // Update completion status
  if (this.currentAmount >= this.targetAmount && !this.isCompleted) {
    this.isCompleted = true;
    this.completedAt = new Date();
  }
  
  // Calculate monthly recommendation
  this.monthlyRecommendation = this.calculateMonthlySavingsNeeded();
  
  next();
});

// Ensure virtuals are included in JSON output
savingsGoalSchema.set('toJSON', { virtuals: true });
savingsGoalSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('SavingsGoal', savingsGoalSchema);
