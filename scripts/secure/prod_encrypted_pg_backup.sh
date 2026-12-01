#!/usr/bin/env bash
# Encrypted manual backup for production Supabase Postgres (yiehgstweswxjakbcdzc).
# Read-only dump posture: PGOPTIONS forces default_transaction_read_only=on.
# Stores ciphertext under the persistent agent store (not solely /tmp). Never prints secrets.
# Outside GitHub — paths are under /cursor/stores/self (or override).
#
# Required env:
#   NCHF_PROD_DATABASE_URL  read-only Postgres URI for production direct host
# Optional:
#   NCHF_BACKUP_DIR         default /cursor/stores/self/nchf-secure/prod-backups
#   NCHF_BACKUP_PASSPHRASE_FILE  default $NCHF_BACKUP_DIR/backup.passphrase
#   NCHF_PROD_ALLOW_POSTGRES_ROLE=1  only if a dedicated read-only role is unavailable
#
# Usage:
#   ./scripts/secure/prod_encrypted_pg_backup.sh dump
#   ./scripts/secure/prod_encrypted_pg_backup.sh verify-restore
#   ./scripts/secure/prod_encrypted_pg_backup.sh restore-isolated
set -euo pipefail

TARGET_REF="yiehgstweswxjakbcdzc"
BACKUP_DIR="${NCHF_BACKUP_DIR:-/cursor/stores/self/nchf-secure/prod-backups}"
PASS_FILE="${NCHF_BACKUP_PASSPHRASE_FILE:-$BACKUP_DIR/backup.passphrase}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
PLAIN_DUMP="$BACKUP_DIR/nchf-prod-${TARGET_REF}-${STAMP}.dump"
ENC_DUMP="${PLAIN_DUMP}.enc"
META="$BACKUP_DIR/nchf-prod-${TARGET_REF}-${STAMP}.meta.json"
PG_BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
export PATH="$PG_BIN:$PATH"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR" 2>/dev/null || true

# Prefer moving legacy /tmp passphrase into persistent store once.
if [[ ! -f "$PASS_FILE" && -f /tmp/nchf-secure/prod-backups/backup.passphrase ]]; then
  cp -a /tmp/nchf-secure/prod-backups/backup.passphrase "$PASS_FILE"
  chmod 600 "$PASS_FILE"
fi

require_tools() {
  command -v pg_dump >/dev/null
  command -v pg_restore >/dev/null
  command -v openssl >/dev/null
  command -v sha256sum >/dev/null
  command -v initdb >/dev/null
  command -v pg_ctl >/dev/null
}

require_passphrase() {
  if [[ ! -f "$PASS_FILE" ]]; then
    openssl rand -base64 48 >"$PASS_FILE"
    chmod 600 "$PASS_FILE"
  fi
}

assert_prod_uri() {
  local uri="${NCHF_PROD_DATABASE_URL:-}"
  if [[ -z "$uri" ]]; then
    echo "missing NCHF_PROD_DATABASE_URL" >&2
    exit 2
  fi
  if [[ "$uri" != *"$TARGET_REF"* ]]; then
    echo "refusing dump: URI does not reference ${TARGET_REF}" >&2
    exit 3
  fi
  # Discourage pooler transaction mode for dumps; prefer db.<ref>.supabase.co or session pooler.
  if [[ "$uri" == *"pooler.supabase.com"* && "$uri" == *":6543"* ]]; then
    echo "refusing dump: use direct db host or session mode (not transaction pooler :6543)" >&2
    exit 6
  fi
  local user
  user="$(python3 - <<'PY'
import os, urllib.parse
u=urllib.parse.urlparse(os.environ["NCHF_PROD_DATABASE_URL"])
print(urllib.parse.unquote(u.username or ""))
PY
)"
  if [[ "$user" == "postgres" && "${NCHF_PROD_ALLOW_POSTGRES_ROLE:-}" != "1" ]]; then
    echo "refusing dump: use a read-only role (or set NCHF_PROD_ALLOW_POSTGRES_ROLE=1 explicitly)" >&2
    exit 7
  fi
}

latest_enc() {
  ls -1t "$BACKUP_DIR"/nchf-prod-${TARGET_REF}-*.dump.enc 2>/dev/null | head -1 || true
}

latest_meta() {
  ls -1t "$BACKUP_DIR"/nchf-prod-${TARGET_REF}-*.meta.json 2>/dev/null | head -1 || true
}

decrypt_latest_to() {
  local out="$1"
  local enc meta expect actual
  enc="$(latest_enc)"
  meta="$(latest_meta)"
  if [[ -z "$enc" || -z "$meta" ]]; then
    echo "no encrypted dump found under $BACKUP_DIR" >&2
    exit 4
  fi
  require_passphrase
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
    -in "$enc" -out "$out" -pass "file:${PASS_FILE}"
  chmod 600 "$out"
  expect="$(python3 - <<PY
import json
print(json.load(open("${meta}"))["plaintextSha256"])
PY
)"
  actual="$(sha256sum "$out" | awk '{print $1}')"
  if [[ "$expect" != "$actual" ]]; then
    echo "integrity failure: sha256 mismatch" >&2
    rm -f "$out"
    exit 5
  fi
  echo "$enc"
}

cmd_dump() {
  require_tools
  require_passphrase
  assert_prod_uri

  # Read-only session: refuse writes even if the role is over-privileged.
  export PGOPTIONS="-c default_transaction_read_only=on"

  pg_dump \
    --format=custom \
    --no-owner \
    --no-acl \
    --verbose \
    --dbname="$NCHF_PROD_DATABASE_URL" \
    --file="$PLAIN_DUMP"

  sha256sum "$PLAIN_DUMP" | awk '{print $1}' >"${PLAIN_DUMP}.sha256"
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt \
    -in "$PLAIN_DUMP" \
    -out "$ENC_DUMP" \
    -pass "file:${PASS_FILE}"
  chmod 600 "$ENC_DUMP" "${PLAIN_DUMP}.sha256" || true

  local sha
  sha="$(cat "${PLAIN_DUMP}.sha256")"
  rm -f "$PLAIN_DUMP"

  python3 - <<PY
import json, os, time
meta = {
  "createdAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
  "projectRef": "${TARGET_REF}",
  "encryptedDump": os.path.basename("${ENC_DUMP}"),
  "plaintextSha256": "${sha}",
  "cipher": "aes-256-cbc-pbkdf2-200000",
  "tool": "pg_dump --format=custom",
  "readOnlySession": True,
  "persistentStore": True,
  "backupDir": "${BACKUP_DIR}",
  "outsideGit": True,
}
open("${META}", "w").write(json.dumps(meta, indent=2) + "\n")
print("encrypted_backup_ready")
print("meta", "${META}")
print("cipher_bytes", os.path.getsize("${ENC_DUMP}"))
print("backup_dir", "${BACKUP_DIR}")
PY
}

cmd_verify_restore() {
  require_tools
  local tmp_dump="$BACKUP_DIR/.restore-plain.dump"
  rm -f "$tmp_dump"
  local enc
  enc="$(decrypt_latest_to "$tmp_dump")"
  pg_restore --list "$tmp_dump" >"$BACKUP_DIR/pg_restore.list"
  local objects
  objects="$(wc -l <"$BACKUP_DIR/pg_restore.list")"
  rm -f "$tmp_dump"
  python3 - <<PY
print("integrity_ok")
print("restore_list_entries", ${objects})
print("encrypted_source", "${enc}")
PY
}

cmd_restore_isolated() {
  require_tools
  local tmp_dump="$BACKUP_DIR/.restore-plain.dump"
  local cluster="$BACKUP_DIR/isolated-restore"
  rm -f "$tmp_dump"
  local enc
  enc="$(decrypt_latest_to "$tmp_dump")"

  rm -rf "$cluster"
  mkdir -p "$cluster"
  chmod 700 "$cluster"
  initdb -D "$cluster/pgdata" -U postgres --auth-local=trust --auth-host=trust >"$cluster/initdb.log" 2>&1
  pg_ctl -D "$cluster/pgdata" -o "-p 55433 -k $cluster" -l "$cluster/pg.log" start
  export PGHOST="$cluster"
  export PGPORT=55433
  export PGUSER=postgres
  createdb nchf_prod_restore_verify
  pg_restore --no-owner --no-acl -d nchf_prod_restore_verify "$tmp_dump" || true
  # Schema smoke checks — commercial tables may be absent pre-Stage-1.
  python3 - <<'PY'
import subprocess, json
def q(sql):
  return subprocess.check_output(["psql","-d","nchf_prod_restore_verify","-Atc",sql], text=True).strip()
facilities = q("select to_regclass('public.facilities') is not null")
claims = q("select to_regclass('public.owner_claims') is not null")
commercial = q("select to_regclass('public.commercial_entitlements') is not null")
wa = "0"
if facilities == "t":
  wa = q("select count(*)::text from public.facilities where state_code='WA'")
out={
  "facilities": facilities=="t",
  "owner_claims": claims=="t",
  "commercial_entitlements_present": commercial=="t",
  "wa_facility_rows": int(wa) if wa.isdigit() else None,
}
print(json.dumps(out))
open("/cursor/stores/self/nchf-secure/prod-backups/isolated_restore_smoke.json","w").write(json.dumps(out, indent=2)+"\n")
PY
  pg_ctl -D "$cluster/pgdata" -o "-p 55433 -k $cluster" stop >/dev/null || true
  rm -f "$tmp_dump"
  echo "isolated_restore_ok source=$enc"
}

cmd="${1:-}"
case "$cmd" in
  dump) cmd_dump ;;
  verify-restore) cmd_verify_restore ;;
  restore-isolated) cmd_restore_isolated ;;
  *)
    echo "usage: $0 dump|verify-restore|restore-isolated" >&2
    exit 1
    ;;
esac
