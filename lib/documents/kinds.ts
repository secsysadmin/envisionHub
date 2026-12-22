export const DOCUMENT_KINDS = [
  "liability_waiver",
  "talent_release",
  "behavior_agreement",
] as const;

export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const DOCUMENT_LABELS: Record<DocumentKind, string> = {
  liability_waiver: "Liability Waiver",
  talent_release: "Talent Release",
  behavior_agreement: "Behavioral Agreement",
};

export const DOCUMENT_PURPOSES: Record<DocumentKind, string> = {
  liability_waiver:
    "Waiver, indemnification, and medical treatment authorization.",
  talent_release: "Permission to record and use the participant’s image and voice.",
  behavior_agreement:
    "Conference conduct expectations, special requirements, and allergies.",
};

export const RESIGN_LABEL = "Needs signing again";

export type DocumentStatus =
  | "incomplete"
  | "in_progress"
  | "submitted"
  | "needs_review"
  | "accepted"
  | "rejected";

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  incomplete: "Not started",
  in_progress: "Draft saved",
  submitted: "Completed",
  needs_review: "Uploaded, awaiting staff review",
  accepted: "Accepted",
  rejected: "Needs to be redone",
};

export function isDocumentKind(value: unknown): value is DocumentKind {
  return DOCUMENT_KINDS.some((kind) => kind === value);
}

export function isDocumentComplete(status: DocumentStatus): boolean {
  return ["submitted", "needs_review", "accepted"].includes(status);
}

export function isDocumentAccepted(status: DocumentStatus): boolean {
  return status === "submitted" || status === "accepted";
}

export function toFileName(kind: DocumentKind, reference: string): string {
  return `${reference}-${kind.replaceAll("_", "-")}.pdf`;
}
