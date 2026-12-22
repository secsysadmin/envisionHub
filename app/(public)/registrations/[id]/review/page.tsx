import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { DetailsSummary } from "@/components/registration/details-summary";
import { ReviewSubmit } from "@/components/registration/review-submit";
import { loadStep, StepFrame } from "@/components/registration/step-page";
import { DocumentStatusTag } from "@/components/document-status-tag";
import { DOCUMENT_KINDS, DOCUMENT_LABELS } from "@/lib/documents/kinds";
import { getEventAvailability } from "@/lib/event";
import { formatMoney } from "@/lib/format";
import { DETAIL_SECTIONS } from "@/lib/registration/fields";
import styles from "./review.module.css";

export const metadata: Metadata = { title: "Review" };

export default async function ReviewPage({ params }: PageProps<"/registrations/[id]/review">) {
  const context = await loadStep((await params).id, "review");
  const { registration, event } = context;
  const baseUrl = `/registrations/${registration.id}`;
  const availability = await getEventAvailability(event);

  return (
    <StepFrame step="review" context={context} title="Review Your Registration" intro="Check everything below. You can still make changes.">
      {DETAIL_SECTIONS.map((section) => (
        <section key={section.key}>
          <div className={styles.heading}>
            <h2>{section.title}</h2>
            <Link href={`${baseUrl}/details`}>
              Edit<span className="visually-hidden"> {section.title}</span>
            </Link>
          </div>
          <DetailsSummary details={registration.details} section={section} />
        </section>
      ))}
      <section>
        <div className={styles.heading}>
          <h2>Required Forms</h2>
          <Link href={`${baseUrl}/documents`}>Open forms</Link>
        </div>
        <dl className="fact-rows">
          {DOCUMENT_KINDS.map((kind) => (
            <div key={kind}>
              <dt>{DOCUMENT_LABELS[kind]}</dt>
              <dd>
                <DocumentStatusTag
                  status={registration.documents[kind].status}
                  needsResigning={registration.documents[kind].resignFields !== null}
                />
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <div className={styles.heading}>
          <h2>Fee</h2>
        </div>
        <dl className="fact-rows">
          <div>
            <dt>{event.name}</dt>
            <dd className="numeric">
              {event.feeCents === null
                ? "The fee hasn’t been published yet."
                : event.feeCents === 0
                  ? "No fee"
                  : formatMoney(event.feeCents, event.currency)}
            </dd>
          </div>
        </dl>
      </section>
      {registration.isReviewSubmitted ? (
        <div><ButtonLink href={baseUrl}>Continue</ButtonLink></div>
      ) : (
        <ReviewSubmit
          registrationId={registration.id}
          isFree={event.feeCents === 0}
          seatHoldHours={event.capacity === null ? null : event.seatHoldHours}
          blockedReason={availability.isOpen ? null : availability.reason}
        />
      )}
    </StepFrame>
  );
}
