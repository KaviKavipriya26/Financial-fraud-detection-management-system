const { spawn } = require('child_process');
const path = require('path');
const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');

module.exports = (features, script = path.join(__dirname, '../ml/predict.py')) => new Promise((resolve, reject) => {
  const child = spawn(python, [script], { timeout: 30000 });
  let out = '', err = '';
  child.stdout.on('data', d => (out += d));
  child.stderr.on('data', d => (err += d));
  child.on('error', reject);
  child.stdin.on('error', () => {});
  child.on('close', code => {
    try {
      const result = JSON.parse(out.trim().split('\n').pop());
      if (code !== 0 || result.error) throw new Error(result.error);
      resolve(result);
    } catch (e) {
      reject(Object.assign(new Error(`Prediction failed: ${e.message || err}`), { status: 503 }));
    }
  });
  child.stdin.end(JSON.stringify(features));
});
