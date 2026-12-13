import json, sys
from pathlib import Path

FEATURES = ["Time"] + [f"V{i}" for i in range(1, 29)] + ["Amount"]

def main():
    import joblib
    import pandas as pd
    data = json.load(sys.stdin)
    model = joblib.load(Path(__file__).with_name("fraud_model.pkl"))
    # Use the training column order stored in the model, if it has one
    names = list(getattr(model, "feature_names_in_", FEATURES))
    if set(names) != set(FEATURES):
        raise ValueError(f"Model expects different columns: {names}")
    row = pd.DataFrame([[data[n] for n in names]], columns=names)
    if not hasattr(model, "feature_names_in_"):
        row = row.to_numpy()
    label = int(model.predict(row)[0])
    if label not in (0, 1):
        raise ValueError(f"Expected class 0 or 1, got {label}")
    probability = None
    if hasattr(model, "predict_proba"):
        classes = list(model.classes_)
        probability = float(model.predict_proba(row)[0][classes.index(1)])
    print(json.dumps({"prediction": "Fraudulent" if label else "Genuine", "probability": probability}))

try:
    main()
except Exception as e:
    print(json.dumps({"error": f"{type(e).__name__}: {e}"}))
    sys.exit(1)
