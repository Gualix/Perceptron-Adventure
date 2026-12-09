#!/usr/bin/env bash
# Stage E27 — Lightweight Health, Disk & RAM Monitor for Linode (4 GB RAM safe)
#
# Optional env vars:
#   BASE_URL           Target base URL (default: http://127.0.0.1:8080)
#   DISK_THRESHOLD     Alert if root disk usage % >= value (default: 85)
#   MEM_THRESHOLD      Alert if RAM usage % >= value (default: 90)
#   ALERT_WEBHOOK_URL  Optional webhook URL (Discord/Slack/ntfy) for alert delivery

set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:8080}"
DISK_THRESHOLD="${DISK_THRESHOLD:-85}"
MEM_THRESHOLD="${MEM_THRESHOLD:-90}"
TIMESTAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
ALERTS=()

send_alert() {
  local message="$1"
  echo "[health-monitor] ALERT (${TIMESTAMP}): ${message}" >&2
  if [[ -n "${ALERT_WEBHOOK_URL:-}" ]]; then
    curl -fsS -m 5 -X POST -H "Content-Type: application/json" \
      -d "{\"content\":\"[PERCEPTRON ALERT] ${message}\"}" \
      "${ALERT_WEBHOOK_URL}" >/dev/null 2>&1 || true
  fi
}

# 1. HTTP probes
if ! curl -fsS -m 5 "${BASE_URL}/healthz" >/dev/null 2>&1; then
  ALERTS+=("Web /healthz failed on ${BASE_URL}")
fi

if ! curl -fsS -m 5 "${BASE_URL}/api/health" >/dev/null 2>&1; then
  ALERTS+=("API /api/health failed on ${BASE_URL}")
fi

# 2. Disk usage check
DISK_PCT="$(df -P / | awk 'NR==2 {gsub("%","",$5); print $5}')"
if [[ -n "${DISK_PCT}" && "${DISK_PCT}" -ge "${DISK_THRESHOLD}" ]]; then
  ALERTS+=("Root disk usage at ${DISK_PCT}% (threshold ${DISK_THRESHOLD}%)")
fi

# 3. Memory usage check (Linux /proc/meminfo)
if [[ -r /proc/meminfo ]]; then
  MEM_PCT="$(awk '/MemTotal:/ {t=$2} /MemAvailable:/ {a=$2} END {if (t>0) printf "%d", ((t-a)*100)/t}' /proc/meminfo)"
  if [[ -n "${MEM_PCT}" && "${MEM_PCT}" -ge "${MEM_THRESHOLD}" ]]; then
    ALERTS+=("RAM usage at ${MEM_PCT}% (threshold ${MEM_THRESHOLD}%)")
  fi
fi

if [[ "${#ALERTS[@]}" -gt 0 ]]; then
  JOINED="$(IFS='; '; echo "${ALERTS[*]}")"
  send_alert "${JOINED}"
  exit 1
fi

echo "[health-monitor] OK (${TIMESTAMP}) base=${BASE_URL} disk=${DISK_PCT:-n/a}%"
