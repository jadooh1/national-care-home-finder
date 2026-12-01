# Production backup + migration hold (2026-12-01)

## Supabase status (checked before recommending apply)

| Item | Status |
|------|--------|
| Overall | **Partial System Degradation** (minor) |
| Active incident | **Auth Service Not Starting Correctly** — investigating (since 2026-12-01 ~18:22 UTC) |
| Impact note | Auth may fail to start after pause/restore; restart after restore fixes impacted projects |
| Dec 2026 scheduled | Shared Pooler maintenance in several non-US regions later in December (direct DB connections unaffected) |

**Recommendation:** **HOLD Stage 1 production migration execution** until (1) the Auth incident is resolved or confirmed irrelevant to `yiehgstweswxjakbcdzc`, and (2) an encrypted production `pg_dump` of that project is captured and integrity-verified.

## Manual backup posture (Free Plan / no scheduled backups)

| Item | Status |
|------|--------|
| `pg_dump` / `pg_restore` / OpenSSL tooling | Installed in agent environment |
| Secure output directory | `/tmp/nchf-secure/prod-backups` (mode 700, **outside GitHub**) |
| AES passphrase file | Present under that directory (mode 600); never committed |
| Operator script | `scripts/secure/prod_encrypted_pg_backup.sh` (`dump` / `verify-restore`) |
| Isolated encrypt→decrypt→restore pipeline | **PASS** on throwaway local Postgres (WA sample row restored; SHA-256 matched) |
| Live dump of `yiehgstweswxjakbcdzc` | **BLOCKED** — `NCHF_PROD_DATABASE_URL` not available to this agent |

### Human action required

Provide production database URI (or password + host) as secret `NCHF_PROD_DATABASE_URL` pointing at **`yiehgstweswxjakbcdzc` only** (prefer direct Postgres connection for dump, not transaction pooler). Do not paste into chat. After it is available, the agent will:

1. `pg_dump --format=custom` → AES-256-CBC encrypt → delete plaintext
2. `verify-restore` (decrypt, SHA-256 check, `pg_restore --list`)
3. Optionally restore into an isolated local cluster for schema smoke checks
4. Re-evaluate migration GO/HOLD with Auth status

## Sandbox / mock entitlements vs production paid features

Code hardening on PR branch:

- `isCommercialProductionHost()` detects `yiehgstweswxjakbcdzc.supabase.co`
- `grantCommercialEntitlement` **throws** on the production host
- `subjectHasSku` on production host ignores sandbox sources (`stripe-test`, `ledger-mock`) and only could authorize a future live `stripe` durable row
- Deployed production without durable credentials fails closed (`commercial-ledger-production-memory-forbidden`)

Unit coverage: `commercial_ledger_access_guards.ts` production-host denial test.

## Schema compatibility + rollback readiness (unchanged artifacts)

Still on draft PR #253:

- Forward: `20261201122000_commercial_ledger_production.sql`
- Rollback: `20261201122000_commercial_ledger_production_ROLLBACK.sql`
- Verify: `20261201122000_commercial_ledger_production_VERIFY.sql`

Guards already require backup confirmation setting `confirmed-pitr-or-snapshot` before apply/rollback. With Free Plan lacking scheduled backups, that confirmation must mean **this manual encrypted dump succeeded**.

## Explicit non-actions

- Production migration **not** applied
- No subscription purchases
- PR #253 remains draft / unmerged
- Live billing remains disabled
- Advertising budgets unchanged
