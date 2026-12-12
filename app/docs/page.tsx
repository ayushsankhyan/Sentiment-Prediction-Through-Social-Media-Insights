import type { Metadata } from "next";
import { CodeBlock } from "@/components/code-block";
import { Card, CardTitle, PageIntro, tableClass } from "@/components/ui";
import { TRAINING_RANGE } from "@/lib/model/inference";
import { predict } from "@/lib/model/predict";
import { DEFAULT_PROFILE, FIELD_SPECS, GENDERS, MAX_BATCH_SIZE, NUMERIC_FIELDS, PLATFORMS } from "@/lib/model/schema";

export const metadata: Metadata = {
  title: "API",
  description: "Reference for the Social Media Insights JSON API: predict, batch predict, explain and model metadata.",
};

const body = JSON.stringify(DEFAULT_PROFILE, null, 2);

const curl = `curl -X POST {origin}/api/v1/predict \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(DEFAULT_PROFILE)}'`;

const js = `const response = await fetch("{origin}/api/v1/predict", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(${body.replace(/\n/g, "\n  ")}),
});
const { emotion, confidence } = await response.json();`;

const python = `import requests

response = requests.post(
    "{origin}/api/v1/predict",
    json=${body.replace(/\n/g, "\n    ")},
    timeout=10,
)
response.raise_for_status()
print(response.json()["emotion"])`;

const errorExample = JSON.stringify(
  {
    error: {
      code: "validation_error",
      message: "The request did not pass validation.",
      details: [{ path: "platform", message: `platform must be one of: ${PLATFORMS.join(", ")}` }],
    },
  },
  null,
  2,
);

const ENDPOINTS = [
  { method: "POST", path: "/api/v1/predict", summary: "Predict the dominant emotion for one profile." },
  { method: "POST", path: "/api/v1/predict/batch", summary: `Predict for up to ${MAX_BATCH_SIZE} profiles: send { "instances": [profile, ...] }.` },
  { method: "POST", path: "/api/v1/explain", summary: "Predict, and return how each input on its own would move the result." },
  { method: "GET", path: "/api/v1/model", summary: "Model card: inputs, classes, training ranges and evaluation metrics." },
  { method: "GET", path: "/api/health", summary: "Liveness check." },
  { method: "GET", path: "/api/openapi.json", summary: "OpenAPI 3.1 description of everything above." },
];

const ERRORS = [
  { status: 400, code: "invalid_json", meaning: "The body is not valid JSON." },
  { status: 413, code: "payload_too_large", meaning: "The body is over 64 KB." },
  { status: 415, code: "unsupported_media_type", meaning: "Content-Type is not application/json." },
  { status: 422, code: "validation_error", meaning: "A field is missing, unknown or out of bounds. details lists each one." },
  { status: 500, code: "internal_error", meaning: "Something failed on the server." },
];

export default function DocsPage() {
  return (
    <>
      <PageIntro eyebrow="API reference" title="Call the model from your own code">
        <p>
          The API is plain JSON over HTTPS. It needs no key, allows requests from any origin, and stores nothing you
          send. The predictor on the home page uses these same endpoints.
        </p>
      </PageIntro>

      <div className="grid gap-5">
        <Card>
          <CardTitle>Quick start</CardTitle>
          <div className="grid gap-4 lg:grid-cols-2">
            <CodeBlock label="curl" code={curl} />
            <CodeBlock label="Response" code={JSON.stringify(predict(DEFAULT_PROFILE), null, 2)} />
            <CodeBlock label="JavaScript" code={js} />
            <CodeBlock label="Python" code={python} />
          </div>
        </Card>

        <Card>
          <CardTitle>Endpoints</CardTitle>
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th scope="col">Method</th>
                  <th scope="col">Path</th>
                  <th scope="col">What it does</th>
                </tr>
              </thead>
              <tbody>
                {ENDPOINTS.map((endpoint) => (
                  <tr key={endpoint.path}>
                    <td className="font-mono text-xs">{endpoint.method}</td>
                    <td className="whitespace-nowrap font-mono text-xs">
                      {endpoint.method === "GET" ? (
                        <a href={endpoint.path} className="underline underline-offset-4">
                          {endpoint.path}
                        </a>
                      ) : (
                        endpoint.path
                      )}
                    </td>
                    <td className="text-ink-2">{endpoint.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardTitle hint="All eight fields are required. Unknown fields are rejected.">The profile object</CardTitle>
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th scope="col">Field</th>
                  <th scope="col">Type</th>
                  <th scope="col">Accepted</th>
                  <th scope="col">Model trained on</th>
                </tr>
              </thead>
              <tbody>
                {NUMERIC_FIELDS.map((field) => (
                  <tr key={field}>
                    <td className="font-mono text-xs">{field}</td>
                    <td className="text-ink-2">number, {FIELD_SPECS[field].unit}</td>
                    <td>
                      {FIELD_SPECS[field].min} to {FIELD_SPECS[field].max.toLocaleString("en-US")}
                    </td>
                    <td>
                      {TRAINING_RANGE[field].min} to {TRAINING_RANGE[field].max}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="font-mono text-xs">gender</td>
                  <td className="text-ink-2">string</td>
                  <td colSpan={2}>{GENDERS.join(", ")}</td>
                </tr>
                <tr>
                  <td className="font-mono text-xs">platform</td>
                  <td className="text-ink-2">string</td>
                  <td colSpan={2}>{PLATFORMS.join(", ")} (X is accepted for Twitter)</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-2">
            Category values are case-insensitive. A number inside the accepted bounds but outside the training range
            still gets a prediction, with an entry in <code className="font-mono text-xs">warnings</code> explaining
            that the model treats it like the nearest value it has seen.
          </p>
        </Card>

        <Card>
          <CardTitle hint="Every error has the same shape, so one handler covers them all.">Errors</CardTitle>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="overflow-x-auto">
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th scope="col">Status</th>
                    <th scope="col">Code</th>
                    <th scope="col">Meaning</th>
                  </tr>
                </thead>
                <tbody>
                  {ERRORS.map((error) => (
                    <tr key={error.code}>
                      <td>{error.status}</td>
                      <td className="font-mono text-xs">{error.code}</td>
                      <td className="text-ink-2">{error.meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <CodeBlock label="422 response" code={errorExample} />
          </div>
        </Card>
      </div>
    </>
  );
}
