# Commercial launch readiness snapshot (2026-12-31 ~17:30 UTC)

## Platform / Stage 1

| Gate | State |
|------|-------|
| Development durable ledger GO | Done on `-dev` |
| Production Stage 1 SQL prepared | Ready on PR #253 (not applied) |
| Supabase platform | Status indicator **All Systems Operational** — Auth operational; Intermittent Network Issues `01MB6FFN88X9SABZ0ED7ZQ1CXX` still **monitoring** |
| Auth restore incident `01M8SDGTEFNA0KGTD36RK1MDB7` | **RESOLVED** (2026-12-02 ~02:45 UTC) |
| Encrypted prod dump | **Blocked** — need `NCHF_PROD_DATABASE_URL` as **Cloud Agent / environment** secret (app publish Secrets do not inject into the agent VM) |
| Live billing | **Off** |
| PR #253 | Draft |
| Ad budgets | Unchanged (Meta $180 / Google $120 / TikTok $0) |

## Launch materials ready (docs)

See `commercial_launch_asset_index.md` — pricing, onboarding, FAQs, marketing/email/Spanish, support, QA smoke, soft-launch 48h, organic announcement, KPIs, refund policy, outreach DMs, competitive brief, go-live gates.

**Organic Owner video (no boost):** IG https://www.instagram.com/reel/Dgad4t6hDSE/ · FB https://www.facebook.com/reel/1867121721090837

## Next agent action when URI arrives

1. Auth operational — once `NCHF_PROD_DATABASE_URL` is in the agent env and platform remains all-systems operational, proceed with dump.  
2. `./scripts/secure/prod_encrypted_pg_backup.sh dump` → `/cursor/stores/self/nchf-secure/prod-backups/`.  
3. `verify-restore` + `restore-isolated`.  
4. Update `commercial_ledger_production_backup_hold.md`; signal ChatGPT per `commercial_chatgpt_stage1_apply_handoff.md`.  
5. Agent does **not** apply production SQL, merge PR #253, enable billing, or change ads.  
