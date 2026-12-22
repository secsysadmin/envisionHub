"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { DocumentViewerDialog } from "@/components/documents/document-viewer-dialog";
import { DocumentWorkspace } from "@/components/documents/document-workspace";
import { Notice } from "@/components/notice";
import { DocumentStatusTag } from "@/components/document-status-tag";
import type { DocumentField, PrefilledValue, Signer } from "@/lib/documents/definitions";
import {
  DOCUMENT_KINDS,
  DOCUMENT_LABELS,
  DOCUMENT_PURPOSES,
  type DocumentKind,
  type DocumentStatus,
  isDocumentComplete,
} from "@/lib/documents/kinds";
import type { DocumentAnswers } from "@/lib/documents/submission";
import { type DetailField, describeChangedFields } from "@/lib/registration/fields";
import styles from "./document-station.module.css";

export type StationTemplate = {
  versionLabel: string;
  isSynthetic: boolean;
  isApproved: boolean;
  canSignInApp: boolean;
  canUpload: boolean;
  fields: readonly DocumentField[];
};

export type StationDocument = {
  kind: DocumentKind;
  status: DocumentStatus;
  reviewNote: string | null;
  resignFields: DetailField[] | null;
  isLocked: boolean;
  template: StationTemplate | null;
  draftAnswers: DocumentAnswers;
};

type DocumentStationProps = {
  registrationId: string;
  reference: string;
  documents: StationDocument[];
  completeCount: number;
  prefilled: Record<PrefilledValue, string>;
  signerNames: Record<Signer, string>;
};

type OpenDialog = { kind: DocumentKind; mode: "complete" | "view" };

export function DocumentStation({
  registrationId,
  reference,
  documents,
  completeCount,
  prefilled,
  signerNames,
}: DocumentStationProps) {
  const router = useRouter();
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const isComplete = completeCount === DOCUMENT_KINDS.length;
  const openDocument = documents.find(({ kind }) => kind === openDialog?.kind);

  function handleSaved(message: string) {
    setOpenDialog(null);
    setAnnouncement(message);
    router.refresh();
  }

  return (
    <>
      <p className={styles.progress} role="status">
        <strong>{completeCount} of {DOCUMENT_KINDS.length} completed.</strong> {announcement}
      </p>
      <ul className={styles.list}>
        {documents.map(({ kind, status, reviewNote, resignFields, isLocked, template }) => {
          const hasCompletedCopy = isDocumentComplete(status) || status === "rejected";
          return (
            <li key={kind}>
              <div>
                <h2>{DOCUMENT_LABELS[kind]}</h2>
                <p className="muted">{DOCUMENT_PURPOSES[kind]}</p>
                {status === "rejected" && reviewNote ? (
                  <p className={styles.reviewNote}><strong>Staff note:</strong> {reviewNote}</p>
                ) : null}
                {resignFields ? (
                  <p className={styles.reviewNote}>{describeResigning(resignFields)}</p>
                ) : null}
              </div>
              <DocumentStatusTag status={status} needsResigning={resignFields !== null} />
              <div className={styles.rowActions}>
                {hasCompletedCopy ? (
                  <Button variant="secondary" onClick={() => setOpenDialog({ kind, mode: "view" })}>
                    View<span className="visually-hidden"> {DOCUMENT_LABELS[kind]}</span>
                  </Button>
                ) : null}
                {template && !isLocked ? (
                  <Button
                    variant={hasCompletedCopy && status !== "rejected" ? "quiet" : "primary"}
                    onClick={() => setOpenDialog({ kind, mode: "complete" })}
                  >
                    {resignFields ? "Sign again" : getActionLabel(status)}
                    <span className="visually-hidden"> {DOCUMENT_LABELS[kind]}</span>
                  </Button>
                ) : null}
                {template ? null : <p className="muted">Not available yet</p>}
              </div>
            </li>
          );
        })}
      </ul>
      {isComplete ? (
        <div className="actions">
          <ButtonLink href={`/registrations/${registrationId}`}>Continue</ButtonLink>
        </div>
      ) : (
        <Notice>Complete all three forms to continue. Finished forms and saved drafts stay here if you leave.</Notice>
      )}

      {openDialog?.mode === "complete" && openDocument?.template ? (
        <DocumentWorkspace
          registrationId={registrationId}
          document={openDocument}
          template={openDocument.template}
          prefilled={prefilled}
          signerNames={signerNames}
          onClose={() => setOpenDialog(null)}
          onSaved={handleSaved}
        />
      ) : null}
      {openDialog?.mode === "view" ? (
        <DocumentViewerDialog
          title={`${DOCUMENT_LABELS[openDialog.kind]}, ${reference}`}
          fileUrl={`/api/registrations/${registrationId}/documents/${openDialog.kind}/file`}
          onClose={() => setOpenDialog(null)}
        />
      ) : null}
    </>
  );
}

function describeResigning(fields: DetailField[]): string {
  return fields.length > 0
    ? `You changed ${describeChangedFields(fields)} after this form was signed, so it needs to be signed again.`
    : "Your details changed after this form was signed, so it needs to be signed again.";
}

function getActionLabel(status: DocumentStatus): string {
  if (status === "incomplete") return "Open";
  if (status === "in_progress") return "Resume";
  return "Redo";
}
