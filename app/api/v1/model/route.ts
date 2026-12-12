import { json, preflight } from "@/lib/api/http";
import { modelCard } from "@/lib/model/card";

export function GET() {
  return json(modelCard(), { headers: { "Cache-Control": "public, max-age=3600" } });
}

export const OPTIONS = preflight;
