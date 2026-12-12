import metrics from "./artifacts/metrics.json";
import insights from "./artifacts/insights.json";
import { MODEL_ALGORITHM, MODEL_VERSION, TRAINING_RANGE, TREE_COUNT } from "./inference";
import { EMOTIONS, FIELD_SPECS, GENDERS, NUMERIC_FIELDS, PLATFORMS } from "./schema";

export { metrics, insights };

/** Public description of the model: what it takes, what it returns, how well it does. */
export function modelCard() {
  return {
    version: MODEL_VERSION,
    algorithm: MODEL_ALGORITHM,
    trainedOn: metrics.trainedOn,
    trees: TREE_COUNT,
    classes: EMOTIONS,
    inputs: {
      numeric: NUMERIC_FIELDS.map((name) => ({
        name,
        label: FIELD_SPECS[name].label,
        unit: FIELD_SPECS[name].unit,
        accepted: { min: FIELD_SPECS[name].min, max: FIELD_SPECS[name].max },
        trainingRange: { min: TRAINING_RANGE[name].min, max: TRAINING_RANGE[name].max },
      })),
      categorical: [
        { name: "gender", values: GENDERS },
        { name: "platform", values: PLATFORMS },
      ],
    },
    data: {
      source: "Kaggle: Social Media Usage and Emotional Well-Being (emirhanai)",
      cleanedRows: metrics.cleanedRows,
      uniqueProfiles: metrics.uniqueProfiles,
    },
    evaluation: metrics.evaluation,
    featureImportance: metrics.featureImportance,
  };
}
