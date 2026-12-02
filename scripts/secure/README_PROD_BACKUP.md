# Production encrypted backup (Stage 1 hold)

## Credential entry (secure — never paste into chat)

1. Add **`NCHF_PROD_DATABASE_URL`** as a **Cloud Agent / environment secret** (must inject into the agent VM).  
   App publish Secrets alone are **not** enough — those values never reach this machine.
2. Value must be a **read-only** Postgres URI for project **`yiehgstweswxjakbcdzc` only**.
3. Prefer:
   - Direct host `db.yiehgstweswxjakbcdzc.supabase.co:5432`
   - A dedicated role with `SELECT` (and dump) privileges only — not the `postgres` superuser
4. Avoid transaction pooler `:6543`.
5. Optional override if only `postgres` is available: set agent env `NCHF_PROD_ALLOW_POSTGRES_ROLE=1` **and** keep `PGOPTIONS` read-only (script enforces `default_transaction_read_only=on`).

The agent never asks you to paste the URI into the chat transcript.

## Storage

| Path | Purpose |
|------|---------|
| `/cursor/stores/self/nchf-secure/prod-backups/` | Persistent encrypted dumps + passphrase + meta (outside GitHub) |
| `/tmp/nchf-secure/prod-backups/` | Legacy scratch only — script migrates passphrase once |

## Commands

```bash
./scripts/secure/prod_encrypted_pg_backup.sh dump
./scripts/secure/prod_encrypted_pg_backup.sh verify-restore
./scripts/secure/prod_encrypted_pg_backup.sh restore-isolated
```

## Hold gates before Stage 1 SQL apply

1. Supabase Auth incident resolved (or confirmed irrelevant).
2. Encrypted production dump exists in the persistent store.
3. `verify-restore` + `restore-isolated` smoke checks pass.
4. Then ChatGPT may apply production SQL under existing Stage 1 authorization.
