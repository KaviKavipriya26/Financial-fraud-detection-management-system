const fs = require('fs');
const path = require('path');
const { db, V } = require('../database/db');
const predictWithModel = require('../services/predictor');

const mailer = require('../services/mailer');

const columns = ['transaction_time', 'amount', 'prediction', 'fraud_probability', ...V, 'checked_by'];
const insert = db.prepare(`INSERT INTO transactions (${columns}) VALUES (${columns.map(() => '?')})`);
const byId = db.prepare('SELECT * FROM transactions WHERE id = ?');
const FRAUDS = "COALESCE(SUM(prediction='Fraudulent'),0)";
const GENUINE = "COALESCE(SUM(prediction='Genuine'),0)";

const stats = () => {
  const s = db.prepare(`SELECT COUNT(*) total, ${FRAUDS} fraud, ${GENUINE} genuine FROM transactions`).get();
  return { ...s, fraudPercentage: s.total ? (s.fraud / s.total) * 100 : 0 };
};
const grouped = (expr, order = 'label') => db.prepare(
  `SELECT ${expr} label, ${FRAUDS} fraud, ${GENUINE} genuine, ROUND(SUM(amount),2) amount
   FROM transactions GROUP BY label ORDER BY ${order}`).all();

exports.predict = async (req, res, next) => {
  try {
    const names = ['Time', ...V.map(v => v.toUpperCase()), 'Amount'];
    const input = {};
    for (const n of names) {
      const value = req.body?.[n];
      if (typeof value !== 'number' || !Number.isFinite(value))
        return res.status(400).json({ error: `${n} must be a number` });
      if ((n === 'Time' || n === 'Amount') && value < 0)
        return res.status(400).json({ error: `${n} cannot be negative` });
      input[n] = value;
    }
    const r = await predictWithModel(input);
    // ?save=false runs the real model but does not store the result (used for sample data)
    if (req.query.save === 'false') {
      return res.json({ id: null, transaction_time: input.Time, amount: input.Amount,
        prediction: r.prediction, fraud_probability: r.probability, created_at: new Date().toISOString() });
    }
    const saved = insert.run(input.Time, input.Amount, r.prediction, r.probability,
      ...V.map(v => input[v.toUpperCase()]), req.user.email);
    if (r.prediction === 'Fraudulent') mailer.alert({ id: saved.lastInsertRowid, amount: input.Amount, probability: r.probability });
    res.status(201).json(byId.get(saved.lastInsertRowid));
  } catch (e) { next(e); }
};

exports.list = (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = 10;
  const where = [], args = [];
  if (['Fraudulent', 'Genuine'].includes(req.query.status)) {
    where.push('prediction = ?'); args.push(req.query.status);
  }
  if (req.query.search) {
    where.push('(CAST(id AS TEXT) = ? OR CAST(amount AS TEXT) LIKE ?)');
    args.push(String(req.query.search), `%${req.query.search}%`);
  }
  const sql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { total } = db.prepare(`SELECT COUNT(*) total FROM transactions ${sql}`).get(...args);
  const rows = db.prepare(`SELECT * FROM transactions ${sql} ORDER BY id DESC LIMIT ? OFFSET ?`)
    .all(...args, limit, (page - 1) * limit);
  res.json({ rows, page, pages: Math.max(Math.ceil(total / limit), 1), total });
};

exports.one = (req, res) => {
  const row = byId.get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Transaction not found' });
  res.json(row);
};

exports.dashboard = (req, res) => res.json({
  ...stats(),
  recent: db.prepare('SELECT * FROM transactions ORDER BY id DESC LIMIT 5').all(),
});

exports.analytics = (req, res) => {
  const file = path.join(__dirname, '../ml/metrics.json');
  let metrics = null;
  try { metrics = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  res.json({
    ...stats(),
    monthly: grouped("strftime('%Y-%m', created_at)"),
    daily: grouped('date(created_at)'),
    amounts: grouped(`CASE WHEN amount<10 THEN '0-10' WHEN amount<100 THEN '10-100'
      WHEN amount<500 THEN '100-500' WHEN amount<1000 THEN '500-1k' ELSE '1k+' END`, 'MIN(amount)'),
    metrics,
  });
};
