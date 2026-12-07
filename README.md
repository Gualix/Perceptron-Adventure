# PERCEPTRON — Crónica de los Siete Dominios (Guardado real sincronizado · E11)

Código fuente auditado, ligero y portable de **PERCEPTRON** (etapas **E02–E11** implementadas y verificadas en local), listo para continuar con **E12: Telemetría inicial** conforme a `PLAN_MAESTRO_PERCEPTRON.md` y `AGENTS.md`.

## Estado actual (E02–E11)

- **Entrada, 5 idiomas, intro, avatar y guardados/maquetas demo (E02–E05):** Portada + menú Low Poly SVG/CSS, catálogos `es`/`en`/`pt-BR`/`ja`/`hi`, intro omitible/repetible, creador inclusivo Unicode `2–20`, 3 ranuras editables en IndexedDB, acceso maqueta sin contraseñas y panel admin SaaS sintético con CSV.
- **Exportación, auditoría, ingeniería y CI (E06–E07):** Manifiesto auditado (0 SDKs de IA/nube, 100 % licencias permisivas), `AGENTS.md` en raíz, ESLint 10 con fronteras arquitectónicas, Prettier, `pnpm-workspace.yaml`, `.github/workflows/ci.yml` y guardián `verify:budget`.
- **Prueba técnica Babylon.js (E08 — Puerta obligatoria 3D):** Carga diferida de `@babylonjs/core` + `@babylonjs/loaders` (`< 2 MB` frío), diorama 3D Low Poly de Aldea Brisa con `Thin Instances` (`71` draw calls), GLB original `public/assets/models/red_raiz_beacon.glb`, 3 calidades/paletas, benchmark repetible, `dispose()` y `ADR-003`.
- **API y base (E09):** Contratos compartidos `packages/contracts` (Zod v4), backend `apps/api` (Fastify v5 + `pg` con TLS/pool para Linode), `001_initial_platform.sql`, seed de 7 Primarios, `docker-compose.yml` (`127.0.0.1:5432`), `ADR-004` y `docs/architecture/E09-closure-review.md`.
- **Cuenta real y MFA (E10):** Registro/login con **Argon2id**, sesiones revocables en cookie `HttpOnly`, validación `Origin` + `X-CSRF-Token`, recuperación con revocación global, verificación opcional de correo, RBAC + TOTP MFA (`otpauth`, AES-256-GCM en reposo) obligatorio en admin (`GET /api/v1/admin/guard-check`), `RealAccountPanel` y `ADR-005`.
- **Guardado real sincronizado (E11):**
  - **API propietaria (`apps/api/src/saves/`, `003_save_idempotency.sql`):** `GET/POST /api/v1/saves`, `GET/PUT/DELETE /api/v1/saves/:id` y `GET /api/v1/saves/:id/revisions` con `owner_id` asignado exclusivamente desde la sesión autenticada, aislamiento cruzado `404`, transacciones atómicas `FOR UPDATE`, concurrencia optimista (`expectedRevision` + `409 SAVE_CONFLICT` con `serverSave`), idempotencia (`X-Idempotency-Key`/`idempotencyKey`), historial inmutable en `save_revisions` y borrado confirmado (`X-Confirm-Delete: true`).
  - **Migraciones puras y cliente local-first (`src/core/saveMigrations.ts`, `src/adapters/saveRepository.ts`, `src/screens/ContinueScreen.tsx`):** Migración `v1 → v2` sin datos de motor 3D, rechazo de versiones futuras (`UNSUPPORTED_FUTURE_SCHEMA`), respaldo último válido, limpieza de caché local al cerrar sesión, estados visibles (`Solo local`, `Guardando…`, `Local pendiente`, `Sincronizado`, `Conflicto`, `Error de sincronización`) y banner de resolución explícita de conflictos sin sobrescritura silenciosa. Decisión en `docs/adr/ADR-006-save-sync-concurrency-and-migrations.md`.

## Comandos reproducibles en local

```bash
# Instalar dependencias (Node >= 20.19, pnpm >= 9)
pnpm install

# Puerta completa de CI (audit:e06 + format + lint + test + test:api + build + verify:budget)
pnpm run ci

# Pruebas de integración API + PostgreSQL + seguridad E09/E10/E11 (usa DATABASE_URL o PGlite)
pnpm run test:api

# Levantar PostgreSQL 16 local (requiere Docker y variables definidas desde .env.example)
docker compose -f infra/docker/docker-compose.yml up -d

# Aplicar migraciones versionadas y seeds de referencia contra DATABASE_URL
pnpm run db:migrate
pnpm run db:seed

# Iniciar API Fastify local (por defecto http://127.0.0.1:4000)
pnpm run api:dev

# Servidor frontend de desarrollo en modo prototipo (puerto 3000, sin PostgreSQL externo)
pnpm run dev
```

## Próxima etapa (E12 — Telemetría inicial)

- **E12 (Plataforma real — Telemetría y privacidad):** Implementar ingesta validada de eventos de juego deduplicados por `uuid` (`POST /api/v1/events/batch`), separación estricta `server-verified` vs `client-reported`, actualización de agregados en `daily_metrics` y pruebas de privacidad sin datos personales.
