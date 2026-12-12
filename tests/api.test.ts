import { describe, expect, it } from "vitest";
import { GET as health } from "@/app/api/health/route";
import { GET as openapi } from "@/app/api/openapi.json/route";
import { POST as explain } from "@/app/api/v1/explain/route";
import { GET as model } from "@/app/api/v1/model/route";
import { POST as batch } from "@/app/api/v1/predict/batch/route";
import { OPTIONS, POST as predict } from "@/app/api/v1/predict/route";
import { DEFAULT_PROFILE, EMOTIONS } from "@/lib/model/schema";

const post = (body: unknown, headers: Record<string, string> = { "content-type": "application/json" }) =>
  new Request("http://test.local/api", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("POST /api/v1/predict", () => {
  it("returns a prediction with probabilities that sum to 1", async () => {
    const res = await predict(post(DEFAULT_PROFILE));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(EMOTIONS).toContain(body.emotion);
    expect(body.probabilities).toHaveLength(6);
    expect(body.probabilities[0].emotion).toBe(body.emotion);
    expect(body.probabilities[0].probability).toBe(body.confidence);
    const total = body.probabilities.reduce((sum: number, p: { probability: number }) => sum + p.probability, 0);
    expect(total).toBeCloseTo(1, 4);
    expect(body.warnings).toEqual([]);
    expect(body.modelVersion).toMatch(/^xgb-/);
  });

  it("accepts aliases and any casing for categories", async () => {
    const a = await (await predict(post({ ...DEFAULT_PROFILE, platform: "twitter", gender: "non-binary" }))).json();
    const b = await (await predict(post({ ...DEFAULT_PROFILE, platform: "X", gender: "Non-Binary" }))).json();
    expect(a).toEqual(b);
  });

  it("flags inputs outside the training range instead of rejecting them", async () => {
    const res = await predict(post({ ...DEFAULT_PROFILE, age: 64, dailyUsageMinutes: 500 }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.warnings.map((w: { field: string }) => w.field)).toEqual(["age", "dailyUsageMinutes"]);
  });

  it("rejects invalid fields with a 422 that names each problem", async () => {
    const res = await predict(post({ ...DEFAULT_PROFILE, age: "old", platform: "MySpace", extra: 1 }));
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error.code).toBe("validation_error");
    const paths = body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toContain("age");
    expect(paths).toContain("platform");
    expect(JSON.stringify(body.error.details)).toContain("extra");
  });

  it("rejects missing fields, NaN-like values and out-of-bounds numbers", async () => {
    const { age: _age, ...missing } = DEFAULT_PROFILE;
    void _age;
    expect((await predict(post(missing))).status).toBe(422);
    expect((await predict(post({ ...DEFAULT_PROFILE, age: -5 }))).status).toBe(422);
    expect((await predict(post({ ...DEFAULT_PROFILE, likesPerDay: 1e12 }))).status).toBe(422);
    expect((await predict(post({ ...DEFAULT_PROFILE, postsPerDay: null }))).status).toBe(422);
  });

  it("rejects malformed JSON, wrong content types and oversized bodies", async () => {
    expect((await predict(post("{not json"))).status).toBe(400);
    expect((await predict(post(DEFAULT_PROFILE, { "content-type": "text/plain" }))).status).toBe(415);
    expect((await predict(post({ ...DEFAULT_PROFILE, pad: "x".repeat(70_000) }))).status).toBe(413);
  });

  it("answers CORS preflight", () => {
    const res = OPTIONS();
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });
});

describe("POST /api/v1/predict/batch", () => {
  it("scores every instance in order", async () => {
    const instances = [DEFAULT_PROFILE, { ...DEFAULT_PROFILE, platform: "LinkedIn" }];
    const body = await (await batch(post({ instances }))).json();
    expect(body.count).toBe(2);
    const single = await (await predict(post(instances[1]))).json();
    expect(body.predictions[1].emotion).toBe(single.emotion);
    expect(body.predictions[1].confidence).toBe(single.confidence);
  });

  it("enforces batch size limits", async () => {
    expect((await batch(post({ instances: [] }))).status).toBe(422);
    expect((await batch(post({ instances: Array(101).fill(DEFAULT_PROFILE) }))).status).toBe(422);
    expect((await batch(post({ instances: Array(100).fill(DEFAULT_PROFILE) }))).status).toBe(200);
  });

  it("points at the failing instance", async () => {
    const res = await batch(post({ instances: [DEFAULT_PROFILE, { ...DEFAULT_PROFILE, age: 5 }] }));
    const body = await res.json();
    expect(body.error.details[0].path).toBe("instances.1.age");
  });
});

describe("POST /api/v1/explain", () => {
  it("returns sensitivity curves consistent with the prediction", async () => {
    const res = await explain(post(DEFAULT_PROFILE));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.sensitivity.numeric).toHaveLength(6);
    expect(body.sensitivity.categorical.map((c: { feature: string }) => c.feature)).toEqual(["platform", "gender"]);
    const platform = body.sensitivity.categorical[0];
    const current = platform.points.find((p: { value: string }) => p.value === DEFAULT_PROFILE.platform);
    expect(current.emotion).toBe(body.prediction.emotion);
    expect(current.probability).toBe(body.prediction.confidence);
    for (const feature of body.sensitivity.numeric) {
      expect(feature.points.length).toBeGreaterThan(5);
      expect(feature.impact).toBeGreaterThanOrEqual(0);
      expect(feature.impact).toBeLessThanOrEqual(1);
    }
  });
});

describe("metadata endpoints", () => {
  it("reports health", async () => {
    expect(await (await health()).json()).toMatchObject({ status: "ok" });
  });

  it("serves the model card with honest evaluation numbers", async () => {
    const body = await (await model()).json();
    expect(body.classes).toEqual([...EMOTIONS]);
    expect(body.evaluation.accuracy).toBeGreaterThan(body.evaluation.majorityBaseline);
    expect(body.evaluation.accuracy).toBeLessThan(1);
    expect(body.inputs.numeric).toHaveLength(6);
  });

  it("serves an OpenAPI document covering every route", async () => {
    const body = await (await openapi()).json();
    expect(body.openapi).toMatch(/^3\.1/);
    expect(Object.keys(body.paths)).toEqual([
      "/api/v1/predict",
      "/api/v1/predict/batch",
      "/api/v1/explain",
      "/api/v1/model",
      "/api/health",
    ]);
  });
});
