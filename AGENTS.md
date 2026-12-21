<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->


# EnVision Hub — project instructions

Keep the existing Next.js-generated guidance above this section intact. Read PRODUCT.md and DESIGN.md before implementing features; use README.md for local setup. This repository is owned by SEC and is currently public. Do not expose private source code from other SEC projects, production configuration, or youth participant information. References to other SEC apps describe design and engineering conventions, not permission to copy their private implementation.

## Stack and repository layout

- Use the installed Next.js 16 App Router, React 19, TypeScript, npm, and plain CSS / CSS modules. The root-level directories are intentional; do not create a src/ directory or separate Express backend.
- Use root-level app/ for pages, layouts and Route Handlers (app/api/), components/ for shared UI, lib/ for server/domain utilities, db/ for SQL migrations, scripts/ for migration/seed tooling, types/ for shared types, and public/ only for approved non-sensitive assets.
- Use the existing postgres driver for PostgreSQL (Delphi-style SQL rather than introducing Prisma). Neon and Vercel are intended deployment paths, subject to SEC/TAMU approval. Do not connect to Delphi, Asgard, or another application's databases or accounts.
- Use Lucide React icons; use AWS SES for transactional email if approved and provisioned. Add other dependencies only when their feature needs them. Use PDF.js/React-PDF for preview and pdf-lib for PDF generation when implementing the document station.
- Check the installed Next.js documentation before using APIs that are version-dependent. Keep server-only modules out of browser bundles; read required secrets at runtime, not during imports or builds.
- Local setup was tested on Node.js 22.21.1. Agree on a production runtime with SEC; Node.js 24 is a candidate. Do not silently change the runtime or dependency versions. ESLint 9 is a temporary compatibility choice; track its maintenance status.

## Implementation order and scope

1. Establish the SEC-styled shell, event information and local-only synthetic preview.
2. Implement native registration, validated guardian access, persistent progress, and race-safe capacity/duplicate rules.
3. Add the three required document stations using approved PDFs and signing methods.
4. Implement review and the approved SOFC Marketplace payment handoff; add reconciliation and clear statuses.
5. Implement the minimal protected staff workspace and export; investigate official Flywire Embedded Checkout independently.
6. Run end-to-end, accessibility, and security checks; document configuration and obtain deployment approval.

Do not expand scope into a generic CMS, broadcast system, account platform, or event-management suite without approval. The January 23, 2027 readiness target is tentative; preserve the fallback payment path. Never invent the real event fee, schedule, form contents, signatory requirements, payment URL, or credentials.

## Coding standards

- Strict TypeScript. Avoid any, broad assertions, non-null assertions and untyped response bodies. Validate all external inputs and explicitly type API/database/provider payloads at their boundaries.
- Keep functions focused; use descriptive names, named module-level constants for meaningful limits/defaults, named prop types, and object arguments for complex inputs. Use kebab-case for new files except Next.js reserved filenames or an established surrounding convention.
- Prefer reusable components and a single authoritative helper for auth/authorization, request validation, error handling, status transitions, time formatting, document processing, and payment matching. Search for an existing local implementation before creating a new one.
- Avoid commented-out code, TODOs, narration, and unnecessary comments; document genuinely non-obvious security or external integration constraints when necessary. Do not use inline styles when a shared CSS class or custom property suffices.
- Follow DESIGN.md. Prefer existing components to installing a UI library. Avoid animations unless they communicate a meaningful interaction; use CSS transitions for simple states. No gratuitous cards, effects, or dependencies.
- Use explicit error states and actionable feedback; do not swallow exceptions or leave indefinite spinners. Never return raw database/provider errors to visitors. Use sanitized server-side error/warning logs and a non-sensitive correlation ID; never log guardian emails, medical data, signatures, full requests, access tokens or payment credentials.
- Use integer cents for fees; store timestamps consistently and display confirmed event dates/times in America/Chicago. Validate times and registration windows on the server.

## Security and data boundaries

- Guardians must prove control of their email before resuming, viewing, downloading or modifying a registration. Use expiring, revocable, purpose-scoped tokens or authenticated sessions. Do not use guessable registration references as authorization. Avoid account/registration enumeration.
- Every staff page and every staff API checks server-side identity and role; mutations enforce appropriate CSRF/origin protections. Integrate approved Google OAuth and an explicit staff allowlist only after provisioning. Do not rely on UI visibility or a TAMU email suffix alone as access control.
- Validate registration transitions server-side. If capacity is enforced, availability and duplicate/reservation checks occur in the same database transaction with appropriate locking or atomic constraints. Define hold expiry and cancellation with leads.
- Store completed PDFs and associated audit records in approved private storage. Validate upload bytes, size, type and required metadata; reject unsafe files. Never serve completed documents from public/ or cache them publicly; authorize each retrieval and use short-lived scoped links where appropriate.
- Preserve official form text and version, map fields precisely, record required attestations and signer/date metadata and generate verifiable completed documents. No typed/drawn signature workflow may be treated as legally accepted without confirmation from the university. Keep upload fallback available when approved.
- Do not collect, log, proxy or store card details. Payment status changes require verified provider evidence or an authorized logged reconciliation; do not trust the browser return URL, user claim or client amount. Make payment attempts and notification processing idempotent; validate expected amount/currency/reference and reject mismatches or duplicate provider transactions.
- Never reuse production data in development or preview. Explicitly enable local demo mode, use fictional data, disable live email/payment and label it as such. A non-demo deployment with missing credentials must fail closed; demo state is not a production fallback.
- Keep production and dev credentials/data separate. Use approved storage/hosting, limited privileges and retention controls. Do not commit secrets, real records, unapproved assets, generated signed documents or copied private code.

## Verification and review

Before finishing a task, run from the repository root:

    npm run typecheck
    npm run lint
    npm run build

Also run relevant automated tests once the test suite exists. Verify significant UI work in Chrome and Firefox at desktop and phone sizes, including keyboard navigation, focus, validation, modal escape/return focus, error/loading states, and safe payment cancellation. Inspect console and network errors. Run a design/accessibility critique if available and fix observed issues; do not claim checks you did not perform.

Review changes for duplicated logic, unused code, secrets, missing auth/origin checks, unsafe caching, false confirmation, broken preview mode, inconsistent status transitions, and loss of requested behavior. Obtain a peer or available review agent before pushing. Keep feature branches focused; use descriptive conventional commit messages. Do not commit, push, merge, deploy or run production migrations without explicit authorization. Include verification steps and unresolved external dependencies in handoffs.
