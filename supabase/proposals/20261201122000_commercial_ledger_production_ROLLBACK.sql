-- PRODUCTION Stage 1 ROLLBACK for commercial ledger on yiehgstweswxjakbcdzc ONLY.
-- Does not touch Washington directory, owner_claims, premium_subscriptions, or facilities.
-- Keep PRODUCTION_CHARGES_ENABLED = false. Pause Stripe webhooks before rollback if any were pointed here.
--
-- Required same-session settings:
--   set_config('nchf.commercial_ledger_authorization', 'authorize-commercial-ledger-stage1-rollback', true);
--   set_config('nchf.commercial_ledger_target', 'yiehgstweswxjakbcdzc', true);
--   set_config('nchf.commercial_ledger_backup_confirmed', 'confirmed-pitr-or-snapshot', true);

begin;

do $rollback$
begin
  if current_setting('request.jwt.claim.role', true) is not null then
    raise exception 'commercial ledger production rollback refuses browser/jwt apply';
  end if;

  if current_setting('nchf.commercial_ledger_authorization', true)
       is distinct from 'authorize-commercial-ledger-stage1-rollback'
     or current_setting('nchf.commercial_ledger_target', true)
       is distinct from 'yiehgstweswxjakbcdzc' then
    raise exception 'commercial ledger production rollback target is not authorized';
  end if;

  if current_setting('nchf.commercial_ledger_backup_confirmed', true)
       is distinct from 'confirmed-pitr-or-snapshot' then
    raise exception 'commercial ledger production rollback refuses apply without backup confirmation';
  end if;

  if current_setting('nchf.commercial_ledger_target', true) = 'ajjsyloyihcqdomywhik' then
    raise exception 'commercial ledger production rollback refuses development project';
  end if;
end;
$rollback$;

drop function if exists public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text);
drop function if exists public.commercial_upsert_owner_marketing(text, uuid, text, text);
drop function if exists public.commercial_owner_has_active_subscription(uuid, text);
drop function if exists public.commercial_owner_has_approved_claim(text, uuid);

drop policy if exists commercial_owner_marketing_admin_select on public.commercial_owner_marketing;
drop policy if exists commercial_stripe_events_admin_select on public.commercial_stripe_events;
drop policy if exists commercial_audit_admin_select on public.commercial_audit_events;
drop policy if exists commercial_subscriptions_admin_select on public.commercial_subscriptions;
drop policy if exists commercial_purchases_admin_select on public.commercial_purchases;
drop policy if exists commercial_entitlements_admin_select on public.commercial_entitlements;

drop policy if exists commercial_owner_marketing_owner_select on public.commercial_owner_marketing;
drop policy if exists commercial_subscriptions_owner_select on public.commercial_subscriptions;
drop policy if exists commercial_purchases_owner_select on public.commercial_purchases;
drop policy if exists commercial_entitlements_owner_select on public.commercial_entitlements;

drop table if exists public.commercial_owner_marketing;
drop table if exists public.commercial_audit_events;
drop table if exists public.commercial_stripe_events;
drop table if exists public.commercial_subscriptions;
drop table if exists public.commercial_purchases;
drop table if exists public.commercial_entitlements;

commit;
