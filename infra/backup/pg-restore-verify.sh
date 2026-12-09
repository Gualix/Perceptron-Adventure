#!/usr/bin/env bash
# Stage E27 — Isolated PostgreSQL Restore Verification Script (RTO <= 4h)
#
# Decrypts the latest encrypted backup, verifies SHA-256 checksum, restores into
# an isolated temporary database (`perceptron_restore_verify`), checks critical tables,
# and drops the temporary database without touching staging/production data.

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/perceptron}"
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-docker-postgres-1}"
POSTGRES_USER="${POSTGRES_USER:-perceptron_app}"
VERIFY_DB="${VERIFY_DB:-perceptron_restore_verify}"

if [[ -z "${BACKUP_PASSPHRASE:-}" ]]; then
  echo "[pg-restore-verify] ERROR: BACKUP_PASSPHRASE must be set in environment." >&2
  exit 1
fi

LATEST_ENC="$(ls -1t "${BACKUP_DIR}"/perceptron_*.dump.enc 2>/dev/null | head -n 1 || true)"
if [[ -z "${LATEST_ENC}" ]]; then
  echo "[pg-restore-verify] ERROR: No encrypted backups found in ${BACKUP_DIR}." >&2
  exit 1
fi

if [[ -f "${LATEST_ENC}.sha256" ]]; then
  echo "[pg-restore-verify] Verifying SHA-256 checksum..."
  sha256sum -c "${LATEST_ENC}.sha256"
fi

TMP_DUMP="$(mktemp /tmp/perceptron_restore_XXXXXX.dump)"
cleanup() {
  rm -f "${TMP_DUMP}"
  docker exec "${POSTGRES_CONTAINER}" psql -U "${POSTGRES_USER}" -d postgres -c "DROP DATABASE IF EXISTS ${VERIFY_DB};" >/dev/null 2>&1 || true
}
trap cleanup EXIT

STARTED_AT="$(date +%s)"
echo "[pg-restore-verify] Decrypting ${LATEST_ENC}..."
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
  -in "${LATEST_ENC}" \
  -out "${TMP_DUMP}" \
  -pass env:BACKUP_PASSPHRASE

echo "[pg-restore-verify] Creating isolated verification database ${VERIFY_DB}..."
docker exec "${POSTGRES_CONTAINER}" psql -U "${POSTGRES_USER}" -d postgres -c "DROP DATABASE IF EXISTS ${VERIFY_DB};"
docker exec "${POSTGRES_CONTAINER}" psql -U "${POSTGRES_USER}" -d postgres -c "CREATE DATABASE ${VERIFY_DB};"

echo "[pg-restore-verify] Restoring dump into ${VERIFY_DB}..."
docker exec -i "${POSTGRES_CONTAINER}" pg_restore -U "${POSTGRES_USER}" -d "${VERIFY_DB}" --no-owner --no-acl < "${TMP_DUMP}"

echo "[pg-restore-verify] Validating critical schema tables..."
docker exec "${POSTGRES_CONTAINER}" psql -U "${POSTGRES_USER}" -d "${VERIFY_DB}" -v ON_ERROR_STOP=1 -c "
  SELECT 'users' AS tbl, count(*) FROM users
  UNION ALL SELECT 'save_games', count(*) FROM save_games
  UNION ALL SELECT 'canonical_agents', count(*) FROM canonical_agents
  UNION ALL SELECT 'telemetry_events', count(*) FROM telemetry_events
  UNION ALL SELECT 'admin_audit_logs', count(*) FROM admin_audit_logs;
"

ENDED_AT="$(date +%s)"
ELAPSED=$((ENDED_AT - STARTED_AT))
echo "[pg-restore-verify] PASS: Isolated restore verified in ${ELAPSED}s."
