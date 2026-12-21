import { formatDate, formatMoney, formatTimeRange } from "@/lib/format";
import type { EventRecord } from "@/types/event";

export const UNCONFIRMED = "To be announced";

export type EventFact = { label: string; value: string; detail?: string };

export function getEventFacts(event: EventRecord | null): EventFact[] {
  return [
    {
      label: "Date",
      value: event?.startsAt ? formatDate(event.startsAt) : UNCONFIRMED,
      detail: event?.startsAt ? formatTimeRange(event.startsAt, event.endsAt) : undefined,
    },
    {
      label: "Location",
      value: event?.locationName ?? UNCONFIRMED,
      detail: event?.locationAddress ?? undefined,
    },
    { label: "Eligibility", value: event?.eligibility ?? UNCONFIRMED },
    { label: "Fee", value: getFeeLabel(event) },
    {
      label: "Registration deadline",
      value: event?.registrationClosesAt ? formatDate(event.registrationClosesAt) : UNCONFIRMED,
    },
  ];
}

function getFeeLabel(event: EventRecord | null): string {
  if (event?.feeCents === null || event?.feeCents === undefined) return UNCONFIRMED;
  if (event.feeCents === 0) return "Free";
  return `${formatMoney(event.feeCents, event.currency)} per participant`;
}
