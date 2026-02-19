import React, { useState, useEffect } from 'react';
import axios from 'axios';

const AlertManager = () => {
  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('all'); // all, unread, read
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAlerts();
    fetchStats();
  }, [filter]);

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      const params = filter === 'unread' ? { unreadOnly: true } : {};
      const response = await axios.get('/api/alerts', { params });
      setAlerts(response.data.alerts || []);
    } catch (error) {
      console.error('Error fetching alerts:', error);
      setError('Failed to fetch alerts');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await axios.get('/api/alerts/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching alert stats:', error);
    }
  };

  const markAsRead = async (alertId) => {
    try {
      await axios.put(`/api/alerts/${alertId}/read`);
      await fetchAlerts();
      await fetchStats();
    } catch (error) {
      console.error('Error marking alert as read:', error);
      setError('Failed to mark alert as read');
    }
  };

  const markAllAsRead = async () => {
    try {
      await axios.put('/api/alerts/read-all');
      await fetchAlerts();
      await fetchStats();
    } catch (error) {
      console.error('Error marking all alerts as read:', error);
      setError('Failed to mark all alerts as read');
    }
  };

  const deleteAlert = async (alertId) => {
    if (!window.confirm('Are you sure you want to delete this alert?')) return;

    try {
      await axios.delete(`/api/alerts/${alertId}`);
      await fetchAlerts();
      await fetchStats();
    } catch (error) {
      console.error('Error deleting alert:', error);
      setError('Failed to delete alert');
    }
  };

  const getAlertIcon = (type) => {
    switch (type) {
      case 'budget_warning': return '⚠️';
      case 'budget_exceeded': return '🚨';
      case 'unusual_spending': return '📈';
      case 'goal_achieved': return '✅';
      default: return '📢';
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high': return '#ef4444';
      case 'medium': return '#f97316';
      case 'low': return '#22c55e';
      default: return '#64748b';
    }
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
    <div className="alert-manager">
      <div className="alert-header">
        <h2>Notifications & Alerts</h2>
        <div className="alert-actions">
          {stats.unreadAlerts > 0 && (
            <button 
              className="mark-all-read-btn"
              onClick={markAllAsRead}
            >
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {/* Alert Stats */}
      <div className="alert-stats">
        <div className="stat-card">
          <div className="stat-value">{stats.totalAlerts || 0}</div>
          <div className="stat-label">Total Alerts</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.unreadAlerts || 0}</div>
          <div className="stat-label">Unread</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.todayAlerts || 0}</div>
          <div className="stat-label">Today</div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="alert-filters">
        <button 
          className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All Alerts
        </button>
        <button 
          className={`filter-tab ${filter === 'unread' ? 'active' : ''}`}
          onClick={() => setFilter('unread')}
        >
          Unread ({stats.unreadAlerts || 0})
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="alert alert-error">
          <div className="alert-content">{error}</div>
        </div>
      )}

      {/* Alerts List */}
      <div className="alerts-list">
        {loading ? (
          <div className="loading-state">Loading alerts...</div>
        ) : alerts.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🔔</div>
            <h3>No alerts yet</h3>
            <p>You'll see budget warnings and spending notifications here</p>
          </div>
        ) : (
          alerts.map(alert => (
            <div 
              key={alert._id} 
              className={`alert-item ${!alert.isRead ? 'unread' : ''}`}
            >
              <div className="alert-icon">
                {getAlertIcon(alert.type)}
              </div>
              
              <div className="alert-content">
                <div className="alert-message">{alert.message}</div>
                <div className="alert-meta">
                  <span className="alert-category">{alert.category}</span>
                  <span 
                    className="alert-severity"
                    style={{ color: getSeverityColor(alert.severity) }}
                  >
                    {alert.severity}
                  </span>
                  <span className="alert-time">{formatTimeAgo(alert.createdAt)}</span>
                </div>
                
                {alert.data && (
                  <div className="alert-details">
                    <span>Spent: ${alert.data.spent?.toFixed(2)}</span>
                    <span>Limit: ${alert.data.limit?.toFixed(2)}</span>
                    <span>Usage: {alert.data.percentage}%</span>
                  </div>
                )}
              </div>
              
              <div className="alert-actions">
                {!alert.isRead && (
                  <button 
                    className="mark-read-btn"
                    onClick={() => markAsRead(alert._id)}
                    title="Mark as read"
                  >
                    ✓
                  </button>
                )}
                <button 
                  className="delete-alert-btn"
                  onClick={() => deleteAlert(alert._id)}
                  title="Delete alert"
                >
                  🗑️
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default AlertManager;
