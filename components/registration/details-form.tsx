"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, type HTMLInputTypeAttribute, useEffect, useState } from "react";
import { Button } from "@/components/button";
import { ErrorSummary, focusField } from "@/components/error-summary";
import { CheckboxField, SelectField, TextAreaField, TextField } from "@/components/field";
import { Notice } from "@/components/notice";
import { sendJson } from "@/lib/api-client";
import type { FieldErrors } from "@/lib/errors";
import { omitKey } from "@/lib/records";
import {
  ACKNOWLEDGED,
  type AgeRule,
  DETAIL_FIELDS,
  DETAIL_LABELS,
  DETAIL_OPTIONS,
  DETAIL_SECTIONS,
  type DetailField,
  type DetailSection,
  getMaxLength,
  isApplicable,
  isChoiceField,
  isOptionalDetail,
  readDetails,
  type RegistrationDetails,
  validateDetails,
} from "@/lib/registration/fields";
import styles from "./details-form.module.css";

type DetailsFormProps = {
  registrationId: string;
  initialDetails: RegistrationDetails;
  isComplete: boolean;
  ageRule: AgeRule;
};

type FieldSetup = {
  type?: HTMLInputTypeAttribute;
  autoComplete?: string;
  hint?: string;
  isWide?: boolean;
  isLong?: boolean;
};

const ADDRESS_HINT = "Street, city, state, and ZIP code.";
const MEDICATION_ACKNOWLEDGEMENT =
  "I or the child’s guardian on the day of the EnVision Conference need to, and will, complete the medication form.";

const FIELD_SETUP: Partial<Record<DetailField, FieldSetup>> = {
  participantDateOfBirth: { type: "date" },
  participantExpectedGraduation: { hint: "High school graduation year, if it applies." },
  participantEmail: { type: "email" },
  participantPhone: { type: "tel" },
  participantAddress: { hint: ADDRESS_HINT, isWide: true },
  dietaryRestrictions: { hint: "Kosher, halal, vegetarian, or others. Enter N/A if none.", isWide: true },
  dietaryDescription: { isWide: true, isLong: true },
  foodAllergies: { hint: "Nuts, dairy, eggs, soy, or others. Enter N/A if none.", isWide: true },
  otherAllergies: { hint: "Penicillin, latex, wasps, or others. Enter N/A if none.", isWide: true },
  healthConditions: { hint: "Heat intolerance, autism, asthma, or others we should know about. Enter N/A if none.", isWide: true, isLong: true },
  needsMedication: { isWide: true },
  medicationAcknowledgement: { isWide: true },
  schoolName: { hint: "For example, Reveille Intermediate School.", isWide: true },
  guardianFirstName: { autoComplete: "given-name" },
  guardianLastName: { autoComplete: "family-name" },
  guardianPhone: { type: "tel", autoComplete: "tel" },
  guardianAddress: { hint: ADDRESS_HINT, isWide: true },
  dropOffPhone: { type: "tel" },
  pickUpPhone: { type: "tel" },
};

const SECTION_INTROS: Partial<Record<DetailSection["key"], string>> = {
  health: "These answers help us plan meals and care for the participant, and give paramedics accurate information in an emergency.",
  school: "This helps us see which students and schools we’re reaching.",
  dayOf: "Tell us who will bring and collect the participant so check-in and check-out are safe.",
};

export function DetailsForm({ registrationId, initialDetails, isComplete, ageRule }: DetailsFormProps) {
  const router = useRouter();
  const [details, setDetails] = useState(initialDetails);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState<string>();
  const [pendingAction, setPendingAction] = useState<"draft" | "continue" | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isDraftSaved, setIsDraftSaved] = useState(false);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  function updateFields(changes: Partial<RegistrationDetails>) {
    const remainingErrors = Object.keys(changes).reduce(omitKey, errors);
    setDetails((current) => ({ ...current, ...changes }));
    setErrors(remainingErrors);
    if (Object.keys(remainingErrors).length === 0) setProblem(undefined);
    setIsDirty(true);
    setIsDraftSaved(false);
  }

  function updateField(field: DetailField, value: string) {
    updateFields({ [field]: value });
  }

  function copyGuardianContact(person: "dropOff" | "pickUp") {
    updateFields({
      [`${person}Name`]: `${details.guardianFirstName} ${details.guardianLastName}`.trim(),
      [`${person}Phone`]: details.guardianPhone,
    });
  }

  function showErrors(fieldErrors: FieldErrors, message: string) {
    setErrors(fieldErrors);
    setProblem(message);
    const firstInvalid = DETAIL_FIELDS.find((field) => fieldErrors[field]);
    if (firstInvalid) requestAnimationFrame(() => focusField(firstInvalid));
  }

  async function save(isDraft: boolean) {
    setProblem(undefined);
    if (!isDraft) {
      const fieldErrors = validateDetails(readDetails(details), ageRule);
      const count = Object.keys(fieldErrors).length;
      if (count > 0) {
        showErrors(fieldErrors, `${count === 1 ? "One answer needs" : `${count} answers need`} attention.`);
        return;
      }
    }
    setPendingAction(isDraft ? "draft" : "continue");
    const result = await sendJson(`/api/registrations/${registrationId}/details`, {
      method: "PUT",
      body: { details, isDraft },
    });
    if (!result.isOk) {
      setPendingAction(null);
      showErrors(result.fieldErrors, result.message);
      return;
    }
    setIsDirty(false);
    if (isDraft) {
      setPendingAction(null);
      setErrors({});
      setIsDraftSaved(true);
      router.refresh();
      return;
    }
    router.push(`/registrations/${registrationId}`);
    router.refresh();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void save(false);
  }

  function renderControl(field: DetailField) {
    const { type = "text", autoComplete = "off", hint, isLong } = FIELD_SETUP[field] ?? {};
    const shared = {
      id: field,
      name: field,
      label: DETAIL_LABELS[field],
      hint,
      isOptional: isOptionalDetail(field),
      value: details[field],
      error: errors[field],
    };
    if (field === "medicationAcknowledgement") {
      return (
        <>
          <p>
            If your child will require medication during the conference, SEC volunteers must administer the medication. Please check this medication form box to confirm that you or the child’s day-of guardian will complete the medication form on-site during check in. SEC will <strong>not</strong> be providing any medications. All medications must be provided by the child’s guardian.
          </p>
          <CheckboxField
            id={field}
            label={MEDICATION_ACKNOWLEDGEMENT}
            error={errors[field]}
            isChecked={details[field] === ACKNOWLEDGED}
            onChange={(isChecked) => updateField(field, isChecked ? ACKNOWLEDGED : "")}
          />
        </>
      );
    }
    if (isChoiceField(field)) {
      return (
        <SelectField
          {...shared}
          placeholder="Choose one"
          options={DETAIL_OPTIONS[field].map((option) => ({ value: option, label: option }))}
          onChange={(event) => updateField(field, event.target.value)}
        />
      );
    }
    if (isLong) {
      return (
        <TextAreaField
          {...shared}
          maxLength={getMaxLength(field)}
          onChange={(event) => updateField(field, event.target.value)}
        />
      );
    }
    return (
      <TextField
        {...shared}
        type={type}
        autoComplete={autoComplete}
        inputMode={field === "participantExpectedGraduation" ? "numeric" : undefined}
        max={type === "date" ? ageRule.today : undefined}
        maxLength={type === "date" ? undefined : getMaxLength(field)}
        onChange={(event) => updateField(field, event.target.value)}
      />
    );
  }

  function renderShortcuts(section: DetailSection["key"]) {
    if (section === "guardian") {
      return (
        <div className={styles.wide}>
          <Button
            variant="quiet"
            onClick={() => updateField("guardianAddress", details.participantAddress)}
            disabled={!details.participantAddress}
          >
            Use the participant’s address
          </Button>
        </div>
      );
    }
    if (section !== "dayOf") return null;
    return (
      <div className={`${styles.wide} actions`}>
        <Button variant="quiet" onClick={() => copyGuardianContact("dropOff")}>I’m dropping off</Button>
        <Button variant="quiet" onClick={() => copyGuardianContact("pickUp")}>I’m picking up</Button>
      </div>
    );
  }

  const errorItems = DETAIL_FIELDS.flatMap((field) =>
    errors[field] ? [{ fieldId: field, message: errors[field] }] : [],
  );

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {problem ? <ErrorSummary message={problem} items={errorItems} /> : null}
      {isComplete ? (
        <Notice>If you change something that appears on a completed form, that form will need to be signed again.</Notice>
      ) : null}
      {DETAIL_SECTIONS.map(({ key, title, fields }) => (
        <fieldset key={key} className={styles.group}>
          <legend>{title}</legend>
          {SECTION_INTROS[key] ? <p className={`${styles.wide} muted`}>{SECTION_INTROS[key]}</p> : null}
          {fields.map((field) =>
            isApplicable(field, details) ? (
              <div key={field} className={FIELD_SETUP[field]?.isWide ? styles.wide : undefined}>
                {renderControl(field)}
              </div>
            ) : null,
          )}
          {renderShortcuts(key)}
        </fieldset>
      ))}
      {isDraftSaved ? (
        <Notice tone="success" isLive>Progress saved. You can close this page and return with a new email link.</Notice>
      ) : null}
      <div className="actions">
        <Button type="submit" isPending={pendingAction === "continue"} disabled={pendingAction !== null} pendingLabel="Saving…">
          Save and continue
        </Button>
        {isComplete ? null : (
          <Button variant="secondary" onClick={() => void save(true)} isPending={pendingAction === "draft"} disabled={pendingAction !== null} pendingLabel="Saving…">
            Save progress
          </Button>
        )}
      </div>
    </form>
  );
}
