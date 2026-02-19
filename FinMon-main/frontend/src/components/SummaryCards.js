import React, { useEffect, useState } from 'react';
import { formatINR } from '../utils/currency';
import axios from 'axios';

const SummaryCards = ({ summary, accounts, user, transactions }) => {
  // Total balance derived from linked accounts when available; fallback to backend balance
  const [totalBalance, setTotalBalance] = useState(user?.currentBalance || 0);

  // Calculate monthly spent (positive number from summary)
  const monthlySpent = summary?.totalSpent || 0;

  // Real savings progress from API
  const [savingsData, setSavingsData] = useState({ totalCurrentAmount: 0, totalTargetAmount: 0 });

  useEffect(() => {
    const fetchSavings = async () => {
      try {
        const res = await axios.get('/api/savings/dashboard');
        const s = res.data?.summary || {};
        setSavingsData({
          totalCurrentAmount: s.totalCurrentAmount || 0,
          totalTargetAmount: s.totalTargetAmount || 0
        });
      } catch (e) {
        // ignore errors in summary widget
      }
    };
    const fetchBalance = async () => {
      try {
        const res = await axios.get('/api/payments/balance');
        setTotalBalance(res.data?.currentBalance || 0);
      } catch (e) {}
    };

    fetchSavings();
    fetchBalance();

    const onBalanceUpdated = (e) => {
      if (typeof e?.detail?.newBalance === 'number') {
        setTotalBalance(e.detail.newBalance);
      } else {
        fetchBalance();
      }
    };
    window.addEventListener('balanceUpdated', onBalanceUpdated);
    return () => window.removeEventListener('balanceUpdated', onBalanceUpdated);
  }, []);

  // If accounts are provided, compute sum of current balances (convert to INR similar to Bank Accounts page)
  const computedAccountsTotal = Array.isArray(accounts) && accounts.length > 0
    ? accounts.reduce((sum, acc) => sum + ((acc.balances?.current || 0) * 83.12), 0)
    : 0;

  const savingsProgress = savingsData.totalTargetAmount > 0 
    ? Math.round((savingsData.totalCurrentAmount / savingsData.totalTargetAmount) * 100)
    : 0;

  const formatCurrency = (amount) => {
    return formatINR(amount || 0);
  };

  return (
    <div className="summary-cards-grid">
      {/* Total Balance Card */}
      <div className="summary-card balance-card">
        <div className="card-header">
          <h3 className="card-title">Total Balance</h3>
          <div className="card-icon balance-icon">💰</div>
        </div>
        <div className="card-value balance-value">
          {formatCurrency(computedAccountsTotal + totalBalance)}
        </div>
        <div className="card-subtitle">
          Sum of all linked accounts
        </div>
      </div>

      {/* Monthly Spent Card */}
      <div className="summary-card expense-card">
        <div className="card-header">
          <h3 className="card-title">Monthly Spent</h3>
          <div className="card-icon expense-icon">📊</div>
        </div>
        <div className="card-value expense-value">
          -{formatCurrency(monthlySpent)}
        </div>
        <div className="card-subtitle">
          Current month expenses
        </div>
      </div>

      {/* Savings Goal Progress Card */}
      <div className="summary-card savings-card">
        <div className="card-header">
          <h3 className="card-title">Savings Goal Progress</h3>
          <div className="card-icon savings-icon">🎯</div>
        </div>
        <div className="card-value savings-value">
          {Math.min(savingsProgress, 100)}%
        </div>
        <div className="card-subtitle">
          {formatCurrency(savingsData.totalCurrentAmount)} of {formatCurrency(savingsData.totalTargetAmount)}
        </div>
        <div className="progress-bar">
          <div 
            className="progress-fill" 
            style={{ width: `${Math.min(savingsProgress, 100)}%` }}
          ></div>
        </div>
      </div>
    </div>
  );
};

export default SummaryCards;
