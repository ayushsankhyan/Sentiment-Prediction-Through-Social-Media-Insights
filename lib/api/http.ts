import { z } from "zod";

/**
 * The API is public and read-only (it only scores the numbers you send), so
 * it is safe to allow any origin to call it from a browser.
 */
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

const MAX_BODY_BYTES = 64 * 1024;

export type ErrorCode =
  | "invalid_json"
  | "validation_error"
  | "unsupported_media_type"
  | "payload_too_large"
  | "internal_error";

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    details?: { path: string; message: string }[];
  };
}

export function json(body: unknown, init: { status?: number; headers?: Record<string, string> } = {}) {
  return Response.json(body, {
    status: init.status ?? 200,
    headers: { "Cache-Control": "no-store", ...CORS_HEADERS, ...init.headers },
  });
}

export function errorResponse(
  status: number,
  code: ErrorCode,
  message: string,
  details?: { path: string; message: string }[],
) {
  const body: ApiErrorBody = { error: { code, message, ...(details ? { details } : {}) } };
  return json(body, { status });
}

export function preflight() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

type Parsed<T> = { ok: true; data: T } | { ok: false; response: Response };

/** Read a JSON request body and validate it, turning every failure into a clean 4xx. */
export async function parseBody<S extends z.ZodType>(request: Request, schema: S): Promise<Parsed<z.infer<S>>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return {
      ok: false,
      response: errorResponse(415, "unsupported_media_type", "Send the request body as application/json."),
    };
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, response: errorResponse(400, "invalid_json", "The request body could not be read.") };
  }
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: errorResponse(413, "payload_too_large", `The request body must be under ${MAX_BODY_BYTES / 1024} KB.`),
    };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, response: errorResponse(400, "invalid_json", "The request body is not valid JSON.") };
  }

  const result = schema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.code === "unrecognized_keys" ? `Unknown field: ${issue.keys.join(", ")}` : issue.message,
    }));
    return {
      ok: false,
      response: errorResponse(422, "validation_error", "The request did not pass validation.", details),
    };
  }
  return { ok: true, data: result.data };
}

/** Wrap a handler so an unexpected exception becomes a JSON 500 instead of an HTML error page. */
export function handler(fn: (request: Request) => Promise<Response> | Response) {
  return async (request: Request) => {
    try {
      return await fn(request);
    } catch (error) {
      console.error(error);
      return errorResponse(500, "internal_error", "Something went wrong while handling the request.");
    }
  };
}
