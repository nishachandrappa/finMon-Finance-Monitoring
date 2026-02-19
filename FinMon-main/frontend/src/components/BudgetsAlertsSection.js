import React, { useState, useEffect } from 'react';
import axios from 'axios';

const BudgetsAlertsSection = () => {
  const [budgets, setBudgets] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchBudgetData();
    fetchAlerts();
  }, []);

  const fetchBudgetData = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/budgets');
      setBudgets(response.data.budgets?.slice(0, 3) || []); // Show only first 3
    } catch (error) {
      console.error('Error fetching budgets:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAlerts = async () => {
    try {
      const response = await axios.get('/api/alerts?limit=3&unreadOnly=true');
      setAlerts(response.data.alerts || []);
    } catch (error) {
      console.error('Error fetching alerts:', error);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'budget_warning': return '⚠️';
      case 'budget_exceeded': return '🚨';
      case 'unusual_spending': return '📈';
      case 'goal_achieved': return '✅';
      default: return '📢';
    }
  };

  const getBudgetColor = (percentage, notifyThreshold = 80) => {
    if (percentage >= 100) return '#ef4444'; // red
    if (percentage >= notifyThreshold) return '#f97316'; // orange
    return '#3b82f6'; // blue
  };

  const formatTimeAgo = (date) => {
    const now = new Date();
    const alertDate = new Date(date);
    const diffInHours = Math.floor((now - alertDate) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours} hours ago`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays} days ago`;
    
    return alertDate.toLocaleDateString();
  };

  return (
    <div className="budgets-alerts-section">
      {/* Budget Progress */}
      <div className="budget-card">
        <div className="card-header">
          <h3 className="card-title">Budget Progress</h3>
          <button className="view-all-btn">View All</button>
        </div>
        <div className="budget-list">
          {loading ? (
            <div className="loading-placeholder">Loading budgets...</div>
          ) : budgets.length === 0 ? (
            <div className="empty-budgets">
              <p>No budgets created yet</p>
              <button className="create-budget-link">Create Budget</button>
            </div>
          ) : (
            budgets.map((budget, index) => {
              const percentage = budget.percentage || 0;
              const color = getBudgetColor(percentage, budget.notifyThreshold);
              
              return (
                <div key={budget._id || index} className="budget-item">
                  <div className="budget-info">
                    <div className="budget-category">{budget.category} Budget</div>
                    <div className="budget-amounts">
                      {formatCurrency(budget.spent || 0)} of {formatCurrency(budget.limit)}
                    </div>
                  </div>
                  <div className="progress-container">
                    <div className="progress-bar-bg">
                      <div 
                        className="progress-bar-fill"
                        style={{ 
                          width: `${Math.min(percentage, 100)}%`,
                          backgroundColor: color
                        }}
                      ></div>
                    </div>
                    <span className="progress-percentage">{percentage}%</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Notifications Panel */}
      <div className="notifications-card">
        <div className="card-header">
          <h3 className="card-title">Recent Alerts</h3>
          <button className="clear-all-btn">View All</button>
        </div>
        <div className="notifications-list">
          {alerts.length === 0 ? (
            <div className="empty-notifications">
              <p>No recent alerts</p>
            </div>
          ) : (
            alerts.map((alert) => (
              <div key={alert._id} className="notification-item">
                <div className="notification-icon">
                  {getNotificationIcon(alert.type)}
                </div>
                <div className="notification-content">
                  <div className="notification-message">{alert.message}</div>
                  <div className="notification-time">{formatTimeAgo(alert.createdAt)}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default BudgetsAlertsSection;
