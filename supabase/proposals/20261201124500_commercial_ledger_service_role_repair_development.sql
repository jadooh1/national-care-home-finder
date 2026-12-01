-- DEVELOPMENT ONLY repair for ajjsyloyihcqdomywhik.
-- Restores service_role table + RPC privileges required by the -dev Next.js service client.
-- Do not apply on production (yiehgstweswxjakbcdzc).

begin;

do $$
begin
  if current_setting('request.jwt.claim.role', true) is not null then
    raise exception 'commercial ledger repair refuses browser/jwt apply';
  end if;
  if current_setting('nchf.premium_gate_target', true) = 'yiehgstweswxjakbcdzc' then
    raise exception 'commercial ledger repair refuses production target';
  end if;
end $$;

-- RPC execute (service_role only)
grant execute on function public.commercial_owner_has_approved_claim(text, uuid) to service_role;
grant execute on function public.commercial_owner_has_active_subscription(uuid, text) to service_role;
grant execute on function public.commercial_upsert_owner_marketing(text, uuid, text, text) to service_role;
grant execute on function public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text) to service_role;

revoke execute on function public.commercial_owner_has_approved_claim(text, uuid) from public, anon, authenticated;
revoke execute on function public.commercial_owner_has_active_subscription(uuid, text) from public, anon, authenticated;
revoke execute on function public.commercial_upsert_owner_marketing(text, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text) from public, anon, authenticated;

-- Commercial tables
grant all on table public.commercial_entitlements to service_role;
grant all on table public.commercial_purchases to service_role;
grant all on table public.commercial_subscriptions to service_role;
grant all on table public.commercial_stripe_events to service_role;
grant all on table public.commercial_audit_events to service_role;
grant select, delete on table public.commercial_owner_marketing to service_role;
-- Marketing writes go through commercial_upsert_owner_marketing (security definer).

-- Supporting tables for disposable acceptance / admin revenue
do $$
begin
  if to_regclass('public.app_admins') is not null then
    execute 'grant select, insert, update, delete on table public.app_admins to service_role';
  end if;
  if to_regclass('public.owner_claims') is not null then
    execute 'grant select, insert, update, delete on table public.owner_claims to service_role';
  end if;
  if to_regclass('public.facilities') is not null then
    execute 'grant select on table public.facilities to service_role';
  end if;
end $$;

-- Verify as service_role (reports into notices; does not print secrets)
do $$
declare
  can_ent boolean;
  can_mkt boolean;
  can_rpc boolean;
begin
  select has_table_privilege('service_role', 'public.commercial_entitlements', 'INSERT') into can_ent;
  select has_table_privilege('service_role', 'public.commercial_owner_marketing', 'SELECT') into can_mkt;
  select has_function_privilege(
    'service_role',
    'public.commercial_upsert_owner_marketing(text, uuid, text, text)',
    'EXECUTE'
  ) into can_rpc;
  if not can_ent or not can_mkt or not can_rpc then
    raise exception 'service_role repair verification failed ent=% mkt=% rpc=%', can_ent, can_mkt, can_rpc;
  end if;
  raise notice 'service_role repair verified: entitlements insert, marketing select, marketing rpc execute';
end $$;

commit;
