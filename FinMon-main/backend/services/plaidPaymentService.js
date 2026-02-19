const { Configuration, PlaidApi, PlaidEnvironments } = require('plaid');
const Payment = require('../models/Payment');
const Transaction = require('../models/Transaction');

class PlaidPaymentService {
  constructor() {
    const configuration = new Configuration({
      basePath: PlaidEnvironments.sandbox, // Use sandbox for testing
      baseOptions: {
        headers: {
          'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
          'PLAID-SECRET': process.env.PLAID_SECRET,
        },
      },
    });
    this.client = new PlaidApi(configuration);
  }

  // Get user's connected accounts for payment selection
  async getUserAccounts(accessToken) {
    try {
      const accountsResponse = await this.client.accountsGet({
        access_token: accessToken,
      });
      
      return accountsResponse.data.accounts.map(account => ({
        accountId: account.account_id,
        name: account.name,
        type: account.type,
        subtype: account.subtype,
        balance: account.balances.current,
        availableBalance: account.balances.available,
        mask: account.mask,
        officialName: account.official_name
      }));
    } catch (error) {
      console.error('Error fetching accounts:', error);
      throw new Error('Failed to fetch bank accounts');
    }
  }

  // Create payment using Plaid Transfer API (for ACH transfers)
  async createPlaidPayment(userId, paymentData) {
    const {
      fromAccountId,
      toAccountId,
      amount,
      recipient,
      description,
      type = 'transfer'
    } = paymentData;

    try {
      // Generate unique payment ID
      const paymentId = `PAY_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Create payment record
      const payment = new Payment({
        userId,
        paymentId,
        type,
        amount: parseFloat(amount),
        recipient: {
          name: recipient.name || recipient,
          accountNumber: recipient.accountNumber,
          email: recipient.email,
          phone: recipient.phone
        },
        fromAccount: {
          accountId: fromAccountId,
          accountName: paymentData.fromAccountName,
          accountType: paymentData.fromAccountType
        },
        toAccount: toAccountId ? {
          accountId: toAccountId,
          accountName: paymentData.toAccountName,
          accountType: paymentData.toAccountType
        } : null,
        description: description || `Payment to ${recipient.name || recipient}`,
        category: this.categorizePayment(type, recipient.name || recipient),
        status: 'pending',
        scheduledDate: new Date(),
        metadata: {
          confirmationCode: this.generateConfirmationCode(),
          referenceNumber: paymentId,
          plaidTransferId: null // Will be set after Plaid transfer
        }
      });

      await payment.save();

      // For sandbox/demo purposes, simulate the transfer
      // In production, you would use Plaid's Transfer API
      await this.simulateTransfer(payment);

      return payment;
    } catch (error) {
      console.error('Error creating Plaid payment:', error);
      throw new Error('Failed to create payment');
    }
  }

  // Simulate transfer for sandbox environment
  async simulateTransfer(payment) {
    try {
      // Update payment status to processing
      payment.status = 'processing';
      await payment.save();

      // Create debit transaction (outgoing)
      const debitTransaction = new Transaction({
        userId: payment.userId,
        accountId: payment.fromAccount.accountId,
        transactionId: `txn_debit_${payment.paymentId}`,
        amount: -Math.abs(payment.amount),
        date: new Date(),
        name: payment.description,
        merchantName: payment.recipient.name,
        category: [payment.category, 'Transfer'],
        subcategory: ['Payment'],
        mlCategory: 'financial',
        type: 'debit',
        pending: false,
        paymentData: {
          type: payment.type,
          recipient: payment.recipient.name,
          fromAccount: payment.fromAccount.accountId,
          toAccount: payment.toAccount?.accountId,
          paymentId: payment.paymentId
        }
      });

      await debitTransaction.save();

      // Update account balance immediately for demo purposes
      await this.updateAccountBalance(payment.userId, payment.fromAccount.accountId, -Math.abs(payment.amount));

      // Simulate processing delay
      setTimeout(async () => {
        try {
          payment.status = 'completed';
          payment.processedDate = new Date();
          payment.metadata.plaidTransferId = `transfer_${Date.now()}`;
          await payment.save();
          
          console.log(`Payment ${payment.paymentId} completed successfully`);
        } catch (error) {
          console.error('Error completing payment:', error);
          payment.status = 'failed';
          await payment.save();
        }
      }, 3000); // 3 second delay to simulate processing

      return payment;
    } catch (error) {
      console.error('Error simulating transfer:', error);
      payment.status = 'failed';
      await payment.save();
      throw error;
    }
  }

  // Create UPI-style instant payment
  async createInstantPayment(userId, paymentData) {
    const {
      fromAccountId,
      recipientUPI, // UPI ID like user@paytm
      amount,
      description,
      pin // User's transaction PIN
    } = paymentData;

    try {
      // Validate PIN (in real app, you'd verify against user's stored PIN)
      if (!pin || pin.length !== 4) {
        throw new Error('Invalid transaction PIN');
      }

      const paymentId = `UPI_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const payment = new Payment({
        userId,
        paymentId,
        type: 'p2p_payment',
        amount: parseFloat(amount),
        recipient: {
          name: recipientUPI.split('@')[0], // Extract name from UPI ID
          email: recipientUPI
        },
        fromAccount: {
          accountId: fromAccountId,
          accountName: paymentData.fromAccountName,
          accountType: paymentData.fromAccountType
        },
        description: description || `UPI payment to ${recipientUPI}`,
        category: 'transfer',
        status: 'processing',
        scheduledDate: new Date(),
        metadata: {
          confirmationCode: this.generateConfirmationCode(),
          referenceNumber: paymentId,
          upiId: recipientUPI,
          transactionPin: '****' // Never store actual PIN
        }
      });

      await payment.save();

      // Create transaction record
      const transaction = new Transaction({
        userId,
        accountId: fromAccountId,
        transactionId: `txn_upi_${paymentId}`,
        amount: -Math.abs(payment.amount),
        date: new Date(),
        name: `UPI Payment to ${recipientUPI}`,
        merchantName: recipientUPI,
        category: ['Transfer', 'UPI'],
        subcategory: ['P2P Payment'],
        mlCategory: 'financial',
        type: 'debit',
        pending: false,
        paymentData: {
          type: 'p2p_payment',
          recipient: recipientUPI,
          fromAccount: fromAccountId,
          paymentId: paymentId,
          upiTransaction: true
        }
      });

      await transaction.save();

      // Update account balance immediately
      await this.updateAccountBalance(userId, fromAccountId, -Math.abs(payment.amount));

      // Simulate instant processing (UPI is typically instant)
      setTimeout(async () => {
        payment.status = 'completed';
        payment.processedDate = new Date();
        await payment.save();
      }, 1000);

      return payment;
    } catch (error) {
      console.error('Error creating UPI payment:', error);
      throw error;
    }
  }

  // Get payment status
  async getPaymentStatus(paymentId) {
    try {
      const payment = await Payment.findOne({ paymentId });
      if (!payment) {
        throw new Error('Payment not found');
      }

      return {
        paymentId: payment.paymentId,
        status: payment.status,
        amount: payment.amount,
        recipient: payment.recipient.name,
        processedDate: payment.processedDate,
        confirmationCode: payment.metadata.confirmationCode
      };
    } catch (error) {
      console.error('Error getting payment status:', error);
      throw error;
    }
  }

  // Helper methods
  categorizePayment(type, recipientName) {
    const recipient = recipientName.toLowerCase();
    
    if (type === 'bill_payment') {
      if (recipient.includes('electric') || recipient.includes('power')) return 'utilities';
      if (recipient.includes('gas')) return 'utilities';
      if (recipient.includes('water')) return 'utilities';
      if (recipient.includes('internet') || recipient.includes('cable')) return 'utilities';
      return 'utilities';
    }
    
    return 'transfer';
  }

  generateConfirmationCode() {
    return Math.random().toString(36).substr(2, 8).toUpperCase();
  }

  // Validate bank account for payments
  async validateAccount(accessToken, accountId) {
    try {
      const accountsResponse = await this.client.accountsGet({
        access_token: accessToken,
      });
      
      const account = accountsResponse.data.accounts.find(acc => acc.account_id === accountId);
      
      if (!account) {
        throw new Error('Account not found');
      }

      // Check if account has sufficient balance (for demo purposes)
      if (account.balances.available <= 0) {
        throw new Error('Insufficient balance');
      }

      return {
        valid: true,
        account: {
          accountId: account.account_id,
          name: account.name,
          balance: account.balances.available,
          type: account.type
        }
      };
    } catch (error) {
      console.error('Error validating account:', error);
      return { valid: false, error: error.message };
    }
  }

  // Update account balance in local storage (for demo purposes)
  async updateAccountBalance(userId, accountId, amountChange) {
    try {
      const User = require('../models/User');
      const user = await User.findById(userId);
      
      if (!user || !user.plaidAccessToken) {
        console.log('No user or Plaid access token found for balance update');
        return;
      }

      // In a real implementation, you would update the balance through Plaid
      // For demo purposes, we'll store the balance change in user metadata
      if (!user.accountBalances) {
        user.accountBalances = {};
      }

      // Initialize account balance if not exists
      if (!user.accountBalances[accountId]) {
        user.accountBalances[accountId] = {
          balance: 10000, // Default demo balance
          lastUpdated: new Date()
        };
      }

      // Update balance
      user.accountBalances[accountId].balance += amountChange;
      user.accountBalances[accountId].lastUpdated = new Date();

      await user.save();
      
      console.log(`Updated balance for account ${accountId}: ${amountChange}`);
    } catch (error) {
      console.error('Error updating account balance:', error);
    }
  }

  // Get updated account balances including local changes
  async getUserAccountsWithUpdatedBalances(accessToken, userId) {
    try {
      // Get accounts from Plaid
      const accounts = await this.getUserAccounts(accessToken);
      
      // Get user's local balance updates
      const User = require('../models/User');
      const user = await User.findById(userId);
      
      if (user && user.accountBalances) {
        // Apply local balance changes
        accounts.forEach(account => {
          if (user.accountBalances[account.accountId]) {
            account.balance = user.accountBalances[account.accountId].balance;
            account.availableBalance = user.accountBalances[account.accountId].balance;
          }
        });
      }
      
      return accounts;
    } catch (error) {
      console.error('Error getting updated account balances:', error);
      return await this.getUserAccounts(accessToken);
    }
  }
}

module.exports = new PlaidPaymentService();
