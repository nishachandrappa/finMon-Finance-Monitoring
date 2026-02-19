import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';

const TopHeader = ({ pageTitle = "Dashboard", onNotificationClick }) => {
  const { user, logout } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    fetchNotificationCount();
  }, []);

  const fetchNotificationCount = async () => {
    try {
      const response = await axios.get('/api/alerts/stats');
      setUnreadCount(response.data.unreadAlerts || 0);
    } catch (error) {
      console.error('Error fetching notification count:', error);
    }
  };

  return (
    <div className="top-header">
      <div className="page-title">{pageTitle}</div>
      <div className="header-actions">
        <div className="notifications">
          <button className="notification-btn" onClick={onNotificationClick}>
            <span className="bell-icon">🔔</span>
            {unreadCount > 0 && (
              <span className="notification-badge">{unreadCount}</span>
            )}
          </button>
        </div>
        <div className="user-profile">
          <div className="user-avatar">
            {user?.name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div className="user-info">
            <div className="user-name">{user?.name || 'User'}</div>
            <div className="user-email">{user?.email || 'user@example.com'}</div>
          </div>
          <button
            onClick={logout}
            className="logout-btn"
            title="Logout"
          >
            🚪
          </button>
        </div>
      </div>
    </div>
  );
};

export default TopHeader;
