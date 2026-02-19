const express = require('express');
const { Configuration, PlaidApi, PlaidEnvironments } = require('plaid');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');

const router = express.Router();

// Initialize Plaid client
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

// Create link token for Plaid Link
router.post('/create-link-token', auth, async (req, res) => {
  try {
    console.log('Creating link token for user:', req.user._id);
    console.log('Plaid environment:', process.env.PLAID_ENV);
    console.log('Plaid client ID:', process.env.PLAID_CLIENT_ID ? 'Set' : 'Not set');
    console.log('Plaid secret:', process.env.PLAID_SECRET ? 'Set' : 'Not set');

    const request = {
      user: {
        client_user_id: req.user._id.toString(),
        phone_number: '+1 415 555 0123', // Required for sandbox
        email_address: req.user.email,
        legal_name: req.user.name
      },
      client_name: 'FinMon App',
      products: ['transactions'],
      country_codes: ['US'],
      language: 'en',
    };

    const response = await client.linkTokenCreate(request);
    res.json({ link_token: response.data.link_token });
  } catch (error) {
    console.error('Create link token error:', error);
    console.error('Error details:', error.response?.data);
    const errorMessage = error.response?.data?.error_message || 'Failed to create link token';
    res.status(500).json({ 
      message: errorMessage,
      error: error.response?.data || error.message 
    });
  }
});

// Exchange public token for access token
router.post('/exchange-public-token', auth, async (req, res) => {
  try {
    const { public_token } = req.body;

    if (!public_token) {
      return res.status(400).json({ message: 'Public token is required' });
    }

    // Exchange public token for access token
    const response = await client.itemPublicTokenExchange({
      public_token: public_token,
    });

    const { access_token, item_id } = response.data;

    // Get account information
    const accountsResponse = await client.accountsGet({
      access_token: access_token,
    });

    const accounts = accountsResponse.data.accounts.map(account => ({
      accountId: account.account_id,
      name: account.name,
      type: account.type,
      subtype: account.subtype,
      mask: account.mask
    }));

    // Update user with Plaid information
    await User.findByIdAndUpdate(req.user._id, {
      plaidAccessToken: access_token,
      plaidItemId: item_id,
      bankAccounts: accounts
    });

    res.json({
      message: 'Bank account linked successfully',
      accounts: accounts
    });
  } catch (error) {
    console.error('Exchange public token error:', error);
    res.status(500).json({ message: 'Failed to exchange public token' });
  }
});

// Get account balances
router.get('/accounts', auth, async (req, res) => {
  try {
    if (!req.user.plaidAccessToken) {
      return res.status(400).json({ message: 'No bank account linked' });
    }

    const response = await client.accountsBalanceGet({
      access_token: req.user.plaidAccessToken,
    });

    res.json({ accounts: response.data.accounts });
  } catch (error) {
    console.error('Get accounts error:', error);
    res.status(500).json({ message: 'Failed to fetch account information' });
  }
});

module.exports = router;
