import { formatDateTime } from "@/lib/format";
import type { EventRecord } from "@/types/event";

export type Availability =
  | { isOpen: true }
  | { isOpen: false; reason: string };

type AvailabilityInput = {
  event: EventRecord | null;
  isDemo: boolean;
  hasApprovedDocuments: boolean;
  isStorageConfigured: boolean;
  now: Date;
};

const PREPARING: Availability = {
  isOpen: false,
  reason: "Registration isn’t open yet. Details will be posted here once they’re confirmed.",
};

export function getRegistrationWindow(
  event: EventRecord,
  now: Date,
): Availability {
  if (!event.registrationEnabled) return PREPARING;
  if (event.registrationOpensAt && now < event.registrationOpensAt) {
    return {
      isOpen: false,
      reason: `Registration opens ${formatDateTime(event.registrationOpensAt)}.`,
    };
  }
  if (event.registrationClosesAt && now >= event.registrationClosesAt) {
    return {
      isOpen: false,
      reason: `Registration closed ${formatDateTime(event.registrationClosesAt)}.`,
    };
  }
  return { isOpen: true };
}

export function getAvailability({
  event,
  isDemo,
  hasApprovedDocuments,
  isStorageConfigured,
  now,
}: AvailabilityInput): Availability {
  if (!event) return PREPARING;
  const isProductionReady =
    !event.isSynthetic &&
    hasApprovedDocuments &&
    isStorageConfigured &&
    event.feeCents !== null;
  if (!isDemo && !isProductionReady) return PREPARING;
  return getRegistrationWindow(event, now);
}
