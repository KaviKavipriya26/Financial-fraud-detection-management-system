const path = require('path');
const nodemailer = require('nodemailer');
try { process.loadEnvFile(path.join(__dirname, '../.env')); } catch { }

const send = (subject, text, html) => {
  const { SMTP_USER, SMTP_PASS, ALERT_TO } = process.env;
  if (!SMTP_USER || !SMTP_PASS || !ALERT_TO) return Promise.reject(new Error('Email is not set up. Fill in backend/.env'));
  return nodemailer.createTransport({ service: 'gmail', auth: { user: SMTP_USER, pass: SMTP_PASS } })
    .sendMail({ from: `FraudGuard <${SMTP_USER}>`, to: ALERT_TO, subject, text, html });
};

const percent = p => (p == null ? 'N/A' : `${(p * 100).toFixed(1)}%`);
const risk = p => (p == null || p >= 0.7 ? ['High', '#C9283E', '#FCEBEE'] : ['Medium', '#A86A00', '#FDF3E1']);
const cell = 'padding:12px 10px;border-bottom:1px solid #E2E7EE;';

const page = (items, time) => `
<div style="background:#F1F4F8;padding:24px 12px;font-family:Arial,sans-serif;color:#0C1524">
 <div style="max-width:560px;margin:auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #E2E7EE">
  <div style="background:#0C1524;color:#fff;padding:20px 24px">
   <div style="font-size:20px;font-weight:bold">FraudGuard</div>
   <div style="font-size:13px;color:#A9B4C6">Fraud detection alert</div>
  </div>
  <div style="padding:24px">
   <p style="font-size:18px;font-weight:bold;margin:0 0 6px">${items.length} suspicious transaction${items.length > 1 ? 's' : ''} found</p>
   <p style="font-size:14px;color:#64748B;margin:0 0 18px">Please review before approving. Detected on ${time}.</p>
   <table style="width:100%;border-collapse:collapse;font-size:14px;text-align:left">
    <tr style="background:#F8FAFC;color:#64748B">${['ID', 'Amount', 'Probability', 'Risk'].map(h => `<th style="${cell}">${h}</th>`).join('')}</tr>
    ${items.map(t => {
  const [level, color, soft] = risk(t.probability); return `<tr>
     <td style="${cell}font-weight:bold">#${Number(t.id)}</td>
     <td style="${cell}">${Number(t.amount).toFixed(2)}</td>
     <td style="${cell}">${percent(t.probability)}</td>
     <td style="${cell}"><span style="background:${soft};color:${color};padding:4px 10px;border-radius:12px;font-weight:bold">${level}</span></td></tr>`;
}).join('')}
   </table>
   <p style="margin:24px 0 0"><a href="http://localhost:5173/alerts" style="background:#0F7B80;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-size:14px;font-weight:bold">Review alerts</a></p>
  </div>
  <div style="padding:14px 24px;background:#F8FAFC;font-size:12px;color:#64748B">Automatic message from FraudGuard. The link opens on the computer running the project.</div>
 </div>
</div>`;

// Frauds found within 30 seconds go in one email
let queue = [];
const alert = t => {
  queue.push(t);
  if (queue.length > 1) return;
  setTimeout(() => {
    const items = queue; queue = [];
    const time = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    const text = items.map(i => `Transaction #${i.id}, amount ${i.amount}, fraud probability ${percent(i.probability)}`).join('\n');
    send(`FraudGuard Alert: ${items.length} suspicious transaction${items.length > 1 ? 's' : ''}`, `${text}\n\nReview: http://localhost:5173/alerts`, page(items, time))
      .catch(e => console.error('Alert email failed:', e.message));
  }, 30000);
};
module.exports = { send, alert };