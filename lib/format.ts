const EVENT_TIME_ZONE = "America/Chicago";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: EVENT_TIME_ZONE,
  dateStyle: "long",
});
const dateTimeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: EVENT_TIME_ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});
const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: EVENT_TIME_ZONE,
  timeStyle: "short",
});
const isoDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: EVENT_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function formatDate(value: Date): string {
  return dateFormat.format(value);
}

export function formatDateTime(value: Date): string {
  return `${dateTimeFormat.format(value)} CT`;
}

export function formatTimeRange(start: Date, end: Date | null): string {
  if (!end) return `${timeFormat.format(start)} CT`;
  return `${timeFormat.format(start)} – ${timeFormat.format(end)} CT`;
}

export function toEventDate(value: Date): string {
  return isoDateFormat.format(value);
}

export function formatIsoDate(value: string): string {
  const [year, month, day] = value.split("-");
  return `${month}/${day}/${year}`;
}

export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    cents / 100,
  );
}

export function parseMoneyToCents(value: string): number | null {
  const match = /^\$?(\d{1,6})(?:\.(\d{2}))?$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number(match[2] ?? 0);
}
