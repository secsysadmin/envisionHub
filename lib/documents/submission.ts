import type { DocumentDefinition, Signer } from "@/lib/documents/definitions";
import type { FieldErrors } from "@/lib/errors";
import { isRecord, readString } from "@/lib/records";

export const SIGNATURE_CANVAS = { width: 600, height: 180 };
export const SIGNING_ATTESTATION =
  "I am the participant’s parent or legal guardian. The participant and I have each read this entire document, and each of us entered our own signature.";
export const UPLOAD_ATTESTATION =
  "I am the participant’s parent or legal guardian. This file is the complete form shown here, and the participant and I each signed it.";

const MAX_STROKES = 200;
const MAX_POINTS = 6000;
const MIN_SIGNATURE_WIDTH = 40;
const COORDINATE_LIMITS = [SIGNATURE_CANVAS.width, SIGNATURE_CANVAS.height];

export type Point = [x: number, y: number];
export type Signature =
  | { kind: "typed"; name: string }
  | { kind: "drawn"; strokes: Point[][] };

export type DocumentAnswers = Record<string, string>;
export type DocumentSubmission = {
  answers: DocumentAnswers;
  signatures: Record<Signer, Signature>;
};

type ParseInput = {
  input: Record<string, unknown>;
  definition: DocumentDefinition;
  signerNames: Record<Signer, string>;
};

export function readDraftAnswers(
  input: unknown,
  definition: DocumentDefinition,
): DocumentAnswers {
  const source = isRecord(input) ? input : {};
  const answers: DocumentAnswers = {};
  for (const field of definition.fields) {
    if (field.input === "yes_no") {
      const answer = readString(source, field.key);
      if (answer === "Yes" || answer === "No") answers[field.key] = answer;
    } else if (field.input === "text") {
      answers[field.key] = readString(source, field.key)
        .replace(/\s+/g, " ")
        .slice(0, field.maxLength);
    }
  }
  return answers;
}

export function parseSubmission({
  input,
  definition,
  signerNames,
}: ParseInput): { submission: DocumentSubmission; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const answers = readDraftAnswers(input.answers, definition);
  for (const field of definition.fields) {
    if (field.input === "yes_no" && !answers[field.key]) {
      errors[field.key] = "Choose yes or no.";
    }
    if (field.input === "text") {
      if (answers[field.requiredWhenYes] !== "Yes") answers[field.key] = "";
      else if (!answers[field.key]) errors[field.key] = "List the details, since you answered yes.";
    }
  }

  const source = isRecord(input.signatures) ? input.signatures : {};
  const readSigner = (signer: Signer): Signature => {
    const signature = readSignature(source[signer]);
    const problem = describeSignatureProblem(signature, signerNames[signer]);
    if (problem) errors[`${signer}Signature`] = problem;
    return signature ?? { kind: "typed", name: "" };
  };
  const signatures = {
    participant: readSigner("participant"),
    guardian: readSigner("guardian"),
  };
  if (input.isAttested !== true) {
    errors.isAttested = "Confirm this statement before completing the form.";
  }
  return { submission: { answers, signatures }, errors };
}

function readSignature(value: unknown): Signature | null {
  if (!isRecord(value)) return null;
  if (value.kind === "typed") {
    return { kind: "typed", name: readString(value, "name").replace(/\s+/g, " ") };
  }
  if (value.kind !== "drawn" || !Array.isArray(value.strokes)) return null;
  if (value.strokes.length > MAX_STROKES) return null;

  const strokes: Point[][] = [];
  let pointCount = 0;
  for (const stroke of value.strokes) {
    if (!Array.isArray(stroke)) return null;
    pointCount += stroke.length;
    if (pointCount > MAX_POINTS || !stroke.every(isPoint)) return null;
    strokes.push(stroke);
  }
  return { kind: "drawn", strokes };
}

function isPoint(value: unknown): value is Point {
  return (
    Array.isArray(value) &&
    value.length === COORDINATE_LIMITS.length &&
    value.every(
      (coordinate, axis) =>
        Number.isFinite(coordinate) &&
        coordinate >= 0 &&
        coordinate <= COORDINATE_LIMITS[axis],
    )
  );
}

function normalizeSignerName(name: string): string {
  return name.normalize("NFC").replace(/\s+/g, " ").trim().toLocaleLowerCase("en-US");
}

export function describeSignatureProblem(
  signature: Signature | null,
  signerName: string,
): string | null {
  if (!signature) return "Add a signature.";
  if (signature.kind === "typed") {
    if (!signature.name) return "Add a signature.";
    return normalizeSignerName(signature.name) === normalizeSignerName(signerName)
      ? null
      : `Type the full name exactly as registered: ${signerName}.`;
  }
  const xs = signature.strokes.flat().map(([x]) => x);
  if (xs.length === 0) return "Add a signature.";
  const width = xs.reduce((a, b) => Math.max(a, b)) - xs.reduce((a, b) => Math.min(a, b));
  return width >= MIN_SIGNATURE_WIDTH ? null : "Draw the full signature.";
}
