# Social Media Insights

Predict the dominant emotion behind a social media profile, see which inputs would change the prediction, and call the same model through a JSON API.

A Next.js app built for Vercel. The XGBoost model is trained in Python and exported to JSON; the site evaluates it in TypeScript, so production needs no Python runtime, no model server and no environment variables.

## What is in the app

| Page | What it does |
| --- | --- |
| `/` | Interactive predictor. Shows all six emotion probabilities and how each input, changed on its own, would move the result. |
| `/insights` | Dataset dashboard: emotion by platform, usage time, age and gender. |
| `/model` | Model card: honest accuracy, confusion matrix, feature importance and limits. |
| `/docs` | API reference with copy-paste examples. |

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

Requires Node.js 20.9 or newer.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Unit, API and model-parity tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate route types and run TypeScript |
| `npm run check` | Lint, type-check and test in one go |

## Deploy to Vercel

1. In Vercel, choose **Add New → Project** and import this repository.
2. Keep the detected **Next.js** preset and deploy. There is nothing to configure.

Every push to `main` then deploys to production, and every pull request gets a preview URL. Set `NEXT_PUBLIC_SITE_URL` only if you attach a custom domain and want link previews and the sitemap to use it.

## API

No key is needed and nothing you send is stored.

```bash
curl -X POST https://<your-deployment>/api/v1/predict \
  -H "Content-Type: application/json" \
  -d '{"age":27,"gender":"Female","platform":"Instagram","dailyUsageMinutes":120,"postsPerDay":4,"likesPerDay":60,"commentsPerDay":20,"messagesPerDay":25}'
```

```json
{
  "emotion": "Happiness",
  "confidence": 0.8495,
  "probabilities": [{ "emotion": "Happiness", "probability": 0.8495 }, "..."],
  "warnings": [],
  "modelVersion": "xgb-2026-12-12"
}
```

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/v1/predict` | Predict for one profile |
| `POST` | `/api/v1/predict/batch` | Predict for up to 100 profiles: `{ "instances": [...] }` |
| `POST` | `/api/v1/explain` | Prediction plus one-at-a-time sensitivity curves |
| `GET` | `/api/v1/model` | Model card as JSON |
| `GET` | `/api/health` | Liveness check |
| `GET` | `/api/openapi.json` | OpenAPI 3.1 document |

Invalid requests return a consistent `{ "error": { "code", "message", "details" } }` body with status 400, 413, 415 or 422. Numbers outside the range the model was trained on are still scored, with an entry in `warnings`.

## The model

- **Data:** [Social Media Usage and Emotional Well-Being](https://www.kaggle.com/datasets/emirhanai/social-media-usage-and-emotional-well-being) (Kaggle). After cleaning there are 1,245 usable rows, of which 261 are distinct profiles.
- **Inputs:** age, gender, platform, daily usage minutes, and posts, likes, comments and messages per day.
- **Output:** a probability for each of Anger, Anxiety, Boredom, Happiness, Neutral and Sadness.
- **Algorithm:** XGBoost (`multi:softprob`), 100 rounds, depth 6.

### Accuracy

| Protocol | Accuracy |
| --- | --- |
| 5x repeated 5-fold cross-validation on de-duplicated profiles | **69.6%** (± 7.6), macro F1 0.72 |
| Random 80/20 split over rows that still contain duplicates | 96.0% |
| Chance (six classes) | 16.7% |

Earlier versions of this project reported about 98%. That figure came from the second protocol: most rows in the source files are exact copies of another row, so a random split puts identical profiles in both the training and the test set. Tested only on profiles it has never seen, the model is right about 70% of the time, roughly four times better than chance. The app and the API report that figure.

### Retraining

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r ml/requirements.txt
# put train.csv, val.csv and test.csv from the Kaggle dataset in ml/data/
python ml/train.py
npm test   # confirms the TypeScript runtime still matches XGBoost
```

`ml/train.py` cleans the data, evaluates the model, and rewrites `lib/model/artifacts/` (model, metrics, dashboard aggregates) and `tests/fixtures/parity.json`. The raw CSVs are not committed.

## How it fits together

```text
ml/train.py ──► lib/model/artifacts/model.json ──► lib/model/inference.ts ──► app/api/v1/*
                 metrics.json, insights.json  ──► /model and /insights pages
                 tests/fixtures/parity.json   ──► tests/parity.test.ts
```

```text
app/                 pages and API route handlers
components/          predictor, charts and shared UI
lib/model/           schema, tree-ensemble inference, explanations, artifacts
lib/api/             request parsing, error format, OpenAPI document
ml/                  training and export script
tests/               Vitest suites
```

The parity test replays 300 reference inputs through the TypeScript runtime and requires every probability to match XGBoost's own output to within 0.00001.

## Limits

This is a research demo. The model learned from 261 profiles aged 21 to 35 on seven platforms; it finds associations in that dataset, not causes, and it is not a diagnostic tool. Do not use it to make decisions about a real person.

## Research

Work associated with this project was submitted to the STAI 2026 conference.

## Author

**Ayush Sankhyan**, B.E. Computer Science Engineering (Hons.), Artificial Intelligence and Machine Learning, Chandigarh University.
