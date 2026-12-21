# Product — EnVision Hub

## Purpose and users

EnVision is an SEC event for youth participants to explore STEM and engineering. The standalone hub replaces the fragmented journey between registration, separate documents and Flywire with a single guided workflow. Parents/legal guardians are the principal registrants; approved EnVision/SEC staff manage operations. Participants may be minors, so privacy, appropriate consent and trust are more important than convenience alone.

## Confirmed requirements from the meeting

- Make registration more structured (station-based).
- Provide one central location for the Liability Waiver, Talent Release and Behavioral Agreement.
- Enable in-site PDF preview/completion via a pop-up or equivalent responsive workspace rather than requiring separate PDF tabs.
- Bring Flywire into the registration experience; investigate whether payment can happen in a smaller embedded interface instead of a separate tab. Peyton raised concerns about the existing SEC payment arrangement.
- Tentative readiness deadline: January 23, 2027; target a functional baseline in late December or early January.
- Follow the visual language and engineering conventions of existing SEC applications.

The historical Google Form provided by the EnVision leads is the field source of truth. Its link should be shared with authorized developers privately, not published in this public repository. Obtain the current PDFs before production. Do not use prior-year dates, fees, policies or forms as current. Confirm whether multiple participants per guardian, capacity/waitlist, sessions, school/group registration, or media opt-out are required.

## MVP and proposed supporting capabilities

| Stage | Required behavior |
| --- | --- |
| Event information | Approved event description, eligibility, location, time, deadline, fee, itinerary and contact. Values are configurable. |
| Participant / guardian | Match approved source fields, validate on client and server, save registration progress, verify guardian access. |
| Documents | One independently tracked record per required document and participant; preview official wording, complete required fields, obtain approved signatures, validate, save privately, review/download through authorized access. |
| Review | Show required information, three completion states, approved amount, and direct edit actions. |
| Payment | Save registration before launching Flywire; link from a single payment station. Verify before confirming. |
| Confirmation / resume | Show truthful status and appropriate next steps. Offer secure expiring guardian self-service access. |
| Staff workspace (recommended) | Authorized staff review registrations, document and payment status, reconcile provider evidence and export minimum required data. |

No full CMS, mass-email broadcasts, check-in, historical analytics, or complex session scheduling is required for the first release unless leads explicitly add it. Optional enhancements should not block MVP.

## Data and state

Proposed entities: events, guardians, participants, registrations, versioned form templates, completed registration forms, payments, staff/roles and audit events. Use opaque IDs, approved event configuration, integer cents, private file keys, clear timestamps and transactional constraints. Keep real data segregated from development.

Maintain separate authoritative registration, document and payment states. Example registration states: draft, forms_pending, payment_pending, payment_under_review, confirmed, cancelled. Example document states: incomplete, submitted, accepted / needs_review (only if human review is required). Example payment states: not_started, pending, verified, failed, cancelled, refunded (where supported). These are proposed labels, not mandated provider status strings. Derive confirmation on the server from approved criteria, not the current wizard step. An edit to a signed document or its legally relevant information requires the necessary re-signing and validation under the approved process. Free events, if approved, use an explicit not-required payment state. Preserve audit history without exposing personal data in logs.

Capacity/duplicate policies must be agreed with leads before launch. If capacity is enforced, check capacity and reservations atomically, define hold expiration and prevent overbooking or repeated payment attempts. Guardian emails are not necessarily unique per child; confirm multi-child registration rules before enforcing uniqueness.

## PDF station specification

Obtain the three current forms and confirm each template version, signer role, fields, language variants, and retention. Examine fillable AcroForms first; if needed map static fields to coordinates, page size, rotation and fonts. Use PDF.js/React-PDF for in-app viewing, pdf-lib for filling/generating and approved signature handling. Keep legal text unmodified, prefill only matching approved data, and ensure the generated PDF faithfully includes every required field. Provide preview, safe saved drafts, final review, accessible fallback upload of signed PDFs if permitted, and revision/version tracking. Flattening where suitable preserves appearance but is not equivalent to a legally valid digital signature. Do not enable a signature method as final until approved.

TAMU University Youth Programs guidance: https://cpm.tamu.edu/compliance/. Confirm the applicable event classification, required parent/legal guardian signatures, retention (applicable liability waivers are retained at least five years per university guidance), access and deletion rules. Resolve data storage and consent/photo policies before collecting real information.

## Flywire decision and fallback

Historical EnVision registration used an SOFC Flywire eStore product. TAMU Marketplace documentation distinguishes a self-contained storefront from custom checkout integrations. Official Flywire Embedded Checkout exists, but eligibility under SEC's current SOFC account is unconfirmed.

| Option | Approach | Decision |
| --- | --- | --- |
| Marketplace redirect | Save registration, launch current approved event product, retain a clear resume path, reconcile against official receipt/export | MVP fallback |
| Official Embedded Checkout | Provider-controlled checkout; approved integration credentials, server-issued parameters/token and authenticated provider status callbacks if offered | Investigate in parallel; prefer if SEC account supports and approval is timely |
| Existing product iframe | Test only with active product and explicit approval, inspect CSP/frame policies, cookie/security, mobile and cancellation behavior | Do not bypass framing restrictions; deprioritize if not formally supported |

Never collect card data or treat a redirect return as paid. In redirect-only mode, allow staff to verify a transaction from official records and associate it with the registration using an approved reference or documented reconciliation procedure. A self-reported receipt is a request for review, not payment evidence. For integrated checkout, validate authenticated notifications and provider reference, amount/currency, idempotency, retries and out-of-order events. Do not assume upstream identifier or webhook features until tested. Make provider selection an isolated payment adapter; use a mock only in explicit local demo mode.

Ask SEC Finance/SOFC whether the current eStore supports official Embedded Checkout, allowed domains, test credentials, transaction references, callbacks/exports, accounting settlement, reconciliation, approvals and refunds. Contact SOFCecommerce@tamu.edu if appropriate. References:
- https://uas.tamu.edu/card-acceptance/e-commerce.html
- https://studentactivities.tamu.edu/financial-home-base/
- https://www.flywire.com/platform/integrations
- https://developers.flywire.com/education/Content/checkout-embedded.htm

## Deployment and development

Use a dedicated EnVision dev and production configuration; Vercel/Neon are proposed based on SEC precedent, not authorized until confirmed. Sensitive PDFs require approved private storage. Staff access: approved Google OAuth and allowlist, enforced server-side; guardian access: verified email and purpose-bound sessions/links. The public repository must contain no secrets, real participant data or signed PDFs. Local synthetic demo is explicit, deterministic, isolated and never sends real email or makes real payments.

## Acceptance criteria

- Public event details and all registration fields match approved sources; no fabricated event information.
- On desktop and mobile, a guardian can enter data, validate, complete all three official forms, review, and initiate the approved payment flow.
- Progress is saved and can be resumed through authorized access; missing required fields/documents block advancement.
- PDFs preserve original approved language and correct fields/signing requirements; a generated document can be securely accessed by the proper guardian or authorized staff, never anonymously.
- Payment cancellation, failure, pending and verified states show accurate feedback; browser returns alone cannot confirm payment; duplicate evidence cannot confirm twice.
- Staff may search, filter, reconcile and export only data needed for their approved role. Other users cannot enumerate or access records/documents.
- Demo/preview cannot contact real payment/email services or access production data. Secrets, PII and completed forms are excluded from Git and logs.
- Capacity, duplicate rules, validation and authorization are tested. Run npm run typecheck, npm run lint, npm run build plus relevant tests; manually inspect Chrome and Firefox, phone and desktop, keyboard and modal focus.
- Obtain EnVision lead review and approved digital signature, payment, data hosting and retention decisions before production launch.

## Milestones (tentative)

- Late December: scaffold, design shell and source inventory; registration core.
- Early January: complete form stations and Marketplace fallback with synthetic test data.
- January 6–19: staff workflow, payment feasibility/approval, security and usability checks.
- January 20–23: stakeholder review, fix defects and deploy only after approvals. If embedding is blocked, use approved Marketplace handoff without claiming full integration.

## Confirmed registration rules

Confirmed by the project developer on December 21, 2026:

- The participant and a parent or legal guardian both sign every form.
- One guardian may register several participants, but not the same participant twice for one event.
- If different guardians register the same participant, staff see a warning; neither registration is blocked.
- Changing a detail that appears on a signed form requires signing that form again.
- Guardians and participants may sign by typing or drawing. University acceptance is still required before production.
- The 2026 forms are temporary and will be replaced by the 2027 edition.
- Registration questions follow the previous EnVision form, supplied by the project developer. Age is derived from date of birth, and the receipt code is collected at the payment step.
- Flywire details will follow later. Until then, guardians can complete everything else and enter a receipt code for staff to verify.

## Open decisions to record

Exact event dates and fees; the 2027 forms and medication policy wording; school/group registration; registration close/capacity/reservation policy; approved media and accessibility information; SOFC product and reconciliation method; storage/retention/hosting approval; staff roles and email configuration. Treat these as blockers for production, not reasons to delay a synthetic prototype.
