import { handler, json, parseBody, preflight } from "@/lib/api/http";
import { predict } from "@/lib/model/predict";
import { profileSchema } from "@/lib/model/schema";

export const POST = handler(async (request) => {
  const body = await parseBody(request, profileSchema);
  if (!body.ok) return body.response;
  return json(predict(body.data));
});

export const OPTIONS = preflight;
