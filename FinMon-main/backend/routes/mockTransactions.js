const express = require('express');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const auth = require('../middleware/auth');
const transactionCategorizer = require('../utils/transactionCategorizer');

const router = express.Router();

// Mock transaction templates
const mockTransactionTemplates = [
  { name: 'Nitu Restaurant', merchantName: 'Nitu Restaurant', category: ['Food and Drink', 'Restaurants'], amount: 25.50 },
  { name: 'Nitu Grocery Store', merchantName: 'Nitu Grocery', category: ['Shops', 'Supermarkets and Groceries'], amount: 67.89 },
  { name: 'Payment to Nitu', merchantName: 'Nitu', category: ['Payment', 'Deposit'], amount: 150.00 },
  { name: 'Nitu Coffee Shop', merchantName: 'Nitu Coffee', category: ['Food and Drink', 'Coffee Shop'], amount: 8.75 },
  { name: 'Nitu Electronics', merchantName: 'Nitu Electronics', category: ['Shops', 'Electronics'], amount: 299.99 },
  { name: 'Starbucks', merchantName: 'Starbucks', category: ['Food and Drink', 'Coffee Shop'], amount: 12.45 },
  { name: 'Amazon Purchase', merchantName: 'Amazon', category: ['Shops', 'Online'], amount: 89.99 },
  { name: 'Uber Ride', merchantName: 'Uber', category: ['Transportation', 'Taxi'], amount: 18.50 },
  { name: 'Netflix Subscription', merchantName: 'Netflix', category: ['Service', 'Entertainment'], amount: 15.99 },
  { name: 'Shell Gas Station', merchantName: 'Shell', category: ['Transportation', 'Gas Stations'], amount: 45.00 },
  { name: 'Target Purchase', merchantName: 'Target', category: ['Shops', 'Department Stores'], amount: 78.32 },
  { name: 'McDonald\'s', merchantName: 'McDonald\'s', category: ['Food and Drink', 'Fast Food'], amount: 9.87 },
  { name: 'Walmart Grocery', merchantName: 'Walmart', category: ['Shops', 'Supermarkets and Groceries'], amount: 125.67 },
  { name: 'Apple Store', merchantName: 'Apple', category: ['Shops', 'Electronics'], amount: 199.00 },
  { name: 'Zara Clothing', merchantName: 'Zara', category: ['Shops', 'Clothing and Accessories'], amount: 85.50 }
];

// Generate mock transactions
router.post('/generate', auth, async (req, res) => {
  try {
    console.log('Generating mock transactions for user:', req.user._id);
    const { count = 50 } = req.body;
    const generatedTransactions = [];
    let totalDebit = 0;
    
    for (let i = 0; i < count; i++) {
      const template = mockTransactionTemplates[Math.floor(Math.random() * mockTransactionTemplates.length)];
      
      // Generate random date within last 6 months
      const randomDate = new Date();
      randomDate.setDate(randomDate.getDate() - Math.floor(Math.random() * 180));
      
      // Add some randomness to amount
      const baseAmount = template.amount;
      const randomAmount = baseAmount + (Math.random() - 0.5) * (baseAmount * 0.3);
      
      // Use ML categorization with fallback
      let mlCategory = 'other';
      try {
        mlCategory = transactionCategorizer.categorizeTransaction(
          template.name,
          template.merchantName,
          template.category
        );
      } catch (categorizerError) {
        console.log('Categorizer error, using fallback:', categorizerError.message);
        // Map category to simple ML category
        if (template.category[0].toLowerCase().includes('food')) mlCategory = 'food';
        else if (template.category[0].toLowerCase().includes('shop')) mlCategory = 'shopping';
        else if (template.category[0].toLowerCase().includes('transport')) mlCategory = 'travel';
        else if (template.category[0].toLowerCase().includes('service')) mlCategory = 'bills';
      }
      
      const expenseAmount = -parseFloat(randomAmount.toFixed(2));

      const mockTransaction = new Transaction({
        userId: req.user._id,
        accountId: `mock_account_${Math.floor(Math.random() * 3) + 1}`,
        transactionId: `mock_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`,
        amount: expenseAmount, // negative for expense
        date: randomDate,
        name: template.name,
        merchantName: template.merchantName,
        category: template.category,
        subcategory: template.category[1] || template.category[0],
        mlCategory: mlCategory,
        type: 'debit',
        pending: false,
        accountOwner: null
      });
      
      await mockTransaction.save();
      generatedTransactions.push(mockTransaction);
      totalDebit += Math.abs(expenseAmount);
      console.log(`Generated transaction ${i + 1}: ${template.name}`);
    }
    // Reduce user's current balance by totalDebit
    const user = await User.findById(req.user._id);
    if (user) {
      const prev = user.currentBalance || 0;
      user.currentBalance = Math.max(0, prev - totalDebit);
      await user.save();
    }

    console.log(`Successfully generated ${generatedTransactions.length} mock transactions, debited total ₹${totalDebit}`);
    res.json({
      message: `Generated ${generatedTransactions.length} mock transactions and debited ₹${totalDebit.toFixed(2)} from your balance`,
      updatedBalance: user?.currentBalance || 0,
      transactions: generatedTransactions.slice(0, 10) // Return first 10 as preview
    });
  } catch (error) {
    console.error('Error generating mock transactions:', error);
    console.error('Error details:', error.stack);
    res.status(500).json({ 
      message: 'Failed to generate mock transactions',
      error: error.message 
    });
  }
});

// Clear all mock transactions
router.delete('/clear', auth, async (req, res) => {
  try {
    const result = await Transaction.deleteMany({ 
      userId: req.user._id,
      transactionId: { $regex: /^mock_/ }
    });
    
    res.json({
      message: `Cleared ${result.deletedCount} mock transactions`
    });
  } catch (error) {
    console.error('Error clearing mock transactions:', error);
    res.status(500).json({ message: 'Failed to clear mock transactions' });
  }
});

module.exports = router;
