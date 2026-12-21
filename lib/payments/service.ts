import "server-only";
import { recordAudit } from "@/lib/audit";
import type { Guardian } from "@/lib/auth/guardian";
import type { StaffMember } from "@/lib/auth/staff";
import { inTransaction, isUniqueViolation } from "@/lib/db";
import { sendRegistrationNotice } from "@/lib/email/messages";
import { conflict, type FieldErrors, invalidFields } from "@/lib/errors";
import { getEventById } from "@/lib/event";
import { formatMoney, parseMoneyToCents, toEventDate } from "@/lib/format";
import { getPaymentAdapter } from "@/lib/payments/adapters";
import { readString } from "@/lib/records";
import { parseIsoDate } from "@/lib/registration/fields";
import { loadRegistration, refreshStatus, reserveSeat } from "@/lib/registration/repository";
import { eventFull } from "@/lib/registration/service";

const RECEIPT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._#/-]{3,63}$/;
const MAX_NOTE_LENGTH = 300;

export const EVIDENCE_SOURCES = [
  "Flywire Marketplace report",
  "SOFC transaction record",
  "Official emailed receipt",
] as const;

export async function startPayment(
  guardian: Guardian,
  registrationId: string,
): Promise<{ checkoutUrl: string }> {
  return inTransaction(async (tx) => {
    const view = await loadRegistration(tx, {
      registrationId,
      guardianId: guardian.id,
      lock: true,
    });
    if (view.status !== "payment_pending") {
      throw conflict("payment_not_ready", "This registration isn’t ready for payment.");
    }
    const event = await getEventById(tx, view.eventId);
    if (event.feeCents === null) {
      throw conflict("fee_unavailable", "The registration fee hasn’t been published yet.");
    }
    const adapter = getPaymentAdapter(event);
    const checkoutUrl = adapter.getCheckoutUrl({ event, registrationId });
    const isSeatReserved = await reserveSeat(tx, {
      registrationId,
      eventId: event.id,
      isPermanent: false,
    });
    if (!isSeatReserved) throw eventFull();

    const canReuse =
      view.payment.status === "pending" &&
      view.payment.amountCents === event.feeCents &&
      view.payment.currency === event.currency;
    if (!canReuse) {
      await tx`
        update payments set status = 'cancelled', updated_at = now()
        where registration_id = ${registrationId} and status = 'pending'`;
      await tx`
        insert into payments (registration_id, mode, status, amount_cents, currency)
        values (${registrationId}, ${adapter.mode}, 'pending', ${event.feeCents}, ${event.currency})`;
    }
    await recordAudit(tx, {
      actor: { type: "guardian", id: guardian.id },
      action: "payment.checkout_opened",
      registrationId,
      metadata: { mode: adapter.mode, amountCents: event.feeCents },
    });
    return { checkoutUrl };
  });
}

export async function reportPayment(
  guardian: Guardian,
  registrationId: string,
  input: Record<string, unknown>,
): Promise<void> {
  const receipt = readString(input, "receipt");
  if (!RECEIPT_PATTERN.test(receipt)) {
    throw invalidFields({
      receipt: "Enter the code from your Flywire receipt (4 to 64 letters, numbers, or dashes).",
    });
  }
  await inTransaction(async (tx) => {
    const view = await loadRegistration(tx, {
      registrationId,
      guardianId: guardian.id,
      lock: true,
    });
    const isOpenPayment =
      view.payment.status === "pending" || view.payment.status === "reported";
    if (view.status === "cancelled" || (!isOpenPayment && view.status !== "payment_pending")) {
      throw conflict("payment_not_ready", "This registration isn’t ready for payment.");
    }
    if (isOpenPayment) {
      await tx`
        update payments set status = 'reported', reported_receipt = ${receipt},
          reported_at = now(), updated_at = now()
        where id = ${view.payment.id}`;
    } else {
      const event = await getEventById(tx, view.eventId);
      if (event.feeCents === null) {
        throw conflict("fee_unavailable", "The registration fee hasn’t been published yet.");
      }
      await tx`
        insert into payments (
          registration_id, mode, status, amount_cents, currency, reported_receipt, reported_at
        ) values (
          ${registrationId}, ${event.paymentMode}, 'reported', ${event.feeCents},
          ${event.currency}, ${receipt}, now()
        )`;
    }
    await reserveSeat(tx, { registrationId, eventId: view.eventId, isPermanent: true });
    await recordAudit(tx, {
      actor: { type: "guardian", id: guardian.id },
      action: "payment.reported",
      registrationId,
    });
    await refreshStatus(tx, registrationId, { type: "guardian", id: guardian.id });
  });
}

type PaymentEvidence = {
  transactionId: string;
  amountCents: number;
  paidOn: string;
  evidenceSource: string;
};

function parseEvidence(input: Record<string, unknown>): PaymentEvidence {
  const errors: FieldErrors = {};
  const transactionId = readString(input, "transactionId");
  const amountCents = parseMoneyToCents(readString(input, "amount"));
  const paidOn = parseIsoDate(readString(input, "paidOn"));
  const evidenceSource = readString(input, "evidenceSource");
  if (!RECEIPT_PATTERN.test(transactionId)) {
    errors.transactionId = "Enter the transaction ID from the official record.";
  }
  if (amountCents === null) errors.amount = "Enter the amount paid, like 25.00.";
  if (!paidOn || paidOn > toEventDate(new Date())) {
    errors.paidOn = "Enter the date the payment was made.";
  }
  if (!EVIDENCE_SOURCES.some((source) => source === evidenceSource)) {
    errors.evidenceSource = "Choose the record you checked.";
  }
  if (Object.keys(errors).length > 0 || amountCents === null || !paidOn) {
    throw invalidFields(errors);
  }
  return { transactionId, amountCents, paidOn, evidenceSource };
}

export async function verifyPayment(
  staff: StaffMember,
  registrationId: string,
  input: Record<string, unknown>,
): Promise<void> {
  const evidence = parseEvidence(input);
  try {
    const result = await inTransaction(async (tx) => {
      const view = await loadRegistration(tx, { registrationId, lock: true });
      const isOpen = view.payment.status === "pending" || view.payment.status === "reported";
      if (view.status === "cancelled" || !isOpen || view.payment.amountCents === null) {
        throw conflict("payment_not_open", "There’s no open payment to verify on this registration.");
      }
      if (evidence.amountCents !== view.payment.amountCents) {
        const expected = formatMoney(view.payment.amountCents, view.payment.currency ?? "USD");
        throw invalidFields({
          amount: `The expected amount is ${expected}. Resolve the difference before verifying.`,
        });
      }
      await tx`
        update payments set status = 'verified',
          provider_transaction_id = ${evidence.transactionId},
          provider_paid_on = ${evidence.paidOn}::text::date,
          evidence_source = ${evidence.evidenceSource},
          resolution_note = null,
          resolved_by = ${staff.id}, resolved_at = now(), updated_at = now()
        where id = ${view.payment.id}`;
      await reserveSeat(tx, { registrationId, eventId: view.eventId, isPermanent: true });
      await recordAudit(tx, {
        actor: { type: "staff", id: staff.id },
        action: "payment.verified",
        registrationId,
        metadata: {
          amountCents: evidence.amountCents,
          evidenceSource: evidence.evidenceSource,
        },
      });
      const { current } = await refreshStatus(tx, registrationId, { type: "staff", id: staff.id });
      return { view, isConfirmed: current === "confirmed" };
    });
    if (result.isConfirmed) await notifyConfirmed(result.view);
  } catch (error) {
    if (isUniqueViolation(error, "payments_provider_transaction")) {
      throw conflict(
        "transaction_already_used",
        "That transaction is already matched to another registration.",
      );
    }
    throw error;
  }
}

export async function notifyConfirmed({
  guardianEmail,
  reference,
}: {
  guardianEmail: string;
  reference: string;
}): Promise<void> {
  await sendRegistrationNotice("confirmed", { email: guardianEmail, reference });
}

export async function rejectReportedPayment(
  staff: StaffMember,
  registrationId: string,
  input: Record<string, unknown>,
): Promise<void> {
  const note = readString(input, "note").slice(0, MAX_NOTE_LENGTH);
  if (!note) throw invalidFields({ note: "Tell the guardian what to check." });

  const view = await inTransaction(async (tx) => {
    const current = await loadRegistration(tx, { registrationId, lock: true });
    if (current.payment.status !== "reported") {
      throw conflict("payment_not_reported", "This payment isn’t waiting for review.");
    }
    await tx`
      update payments set status = 'failed', resolution_note = ${note},
        resolved_by = ${staff.id}, resolved_at = now(), updated_at = now()
      where id = ${current.payment.id}`;
    await tx`
      update registrations set seat_expires_at = now() + make_interval(
        hours => (select seat_hold_hours from events where id = ${current.eventId}))
      where id = ${registrationId}`;
    await recordAudit(tx, {
      actor: { type: "staff", id: staff.id },
      action: "payment.not_found",
      registrationId,
    });
    await refreshStatus(tx, registrationId, { type: "staff", id: staff.id });
    return current;
  });
  await sendRegistrationNotice("payment_not_found", {
    email: view.guardianEmail,
    reference: view.reference,
  });
}
