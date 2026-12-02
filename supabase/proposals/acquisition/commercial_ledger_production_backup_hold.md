# Production backup + migration hold (2026-12-01)

## Supabase status

| Item | Status |
|------|--------|
| Overall | **All Systems Operational** (as of ~22:51 UTC) |
| Auth incident | **Auth Service Not Starting Correctly after Restore** (`01M8SDGTEFNA0KGTD36RK1MDB7`) — status **monitoring** (fix rolled to production; team fixing affected projects) |
| Monitor | Recurring agent timer `supabase-auth-incident-monitor` every 30 minutes |
| Last agent check | 2026-12-02 ~02:30 UTC — platform **All Systems Operational**; Auth incident still **monitoring** (unchanged since 22:51 UTC); `NCHF_PROD_DATABASE_URL` still **missing value** — HOLD continues |

**Recommendation:** **HOLD Stage 1 production migration execution** until (1) the Auth incident is fully resolved/closed **or** confirmed irrelevant to a read-only `pg_dump`, **and** (2) an encrypted production dump is verified in the persistent store. Platform health improved, but **`NCHF_PROD_DATABASE_URL` remains the blocker for backup.**

## Credential entry (secure)

- Secret name: **`NCHF_PROD_DATABASE_URL`**
- Entry: Cursor Secrets / environment-setup card (never paste into chat) — card re-requested 2026-12-02 ~01:17 UTC; awaiting value
- Requirements: read-only role preferred; URI must reference `yiehgstweswxjakbcdzc`; avoid transaction pooler `:6543`
- Operator notes: `scripts/secure/README_PROD_BACKUP.md`
- After the secret is available to the agent environment: run `dump` → `verify-restore` → `restore-isolated` against `/cursor/stores/self/nchf-secure/prod-backups/` (not `/tmp` alone)

## Backup storage

| Location | Role |
|----------|------|
| `/cursor/stores/self/nchf-secure/prod-backups/` | **Persistent** encrypted dumps, passphrase, meta, isolated restore smoke |
| `/tmp/nchf-secure/prod-backups/` | Legacy scratch only |

Script: `scripts/secure/prod_encrypted_pg_backup.sh`  
Modes: `dump` (read-only session) · `verify-restore` · `restore-isolated`

| Step | Status |
|------|--------|
| Tooling + AES pipeline proof (synthetic) | Pass |
| Live dump of production | **Blocked on credential** |
| Restore of actual production ciphertext | **Blocked on dump** |

## Security / rollback

See `commercial_ledger_security_rollback_checklist.md`. Application sandbox/mock production denials are in place. Production SQL/rollback/VERIFY remain ready under Stage 1 authorization — **not applied**.

## Independent launch prep (while holding)

| Material | Path |
|----------|------|
| Pricing presentation | `commercial_pricing_presentation.md` |
| Customer onboarding | `commercial_customer_onboarding.md` |
| Marketing kit | `commercial_marketing_kit.md` |
| Owner FAQ | `commercial_owner_faq.md` |
| Aspiring FAQ | `commercial_aspiring_faq.md` |
| Support playbook | `commercial_support_playbook.md` |
| Go-live gate checklist | `commercial_go_live_gate_checklist.md` |
| Email sequences | `commercial_email_sequences.md` |
| Asset index | `commercial_launch_asset_index.md` |
| Soft-launch 48h runbook | `commercial_soft_launch_48h_runbook.md` |
| Organic launch announcement copy | `commercial_organic_launch_announcement_copy.md` |
| First-week KPI checklist | `commercial_first_week_kpi_checklist.md` |
| Pricing UI early-access CTA | `/pricing` |

## Explicit non-actions

- Production SQL not applied  
- PR #253 remains draft  
- Live billing disabled  
- Advertising budgets unchanged  
