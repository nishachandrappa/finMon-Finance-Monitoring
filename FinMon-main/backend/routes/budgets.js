const express = require('express');
const router = express.Router();
const Budget = require('../models/Budget');
const Alert = require('../models/Alert');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');

// Get all budgets for the authenticated user
router.get('/', auth, async (req, res) => {
  try {
    const budgets = await Budget.find({ userId: req.user.id, isActive: true });
    
    // Calculate spending for each budget
    const budgetsWithSpending = await Promise.all(budgets.map(async (budget) => {
      const spending = await calculateCategorySpending(req.user.id, budget.category, budget.period);
      const percentage = budget.limit > 0 ? Math.round((spending / budget.limit) * 100) : 0;
      
      return {
        ...budget.toObject(),
        spent: spending,
        percentage,
        remaining: Math.max(0, budget.limit - spending)
      };
    }));
    
    res.json({ budgets: budgetsWithSpending });
  } catch (error) {
    console.error('Error fetching budgets:', error);
    res.status(500).json({ error: 'Failed to fetch budgets' });
  }
});

// Create a new budget with balance allocation
router.post('/', auth, async (req, res) => {
  try {
    const { category, limit, period, notifyThreshold, allocateFromBalance } = req.body;
    
    // Validate input
    if (!category || !limit || limit <= 0) {
      return res.status(400).json({ error: 'Category and valid limit are required' });
    }
    
    // Check if budget already exists for this category
    const existingBudget = await Budget.findOne({ 
      userId: req.user.id, 
      category: category.toLowerCase(),
      isActive: true 
    });
    
    if (existingBudget) {
      return res.status(400).json({ error: 'Budget already exists for this category' });
    }

    // If allocating from balance, check user balance and deduct
    const User = require('../models/User');
    const user = await User.findById(req.user.id);
    
    if (allocateFromBalance && limit > 0) {
      if (user.currentBalance < limit) {
        return res.status(400).json({ error: 'Insufficient balance to allocate to this budget' });
      }
      
      // Deduct from user balance
      user.currentBalance -= limit;
      user.totalSpent += limit;
      
      // Create transaction for budget allocation
      const transaction = new Transaction({
        userId: req.user.id,
        accountId: 'budget_allocation',
        transactionId: `budget_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        amount: -limit, // Negative for debit from balance
        date: new Date(),
        name: `Budget allocation for ${category}`,
        merchantName: 'Budget System',
        category: ['Budget Allocation'],
        mlCategory: 'financial',
        type: 'debit',
        paymentData: {
          type: 'budget_allocation',
          recipient: `${category} budget`
        }
      });
      
      await Promise.all([user.save(), transaction.save()]);
    }
    
    const budget = new Budget({
      userId: req.user.id,
      category: category.toLowerCase(),
      limit,
      period: period || 'monthly',
      notifyThreshold: notifyThreshold || 80,
      allocatedAmount: allocateFromBalance ? limit : 0
    });
    
    await budget.save();
    
    // Calculate initial spending
    const spending = await calculateCategorySpending(req.user.id, budget.category, budget.period);
    const percentage = budget.limit > 0 ? Math.round((spending / budget.limit) * 100) : 0;
    
    const budgetWithSpending = {
      ...budget.toObject(),
      spent: spending,
      percentage,
      remaining: Math.max(0, budget.limit - spending),
      updatedBalance: allocateFromBalance ? user.currentBalance : undefined
    };
    
    // Check if alert should be created
    await checkAndCreateAlert(req.user.id, budget, spending, percentage);
    
    res.status(201).json({ budget: budgetWithSpending });
  } catch (error) {
    console.error('Error creating budget:', error);
    res.status(500).json({ error: 'Failed to create budget' });
  }
});

// Update a budget
router.put('/:id', auth, async (req, res) => {
  try {
    const { limit, period, notifyThreshold } = req.body;
    
    const budget = await Budget.findOne({ 
      _id: req.params.id, 
      userId: req.user.id 
    });
    
    if (!budget) {
      return res.status(404).json({ error: 'Budget not found' });
    }
    
    if (limit !== undefined) budget.limit = limit;
    if (period !== undefined) budget.period = period;
    if (notifyThreshold !== undefined) budget.notifyThreshold = notifyThreshold;
    
    await budget.save();
    
    // Calculate updated spending
    const spending = await calculateCategorySpending(req.user.id, budget.category, budget.period);
    const percentage = budget.limit > 0 ? Math.round((spending / budget.limit) * 100) : 0;
    
    const budgetWithSpending = {
      ...budget.toObject(),
      spent: spending,
      percentage,
      remaining: Math.max(0, budget.limit - spending)
    };
    
    // Check if alert should be created with new limits
    await checkAndCreateAlert(req.user.id, budget, spending, percentage);
    
    res.json({ budget: budgetWithSpending });
  } catch (error) {
    console.error('Error updating budget:', error);
    res.status(500).json({ error: 'Failed to update budget' });
  }
});

// Delete a budget
router.delete('/:id', auth, async (req, res) => {
  try {
    const budget = await Budget.findOne({ 
      _id: req.params.id, 
      userId: req.user.id 
    });
    
    if (!budget) {
      return res.status(404).json({ error: 'Budget not found' });
    }
    
    budget.isActive = false;
    await budget.save();
    
    res.json({ message: 'Budget deleted successfully' });
  } catch (error) {
    console.error('Error deleting budget:', error);
    res.status(500).json({ error: 'Failed to delete budget' });
  }
});

// Get budget summary for dashboard
router.get('/summary', auth, async (req, res) => {
  try {
    const budgets = await Budget.find({ userId: req.user.id, isActive: true });
    
    let totalBudgeted = 0;
    let totalSpent = 0;
    let budgetsExceeded = 0;
    let budgetsNearLimit = 0;
    
    const budgetSummaries = await Promise.all(budgets.map(async (budget) => {
      const spending = await calculateCategorySpending(req.user.id, budget.category, budget.period);
      const percentage = budget.limit > 0 ? Math.round((spending / budget.limit) * 100) : 0;
      
      totalBudgeted += budget.limit;
      totalSpent += spending;
      
      if (percentage >= 100) budgetsExceeded++;
      else if (percentage >= budget.notifyThreshold) budgetsNearLimit++;
      
      return {
        category: budget.category,
        limit: budget.limit,
        spent: spending,
        percentage,
        status: percentage >= 100 ? 'exceeded' : percentage >= budget.notifyThreshold ? 'warning' : 'good'
      };
    }));
    
    res.json({
      totalBudgeted,
      totalSpent,
      budgetsExceeded,
      budgetsNearLimit,
      budgets: budgetSummaries
    });
  } catch (error) {
    console.error('Error fetching budget summary:', error);
    res.status(500).json({ error: 'Failed to fetch budget summary' });
  }
});

// Helper function to calculate spending for a category in a period
async function calculateCategorySpending(userId, category, period = 'monthly') {
  const now = new Date();
  let startDate;
  
  if (period === 'weekly') {
    // Start of current week (Monday)
    const dayOfWeek = now.getDay();
    const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    startDate = new Date(now);
    startDate.setDate(now.getDate() - daysToMonday);
    startDate.setHours(0, 0, 0, 0);
  } else {
    // Start of current month
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  
  const baseQuery = {
    userId,
    date: { $gte: startDate, $lte: now },
    amount: { $lt: 0 }
  };
  const query = category === 'overall' ? baseQuery : { ...baseQuery, category };
  const transactions = await Transaction.find(query);
  
  return transactions.reduce((total, transaction) => total + Math.abs(transaction.amount), 0);
}

// Helper function to check and create alerts
async function checkAndCreateAlert(userId, budget, spending, percentage) {
  try {
    // Check if we already have a recent alert for this budget
    const recentAlert = await Alert.findOne({
      userId,
      budgetId: budget._id,
      createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
    });
    
    if (recentAlert) return; // Don't spam alerts
    
    let alertType, message, severity;
    
    if (percentage >= 100) {
      alertType = 'budget_exceeded';
      message = `You've exceeded your ${budget.category} budget by ${percentage - 100}%`;
      severity = 'high';
    } else if (percentage >= budget.notifyThreshold) {
      alertType = 'budget_warning';
      message = `You've used ${percentage}% of your ${budget.category} budget`;
      severity = 'medium';
    } else {
      return; // No alert needed
    }
    
    const alert = new Alert({
      userId,
      budgetId: budget._id,
      type: alertType,
      category: budget.category,
      message,
      severity,
      data: {
        spent: spending,
        limit: budget.limit,
        percentage,
        period: budget.period
      }
    });
    
    await alert.save();
  } catch (error) {
    console.error('Error creating alert:', error);
  }
}

module.exports = router;
