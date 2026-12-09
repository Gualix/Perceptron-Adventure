#!/usr/bin/env bash
# Stage E27 — Encrypted PostgreSQL Backup Script (RPO <= 24h)
#
# Required env vars (load from a root-only 0600 env file, NEVER commit):
#   BACKUP_DIR            Local staging folder (default: /var/backups/perceptron)
#   BACKUP_PASSPHRASE     Passphrase for AES-256-CBC PBKDF2 encryption
#   RETENTION_DAYS        Local retention days (default: 14)
#   POSTGRES_CONTAINER    Docker container name when using local-db (default: docker-postgres-1)
#   POSTGRES_USER         Database user (default: perceptron_app)
#   POSTGRES_DB           Database name (default: perceptron_staging)
#   DATABASE_URL          Optional external Managed PostgreSQL URL (used instead of docker exec if set)
#   REMOTE_BACKUP_TARGET  Optional rclone/S3 destination (e.g. linode-s3:perceptron-backups/prod)

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/perceptron}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-docker-postgres-1}"
POSTGRES_USER="${POSTGRES_USER:-perceptron_app}"
POSTGRES_DB="${POSTGRES_DB:-perceptron_staging}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
RAW_FILE="${BACKUP_DIR}/perceptron_${TIMESTAMP}.dump"
ENC_FILE="${RAW_FILE}.enc"

if [[ -z "${BACKUP_PASSPHRASE:-}" ]]; then
  echo "[pg-backup] ERROR: BACKUP_PASSPHRASE must be set in environment." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

cleanup() {
  rm -f "${RAW_FILE}"
}
trap cleanup EXIT

echo "[pg-backup] Starting PostgreSQL dump (${TIMESTAMP})..."
if [[ -n "${DATABASE_URL:-}" ]]; then
  pg_dump "${DATABASE_URL}" --format=custom --no-owner --no-acl --file="${RAW_FILE}"
else
  docker exec "${POSTGRES_CONTAINER}" pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" --format=custom --no-owner --no-acl > "${RAW_FILE}"
fi

echo "[pg-backup] Encrypting backup with AES-256-CBC (PBKDF2)..."
openssl enc -aes-256-cbc -salt -pbkdf2 -iter 200000 \
  -in "${RAW_FILE}" \
  -out "${ENC_FILE}" \
  -pass env:BACKUP_PASSPHRASE

chmod 600 "${ENC_FILE}"
sha256sum "${ENC_FILE}" > "${ENC_FILE}.sha256"

if [[ -n "${REMOTE_BACKUP_TARGET:-}" ]]; then
  if command -v rclone >/dev/null 2>&1; then
    echo "[pg-backup] Uploading encrypted backup via rclone to ${REMOTE_BACKUP_TARGET}..."
    rclone copy "${ENC_FILE}" "${REMOTE_BACKUP_TARGET}"
    rclone copy "${ENC_FILE}.sha256" "${REMOTE_BACKUP_TARGET}"
  elif command -v aws >/dev/null 2>&1; then
    echo "[pg-backup] Uploading encrypted backup via aws s3 cp to ${REMOTE_BACKUP_TARGET}..."
    aws s3 cp "${ENC_FILE}" "${REMOTE_BACKUP_TARGET}/"
    aws s3 cp "${ENC_FILE}.sha256" "${REMOTE_BACKUP_TARGET}/"
  else
    echo "[pg-backup] ERROR: REMOTE_BACKUP_TARGET set but neither rclone nor aws CLI is installed." >&2
    exit 1
  fi
fi

echo "[pg-backup] Pruning local backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -type f \( -name "perceptron_*.dump.enc" -o -name "perceptron_*.dump.enc.sha256" \) -mtime +"${RETENTION_DAYS}" -delete

echo "[pg-backup] OK: ${ENC_FILE}"
