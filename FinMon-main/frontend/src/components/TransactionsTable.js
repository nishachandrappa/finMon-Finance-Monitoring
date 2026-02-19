import React, { useState } from 'react';

const TransactionsTable = ({ transactions, onViewAll }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const transactionsPerPage = 50;

  const filteredTransactions = transactions.filter(transaction => {
    const matchesSearch = transaction.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         transaction.merchantName?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = filterCategory === 'all' || transaction.mlCategory === filterCategory;
    return matchesSearch && matchesCategory;
  });

  // Pagination
  const totalPages = Math.ceil(filteredTransactions.length / transactionsPerPage);
  const startIndex = (currentPage - 1) * transactionsPerPage;
  const paginatedTransactions = filteredTransactions.slice(startIndex, startIndex + transactionsPerPage);

  const formatAmount = (amount) => {
    const isNegative = amount > 0; // Plaid uses positive for debits
    const absAmount = Math.abs(amount);
    return `₹${absAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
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
      utilities: '💡',
      healthcare: '🏥',
      gas: '⛽',
      financial: '🏦',
      other: '📝'
    };
    return icons[category] || icons.other;
  };

  if (!transactions || transactions.length === 0) {
    return (
      <div className="transactions-table">
        <div className="table-header">
          <h3>Recent Transactions</h3>
        </div>
        <div className="no-transactions">
          <p>No transactions found. Connect your bank account and sync transactions to get started.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="transactions-table">
      <div className="table-header">
        <h3>Transactions ({filteredTransactions.length})</h3>
        <div className="table-controls">
          <input
            type="text"
            placeholder="Search transactions..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Categories</option>
            <option value="food">Food</option>
            <option value="groceries">Groceries</option>
            <option value="shopping">Shopping</option>
            <option value="travel">Travel</option>
            <option value="entertainment">Entertainment</option>
            <option value="utilities">Utilities</option>
            <option value="healthcare">Healthcare</option>
            <option value="gas">Gas</option>
            <option value="financial">Financial</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      <div className="table-container">
        <table className="transactions-data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Category</th>
              <th>Account</th>
              <th>Bank</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {paginatedTransactions.map((transaction) => (
              <tr key={transaction._id} className="transaction-table-row">
                <td className="date-cell">
                  {formatDate(transaction.date)}
                </td>
                
                <td className="description-cell">
                  <div className="description-content">
                    <span className="category-icon">
                      {getCategoryIcon(transaction.mlCategory)}
                    </span>
                    <div className="description-text">
                      <div className="merchant-name">
                        {transaction.merchantName || transaction.name}
                      </div>
                      {transaction.pending && (
                        <span className="status-badge status-pending">Pending</span>
                      )}
                    </div>
                  </div>
                </td>
                
                <td className="category-cell">
                  <span className="category-tag">
                    {transaction.mlCategory}
                  </span>
                </td>
                
                <td className="account-cell">
                  {transaction.accountId ? `****${transaction.accountId.slice(-4)}` : 'N/A'}
                </td>
                
                <td className="bank-cell">
                  Plaid Bank
                </td>
                
                <td className={`amount-cell ${transaction.amount < 0 ? 'amount-negative' : 'amount-positive'}`}>
                  {transaction.amount < 0 ? '-' : '+'}{formatAmount(transaction.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <button 
            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            disabled={currentPage === 1}
            className="pagination-btn"
          >
            Previous
          </button>
          
          <span className="pagination-info">
            Page {currentPage} of {totalPages}
          </span>
          
          <button 
            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="pagination-btn"
          >
            Next
          </button>
        </div>
      )}
      
      {filteredTransactions.length === 0 && (
        <div className="no-transactions">
          <p>No transactions match your search criteria.</p>
        </div>
      )}
    </div>
  );
};

export default TransactionsTable;
