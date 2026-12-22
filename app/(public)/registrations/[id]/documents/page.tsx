import type { Metadata } from "next";
import { DocumentStation, type StationDocument } from "@/components/documents/document-station";
import { Notice } from "@/components/notice";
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
    const { status, reviewNote, resignFields } = registration.documents[kind];
    return {
      kind,
      status,
      reviewNote,
      resignFields,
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
  const resignCount = documents.filter(({ resignFields }) => resignFields !== null).length;
  const completeCount = documents.filter(({ status }) => isDocumentComplete(status)).length;

  return (
    <StepFrame
      step="documents"
      context={context}
      title="Required Forms"
      intro="Complete these in any order. The participant and a parent or legal guardian each sign every form."
    >
      {resignCount > 0 ? (
        <Notice tone="warning" title={`${resignCount === 1 ? "One form needs" : `${resignCount} forms need`} to be signed again`}>
          <p>You changed details that appear on {resignCount === 1 ? "a signed form" : "signed forms"}. The participant and a parent or legal guardian need to sign {resignCount === 1 ? "it" : "them"} again before you can continue.</p>
        </Notice>
      ) : null}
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
