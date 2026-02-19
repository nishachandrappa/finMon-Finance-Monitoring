# FinMon - Financial Monitoring Application

A full-stack financial monitoring application built with React and Node.js that integrates with Plaid for secure bank account linking and transaction management.

## Features

- **User Authentication**: Secure registration and login with JWT tokens
- **Bank Account Linking**: Connect bank accounts using Plaid Link (sandbox mode)
- **Transaction Management**: Automatic transaction syncing and storage
- **Dashboard**: View transaction summaries, spending categories, and account balances
- **User Isolation**: Each user's data is completely separate and secure

## Tech Stack

### Backend
- Node.js with Express.js
- MongoDB with Mongoose
- Plaid API integration
- JWT authentication
- bcryptjs for password hashing

### Frontend
- React 18
- React Router for navigation
- Axios for API calls
- React Plaid Link component
- Modern CSS with responsive design

## Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or cloud instance)
- Plaid account (for API keys)

### Backend Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Update `.env` file with your credentials:
   ```
   MONGODB_URI=mongodb://localhost:27017/finmon
   JWT_SECRET=your_super_secret_jwt_key_here_change_in_production
   PLAID_CLIENT_ID=your_plaid_client_id
   PLAID_SECRET=your_plaid_secret_key
   PLAID_ENV=sandbox
   PORT=5000
   ```

3. **Get Plaid API keys**:
   - Sign up at [Plaid Dashboard](https://dashboard.plaid.com/)
   - Create a new application
   - Copy your `client_id` and `sandbox` secret key
   - Update the `.env` file

4. **Start MongoDB**:
   ```bash
   # If using local MongoDB
   mongod
   ```

5. **Start the backend server**:
   ```bash
   npm run dev
   ```

### Frontend Setup

1. **Navigate to frontend directory**:
   ```bash
   cd frontend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the React development server**:
   ```bash
   npm start
   ```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## Usage Guide

### 1. User Registration/Login
- Visit http://localhost:3000
- Create a new account or login with existing credentials
- Secure JWT-based authentication

### 2. Link Bank Account
- Click "Link Bank Account" on the dashboard
- Select a sandbox bank (e.g., "First Platypus Bank")
- Use sandbox credentials:
  - Username: `user_good`
  - Password: `pass_good`
- Complete the Plaid Link flow

### 3. View Transactions
- After linking, transactions are automatically synced
- Click "Refresh Transactions" to get latest data
- View spending summaries and category breakdowns

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user info

### Plaid Integration
- `POST /api/plaid/create-link-token` - Create Plaid Link token
- `POST /api/plaid/exchange-public-token` - Exchange public token for access token
- `GET /api/plaid/accounts` - Get account balances

### Transactions
- `POST /api/transactions/sync` - Sync transactions from Plaid
- `GET /api/transactions` - Get user's transactions
- `GET /api/transactions/summary` - Get transaction summary/stats

## Database Schema

### User Model
```javascript
{
  email: String (unique),
  password: String (hashed),
  name: String,
  plaidAccessToken: String,
  plaidItemId: String,
  bankAccounts: [AccountSchema]
}
```

### Transaction Model
```javascript
{
  userId: ObjectId,
  accountId: String,
  transactionId: String (unique),
  amount: Number,
  date: Date,
  name: String,
  category: [String],
  // ... other Plaid transaction fields
}
```

## Security Features

- Password hashing with bcryptjs
- JWT token authentication
- User data isolation
- Environment variable protection
- CORS configuration
- Input validation

## Development

### Running in Development Mode
```bash
# Backend (with nodemon)
npm run dev

# Frontend (with hot reload)
cd frontend && npm start
```

### Project Structure
```
finmon-backend/
├── backend/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   └── server.js
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── contexts/
│   │   └── ...
│   └── package.json
├── .env
├── package.json
└── README.md
```

## Troubleshooting

### Common Issues

1. **MongoDB Connection Error**:
   - Ensure MongoDB is running
   - Check connection string in `.env`

2. **Plaid Link Not Working**:
   - Verify Plaid credentials in `.env`
   - Ensure using sandbox environment
   - Check browser console for errors

3. **CORS Issues**:
   - Frontend proxy is configured in `package.json`
   - Backend has CORS middleware enabled

4. **Authentication Issues**:
   - Check JWT_SECRET in `.env`
   - Verify token storage in browser localStorage

## Production Deployment

1. **Environment Variables**:
   - Use strong JWT_SECRET
   - Configure production MongoDB URI
   - Use Plaid production keys

2. **Build Frontend**:
   ```bash
   cd frontend && npm run build
   ```

3. **Security Considerations**:
   - Enable HTTPS
   - Set secure cookie flags
   - Implement rate limiting
   - Add request validation

## License

MIT License - feel free to use this project for learning and development purposes.
