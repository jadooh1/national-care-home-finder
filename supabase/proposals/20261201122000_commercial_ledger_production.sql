-- PRODUCTION Stage 1: durable commercial ledger schema for yiehgstweswxjakbcdzc ONLY.
-- Incorporates verified development security corrections:
--   - marketing writes via commercial_upsert_owner_marketing (service_role EXECUTE only)
--   - webhook grants via commercial_apply_stripe_webhook (atomic; Stripe-retry safe)
--   - owner isolation RLS; admin SELECT via app_admins when present
--   - least-privilege table grants (no authenticated writes; marketing no direct INSERT/UPDATE)
--
-- This script does NOT enable live card charges. Keep PRODUCTION_CHARGES_ENABLED = false in app code.
-- Do NOT apply from a browser JWT session.
--
-- Required same-session settings before apply (ChatGPT / human operator):
--   set_config('nchf.commercial_ledger_authorization', 'authorize-commercial-ledger-stage1', true);
--   set_config('nchf.commercial_ledger_target', 'yiehgstweswxjakbcdzc', true);
--   set_config('nchf.commercial_ledger_backup_confirmed', 'confirmed-pitr-or-snapshot', true);
--
-- Those settings do not prove which database is connected — operator must confirm the session
-- is attached to production project yiehgstweswxjakbcdzc before running.

begin;

do $proposal$
begin
  if current_setting('request.jwt.claim.role', true) is not null then
    raise exception 'commercial ledger production proposal refuses browser/jwt apply';
  end if;

  if current_setting('nchf.commercial_ledger_authorization', true)
       is distinct from 'authorize-commercial-ledger-stage1'
     or current_setting('nchf.commercial_ledger_target', true)
       is distinct from 'yiehgstweswxjakbcdzc' then
    raise exception 'commercial ledger production Stage 1 target is not the authorized production project';
  end if;

  if current_setting('nchf.commercial_ledger_backup_confirmed', true)
       is distinct from 'confirmed-pitr-or-snapshot' then
    raise exception 'commercial ledger production Stage 1 refuses apply without backup confirmation setting';
  end if;

  -- Hard refuse development project marker when an operator mis-sets the target.
  if current_setting('nchf.commercial_ledger_target', true) = 'ajjsyloyihcqdomywhik' then
    raise exception 'commercial ledger production Stage 1 refuses development project';
  end if;

  -- Schema compatibility: Washington directory / ownership primitives must already exist.
  if to_regclass('public.facilities') is null then
    raise exception 'commercial ledger production requires public.facilities';
  end if;
  if to_regclass('public.owner_claims') is null then
    raise exception 'commercial ledger production requires public.owner_claims';
  end if;

  -- Refuse accidental re-apply that would mask drift (functions are replaceable; tables must be absent).
  if to_regclass('public.commercial_entitlements') is not null
     or to_regclass('public.commercial_purchases') is not null
     or to_regclass('public.commercial_subscriptions') is not null
     or to_regclass('public.commercial_stripe_events') is not null
     or to_regclass('public.commercial_audit_events') is not null
     or to_regclass('public.commercial_owner_marketing') is not null then
    raise exception 'commercial ledger production objects already exist — refuse Stage 1 re-apply';
  end if;
end;
$proposal$;

create table public.commercial_entitlements (
  id uuid primary key default gen_random_uuid(),
  subject_key text not null,
  owner_user_id uuid null,
  facility_id uuid null,
  sku text not null,
  kind text not null check (kind in ('subscription', 'one_time')),
  status text not null check (status in ('active', 'canceled', 'past_due', 'incomplete', 'refunded')),
  -- stripe-test retained for Stage 1 (charges disabled); stripe reserved for future live go-live.
  source text not null check (source in ('stripe-test', 'ledger-mock', 'stripe')),
  current_period_end timestamptz null,
  stripe_session_id text null,
  stripe_subscription_id text null,
  stripe_customer_id text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index commercial_entitlements_active_subject_sku_uidx
  on public.commercial_entitlements (subject_key, sku)
  where status = 'active';

create index commercial_entitlements_owner_user_idx
  on public.commercial_entitlements (owner_user_id)
  where owner_user_id is not null;

create index commercial_entitlements_stripe_sub_idx
  on public.commercial_entitlements (stripe_subscription_id)
  where stripe_subscription_id is not null;

create table public.commercial_purchases (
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

create table public.commercial_subscriptions (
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

create table public.commercial_stripe_events (
  event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now(),
  payload_hash text null,
  result text not null default 'processed'
    check (result in ('processed', 'failed', 'processing'))
);

create table public.commercial_audit_events (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  name text not null,
  dims jsonb not null default '{}'::jsonb,
  subject_key text null,
  actor_user_id uuid null,
  environment text not null default 'production' check (environment = 'production')
);

create index commercial_audit_events_at_idx on public.commercial_audit_events (at desc);
create index commercial_audit_events_name_idx on public.commercial_audit_events (name);

create table public.commercial_owner_marketing (
  id uuid primary key default gen_random_uuid(),
  facility_id text not null,
  owner_user_id uuid not null,
  field_name text not null check (field_name in ('gallery_urls', 'vacancy_announcement')),
  value text not null,
  updated_at timestamptz not null default now(),
  constraint commercial_owner_marketing_facility_field unique (facility_id, field_name)
);

create index commercial_owner_marketing_owner_idx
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

-- Marketing upsert: approved ownership + active subscription.
-- EXECUTE: service_role ONLY. Gallery HTTPS / sensitive-copy validation stay in the Next.js route.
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
  v_source text := 'stripe-test'; -- Stage 1: charges disabled; live source reserved for later go-live.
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
        p_subject_key, p_owner_user_id, p_sku, p_kind, 'active', v_source,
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
    null;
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

-- Privileges: revoke broad access, then least-privilege grants.
revoke all on function public.commercial_owner_has_approved_claim(text, uuid) from public, anon, authenticated;
revoke all on function public.commercial_owner_has_active_subscription(uuid, text) from public, anon, authenticated;
revoke all on function public.commercial_upsert_owner_marketing(text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text) from public, anon, authenticated;

grant execute on function public.commercial_owner_has_approved_claim(text, uuid) to service_role;
grant execute on function public.commercial_owner_has_active_subscription(uuid, text) to service_role;
grant execute on function public.commercial_upsert_owner_marketing(text, uuid, text, text) to service_role;
grant execute on function public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text) to service_role;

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

-- Owner isolation: authenticated owners SELECT only their rows. No direct marketing writes.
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

-- Administrators read all commercial rows when app_admins exists.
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
grant select on table public.commercial_owner_marketing to authenticated;

-- service_role least privilege (explicit DML; marketing writes via RPC only).
grant select, insert, update, delete on table public.commercial_entitlements to service_role;
grant select, insert, update, delete on table public.commercial_purchases to service_role;
grant select, insert, update, delete on table public.commercial_subscriptions to service_role;
grant select, insert, update, delete on table public.commercial_stripe_events to service_role;
grant select, insert on table public.commercial_audit_events to service_role;
grant select, delete on table public.commercial_owner_marketing to service_role;

-- Post-apply privilege verification (fails the transaction if incomplete).
do $$
declare
  ok_ent boolean;
  ok_mkt_sel boolean;
  ok_mkt_ins boolean;
  ok_rpc boolean;
  ok_wh boolean;
  ok_auth_rpc boolean;
begin
  select has_table_privilege('service_role', 'public.commercial_entitlements', 'INSERT') into ok_ent;
  select has_table_privilege('service_role', 'public.commercial_owner_marketing', 'SELECT') into ok_mkt_sel;
  select has_table_privilege('service_role', 'public.commercial_owner_marketing', 'INSERT') into ok_mkt_ins;
  select has_function_privilege(
    'service_role',
    'public.commercial_upsert_owner_marketing(text, uuid, text, text)',
    'EXECUTE'
  ) into ok_rpc;
  select has_function_privilege(
    'service_role',
    'public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text)',
    'EXECUTE'
  ) into ok_wh;
  select has_function_privilege(
    'authenticated',
    'public.commercial_upsert_owner_marketing(text, uuid, text, text)',
    'EXECUTE'
  ) into ok_auth_rpc;

  if not ok_ent or not ok_mkt_sel or ok_mkt_ins or not ok_rpc or not ok_wh or ok_auth_rpc then
    raise exception
      'commercial ledger production privilege verification failed ent=% mkt_sel=% mkt_ins=% rpc=% wh=% auth_rpc=%',
      ok_ent, ok_mkt_sel, ok_mkt_ins, ok_rpc, ok_wh, ok_auth_rpc;
  end if;

  raise notice 'commercial ledger production Stage 1 privilege verification passed';
end $$;

commit;
