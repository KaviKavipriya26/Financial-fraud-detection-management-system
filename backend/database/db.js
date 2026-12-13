const Database = require('better-sqlite3');
const path = require('path');
const V = Array.from({ length: 28 }, (_, i) => `v${i + 1}`);
const db = new Database(path.join(__dirname, 'fraud_detection.db'));
db.exec(`CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_time REAL NOT NULL, amount REAL NOT NULL,
  prediction TEXT NOT NULL, fraud_probability REAL,
  ${V.map(v => `${v} REAL NOT NULL`).join(', ')},
  created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')))`);
db.exec(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, salt TEXT, hash TEXT, role TEXT);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER, expires INTEGER);
CREATE TABLE IF NOT EXISTS reviews (transaction_id INTEGER PRIMARY KEY, verdict TEXT, note TEXT, reviewed_by TEXT, reviewed_at TEXT)`);
try { db.exec('ALTER TABLE transactions ADD COLUMN checked_by TEXT'); } catch {}
db.exec(`CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY, email TEXT, action TEXT, at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')))`);
module.exports = { db, V };
