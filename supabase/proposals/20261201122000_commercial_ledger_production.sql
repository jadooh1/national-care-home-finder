-- PRODUCTION twin (REVIEW ONLY — do not apply in this PR).
-- Target: yiehgstweswxjakbcdzc only, after separate human authorization.
-- Keep PRODUCTION_CHARGES_ENABLED = false until billing go-live approval.
-- Prefer copying structure from 20261201120000_commercial_ledger_development.sql
-- with inverted host guards once authorized.

begin;

do $$
begin
  raise exception 'commercial ledger production proposal is review-only; do not apply until separately authorized';
end $$;

commit;
