#!/usr/bin/env bash
# Stage E27 — Deterministic Application Rollback by Immutable GHCR Image SHA
#
# Safety rule (PLAN_MAESTRO §9):
#   NEVER revert PostgreSQL schema migrations destructively.
#   Only roll back application containers to a backward-compatible image SHA;
#   if database rollback is needed, restore from a verified pg-backup.sh dump.
#
# Usage on Linode:
#   ./infra/ops/rollback-linode.sh <TARGET_GIT_SHA>

set -euo pipefail

TARGET_SHA="${1:-}"
REPO_OWNER="${REPO_OWNER:-gualix}"
COMPOSE_FILE="${COMPOSE_FILE:-infra/docker/docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-.env.prod}"
COMPOSE_PROFILE="${COMPOSE_PROFILE:-local-db}"
HEALTH_BASE_URL="${HEALTH_BASE_URL:-http://127.0.0.1:8080}"

if [[ -z "${TARGET_SHA}" || ! "${TARGET_SHA}" =~ ^[0-9a-f]{7,40}$ ]]; then
  echo "[rollback] ERROR: Provide a valid commit SHA (7-40 hex chars)." >&2
  exit 1
fi

export WEB_IMAGE="ghcr.io/${REPO_OWNER}/perceptron-adventure-web:${TARGET_SHA}"
export API_IMAGE="ghcr.io/${REPO_OWNER}/perceptron-adventure-api:${TARGET_SHA}"

echo "[rollback] Rolling back to immutable GHCR images for SHA=${TARGET_SHA}..."
docker compose -f "${COMPOSE_FILE}" --profile "${COMPOSE_PROFILE}" --env-file "${ENV_FILE}" pull web api
docker compose -f "${COMPOSE_FILE}" --profile "${COMPOSE_PROFILE}" --env-file "${ENV_FILE}" up -d --no-deps web api

echo "[rollback] Waiting for post-rollback health checks..."
for attempt in 1 2 3 4 5 6; do
  if curl -fsS -m 5 "${HEALTH_BASE_URL}/healthz" >/dev/null 2>&1 && \
     curl -fsS -m 5 "${HEALTH_BASE_URL}/api/health" >/dev/null 2>&1; then
    echo "[rollback] PASS: Application rolled back and healthy on SHA=${TARGET_SHA}."
    exit 0
  fi
  echo "[rollback] Waiting (${attempt}/6)..."
  sleep 3
done

echo "[rollback] ERROR: Health checks failed after rollback to ${TARGET_SHA}." >&2
exit 1
