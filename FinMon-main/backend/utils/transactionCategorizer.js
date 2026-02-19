const natural = require('natural');

class TransactionCategorizer {
  constructor() {
    this.classifier = new natural.BayesClassifier();
    this.isTrained = false;
    this.trainClassifier();
  }

  trainClassifier() {
    // Training data for transaction categorization
    const trainingData = [
      // Food & Dining
      { text: 'mcdonalds restaurant fast food burger', category: 'food' },
      { text: 'starbucks coffee cafe drink', category: 'food' },
      { text: 'pizza hut restaurant delivery', category: 'food' },
      { text: 'subway sandwich restaurant', category: 'food' },
      { text: 'dominos pizza delivery food', category: 'food' },
      { text: 'kfc chicken restaurant fast food', category: 'food' },
      { text: 'taco bell mexican food restaurant', category: 'food' },
      { text: 'chipotle burrito bowl restaurant', category: 'food' },
      { text: 'dunkin donuts coffee breakfast', category: 'food' },
      { text: 'olive garden restaurant italian', category: 'food' },
      { text: 'applebees restaurant dining bar', category: 'food' },
      { text: 'chilis restaurant bar grill', category: 'food' },
      { text: 'panera bread bakery cafe', category: 'food' },
      { text: 'buffalo wild wings restaurant bar', category: 'food' },
      { text: 'red lobster seafood restaurant', category: 'food' },

      // Groceries
      { text: 'walmart grocery store supermarket', category: 'groceries' },
      { text: 'target grocery store retail', category: 'groceries' },
      { text: 'kroger grocery store supermarket', category: 'groceries' },
      { text: 'safeway grocery store food', category: 'groceries' },
      { text: 'whole foods market organic grocery', category: 'groceries' },
      { text: 'trader joes grocery store', category: 'groceries' },
      { text: 'costco wholesale grocery bulk', category: 'groceries' },
      { text: 'sams club wholesale grocery', category: 'groceries' },
      { text: 'publix grocery store supermarket', category: 'groceries' },
      { text: 'aldi grocery store discount', category: 'groceries' },
      { text: 'food lion grocery store', category: 'groceries' },
      { text: 'giant eagle grocery store', category: 'groceries' },
      { text: 'harris teeter grocery store', category: 'groceries' },
      { text: 'wegmans grocery store supermarket', category: 'groceries' },

      // Shopping
      { text: 'amazon online shopping retail', category: 'shopping' },
      { text: 'ebay online auction shopping', category: 'shopping' },
      { text: 'walmart retail store shopping', category: 'shopping' },
      { text: 'target retail store shopping', category: 'shopping' },
      { text: 'best buy electronics store', category: 'shopping' },
      { text: 'home depot hardware store', category: 'shopping' },
      { text: 'lowes hardware store improvement', category: 'shopping' },
      { text: 'macys department store clothing', category: 'shopping' },
      { text: 'nordstrom clothing store fashion', category: 'shopping' },
      { text: 'kohls department store retail', category: 'shopping' },
      { text: 'jcpenney department store clothing', category: 'shopping' },
      { text: 'tj maxx discount clothing store', category: 'shopping' },
      { text: 'marshalls discount retail store', category: 'shopping' },
      { text: 'ross dress for less clothing', category: 'shopping' },
      { text: 'old navy clothing store fashion', category: 'shopping' },

      // Travel
      { text: 'uber ride sharing transportation', category: 'travel' },
      { text: 'lyft ride sharing car service', category: 'travel' },
      { text: 'delta airlines flight travel', category: 'travel' },
      { text: 'american airlines flight booking', category: 'travel' },
      { text: 'united airlines flight travel', category: 'travel' },
      { text: 'southwest airlines flight booking', category: 'travel' },
      { text: 'jetblue airlines flight travel', category: 'travel' },
      { text: 'expedia travel booking hotel', category: 'travel' },
      { text: 'booking.com hotel reservation', category: 'travel' },
      { text: 'airbnb accommodation rental', category: 'travel' },
      { text: 'marriott hotel accommodation', category: 'travel' },
      { text: 'hilton hotel booking travel', category: 'travel' },
      { text: 'hyatt hotel accommodation', category: 'travel' },
      { text: 'enterprise car rental travel', category: 'travel' },
      { text: 'hertz car rental vehicle', category: 'travel' },

      // Entertainment
      { text: 'netflix streaming entertainment', category: 'entertainment' },
      { text: 'spotify music streaming service', category: 'entertainment' },
      { text: 'hulu streaming video service', category: 'entertainment' },
      { text: 'disney plus streaming service', category: 'entertainment' },
      { text: 'amazon prime video streaming', category: 'entertainment' },
      { text: 'youtube premium subscription', category: 'entertainment' },
      { text: 'amc theaters movie cinema', category: 'entertainment' },
      { text: 'regal cinemas movie theater', category: 'entertainment' },
      { text: 'cinemark movie theater cinema', category: 'entertainment' },
      { text: 'steam gaming platform games', category: 'entertainment' },

      // Utilities
      { text: 'electric company utility bill', category: 'utilities' },
      { text: 'gas company utility service', category: 'utilities' },
      { text: 'water company utility bill', category: 'utilities' },
      { text: 'internet service provider isp', category: 'utilities' },
      { text: 'phone company mobile service', category: 'utilities' },
      { text: 'verizon wireless phone service', category: 'utilities' },
      { text: 'att wireless phone service', category: 'utilities' },
      { text: 'tmobile wireless phone service', category: 'utilities' },
      { text: 'comcast internet cable service', category: 'utilities' },
      { text: 'spectrum internet cable service', category: 'utilities' },

      // Healthcare
      { text: 'cvs pharmacy prescription medicine', category: 'healthcare' },
      { text: 'walgreens pharmacy prescription', category: 'healthcare' },
      { text: 'rite aid pharmacy medicine', category: 'healthcare' },
      { text: 'doctor office medical visit', category: 'healthcare' },
      { text: 'hospital medical emergency', category: 'healthcare' },
      { text: 'dentist dental care health', category: 'healthcare' },
      { text: 'optometrist eye care vision', category: 'healthcare' },

      // Gas Stations
      { text: 'shell gas station fuel', category: 'gas' },
      { text: 'exxon mobil gas station', category: 'gas' },
      { text: 'chevron gas station fuel', category: 'gas' },
      { text: 'bp gas station petroleum', category: 'gas' },
      { text: 'texaco gas station fuel', category: 'gas' },
      { text: 'marathon gas station fuel', category: 'gas' },
      { text: 'sunoco gas station fuel', category: 'gas' },
      { text: 'speedway gas station convenience', category: 'gas' },

      // Financial
      { text: 'bank fee service charge', category: 'financial' },
      { text: 'atm withdrawal cash fee', category: 'financial' },
      { text: 'credit card payment bill', category: 'financial' },
      { text: 'loan payment mortgage', category: 'financial' },
      { text: 'insurance premium payment', category: 'financial' },
      { text: 'investment transfer funds', category: 'financial' },
    ];

    // Train the classifier
    trainingData.forEach(item => {
      this.classifier.addDocument(item.text, item.category);
    });

    this.classifier.train();
    this.isTrained = true;
    console.log('Transaction categorizer trained successfully');
  }

  categorizeTransaction(transactionName, merchantName = '', plaidCategory = []) {
    if (!this.isTrained) {
      return 'other';
    }

    // Combine transaction name, merchant name, and existing category for analysis
    const textToAnalyze = [
      transactionName || '',
      merchantName || '',
      plaidCategory.join(' ') || ''
    ].join(' ').toLowerCase();

    // Get prediction from classifier
    const prediction = this.classifier.classify(textToAnalyze);
    const confidence = this.classifier.getClassifications(textToAnalyze);

    // Return the prediction with highest confidence if above threshold
    const topPrediction = confidence[0];
    if (topPrediction && topPrediction.value > 0.3) {
      return topPrediction.label;
    }

    // Fallback to rule-based categorization for common patterns
    return this.fallbackCategorization(textToAnalyze, plaidCategory);
  }

  fallbackCategorization(text, plaidCategory) {
    const lowerText = text.toLowerCase();

    // Food keywords
    if (lowerText.includes('restaurant') || lowerText.includes('food') || 
        lowerText.includes('cafe') || lowerText.includes('pizza') ||
        lowerText.includes('burger') || lowerText.includes('coffee') ||
        plaidCategory.includes('Food and Drink')) {
      return 'food';
    }

    // Grocery keywords
    if (lowerText.includes('grocery') || lowerText.includes('supermarket') ||
        lowerText.includes('market') || lowerText.includes('walmart') ||
        lowerText.includes('target') || lowerText.includes('costco') ||
        plaidCategory.includes('Shops')) {
      return 'groceries';
    }

    // Travel keywords
    if (lowerText.includes('uber') || lowerText.includes('lyft') ||
        lowerText.includes('airline') || lowerText.includes('hotel') ||
        lowerText.includes('flight') || lowerText.includes('rental') ||
        plaidCategory.includes('Transportation')) {
      return 'travel';
    }

    // Shopping keywords
    if (lowerText.includes('amazon') || lowerText.includes('ebay') ||
        lowerText.includes('store') || lowerText.includes('retail') ||
        lowerText.includes('shopping') || lowerText.includes('mall')) {
      return 'shopping';
    }

    // Gas station keywords
    if (lowerText.includes('gas') || lowerText.includes('fuel') ||
        lowerText.includes('shell') || lowerText.includes('exxon') ||
        lowerText.includes('chevron') || lowerText.includes('bp')) {
      return 'gas';
    }

    return 'other';
  }

  // Get all available categories
  getCategories() {
    return ['food', 'groceries', 'shopping', 'travel', 'entertainment', 'utilities', 'healthcare', 'gas', 'financial', 'other'];
  }
}

module.exports = new TransactionCategorizer();
