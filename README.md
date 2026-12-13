# Financial Fraud Detection Management System

Needs Node.js 20 or 22 and Python 3.10+.

1. Copy your `fraud_model.pkl` into `backend/ml/`.
2. Backend:
       cd backend
       python -m venv .venv
       source .venv/bin/activate      # Windows: .venv\Scripts\activate
       pip install -r ml/requirements.txt
       npm install
       npm start
3. Frontend (second terminal):
       cd frontend
       npm install
       npm run dev
4. Open http://localhost:5173. Health check: http://localhost:5000/api/health

## Login and new features
- Use Python 3.10 to 3.13, then run `pip install -r ml/requirements.txt` again.
- The first visit asks you to create the admin account. The admin adds analysts on the Users page.
- Logins last 8 hours. Also new: Alerts, case review and result explanation (open a transaction), CSV Reports.
- The quick `curl` test below now needs a login token in an `Authorization: Bearer` header.

## Email alerts
1. Turn on 2-Step Verification in the sending Gmail account, then create an App Password.
2. Copy `backend/.env.example` to `backend/.env` and fill in the three values.
3. In `backend`, run `node test-email.js`, then restart the backend.
Alerts are sent about 30 seconds after a saved fraud result. Needs Node 20.12+ or 22.

## Important checks
- Install the same scikit-learn version as Colab (`import sklearn; sklearn.__version__`):
  `pip install scikit-learn==X.Y.Z`. Also install `xgboost`, `lightgbm` or `imbalanced-learn` if your model uses them.
- The app sends raw values. If you scaled Time or Amount in Colab outside the saved model,
  predictions will be wrong. Save a Pipeline containing the fitted scaler and model instead.
- Only load .pkl files you trust.

## Optional metrics
Create `backend/ml/metrics.json` with your real test results, as numbers under keys such as
"Accuracy", "Precision", "Recall", "F1". The database is created automatically in `backend/database/`.

## Individual transaction check (Fraud detection > Single transaction)
- Amount, Time and V1-V28 are validated in the browser before anything is sent. Empty, non-numeric, NaN, Infinity and negative Amount/Time values are rejected.
- "Load sample transaction" fills illustrative values. Sample runs go through the real model but are **not saved** (the API call uses `?save=false`), so they never appear in History or the dashboard.
- Real checks are saved once; the button is disabled while a check runs and until a value changes.

Quick test (with the backend running and `fraud_model.pkl` in `backend/ml/`):
    curl -s -X POST "localhost:5000/api/transactions/predict?save=false" -H "Content-Type: application/json" \
      -d '{"Time":0,"Amount":149.62,"V1":0,"V2":0,"V3":0,"V4":0,"V5":0,"V6":0,"V7":0,"V8":0,"V9":0,"V10":0,"V11":0,"V12":0,"V13":0,"V14":0,"V15":0,"V16":0,"V17":0,"V18":0,"V19":0,"V20":0,"V21":0,"V22":0,"V23":0,"V24":0,"V25":0,"V26":0,"V27":0,"V28":0}'
