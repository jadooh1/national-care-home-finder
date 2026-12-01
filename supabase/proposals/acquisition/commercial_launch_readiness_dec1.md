# Commercial launch readiness — development evidence (PR #253)

**Date:** 2026-12-01  
**Branch:** `cursor/wa-monetization-acceleration-5a8c` (draft)  
**Migration applied:** `8bebdf8` commercial ledger on `ajjsyloyihcqdomywhik`  
**Host:** `https://national-care-home-finder-dev.vercel.app`  
**Non-goals held:** PR draft · `PRODUCTION_CHARGES_ENABLED=false` · WA exclusive · ad budgets unchanged · no production SQL

## Durable ledger status

| Check | Result |
|-------|--------|
| Redeploy after `SUPABASE_SERVICE_ROLE_KEY` | Ready |
| `GET /api/commercial/ledger/status` | `ledgerBackend: "supabase"` · `serviceRoleConfigured: true` · `silentMemoryFallback: false` |
| Production charges | `false` |

## Persistence

| Check | Result |
|-------|--------|
| Subscribe `owner-professional` via lifecycle | `entitled: true`, `ledgerBackend: supabase` |
| Renew subscription | Updated durable row (`fc8dd5e3-…`) |
| Webhook one-time city grant | `entitlementGranted: true` + download token |
| County entitlement after redeploy | Still `allowed: true` |
| Cancel professional | Entitlement check → `product-not-entitled` |
| One-time county remains after cancel | Still allowed |

## Webhook atomicity / concurrency / recovery

| Check | Result |
|-------|--------|
| Duplicate event id | `duplicate: true` (200) |
| 5× concurrent identical events | 1 grant + 4 duplicates (`ledgerBackend: supabase`) |
| Invalid signature | `400 invalid-signature` (no entitlement side effect) |
| Follow-up unique county event | Granted + download token |

## Authenticated owner / admin

| Check | Result |
|-------|--------|
| Disposable owner create + WA claim + Professional grant | **PASS** |
| Owner analytics (session) | **PASS** (`ok: true`, aggregates returned) |
| Sensitive vacancy rejection | **PASS** (`error: sensitive`) |
| Gallery / vacancy durable write | **BLOCKED** — `permission denied for function commercial_upsert_owner_marketing` (service_role EXECUTE missing/incomplete after apply) |
| Disposable admin → revenue summary | **BLOCKED** — `permission denied for table app_admins` on service_role insert/select path |
| Grant patch prepared | `20261201123000_commercial_ledger_service_role_grants_development.sql` (development only) |

## Remaining unavoidable action

ChatGPT/human: apply **`20261201123000_commercial_ledger_service_role_grants_development.sql`** on **`ajjsyloyihcqdomywhik` only**, then re-run gallery/vacancy + admin revenue acceptance on `-dev`.

## Caps / billing / ads

- Live Stripe charges: **disabled**
- Advertising budgets: **unchanged** (separate Dec 1 paid-ads launch already logged on `development`)
