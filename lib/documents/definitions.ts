import type { DocumentKind } from "@/lib/documents/kinds";
import {
  type DetailField,
  isNoneAnswer,
  type RegistrationDetails,
} from "@/lib/registration/fields";

export type FieldRect = { x: number; y: number; width: number; height: number };

export type PrefilledValue =
  | "participantName"
  | "participantDateOfBirth"
  | "participantPhone"
  | "participantEmail"
  | "participantExpectedGraduation"
  | "participantAddress"
  | "guardianName"
  | "guardianRelationship"
  | "guardianAddress"
  | "signedDate"
  | "signedDay"
  | "signedMonth"
  | "signedYear";

export type Signer = "participant" | "guardian";

type BaseField = { key: string; label: string; page: number; rect: FieldRect };
export type PrefilledField = BaseField & { input: "prefilled"; value: PrefilledValue };
export type SignatureField = BaseField & { input: "signature"; signer: Signer };
export type YesNoField = BaseField & { input: "yes_no" };
export type TextField = BaseField & {
  input: "text";
  requiredWhenYes: string;
  maxLength: number;
};

export type DocumentField = PrefilledField | SignatureField | YesNoField | TextField;

export type DocumentDefinition = {
  pageCount: number;
  officialSha256: string;
  fields: readonly DocumentField[];
};

export const PAGE_WIDTH = 612;
export const PAGE_HEIGHT = 792;

const LIST_ANSWER_MAX_LENGTH = 100;
const LINE_HEIGHT = 16;

function rect(x: number, y: number, width: number, height = LINE_HEIGHT): FieldRect {
  return { x, y, width, height };
}

const LAYOUT_2026: Record<DocumentKind, DocumentDefinition> = {
  liability_waiver: {
    pageCount: 2,
    officialSha256: "99832a813b10bd9764f47c2449e1868988debd36d9c15147aa567545b913b934",
    fields: [
      { key: "signedDay", label: "Day signed", input: "prefilled", value: "signedDay", page: 1, rect: rect(168, 424, 36) },
      { key: "signedMonth", label: "Month signed", input: "prefilled", value: "signedMonth", page: 1, rect: rect(241, 424, 151) },
      { key: "signedYear", label: "Year signed", input: "prefilled", value: "signedYear", page: 1, rect: rect(417, 424, 36) },
      { key: "participantSignature", label: "Participant signature", input: "signature", signer: "participant", page: 1, rect: rect(214, 401, 269, 20) },
      { key: "participantName", label: "Participant’s printed name", input: "prefilled", value: "participantName", page: 1, rect: rect(178, 378, 305) },
      { key: "participantDateOfBirth", label: "Participant’s date of birth", input: "prefilled", value: "participantDateOfBirth", page: 1, rect: rect(236, 355, 247) },
      { key: "guardianSignature", label: "Parent or legal guardian signature", input: "signature", signer: "guardian", page: 1, rect: rect(282, 332, 201, 20) },
      { key: "guardianName", label: "Parent or legal guardian printed name", input: "prefilled", value: "guardianName", page: 1, rect: rect(299, 298, 183) },
    ],
  },
  talent_release: {
    pageCount: 1,
    officialSha256: "e3c5053cb083561b7ade5d87d085422d522ed29da6295c09247c36014e63d72d",
    fields: [
      { key: "participantSignature", label: "Participant signature", input: "signature", signer: "participant", page: 0, rect: rect(72, 340, 230, 26) },
      { key: "participantSignedDate", label: "Date", input: "prefilled", value: "signedDate", page: 0, rect: rect(361, 340, 120) },
      { key: "participantName", label: "Participant’s printed name", input: "prefilled", value: "participantName", page: 0, rect: rect(72, 305, 230) },
      { key: "participantPhone", label: "Cell phone", input: "prefilled", value: "participantPhone", page: 0, rect: rect(361, 305, 120) },
      { key: "participantEmail", label: "Email address", input: "prefilled", value: "participantEmail", page: 0, rect: rect(72, 269, 230) },
      { key: "participantExpectedGraduation", label: "Expected graduation, if applicable", input: "prefilled", value: "participantExpectedGraduation", page: 0, rect: rect(361, 269, 120) },
      { key: "participantAddress", label: "Permanent address", input: "prefilled", value: "participantAddress", page: 0, rect: rect(72, 236, 359) },
      { key: "guardianSignature", label: "Parent/guardian signature", input: "signature", signer: "guardian", page: 0, rect: rect(72, 165, 230, 26) },
      { key: "guardianSignedDate", label: "Date", input: "prefilled", value: "signedDate", page: 0, rect: rect(398, 165, 119) },
      { key: "guardianName", label: "Parent/guardian printed name", input: "prefilled", value: "guardianName", page: 0, rect: rect(72, 130, 230) },
      { key: "guardianRelationship", label: "Relationship", input: "prefilled", value: "guardianRelationship", page: 0, rect: rect(398, 130, 119) },
      { key: "guardianAddress", label: "Parent/guardian address", input: "prefilled", value: "guardianAddress", page: 0, rect: rect(72, 84, 359) },
    ],
  },
  behavior_agreement: {
    pageCount: 1,
    officialSha256: "8e65d56b71b54a87ecc8f9df2131cd620f4adc5145ca17b30ec36e803c26cbcf",
    fields: [
      { key: "participantSignature", label: "Student signature", input: "signature", signer: "participant", page: 0, rect: rect(56, 485, 118, 28) },
      { key: "participantName", label: "Student name", input: "prefilled", value: "participantName", page: 0, rect: rect(230, 485, 129) },
      { key: "participantSignedDate", label: "Date", input: "prefilled", value: "signedDate", page: 0, rect: rect(415, 485, 124) },
      { key: "guardianSignature", label: "Parent signature", input: "signature", signer: "guardian", page: 0, rect: rect(56, 425, 118, 28) },
      { key: "guardianName", label: "Parent name", input: "prefilled", value: "guardianName", page: 0, rect: rect(230, 425, 129) },
      { key: "guardianSignedDate", label: "Date", input: "prefilled", value: "signedDate", page: 0, rect: rect(415, 425, 124) },
      { key: "needsSpecialServices", label: "Does the student require any special services?", input: "yes_no", page: 0, rect: rect(282, 335, 28) },
      { key: "specialServices", label: "Please list the special services", input: "text", requiredWhenYes: "needsSpecialServices", maxLength: LIST_ANSWER_MAX_LENGTH, page: 0, rect: rect(143, 320, 400) },
      { key: "hasFoodAllergies", label: "Does the student have any food allergies?", input: "yes_no", page: 0, rect: rect(270, 290, 28) },
      { key: "foodAllergies", label: "Please list the food allergies", input: "text", requiredWhenYes: "hasFoodAllergies", maxLength: LIST_ANSWER_MAX_LENGTH, page: 0, rect: rect(143, 276, 400) },
      { key: "hasMedicationAllergies", label: "Is your student allergic to any medication?", input: "yes_no", page: 0, rect: rect(526, 246, 19) },
      { key: "medicationAllergies", label: "Please list the medication allergies", input: "text", requiredWhenYes: "hasMedicationAllergies", maxLength: LIST_ANSWER_MAX_LENGTH, page: 0, rect: rect(143, 231, 405) },
    ],
  },
};

type FormEdition = {
  versionLabel: string;
  templateFolder: string;
  documents: Record<DocumentKind, DocumentDefinition>;
};

const FORM_EDITIONS = {
  "layout-2026": {
    versionLabel: "2026 edition",
    templateFolder: "templates/official-2026",
    documents: LAYOUT_2026,
  },
} satisfies Record<string, FormEdition>;

export const CURRENT_DEFINITION_KEY: keyof typeof FORM_EDITIONS = "layout-2026";
export const CURRENT_EDITION: FormEdition = FORM_EDITIONS[CURRENT_DEFINITION_KEY];

export function getDocumentDefinition(
  definitionKey: string,
  kind: DocumentKind,
): DocumentDefinition {
  const editions: Record<string, FormEdition | undefined> = FORM_EDITIONS;
  const edition = editions[definitionKey];
  if (!edition) throw new Error("Unknown document definition");
  return edition.documents[kind];
}

const PREFILLED_SOURCES: Record<PrefilledValue, readonly DetailField[]> = {
  participantName: ["participantFirstName", "participantLastName"],
  participantDateOfBirth: ["participantDateOfBirth"],
  participantPhone: ["participantPhone"],
  participantEmail: ["participantEmail"],
  participantExpectedGraduation: ["participantExpectedGraduation"],
  participantAddress: ["participantAddress"],
  guardianName: ["guardianFirstName", "guardianLastName"],
  guardianRelationship: ["guardianRelationship"],
  guardianAddress: ["guardianAddress"],
  signedDate: [],
  signedDay: [],
  signedMonth: [],
  signedYear: [],
};

const SUGGESTION_SOURCES: Record<string, DetailField> = {
  hasFoodAllergies: "foodAllergies",
  foodAllergies: "foodAllergies",
  hasMedicationAllergies: "otherAllergies",
};

export function getSourceFields({ fields }: DocumentDefinition): Set<DetailField> {
  return new Set(
    fields.flatMap((field) => {
      if (field.input === "prefilled") return PREFILLED_SOURCES[field.value];
      const source = SUGGESTION_SOURCES[field.key];
      return source ? [source] : [];
    }),
  );
}

export function getSuggestedAnswers(
  { foodAllergies, otherAllergies }: RegistrationDetails,
  { fields }: DocumentDefinition,
): Record<string, string> {
  const suggestions: Record<string, string> = {};
  if (foodAllergies) {
    const hasNone = isNoneAnswer(foodAllergies);
    suggestions.hasFoodAllergies = hasNone ? "No" : "Yes";
    suggestions.foodAllergies = hasNone ? "" : foodAllergies;
  }
  if (isNoneAnswer(otherAllergies)) suggestions.hasMedicationAllergies = "No";
  const keys = new Set(fields.map(({ key }) => key));
  return Object.fromEntries(Object.entries(suggestions).filter(([key]) => keys.has(key)));
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December",
];

export function buildPrefilledValues(
  details: RegistrationDetails,
  signedOn: string,
): Record<PrefilledValue, string> {
  const [year, month, day] = signedOn.split("-");
  const formatDate = (value: string) => {
    const [birthYear, birthMonth, birthDay] = value.split("-");
    return `${birthMonth}/${birthDay}/${birthYear}`;
  };
  return {
    participantName: `${details.participantFirstName} ${details.participantLastName}`,
    participantDateOfBirth: formatDate(details.participantDateOfBirth),
    participantPhone: details.participantPhone,
    participantEmail: details.participantEmail,
    participantExpectedGraduation: details.participantExpectedGraduation,
    participantAddress: details.participantAddress,
    guardianName: `${details.guardianFirstName} ${details.guardianLastName}`,
    guardianRelationship: details.guardianRelationship,
    guardianAddress: details.guardianAddress,
    signedDate: `${month}/${day}/${year}`,
    signedDay: String(Number(day)),
    signedMonth: MONTH_NAMES[Number(month) - 1],
    signedYear: year.slice(2),
  };
}
