import { describe, expect, it } from "vitest";
import insights from "@/lib/model/artifacts/insights.json";
import metrics from "@/lib/model/artifacts/metrics.json";
import { TRAINING_RANGE, predictProbabilities } from "@/lib/model/inference";
import { explain, predict, rangeWarnings } from "@/lib/model/predict";
import { DEFAULT_PROFILE, EMOTIONS, GENDERS, NUMERIC_FIELDS, PLATFORMS, profileSchema } from "@/lib/model/schema";

describe("inference", () => {
  it("is deterministic and returns a valid distribution for every category combination", () => {
    for (const gender of GENDERS) {
      for (const platform of PLATFORMS) {
        const profile = { ...DEFAULT_PROFILE, gender, platform };
        const p = predictProbabilities(profile);
        expect(p).toEqual(predictProbabilities(profile));
        expect(p).toHaveLength(EMOTIONS.length);
        expect(p.every((v) => v >= 0 && v <= 1)).toBe(true);
        expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
      }
    }
  });

  it("extrapolates flatly beyond the training range", () => {
    const { max } = TRAINING_RANGE.likesPerDay;
    const atEdge = predictProbabilities({ ...DEFAULT_PROFILE, likesPerDay: max });
    const farOut = predictProbabilities({ ...DEFAULT_PROFILE, likesPerDay: max * 100 });
    expect(farOut).toEqual(atEdge);
  });
});

describe("predict", () => {
  it("sorts probabilities and reports the top one as the prediction", () => {
    const result = predict(DEFAULT_PROFILE);
    const values = result.probabilities.map((p) => p.probability);
    expect(values).toEqual([...values].sort((a, b) => b - a));
    expect(result.emotion).toBe(result.probabilities[0].emotion);
  });

  it("warns only about fields outside the training range", () => {
    expect(rangeWarnings(DEFAULT_PROFILE)).toEqual([]);
    const { min } = TRAINING_RANGE.age;
    expect(rangeWarnings({ ...DEFAULT_PROFILE, age: min - 1 }).map((w) => w.field)).toEqual(["age"]);
  });
});

describe("explain", () => {
  it("sweeps each numeric feature across its training range", () => {
    const { sensitivity } = explain(DEFAULT_PROFILE);
    for (const curve of sensitivity.numeric) {
      const { min, max } = TRAINING_RANGE[curve.feature];
      expect(curve.points[0].value).toBe(min);
      expect(curve.points.at(-1)?.value).toBe(max);
      expect(curve.current).toBe(DEFAULT_PROFILE[curve.feature]);
    }
  });
});

describe("schema", () => {
  it("canonicalises category spelling", () => {
    const parsed = profileSchema.parse({ ...DEFAULT_PROFILE, platform: "whatsapp", gender: "MALE" });
    expect(parsed.platform).toBe("WhatsApp");
    expect(parsed.gender).toBe("Male");
  });

  it("rejects Infinity and NaN", () => {
    expect(profileSchema.safeParse({ ...DEFAULT_PROFILE, age: Infinity }).success).toBe(false);
    expect(profileSchema.safeParse({ ...DEFAULT_PROFILE, age: NaN }).success).toBe(false);
  });
});

describe("artifacts", () => {
  it("keeps metrics and insights consistent with each other", () => {
    expect(insights.uniqueProfiles).toBe(metrics.uniqueProfiles);
    expect(insights.emotionCounts.reduce((a, b) => a + b, 0)).toBe(insights.uniqueProfiles);
    expect(insights.byPlatform.reduce((a, row) => a + row.total, 0)).toBe(insights.uniqueProfiles);
    const support = metrics.evaluation.perClass.map((c) => c.support);
    expect(support).toEqual(insights.emotionCounts);
    const matrixTotal = metrics.evaluation.confusionMatrix.flat().reduce((a, b) => a + b, 0);
    expect(matrixTotal).toBe(metrics.uniqueProfiles);
  });

  it("covers every model input in the feature importance ranking", () => {
    const features = metrics.featureImportance.map((f) => f.feature).sort();
    expect(features).toEqual([...NUMERIC_FIELDS, "gender", "platform"].sort());
  });
});
