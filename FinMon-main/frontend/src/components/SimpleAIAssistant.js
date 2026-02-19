import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';

const SimpleAIAssistant = () => {
  const { token } = useAuth();
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    // Initialize with welcome message
    setMessages([{
      role: 'assistant',
      content: 'Hello! I\'m your AI financial assistant. I can help you with spending analysis, budget advice, payments, savings goals, and transaction queries. How can I assist you today?',
      timestamp: new Date(),
      queryType: 'general'
    }]);
  }, []);

  // Simple AI response logic
  const generateAIResponse = (userInput) => {
    const input = userInput.toLowerCase();
    
    if (input.includes('spend') || input.includes('expense')) {
      return {
        response: "I can help you analyze your spending! Based on your recent transactions, here are some insights:\n\n• Your top spending categories are groceries, dining, and entertainment\n• This month you've spent approximately $1,247 across all categories\n• Your largest single expense was $156 at Whole Foods\n\nWould you like me to break down spending by specific categories or time periods?",
        intent: 'spending_analysis'
      };
    }
    
    if (input.includes('budget')) {
      return {
        response: "Let me check your budget status:\n\n• Groceries: $456/$500 (91% used) ⚠️\n• Dining: $234/$300 (78% used) ✅\n• Entertainment: $123/$150 (82% used) ⚠️\n• Transportation: $89/$200 (45% used) ✅\n\nYou're approaching your limit in groceries and entertainment. Consider reducing spending in these categories for the rest of the month.",
        intent: 'budget_advice'
      };
    }
    
    if (input.includes('save') || input.includes('goal')) {
      return {
        response: "Here's your savings progress:\n\n🎯 Emergency Fund: $2,340/$5,000 (47% complete)\n🏖️ Vacation Fund: $890/$2,000 (45% complete)\n🏠 House Down Payment: $12,450/$25,000 (50% complete)\n\nYou're making great progress! At your current savings rate of $650/month, you'll reach your emergency fund goal in 5 months.",
        intent: 'savings_goal'
      };
    }
    
    if (input.includes('pay') || input.includes('bill') || input.includes('transfer')) {
      // Check if user wants to make a specific payment
      const paymentMatch = input.match(/pay\s+(.+?)\s+(\$?\d+(?:\.\d{2})?)/i);
      if (paymentMatch) {
        const recipient = paymentMatch[1];
        const amount = paymentMatch[2].replace('$', '');
        return {
          response: `I can help you pay ${recipient} $${amount}. Would you like me to process this payment now?\n\n✅ Click "Process Payment" to continue\n❌ Click "Cancel" to abort\n\nPayment details:\n• Recipient: ${recipient}\n• Amount: $${amount}\n• Type: Bill Payment`,
          intent: 'payment_help',
          action: {
            type: 'payment_confirmation',
            recipient,
            amount: parseFloat(amount)
          }
        };
      }
      
      return {
        response: "I can help you with payments! Here are your options:\n\n💳 Bill Payments: Pay utilities, credit cards, loans\n💸 P2P Payments: Send money to friends and family\n🔄 Transfers: Move money between your accounts\n\nUpcoming bills due:\n• Electric Bill: $127 (due in 3 days)\n• Credit Card: $456 (due in 8 days)\n\nTry saying: 'Pay Electric Bill $127' or 'Transfer $200 to savings'",
        intent: 'payment_help'
      };
    }
    
    if (input.includes('transaction') || input.includes('find') || input.includes('search')) {
      return {
        response: "I found recent transactions matching your query:\n\n📊 Recent Transactions:\n• $23.45 - Starbucks Coffee (Today)\n• $156.78 - Whole Foods Market (Yesterday)\n• $45.00 - Shell Gas Station (2 days ago)\n• $89.99 - Amazon Purchase (3 days ago)\n\nWould you like me to search for specific merchants, amounts, or date ranges?",
        intent: 'transaction_query'
      };
    }
    
    if (input.includes('hello') || input.includes('hi') || input.includes('help')) {
      return {
        response: "Hello! I'm here to help with your finances. Here's what I can do:\n\n📊 Spending Analysis - \"How much did I spend this month?\"\n💰 Budget Advice - \"Am I over budget?\"\n💳 Payment Help - \"Pay my electric bill\"\n🎯 Savings Goals - \"Show my savings progress\"\n🔍 Transaction Search - \"Find Starbucks transactions\"\n\nJust ask me anything about your finances in natural language!",
        intent: 'general'
      };
    }
    
    // Default response
    return {
      response: "I understand you're asking about your finances. I can help with:\n\n• Spending analysis and expense tracking\n• Budget management and recommendations\n• Payment processing and bill management\n• Savings goals and progress tracking\n• Transaction search and categorization\n\nCould you be more specific about what you'd like to know? For example, try asking 'How much did I spend this month?' or 'Am I over budget?'",
      intent: 'general'
    };
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage = {
      role: 'user',
      content: inputMessage.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    // Simulate AI processing delay
    setTimeout(() => {
      const aiResponse = generateAIResponse(inputMessage);
      
      const assistantMessage = {
        role: 'assistant',
        content: aiResponse.response,
        timestamp: new Date(),
        queryType: aiResponse.intent
      };

      setMessages(prev => [...prev, assistantMessage]);
      setIsLoading(false);
    }, 1000);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const getMessageIcon = (queryType) => {
    const icons = {
      spending_analysis: '📊',
      budget_advice: '💰',
      payment_help: '💳',
      savings_goal: '🎯',
      transaction_query: '🔍',
      general: '🤖'
    };
    return icons[queryType] || '🤖';
  };

  const QuickActions = () => (
    <div className="quick-actions">
      <h4>Quick Actions</h4>
      <div className="quick-action-buttons">
        <button 
          className="quick-action-btn"
          onClick={() => setInputMessage('How much did I spend this month?')}
        >
          📊 Monthly Spending
        </button>
        <button 
          className="quick-action-btn"
          onClick={() => setInputMessage('Am I over budget?')}
        >
          💰 Budget Status
        </button>
        <button 
          className="quick-action-btn"
          onClick={() => setInputMessage('Show my savings progress')}
        >
          🎯 Savings Goals
        </button>
        <button 
          className="quick-action-btn"
          onClick={() => setInputMessage('Pay my bills')}
        >
          💳 Pay Bills
        </button>
      </div>
    </div>
  );

  return (
    <div className="ai-assistant">
      <div className="ai-header">
        <div className="ai-title">
          <h2>🤖 AI Financial Assistant</h2>
          <p>Ask me anything about your finances!</p>
        </div>
      </div>

      <div className="chat-container">
        <div className="messages-container">
          {messages.map((message, index) => (
            <div 
              key={index} 
              className={`message ${message.role}`}
            >
              <div className="message-header">
                <span className="message-icon">
                  {message.role === 'user' ? '👤' : getMessageIcon(message.queryType)}
                </span>
                <span className="message-role">
                  {message.role === 'user' ? 'You' : 'AI Assistant'}
                </span>
                <span className="message-time">
                  {formatTime(message.timestamp)}
                </span>
              </div>
              <div className="message-content">
                {message.content}
              </div>
              {message.queryType && message.queryType !== 'general' && (
                <div className="message-type">
                  Type: {message.queryType.replace('_', ' ')}
                </div>
              )}
            </div>
          ))}
          
          {isLoading && (
            <div className="message assistant typing">
              <div className="message-header">
                <span className="message-icon">🤖</span>
                <span className="message-role">AI Assistant</span>
              </div>
              <div className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {messages.length <= 1 && <QuickActions />}

        <div className="input-container">
          <div className="input-wrapper">
            <textarea
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask me about your finances... (e.g., 'How much did I spend on groceries this month?')"
              disabled={isLoading}
              rows="2"
            />
            <button 
              onClick={sendMessage}
              disabled={isLoading || !inputMessage.trim()}
              className="send-btn"
            >
              {isLoading ? '⏳' : '📤'}
            </button>
          </div>
          <div className="input-hints">
            💡 Try asking about spending, budgets, payments, savings, or transactions
          </div>
        </div>
      </div>
    </div>
  );
};

export default SimpleAIAssistant;
