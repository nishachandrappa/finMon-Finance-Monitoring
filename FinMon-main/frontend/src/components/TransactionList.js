import React from 'react';

const TransactionList = ({ transactions }) => {
  const formatAmount = (amount) => {
    const absAmount = Math.abs(amount);
    return `$${absAmount.toFixed(2)}`;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getCategoryIcon = (category) => {
    const icons = {
      food: '🍽️',
      groceries: '🛒',
      shopping: '🛍️',
      travel: '✈️',
      entertainment: '🎬',
      utilities: '⚡',
      healthcare: '🏥',
      gas: '⛽',
      financial: '💳',
      other: '📝'
    };
    return icons[category] || icons.other;
  };

  const getCategoryColor = (category) => {
    const colors = {
      food: '#ff6b6b',
      groceries: '#4ecdc4',
      shopping: '#45b7d1',
      travel: '#96ceb4',
      entertainment: '#feca57',
      utilities: '#ff9ff3',
      healthcare: '#54a0ff',
      gas: '#5f27cd',
      financial: '#00d2d3',
      other: '#c8d6e5'
    };
    return colors[category] || colors.other;
  };

  if (!transactions || transactions.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: '#718096' }}>
        <p>No transactions found.</p>
        <p>Click "Refresh Transactions" to sync your latest transactions.</p>
      </div>
    );
  }

  return (
    <div>
      {transactions.map((transaction) => (
        <div key={transaction._id} className="transaction-item">
          <div style={{ display: 'flex', alignItems: 'center', marginRight: '16px' }}>
            <div 
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                backgroundColor: getCategoryColor(transaction.mlCategory),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
                marginRight: '12px'
              }}
            >
              {getCategoryIcon(transaction.mlCategory)}
            </div>
          </div>
          <div className="transaction-details">
            <div className="transaction-name">{transaction.name}</div>
            <div className="transaction-date">
              {formatDate(transaction.date)}
              {transaction.mlCategory && (
                <span 
                  style={{ 
                    marginLeft: '8px', 
                    color: getCategoryColor(transaction.mlCategory),
                    fontWeight: '600',
                    textTransform: 'capitalize'
                  }}
                >
                  • {transaction.mlCategory}
                </span>
              )}
            </div>
            {transaction.merchantName && (
              <div style={{ fontSize: '12px', color: '#a0aec0' }}>
                {transaction.merchantName}
              </div>
            )}
          </div>
          <div 
            className={`transaction-amount ${transaction.amount > 0 ? 'negative' : 'positive'}`}
          >
            {transaction.amount > 0 ? '-' : '+'}{formatAmount(transaction.amount)}
          </div>
        </div>
      ))}
    </div>
  );
};

export default TransactionList;
