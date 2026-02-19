import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';
import SummaryCards from './SummaryCards';
import ChartsSection from './ChartsSection';
import EnhancedTransactionsTable from './EnhancedTransactionsTable';
import BudgetsAlertsSection from './BudgetsAlertsSection';
import BudgetManager from './BudgetManager';
import AlertManager from './AlertManager';
import SavingsManager from './SavingsManager';
import PaymentManager from './PaymentManager';
import TransactionsTable from './TransactionsTable';
import SimpleSummaryCards from './SimpleSummaryCards';
import PlaidLink from './PlaidLink';
import SimpleAIAssistant from './SimpleAIAssistant';
import UPIPaymentInterface from './UPIPaymentInterface';
import EnhancedPaymentInterface from './EnhancedPaymentInterface';
import axios from 'axios';
import './UPIPaymentInterface.css';
import MLInsights from './MLInsights';


const Dashboard = () => {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchTransactions = async () => {
    try {
      const response = await axios.get('/api/transactions?limit=200');
      console.log('Fetched transactions:', response.data.transactions?.length || 0);
      setTransactions(response.data.transactions || []);
    } catch (error) {
      console.error('Error fetching transactions:', error);
      setError('Failed to fetch transactions');
    }
  };

  const fetchSummary = async () => {
    try {
      const response = await axios.get('/api/transactions/summary');
      setSummary(response.data);
    } catch (error) {
      console.error('Error fetching summary:', error);
    }
  };

  const fetchAccounts = async () => {
    try {
      const response = await axios.get('/api/plaid/accounts');
      setAccounts(response.data.accounts);
    } catch (error) {
      console.error('Error fetching accounts:', error);
    }
  };

  const syncTransactions = async () => {
    if (!user.hasPlaidAccount) {
      setError('Please link a bank account first');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await axios.post('/api/transactions/sync');
      setSuccess(response.data.message);
      
      // Refresh data after sync
      await fetchTransactions();
      await fetchSummary();
      await fetchAccounts();
    } catch (error) {
      console.error('Sync error:', error);
      setError(error.response?.data?.message || 'Failed to sync transactions');
    } finally {
      setLoading(false);
    }
  };

  const generateMockTransactions = async () => {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      console.log('Generating mock transactions...');
      const response = await axios.post('/api/mock-transactions/generate', { count: 50 });
      console.log('Mock generation response:', response.data);
      setSuccess(response.data.message);
      
      // Refresh data after generating
      await fetchTransactions();
      await fetchSummary();
      if (user && user.hasPlaidAccount) {
        await fetchAccounts();
      }

      // Notify other components of balance change
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('balanceUpdated', {
          detail: { newBalance: response.data?.updatedBalance }
        }));
      }
    } catch (error) {
      console.error('Mock generation error:', error);
      console.error('Error response:', error.response?.data);
      setError(error.response?.data?.error || error.response?.data?.message || 'Failed to generate test transactions');
    } finally {
      setLoading(false);
    }
  };

  const clearMockTransactions = async () => {
    if (!window.confirm('Are you sure you want to clear all test transactions?')) {
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await axios.delete('/api/mock-transactions/clear');
      setSuccess(response.data.message);
      
      // Refresh data after clearing
      await fetchTransactions();
      await fetchSummary();
    } catch (error) {
      console.error('Clear mock transactions error:', error);
      setError(error.response?.data?.message || 'Failed to clear test transactions');
    } finally {
      setLoading(false);
    }
  };

  const handlePlaidSuccess = async (data) => {
    setSuccess('Bank account linked successfully!');
    setError('');
    
    // Update user data
    const updatedUser = { ...user, hasPlaidAccount: true };
    updateUser(updatedUser);
    
    // Automatically sync transactions after linking
    console.log('Auto-syncing transactions after bank link...');
    setTimeout(async () => {
      try {
        await syncTransactions();
        console.log('Auto-sync completed');
      } catch (error) {
        console.error('Auto-sync failed:', error);
        setError('Bank linked but failed to sync transactions. Please click "Refresh Transactions"');
      }
    }, 2000);
  };

  const handlePlaidError = (errorMessage) => {
    setError(errorMessage);
    setSuccess('');
  };

  const refreshDashboardData = async () => {
    console.log('Dashboard: Refreshing all data...');
    await fetchTransactions();
    await fetchSummary();
    if (user && user.hasPlaidAccount) {
      await fetchAccounts();
    }
    console.log('Dashboard: Data refresh completed');
  };

  useEffect(() => {
    refreshDashboardData();
    
    // Set global refresh function for payment interface
    window.refreshDashboardData = refreshDashboardData;
    
    // Listen for balance update events
    const handleBalanceUpdate = () => {
      console.log('Dashboard: Balance update event received');
      refreshDashboardData();
    };
    
    window.addEventListener('balanceUpdated', handleBalanceUpdate);
    
    // Cleanup
    return () => {
      delete window.refreshDashboardData;
      window.removeEventListener('balanceUpdated', handleBalanceUpdate);
    };
  }, [user]);

  // Clear messages after 5 seconds
  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess('');
        setError('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [success, error]);

  const getPageTitle = () => {
    switch (activeTab) {
      case 'dashboard': return 'Dashboard';
      case 'transactions': return 'Transactions';
      case 'budgets': return 'Budget Management';
      case 'alerts': return 'Alerts & Notifications';
      case 'savings': return 'Savings Goals';
      case 'bank-accounts': return 'Bank Accounts';
      case 'chatbot': return 'AI Assistant';
      default: return 'Dashboard';
    }
  };

  const handleNotificationClick = () => {
    setActiveTab('alerts');
  };

  const renderContent = () => {
    if (!user?.hasPlaidAccount) {
      return (
        <div className="main-content">
          <TopHeader pageTitle="Welcome" onNotificationClick={handleNotificationClick} />
          
          {/* Messages */}
          {error && (
            <div className="alert alert-error">
              <div className="alert-content">{error}</div>
            </div>
          )}
          
          {success && (
            <div className="alert alert-success">
              <div className="alert-content">{success}</div>
            </div>
          )}

          <div className="welcome-section">
            <div className="welcome-card">
              <h2>Connect Your Bank Account</h2>
              <p>Link your bank account to start tracking transactions and get AI-powered insights.</p>
              <p className="sandbox-info">
                Use sandbox credentials: <strong>user_good</strong> / <strong>pass_good</strong>
              </p>
              <PlaidLink onSuccess={handlePlaidSuccess} onError={handlePlaidError} />
            </div>

            <div className="getting-started-card">
              <h2>Getting Started</h2>
              <ol className="steps-list">
                <li>Click "Link Bank Account" above</li>
                <li>Select a sandbox bank (e.g., "First Platypus Bank")</li>
                <li>Use credentials: <strong>user_good</strong> / <strong>pass_good</strong></li>
                <li>Complete the connection process</li>
                <li>Your transactions will be automatically synced and categorized</li>
              </ol>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="main-content">
        <TopHeader pageTitle={getPageTitle()} onNotificationClick={handleNotificationClick} />
        
        {/* Messages */}
        {error && (
          <div className="alert alert-error">
            <div className="alert-content">{error}</div>
          </div>
        )}
        
        {success && (
          <div className="alert alert-success">
            <div className="alert-content">{success}</div>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <div className="dashboard-grid">
            {/* Row 1: Summary Cards */}
            <div className="dashboard-row summary-row">
              <SummaryCards summary={summary} accounts={accounts} user={user} transactions={transactions} />
            </div>

            {/* Row 2: Charts Section */}
            <div className="dashboard-row charts-row">
              <ChartsSection summary={summary} transactions={transactions} />
            </div>

            {/* Row 3: Transactions Table */}
            <div className="dashboard-row transactions-row">
              <EnhancedTransactionsTable transactions={transactions} />
            </div>

            {/* Row 4: Budgets & Alerts */}
            <div className="dashboard-row budgets-alerts-row">
              <BudgetsAlertsSection />
            </div>
          </div>
        )}

        {activeTab === 'transactions' && (
          <div className="transactions-page">
            <div className="page-actions">
              <button onClick={syncTransactions} className="refresh-btn" disabled={loading}>
                {loading ? '🔄 Syncing...' : '🔄 Refresh Transactions'}
              </button>
              <button onClick={generateMockTransactions} className="mock-btn" disabled={loading}>
                {loading ? '⏳ Generating...' : '🧪 Generate Test Data'}
              </button>
              <button onClick={clearMockTransactions} className="clear-btn" disabled={loading}>
                🗑️ Clear Test Data
              </button>
            </div>
            <TransactionsTable transactions={transactions} />
          </div>
        )}

        {activeTab === 'budgets' && (
          <BudgetManager />
        )}

        {activeTab === 'savings' && <SavingsManager />}
        {activeTab === 'payments' && <EnhancedPaymentInterface />}
        {activeTab === 'bank-accounts' && (
          <div className="bank-accounts-page">
            <div className="page-header">
              <h2>Manage Bank Accounts</h2>
              <PlaidLink onSuccess={handlePlaidSuccess} onError={handlePlaidError} />
            </div>
            <div className="accounts-grid">
              {accounts.map((account, index) => (
                <div key={index} className="account-card">
                  <div className="account-info">
                    <h3>{account.name}</h3>
                    <p className="account-type">{account.type}</p>
                  </div>
                  <div className="account-balance">
                    ₹{(account.balances?.current * 83.12)?.toLocaleString() || '0.00'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'alerts' && (
          <AlertManager />
        )}

        {activeTab === 'chatbot' && (
          <SimpleAIAssistant />
        )}
         {activeTab === 'ml-insights' && <MLInsights />}
      </div>
    );
  };

  return (
    <div className="dashboard-layout">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      {renderContent()}
    </div>
  );
};

export default Dashboard;
