import {
  MODEL_VERSION,
  TRAINING_RANGE,
  argmax,
  predictProbabilities,
} from "./inference";
import {
  EMOTIONS,
  FIELD_SPECS,
  GENDERS,
  NUMERIC_FIELDS,
  PLATFORMS,
  type Emotion,
  type NumericField,
  type Profile,
} from "./schema";

export interface Warning {
  field: NumericField;
  message: string;
}

export interface Prediction {
  emotion: Emotion;
  /** Probability of the predicted emotion, 0 to 1. */
  confidence: number;
  /** All six emotions, most likely first. */
  probabilities: { emotion: Emotion; probability: number }[];
  /** Inputs outside the range the model was trained on. */
  warnings: Warning[];
  modelVersion: string;
}

const round = (value: number) => Math.round(value * 1e6) / 1e6;

export function rangeWarnings(profile: Profile): Warning[] {
  const warnings: Warning[] = [];
  for (const field of NUMERIC_FIELDS) {
    const { min, max } = TRAINING_RANGE[field];
    const value = profile[field];
    if (value < min || value > max) {
      warnings.push({
        field,
        message: `${FIELD_SPECS[field].label} of ${value} is outside the training range (${min} to ${max}); the model treats it like the nearest value it has seen.`,
      });
    }
  }
  return warnings;
}

export function predict(profile: Profile): Prediction {
  const raw = predictProbabilities(profile);
  const best = argmax(raw);
  return {
    emotion: EMOTIONS[best],
    confidence: round(raw[best]),
    probabilities: EMOTIONS.map((emotion, i) => ({ emotion, probability: round(raw[i]) })).sort(
      (a, b) => b.probability - a.probability,
    ),
    warnings: rangeWarnings(profile),
    modelVersion: MODEL_VERSION,
  };
}

export interface SensitivityPoint<V> {
  value: V;
  /** Most likely emotion when the feature takes this value. */
  emotion: Emotion;
  /** Probability of the baseline emotion when the feature takes this value. */
  probability: number;
}

export interface NumericSensitivity {
  feature: NumericField;
  current: number;
  /** How far this feature alone can move the baseline emotion's probability. */
  impact: number;
  points: SensitivityPoint<number>[];
}

export interface CategoricalSensitivity {
  feature: "gender" | "platform";
  current: string;
  impact: number;
  points: SensitivityPoint<string>[];
}

export interface Explanation {
  prediction: Prediction;
  /** One-at-a-time sensitivity: each feature is varied while the others stay fixed. */
  sensitivity: {
    numeric: NumericSensitivity[];
    categorical: CategoricalSensitivity[];
  };
}

const CURVE_POINTS = 24;

function sweep<V>(values: V[], make: (value: V) => Profile, baseline: number): {
  points: SensitivityPoint<V>[];
  impact: number;
} {
  const points = values.map((value) => {
    const p = predictProbabilities(make(value));
    return { value, emotion: EMOTIONS[argmax(p)], probability: round(p[baseline]) };
  });
  const probabilities = points.map((p) => p.probability);
  return { points, impact: round(Math.max(...probabilities) - Math.min(...probabilities)) };
}

/**
 * Explain a prediction by varying one feature at a time across the training
 * range and recording how the probability of the predicted emotion moves.
 */
export function explain(profile: Profile): Explanation {
  const prediction = predict(profile);
  const baseline = EMOTIONS.indexOf(prediction.emotion);

  const numeric = NUMERIC_FIELDS.map((feature): NumericSensitivity => {
    const { min, max } = TRAINING_RANGE[feature];
    const span = max - min;
    const count = Math.min(CURVE_POINTS, span) + 1;
    const values = [...new Set(Array.from({ length: count }, (_, i) => Math.round(min + (span * i) / (count - 1))))];
    return {
      feature,
      current: profile[feature],
      ...sweep(values, (value) => ({ ...profile, [feature]: value }), baseline),
    };
  });

  const categorical: CategoricalSensitivity[] = [
    {
      feature: "platform",
      current: profile.platform,
      ...sweep([...PLATFORMS], (platform) => ({ ...profile, platform }), baseline),
    },
    {
      feature: "gender",
      current: profile.gender,
      ...sweep([...GENDERS], (gender) => ({ ...profile, gender }), baseline),
    },
  ];

  return { prediction, sensitivity: { numeric, categorical } };
}
