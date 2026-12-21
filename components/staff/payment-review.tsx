"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ErrorSummary } from "@/components/error-summary";
import { SelectField, TextField } from "@/components/field";
import { Notice } from "@/components/notice";
import { useStaffAction } from "@/components/staff/use-staff-action";
import { formatMoney } from "@/lib/format";
import type { PaymentSummary } from "@/types/registration";
import styles from "./payment-review.module.css";

type PaymentReviewProps = {
  registrationId: string;
  payment: PaymentSummary;
  isCancelled: boolean;
  needsSeat: boolean;
  canManage: boolean;
  evidenceSources: readonly string[];
  today: string;
};

export function PaymentReview({
  registrationId,
  payment,
  isCancelled,
  needsSeat,
  canManage,
  evidenceSources,
  today,
}: PaymentReviewProps) {
  const isOpen = payment.status === "pending" || payment.status === "reported";
  if (needsSeat) {
    return (
      <>
        <Notice tone="warning" title="Paid, but no place is reserved">
          <p>The hold expired and the event was full when this payment was verified.</p>
        </Notice>
        {canManage ? <SeatAction registrationId={registrationId} /> : null}
      </>
    );
  }
  if (!isOpen || isCancelled) {
    return payment.status === "not_started" ? <p>No payment has been started.</p> : null;
  }
  return (
    <>
      <p className={styles.expected}>
        Expected {formatMoney(payment.amountCents ?? 0, payment.currency ?? "USD")}.{" "}
        {payment.reportedReceipt
          ? "A guardian’s receipt code is a claim, not proof. Check it against an official record."
          : "The guardian hasn’t reported a payment yet."}
      </p>
      {canManage ? (
        <VerificationForm
          registrationId={registrationId}
          evidenceSources={evidenceSources}
          canReject={payment.status === "reported"}
          today={today}
        />
      ) : null}
    </>
  );
}

function SeatAction({ registrationId }: { registrationId: string }) {
  const { run, isPending, problem } = useStaffAction(`/api/staff/registrations/${registrationId}/seat`);
  return (
    <div className={styles.form}>
      {problem ? <ErrorSummary message={problem} /> : null}
      <div><Button onClick={() => run()} isPending={isPending}>Reserve a place and confirm</Button></div>
    </div>
  );
}

type VerificationFormProps = Pick<PaymentReviewProps, "registrationId" | "evidenceSources" | "today"> & {
  canReject: boolean;
};

function VerificationForm({ registrationId, evidenceSources, today, canReject }: VerificationFormProps) {
  const url = `/api/staff/registrations/${registrationId}/payment`;
  const verification = useStaffAction(url);
  const rejection = useStaffAction(url);
  const [evidence, setEvidence] = useState({ transactionId: "", amount: "", paidOn: "", evidenceSource: "" });
  const [note, setNote] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);

  function handleVerify(event: FormEvent) {
    event.preventDefault();
    void verification.run({ decision: "verify", ...evidence });
  }

  async function handleReject() {
    if (await rejection.run({ decision: "not_found", note })) setIsRejecting(false);
  }

  function bind(field: keyof typeof evidence) {
    return {
      id: field,
      value: evidence[field],
      error: verification.fieldErrors[field],
      onChange: (event: { target: { value: string } }) =>
        setEvidence({ ...evidence, [field]: event.target.value }),
    };
  }

  return (
    <form className={styles.form} onSubmit={handleVerify} noValidate>
      {verification.problem ? <ErrorSummary message={verification.problem} /> : null}
      <SelectField
        {...bind("evidenceSource")}
        label="Record you checked"
        placeholder="Choose one"
        options={evidenceSources.map((source) => ({ value: source, label: source }))}
      />
      <TextField {...bind("transactionId")} label="Transaction ID in that record" autoComplete="off" />
      <div className={styles.pair}>
        <TextField {...bind("amount")} label="Amount paid" inputMode="decimal" autoComplete="off" />
        <TextField {...bind("paidOn")} label="Date paid" type="date" max={today} />
      </div>
      <div className="actions">
        <Button type="submit" isPending={verification.isPending} pendingLabel="Verifying…">Verify payment</Button>
        {canReject ? <Button variant="secondary" onClick={() => setIsRejecting(true)}>No match found</Button> : null}
      </div>
      {isRejecting ? (
        <ConfirmDialog
          title="No Matching Payment?"
          confirmLabel="Return to guardian"
          isPending={rejection.isPending}
          onConfirm={handleReject}
          onClose={() => setIsRejecting(false)}
        >
          <p>The guardian will be emailed and can correct the number or pay.</p>
          {rejection.problem && !rejection.fieldErrors.note ? <ErrorSummary message={rejection.problem} /> : null}
          <TextField
            id="paymentNote"
            label="Note to the guardian"
            maxLength={300}
            value={note}
            error={rejection.fieldErrors.note}
            onChange={(event) => setNote(event.target.value)}
          />
        </ConfirmDialog>
      ) : null}
    </form>
  );
}
