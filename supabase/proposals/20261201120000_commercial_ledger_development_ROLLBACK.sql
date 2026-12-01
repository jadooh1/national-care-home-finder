-- DEVELOPMENT ONLY rollback for commercial ledger tables.
-- Do not run on production.

begin;

do $$
begin
  if current_setting('request.jwt.claim.role', true) is not null then
    raise exception 'commercial ledger rollback refuses browser/jwt apply';
  end if;
end $$;

drop policy if exists commercial_owner_marketing_admin_select on public.commercial_owner_marketing;
drop policy if exists commercial_stripe_events_admin_select on public.commercial_stripe_events;
drop policy if exists commercial_audit_admin_select on public.commercial_audit_events;
drop policy if exists commercial_subscriptions_admin_select on public.commercial_subscriptions;
drop policy if exists commercial_purchases_admin_select on public.commercial_purchases;
drop policy if exists commercial_entitlements_admin_select on public.commercial_entitlements;

drop policy if exists commercial_owner_marketing_owner_update on public.commercial_owner_marketing;
drop policy if exists commercial_owner_marketing_owner_upsert on public.commercial_owner_marketing;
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
