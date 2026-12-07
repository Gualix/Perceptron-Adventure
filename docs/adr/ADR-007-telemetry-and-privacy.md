# ADR-007: Telemetría inicial, seudonimización, deduplicación y agregados diarios (E12)

- **Estado:** Aceptado (Etapa E12)
- **Fecha:** 2026-12-06
- **Relación:** `PLAN_MAESTRO_PERCEPTRON.md` §8 y §10, `AGENTS.md`, `ADR-004`, `ADR-005`, `ADR-006`

## Contexto
La etapa **E12 — Telemetría inicial** exige incorporar ingesta de eventos deduplicados por UUID, separación verificable entre eventos confirmados en servidor y eventos reportados por cliente, agregados diarios reproducibles en `daily_metrics` y privacidad por diseño antes de conectar el panel administrativo real en **E13**.

## Decisión

1. **Identificador seudónimo asignado por servidor (`telemetry_subjects`)**
   - Migración `db/migrations/004_telemetry_initial.sql` crea `telemetry_subjects (user_id -> pseudo_player_id)` con identificadores opacos `ps_<uuid>` generados mediante `crypto.randomUUID()` (sin criptografía propia).
   - Al eliminar una cuenta (`ON DELETE CASCADE`), se elimina el vínculo de seudonimización.
   - Ningún registro de `game_sessions`, `game_events` o `daily_metrics` almacena `user_id`, `username`, correo electrónico, contraseña, nombre del protagonista, teclas, chats ni coordenadas reales.

2. **Separación estricta `server-verified` vs `client-reported`**
   - Los eventos críticos del ciclo de cuenta y guardado (`session_started`, `session_ended` por logout y `save_synced`) se registran exclusivamente en servidor con `source = 'server-verified'` desde `apps/api/src/auth/routes.ts` y `apps/api/src/saves/routes.ts`.
   - `save_synced` y los eventos de sesión de servidor utilizan UUID determinísticos basados en SHA-256 (`deterministicServerEventUuid`) sobre la clave de idempotencia del recurso (`saveId:revision`, `sessionId`), garantizando que reintentos idempotentes nunca dupliquen métricas.
   - `POST /api/v1/events/batch` rechaza en esquema Zod estricto (`.strict()`) cualquier campo `source` inyectado o tipo de evento reservado al servidor (`session_started`, `save_synced`) y fuerza incondicionalmente `source = 'client-reported'`.
   - Los lotes de cliente nunca incrementan `registered_players`, `active_players` ni `saved_games`.

3. **Deduplicación por UUID y agregación diaria reproducible**
   - `game_events.uuid` (clave primaria) y `ON CONFLICT (uuid) DO NOTHING RETURNING uuid` garantizan que cualquier evento reenviado se contabilice como `deduplicated` sin alterar `daily_metrics` ni `daily_event_metrics`.
   - `daily_metric_subjects` deduplica sujetos activos por `(metric_date, locale, game_version, pseudo_player_id, source)`, fijando una definición explícita de jugador activo: `distinct_pseudo_players_with_server_verified_activity`.
   - `daily_event_metrics` mantiene el desglose diario por `event_type` y `source`.

4. **Privacidad por diseño, consentimiento opt-in y límites**
   - El consentimiento `telemetryConsent` en cliente (`src/core/settings.ts` y `SettingsScreen.tsx`) y `player_settings.telemetry_consent` en base de datos inicia en **`false` por defecto**.
   - Revocar el consentimiento purga de inmediato cualquier evento pendiente en cola y detiene todo envío al servidor.
   - Tanto cliente (`src/core/telemetry.ts`) como servidor (`apps/api/src/telemetry/privacy.ts`) normalizan claves camelCase y rechazan claves/valores prohibidos (correos, URLs, contraseñas, tokens, nombres de protagonista/avatar, chats, pulsaciones, IPs, coordenadas, caracteres de control y payloads > 12 claves).
   - `POST /api/v1/events/batch` exige sesión autenticada por cookie `HttpOnly`, cabecera `Origin` válida, `X-CSRF-Token`, `consentGranted: true`, máximo `50` eventos por lote y límite de tasa dedicado (`TELEMETRY_RATE_LIMIT_MAX`, 30 req/min por defecto).
   - `GET /api/v1/telemetry/daily` exige rol `analyst` o `admin` más sesión con **TOTP MFA verificado** y registra auditoría en `admin_audit_logs`.
   - Política de retención declarada: `90` días para eventos crudos (`game_events`) y `24` meses para agregados diarios (`daily_metrics` / `daily_event_metrics`).

## Consecuencias y pruebas pendientes
- **Validado localmente:** `48/48` pruebas (`30` frontend + `18` API sobre Fastify + PGlite real), `audit:e06`, `lint`, `tsc --noEmit`, `vite build` y presupuesto frío `221,7 KB / 2048 KB` gzip (`10,83 %`).
- **Pendiente de entorno externo:** ejecución sobre PostgreSQL 16 externo, Docker Compose, GitHub Actions remoto y despliegue staging en Linode (E14).
