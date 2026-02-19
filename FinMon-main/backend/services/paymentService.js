const Payment = require('../models/Payment');
const Transaction = require('../models/Transaction');
const User = require('../models/User');

class PaymentService {
  constructor() {
    this.supportedPaymentTypes = ['bill_payment', 'transfer', 'p2p_payment', 'savings_contribution', 'loan_payment'];
  }

  // Generate unique payment ID
  generatePaymentId() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    return `PAY_${timestamp}_${random}`;
  }

  // Create a new payment
  async createPayment(userId, paymentData) {
    const {
      type,
      amount,
      recipient,
      description,
      category,
      fromAccount,
      toAccount,
      scheduledDate,
      recurring
    } = paymentData;

    // Validation
    if (!this.supportedPaymentTypes.includes(type)) {
      throw new Error('Invalid payment type');
    }

    if (amount <= 0) {
      throw new Error('Amount must be greater than 0');
    }

    if (!recipient || !recipient.name) {
      throw new Error('Recipient name is required');
    }

    const paymentId = this.generatePaymentId();

    const payment = new Payment({
      userId,
      paymentId,
      type,
      amount: parseFloat(amount),
      recipient: {
        name: recipient.name || recipient,
        accountNumber: recipient.accountNumber,
        email: recipient.email,
        phone: recipient.phone,
        address: recipient.address
      },
      fromAccount: fromAccount ? {
        accountId: fromAccount.accountId || fromAccount,
        accountName: fromAccount.accountName,
        accountType: fromAccount.accountType
      } : null,
      toAccount: toAccount ? {
        accountId: toAccount.accountId || toAccount,
        accountName: toAccount.accountName,
        accountType: toAccount.accountType
      } : null,
      description: description || `Payment to ${recipient.name || recipient}`,
      category: category || this.categorizePayment(type, recipient.name || recipient),
      scheduledDate: scheduledDate ? new Date(scheduledDate) : new Date(),
      recurring: recurring ? {
        enabled: true,
        frequency: recurring.frequency || 'monthly',
        nextPaymentDate: this.calculateNextPaymentDate(scheduledDate, recurring.frequency),
        endDate: recurring.endDate ? new Date(recurring.endDate) : null
      } : { enabled: false },
      metadata: {
        confirmationCode: this.generateConfirmationCode(),
        referenceNumber: paymentId
      }
    });

    await payment.save();

    // Create corresponding transaction
    await this.createPaymentTransaction(payment);

    return payment;
  }

  // Process payment (simulate payment processing)
  async processPayment(paymentId) {
    const payment = await Payment.findOne({ paymentId });
    
    if (!payment) {
      throw new Error('Payment not found');
    }

    if (payment.status !== 'pending') {
      throw new Error('Payment cannot be processed');
    }

    // Simulate processing delay
    payment.status = 'processing';
    await payment.save();

    // Simulate payment completion after delay
    setTimeout(async () => {
      try {
        payment.status = 'completed';
        payment.processedDate = new Date();
        await payment.save();

        // Schedule next payment if recurring
        if (payment.recurring.enabled) {
          await this.scheduleNextRecurringPayment(payment);
        }
      } catch (error) {
        console.error('Error completing payment:', error);
        payment.status = 'failed';
        await payment.save();
      }
    }, 2000);

    return payment;
  }

  // Create transaction record for payment
  async createPaymentTransaction(payment) {
    const transaction = new Transaction({
      userId: payment.userId,
      accountId: payment.fromAccount?.accountId || 'manual_payment',
      transactionId: `txn_${payment.paymentId}`,
      amount: -Math.abs(payment.amount), // Negative for outgoing payment
      date: payment.scheduledDate,
      name: payment.description,
      merchantName: payment.recipient.name,
      category: [payment.category, payment.type],
      subcategory: [payment.type],
      mlCategory: this.getMLCategory(payment.category),
      type: 'debit',
      pending: payment.status === 'pending',
      paymentData: {
        type: payment.type,
        recipient: payment.recipient.name,
        fromAccount: payment.fromAccount?.accountId,
        toAccount: payment.toAccount?.accountId,
        recurring: payment.recurring.enabled
      }
    });

    await transaction.save();
    return transaction;
  }

  // Get payment history
  async getPaymentHistory(userId, options = {}) {
    const {
      page = 1,
      limit = 20,
      type,
      status,
      startDate,
      endDate,
      recipient
    } = options;

    const skip = (page - 1) * limit;
    let query = { userId };

    if (type) query.type = type;
    if (status) query.status = status;
    if (recipient) query['recipient.name'] = { $regex: recipient, $options: 'i' };
    
    if (startDate || endDate) {
      query.scheduledDate = {};
      if (startDate) query.scheduledDate.$gte = new Date(startDate);
      if (endDate) query.scheduledDate.$lte = new Date(endDate);
    }

    const payments = await Payment.find(query)
      .sort({ scheduledDate: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Payment.countDocuments(query);

    return {
      payments,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  // Get upcoming payments
  async getUpcomingPayments(userId, days = 30) {
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);

    return await Payment.find({
      userId,
      status: 'pending',
      scheduledDate: {
        $gte: new Date(),
        $lte: endDate
      }
    }).sort({ scheduledDate: 1 });
  }

  // Get recurring payments
  async getRecurringPayments(userId) {
    return await Payment.find({
      userId,
      'recurring.enabled': true,
      status: { $ne: 'cancelled' }
    }).sort({ 'recurring.nextPaymentDate': 1 });
  }

  // Cancel payment
  async cancelPayment(paymentId) {
    const payment = await Payment.findOne({ paymentId });
    
    if (!payment) {
      throw new Error('Payment not found');
    }

    if (payment.status === 'completed') {
      throw new Error('Cannot cancel completed payment');
    }

    payment.status = 'cancelled';
    await payment.save();

    return payment;
  }

  // Schedule next recurring payment
  async scheduleNextRecurringPayment(payment) {
    if (!payment.recurring.enabled) return;

    const nextDate = this.calculateNextPaymentDate(
      payment.scheduledDate, 
      payment.recurring.frequency
    );

    // Check if we should create the next payment
    if (payment.recurring.endDate && nextDate > payment.recurring.endDate) {
      return; // Recurring series has ended
    }

    const nextPayment = new Payment({
      ...payment.toObject(),
      _id: undefined,
      paymentId: this.generatePaymentId(),
      scheduledDate: nextDate,
      status: 'pending',
      processedDate: undefined,
      createdAt: undefined,
      updatedAt: undefined,
      metadata: {
        ...payment.metadata,
        confirmationCode: this.generateConfirmationCode(),
        referenceNumber: this.generatePaymentId()
      }
    });

    await nextPayment.save();
    return nextPayment;
  }

  // Helper methods
  categorizePayment(type, recipientName) {
    const recipient = recipientName.toLowerCase();
    
    if (type === 'bill_payment') {
      if (recipient.includes('electric') || recipient.includes('power')) return 'utilities';
      if (recipient.includes('gas')) return 'utilities';
      if (recipient.includes('water')) return 'utilities';
      if (recipient.includes('internet') || recipient.includes('cable')) return 'utilities';
      if (recipient.includes('phone') || recipient.includes('mobile')) return 'utilities';
      if (recipient.includes('rent') || recipient.includes('apartment')) return 'rent';
      if (recipient.includes('mortgage') || recipient.includes('loan')) return 'mortgage';
      if (recipient.includes('credit card') || recipient.includes('visa') || recipient.includes('mastercard')) return 'credit_card';
      if (recipient.includes('insurance')) return 'insurance';
      return 'utilities';
    }
    
    if (type === 'transfer') return 'transfer';
    if (type === 'savings_contribution') return 'transfer';
    if (type === 'loan_payment') return 'loan';
    
    return 'other';
  }

  getMLCategory(category) {
    const categoryMap = {
      'utilities': 'utilities',
      'rent': 'utilities',
      'mortgage': 'financial',
      'credit_card': 'financial',
      'loan': 'financial',
      'insurance': 'financial',
      'transfer': 'financial',
      'other': 'other'
    };
    return categoryMap[category] || 'other';
  }

  calculateNextPaymentDate(currentDate, frequency) {
    const date = new Date(currentDate);
    
    switch (frequency) {
      case 'weekly':
        date.setDate(date.getDate() + 7);
        break;
      case 'bi-weekly':
        date.setDate(date.getDate() + 14);
        break;
      case 'monthly':
        date.setMonth(date.getMonth() + 1);
        break;
      case 'quarterly':
        date.setMonth(date.getMonth() + 3);
        break;
      case 'yearly':
        date.setFullYear(date.getFullYear() + 1);
        break;
      default:
        date.setMonth(date.getMonth() + 1);
    }
    
    return date;
  }

  generateConfirmationCode() {
    return Math.random().toString(36).substr(2, 8).toUpperCase();
  }

  // Get payment analytics
  async getPaymentAnalytics(userId, timeframe = 'month') {
    const startDate = new Date();
    
    switch (timeframe) {
      case 'week':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      case 'year':
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
    }

    const payments = await Payment.find({
      userId,
      status: 'completed',
      processedDate: { $gte: startDate }
    });

    const analytics = {
      totalAmount: payments.reduce((sum, p) => sum + p.amount, 0),
      totalCount: payments.length,
      byType: {},
      byCategory: {},
      averageAmount: 0,
      recurringCount: payments.filter(p => p.recurring.enabled).length
    };

    // Group by type
    payments.forEach(payment => {
      analytics.byType[payment.type] = (analytics.byType[payment.type] || 0) + payment.amount;
      analytics.byCategory[payment.category] = (analytics.byCategory[payment.category] || 0) + payment.amount;
    });

    analytics.averageAmount = analytics.totalCount > 0 ? analytics.totalAmount / analytics.totalCount : 0;

    return analytics;
  }
}

module.exports = new PaymentService();
