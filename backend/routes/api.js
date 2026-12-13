const router = require('express').Router();
const c = require('../controllers/transactions');
router.get('/health', (req, res) => {
  const model = require('fs').existsSync(require('path').join(__dirname, '../ml/fraud_model.pkl'));
  res.json({ status: 'ok', modelFilePresent: model });
});
router.get('/dashboard', c.dashboard);
router.get('/analytics', c.analytics);
router.post('/transactions/predict', c.predict);
router.get('/transactions', c.list);
router.get('/transactions/:id', c.one);
module.exports = router;
