import json, sys
from pathlib import Path

try:
    import joblib, numpy as np, pandas as pd, shap
    data = json.load(sys.stdin)
    model = joblib.load(Path(__file__).with_name("fraud_model.pkl"))
    names = list(model.feature_names_in_)
    values = shap.TreeExplainer(model).shap_values(pd.DataFrame([[data[n] for n in names]], columns=names))
    # older shap returns a list per class, newer returns (rows, features, classes)
    fraud = values[1][0] if isinstance(values, list) else np.asarray(values)[0, :, 1]
    top = sorted(zip(names, fraud), key=lambda x: -abs(x[1]))[:8]
    print(json.dumps({"features": [{"name": n, "impact": float(v)} for n, v in top]}))
except Exception as e:
    print(json.dumps({"error": f"{type(e).__name__}: {e}"}))
    sys.exit(1)
