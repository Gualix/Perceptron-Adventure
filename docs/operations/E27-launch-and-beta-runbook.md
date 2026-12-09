# Runbook de Beta Cerrada, Operación Final y Lanzamiento — Etapa E27 (`PERCEPTRON`)

Versión objetivo: **`1.0.0-beta.1`** → **`1.0.0`**  
Referencia canónica: `docs/canon/PLAN_MAESTRO_PERCEPTRON.md` §9, §10 y §13.

---

## 1. Activación de Dominio y HTTPS/TLS (Linode)
1. Crear registro DNS `A` (y `AAAA` si aplica) apuntando el dominio elegido a la IP del Linode (`172.235.132.149`).
2. Instalar **Caddy** en el host Linode y copiar `infra/nginx/Caddyfile.prod` a `/etc/caddy/Caddyfile` con `PERCEPTRON_DOMAIN=<tu-dominio>` (alternativa: `infra/nginx/certbot-host.conf` con Nginx + Certbot).
3. En `.env.prod` del servidor Linode, actualizar:
   - `CORS_ORIGIN=https://<tu-dominio>`
   - `COOKIE_SECURE=true`
4. Reiniciar el stack y verificar `curl -I https://<tu-dominio>/` (debe devolver `200`, `Strict-Transport-Security` y `Content-Security-Policy`).

## 2. Backups Externos Cifrados y Prueba de Restauración (RPO <= 24 h / RTO <= 4 h)
1. Crear `/etc/perceptron/ops.env` (`chmod 600`, dueño `root`, nunca en Git) con:
   - `BACKUP_PASSPHRASE` (frase larga generada en gestor de secretos)
   - `REMOTE_BACKUP_TARGET` (bucket externo Linode Object Storage / Backblaze B2 / S3 vía `rclone` o `aws`)
   - `ALERT_WEBHOOK_URL` (opcional: Discord/Slack/ntfy para alertas)
2. Instalar las tareas de `infra/backup/cron.example` en `crontab`:
   - `03:15 UTC` diario: `infra/backup/pg-backup.sh`
   - Domingos `04:00 UTC`: `infra/backup/pg-restore-verify.sh` (restaura en base aislada `perceptron_restore_verify`, valida tablas críticas y limpia).
3. Ejecutar una corrida manual inicial y guardar la salida `PASS` como evidencia antes de abrir la beta.

## 3. Monitoreo, Alertas y Simulacro de Rollback
1. Activar `infra/monitoring/health-monitor.sh` cada 5 minutos (`cron.example`) verificando `/healthz`, `/api/health`, disco (`< 85 %`) y RAM (`< 90 %`).
2. Antes de publicar `v1.0.0`, realizar un simulacro de rollback controlado mediante GitHub Actions → **PERCEPTRON Rollback (Linode)** (`.github/workflows/rollback.yml`), indicando un `target_sha` previo publicado en GHCR y escribiendo `ROLLBACK`.
3. Regla obligatoria: **nunca** revertir migraciones SQL destructivamente; si una versión requiere revertir esquema, restaurar desde el último backup cifrado verificado.

## 4. Protocolo de Beta Cerrada, Feedback, Soporte y Privacidad
- **Cohorte controlada:** invitar un grupo acotado de testers (10–30 personas) con entornos variados (al menos 2–3 GPUs físicas distintas + navegador Chromium/Firefox/Safari).
- **Telemetría y privacidad:** mantener consentimiento `opt-in` explícito, cero PII en eventos ni feedback, protección reforzada para cuentas de menores y panel admin protegido con MFA TOTP obligatorio.
- **Canal de soporte y triage:** recopilar incidencias clasificadas por severidad (`P0 Crítico`, `P1 Alto`, `P2 Medio`, `P3 Cosmético`) con idioma, navegador y pasos de reproducción.
- **Pruebas de campo requeridas antes de `v1.0.0`:**
  - Medición de FPS/p95 (`<= 33,3 ms` en calidad mínima) en 2–3 GPUs físicas.
  - Ejecución de `TARGET_URL=https://<tu-dominio> k6 run infra/load/k6-staging.js` en ventana autorizada.
  - Revisión manual `axe` + navegación por teclado + zoom `200 %` en los 5 idiomas (`es`, `en`, `pt-BR`, `ja`, `hi`).

## 5. Checklist Go / No-Go para Lanzamiento Público (`v1.0.0`)
- [ ] `pnpm run ci` 100 % verde (`audit:e06`, `format:check`, `lint`, `test`, `test:api`, `build`, `verify:budget`).
- [ ] Dominio + HTTPS/TLS activo con `COOKIE_SECURE=true` y `CORS_ORIGIN=https://...`.
- [ ] Backup cifrado subido a almacenamiento externo + `pg-restore-verify.sh` en `PASS`.
- [ ] Monitoreo activo + simulacro de rollback vía `rollback.yml` verificado.
- [ ] `0` defectos `P0/P1` abiertos tras Beta cerrada y aprobación humana explícita.
