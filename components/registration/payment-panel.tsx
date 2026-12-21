"use client";

import { ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/button";
import { ErrorSummary, focusField } from "@/components/error-summary";
import { TextField } from "@/components/field";
import { Notice } from "@/components/notice";
import { sendJson } from "@/lib/api-client";
import styles from "./payment-panel.module.css";

type PaymentPanelProps = { registrationId: string; reference: string; isCheckoutAvailable: boolean; hasStarted: boolean };

export function PaymentPanel({ registrationId, reference, isCheckoutAvailable, hasStarted }: PaymentPanelProps) {
  const router = useRouter();
  const [receipt, setReceipt] = useState("");
  const [receiptError, setReceiptError] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [pendingAction, setPendingAction] = useState<"checkout" | "report" | null>(null);

  async function handleCheckout() {
    setPendingAction("checkout");
    setProblem(undefined);
    const result = await sendJson(`/api/registrations/${registrationId}/payment`);
    if (result.isOk && typeof result.data.checkoutUrl === "string") {
      window.location.assign(result.data.checkoutUrl);
      return;
    }
    setProblem(result.isOk ? "The payment page couldn’t be opened. Try again." : result.message);
    setPendingAction(null);
  }

  async function handleReport(event: FormEvent) {
    event.preventDefault();
    setPendingAction("report");
    setProblem(undefined);
    setReceiptError(undefined);
    const result = await sendJson(`/api/registrations/${registrationId}/payment/report`, {
      body: { receipt },
    });
    if (result.isOk) {
      router.push(`/registrations/${registrationId}/status`);
      router.refresh();
      return;
    }
    setPendingAction(null);
    if (result.fieldErrors.receipt) {
      setReceiptError(result.fieldErrors.receipt);
      focusField("receipt");
    } else {
      setProblem(result.message);
    }
  }

  return (
    <>
      {problem ? <ErrorSummary message={problem} /> : null}
      <section className={styles.step}>
        <h2>1. Pay on Flywire</h2>
        {isCheckoutAvailable ? (
          <>
            <p>
              You’ll leave this site to pay on the official page. If it asks for a reference, use <strong className="numeric">{reference}</strong>. Flywire emails you a receipt code. Come back here with it.
            </p>
            <div>
              <Button onClick={handleCheckout} isPending={pendingAction === "checkout"} disabled={pendingAction !== null} variant={hasStarted ? "secondary" : "primary"} pendingLabel="Opening…">
                {hasStarted ? "Reopen Flywire payment page" : "Go to Flywire payment page"}
                <ExternalLink aria-hidden size={18} />
              </Button>
            </div>
          </>
        ) : (
          <Notice tone="warning" title="The payment link isn’t available yet">
            <p>Your registration is saved. The link will appear here once it’s ready.</p>
          </Notice>
        )}
      </section>
      <section className={styles.step}>
        <h2>2. Enter Your Receipt Code</h2>
        <form onSubmit={handleReport} noValidate className={styles.form}>
          <p>Only do this after Flywire shows that your payment went through. Staff check the code before your registration is confirmed.</p>
          <TextField
            id="receipt"
            label="Flywire receipt code"
            hint="From your payment confirmation email. Never enter card details here."
            autoComplete="off"
            maxLength={64}
            value={receipt}
            error={receiptError}
            onChange={(event) => {
              setReceipt(event.target.value);
              setReceiptError(undefined);
            }}
          />
          <div>
            <Button type="submit" variant={hasStarted ? "primary" : "secondary"} isPending={pendingAction === "report"} disabled={pendingAction !== null} pendingLabel="Sending…">Send for verification</Button>
          </div>
        </form>
      </section>
    </>
  );
}
