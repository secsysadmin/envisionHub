import { StatusTag } from "@/components/status-tag";
import { DOCUMENT_STATUS_LABELS, type DocumentStatus, RESIGN_LABEL } from "@/lib/documents/kinds";

type DocumentStatusTagProps = { status: DocumentStatus; needsResigning: boolean };

export function DocumentStatusTag({ status, needsResigning }: DocumentStatusTagProps) {
  return needsResigning ? (
    <StatusTag status={status} label={RESIGN_LABEL} tone="problem" />
  ) : (
    <StatusTag status={status} label={DOCUMENT_STATUS_LABELS[status]} />
  );
}
