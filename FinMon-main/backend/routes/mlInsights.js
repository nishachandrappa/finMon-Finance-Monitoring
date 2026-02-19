const express = require('express');
const axios = require('axios');
const auth = require('../middleware/auth');
const Transaction = require('../models/Transaction');

const router = express.Router();

const ML_BASE_URL = process.env.ML_SERVER_URL || 'http://localhost:8001';

// ---------- Personalized forecast ----------
router.get('/forecast', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const transactions = await Transaction.find({ userId: userId }).select('amount date type category');

    if (!transactions.length) {
      return res.json({ message: 'Not enough data for prediction.' });
    }

    const resp = await axios.post(`${ML_BASE_URL}/ml/forecast`, {
      transactions
    });

    res.json(resp.data);
  } catch (err) {
    console.error('ML Forecast error:', err.message);
    res.status(500).json({ error: 'ML forecast failed' });
  }
});

// ---------- Categorization ----------
router.post('/categorize', auth, async (req, res) => {
  try {
    const resp = await axios.post(`${ML_BASE_URL}/ml/categorize`, req.body);
    res.json(resp.data);
  } catch (err) {
    console.error('ML Categorize error:', err.message);
    res.status(500).json({ error: 'ML categorize failed' });
  }
});

// ---------- Saving tips ----------
router.post('/saving-tips', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const transactions = await Transaction.find({ userId: userId });

    const resp = await axios.post(`${ML_BASE_URL}/ml/saving-tips`, {
      transactions
    });

    res.json(resp.data);
  } catch (err) {
    console.error('ML Saving Tips error:', err.message);
    res.status(500).json({ error: 'ML saving tips failed' });
  }
});

module.exports = router;
