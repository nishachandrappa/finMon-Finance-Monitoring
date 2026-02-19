import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';

const AIAssistant = () => {
  const { token } = useAuth();
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [capabilities, setCapabilities] = useState(null);
  const [showCapabilities, setShowCapabilities] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    startNewSession();
    fetchCapabilities();
  }, []);

  const startNewSession = async () => {
    try {
      const response = await fetch('/api/ai/chat/start', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setSessionId(data.sessionId);
        setMessages([data.initialMessage]);
      } else {
        console.error('Failed to start session:', response.status);
        // Fallback - create a local session
        setSessionId('local-session');
        setMessages([{
          role: 'assistant',
          content: 'Hello! I\'m your AI financial assistant. I can help you with spending analysis, budget advice, payments, savings goals, and transaction queries. How can I assist you today?',
          timestamp: new Date(),
          queryType: 'general'
        }]);
      }
    } catch (error) {
      console.error('Error starting chat session:', error);
      // Fallback - create a local session
      setSessionId('local-session');
      setMessages([{
        role: 'assistant',
        content: 'Hello! I\'m your AI financial assistant. I can help you with spending analysis, budget advice, payments, savings goals, and transaction queries. How can I assist you today?',
        timestamp: new Date(),
        queryType: 'general'
      }]);
    }
  };

  const fetchCapabilities = async () => {
    try {
      const response = await fetch('/api/ai/capabilities', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setCapabilities(data);
      } else {
        // Fallback capabilities
        setCapabilities({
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
            }
          ]
        });
      }
    } catch (error) {
      console.error('Error fetching capabilities:', error);
      // Fallback capabilities
      setCapabilities({
        categories: [
          {
            name: 'Spending Analysis',
            description: 'Analyze your spending patterns and get insights',
            examples: [
              'How much did I spend on groceries this month?',
              'Show my spending breakdown by category',
              'What are my biggest expenses?'
            ]
          }
        ]
      });
    }
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || !sessionId || isLoading) return;

    const userMessage = {
      role: 'user',
      content: inputMessage.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);
    setIsTyping(true);

    try {
      const response = await fetch(`/api/ai/chat/${sessionId}/message`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ message: inputMessage.trim() })
      });

      if (response.ok) {
        const data = await response.json();
        setMessages(prev => [...prev, data.assistantMessage]);
      } else {
        const errorData = await response.json();
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: `Sorry, I encountered an error: ${errorData.error}`,
          timestamp: new Date(),
          queryType: 'error'
        }]);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Sorry, I\'m having trouble connecting. Please try again.',
        timestamp: new Date(),
        queryType: 'error'
      }]);
    } finally {
      setIsLoading(false);
      setIsTyping(false);
    }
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
      general: '🤖',
      error: '⚠️'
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
          onClick={() => setInputMessage('Find recent large transactions')}
        >
          🔍 Find Transactions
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
        <button 
          className="capabilities-btn"
          onClick={() => setShowCapabilities(!showCapabilities)}
        >
          {showCapabilities ? 'Hide Help' : 'Show Help'}
        </button>
      </div>

      {showCapabilities && capabilities && (
        <div className="capabilities-panel">
          <h3>What I can help you with:</h3>
          <div className="capabilities-grid">
            {capabilities.categories.map((category, index) => (
              <div key={index} className="capability-card">
                <h4>{category.name}</h4>
                <p>{category.description}</p>
                <div className="examples">
                  <strong>Examples:</strong>
                  <ul>
                    {category.examples.map((example, i) => (
                      <li key={i}>
                        <button 
                          className="example-btn"
                          onClick={() => setInputMessage(example)}
                        >
                          "{example}"
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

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
          
          {isTyping && (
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
            💡 Try asking about spending, budgets, payments, savings, or specific transactions
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIAssistant;
