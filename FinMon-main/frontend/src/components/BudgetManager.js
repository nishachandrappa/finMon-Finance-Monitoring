import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { formatINR } from '../utils/currency';

const BudgetManager = () => {
  const [budgets, setBudgets] = useState([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    category: '',
    limit: '',
    period: 'monthly',
    notifyThreshold: 80
  });

  const categories = [
    { value: 'food', label: 'Food & Dining', icon: '🍽️' },
    { value: 'travel', label: 'Travel', icon: '✈️' },
    { value: 'medical', label: 'Medical & Healthcare', icon: '🏥' },
    { value: 'shopping', label: 'Shopping', icon: '🛍️' },
    { value: 'bills', label: 'Bills & Utilities', icon: '📄' },
    { value: 'groceries', label: 'Groceries', icon: '🛒' },
    { value: 'entertainment', label: 'Entertainment', icon: '🎬' },
    { value: 'gas', label: 'Gas & Fuel', icon: '⛽' },
    { value: 'utilities', label: 'Utilities', icon: '💡' },
    { value: 'overall', label: 'Overall (All Spending)', icon: '📊' },
    { value: 'other', label: 'Other', icon: '📦' }
  ];

  useEffect(() => {
    fetchBudgets();
  }, []);

  const fetchBudgets = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/budgets');
      setBudgets(response.data.budgets || []);
    } catch (error) {
      console.error('Error fetching budgets:', error);
      setError('Failed to fetch budgets');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');

      if (editingBudget) {
        await axios.put(`/api/budgets/${editingBudget._id}`, formData);
        setSuccess('Budget updated successfully');
      } else {
        await axios.post('/api/budgets', formData);
        setSuccess('Budget created successfully');
      }

      await fetchBudgets();
      resetForm();
    } catch (error) {
      console.error('Error saving budget:', error);
      setError(error.response?.data?.error || 'Failed to save budget');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (budgetId) => {
    if (!window.confirm('Are you sure you want to delete this budget?')) return;

    try {
      setLoading(true);
      await axios.delete(`/api/budgets/${budgetId}`);
      setSuccess('Budget deleted successfully');
      await fetchBudgets();
    } catch (error) {
      console.error('Error deleting budget:', error);
      setError('Failed to delete budget');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (budget) => {
    setEditingBudget(budget);
    setFormData({
      category: budget.category,
      limit: budget.limit,
      period: budget.period,
      notifyThreshold: budget.notifyThreshold
    });
    setShowCreateForm(true);
  };

  const resetForm = () => {
    setFormData({
      category: '',
      limit: '',
      period: 'monthly',
      notifyThreshold: 80
    });
    setEditingBudget(null);
    setShowCreateForm(false);
  };

  const formatCurrency = (amount) => {
    return formatINR(amount);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'exceeded': return '#ef4444';
      case 'warning': return '#f97316';
      default: return '#22c55e';
    }
  };

  const getStatusText = (budget) => {
    if (budget.percentage >= 100) return 'Over Budget';
    if (budget.percentage >= budget.notifyThreshold) return 'Near Limit';
    return 'On Track';
  };

  return (
    <div className="budget-manager">
      <div className="budget-header">
        <h2>Budget Management</h2>
        <button 
          className="create-budget-btn"
          onClick={() => setShowCreateForm(true)}
        >
          + Create Budget
        </button>
      </div>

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

      {/* Create/Edit Form */}
      {showCreateForm && (
        <div className="budget-form-overlay">
          <div className="budget-form-modal">
            <div className="form-header">
              <h3>{editingBudget ? 'Edit Budget' : 'Create New Budget'}</h3>
              <button 
                className="close-btn"
                onClick={resetForm}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="budget-form">
              <div className="form-group">
                <label>Category</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({...formData, category: e.target.value})}
                  required
                  disabled={editingBudget} // Can't change category when editing
                >
                  <option value="">Select a category</option>
                  {categories.map(cat => (
                    <option key={cat.value} value={cat.value}>
                      {cat.icon} {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Budget Limit</label>
                <input
                  type="number"
                  value={formData.limit}
                  onChange={(e) => setFormData({...formData, limit: e.target.value})}
                  placeholder="Enter amount"
                  min="0"
                  step="0.01"
                  required
                />
              </div>

              <div className="form-group">
                <label>Period</label>
                <select
                  value={formData.period}
                  onChange={(e) => setFormData({...formData, period: e.target.value})}
                >
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>

              <div className="form-group">
                <label>Notification Threshold (%)</label>
                <input
                  type="number"
                  value={formData.notifyThreshold}
                  onChange={(e) => setFormData({...formData, notifyThreshold: e.target.value})}
                  min="1"
                  max="100"
                  required
                />
                <small>Get notified when you reach this percentage of your budget</small>
              </div>

              <div className="form-actions">
                <button type="button" onClick={resetForm} className="cancel-btn">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="save-btn">
                  {loading ? 'Saving...' : editingBudget ? 'Update Budget' : 'Create Budget'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Budget List */}
      <div className="budgets-grid">
        {loading && budgets.length === 0 ? (
          <div className="loading-state">Loading budgets...</div>
        ) : budgets.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">💰</div>
            <h3>No budgets created yet</h3>
            <p>Create your first budget to start tracking your spending</p>
            <button 
              className="create-first-budget-btn"
              onClick={() => setShowCreateForm(true)}
            >
              Create Your First Budget
            </button>
          </div>
        ) : (
          budgets.map(budget => {
            const categoryInfo = categories.find(cat => cat.value === budget.category);
            const status = budget.percentage >= 100 ? 'exceeded' : 
                          budget.percentage >= budget.notifyThreshold ? 'warning' : 'good';
            
            return (
              <div key={budget._id} className="budget-card">
                <div className="budget-card-header">
                  <div className="category-info">
                    <span className="category-icon">{categoryInfo?.icon || '📦'}</span>
                    <div>
                      <h4>{categoryInfo?.label || budget.category}</h4>
                      <span className="period-badge">{budget.period}</span>
                    </div>
                  </div>
                  <div className="budget-actions">
                    <button 
                      className="edit-btn"
                      onClick={() => handleEdit(budget)}
                    >
                      ✏️
                    </button>
                    <button 
                      className="delete-btn"
                      onClick={() => handleDelete(budget._id)}
                    >
                      🗑️
                    </button>
                  </div>
                </div>

                <div className="budget-amounts">
                  <div className="spent-amount">
                    <span className="label">Spent</span>
                    <span className="amount">{formatCurrency(budget.spent || 0)}</span>
                  </div>
                  <div className="limit-amount">
                    <span className="label">of {formatCurrency(budget.limit)}</span>
                  </div>
                </div>

                <div className="budget-progress">
                  <div className="progress-bar-container">
                    <div 
                      className="progress-bar-fill"
                      style={{ 
                        width: `${Math.min(budget.percentage || 0, 100)}%`,
                        backgroundColor: getStatusColor(status)
                      }}
                    ></div>
                  </div>
                  <div className="progress-info">
                    <span className="percentage">{budget.percentage || 0}%</span>
                    <span 
                      className="status"
                      style={{ color: getStatusColor(status) }}
                    >
                      {getStatusText(budget)}
                    </span>
                  </div>
                </div>

                <div className="remaining-amount">
                  {budget.remaining > 0 ? (
                    <span className="remaining-positive">
                      {formatCurrency(budget.remaining)} remaining
                    </span>
                  ) : (
                    <span className="remaining-negative">
                      {formatCurrency(Math.abs(budget.remaining))} over budget
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default BudgetManager;
