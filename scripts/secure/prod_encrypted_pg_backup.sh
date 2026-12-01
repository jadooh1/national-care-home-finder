#!/usr/bin/env bash
# Encrypted manual backup for production Supabase Postgres (yiehgstweswxjakbcdzc).
# Writes ONLY under /tmp/nchf-secure/prod-backups (outside Git). Never prints secrets.
#
# Required env:
#   NCHF_PROD_DATABASE_URL  postgres URI for production (session or direct mode preferred for dump)
# Optional:
#   NCHF_BACKUP_DIR         default /tmp/nchf-secure/prod-backups
#   NCHF_BACKUP_PASSPHRASE_FILE  default $NCHF_BACKUP_DIR/backup.passphrase
#
# Usage:
#   ./scripts/secure/prod_encrypted_pg_backup.sh dump
#   ./scripts/secure/prod_encrypted_pg_backup.sh verify-restore
set -euo pipefail

TARGET_REF="yiehgstweswxjakbcdzc"
BACKUP_DIR="${NCHF_BACKUP_DIR:-/tmp/nchf-secure/prod-backups}"
PASS_FILE="${NCHF_BACKUP_PASSPHRASE_FILE:-$BACKUP_DIR/backup.passphrase}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
PLAIN_DUMP="$BACKUP_DIR/nchf-prod-${TARGET_REF}-${STAMP}.dump"
ENC_DUMP="${PLAIN_DUMP}.enc"
META="$BACKUP_DIR/nchf-prod-${TARGET_REF}-${STAMP}.meta.json"
RESTORE_DIR="$BACKUP_DIR/restore-scratch"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

require_tools() {
  command -v pg_dump >/dev/null
  command -v pg_restore >/dev/null
  command -v openssl >/dev/null
  command -v sha256sum >/dev/null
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
}

cmd_dump() {
  require_tools
  require_passphrase
  assert_prod_uri

  # Custom format (-Fc) for pg_restore integrity checks; no owner/ACL noise optional later.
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
  chmod 600 "$ENC_DUMP" "$PLAIN_DUMP" "${PLAIN_DUMP}.sha256" || true

  # Remove plaintext dump after encryption; keep ciphertext + checksum of plaintext.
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
  "outsideGit": True,
}
open("${META}", "w").write(json.dumps(meta, indent=2) + "\n")
print("encrypted_backup_ready")
print("meta", "${META}")
print("cipher_bytes", os.path.getsize("${ENC_DUMP}"))
PY
}

cmd_verify_restore() {
  require_tools
  require_passphrase
  local latest_enc latest_meta
  latest_enc="$(ls -1t "$BACKUP_DIR"/nchf-prod-${TARGET_REF}-*.dump.enc 2>/dev/null | head -1 || true)"
  latest_meta="$(ls -1t "$BACKUP_DIR"/nchf-prod-${TARGET_REF}-*.meta.json 2>/dev/null | head -1 || true)"
  if [[ -z "$latest_enc" || -z "$latest_meta" ]]; then
    echo "no encrypted dump found under $BACKUP_DIR" >&2
    exit 4
  fi

  local tmp_dump="$BACKUP_DIR/.restore-plain.dump"
  rm -f "$tmp_dump"
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
    -in "$latest_enc" \
    -out "$tmp_dump" \
    -pass "file:${PASS_FILE}"
  chmod 600 "$tmp_dump"

  local expect actual
  expect="$(python3 - <<PY
import json
print(json.load(open("${latest_meta}"))["plaintextSha256"])
PY
)"
  actual="$(sha256sum "$tmp_dump" | awk '{print $1}')"
  if [[ "$expect" != "$actual" ]]; then
    echo "integrity failure: sha256 mismatch" >&2
    rm -f "$tmp_dump"
    exit 5
  fi

  # List-only restore readiness (does not need a live server).
  pg_restore --list "$tmp_dump" >/tmp/nchf-secure/prod-backups/pg_restore.list
  local objects
  objects="$(wc -l </tmp/nchf-secure/prod-backups/pg_restore.list)"
  rm -f "$tmp_dump"

  python3 - <<PY
print("integrity_ok")
print("restore_list_entries", ${objects})
print("encrypted_source", "${latest_enc}")
PY
}

cmd="${1:-}"
case "$cmd" in
  dump) cmd_dump ;;
  verify-restore) cmd_verify_restore ;;
  *)
    echo "usage: $0 dump|verify-restore" >&2
    exit 1
    ;;
esac
