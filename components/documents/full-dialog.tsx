"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import styles from "./full-dialog.module.css";

type FullDialogProps = {
  title: string;
  onRequestClose: () => void;
  children: ReactNode;
};

export function FullDialog({ title, onRequestClose, children }: FullDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    dialog?.showModal();
    titleRef.current?.focus();
    return () => {
      dialog?.close();
      document.body.style.overflow = overflow;
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (event.target !== dialogRef.current) return;
        event.preventDefault();
        onRequestClose();
      }}
    >
      <div className={styles.header}>
        <h2 id={titleId} ref={titleRef} tabIndex={-1}>{title}</h2>
        <button type="button" onClick={onRequestClose}>
          <X aria-hidden size={20} />
          Close
        </button>
      </div>
      {children}
    </dialog>
  );
}
