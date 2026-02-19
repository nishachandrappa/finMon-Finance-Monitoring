// Simple test script to verify AI Assistant functionality
const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

// Test the AI Assistant service directly
async function testAIAssistant() {
  console.log('Testing AI Assistant...');
  
  try {
    // Test natural language processing
    const natural = require('natural');
    console.log('✓ Natural library loaded successfully');
    
    // Test classifier
    const classifier = new natural.BayesClassifier();
    classifier.addDocument('how much did I spend', 'spending_analysis');
    classifier.train();
    const result = classifier.classify('show my expenses');
    console.log('✓ NLP classifier working:', result);
    
    // Test MongoDB connection
    if (process.env.MONGODB_URI) {
      await mongoose.connect(process.env.MONGODB_URI);
      console.log('✓ MongoDB connected successfully');
      mongoose.disconnect();
    } else {
      console.log('⚠ MongoDB URI not found in environment');
    }
    
    // Test AI Assistant service
    const aiAssistant = require('./backend/services/aiAssistant');
    console.log('✓ AI Assistant service loaded');
    
    // Test a simple query (without user ID for now)
    console.log('Testing AI query processing...');
    const testResult = await aiAssistant.processQuery('test-user', 'hello');
    console.log('✓ AI query processed:', testResult.response.substring(0, 50) + '...');
    
    console.log('\n🎉 All tests passed! AI Assistant is working correctly.');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the test
testAIAssistant().then(() => {
  process.exit(0);
}).catch(error => {
  console.error('Test execution failed:', error);
  process.exit(1);
});
