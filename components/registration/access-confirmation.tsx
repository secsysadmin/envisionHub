"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";
import { ErrorSummary } from "@/components/error-summary";
import { sendJson } from "@/lib/api-client";

export function AccessConfirmation() {
  const router = useRouter();
  const [problem, setProblem] = useState<string>();
  const [isPending, setIsPending] = useState(false);

  async function handleContinue() {
    setIsPending(true);
    const token = window.location.hash.slice(1);
    const result = await sendJson("/api/access/verify", { body: { token } });
    if (result.isOk) {
      router.replace("/register");
      router.refresh();
      return;
    }
    setProblem(result.message);
    setIsPending(false);
  }

  if (problem) {
    return (
      <>
        <ErrorSummary message={problem} />
        <div><ButtonLink href="/register">Request a new link</ButtonLink></div>
      </>
    );
  }
  return (
    <>
      <p className="page-intro">
        Continue to open your registrations on this device. On a shared computer, sign out when you finish.
      </p>
      <div>
        <Button onClick={handleContinue} isPending={isPending} pendingLabel="Confirming…">Continue</Button>
      </div>
    </>
  );
}
