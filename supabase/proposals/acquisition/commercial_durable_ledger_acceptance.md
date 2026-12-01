# Commercial durable ledger — acceptance evidence (PR #253)

Status: **code shipped; development SQL + service-role still human-gated**.

## Shipped in branch `cursor/wa-monetization-acceleration-5a8c`

- Development schema + RLS: `20261201120000_commercial_ledger_development.sql`
- Rollback: `20261201120000_commercial_ledger_development_ROLLBACK.sql`
- Production Stage 1 (executable, ChatGPT apply): `20261201121000_commercial_ledger_production.md`
- Production SQL / rollback / verify: `20261201122000_commercial_ledger_production*.sql`
- Stage 1 prep evidence: `acquisition/commercial_ledger_production_stage1_prep.md`
- Async durable ledger: `lib/commercial-ledger.ts` + `lib/supabase-service.ts`
- Durable owner marketing via ownership+entitlement RPC (`service_role` EXECUTE only; no authenticated EXECUTE/table writes)
- Server route `/api/owner/marketing-fields` validates gallery/sensitive copy then passes session-derived `auth.getUser` owner id only
- Atomic webhook RPC `commercial_apply_stripe_webhook` (partial failure → full rollback / Stripe retry)
- Deployed environments refuse silent memory fallback
- Access-guard tests: unauthorized owner, cross-owner, unpaid subscription
- Diagnostics: `GET /api/commercial/ledger/status`
- Unit tests (memory backend): commercial durable/lifecycle/PDF/launch/access-guard suites pass

## Live probe (post-deploy)

After migration `8bebdf8` + Vercel `SUPABASE_SERVICE_ROLE_KEY` + redeploy:

- `ledgerBackend: "supabase"`
- `serviceRoleConfigured: true`
- `durableAvailable: true`
- `productionChargesEnabled: false`

See `commercial_launch_readiness_dec1.md` for persistence/webhook/auth evidence.

## Apply instruction (ChatGPT / development only)

Apply the latest `supabase/proposals/20261201120000_commercial_ledger_development.sql` on **`ajjsyloyihcqdomywhik` only** after this corrected commit lands on PR #253. Do **not** apply to production. Rollback twin: `20261201120000_commercial_ledger_development_ROLLBACK.sql`.

## Not done (blocked)

1. Apply development SQL on `ajjsyloyihcqdomywhik` only (ChatGPT connectivity).
2. Set `SUPABASE_SERVICE_ROLE_KEY` on Vercel `-dev` + agent env.
3. Redeploy `-dev` and confirm `ledgerBackend: "supabase"`.
4. Persistence / concurrency / auto-webhook durable entitlement verification on `-dev`.
5. Authenticated owner gallery/vacancy/profile/analytics + admin revenue (needs `NCHF_DEV_*` or disposable accounts after service role).

## Explicit non-goals (unchanged)

- No production SQL apply
- No live Stripe / `PRODUCTION_CHARGES_ENABLED` remains false
- PR #253 stays draft / unmerged
- Advertising expenditure unchanged
