-- DEVELOPMENT ONLY follow-up grants for ajjsyloyihcqdomywhik.
-- Ensures service_role can execute commercial marketing/webhook RPCs and maintain app_admins for -dev acceptance.
-- Do not apply on production.

begin;

do $$
begin
  if current_setting('request.jwt.claim.role', true) is not null then
    raise exception 'commercial ledger grants proposal refuses browser/jwt apply';
  end if;
  if current_setting('nchf.premium_gate_target', true) = 'yiehgstweswxjakbcdzc' then
    raise exception 'commercial ledger grants development proposal refuses production target';
  end if;
end $$;

grant execute on function public.commercial_owner_has_approved_claim(text, uuid) to service_role;
grant execute on function public.commercial_owner_has_active_subscription(uuid, text) to service_role;
grant execute on function public.commercial_upsert_owner_marketing(text, uuid, text, text) to service_role;
grant execute on function public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text) to service_role;

revoke execute on function public.commercial_upsert_owner_marketing(text, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.commercial_apply_stripe_webhook(text, text, text, text, text, text, text, text, timestamptz, uuid, text) from public, anon, authenticated;

do $$
begin
  if to_regclass('public.app_admins') is null then
    raise notice 'app_admins missing — skip grants';
    return;
  end if;
  execute 'grant select, insert, update, delete on table public.app_admins to service_role';
end $$;

do $$
begin
  if to_regclass('public.owner_claims') is null then
    raise notice 'owner_claims missing — skip grants';
    return;
  end if;
  execute 'grant select, insert, update, delete on table public.owner_claims to service_role';
end $$;

commit;
