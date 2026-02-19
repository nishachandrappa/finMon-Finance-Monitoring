const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'UserId',
    required: true
  },
  accountId: {
    type: String,
    required: true
  },
  transactionId: {
    type: String,
    required: true,
    unique: true
  },
  amount: {
    type: Number,
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  name: {
    type: String,
    required: true
  },
  merchantName: {
    type: String,
    default: null
  },
  category: [{
    type: String
  }],
  subcategory: [{
    type: String
  }],
  mlCategory: {
    type: String,
    enum: ['food', 'groceries', 'shopping', 'travel', 'entertainment', 'utilities', 'healthcare', 'gas', 'financial', 'other'],
    default: 'other'
  },
  type: {
    type: String,
    enum: ['digital', 'place', 'special', 'unresolved', 'debit', 'credit'],
    default: 'unresolved'
  },
  pending: {
    type: Boolean,
    default: false
  },
  accountOwner: {
    type: String,
    default: null
  },
  paymentData: {
    type: {
      type: String,
      enum: ['bill_payment', 'transfer', 'p2p_payment', 'savings_contribution', 'balance_initialization']
    },
    recipient: String,
    recipientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    senderUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    fromAccount: String,
    toAccount: String,
    recurring: {
      type: Boolean,
      default: false
    }
  }
}, {
  timestamps: true
});

// Index for efficient queries
transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ transactionId: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
