import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

const PaymentInterface = () => {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState('quick-pay');
  const [paymentData, setPaymentData] = useState({
    type: 'bill_payment',
    recipient: '',
    amount: '',
    description: '',
    scheduledDate: '',
    recurring: false
  });
  const [upcomingPayments, setUpcomingPayments] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchUpcomingPayments();
    fetchPaymentHistory();
  }, []);

  const fetchUpcomingPayments = async () => {
    try {
      const response = await fetch('/api/payments/upcoming?days=30', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setUpcomingPayments(data.payments || []);
      }
    } catch (error) {
      console.error('Error fetching upcoming payments:', error);
    }
  };

  const fetchPaymentHistory = async () => {
    try {
      const response = await fetch('/api/payments/history?limit=10', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setPaymentHistory(data.payments || []);
      }
    } catch (error) {
      console.error('Error fetching payment history:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setPaymentData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const processPayment = async (paymentInfo = null) => {
    setIsLoading(true);
    setMessage('');

    try {
      const dataToSend = paymentInfo || {
        ...paymentData,
        recipient: { name: paymentData.recipient },
        amount: parseFloat(paymentData.amount)
      };

      const response = await fetch('/api/payments/quick-pay', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(dataToSend)
      });

      if (response.ok) {
        const result = await response.json();
        setMessage(`✅ Payment processed successfully! Payment ID: ${result.paymentId}`);
        
        // Reset form
        setPaymentData({
          type: 'bill_payment',
          recipient: '',
          amount: '',
          description: '',
          scheduledDate: '',
          recurring: false
        });

        // Refresh data
        fetchUpcomingPayments();
        fetchPaymentHistory();
      } else {
        const error = await response.json();
        setMessage(`❌ Payment failed: ${error.details || error.error}`);
      }
    } catch (error) {
      console.error('Payment error:', error);
      setMessage(`❌ Payment failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const QuickPayForm = () => (
    <div className="payment-form">
      <h3>Quick Payment</h3>
      <div className="form-group">
        <label>Payment Type</label>
        <select name="type" value={paymentData.type} onChange={handleInputChange}>
          <option value="bill_payment">Bill Payment</option>
          <option value="p2p_payment">Send Money</option>
          <option value="transfer">Transfer</option>
          <option value="savings_contribution">Save Money</option>
        </select>
      </div>

      <div className="form-group">
        <label>Recipient</label>
        <input
          type="text"
          name="recipient"
          value={paymentData.recipient}
          onChange={handleInputChange}
          placeholder="e.g., Electric Company, John Smith"
          required
        />
      </div>

      <div className="form-group">
        <label>Amount ($)</label>
        <input
          type="number"
          name="amount"
          value={paymentData.amount}
          onChange={handleInputChange}
          placeholder="0.00"
          step="0.01"
          min="0.01"
          required
        />
      </div>

      <div className="form-group">
        <label>Description (Optional)</label>
        <input
          type="text"
          name="description"
          value={paymentData.description}
          onChange={handleInputChange}
          placeholder="Payment description"
        />
      </div>

      <div className="form-group">
        <label>Schedule Date (Optional)</label>
        <input
          type="date"
          name="scheduledDate"
          value={paymentData.scheduledDate}
          onChange={handleInputChange}
        />
      </div>

      <div className="form-group checkbox-group">
        <label>
          <input
            type="checkbox"
            name="recurring"
            checked={paymentData.recurring}
            onChange={handleInputChange}
          />
          Make this a recurring payment
        </label>
      </div>

      <button 
        className="pay-button"
        onClick={() => processPayment()}
        disabled={isLoading || !paymentData.recipient || !paymentData.amount}
      >
        {isLoading ? '⏳ Processing...' : '💳 Process Payment'}
      </button>
    </div>
  );

  const UpcomingPayments = () => (
    <div className="upcoming-payments">
      <h3>Upcoming Payments</h3>
      {upcomingPayments.length === 0 ? (
        <p>No upcoming payments scheduled.</p>
      ) : (
        <div className="payments-list">
          {upcomingPayments.map((payment, index) => (
            <div key={index} className="payment-card">
              <div className="payment-info">
                <h4>{payment.recipient?.name || 'Unknown Recipient'}</h4>
                <p className="amount">${payment.amount?.toFixed(2) || '0.00'}</p>
                <p className="due-date">
                  Due: {new Date(payment.scheduledDate).toLocaleDateString()}
                </p>
                <p className="type">{payment.type?.replace('_', ' ')}</p>
              </div>
              <div className="payment-actions">
                <button 
                  className="pay-now-btn"
                  onClick={() => processPayment({
                    recipient: payment.recipient?.name,
                    amount: payment.amount,
                    type: payment.type
                  })}
                  disabled={isLoading}
                >
                  Pay Now
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const PaymentHistory = () => (
    <div className="payment-history">
      <h3>Recent Payments</h3>
      {paymentHistory.length === 0 ? (
        <p>No payment history available.</p>
      ) : (
        <div className="history-list">
          {paymentHistory.map((payment, index) => (
            <div key={index} className="history-item">
              <div className="payment-details">
                <h4>{payment.recipient?.name || 'Unknown Recipient'}</h4>
                <p className="amount">${payment.amount?.toFixed(2) || '0.00'}</p>
                <p className="date">
                  {new Date(payment.processedDate || payment.scheduledDate).toLocaleDateString()}
                </p>
              </div>
              <div className="payment-status">
                <span className={`status ${payment.status}`}>
                  {payment.status?.toUpperCase() || 'UNKNOWN'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="payment-interface">
      <div className="payment-header">
        <h2>💳 Payment Center</h2>
        <p>Manage your bills, transfers, and payments</p>
      </div>

      {message && (
        <div className={`message ${message.includes('✅') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      <div className="payment-tabs">
        <button 
          className={`tab ${activeTab === 'quick-pay' ? 'active' : ''}`}
          onClick={() => setActiveTab('quick-pay')}
        >
          Quick Pay
        </button>
        <button 
          className={`tab ${activeTab === 'upcoming' ? 'active' : ''}`}
          onClick={() => setActiveTab('upcoming')}
        >
          Upcoming ({upcomingPayments.length})
        </button>
        <button 
          className={`tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          History
        </button>
      </div>

      <div className="payment-content">
        {activeTab === 'quick-pay' && <QuickPayForm />}
        {activeTab === 'upcoming' && <UpcomingPayments />}
        {activeTab === 'history' && <PaymentHistory />}
      </div>

      <div className="payment-tips">
        <h4>💡 Payment Tips</h4>
        <ul>
          <li>Use the AI Assistant to make payments with natural language</li>
          <li>Set up recurring payments to never miss a bill</li>
          <li>Schedule payments in advance to manage cash flow</li>
          <li>All payments are processed securely</li>
        </ul>
      </div>
    </div>
  );
};

export default PaymentInterface;
