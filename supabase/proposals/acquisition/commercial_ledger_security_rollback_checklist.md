# Commercial ledger — security & rollback checklist (Stage 1 hold)

## Security (application)

| Check | Status |
|-------|--------|
| `PRODUCTION_CHARGES_ENABLED = false` | Pass |
| Durable ledger client locked to development host until Stage 2 app wiring | Pass |
| Production host refuses `grantCommercialEntitlement` | Pass (unit) |
| Production host `subjectHasSku` ignores `stripe-test` / `ledger-mock` | Pass (unit) |
| Marketing RPC EXECUTE: service_role only | Pass (dev verified; prod SQL encodes same) |
| Owner isolation RLS + admin SELECT via `app_admins` | Pass (SQL) |
| Webhook atomic apply + duplicate/stale reclaim | Pass (dev + SQL) |
| Sandbox entitlements cannot authorize prod paid features | Pass |

## Rollback readiness (production SQL artifacts)

| Check | Status |
|-------|--------|
| Forward SQL host + auth + backup confirmation guards | Pass (`20261201122000_…_production.sql`) |
| Rollback SQL separate authorization value | Pass (`…_ROLLBACK.sql`) |
| VERIFY preflight / postflight | Pass (`…_VERIFY.sql`) |
| Rollback does not drop WA `facilities` / `owner_claims` | Pass (static review) |
| Manual encrypted backup required (Free Plan) | **Pending credential** |
| Backup stored in persistent agent store | Path ready: `/cursor/stores/self/nchf-secure/prod-backups` |
| Isolated restore of **production** dump | **Pending dump** |

## Hold gates (must all be green before ChatGPT apply)

1. [ ] Supabase Auth incident resolved / confirmed irrelevant  
2. [ ] `NCHF_PROD_DATABASE_URL` read-only URI provided via Secrets  
3. [ ] `prod_encrypted_pg_backup.sh dump` succeeded into persistent store  
4. [ ] `verify-restore` + `restore-isolated` passed on that ciphertext  
5. [ ] This checklist re-reviewed after backup  

Stage 1 authorization remains valid; execution stays on hold until the gates above clear.
