# Commercial durable ledger — acceptance evidence (PR #253)

Status: **code shipped; development SQL + service-role still human-gated**.

## Shipped in branch `cursor/wa-monetization-acceleration-5a8c`

- Development schema + RLS: `20261201120000_commercial_ledger_development.sql`
- Rollback: `20261201120000_commercial_ledger_development_ROLLBACK.sql`
- Production readiness (review only): `20261201121000_commercial_ledger_production.md`
- Production SQL twin refuses apply: `20261201122000_commercial_ledger_production.sql`
- Async durable ledger: `lib/commercial-ledger.ts` + `lib/supabase-service.ts`
- Durable owner marketing via ownership+entitlement RPC (no authenticated table writes)
- Atomic webhook RPC `commercial_apply_stripe_webhook` (partial failure → full rollback / Stripe retry)
- Deployed environments refuse silent memory fallback
- Access-guard tests: unauthorized owner, cross-owner, unpaid subscription
- Diagnostics: `GET /api/commercial/ledger/status`
- Unit tests (memory backend): commercial durable/lifecycle/PDF/launch/access-guard suites pass

## Live probe (post-deploy)

`GET https://national-care-home-finder-dev.vercel.app/api/commercial/ledger/status` returned:

- `ledgerBackend: "memory"`
- `serviceRoleConfigured: false`
- `durableAvailable: false`
- `productionChargesEnabled: false`

## Not done (blocked)

1. Apply development SQL on `ajjsyloyihcqdomywhik` only.
2. Set `SUPABASE_SERVICE_ROLE_KEY` on Vercel `-dev` + agent env.
3. Redeploy `-dev` and confirm `ledgerBackend: "supabase"`.
4. Persistence / concurrency / auto-webhook durable entitlement verification on `-dev`.
5. Authenticated owner gallery/vacancy/profile/analytics + admin revenue (needs `NCHF_DEV_*` or disposable accounts after service role).

## Explicit non-goals (unchanged)

- No production SQL apply
- No live Stripe / `PRODUCTION_CHARGES_ENABLED` remains false
- PR #253 stays draft / unmerged
- Advertising expenditure unchanged
