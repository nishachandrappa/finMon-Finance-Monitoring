const express = require('express');
const { Configuration, PlaidApi, PlaidEnvironments } = require('plaid');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');
const transactionCategorizer = require('../utils/transactionCategorizer');
const BudgetTracker = require('../utils/budgetTracker');

const router = express.Router();

// Initialize Plaid client
const configuration = new Configuration({
  basePath: PlaidEnvironments[process.env.PLAID_ENV],
  baseOptions: {
    headers: {
      'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
      'PLAID-SECRET': process.env.PLAID_SECRET,
    },
  },
});

const client = new PlaidApi(configuration);

// Fetch and store transactions from Plaid
router.post('/sync', auth, async (req, res) => {
  try {
    if (!req.user.plaidAccessToken) {
      return res.status(400).json({ message: 'No bank account linked' });
    }

    // Get transactions from the last 2 years to ensure we have enough transaction data
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 730);
    const endDate = new Date();

    console.log(`Requesting transactions from ${startDate.toISOString().split('T')[0]} to ${endDate.toISOString().split('T')[0]}`);

    const request = {
      access_token: req.user.plaidAccessToken,
      start_date: startDate.toISOString().split('T')[0],
      end_date: endDate.toISOString().split('T')[0],
    };

    const response = await client.transactionsGet(request);
    const transactions = response.data.transactions;
    
    console.log(`Plaid returned ${transactions.length} transactions`);
    if (transactions.length > 0) {
      const dates = transactions.map(t => t.date).sort();
      console.log(`Transaction date range: ${dates[0]} to ${dates[dates.length - 1]}`);
      
      // Log transaction names to help debug missing transactions
      console.log('Transaction names:', transactions.map(t => t.name).slice(0, 10));
      
      // Check for specific transactions containing "nitu"
      const nituTransactions = transactions.filter(t => 
        t.name?.toLowerCase().includes('nitu') || 
        t.merchant_name?.toLowerCase().includes('nitu')
      );
      console.log(`Found ${nituTransactions.length} transactions containing "nitu"`);
    }

    // Store transactions in database
    const savedTransactions = [];
    for (const transaction of transactions) {
      try {
        // Check if transaction already exists
        const existingTransaction = await Transaction.findOne({
          transactionId: transaction.transaction_id
        });

        if (!existingTransaction) {
          // Use ML categorization
          const mlCategory = transactionCategorizer.categorizeTransaction(
            transaction.name,
            transaction.merchant_name,
            transaction.category
          );

          const newTransaction = new Transaction({
            userId: req.user._id,
            accountId: transaction.account_id,
            transactionId: transaction.transaction_id,
            amount: transaction.amount,
            date: new Date(transaction.date),
            name: transaction.name,
            merchantName: transaction.merchant_name,
            category: transaction.category,
            subcategory: transaction.subcategory,
            mlCategory: mlCategory,
            type: transaction.transaction_type,
            pending: transaction.pending,
            accountOwner: transaction.account_owner
          });

          await newTransaction.save();
          savedTransactions.push(newTransaction);
          
          // Check budget impact for this new transaction
          await BudgetTracker.checkTransactionImpact(req.user._id, newTransaction);
        }
      } catch (error) {
        console.error('Error saving transaction:', error);
      }
    }

    // After all transactions are processed, check all user budgets
    if (savedTransactions.length > 0) {
      await BudgetTracker.checkUserBudgets(req.user._id);
    }

    res.json({
      message: `Successfully synced ${savedTransactions.length} new transactions`,
      newTransactions: savedTransactions.length,
      totalTransactions: transactions.length
    });
  } catch (error) {
    console.error('Sync transactions error:', error);
    res.status(500).json({ message: 'Failed to sync transactions' });
  }
});

// Get user's transactions
router.get('/', auth, async (req, res) => {
  try {
    const { page = 1, limit = 200, accountId } = req.query;
    const skip = (page - 1) * limit;

    let query = { userId: req.user._id };
    if (accountId) {
      query.accountId = accountId;
    }

    const transactions = await Transaction.find(query)
      .sort({ date: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Transaction.countDocuments(query);

    console.log(`Fetching transactions for user ${req.user._id}: found ${total} total, returning ${transactions.length}`);

    res.json({
      transactions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({ message: 'Failed to fetch transactions' });
  }
});

// Get transaction summary/stats
router.get('/summary', auth, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const transactions = await Transaction.find({
      userId: req.user._id,
      date: { $gte: startDate }
    });

    const summary = {
      totalTransactions: transactions.length,
      totalSpent: transactions.filter(t => t.amount < 0).reduce((sum, t) => sum + Math.abs(t.amount), 0),
      totalIncome: transactions.filter(t => t.amount > 0).reduce((sum, t) => sum + t.amount, 0),
      averageTransaction: transactions.length > 0 ? transactions.reduce((sum, t) => sum + Math.abs(t.amount), 0) / transactions.length : 0,
      categoryBreakdown: {}
    };

    // Calculate category breakdown using ML categories
    transactions.forEach(transaction => {
      const category = transaction.mlCategory || 'other';
      if (!summary.categoryBreakdown[category]) {
        summary.categoryBreakdown[category] = 0;
      }
      summary.categoryBreakdown[category] += Math.abs(transaction.amount);
    });

    res.json(summary);
  } catch (error) {
    console.error('Get summary error:', error);
    res.status(500).json({ message: 'Failed to fetch transaction summary' });
  }
});

module.exports = router;
