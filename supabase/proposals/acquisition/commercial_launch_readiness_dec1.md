# Commercial launch readiness — development evidence (PR #253)

**Date:** 2026-12-01  
**Branch:** `cursor/wa-monetization-acceleration-5a8c` (draft)  
**Verdict: NO-GO** (development service_role privileges regressing; live gallery/admin acceptance incomplete)  
**Host:** `https://national-care-home-finder-dev.vercel.app`  
**Non-goals held:** PR draft · `PRODUCTION_CHARGES_ENABLED=false` · WA exclusive · ad budgets unchanged · no production SQL

## Durable ledger status (still configured)

| Check | Result |
|-------|--------|
| `GET /api/commercial/ledger/status` | `ledgerBackend: "supabase"` · `serviceRoleConfigured: true` · `silentMemoryFallback: false` |
| Production charges | `false` |

## Previously passed (not re-run)

Persistence (subscribe/renew/cancel/redeploy), webhook duplicate/concurrency/invalid-signature, disposable owner claim + analytics, sensitive vacancy rejection — documented in earlier commit evidence under the same file history.

## Remaining acceptance (this pass)

| Check | Result |
|-------|--------|
| Disposable owner create (`owner_claims` insert) | **PASS** — service_role can write claims |
| Disposable admin create (`app_admins`) | **FAIL** — `permission denied for table app_admins` |
| Gallery durable write | **FAIL** — `permission denied for function commercial_upsert_owner_marketing` |
| Vacancy durable write | **FAIL** — same RPC permission error |
| Lifecycle / entitlements write | **FAIL** — `permission denied for table commercial_entitlements` (Vercel logs) |
| Webhook atomic apply | **FAIL** — `permission denied for function commercial_apply_stripe_webhook` |
| Admin revenue summary | **BLOCKED** by app_admins grant |
| Cross-owner + unpaid denial (unit guards) | **PASS** — `commercial_ledger_access_guards.ts` 8/8 |
| Live cross-owner / unpaid durable deny | **BLOCKED** until RPC privileges restored |

## Root cause for this pass

After `20261201123000_…_grants_development.sql`, ChatGPT reported RPC EXECUTE OK for `service_role`, but the live Vercel service-role client now receives Postgres `permission denied` for commercial tables and both commercial RPCs. Auth admin APIs still work (disposable user create), so the configured key is privileged for Auth, but table/function GRANTs expected by the ledger path are incomplete or inconsistent.

## Unavoidable action

1. Apply **`20261201124500_commercial_ledger_service_role_repair_development.sql`** on **`ajjsyloyihcqdomywhik` only** (includes `has_*_privilege` verification).
2. Confirm the Vercel `SUPABASE_SERVICE_ROLE_KEY` for `national-care-home-finder-dev` is the **service_role** secret for that same project (JWT `role=service_role` or current `sb_secret_` service key). Mis-labeled keys explain Auth-admin success with intermittent table/RPC `permission denied`.
3. On `-dev`, `GET /api/commercial/dev/permission-probe` must return `ok: true` with `marketingRpcReachable: true` and `keyJwtRole: "service_role"` (or `keyFormat: "secret"`).
4. Re-run gallery + vacancy + admin revenue + live unpaid/cross-owner denies, then flip this document to **GO**.

## Caps / billing / ads

- Live Stripe charges: **disabled**
- Advertising budgets: **unchanged**
- Production database: **untouched**
