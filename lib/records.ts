export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readString(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === "string" ? value.normalize("NFC").trim() : "";
}

export function omitKey<Value>(
  source: Record<string, Value>,
  key: string,
): Record<string, Value> {
  return Object.fromEntries(Object.entries(source).filter(([name]) => name !== key));
}
