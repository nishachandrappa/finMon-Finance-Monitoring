const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const { logger } = require('./utils/logger');

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Database connection
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB connected successfully'))
.catch(err => console.error('MongoDB connection error:', err));

// Initialize ML Service
const mlService = require('./services/mlService');

// Initialize ML service when the server starts
async function initializeServices() {
    try {
        await mlService.initialize();
        logger.info('ML service initialized successfully');
    } catch (error) {
        logger.error('Failed to initialize ML service:', error);
    }
}

// Initialize services
initializeServices();

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/plaid', require('./routes/plaid'));
app.use('/api/budgets', require('./routes/budgets'));
app.use('/api/alerts', require('./routes/alerts'));
app.use('/api/savings', require('./routes/savings'));
app.use('/api/contributions', require('./routes/contributions'));
app.use('/api/mock-transactions', require('./routes/mockTransactions'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/test', require('./routes/testUsers'));
app.use('/api/ai', require('./routes/aiAssistant'));
app.use('/api/ml', require('./routes/mlRoutes'));
app.use('/api/ml', require('./routes/mlInsights'));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok',
    message: 'FinMon Backend is running!',
    services: {
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      mlService: mlService.isTrained ? 'trained' : 'not trained'
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : {}
  });
});

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  logger.info(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  logger.error('Unhandled Rejection:', err);
  // Close server & exit process
  server.close(() => process.exit(1));
});