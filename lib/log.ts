import "server-only";

type LogDetails = {
  event: string;
  correlationId: string;
  error?: unknown;
};

function describeError(error: unknown) {
  if (!(error instanceof Error)) return { name: "UnknownError" };
  const code = "code" in error ? String(error.code) : undefined;
  const isSafeMessage = error.name === "ConfigurationError";
  return {
    name: error.name,
    code,
    message: isSafeMessage ? error.message : undefined,
    location: error.stack?.split("\n").find((line) => line.trim().startsWith("at "))?.trim(),
  };
}

export function logError({ event, correlationId, error }: LogDetails): void {
  console.error(
    JSON.stringify({ level: "error", event, correlationId, error: describeError(error) }),
  );
}
