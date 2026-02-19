// backend/routes/assistantRoutes.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Transaction = require('../models/Transaction');

/**
 * Helper: get total debit (expense) between two dates
 */
async function getTotalSpent(userId, fromDate, toDate) {
  const result = await Transaction.aggregate([
    {
      $match: {
        userId,
        type: 'debit',
        date: { $gte: fromDate, $lte: toDate }
      }
    },
    {
      $group: {
        _id: null,
        total: { $sum: '$amount' }
      }
    }
  ]);

  return result.length ? result[0].total : 0;
}

/**
 * Helper: get category-wise spending in a period
 */
async function getCategorySpend(userId, fromDate, toDate) {
  const result = await Transaction.aggregate([
    {
      $match: {
        userId,
        type: 'debit',
        date: { $gte: fromDate, $lte: toDate }
      }
    },
    {
      $group: {
        _id: '$category',
        total: { $sum: '$amount' }
      }
    },
    {
      $sort: { total: -1 }
    }
  ]);

  return result.map(r => ({
    category: r._id || 'Uncategorized',
    total: r.total
  }));
}

/**
 * POST /api/assistant/chat
 * Body: { message: string }
 */
router.post('/chat', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { message } = req.body || {};
    const userMsg = (message || '').toLowerCase();

    if (!message) {
      return res.json({
        reply: "Hi! Ask me about your spending — for example, 'How much did I spend this week?' or 'Show my food expenses last month.'"
      });
    }

    const now = new Date();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(now.getDate() - 7);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(now.getDate() - 30);

    // ---- 1. Weekly spend ----
    if (userMsg.includes('this week') || userMsg.includes('last 7 days') || userMsg.includes('week')) {
      const totalWeek = await getTotalSpent(userId, sevenDaysAgo, now);
      return res.json({
        reply: `In the last 7 days, you've spent approximately ₹${Math.round(totalWeek).toLocaleString()}.`
      });
    }

    // ---- 2. Monthly spend ----
    if (userMsg.includes('this month') || userMsg.includes('last 30 days') || userMsg.includes('month')) {
      const totalMonth = await getTotalSpent(userId, thirtyDaysAgo, now);
      return res.json({
        reply: `In the last 30 days, your total spending is around ₹${Math.round(totalMonth).toLocaleString()}.`
      });
    }

    // ---- 3. Category spend (simple keyword check) ----
    // e.g. "food", "shopping", "bills", "travel"
    const knownCategories = ['food', 'shopping', 'bills', 'travel', 'entertainment'];
    const foundCat = knownCategories.find(cat => userMsg.includes(cat));

    if (foundCat && (userMsg.includes('spent') || userMsg.includes('spending'))) {
      const catSpends = await getCategorySpend(userId, thirtyDaysAgo, now);
      const cat = catSpends.find(c => (c.category || '').toLowerCase() === foundCat);

      if (cat) {
        return res.json({
          reply: `In roughly the last month, you spent about ₹${Math.round(cat.total).toLocaleString()} on ${foundCat}.`
        });
      } else {
        return res.json({
          reply: `I couldn't find much recent spending in the "${foundCat}" category for the last month.`
        });
      }
    }

    // ---- 4. Saving tips based on categories ----
    if (userMsg.includes('tip') || userMsg.includes('save') || userMsg.includes('saving')) {
      const catSpends = await getCategorySpend(userId, thirtyDaysAgo, now);
      const total = catSpends.reduce((sum, c) => sum + c.total, 0);

      if (!total) {
        return res.json({
          reply: "I don't see enough recent spending yet. Once you have more transactions, I'll be able to give personalized saving tips."
        });
      }

      const top = catSpends[0];
      let tip = `Your highest spending in the last month is in "${top.category}" (around ₹${Math.round(top.total).toLocaleString()}). `;

      if (top.category && top.category.toLowerCase() === 'food') {
        tip += 'You could reduce ordering food outside and try cooking at home a bit more 🍲.';
      } else if (top.category && top.category.toLowerCase() === 'shopping') {
        tip += 'Try setting a monthly shopping limit and avoiding impulse buys 🛍️.';
      } else if (top.category && top.category.toLowerCase() === 'travel') {
        tip += 'Consider planning trips in advance and using passes/carpooling when possible 🚗.';
      } else if (top.category && top.category.toLowerCase() === 'bills') {
        tip += 'Review your subscriptions and plans — you might be able to cut some recurring costs 💡.';
      } else {
        tip += 'If you want, we can set budgets or alerts for this category to keep it under control ✅.';
      }

      return res.json({ reply: tip });
    }

    // ---- 5. Generic finance assistant reply ----
    if (
      userMsg.includes('spend') ||
      userMsg.includes('transaction') ||
      userMsg.includes('budget') ||
      userMsg.includes('expense')
    ) {
      return res.json({
        reply:
          "I'm your personal finance assistant. You can ask things like:\n" +
          "• 'How much did I spend this week?'\n" +
          "• 'Show my spending this month'\n" +
          "• 'How much did I spend on food?'\n" +
          "• 'Give me saving tips based on my spending.'"
      });
    }

    // ---- 6. Default small-talk style reply ----
    return res.json({
      reply:
        "I’m mainly trained to help with your money and spending. Try asking:\n" +
        "‘How much did I spend this month?’ or ‘Any saving tips for me?’"
    });
  } catch (err) {
    console.error('Assistant chat error:', err);
    return res.status(500).json({
      reply: "Sorry, something went wrong while analysing your data. Please try again in a bit."
    });
  }
});

module.exports = router;
