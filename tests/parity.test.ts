import { describe, expect, it } from "vitest";
import cases from "./fixtures/parity.json";
import { predictProbabilities } from "@/lib/model/inference";
import type { Profile } from "@/lib/model/schema";

// Reference probabilities come from XGBoost itself (ml/train.py). The
// TypeScript runtime has to reproduce them, including outside the training range.
describe("TypeScript inference matches XGBoost", () => {
  it("has a meaningful number of reference cases", () => {
    expect(cases.length).toBeGreaterThanOrEqual(300);
  });

  it("reproduces every reference probability", () => {
    let worst = 0;
    for (const { input, probabilities } of cases) {
      const actual = predictProbabilities(input as Profile);
      probabilities.forEach((expected, i) => {
        worst = Math.max(worst, Math.abs(actual[i] - expected));
      });
    }
    expect(worst).toBeLessThan(1e-5);
  });
});
