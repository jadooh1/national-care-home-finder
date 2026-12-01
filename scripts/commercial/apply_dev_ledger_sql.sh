#!/usr/bin/env bash
# Apply commercial ledger SQL to DEVELOPMENT Supabase only.
# Requires: PGPASSWORD for postgres.ajjsyloyihcqdomywhik via pooler.
# Refuses production host. Never prints secrets.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SQL="$ROOT/supabase/proposals/20261201120000_commercial_ledger_development.sql"
HOST="${NCHF_DEV_PGHOST:-aws-1-us-west-2.pooler.supabase.com}"
USER="${NCHF_DEV_PGUSER:-postgres.ajjsyloyihcqdomywhik}"
DB="${NCHF_DEV_PGDATABASE:-postgres}"
PORT="${NCHF_DEV_PGPORT:-6543}"

if [[ ! -f "$SQL" ]]; then
  echo "missing SQL proposal: $SQL" >&2
  exit 1
fi
if [[ -z "${PGPASSWORD:-}" ]]; then
  echo "PGPASSWORD is required to apply development ledger SQL." >&2
  exit 2
fi
if [[ "$USER" != *ajjsyloyihcqdomywhik* ]]; then
  echo "refusing non-development postgres user: $USER" >&2
  exit 3
fi
if [[ "$HOST" == *yiehgstweswxjakbcdzc* ]]; then
  echo "refusing production host" >&2
  exit 3
fi

echo "Applying commercial ledger SQL to development pooler as $USER@$HOST:$PORT/$DB"
psql "host=$HOST port=$PORT dbname=$DB user=$USER sslmode=require" -v ON_ERROR_STOP=1 -f "$SQL"
echo "OK: development commercial ledger tables applied."
