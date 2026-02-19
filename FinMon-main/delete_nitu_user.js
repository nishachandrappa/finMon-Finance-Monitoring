const mongoose = require('mongoose');
require('dotenv').config();

// Import models
const User = require('./backend/models/User');
const Transaction = require('./backend/models/Transaction');
const Budget = require('./backend/models/Budget');
const Alert = require('./backend/models/Alert');
const SavingsGoal = require('./backend/models/SavingsGoal');
const Contribution = require('./backend/models/Contribution');

async function deleteNituUser() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('Connected to MongoDB');

    // Find nitu user
    const nituUser = await User.findOne({ email: 'nitu@gmail.com' });
    if (!nituUser) {
      console.log('User nitu@gmail.com not found');
      process.exit(0);
    }

    const userId = nituUser._id;
    console.log(`Found user: ${nituUser.email} (ID: ${userId})`);

    // Delete all associated data
    const transactionResult = await Transaction.deleteMany({ userId });
    console.log(`Deleted ${transactionResult.deletedCount} transactions`);

    const budgetResult = await Budget.deleteMany({ userId });
    console.log(`Deleted ${budgetResult.deletedCount} budgets`);

    const alertResult = await Alert.deleteMany({ userId });
    console.log(`Deleted ${alertResult.deletedCount} alerts`);

    const savingsGoalResult = await SavingsGoal.deleteMany({ userId });
    console.log(`Deleted ${savingsGoalResult.deletedCount} savings goals`);

    const contributionResult = await Contribution.deleteMany({ userId });
    console.log(`Deleted ${contributionResult.deletedCount} contributions`);

    // Delete the user account
    await User.findByIdAndDelete(userId);
    console.log(`Deleted user account: ${nituUser.email}`);

    console.log('✅ Successfully deleted nitu@gmail.com and all associated data');
    
  } catch (error) {
    console.error('❌ Error deleting user:', error);
  } finally {
    mongoose.connection.close();
    process.exit(0);
  }
}

deleteNituUser();
