# ChatGPT Stage 1 apply handoff (after dump verifies)

Use only when encrypted production backup is verified in `/cursor/stores/self/nchf-secure/prod-backups/` and the hold doc flips dump status to Pass. Agent does **not** apply SQL.

**Pre-condition already met:** Supabase Auth incident `01M8SDGTEFNA0KGTD36RK1MDB7` **resolved** (2026-12-02 ~02:45 UTC); platform All Systems Operational (reconfirmed through 2026-12-03). Remaining gate before this handoff: agent-env `NCHF_PROD_DATABASE_URL` → dump → verify-restore → restore-isolated.

## Give ChatGPT

1. Project: production Supabase **`yiehgstweswxjakbcdzc` only**.  
2. Apply in order:  
   - `supabase/proposals/20261201122000_commercial_ledger_production.sql`  
   - Then run VERIFY from the paired VERIFY script/section in Stage 1 prep.  
3. Rollback ready: paired ROLLBACK under the same proposal set — do not invent ad-hoc drops.  
4. Confirm session guards / least-privilege notes in `commercial_ledger_production_stage1_prep.md`.  

## After ChatGPT confirms VERIFY green

- Agent may update hold/readiness docs only.  
- Still **no** PR #253 merge, **no** `PRODUCTION_CHARGES_ENABLED=true`, **no** ad budget increases without separate approval.  
- Soft-launch runbook + Gate 1/2/3 remain separate product decisions.

## Do not include in the handoff

- Service-role keys or database URIs in chat  
- Instructions to merge the draft PR  
- Live Stripe key rotation unless already approved elsewhere  
