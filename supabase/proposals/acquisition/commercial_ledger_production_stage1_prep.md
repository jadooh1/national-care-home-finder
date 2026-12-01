# Commercial ledger — production Stage 1 preparation evidence

**Date:** 2026-12-01  
**PR:** #253 (draft)  
**Stage 1 approval:** granted (schema preparation only)  
**Target:** `yiehgstweswxjakbcdzc` exclusively  
**Not in scope:** apply by this agent · PR merge · www deploy · live payments · ad budget changes

## Deliverables on branch

| Artifact | Purpose |
|----------|---------|
| `20261201122000_commercial_ledger_production.sql` | Executable Stage 1 forward migration |
| `20261201122000_commercial_ledger_production_ROLLBACK.sql` | Authorized rollback |
| `20261201122000_commercial_ledger_production_VERIFY.sql` | Preflight / postflight checks |
| `20261201121000_commercial_ledger_production.md` | Operator procedure |

## Security corrections carried from development GO

- Marketing: `commercial_upsert_owner_marketing` — `service_role` EXECUTE only; no authenticated/anon EXECUTE; no direct marketing INSERT/UPDATE for `service_role`
- Webhook: `commercial_apply_stripe_webhook` — single-transaction claim + mutate; duplicate/stale/failed reclaim; exception path leaves Stripe-retryable state
- Owner isolation RLS on entitlements/purchases/subscriptions/marketing
- Admin SELECT via `app_admins` when present
- Explicit least-privilege DML for `service_role` (audit insert-only; marketing select+delete)
- In-transaction privilege verification fails the apply if grants drift
- Production audit `environment` constrained to `production`
- Source check allows `stripe-test` / `ledger-mock` / `stripe` (charges remain disabled in app)

## Host / authorization guards

Forward apply requires all three session settings:

```sql
select set_config('nchf.commercial_ledger_authorization', 'authorize-commercial-ledger-stage1', true);
select set_config('nchf.commercial_ledger_target', 'yiehgstweswxjakbcdzc', true);
select set_config('nchf.commercial_ledger_backup_confirmed', 'confirmed-pitr-or-snapshot', true);
```

Rollback uses authorization value `authorize-commercial-ledger-stage1-rollback` with the same target + backup confirmation.

JWT/browser apply is refused. Development project target is refused.

## Schema compatibility / WA constraints

- Requires existing `public.facilities` and `public.owner_claims`
- Optionally references `premium_subscriptions` and `app_admins` when present
- Does not alter directory tables, WA listing views, or claim review policies
- VERIFY preflight/postflight re-checks WA anchors

## Backup availability

Agent cannot access the Supabase production dashboard. Before ChatGPT applies:

1. Confirm PITR is enabled on `yiehgstweswxjakbcdzc`, **or** take a manual snapshot/backup.
2. Set `nchf.commercial_ledger_backup_confirmed = confirmed-pitr-or-snapshot` in the apply session.
3. Apply fails closed if that setting is absent.

## ChatGPT apply sequence (operator)

1. Attach to production `yiehgstweswxjakbcdzc` (not development).
2. Confirm backup / PITR.
3. `VERIFY` with `nchf.commercial_ledger_verify_mode = preflight`.
4. Set authorization + target + backup settings; run forward SQL.
5. `VERIFY` with `nchf.commercial_ledger_verify_mode = postflight`.
6. Do **not** enable live Stripe charges or point live webhooks at www until a separate billing approval.

## App constraints unchanged by Stage 1 SQL

- `PRODUCTION_CHARGES_ENABLED = false`
- Durable ledger client still development-host locked in application code
- Draft PR #253 remains unmerged
