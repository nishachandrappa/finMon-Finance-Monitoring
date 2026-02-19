import React, { useState, useEffect } from 'react';
import './UPIPaymentInterface.css';

const UPIPaymentInterface = () => {
  const [accounts, setAccounts] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [recipientUPI, setRecipientUPI] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [pin, setPin] = useState('');
  const [showPinInput, setShowPinInput] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [activeTab, setActiveTab] = useState('pay');

  useEffect(() => {
    fetchAccounts();
    fetchPaymentHistory();
  }, []);

  const fetchAccounts = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/payments/accounts', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setAccounts(data.accounts);
        if (data.accounts.length > 0) {
          setSelectedAccount(data.accounts[0].accountId);
        }
      } else {
        setMessage('Please link your bank account first');
      }
    } catch (error) {
      console.error('Error fetching accounts:', error);
      setMessage('Failed to load bank accounts');
    }
  };

  const fetchPaymentHistory = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/payments/history?limit=10', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setPaymentHistory(data.payments || []);
      }
    } catch (error) {
      console.error('Error fetching payment history:', error);
    }
  };

  const handlePayment = async () => {
    if (!selectedAccount || !recipientUPI || !amount) {
      setMessage('Please fill all required fields');
      return;
    }

    if (!recipientUPI.includes('@')) {
      setMessage('Please enter a valid UPI ID (e.g., user@paytm)');
      return;
    }

    if (parseFloat(amount) <= 0) {
      setMessage('Please enter a valid amount');
      return;
    }

    setShowPinInput(true);
  };

  const confirmPayment = async () => {
    if (pin.length !== 4) {
      setMessage('Please enter a 4-digit PIN');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const token = localStorage.getItem('token');
      const selectedAccountData = accounts.find(acc => acc.accountId === selectedAccount);
      
      const response = await fetch('/api/payments/upi-pay', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          fromAccountId: selectedAccount,
          fromAccountName: selectedAccountData?.name,
          fromAccountType: selectedAccountData?.type,
          recipientUPI,
          amount: parseFloat(amount),
          description: description || `Payment to ${recipientUPI}`,
          pin
        })
      });

      const data = await response.json();

      if (response.ok) {
        setMessage(`✅ Payment Successful! Confirmation: ${data.payment.confirmationCode}`);
        // Reset form
        setRecipientUPI('');
        setAmount('');
        setDescription('');
        setPin('');
        setShowPinInput(false);
        // Refresh payment history and accounts (to show updated balances)
        fetchPaymentHistory();
        fetchAccounts();
      } else {
        setMessage(`❌ Payment Failed: ${data.details || data.error}`);
      }
    } catch (error) {
      console.error('Error processing payment:', error);
      setMessage('❌ Payment failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const cancelPayment = () => {
    setShowPinInput(false);
    setPin('');
    setMessage('');
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount);
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="upi-payment-container">
      <div className="upi-header">
        <h2>💳 UPI Payments</h2>
        <p>Pay instantly using your linked bank accounts</p>
      </div>

      <div className="upi-tabs">
        <button 
          className={`tab-button ${activeTab === 'pay' ? 'active' : ''}`}
          onClick={() => setActiveTab('pay')}
        >
          💸 Pay Now
        </button>
        <button 
          className={`tab-button ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          📋 History
        </button>
        <button 
          className={`tab-button ${activeTab === 'accounts' ? 'active' : ''}`}
          onClick={() => setActiveTab('accounts')}
        >
          🏦 Accounts
        </button>
      </div>

      {message && (
        <div className={`message ${message.includes('✅') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      {activeTab === 'pay' && (
        <div className="upi-pay-tab">
          {!showPinInput ? (
            <div className="payment-form">
              <div className="form-group">
                <label>From Account</label>
                <select 
                  value={selectedAccount} 
                  onChange={(e) => setSelectedAccount(e.target.value)}
                  className="form-select"
                >
                  {accounts.map(account => (
                    <option key={account.accountId} value={account.accountId}>
                      {account.name} - {formatCurrency(account.balance)} ({account.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Recipient UPI ID</label>
                <input
                  type="text"
                  value={recipientUPI}
                  onChange={(e) => setRecipientUPI(e.target.value)}
                  placeholder="user@paytm, user@phonepe, etc."
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label>Amount (₹)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  min="1"
                  step="0.01"
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label>Description (Optional)</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Payment for..."
                  className="form-input"
                />
              </div>

              <button 
                onClick={handlePayment}
                className="pay-button"
                disabled={!selectedAccount || !recipientUPI || !amount}
              >
                💳 Pay {amount ? formatCurrency(amount) : ''}
              </button>
            </div>
          ) : (
            <div className="pin-confirmation">
              <div className="payment-summary">
                <h3>Confirm Payment</h3>
                <div className="summary-item">
                  <span>To:</span>
                  <span>{recipientUPI}</span>
                </div>
                <div className="summary-item">
                  <span>Amount:</span>
                  <span className="amount">{formatCurrency(amount)}</span>
                </div>
                <div className="summary-item">
                  <span>From:</span>
                  <span>{accounts.find(acc => acc.accountId === selectedAccount)?.name}</span>
                </div>
              </div>

              <div className="pin-input-section">
                <label>Enter 4-digit Transaction PIN</label>
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.slice(0, 4))}
                  placeholder="••••"
                  maxLength="4"
                  className="pin-input"
                  autoFocus
                />
              </div>

              <div className="confirmation-buttons">
                <button 
                  onClick={cancelPayment}
                  className="cancel-button"
                  disabled={loading}
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmPayment}
                  className="confirm-button"
                  disabled={loading || pin.length !== 4}
                >
                  {loading ? 'Processing...' : 'Confirm Payment'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="upi-history-tab">
          <h3>Recent Payments</h3>
          {paymentHistory.length === 0 ? (
            <div className="no-payments">
              <p>No payments yet</p>
              <button onClick={() => setActiveTab('pay')} className="start-paying-button">
                Make your first payment
              </button>
            </div>
          ) : (
            <div className="payment-list">
              {paymentHistory.map(payment => (
                <div key={payment.paymentId} className="payment-item">
                  <div className="payment-info">
                    <div className="payment-recipient">
                      {payment.type === 'p2p_payment' ? '👤' : '🏢'} {payment.recipient.name}
                    </div>
                    <div className="payment-date">{formatDate(payment.scheduledDate)}</div>
                  </div>
                  <div className="payment-details">
                    <div className="payment-amount">-{formatCurrency(payment.amount)}</div>
                    <div className={`payment-status ${payment.status}`}>
                      {payment.status === 'completed' ? '✅' : 
                       payment.status === 'processing' ? '⏳' : 
                       payment.status === 'failed' ? '❌' : '⏸️'} 
                      {payment.status}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'accounts' && (
        <div className="upi-accounts-tab">
          <h3>Linked Bank Accounts</h3>
          {accounts.length === 0 ? (
            <div className="no-accounts">
              <p>No bank accounts linked</p>
              <p>Please link your bank account using Plaid to make payments</p>
            </div>
          ) : (
            <div className="accounts-list">
              {accounts.map(account => (
                <div key={account.accountId} className="account-card">
                  <div className="account-info">
                    <div className="account-name">
                      🏦 {account.name}
                    </div>
                    <div className="account-type">
                      {account.type} • ••••{account.mask}
                    </div>
                  </div>
                  <div className="account-balance">
                    <div className="balance-label">Available Balance</div>
                    <div className="balance-amount">{formatCurrency(account.balance)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default UPIPaymentInterface;
