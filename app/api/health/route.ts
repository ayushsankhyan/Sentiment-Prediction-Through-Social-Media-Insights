import { json, preflight } from "@/lib/api/http";
import { MODEL_VERSION } from "@/lib/model/inference";

export function GET() {
  return json({ status: "ok", modelVersion: MODEL_VERSION });
}

export const OPTIONS = preflight;
