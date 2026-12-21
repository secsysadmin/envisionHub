import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Notice } from "@/components/notice";
import { PaymentPanel } from "@/components/registration/payment-panel";
import { loadStep, StepFrame } from "@/components/registration/step-page";
import { StatusTag } from "@/components/status-tag";
import { formatDateTime, formatMoney } from "@/lib/format";
import { getPaymentAdapter } from "@/lib/payments/adapters";
import { PAYMENT_STATUS_LABELS } from "@/lib/registration/status";

export const metadata: Metadata = { title: "Payment" };

export default async function PaymentPage({ params }: PageProps<"/registrations/[id]/payment">) {
  const context = await loadStep((await params).id, "payment");
  const { registration, event, currentStep } = context;
  if (currentStep !== "payment") redirect(`/registrations/${registration.id}/status`);
  const { payment } = registration;
  const amountCents = payment.status === "pending" ? payment.amountCents : event.feeCents;

  return (
    <StepFrame step="payment" context={context} title="Payment">
      {payment.status === "failed" ? (
        <Notice tone="error" title="Staff couldn’t match the payment you reported">
          <p>{payment.resolutionNote}</p>
          <p>If you already paid, don’t pay again. Find the right receipt code in your Flywire confirmation email and enter it below.</p>
        </Notice>
      ) : null}
      {registration.hasSeat ? null : (
        <Notice tone="warning">The hold on this place has expired. We’ll check for an open place when you continue.</Notice>
      )}
      <dl className="fact-rows">
        <div>
          <dt>Amount due</dt>
          <dd className="numeric">
            {amountCents === null ? "The fee hasn’t been published yet." : formatMoney(amountCents, event.currency)}
          </dd>
        </div>
        <div>
          <dt>Payment status</dt>
          <dd><StatusTag status={payment.status} label={PAYMENT_STATUS_LABELS[payment.status]} /></dd>
        </div>
        {registration.hasSeat && registration.seatExpiresAt ? (
          <div>
            <dt>Place held until</dt>
            <dd>{formatDateTime(registration.seatExpiresAt)}</dd>
          </div>
        ) : null}
      </dl>
      <PaymentPanel
        registrationId={registration.id}
        reference={registration.reference}
        isCheckoutAvailable={getPaymentAdapter(event).isAvailable(event)}
        hasStarted={payment.status === "pending"}
      />
    </StepFrame>
  );
}
