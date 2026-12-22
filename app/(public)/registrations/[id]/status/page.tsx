import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { Notice } from "@/components/notice";
import { loadStep, type StepContext, StepFrame } from "@/components/registration/step-page";
import { DocumentStatusTag } from "@/components/document-status-tag";
import { StatusTag } from "@/components/status-tag";
import {
  DOCUMENT_KINDS,
  DOCUMENT_LABELS,
  isDocumentAccepted,
  isDocumentComplete,
} from "@/lib/documents/kinds";
import { getEventFacts } from "@/lib/event-facts";
import { PAYMENT_STATUS_LABELS, REGISTRATION_STATUS_LABELS } from "@/lib/registration/status";
import type { RegistrationView } from "@/types/registration";

export const metadata: Metadata = { title: "Registration Status" };

const TITLES: Partial<Record<RegistrationView["status"], string>> = {
  confirmed: "Registration Confirmed",
  cancelled: "Registration Cancelled",
};

export default async function StatusPage({ params }: PageProps<"/registrations/[id]/status">) {
  const context = await loadStep((await params).id, "status");
  const { registration, event } = context;
  const { status, payment, documents } = registration;

  return (
    <StepFrame step="status" context={context} title={TITLES[status] ?? "Registration Under Review"}>
      <StatusMessage {...context} />
      <dl className="fact-rows">
        <div>
          <dt>Reference</dt>
          <dd className="numeric">{registration.reference}</dd>
        </div>
        <div>
          <dt>Registration</dt>
          <dd><StatusTag status={status} label={REGISTRATION_STATUS_LABELS[status]} /></dd>
        </div>
        <div>
          <dt>Payment</dt>
          <dd>
            <StatusTag status={payment.status} label={PAYMENT_STATUS_LABELS[payment.status]} />
            {payment.reportedReceipt ? <p className="muted">Receipt code {payment.reportedReceipt}</p> : null}
          </dd>
        </div>
        {DOCUMENT_KINDS.map((kind) => (
          <div key={kind}>
            <dt>{DOCUMENT_LABELS[kind]}</dt>
            <dd className="actions">
              <DocumentStatusTag status={documents[kind].status} needsResigning={documents[kind].resignFields !== null} />
              {isDocumentComplete(documents[kind].status) ? (
                <a href={`/api/registrations/${registration.id}/documents/${kind}/file`} download>
                  Download<span className="visually-hidden"> {DOCUMENT_LABELS[kind]}</span>
                </a>
              ) : null}
            </dd>
          </div>
        ))}
        {status === "confirmed"
          ? getEventFacts(event)
              .filter(({ label }) => label === "Date" || label === "Location")
              .map(({ label, value, detail }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}{detail ? <p className="muted">{detail}</p> : null}</dd>
                </div>
              ))
          : null}
      </dl>
      <p>
        Questions about this registration? <Link href="/contact">Contact the EnVision team</Link> and include the reference.
      </p>
      <div className="actions">
        <ButtonLink href="/register" variant="secondary">All registrations</ButtonLink>
      </div>
    </StepFrame>
  );
}

function StatusMessage({ registration }: StepContext) {
  const { status, payment, documents, hasSeat } = registration;
  if (status === "confirmed") {
    return <Notice tone="success" title="You’re all set"><p>The forms are complete and payment is settled. We emailed you a confirmation.</p></Notice>;
  }
  if (status === "cancelled") {
    return <Notice tone="warning">This registration is no longer active. Contact the EnVision team if that’s a mistake.</Notice>;
  }
  if (payment.status === "reported") {
    return (
      <Notice tone="warning" title="Not confirmed yet">
        <p>Staff are matching your receipt code to the official payment record. We’ll email you when that’s done. You don’t need to pay again.</p>
      </Notice>
    );
  }
  const areFormsAccepted = DOCUMENT_KINDS.every((kind) => isDocumentAccepted(documents[kind].status));
  return (
    <Notice tone="warning" title="Payment verified, not confirmed yet">
      <p>
        {!areFormsAccepted
          ? "Staff still need to review a form you uploaded. We’ll email you when that’s done."
          : hasSeat
            ? "Staff are finishing the last checks."
            : "The place held for this registration expired before payment was matched. Staff are working on it and will contact you."}
      </p>
    </Notice>
  );
}
