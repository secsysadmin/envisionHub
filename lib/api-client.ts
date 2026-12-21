import { isRecord } from "@/lib/records";

export type ApiFailure = {
  isOk: false;
  code: string;
  message: string;
  fieldErrors: Record<string, string>;
};

export type ApiResult = { isOk: true; data: Record<string, unknown> } | ApiFailure;

const NETWORK_FAILURE: ApiFailure = {
  isOk: false,
  code: "network",
  message: "We couldn’t reach the server. Check your connection and try again.",
  fieldErrors: {},
};

type JsonRequest = {
  method?: "POST" | "PUT";
  body?: unknown;
};

export async function readFailure(response: Response): Promise<ApiFailure> {
  const payload: unknown = await response.json().catch(() => null);
  const error = isRecord(payload) && isRecord(payload.error) ? payload.error : {};
  const fieldErrors = isRecord(error.fieldErrors) ? error.fieldErrors : {};
  const reference =
    typeof error.correlationId === "string" ? ` Reference: ${error.correlationId}` : "";
  return {
    isOk: false,
    code: typeof error.code === "string" ? error.code : "unexpected",
    message: `${typeof error.message === "string" ? error.message : "Something went wrong. Try again in a moment."}${reference}`,
    fieldErrors: Object.fromEntries(
      Object.entries(fieldErrors).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    ),
  };
}

async function sendRequest(url: string, init: RequestInit): Promise<ApiResult> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, cache: "no-store" });
  } catch {
    return NETWORK_FAILURE;
  }
  if (!response.ok) return readFailure(response);
  const data: unknown = await response.json().catch(() => null);
  return { isOk: true, data: isRecord(data) ? data : {} };
}

export async function sendJson(
  url: string,
  { method = "POST", body = {} }: JsonRequest = {},
): Promise<ApiResult> {
  return sendRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function uploadPdf(url: string, file: File): Promise<ApiResult> {
  return sendRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/pdf", "X-Form-Attested": "true" },
    body: file,
  });
}
