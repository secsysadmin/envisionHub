import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@/components/notice";
import { DetailsSummary } from "@/components/registration/details-summary";
import { DocumentReview } from "@/components/staff/document-review";
import { PaymentReview } from "@/components/staff/payment-review";
import { StaffCancel } from "@/components/staff/staff-cancel";
import { DocumentStatusTag } from "@/components/document-status-tag";
import { StatusTag } from "@/components/status-tag";
import { requireStaffPage } from "@/lib/auth/staff";
import { DOCUMENT_KINDS, DOCUMENT_LABELS, isDocumentKind } from "@/lib/documents/kinds";
import { AppError } from "@/lib/errors";
import { formatDateTime, formatMoney, toEventDate } from "@/lib/format";
import { EVIDENCE_SOURCES } from "@/lib/payments/service";
import { DETAIL_SECTIONS, STAFF_DETAIL_LABELS } from "@/lib/registration/fields";
import { CANCELLATION_REASONS } from "@/lib/registration/service";
import { PAYMENT_STATUS_LABELS, REGISTRATION_STATUS_LABELS } from "@/lib/registration/status";
import { type AuditEntry, getStaffRegistration } from "@/lib/staff/service";
import styles from "./registration.module.css";

export const metadata: Metadata = { title: "Registration" };

const ACTION_LABELS: Record<string, string> = {
  "registration.created": "Started the registration",
  "registration.draft_saved": "Saved progress",
  "registration.details_completed": "Completed the details",
  "registration.review_submitted": "Submitted the review",
  "registration.status_changed": "Status changed",
  "registration.cancelled": "Cancelled the registration",
  "document.completed": "Completed a form",
  "document.accepted": "Accepted a form",
  "document.rejected": "Asked for a form to be redone",
  "document.viewed": "Opened a form",
  "payment.checkout_opened": "Opened the payment page",
  "payment.reported": "Reported a payment",
  "payment.verified": "Verified the payment",
  "payment.not_found": "Couldn’t match the payment",
};

function describeEntry({ action, metadata }: AuditEntry): string {
  const label = ACTION_LABELS[action] ?? action;
  if (action === "registration.status_changed") {
    const labels: Record<string, string> = REGISTRATION_STATUS_LABELS;
    return `${label} to ${labels[String(metadata.to)] ?? metadata.to}`;
  }
  return isDocumentKind(metadata.kind) ? `${label}: ${DOCUMENT_LABELS[metadata.kind]}` : label;
}

export default async function StaffRegistrationPage({ params }: PageProps<"/staff/registrations/[id]">) {
  const member = await requireStaffPage();
  const { registration, payments, history, possibleDuplicates } = await getStaffRegistration((await params).id).catch(
    (error: unknown) => {
      if (error instanceof AppError && error.status === 404) notFound();
      throw error;
    },
  );
  const { details, status } = registration;
  const canManage = member.role === "coordinator";
  const participantName = `${details.participantFirstName} ${details.participantLastName}`.trim();

  return (
    <div className={styles.page}>
      <div>
        <Link href="/staff">All registrations</Link>
        <h1>{participantName || "Name not entered"}</h1>
        <div className="actions">
          <span className="numeric">{registration.reference}</span>
          <StatusTag status={status} label={REGISTRATION_STATUS_LABELS[status]} />
        </div>
      </div>
      {possibleDuplicates.length > 0 ? (
        <Notice tone="warning" title="Possible duplicate">
          <p>
            Same participant name and birth date as{" "}
            {possibleDuplicates.map(({ id, reference }, index) => (
              <span key={id}>{index > 0 ? ", " : ""}<Link href={`/staff/registrations/${id}`}>{reference}</Link></span>
            ))}
            . Check before confirming either one.
          </p>
        </Notice>
      ) : null}
      <div className={styles.columns}>
        <div className={styles.column}>
          <section>
            <h2>Payment</h2>
            <PaymentReview
              registrationId={registration.id}
              payment={registration.payment}
              isCancelled={status === "cancelled"}
              needsSeat={registration.payment.status === "verified" && !registration.hasSeat && status !== "cancelled"}
              canManage={canManage}
              evidenceSources={EVIDENCE_SOURCES}
              today={toEventDate(new Date())}
            />
            {payments.length > 0 ? (
              <ul className={styles.records}>
                {payments.map((payment) => (
                  <li key={payment.id}>
                    <StatusTag status={payment.status} label={PAYMENT_STATUS_LABELS[payment.status]} />
                    <p className="numeric">
                      {formatMoney(payment.amountCents, payment.currency)}, started {formatDateTime(payment.createdAt)}
                    </p>
                    {payment.reportedReceipt ? <p>Guardian reported {payment.reportedReceipt}</p> : null}
                    {payment.providerTransactionId ? <p>Matched to {payment.providerTransactionId} ({payment.evidenceSource})</p> : null}
                    {payment.resolutionNote ? <p>Note: {payment.resolutionNote}</p> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
          <section>
            <h2>Forms</h2>
            <ul className={styles.records}>
              {DOCUMENT_KINDS.map((kind) => {
                const document = registration.documents[kind];
                return (
                  <li key={kind}>
                    <h3>{DOCUMENT_LABELS[kind]}</h3>
                    <DocumentStatusTag status={document.status} needsResigning={document.resignFields !== null} />
                    {document.signedAt ? (
                      <p className="muted">
                        {document.method === "upload" ? "Uploaded" : "Signed on this site"} {formatDateTime(document.signedAt)}
                      </p>
                    ) : null}
                    {document.reviewNote ? <p>Note to guardian: {document.reviewNote}</p> : null}
                    {canManage && document.signedAt ? (
                      <DocumentReview
                        registrationId={registration.id}
                        reference={registration.reference}
                        kind={kind}
                        status={document.status}
                        canDecide={status !== "confirmed" && status !== "cancelled"}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
        <div className={styles.column}>
          <section>
            <h2>Details</h2>
            <dl className="fact-rows">
              <div>
                <dt>Verified guardian email</dt>
                <dd><a href={`mailto:${registration.guardianEmail}`}>{registration.guardianEmail}</a></dd>
              </div>
            </dl>
            {DETAIL_SECTIONS.map((section) => (
              <div key={section.key} className={styles.details}>
                <h3>{section.title}</h3>
                {section.key === "health" && !canManage ? (
                  <p className="muted">Only coordinators can see health answers.</p>
                ) : (
                  <DetailsSummary details={details} section={section} labels={STAFF_DETAIL_LABELS} />
                )}
              </div>
            ))}
          </section>
          <section>
            <h2>History</h2>
            <ol className={styles.records}>
              {history.map((entry) => (
                <li key={entry.id}>
                  <p>{describeEntry(entry)}</p>
                  <p className="muted">
                    {entry.staffName ?? (entry.actorType === "guardian" ? "Guardian" : "System")}, {formatDateTime(entry.occurredAt)}
                  </p>
                </li>
              ))}
            </ol>
          </section>
          {canManage && status !== "cancelled" ? (
            <StaffCancel registrationId={registration.id} reasons={CANCELLATION_REASONS} />
          ) : null}
        </div>
      </div>
    </div>
  );
}
