process.env.UV_THREADPOOL_SIZE = process.env.UV_THREADPOOL_SIZE || '16';
require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/config/db');
const { secret } = require('./src/middleware/auth');

secret(); // fail fast if JWT_SECRET is missing
const PORT = process.env.PORT || 3000;

async function connectWithRetry() {
  try {
    await connectDB();
  } catch (err) {
    console.error('MongoDB connection failed, retrying in 5s:', err.message);
    setTimeout(connectWithRetry, 5000);
  }
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  connectWithRetry();
});
