# Commercial launch readiness snapshot (2026-12-01 ~23:00 UTC)

## Platform / Stage 1

| Gate | State |
|------|-------|
| Development durable ledger GO | Done earlier on `-dev` |
| Production Stage 1 SQL prepared | Ready on PR #253 (not applied) |
| Supabase platform | **All Systems Operational** |
| Auth restore incident | **Monitoring** (fix in production) |
| Encrypted prod dump | **Blocked** — need `NCHF_PROD_DATABASE_URL` |
| Live billing | **Off** |
| PR #253 | Draft |
| Ad budgets | Unchanged |

## Launch materials ready (docs)

See `commercial_launch_asset_index.md` — pricing, onboarding, FAQs, marketing/email/Spanish snippets, support playbook, QA smoke, go-live gates.

## Next agent action when URI arrives

1. Confirm incident closed or dump-safe under monitoring.  
2. `prod_encrypted_pg_backup.sh dump` → persistent store.  
3. `verify-restore` + `restore-isolated`.  
4. Update hold doc; only then signal ChatGPT for Stage 1 SQL apply.
