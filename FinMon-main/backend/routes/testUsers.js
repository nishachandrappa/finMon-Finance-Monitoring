const express = require('express');
const router = express.Router();
const User = require('../models/User');
const bcrypt = require('bcryptjs');

// Create test users for P2P payments
router.post('/create-test-users', async (req, res) => {
  try {
    console.log('Creating test users...');
    const testUsers = [
      {
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
        currentBalance: 25000,
        totalSpent: 0
      },
      {
        name: 'Jane Smith',
        email: 'jane@example.com',
        password: 'password123',
        currentBalance: 30000,
        totalSpent: 0
      },
      {
        name: 'Bob Johnson',
        email: 'bob@example.com',
        password: 'password123',
        currentBalance: 20000,
        totalSpent: 0
      },
      {
        name: 'Alice Brown',
        email: 'alice@example.com',
        password: 'password123',
        currentBalance: 35000,
        totalSpent: 0
      }
    ];

    const createdUsers = [];
    
    for (const userData of testUsers) {
      // Check if user already exists
      const existingUser = await User.findOne({ email: userData.email });
      if (!existingUser) {
        const salt = await bcrypt.genSalt(10);
        userData.password = await bcrypt.hash(userData.password, salt);
        
        const user = new User(userData);
        await user.save();
        createdUsers.push({
          name: user.name,
          email: user.email,
          balance: user.currentBalance
        });
      }
    }

    console.log(`Successfully created ${createdUsers.length} test users`);
    if (createdUsers.length === 0) {
      res.json({
        message: `Test users already exist. Found ${testUsers.length} users in database.`,
        users: testUsers.map(u => ({ name: u.name, email: u.email }))
      });
    } else {
      res.json({
        message: `Created ${createdUsers.length} test users`,
        users: createdUsers
      });
    }
  } catch (error) {
    console.error('Error creating test users:', error);
    res.status(500).json({ error: 'Failed to create test users', details: error.message });
  }
});

// Get all users (for debugging)
router.get('/all-users', async (req, res) => {
  try {
    const users = await User.find({}, 'name email currentBalance totalSpent createdAt');
    res.json({ users });
  } catch (error) {
    console.error('Error fetching all users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

module.exports = router;
