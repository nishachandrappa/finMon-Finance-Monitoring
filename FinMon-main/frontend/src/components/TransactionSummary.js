import React from 'react';

const TransactionSummary = ({ summary }) => {
  const formatCurrency = (amount) => {
    return `$${Math.abs(amount).toFixed(2)}`;
  };

  const getCategoryEntries = () => {
    return Object.entries(summary.categoryBreakdown || {})
      .sort(([,a], [,b]) => b - a)
      .slice(0, 8); // Show top 8 categories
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

  return (
    <div>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{summary.totalTransactions}</div>
          <div className="stat-label">Total Transactions</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#e53e3e' }}>
            {formatCurrency(summary.totalSpent)}
          </div>
          <div className="stat-label">Total Spent</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#38a169' }}>
            {formatCurrency(summary.totalIncome)}
          </div>
          <div className="stat-label">Total Income</div>
        </div>
        
        <div className="stat-card">
          <div className="stat-value">
            {formatCurrency(summary.averageTransaction)}
          </div>
          <div className="stat-label">Avg Transaction</div>
        </div>
      </div>

      {getCategoryEntries().length > 0 && (
        <div className="card">
          <h3 style={{ marginBottom: '16px' }}>AI-Categorized Spending Breakdown</h3>
          <div>
            {getCategoryEntries().map(([category, amount]) => (
              <div 
                key={category}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 0',
                  borderBottom: '1px solid #e2e8f0'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <div 
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      backgroundColor: getCategoryColor(category),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '16px',
                      marginRight: '12px'
                    }}
                  >
                    {getCategoryIcon(category)}
                  </div>
                  <span style={{ 
                    textTransform: 'capitalize', 
                    fontWeight: '500',
                    color: getCategoryColor(category)
                  }}>
                    {category}
                  </span>
                </div>
                <span style={{ fontWeight: '600', fontSize: '16px' }}>
                  {formatCurrency(amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default TransactionSummary;
