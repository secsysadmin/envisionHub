import {
  DOCUMENT_KINDS,
  type DocumentKind,
  type DocumentStatus,
  isDocumentAccepted,
  isDocumentComplete,
} from "@/lib/documents/kinds";

export const REGISTRATION_STATUSES = [
  "draft",
  "forms_pending",
  "payment_pending",
  "payment_under_review",
  "confirmed",
  "cancelled",
] as const;

export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

export type PaymentStatus =
  | "not_started"
  | "pending"
  | "reported"
  | "verified"
  | "failed"
  | "cancelled"
  | "not_required";

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  draft: "Details in progress",
  forms_pending: "Forms or review pending",
  payment_pending: "Payment pending",
  payment_under_review: "Under review",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  not_started: "Not started",
  pending: "Started, not reported",
  reported: "Reported, awaiting verification",
  verified: "Verified",
  failed: "No matching payment found",
  cancelled: "Cancelled",
  not_required: "Not required",
};

type StatusInput = {
  isCancelled: boolean;
  isDetailsComplete: boolean;
  documents: Record<DocumentKind, DocumentStatus>;
  isReviewSubmitted: boolean;
  paymentStatus: PaymentStatus;
  hasSeat: boolean;
};

export function deriveRegistrationStatus({
  isCancelled,
  isDetailsComplete,
  documents,
  isReviewSubmitted,
  paymentStatus,
  hasSeat,
}: StatusInput): RegistrationStatus {
  if (isCancelled) return "cancelled";
  if (!isDetailsComplete) return "draft";
  const areDocumentsComplete = DOCUMENT_KINDS.every((kind) =>
    isDocumentComplete(documents[kind]),
  );
  if (!areDocumentsComplete || !isReviewSubmitted) return "forms_pending";

  if (paymentStatus === "verified" || paymentStatus === "not_required") {
    const areDocumentsAccepted = DOCUMENT_KINDS.every((kind) =>
      isDocumentAccepted(documents[kind]),
    );
    return areDocumentsAccepted && hasSeat ? "confirmed" : "payment_under_review";
  }
  return paymentStatus === "reported" ? "payment_under_review" : "payment_pending";
}

export function isPaymentSettledOrReported(status: PaymentStatus): boolean {
  return ["reported", "verified", "not_required"].includes(status);
}

export const WIZARD_STEPS = [
  { slug: "details", label: "Participant & Guardian" },
  { slug: "documents", label: "Required Forms" },
  { slug: "review", label: "Review" },
  { slug: "payment", label: "Payment" },
  { slug: "status", label: "Confirmation" },
] as const;

export type WizardStep = (typeof WIZARD_STEPS)[number]["slug"];

type ProgressInput = {
  status: RegistrationStatus;
  documents: Record<DocumentKind, DocumentStatus>;
};

export function getCurrentStep({ status, documents }: ProgressInput): WizardStep {
  switch (status) {
    case "draft":
      return "details";
    case "forms_pending":
      return DOCUMENT_KINDS.every((kind) => isDocumentComplete(documents[kind]))
        ? "review"
        : "documents";
    case "payment_pending":
      return "payment";
    default:
      return "status";
  }
}

export function canVisitStep(step: WizardStep, current: WizardStep): boolean {
  const position = (slug: WizardStep) =>
    WIZARD_STEPS.findIndex((candidate) => candidate.slug === slug);
  return position(step) <= position(current);
}
