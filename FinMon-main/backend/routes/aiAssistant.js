const express = require('express');
const ChatSession = require('../models/ChatSession');
const aiAssistant = require('../services/aiAssistant');
const auth = require('../middleware/auth');

// Generate UUID without external dependency
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

const router = express.Router();

// Start a new chat session
router.post('/chat/start', auth, async (req, res) => {
  try {
    const sessionId = generateUUID();
    
    const chatSession = new ChatSession({
      userId: req.user._id,
      sessionId,
      messages: [{
        role: 'assistant',
        content: 'Hello! I\'m your AI financial assistant. I can help you with spending analysis, budget advice, payments, savings goals, and transaction queries. How can I assist you today?',
        queryType: 'general'
      }]
    });

    await chatSession.save();

    res.status(201).json({
      sessionId,
      message: 'Chat session started successfully',
      initialMessage: chatSession.messages[0]
    });
  } catch (error) {
    console.error('Error starting chat session:', error);
    res.status(500).json({ error: 'Failed to start chat session' });
  }
});

// Send a message to the AI assistant
router.post('/chat/:sessionId/message', auth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { message } = req.body;

    if (!message || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Find the chat session
    const chatSession = await ChatSession.findOne({
      sessionId,
      userId: req.user._id,
      isActive: true
    });

    if (!chatSession) {
      return res.status(404).json({ error: 'Chat session not found' });
    }

    // Add user message to session
    const userMessage = {
      role: 'user',
      content: message.trim(),
      timestamp: new Date()
    };

    // Process the query with AI assistant
    const aiResponse = await aiAssistant.processQuery(req.user._id, message);

    // Add assistant response to session
    const assistantMessage = {
      role: 'assistant',
      content: aiResponse.response,
      timestamp: new Date(),
      queryType: aiResponse.intent,
      metadata: aiResponse.data || {}
    };

    // Update chat session
    chatSession.messages.push(userMessage, assistantMessage);
    chatSession.lastActivity = new Date();
    await chatSession.save();

    res.json({
      userMessage,
      assistantMessage,
      sessionId,
      intent: aiResponse.intent,
      data: aiResponse.data
    });

  } catch (error) {
    console.error('Error processing message:', error);
    res.status(500).json({ 
      error: 'Failed to process message',
      details: error.message 
    });
  }
});

// Get chat history for a session
router.get('/chat/:sessionId/history', auth, async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { limit = 50 } = req.query;

    const chatSession = await ChatSession.findOne({
      sessionId,
      userId: req.user._id
    });

    if (!chatSession) {
      return res.status(404).json({ error: 'Chat session not found' });
    }

    const messages = chatSession.messages
      .slice(-parseInt(limit))
      .map(msg => ({
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp,
        queryType: msg.queryType
      }));

    res.json({
      sessionId,
      messages,
      isActive: chatSession.isActive,
      lastActivity: chatSession.lastActivity
    });

  } catch (error) {
    console.error('Error fetching chat history:', error);
    res.status(500).json({ error: 'Failed to fetch chat history' });
  }
});

// Get all chat sessions for a user
router.get('/chat/sessions', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const sessions = await ChatSession.find({
      userId: req.user._id
    })
    .select('sessionId isActive lastActivity messages')
    .sort({ lastActivity: -1 })
    .skip(skip)
    .limit(parseInt(limit));

    const sessionsWithPreview = sessions.map(session => ({
      sessionId: session.sessionId,
      isActive: session.isActive,
      lastActivity: session.lastActivity,
      messageCount: session.messages.length,
      lastMessage: session.messages.length > 0 ? 
        session.messages[session.messages.length - 1].content.substring(0, 100) + '...' : 
        'No messages',
      createdAt: session.createdAt
    }));

    const total = await ChatSession.countDocuments({ userId: req.user._id });

    res.json({
      sessions: sessionsWithPreview,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error fetching chat sessions:', error);
    res.status(500).json({ error: 'Failed to fetch chat sessions' });
  }
});

// End a chat session
router.post('/chat/:sessionId/end', auth, async (req, res) => {
  try {
    const { sessionId } = req.params;

    const chatSession = await ChatSession.findOneAndUpdate(
      {
        sessionId,
        userId: req.user._id
      },
      {
        isActive: false,
        lastActivity: new Date()
      },
      { new: true }
    );

    if (!chatSession) {
      return res.status(404).json({ error: 'Chat session not found' });
    }

    res.json({
      message: 'Chat session ended successfully',
      sessionId
    });

  } catch (error) {
    console.error('Error ending chat session:', error);
    res.status(500).json({ error: 'Failed to end chat session' });
  }
});

// Get AI assistant capabilities and help
router.get('/capabilities', auth, async (req, res) => {
  try {
    const capabilities = {
      categories: [
        {
          name: 'Spending Analysis',
          description: 'Analyze your spending patterns and get insights',
          examples: [
            'How much did I spend on groceries this month?',
            'Show my spending breakdown by category',
            'What are my biggest expenses?'
          ]
        },
        {
          name: 'Budget Advice',
          description: 'Get personalized budget recommendations',
          examples: [
            'Am I over budget this month?',
            'How much can I spend on entertainment?',
            'Create a budget for dining out'
          ]
        },
        {
          name: 'Payment Help',
          description: 'Assistance with payments and transfers',
          examples: [
            'Pay my electricity bill',
            'Send $50 to John',
            'Transfer money between accounts'
          ]
        },
        {
          name: 'Savings Goals',
          description: 'Track and manage your savings goals',
          examples: [
            'How much have I saved this year?',
            'When will I reach my vacation savings goal?',
            'Create a new savings goal'
          ]
        },
        {
          name: 'Transaction Queries',
          description: 'Find and analyze specific transactions',
          examples: [
            'Find all Starbucks transactions',
            'Show recent transactions over $100',
            'Duplicate transactions this month'
          ]
        }
      ],
      supportedCommands: [
        'spending', 'budget', 'pay', 'send', 'transfer', 'save', 'goal', 'find', 'show', 'analyze'
      ],
      tips: [
        'Be specific about time periods (this month, last week, etc.)',
        'Mention specific categories or merchants for better results',
        'Ask follow-up questions for more detailed analysis',
        'Use natural language - I understand conversational queries'
      ]
    };

    res.json(capabilities);

  } catch (error) {
    console.error('Error fetching capabilities:', error);
    res.status(500).json({ error: 'Failed to fetch capabilities' });
  }
});

// Quick financial insights
router.get('/insights', auth, async (req, res) => {
  try {
    const insights = await aiAssistant.processQuery(req.user._id, 'give me a financial overview');
    
    res.json({
      insights: insights.response,
      data: insights.data,
      timestamp: new Date()
    });

  } catch (error) {
    console.error('Error generating insights:', error);
    res.status(500).json({ error: 'Failed to generate insights' });
  }
});

module.exports = router;
