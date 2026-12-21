import type { Metadata } from "next";
import { DocumentStation, type StationDocument } from "@/components/documents/document-station";
import { loadStep, StepFrame } from "@/components/registration/step-page";
import { getDatabase } from "@/lib/db";
import { buildPrefilledValues, getSuggestedAnswers } from "@/lib/documents/definitions";
import { DOCUMENT_KINDS, isDocumentComplete } from "@/lib/documents/kinds";
import {
  getDefinitionForTemplate,
  getDraftAnswers,
  getSignerNames,
  getTemplates,
} from "@/lib/documents/service";
import { toEventDate } from "@/lib/format";
import { isPaymentSettledOrReported } from "@/lib/registration/status";

export const metadata: Metadata = { title: "Required Forms" };

export default async function DocumentsPage({ params }: PageProps<"/registrations/[id]/documents">) {
  const context = await loadStep((await params).id, "documents");
  const { registration } = context;
  const [templates, drafts] = await Promise.all([
    getTemplates(getDatabase(), registration.eventId),
    getDraftAnswers(registration.id),
  ]);
  const isPaymentLocked = isPaymentSettledOrReported(registration.payment.status);
  const documents = DOCUMENT_KINDS.map((kind): StationDocument => {
    const template = templates[kind];
    const definition = template && getDefinitionForTemplate(template);
    const suggested = definition ? getSuggestedAnswers(registration.details, definition) : {};
    const { status, reviewNote } = registration.documents[kind];
    return {
      kind,
      status,
      reviewNote,
      isLocked: isPaymentLocked && isDocumentComplete(status),
      template: template && definition && {
        versionLabel: template.versionLabel,
        isSynthetic: template.source === "synthetic",
        isApproved: template.isApproved,
        canSignInApp: template.canSignInApp,
        canUpload: template.canUpload,
        fields: definition.fields,
      },
      draftAnswers: drafts[kind] ?? suggested,
    };
  });
  const completeCount = documents.filter(({ status }) => isDocumentComplete(status)).length;

  return (
    <StepFrame
      step="documents"
      context={context}
      title="Required Forms"
      intro="Complete these in any order. The participant and a parent or legal guardian each sign every form."
    >
      <DocumentStation
        registrationId={registration.id}
        reference={registration.reference}
        documents={documents}
        completeCount={completeCount}
        prefilled={buildPrefilledValues(registration.details, toEventDate(new Date()))}
        signerNames={getSignerNames(registration.details)}
      />
    </StepFrame>
  );
}
