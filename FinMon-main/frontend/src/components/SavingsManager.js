import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { formatINR } from '../utils/currency';

const SavingsManager = () => {
  const [goals, setGoals] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [showContributionForm, setShowContributionForm] = useState(null);
  const [selectedGoal, setSelectedGoal] = useState(null);

  useEffect(() => {
    fetchGoals();
    fetchDashboard();
  }, []);

  const fetchGoals = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/savings/goals?status=active');
      setGoals(response.data.goals || []);
    } catch (error) {
      console.error('Error fetching savings goals:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDashboard = async () => {
    try {
      const response = await axios.get('/api/savings/dashboard');
      setDashboard(response.data);
    } catch (error) {
      console.error('Error fetching savings dashboard:', error);
    }
  };

  const handleCreateGoal = async (goalData) => {
    try {
      await axios.post('/api/savings/goals', goalData);
      setShowGoalForm(false);
      fetchGoals();
      fetchDashboard();
    } catch (error) {
      console.error('Error creating goal:', error);
      alert('Failed to create savings goal');
    }
  };

  const handleUpdateGoal = async (goalId, goalData) => {
    try {
      await axios.put(`/api/savings/goals/${goalId}`, goalData);
      setEditingGoal(null);
      fetchGoals();
      fetchDashboard();
    } catch (error) {
      console.error('Error updating goal:', error);
      alert('Failed to update savings goal');
    }
  };

  const handleDeleteGoal = async (goalId) => {
    if (window.confirm('Are you sure you want to delete this savings goal?')) {
      try {
        setLoading(true);
        await axios.delete(`/api/savings/goals/${goalId}`);
        // Force refresh the data
        await fetchGoals();
        await fetchDashboard();
        alert('Savings goal deleted successfully');
      } catch (error) {
        console.error('Error deleting goal:', error);
        alert('Failed to delete savings goal');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleAddContribution = async (goalId, contributionData) => {
    try {
      const response = await axios.post(`/api/savings/goals/${goalId}/contributions`, contributionData);
      console.log('Contribution response:', response.data);
      setShowContributionForm(null);
      fetchGoals();
      fetchDashboard();
      // Notify other components (e.g., SummaryCards) that balance has changed
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('balanceUpdated', {
          detail: { newBalance: response.data?.updatedBalance }
        }));
      }
      alert(`Contribution added successfully! New balance: ${response.data.updatedBalance}`);
    } catch (error) {
      console.error('Error adding contribution:', error);
      alert(`Failed to add contribution: ${error.response?.data?.error || error.message}`);
    }
  };

  const formatCurrency = (amount) => {
    return formatINR(amount);
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString();
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return '#22c55e';
      case 'achieved': return '#22c55e';
      case 'on_track': return '#3b82f6';
      case 'behind': return '#f59e0b';
      case 'overdue': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'completed': return 'Completed';
      case 'achieved': return 'Goal Achieved';
      case 'on_track': return 'On Track';
      case 'behind': return 'Behind Schedule';
      case 'overdue': return 'Overdue';
      default: return 'Active';
    }
  };

  const getPriorityIcon = (priority) => {
    switch (priority) {
      case 'critical': return '🔴';
      case 'high': return '🟠';
      case 'medium': return '🟡';
      case 'low': return '🟢';
      default: return '⚪';
    }
  };

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'emergency': return '🚨';
      case 'vacation': return '✈️';
      case 'house': return '🏠';
      case 'car': return '🚗';
      case 'education': return '🎓';
      case 'retirement': return '👴';
      default: return '💰';
    }
  };

  return (
    <div className="savings-manager">
      <div className="savings-header">
        <h2>Savings Goals</h2>
        <div className="header-actions">
          <button 
            className="refresh-btn"
            onClick={() => {
              fetchGoals();
              fetchDashboard();
            }}
            disabled={loading}
          >
            {loading ? '🔄' : '↻'} Refresh
          </button>
          <button 
            className="create-goal-btn"
            onClick={() => setShowGoalForm(true)}
          >
            + Create Goal
          </button>
        </div>
      </div>

      {/* Dashboard Summary */}
      {dashboard && (
        <div className="savings-summary">
          <div className="summary-cards">
            <div className="summary-card">
              <div className="summary-number">{dashboard.summary.totalGoals}</div>
              <div className="summary-label">Total Goals</div>
            </div>
            <div className="summary-card">
              <div className="summary-number">{formatCurrency(dashboard.summary.totalCurrentAmount)}</div>
              <div className="summary-label">Total Saved</div>
            </div>
            <div className="summary-card">
              <div className="summary-number">{formatCurrency(dashboard.summary.totalTargetAmount)}</div>
              <div className="summary-label">Total Target</div>
            </div>
            <div className="summary-card">
              <div className="summary-number">{dashboard.summary.completedGoals}</div>
              <div className="summary-label">Completed</div>
            </div>
          </div>
        </div>
      )}

      {/* Goals Grid */}
      <div className="goals-grid">
        {loading ? (
          <div className="loading-placeholder">Loading savings goals...</div>
        ) : goals.length === 0 ? (
          <div className="empty-goals">
            <div className="empty-icon">💎</div>
            <h3>No Savings Goals Yet</h3>
            <p>Create your first savings goal to start building your financial future!</p>
            <button 
              className="create-first-goal-btn"
              onClick={() => setShowGoalForm(true)}
            >
              Create Your First Goal
            </button>
          </div>
        ) : (
          goals.map((goal) => (
            <div key={goal._id} className="goal-card">
              <div className="goal-card-header">
                <div className="goal-title">
                  <span className="goal-category-icon">{getCategoryIcon(goal.category)}</span>
                  <h3>{goal.name}</h3>
                  <span className="goal-priority">{getPriorityIcon(goal.priority)}</span>
                </div>
                <div className="goal-actions">
                  <button 
                    className="action-btn edit-btn"
                    onClick={() => setEditingGoal(goal)}
                  >
                    ✏️
                  </button>
                  <button 
                    className="action-btn delete-btn"
                    onClick={() => handleDeleteGoal(goal._id)}
                  >
                    🗑️
                  </button>
                </div>
              </div>

              <div className="goal-amounts">
                <div className="current-amount">
                  <span className="amount-label">Saved</span>
                  <span className="amount-value">{formatCurrency(goal.currentAmount)}</span>
                </div>
                <div className="target-amount">
                  <span className="amount-label">Target</span>
                  <span className="amount-value">{formatCurrency(goal.targetAmount)}</span>
                </div>
              </div>

              <div className="goal-progress">
                <div className="progress-bar">
                  <div 
                    className="progress-fill"
                    style={{ 
                      width: `${Math.min(goal.progressPercentage, 100)}%`,
                      backgroundColor: getStatusColor(goal.status)
                    }}
                  ></div>
                </div>
                <div className="progress-info">
                  <span className="progress-percentage">{goal.progressPercentage}%</span>
                  <span 
                    className="goal-status"
                    style={{ color: getStatusColor(goal.status) }}
                  >
                    {getStatusText(goal.status)}
                  </span>
                </div>
              </div>

              <div className="goal-details">
                <div className="detail-item">
                  <span className="detail-label">Remaining:</span>
                  <span className="detail-value">{formatCurrency(goal.remainingAmount)}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Target Date:</span>
                  <span className="detail-value">{formatDate(goal.targetDate)}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Days Left:</span>
                  <span className="detail-value">
                    {goal.daysRemaining > 0 ? `${goal.daysRemaining} days` : 'Overdue'}
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Monthly Needed:</span>
                  <span className="detail-value">{formatCurrency(goal.monthlyRecommendation)}</span>
                </div>
              </div>

              <div className="goal-card-footer">
                <button 
                  className="contribute-btn"
                  onClick={() => setShowContributionForm(goal._id)}
                >
                  + Add Contribution
                </button>
                <button 
                  className="view-details-btn"
                  onClick={() => setSelectedGoal(goal)}
                >
                  View Details
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Goal Form Modal */}
      {(showGoalForm || editingGoal) && (
        <GoalFormModal
          goal={editingGoal}
          onSave={editingGoal ? 
            (data) => handleUpdateGoal(editingGoal._id, data) : 
            handleCreateGoal
          }
          onCancel={() => {
            setShowGoalForm(false);
            setEditingGoal(null);
          }}
        />
      )}

      {/* Contribution Form Modal */}
      {showContributionForm && (
        <ContributionFormModal
          goalId={showContributionForm}
          onSave={handleAddContribution}
          onCancel={() => setShowContributionForm(null)}
        />
      )}

      {/* Goal Details Modal */}
      {selectedGoal && (
        <GoalDetailsModal
          goal={selectedGoal}
          onClose={() => setSelectedGoal(null)}
        />
      )}
    </div>
  );
};

// Goal Form Modal Component
const GoalFormModal = ({ goal, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    name: goal?.name || '',
    description: goal?.description || '',
    targetAmount: goal?.targetAmount || '',
    targetDate: goal?.targetDate ? goal.targetDate.split('T')[0] : '',
    priority: goal?.priority || 'medium',
    category: goal?.category || 'other',
    autoContributionEnabled: goal?.autoContributionEnabled || false,
    autoContributionAmount: goal?.autoContributionAmount || '',
    autoContributionFrequency: goal?.autoContributionFrequency || 'monthly'
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      ...formData,
      targetAmount: parseFloat(formData.targetAmount),
      autoContributionAmount: formData.autoContributionAmount ? parseFloat(formData.autoContributionAmount) : undefined
    });
  };

  return (
    <div className="modal-overlay">
      <div className="goal-form-modal">
        <div className="modal-header">
          <h3>{goal ? 'Edit Goal' : 'Create New Goal'}</h3>
          <button className="close-btn" onClick={onCancel}>×</button>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label>Goal Name *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                required
              />
            </div>
            <div className="form-group">
              <label>Category</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({...formData, category: e.target.value})}
              >
                <option value="emergency">Emergency Fund</option>
                <option value="vacation">Vacation</option>
                <option value="house">House/Down Payment</option>
                <option value="car">Car</option>
                <option value="education">Education</option>
                <option value="retirement">Retirement</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              rows="3"
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Target Amount *</label>
              <input
                type="number"
                step="0.01"
                value={formData.targetAmount}
                onChange={(e) => setFormData({...formData, targetAmount: e.target.value})}
                required
              />
            </div>
            <div className="form-group">
              <label>Target Date *</label>
              <input
                type="date"
                value={formData.targetDate}
                onChange={(e) => setFormData({...formData, targetDate: e.target.value})}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Priority</label>
            <select
              value={formData.priority}
              onChange={(e) => setFormData({...formData, priority: e.target.value})}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>

          <div className="form-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={formData.autoContributionEnabled}
                onChange={(e) => setFormData({...formData, autoContributionEnabled: e.target.checked})}
              />
              Enable Automatic Contributions
            </label>
          </div>

          {formData.autoContributionEnabled && (
            <div className="form-row">
              <div className="form-group">
                <label>Auto Contribution Amount</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.autoContributionAmount}
                  onChange={(e) => setFormData({...formData, autoContributionAmount: e.target.value})}
                />
              </div>
              <div className="form-group">
                <label>Frequency</label>
                <select
                  value={formData.autoContributionFrequency}
                  onChange={(e) => setFormData({...formData, autoContributionFrequency: e.target.value})}
                >
                  <option value="weekly">Weekly</option>
                  <option value="biweekly">Bi-weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            </div>
          )}

          <div className="form-actions">
            <button type="button" className="cancel-btn" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="save-btn">
              {goal ? 'Update Goal' : 'Create Goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Contribution Form Modal Component
const ContributionFormModal = ({ goalId, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    amount: '',
    type: 'manual',
    source: 'transfer',
    description: '',
    contributionDate: new Date().toISOString().split('T')[0]
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(goalId, {
      ...formData,
      amount: parseFloat(formData.amount)
    });
  };

  return (
    <div className="modal-overlay">
      <div className="contribution-form-modal">
        <div className="modal-header">
          <h3>Add Contribution</h3>
          <button className="close-btn" onClick={onCancel}>×</button>
        </div>
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Amount *</label>
            <input
              type="number"
              step="0.01"
              value={formData.amount}
              onChange={(e) => setFormData({...formData, amount: e.target.value})}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Source</label>
              <select
                value={formData.source}
                onChange={(e) => setFormData({...formData, source: e.target.value})}
              >
                <option value="transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="direct_deposit">Direct Deposit</option>
                <option value="investment_return">Investment Return</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label>Date</label>
              <input
                type="date"
                value={formData.contributionDate}
                onChange={(e) => setFormData({...formData, contributionDate: e.target.value})}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Description</label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              placeholder="Optional description"
            />
          </div>

          <div className="form-actions">
            <button type="button" className="cancel-btn" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="save-btn">
              Add Contribution
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Goal Details Modal Component (placeholder for now)
const GoalDetailsModal = ({ goal, onClose }) => {
  return (
    <div className="modal-overlay">
      <div className="goal-details-modal">
        <div className="modal-header">
          <h3>{goal.name} - Details</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <div className="modal-content">
          <p>Detailed view with contributions history, recommendations, and projections coming soon...</p>
        </div>
      </div>
    </div>
  );
};

export default SavingsManager;
