# Production backup + migration hold (2026-12-01)

## Supabase status

| Item | Status |
|------|--------|
| Overall | Status indicator **All Systems Operational**, with **1 unresolved incident**: Intermittent Network Issues `01MB6FFN88X9SABZ0ED7ZQ1CXX` — opened 2026-12-31 ~16:38 UTC (`investigating`, impact `major`); moved to **monitoring** ~16:50 UTC. Outage windows reported 15:00–15:08 and 15:37–15:57 UTC. sa-east-1 project-availability incident `01MB2EZDZW7588ZHAX5BG3XRW3` **resolved** 2026-12-30 ~05:32 UTC. Customer Login Issues (`01MAW7MQ44VZY83863VYA4Y06N`) remains resolved |
| Auth component | **operational** |
| Auth incident | Tracked incident **RESOLVED** (`01M8SDGTEFNA0KGTD36RK1MDB7`) — 2026-12-02 ~02:45 UTC: impacted projects fixed; service normal |
| Monitor | Recurring agent timer `supabase-auth-incident-monitor` every 30 minutes (kept active until dump completes) |
| Last agent check | 2026-12-31 ~17:30 UTC — Auth operational; tracked Auth incident resolved; network incident `01MB6FFN88X9SABZ0ED7ZQ1CXX` still **monitoring**; **`NCHF_PROD_DATABASE_URL` still missing from agent env** |

**Recommendation:** **HOLD Stage 1 production migration execution** until an encrypted production dump is verified in the persistent store. Auth is operational; dump remains blocked on the missing agent-injectable credential, and the network incident is still in monitoring.

## Credential entry (secure) — escalate

- Secret name: **`NCHF_PROD_DATABASE_URL`**
- **Must be a Cloud Agent / environment secret** so this VM can read it. App publish Secrets (`bind-app-secrets`) never inject into the agent VM — insufficient alone.
- Entry: environment-setup / Cloud Agent Secrets card (never paste into chat) — setup actions re-requested 2026-12-02 ~06:30 UTC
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
| Auth incident clear for dump posture | **Hold** — tracked Auth incident resolved 2026-12-02; Auth operational as of 2026-12-31 ~17:30 UTC; network incident `01MB6FFN88X9SABZ0ED7ZQ1CXX` still **monitoring**; dump still blocked on credential |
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
| Refund/dispute soft policy | `commercial_refund_dispute_soft_policy.md` |
| Outreach DM templates | `commercial_outreach_dm_templates.md` |
| Competitive positioning brief | `commercial_competitive_positioning_brief.md` |
| ChatGPT Stage 1 apply handoff | `commercial_chatgpt_stage1_apply_handoff.md` |
| Waitlist ops checklist | `commercial_waitlist_ops_checklist.md` |
| Partner referral talking points | `commercial_partner_referral_talking_points.md` |
| Day-of comms checklist | `commercial_day_of_comms_checklist.md` |
| Compliance disclaimer sheet | `commercial_compliance_disclaimer_sheet.md` |
| Human blocker card | `commercial_stage1_human_blocker_card.md` |
| Customer pricing one-sheet | `commercial_pricing_one_sheet_customer.md` |
| Launch materials DoD | `commercial_launch_materials_dod.md` |
| Pricing UI early-access CTA | `/pricing` |

## Explicit non-actions

- Production SQL not applied  
- PR #253 remains draft  
- Live billing disabled  
- Advertising budgets unchanged  
