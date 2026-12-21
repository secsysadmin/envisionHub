import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PDFDocument, PDFName, PDFString } from "pdf-lib";
import {
  CURRENT_DEFINITION_KEY,
  getDocumentDefinition,
  getSuggestedAnswers,
  PAGE_HEIGHT,
  PAGE_WIDTH,
} from "@/lib/documents/definitions";
import { DOCUMENT_KINDS } from "@/lib/documents/kinds";
import { createCompletedPdf } from "@/lib/documents/pdf";
import { parseSubmission } from "@/lib/documents/submission";
import { assertSafePdf } from "@/lib/documents/upload";
import { AppError } from "@/lib/errors";
import { createSyntheticTemplate } from "../scripts/synthetic-templates";
import { SAMPLE_DETAILS, SAMPLE_SUBMISSION } from "./fixtures";

const SIGNER_NAMES = { participant: "Avery Sample", guardian: "Jordan Sample" };
const behavior = getDocumentDefinition(CURRENT_DEFINITION_KEY, "behavior_agreement");

async function completeSample(details = SAMPLE_DETAILS) {
  return createCompletedPdf({
    templateBytes: await createSyntheticTemplate("Form", behavior),
    definition: behavior,
    details,
    submission: SAMPLE_SUBMISSION,
    signedOn: "2027-01-05",
    title: "Form",
    metadata: "Registration EV-TEST",
  });
}

describe("document definitions", () => {
  it("keeps every field on its page with a unique key", () => {
    for (const kind of DOCUMENT_KINDS) {
      const { fields, pageCount } = getDocumentDefinition(CURRENT_DEFINITION_KEY, kind);
      assert.equal(new Set(fields.map(({ key }) => key)).size, fields.length);
      for (const { page, rect } of fields) {
        assert.ok(page < pageCount);
        assert.ok(rect.x + rect.width <= PAGE_WIDTH && rect.y + rect.height <= PAGE_HEIGHT);
      }
    }
  });
});

describe("suggested answers", () => {
  const suggest = (changes: Partial<typeof SAMPLE_DETAILS>) =>
    getSuggestedAnswers({ ...SAMPLE_DETAILS, ...changes }, behavior);

  it("carries over allergy answers without guessing about medication", () => {
    assert.deepEqual(suggest({ foodAllergies: "Peanuts", otherAllergies: "Latex" }), {
      hasFoodAllergies: "Yes", foodAllergies: "Peanuts",
    });
    assert.deepEqual(suggest({ foodAllergies: "None", otherAllergies: "N/A" }), {
      hasFoodAllergies: "No", foodAllergies: "", hasMedicationAllergies: "No",
    });
  });

  it("suggests nothing for forms without those questions", () => {
    const waiver = getDocumentDefinition(CURRENT_DEFINITION_KEY, "liability_waiver");
    assert.deepEqual(getSuggestedAnswers(SAMPLE_DETAILS, waiver), {});
  });
});

describe("document submission", () => {
  const input = { answers: SAMPLE_SUBMISSION.answers, signatures: SAMPLE_SUBMISSION.signatures, isAttested: true };
  const parse = (value: Record<string, unknown>) =>
    parseSubmission({ input: value, definition: behavior, signerNames: SIGNER_NAMES }).errors;

  it("accepts a complete submission", () => {
    assert.deepEqual(parse(input), {});
  });

  it("requires both signatures, attestation, and follow-up details", () => {
    const errors = parse({ answers: { hasFoodAllergies: "Yes" }, signatures: {}, isAttested: "true" });
    assert.deepEqual(Object.keys(errors).sort(), [
      "foodAllergies", "guardianSignature", "hasMedicationAllergies", "isAttested",
      "needsSpecialServices", "participantSignature",
    ]);
  });

  it("rejects mismatched names and malformed drawings", () => {
    const withGuardian = (guardian: unknown) =>
      parse({ ...input, signatures: { ...input.signatures, guardian } });
    assert.ok(withGuardian({ kind: "typed", name: "Someone Else" }).guardianSignature);
    assert.ok(withGuardian({ kind: "drawn", strokes: [[[5, 5]]] }).guardianSignature);
    assert.ok(withGuardian({ kind: "drawn", strokes: [[[0, 0], [9999, 0]]] }).guardianSignature);
    assert.ok(withGuardian({ kind: "drawn", strokes: [[["1", 0], [90, 0]]] }).guardianSignature);
  });
});

describe("completed PDFs", () => {
  it("prints international names and removes editable fields", async () => {
    const bytes = await completeSample({ ...SAMPLE_DETAILS, participantFirstName: "Nguyễn Zoë" });
    const document = await PDFDocument.load(bytes);
    assert.equal(document.getForm().getFields().length, 0);
    assert.equal(document.getPageCount(), 1);
  });

  it("refuses text it can’t print instead of dropping it", async () => {
    await assert.rejects(
      completeSample({ ...SAMPLE_DETAILS, participantFirstName: "明" }),
      (error: unknown) => error instanceof AppError && Boolean(error.fieldErrors?.participantName),
    );
  });
});

describe("uploaded PDFs", () => {
  it("accepts a plain PDF and rejects other content", async () => {
    await assertSafePdf(await completeSample(), 1);
    await assert.rejects(assertSafePdf(new TextEncoder().encode("<html>"), 1), AppError);
    await assert.rejects(assertSafePdf(new TextEncoder().encode("%PDF-1.7 broken"), 1), AppError);
    await assert.rejects(assertSafePdf(await completeSample(), 2), AppError);
  });

  it("rejects embedded scripts", async () => {
    const document = await PDFDocument.create();
    document.addPage();
    document.catalog.set(
      PDFName.of("OpenAction"),
      document.context.obj({ S: "JavaScript", JS: PDFString.of("app.alert(1)") }),
    );
    await assert.rejects(assertSafePdf(await document.save(), 1), AppError);
  });
});
