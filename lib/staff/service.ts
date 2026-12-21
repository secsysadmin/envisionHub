import "server-only";
import { recordAudit } from "@/lib/audit";
import type { StaffMember } from "@/lib/auth/staff";
import { createCsv } from "@/lib/csv";
import { getDatabase, inTransaction, type Sql } from "@/lib/db";
import {
  DOCUMENT_KINDS,
  DOCUMENT_LABELS,
  DOCUMENT_STATUS_LABELS,
  type DocumentKind,
  type DocumentStatus,
} from "@/lib/documents/kinds";
import { readCompletedDocument } from "@/lib/documents/service";
import { sendRegistrationNotice } from "@/lib/email/messages";
import { conflict, invalidFields } from "@/lib/errors";
import { formatMoney, toEventDate } from "@/lib/format";
import { notifyConfirmed } from "@/lib/payments/service";
import { readString } from "@/lib/records";
import {
  ANSWER_FIELDS,
  type AnswerField,
  calculateAge,
  STAFF_DETAIL_LABELS,
} from "@/lib/registration/fields";
import { loadRegistration, refreshStatus, reserveSeat } from "@/lib/registration/repository";
import {
  PAYMENT_STATUS_LABELS,
  type PaymentStatus,
  REGISTRATION_STATUS_LABELS,
  REGISTRATION_STATUSES,
  type RegistrationStatus,
} from "@/lib/registration/status";
import type { RegistrationView } from "@/types/registration";
import type { StaffListResult, StaffListRow } from "@/types/staff";

const PAGE_SIZE = 25;
const MAX_EXPORT_ROWS = 5000;
const MAX_SEARCH_LENGTH = 80;
const MAX_NOTE_LENGTH = 300;

export type ListFilters = {
  search: string;
  status: RegistrationStatus | "";
  attention: "" | "documents_review" | "payment_reported" | "forms_missing";
  page: number;
};

const ATTENTION_FILTERS = ["documents_review", "payment_reported", "forms_missing"] as const;

export function parseListFilters(input: Record<string, unknown>): ListFilters {
  const status = readString(input, "status");
  const attention = readString(input, "attention");
  const page = Number(input.page);
  return {
    search: readString(input, "search").slice(0, MAX_SEARCH_LENGTH),
    status: REGISTRATION_STATUSES.find((candidate) => candidate === status) ?? "",
    attention: ATTENTION_FILTERS.find((candidate) => candidate === attention) ?? "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

type ExportRow = StaffListRow & {
  guardianEmail: string;
  guardianPhone: string | null;
  amountCents: number | null;
  currency: string | null;
  transactionId: string | null;
  participantDateOfBirth: string | null;
  eventStartsAt: Date | null;
} & Record<AnswerField, string | null>;

async function queryRegistrations(
  sql: Sql,
  { search, status, attention }: ListFilters,
  { limit, offset }: { limit: number; offset: number },
): Promise<(ExportRow & { total: number })[]> {
  const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  return sql<(ExportRow & { total: number })[]>`
    with listed as (
      select r.id, r.reference, r.status, r.updated_at, r.created_at,
        concat_ws(' ', p.first_name, p.last_name) as participant_name,
        concat_ws(' ', r.guardian_first_name, r.guardian_last_name) as guardian_name,
        g.email as guardian_email, r.guardian_phone,
        coalesce(payment.status, 'not_started') as payment_status,
        payment.amount_cents, payment.currency,
        payment.provider_transaction_id as transaction_id,
        p.date_of_birth::text as participant_date_of_birth, e.starts_at as event_starts_at,
        ${sql(ANSWER_FIELDS.map((field) => `answers.${field}`))},
        coalesce(forms.statuses, '{}'::jsonb) as document_statuses
      from registrations r
      join participants p on p.id = r.participant_id
      join guardians g on g.id = r.guardian_id
      left join registration_answers answers on answers.registration_id = r.id
      join events e on e.id = r.event_id and e.is_current
      left join lateral (
        select * from payments where registration_id = r.id
        order by (status in ('pending', 'reported', 'verified', 'not_required')) desc, created_at desc
        limit 1
      ) payment on true
      left join lateral (
        select jsonb_object_agg(kind, status) as statuses from completed_forms
        where registration_id = r.id and status <> 'superseded'
      ) forms on true
    )
    select *, count(*) over ()::int as total from listed
    where (${search} = '' or participant_name ilike ${pattern} or guardian_name ilike ${pattern}
        or guardian_email ilike ${pattern} or reference ilike ${pattern})
      and (${status} = '' or status = ${status})
      and case ${attention}
        when 'documents_review' then document_statuses::text like '%needs_review%'
        when 'payment_reported' then payment_status = 'reported'
        when 'forms_missing' then status = 'forms_pending'
        else true end
    order by created_at desc, id
    limit ${limit} offset ${offset}`;
}

function readDocumentStatus(
  statuses: Partial<Record<DocumentKind, DocumentStatus>>,
  kind: DocumentKind,
): DocumentStatus {
  return statuses[kind] ?? "incomplete";
}

export async function listRegistrations(filters: ListFilters): Promise<StaffListResult> {
  const rows = await queryRegistrations(getDatabase(), filters, {
    limit: PAGE_SIZE,
    offset: (filters.page - 1) * PAGE_SIZE,
  });
  return {
    page: filters.page,
    pageCount: Math.max(1, Math.ceil((rows[0]?.total ?? 0) / PAGE_SIZE)),
    total: rows[0]?.total ?? 0,
    rows: rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      status: row.status,
      participantName: row.participantName,
      guardianName: row.guardianName,
      paymentStatus: row.paymentStatus,
      documentStatuses: row.documentStatuses,
      updatedAt: row.updatedAt,
    })),
  };
}

type ExportColumn = { header: string; read: (row: ExportRow) => string };

function answerColumn(field: AnswerField): ExportColumn {
  return { header: STAFF_DETAIL_LABELS[field], read: (row) => row[field] ?? "" };
}

const IDENTITY_COLUMNS: ExportColumn[] = [
  { header: "Reference", read: (row) => row.reference },
  { header: "Registration status", read: (row) => REGISTRATION_STATUS_LABELS[row.status] },
  { header: "Participant", read: (row) => row.participantName },
  answerColumn("grade"),
  answerColumn("shirtSize"),
];

const CONTACT_COLUMNS: ExportColumn[] = [
  { header: "Guardian", read: (row) => row.guardianName },
  { header: "Guardian email", read: (row) => row.guardianEmail },
  { header: "Guardian phone", read: (row) => row.guardianPhone ?? "" },
];

function readAge({ participantDateOfBirth, eventStartsAt }: ExportRow): string {
  if (!participantDateOfBirth) return "";
  return String(calculateAge(participantDateOfBirth, toEventDate(eventStartsAt ?? new Date())));
}

const EXPORT_COLUMNS = {
  registrations: [
    ...IDENTITY_COLUMNS,
    ...CONTACT_COLUMNS,
    ...DOCUMENT_KINDS.map((kind) => ({
      header: DOCUMENT_LABELS[kind],
      read: (row: ExportRow) =>
        DOCUMENT_STATUS_LABELS[readDocumentStatus(row.documentStatuses, kind)],
    })),
    { header: "Payment status", read: (row) => PAYMENT_STATUS_LABELS[row.paymentStatus] },
    {
      header: "Amount",
      read: ({ amountCents, currency }) =>
        amountCents === null ? "" : formatMoney(amountCents, currency ?? "USD"),
    },
    { header: "Transaction ID", read: (row) => row.transactionId ?? "" },
    ...(["schoolName", "schoolType", "schoolTypeOther", "schoolSize", "schoolSizeOther",
      "referralSource", "referralSourceOther"] as const).map(answerColumn),
    { header: "Last updated", read: (row) => toEventDate(row.updatedAt) },
  ],
  event_day: [
    ...IDENTITY_COLUMNS,
    { header: "Age at event", read: readAge },
    ...CONTACT_COLUMNS,
    ...(["dropOffName", "dropOffPhone", "pickUpName", "pickUpPhone", "dietaryRestrictions",
      "dietaryDescription", "foodAllergies", "otherAllergies", "healthConditions",
      "needsMedication", "medicationType"] as const).map(answerColumn),
  ],
} satisfies Record<string, ExportColumn[]>;

export type ExportKind = keyof typeof EXPORT_COLUMNS;

export function parseExportKind(input: Record<string, unknown>): ExportKind {
  return input.kind === "event_day" ? "event_day" : "registrations";
}

export async function exportRegistrations(
  staff: StaffMember,
  filters: ListFilters,
  kind: ExportKind = "registrations",
): Promise<string> {
  const sql = getDatabase();
  const rows = await queryRegistrations(sql, filters, { limit: MAX_EXPORT_ROWS, offset: 0 });
  if ((rows[0]?.total ?? 0) > MAX_EXPORT_ROWS) {
    throw conflict("export_too_large", `Narrow the filters to ${MAX_EXPORT_ROWS} registrations or fewer.`);
  }
  await recordAudit(sql, {
    actor: { type: "staff", id: staff.id },
    action: "registrations.exported",
    metadata: { rowCount: rows.length, kind },
  });
  const columns: ExportColumn[] = EXPORT_COLUMNS[kind];
  return createCsv(
    columns.map(({ header }) => header),
    rows.map((row) => columns.map(({ read }) => read(row))),
  );
}

export type AuditEntry = {
  id: string;
  occurredAt: Date;
  actorType: "guardian" | "staff" | "system";
  staffName: string | null;
  action: string;
  metadata: Record<string, string | number | boolean>;
};

export type PaymentHistoryEntry = {
  id: string;
  status: PaymentStatus;
  amountCents: number;
  currency: string;
  reportedReceipt: string | null;
  providerTransactionId: string | null;
  evidenceSource: string | null;
  resolutionNote: string | null;
  createdAt: Date;
};

export type StaffRegistrationDetail = {
  registration: RegistrationView;
  payments: PaymentHistoryEntry[];
  history: AuditEntry[];
  possibleDuplicates: { id: string; reference: string }[];
};

export async function getStaffRegistration(
  registrationId: string,
): Promise<StaffRegistrationDetail> {
  const sql = getDatabase();
  const registration = await loadRegistration(sql, { registrationId });
  const [payments, history, possibleDuplicates] = await Promise.all([
    sql<PaymentHistoryEntry[]>`
      select id, status, amount_cents, currency, reported_receipt,
        provider_transaction_id, evidence_source, resolution_note, created_at
      from payments where registration_id = ${registrationId} order by created_at desc`,
    sql<AuditEntry[]>`
      select a.id, a.occurred_at, a.actor_type, a.action, a.metadata,
        s.display_name as staff_name
      from audit_events a
      left join staff_members s on a.actor_type = 'staff' and s.id = a.actor_id
      where a.registration_id = ${registrationId}
      order by a.occurred_at desc, a.id desc`,
    sql<{ id: string; reference: string }[]>`
      select other.id, other.reference from registrations own
      join registrations other on other.event_id = own.event_id
        and other.duplicate_key = own.duplicate_key and other.id <> own.id
      where own.id = ${registrationId} and other.cancelled_at is null`,
  ]);
  return { registration, payments, history, possibleDuplicates };
}

export async function reviewDocument(
  staff: StaffMember,
  { registrationId, kind }: { registrationId: string; kind: DocumentKind },
  input: Record<string, unknown>,
): Promise<void> {
  const decision = readString(input, "decision");
  const note = readString(input, "note").slice(0, MAX_NOTE_LENGTH);
  if (decision !== "accept" && decision !== "reject") {
    throw invalidFields({ decision: "Choose accept or reject." });
  }
  if (decision === "reject" && !note) {
    throw invalidFields({ note: "Tell the guardian what needs to be fixed." });
  }
  const isAccepted = decision === "accept";

  const { view, isNewlyConfirmed } = await inTransaction(async (tx) => {
    const current = await loadRegistration(tx, { registrationId, lock: true });
    const { status } = current.documents[kind];
    const isReviewable = ["submitted", "needs_review", "accepted"].includes(status);
    if (current.status === "cancelled" || current.status === "confirmed" || !isReviewable) {
      throw conflict("form_not_reviewable", "This form can’t be reviewed in its current state.");
    }
    await tx`
      update completed_forms set status = ${isAccepted ? "accepted" : "rejected"},
        review_note = ${isAccepted ? null : note}, reviewed_by = ${staff.id},
        reviewed_at = now(), updated_at = now()
      where id = ${current.documents[kind].id}`;
    await recordAudit(tx, {
      actor: { type: "staff", id: staff.id },
      action: isAccepted ? "document.accepted" : "document.rejected",
      registrationId,
      metadata: { kind },
    });
    const change = await refreshStatus(tx, registrationId, { type: "staff", id: staff.id });
    return { view: current, isNewlyConfirmed: change.current === "confirmed" };
  });

  if (isNewlyConfirmed) await notifyConfirmed(view);
  if (!isAccepted) {
    await sendRegistrationNotice("document_rejected", {
      email: view.guardianEmail,
      reference: view.reference,
    });
  }
}

export async function assignSeat(
  staff: StaffMember,
  registrationId: string,
): Promise<void> {
  const { view, isConfirmed } = await inTransaction(async (tx) => {
    const current = await loadRegistration(tx, { registrationId, lock: true });
    if (current.payment.status !== "verified" || current.hasSeat || current.status === "cancelled") {
      throw conflict("seat_not_needed", "This registration isn’t waiting for a seat.");
    }
    const isReserved = await reserveSeat(tx, {
      registrationId,
      eventId: current.eventId,
      isPermanent: true,
    });
    if (!isReserved) {
      throw conflict("event_full", "The event is still at capacity. Free a seat or raise the capacity first.");
    }
    const change = await refreshStatus(tx, registrationId, { type: "staff", id: staff.id });
    return { view: current, isConfirmed: change.current === "confirmed" };
  });
  if (isConfirmed) await notifyConfirmed(view);
}

export async function readDocumentForStaff(
  staff: StaffMember,
  { registrationId, kind }: { registrationId: string; kind: DocumentKind },
): Promise<{ bytes: Uint8Array; reference: string }> {
  const sql = getDatabase();
  const { reference } = await loadRegistration(sql, { registrationId });
  const bytes = await readCompletedDocument(sql, registrationId, kind);
  await recordAudit(sql, {
    actor: { type: "staff", id: staff.id },
    action: "document.viewed",
    registrationId,
    metadata: { kind },
  });
  return { bytes, reference };
}
