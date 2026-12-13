require('./services/mailer').send('FraudGuard test', 'Email alerts are working.')
  .then(() => console.log('Test email sent'))
  .catch(e => console.error('Failed:', e.message));
