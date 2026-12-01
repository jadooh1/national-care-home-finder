-- DEVELOPMENT ONLY (ajjsyloyihcqdomywhik): durable commercial ledger.
-- Purchases, subscriptions, entitlements, Stripe event idempotency, audit, owner marketing.
-- Do not apply on production (yiehgstweswxjakbcdzc). Refuse browser/jwt apply.
-- Marketing writes: service_role via security-definer RPC only (ownership + active entitlement).
-- Webhook grants: single-transaction RPC (all-or-nothing; Stripe retry on rollback).

begin;

do $$
begin
  if current_setting('request.jwt.claim.role', true) is not null then
    raise exception 'commercial ledger proposal refuses browser/jwt apply';
  end if;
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
    check (result in ('processed', 'failed', 'processing'))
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

-- Helpers: approved claim + active paid subscription entitlement for marketing.
create or replace function public.commercial_owner_has_approved_claim(
  p_facility_id text,
  p_owner_user_id uuid
) returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when to_regclass('public.owner_claims') is null then false
    else exists (
      select 1
      from public.owner_claims oc
      where oc.claimant_user_id = p_owner_user_id
        and oc.verification_status = 'approved'
        and oc.facility_id::text = p_facility_id
    )
  end;
$$;

create or replace function public.commercial_owner_has_active_subscription(
  p_owner_user_id uuid,
  p_facility_id text default null
) returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1
      from public.commercial_entitlements e
      where e.status = 'active'
        and e.kind = 'subscription'
        and e.sku in ('owner-professional', 'owner-premium', 'owner-elite')
        and (
          e.owner_user_id = p_owner_user_id
          or e.subject_key = p_owner_user_id::text
        )
        and (e.current_period_end is null or e.current_period_end > now())
    )
    or (
      p_facility_id is not null
      and to_regclass('public.premium_subscriptions') is not null
      and exists (
        select 1
        from public.premium_subscriptions ps
        where ps.facility_id::text = p_facility_id
          and lower(ps.status) in ('active', 'trialing')
          and (ps.current_period_end is null or ps.current_period_end > now())
      )
    );
$$;

-- Marketing upsert: enforces approved ownership + active subscription.
-- EXECUTE granted to service_role ONLY (validated Next.js route). Not callable by authenticated/anon.
create or replace function public.commercial_upsert_owner_marketing(
  p_facility_id text,
  p_owner_user_id uuid,
  p_field_name text,
  p_value text
) returns public.commercial_owner_marketing
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.commercial_owner_marketing;
  v_caller uuid := auth.uid();
begin
  if p_facility_id is null or btrim(p_facility_id) = '' then
    raise exception 'missing-facility' using errcode = '22023';
  end if;
  if p_owner_user_id is null then
    raise exception 'unauthenticated' using errcode = '28000';
  end if;
  if p_field_name not in ('gallery_urls', 'vacancy_announcement') then
    raise exception 'invalid-field' using errcode = '22023';
  end if;
  if p_value is null or btrim(p_value) = '' then
    raise exception 'empty' using errcode = '22023';
  end if;
  -- Defense in depth: if a JWT is present, caller may only act as themselves.
  -- Normal path is service_role (auth.uid() null) with p_owner_user_id from the server session.
  if v_caller is not null and v_caller is distinct from p_owner_user_id then
    raise exception 'cross-owner-forbidden' using errcode = '42501';
  end if;
  if not public.commercial_owner_has_approved_claim(p_facility_id, p_owner_user_id) then
    raise exception 'unauthorized-owner' using errcode = '42501';
  end if;
  if not public.commercial_owner_has_active_subscription(p_owner_user_id, p_facility_id) then
    raise exception 'unpaid-subscription' using errcode = '42501';
  end if;

  insert into public.commercial_owner_marketing as m (
    facility_id, owner_user_id, field_name, value, updated_at
  ) values (
    p_facility_id, p_owner_user_id, p_field_name, btrim(p_value), now()
  )
  on conflict (facility_id, field_name) do update
    set value = excluded.value,
        owner_user_id = excluded.owner_user_id,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

-- Atomic Stripe webhook apply: claim event + mutate ledger in one transaction.
-- On any error the whole transaction rolls back (including the claim) so Stripe can safely retry.
create or replace function public.commercial_apply_stripe_webhook(
  p_event_id text,
  p_event_type text,
  p_payload_hash text default null,
  p_subject_key text default null,
  p_sku text default null,
  p_kind text default null,
  p_stripe_session_id text default null,
  p_stripe_subscription_id text default null,
  p_current_period_end timestamptz default null,
  p_owner_user_id uuid default null,
  p_action text default 'checkout_completed'
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claimed boolean := false;
  v_existing_result text;
  v_entitlement public.commercial_entitlements;
  v_now timestamptz := now();
begin
  if p_event_id is null or btrim(p_event_id) = '' then
    raise exception 'missing-event-id' using errcode = '22023';
  end if;

  insert into public.commercial_stripe_events (event_id, event_type, processed_at, payload_hash, result)
  values (p_event_id, coalesce(p_event_type, 'unknown'), v_now, p_payload_hash, 'processing')
  on conflict (event_id) do nothing;

  if found then
    v_claimed := true;
  else
    select result into v_existing_result
    from public.commercial_stripe_events
    where event_id = p_event_id;

    if v_existing_result = 'processed' then
      return jsonb_build_object('ok', true, 'duplicate', true, 'result', 'processed');
    end if;

    if v_existing_result = 'processing' then
      -- Peer in-flight (or crashed mid-flight that somehow left a committed processing row).
      -- Safe recovery: reclaim only if stale (>15 minutes).
      update public.commercial_stripe_events
         set result = 'processing',
             processed_at = v_now,
             event_type = coalesce(p_event_type, event_type),
             payload_hash = coalesce(p_payload_hash, payload_hash)
       where event_id = p_event_id
         and result = 'processing'
         and processed_at < v_now - interval '15 minutes';
      if not found then
        return jsonb_build_object('ok', true, 'duplicate', true, 'result', 'processing');
      end if;
      v_claimed := true;
    elsif v_existing_result = 'failed' then
      update public.commercial_stripe_events
         set result = 'processing',
             processed_at = v_now,
             event_type = coalesce(p_event_type, event_type),
             payload_hash = coalesce(p_payload_hash, payload_hash)
       where event_id = p_event_id
         and result = 'failed';
      if not found then
        return jsonb_build_object('ok', true, 'duplicate', true, 'result', 'failed');
      end if;
      v_claimed := true;
    else
      return jsonb_build_object('ok', true, 'duplicate', true, 'result', coalesce(v_existing_result, 'unknown'));
    end if;
  end if;

  if p_action = 'checkout_completed' then
    if p_subject_key is null or p_sku is null or p_kind is null then
      raise exception 'missing-checkout-fields' using errcode = '22023';
    end if;

    select * into v_entitlement
    from public.commercial_entitlements
    where subject_key = p_subject_key
      and sku = p_sku
      and status = 'active'
    limit 1;

    if found then
      update public.commercial_entitlements
         set current_period_end = coalesce(p_current_period_end, current_period_end),
             stripe_session_id = coalesce(p_stripe_session_id, stripe_session_id),
             stripe_subscription_id = coalesce(p_stripe_subscription_id, stripe_subscription_id),
             owner_user_id = coalesce(p_owner_user_id, owner_user_id),
             updated_at = v_now
       where id = v_entitlement.id
       returning * into v_entitlement;
    else
      insert into public.commercial_entitlements (
        subject_key, owner_user_id, sku, kind, status, source,
        current_period_end, stripe_session_id, stripe_subscription_id, created_at, updated_at
      ) values (
        p_subject_key, p_owner_user_id, p_sku, p_kind, 'active', 'stripe-test',
        p_current_period_end, p_stripe_session_id, p_stripe_subscription_id, v_now, v_now
      ) returning * into v_entitlement;
    end if;

    if p_kind = 'one_time' and p_stripe_session_id is not null then
      insert into public.commercial_purchases (
        entitlement_id, subject_key, owner_user_id, sku, stripe_session_id, status
      ) values (
        v_entitlement.id, p_subject_key, p_owner_user_id, p_sku, p_stripe_session_id, 'completed'
      )
      on conflict (stripe_session_id) do update
        set entitlement_id = excluded.entitlement_id,
            status = 'completed';
    end if;

    if p_kind = 'subscription' and p_stripe_subscription_id is not null then
      insert into public.commercial_subscriptions (
        entitlement_id, subject_key, owner_user_id, sku, stripe_subscription_id,
        status, current_period_end, created_at, updated_at
      ) values (
        v_entitlement.id, p_subject_key, p_owner_user_id, p_sku, p_stripe_subscription_id,
        'active', p_current_period_end, v_now, v_now
      )
      on conflict (stripe_subscription_id) do update
        set entitlement_id = excluded.entitlement_id,
            status = 'active',
            current_period_end = excluded.current_period_end,
            updated_at = v_now;
    end if;

  elsif p_action = 'renew' then
    if p_stripe_subscription_id is null or p_current_period_end is null then
      raise exception 'missing-renew-fields' using errcode = '22023';
    end if;
    update public.commercial_entitlements
       set status = 'active',
           current_period_end = p_current_period_end,
           updated_at = v_now
     where stripe_subscription_id = p_stripe_subscription_id
     returning * into v_entitlement;
    update public.commercial_subscriptions
       set status = 'active',
           current_period_end = p_current_period_end,
           updated_at = v_now
     where stripe_subscription_id = p_stripe_subscription_id;

  elsif p_action = 'cancel' then
    if p_stripe_subscription_id is null then
      raise exception 'missing-cancel-fields' using errcode = '22023';
    end if;
    update public.commercial_entitlements
       set status = 'canceled',
           updated_at = v_now
     where stripe_subscription_id = p_stripe_subscription_id
     returning * into v_entitlement;
    update public.commercial_subscriptions
       set status = 'canceled',
           cancel_at_period_end = true,
           updated_at = v_now
     where stripe_subscription_id = p_stripe_subscription_id;

  elsif p_action = 'refund' then
    if p_subject_key is null or p_sku is null then
      raise exception 'missing-refund-fields' using errcode = '22023';
    end if;
    update public.commercial_entitlements
       set status = 'refunded',
           updated_at = v_now
     where subject_key = p_subject_key
       and sku = p_sku
       and status = 'active'
     returning * into v_entitlement;
    update public.commercial_purchases
       set status = 'refunded'
     where subject_key = p_subject_key
       and sku = p_sku
       and status = 'completed';

  elsif p_action = 'payment_failed' then
    null; -- audit-only at application layer; event still recorded as processed
  else
    raise exception 'unknown-action' using errcode = '22023';
  end if;

  update public.commercial_stripe_events
     set result = 'processed',
         processed_at = v_now
   where event_id = p_event_id;

  return jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'claimed', v_claimed,
    'result', 'processed',
    'entitlement_id', v_entitlement.id,
    'sku', v_entitlement.sku,
    'status', v_entitlement.status
  );
exception
  when others then
    -- Mark failed only when a claim row is visible in this transaction, then re-raise.
    -- If the outer transaction rolls back, Stripe retries with a clean slate (safe recovery).
    -- If a failed marker is committed by a caller using autonomous handling, retry reclaim works.
    begin
      update public.commercial_stripe_events
         set result = 'failed',
             processed_at = now()
       where event_id = p_event_id
         and result = 'processing';
    exception when others then
      null;
    end;
    raise;
end;
$$;

revoke all on function public.commercial_owner_has_approved_claim(text, uuid) from public, anon, authenticated;
revoke all on function public.commercial_owner_has_active_subscription(uuid, text) from public, anon, authenticated;
revoke all on function public.commercial_upsert_owner_marketing(text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text) from public, anon, authenticated;

grant execute on function public.commercial_owner_has_approved_claim(text, uuid) to service_role;
grant execute on function public.commercial_owner_has_active_subscription(uuid, text) to service_role;
grant execute on function public.commercial_upsert_owner_marketing(text, uuid, text, text) to service_role;
grant execute on function public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text) to service_role;
-- Intentionally NO execute grant to authenticated/anon on commercial_upsert_owner_marketing.
-- Gallery URL HTTPS checks and sensitive-copy validation run only in the server route.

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

-- Owner isolation: authenticated owners read only their rows. No direct marketing writes.
drop policy if exists commercial_entitlements_owner_select on public.commercial_entitlements;
create policy commercial_entitlements_owner_select
  on public.commercial_entitlements
  for select
  to authenticated
  using (owner_user_id is not null and owner_user_id = auth.uid());

drop policy if exists commercial_purchases_owner_select on public.commercial_purchases;
create policy commercial_purchases_owner_select
  on public.commercial_purchases
  for select
  to authenticated
  using (owner_user_id is not null and owner_user_id = auth.uid());

drop policy if exists commercial_subscriptions_owner_select on public.commercial_subscriptions;
create policy commercial_subscriptions_owner_select
  on public.commercial_subscriptions
  for select
  to authenticated
  using (owner_user_id is not null and owner_user_id = auth.uid());

drop policy if exists commercial_owner_marketing_owner_select on public.commercial_owner_marketing;
create policy commercial_owner_marketing_owner_select
  on public.commercial_owner_marketing
  for select
  to authenticated
  using (owner_user_id = auth.uid());

-- Explicitly drop any prior direct write policies (corrected migration).
drop policy if exists commercial_owner_marketing_owner_upsert on public.commercial_owner_marketing;
drop policy if exists commercial_owner_marketing_owner_update on public.commercial_owner_marketing;
drop policy if exists commercial_owner_marketing_owner_insert on public.commercial_owner_marketing;

-- Administrators (app_admins) read all commercial rows on development when table exists.
do $$
begin
  if to_regclass('public.app_admins') is null then
    raise notice 'app_admins missing — skipping admin RLS policies';
    return;
  end if;

  execute $p$ drop policy if exists commercial_entitlements_admin_select on public.commercial_entitlements $p$;
  execute $p$
    create policy commercial_entitlements_admin_select
      on public.commercial_entitlements for select to authenticated
      using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  $p$;
  execute $p$ drop policy if exists commercial_purchases_admin_select on public.commercial_purchases $p$;
  execute $p$
    create policy commercial_purchases_admin_select
      on public.commercial_purchases for select to authenticated
      using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  $p$;
  execute $p$ drop policy if exists commercial_subscriptions_admin_select on public.commercial_subscriptions $p$;
  execute $p$
    create policy commercial_subscriptions_admin_select
      on public.commercial_subscriptions for select to authenticated
      using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  $p$;
  execute $p$ drop policy if exists commercial_audit_admin_select on public.commercial_audit_events $p$;
  execute $p$
    create policy commercial_audit_admin_select
      on public.commercial_audit_events for select to authenticated
      using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  $p$;
  execute $p$ drop policy if exists commercial_stripe_events_admin_select on public.commercial_stripe_events $p$;
  execute $p$
    create policy commercial_stripe_events_admin_select
      on public.commercial_stripe_events for select to authenticated
      using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()))
  $p$;
  execute $p$ drop policy if exists commercial_owner_marketing_admin_select on public.commercial_owner_marketing $p$;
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
grant select on table public.commercial_owner_marketing to authenticated;
-- No insert/update/delete grants on marketing for authenticated.
-- No execute on commercial_upsert_owner_marketing for authenticated (service_role + server route only).

-- service_role: table access for ledger reads/grants outside webhook RPC; marketing writes via RPC.
grant all on table public.commercial_entitlements to service_role;
grant all on table public.commercial_purchases to service_role;
grant all on table public.commercial_subscriptions to service_role;
grant all on table public.commercial_stripe_events to service_role;
grant all on table public.commercial_audit_events to service_role;
grant select, delete on table public.commercial_owner_marketing to service_role;
-- Intentionally no direct insert/update for service_role on marketing; use commercial_upsert_owner_marketing.

commit;
