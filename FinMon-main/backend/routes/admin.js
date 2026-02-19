const express = require('express');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const Alert = require('../models/Alert');
const SavingsGoal = require('../models/SavingsGoal');
const Contribution = require('../models/Contribution');
const auth = require('../middleware/auth');

const router = express.Router();

// Delete user and all associated data
router.delete('/delete-user/:email', auth, async (req, res) => {
  try {
    const { email } = req.params;
    
    console.log(`Attempting to delete user: ${email}`);
    
    // Find the user to delete
    const userToDelete = await User.findOne({ email: email.toLowerCase() });
    if (!userToDelete) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const userId = userToDelete._id;
    console.log(`Found user with ID: ${userId}`);
    
    // Delete all associated data
    const deletionResults = {};
    
    // Delete transactions
    const transactionResult = await Transaction.deleteMany({ userId });
    deletionResults.transactions = transactionResult.deletedCount;
    console.log(`Deleted ${transactionResult.deletedCount} transactions`);
    
    // Delete budgets
    const budgetResult = await Budget.deleteMany({ userId });
    deletionResults.budgets = budgetResult.deletedCount;
    console.log(`Deleted ${budgetResult.deletedCount} budgets`);
    
    // Delete alerts
    const alertResult = await Alert.deleteMany({ userId });
    deletionResults.alerts = alertResult.deletedCount;
    console.log(`Deleted ${alertResult.deletedCount} alerts`);
    
    // Delete savings goals
    const savingsGoalResult = await SavingsGoal.deleteMany({ userId });
    deletionResults.savingsGoals = savingsGoalResult.deletedCount;
    console.log(`Deleted ${savingsGoalResult.deletedCount} savings goals`);
    
    // Delete contributions
    const contributionResult = await Contribution.deleteMany({ userId });
    deletionResults.contributions = contributionResult.deletedCount;
    console.log(`Deleted ${contributionResult.deletedCount} contributions`);
    
    // Finally, delete the user account
    await User.findByIdAndDelete(userId);
    console.log(`Deleted user account: ${email}`);
    
    res.json({
      message: `Successfully deleted user ${email} and all associated data`,
      deletedData: {
        user: email,
        ...deletionResults
      }
    });
    
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ 
      message: 'Failed to delete user',
      error: error.message 
    });
  }
});

// List all users (for admin purposes)
router.get('/users', auth, async (req, res) => {
  try {
    const users = await User.find({}, 'email name createdAt').sort({ createdAt: -1 });
    res.json({ users });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ message: 'Failed to fetch users' });
  }
});

module.exports = router;
