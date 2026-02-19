const natural = require('natural');
const { logger } = require('../utils/logger');

class TransactionClassifier {
    constructor() {
        this.classifier = new natural.BayesClassifier();
        this.isTrained = false;
    }

    /**
     * Train the classifier with labeled transactions
     * @param {Array} transactions - Array of transaction objects with description and category
     */
    async train(transactions) {
        try {
            if (!transactions || transactions.length === 0) {
                logger.warn('No training data provided for transaction classifier');
                return;
            }

            // Add documents to the classifier
            transactions.forEach(tx => {
                if (tx.description && tx.category) {
                    this.classifier.addDocument(tx.description.toLowerCase(), tx.category);
                }
            });

            // Train the classifier
            this.classifier.train();
            this.isTrained = true;
            logger.info(`Transaction classifier trained with ${transactions.length} examples`);
        } catch (error) {
            logger.error('Error training transaction classifier:', error);
            throw error;
        }
    }

    /**
     * Classify a transaction based on its description
     * @param {string} description - Transaction description
     * @returns {string} - Predicted category
     */
    classify(description) {
        if (!this.isTrained) {
            logger.warn('Transaction classifier has not been trained yet');
            return 'uncategorized';
        }

        if (!description || typeof description !== 'string') {
            return 'uncategorized';
        }

        try {
            const category = this.classifier.classify(description.toLowerCase());
            return category || 'uncategorized';
        } catch (error) {
            logger.error('Error classifying transaction:', error);
            return 'uncategorized';
        }
    }

    /**
     * Get the classification with confidence scores
     * @param {string} description - Transaction description
     * @returns {Object} - Classification result with category and confidence
     */
    getClassifications(description) {
        if (!this.isTrained) {
            logger.warn('Transaction classifier has not been trained yet');
            return { category: 'uncategorized', confidence: 0 };
        }

        if (!description || typeof description !== 'string') {
            return { category: 'uncategorized', confidence: 0 };
        }

        try {
            const classifications = this.classifier.getClassifications(description.toLowerCase());
            if (classifications.length === 0) {
                return { category: 'uncategorized', confidence: 0 };
            }
            
            // Return the classification with the highest confidence
            const bestMatch = classifications[0];
            return {
                category: bestMatch.label,
                confidence: bestMatch.value
            };
        } catch (error) {
            logger.error('Error getting transaction classifications:', error);
            return { category: 'uncategorized', confidence: 0 };
        }
    }
}

module.exports = TransactionClassifier;
