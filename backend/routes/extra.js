const router = require('express').Router();
const crypto = require('crypto');
const path = require('path');
const { db, V } = require('../database/db');
const run = require('../services/predictor');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const invalid = ({ email, password }) =>
  typeof email !== 'string' || !EMAIL.test(email) ? 'Enter a valid email address'
  : typeof password !== 'string' || password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)
    ? 'Password needs 8+ characters with a letter and a number' : null;
const count = () => db.prepare('SELECT COUNT(*) n FROM users').get().n;
const create = (email, pw, role) => {
  const salt = crypto.randomBytes(16).toString('hex');
  db.prepare('INSERT INTO users (email,salt,hash,role) VALUES (?,?,?,?)').run(email.toLowerCase(), salt, hash(pw, salt), role);
};
const log = (email, action) => db.prepare('INSERT INTO activity (email,action) VALUES (?,?)').run(email, action);
const session = u => {
  log(u.email, 'Logged in');
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(token, u.id, Date.now() + 8 * 3600e3);
  return { token, email: u.email, role: u.role };
};
const find = email => db.prepare('SELECT * FROM users WHERE email=?').get(String(email || '').toLowerCase());
const fails = new Map();

router.get('/auth/setup', (req, res) => res.json({ needed: count() === 0 }));
router.post('/auth/setup', (req, res) => {
  const b = req.body || {}, error = count() ? 'Setup is already done' : invalid(b);
  if (error) return res.status(400).json({ error });
  create(b.email, b.password, 'admin');
  res.json(session(find(b.email)));
});
router.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {}, key = String(email).toLowerCase();
  let f = fails.get(key);
  if (f && Date.now() - f.at > 900e3) f = undefined;
  if (f && f.n >= 5) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
  const u = find(email);
  if (!u || typeof password !== 'string' || hash(password, u.salt) !== u.hash) {
    fails.set(key, { n: (f?.n || 0) + 1, at: Date.now() });
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  fails.delete(key);
  res.json(session(u));
});
router.get('/health', (req, res, next) => next('router'));

// Everything below, and every route registered after this router, needs a login
router.use((req, res, next) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  req.user = db.prepare('SELECT u.id,u.email,u.role,s.token FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?').get(token, Date.now());
  req.user ? next() : res.status(401).json({ error: 'Please log in' });
});
router.use((req, res, next) => {
  const path = req.path, save = req.query.save;
  res.on('finish', () => {
    if (req.method !== 'POST' || res.statusCode >= 300) return;
    const review = path.match(/^\/transactions\/(\d+)\/review$/);
    if (review) log(req.user.email, `Reviewed transaction #${review[1]}: ${req.body.verdict}`);
    else if (path === '/transactions/predict' && save !== 'false') log(req.user.email, 'Checked a transaction');
  });
  next();
});
router.post('/auth/logout', (req, res) => { db.prepare('DELETE FROM sessions WHERE token=?').run(req.user.token); res.json({}); });

const admin = (req, res, next) => req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Admins only' });
router.get('/users', admin, (req, res) => res.json(db.prepare('SELECT id,email,role FROM users').all()));
router.post('/users', admin, (req, res) => {
  const b = req.body || {}, error = invalid(b) || (find(b.email) && 'That email is already used');
  if (error) return res.status(400).json({ error });
  create(b.email, b.password, b.role === 'admin' ? 'admin' : 'analyst');
  res.json({});
});
router.delete('/users/:id', admin, (req, res) => {
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'You cannot remove yourself' });
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(req.params.id);
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
  res.json({});
});

router.get('/alerts', (req, res) => res.json(db.prepare(`SELECT t.* FROM transactions t LEFT JOIN reviews r ON r.transaction_id=t.id
  WHERE t.prediction='Fraudulent' AND r.transaction_id IS NULL ORDER BY t.id DESC`).all()));
router.get('/transactions/:id/review', (req, res) =>
  res.json(db.prepare('SELECT * FROM reviews WHERE transaction_id=?').get(req.params.id) || {}));
router.post('/transactions/:id/review', (req, res) => {
  const { verdict, note = '' } = req.body || {};
  if (!['Confirmed fraud', 'False alarm'].includes(verdict) || typeof note !== 'string' || note.length > 500)
    return res.status(400).json({ error: 'Choose a verdict and keep the note under 500 characters' });
  if (!db.prepare('SELECT 1 FROM transactions WHERE id=?').get(req.params.id)) return res.status(404).json({ error: 'Transaction not found' });
  db.prepare(`INSERT OR REPLACE INTO reviews VALUES (?,?,?,?,datetime('now'))`).run(req.params.id, verdict, note.trim(), req.user.email);
  res.json({});
});
router.get('/transactions/:id/explain', async (req, res, next) => {
  try {
    const t = db.prepare('SELECT * FROM transactions WHERE id=?').get(req.params.id);
    if (!t) return res.status(404).json({ error: 'Transaction not found' });
    const input = { Time: t.transaction_time, Amount: t.amount };
    V.forEach(v => { input[v.toUpperCase()] = t[v]; });
    res.json(await run(input, path.join(__dirname, '../ml/explain.py')));
  } catch (e) { next(e); }
});
router.get('/report', (req, res) => {
  const { from = '', to = '', type } = req.query;
  const rows = db.prepare(`SELECT t.id,t.created_at,t.amount,t.prediction,t.fraud_probability,t.checked_by,r.verdict,r.note,r.reviewed_by
    FROM transactions t LEFT JOIN reviews r ON r.transaction_id=t.id
    WHERE date(t.created_at) BETWEEN ? AND ? ${type === 'all' ? '' : "AND t.prediction='Fraudulent'"} ORDER BY t.id`)
    .all(String(from || '0000-01-01'), String(to || '9999-12-31'));
  const cell = v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const head = 'id,created_at,amount,prediction,fraud_probability,checked_by,verdict,note,reviewed_by';
  if (req.query.format === 'json') return res.json(rows);
  res.type('text/csv').send([head, ...rows.map(r => Object.values(r).map(cell).join(','))].join('\n'));
});
const setPassword = (id, pw, keep = '') => {
  const salt = crypto.randomBytes(16).toString('hex');
  db.prepare('UPDATE users SET salt=?, hash=? WHERE id=?').run(salt, hash(pw, salt), id);
  db.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').run(id, keep);
};
const weak = password => invalid({ email: 'a@b.co', password });
router.post('/auth/password', (req, res) => {
  const { current, password } = req.body || {};
  const u = find(req.user.email);
  const error = typeof current !== 'string' || hash(current, u.salt) !== u.hash ? 'Current password is wrong' : weak(password);
  if (error) return res.status(400).json({ error });
  setPassword(u.id, password, req.user.token);
  log(u.email, 'Changed password');
  res.json({});
});
router.post('/users/:id/password', admin, (req, res) => {
  const u = db.prepare('SELECT id,email FROM users WHERE id=?').get(req.params.id);
  const error = !u ? 'User not found' : weak(req.body?.password);
  if (error) return res.status(400).json({ error });
  setPassword(u.id, req.body.password, req.user.token);
  log(req.user.email, `Reset password for ${u.email}`);
  res.json({});
});
router.get('/activity', admin, (req, res) => {
  const limit = 20;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const { total } = db.prepare('SELECT COUNT(*) total FROM activity').get();
  const rows = db.prepare('SELECT * FROM activity ORDER BY id DESC LIMIT ? OFFSET ?').all(limit, (page - 1) * limit);
  res.json({ rows, page, pages: Math.max(Math.ceil(total / limit), 1), total });
});
router.get('/review-summary', (req, res) => res.json(db.prepare(`SELECT
  COALESCE(SUM(r.transaction_id IS NULL),0) pending, COALESCE(SUM(r.verdict='Confirmed fraud'),0) confirmed,
  COALESCE(SUM(r.verdict='False alarm'),0) falseAlarm
  FROM transactions t LEFT JOIN reviews r ON r.transaction_id=t.id WHERE t.prediction='Fraudulent'`).get()));
module.exports = router;
