"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/button";
import { ErrorSummary } from "@/components/error-summary";
import { StatusTag } from "@/components/status-tag";
import { sendJson } from "@/lib/api-client";
import type { RegistrationListItem } from "@/lib/registration/service";
import { REGISTRATION_STATUS_LABELS } from "@/lib/registration/status";
import styles from "./registration-list.module.css";

type RegistrationListProps = {
  email: string;
  registrations: RegistrationListItem[];
  canStart: boolean;
};

const FINISHED_STATUSES = ["payment_under_review", "confirmed", "cancelled"];

export function RegistrationList({ email, registrations, canStart }: RegistrationListProps) {
  const router = useRouter();
  const [problem, setProblem] = useState<string>();
  const [isPending, setIsPending] = useState(false);

  async function handleStart() {
    setIsPending(true);
    const result = await sendJson("/api/registrations");
    if (result.isOk) {
      router.push(`/registrations/${String(result.data.id)}`);
      return;
    }
    setProblem(result.message);
    setIsPending(false);
  }

  async function handleSignOut() {
    const result = await sendJson("/api/access/sign-out");
    if (result.isOk) router.refresh();
    else setProblem(result.message);
  }

  return (
    <div className={styles.container}>
      <div className={styles.account}>
        <p>Signed in as <strong>{email}</strong></p>
        <Button variant="quiet" onClick={handleSignOut}>Sign out</Button>
      </div>
      {problem ? <ErrorSummary message={problem} /> : null}
      {registrations.length > 0 ? (
        <ul className={styles.list}>
          {registrations.map(({ id, reference, status, participantName }) => (
            <li key={id}>
              <div>
                <h2>{participantName || "New participant"}</h2>
                <p className="muted numeric">{reference}</p>
              </div>
              <StatusTag status={status} label={REGISTRATION_STATUS_LABELS[status]} />
              <Link href={`/registrations/${id}`} aria-label={`Open registration for ${participantName || "new participant"}`}>
                {FINISHED_STATUSES.includes(status) ? "View" : "Continue"}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>You don’t have any registrations yet. Start one for each participant.</p>
      )}
      {canStart ? (
        <div>
          <Button onClick={handleStart} isPending={isPending} pendingLabel="Starting…">
            {registrations.length > 0 ? "Register another participant" : "Start a registration"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
