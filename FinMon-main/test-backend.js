// Quick test to check if backend dependencies work
const express = require('express');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

console.log('Testing backend setup...');
console.log('MongoDB URI:', process.env.MONGODB_URI ? 'Set' : 'Not set');
console.log('JWT Secret:', process.env.JWT_SECRET ? 'Set' : 'Not set');
console.log('Plaid Client ID:', process.env.PLAID_CLIENT_ID ? 'Set' : 'Not set');
console.log('Plaid Secret:', process.env.PLAID_SECRET ? 'Set' : 'Not set');
console.log('Plaid Environment:', process.env.PLAID_ENV);

// Test Plaid configuration
try {
  const { Configuration, PlaidApi, PlaidEnvironments } = require('plaid');
  
  const configuration = new Configuration({
    basePath: PlaidEnvironments[process.env.PLAID_ENV],
    baseOptions: {
      headers: {
        'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
        'PLAID-SECRET': process.env.PLAID_SECRET,
      },
    },
  });
  
  const client = new PlaidApi(configuration);
  console.log('✅ Plaid client initialized successfully');
  
} catch (error) {
  console.error('❌ Plaid initialization error:', error.message);
}

console.log('Test completed. Press Ctrl+C to exit.');
