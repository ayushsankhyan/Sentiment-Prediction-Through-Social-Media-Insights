"""Train the emotion classifier and export everything the web app needs.

The app does not run Python in production. This script trains an XGBoost
model, then writes plain-JSON artifacts that the TypeScript runtime in
``lib/model`` evaluates directly:

  lib/model/artifacts/model.json     compact tree ensemble + feature schema
  lib/model/artifacts/metrics.json   leakage-free evaluation ("model card")
  lib/model/artifacts/insights.json  aggregate dataset statistics
  tests/fixtures/parity.json         reference predictions for the TS parity test

Usage:
    python ml/train.py --data-dir ml/data

``ml/data`` must contain train.csv, val.csv and test.csv from the Kaggle
dataset "Social Media Usage and Emotional Well-Being" (emirhanai).
"""

from __future__ import annotations

import argparse
import json
import tempfile
from datetime import date
from pathlib import Path

import numpy as np
import pandas as pd
import xgboost
from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support
from sklearn.model_selection import RepeatedStratifiedKFold, StratifiedKFold, train_test_split
from xgboost import XGBClassifier

ROOT = Path(__file__).resolve().parent.parent

RAW_COLUMNS = [
    "User_ID",
    "Age",
    "Gender",
    "Platform",
    "Daily_Usage_Time (minutes)",
    "Posts_Per_Day",
    "Likes_Received_Per_Day",
    "Comments_Received_Per_Day",
    "Messages_Sent_Per_Day",
    "Dominant_Emotion",
]
# raw column -> API field name
NUMERIC = {
    "Age": "age",
    "Daily_Usage_Time (minutes)": "dailyUsageMinutes",
    "Posts_Per_Day": "postsPerDay",
    "Likes_Received_Per_Day": "likesPerDay",
    "Comments_Received_Per_Day": "commentsPerDay",
    "Messages_Sent_Per_Day": "messagesPerDay",
}
GENDERS = ["Female", "Male", "Non-binary"]
# raw dataset spelling -> canonical spelling used by the API
PLATFORMS = {
    "Facebook": "Facebook",
    "Instagram": "Instagram",
    "LinkedIn": "LinkedIn",
    "Snapchat": "Snapchat",
    "Telegram": "Telegram",
    "Twitter": "Twitter",
    "Whatsapp": "WhatsApp",
}
EMOTIONS = ["Anger", "Anxiety", "Boredom", "Happiness", "Neutral", "Sadness"]
SEED = 42
PARAMS = dict(n_estimators=100, max_depth=6, learning_rate=0.3, random_state=SEED, n_jobs=4)


def load_split(path: Path) -> pd.DataFrame:
    """Read one raw CSV and return only clean, valid rows.

    The raw files have a blank line after every record, a handful of rows
    with Age and Gender swapped, and a few corrupted records.
    """
    df = pd.read_csv(path, on_bad_lines="skip", dtype=str)[RAW_COLUMNS].dropna(how="all")
    age_numeric = pd.to_numeric(df["Age"], errors="coerce")
    swapped = age_numeric.isna() & pd.to_numeric(df["Gender"], errors="coerce").notna()
    df.loc[swapped, ["Age", "Gender"]] = df.loc[swapped, ["Gender", "Age"]].values
    for col in NUMERIC:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df = df.dropna()
    df = df[
        df["Gender"].isin(GENDERS)
        & df["Platform"].isin(PLATFORMS)
        & df["Dominant_Emotion"].isin(EMOTIONS)
    ]
    out = pd.DataFrame({api: df[raw].astype(float) for raw, api in NUMERIC.items()})
    out["gender"] = df["Gender"].values
    out["platform"] = df["Platform"].map(PLATFORMS).values
    out["emotion"] = df["Dominant_Emotion"].values
    return out.reset_index(drop=True)


FEATURE_FIELDS = list(NUMERIC.values()) + ["gender", "platform"]
FEATURE_NAMES = (
    list(NUMERIC.values())
    + [f"gender={g}" for g in GENDERS]
    + [f"platform={p}" for p in PLATFORMS.values()]
)


def encode(df: pd.DataFrame) -> np.ndarray:
    cols = [df[f].to_numpy(dtype=np.float32) for f in NUMERIC.values()]
    cols += [(df["gender"] == g).to_numpy(dtype=np.float32) for g in GENDERS]
    cols += [(df["platform"] == p).to_numpy(dtype=np.float32) for p in PLATFORMS.values()]
    return np.column_stack(cols)


def labels(df: pd.DataFrame) -> np.ndarray:
    return pd.Categorical(df["emotion"], categories=EMOTIONS).codes.astype(int)


def export_trees(model: XGBClassifier, X: np.ndarray) -> dict:
    """Flatten the booster into arrays the TypeScript runtime can walk."""
    booster = model.get_booster()
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "booster.json"
        booster.save_model(path)
        raw = json.loads(path.read_text())
    gb = raw["learner"]["gradient_booster"]["model"]
    trees = []
    for tree, klass in zip(gb["trees"], gb["tree_info"]):
        left = tree["left_children"]
        feature = [-1 if left[i] == -1 else s for i, s in enumerate(tree["split_indices"])]
        trees.append(
            {
                "c": int(klass),
                "f": feature,
                # split threshold for internal nodes, leaf value for leaves
                "t": [float(np.float32(v)) for v in tree["split_conditions"]],
                "l": left,
                "r": tree["right_children"],
            }
        )

    # Recover the per-class intercept empirically so we do not depend on how a
    # given XGBoost version serialises base_score.
    def tree_sum(row: np.ndarray) -> np.ndarray:
        out = np.zeros(len(EMOTIONS))
        for t in trees:
            i = 0
            while t["f"][i] != -1:
                i = t["l"][i] if row[t["f"][i]] < np.float32(t["t"][i]) else t["r"][i]
            out[t["c"]] += t["t"][i]
        return out

    margins = booster.predict(xgboost.DMatrix(X), output_margin=True)
    offsets = np.array([margins[i] - tree_sum(X[i]) for i in range(min(len(X), 50))])
    assert np.allclose(offsets, offsets[0], atol=1e-4), "tree export does not match booster"
    return {"baseMargin": [round(float(v), 8) for v in offsets.mean(axis=0)], "trees": trees}


def softmax(m: np.ndarray) -> np.ndarray:
    e = np.exp(m - m.max(axis=1, keepdims=True))
    return e / e.sum(axis=1, keepdims=True)


def evaluate(unique: pd.DataFrame, all_rows: pd.DataFrame) -> dict:
    X, y = encode(unique), labels(unique)

    # Repeated CV on unique profiles: no profile is ever in both train and test.
    scores = []
    for tr, te in RepeatedStratifiedKFold(n_splits=5, n_repeats=5, random_state=0).split(X, y):
        m = XGBClassifier(**PARAMS).fit(X[tr], y[tr])
        scores.append(accuracy_score(y[te], m.predict(X[te])))

    # One pass of out-of-fold predictions for the confusion matrix.
    oof = np.zeros(len(y), dtype=int)
    for tr, te in StratifiedKFold(n_splits=5, shuffle=True, random_state=0).split(X, y):
        oof[te] = XGBClassifier(**PARAMS).fit(X[tr], y[tr]).predict(X[te])
    p, r, f1, support = precision_recall_fscore_support(y, oof, labels=range(len(EMOTIONS)), zero_division=0)

    # What the original notebook measured: a random 80/20 split over rows that
    # still contain exact duplicates, so test profiles were also trained on.
    Xa, ya = encode(all_rows), labels(all_rows)
    Xtr, Xte, ytr, yte = train_test_split(Xa, ya, test_size=0.2, random_state=SEED)
    leaky = accuracy_score(yte, XGBClassifier(**PARAMS).fit(Xtr, ytr).predict(Xte))

    return {
        "protocol": "5x repeated stratified 5-fold cross-validation on de-duplicated profiles",
        "accuracy": round(float(np.mean(scores)), 4),
        "accuracyStd": round(float(np.std(scores)), 4),
        "macroF1": round(float(f1.mean()), 4),
        "majorityBaseline": round(float(np.bincount(y).max() / len(y)), 4),
        "chance": round(1 / len(EMOTIONS), 4),
        "duplicateSplitAccuracy": round(float(leaky), 4),
        "perClass": [
            {
                "emotion": e,
                "precision": round(float(p[i]), 4),
                "recall": round(float(r[i]), 4),
                "f1": round(float(f1[i]), 4),
                "support": int(support[i]),
            }
            for i, e in enumerate(EMOTIONS)
        ],
        "confusionMatrix": confusion_matrix(y, oof, labels=range(len(EMOTIONS))).tolist(),
    }


def feature_importance(model: XGBClassifier) -> list[dict]:
    gain = model.get_booster().get_score(importance_type="total_gain")
    grouped: dict[str, float] = {f: 0.0 for f in FEATURE_FIELDS}
    for key, value in gain.items():
        name = FEATURE_NAMES[int(key[1:])]
        grouped[name.split("=")[0]] += value
    total = sum(grouped.values())
    ranked = sorted(grouped.items(), key=lambda kv: -kv[1])
    return [{"feature": k, "share": round(v / total, 4)} for k, v in ranked]


def crosstab(df: pd.DataFrame, row: str, row_values: list[str]) -> list[dict]:
    out = []
    for value in row_values:
        sub = df[df[row] == value]
        out.append(
            {
                "key": value,
                "total": int(len(sub)),
                "counts": [int((sub["emotion"] == e).sum()) for e in EMOTIONS],
            }
        )
    return out


def insights(unique: pd.DataFrame, cleaned_rows: int) -> dict:
    df = unique.copy()
    usage_bins = [0, 60, 90, 120, 150, 10_000]
    usage_labels = ["Under 60", "60 to 89", "90 to 119", "120 to 149", "150 or more"]
    df["usageBand"] = pd.cut(df["dailyUsageMinutes"], usage_bins, labels=usage_labels, right=False).astype(str)
    age_bins = [0, 25, 30, 200]
    age_labels = ["21 to 24", "25 to 29", "30 to 35"]
    df["ageBand"] = pd.cut(df["age"], age_bins, labels=age_labels, right=False).astype(str)
    numeric = list(NUMERIC.values())
    return {
        "cleanedRows": cleaned_rows,
        "uniqueProfiles": int(len(df)),
        "emotions": EMOTIONS,
        "emotionCounts": [int((df["emotion"] == e).sum()) for e in EMOTIONS],
        "byPlatform": crosstab(df, "platform", list(PLATFORMS.values())),
        "byGender": crosstab(df, "gender", GENDERS),
        "byUsageBand": crosstab(df, "usageBand", usage_labels),
        "byAgeBand": crosstab(df, "ageBand", age_labels),
        "meansByEmotion": [
            {"emotion": e, **{f: round(float(df.loc[df["emotion"] == e, f].mean()), 1) for f in numeric}}
            for e in EMOTIONS
        ],
        "meansByPlatform": [
            {"platform": p, **{f: round(float(df.loc[df["platform"] == p, f].mean()), 1) for f in numeric}}
            for p in PLATFORMS.values()
        ],
    }


def parity_cases(model: XGBClassifier, n: int = 300) -> list[dict]:
    rng = np.random.default_rng(7)
    platforms = list(PLATFORMS.values())
    rows = []
    for i in range(n):
        wide = i % 3 == 0  # every third case leaves the training range
        rows.append(
            {
                "age": float(rng.integers(13, 90) if wide else rng.integers(21, 36)),
                "dailyUsageMinutes": round(float(rng.uniform(0, 600) if wide else rng.uniform(30, 200)), 2),
                "postsPerDay": float(rng.integers(0, 40) if wide else rng.integers(1, 11)),
                "likesPerDay": round(float(rng.uniform(0, 900) if wide else rng.uniform(5, 110)), 1),
                "commentsPerDay": float(rng.integers(0, 200) if wide else rng.integers(2, 41)),
                "messagesPerDay": float(rng.integers(0, 300) if wide else rng.integers(8, 51)),
                "gender": GENDERS[int(rng.integers(0, len(GENDERS)))],
                "platform": platforms[int(rng.integers(0, len(platforms)))],
            }
        )
    proba = model.predict_proba(encode(pd.DataFrame(rows)))
    return [{"input": row, "probabilities": [float(v) for v in p]} for row, p in zip(rows, proba)]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data-dir", type=Path, default=ROOT / "ml" / "data")
    args = parser.parse_args()

    splits = [load_split(args.data_dir / f"{name}.csv") for name in ("train", "val", "test")]
    all_rows = pd.concat(splits, ignore_index=True)
    unique = all_rows.drop_duplicates(subset=FEATURE_FIELDS).reset_index(drop=True)
    assert len(all_rows.drop_duplicates()) == len(unique), "duplicate profiles disagree on the label"
    print(f"{len(all_rows)} clean rows, {len(unique)} unique profiles")

    X, y = encode(unique), labels(unique)
    model = XGBClassifier(**PARAMS).fit(X, y)
    exported = export_trees(model, X)

    numeric_stats = {
        f: {
            "min": float(unique[f].min()),
            "max": float(unique[f].max()),
            "median": float(unique[f].median()),
        }
        for f in NUMERIC.values()
    }
    version = f"xgb-{date.today().isoformat()}"
    model_json = {
        "version": version,
        "algorithm": "XGBoost multi:softprob",
        "classes": EMOTIONS,
        "numericFeatures": list(NUMERIC.values()),
        "genders": GENDERS,
        "platforms": list(PLATFORMS.values()),
        "trainingRange": numeric_stats,
        **exported,
    }
    metrics = {
        "version": version,
        "trainedOn": date.today().isoformat(),
        "library": f"xgboost {xgboost.__version__}",
        "params": {k: v for k, v in PARAMS.items() if k not in ("n_jobs",)},
        "trees": len(exported["trees"]),
        "cleanedRows": int(len(all_rows)),
        "uniqueProfiles": int(len(unique)),
        "evaluation": evaluate(unique, all_rows),
        "featureImportance": feature_importance(model),
    }

    out = ROOT / "lib" / "model" / "artifacts"
    out.mkdir(parents=True, exist_ok=True)
    (out / "model.json").write_text(json.dumps(model_json, separators=(",", ":")))
    (out / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")
    (out / "insights.json").write_text(json.dumps(insights(unique, len(all_rows)), indent=2) + "\n")
    fixtures = ROOT / "tests" / "fixtures"
    fixtures.mkdir(parents=True, exist_ok=True)
    (fixtures / "parity.json").write_text(json.dumps(parity_cases(model), separators=(",", ":")))

    ev = metrics["evaluation"]
    print(f"cross-validated accuracy {ev['accuracy']:.3f} +/- {ev['accuracyStd']:.3f}, macro F1 {ev['macroF1']:.3f}")
    print(f"duplicate-split accuracy (original protocol) {ev['duplicateSplitAccuracy']:.3f}")
    print(f"model.json: {(out / 'model.json').stat().st_size / 1024:.0f} KB, {len(exported['trees'])} trees")


if __name__ == "__main__":
    main()
