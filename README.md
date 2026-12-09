# Social Media Insights

A Streamlit demo that predicts one of six emotion labels from social-media activity inputs using a saved XGBoost and scikit-learn pipeline. The goal is to demonstrate serving an existing tabular model.

[Streamlit deployment](https://sentiment-prediction-through-social-media-insights-nxqd2niyr4c.streamlit.app/)

## Run locally

From the repository root, create and activate a virtual environment. On macOS or Linux, use `source .venv/bin/activate`.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

## Try it

Use Python 3.12 and enter the example values shown on the form. Click **Predict Emotion** to see the classifier output. Inputs include age, platform, daily use, and activity counts. The model returns a label from anger, anxiety, boredom, happiness, neutral, and sadness.

## Repository layout

```text
app.py                Streamlit input form and inference
emotion_model.pkl     Serialized preprocessing and classifier pipeline
label_encoder.pkl     Maps class indices to names
requirements.txt      Model-compatible package versions
runtime.txt           Python version for deployment
```

## Scope and limitations

The repository contains inference artifacts. Training data, training scripts, and independently reproducible evaluation are outside this release. The results are illustrative and should never be used as a mental-health assessment. Model-library pins preserve compatibility with the serialized artifacts.

Built by [Ayush Sankhyan](https://github.com/ayushsankhyan).
