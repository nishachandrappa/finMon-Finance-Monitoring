const Budget = require('../models/Budget');
const Alert = require('../models/Alert');
const Transaction = require('../models/Transaction');

class BudgetTracker {
  // Check all budgets for a user and create alerts if needed
  static async checkUserBudgets(userId) {
    try {
      const budgets = await Budget.find({ userId, isActive: true });
      
      for (const budget of budgets) {
        await this.checkBudgetAndCreateAlert(userId, budget);
      }
    } catch (error) {
      console.error('Error checking user budgets:', error);
    }
  }

  // Check a specific budget and create alert if threshold is exceeded
  static async checkBudgetAndCreateAlert(userId, budget) {
    try {
      const spending = await this.calculateCategorySpending(userId, budget.category, budget.period);
      const percentage = budget.limit > 0 ? Math.round((spending / budget.limit) * 100) : 0;
      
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
        message = `You've exceeded your ${budget.category} budget by ${(percentage - 100).toFixed(1)}%`;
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
      console.log(`Created ${alertType} alert for user ${userId}, category ${budget.category}`);
    } catch (error) {
      console.error('Error checking budget and creating alert:', error);
    }
  }

  // Calculate spending for a category in a period
  static async calculateCategorySpending(userId, category, period = 'monthly') {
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
      amount: { $lt: 0 } // Only expenses (negative amounts)
    };
    // When category is 'overall', do not filter by category
    const query = category === 'overall' ? baseQuery : { ...baseQuery, category };

    const transactions = await Transaction.find(query);
    
    return transactions.reduce((total, transaction) => total + Math.abs(transaction.amount), 0);
  }

  // Get budget status for all categories
  static async getBudgetStatus(userId) {
    try {
      const budgets = await Budget.find({ userId, isActive: true });
      
      const budgetStatus = await Promise.all(budgets.map(async (budget) => {
        const spending = await this.calculateCategorySpending(userId, budget.category, budget.period);
        const percentage = budget.limit > 0 ? Math.round((spending / budget.limit) * 100) : 0;
        
        return {
          category: budget.category,
          limit: budget.limit,
          spent: spending,
          percentage,
          remaining: Math.max(0, budget.limit - spending),
          status: percentage >= 100 ? 'exceeded' : percentage >= budget.notifyThreshold ? 'warning' : 'good',
          period: budget.period
        };
      }));
      
      return budgetStatus;
    } catch (error) {
      console.error('Error getting budget status:', error);
      return [];
    }
  }

  // Check if a new transaction triggers any budget alerts
  static async checkTransactionImpact(userId, transaction) {
    try {
      if (transaction.amount >= 0) return; // Only check expenses
      
      // Check category-specific budget
      const [categoryBudget, overallBudget] = await Promise.all([
        Budget.findOne({ userId, category: transaction.category, isActive: true }),
        Budget.findOne({ userId, category: 'overall', isActive: true })
      ]);
      
      if (categoryBudget) {
        await this.checkBudgetAndCreateAlert(userId, categoryBudget);
      }
      if (overallBudget) {
        await this.checkBudgetAndCreateAlert(userId, overallBudget);
      }
    } catch (error) {
      console.error('Error checking transaction impact on budgets:', error);
    }
  }

  // Create achievement alert when user stays under budget
  static async checkBudgetAchievements(userId) {
    try {
      const budgets = await Budget.find({ userId, isActive: true });
      const now = new Date();
      
      for (const budget of budgets) {
        const spending = await this.calculateCategorySpending(userId, budget.category, budget.period);
        const percentage = budget.limit > 0 ? Math.round((spending / budget.limit) * 100) : 0;
        
        // Check if it's the end of the period and user stayed under budget
        let isEndOfPeriod = false;
        
        if (budget.period === 'weekly') {
          const dayOfWeek = now.getDay();
          isEndOfPeriod = dayOfWeek === 0; // Sunday
        } else {
          const tomorrow = new Date(now);
          tomorrow.setDate(now.getDate() + 1);
          isEndOfPeriod = tomorrow.getMonth() !== now.getMonth(); // Last day of month
        }
        
        if (isEndOfPeriod && percentage < 100) {
          // Check if we already created an achievement alert for this period
          const existingAlert = await Alert.findOne({
            userId,
            budgetId: budget._id,
            type: 'goal_achieved',
            createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Last 7 days
          });
          
          if (!existingAlert) {
            const alert = new Alert({
              userId,
              budgetId: budget._id,
              type: 'goal_achieved',
              category: budget.category,
              message: `Great job! You stayed within your ${budget.category} budget this ${budget.period}`,
              severity: 'low',
              data: {
                spent: spending,
                limit: budget.limit,
                percentage,
                period: budget.period
              }
            });
            
            await alert.save();
          }
        }
      }
    } catch (error) {
      console.error('Error checking budget achievements:', error);
    }
  }
}

module.exports = BudgetTracker;
