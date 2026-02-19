import React, { useState, useCallback } from 'react';
import { usePlaidLink } from 'react-plaid-link';
import axios from 'axios';

const PlaidLink = ({ onSuccess, onError }) => {
  const [linkToken, setLinkToken] = useState(null);
  const [loading, setLoading] = useState(false);

  const createLinkToken = async () => {
    try {
      setLoading(true);
      const response = await axios.post('/api/plaid/create-link-token');
      setLinkToken(response.data.link_token);
    } catch (error) {
      console.error('Error creating link token:', error);
      console.error('Error response:', error.response?.data);
      console.error('Error status:', error.response?.status);
      const errorMessage = error.response?.data?.message || 'Failed to initialize bank connection';
      onError && onError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const onPlaidSuccess = useCallback(async (public_token, metadata) => {
    try {
      setLoading(true);
      const response = await axios.post('/api/plaid/exchange-public-token', {
        public_token
      });
      
      onSuccess && onSuccess(response.data);
    } catch (error) {
      console.error('Error exchanging public token:', error);
      onError && onError('Failed to link bank account');
    } finally {
      setLoading(false);
    }
  }, [onSuccess, onError]);

  const onPlaidError = useCallback((error) => {
    console.error('Plaid Link error:', error);
    onError && onError('Bank connection failed');
  }, [onError]);

  const { open, ready } = usePlaidLink({
    token: linkToken,
    onSuccess: onPlaidSuccess,
    onError: onPlaidError,
    onExit: () => {
      console.log('User exited Plaid Link');
    }
  });

  const handleLinkBank = async () => {
    if (!linkToken) {
      await createLinkToken();
    }
    
    // Wait a moment for the link token to be set
    setTimeout(() => {
      if (ready) {
        open();
      }
    }, 100);
  };

  return (
    <button
      className="btn"
      onClick={handleLinkBank}
      disabled={loading}
      style={{ width: '100%' }}
    >
      {loading ? 'Connecting...' : 'Link Bank Account'}
    </button>
  );
};

export default PlaidLink;
