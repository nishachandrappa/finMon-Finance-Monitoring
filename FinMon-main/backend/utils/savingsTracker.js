const SavingsGoal = require('../models/SavingsGoal');
const Contribution = require('../models/Contribution');
const Alert = require('../models/Alert');

class SavingsTracker {
  // Detect potential savings contributions from Plaid transactions
  static async detectContributions(userId, transactions) {
    try {
      const activeGoals = await SavingsGoal.find({ userId, isActive: true, isCompleted: false });
      if (activeGoals.length === 0) return;

      // Keywords that might indicate savings transfers
      const savingsKeywords = [
        'savings', 'save', 'emergency fund', 'vacation fund', 'goal',
        'transfer to savings', 'automatic transfer', 'recurring transfer'
      ];

      for (const transaction of transactions) {
        // Look for transfers to savings accounts or with savings-related descriptions
        const description = transaction.name?.toLowerCase() || '';
        const isSavingsRelated = savingsKeywords.some(keyword => description.includes(keyword));
        
        // Check for positive amounts (money going into savings)
        const isPositiveTransfer = transaction.amount < 0; // Plaid uses negative for outflows from checking
        
        if (isSavingsRelated && isPositiveTransfer) {
          await this.suggestContribution(userId, transaction, activeGoals);
        }

      // Mid-period warning: when at least half the period elapsed but progress < 50%
      if (daysElapsed >= Math.floor(totalDurationDays / 2) && progressPercentage < 50 && daysRemaining > 0) {
        const recentAlert = await Alert.findOne({
          userId,
          type: 'savings_mid_period_warning',
          'data.savingsGoalId': goal._id,
          createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
        });
        if (!recentAlert) {
          await Alert.create({
            userId,
            type: 'savings_mid_period_warning',
            message: `You're halfway to the deadline for "${goal.name}" but only at ${progressPercentage}%. Consider increasing contributions.`,
            severity: 'warning',
            data: { savingsGoalId: goal._id, progressPercentage, daysElapsed, totalDurationDays }
          });
        }
      }
      }
    } catch (error) {
      console.error('Error detecting savings contributions:', error);
    }
  }

  // Suggest a transaction as a potential contribution
  static async suggestContribution(userId, transaction, goals) {
    try {
      const amount = Math.abs(transaction.amount);
      
      // Find the most likely goal for this contribution
      const suggestedGoal = this.findBestMatchingGoal(transaction, goals);
      
      if (suggestedGoal) {
        // Check if we already processed this transaction
        const existingContribution = await Contribution.findOne({
          transactionId: transaction.transaction_id
        });
        
        if (!existingContribution) {
          // Create a suggested contribution alert
          await Alert.create({
            userId,
            type: 'savings_contribution_detected',
            message: `Potential savings contribution of $${amount.toFixed(2)} detected for "${suggestedGoal.name}". Would you like to add this to your goal?`,
            severity: 'info',
            data: {
              savingsGoalId: suggestedGoal._id,
              transactionId: transaction.transaction_id,
              amount,
              description: transaction.name,
              date: transaction.date
            }
          });
        }
      }
    } catch (error) {
      console.error('Error suggesting contribution:', error);
    }
  }

  // Find the best matching goal for a transaction
  static findBestMatchingGoal(transaction, goals) {
    const description = transaction.name?.toLowerCase() || '';
    
    // Try to match by goal name in transaction description
    for (const goal of goals) {
      const goalName = goal.name.toLowerCase();
      if (description.includes(goalName)) {
        return goal;
      }
    }
    
    // Try to match by category keywords
    const categoryKeywords = {
      emergency: ['emergency', 'urgent', 'fund'],
      vacation: ['vacation', 'travel', 'trip', 'holiday'],
      house: ['house', 'home', 'mortgage', 'down payment'],
      car: ['car', 'vehicle', 'auto'],
      education: ['education', 'school', 'college', 'tuition'],
      retirement: ['retirement', '401k', 'ira', 'pension']
    };
    
    for (const goal of goals) {
      const keywords = categoryKeywords[goal.category] || [];
      if (keywords.some(keyword => description.includes(keyword))) {
        return goal;
      }
    }
    
    // Return highest priority goal if no specific match
    return goals.sort((a, b) => {
      const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    })[0];
  }

  // Check all active goals for behind-schedule alerts
  static async checkGoalProgress(userId) {
    try {
      const activeGoals = await SavingsGoal.find({ userId, isActive: true, isCompleted: false });
      
      for (const goal of activeGoals) {
        await this.checkGoalStatus(userId, goal);
      }
    } catch (error) {
      console.error('Error checking goal progress:', error);
    }
  }

  // Check individual goal status and create alerts if needed
  static async checkGoalStatus(userId, goal) {
    try {
      const now = new Date();
      const daysRemaining = goal.daysRemaining;
      const progressPercentage = goal.progressPercentage;
      const createdAt = new Date(goal.createdAt || goal._id.getTimestamp?.() || now);
      const totalDurationDays = Math.max(1, Math.ceil((new Date(goal.targetDate) - createdAt) / (1000 * 60 * 60 * 24)));
      const daysElapsed = Math.max(0, Math.ceil((now - createdAt) / (1000 * 60 * 60 * 24)));
      
      // Check if goal is behind schedule
      if (daysRemaining > 0 && daysRemaining <= 30 && progressPercentage < 80) {
        // Check if we already sent this alert recently
        const recentAlert = await Alert.findOne({
          userId,
          type: 'savings_behind_schedule',
          'data.savingsGoalId': goal._id,
          createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Within last 7 days
        });
        
        if (!recentAlert) {
          await Alert.create({
            userId,
            type: 'savings_behind_schedule',
            message: `Your "${goal.name}" savings goal is behind schedule. You're at ${progressPercentage}% with ${daysRemaining} days remaining.`,
            severity: 'warning',
            data: { savingsGoalId: goal._id, progressPercentage, daysRemaining }
          });
        }
      }
      
      // Check if goal is overdue
      if (daysRemaining < 0 && !goal.isCompleted) {
        const recentAlert = await Alert.findOne({
          userId,
          type: 'savings_goal_overdue',
          'data.savingsGoalId': goal._id,
          createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
        });
        
        if (!recentAlert) {
          await Alert.create({
            userId,
            type: 'savings_goal_overdue',
            message: `Your "${goal.name}" savings goal is overdue. Consider extending the deadline or increasing contributions.`,
            severity: 'error',
            data: { savingsGoalId: goal._id, daysOverdue: Math.abs(daysRemaining) }
          });
        }
      }
      
      // Check for oversaving (more than 110% of target)
      if (progressPercentage > 110) {
        const recentAlert = await Alert.findOne({
          userId,
          type: 'savings_oversaving',
          'data.savingsGoalId': goal._id,
          createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } // Within last 30 days
        });
        
        if (!recentAlert) {
          const excess = goal.currentAmount - goal.targetAmount;
          await Alert.create({
            userId,
            type: 'savings_oversaving',
            message: `Great job! You've exceeded your "${goal.name}" goal by $${excess.toFixed(2)}. Consider creating a new goal or reallocating funds.`,
            severity: 'success',
            data: { savingsGoalId: goal._id, excessAmount: excess }
          });
        }
      }
      
      // Check for missed contributions (no contribution in expected timeframe)
      if (goal.autoContributionEnabled && goal.lastContributionDate) {
        const daysSinceLastContribution = Math.floor((now - new Date(goal.lastContributionDate)) / (1000 * 60 * 60 * 24));
        let expectedDays = 30; // Default monthly
        
        if (goal.autoContributionFrequency === 'weekly') expectedDays = 7;
        if (goal.autoContributionFrequency === 'biweekly') expectedDays = 14;
        
        if (daysSinceLastContribution > expectedDays + 3) { // 3 day grace period
          const recentAlert = await Alert.findOne({
            userId,
            type: 'savings_missed_contribution',
            'data.savingsGoalId': goal._id,
            createdAt: { $gte: new Date(Date.now() - expectedDays * 24 * 60 * 60 * 1000) }
          });
          
          if (!recentAlert) {
            await Alert.create({
              userId,
              type: 'savings_missed_contribution',
              message: `You haven't contributed to "${goal.name}" in ${daysSinceLastContribution} days. Your ${goal.autoContributionFrequency} contribution might be overdue.`,
              severity: 'warning',
              data: { savingsGoalId: goal._id, daysSinceLastContribution }
            });
          }
        }
      }
    } catch (error) {
      console.error('Error checking goal status:', error);
    }
  }

  // Process automatic contributions based on schedule
  static async processScheduledContributions(userId) {
    try {
      const goalsWithAutoContribution = await SavingsGoal.find({
        userId,
        isActive: true,
        isCompleted: false,
        autoContributionEnabled: true
      });
      
      for (const goal of goalsWithAutoContribution) {
        await this.processGoalAutoContribution(goal);
      }
    } catch (error) {
      console.error('Error processing scheduled contributions:', error);
    }
  }

  // Process auto contribution for a specific goal
  static async processGoalAutoContribution(goal) {
    try {
      const now = new Date();
      const lastContribution = goal.lastContributionDate ? new Date(goal.lastContributionDate) : null;
      
      if (!lastContribution) return; // No previous contribution to base schedule on
      
      let shouldContribute = false;
      const daysSinceLastContribution = Math.floor((now - lastContribution) / (1000 * 60 * 60 * 24));
      
      switch (goal.autoContributionFrequency) {
        case 'weekly':
          shouldContribute = daysSinceLastContribution >= 7;
          break;
        case 'biweekly':
          shouldContribute = daysSinceLastContribution >= 14;
          break;
        case 'monthly':
          shouldContribute = daysSinceLastContribution >= 30;
          break;
      }
      
      if (shouldContribute && goal.autoContributionAmount > 0) {
        // Create automatic contribution
        const contribution = new Contribution({
          userId: goal.userId,
          savingsGoalId: goal._id,
          amount: goal.autoContributionAmount,
          type: 'automatic',
          source: 'transfer',
          description: `Automatic ${goal.autoContributionFrequency} contribution`,
          contributionDate: now,
          isRecurring: true,
          recurringFrequency: goal.autoContributionFrequency
        });
        
        await contribution.save();
        
        // Create notification
        await Alert.create({
          userId: goal.userId,
          type: 'savings_auto_contribution',
          message: `Automatic contribution of $${goal.autoContributionAmount} added to "${goal.name}".`,
          severity: 'info',
          data: { savingsGoalId: goal._id, amount: goal.autoContributionAmount }
        });
      }
    } catch (error) {
      console.error('Error processing auto contribution:', error);
    }
  }
}

module.exports = SavingsTracker;
