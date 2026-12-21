import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { requireGuardianPage } from "@/lib/auth/guardian";
import { getDatabase } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getEventById } from "@/lib/event";
import { getDocumentStatuses } from "@/lib/registration/repository";
import { getGuardianRegistration } from "@/lib/registration/service";
import {
  canVisitStep,
  getCurrentStep,
  WIZARD_STEPS,
  type WizardStep,
} from "@/lib/registration/status";
import type { EventRecord } from "@/types/event";
import type { RegistrationView } from "@/types/registration";
import styles from "./step-page.module.css";

export type StepContext = {
  registration: RegistrationView;
  event: EventRecord;
  currentStep: WizardStep;
};

export async function loadStep(registrationId: string, step?: WizardStep): Promise<StepContext> {
  const guardian = await requireGuardianPage();
  const registration = await getGuardianRegistration(guardian, registrationId).catch(
    (error: unknown) => {
      if (error instanceof AppError && error.status === 404) notFound();
      throw error;
    },
  );
  const currentStep = getCurrentStep({
    status: registration.status,
    documents: getDocumentStatuses(registration),
  });
  const isUnavailable =
    !step ||
    !canVisitStep(step, currentStep) ||
    (registration.status === "cancelled" && step !== "status");
  if (isUnavailable) redirect(`/registrations/${registrationId}/${currentStep}`);
  const event = await getEventById(getDatabase(), registration.eventId);
  return { registration, event, currentStep };
}

type StepFrameProps = {
  step: WizardStep;
  context: StepContext;
  title: string;
  intro?: string;
  children: ReactNode;
};

export function StepFrame({ step, context, title, intro, children }: StepFrameProps) {
  const { registration, currentStep } = context;
  const { participantFirstName, participantLastName } = registration.details;
  const participantName = `${participantFirstName} ${participantLastName}`.trim();
  const currentIndex = WIZARD_STEPS.findIndex(({ slug }) => slug === currentStep);
  const activeIndex = WIZARD_STEPS.findIndex(({ slug }) => slug === step);
  const isCancelled = registration.status === "cancelled";

  return (
    <div className="reading-column">
      <div className={styles.context}>
        <Link href="/register">All registrations</Link>
        <p className="muted">
          {participantName ? `${participantName}, ` : ""}
          <span className="numeric">{registration.reference}</span>
        </p>
      </div>
      {isCancelled ? null : (
        <nav aria-label="Registration progress" className={styles.progress}>
          <p className={styles.compact}>
            Step {activeIndex + 1} of {WIZARD_STEPS.length}: {WIZARD_STEPS[activeIndex].label}
          </p>
          <ol>
            {WIZARD_STEPS.map(({ slug, label }, index) => {
              const isActive = slug === step;
              const isDone =
                index < currentIndex ||
                (slug === "status" && registration.status === "confirmed");
              const state = isActive ? "active" : isDone ? "done" : "upcoming";
              const stateLabel = isActive ? "Current step" : isDone ? "Done" : "Not reached";
              const content = (
                <>
                  <span className={styles.label}>{label}</span>
                  <span className={styles.state}>{stateLabel}</span>
                </>
              );
              return (
                <li key={slug} data-state={state}>
                  {index <= currentIndex && !isActive ? (
                    <Link href={`/registrations/${registration.id}/${slug}`}>{content}</Link>
                  ) : (
                    <div aria-current={isActive ? "step" : undefined}>{content}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      <h1>{title}</h1>
      {intro ? <p className="page-intro">{intro}</p> : null}
      <div className={styles.content}>{children}</div>
    </div>
  );
}
