import "server-only";
import { randomUUID } from "node:crypto";
import { getConfig } from "@/lib/config";
import { AppError, badRequest, ConfigurationError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { isRecord } from "@/lib/records";

const MAX_JSON_BYTES = 256 * 1024;
const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string>;
    correlationId?: string;
  };
};

export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: PRIVATE_HEADERS });
}

function errorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    const body: ApiErrorBody = {
      error: {
        code: error.code,
        message: error.message,
        fieldErrors: error.fieldErrors,
      },
    };
    return jsonResponse(body, error.status);
  }
  const correlationId = randomUUID();
  logError({ event: "request_failed", correlationId, error });
  const isUnavailable = error instanceof ConfigurationError;
  const body: ApiErrorBody = {
    error: {
      code: isUnavailable ? "unavailable" : "unexpected",
      message: isUnavailable
        ? "This service isn’t available right now."
        : "Something went wrong on our side. Try again in a moment.",
      correlationId,
    },
  };
  return jsonResponse(body, isUnavailable ? 503 : 500);
}

export async function handleRequest(
  work: () => Promise<Response>,
): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    return errorResponse(error);
  }
}

export async function handleMutation(
  request: Request,
  work: () => Promise<Response>,
): Promise<Response> {
  return handleRequest(async () => {
    assertSameOrigin(request);
    return work();
  });
}

function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const { isDemo, appOrigin } = getConfig();
  const isAllowed = isDemo
    ? origin !== null &&
      URL.canParse(origin) &&
      new URL(origin).host === request.headers.get("host")
    : origin === appOrigin;
  if (!isAllowed) {
    throw new AppError({
      status: 403,
      code: "forbidden_origin",
      message: "This request was blocked. Reload the page and try again.",
    });
  }
}

export async function readBytes(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array> {
  const tooLarge = new AppError({
    status: 413,
    code: "too_large",
    message: `That file or form is larger than the ${Math.floor(maxBytes / 1024)} KB limit.`,
  });
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) throw tooLarge;
  if (!request.body) return new Uint8Array();

  const chunks: Uint8Array[] = [];
  let received = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > maxBytes) {
      await reader.cancel();
      throw tooLarge;
    }
    chunks.push(value);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

export async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw badRequest("The request must be JSON.");
  }
  const bytes = await readBytes(request, MAX_JSON_BYTES);
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw badRequest("The request could not be read.");
  }
  if (!isRecord(parsed)) throw badRequest("The request could not be read.");
  return parsed;
}

export function readClientAddress(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export function pdfAttachment(bytes: Uint8Array, fileName: string): Response {
  return new Response(new Uint8Array(bytes), {
    headers: {
      ...PRIVATE_HEADERS,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Content-Length": String(bytes.byteLength),
    },
  });
}
