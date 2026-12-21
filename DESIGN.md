# Design System — EnVision Hub

## Direction

An editorial, approachable SEC event-registration desk for parents and guardians preparing children for a STEM conference. It should feel part of the SEC family, not like a generic startup dashboard. Prioritize clear information, deliberate typography, practical forms, and a calm, trustworthy registration flow. Delphi is the primary reference for registration and staff UI; Asgard is the reference for event-information layout and thoughtful editorial presentation. Adapt patterns rather than copying private source.

## Design tokens

The following proposed tokens follow the supplied SEC registration design reference. Use one consistent system across all screens; validate against approved EnVision assets and accessibility contrast before release.

| Token | Value | Role |
| --- | --- | --- |
| primary / maroon | #4d0710 | Primary actions, links, identity, hero |
| maroon-dark | #360000 | Active/hover on primary surfaces |
| institution | #500000 | Aggie brand use, where required |
| paper | #ffffff | Main reading and form surface |
| surface | #f4f5f6 | Dense operational group or form context |
| ink | #1f1f1f | Primary text |
| ink-muted | #525252 | Secondary text (test contrast) |
| line | #d6d6d6 | Functional borders and dividers |
| success | #285e4d | Verified completion |
| warning | #a6752d | Attention indicator, never sole status signal |
| error | #a12b2b | Error treatment; pair with text/icon |

Typography:
- Display: Source Serif 4, Georgia, serif; weight 500. Home hero uses a responsive clamp approximately 3.1rem–5rem on wide screens and wraps naturally on phones. Use larger line-height where necessary for readability.
- Body, forms, labels, staff data: Work Sans, Arial, sans-serif; 16px base, approximately 1.6 line-height. Use tabular figures for dates, price and counts. Prefer system fallback if a font cannot load.
- Section title: editorial serif, responsive approximately 30–46px. Subheading: functional sans, 18–20px semibold. Use Title Case for major headings, sentence case for copy. Reserve uppercase labels for real wayfinding, not decoration.
- Use 14px or larger for ordinary labels and essential metadata; small labels only for secondary details.

Layout:
- Common fluid shell with 28px desktop side padding and 16px phone padding. Limit long reading measure, but prioritize space for forms and visible PDF pages. Separate major sections with generous whitespace and horizontal rules.
- Registration wizard can be narrower than the home information area; suggested maximum width around 960px, adjustable to suit the PDF preview. Staff tables may use full available width.
- Use CSS custom properties in app/globals.css and shared components. Square controls and panels are the default (Delphi convention). No exaggerated rounding or floating cards. Borders and spacing create separation; shadows are reserved for actual overlays and focus feedback.

## Shared shell

- Header: approved SEC/EnVision marks, a white identity area and restrained maroon navigation/action area. Public navigation: Home, Event Information, Register, FAQ; include a clearly discoverable contact link and a mobile disclosure.
- Footer: confirmed SEC identity, approved contact information, appropriate policies, and relevant public links. Never invent dates or addresses.
- Hero: editorial headline, one meaningful introduction, confirmed date/location, and Register CTA. Use approved, appropriately consented photography only when available. Do not use unapproved photos of minors, invented event photos, decorative stock imagery, gradients, or elaborate video as filler.
- Public event details: use ruled rows or grouped sections for eligibility, itinerary, logistics and FAQ. Source data from confirmed event configuration.

## Registration station layouts

- Show a meaningful step indicator: Participant & Guardian, Required Forms, Review, Payment, Confirmation. Completed/current/future steps must use labels and state, not color alone. Do not add duplicate headings.
- Fields are labeled, grouped, readable and square-bordered; required markers and inline validation are explicit. Save progress and offer back/continue controls without data loss. Show a clear error summary if validation fails and focus the first invalid field.
- Required Forms: three separate rows for Liability Waiver, Talent Release and Behavioral Agreement, each with its own textual state and appropriate Open/Review action. Keep progress visible (for example, 1 of 3 completed). Do not require all three in any particular order unless leads specify.
- PDF completion uses an accessible dialog or full-screen mobile view. Desktop: a large document preview with page navigation and zoom; companion editable fields where needed. Mobile: stack preview and fields. Preserve page legibility, keyboard access, scroll position, and focus return. Explicitly distinguish Save Draft, Save Completed Form and Cancel. Offer an approved signed-upload fallback. Never substitute a fake PDF for an official form on production.
- Review: readable summary grouped by participant, guardian and forms; direct edit links and an approved fee breakdown. No payment action until required validations are met.
- Payment: present a clear amount and status, one official Flywire CTA, and a return/resume path if redirected. Embedded checkout, if approved, remains provider-controlled. Do not mimic card fields or suggest payment succeeded before verification.
- Confirmation: distinguish outstanding, under review and confirmed states. Provide an opaque registration reference, next steps, appropriate contact, and a secure way to manage the record.

## Staff interface

Use the same palette and typography, quieter hierarchy, searchable ruled tables, explicit document and payment states, and meaningful actions. Metrics are optional and should answer operational questions (for example, pending forms and verified payments), not decorate the screen. Require confirmation for consequential edits and reconcile payments with evidence. Do not expose sensitive fields in broad views or exports unless operationally needed and authorized.

## Accessibility and QA

Use semantic landmarks, headings, real buttons/links, visible keyboard focus, accessible errors, status announcements, meaningful alt text and sufficient text/background contrast. Include touch targets around 44px or larger. Dialog focus must be trapped and restored correctly; make mobile registration possible without horizontal scrolling. Respect reduced motion. Check longest headings, narrow phones, Chrome and Firefox, loading/error/empty states, keyboard-only interaction and PDF completion. Use motion only to communicate state, not decoration.
