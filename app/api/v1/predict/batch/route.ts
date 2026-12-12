import { handler, json, parseBody, preflight } from "@/lib/api/http";
import { MODEL_VERSION } from "@/lib/model/inference";
import { predict } from "@/lib/model/predict";
import { batchSchema } from "@/lib/model/schema";

export const POST = handler(async (request) => {
  const body = await parseBody(request, batchSchema);
  if (!body.ok) return body.response;
  const predictions = body.data.instances.map((profile) => {
    const { emotion, confidence, probabilities, warnings } = predict(profile);
    return { emotion, confidence, probabilities, warnings };
  });
  return json({ modelVersion: MODEL_VERSION, count: predictions.length, predictions });
});

export const OPTIONS = preflight;
