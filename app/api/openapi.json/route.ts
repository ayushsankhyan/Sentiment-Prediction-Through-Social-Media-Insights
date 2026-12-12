import { json, preflight } from "@/lib/api/http";
import { openApiDocument } from "@/lib/api/openapi";

export function GET() {
  return json(openApiDocument(), { headers: { "Cache-Control": "public, max-age=3600" } });
}

export const OPTIONS = preflight;
