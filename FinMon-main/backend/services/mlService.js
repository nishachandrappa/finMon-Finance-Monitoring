const TransactionClassifier = require('../ml/transactionClassifier');
const Transaction = require('../models/Transaction');
const { logger } = require('../utils/logger');

class MLService {
    constructor() {
        this.classifier = new TransactionClassifier();
        this.isTrained = false;
    }

    // Initialize the ML service
    async initialize() {
        try {
            // Load existing transactions to train the model
            const transactions = await Transaction.find({ category: { $exists: true, $ne: '' } });
            
            if (transactions.length > 0) {
                logger.info(`Training ML model with ${transactions.length} labeled transactions...`);
                await this.classifier.train(transactions);
                this.isTrained = true;
                logger.info('ML model training completed successfully');
            } else {
                logger.warn('No labeled transactions found for training. Model will be trained when transactions are categorized.');
            }
        } catch (error) {
            logger.error('Error initializing ML service:', error);
            throw error;
        }
    }

    // Categorize a single transaction
    async categorizeTransaction(transaction) {
        if (!this.isTrained) {
            logger.warn('ML model not yet trained. Using default category.');
            return {
                category: 'other',
                confidence: 0,
                probabilities: { other: 1 }
            };
        }

        try {
            return this.classifier.predict(transaction);
        } catch (error) {
            logger.error('Error categorizing transaction:', error);
            return {
                category: 'other',
                confidence: 0,
                error: error.message
            };
        }
    }

    // Categorize multiple transactions
    async categorizeTransactions(transactions) {
        if (!this.isTrained) {
            logger.warn('ML model not yet trained. Using default categories.');
            return transactions.map(tx => ({
                ...tx.toObject(),
                predictedCategory: 'other',
                confidence: 0,
                isAutoCategorized: true
            }));
        }

        try {
            return await Promise.all(transactions.map(async tx => {
                const prediction = await this.classifier.predict(tx);
                return {
                    ...tx.toObject(),
                    predictedCategory: prediction.category,
                    confidence: prediction.confidence,
                    isAutoCategorized: prediction.confidence > 0.7 // Auto-categorize if confidence > 70%
                };
            }));
        } catch (error) {
            logger.error('Error categorizing transactions:', error);
            return transactions.map(tx => ({
                ...tx.toObject(),
                predictedCategory: 'other',
                confidence: 0,
                isAutoCategorized: false,
                error: error.message
            }));
        }
    }

    // Retrain the model with new data
    async retrainModel() {
        try {
            const transactions = await Transaction.find({ category: { $exists: true, $ne: '' } });
            if (transactions.length === 0) {
                logger.warn('No labeled transactions available for retraining');
                return { success: false, message: 'No labeled transactions available' };
            }

            logger.info(`Retraining ML model with ${transactions.length} transactions...`);
            await this.classifier.train(transactions);
            this.isTrained = true;
            
            // Optionally save the model
            // await this.classifier.saveModel('./ml_models/transaction_classifier');
            
            logger.info('ML model retraining completed successfully');
            return { success: true, message: 'Model retrained successfully' };
        } catch (error) {
            logger.error('Error retraining ML model:', error);
            return { success: false, message: error.message };
        }
    }
}

// Create a singleton instance
const mlService = new MLService();

module.exports = mlService;
