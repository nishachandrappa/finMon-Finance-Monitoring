const express = require('express');
const Transaction = require('../models/Transaction');
const Payment = require('../models/Payment');
const User = require('../models/User');
const auth = require('../middleware/auth');
const paymentService = require('../services/paymentService');
const plaidPaymentService = require('../services/plaidPaymentService');
const transactionCategorizer = require('../utils/transactionCategorizer');

const router = express.Router();

// Create a new payment using Plaid
router.post('/create', auth, async (req, res) => {
  try {
    console.log('Creating Plaid payment with data:', req.body);
    
    const payment = await plaidPaymentService.createPlaidPayment(req.user._id, req.body);

    res.status(201).json({
      message: 'Payment created successfully',
      payment,
      paymentId: payment.paymentId,
      confirmationCode: payment.metadata.confirmationCode
    });

  } catch (error) {
    console.error('Error creating payment:', error);
    res.status(500).json({ 
      error: 'Failed to create payment',
      details: error.message 
    });
  }
});

// Get user's payment history
router.get('/history', auth, async (req, res) => {
  try {
    const result = await paymentService.getPaymentHistory(req.user._id, req.query);
    res.json(result);
  } catch (error) {
    console.error('Error fetching payment history:', error);
    res.status(500).json({ error: 'Failed to fetch payment history' });
  }
});

// Create bill payment
router.post('/bill', auth, async (req, res) => {
  try {
    const { payee, amount, dueDate, category, accountNumber, recurring } = req.body;

    const billPayment = {
      type: 'bill_payment',
      amount,
      recipient: payee,
      description: `Bill payment to ${payee}`,
      category: category || 'Bills',
      scheduledDate: dueDate,
      recurring,
      fromAccount: req.body.fromAccount
    };

    // Use the main payment creation logic
    req.body = billPayment;
    return router.stack.find(layer => layer.route.path === '/create' && layer.route.methods.post)
      .route.stack[0].handle(req, res);

  } catch (error) {
    console.error('Error creating bill payment:', error);
    res.status(500).json({ error: 'Failed to create bill payment' });
  }
});

// Create peer-to-peer payment with balance updates
router.post('/p2p', auth, async (req, res) => {
  try {
    const { recipientEmail, amount, message } = req.body;
    const senderId = req.user.id || req.user._id;
    
    // Find recipient user by email
    const recipientUser = await User.findOne({ email: recipientEmail });
    if (!recipientUser) {
      return res.status(404).json({ error: 'Recipient not found' });
    }

    // Find sender user
    const senderUser = await User.findById(senderId);
    if (!senderUser) {
      return res.status(404).json({ error: 'Sender not found' });
    }

    // Check if sender has sufficient balance
    if (senderUser.currentBalance < amount) {
      return res.status(400).json({ error: 'Insufficient balance' });
    }

    // Create transaction for sender (debit)
    const senderTransaction = new Transaction({
      userId: senderId,
      accountId: 'internal_account',
      transactionId: `p2p_send_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      amount: -amount, // Negative for debit
      date: new Date(),
      name: `Payment to ${recipientUser.name}`,
      merchantName: recipientUser.name,
      category: ['Transfer'],
      mlCategory: 'financial',
      type: 'debit',
      paymentData: {
        type: 'p2p_payment',
        recipient: recipientUser.name,
        recipientUserId: recipientUser._id,
        senderUserId: senderId
      }
    });

    // Create transaction for recipient (credit)
    const recipientTransaction = new Transaction({
      userId: recipientUser._id,
      accountId: 'internal_account',
      transactionId: `p2p_receive_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      amount: amount, // Positive for credit
      date: new Date(),
      name: `Payment from ${senderUser.name}`,
      merchantName: senderUser.name,
      category: ['Transfer'],
      mlCategory: 'financial',
      type: 'credit',
      paymentData: {
        type: 'p2p_payment',
        recipient: senderUser.name,
        recipientUserId: senderId,
        senderUserId: recipientUser._id
      }
    });

    // Update balances
    senderUser.currentBalance -= amount;
    senderUser.totalSpent += amount;
    recipientUser.currentBalance += amount;

    // Save all changes
    await Promise.all([
      senderTransaction.save(),
      recipientTransaction.save(),
      senderUser.save(),
      recipientUser.save()
    ]);

    res.status(201).json({
      message: 'Payment sent successfully',
      payment: {
        paymentId: senderTransaction.transactionId,
        amount: amount,
        recipient: recipientUser.name,
        sender: senderUser.name,
        status: 'completed'
      }
    });

  } catch (error) {
    console.error('Error creating P2P payment:', error);
    res.status(500).json({ error: 'Failed to create P2P payment' });
  }
});

// Create account transfer
router.post('/transfer', auth, async (req, res) => {
  try {
    const { fromAccount, toAccount, amount, description } = req.body;

    const transfer = {
      type: 'transfer',
      amount,
      recipient: `Account ${toAccount}`,
      description: description || `Transfer to ${toAccount}`,
      category: 'Transfer',
      fromAccount,
      toAccount
    };

    req.body = transfer;
    return router.stack.find(layer => layer.route.path === '/create' && layer.route.methods.post)
      .route.stack[0].handle(req, res);

  } catch (error) {
    console.error('Error creating transfer:', error);
    res.status(500).json({ error: 'Failed to create transfer' });
  }
});

// Get payment categories and recipients
router.get('/options', auth, async (req, res) => {
  try {
    const paymentCategories = [
      'Bills & Utilities',
      'Credit Card Payment',
      'Loan Payment',
      'Insurance',
      'Rent/Mortgage',
      'Healthcare',
      'Education',
      'Subscription',
      'Transfer',
      'Other'
    ];

    // Get recent recipients from user's payment history
    const recentPayments = await Transaction.find({
      userId: req.user._id,
      transactionId: { $regex: /^payment_/ }
    }).sort({ date: -1 }).limit(20);

    const recentRecipients = [...new Set(recentPayments.map(p => p.merchantName))];

    // Get all registered users for P2P payments (excluding current user)
    const allUsers = await User.find({ _id: { $ne: req.user.id } }, 'name email');

    res.json({
      categories: paymentCategories,
      recentRecipients,
      availableUsers: allUsers,
      paymentTypes: ['bill_payment', 'transfer', 'p2p_payment', 'savings_contribution']
    });
  } catch (error) {
    console.error('Error fetching payment options:', error);
    res.status(500).json({ error: 'Failed to fetch payment options' });
  }
});

// Get current user balance
router.get('/balance', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id || req.user._id);
    res.json({
      currentBalance: user.currentBalance || 0,
      totalSpent: user.totalSpent || 0
    });
  } catch (error) {
    console.error('Error fetching balance:', error);
    res.status(500).json({ error: 'Failed to fetch balance' });
  }
});

// Initialize user balance (for testing purposes)
router.post('/initialize-balance', auth, async (req, res) => {
  try {
    console.log('Initialize balance request:', {
      userId: req.user?.id || req.user?._id,
      userObject: req.user,
      requestBody: req.body
    });

    const { amount } = req.body;
    const userId = req.user?.id || req.user?._id;
    
    if (!userId) {
      console.error('No user ID found in request');
      return res.status(401).json({ error: 'User authentication failed' });
    }

    const user = await User.findById(userId);
    console.log('Found user:', user ? { id: user._id, email: user.email } : 'null');
    
    if (!user) {
      console.error('User not found with ID:', userId);
      return res.status(404).json({ error: 'User not found' });
    }

    const initAmount = amount || 50000; // Default 50,000 rupees
    console.log('Initializing balance with amount:', initAmount);

    // Create a transaction record for the balance initialization
    const initTransaction = new Transaction({
      userId: user._id,
      accountId: 'balance_init',
      transactionId: `init_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      amount: initAmount, // Positive for credit/income
      date: new Date(),
      name: 'Balance Initialization',
      merchantName: 'FinMon System',
      category: ['Transfer'],
      mlCategory: 'financial',
      type: 'credit',
      paymentData: {
        type: 'balance_initialization',
        description: 'Initial balance setup'
      }
    });

    // Add to existing balance instead of replacing
    const previousBalance = user.currentBalance || 0;
    user.currentBalance = previousBalance + initAmount;
    
    console.log('Balance update:', {
      previousBalance,
      addedAmount: initAmount,
      newBalance: user.currentBalance
    });
    
    // Save both user and transaction
    await Promise.all([
      user.save(),
      initTransaction.save()
    ]);

    console.log('Balance initialization successful');
    res.json({
      message: `Added ₹${initAmount.toLocaleString()} to your balance`,
      currentBalance: user.currentBalance,
      totalSpent: user.totalSpent || 0
    });
  } catch (error) {
    console.error('Error initializing balance:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      error: 'Failed to initialize balance',
      details: error.message 
    });
  }
});

// Get upcoming payments
router.get('/upcoming', auth, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const payments = await paymentService.getUpcomingPayments(req.user._id, parseInt(days));
    res.json({ payments });
  } catch (error) {
    console.error('Error fetching upcoming payments:', error);
    res.status(500).json({ error: 'Failed to fetch upcoming payments' });
  }
});

// Get recurring payments
router.get('/recurring', auth, async (req, res) => {
  try {
    const payments = await paymentService.getRecurringPayments(req.user._id);
    res.json({ payments });
  } catch (error) {
    console.error('Error fetching recurring payments:', error);
    res.status(500).json({ error: 'Failed to fetch recurring payments' });
  }
});

// Cancel payment
router.post('/cancel/:paymentId', auth, async (req, res) => {
  try {
    const payment = await paymentService.cancelPayment(req.params.paymentId);
    res.json({
      message: 'Payment cancelled successfully',
      payment
    });
  } catch (error) {
    console.error('Error cancelling payment:', error);
    res.status(500).json({ 
      error: 'Failed to cancel payment',
      details: error.message 
    });
  }
});

// Get payment analytics
router.get('/analytics', auth, async (req, res) => {
  try {
    const { timeframe = 'month' } = req.query;
    const analytics = await paymentService.getPaymentAnalytics(req.user._id, timeframe);
    res.json({ analytics });
  } catch (error) {
    console.error('Error fetching payment analytics:', error);
    res.status(500).json({ error: 'Failed to fetch payment analytics' });
  }
});

// UPI-style instant payment
router.post('/upi-pay', auth, async (req, res) => {
  try {
    const { fromAccountId, recipientUPI, amount, description, pin } = req.body;
    
    if (!fromAccountId || !recipientUPI || !amount || !pin) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const payment = await plaidPaymentService.createInstantPayment(req.user._id, {
      fromAccountId,
      recipientUPI,
      amount: parseFloat(amount),
      description,
      pin
    });

    res.status(201).json({
      message: 'UPI payment successful',
      payment: {
        paymentId: payment.paymentId,
        amount: payment.amount,
        recipient: payment.recipient.name,
        confirmationCode: payment.metadata.confirmationCode,
        status: payment.status
      }
    });
  } catch (error) {
    console.error('Error creating UPI payment:', error);
    res.status(500).json({ 
      error: 'UPI payment failed',
      details: error.message 
    });
  }
});

// Get user's bank accounts for payment
router.get('/accounts', auth, async (req, res) => {
  try {
    // Get user's Plaid access token
    const user = await User.findById(req.user._id);
    if (!user.plaidAccessToken) {
      return res.status(400).json({ error: 'No bank accounts linked' });
    }

    const accounts = await plaidPaymentService.getUserAccounts(user.plaidAccessToken);
    res.json({ accounts });
  } catch (error) {
    console.error('Error fetching payment accounts:', error);
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

// Validate account for payment
router.post('/validate-account', auth, async (req, res) => {
  try {
    const { accountId } = req.body;
    const user = await User.findById(req.user._id);
    
    if (!user.plaidAccessToken) {
      return res.status(400).json({ error: 'No bank accounts linked' });
    }

    const validation = await plaidPaymentService.validateAccount(user.plaidAccessToken, accountId);
    
    // Also return updated balance
    if (validation.valid) {
      const accounts = await plaidPaymentService.getUserAccountsWithUpdatedBalances(user.plaidAccessToken, req.user._id);
      const account = accounts.find(acc => acc.accountId === accountId);
      if (account) {
        validation.account.balance = account.balance;
      }
    }
    res.json(validation);
  } catch (error) {
    console.error('Error validating account:', error);
    res.status(500).json({ error: 'Failed to validate account' });
  }
});

// Get payment status
router.get('/status/:paymentId', auth, async (req, res) => {
  try {
    const status = await plaidPaymentService.getPaymentStatus(req.params.paymentId);
    res.json(status);
  } catch (error) {
    console.error('Error getting payment status:', error);
    res.status(500).json({ error: 'Failed to get payment status' });
  }
});

// AI Assistant payment information (no actual payments)
router.post('/ai-assist', auth, async (req, res) => {
  try {
    const { query, intent } = req.body;
    
    let response = {};
    
    switch (intent) {
      case 'upcoming_bills':
        const upcoming = await paymentService.getUpcomingPayments(req.user._id, 7);
        response = {
          message: `You have ${upcoming.length} upcoming payments in the next 7 days`,
          payments: upcoming,
          note: 'Use the Payment interface to make actual payments with your bank accounts'
        };
        break;
        
      case 'payment_history':
        const history = await paymentService.getPaymentHistory(req.user._id, { limit: 5 });
        response = {
          message: `Your recent payments:`,
          payments: history.payments,
          totalSpent: history.payments.reduce((sum, p) => sum + p.amount, 0)
        };
        break;
        
      case 'account_balance':
        const user = await User.findById(req.user._id);
        if (user.plaidAccessToken) {
          const accounts = await plaidPaymentService.getUserAccounts(user.plaidAccessToken);
          response = {
            message: 'Your account balances:',
            accounts: accounts.map(acc => ({
              name: acc.name,
              balance: acc.balance,
              type: acc.type
            }))
          };
        } else {
          response = {
            message: 'Please link your bank account first to view balances'
          };
        }
        break;
        
      default:
        response = {
          message: 'I can show you payment information and account details. For actual payments, use the Payment interface.',
          suggestions: [
            'Show account balances',
            'View payment history', 
            'Check upcoming bills',
            'Go to Payment interface to make payments'
          ]
        };
    }
    
    res.json(response);
  } catch (error) {
    console.error('Error in AI payment assistance:', error);
    res.status(500).json({ error: 'Failed to process payment assistance request' });
  }
});

module.exports = router;
