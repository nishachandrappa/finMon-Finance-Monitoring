import React from 'react';
import { formatINR } from '../utils/currency';

const SimpleSummaryCards = ({ summary, accounts, transactions, user }) => {
  const formatCurrency = (amount) => {
    return formatINR(Math.abs(amount));
  };

  // Use backend-maintained balance
  const getTotalBalance = () => {
    return user?.currentBalance || 0;
  };

  return (
    <div className="simple-summary-cards">
      <div className="summary-card">
        <div className="card-title">Total Income</div>
        <div className="card-value income">
          {formatCurrency(summary?.totalIncome || 0)}
        </div>
      </div>
      
      <div className="summary-card">
        <div className="card-title">Amount Spent</div>
        <div className="card-value expense">
          -{formatCurrency(summary?.totalSpent || 0)}
        </div>
      </div>
      
      <div className="summary-card">
        <div className="card-title">Total Balance</div>
        <div className="card-value balance">
          {formatCurrency(getTotalBalance())}
        </div>
      </div>
    </div>
  );
};

export default SimpleSummaryCards;
