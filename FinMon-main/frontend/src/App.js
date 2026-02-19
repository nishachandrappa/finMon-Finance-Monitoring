import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import Login from './components/Login';
import Register from './components/Register';
import Dashboard from './components/Dashboard';
import AIAssistant from './components/AIAssistant';
import ProtectedRoute from './components/ProtectedRoute';
import './components/AIAssistant.css';
import './components/PaymentInterface.css';
import MLInsights from './components/MLInsights';

// ✅ NEW: use MUI Box to control full-width layout
import { Box } from '@mui/material';

function App() {
  return (
    <AuthProvider>
      <Router>
        {/* Full-width wrapper instead of .App div */}
        <Box
          sx={{
            minHeight: '100vh',
            width: '100%',
            m: 0,
            p: 0,
            bgcolor: '#f3f4f6', // matches MLInsights background
          }}
        >
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/ai-assistant"
              element={
                <ProtectedRoute>
                  <AIAssistant />
                </ProtectedRoute>
              }
            />

            <Route
              path="/insights"
              element={
                <ProtectedRoute>
                  <MLInsights />
                </ProtectedRoute>
              }
            />

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Box>
      </Router>
    </AuthProvider>
  );
}

export default App;
