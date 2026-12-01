-- PRODUCTION Stage 1 VERIFY for commercial ledger (yiehgstweswxjakbcdzc).
-- Run before apply (preflight) and after apply (postflight).
--
-- Required same-session settings:
--   set_config('nchf.commercial_ledger_target', 'yiehgstweswxjakbcdzc', true);
-- Optional postflight:
--   set_config('nchf.commercial_ledger_verify_mode', 'postflight', true);
-- Preflight default when unset / 'preflight'.

do $verify$
declare
  mode text := coalesce(nullif(current_setting('nchf.commercial_ledger_verify_mode', true), ''), 'preflight');
  wa_facilities boolean;
  wa_claims boolean;
  wa_listed boolean;
  has_ent boolean;
  has_rpc boolean;
  auth_exec boolean;
  service_exec boolean;
  rls_ent boolean;
begin
  if current_setting('nchf.commercial_ledger_target', true) is distinct from 'yiehgstweswxjakbcdzc' then
    raise exception 'commercial ledger verify refuses non-production target';
  end if;

  -- Washington functionality prerequisites / non-regression anchors.
  select to_regclass('public.facilities') is not null into wa_facilities;
  select to_regclass('public.owner_claims') is not null into wa_claims;
  select to_regclass('public.wa_dshs_listed_facilities') is not null
      or to_regclass('public.published_owner_listings') is not null
    into wa_listed;

  if not wa_facilities or not wa_claims then
    raise exception 'WA compatibility failed: facilities=% owner_claims=%', wa_facilities, wa_claims;
  end if;

  raise notice 'WA anchors present: facilities=% owner_claims=% listed_or_published=%',
    wa_facilities, wa_claims, wa_listed;

  -- Backup availability is confirmed outside SQL (Supabase PITR / snapshot).
  -- Operator must set nchf.commercial_ledger_backup_confirmed before Stage 1 apply/rollback.
  if current_setting('nchf.commercial_ledger_backup_confirmed', true) = 'confirmed-pitr-or-snapshot' then
    raise notice 'backup confirmation setting present for this session';
  else
    raise notice 'backup confirmation setting NOT set — required before apply/rollback';
  end if;

  select to_regclass('public.commercial_entitlements') is not null into has_ent;
  select to_regprocedure(
    'public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text)'
  ) is not null into has_rpc;

  if mode = 'preflight' then
    if has_ent or has_rpc then
      raise exception 'preflight expected commercial ledger objects absent; found ent=% rpc=%', has_ent, has_rpc;
    end if;
    raise notice 'preflight OK: commercial ledger not yet installed; WA anchors intact';
    return;
  end if;

  if mode is distinct from 'postflight' then
    raise exception 'unknown verify mode %', mode;
  end if;

  if not has_ent or not has_rpc then
    raise exception 'postflight missing commercial objects ent=% rpc=%', has_ent, has_rpc;
  end if;

  select c.relrowsecurity into rls_ent
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'commercial_entitlements';

  if not coalesce(rls_ent, false) then
    raise exception 'postflight RLS not enabled on commercial_entitlements';
  end if;

  select has_function_privilege(
    'service_role',
    'public.commercial_upsert_owner_marketing(text, uuid, text, text)',
    'EXECUTE'
  ) into service_exec;
  select has_function_privilege(
    'authenticated',
    'public.commercial_upsert_owner_marketing(text, uuid, text, text)',
    'EXECUTE'
  ) into auth_exec;

  if not service_exec then
    raise exception 'postflight service_role missing marketing RPC EXECUTE';
  end if;
  if auth_exec then
    raise exception 'postflight authenticated must NOT EXECUTE marketing RPC';
  end if;

  if not has_function_privilege(
    'service_role',
    'public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text)',
    'EXECUTE'
  ) then
    raise exception 'postflight service_role missing webhook RPC EXECUTE';
  end if;

  if has_table_privilege('service_role', 'public.commercial_owner_marketing', 'INSERT') then
    raise exception 'postflight service_role must not have direct INSERT on commercial_owner_marketing';
  end if;

  -- Confirm WA anchors still present after install.
  if to_regclass('public.facilities') is null or to_regclass('public.owner_claims') is null then
    raise exception 'postflight WA anchors missing after commercial install';
  end if;

  raise notice 'postflight OK: commercial ledger installed with owner isolation + service_role RPC least privilege';
end;
$verify$;
