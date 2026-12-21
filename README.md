# EnVision Hub

A standalone registration and document-completion hub for the Texas A&M Student Engineers' Council (SEC) EnVision Conference.

## Current status

The Next.js scaffold is initialized and verified; the actual registration flow, PDFs, payments, database, email, authentication and production deployment are upcoming. The initial PR establishes a technical baseline, not a live registration service.

## Stack

- Next.js 16 App Router at the repository root, React 19, strict TypeScript, CSS/CSS modules, npm.
- Existing foundational packages: Lucide React, postgres, AWS SES SDK.
- Intended architecture: SQL migrations, dedicated PostgreSQL/Neon, approved staff authentication, authorized guardian access, approved private PDF storage, and Flywire payment handoff. Deployment on Vercel is proposed pending approval.
- See package.json and package-lock.json for exact dependencies. Local scaffold was tested with Node.js 22.21.1 and npm 11.6.2; production runtime is not yet pinned. ESLint 9 was selected for plugin compatibility and needs a supported version when compatibility permits.

## Local development

    git clone https://github.com/secsysadmin/envisionHub.git
    cd envisionHub
    npm ci
    npm run dev

Open http://localhost:3000. The starter page is expected until implementation begins. No external service credentials are necessary to run the current scaffold.

## Verification

    npm run typecheck
    npm run lint
    npm run build

Before submitting a PR, also run any task-relevant tests once added and verify the relevant UI in Chrome and Firefox on desktop and mobile. State what was actually tested. Do not skip checks to obtain a successful build.

## Project guide

- AGENTS.md — local engineering and security conventions, after the framework-generated header.
- DESIGN.md — visual direction, tokens, public shell, registration stations, staff UI, accessibility.
- PRODUCT.md — meeting requirements, scope, user flows, Flywire decision, acceptance criteria and open dependencies.
- app/ — pages, layouts, and future server API routes.
- components/, lib/, db/, scripts/, types/ — planned shared UI, domain logic, migrations, tools and contracts.
- public/ — approved non-sensitive static assets only.

## Configuration and contribution

Create a focused feature branch from an updated main, implement the requested scope, review the diff, run checks, and open a PR with a summary, verification and known limitations. Keep development and production environments separate. Add environment keys to .env.example only when corresponding code is implemented; fill actual values in local ignored environment files or approved deployment secret storage. Never commit credentials, personal participant records, signatory data, signed documents, production exports, or unapproved private source.

Do not connect to a live database, send email, process payment, or deploy without authorization and verified configuration. Demo mode, when implemented, will use fictional data and disable live payment/email. For current production approval and open decisions, see PRODUCT.md.
