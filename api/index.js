const path = require('path');
try {
  require('dotenv').config({ path: path.join(__dirname, '../backend/.env') });
} catch {}

const app = require('../backend/src/app');
const connectDB = require('../backend/src/config/db');

let dbPromise = null;
async function ensureDB() {
  if (!dbPromise) {
    dbPromise = connectDB().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

module.exports = async (req, res) => {
  try {
    await ensureDB();
    return app(req, res);
  } catch (err) {
    console.error('Vercel API error:', err);
    res.status(500).json({ error: { message: err?.message || 'Internal server error' } });
  }
};
