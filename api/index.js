import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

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

export default async function handler(req, res) {
  try {
    await ensureDB();
    return app(req, res);
  } catch (err) {
    console.error('Vercel API error:', err);
    res.status(500).json({ error: { message: err?.message || 'Internal server error' } });
  }
}
