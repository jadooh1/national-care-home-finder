# Commercial ledger — production Stage 1 (executable SQL ready)

**Stage 1 (schema preparation) is user-approved.** ChatGPT applies after independent review.  
This agent does **not** apply production SQL, merge PR #253, deploy www, enable live charges, or change ads.

## Files

| File | Role |
| --- | --- |
| `20261201122000_commercial_ledger_production.sql` | Forward Stage 1 migration (`yiehgstweswxjakbcdzc` only) |
| `20261201122000_commercial_ledger_production_ROLLBACK.sql` | Authorized rollback |
| `20261201122000_commercial_ledger_production_VERIFY.sql` | Preflight / postflight |
| `acquisition/commercial_ledger_production_stage1_prep.md` | Prep evidence |

Development twin (already applied on `ajjsyloyihcqdomywhik`):

- `20261201120000_commercial_ledger_development.sql`
- `20261201120000_commercial_ledger_development_ROLLBACK.sql`

## Tables

| Table | Purpose |
| --- | --- |
| `commercial_entitlements` | Active/canceled/refunded SKU entitlements |
| `commercial_purchases` | One-time purchase rows (session idempotency) |
| `commercial_subscriptions` | Subscription rows keyed by Stripe subscription id |
| `commercial_stripe_events` | Webhook event_id primary key (idempotency) |
| `commercial_audit_events` | Audit trail (`environment = production`) |
| `commercial_owner_marketing` | Gallery URLs + vacancy announcements |

## Security (from verified development GO)

1. Marketing writes: `commercial_upsert_owner_marketing` — **service_role EXECUTE only**; app route validates HTTPS gallery URLs + sensitive copy and supplies session-derived owner id.
2. Webhook grants: `commercial_apply_stripe_webhook` — atomic claim + mutate; duplicates/stale processing/failed reclaim; outer failure remains Stripe-retry safe.
3. Owner RLS: `owner_user_id = auth.uid()` SELECT isolation; no authenticated INSERT/UPDATE/DELETE on ledger tables.
4. Admin SELECT via `app_admins` when present.
5. Least privilege: explicit `service_role` DML; marketing **no** direct INSERT/UPDATE; authenticated **no** marketing RPC EXECUTE.
6. In-migration privilege verification aborts on grant drift.
7. Keep `PRODUCTION_CHARGES_ENABLED = false` until a separate billing go-live approval.

## Pre-apply hold (2026-12-01)

- Supabase status showed **Partial System Degradation** with active incident **Auth Service Not Starting Correctly** (investigating).
- Free Plan has no scheduled backups — require a successful encrypted manual `pg_dump` of `yiehgstweswxjakbcdzc` before setting `nchf.commercial_ledger_backup_confirmed`.
- See `acquisition/commercial_ledger_production_backup_hold.md`.

## Operator apply (ChatGPT)

```sql
-- 1) Confirm session is production yiehgstweswxjakbcdzc + PITR/snapshot available.
select set_config('nchf.commercial_ledger_target', 'yiehgstweswxjakbcdzc', true);
select set_config('nchf.commercial_ledger_verify_mode', 'preflight', true);
-- run VERIFY.sql

select set_config('nchf.commercial_ledger_authorization', 'authorize-commercial-ledger-stage1', true);
select set_config('nchf.commercial_ledger_target', 'yiehgstweswxjakbcdzc', true);
select set_config('nchf.commercial_ledger_backup_confirmed', 'confirmed-pitr-or-snapshot', true);
-- run production.sql

select set_config('nchf.commercial_ledger_target', 'yiehgstweswxjakbcdzc', true);
select set_config('nchf.commercial_ledger_verify_mode', 'postflight', true);
-- run VERIFY.sql
```

## Rollback procedure (production, when authorized)

1. Pause any Stripe webhook delivery aimed at production hosts (none should be live-charging yet).
2. Keep `PRODUCTION_CHARGES_ENABLED = false`.
3. Confirm PITR/snapshot still available; set backup confirmation.
4. Set `authorize-commercial-ledger-stage1-rollback` + production target; run `…_ROLLBACK.sql`.
5. Re-run VERIFY preflight (objects absent) and confirm WA anchors intact.

## Prerequisites already satisfied on development

- [x] Development migration on `ajjsyloyihcqdomywhik`
- [x] `-dev` `ledgerBackend: supabase`
- [x] Webhook idempotency / concurrency / persistence
- [x] Authenticated gallery/vacancy + admin revenue on `-dev`
- [x] Cross-owner / unpaid denials
- [x] Executable production SQL + rollback + verify pushed to draft PR #253

## Still out of scope (separate approvals)

- Agent applying production SQL (ChatGPT applies after review)
- Merging PR #253
- Deploying www / production app wiring for durable ledger
- Live Stripe charges / `sk_live`
- Advertising budget changes
