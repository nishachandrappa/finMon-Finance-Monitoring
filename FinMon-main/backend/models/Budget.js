const mongoose = require('mongoose');

const budgetSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  category: {
    type: String,
    required: true,
    enum: ['food', 'travel', 'medical', 'shopping', 'bills', 'groceries', 'entertainment', 'gas', 'utilities', 'overall', 'other']
  },
  limit: {
    type: Number,
    required: true,
    min: 0
  },
  allocatedAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  period: {
    type: String,
    required: true,
    enum: ['weekly', 'monthly'],
    default: 'monthly'
  },
  notifyThreshold: {
    type: Number,
    required: true,
    default: 80, // Notify when 80% of budget is used
    min: 0,
    max: 100
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Ensure one budget per category per user
budgetSchema.index({ userId: 1, category: 1 }, { unique: true });

budgetSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Budget', budgetSchema);
