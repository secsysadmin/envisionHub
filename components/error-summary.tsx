"use client";

import { useEffect, useRef } from "react";
import styles from "./error-summary.module.css";

type ErrorSummaryProps = {
  message: string;
  items?: { fieldId: string; message: string }[];
};

export function ErrorSummary({ message, items = [] }: ErrorSummaryProps) {
  const summaryRef = useRef<HTMLDivElement>(null);
  const hasItems = items.length > 0;

  useEffect(() => {
    if (!hasItems) summaryRef.current?.focus();
  }, [hasItems, message]);

  return (
    <div ref={summaryRef} className={styles.summary} role="alert" tabIndex={-1}>
      <p>{message}</p>
      {hasItems ? (
        <ul>
          {items.map((item) => (
            <li key={item.fieldId}>
              <a
                href={`#${item.fieldId}`}
                onClick={(event) => {
                  event.preventDefault();
                  focusField(item.fieldId);
                }}
              >
                {item.message}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function focusField(fieldId: string): void {
  const field = document.getElementById(fieldId);
  field?.focus({ preventScroll: true });
  field?.scrollIntoView({ block: "center" });
}
