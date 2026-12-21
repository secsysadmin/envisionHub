"use client";

import { ButtonLink } from "@/components/button";
import { FullDialog } from "@/components/documents/full-dialog";
import { PdfViewer } from "@/components/documents/pdf-viewer";
import styles from "./document-viewer-dialog.module.css";

type DocumentViewerDialogProps = {
  title: string;
  fileUrl: string;
  onClose: () => void;
};

export function DocumentViewerDialog({ title, fileUrl, onClose }: DocumentViewerDialogProps) {
  return (
    <FullDialog title={title} onRequestClose={onClose}>
      <PdfViewer fileUrl={fileUrl} label={title} shouldShowFormValues />
      <div className={styles.footer}>
        <ButtonLink href={fileUrl} isDownload>Download PDF</ButtonLink>
      </div>
    </FullDialog>
  );
}
