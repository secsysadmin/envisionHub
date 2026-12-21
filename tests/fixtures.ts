import type { DocumentSubmission } from "@/lib/documents/submission";
import type { RegistrationDetails } from "@/lib/registration/fields";

export const SAMPLE_DETAILS: RegistrationDetails = {
  participantFirstName: "Avery",
  participantLastName: "Sample",
  participantDateOfBirth: "2016-03-14",
  participantEmail: "avery@example.org",
  participantPhone: "979-555-0100",
  participantExpectedGraduation: "2034",
  participantAddress: "100 Example Street, Sampletown, TX 77000",
  guardianFirstName: "Jordan",
  guardianLastName: "Sample",
  guardianRelationship: "Parent",
  guardianPhone: "979-555-0101",
  guardianAddress: "100 Example Street, Sampletown, TX 77000",
  grade: "5th",
  shirtSize: "Youth L",
  dietaryRestrictions: "Vegetarian",
  dietaryDescription: "Eats eggs and dairy",
  foodAllergies: "Peanuts",
  otherAllergies: "N/A",
  healthConditions: "Asthma",
  needsMedication: "Yes",
  medicationType: "Prescription-only",
  medicationAcknowledgement: "Confirmed",
  schoolName: "Sample Intermediate School",
  schoolType: "Other",
  schoolTypeOther: "Microschool",
  schoolSize: "",
  schoolSizeOther: "",
  referralSource: "Word of mouth",
  referralSourceOther: "",
  dropOffName: "Jordan Sample",
  dropOffPhone: "979-555-0101",
  pickUpName: "Riley Sample",
  pickUpPhone: "979-555-0102",
};

export const SAMPLE_SUBMISSION: DocumentSubmission = {
  answers: {
    needsSpecialServices: "No",
    specialServices: "",
    hasFoodAllergies: "Yes",
    foodAllergies: "Peanuts",
    hasMedicationAllergies: "No",
    medicationAllergies: "",
  },
  signatures: {
    participant: {
      kind: "drawn",
      strokes: [[[40, 120], [120, 30], [190, 140], [280, 50], [400, 100]]],
    },
    guardian: { kind: "typed", name: "Jordan Sample" },
  },
};
