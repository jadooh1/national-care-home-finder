# Commercial launch readiness — development evidence (PR #253)

**Date:** 2026-12-01  
**Branch:** `cursor/wa-monetization-acceleration-5a8c` (draft)  
**Verdict: GO (development commercial ledger)**  
**Commit evidence:** `57eae48`+  
**Host:** `https://national-care-home-finder-dev.vercel.app`  
**Non-goals held:** PR draft · `PRODUCTION_CHARGES_ENABLED=false` · WA exclusive · ad budgets unchanged · no production SQL

## Durable ledger status

| Check | Result |
|-------|--------|
| `GET /api/commercial/ledger/status` | `ledgerBackend: "supabase"` · `serviceRoleConfigured: true` · `silentMemoryFallback: false` |
| `GET /api/commercial/dev/permission-probe` | `ok: true` · `keyJwtRole: "service_role"` · RPCs reachable |
| Production charges | `false` |

## Previously passed (not re-run this pass)

Persistence (subscribe/renew/cancel/redeploy) and webhook duplicate/concurrency/invalid-signature — completed earlier on the durable Supabase backend after migration `8bebdf8`.

## Authenticated acceptance (this pass)

| Check | Result |
|-------|--------|
| `owner_claims` / `app_admins` via service_role disposable fixture | **PASS** |
| Gallery write (HTTPS URLs) | **PASS** |
| Vacancy write | **PASS** |
| Marketing GET after writes | **PASS** (2 fields) |
| Cross-owner write | **DENIED** (`unauthorized-owner`) |
| Unpaid subscription write | **DENIED** (`unpaid-subscription`) |
| Admin commercial revenue summary | **PASS** — `ledgerBackend: supabase`, `productionChargesEnabled: false`, entitlements listed, estimated MRR/one-time rollup present |
| Sensitive vacancy (app validation) | **PASS** (earlier) |
| Cross-owner / unpaid unit guards | **PASS** (`commercial_ledger_access_guards.ts` 8/8) |

## Production readiness gates

- Stage 1 schema prep: **approved** — executable SQL in `20261201122000_commercial_ledger_production.sql` (ChatGPT applies after review; this agent does not)
- Keep `PRODUCTION_CHARGES_ENABLED = false` until charge authorization
- Do not merge PR #253 until product sign-off

## Caps / billing / ads

- Live Stripe charges: **disabled**
- Advertising budgets: **unchanged**
- Production database: **untouched**
