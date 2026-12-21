import "server-only";
import { type Actor, recordAudit } from "@/lib/audit";
import type { Guardian } from "@/lib/auth/guardian";
import { getDatabase, inTransaction, isUniqueViolation, type Transaction } from "@/lib/db";
import { supersedeOutdatedDocuments } from "@/lib/documents/service";
import { DOCUMENT_KINDS, isDocumentComplete } from "@/lib/documents/kinds";
import { conflict, invalidFields } from "@/lib/errors";
import { assertRegistrationOpen, getCurrentEvent, getEventById } from "@/lib/event";
import { toEventDate } from "@/lib/format";
import {
  ANSWER_FIELDS,
  createDuplicateKey,
  readDetails,
  type RegistrationDetails,
  validateDetailFormats,
  validateDetails,
} from "@/lib/registration/fields";
import {
  loadRegistration,
  refreshStatus,
  reserveSeat,
} from "@/lib/registration/repository";
import {
  isPaymentSettledOrReported,
  type RegistrationStatus,
} from "@/lib/registration/status";
import { createReference } from "@/lib/tokens";
import type { RegistrationView } from "@/types/registration";

const MAX_ACTIVE_REGISTRATIONS = 20;

export const CANCELLATION_REASONS = [
  { value: "guardian_request", label: "Requested by the guardian" },
  { value: "duplicate", label: "Duplicate registration" },
  { value: "ineligible", label: "Not eligible" },
  { value: "other", label: "Other" },
] as const;

export type RegistrationListItem = {
  id: string;
  reference: string;
  status: RegistrationStatus;
  participantName: string;
  updatedAt: Date;
};

export function asGuardianActor(guardian: Guardian): Actor {
  return { type: "guardian", id: guardian.id };
}

export async function listGuardianRegistrations(
  guardian: Guardian,
): Promise<RegistrationListItem[]> {
  return getDatabase()<RegistrationListItem[]>`
    select r.id, r.reference, r.status, r.updated_at,
      concat_ws(' ', p.first_name, p.last_name) as participant_name
    from registrations r join participants p on p.id = r.participant_id
    where r.guardian_id = ${guardian.id}
    order by r.cancelled_at is not null, r.created_at desc`;
}

export async function getGuardianRegistration(
  guardian: Guardian,
  registrationId: string,
): Promise<RegistrationView> {
  return loadRegistration(getDatabase(), { registrationId, guardianId: guardian.id });
}

export async function createRegistration(guardian: Guardian): Promise<string> {
  const event = await getCurrentEvent();
  await assertRegistrationOpen(event);
  if (!event) throw conflict("registration_closed", "Registration isn’t open.");

  return inTransaction(async (tx) => {
    await tx`select id from guardians where id = ${guardian.id} for update`;
    const [blank] = await tx<{ id: string }[]>`
      select r.id from registrations r join participants p on p.id = r.participant_id
      where r.guardian_id = ${guardian.id} and r.event_id = ${event.id}
        and r.status = 'draft' and p.first_name is null and p.last_name is null
      limit 1`;
    if (blank) return blank.id;

    const [{ active }] = await tx<{ active: number }[]>`
      select count(*)::int as active from registrations
      where guardian_id = ${guardian.id} and status <> 'cancelled'`;
    if (active >= MAX_ACTIVE_REGISTRATIONS) {
      throw conflict(
        "too_many_registrations",
        "You’ve reached the limit for one email address. Contact the EnVision team to add more participants.",
      );
    }
    const [participant] = await tx<{ id: string }[]>`
      insert into participants default values returning id`;
    const [registration] = await tx<{ id: string }[]>`
      insert into registrations (
        event_id, guardian_id, participant_id, reference,
        guardian_first_name, guardian_last_name, guardian_relationship,
        guardian_phone, guardian_address
      )
      select ${event.id}, ${guardian.id}, ${participant.id}, ${createReference()},
        previous.guardian_first_name, previous.guardian_last_name,
        previous.guardian_relationship, previous.guardian_phone, previous.guardian_address
      from (select 1) as single
      left join lateral (
        select * from registrations where guardian_id = ${guardian.id}
        order by created_at desc limit 1
      ) as previous on true
      returning id`;
    await recordAudit(tx, {
      actor: asGuardianActor(guardian),
      action: "registration.created",
      registrationId: registration.id,
    });
    return registration.id;
  });
}

type SaveDetailsInput = {
  guardian: Guardian;
  registrationId: string;
  input: unknown;
  isDraft: boolean;
};

export async function saveDetails({
  guardian,
  registrationId,
  input,
  isDraft,
}: SaveDetailsInput): Promise<void> {
  const details = readDetails(input);
  try {
    await inTransaction(async (tx) => {
      const view = await loadRegistration(tx, {
        registrationId,
        guardianId: guardian.id,
        lock: true,
      });
      assertEditable(view);
      if (isDraft && view.isDetailsComplete) {
        throw conflict(
          "details_complete",
          "These details are already complete. Continue to save your changes.",
        );
      }
      const event = await getEventById(tx, view.eventId);
      const today = toEventDate(new Date());
      const errors = isDraft
        ? validateDetailFormats(details)
        : validateDetails(details, {
            minAge: event.minAge,
            maxAge: event.maxAge,
            asOf: event.startsAt ? toEventDate(event.startsAt) : today,
            today,
          });
      if (Object.keys(errors).length > 0) throw invalidFields(errors);

      await storeDetails(tx, { view, details, isDraft });
      if (!isDraft) await supersedeOutdatedDocuments(tx, { ...view, details });
      await refreshStatus(tx, registrationId, asGuardianActor(guardian));
      await recordAudit(tx, {
        actor: asGuardianActor(guardian),
        action: isDraft ? "registration.draft_saved" : "registration.details_completed",
        registrationId,
      });
    });
  } catch (error) {
    if (isUniqueViolation(error, "registrations_no_duplicates")) {
      throw conflict(
        "duplicate_registration",
        "You already have a registration for this participant. Open it from your registrations instead of starting another.",
      );
    }
    throw error;
  }
}

type StoreDetailsInput = {
  view: RegistrationView;
  details: RegistrationDetails;
  isDraft: boolean;
};

async function storeDetails(
  tx: Transaction,
  { view, details, isDraft }: StoreDetailsInput,
): Promise<void> {
  const optional = (value: string) => value || null;
  await tx`
    update participants set
      first_name = ${optional(details.participantFirstName)},
      last_name = ${optional(details.participantLastName)},
      date_of_birth = ${optional(details.participantDateOfBirth)}::text::date,
      email = ${optional(details.participantEmail)},
      phone = ${optional(details.participantPhone)},
      expected_graduation = ${optional(details.participantExpectedGraduation)},
      address = ${optional(details.participantAddress)},
      updated_at = now()
    where id = (select participant_id from registrations where id = ${view.id})`;
  await tx`
    update registrations set
      guardian_first_name = ${optional(details.guardianFirstName)},
      guardian_last_name = ${optional(details.guardianLastName)},
      guardian_relationship = ${optional(details.guardianRelationship)},
      guardian_phone = ${optional(details.guardianPhone)},
      guardian_address = ${optional(details.guardianAddress)},
      duplicate_key = ${isDraft ? null : createDuplicateKey(details)},
      details_completed_at = ${isDraft ? null : new Date()},
      review_submitted_at = null
    where id = ${view.id}`;
  const answers = {
    ...Object.fromEntries(ANSWER_FIELDS.map((field) => [field, optional(details[field])])),
    updatedAt: new Date(),
  };
  await tx`
    insert into registration_answers ${tx({ registrationId: view.id, ...answers })}
    on conflict (registration_id) do update set ${tx(answers)}`;
}

export function assertEditable(view: RegistrationView): void {
  if (view.status === "cancelled") {
    throw conflict("registration_cancelled", "This registration was cancelled.");
  }
  if (view.status === "confirmed" || isPaymentSettledOrReported(view.payment.status)) {
    throw conflict(
      "registration_locked",
      "Payment is already recorded or under review, so these details can’t be changed here. Contact the EnVision team for help.",
    );
  }
}

export async function submitReview(
  guardian: Guardian,
  registrationId: string,
): Promise<void> {
  const { eventId } = await getGuardianRegistration(guardian, registrationId);
  await assertRegistrationOpen(await getEventById(getDatabase(), eventId));
  await inTransaction(async (tx) => {
    const view = await loadRegistration(tx, {
      registrationId,
      guardianId: guardian.id,
      lock: true,
    });
    if (view.isReviewSubmitted) return;
    if (view.status === "cancelled") {
      throw conflict("registration_cancelled", "This registration was cancelled.");
    }
    const areFormsComplete = DOCUMENT_KINDS.every((kind) =>
      isDocumentComplete(view.documents[kind].status),
    );
    if (!view.isDetailsComplete || !areFormsComplete) {
      throw conflict(
        "registration_incomplete",
        "Finish the participant details and all three forms before submitting.",
      );
    }
    const event = await getEventById(tx, view.eventId);
    if (event.feeCents === null) {
      throw conflict("fee_unavailable", "The registration fee hasn’t been published yet. Your progress is saved.");
    }
    const isFree = event.feeCents === 0;
    const isSeatReserved = await reserveSeat(tx, {
      registrationId,
      eventId: view.eventId,
      isPermanent: isFree,
    });
    if (!isSeatReserved) throw eventFull();
    await tx`
      update registrations set review_submitted_at = now() where id = ${registrationId}`;
    if (isFree && !isPaymentSettledOrReported(view.payment.status)) {
      await tx`
        update payments set status = 'cancelled', updated_at = now()
        where registration_id = ${registrationId} and status = 'pending'`;
      await tx`
        insert into payments (registration_id, mode, status, amount_cents, currency)
        values (${registrationId}, 'not_required', 'not_required', 0, ${event.currency})`;
    }
    await recordAudit(tx, {
      actor: asGuardianActor(guardian),
      action: "registration.review_submitted",
      registrationId,
    });
    await refreshStatus(tx, registrationId, asGuardianActor(guardian));
  });
}

export function eventFull() {
  return conflict(
    "event_full",
    "All places are currently taken. Your information is saved; check back in case a place opens up.",
  );
}

type CancelInput = {
  registrationId: string;
  actor: Actor;
  guardianId?: string;
  reason: string;
};

export async function cancelRegistration({
  registrationId,
  actor,
  guardianId,
  reason,
}: CancelInput): Promise<void> {
  await inTransaction(async (tx) => {
    const view = await loadRegistration(tx, { registrationId, guardianId, lock: true });
    if (actor.type === "guardian") assertEditable(view);
    else if (view.status === "cancelled") {
      throw conflict("registration_cancelled", "This registration is already cancelled.");
    }
    await tx`update registrations set cancelled_at = now() where id = ${registrationId}`;
    await tx`
      update payments set status = 'cancelled', updated_at = now()
      where registration_id = ${registrationId} and status = 'pending'`;
    await tx`
      update completed_forms set status = 'superseded', draft_values = '{}', updated_at = now()
      where registration_id = ${registrationId} and status = 'in_progress'`;
    await recordAudit(tx, {
      actor,
      action: "registration.cancelled",
      registrationId,
      metadata: { reason },
    });
    await refreshStatus(tx, registrationId, actor);
  });
}

