import type { FieldErrors } from "@/lib/errors";
import { formatIsoDate } from "@/lib/format";
import { isRecord, readString } from "@/lib/records";

export const DETAIL_SECTIONS = [
  {
    key: "participant",
    title: "Participant",
    fields: [
      "participantFirstName", "participantLastName", "participantDateOfBirth", "grade",
      "shirtSize", "participantExpectedGraduation", "participantEmail", "participantPhone",
      "participantAddress",
    ],
  },
  {
    key: "health",
    title: "Diet, Allergies, and Health",
    fields: [
      "dietaryRestrictions", "dietaryDescription", "foodAllergies", "otherAllergies",
      "healthConditions", "needsMedication", "medicationType", "medicationAcknowledgement",
    ],
  },
  {
    key: "school",
    title: "School and Outreach",
    fields: [
      "schoolName", "schoolType", "schoolTypeOther", "schoolSize", "schoolSizeOther",
      "referralSource", "referralSourceOther",
    ],
  },
  {
    key: "guardian",
    title: "Parent or Legal Guardian",
    fields: [
      "guardianFirstName", "guardianLastName", "guardianRelationship", "guardianPhone",
      "guardianAddress",
    ],
  },
  {
    key: "dayOf",
    title: "Drop-Off and Pickup",
    fields: ["dropOffName", "dropOffPhone", "pickUpName", "pickUpPhone"],
  },
] as const;

export type DetailSection = (typeof DETAIL_SECTIONS)[number];
export type DetailField = DetailSection["fields"][number];
export type RegistrationDetails = Record<DetailField, string>;

export const DETAIL_FIELDS: readonly DetailField[] = DETAIL_SECTIONS.flatMap(
  ({ fields }): readonly DetailField[] => fields,
);

export const ANSWER_FIELDS = [
  "grade", "shirtSize", "dietaryRestrictions", "dietaryDescription", "foodAllergies",
  "otherAllergies", "healthConditions", "needsMedication", "medicationType",
  "medicationAcknowledgement", "schoolName", "schoolType", "schoolTypeOther", "schoolSize",
  "schoolSizeOther", "referralSource", "referralSourceOther", "dropOffName", "dropOffPhone",
  "pickUpName", "pickUpPhone",
] as const satisfies readonly DetailField[];

export type AnswerField = (typeof ANSWER_FIELDS)[number];

export const DETAIL_LABELS: Record<DetailField, string> = {
  participantFirstName: "Participant’s first name",
  participantLastName: "Participant’s last name",
  participantDateOfBirth: "Participant’s date of birth",
  grade: "Grade level",
  shirtSize: "Shirt size",
  participantEmail: "Participant’s email",
  participantPhone: "Participant’s cell phone",
  participantExpectedGraduation: "Expected graduation year",
  participantAddress: "Participant’s permanent address",
  dietaryRestrictions: "Dietary restrictions",
  dietaryDescription: "Describe the dietary restrictions",
  foodAllergies: "Food allergies",
  otherAllergies: "Drug, contact, and insect allergies",
  healthConditions: "Health conditions or special needs",
  needsMedication: "Will the participant need medication during the conference?",
  medicationType: "Type of medication",
  medicationAcknowledgement: "Medication form at check-in",
  schoolName: "School name",
  schoolType: "School type",
  schoolTypeOther: "Other school type",
  schoolSize: "School size (total students)",
  schoolSizeOther: "Other school size",
  referralSource: "How did you hear about EnVision?",
  referralSourceOther: "Other way you heard about EnVision",
  guardianFirstName: "Your first name",
  guardianLastName: "Your last name",
  guardianRelationship: "Your relationship to the participant",
  guardianPhone: "Your phone number",
  guardianAddress: "Your address",
  dropOffName: "Name of person dropping off",
  dropOffPhone: "Drop-off person’s phone number",
  pickUpName: "Name of person picking up",
  pickUpPhone: "Pickup person’s phone number",
};

export const STAFF_DETAIL_LABELS: Record<DetailField, string> = {
  ...DETAIL_LABELS,
  dietaryDescription: "Description of the dietary restrictions",
  needsMedication: "Medication during the conference",
  referralSource: "Heard about EnVision from",
  referralSourceOther: "Other source",
  guardianFirstName: "Guardian’s first name",
  guardianLastName: "Guardian’s last name",
  guardianRelationship: "Relationship to the participant",
  guardianPhone: "Guardian’s phone number",
  guardianAddress: "Guardian’s address",
};

const OTHER = "Other";
const YES = "Yes";
export const ACKNOWLEDGED = "Confirmed";

export const DETAIL_OPTIONS = {
  grade: ["Kindergarten", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"],
  shirtSize: [
    "Youth S", "Youth M", "Youth L", "Youth XL", "Adult S", "Adult M", "Adult L", "Adult XL",
    "Adult XXL", "Adult XXXL",
  ],
  needsMedication: ["No", YES],
  medicationType: ["Over-the-counter", "Prescription-only", "Both"],
  medicationAcknowledgement: [ACKNOWLEDGED],
  schoolType: ["Public", "Private/Charter", "Homeschool", OTHER],
  schoolSize: [
    "Under 100", "100–250", "250–500", "500–1,000", "1,000–2,000", "Over 2,000", OTHER,
  ],
  referralSource: [
    "Child is a returning participant", "Word of mouth",
    "Social media (Instagram, Facebook, etc.)", "School announcement or teacher", OTHER,
  ],
  guardianRelationship: ["Parent", "Legal guardian"],
} as const satisfies Partial<Record<DetailField, readonly string[]>>;

export type ChoiceField = keyof typeof DETAIL_OPTIONS;

export function isChoiceField(field: DetailField): field is ChoiceField {
  return field in DETAIL_OPTIONS;
}

export function isNoneAnswer(value: string): boolean {
  return /^(n\/?a|none|no|not applicable)\.?$/i.test(value.trim());
}

const CONDITIONS: Partial<
  Record<DetailField, (details: RegistrationDetails) => boolean>
> = {
  dietaryDescription: ({ dietaryRestrictions }) =>
    dietaryRestrictions.trim() !== "" && !isNoneAnswer(dietaryRestrictions),
  medicationType: ({ needsMedication }) => needsMedication === YES,
  medicationAcknowledgement: ({ needsMedication }) => needsMedication === YES,
  schoolTypeOther: ({ schoolType }) => schoolType === OTHER,
  schoolSizeOther: ({ schoolSize }) => schoolSize === OTHER,
  referralSourceOther: ({ referralSource }) => referralSource === OTHER,
};

const changeList = new Intl.ListFormat("en-US", { type: "conjunction" });

export function describeChangedFields(fields: readonly DetailField[]): string {
  return changeList.format(
    fields.map((field) => {
      const label = DETAIL_LABELS[field];
      const lowercased = label.charAt(0).toLowerCase() + label.slice(1);
      return label.startsWith("Your") ? lowercased : `the ${lowercased}`;
    }),
  );
}

export function isApplicable(field: DetailField, details: RegistrationDetails): boolean {
  return CONDITIONS[field]?.(details) ?? true;
}

const DEFAULT_MAX_LENGTH = 40;
const MAX_LENGTHS: Partial<Record<DetailField, number>> = {
  participantDateOfBirth: 10,
  participantEmail: 60,
  participantPhone: 24,
  participantExpectedGraduation: 4,
  participantAddress: 90,
  dietaryRestrictions: 100,
  dietaryDescription: 500,
  foodAllergies: 100,
  otherAllergies: 200,
  healthConditions: 300,
  schoolName: 100,
  schoolTypeOther: 60,
  schoolSizeOther: 60,
  referralSourceOther: 100,
  guardianPhone: 24,
  guardianAddress: 90,
  dropOffName: 80,
  dropOffPhone: 24,
  pickUpName: 80,
  pickUpPhone: 24,
};

const OPTIONAL_FIELDS: ReadonlySet<DetailField> = new Set([
  "participantEmail",
  "participantPhone",
  "participantExpectedGraduation",
  "schoolSize",
]);

const NONE_ALLOWED_FIELDS: ReadonlySet<DetailField> = new Set([
  "dietaryRestrictions",
  "foodAllergies",
  "otherAllergies",
  "healthConditions",
]);

const PHONE_FIELDS = ["participantPhone", "guardianPhone", "dropOffPhone", "pickUpPhone"] as const;

const EMAIL_PATTERN = /^[^\s@<>"',;:\\()[\]]+@[^\s@<>"',;:\\()[\]]+\.[^\s@.<>"',;:\\()[\]]{2,}$/;
const MAX_EMAIL_LENGTH = 254;
const REPEATED_WHITESPACE = /\s+/g;
const CONTROL_CHARACTERS = /\p{Cc}/u;
const MIN_PHONE_DIGITS = 10;
const MAX_PHONE_DIGITS = 15;
const MAX_PLAUSIBLE_AGE = 120;
const MAX_YEARS_TO_GRADUATION = 25;

export type AgeRule = {
  minAge: number | null;
  maxAge: number | null;
  asOf: string;
  today: string;
};

export function isOptionalDetail(field: DetailField): boolean {
  return OPTIONAL_FIELDS.has(field);
}

export function getMaxLength(field: DetailField): number {
  return MAX_LENGTHS[field] ?? DEFAULT_MAX_LENGTH;
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  const isValid = email.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(email);
  return isValid ? email : null;
}

export function parseIsoDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  const isRealDate =
    !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  return isRealDate ? value : null;
}

export function calculateAge(dateOfBirth: string, asOf: string): number {
  const years = Number(asOf.slice(0, 4)) - Number(dateOfBirth.slice(0, 4));
  return asOf.slice(5) < dateOfBirth.slice(5) ? years - 1 : years;
}

export function readDetails(input: unknown): RegistrationDetails {
  const source = isRecord(input) ? input : {};
  const details = Object.fromEntries(
    DETAIL_FIELDS.map((field) => [
      field,
      readString(source, field).replace(REPEATED_WHITESPACE, " "),
    ]),
  ) as RegistrationDetails;
  for (const field of DETAIL_FIELDS) {
    if (!isApplicable(field, details)) details[field] = "";
  }
  return details;
}

export function validateDetailFormats(details: RegistrationDetails): FieldErrors {
  const errors: FieldErrors = {};
  for (const field of DETAIL_FIELDS) {
    const value = details[field];
    const isUnknownChoice =
      isChoiceField(field) &&
      value !== "" &&
      !DETAIL_OPTIONS[field].some((option) => option === value);
    if (value.length > getMaxLength(field)) {
      errors[field] = `Use ${getMaxLength(field)} characters or fewer.`;
    } else if (isUnknownChoice) {
      errors[field] = "Choose one of the listed answers.";
    } else if (CONTROL_CHARACTERS.test(value)) {
      errors[field] = "Remove line breaks or special control characters.";
    }
  }
  if (details.participantDateOfBirth && !parseIsoDate(details.participantDateOfBirth)) {
    errors.participantDateOfBirth = "Enter a real date of birth.";
  }
  return errors;
}

export function validateDetails(
  details: RegistrationDetails,
  ageRule: AgeRule,
): FieldErrors {
  const errors = validateDetailFormats(details);
  const addError = (field: DetailField, message: string | null) => {
    if (message && !errors[field]) errors[field] = message;
  };

  for (const field of DETAIL_FIELDS) {
    const isRequired = !OPTIONAL_FIELDS.has(field) && isApplicable(field, details);
    if (!details[field] && isRequired) addError(field, describeMissing(field));
  }
  if (details.participantEmail && !normalizeEmail(details.participantEmail)) {
    addError("participantEmail", "Enter an email like name@example.com.");
  }
  if (details.participantDateOfBirth) {
    addError(
      "participantDateOfBirth",
      describeAgeProblem(details.participantDateOfBirth, ageRule),
    );
  }
  for (const field of PHONE_FIELDS) addError(field, describePhoneProblem(details[field]));
  addError(
    "participantExpectedGraduation",
    describeGraduationProblem(details.participantExpectedGraduation, ageRule.today),
  );
  return errors;
}

function describeMissing(field: DetailField): string {
  if (field === "medicationAcknowledgement") {
    return "Confirm that the medication form will be completed at check-in.";
  }
  if (field === "dietaryDescription") {
    return "Describe the dietary restrictions, or enter N/A above if there are none.";
  }
  if (isChoiceField(field)) return "Choose an answer.";
  if (NONE_ALLOWED_FIELDS.has(field)) return "Enter an answer, or N/A if there are none.";
  const label = DETAIL_LABELS[field];
  const lowercased = label.charAt(0).toLowerCase() + label.slice(1);
  return label.startsWith("Your") ? `Enter ${lowercased}.` : `Enter the ${lowercased}.`;
}

function describePhoneProblem(value: string): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, "").length;
  const isValid =
    /^\+?[\d\s().-]+$/.test(value) &&
    digits >= MIN_PHONE_DIGITS &&
    digits <= MAX_PHONE_DIGITS;
  return isValid ? null : "Enter a phone number with area code, like 979-555-0100.";
}

function describeGraduationProblem(value: string, today: string): string | null {
  if (!value) return null;
  const year = Number(value);
  const currentYear = Number(today.slice(0, 4));
  const isValid =
    /^\d{4}$/.test(value) &&
    year >= currentYear &&
    year <= currentYear + MAX_YEARS_TO_GRADUATION;
  return isValid ? null : "Enter a four-digit year, or leave this blank.";
}

function describeAgeProblem(
  dateOfBirth: string,
  { minAge, maxAge, asOf, today }: AgeRule,
): string | null {
  if (!parseIsoDate(dateOfBirth)) return "Enter a real date of birth.";
  if (dateOfBirth > today || calculateAge(dateOfBirth, today) > MAX_PLAUSIBLE_AGE) {
    return "Check the year in this date of birth.";
  }
  const age = calculateAge(dateOfBirth, asOf);
  if (minAge !== null && age < minAge) {
    return `Participants must be at least ${minAge} on ${formatIsoDate(asOf)}. This participant will be ${age}.`;
  }
  if (maxAge !== null && age > maxAge) {
    return `Participants must be ${maxAge} or younger on ${formatIsoDate(asOf)}. This participant will be ${age}.`;
  }
  return null;
}

export function createDuplicateKey(details: RegistrationDetails): string {
  const normalizeName = (value: string) =>
    value
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, "");
  return [
    normalizeName(details.participantFirstName),
    normalizeName(details.participantLastName),
    details.participantDateOfBirth,
  ].join("|");
}
