"use client";

import { useState } from "react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DocumentViewerDialog } from "@/components/documents/document-viewer-dialog";
import { ErrorSummary } from "@/components/error-summary";
import { TextField } from "@/components/field";
import { useStaffAction } from "@/components/staff/use-staff-action";
import { DOCUMENT_LABELS, type DocumentKind, type DocumentStatus } from "@/lib/documents/kinds";

type DocumentReviewProps = {
  registrationId: string;
  reference: string;
  kind: DocumentKind;
  status: DocumentStatus;
  canDecide: boolean;
};

export function DocumentReview({ registrationId, reference, kind, status, canDecide }: DocumentReviewProps) {
  const baseUrl = `/api/staff/registrations/${registrationId}/documents/${kind}`;
  const { run, isPending, problem, fieldErrors } = useStaffAction(`${baseUrl}/review`);
  const [openDialog, setOpenDialog] = useState<"view" | "reject" | null>(null);
  const [note, setNote] = useState("");
  const label = DOCUMENT_LABELS[kind];

  async function handleReject() {
    if (await run({ decision: "reject", note })) setOpenDialog(null);
  }

  return (
    <>
      {problem && openDialog !== "reject" ? <ErrorSummary message={problem} /> : null}
      <div className="actions">
        <Button variant="secondary" onClick={() => setOpenDialog("view")}>
          Open<span className="visually-hidden"> {label}</span>
        </Button>
        {canDecide && status === "needs_review" ? (
          <Button onClick={() => run({ decision: "accept" })} isPending={isPending}>
            Accept<span className="visually-hidden"> {label}</span>
          </Button>
        ) : null}
        {canDecide && status !== "rejected" ? (
          <Button variant="quiet" onClick={() => setOpenDialog("reject")}>
            Ask for a redo<span className="visually-hidden"> of {label}</span>
          </Button>
        ) : null}
      </div>
      {openDialog === "view" ? (
        <DocumentViewerDialog
          title={`${label}, ${reference}`}
          fileUrl={`${baseUrl}/file`}
          onClose={() => setOpenDialog(null)}
        />
      ) : null}
      {openDialog === "reject" ? (
        <ConfirmDialog
          title={`Redo the ${label}?`}
          confirmLabel="Ask for a redo"
          isPending={isPending}
          onConfirm={handleReject}
          onClose={() => setOpenDialog(null)}
        >
          <p>The guardian will be emailed and must complete this form again.</p>
          {problem && !fieldErrors.note ? <ErrorSummary message={problem} /> : null}
          <TextField
            id={`${kind}-note`}
            label="What needs to be fixed"
            hint="The guardian sees this. Leave out medical details."
            maxLength={300}
            value={note}
            error={fieldErrors.note}
            onChange={(event) => setNote(event.target.value)}
          />
        </ConfirmDialog>
      ) : null}
    </>
  );
}
