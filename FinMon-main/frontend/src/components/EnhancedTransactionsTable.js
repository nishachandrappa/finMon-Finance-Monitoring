import React, { useState } from 'react';

const EnhancedTransactionsTable = ({ transactions = [] }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(Math.abs(amount));
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getCategoryIcon = (category) => {
    const icons = {
      food: '🍽️',
      travel: '✈️',
      medical: '🏥',
      shopping: '🛍️',
      bills: '📄',
      groceries: '🛒',
      entertainment: '🎬',
      gas: '⛽',
      transfer: '💸',
      upi: '📱',
      payment: '💳',
      financial: '🏦',
      utilities: '⚡',
      other: '📦'
    };
    
    // Handle array categories (like ['Transfer', 'UPI'])
    if (Array.isArray(category)) {
      const firstCategory = category[0];
      return icons[firstCategory?.toLowerCase()] || icons.other;
    }
    
    // Handle string categories
    return icons[category?.toLowerCase()] || icons.other;
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      posted: { label: 'Posted', class: 'status-posted' },
      pending: { label: 'Pending', class: 'status-pending' },
      failed: { label: 'Failed', class: 'status-failed' }
    };
    return statusMap[status] || { label: 'Unknown', class: 'status-unknown' };
  };

  // Pagination logic
  const totalPages = Math.ceil(transactions.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentTransactions = transactions.slice(startIndex, endIndex);

  return (
    <div className="enhanced-transactions-table">
      <div className="table-header">
        <h3 className="table-title">Recent Transactions</h3>
        <div className="table-actions">
          <button className="export-btn">Export</button>
          <button className="filter-btn">Filter</button>
        </div>
      </div>
      
      <div className="table-container">
        <table className="transactions-data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Category</th>
              <th>Amount</th>
              <th>Account</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {currentTransactions.map((transaction, index) => (
              <tr key={transaction.transaction_id || index} className="transaction-table-row">
                <td className="date-cell">
                  {formatDate(transaction.date)}
                </td>
                <td className="description-cell">
                  <div className="description-content">
                    <span className="category-icon">
                      {getCategoryIcon(transaction.category)}
                    </span>
                    <div className="description-text">
                      <div className="merchant-name">
                        {transaction.merchant_name || transaction.name || 'Unknown Merchant'}
                      </div>
                      <div className="transaction-detail">
                        {transaction.account_id?.slice(-4) || 'N/A'}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="category-cell">
                  <span className="category-tag">
                    {Array.isArray(transaction.category) 
                      ? transaction.category.join(', ') 
                      : (transaction.category || 'Other')
                    }
                  </span>
                </td>
                <td className={`amount-cell ${transaction.amount > 0 ? 'amount-positive' : 'amount-negative'}`}>
                  {transaction.amount > 0 ? '+' : '-'}{formatCurrency(transaction.amount)}
                </td>
                <td className="account-cell">
                  {transaction.account_name || `****${transaction.account_id?.slice(-4)}` || 'N/A'}
                </td>
                <td className="status-cell">
                  <span className={`status-badge ${getStatusBadge(transaction.status || 'posted').class}`}>
                    {getStatusBadge(transaction.status || 'posted').label}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {transactions.length === 0 && (
          <div className="no-transactions">
            <div className="empty-state">
              <div className="empty-icon">📊</div>
              <h4>No transactions found</h4>
              <p>Your transactions will appear here once you link a bank account.</p>
            </div>
          </div>
        )}
      </div>

      {transactions.length > itemsPerPage && (
        <div className="pagination">
          <button 
            className="pagination-btn"
            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            disabled={currentPage === 1}
          >
            Previous
          </button>
          <span className="pagination-info">
            Page {currentPage} of {totalPages}
          </span>
          <button 
            className="pagination-btn"
            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            disabled={currentPage === totalPages}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};

export default EnhancedTransactionsTable;
