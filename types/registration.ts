import type { DocumentKind, DocumentStatus } from "@/lib/documents/kinds";
import type { DetailField, RegistrationDetails } from "@/lib/registration/fields";
import type { PaymentStatus, RegistrationStatus } from "@/lib/registration/status";

export type DocumentSummary = {
  id: string | null;
  status: DocumentStatus;
  method: "in_app" | "upload";
  reviewNote: string | null;
  signedAt: Date | null;
  resignFields: DetailField[] | null;
};

export type PaymentSummary = {
  id: string | null;
  status: PaymentStatus;
  amountCents: number | null;
  currency: string | null;
  reportedReceipt: string | null;
  providerTransactionId: string | null;
  resolutionNote: string | null;
};

export type RegistrationView = {
  id: string;
  eventId: string;
  guardianId: string;
  guardianEmail: string;
  reference: string;
  status: RegistrationStatus;
  details: RegistrationDetails;
  isDetailsComplete: boolean;
  isReviewSubmitted: boolean;
  hasSeat: boolean;
  seatExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  documents: Record<DocumentKind, DocumentSummary>;
  payment: PaymentSummary;
};
