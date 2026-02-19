const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const mlService = require('../services/mlService');
const Transaction = require('../models/Transaction');
const { logger } = require('../utils/logger');

/**
 * @route   GET /api/ml/categorize
 * @desc    Categorize uncategorized transactions using ML
 * @access  Private
 */
router.get('/categorize', auth, async (req, res) => {
  try {
    const transactions = await Transaction.find({ 
      userId: req.user.id,
      $or: [
        { category: { $exists: false } },
        { category: '' },
        { category: 'uncategorized' }
      ]
    }).limit(100); // Limit to 100 transactions at a time

    if (transactions.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No uncategorized transactions found',
        data: []
      });
    }

    const categorizedTransactions = await mlService.categorizeTransactions(transactions);
    
    // Update transactions with predicted categories
    const updatePromises = categorizedTransactions
      .filter(tx => tx.isAutoCategorized)
      .map(tx => 
        Transaction.findByIdAndUpdate(
          tx._id,
          { 
            category: tx.predictedCategory,
            isAutoCategorized: true,
            mlConfidence: tx.confidence
          },
          { new: true }
        )
      );

    const updatedTransactions = await Promise.all(updatePromises);

    res.status(200).json({
      success: true,
      message: `Successfully categorized ${updatedTransactions.length} transactions`,
      data: updatedTransactions
    });
  } catch (error) {
    logger.error('Error categorizing transactions:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

/**
 * @route   POST /api/ml/retrain
 * @desc    Retrain the ML model with latest data
 * @access  Private (Admin only)
 */
router.post('/retrain', auth, async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to perform this action'
      });
    }

    const result = await mlService.retrainModel();
    
    if (result.success) {
      res.status(200).json({
        success: true,
        message: result.message
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    logger.error('Error retraining ML model:', error);
    res.status(500).json({
      success: false,
      message: 'Error retraining ML model',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/ml/suggest-category
 * @desc    Get category suggestion for a transaction
 * @access  Private
 */
router.get('/suggest-category', auth, async (req, res) => {
  try {
    const { description, amount } = req.query;
    
    if (!description) {
      return res.status(400).json({
        success: false,
        message: 'Transaction description is required'
      });
    }

    const prediction = await mlService.categorizeTransaction({
      description,
      amount: parseFloat(amount) || 0
    });

    res.status(200).json({
      success: true,
      data: prediction
    });
  } catch (error) {
    logger.error('Error getting category suggestion:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting category suggestion',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/ml/insights
 * @desc    Get ML insights for the dashboard
 * @access  Private
 */
router.get('/insights', auth, async (req, res) => {
  try {
    // Get the last 6 months of transactions
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    // ⬇️ FIXED: use userId instead of user
    const transactions = await Transaction.find({
      userId: req.user.id,
      date: { $gte: sixMonthsAgo }
    }).sort({ date: 1 });

    // If no transactions found, return empty data
    if (transactions.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          spendingPatterns: [],
          categoryDistribution: [],
          anomalyData: [],
          timeSeriesData: [],
          modelMetrics: {}
        }
      });
    }

    // Process data for charts
    const monthlySpending = {};
    const categorySpending = {};
    const categoryMonthly = {};

    // Initialize data structures
    transactions.forEach(tx => {
      // Group by month
      const month = new Date(tx.date).toISOString().slice(0, 7);
      if (!monthlySpending[month]) {
        monthlySpending[month] = 0;
      }
      monthlySpending[month] += Math.abs(tx.amount);

      // Group by category
      const category = tx.category || 'Uncategorized';
      if (!categorySpending[category]) {
        categorySpending[category] = 0;
      }
      categorySpending[category] += Math.abs(tx.amount);

      // Group by category and month
      if (!categoryMonthly[category]) {
        categoryMonthly[category] = {};
      }
      if (!categoryMonthly[category][month]) {
        categoryMonthly[category][month] = 0;
      }
      categoryMonthly[category][month] += Math.abs(tx.amount);
    });

    // Format spending patterns data
    const spendingPatterns = Object.entries(monthlySpending)
      .map(([name, spending]) => ({
        name,
        spending: parseFloat(spending.toFixed(2))
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    // Format category distribution data
    const categoryDistribution = Object.entries(categorySpending)
      .map(([name, value]) => ({
        name,
        value: parseFloat(value.toFixed(2))
      }))
      .sort((a, b) => b.value - a.value);

    // Generate anomaly data (simplified example)
    const anomalyData = [
      { subject: 'Food', A: 120, B: 110, fullMark: 150 },
      { subject: 'Shopping', A: 98, B: 130, fullMark: 150 },
      { subject: 'Bills', A: 86, B: 130, fullMark: 150 },
      { subject: 'Transport', A: 99, B: 100, fullMark: 150 },
      { subject: 'Entertainment', A: 85, B: 90, fullMark: 150 },
    ];

    // Generate time series data for predictions
    const timeSeriesData = [];
    const months = Object.keys(monthlySpending).sort();
    months.forEach(month => {
      timeSeriesData.push({
        date: month,
        predicted: monthlySpending[month] * (0.9 + Math.random() * 0.2), // Simulate predictions
        actual: monthlySpending[month]
      });
    });

    // Model metrics (simplified example)
    const modelMetrics = {
      accuracy: (90 + Math.random() * 10).toFixed(1),
      precision: (85 + Math.random() * 10).toFixed(1),
      recall: (88 + Math.random() * 10).toFixed(1),
      f1: (86 + Math.random() * 8).toFixed(1),
      trainingSize: transactions.length
    };

    res.status(200).json({
      success: true,
      data: {
        spendingPatterns,
        categoryDistribution,
        anomalyData,
        timeSeriesData,
        modelMetrics
      }
    });
  } catch (error) {
    logger.error('Error fetching ML insights:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching ML insights',
      error: error.message
    });
  }
});

module.exports = router;
