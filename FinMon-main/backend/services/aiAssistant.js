const natural = require('natural');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const SavingsGoal = require('../models/SavingsGoal');
const User = require('../models/User');

class AIFinancialAssistant {
  constructor() {
    this.tokenizer = new natural.WordTokenizer();
    this.stemmer = natural.PorterStemmer;
    this.classifier = new natural.BayesClassifier();
    this.initializeClassifier();
  }

  initializeClassifier() {
    // Expanded training data for intent classification
    const trainingData = [
      // Spending queries - expanded
      { text: 'how much did I spend on groceries', intent: 'spending_analysis' },
      { text: 'show my spending this month', intent: 'spending_analysis' },
      { text: 'what are my biggest expenses', intent: 'spending_analysis' },
      { text: 'spending breakdown by category', intent: 'spending_analysis' },
      { text: 'where did my money go', intent: 'spending_analysis' },
      { text: 'analyze my expenses', intent: 'spending_analysis' },
      { text: 'monthly spending report', intent: 'spending_analysis' },
      { text: 'how much on food this week', intent: 'spending_analysis' },
      { text: 'total spent yesterday', intent: 'spending_analysis' },
      { text: 'spending trends', intent: 'spending_analysis' },
      
      // Budget queries - expanded
      { text: 'am I over budget', intent: 'budget_advice' },
      { text: 'how much can I spend on entertainment', intent: 'budget_advice' },
      { text: 'create a budget for dining out', intent: 'budget_advice' },
      { text: 'budget recommendations', intent: 'budget_advice' },
      { text: 'set budget limit', intent: 'budget_advice' },
      { text: 'budget status', intent: 'budget_advice' },
      { text: 'remaining budget', intent: 'budget_advice' },
      { text: 'budget alerts', intent: 'budget_advice' },
      { text: 'adjust my budget', intent: 'budget_advice' },
      { text: 'budget planning help', intent: 'budget_advice' },
      
      // Payment queries - expanded
      { text: 'pay my electricity bill', intent: 'payment_help' },
      { text: 'send money to John', intent: 'payment_help' },
      { text: 'transfer money between accounts', intent: 'payment_help' },
      { text: 'schedule a payment', intent: 'payment_help' },
      { text: 'pay bills', intent: 'payment_help' },
      { text: 'make payment', intent: 'payment_help' },
      { text: 'send funds', intent: 'payment_help' },
      { text: 'payment history', intent: 'payment_help' },
      { text: 'pending payments', intent: 'payment_help' },
      { text: 'payment options', intent: 'payment_help' },
      
      // Savings queries - expanded
      { text: 'how much have I saved', intent: 'savings_goal' },
      { text: 'create a savings goal', intent: 'savings_goal' },
      { text: 'when will I reach my savings target', intent: 'savings_goal' },
      { text: 'savings progress', intent: 'savings_goal' },
      { text: 'add to savings', intent: 'savings_goal' },
      { text: 'savings recommendations', intent: 'savings_goal' },
      { text: 'emergency fund', intent: 'savings_goal' },
      { text: 'vacation savings', intent: 'savings_goal' },
      { text: 'retirement planning', intent: 'savings_goal' },
      { text: 'save for house', intent: 'savings_goal' },
      
      // Transaction queries - expanded
      { text: 'find transactions at Starbucks', intent: 'transaction_query' },
      { text: 'show recent transactions', intent: 'transaction_query' },
      { text: 'duplicate transactions', intent: 'transaction_query' },
      { text: 'search transactions', intent: 'transaction_query' },
      { text: 'transaction details', intent: 'transaction_query' },
      { text: 'filter transactions', intent: 'transaction_query' },
      { text: 'last purchase', intent: 'transaction_query' },
      { text: 'transaction history', intent: 'transaction_query' },
      { text: 'find specific transaction', intent: 'transaction_query' },
      { text: 'categorize transactions', intent: 'transaction_query' },
      
      // General queries - expanded
      { text: 'financial advice', intent: 'general' },
      { text: 'help me improve my finances', intent: 'general' },
      { text: 'what should I do with my money', intent: 'general' },
      { text: 'hi', intent: 'greeting' },
      { text: 'hello', intent: 'greeting' },
      { text: 'hey', intent: 'greeting' },
      { text: 'good morning', intent: 'greeting' },
      { text: 'how are you', intent: 'greeting' },
      { text: 'thanks', intent: 'gratitude' },
      { text: 'thank you', intent: 'gratitude' },
      { text: 'appreciate it', intent: 'gratitude' },
      { text: 'help', intent: 'help_request' },
      { text: 'what can you do', intent: 'help_request' },
      { text: 'features', intent: 'help_request' },
      { text: 'capabilities', intent: 'help_request' },
      { text: 'financial overview', intent: 'dashboard' },
      { text: 'account summary', intent: 'dashboard' },
      { text: 'financial status', intent: 'dashboard' },
      { text: 'money overview', intent: 'dashboard' }
    ];

    trainingData.forEach(item => {
      this.classifier.addDocument(item.text, item.intent);
    });

    this.classifier.train();
  }

  classifyQuery(query) {
    return this.classifier.classify(query.toLowerCase());
  }

  async processQuery(userId, query) {
    const intent = this.classifyQuery(query);
    const tokens = this.tokenizer.tokenize(query.toLowerCase());
    
    try {
      switch (intent) {
        case 'spending_analysis':
          return await this.handleSpendingAnalysis(userId, query, tokens);
        case 'budget_advice':
          return await this.handleBudgetAdvice(userId, query, tokens);
        case 'payment_help':
          return await this.handlePaymentInfoQuery(userId, query, tokens);
        case 'savings_goal':
          return await this.handleSavingsGoal(userId, query, tokens);
        case 'transaction_query':
          return await this.handleTransactionQuery(userId, query, tokens);
        case 'greeting':
          return await this.handleGreeting(userId, query, tokens);
        case 'gratitude':
          return await this.handleGratitude(userId, query, tokens);
        case 'help_request':
          return await this.handleHelpRequest(userId, query, tokens);
        case 'dashboard':
          return await this.handleDashboard(userId, query, tokens);
        default:
          return await this.handleGeneralQuery(userId, query, tokens);
      }
    } catch (error) {
      console.error('Error processing query:', error);
      return {
        response: "I'm sorry, I encountered an error processing your request. Please try again.",
        intent: 'error',
        data: null
      };
    }
  }

  async handleSpendingAnalysis(userId, query, tokens) {
    const timeframe = this.extractTimeframe(tokens);
    const category = this.extractCategory(tokens);
    
    let dateFilter = {};
    if (timeframe.start && timeframe.end) {
      dateFilter = { date: { $gte: timeframe.start, $lte: timeframe.end } };
    }

    let categoryFilter = {};
    if (category) {
      categoryFilter = { 
        $or: [
          { mlCategory: category },
          { category: { $in: [category] } }
        ]
      };
    }

    const transactions = await Transaction.find({
      userId,
      amount: { $lt: 0 }, // Only expenses
      ...dateFilter,
      ...categoryFilter
    }).sort({ date: -1 });

    const totalSpent = transactions.reduce((sum, t) => sum + Math.abs(t.amount), 0);
    const categoryBreakdown = this.getCategoryBreakdown(transactions);

    let response = '';
    if (category) {
      response = `You've spent $${totalSpent.toFixed(2)} on ${category} ${timeframe.description || 'recently'}.`;
    } else {
      response = `Your total spending ${timeframe.description || 'recently'} is $${totalSpent.toFixed(2)}. `;
      response += `Top categories: ${Object.entries(categoryBreakdown)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 3)
        .map(([cat, amount]) => `${cat}: $${amount.toFixed(2)}`)
        .join(', ')}.`;
    }

    return {
      response,
      intent: 'spending_analysis',
      data: {
        totalSpent,
        categoryBreakdown,
        transactionCount: transactions.length,
        timeframe: timeframe.description
      }
    };
  }

  async handleBudgetAdvice(userId, query, tokens) {
    const budgets = await Budget.find({ userId });
    const currentMonth = new Date();
    currentMonth.setDate(1);
    
    const monthlyTransactions = await Transaction.find({
      userId,
      date: { $gte: currentMonth },
      amount: { $lt: 0 }
    });

    const spending = this.getCategoryBreakdown(monthlyTransactions);
    
    let response = '';
    let recommendations = [];

    if (budgets.length === 0) {
      response = "You don't have any budgets set up yet. I recommend creating budgets for your main spending categories to better track your finances.";
      recommendations = this.generateBudgetRecommendations(spending);
    } else {
      const budgetStatus = budgets.map(budget => {
        const spent = Math.abs(spending[budget.category] || 0);
        const remaining = budget.amount - spent;
        const percentage = (spent / budget.amount) * 100;
        
        return {
          category: budget.category,
          budget: budget.amount,
          spent,
          remaining,
          percentage,
          status: percentage > 100 ? 'over' : percentage > 80 ? 'warning' : 'good'
        };
      });

      const overBudget = budgetStatus.filter(b => b.status === 'over');
      const nearLimit = budgetStatus.filter(b => b.status === 'warning');

      if (overBudget.length > 0) {
        response = `You're over budget in ${overBudget.length} categories: ${overBudget.map(b => `${b.category} (${b.percentage.toFixed(1)}% used)`).join(', ')}. `;
      } else if (nearLimit.length > 0) {
        response = `You're approaching your budget limit in: ${nearLimit.map(b => `${b.category} (${b.percentage.toFixed(1)}% used)`).join(', ')}. `;
      } else {
        response = "You're doing well with your budgets! ";
      }

      recommendations = this.generateSpendingRecommendations(budgetStatus);
    }

    return {
      response: response + (recommendations.length > 0 ? `Recommendations: ${recommendations.join(' ')}` : ''),
      intent: 'budget_advice',
      data: {
        budgets,
        spending,
        recommendations
      }
    };
  }

  async handlePaymentInfoQuery(userId, query, tokens) {
    try {
      // Extract payment information request from natural language
      const paymentIntent = this.extractPaymentIntent(query);
      
      if (paymentIntent.action === 'payment_info' || paymentIntent.action === 'create_payment') {
        // Provide payment information and guide to payment interface
        if (paymentIntent.amount && paymentIntent.recipient) {
          return {
            response: `I can see you want to pay $${paymentIntent.amount} to ${paymentIntent.recipient}. Please use the Payment interface to make this payment with your linked bank accounts. I can only provide information about your payments, not create them.`,
            intent: 'payment_help',
            confidence: 0.9,
            actions: [
              {
                type: 'redirect_to_payment',
                suggestedAmount: paymentIntent.amount,
                suggestedRecipient: paymentIntent.recipient
              }
            ],
            suggestions: [
              'Go to Payment interface',
              'View account balances',
              'Check payment history'
            ]
          };
        } else {
          return {
            response: `I can help you with payment information and guide you to make payments. For actual payments, use the Payment interface where you can pay using your linked bank accounts with UPI-style transfers.`,
            intent: 'payment_help',
            confidence: 0.8,
            suggestions: [
              'Show recent payments',
              'View upcoming bills', 
              'Check account balances',
              'Go to Payment interface'
            ]
          };
        }
      }

      return {
        response: `I can provide information about your payments and accounts. For making actual payments, please use the Payment interface which supports UPI-style payments with your linked bank accounts.`,
        intent: 'payment_help',
        confidence: 0.7,
        suggestions: [
          'Go to Payment interface',
          'Show payment history',
          'View account balances',
          'Check upcoming bills'
        ]
      };
    } catch (error) {
      console.error('Error in payment info query:', error);
      return {
        response: 'Sorry, I encountered an error. For payments, please use the Payment interface which supports real bank transfers.',
        intent: 'payment_help',
        confidence: 0.5,
        suggestions: ['Go to Payment interface', 'Try again later']
      };
    }
  }

  async handleSavingsGoal(userId, query, tokens) {
    const savingsGoals = await SavingsGoal.find({ userId });
    const amount = this.extractAmount(tokens);
    
    let response = '';
    
    if (savingsGoals.length === 0) {
      response = "You don't have any savings goals set up yet. Setting savings goals is a great way to build financial security. ";
      if (amount) {
        response += `I can help you create a savings goal for $${amount}.`;
      } else {
        response += "I can help you create a savings goal. What would you like to save for?";
      }
    } else {
      const totalSaved = savingsGoals.reduce((sum, goal) => sum + goal.currentAmount, 0);
      const totalTarget = savingsGoals.reduce((sum, goal) => sum + goal.targetAmount, 0);
      const progress = (totalSaved / totalTarget) * 100;
      
      response = `You have ${savingsGoals.length} savings goals with a total of $${totalSaved.toFixed(2)} saved towards $${totalTarget.toFixed(2)} (${progress.toFixed(1)}% complete). `;
      
      const activeGoals = savingsGoals.filter(goal => goal.currentAmount < goal.targetAmount);
      if (activeGoals.length > 0) {
        const nextGoal = activeGoals.sort((a, b) => (a.targetAmount - a.currentAmount) - (b.targetAmount - b.currentAmount))[0];
        const remaining = nextGoal.targetAmount - nextGoal.currentAmount;
        response += `Your closest goal is "${nextGoal.name}" with $${remaining.toFixed(2)} remaining.`;
      }
    }

    return {
      response,
      intent: 'savings_goal',
      data: {
        savingsGoals,
        totalSaved: savingsGoals.reduce((sum, goal) => sum + goal.currentAmount, 0),
        totalTarget: savingsGoals.reduce((sum, goal) => sum + goal.targetAmount, 0)
      }
    };
  }

  async handleTransactionQuery(userId, query, tokens) {
    let filter = { userId };
    const merchant = this.extractMerchant(tokens);
    const amount = this.extractAmount(tokens);
    const timeframe = this.extractTimeframe(tokens);
    
    if (merchant) {
      filter.merchantName = { $regex: merchant, $options: 'i' };
    }
    
    if (amount) {
      filter.amount = { $gte: -amount * 1.1, $lte: -amount * 0.9 }; // 10% tolerance
    }
    
    if (timeframe.start && timeframe.end) {
      filter.date = { $gte: timeframe.start, $lte: timeframe.end };
    }

    const transactions = await Transaction.find(filter)
      .sort({ date: -1 })
      .limit(10);

    let response = '';
    if (transactions.length === 0) {
      response = "I couldn't find any transactions matching your criteria.";
    } else {
      response = `I found ${transactions.length} transaction${transactions.length > 1 ? 's' : ''}`;
      if (merchant) response += ` at ${merchant}`;
      if (amount) response += ` for around $${amount}`;
      response += `. `;
      
      if (transactions.length <= 3) {
        response += transactions.map(t => 
          `$${Math.abs(t.amount).toFixed(2)} at ${t.merchantName || t.name} on ${t.date.toLocaleDateString()}`
        ).join(', ');
      } else {
        response += `Most recent: $${Math.abs(transactions[0].amount).toFixed(2)} at ${transactions[0].merchantName || transactions[0].name} on ${transactions[0].date.toLocaleDateString()}`;
      }
    }

    return {
      response,
      intent: 'transaction_query',
      data: {
        transactions: transactions.slice(0, 5), // Limit data returned
        totalFound: transactions.length
      }
    };
  }

  async handleGeneralQuery(userId, query, tokens) {
    const user = await User.findById(userId);
    const recentTransactions = await Transaction.find({ userId })
      .sort({ date: -1 })
      .limit(30);

    const monthlySpending = Math.abs(recentTransactions
      .filter(t => t.date >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) && t.amount < 0)
      .reduce((sum, t) => sum + t.amount, 0));

    const monthlyIncome = recentTransactions
      .filter(t => t.date >= new Date(Date.now() - 30 * 24 * 60 * 1000) && t.amount > 0)
      .reduce((sum, t) => sum + t.amount, 0);

    let response = `Hi ${user.name || 'there'}! I'm your AI financial assistant. `;
    
    if (monthlySpending > 0) {
      response += `This month you've spent $${monthlySpending.toFixed(2)}`;
      if (monthlyIncome > 0) {
        const savingsRate = ((monthlyIncome - monthlySpending) / monthlyIncome) * 100;
        response += ` and earned $${monthlyIncome.toFixed(2)}, giving you a ${savingsRate.toFixed(1)}% savings rate. `;
      } else {
        response += `. `;
      }
    }

    response += "I can help you with spending analysis, budget advice, payments, savings goals, and transaction queries. What would you like to know?";

    return {
      response,
      intent: 'general',
      data: {
        monthlySpending,
        monthlyIncome,
        savingsRate: monthlyIncome > 0 ? ((monthlyIncome - monthlySpending) / monthlyIncome) * 100 : 0
      }
    };
  }

  // Helper methods
  extractTimeframe(tokens) {
    const now = new Date();
    
    if (tokens.includes('today')) {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      return { start, end, description: 'today' };
    }
    
    if (tokens.includes('week') || tokens.includes('weekly')) {
      const start = new Date(now);
      start.setDate(start.getDate() - 7);
      return { start, end: now, description: 'this week' };
    }
    
    if (tokens.includes('month') || tokens.includes('monthly')) {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start, end: now, description: 'this month' };
    }
    
    if (tokens.includes('year') || tokens.includes('yearly')) {
      const start = new Date(now.getFullYear(), 0, 1);
      return { start, end: now, description: 'this year' };
    }
    
    return { description: 'recently' };
  }

  extractCategory(tokens) {
    const categories = ['food', 'groceries', 'shopping', 'travel', 'entertainment', 'utilities', 'healthcare', 'gas', 'financial'];
    return categories.find(cat => tokens.includes(cat) || tokens.includes(cat + 's'));
  }

  extractAmount(tokens) {
    for (let token of tokens) {
      const amount = parseFloat(token.replace(/[$,]/g, ''));
      if (!isNaN(amount) && amount > 0) {
        return amount;
      }
    }
    return null;
  }

  extractRecipient(tokens) {
    // Look for names (capitalized words that aren't common financial terms)
    const excludeWords = ['pay', 'send', 'transfer', 'money', 'bill', 'payment'];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.length > 2 && 
          token[0] === token[0].toUpperCase() && 
          !excludeWords.includes(token.toLowerCase())) {
        return token;
      }
    }
    return null;
  }

  extractMerchant(tokens) {
    // Similar to recipient but for transaction queries
    return this.extractRecipient(tokens);
  }

  extractPaymentIntent(message) {
    const lowerMessage = message.toLowerCase();
    
    // Extract amount
    const amountMatch = lowerMessage.match(/\$?([0-9]+(?:\.[0-9]{2})?)/);;
    const amount = amountMatch ? parseFloat(amountMatch[1]) : null;
    
    // Extract recipient
    let recipient = null;
    const payPatterns = [
      /pay\s+([a-zA-Z\s]+?)\s+\$?[0-9]/,
      /\$?[0-9]+\s+to\s+([a-zA-Z\s]+)/,
      /send\s+\$?[0-9]+\s+to\s+([a-zA-Z\s]+)/
    ];
    
    for (const pattern of payPatterns) {
      const match = lowerMessage.match(pattern);
      if (match) {
        recipient = match[1].trim();
        break;
      }
    }
    
    // If no specific recipient found, look for common bill types
    if (!recipient) {
      if (lowerMessage.includes('electric') || lowerMessage.includes('electricity')) {
        recipient = 'Electric Company';
      } else if (lowerMessage.includes('gas')) {
        recipient = 'Gas Company';
      } else if (lowerMessage.includes('water')) {
        recipient = 'Water Department';
      } else if (lowerMessage.includes('internet') || lowerMessage.includes('cable')) {
        recipient = 'Internet Provider';
      }
    }
    
    // Always return info action since AI doesn't create payments
    let action = 'payment_info';
    if ((amount && recipient) || lowerMessage.includes('pay ') || lowerMessage.includes('send ')) {
      action = 'create_payment'; // This will be handled as info with redirect
    }
    
    // Determine payment type for information purposes
    let type = 'bill_payment';
    if (lowerMessage.includes('transfer') || lowerMessage.includes('send to')) {
      type = 'transfer';
    } else if (lowerMessage.includes('person') || lowerMessage.includes('friend')) {
      type = 'p2p_payment';
    }
    
    return {
      action,
      amount,
      recipient,
      type,
      description: recipient ? `Payment to ${recipient}` : 'Payment information'
    };
  }

  getCategoryBreakdown(transactions) {
    const breakdown = {};
    transactions.forEach(t => {
      const category = t.mlCategory || 'other';
      breakdown[category] = (breakdown[category] || 0) + Math.abs(t.amount);
    });
    return breakdown;
  }

  generateBudgetRecommendations(spending) {
    const recommendations = [];
    const totalSpending = Object.values(spending).reduce((sum, amount) => sum + amount, 0);
    
    Object.entries(spending)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .forEach(([category, amount]) => {
        const percentage = (amount / totalSpending) * 100;
        if (percentage > 20) {
          recommendations.push(`Consider setting a budget for ${category} (currently ${percentage.toFixed(1)}% of spending).`);
        }
      });
    
    return recommendations;
  }

  generateSpendingRecommendations(budgetStatus) {
    const recommendations = [];
    
    budgetStatus.forEach(budget => {
      if (budget.status === 'over') {
        recommendations.push(`Reduce ${budget.category} spending by $${(budget.spent - budget.budget).toFixed(2)}.`);
      } else if (budget.status === 'warning') {
        recommendations.push(`You have $${budget.remaining.toFixed(2)} left for ${budget.category} this month.`);
      }
    });
    
    return recommendations;
  }

  async handleGreeting(userId, query, tokens) {
    const user = await User.findById(userId);
    const timeOfDay = this.getTimeOfDay();
    
    const greetings = [
      `${timeOfDay} ${user.name || 'there'}! I'm your AI financial assistant. How can I help you manage your finances today?`,
      `Hello ${user.name || 'there'}! Ready to take control of your financial goals? What would you like to know?`,
      `Hi ${user.name || 'there'}! I'm here to help with your spending, budgets, savings, and payments. What's on your mind?`
    ];
    
    const randomGreeting = greetings[Math.floor(Math.random() * greetings.length)];
    
    return {
      response: randomGreeting,
      intent: 'greeting',
      suggestions: [
        'Show my spending this month',
        'Check my budget status',
        'How much have I saved?',
        'Recent transactions',
        'Financial overview'
      ]
    };
  }

  async handleGratitude(userId, query, tokens) {
    const responses = [
      "You're welcome! I'm always here to help with your financial questions.",
      "Happy to help! Feel free to ask me anything about your finances anytime.",
      "My pleasure! Managing finances is easier when you have the right information.",
      "Glad I could assist! Let me know if you need help with anything else."
    ];
    
    const randomResponse = responses[Math.floor(Math.random() * responses.length)];
    
    return {
      response: randomResponse,
      intent: 'gratitude',
      suggestions: [
        'Show spending analysis',
        'Budget recommendations',
        'Savings progress',
        'Payment options'
      ]
    };
  }

  async handleHelpRequest(userId, query, tokens) {
    return {
      response: `I'm your AI financial assistant! Here's what I can help you with:

📊 **Spending Analysis** - Track where your money goes, analyze expenses by category
💰 **Budget Management** - Check budget status, get recommendations, set spending limits
🎯 **Savings Goals** - Monitor progress, add contributions, plan for the future
💳 **Payment Information** - Guide you to payment options and transaction history
📈 **Financial Overview** - Get summaries and insights about your financial health

Just ask me questions like "How much did I spend this month?" or "Am I over budget?" and I'll provide detailed insights!`,
      intent: 'help_request',
      suggestions: [
        'Show my spending breakdown',
        'Check budget status',
        'Savings goal progress',
        'Recent transactions',
        'Financial advice'
      ]
    };
  }

  async handleDashboard(userId, query, tokens) {
    const user = await User.findById(userId);
    const currentMonth = new Date();
    currentMonth.setDate(1);
    
    // Get monthly transactions
    const monthlyTransactions = await Transaction.find({
      userId,
      date: { $gte: currentMonth },
      amount: { $lt: 0 }
    });
    
    // Get budgets
    const budgets = await Budget.find({ userId, isActive: true });
    
    // Get savings goals
    const savingsGoals = await SavingsGoal.find({ userId, isActive: true });
    
    const monthlySpending = Math.abs(monthlyTransactions.reduce((sum, t) => sum + t.amount, 0));
    const totalBudgeted = budgets.reduce((sum, b) => sum + b.limit, 0);
    const totalSaved = savingsGoals.reduce((sum, g) => sum + g.currentAmount, 0);
    const totalSavingsTarget = savingsGoals.reduce((sum, g) => sum + g.targetAmount, 0);
    
    let response = `📊 **Financial Overview for ${user.name || 'You'}**\n\n`;
    response += `💰 **Current Balance:** $${user.currentBalance?.toFixed(2) || '0.00'}\n`;
    response += `📅 **This Month's Spending:** $${monthlySpending.toFixed(2)}\n`;
    
    if (budgets.length > 0) {
      const budgetUsage = totalBudgeted > 0 ? (monthlySpending / totalBudgeted * 100).toFixed(1) : 0;
      response += `🎯 **Budget Usage:** ${budgetUsage}% of $${totalBudgeted.toFixed(2)}\n`;
    }
    
    if (savingsGoals.length > 0) {
      const savingsProgress = totalSavingsTarget > 0 ? (totalSaved / totalSavingsTarget * 100).toFixed(1) : 0;
      response += `🏦 **Savings Progress:** $${totalSaved.toFixed(2)} / $${totalSavingsTarget.toFixed(2)} (${savingsProgress}%)\n`;
    }
    
    response += `\nWhat would you like to explore further?`;
    
    return {
      response,
      intent: 'dashboard',
      data: {
        currentBalance: user.currentBalance,
        monthlySpending,
        totalBudgeted,
        totalSaved,
        totalSavingsTarget,
        budgetCount: budgets.length,
        savingsGoalCount: savingsGoals.length
      },
      suggestions: [
        'Spending breakdown',
        'Budget details',
        'Savings goals',
        'Recent transactions',
        'Financial advice'
      ]
    };
  }

  getTimeOfDay() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  async getRecentBillPayees(userId) {
    const recentBills = await Transaction.find({
      userId,
      'paymentData.type': 'bill_payment'
    }).sort({ date: -1 }).limit(10);
    
    return [...new Set(recentBills.map(t => t.merchantName))];
  }
}

module.exports = new AIFinancialAssistant();
