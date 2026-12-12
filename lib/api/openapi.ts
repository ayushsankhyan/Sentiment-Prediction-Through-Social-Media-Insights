import { MODEL_VERSION } from "@/lib/model/inference";
import {
  DEFAULT_PROFILE,
  EMOTIONS,
  FIELD_SPECS,
  GENDERS,
  MAX_BATCH_SIZE,
  NUMERIC_FIELDS,
  PLATFORMS,
} from "@/lib/model/schema";

const errorResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
});

const jsonBody = (ref: string, example?: unknown) => ({
  required: true,
  content: { "application/json": { schema: { $ref: ref }, ...(example ? { example } : {}) } },
});

const ok = (description: string, ref: string) => ({
  description,
  content: { "application/json": { schema: { $ref: ref } } },
});

const commonErrors = {
  "400": errorResponse("The body is not valid JSON."),
  "415": errorResponse("The body was not sent as application/json."),
  "422": errorResponse("The body failed validation. See error.details for each field."),
};

export function openApiDocument() {
  return {
    openapi: "3.1.0",
    info: {
      title: "Social Media Insights API",
      version: "1.0.0",
      description:
        "Predicts a person's dominant emotion from their social media activity. " +
        `Served by model ${MODEL_VERSION}. No authentication is required and no request data is stored.`,
    },
    paths: {
      "/api/v1/predict": {
        post: {
          summary: "Predict the dominant emotion for one profile",
          operationId: "predict",
          requestBody: jsonBody("#/components/schemas/Profile", DEFAULT_PROFILE),
          responses: { "200": ok("The prediction.", "#/components/schemas/Prediction"), ...commonErrors },
        },
      },
      "/api/v1/predict/batch": {
        post: {
          summary: `Predict for up to ${MAX_BATCH_SIZE} profiles at once`,
          operationId: "predictBatch",
          requestBody: jsonBody("#/components/schemas/BatchRequest", { instances: [DEFAULT_PROFILE] }),
          responses: { "200": ok("One prediction per profile, in order.", "#/components/schemas/BatchResponse"), ...commonErrors },
        },
      },
      "/api/v1/explain": {
        post: {
          summary: "Predict and show how each input moves the result",
          operationId: "explain",
          requestBody: jsonBody("#/components/schemas/Profile", DEFAULT_PROFILE),
          responses: { "200": ok("The prediction with one-at-a-time sensitivity curves.", "#/components/schemas/Explanation"), ...commonErrors },
        },
      },
      "/api/v1/model": {
        get: {
          summary: "Model card: inputs, classes and evaluation metrics",
          operationId: "getModel",
          responses: { "200": { description: "The model card.", content: { "application/json": { schema: { type: "object" } } } } },
        },
      },
      "/api/health": {
        get: {
          summary: "Liveness check",
          operationId: "health",
          responses: { "200": { description: "The service is up.", content: { "application/json": { schema: { type: "object", properties: { status: { const: "ok" }, modelVersion: { type: "string" } } } } } } },
        },
      },
    },
    components: {
      schemas: {
        Profile: {
          type: "object",
          additionalProperties: false,
          required: [...NUMERIC_FIELDS, "gender", "platform"],
          properties: {
            ...Object.fromEntries(
              NUMERIC_FIELDS.map((name) => [
                name,
                {
                  type: "number",
                  minimum: FIELD_SPECS[name].min,
                  maximum: FIELD_SPECS[name].max,
                  description: `${FIELD_SPECS[name].label} (${FIELD_SPECS[name].unit})`,
                },
              ]),
            ),
            gender: { type: "string", enum: GENDERS, description: "Case-insensitive." },
            platform: { type: "string", enum: PLATFORMS, description: 'Case-insensitive. "X" is accepted for Twitter.' },
          },
        },
        Emotion: { type: "string", enum: EMOTIONS },
        Warning: {
          type: "object",
          properties: { field: { type: "string" }, message: { type: "string" } },
        },
        Prediction: {
          type: "object",
          properties: {
            emotion: { $ref: "#/components/schemas/Emotion" },
            confidence: { type: "number", minimum: 0, maximum: 1 },
            probabilities: {
              type: "array",
              description: "All six emotions, most likely first.",
              items: {
                type: "object",
                properties: { emotion: { $ref: "#/components/schemas/Emotion" }, probability: { type: "number" } },
              },
            },
            warnings: {
              type: "array",
              description: "Inputs that fall outside the range the model was trained on.",
              items: { $ref: "#/components/schemas/Warning" },
            },
            modelVersion: { type: "string" },
          },
        },
        BatchRequest: {
          type: "object",
          additionalProperties: false,
          required: ["instances"],
          properties: {
            instances: { type: "array", minItems: 1, maxItems: MAX_BATCH_SIZE, items: { $ref: "#/components/schemas/Profile" } },
          },
        },
        BatchResponse: {
          type: "object",
          properties: {
            modelVersion: { type: "string" },
            count: { type: "integer" },
            predictions: { type: "array", items: { $ref: "#/components/schemas/Prediction" } },
          },
        },
        Explanation: {
          type: "object",
          properties: {
            prediction: { $ref: "#/components/schemas/Prediction" },
            sensitivity: {
              type: "object",
              description:
                "Each feature is varied on its own while the others stay fixed. probability is the chance of the predicted emotion at that value.",
              properties: {
                numeric: { type: "array", items: { type: "object" } },
                categorical: { type: "array", items: { type: "object" } },
              },
            },
          },
        },
        Error: {
          type: "object",
          properties: {
            error: {
              type: "object",
              properties: {
                code: { type: "string", enum: ["invalid_json", "validation_error", "unsupported_media_type", "payload_too_large", "internal_error"] },
                message: { type: "string" },
                details: {
                  type: "array",
                  items: { type: "object", properties: { path: { type: "string" }, message: { type: "string" } } },
                },
              },
            },
          },
        },
      },
    },
  };
}
