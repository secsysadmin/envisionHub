"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/button";
import { ErrorSummary } from "@/components/error-summary";
import { Notice } from "@/components/notice";
import { sendJson } from "@/lib/api-client";

type ReviewSubmitProps = {
  registrationId: string;
  isFree: boolean;
  seatHoldHours: number | null;
  blockedReason: string | null;
};

export function ReviewSubmit({ registrationId, isFree, seatHoldHours, blockedReason }: ReviewSubmitProps) {
  const router = useRouter();
  const [problem, setProblem] = useState<string>();
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit() {
    setIsPending(true);
    setProblem(undefined);
    const result = await sendJson(`/api/registrations/${registrationId}/review`);
    if (result.isOk) {
      router.push(`/registrations/${registrationId}`);
      router.refresh();
      return;
    }
    setProblem(result.message);
    setIsPending(false);
  }

  if (blockedReason) return <Notice tone="warning">{blockedReason}</Notice>;
  return (
    <div className="stack">
      {problem ? <ErrorSummary message={problem} /> : null}
      {seatHoldHours && !isFree ? (
        <p>Continuing holds a place for {seatHoldHours} hours while you pay.</p>
      ) : null}
      <div>
        <Button onClick={handleSubmit} isPending={isPending} pendingLabel="Submitting…">
          {isFree ? "Submit registration" : "Continue to payment"}
        </Button>
      </div>
    </div>
  );
}
