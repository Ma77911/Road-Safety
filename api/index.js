require('dotenv').config({ path: require('path').join(__dirname, '../backend/.env') });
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
  await ensureDB();
  return app(req, res);
};
