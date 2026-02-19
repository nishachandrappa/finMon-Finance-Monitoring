const express = require('express');
const router = express.Router();
const Alert = require('../models/Alert');
const auth = require('../middleware/auth');

// Get all alerts for the authenticated user
router.get('/', auth, async (req, res) => {
  try {
    const { limit = 10, page = 1, unreadOnly = false } = req.query;
    
    const query = { userId: req.user.id };
    if (unreadOnly === 'true') {
      query.isRead = false;
    }
    
    const alerts = await Alert.find(query)
      .populate('budgetId', 'category limit period')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));
    
    const totalAlerts = await Alert.countDocuments(query);
    const unreadCount = await Alert.countDocuments({ userId: req.user.id, isRead: false });
    
    res.json({
      alerts,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalAlerts / parseInt(limit)),
        totalAlerts,
        unreadCount
      }
    });
  } catch (error) {
    console.error('Error fetching alerts:', error);
    res.status(500).json({ error: 'Failed to fetch alerts' });
  }
});

// Mark alert as read
router.put('/:id/read', auth, async (req, res) => {
  try {
    const alert = await Alert.findOne({ 
      _id: req.params.id, 
      userId: req.user.id 
    });
    
    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }
    
    alert.isRead = true;
    await alert.save();
    
    res.json({ message: 'Alert marked as read' });
  } catch (error) {
    console.error('Error marking alert as read:', error);
    res.status(500).json({ error: 'Failed to mark alert as read' });
  }
});

// Mark all alerts as read
router.put('/read-all', auth, async (req, res) => {
  try {
    await Alert.updateMany(
      { userId: req.user.id, isRead: false },
      { isRead: true }
    );
    
    res.json({ message: 'All alerts marked as read' });
  } catch (error) {
    console.error('Error marking all alerts as read:', error);
    res.status(500).json({ error: 'Failed to mark all alerts as read' });
  }
});

// Delete an alert
router.delete('/:id', auth, async (req, res) => {
  try {
    const alert = await Alert.findOneAndDelete({ 
      _id: req.params.id, 
      userId: req.user.id 
    });
    
    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }
    
    res.json({ message: 'Alert deleted successfully' });
  } catch (error) {
    console.error('Error deleting alert:', error);
    res.status(500).json({ error: 'Failed to delete alert' });
  }
});

// Get alert statistics
router.get('/stats', auth, async (req, res) => {
  try {
    const totalAlerts = await Alert.countDocuments({ userId: req.user.id });
    const unreadAlerts = await Alert.countDocuments({ userId: req.user.id, isRead: false });
    const todayAlerts = await Alert.countDocuments({
      userId: req.user.id,
      createdAt: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) }
    });
    
    const alertsByType = await Alert.aggregate([
      { $match: { userId: req.user.id } },
      { $group: { _id: '$type', count: { $sum: 1 } } }
    ]);
    
    const alertsBySeverity = await Alert.aggregate([
      { $match: { userId: req.user.id } },
      { $group: { _id: '$severity', count: { $sum: 1 } } }
    ]);
    
    res.json({
      totalAlerts,
      unreadAlerts,
      todayAlerts,
      alertsByType,
      alertsBySeverity
    });
  } catch (error) {
    console.error('Error fetching alert stats:', error);
    res.status(500).json({ error: 'Failed to fetch alert statistics' });
  }
});

module.exports = router;
