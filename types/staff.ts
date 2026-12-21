import type { DocumentKind, DocumentStatus } from "@/lib/documents/kinds";
import type { PaymentStatus, RegistrationStatus } from "@/lib/registration/status";

export type StaffListRow = {
  id: string;
  reference: string;
  status: RegistrationStatus;
  participantName: string;
  guardianName: string;
  paymentStatus: PaymentStatus;
  documentStatuses: Partial<Record<DocumentKind, DocumentStatus>>;
  updatedAt: Date;
};

export type StaffListResult = {
  rows: StaffListRow[];
  page: number;
  pageCount: number;
  total: number;
};
