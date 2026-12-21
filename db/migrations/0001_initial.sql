create table events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  is_current boolean not null default false,
  is_synthetic boolean not null default false,
  summary text,
  starts_at timestamptz,
  ends_at timestamptz,
  location_name text,
  location_address text,
  eligibility text,
  min_age smallint check (min_age >= 0),
  max_age smallint check (max_age >= min_age),
  contact_email text,
  itinerary jsonb not null default '[]',
  logistics jsonb not null default '[]',
  faqs jsonb not null default '[]',
  registration_enabled boolean not null default false,
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  capacity integer check (capacity > 0),
  seat_hold_hours integer check (seat_hold_hours > 0),
  fee_cents integer check (fee_cents >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  payment_mode text not null default 'marketplace_redirect'
    check (payment_mode in ('marketplace_redirect', 'embedded_checkout')),
  marketplace_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at)
);
create unique index events_single_current on events (is_current) where is_current;

create table guardians (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email)),
  email_verified_at timestamptz not null,
  created_at timestamptz not null default now()
);
create unique index guardians_email on guardians (email);

create table participants (
  id uuid primary key default gen_random_uuid(),
  first_name text,
  last_name text,
  date_of_birth date,
  email text,
  phone text,
  address text,
  expected_graduation text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id),
  guardian_id uuid not null references guardians (id),
  participant_id uuid not null unique references participants (id),
  reference text not null unique,
  status text not null default 'draft' check (status in
    ('draft', 'forms_pending', 'payment_pending', 'payment_under_review', 'confirmed', 'cancelled')),
  guardian_first_name text,
  guardian_last_name text,
  guardian_relationship text,
  guardian_phone text,
  guardian_address text,
  details_completed_at timestamptz,
  review_submitted_at timestamptz,
  duplicate_key text,
  seat_held_at timestamptz,
  seat_expires_at timestamptz,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index registrations_no_duplicates
  on registrations (event_id, guardian_id, duplicate_key)
  where status <> 'cancelled' and duplicate_key is not null;
create index registrations_event_status on registrations (event_id, status);
create index registrations_event_duplicate_key on registrations (event_id, duplicate_key);
create index registrations_guardian on registrations (guardian_id);

create table document_templates (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id),
  kind text not null check (kind in ('liability_waiver', 'talent_release', 'behavior_agreement')),
  definition_key text not null,
  version_label text not null,
  source text not null check (source in ('official', 'synthetic')),
  is_approved boolean not null default false,
  is_electronic_signing_approved boolean not null default false,
  is_upload_allowed boolean not null default false,
  storage_key text not null,
  sha256 text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (source = 'official' or not is_approved)
);
create unique index document_templates_single_active
  on document_templates (event_id, kind) where is_active;

create table completed_forms (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references registrations (id),
  template_id uuid not null references document_templates (id),
  kind text not null check (kind in ('liability_waiver', 'talent_release', 'behavior_agreement')),
  status text not null check (status in
    ('in_progress', 'submitted', 'needs_review', 'accepted', 'rejected', 'superseded')),
  method text not null default 'in_app' check (method in ('in_app', 'upload')),
  draft_values jsonb not null default '{}',
  source_fingerprint text,
  guardian_signer_name text,
  participant_signer_name text,
  attestation text,
  signed_at timestamptz,
  storage_key text,
  sha256 text,
  byte_size integer,
  review_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status in ('in_progress', 'superseded') or (storage_key is not null and sha256 is not null and signed_at is not null))
);
create unique index completed_forms_single_current
  on completed_forms (registration_id, kind) where status <> 'superseded';

create table staff_members (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  display_name text not null,
  role text not null check (role in ('viewer', 'coordinator')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table completed_forms add column reviewed_by uuid references staff_members (id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references registrations (id),
  mode text not null check (mode in ('marketplace_redirect', 'embedded_checkout', 'not_required')),
  status text not null check (status in
    ('pending', 'reported', 'verified', 'failed', 'cancelled', 'not_required')),
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null,
  reported_receipt text,
  reported_at timestamptz,
  provider_transaction_id text,
  provider_paid_on date,
  evidence_source text,
  resolution_note text,
  resolved_by uuid references staff_members (id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'verified' or (provider_transaction_id is not null and resolved_by is not null))
);
create unique index payments_single_live
  on payments (registration_id) where status in ('pending', 'reported', 'verified', 'not_required');
create unique index payments_provider_transaction
  on payments (upper(provider_transaction_id)) where provider_transaction_id is not null;

create table access_tokens (
  token_hash text primary key,
  purpose text not null check (purpose in ('guardian_access')),
  email text not null check (email = lower(email)),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index access_tokens_email on access_tokens (email);

create table sessions (
  token_hash text primary key,
  guardian_id uuid references guardians (id),
  staff_member_id uuid references staff_members (id),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(guardian_id, staff_member_id) = 1)
);

create table rate_limits (
  bucket text primary key,
  window_started_at timestamptz not null,
  hits integer not null
);

create table audit_events (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_type text not null check (actor_type in ('guardian', 'staff', 'system')),
  actor_id uuid,
  registration_id uuid references registrations (id),
  action text not null,
  metadata jsonb not null default '{}'
);
create index audit_events_registration on audit_events (registration_id, occurred_at);

create table demo_outbox (
  id bigint generated always as identity primary key,
  recipient text not null,
  subject text not null,
  body text not null,
  action_path text,
  created_at timestamptz not null default now()
);
