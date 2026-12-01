# Production backup + migration hold (2026-12-01)

## Supabase status

| Item | Status |
|------|--------|
| Overall | **Partial System Degradation** (minor) — last checked via status API |
| Active incident | **Auth Service Not Starting Correctly** (`01M8SDGTEFNA0KGTD36RK1MDB7`) — investigating |
| Monitor | Recurring agent timer `supabase-auth-incident-monitor` every 30 minutes |
| Last agent check | 2026-12-01 ~21:00 UTC — incident still **identified** (no newer status since 20:29 UTC; staging testing / production roll-out pending); credential still **missing** |

**Recommendation:** **HOLD Stage 1 production migration execution** until the Auth incident is resolved (or confirmed irrelevant) **and** an encrypted production dump is verified in the persistent store.

## Credential entry (secure)

- Secret name: **`NCHF_PROD_DATABASE_URL`**
- Entry: Cursor Secrets / environment-setup card (never paste into chat)
- Requirements: read-only role preferred; URI must reference `yiehgstweswxjakbcdzc`; avoid transaction pooler `:6543`
- Operator notes: `scripts/secure/README_PROD_BACKUP.md`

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
| Pricing UI early-access CTA | `/pricing` |

## Explicit non-actions

- Production SQL not applied  
- PR #253 remains draft  
- Live billing disabled  
- Advertising budgets unchanged  
