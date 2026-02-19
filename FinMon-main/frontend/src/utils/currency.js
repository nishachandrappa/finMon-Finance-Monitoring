// Currency conversion utility
// USD to INR conversion rate (you can make this dynamic by fetching from an API)
const USD_TO_INR_RATE = 83.12; // Current approximate rate

export const formatCurrency = (amount, currency = 'INR') => {
  if (currency === 'INR') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }
  
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount);
};

export const convertUSDToINR = (usdAmount) => {
  return usdAmount * USD_TO_INR_RATE;
};

export const convertINRToUSD = (inrAmount) => {
  return inrAmount / USD_TO_INR_RATE;
};

export const formatINR = (amount) => {
  return formatCurrency(amount, 'INR');
};
