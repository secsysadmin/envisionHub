import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import type { Guardian } from "@/lib/auth/guardian";
import type { StaffMember } from "@/lib/auth/staff";
import { getDatabase } from "@/lib/db";
import { CURRENT_DEFINITION_KEY, getDocumentDefinition } from "@/lib/documents/definitions";
import { DOCUMENT_KINDS } from "@/lib/documents/kinds";
import { getDraftAnswers, saveDocumentDraft, submitDocument, uploadDocument } from "@/lib/documents/service";
import { AppError } from "@/lib/errors";
import { rejectReportedPayment, reportPayment, startPayment, verifyPayment } from "@/lib/payments/service";
import {
  cancelRegistration,
  createRegistration,
  getGuardianRegistration,
  saveDetails,
  submitReview,
} from "@/lib/registration/service";
import { savePrivatePdf } from "@/lib/storage";
import { exportRegistrations, listRegistrations, parseListFilters, reviewDocument } from "@/lib/staff/service";
import { createSyntheticTemplate } from "../scripts/synthetic-templates";
import { SAMPLE_DETAILS, SAMPLE_SUBMISSION } from "./fixtures";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const isTestDatabase = testDatabaseUrl?.endsWith("_test") ?? false;
const EVIDENCE = { amount: "25.00", paidOn: "2026-01-02", evidenceSource: "SOFC transaction record" };

function hasCode(code: string) {
  return (error: unknown) => error instanceof AppError && error.code === code;
}

describe("registration workflow", { skip: !isTestDatabase && "Set TEST_DATABASE_URL to a migrated *_test database" }, () => {
  let storageDirectory: string;
  let eventId: string;
  let staff: StaffMember;

  before(async () => {
    storageDirectory = await mkdtemp(path.join(tmpdir(), "envision-test-"));
    process.env.DATABASE_URL = testDatabaseUrl;
    process.env.APP_ORIGIN = "http://localhost:3000";
    process.env.ENVISION_DEMO_MODE = "true";
    process.env.PRIVATE_STORAGE_DIR = storageDirectory;
  });

  after(async () => {
    await getDatabase().end();
    await rm(storageDirectory, { recursive: true });
  });

  beforeEach(async () => {
    const sql = getDatabase();
    await sql`truncate events, guardians, participants, registrations, registration_answers, document_templates,
      completed_forms, staff_members, payments, sessions, audit_events, demo_outbox`;
    const [event] = await sql<{ id: string }[]>`
      insert into events (slug, name, is_current, is_synthetic, registration_enabled, fee_cents, seat_hold_hours)
      values ('test', 'Test', true, true, true, 2500, 48) returning id`;
    eventId = event.id;
    [staff] = await sql<StaffMember[]>`
      insert into staff_members (email, display_name, role)
      values ('c@staff.example.org', 'Coordinator', 'coordinator') returning id, display_name, role`;
    for (const kind of DOCUMENT_KINDS) {
      const bytes = await createSyntheticTemplate(kind, getDocumentDefinition(CURRENT_DEFINITION_KEY, kind));
      const stored = await savePrivatePdf("templates", bytes);
      await sql`
        insert into document_templates (event_id, kind, definition_key, version_label, source,
          is_upload_allowed, storage_key, sha256)
        values (${eventId}, ${kind}, ${CURRENT_DEFINITION_KEY}, 'test', 'synthetic', true,
          ${stored.storageKey}, ${stored.sha256})`;
    }
  });

  async function createGuardian(email: string): Promise<Guardian> {
    const [guardian] = await getDatabase()<Guardian[]>`
      insert into guardians (email, email_verified_at) values (${email}, now()) returning id, email`;
    return guardian;
  }

  const submissionInput = { ...SAMPLE_SUBMISSION, isAttested: true };

  async function completeForms(guardian: Guardian, registrationId: string) {
    for (const kind of DOCUMENT_KINDS) {
      await submitDocument({ guardian, registrationId, kind }, submissionInput);
    }
  }

  async function prepareForReview(email: string) {
    const guardian = await createGuardian(email);
    const registrationId = await createRegistration(guardian);
    await saveDetails({ guardian, registrationId, input: SAMPLE_DETAILS, isDraft: false });
    await completeForms(guardian, registrationId);
    return { guardian, registrationId };
  }

  async function prepareReportedPayment(email: string) {
    const prepared = await prepareForReview(email);
    await submitReview(prepared.guardian, prepared.registrationId);
    await startPayment(prepared.guardian, prepared.registrationId);
    await reportPayment(prepared.guardian, prepared.registrationId, { receipt: "DEMO-1234" });
    return prepared;
  }

  it("confirms only after staff verify matching evidence", async () => {
    const { guardian, registrationId } = await prepareReportedPayment("a@example.org");
    const readStatus = async () => (await getGuardianRegistration(guardian, registrationId)).status;
    assert.equal(await readStatus(), "payment_under_review");

    await assert.rejects(
      verifyPayment(staff, registrationId, { ...EVIDENCE, amount: "20.00", transactionId: "TX-1000" }),
      hasCode("invalid_fields"),
    );
    assert.equal(await readStatus(), "payment_under_review");
    await verifyPayment(staff, registrationId, { ...EVIDENCE, transactionId: "TX-1000" });
    assert.equal(await readStatus(), "confirmed");
    await assert.rejects(
      verifyPayment(staff, registrationId, { ...EVIDENCE, transactionId: "TX-1001" }),
      hasCode("payment_not_open"),
    );
  });

  it("refuses to use one transaction for two registrations", async () => {
    const first = await prepareReportedPayment("a@example.org");
    const second = await prepareReportedPayment("b@example.org");
    await verifyPayment(staff, first.registrationId, { ...EVIDENCE, transactionId: "TX-1000" });
    await assert.rejects(
      verifyPayment(staff, second.registrationId, { ...EVIDENCE, transactionId: "tx-1000" }),
      hasCode("transaction_already_used"),
    );
  });

  it("lets a guardian retry after a payment can’t be matched", async () => {
    const { guardian, registrationId } = await prepareReportedPayment("a@example.org");
    await rejectReportedPayment(staff, registrationId, { note: "No match" });
    assert.equal((await getGuardianRegistration(guardian, registrationId)).status, "payment_pending");
    await startPayment(guardian, registrationId);
    await reportPayment(guardian, registrationId, { receipt: "DEMO-5678" });
    assert.equal((await getGuardianRegistration(guardian, registrationId)).status, "payment_under_review");
  });

  it("never oversells the last seat under concurrent submissions", async () => {
    await getDatabase()`update events set capacity = 2`;
    const prepared = [];
    for (const index of [1, 2, 3, 4, 5]) prepared.push(await prepareForReview(`g${index}@example.org`));
    const results = await Promise.allSettled(
      prepared.map(({ guardian, registrationId }) => submitReview(guardian, registrationId)),
    );
    const failures = results.filter((result) => result.status === "rejected");
    assert.equal(results.length - failures.length, 2);
    assert.ok(failures.every((failure) => hasCode("event_full")(failure.reason)));
  });

  it("releases expired and cancelled seats", async () => {
    await getDatabase()`update events set capacity = 1`;
    const first = await prepareForReview("a@example.org");
    const second = await prepareForReview("b@example.org");
    await submitReview(first.guardian, first.registrationId);
    await assert.rejects(submitReview(second.guardian, second.registrationId), hasCode("event_full"));
    await getDatabase()`
      update registrations set seat_expires_at = now() - interval '1 minute' where id = ${first.registrationId}`;
    await submitReview(second.guardian, second.registrationId);
    await assert.rejects(startPayment(first.guardian, first.registrationId), hasCode("event_full"));
    await cancelRegistration({
      registrationId: second.registrationId, reason: "guardian_request",
      actor: { type: "guardian", id: second.guardian.id }, guardianId: second.guardian.id,
    });
    await startPayment(first.guardian, first.registrationId);
  });

  it("keeps a paid registration under review when no seat is left", async () => {
    await getDatabase()`update events set capacity = 1`;
    const first = await prepareForReview("a@example.org");
    const second = await prepareForReview("b@example.org");
    await submitReview(first.guardian, first.registrationId);
    await startPayment(first.guardian, first.registrationId);
    await getDatabase()`
      update registrations set seat_expires_at = now() - interval '1 minute' where id = ${first.registrationId}`;
    await submitReview(second.guardian, second.registrationId);
    await reportPayment(first.guardian, first.registrationId, { receipt: "DEMO-1234" });
    await verifyPayment(staff, first.registrationId, { ...EVIDENCE, transactionId: "TX-1000" });
    const view = await getGuardianRegistration(first.guardian, first.registrationId);
    assert.equal(view.status, "payment_under_review");
    assert.equal(view.payment.status, "verified");
  });

  it("blocks duplicate participants for one guardian, including concurrent saves", async () => {
    const guardian = await createGuardian("a@example.org");
    const first = await createRegistration(guardian);
    await saveDetails({ guardian, registrationId: first, input: { participantFirstName: "Draft" }, isDraft: true });
    const second = await createRegistration(guardian);
    assert.notEqual(first, second);
    const results = await Promise.allSettled(
      [first, second].map((registrationId) =>
        saveDetails({ guardian, registrationId, input: SAMPLE_DETAILS, isDraft: false }),
      ),
    );
    const failures = results.filter((result) => result.status === "rejected");
    assert.equal(failures.length, 1);
    assert.ok(hasCode("duplicate_registration")(failures[0].reason));
  });

  it("hides registrations from other guardians", async () => {
    const { registrationId } = await prepareForReview("a@example.org");
    const other = await createGuardian("b@example.org");
    const kind = "talent_release" as const;
    await assert.rejects(getGuardianRegistration(other, registrationId), hasCode("not_found"));
    await assert.rejects(submitReview(other, registrationId), hasCode("not_found"));
    await assert.rejects(startPayment(other, registrationId), hasCode("not_found"));
    await assert.rejects(
      submitDocument({ guardian: other, registrationId, kind }, submissionInput),
      hasCode("not_found"),
    );
    await assert.rejects(getGuardianRegistration(other, "not-a-uuid"), hasCode("not_found"));
  });

  it("requires re-signing only the forms that contain edited details", async () => {
    const { guardian, registrationId } = await prepareForReview("a@example.org");
    await submitReview(guardian, registrationId);
    const input = { ...SAMPLE_DETAILS, participantPhone: "979-555-0199" };
    await saveDetails({ guardian, registrationId, input, isDraft: false });
    const view = await getGuardianRegistration(guardian, registrationId);
    assert.equal(view.status, "forms_pending");
    assert.equal(view.documents.talent_release.status, "incomplete");
    assert.deepEqual(view.documents.talent_release.resignFields, ["participantPhone"]);
    assert.equal(view.documents.liability_waiver.status, "submitted");
    assert.equal(view.documents.liability_waiver.resignFields, null);
    assert.equal(view.isReviewSubmitted, false);
  });

  it("explains every change that requires re-signing until the form is signed again", async () => {
    const { guardian, registrationId } = await prepareForReview("a@example.org");
    const firstChange = { ...SAMPLE_DETAILS, participantPhone: "979-555-0199" };
    await saveDetails({ guardian, registrationId, input: firstChange, isDraft: false });
    const secondChange = { ...firstChange, participantEmail: "avery.new@example.org", shirtSize: "Adult S" };
    await saveDetails({ guardian, registrationId, input: secondChange, isDraft: false });
    const read = async () => (await getGuardianRegistration(guardian, registrationId)).documents;
    assert.deepEqual((await read()).talent_release.resignFields, ["participantEmail", "participantPhone"]);
    assert.equal((await read()).behavior_agreement.resignFields, null);

    await submitDocument({ guardian, registrationId, kind: "talent_release" }, submissionInput);
    assert.equal((await read()).talent_release.resignFields, null);
  });

  it("doesn’t ask for a signature again when only an unsigned draft is outdated", async () => {
    const guardian = await createGuardian("a@example.org");
    const registrationId = await createRegistration(guardian);
    await saveDetails({ guardian, registrationId, input: SAMPLE_DETAILS, isDraft: false });
    await saveDocumentDraft(
      { guardian, registrationId, kind: "behavior_agreement" }, { answers: SAMPLE_SUBMISSION.answers },
    );
    await saveDetails({ guardian, registrationId, input: { ...SAMPLE_DETAILS, foodAllergies: "N/A" }, isDraft: false });
    const { documents } = await getGuardianRegistration(guardian, registrationId);
    assert.equal(documents.behavior_agreement.resignFields, null);
  });

  it("stores registration answers and clears ones that stop applying", async () => {
    const { guardian, registrationId } = await prepareForReview("a@example.org");
    assert.deepEqual((await getGuardianRegistration(guardian, registrationId)).details, SAMPLE_DETAILS);
    const input = { ...SAMPLE_DETAILS, needsMedication: "No" };
    await saveDetails({ guardian, registrationId, input, isDraft: false });
    const { details, documents } = await getGuardianRegistration(guardian, registrationId);
    assert.equal(details.medicationType, "");
    assert.equal(details.medicationAcknowledgement, "");
    assert.equal(documents.behavior_agreement.status, "submitted");
  });

  it("requires a new Behavioral Agreement when allergy answers change", async () => {
    const { guardian, registrationId } = await prepareForReview("a@example.org");
    const input = { ...SAMPLE_DETAILS, foodAllergies: "Peanuts and eggs" };
    await saveDetails({ guardian, registrationId, input, isDraft: false });
    const { documents } = await getGuardianRegistration(guardian, registrationId);
    assert.equal(documents.behavior_agreement.status, "incomplete");
    assert.deepEqual(documents.behavior_agreement.resignFields, ["foodAllergies"]);
    assert.equal(documents.liability_waiver.status, "submitted");
  });

  it("drops an unfinished draft whose allergy answers are out of date", async () => {
    const guardian = await createGuardian("a@example.org");
    const registrationId = await createRegistration(guardian);
    await saveDetails({ guardian, registrationId, input: SAMPLE_DETAILS, isDraft: false });
    await saveDocumentDraft(
      { guardian, registrationId, kind: "behavior_agreement" }, { answers: SAMPLE_SUBMISSION.answers },
    );
    await saveDetails({ guardian, registrationId, input: { ...SAMPLE_DETAILS, shirtSize: "Adult S" }, isDraft: false });
    assert.ok((await getDraftAnswers(registrationId)).behavior_agreement);
    await saveDetails({ guardian, registrationId, input: { ...SAMPLE_DETAILS, foodAllergies: "N/A" }, isDraft: false });
    assert.equal((await getDraftAnswers(registrationId)).behavior_agreement, undefined);
  });

  it("accepts a receipt code without a checkout, but only when payment is due", async () => {
    const { guardian, registrationId } = await prepareForReview("a@example.org");
    await assert.rejects(
      reportPayment(guardian, registrationId, { receipt: "DEMO-1234" }), hasCode("payment_not_ready"),
    );
    await submitReview(guardian, registrationId);
    await reportPayment(guardian, registrationId, { receipt: "DEMO-1234" });
    let view = await getGuardianRegistration(guardian, registrationId);
    assert.equal(view.status, "payment_under_review");
    assert.equal(view.payment.amountCents, 2500);
    await rejectReportedPayment(staff, registrationId, { note: "No match" });
    await reportPayment(guardian, registrationId, { receipt: "DEMO-5678" });
    await verifyPayment(staff, registrationId, { ...EVIDENCE, transactionId: "TX-1000" });
    view = await getGuardianRegistration(guardian, registrationId);
    assert.equal(view.status, "confirmed");
  });

  it("locks details once payment is reported", async () => {
    const { guardian, registrationId } = await prepareReportedPayment("a@example.org");
    await assert.rejects(
      saveDetails({ guardian, registrationId, input: SAMPLE_DETAILS, isDraft: false }),
      hasCode("registration_locked"),
    );
    await assert.rejects(
      submitDocument({ guardian, registrationId, kind: "talent_release" }, submissionInput),
      hasCode("registration_locked"),
    );
  });

  it("lets unfinished forms be completed after a payment is reported", async () => {
    const { guardian, registrationId } = await prepareForReview("a@example.org");
    await submitReview(guardian, registrationId);
    await startPayment(guardian, registrationId);
    const input = { ...SAMPLE_DETAILS, participantPhone: "979-555-0199" };
    await saveDetails({ guardian, registrationId, input, isDraft: false });
    await reportPayment(guardian, registrationId, { receipt: "DEMO-1234" });
    await submitDocument({ guardian, registrationId, kind: "talent_release" }, submissionInput);
    await submitReview(guardian, registrationId);
    const { status } = await getGuardianRegistration(guardian, registrationId);
    assert.equal(status, "payment_under_review");
  });

  it("discards draft health answers once a form is completed", async () => {
    const guardian = await createGuardian("a@example.org");
    const registrationId = await createRegistration(guardian);
    await saveDetails({ guardian, registrationId, input: SAMPLE_DETAILS, isDraft: false });
    const request = { guardian, registrationId, kind: "behavior_agreement" as const };
    await saveDocumentDraft(request, { answers: SAMPLE_SUBMISSION.answers });
    assert.equal((await getDraftAnswers(registrationId)).behavior_agreement?.foodAllergies, "Peanuts");
    await submitDocument(request, submissionInput);
    const [{ retained }] = await getDatabase()<{ retained: number }[]>`
      select count(*)::int as retained from completed_forms where draft_values <> '{}'`;
    assert.equal(retained, 0);
  });

  it("holds confirmation until staff accept an uploaded form", async () => {
    const { guardian, registrationId } = await prepareForReview("a@example.org");
    const definition = getDocumentDefinition(CURRENT_DEFINITION_KEY, "talent_release");
    const bytes = await createSyntheticTemplate("Signed", definition);
    const kind = "talent_release" as const;
    await uploadDocument({ guardian, registrationId, kind }, { bytes, isAttested: true });
    await submitReview(guardian, registrationId);
    await startPayment(guardian, registrationId);
    await reportPayment(guardian, registrationId, { receipt: "DEMO-1234" });
    await verifyPayment(staff, registrationId, { ...EVIDENCE, transactionId: "TX-1000" });
    assert.equal((await getGuardianRegistration(guardian, registrationId)).status, "payment_under_review");

    await reviewDocument(staff, { registrationId, kind }, { decision: "reject", note: "Missing a signature" });
    assert.equal((await getGuardianRegistration(guardian, registrationId)).status, "forms_pending");
    await submitDocument({ guardian, registrationId, kind }, submissionInput);
    assert.equal((await getGuardianRegistration(guardian, registrationId)).status, "confirmed");
  });

  it("confirms a free event without a payment", async () => {
    await getDatabase()`update events set fee_cents = 0`;
    const { guardian, registrationId } = await prepareForReview("a@example.org");
    await submitReview(guardian, registrationId);
    const view = await getGuardianRegistration(guardian, registrationId);
    assert.equal(view.status, "confirmed");
    assert.equal(view.payment.status, "not_required");
  });

  it("searches literally and excludes sensitive answers from exports", async () => {
    await prepareForReview("a@example.org");
    const search = async (value: string) =>
      (await listRegistrations(parseListFilters({ search: value }))).total;
    assert.equal(await search("avery"), 1);
    assert.equal(await search("%"), 0);
    const { rows } = await listRegistrations(parseListFilters({}));
    assert.deepEqual(rows[0].documentStatuses, {
      liability_waiver: "submitted", talent_release: "submitted", behavior_agreement: "submitted",
    });
    const csv = await exportRegistrations(staff, parseListFilters({}));
    assert.match(csv, /Completed,Completed,Completed/);
    assert.match(csv, /Avery Sample/);
    assert.match(csv, /Microschool/);
    assert.doesNotMatch(csv, /Peanuts|Asthma|2016-03-14/);
    const eventDayCsv = await exportRegistrations(staff, parseListFilters({}), "event_day");
    assert.match(eventDayCsv, /Riley Sample,979-555-0102,Vegetarian,Eats eggs and dairy,Peanuts/);
  });
});
