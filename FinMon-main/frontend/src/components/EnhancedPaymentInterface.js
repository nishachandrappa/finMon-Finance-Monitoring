import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { formatINR } from '../utils/currency';
import axios from 'axios';
import './EnhancedPaymentInterface.css';

const EnhancedPaymentInterface = () => {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState('send-money');
  const [availableUsers, setAvailableUsers] = useState([]);
  const [userBalance, setUserBalance] = useState(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [paymentHistory, setPaymentHistory] = useState([]);

  const [paymentData, setPaymentData] = useState({
    recipientEmail: '',
    amount: '',
    message: ''
  });

  useEffect(() => {
    fetchAvailableUsers();
    fetchUserBalance();
    fetchPaymentHistory();
  }, []);

  const fetchAvailableUsers = async () => {
    try {
      const response = await axios.get('/api/payments/options', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      console.log('Available users response:', response.data);
      setAvailableUsers(response.data.availableUsers || []);
    } catch (error) {
      console.error('Error fetching users:', error);
      setMessage('❌ Failed to load available users');
    }
  };

  const fetchUserBalance = async () => {
    try {
      const response = await axios.get('/api/payments/balance', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setUserBalance(response.data.currentBalance || 0);
    } catch (error) {
      console.error('Error fetching balance:', error);
    }
  };

  const fetchPaymentHistory = async () => {
    try {
      const response = await axios.get('/api/payments/history?limit=10', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setPaymentHistory(response.data.payments || []);
    } catch (error) {
      console.error('Error fetching payment history:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setPaymentData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const initializeBalance = async () => {
    try {
      console.log('Initializing balance with token:', token ? 'Present' : 'Missing');
      console.log('Token value:', token);
      
      if (!token) {
        setMessage('❌ Authentication token missing. Please refresh the page.');
        return;
      }

      const response = await axios.post('/api/payments/initialize-balance', {
        amount: 50000
      }, {
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('Initialize balance response:', response.data);
      setMessage(`✅ ${response.data.message}`);
      
      // Refresh local balance
      await fetchUserBalance();
      
      // Force refresh parent component data
      if (window.refreshDashboardData) {
        console.log('Refreshing dashboard data...');
        await window.refreshDashboardData();
      }
      
      // Also trigger a page-wide refresh event
      window.dispatchEvent(new CustomEvent('balanceUpdated', { 
        detail: { newBalance: response.data.currentBalance } 
      }));
      
    } catch (error) {
      console.error('Initialize balance error:', error);
      console.error('Error response:', error.response?.data);
      console.error('Error status:', error.response?.status);
      
      let errorMessage = 'Failed to initialize balance';
      if (error.response?.status === 401) {
        errorMessage = 'Authentication failed. Please login again.';
      } else if (error.response?.data?.details) {
        errorMessage = `${error.response.data.error}: ${error.response.data.details}`;
      } else if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      }
      
      setMessage(`❌ ${errorMessage}`);
    }
  };

  const createTestUsers = async () => {
    try {
      const response = await axios.post('/api/test/create-test-users', {}, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setMessage(`✅ ${response.data.message}`);
      await fetchAvailableUsers();
    } catch (error) {
      console.error('Create test users error:', error);
      setMessage(`❌ ${error.response?.data?.error || 'Failed to create test users'}`);
    }
  };

  const sendMoney = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const response = await axios.post('/api/payments/p2p', {
        recipientEmail: paymentData.recipientEmail,
        amount: parseFloat(paymentData.amount),
        message: paymentData.message
      }, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      setMessage(`✅ ${response.data.message}`);
      
      // Reset form
      setPaymentData({
        recipientEmail: '',
        amount: '',
        message: ''
      });

      // Refresh data
      await fetchUserBalance();
      await fetchPaymentHistory();
      
      // Refresh parent component data if callback exists
      if (window.refreshDashboardData) {
        window.refreshDashboardData();
      }
    } catch (error) {
      setMessage(`❌ ${error.response?.data?.error || 'Payment failed'}`);
    } finally {
      setLoading(false);
    }
  };

  const SendMoneyForm = () => (
    <div className="payment-form">
      <div className="balance-display">
        <h3>Current Balance: {formatINR(userBalance)}</h3>
        <button 
          onClick={initializeBalance}
          className="initialize-balance-btn"
          style={{
            background: 'rgba(255,255,255,0.2)',
            border: '1px solid rgba(255,255,255,0.3)',
            color: 'white',
            padding: '8px 16px',
            borderRadius: '4px',
            cursor: 'pointer',
            marginTop: '10px'
          }}
        >
          Add Balance (₹50,000)
        </button>
      </div>

      <form onSubmit={sendMoney}>
        <div className="form-group">
          <label>Recipient</label>
          <select
            name="recipientEmail"
            value={paymentData.recipientEmail}
            onChange={handleInputChange}
            required
          >
            <option value="">Select recipient</option>
            {availableUsers && availableUsers.length > 0 ? (
              availableUsers.map(user => (
                <option key={user._id} value={user.email}>
                  {user.name} ({user.email})
                </option>
              ))
            ) : (
              <option value="" disabled>No users available</option>
            )}
          </select>
          {availableUsers.length === 0 && (
            <div>
              <small style={{color: 'red'}}>No other users found. Create test users first.</small>
              <button 
                type="button"
                onClick={createTestUsers}
                style={{
                  background: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  marginTop: '8px',
                  display: 'block'
                }}
              >
                Create Test Users
              </button>
            </div>
          )}
        </div>

        <div className="form-group">
          <label>Amount (₹)</label>
          <input
            type="number"
            name="amount"
            value={paymentData.amount}
            onChange={handleInputChange}
            placeholder="0.00"
            step="0.01"
            min="0.01"
            max={userBalance}
            required
          />
          <small>Available balance: {formatINR(userBalance)}</small>
        </div>

        <div className="form-group">
          <label>Message (Optional)</label>
          <input
            type="text"
            name="message"
            value={paymentData.message}
            onChange={handleInputChange}
            placeholder="Payment for..."
          />
        </div>

        <button 
          type="submit"
          className="send-money-btn"
          disabled={loading || !paymentData.recipientEmail || !paymentData.amount || parseFloat(paymentData.amount) > userBalance}
        >
          {loading ? '⏳ Sending...' : '💸 Send Money'}
        </button>
      </form>
    </div>
  );

  const PaymentHistory = () => (
    <div className="payment-history">
      <h3>Recent Transactions</h3>
      {paymentHistory.length === 0 ? (
        <p>No payment history available.</p>
      ) : (
        <div className="history-list">
          {paymentHistory.map((payment, index) => (
            <div key={index} className="history-item">
              <div className="payment-details">
                <div className="payment-info">
                  <h4>{payment.name || payment.merchantName}</h4>
                  <p className="payment-type">
                    {payment.type === 'credit' ? '📈 Received' : '📉 Sent'}
                  </p>
                </div>
                <div className="payment-amount">
                  <span className={payment.type === 'credit' ? 'amount-positive' : 'amount-negative'}>
                    {payment.type === 'credit' ? '+' : '-'}{formatINR(Math.abs(payment.amount))}
                  </span>
                  <p className="payment-date">
                    {new Date(payment.date).toLocaleDateString()}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="enhanced-payment-interface">
      <div className="payment-header">
        <h2>💳 Send & Receive Money</h2>
        <p>Transfer money instantly to other users</p>
      </div>

      {message && (
        <div className={`message ${message.includes('✅') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      <div className="payment-tabs">
        <button 
          className={`tab ${activeTab === 'send-money' ? 'active' : ''}`}
          onClick={() => setActiveTab('send-money')}
        >
          Send Money
        </button>
        <button 
          className={`tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Transaction History
        </button>
      </div>

      <div className="payment-content">
        {activeTab === 'send-money' && <SendMoneyForm />}
        {activeTab === 'history' && <PaymentHistory />}
      </div>

      <div className="payment-tips">
        <h4>💡 Payment Tips</h4>
        <ul>
          <li>Money is transferred instantly between users</li>
          <li>Your balance is updated immediately</li>
          <li>All transactions are recorded for your reference</li>
          <li>Ensure you have sufficient balance before sending</li>
        </ul>
      </div>
    </div>
  );
};

export default EnhancedPaymentInterface;
