import React, { useState, useEffect } from 'react';
import axios from 'axios';

const PaymentManager = () => {
  const [activeTab, setActiveTab] = useState('create');
  const [paymentType, setPaymentType] = useState('bill_payment');
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [paymentOptions, setPaymentOptions] = useState({
    categories: [],
    recentRecipients: [],
    paymentTypes: []
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Form states
  const [billPayment, setBillPayment] = useState({
    payee: '',
    amount: '',
    dueDate: '',
    category: 'Bills & Utilities',
    accountNumber: '',
    recurring: false,
    fromAccount: 'checking'
  });

  const [p2pPayment, setP2pPayment] = useState({
    recipient: '',
    amount: '',
    message: '',
    method: 'email',
    fromAccount: 'checking'
  });

  const [transfer, setTransfer] = useState({
    fromAccount: 'checking',
    toAccount: 'savings',
    amount: '',
    description: ''
  });

  useEffect(() => {
    fetchPaymentOptions();
    if (activeTab === 'history') {
      fetchPaymentHistory();
    }
  }, [activeTab]);

  const fetchPaymentOptions = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/payments/options', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPaymentOptions(response.data);
    } catch (error) {
      console.error('Error fetching payment options:', error);
    }
  };

  const fetchPaymentHistory = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/payments/history', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPaymentHistory(response.data.payments);
    } catch (error) {
      console.error('Error fetching payment history:', error);
      setMessage('Failed to load payment history');
    } finally {
      setLoading(false);
    }
  };

  const handleBillPayment = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      await axios.post('/api/payments/bill', billPayment, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessage('Bill payment created successfully!');
      setBillPayment({
        payee: '',
        amount: '',
        dueDate: '',
        category: 'Bills & Utilities',
        accountNumber: '',
        recurring: false,
        fromAccount: 'checking'
      });
    } catch (error) {
      setMessage('Failed to create bill payment: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleP2PPayment = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      await axios.post('/api/payments/p2p', p2pPayment, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessage('P2P payment sent successfully!');
      setP2pPayment({
        recipient: '',
        amount: '',
        message: '',
        method: 'email',
        fromAccount: 'checking'
      });
    } catch (error) {
      setMessage('Failed to send P2P payment: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      await axios.post('/api/payments/transfer', transfer, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessage('Transfer completed successfully!');
      setTransfer({
        fromAccount: 'checking',
        toAccount: 'savings',
        amount: '',
        description: ''
      });
    } catch (error) {
      setMessage('Failed to complete transfer: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const renderBillPaymentForm = () => (
    <form onSubmit={handleBillPayment} className="payment-form">
      <h3>💳 Bill Payment</h3>
      
      <div className="form-group">
        <label>Payee *</label>
        <input
          type="text"
          value={billPayment.payee}
          onChange={(e) => setBillPayment({...billPayment, payee: e.target.value})}
          placeholder="Electric Company, Credit Card, etc."
          required
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Amount *</label>
          <input
            type="number"
            step="0.01"
            value={billPayment.amount}
            onChange={(e) => setBillPayment({...billPayment, amount: e.target.value})}
            placeholder="0.00"
            required
          />
        </div>
        <div className="form-group">
          <label>Due Date</label>
          <input
            type="date"
            value={billPayment.dueDate}
            onChange={(e) => setBillPayment({...billPayment, dueDate: e.target.value})}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Category</label>
          <select
            value={billPayment.category}
            onChange={(e) => setBillPayment({...billPayment, category: e.target.value})}
          >
            {paymentOptions.categories.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label>From Account</label>
          <select
            value={billPayment.fromAccount}
            onChange={(e) => setBillPayment({...billPayment, fromAccount: e.target.value})}
          >
            <option value="checking">Checking Account</option>
            <option value="savings">Savings Account</option>
            <option value="credit">Credit Card</option>
          </select>
        </div>
      </div>

      <div className="form-group">
        <label>Account Number (Optional)</label>
        <input
          type="text"
          value={billPayment.accountNumber}
          onChange={(e) => setBillPayment({...billPayment, accountNumber: e.target.value})}
          placeholder="Account or reference number"
        />
      </div>

      <div className="form-group checkbox-group">
        <label>
          <input
            type="checkbox"
            checked={billPayment.recurring}
            onChange={(e) => setBillPayment({...billPayment, recurring: e.target.checked})}
          />
          Recurring Payment
        </label>
      </div>

      <button type="submit" disabled={loading} className="btn-primary">
        {loading ? 'Processing...' : 'Pay Bill'}
      </button>
    </form>
  );

  const renderP2PForm = () => (
    <form onSubmit={handleP2PPayment} className="payment-form">
      <h3>👥 Send Money</h3>
      
      <div className="form-group">
        <label>Send To *</label>
        <input
          type="text"
          value={p2pPayment.recipient}
          onChange={(e) => setP2pPayment({...p2pPayment, recipient: e.target.value})}
          placeholder="Email, phone, or username"
          required
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Amount *</label>
          <input
            type="number"
            step="0.01"
            value={p2pPayment.amount}
            onChange={(e) => setP2pPayment({...p2pPayment, amount: e.target.value})}
            placeholder="0.00"
            required
          />
        </div>
        <div className="form-group">
          <label>Method</label>
          <select
            value={p2pPayment.method}
            onChange={(e) => setP2pPayment({...p2pPayment, method: e.target.value})}
          >
            <option value="email">Email</option>
            <option value="phone">Phone</option>
            <option value="username">Username</option>
          </select>
        </div>
      </div>

      <div className="form-group">
        <label>Message (Optional)</label>
        <input
          type="text"
          value={p2pPayment.message}
          onChange={(e) => setP2pPayment({...p2pPayment, message: e.target.value})}
          placeholder="What's this for?"
        />
      </div>

      <div className="form-group">
        <label>From Account</label>
        <select
          value={p2pPayment.fromAccount}
          onChange={(e) => setP2pPayment({...p2pPayment, fromAccount: e.target.value})}
        >
          <option value="checking">Checking Account</option>
          <option value="savings">Savings Account</option>
        </select>
      </div>

      <button type="submit" disabled={loading} className="btn-primary">
        {loading ? 'Sending...' : 'Send Money'}
      </button>
    </form>
  );

  const renderTransferForm = () => (
    <form onSubmit={handleTransfer} className="payment-form">
      <h3>🔄 Transfer Money</h3>
      
      <div className="form-row">
        <div className="form-group">
          <label>From Account *</label>
          <select
            value={transfer.fromAccount}
            onChange={(e) => setTransfer({...transfer, fromAccount: e.target.value})}
            required
          >
            <option value="checking">Checking Account</option>
            <option value="savings">Savings Account</option>
            <option value="credit">Credit Card</option>
            <option value="investment">Investment Account</option>
          </select>
        </div>
        <div className="form-group">
          <label>To Account *</label>
          <select
            value={transfer.toAccount}
            onChange={(e) => setTransfer({...transfer, toAccount: e.target.value})}
            required
          >
            <option value="checking">Checking Account</option>
            <option value="savings">Savings Account</option>
            <option value="investment">Investment Account</option>
            <option value="external">External Account</option>
          </select>
        </div>
      </div>

      <div className="form-group">
        <label>Amount *</label>
        <input
          type="number"
          step="0.01"
          value={transfer.amount}
          onChange={(e) => setTransfer({...transfer, amount: e.target.value})}
          placeholder="0.00"
          required
        />
      </div>

      <div className="form-group">
        <label>Description (Optional)</label>
        <input
          type="text"
          value={transfer.description}
          onChange={(e) => setTransfer({...transfer, description: e.target.value})}
          placeholder="What's this transfer for?"
        />
      </div>

      <button type="submit" disabled={loading} className="btn-primary">
        {loading ? 'Transferring...' : 'Transfer Money'}
      </button>
    </form>
  );

  const renderPaymentHistory = () => (
    <div className="payment-history">
      <h3>📋 Payment History</h3>
      {loading ? (
        <div className="loading">Loading payment history...</div>
      ) : paymentHistory.length === 0 ? (
        <div className="no-data">No payments found</div>
      ) : (
        <div className="payment-list">
          {paymentHistory.map((payment) => (
            <div key={payment._id} className="payment-item">
              <div className="payment-info">
                <div className="payment-name">{payment.name}</div>
                <div className="payment-details">
                  {payment.merchantName} • {new Date(payment.date).toLocaleDateString()}
                </div>
                <div className="payment-type">{payment.paymentData?.type || 'Payment'}</div>
              </div>
              <div className="payment-amount">
                -${Math.abs(payment.amount).toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="payment-manager">
      <div className="payment-header">
        <h2>💳 Payments & Transfers</h2>
        <div className="payment-tabs">
          <button
            className={activeTab === 'create' ? 'tab-active' : 'tab'}
            onClick={() => setActiveTab('create')}
          >
            Make Payment
          </button>
          <button
            className={activeTab === 'history' ? 'tab-active' : 'tab'}
            onClick={() => setActiveTab('history')}
          >
            Payment History
          </button>
        </div>
      </div>

      {message && (
        <div className={`message ${message.includes('Failed') ? 'error' : 'success'}`}>
          {message}
          <button onClick={() => setMessage('')} className="close-btn">×</button>
        </div>
      )}

      {activeTab === 'create' && (
        <div className="payment-content">
          <div className="payment-type-selector">
            <button
              className={paymentType === 'bill_payment' ? 'type-active' : 'type-btn'}
              onClick={() => setPaymentType('bill_payment')}
            >
              💳 Bills
            </button>
            <button
              className={paymentType === 'p2p_payment' ? 'type-active' : 'type-btn'}
              onClick={() => setPaymentType('p2p_payment')}
            >
              👥 Send Money
            </button>
            <button
              className={paymentType === 'transfer' ? 'type-active' : 'type-btn'}
              onClick={() => setPaymentType('transfer')}
            >
              🔄 Transfer
            </button>
          </div>

          <div className="payment-form-container">
            {paymentType === 'bill_payment' && renderBillPaymentForm()}
            {paymentType === 'p2p_payment' && renderP2PForm()}
            {paymentType === 'transfer' && renderTransferForm()}
          </div>
        </div>
      )}

      {activeTab === 'history' && renderPaymentHistory()}
    </div>
  );
};

export default PaymentManager;
