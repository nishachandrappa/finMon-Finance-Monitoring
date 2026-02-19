const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const SavingsGoal = require('../models/SavingsGoal');
const Contribution = require('../models/Contribution');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const Alert = require('../models/Alert');

// Get all savings goals for user
router.get('/goals', auth, async (req, res) => {
  try {
    const { status, priority, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
    
    const filter = { userId: req.user.id };
    if (status) {
      if (status === 'active') filter.isActive = true;
      if (status === 'completed') filter.isCompleted = true;
    }
    if (priority) filter.priority = priority;
    
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;
    
    const goals = await SavingsGoal.find(filter).sort(sortOptions);
    
    // Add enhanced data for each goal
    const enhancedGoals = await Promise.all(goals.map(async (goal) => {
      const contributions = await Contribution.find({ savingsGoalId: goal._id }).sort({ contributionDate: -1 }).limit(5);
      const monthlyStats = await Contribution.getMonthlyAverages(req.user.id, 3);
      
      return {
        ...goal.toObject(),
        recentContributions: contributions,
        monthlyAverage: monthlyStats.averageMonthly
      };
    }));
    
    res.json({ goals: enhancedGoals });
  } catch (error) {
    console.error('Error fetching savings goals:', error);
    res.status(500).json({ error: 'Failed to fetch savings goals' });
  }
});

// Get single savings goal with detailed information
router.get('/goals/:id', auth, async (req, res) => {
  try {
    const goal = await SavingsGoal.findOne({ _id: req.params.id, userId: req.user.id });
    if (!goal) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    // Get contributions
    const contributions = await Contribution.find({ savingsGoalId: goal._id }).sort({ contributionDate: -1 });
    
    // Get monthly statistics
    const monthlyStats = await Contribution.getMonthlyAverages(req.user.id, 6);
    
    // Generate recommendations
    const recommendations = await generateRecommendations(req.user.id, goal);
    
    res.json({
      goal: goal.toObject(),
      contributions,
      monthlyStats,
      recommendations
    });
  } catch (error) {
    console.error('Error fetching savings goal:', error);
    res.status(500).json({ error: 'Failed to fetch savings goal' });
  }
});

// Create new savings goal
router.post('/goals', auth, async (req, res) => {
  try {
    console.log('Creating savings goal with data:', req.body);
    console.log('User ID:', req.user.id);
    
    const {
      name,
      description,
      targetAmount,
      targetDate,
      priority,
      category,
      autoContributionEnabled,
      autoContributionAmount,
      autoContributionFrequency
    } = req.body;
    
    // Validation
    if (!name || !targetAmount || !targetDate) {
      console.log('Validation failed: missing required fields');
      return res.status(400).json({ error: 'Name, target amount, and target date are required' });
    }
    
    if (new Date(targetDate) <= new Date()) {
      console.log('Validation failed: target date in past');
      return res.status(400).json({ error: 'Target date must be in the future' });
    }
    
    console.log('Creating SavingsGoal object...');
    const goal = new SavingsGoal({
      userId: req.user.id,
      name,
      description,
      targetAmount,
      targetDate,
      priority,
      category,
      autoContributionEnabled,
      autoContributionAmount,
      autoContributionFrequency
    });
    
    console.log('Saving goal to database...');
    await goal.save();
    console.log('Goal saved successfully:', goal._id);
    
    // Create initial alert for goal creation
    try {
      await Alert.create({
        userId: req.user.id,
        type: 'savings_goal_created',
        message: `New savings goal "${name}" created with target of $${targetAmount.toLocaleString()}`,
        severity: 'medium',
        data: { savingsGoalId: goal._id }
      });
      console.log('Alert created successfully for savings goal');
    } catch (alertError) {
      console.error('Failed to create alert for savings goal:', alertError);
      // Don't fail the entire request if alert creation fails
    }
    
    res.status(201).json({ goal });
  } catch (error) {
    console.error('Error creating savings goal:', error);
    console.error('Error details:', error.message);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      error: 'Failed to create savings goal',
      details: error.message 
    });
  }
});

// Update savings goal
router.put('/goals/:id', auth, async (req, res) => {
  try {
    const goal = await SavingsGoal.findOne({ _id: req.params.id, userId: req.user.id });
    if (!goal) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    const {
      name,
      description,
      targetAmount,
      targetDate,
      priority,
      category,
      autoContributionEnabled,
      autoContributionAmount,
      autoContributionFrequency
    } = req.body;
    
    // Update fields
    if (name !== undefined) goal.name = name;
    if (description !== undefined) goal.description = description;
    if (targetAmount !== undefined) goal.targetAmount = targetAmount;
    if (targetDate !== undefined) {
      if (new Date(targetDate) <= new Date()) {
        return res.status(400).json({ error: 'Target date must be in the future' });
      }
      goal.targetDate = targetDate;
    }
    if (priority !== undefined) goal.priority = priority;
    if (category !== undefined) goal.category = category;
    if (autoContributionEnabled !== undefined) goal.autoContributionEnabled = autoContributionEnabled;
    if (autoContributionAmount !== undefined) goal.autoContributionAmount = autoContributionAmount;
    if (autoContributionFrequency !== undefined) goal.autoContributionFrequency = autoContributionFrequency;
    
    await goal.save();
    res.json({ goal });
  } catch (error) {
    console.error('Error updating savings goal:', error);
    res.status(500).json({ error: 'Failed to update savings goal' });
  }
});

// Delete savings goal
router.delete('/goals/:id', auth, async (req, res) => {
  try {
    const goal = await SavingsGoal.findOne({ _id: req.params.id, userId: req.user.id });
    if (!goal) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    // Soft delete - mark as inactive
    goal.isActive = false;
    await goal.save();
    
    res.json({ message: 'Savings goal deleted successfully' });
  } catch (error) {
    console.error('Error deleting savings goal:', error);
    res.status(500).json({ error: 'Failed to delete savings goal' });
  }
});

// Add contribution to savings goal with balance deduction
router.post('/goals/:id/contributions', auth, async (req, res) => {
  try {
    const goal = await SavingsGoal.findOne({ _id: req.params.id, userId: req.user.id });
    if (!goal) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    const { amount, type, source, description, contributionDate } = req.body;
    
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Valid contribution amount is required' });
    }

    // Get user and check balance
    const User = require('../models/User');
    const user = await User.findById(req.user.id || req.user._id);
    
    // Initialize balance if not set (for existing users)
    if (user.currentBalance === undefined || user.currentBalance === null || user.currentBalance === 0) {
      user.currentBalance = 50000; // Default balance
      user.totalSpent = 0;
      await user.save();
      console.log(`Initialized balance for user ${user._id}: ${user.currentBalance}`);
    }
    
    console.log(`Balance check - User: ${user._id}, Current Balance: ${user.currentBalance}, Requested Amount: ${amount}`);
    
    if (user.currentBalance < amount) {
      return res.status(400).json({ 
        error: 'Insufficient balance for this contribution',
        currentBalance: user.currentBalance,
        requestedAmount: amount
      });
    }
    
    const contribution = new Contribution({
      userId: req.user.id || req.user._id,
      savingsGoalId: goal._id,
      amount,
      type: type || 'manual',
      source: source || 'transfer',
      description,
      contributionDate: contributionDate || new Date()
    });
    
    // Create transaction for the contribution
    const transaction = new Transaction({
      userId: req.user.id || req.user._id,
      accountId: 'savings_account',
      transactionId: `savings_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      amount: -amount, // Negative for debit from balance
      date: new Date(),
      name: `Savings contribution to ${goal.name}`,
      merchantName: 'Savings Goal',
      category: ['Savings'],
      mlCategory: 'financial',
      type: 'debit',
      paymentData: {
        type: 'savings_contribution',
        recipient: goal.name
      }
    });

    // Update user balance (goal amount will be updated by Contribution post-save middleware)
    user.currentBalance -= amount;
    user.totalSpent += amount;

    // Save user and transaction first, then contribution (which will update goal)
    await Promise.all([
      transaction.save(),
      user.save()
    ]);
    
    // Save contribution last - this will trigger the post-save middleware to update goal
    await contribution.save();
    
    // Fetch the updated goal to get values from the post-save middleware
    const updatedGoal = await SavingsGoal.findById(goal._id);
    
    // Check for milestone achievements
    await checkMilestones(req.user.id, goal);
    
    res.status(201).json({ 
      contribution,
      updatedBalance: user.currentBalance,
      goalProgress: {
        currentAmount: updatedGoal.currentAmount,
        targetAmount: updatedGoal.targetAmount,
        progressPercentage: Math.min(Math.round((updatedGoal.currentAmount / updatedGoal.targetAmount) * 100), 100)
      }
    });
  } catch (error) {
    console.error('Error adding contribution:', error);
    res.status(500).json({ error: 'Failed to add contribution' });
  }
});

// Get contributions for a goal
router.get('/goals/:id/contributions', auth, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;
    
    const goal = await SavingsGoal.findOne({ _id: req.params.id, userId: req.user.id });
    if (!goal) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    const contributions = await Contribution.find({ savingsGoalId: goal._id })
      .sort({ contributionDate: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await Contribution.countDocuments({ savingsGoalId: goal._id });
    
    res.json({
      contributions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching contributions:', error);
    res.status(500).json({ error: 'Failed to fetch contributions' });
  }
});

// Get savings dashboard summary
router.get('/dashboard', auth, async (req, res) => {
  try {
    const goals = await SavingsGoal.find({ userId: req.user.id, isActive: true });
    const totalContributions = await Contribution.getUserStats(req.user.id);
    const monthlyStats = await Contribution.getMonthlyAverages(req.user.id, 12);
    
    const summary = {
      totalGoals: goals.length,
      completedGoals: goals.filter(g => g.isCompleted).length,
      activeGoals: goals.filter(g => !g.isCompleted).length,
      totalTargetAmount: goals.reduce((sum, g) => sum + g.targetAmount, 0),
      totalCurrentAmount: goals.reduce((sum, g) => sum + g.currentAmount, 0),
      totalContributions: totalContributions.totalContributions,
      averageMonthlyContribution: monthlyStats.averageMonthly,
      goalsOnTrack: goals.filter(g => g.status === 'on_track').length,
      goalsBehind: goals.filter(g => g.status === 'behind').length
    };
    
    // Get top priority goals
    const priorityGoals = goals
      .filter(g => !g.isCompleted)
      .sort((a, b) => {
        const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
        return priorityOrder[b.priority] - priorityOrder[a.priority];
      })
      .slice(0, 3);
    
    res.json({
      summary,
      priorityGoals,
      monthlyTrend: monthlyStats.months
    });
  } catch (error) {
    console.error('Error fetching savings dashboard:', error);
    res.status(500).json({ error: 'Failed to fetch savings dashboard' });
  }
});

// Generate recommendations for a specific goal
async function generateRecommendations(userId, goal) {
  const recommendations = [];
  
  try {
    // Get user's budget data
    const budgets = await Budget.find({ userId, isActive: true });
    const monthlyStats = await Contribution.getMonthlyAverages(userId, 3);
    
    // Calculate monthly savings needed
    const monthlySavingsNeeded = goal.calculateMonthlySavingsNeeded();
    const currentMonthlyAverage = monthlyStats.averageMonthly;
    
    // Recommendation 1: Monthly savings target
    if (monthlySavingsNeeded > currentMonthlyAverage) {
      const additionalNeeded = monthlySavingsNeeded - currentMonthlyAverage;
      recommendations.push({
        type: 'increase_savings',
        priority: 'high',
        title: 'Increase Monthly Savings',
        message: `You need to save $${additionalNeeded.toFixed(2)} more per month to reach your goal on time.`,
        actionable: true,
        suggestedAmount: additionalNeeded
      });
    }
    
    // Recommendation 2: Budget adjustments
    if (budgets.length > 0) {
      const totalBudgetLimit = budgets.reduce((sum, b) => sum + b.limit, 0);
      const budgetSavingsOpportunity = totalBudgetLimit * 0.1; // Suggest 10% reduction
      
      if (budgetSavingsOpportunity >= monthlySavingsNeeded - currentMonthlyAverage) {
        recommendations.push({
          type: 'adjust_budgets',
          priority: 'medium',
          title: 'Adjust Spending Budgets',
          message: `Consider reducing your spending budgets by 10% to free up $${budgetSavingsOpportunity.toFixed(2)} for savings.`,
          actionable: true,
          affectedBudgets: budgets.map(b => ({ category: b.category, currentLimit: b.limit, suggestedLimit: b.limit * 0.9 }))
        });
      }
    }
    
    // Recommendation 3: Timeline adjustment
    if (goal.daysRemaining < 30 && goal.progressPercentage < 80) {
      const realisticDate = new Date();
      realisticDate.setMonth(realisticDate.getMonth() + Math.ceil(goal.remainingAmount / currentMonthlyAverage));
      
      recommendations.push({
        type: 'extend_timeline',
        priority: 'medium',
        title: 'Consider Extending Timeline',
        message: `Based on your current savings rate, consider extending your target date to ${realisticDate.toLocaleDateString()}.`,
        actionable: true,
        suggestedDate: realisticDate
      });
    }
    
    // Recommendation 4: Automatic contributions
    if (!goal.autoContributionEnabled && currentMonthlyAverage > 0) {
      recommendations.push({
        type: 'enable_auto_contribution',
        priority: 'low',
        title: 'Enable Automatic Contributions',
        message: `Set up automatic monthly contributions of $${currentMonthlyAverage.toFixed(2)} to stay consistent.`,
        actionable: true,
        suggestedAmount: currentMonthlyAverage
      });
    }
    
  } catch (error) {
    console.error('Error generating recommendations:', error);
  }
  
  return recommendations;
}

// Check for milestone achievements
async function checkMilestones(userId, goal) {
  const milestones = [25, 50, 75, 100];
  const currentProgress = goal.progressPercentage;
  
  for (const milestone of milestones) {
    if (currentProgress >= milestone) {
      // Check if we already sent this milestone alert
      const existingAlert = await Alert.findOne({
        userId,
        type: 'savings_milestone',
        'data.savingsGoalId': goal._id,
        'data.milestone': milestone,
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Within last 24 hours
      });
      
      if (!existingAlert) {
        let message;
        if (milestone === 100) {
          message = `🎉 Congratulations! You've achieved your savings goal "${goal.name}"!`;
        } else {
          message = `🎯 Great progress! You've reached ${milestone}% of your "${goal.name}" savings goal.`;
        }
        
        await Alert.create({
          userId,
          type: 'savings_milestone',
          message,
          severity: 'success',
          data: { savingsGoalId: goal._id, milestone }
        });
      }
    }
  }
}

// Debug endpoint to check and set user balance
router.get('/debug/balance', auth, async (req, res) => {
  try {
    const User = require('../models/User');
    const user = await User.findById(req.user.id || req.user._id);
    
    res.json({
      userId: user._id,
      currentBalance: user.currentBalance,
      totalSpent: user.totalSpent,
      balanceType: typeof user.currentBalance
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/debug/set-balance', auth, async (req, res) => {
  try {
    const { balance } = req.body;
    const User = require('../models/User');
    const user = await User.findById(req.user.id || req.user._id);
    
    user.currentBalance = balance || 50000;
    user.totalSpent = 0;
    await user.save();
    
    res.json({
      message: 'Balance updated successfully',
      currentBalance: user.currentBalance,
      totalSpent: user.totalSpent
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
