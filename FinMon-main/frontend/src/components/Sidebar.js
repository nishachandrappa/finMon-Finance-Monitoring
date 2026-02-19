import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Link, useLocation } from 'react-router-dom';

const Sidebar = ({ activeTab, setActiveTab }) => {
  const { user, logout } = useAuth();
  const location = useLocation();

  const menuItems = [
    { id: 'dashboard', icon: '📊', label: 'Dashboard' },
    { id: 'bank-accounts', icon: '🏦', label: 'Bank Accounts' },
    { id: 'transactions', icon: '💳', label: 'Transactions' },
    { id: 'budgets', icon: '💰', label: 'Budgets' },
    { id: 'savings', icon: '💎', label: 'Savings' },
    { id: 'payments', icon: '💸', label: 'Payments' },
    { id: 'alerts', icon: '🔔', label: 'Alerts' },
    { id: 'ai-assistant', icon: '🤖', label: 'AI Assistant', route: '/ai-assistant' },
    { id: 'ml-insights', icon: '🧠', label: 'ML Insights', route: '/insights' }
  ];

  const handleNavClick = (itemId) => {
    setActiveTab(itemId);
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div className="logo">
          <div className="logo-icon">F</div>
          finMon
        </div>
      </div>
      
      <nav className="sidebar-nav">
        {menuItems.map((item) => {
          // For routed pages (AI Assistant and ML Insights)
          if (item.route) {
            return (
              <Link
                key={item.id}
                to={item.route}
                className={`nav-item ${location.pathname === item.route ? 'active' : ''}`}
                onClick={() => handleNavClick(item.id)}
              >
                <div className="nav-icon">{item.icon}</div>
                {item.label}
              </Link>
            );
          }
          
          // For tab-based navigation
          return (
            <button
              key={item.id}
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => handleNavClick(item.id)}
            >
              <div className="nav-icon">{item.icon}</div>
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default Sidebar;