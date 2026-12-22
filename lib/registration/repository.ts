import "server-only";
import { type Actor, recordAudit } from "@/lib/audit";
import type { Queryable, Transaction } from "@/lib/db";
import {
  DOCUMENT_KINDS,
  type DocumentKind,
  type DocumentStatus,
} from "@/lib/documents/kinds";
import { notFound } from "@/lib/errors";
import {
  ANSWER_FIELDS,
  type AnswerField,
  DETAIL_FIELDS,
  type DetailField,
  type RegistrationDetails,
} from "@/lib/registration/fields";
import {
  deriveRegistrationStatus,
  type RegistrationStatus,
} from "@/lib/registration/status";
import type {
  DocumentSummary,
  PaymentSummary,
  RegistrationView,
} from "@/types/registration";

const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type LoadOptions = {
  registrationId: string;
  guardianId?: string;
  lock?: boolean;
};

type RegistrationRow = Omit<RegistrationView, "details" | "documents" | "payment"> &
  Record<Exclude<keyof RegistrationDetails, AnswerField>, string>;

type DocumentRow = Omit<DocumentSummary, "resignFields"> & { kind: DocumentKind };
type ResignRow = { kind: DocumentKind; resignFields: string[] | null };

const EMPTY_PAYMENT: PaymentSummary = {
  id: null,
  status: "not_started",
  amountCents: null,
  currency: null,
  reportedReceipt: null,
  providerTransactionId: null,
  resolutionNote: null,
};

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export async function loadRegistration(
  sql: Queryable,
  { registrationId, guardianId, lock = false }: LoadOptions,
): Promise<RegistrationView> {
  if (!isUuid(registrationId)) throw notFound();
  const [row] = await sql<RegistrationRow[]>`
    select
      r.id, r.event_id, r.guardian_id, r.reference, r.status, r.created_at, r.updated_at,
      r.seat_expires_at,
      g.email as guardian_email,
      r.details_completed_at is not null as is_details_complete,
      r.review_submitted_at is not null as is_review_submitted,
      r.seat_held_at is not null
        and (r.seat_expires_at is null or r.seat_expires_at > now()) as has_seat,
      coalesce(p.first_name, '') as participant_first_name,
      coalesce(p.last_name, '') as participant_last_name,
      coalesce(p.date_of_birth::text, '') as participant_date_of_birth,
      coalesce(p.email, '') as participant_email,
      coalesce(p.phone, '') as participant_phone,
      coalesce(p.expected_graduation, '') as participant_expected_graduation,
      coalesce(p.address, '') as participant_address,
      coalesce(r.guardian_first_name, '') as guardian_first_name,
      coalesce(r.guardian_last_name, '') as guardian_last_name,
      coalesce(r.guardian_relationship, '') as guardian_relationship,
      coalesce(r.guardian_phone, '') as guardian_phone,
      coalesce(r.guardian_address, '') as guardian_address
    from registrations r
    join participants p on p.id = r.participant_id
    join guardians g on g.id = r.guardian_id
    where r.id = ${registrationId}
      ${guardianId ? sql`and r.guardian_id = ${guardianId}` : sql``}
    ${lock ? sql`for update of r` : sql``}`;
  if (!row) throw notFound();

  const {
    participantFirstName, participantLastName, participantDateOfBirth,
    participantEmail, participantPhone, participantExpectedGraduation,
    participantAddress, guardianFirstName, guardianLastName,
    guardianRelationship, guardianPhone, guardianAddress, ...registration
  } = row;
  return {
    ...registration,
    details: {
      participantFirstName, participantLastName, participantDateOfBirth,
      participantEmail, participantPhone, participantExpectedGraduation,
      participantAddress, guardianFirstName, guardianLastName,
      guardianRelationship, guardianPhone, guardianAddress,
      ...(await loadAnswers(sql, registrationId)),
    },
    documents: await loadDocuments(sql, registrationId),
    payment: await loadPayment(sql, registrationId),
  };
}

async function loadAnswers(
  sql: Queryable,
  registrationId: string,
): Promise<Record<AnswerField, string>> {
  const [row] = await sql<Record<AnswerField, string | null>[]>`
    select ${sql(ANSWER_FIELDS)} from registration_answers
    where registration_id = ${registrationId}`;
  return Object.fromEntries(
    ANSWER_FIELDS.map((field) => [field, row?.[field] ?? ""]),
  ) as Record<AnswerField, string>;
}

async function loadDocuments(
  sql: Queryable,
  registrationId: string,
): Promise<Record<DocumentKind, DocumentSummary>> {
  const rows = await sql<DocumentRow[]>`
    select id, kind, status, method, review_note, signed_at from completed_forms
    where registration_id = ${registrationId} and status <> 'superseded'`;
  const resignRows = await sql<ResignRow[]>`
    select distinct on (kind) kind, resign_fields from completed_forms
    where registration_id = ${registrationId} and status = 'superseded'
      and signed_at is not null
    order by kind, updated_at desc`;
  const entries = DOCUMENT_KINDS.map((kind) => {
    const row = rows.find((candidate) => candidate.kind === kind);
    const resign = resignRows.find((candidate) => candidate.kind === kind);
    const isUnsigned = !row || row.status === "in_progress";
    const summary: DocumentSummary = {
      id: row?.id ?? null,
      status: row?.status ?? "incomplete",
      method: row?.method ?? "in_app",
      reviewNote: row?.reviewNote ?? null,
      signedAt: row?.signedAt ?? null,
      resignFields: isUnsigned && resign ? readDetailFields(resign.resignFields) : null,
    };
    return [kind, summary] as const;
  });
  return Object.fromEntries(entries) as Record<DocumentKind, DocumentSummary>;
}

async function loadPayment(
  sql: Queryable,
  registrationId: string,
): Promise<PaymentSummary> {
  const [payment] = await sql<PaymentSummary[]>`
    select id, status, amount_cents, currency, reported_receipt,
      provider_transaction_id, resolution_note
    from payments where registration_id = ${registrationId}
    order by (status in ('pending', 'reported', 'verified', 'not_required')) desc, created_at desc
    limit 1`;
  return payment ?? EMPTY_PAYMENT;
}

function readDetailFields(values: string[] | null): DetailField[] {
  return DETAIL_FIELDS.filter((field) => values?.includes(field));
}

export function getDocumentStatuses(
  view: Pick<RegistrationView, "documents">,
): Record<DocumentKind, DocumentStatus> {
  return Object.fromEntries(
    DOCUMENT_KINDS.map((kind) => [kind, view.documents[kind].status]),
  ) as Record<DocumentKind, DocumentStatus>;
}

export async function refreshStatus(
  tx: Transaction,
  registrationId: string,
  actor: Actor,
): Promise<{ previous: RegistrationStatus; current: RegistrationStatus }> {
  const view = await loadRegistration(tx, { registrationId });
  const [{ isCancelled }] = await tx<{ isCancelled: boolean }[]>`
    select cancelled_at is not null as is_cancelled
    from registrations where id = ${registrationId}`;
  const current = deriveRegistrationStatus({
    isCancelled,
    isDetailsComplete: view.isDetailsComplete,
    documents: getDocumentStatuses(view),
    isReviewSubmitted: view.isReviewSubmitted,
    paymentStatus: view.payment.status,
    hasSeat: view.hasSeat,
  });
  await tx`
    update registrations set
      status = ${current},
      confirmed_at = ${current === "confirmed" ? tx`coalesce(confirmed_at, now())` : null},
      updated_at = now()
    where id = ${registrationId}`;
  if (current !== view.status) {
    await recordAudit(tx, {
      actor,
      registrationId,
      action: "registration.status_changed",
      metadata: { from: view.status, to: current },
    });
  }
  return { previous: view.status, current };
}

type SeatRequest = {
  registrationId: string;
  eventId: string;
  isPermanent: boolean;
};

export async function reserveSeat(
  tx: Transaction,
  { registrationId, eventId, isPermanent }: SeatRequest,
): Promise<boolean> {
  const [event] = await tx<{ capacity: number | null; seatHoldHours: number | null }[]>`
    select capacity, seat_hold_hours from events where id = ${eventId} for update`;
  const [{ hasSeat, others }] = await tx<{ hasSeat: boolean; others: number }[]>`
    select
      coalesce(bool_or(id = ${registrationId}), false) as has_seat,
      count(*) filter (where id <> ${registrationId})::int as others
    from registrations
    where event_id = ${eventId} and cancelled_at is null and seat_held_at is not null
      and (seat_expires_at is null or seat_expires_at > now())`;
  if (!hasSeat && event.capacity !== null && others >= event.capacity) return false;
  if (hasSeat && !isPermanent) return true;

  const holdHours = isPermanent ? null : event.seatHoldHours;
  await tx`
    update registrations set
      seat_held_at = coalesce(seat_held_at, now()),
      seat_expires_at = now() + make_interval(hours => ${holdHours}::int)
    where id = ${registrationId}`;
  return true;
}
