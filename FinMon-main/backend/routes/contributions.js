const express = require('express');
const Contribution = require('../models/Contribution');
const SavingsGoal = require('../models/SavingsGoal');
const auth = require('../middleware/auth');

const router = express.Router();

// Get all contributions for a user
router.get('/', auth, async (req, res) => {
  try {
    const contributions = await Contribution.find({ userId: req.user.id })
      .populate('savingsGoalId', 'name targetAmount')
      .sort({ date: -1 });
    
    res.json(contributions);
  } catch (error) {
    console.error('Error fetching contributions:', error);
    res.status(500).json({ error: 'Failed to fetch contributions' });
  }
});

// Get contributions for a specific savings goal
router.get('/goal/:goalId', auth, async (req, res) => {
  try {
    const contributions = await Contribution.find({ 
      userId: req.user.id,
      savingsGoalId: req.params.goalId 
    }).sort({ date: -1 });
    
    res.json(contributions);
  } catch (error) {
    console.error('Error fetching goal contributions:', error);
    res.status(500).json({ error: 'Failed to fetch goal contributions' });
  }
});

// Create new contribution
router.post('/', auth, async (req, res) => {
  try {
    const { savingsGoalId, amount, date, description } = req.body;
    
    // Validation
    if (!savingsGoalId || !amount) {
      return res.status(400).json({ error: 'Savings goal ID and amount are required' });
    }
    
    if (amount <= 0) {
      return res.status(400).json({ error: 'Amount must be greater than 0' });
    }
    
    // Verify the savings goal exists and belongs to the user
    const savingsGoal = await SavingsGoal.findOne({ 
      _id: savingsGoalId, 
      userId: req.user.id 
    });
    
    if (!savingsGoal) {
      return res.status(404).json({ error: 'Savings goal not found' });
    }
    
    // Create contribution
    const contribution = new Contribution({
      userId: req.user.id,
      savingsGoalId,
      amount: parseFloat(amount),
      date: date ? new Date(date) : new Date(),
      description: description || `Contribution to ${savingsGoal.name}`
    });
    
    await contribution.save();
    
    // Update savings goal current amount
    savingsGoal.currentAmount += parseFloat(amount);
    await savingsGoal.save();
    
    // Populate the contribution for response
    await contribution.populate('savingsGoalId', 'name targetAmount');
    
    res.status(201).json(contribution);
  } catch (error) {
    console.error('Error creating contribution:', error);
    res.status(500).json({ error: 'Failed to create contribution' });
  }
});

// Update contribution
router.put('/:id', auth, async (req, res) => {
  try {
    const { amount, date, description } = req.body;
    
    const contribution = await Contribution.findOne({ 
      _id: req.params.id, 
      userId: req.user.id 
    });
    
    if (!contribution) {
      return res.status(404).json({ error: 'Contribution not found' });
    }
    
    const oldAmount = contribution.amount;
    
    // Update contribution
    if (amount !== undefined) contribution.amount = parseFloat(amount);
    if (date !== undefined) contribution.date = new Date(date);
    if (description !== undefined) contribution.description = description;
    
    await contribution.save();
    
    // Update savings goal current amount if amount changed
    if (amount !== undefined && amount !== oldAmount) {
      const savingsGoal = await SavingsGoal.findById(contribution.savingsGoalId);
      if (savingsGoal) {
        savingsGoal.currentAmount = savingsGoal.currentAmount - oldAmount + parseFloat(amount);
        await savingsGoal.save();
      }
    }
    
    await contribution.populate('savingsGoalId', 'name targetAmount');
    
    res.json(contribution);
  } catch (error) {
    console.error('Error updating contribution:', error);
    res.status(500).json({ error: 'Failed to update contribution' });
  }
});

// Delete contribution
router.delete('/:id', auth, async (req, res) => {
  try {
    const contribution = await Contribution.findOne({ 
      _id: req.params.id, 
      userId: req.user.id 
    });
    
    if (!contribution) {
      return res.status(404).json({ error: 'Contribution not found' });
    }
    
    // Update savings goal current amount
    const savingsGoal = await SavingsGoal.findById(contribution.savingsGoalId);
    if (savingsGoal) {
      savingsGoal.currentAmount -= contribution.amount;
      await savingsGoal.save();
    }
    
    await Contribution.findByIdAndDelete(req.params.id);
    
    res.json({ message: 'Contribution deleted successfully' });
  } catch (error) {
    console.error('Error deleting contribution:', error);
    res.status(500).json({ error: 'Failed to delete contribution' });
  }
});

// Get contribution statistics
router.get('/stats', auth, async (req, res) => {
  try {
    const stats = await Contribution.getContributionStats(req.user.id);
    res.json(stats);
  } catch (error) {
    console.error('Error fetching contribution stats:', error);
    res.status(500).json({ error: 'Failed to fetch contribution statistics' });
  }
});

// Get monthly contribution totals
router.get('/monthly', auth, async (req, res) => {
  try {
    const monthlyTotals = await Contribution.getMonthlyTotals(req.user.id);
    res.json(monthlyTotals);
  } catch (error) {
    console.error('Error fetching monthly contributions:', error);
    res.status(500).json({ error: 'Failed to fetch monthly contributions' });
  }
});

module.exports = router;
