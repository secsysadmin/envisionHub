"use client";

import { type FormEvent, useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { ErrorSummary, focusField } from "@/components/error-summary";
import { TextField } from "@/components/field";
import { Notice } from "@/components/notice";
import { sendJson } from "@/lib/api-client";
import styles from "./access-form.module.css";

type AccessFormProps = { hasSessionEnded: boolean; isDemo: boolean };

export function AccessForm({ hasSessionEnded, isDemo }: AccessFormProps) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setIsPending(true);
    setFieldError(undefined);
    setProblem(undefined);
    const result = await sendJson("/api/access/request", { body: { email } });
    setIsPending(false);
    if (result.isOk) {
      setSentTo(email.trim());
    } else if (result.fieldErrors.email) {
      setFieldError(result.fieldErrors.email);
      focusField("email");
    } else {
      setProblem(result.message);
    }
  }

  if (sentTo) {
    return (
      <div className={styles.panel}>
        <Notice tone="success" title="Check your email" isLive>
          <p>
            We sent a link to <strong>{sentTo}</strong>. It works once and expires in 30 minutes. If it doesn’t arrive, check your spam folder.
          </p>
        </Notice>
        <div className="actions">
          {isDemo ? <ButtonLink href="/demo/outbox">Open demo inbox</ButtonLink> : null}
          <Button variant="quiet" onClick={() => setSentTo(null)}>Use a different email</Button>
        </div>
      </div>
    );
  }

  return (
    <form className={styles.panel} onSubmit={handleSubmit} noValidate>
      {hasSessionEnded ? (
        <Notice>Your session has ended. Request a new link to pick up where you left off.</Notice>
      ) : null}
      <p>
        Enter a parent or legal guardian’s email. We’ll send a private link to start a new registration or return to a saved one.
      </p>
      {problem ? <ErrorSummary message={problem} /> : null}
      <TextField
        id="email"
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        value={email}
        error={fieldError}
        onChange={(event) => setEmail(event.target.value)}
      />
      <div>
        <Button type="submit" isPending={isPending} pendingLabel="Sending link…">Email me a link</Button>
      </div>
    </form>
  );
}
