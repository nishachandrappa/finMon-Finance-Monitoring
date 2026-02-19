const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  paymentId: {
    type: String,
    required: true,
    unique: true
  },
  type: {
    type: String,
    enum: ['bill_payment', 'transfer', 'p2p_payment', 'savings_contribution', 'loan_payment'],
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0.01
  },
  recipient: {
    name: {
      type: String,
      required: true
    },
    accountNumber: String,
    email: String,
    phone: String,
    address: String
  },
  fromAccount: {
    accountId: String,
    accountName: String,
    accountType: String
  },
  toAccount: {
    accountId: String,
    accountName: String,
    accountType: String
  },
  description: String,
  category: {
    type: String,
    enum: ['utilities', 'rent', 'mortgage', 'credit_card', 'loan', 'insurance', 'subscription', 'transfer', 'other'],
    default: 'other'
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed', 'cancelled'],
    default: 'pending'
  },
  scheduledDate: {
    type: Date,
    default: Date.now
  },
  processedDate: Date,
  recurring: {
    enabled: {
      type: Boolean,
      default: false
    },
    frequency: {
      type: String,
      enum: ['weekly', 'bi-weekly', 'monthly', 'quarterly', 'yearly']
    },
    nextPaymentDate: Date,
    endDate: Date
  },
  fees: {
    processingFee: {
      type: Number,
      default: 0
    },
    expediteFee: {
      type: Number,
      default: 0
    }
  },
  metadata: {
    confirmationCode: String,
    referenceNumber: String,
    memo: String,
    tags: [String]
  }
}, {
  timestamps: true
});

// Indexes for efficient queries
paymentSchema.index({ userId: 1, scheduledDate: -1 });
paymentSchema.index({ paymentId: 1 });
paymentSchema.index({ status: 1 });
paymentSchema.index({ 'recurring.enabled': 1, 'recurring.nextPaymentDate': 1 });

module.exports = mongoose.model('Payment', paymentSchema);
