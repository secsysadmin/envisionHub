"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/button";
import type { StationDocument, StationTemplate } from "@/components/documents/document-station";
import { FieldOverlay, type OverlayValue } from "@/components/documents/field-overlay";
import { FullDialog } from "@/components/documents/full-dialog";
import { PdfViewer } from "@/components/documents/pdf-viewer";
import { SignatureField } from "@/components/documents/signature-field";
import { UploadForm } from "@/components/documents/upload-form";
import { ErrorSummary, focusField } from "@/components/error-summary";
import { CheckboxField, TextField } from "@/components/field";
import fieldStyles from "@/components/field.module.css";
import { Notice } from "@/components/notice";
import { sendJson } from "@/lib/api-client";
import type { DocumentField, PrefilledValue, Signer } from "@/lib/documents/definitions";
import { DOCUMENT_LABELS } from "@/lib/documents/kinds";
import {
  type DocumentAnswers,
  type Signature,
  SIGNING_ATTESTATION,
} from "@/lib/documents/submission";
import type { FieldErrors } from "@/lib/errors";
import { omitKey } from "@/lib/records";
import styles from "./document-workspace.module.css";

type DocumentWorkspaceProps = {
  registrationId: string;
  document: StationDocument;
  template: StationTemplate;
  prefilled: Record<PrefilledValue, string>;
  signerNames: Record<Signer, string>;
  onClose: () => void;
  onSaved: (message: string) => void;
};

const DATE_VALUES: PrefilledValue[] = ["signedDate", "signedDay", "signedMonth", "signedYear"];

export function DocumentWorkspace({
  registrationId,
  document: { kind, draftAnswers, status },
  template,
  prefilled,
  signerNames,
  onClose,
  onSaved,
}: DocumentWorkspaceProps) {
  const [answers, setAnswers] = useState<DocumentAnswers>(draftAnswers);
  const [signatures, setSignatures] = useState<Record<Signer, Signature | null>>({
    participant: null,
    guardian: null,
  });
  const [isAttested, setIsAttested] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState<string>();
  const [pendingAction, setPendingAction] = useState<"draft" | "complete" | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isConfirmingClose, setIsConfirmingClose] = useState(false);

  const label = DOCUMENT_LABELS[kind];
  const baseUrl = `/api/registrations/${registrationId}/documents/${kind}`;
  const hasQuestions = template.fields.some(({ input }) => input === "yes_no");
  const canSaveDraft = hasQuestions && ["incomplete", "in_progress"].includes(status);
  const visiblePrefilled = getUniquePrefilledFields(template.fields);

  function clearError(key: string) {
    setErrors((current) => omitKey(current, key));
    setIsDirty(true);
  }

  function updateAnswer(key: string, value: string) {
    setAnswers((current) => ({ ...current, [key]: value }));
    clearError(key);
  }

  function updateSignature(signer: Signer, signature: Signature | null) {
    setSignatures((current) => ({ ...current, [signer]: signature }));
    clearError(`${signer}Signature`);
  }

  function requestClose() {
    if (isDirty) setIsConfirmingClose(true);
    else onClose();
  }

  function getOverlayValue(field: DocumentField): OverlayValue {
    if (field.input === "prefilled") return { text: prefilled[field.value] };
    if (field.input === "signature") return { signature: signatures[field.signer] };
    if (field.input === "text" && answers[field.requiredWhenYes] !== "Yes") return { text: "" };
    return { text: answers[field.key] ?? "" };
  }

  async function saveDraft() {
    setPendingAction("draft");
    const result = await sendJson(`${baseUrl}/draft`, { method: "PUT", body: { answers } });
    setPendingAction(null);
    if (result.isOk) onSaved(`${label} draft saved.`);
    else setProblem(result.message);
  }

  async function handleComplete(event: FormEvent) {
    event.preventDefault();
    setProblem(undefined);
    setPendingAction("complete");
    const result = await sendJson(`${baseUrl}/submit`, {
      body: { answers, signatures, isAttested },
    });
    setPendingAction(null);
    if (result.isOk) {
      onSaved(`${label} completed.`);
      return;
    }
    setErrors(result.fieldErrors);
    setProblem(result.message);
    const firstInvalid = [...template.fields.map(({ key }) => key), "isAttested"].find(
      (key) => result.fieldErrors[key],
    );
    if (firstInvalid) requestAnimationFrame(() => focusField(firstInvalid));
  }

  const errorItems = Object.entries(errors).map(([fieldId, message]) => ({ fieldId, message }));

  return (
    <FullDialog title={label} onRequestClose={requestClose}>
      <div className={styles.workspace}>
        <PdfViewer
          fileUrl={`${baseUrl}/template`}
          label={`${label} document`}
          renderOverlay={(pageIndex) => (
            <FieldOverlay
              fields={template.fields.filter(({ page }) => page === pageIndex)}
              getValue={getOverlayValue}
            />
          )}
        />
        <div className={styles.panel}>
          <form onSubmit={handleComplete} noValidate className={styles.form}>
            {template.isApproved ? (
              <p className="muted">{template.versionLabel}</p>
            ) : (
              <Notice tone="warning" title={template.isSynthetic ? "Synthetic sample, not an official form" : `${template.versionLabel}, demo use only`}>
                <p>
                  {template.isSynthetic
                    ? "This stand-in has no legal wording. It only demonstrates the steps."
                    : "This edition hasn’t been approved for the current event. Copies completed here aren’t valid."}
                </p>
              </Notice>
            )}
            {problem ? <ErrorSummary message={problem} items={errorItems} /> : null}

            <section>
              <h3>Filled in from your registration</h3>
              <dl className={styles.prefilled}>
                {visiblePrefilled.map((field) => (
                  <div key={field.key} id={field.key} tabIndex={-1}>
                    <dt>{field.label}</dt>
                    <dd>{prefilled[field.value] || <span className="muted">Left blank</span>}</dd>
                  </div>
                ))}
                <div>
                  <dt>Date signed</dt>
                  <dd>{prefilled.signedDate}</dd>
                </div>
              </dl>
              <p className={styles.hint}>To change these, close this form and edit the participant and guardian details.</p>
            </section>

            {template.canSignInApp ? (
              <>
                {hasQuestions ? (
                  <section className={styles.section}>
                    <h3>Special requirements and allergies</h3>
                    <p className={styles.hint}>Allergy answers start from your registration. Check them before signing.</p>
                    {template.fields.map((field) => {
                      if (field.input === "yes_no") {
                        return (
                          <YesNoQuestion
                            key={field.key}
                            id={field.key}
                            label={field.label}
                            value={answers[field.key]}
                            error={errors[field.key]}
                            onChange={(value) => updateAnswer(field.key, value)}
                          />
                        );
                      }
                      if (field.input !== "text" || answers[field.requiredWhenYes] !== "Yes") return null;
                      return (
                        <TextField
                          key={field.key}
                          id={field.key}
                          label={field.label}
                          hint={`Up to ${field.maxLength} characters fit on the form.`}
                          maxLength={field.maxLength}
                          autoComplete="off"
                          value={answers[field.key] ?? ""}
                          error={errors[field.key]}
                          onChange={(event) => updateAnswer(field.key, event.target.value)}
                        />
                      );
                    })}
                  </section>
                ) : null}
                <section className={styles.section}>
                  <h3>Signatures</h3>
                  {template.fields.map((field) =>
                    field.input === "signature" ? (
                      <SignatureField
                        key={field.key}
                        id={field.key}
                        label={field.label}
                        signerName={signerNames[field.signer]}
                        value={signatures[field.signer]}
                        error={errors[field.key]}
                        onChange={(signature) => updateSignature(field.signer, signature)}
                      />
                    ) : null,
                  )}
                  <CheckboxField
                    id="isAttested"
                    label={SIGNING_ATTESTATION}
                    isChecked={isAttested}
                    error={errors.isAttested}
                    onChange={(isChecked) => {
                      setIsAttested(isChecked);
                      clearError("isAttested");
                    }}
                  />
                </section>
                <div className="actions">
                  <Button type="submit" isPending={pendingAction === "complete"} disabled={pendingAction !== null} pendingLabel="Saving form…">
                    Save completed form
                  </Button>
                  {canSaveDraft ? (
                    <Button variant="secondary" onClick={saveDraft} isPending={pendingAction === "draft"} disabled={pendingAction !== null} pendingLabel="Saving…">
                      Save draft
                    </Button>
                  ) : null}
                  <Button variant="quiet" onClick={requestClose} disabled={pendingAction !== null}>Cancel</Button>
                </div>
                {canSaveDraft ? <p className={styles.hint}>Drafts keep your answers, not signatures.</p> : null}
              </>
            ) : null}
          </form>
          {template.canUpload ? (
            <UploadForm
              baseUrl={baseUrl}
              onUploaded={() => onSaved(`${label} uploaded for staff review.`)}
            />
          ) : null}
        </div>
      </div>
      {isConfirmingClose ? (
        <div className={styles.closeConfirm} role="alertdialog" aria-label="Unsaved changes">
          <p>Close without saving? Your unsaved answers and signatures will be lost.</p>
          <div className="actions">
            <Button autoFocus onClick={() => setIsConfirmingClose(false)}>Keep editing</Button>
            <Button variant="secondary" onClick={onClose}>Close without saving</Button>
          </div>
        </div>
      ) : null}
    </FullDialog>
  );
}

function getUniquePrefilledFields(fields: readonly DocumentField[]) {
  return fields.flatMap((field) =>
    field.input === "prefilled" && !DATE_VALUES.includes(field.value) ? [field] : [],
  );
}

type YesNoQuestionProps = {
  id: string;
  label: string;
  value?: string;
  error?: string;
  onChange: (value: string) => void;
};

function YesNoQuestion({ id, label, value, error, onChange }: YesNoQuestionProps) {
  return (
    <fieldset className={styles.question} aria-describedby={error ? `${id}-error` : undefined}>
      <legend>{label}</legend>
      <div>
        {["Yes", "No"].map((option, index) => (
          <label key={option}>
            <input
              type="radio"
              id={index === 0 ? id : undefined}
              name={id}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {option}
          </label>
        ))}
      </div>
      {error ? <p id={`${id}-error`} className={fieldStyles.error}>{error}</p> : null}
    </fieldset>
  );
}
