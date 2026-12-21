import type { Metadata } from "next";
import { Notice } from "@/components/notice";
import { CancelRegistration } from "@/components/registration/cancel-registration";
import { DetailsForm } from "@/components/registration/details-form";
import { DetailsSummary } from "@/components/registration/details-summary";
import { loadStep, StepFrame } from "@/components/registration/step-page";
import { toEventDate } from "@/lib/format";
import { DETAIL_SECTIONS } from "@/lib/registration/fields";
import { isPaymentSettledOrReported } from "@/lib/registration/status";

export const metadata: Metadata = { title: "Participant and Guardian" };

export default async function DetailsPage({ params }: PageProps<"/registrations/[id]/details">) {
  const context = await loadStep((await params).id, "details");
  const { registration, event } = context;
  const today = toEventDate(new Date());
  const isLocked =
    registration.status === "confirmed" ||
    isPaymentSettledOrReported(registration.payment.status);

  return (
    <StepFrame
      step="details"
      context={context}
      title="Participant and Guardian"
      intro={isLocked ? undefined : "Some of these answers fill in the required forms, so enter names as they should appear on them."}
    >
      {isLocked ? (
        <>
          <Notice>Payment is recorded or under review, so these details are locked. Contact the EnVision team if something is wrong.</Notice>
          {DETAIL_SECTIONS.map((section) => (
            <section key={section.key}>
              <h2>{section.title}</h2>
              <DetailsSummary details={registration.details} section={section} />
            </section>
          ))}
        </>
      ) : (
        <>
          <DetailsForm
            registrationId={registration.id}
            initialDetails={registration.details}
            isComplete={registration.isDetailsComplete}
            ageRule={{
              minAge: event.minAge,
              maxAge: event.maxAge,
              asOf: event.startsAt ? toEventDate(event.startsAt) : today,
              today,
            }}
          />
          <CancelRegistration registrationId={registration.id} />
        </>
      )}
    </StepFrame>
  );
}
