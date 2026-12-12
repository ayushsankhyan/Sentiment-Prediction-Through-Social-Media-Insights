import artifact from "./artifacts/model.json";
import {
  EMOTIONS,
  GENDERS,
  NUMERIC_FIELDS,
  PLATFORMS,
  type Emotion,
  type NumericField,
  type Profile,
} from "./schema";

interface Tree {
  /** class index this tree votes for */
  c: number;
  /** feature index per node, -1 for leaves */
  f: number[];
  /** split threshold for internal nodes, leaf value for leaves */
  t: number[];
  l: number[];
  r: number[];
}

interface ModelArtifact {
  version: string;
  algorithm: string;
  classes: string[];
  numericFeatures: string[];
  genders: string[];
  platforms: string[];
  trainingRange: Record<NumericField, { min: number; max: number; median: number }>;
  baseMargin: number[];
  trees: Tree[];
}

const model = artifact as unknown as ModelArtifact;

// The exported artifact and the TypeScript schema must describe the same
// feature layout. Fail loudly at import time rather than predict nonsense.
function assertSameOrder(name: string, expected: readonly string[], actual: readonly string[]) {
  if (expected.length !== actual.length || expected.some((v, i) => v !== actual[i])) {
    throw new Error(`model.json ${name} do not match lib/model/schema.ts`);
  }
}
assertSameOrder("classes", EMOTIONS, model.classes);
assertSameOrder("numeric features", NUMERIC_FIELDS, model.numericFeatures);
assertSameOrder("genders", GENDERS, model.genders);
assertSameOrder("platforms", PLATFORMS, model.platforms);

export const MODEL_VERSION = model.version;
export const MODEL_ALGORITHM = model.algorithm;
export const TREE_COUNT = model.trees.length;
export const TRAINING_RANGE = model.trainingRange;

const FEATURE_COUNT = NUMERIC_FIELDS.length + GENDERS.length + PLATFORMS.length;
const GENDER_OFFSET = NUMERIC_FIELDS.length;
const PLATFORM_OFFSET = GENDER_OFFSET + GENDERS.length;

/** Encode a profile exactly as ml/train.py does: raw numerics, then one-hot categoricals. */
export function encode(profile: Profile): Float32Array {
  const x = new Float32Array(FEATURE_COUNT);
  NUMERIC_FIELDS.forEach((field, i) => {
    x[i] = profile[field];
  });
  x[GENDER_OFFSET + GENDERS.indexOf(profile.gender)] = 1;
  x[PLATFORM_OFFSET + PLATFORMS.indexOf(profile.platform)] = 1;
  return x;
}

function probabilitiesFromFeatures(x: Float32Array): number[] {
  const margin = model.baseMargin.slice();
  for (const tree of model.trees) {
    let node = 0;
    let feature = tree.f[node];
    while (feature !== -1) {
      // XGBoost sends a row left when value < threshold, compared as float32.
      node = x[feature] < tree.t[node] ? tree.l[node] : tree.r[node];
      feature = tree.f[node];
    }
    margin[tree.c] += tree.t[node];
  }
  const max = Math.max(...margin);
  const exp = margin.map((m) => Math.exp(m - max));
  const total = exp.reduce((a, b) => a + b, 0);
  return exp.map((e) => e / total);
}

/** Class probabilities in the order of EMOTIONS. */
export function predictProbabilities(profile: Profile): number[] {
  return probabilitiesFromFeatures(encode(profile));
}

export function argmax(values: number[]): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i] > values[best]) best = i;
  return best;
}

export function topEmotion(probabilities: number[]): Emotion {
  return EMOTIONS[argmax(probabilities)];
}
