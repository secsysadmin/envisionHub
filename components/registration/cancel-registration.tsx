"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ErrorSummary } from "@/components/error-summary";
import { sendJson } from "@/lib/api-client";

export function CancelRegistration({ registrationId }: { registrationId: string }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function handleCancel() {
    setIsPending(true);
    const result = await sendJson(`/api/registrations/${registrationId}/cancel`);
    if (result.isOk) {
      router.push("/register");
      router.refresh();
      return;
    }
    setProblem(result.message);
    setIsPending(false);
  }

  return (
    <div>
      <Button variant="quiet" onClick={() => setIsOpen(true)}>Cancel this registration</Button>
      {isOpen ? (
        <ConfirmDialog
          title="Cancel This Registration?"
          confirmLabel="Cancel registration"
          cancelLabel="Keep registration"
          isPending={isPending}
          onConfirm={handleCancel}
          onClose={() => setIsOpen(false)}
        >
          <p>You won’t be able to reopen it. If plans change, you can start a new registration while registration is open.</p>
          {problem ? <ErrorSummary message={problem} /> : null}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
