"use client";

import { useState } from "react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ErrorSummary } from "@/components/error-summary";
import { SelectField } from "@/components/field";
import { useStaffAction } from "@/components/staff/use-staff-action";

type StaffCancelProps = {
  registrationId: string;
  reasons: readonly { value: string; label: string }[];
};

export function StaffCancel({ registrationId, reasons }: StaffCancelProps) {
  const { run, isPending, problem, fieldErrors } = useStaffAction(
    `/api/staff/registrations/${registrationId}/cancel`,
  );
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");

  async function handleCancel() {
    if (await run({ reason })) setIsOpen(false);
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
          <p>This can’t be undone and frees the place. It doesn’t refund a payment or email the guardian. Handle those separately.</p>
          {problem && !fieldErrors.reason ? <ErrorSummary message={problem} /> : null}
          <SelectField
            id="cancelReason"
            label="Reason"
            placeholder="Choose one"
            options={reasons}
            value={reason}
            error={fieldErrors.reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
