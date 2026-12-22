import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createCsv } from "@/lib/csv";
import { getAvailability } from "@/lib/event-availability";
import { parseMoneyToCents, toEventDate } from "@/lib/format";
import { isAllowedMarketplaceUrl } from "@/lib/payments/adapters";
import {
  calculateAge,
  createDuplicateKey,
  normalizeEmail,
  parseIsoDate,
  describeChangedFields,
  readDetails,
  validateDetails,
} from "@/lib/registration/fields";
import { deriveRegistrationStatus, getCurrentStep } from "@/lib/registration/status";
import type { EventRecord } from "@/types/event";
import { SAMPLE_DETAILS } from "./fixtures";

const AGE_RULE = { minAge: 10, maxAge: 18, asOf: "2030-06-01", today: "2026-12-21" };
const COMPLETE_FORMS = {
  liability_waiver: "submitted",
  talent_release: "submitted",
  behavior_agreement: "accepted",
} as const;

describe("registration details", () => {
  it("accepts complete details", () => {
    assert.deepEqual(validateDetails(SAMPLE_DETAILS, AGE_RULE), {});
  });

  it("allows optional answers to be blank and reports missing required ones", () => {
    const errors = validateDetails(
      { ...SAMPLE_DETAILS, participantPhone: "", participantEmail: "", guardianPhone: "" },
      AGE_RULE,
    );
    assert.deepEqual(Object.keys(errors), ["guardianPhone"]);
  });

  it("asks follow-up questions only when they apply", () => {
    const applicable = readDetails({
      ...SAMPLE_DETAILS, dietaryDescription: "", medicationType: "",
      medicationAcknowledgement: "", schoolTypeOther: "",
    });
    assert.deepEqual(Object.keys(validateDetails(applicable, AGE_RULE)).sort(), [
      "dietaryDescription", "medicationAcknowledgement", "medicationType", "schoolTypeOther",
    ]);
    const cleared = readDetails({
      ...SAMPLE_DETAILS, dietaryRestrictions: "n/a", needsMedication: "No", schoolType: "Public",
    });
    assert.deepEqual(validateDetails(cleared, AGE_RULE), {});
    for (const field of ["dietaryDescription", "medicationType", "medicationAcknowledgement", "schoolTypeOther"] as const) {
      assert.equal(cleared[field], "");
    }
  });

  it("names changed answers in plain language", () => {
    assert.equal(
      describeChangedFields(["participantPhone", "guardianLastName", "foodAllergies"]),
      "the participant’s cell phone, your last name, and the food allergies",
    );
  });

  it("rejects choices that aren’t offered and invalid pickup phones", () => {
    const errors = validateDetails(
      { ...SAMPLE_DETAILS, grade: "9th", shirtSize: "Huge", pickUpPhone: "555" },
      AGE_RULE,
    );
    assert.deepEqual(Object.keys(errors).sort(), ["grade", "pickUpPhone", "shirtSize"]);
  });

  it("rejects impossible, future, and ineligible birth dates", () => {
    for (const participantDateOfBirth of ["2015-02-30", "2027-01-01", "2024-01-01", "2010-01-01"]) {
      const errors = validateDetails({ ...SAMPLE_DETAILS, participantDateOfBirth }, AGE_RULE);
      assert.ok(errors.participantDateOfBirth, participantDateOfBirth);
    }
  });

  it("explains an age problem with the event date and calculated age", () => {
    const rule = { ...AGE_RULE, minAge: 5, maxAge: 14 };
    const details = { ...SAMPLE_DETAILS, participantDateOfBirth: "2015-01-21" };
    assert.equal(
      validateDetails(details, rule).participantDateOfBirth,
      "Participants must be 14 or younger on 06/01/2030. This participant will be 15.",
    );
    assert.deepEqual(validateDetails(details, { ...rule, asOf: "2027-06-05" }), {});
  });

  it("calculates age on the birthday boundary", () => {
    assert.equal(calculateAge("2020-06-02", "2030-06-01"), 9);
    assert.equal(calculateAge("2020-06-01", "2030-06-01"), 10);
  });

  it("normalizes emails and rejects header injection", () => {
    assert.equal(normalizeEmail("  Guardian@Example.ORG "), "guardian@example.org");
    assert.equal(normalizeEmail("a@example.org\nBcc: b@example.org"), null);
    assert.equal(normalizeEmail("a@example.org,b@example.org"), null);
  });

  it("matches duplicates regardless of case, accents, and spacing", () => {
    const variant = { ...SAMPLE_DETAILS, participantFirstName: " ÁVERY", participantLastName: "sam-ple" };
    assert.equal(createDuplicateKey(variant), createDuplicateKey(SAMPLE_DETAILS));
  });

  it("parses only real ISO dates", () => {
    assert.equal(parseIsoDate("2028-02-29"), "2028-02-29");
    assert.equal(parseIsoDate("2027-02-29"), null);
    assert.equal(parseIsoDate("2/9/2027"), null);
  });
});

describe("registration status", () => {
  const base = {
    isCancelled: false,
    isDetailsComplete: true,
    documents: COMPLETE_FORMS,
    isReviewSubmitted: true,
    paymentStatus: "verified",
    hasSeat: true,
  } as const;

  it("confirms only with verified payment, usable forms, and a seat", () => {
    assert.equal(deriveRegistrationStatus(base), "confirmed");
    assert.equal(deriveRegistrationStatus({ ...base, hasSeat: false }), "payment_under_review");
    assert.equal(deriveRegistrationStatus({ ...base, paymentStatus: "reported" }), "payment_under_review");
    assert.equal(deriveRegistrationStatus({ ...base, paymentStatus: "failed" }), "payment_pending");
    const uploaded = { ...COMPLETE_FORMS, talent_release: "needs_review" } as const;
    assert.equal(deriveRegistrationStatus({ ...base, documents: uploaded }), "payment_under_review");
  });

  it("returns to forms when a form is rejected, even after payment", () => {
    const documents = { ...COMPLETE_FORMS, talent_release: "rejected" } as const;
    assert.equal(deriveRegistrationStatus({ ...base, documents }), "forms_pending");
    assert.equal(getCurrentStep({ status: "forms_pending", documents }), "documents");
  });

  it("keeps cancellation final", () => {
    assert.equal(deriveRegistrationStatus({ ...base, isCancelled: true }), "cancelled");
  });
});

describe("registration availability", () => {
  const event: EventRecord = {
    id: "1", slug: "e", name: "Event", isSynthetic: false, summary: null, startsAt: null,
    endsAt: null, locationName: null, locationAddress: null, eligibility: null, minAge: null,
    maxAge: null, contactEmail: null, itinerary: [], logistics: [], faqs: [],
    registrationEnabled: true, registrationOpensAt: null, registrationClosesAt: null,
    capacity: null, seatHoldHours: null, feeCents: 2500, currency: "USD",
    paymentMode: "marketplace_redirect", marketplaceUrl: null,
  };
  const ready = {
    event, isDemo: false, hasApprovedDocuments: true, isStorageConfigured: true, now: new Date(),
  };

  it("opens only when every production requirement is met", () => {
    assert.equal(getAvailability(ready).isOpen, true);
    assert.equal(getAvailability({ ...ready, hasApprovedDocuments: false }).isOpen, false);
    assert.equal(getAvailability({ ...ready, isStorageConfigured: false }).isOpen, false);
    assert.equal(getAvailability({ ...ready, event: { ...event, feeCents: null } }).isOpen, false);
    assert.equal(getAvailability({ ...ready, event: { ...event, isSynthetic: true } }).isOpen, false);
    assert.equal(getAvailability({ ...ready, event: null }).isOpen, false);
  });

  it("enforces the registration window", () => {
    const closed = { ...event, registrationClosesAt: new Date(Date.now() - 1000) };
    const future = { ...event, registrationOpensAt: new Date(Date.now() + 60_000) };
    assert.equal(getAvailability({ ...ready, event: closed }).isOpen, false);
    assert.equal(getAvailability({ ...ready, event: future }).isOpen, false);
  });
});

describe("shared utilities", () => {
  it("neutralizes spreadsheet formulas and quotes cells", () => {
    assert.equal(createCsv(["A", "B"], [["=1+1", 'say "hi", ok']]), 'A,B\r\n\'=1+1,"say ""hi"", ok"');
  });

  it("parses money exactly", () => {
    assert.equal(parseMoneyToCents("$25.10"), 2510);
    assert.equal(parseMoneyToCents("25.1"), null);
    assert.equal(parseMoneyToCents("-25"), null);
  });

  it("uses the event time zone for dates", () => {
    assert.equal(toEventDate(new Date("2027-01-02T03:00:00Z")), "2027-01-01");
  });

  it("only redirects to approved payment hosts", () => {
    assert.equal(isAllowedMarketplaceUrl("https://shop.flywire.com/item"), true);
    for (const url of [
      "http://shop.flywire.com", "https://flywire.com.evil.example", "https://evilflywire.com",
      "javascript:alert(1)", "https://user@shop.flywire.com", null,
    ]) {
      assert.equal(isAllowedMarketplaceUrl(url), false, String(url));
    }
  });
});
