const path = require('path');
const nodemailer = require('nodemailer');
try { process.loadEnvFile(path.join(__dirname, '../.env')); } catch {}

const send = (subject, text) => {
  const user = process.env.SMTP_USER || process.env.EMAIL_HOST_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_HOST_PASSWORD;
  const to = process.env.ALERT_TO || user;
  if (!user || !pass || !to) return Promise.reject(new Error('Email is not set up. Fill in backend/.env'));
  return nodemailer.createTransport({ service: 'gmail', auth: { user, pass } })
    .sendMail({ from: `FraudGuard <${user}>`, to, subject, text });
};

const block = t => [
  `Transaction ID    : #${t.id}`,
  `Amount            : ${t.amount}`,
  `Fraud probability : ${t.probability == null ? 'N/A' : (t.probability * 100).toFixed(1) + '%'}`,
  `Risk level        : ${t.probability == null || t.probability >= 0.7 ? 'High' : 'Medium'}`,
  `Detected on       : ${t.at}`,
].join('\n');

// Frauds found within 30 seconds go in one email
let queue = [];
const alert = t => {
  queue.push({ ...t, at: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) });
  if (queue.length > 1) return;
  setTimeout(() => {
    const items = queue; queue = [];
    const subject = `FraudGuard Alert: ${items.length} suspicious transaction${items.length > 1 ? 's' : ''}`;
    const text = `Hello,\n\nFraudGuard flagged the following for review.\n\n${items.map(block).join('\n\n')}\n\nPlease log in to review: http://localhost:5173/alerts\n\nThis is an automatic message from FraudGuard.`;
    send(subject, text).catch(e => console.error('Alert email failed:', e.message));
  }, 30000);
};
module.exports = { send, alert };
