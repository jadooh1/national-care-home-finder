# Stage 1 human blocker card (copy/paste)

**Status:** HOLD — tracked Auth incident **resolved** (2026-12-02 ~02:45 UTC). Page **All Systems Operational**; Auth operational. Investigating incident `01MB2EZDZW7588ZHAX5BG3XRW3` (sa-east-1 project availability, impact none). Encrypted production dump **blocked** (checked 2026-12-30 ~03:30 UTC). Credential still missing.

**Need (unavoidable human action):** Cloud Agent / environment secret  
`NCHF_PROD_DATABASE_URL` = read-only Postgres URI for `yiehgstweswxjakbcdzc`  
Prefer `db.yiehgstweswxjakbcdzc.supabase.co:5432` · avoid pooler `:6543`  
Do **not** paste into chat. App publish Secrets alone do **not** inject into the agent VM.

**After secret is available to the agent:**  
`scripts/secure/prod_encrypted_pg_backup.sh` → `dump` → `verify-restore` → `restore-isolated`  
Store under `/cursor/stores/self/nchf-secure/prod-backups/`  
Then ChatGPT applies Stage 1 SQL (see `commercial_chatgpt_stage1_apply_handoff.md`).

**Still forbidden without separate approval:** production SQL by agent · merge PR #253 · live billing · ad budget increases.
