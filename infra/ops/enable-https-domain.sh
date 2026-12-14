#!/usr/bin/env bash
set -euo pipefail

# Idempotent HTTPS migration helper for PERCEPTRON on Linode.
# - Updates only domain/HTTPS keys in .env.prod (never prints or alters secrets).
# - Stops/disables host nginx if occupying port 80 so containerized Caddy can bind 80/443.

DOMAIN="${1:-perceptron.world}"
ENV_FILE="${2:-.env.prod}"

if [[ -z "${DOMAIN}" ]]; then
  echo "[enable-https] ERROR: Domain argument is required." >&2
  exit 1
fi

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "[enable-https] ERROR: Environment file not found: ${ENV_FILE}" >&2
  exit 1
fi

upsert_env_key() {
  local key="$1"
  local value="$2"
  local file="$3"
  local tmp_file
  tmp_file="$(mktemp)"

  if grep -qE "^[[:space:]]*${key}=" "${file}"; then
    awk -v k="${key}" -v v="${value}" '
      BEGIN { updated = 0 }
      $0 ~ "^[[:space:]]*" k "=" {
        if (!updated) {
          print k "=" v
          updated = 1
        }
        next
      }
      { print }
    ' "${file}" > "${tmp_file}"
  else
    cat "${file}" > "${tmp_file}"
    printf '\n%s=%s\n' "${key}" "${value}" >> "${tmp_file}"
  fi

  mv "${tmp_file}" "${file}"
}

# Create one-time safety backup before modifying .env.prod
if [[ ! -f "${ENV_FILE}.pre-https.bak" ]]; then
  cp "${ENV_FILE}" "${ENV_FILE}.pre-https.bak"
  chmod 600 "${ENV_FILE}.pre-https.bak" || true
fi

upsert_env_key "PERCEPTRON_DOMAIN" "${DOMAIN}" "${ENV_FILE}"
upsert_env_key "CORS_ORIGIN" "https://${DOMAIN}" "${ENV_FILE}"
upsert_env_key "APP_URL" "https://${DOMAIN}" "${ENV_FILE}"
upsert_env_key "COOKIE_SECURE" "true" "${ENV_FILE}"
upsert_env_key "ALLOW_INSECURE_HTTP_STAGING" "false" "${ENV_FILE}"
upsert_env_key "WEB_BIND_HOST" "127.0.0.1" "${ENV_FILE}"
upsert_env_key "WEB_PORT" "8080" "${ENV_FILE}"

echo "[enable-https] Updated ${ENV_FILE} for https://${DOMAIN} (strict COOKIE_SECURE=true)."

# Free ports 80/443 if host-level nginx is running on Ubuntu
if command -v systemctl >/dev/null 2>&1; then
  if systemctl is-active --quiet nginx 2>/dev/null || systemctl is-enabled --quiet nginx 2>/dev/null; then
    echo "[enable-https] Host nginx detected; stopping and disabling it so Docker Caddy can bind 80/443..."
    if [[ "$(id -u)" -eq 0 ]]; then
      systemctl disable --now nginx
    elif sudo -n true 2>/dev/null; then
      sudo systemctl disable --now nginx
    else
      echo "[enable-https] WARNING: Host nginx is active and passwordless sudo is unavailable. Run 'sudo systemctl disable --now nginx' once on Linode." >&2
    fi
  fi
fi
