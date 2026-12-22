# EnVision Hub

A standalone registration site for the Texas A&M Student Engineers' Council (SEC) EnVision Conference. It replaces the previous mix of a Google Form, separately downloaded PDFs and a separate Flywire payment with one guided registration.

## Current status

The full workflow runs locally in demo mode with fictional data. **It is not ready for real registrations.** It is not deployed, sends no real email and takes no payment. The open items are listed under [What still needs to be decided or checked](#what-still-needs-to-be-decided-or-checked).

| Area | Status |
| --- | --- |
| Event pages, registration, review and status | Working in demo mode |
| Three required forms, typed or drawn signatures, signed-copy upload | Working with the 2026 PDFs as placeholders |
| Receipt code entry and staff payment check | Working |
| Flywire checkout | Not connected. Demo mode uses a simulated page |
| Staff workspace and exports | Working with demo sign-in only |
| Email | Demo inbox only. AWS SES code exists but is untested |
| Google staff sign-in, production file storage, deployment | Not built |

## What guardians do

Guardians need no account or TAMU email. They enter an email address and open a one-time link, which expires after 30 minutes. The same email gets them back to a saved registration. One guardian can register several participants.

1. **Participant & Guardian.** Answer the registration questions. Progress can be saved at any time.
2. **Required Forms.** Complete the Liability Waiver, Talent Release and Behavioral Agreement on the site, or upload signed copies.
3. **Review.** Check everything and submit.
4. **Payment.** Pay on Flywire when a link is available, then enter the Flywire receipt code.
5. **Confirmation.** See the current status. A registration is confirmed only after staff verify payment, all forms are usable and a place is reserved.

### Registration questions

These follow sections 2 to 7 of the previous EnVision Google Form, plus details the PDFs need.

| Section | Questions |
| --- | --- |
| Participant | Name, date of birth, grade (K to 8th), shirt size and address. Email, cell phone and expected graduation year are optional |
| Diet, allergies and health | Dietary restrictions, food allergies, other allergies, health conditions, and medication needed during the conference |
| School and outreach | School name and type, optional school size, and how they heard about EnVision |
| Parent or legal guardian | Name, relationship, phone and address. The email is the one they verified |
| Drop-off and pickup | Name and phone number for each person |

- Age is calculated from date of birth instead of being asked separately.
- Follow-up questions appear only when they apply. If medication is needed, the guardian chooses its type and confirms that the medication form will be completed at check-in.
- Questions, options and validation live in `lib/registration/fields.ts`.

### Forms and signatures

- The participant and a parent or legal guardian both sign every form, by typing or drawing.
- Answers from step 1 fill in matching parts of the forms. Allergy answers start the Behavioral Agreement, and the guardian checks them before signing.
- Changing an answer that a form uses requires signing that form again. The forms page marks each affected form "Needs signing again" and names the changed answers, such as the participant's cell phone or food allergies. Changes to answers that appear on no form, like shirt size, don't affect signed forms.
- Uploaded copies need staff approval before a registration can be confirmed.

### Payment

- The site never collects card details. Returning from a payment page never marks a registration as paid.
- Guardians can enter a receipt code even if no payment link is set. The code is only a claim until staff match it to an official record.
- Outside demo mode, the payment step says the link isn't available until an approved Flywire or TAMU address is set for the event.
- Details lock once a payment is reported.

## What staff do

Staff use `/staff` to search and filter registrations, review uploaded forms, verify payments, cancel registrations and export lists. They see a warning if different guardians register the same participant.

| | Viewer | Coordinator |
| --- | --- | --- |
| See registrations, contact details and statuses | Yes | Yes |
| See health answers and open signed forms | No | Yes |
| Review forms, verify payments, cancel | No | Yes |
| Export | No | Yes |

There are two CSV exports:

- **Registrations:** contact details, grade, shirt size, school and outreach answers, form status and payment.
- **Event-day list:** age, contacts, drop-off and pickup, diet, allergies, health and medication. Share it only with staff who need it.

## Run it locally

Requires Node.js 22 and a local PostgreSQL server.

    npm ci
    cp .env.example .env.local
    createdb envision_hub_dev
    npm run demo:setup
    npm run dev

Open http://localhost:3000. Adjust `DATABASE_URL` in `.env.local` if your PostgreSQL needs a user or password. Restart the dev server after changing `.env.local`.

1. On Register, enter any `@example.org` address, then open the link from the Demo inbox.
2. Complete the steps. The simulated checkout supplies a fictional receipt code.
3. Open `/staff`, continue as Demo Coordinator and verify the payment. The demo fee is $25.00.

| Command | Purpose |
| --- | --- |
| `npm run demo:setup` | Update the database and add the demo event |
| `npm run demo:reset` | Erase the demo database and start over |
| `npm run db:migrate` | Apply new database migrations only |

Never enter real participant information in demo mode. The demo event's date, place, fee, age range and capacity are made up.

## Form PDFs

The PDFs are not in this public repository. Get authorized copies from the project team and place them in `.private/templates/official-2026/` as `liability-waiver.pdf`, `talent-release.pdf` and `behavior-agreement.pdf`, then run `npm run demo:reset`. Without them, the site uses clearly marked synthetic samples.

Field positions are mapped in `lib/documents/definitions.ts` against exact file checksums, so a changed PDF is refused until it has been mapped and reviewed.

### Replacing the 2026 forms with the 2027 forms

1. Put the new PDFs in `.private/templates/official-2027/`, using the same file names.
2. In `lib/documents/definitions.ts`, map their fields and checksums in a new layout, add it to `FORM_EDITIONS` and point `CURRENT_DEFINITION_KEY` to it. Keep the 2026 entry.
3. Run `npm run demo:reset`, complete each form and check every field on the finished PDFs.

Do this before registration opens. Forms already signed on an older edition are not replaced automatically.

## Checks

    npm run typecheck
    npm run lint
    npm test
    npm run build

Workflow tests need a disposable database and are skipped without one:

    createdb envision_hub_test
    DATABASE_URL=postgres://localhost:5432/envision_hub_test npm run db:migrate
    echo "TEST_DATABASE_URL=postgres://localhost:5432/envision_hub_test" > .env.test.local

Run the migration command again whenever a migration is added. Before opening a PR, also check affected pages in Chrome and Firefox at desktop and phone sizes, and state what was tested.

## Technical overview

Next.js 16 App Router, React 19, strict TypeScript, CSS modules and PostgreSQL through the `postgres` driver. PDF.js displays forms and pdf-lib completes them. Exact versions are in `package.json`.

| Path | Contents |
| --- | --- |
| `app/(public)`, `app/staff`, `app/api` | Guardian site, staff workspace and API routes |
| `components/` | Shared, registration, document and staff UI |
| `lib/` | Registration, documents, payments, access, email and staff logic |
| `db/migrations/` | Database schema |
| `scripts/` | Migration, demo data and form templates |
| `tests/` | Rules, PDF and database workflow tests |

- The server works out registration status from the details, forms, review, payment and reserved place (`lib/registration/status.ts`).
- Places are reserved under a database lock, so the last one can't be given out twice. A verified payment without a place stays under review.
- Health, school, medication and pickup answers are stored in `registration_answers`. Completed PDFs are stored in `.private/`, which Git ignores.
- Demo mode runs only on a local database and address. With demo mode off, missing settings stop the app from working instead of falling back to demo behavior.
- Outside demo mode, registration opens only when a real event has a fee, all three official forms are approved and private storage exists.

## What still needs to be decided or checked

### EnVision leads

- [ ] Event date, time, location, schedule, fee, capacity, and registration opening and closing dates.
- [ ] Eligibility: confirm kindergarten through 8th grade and the age range. The previous form offered ages 5 to 14.
- [ ] The 2027 versions of all three PDFs.
- [ ] Questions: confirm the list for 2027, including any in section 1 of the previous form, which hasn't been checked.
- [ ] Medication: confirm that volunteers will still administer it, that the wording still applies, and who supplies the check-in form. The end of the original checkbox label was cut off, so check that sentence.
- [ ] How long to hold a place for an unpaid registration. A hold can expire before a payment link exists.
- [ ] Refund and cancellation policy, and whether a waitlist is needed.
- [ ] Whether schools or groups need to register together.
- [ ] Contact email, FAQ answers, and parking, meal and pickup instructions.

### Event coordinators

- [ ] Who gets coordinator access and who gets viewer access.
- [ ] Whether the event-day list has everything needed for check-in, meals and pickup.
- [ ] How to handle changes after payment, especially pickup contacts. Neither guardians nor staff can edit them on the site today.
- [ ] Who verifies payments and reviews uploaded forms, and how often.

### SEC Finance and SOFC

- [ ] The approved Flywire product link.
- [ ] What the receipt code looks like, and which official report staff should check it against.
- [ ] Whether SEC's account supports Flywire Embedded Checkout. The site has a disabled placeholder for it.

Contact: SOFCecommerce@tamu.edu.

### Texas A&M

- [ ] Whether typed, drawn and uploaded signatures are accepted on each form. The project accepts typed and drawn signatures for now, but this is not university approval.
- [ ] Youth program requirements that apply to the event.
- [ ] Where signed forms and health information may be stored, who may see them, and when they must be deleted.

### SEC development team

- [ ] Hosting, production database and private file storage. Vercel and Neon are proposed, not approved.
- [ ] Google sign-in for staff, with an approved staff list.
- [ ] AWS SES access, a sender address and a real delivery test.
- [ ] Deletion of old records, including health answers, replaced PDFs and abandoned drafts.
- [ ] Approved SEC and EnVision logos.
- [ ] Production Node.js version.
- [ ] Testing on real phones, a security review and a peer review before launch.

## Contributing

Read `AGENTS.md` (engineering and security rules), `PRODUCT.md` (requirements and decisions) and `DESIGN.md` (visual direction) first. Work on a focused branch, run the checks and open a PR with a summary, what was tested and known limits.

This repository is public. Never commit credentials, participant information, form PDFs, signed documents, exports or links to private SEC files. Do not deploy, send email, take payments or connect to a live database without authorization.
