"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { Button } from "@/components/button";
import styles from "./confirm-dialog.module.css";

type ConfirmDialogProps = {
  title: string;
  confirmLabel: string;
  cancelLabel?: string;
  isPending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
};

export function ConfirmDialog({
  title,
  confirmLabel,
  cancelLabel = "Go back",
  isPending = false,
  onConfirm,
  onClose,
  children,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!isPending) onClose();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      <div className={styles.body}>{children}</div>
      <div className="actions">
        <Button onClick={onConfirm} isPending={isPending}>{confirmLabel}</Button>
        <Button variant="secondary" onClick={onClose} disabled={isPending}>{cancelLabel}</Button>
      </div>
    </dialog>
  );
}
