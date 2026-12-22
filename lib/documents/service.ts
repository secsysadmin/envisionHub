import "server-only";
import { recordAudit } from "@/lib/audit";
import type { Guardian } from "@/lib/auth/guardian";
import { getConfig } from "@/lib/config";
import { getDatabase, inTransaction, type Queryable, type Transaction } from "@/lib/db";
import {
  buildPrefilledValues,
  type DocumentDefinition,
  getDocumentDefinition,
  getSourceFields,
  getSuggestedAnswers,
} from "@/lib/documents/definitions";
import {
  DOCUMENT_KINDS,
  DOCUMENT_LABELS,
  type DocumentKind,
  isDocumentComplete,
} from "@/lib/documents/kinds";
import { createCompletedPdf } from "@/lib/documents/pdf";
import {
  type DocumentAnswers,
  parseSubmission,
  readDraftAnswers,
  SIGNING_ATTESTATION,
  UPLOAD_ATTESTATION,
} from "@/lib/documents/submission";
import { assertSafePdf } from "@/lib/documents/upload";
import { AppError, conflict, invalidFields, notFound } from "@/lib/errors";
import { toEventDate } from "@/lib/format";
import { DETAIL_FIELDS, type RegistrationDetails } from "@/lib/registration/fields";
import { loadRegistration, refreshStatus } from "@/lib/registration/repository";
import { isPaymentSettledOrReported } from "@/lib/registration/status";
import { readPrivatePdf, savePrivatePdf } from "@/lib/storage";
import { sha256 } from "@/lib/tokens";
import type { RegistrationView } from "@/types/registration";

const COMPLETED_FOLDER = "completed-forms";
const DEMO_STAMP = "LOCAL DEMO COPY — NOT A VALID SIGNED FORM";

type TemplateRow = {
  id: string;
  kind: DocumentKind;
  definitionKey: string;
  versionLabel: string;
  source: "official" | "synthetic";
  isApproved: boolean;
  isElectronicSigningApproved: boolean;
  isUploadAllowed: boolean;
  storageKey: string;
  sha256: string;
};

export type DocumentTemplate = TemplateRow & {
  canSignInApp: boolean;
  canUpload: boolean;
};

export async function getTemplates(
  sql: Queryable,
  eventId: string,
): Promise<Record<DocumentKind, DocumentTemplate | null>> {
  const rows = await sql<TemplateRow[]>`
    select id, kind, definition_key, version_label, source, is_approved,
      is_electronic_signing_approved, is_upload_allowed, storage_key, sha256
    from document_templates where event_id = ${eventId} and is_active`;
  const { isDemo } = getConfig();
  const entries = DOCUMENT_KINDS.map((kind) => {
    const row = rows.find((candidate) => candidate.kind === kind);
    if (!row || (!isDemo && !row.isApproved)) return [kind, null] as const;
    const template: DocumentTemplate = {
      ...row,
      canSignInApp: isDemo || row.isElectronicSigningApproved,
      canUpload: row.isUploadAllowed,
    };
    return [kind, template] as const;
  });
  return Object.fromEntries(entries) as Record<DocumentKind, DocumentTemplate | null>;
}

async function requireTemplate(
  sql: Queryable,
  eventId: string,
  kind: DocumentKind,
): Promise<DocumentTemplate> {
  const template = (await getTemplates(sql, eventId))[kind];
  if (!template) {
    throw conflict("form_unavailable", "This form isn’t available yet. Your progress is saved.");
  }
  return template;
}

function createFingerprint(
  template: TemplateRow,
  details: RegistrationDetails,
): string {
  const placeholderDate = "2000-01-01";
  const values = buildPrefilledValues(details, placeholderDate);
  const definition = getDocumentDefinition(template.definitionKey, template.kind);
  const used = definition.fields.flatMap(
    (field) => (field.input === "prefilled" ? [[field.key, values[field.value]]] : []),
  );
  return sha256(JSON.stringify([template.id, used, getSuggestedAnswers(details, definition)]));
}

type DetailsChange = {
  view: Pick<RegistrationView, "id" | "eventId" | "details">;
  details: RegistrationDetails;
};

export async function supersedeOutdatedDocuments(
  tx: Transaction,
  { view, details }: DetailsChange,
): Promise<void> {
  const templates = await getTemplates(tx, view.eventId);
  const changedFields = DETAIL_FIELDS.filter((field) => view.details[field] !== details[field]);
  for (const kind of DOCUMENT_KINDS) {
    const template = templates[kind];
    const fingerprint = template ? createFingerprint(template, details) : "";
    await tx`
      update completed_forms set status = 'superseded', draft_values = '{}', updated_at = now()
      where registration_id = ${view.id} and kind = ${kind} and status <> 'superseded'
        and source_fingerprint is distinct from ${fingerprint}`;
    const sources = template ? getSourceFields(getDefinitionForTemplate(template)) : new Set();
    const formChanges = changedFields.filter((field) => sources.has(field));
    if (formChanges.length > 0) await recordResignReason(tx, { registrationId: view.id, kind, formChanges });
  }
}

type ResignReason = { registrationId: string; kind: DocumentKind; formChanges: string[] };

async function recordResignReason(
  tx: Transaction,
  { registrationId, kind, formChanges }: ResignReason,
): Promise<void> {
  await tx`
    update completed_forms set resign_fields = array(
      select distinct unnest(coalesce(resign_fields, '{}') || ${formChanges}::text[])
    )
    where id = (
      select id from completed_forms
      where registration_id = ${registrationId} and kind = ${kind}
        and status = 'superseded' and signed_at is not null
      order by updated_at desc limit 1
    )
      and not exists (
        select 1 from completed_forms
        where registration_id = ${registrationId} and kind = ${kind}
          and status not in ('superseded', 'in_progress')
      )`;
}

function assertDocumentEditable(view: RegistrationView, kind: DocumentKind): void {
  if (view.status === "cancelled") {
    throw conflict("registration_cancelled", "This registration was cancelled.");
  }
  if (!view.isDetailsComplete) {
    throw conflict("details_incomplete", "Finish the participant and guardian details first.");
  }
  const isComplete = isDocumentComplete(view.documents[kind].status);
  if (isComplete && isPaymentSettledOrReported(view.payment.status)) {
    throw conflict(
      "registration_locked",
      "Payment is already recorded or under review, so this form can’t be changed here.",
    );
  }
}

type DocumentRequest = {
  guardian: Guardian;
  registrationId: string;
  kind: DocumentKind;
};

export async function getDraftAnswers(
  registrationId: string,
): Promise<Partial<Record<DocumentKind, DocumentAnswers>>> {
  const rows = await getDatabase()<{ kind: DocumentKind; draftValues: DocumentAnswers }[]>`
    select kind, draft_values from completed_forms
    where registration_id = ${registrationId} and status = 'in_progress'`;
  return Object.fromEntries(rows.map(({ kind, draftValues }) => [kind, draftValues]));
}

export async function saveDocumentDraft(
  { guardian, registrationId, kind }: DocumentRequest,
  input: Record<string, unknown>,
): Promise<void> {
  await inTransaction(async (tx) => {
    const view = await loadRegistration(tx, {
      registrationId,
      guardianId: guardian.id,
      lock: true,
    });
    assertDocumentEditable(view, kind);
    if (!["incomplete", "in_progress"].includes(view.documents[kind].status)) {
      throw conflict("form_already_complete", "This form already has a completed copy. Complete it again to replace it.");
    }
    const template = await requireTemplate(tx, view.eventId, kind);
    const definition = getDocumentDefinition(template.definitionKey, kind);
    const answers = readDraftAnswers(input.answers, definition);
    await tx`
      insert into completed_forms (
        registration_id, template_id, kind, status, draft_values, source_fingerprint
      ) values (
        ${registrationId}, ${template.id}, ${kind}, 'in_progress', ${tx.json(answers)},
        ${createFingerprint(template, view.details)}
      )
      on conflict (registration_id, kind) where status <> 'superseded'
      do update set draft_values = excluded.draft_values,
        template_id = excluded.template_id,
        source_fingerprint = excluded.source_fingerprint, updated_at = now()`;
  });
}

type StoredDocument = {
  view: RegistrationView;
  template: DocumentTemplate;
  kind: DocumentKind;
  guardian: Guardian;
  bytes: Uint8Array;
  method: "in_app" | "upload";
  attestation: string;
  signedAt: Date;
};

async function storeCompletedDocument(
  tx: Transaction,
  { view, template, kind, guardian, bytes, method, attestation, signedAt }: StoredDocument,
): Promise<void> {
  const stored = await savePrivatePdf(`${COMPLETED_FOLDER}/${view.id}`, bytes);
  const names = getSignerNames(view.details);
  await tx`
    update completed_forms set status = 'superseded', draft_values = '{}', updated_at = now()
    where registration_id = ${view.id} and kind = ${kind} and status <> 'superseded'`;
  await tx`
    insert into completed_forms (
      registration_id, template_id, kind, status, method, source_fingerprint,
      guardian_signer_name, participant_signer_name, attestation, signed_at,
      storage_key, sha256, byte_size
    ) values (
      ${view.id}, ${template.id}, ${kind},
      ${method === "upload" ? "needs_review" : "submitted"}, ${method},
      ${createFingerprint(template, view.details)},
      ${names.guardian}, ${names.participant}, ${attestation}, ${signedAt},
      ${stored.storageKey}, ${stored.sha256}, ${stored.byteSize}
    )`;
  if (!isPaymentSettledOrReported(view.payment.status)) {
    await tx`update registrations set review_submitted_at = null where id = ${view.id}`;
  }
  await recordAudit(tx, {
    actor: { type: "guardian", id: guardian.id },
    action: "document.completed",
    registrationId: view.id,
    metadata: { kind, method, templateVersion: template.versionLabel, sha256: stored.sha256 },
  });
  await refreshStatus(tx, view.id, { type: "guardian", id: guardian.id });
}

export function getSignerNames(details: RegistrationDetails) {
  return {
    participant: `${details.participantFirstName} ${details.participantLastName}`,
    guardian: `${details.guardianFirstName} ${details.guardianLastName}`,
  };
}

export async function submitDocument(
  { guardian, registrationId, kind }: DocumentRequest,
  input: Record<string, unknown>,
): Promise<void> {
  await inTransaction(async (tx) => {
    const view = await loadRegistration(tx, {
      registrationId,
      guardianId: guardian.id,
      lock: true,
    });
    assertDocumentEditable(view, kind);
    const template = await requireTemplate(tx, view.eventId, kind);
    if (!template.canSignInApp) {
      throw conflict("signing_unavailable", "Signing on this site isn’t approved for this form yet.");
    }
    const definition = getDocumentDefinition(template.definitionKey, kind);
    const { submission, errors } = parseSubmission({
      input,
      definition,
      signerNames: getSignerNames(view.details),
    });
    if (Object.keys(errors).length > 0) throw invalidFields(errors);

    const signedAt = new Date();
    const bytes = await createCompletedPdf({
      templateBytes: await readPrivatePdf(template.storageKey, template.sha256),
      definition,
      details: view.details,
      submission,
      signedOn: toEventDate(signedAt),
      title: `${DOCUMENT_LABELS[kind]} ${view.reference}`,
      metadata: `Registration ${view.reference}; template ${template.versionLabel}; signed ${signedAt.toISOString()}`,
      stamp: getConfig().isDemo ? DEMO_STAMP : undefined,
    });
    await storeCompletedDocument(tx, {
      view, template, kind, guardian, bytes, method: "in_app",
      attestation: SIGNING_ATTESTATION, signedAt,
    });
  });
}

export async function uploadDocument(
  { guardian, registrationId, kind }: DocumentRequest,
  { bytes, isAttested }: { bytes: Uint8Array; isAttested: boolean },
): Promise<void> {
  if (!isAttested) {
    throw new AppError({
      status: 422,
      code: "attestation_required",
      message: "Confirm that the form is complete and signed before uploading.",
    });
  }
  await inTransaction(async (tx) => {
    const view = await loadRegistration(tx, {
      registrationId,
      guardianId: guardian.id,
      lock: true,
    });
    assertDocumentEditable(view, kind);
    const template = await requireTemplate(tx, view.eventId, kind);
    if (!template.canUpload) {
      throw conflict("upload_unavailable", "Uploading a signed copy isn’t available for this form.");
    }
    const { pageCount } = getDocumentDefinition(template.definitionKey, kind);
    await assertSafePdf(bytes, pageCount);
    await storeCompletedDocument(tx, {
      view, template, kind, guardian, bytes, method: "upload",
      attestation: UPLOAD_ATTESTATION, signedAt: new Date(),
    });
  });
}

export async function readTemplateForGuardian({
  guardian,
  registrationId,
  kind,
}: DocumentRequest): Promise<Uint8Array> {
  const sql = getDatabase();
  const view = await loadRegistration(sql, { registrationId, guardianId: guardian.id });
  const template = await requireTemplate(sql, view.eventId, kind);
  return readPrivatePdf(template.storageKey, template.sha256);
}

export async function readCompletedDocument(
  sql: Queryable,
  registrationId: string,
  kind: DocumentKind,
): Promise<Uint8Array> {
  const [form] = await sql<{ storageKey: string; sha256: string }[]>`
    select storage_key, sha256 from completed_forms
    where registration_id = ${registrationId} and kind = ${kind}
      and status not in ('in_progress', 'superseded')`;
  if (!form) throw notFound();
  return readPrivatePdf(form.storageKey, form.sha256);
}

export function getDefinitionForTemplate(template: DocumentTemplate): DocumentDefinition {
  return getDocumentDefinition(template.definitionKey, template.kind);
}
