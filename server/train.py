"""Latih dan evaluasi model. Jalankan: python server/train.py"""
import json
import warnings
from pathlib import Path
from urllib.parse import urlsplit

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score, precision_score,
                             recall_score)
from sklearn.model_selection import GroupShuffleSplit, cross_val_predict, train_test_split

from model import build

ROOT = Path(__file__).resolve().parents[1]


def score(y, pred):
    return {"accuracy": round(accuracy_score(y, pred), 4), "precision": round(precision_score(y, pred), 4),
            "recall": round(recall_score(y, pred), 4), "f1": round(f1_score(y, pred), 4),
            "confusion_matrix": confusion_matrix(y, pred).tolist()}


def main():
    df = pd.read_csv(ROOT / "data" / "url_dataset.csv").drop_duplicates("url")
    X, y = df.url.to_numpy(), (df.status == "phishing").astype(int).to_numpy()
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)

    # Ambang blokir dipilih HANYA dari data latih: terkecil dengan precision >= 95%.
    cv = cross_val_predict(build(), X_train, y_train, cv=5, method="predict_proba")[:, 1]
    block_at = next(float(t) for t in np.arange(0.5, 0.996, 0.005)
                    if precision_score(y_train, cv >= t) >= 0.95)

    model = build().fit(X_train, y_train)
    p = model.predict_proba(X_test)[:, 1]
    report = {"ambang_blokir": round(block_at, 3), "uji_0.5": score(y_test, p >= 0.5),
              "uji_ambang_blokir": score(y_test, p >= block_at)}

    groups = [urlsplit(u).hostname or u for u in X]
    tr, te = next(GroupShuffleSplit(1, test_size=0.2, random_state=42).split(X, y, groups))
    report["uji_hostname_baru_0.5"] = score(y[te], build().fit(X[tr], y[tr]).predict(X[te]))

    joblib.dump({"pipeline": model, "block_at": block_at}, ROOT / "server" / "model.joblib", compress=3)
    (ROOT / "hasil_evaluasi.json").write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    warnings.filterwarnings("ignore", message=".*token_pattern.*")
    main()
