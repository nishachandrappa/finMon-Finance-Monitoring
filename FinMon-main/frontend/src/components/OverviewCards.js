import React from 'react';

const OverviewCards = ({ summary, accounts }) => {
  const formatCurrency = (amount) => {
    return `₹${Math.abs(amount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  };

  const getTotalBalance = () => {
    if (!accounts || accounts.length === 0) return 0;
    return accounts.reduce((total, account) => {
      return total + (account.balances?.current || 0);
    }, 0);
  };

  const getMonthlyExpenses = () => {
    return summary?.totalSpent || 0;
  };

  const getSavingsProgress = () => {
    const income = summary?.totalIncome || 0;
    const expenses = summary?.totalSpent || 0;
    if (income === 0) return 0;
    return Math.round(((income - expenses) / income) * 100);
  };

  const cards = [
    {
      title: 'Total Balance',
      value: formatCurrency(getTotalBalance()),
      change: '+2.5%',
      changeType: 'positive',
      icon: '💰',
      iconBg: '#dbeafe'
    },
    {
      title: 'Monthly Expenses',
      value: formatCurrency(getMonthlyExpenses()),
      change: 'This month',
      changeType: 'neutral',
      icon: '📊',
      iconBg: '#f3e8ff'
    },
    {
      title: 'Upcoming Bills',
      value: '₹8,750',
      change: 'Due in 5 days',
      changeType: 'warning',
      icon: '📅',
      iconBg: '#fef3c7'
    },
    {
      title: 'Savings Progress',
      value: `${getSavingsProgress()}%`,
      change: '+5% from last month',
      changeType: 'positive',
      icon: '🎯',
      iconBg: '#d1fae5'
    }
  ];

  return (
    <div className="overview-grid">
      {cards.map((card, index) => (
        <div key={index} className="overview-card">
          <div className="overview-card-header">
            <div className="overview-card-title">{card.title}</div>
            <div 
              className="overview-card-icon"
              style={{ backgroundColor: card.iconBg }}
            >
              {card.icon}
            </div>
          </div>
          <div className="overview-card-value">{card.value}</div>
          <div 
            className={`overview-card-change ${
              card.changeType === 'positive' ? 'change-positive' : 
              card.changeType === 'negative' ? 'change-negative' : ''
            }`}
          >
            {card.change}
          </div>
        </div>
      ))}
    </div>
  );
};

export default OverviewCards;
