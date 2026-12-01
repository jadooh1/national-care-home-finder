-- DEVELOPMENT ONLY (ajjsyloyihcqdomywhik): durable commercial ledger.
-- Purchases, subscriptions, entitlements, Stripe event idempotency, audit, owner marketing.
-- Do not apply on production (yiehgstweswxjakbcdzc). Refuse browser/jwt apply.

begin;

do $$
begin
  if current_setting('request.jwt.claim.role', true) is not null then
    raise exception 'commercial ledger proposal refuses browser/jwt apply';
  end if;
  -- Soft guard: refuse known production project setting if present.
  if current_setting('nchf.premium_gate_target', true) = 'yiehgstweswxjakbcdzc' then
    raise exception 'commercial ledger development proposal refuses production target';
  end if;
end $$;

create table if not exists public.commercial_entitlements (
  id uuid primary key default gen_random_uuid(),
  subject_key text not null,
  owner_user_id uuid null,
  facility_id uuid null,
  sku text not null,
  kind text not null check (kind in ('subscription', 'one_time')),
  status text not null check (status in ('active', 'canceled', 'past_due', 'incomplete', 'refunded')),
  source text not null check (source in ('stripe-test', 'ledger-mock')),
  current_period_end timestamptz null,
  stripe_session_id text null,
  stripe_subscription_id text null,
  stripe_customer_id text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists commercial_entitlements_active_subject_sku_uidx
  on public.commercial_entitlements (subject_key, sku)
  where status = 'active';

create index if not exists commercial_entitlements_owner_user_idx
  on public.commercial_entitlements (owner_user_id)
  where owner_user_id is not null;

create index if not exists commercial_entitlements_stripe_sub_idx
  on public.commercial_entitlements (stripe_subscription_id)
  where stripe_subscription_id is not null;

create table if not exists public.commercial_purchases (
  id uuid primary key default gen_random_uuid(),
  entitlement_id uuid null references public.commercial_entitlements(id) on delete set null,
  subject_key text not null,
  owner_user_id uuid null,
  sku text not null,
  amount_cents integer null check (amount_cents is null or amount_cents >= 0),
  currency text not null default 'usd',
  stripe_session_id text null unique,
  stripe_payment_intent_id text null,
  status text not null check (status in ('completed', 'refunded', 'failed')),
  created_at timestamptz not null default now()
);

create table if not exists public.commercial_subscriptions (
  id uuid primary key default gen_random_uuid(),
  entitlement_id uuid null references public.commercial_entitlements(id) on delete set null,
  subject_key text not null,
  owner_user_id uuid null,
  sku text not null,
  stripe_subscription_id text not null unique,
  status text not null check (status in ('active', 'canceled', 'past_due', 'incomplete')),
  current_period_end timestamptz null,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.commercial_stripe_events (
  event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now(),
  payload_hash text null,
  result text not null default 'processed'
);

create table if not exists public.commercial_audit_events (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  name text not null,
  dims jsonb not null default '{}'::jsonb,
  subject_key text null,
  actor_user_id uuid null,
  environment text not null default 'development' check (environment = 'development')
);

create index if not exists commercial_audit_events_at_idx on public.commercial_audit_events (at desc);
create index if not exists commercial_audit_events_name_idx on public.commercial_audit_events (name);

create table if not exists public.commercial_owner_marketing (
  id uuid primary key default gen_random_uuid(),
  facility_id text not null,
  owner_user_id uuid not null,
  field_name text not null check (field_name in ('gallery_urls', 'vacancy_announcement')),
  value text not null,
  updated_at timestamptz not null default now(),
  constraint commercial_owner_marketing_facility_field unique (facility_id, field_name)
);

create index if not exists commercial_owner_marketing_owner_idx
  on public.commercial_owner_marketing (owner_user_id);

-- RLS
alter table public.commercial_entitlements enable row level security;
alter table public.commercial_purchases enable row level security;
alter table public.commercial_subscriptions enable row level security;
alter table public.commercial_stripe_events enable row level security;
alter table public.commercial_audit_events enable row level security;
alter table public.commercial_owner_marketing enable row level security;

revoke all on table public.commercial_entitlements from public, anon, authenticated;
revoke all on table public.commercial_purchases from public, anon, authenticated;
revoke all on table public.commercial_subscriptions from public, anon, authenticated;
revoke all on table public.commercial_stripe_events from public, anon, authenticated;
revoke all on table public.commercial_audit_events from public, anon, authenticated;
revoke all on table public.commercial_owner_marketing from public, anon, authenticated;

-- Owner isolation: authenticated owners read only their rows.
create policy commercial_entitlements_owner_select
  on public.commercial_entitlements
  for select
  to authenticated
  using (owner_user_id is not null and owner_user_id = auth.uid());

create policy commercial_purchases_owner_select
  on public.commercial_purchases
  for select
  to authenticated
  using (owner_user_id is not null and owner_user_id = auth.uid());

create policy commercial_subscriptions_owner_select
  on public.commercial_subscriptions
  for select
  to authenticated
  using (owner_user_id is not null and owner_user_id = auth.uid());

create policy commercial_owner_marketing_owner_select
  on public.commercial_owner_marketing
  for select
  to authenticated
  using (owner_user_id = auth.uid());

create policy commercial_owner_marketing_owner_upsert
  on public.commercial_owner_marketing
  for insert
  to authenticated
  with check (owner_user_id = auth.uid());

create policy commercial_owner_marketing_owner_update
  on public.commercial_owner_marketing
  for update
  to authenticated
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

-- Administrators (app_admins) read all commercial rows on development when table exists.
do $$
begin
  if to_regclass('public.app_admins') is null then
    raise notice 'app_admins missing — skipping admin RLS policies';
    return;
  end if;

  execute $p$
    create policy commercial_entitlements_admin_select
      on public.commercial_entitlements for select to authenticated
      using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  $p$;
  execute $p$
    create policy commercial_purchases_admin_select
      on public.commercial_purchases for select to authenticated
      using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  $p$;
  execute $p$
    create policy commercial_subscriptions_admin_select
      on public.commercial_subscriptions for select to authenticated
      using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  $p$;
  execute $p$
    create policy commercial_audit_admin_select
      on public.commercial_audit_events for select to authenticated
      using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  $p$;
  execute $p$
    create policy commercial_stripe_events_admin_select
      on public.commercial_stripe_events for select to authenticated
      using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  $p$;
  execute $p$
    create policy commercial_owner_marketing_admin_select
      on public.commercial_owner_marketing for select to authenticated
      using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  $p$;
end $$;

grant select on table public.commercial_entitlements to authenticated;
grant select on table public.commercial_purchases to authenticated;
grant select on table public.commercial_subscriptions to authenticated;
grant select on table public.commercial_audit_events to authenticated;
grant select on table public.commercial_stripe_events to authenticated;
grant select, insert, update on table public.commercial_owner_marketing to authenticated;

-- service_role used by Next.js server routes on -dev (never expose to browser).
grant all on table public.commercial_entitlements to service_role;
grant all on table public.commercial_purchases to service_role;
grant all on table public.commercial_subscriptions to service_role;
grant all on table public.commercial_stripe_events to service_role;
grant all on table public.commercial_audit_events to service_role;
grant all on table public.commercial_owner_marketing to service_role;

commit;
