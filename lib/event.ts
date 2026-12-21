import "server-only";
import { cache } from "react";
import { getConfig } from "@/lib/config";
import { getDatabase, type Queryable } from "@/lib/db";
import { DOCUMENT_KINDS } from "@/lib/documents/kinds";
import { AppError } from "@/lib/errors";
import { type Availability, getAvailability } from "@/lib/event-availability";
import { isPrivateStorageConfigured } from "@/lib/storage";
import type { EventRecord } from "@/types/event";

function selectColumns(sql: Queryable) {
  return sql`
    id, slug, name, is_synthetic, summary, starts_at, ends_at, location_name,
    location_address, eligibility, min_age, max_age, contact_email, itinerary,
    logistics, faqs, registration_enabled, registration_opens_at,
    registration_closes_at, capacity, seat_hold_hours, fee_cents, currency,
    payment_mode, marketplace_url`;
}

export const getCurrentEvent = cache(async (): Promise<EventRecord | null> => {
  const sql = getDatabase();
  const { isDemo } = getConfig();
  const [event] = await sql<EventRecord[]>`
    select ${selectColumns(sql)} from events
    where is_current and (${isDemo} or not is_synthetic)`;
  return event ?? null;
});

export async function getEventById(
  sql: Queryable,
  eventId: string,
): Promise<EventRecord> {
  const [event] = await sql<EventRecord[]>`
    select ${selectColumns(sql)} from events where id = ${eventId}`;
  if (!event) throw new Error("Registration refers to a missing event");
  return event;
}

export async function getEventAvailability(
  event: EventRecord | null,
): Promise<Availability> {
  return getAvailability({
    event,
    isDemo: getConfig().isDemo,
    hasApprovedDocuments: event ? await hasApprovedDocuments(event.id) : false,
    isStorageConfigured: isPrivateStorageConfigured(),
    now: new Date(),
  });
}

export async function assertRegistrationOpen(event: EventRecord | null) {
  const availability = await getEventAvailability(event);
  if (!availability.isOpen) {
    throw new AppError({
      status: 409,
      code: "registration_closed",
      message: availability.reason,
    });
  }
}

async function hasApprovedDocuments(eventId: string): Promise<boolean> {
  const sql = getDatabase();
  const [row] = await sql<{ approved: number }[]>`
    select count(*)::int as approved from document_templates
    where event_id = ${eventId} and is_active and source = 'official' and is_approved
      and (is_electronic_signing_approved or is_upload_allowed)`;
  return row.approved === DOCUMENT_KINDS.length;
}
