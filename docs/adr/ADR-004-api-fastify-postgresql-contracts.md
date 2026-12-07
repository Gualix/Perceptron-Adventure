# ADR-004: API Fastify, PostgreSQL con migraciones SQL versionadas y contratos Zod (Etapa E09)

- **Estado:** Aprobado (Etapa E09 — Inicio de P2)
- **Fecha:** 2026-12-05
- **Referencias:** `PLAN_MAESTRO_PERCEPTRON.md` §4, §8, §9, §10; `AGENTS.md` §1; `ADR-002`

## Contexto

La etapa **E09 (API y base)** inaugura la fase **P2 (Plataforma real)** sobre una arquitectura portable destinada a ejecutarse en local y desplegarse en Linode sin dependencia de servicios propietarios de Google/Firebase/Cloud SQL. Se requiere:

1. Contratos compartidos validados en tiempo de ejecución entre backend y clientes.
2. Un servidor HTTP ligero en TypeScript estricto con cabeceras de seguridad, CORS explícito y endpoint `/api/health`.
3. Un esquema relacional PostgreSQL versionado que cubra identidad, perfiles, guardados por ranura, eventos con deduplicación por UUID, métricas diarias y auditoría administrativa, manteniendo **cero credenciales reales** hasta E10.
4. Pruebas de integración reproducibles contra PostgreSQL real tanto con `DATABASE_URL` externo como en entornos CI/locales sin Docker disponible.

## Decisión

1. **Contratos compartidos (`packages/contracts` con `zod@4`):**
   - Se centralizan los esquemas de idiomas (`5`), Primarios canónicos (`7`), roles (`5`), ranuras de guardado (`1..3`), eventos (`game_events`), respuestas de salud (`/api/health`), metadatos (`/api/v1/meta`) y errores estructurados (`ApiErrorResponseSchema`).
   - El paquete carece de acoplamiento a Node o DOM para poder importarse desde frontend y backend.

2. **Backend HTTP portable (`apps/api` con `fastify@5` + `pg@8`):**
   - Se utiliza **Fastify** en lugar de Express (alineado con `PLAN_MAESTRO_PERCEPTRON.md` §4).
   - Todas las consultas SQL usan parámetros enlazados (`$1`, `$2`, ...); ninguna consulta concatena entrada de usuario.
   - Se imponen cabeceras defensivas (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`) y lista blanca exacta de `CORS_ORIGIN`.
   - En fallos de base de datos, `/api/health` responde `503` con estado `degraded` sin exponer cadenas de conexión, credenciales ni trazas internas.

3. **Migraciones SQL puras versionadas + seeds de referencia (`db/migrations`, `db/seeds`):**
   - Se opta por archivos `.sql` explícitos de PostgreSQL 16+ ejecutados transaccionalmente por `apps/api/src/db/migrator.ts` con verificación de huella **SHA-256** en `schema_migrations`, evitando capas ORM opacas antes de estabilizar el esquema.
   - `001_initial_platform.sql` define las tablas troncales con restricciones `CHECK`, `UNIQUE` y `FK`; `001_canonical_reference.sql` siembra de forma idempotente (`ON CONFLICT DO UPDATE`) los 7 Primarios canónicos sin crear usuarios ni contraseñas.

4. **Infraestructura local y motor de pruebas PostgreSQL real:**
   - `infra/docker/docker-compose.yml` expone `postgres:16-alpine` enlazado estrictamente a `127.0.0.1:5432` para desarrollo local con Docker.
   - Cuando `DATABASE_URL` no está definido, la suite `apps/api/src/integration.test.ts` usa **`@electric-sql/pglite`** (motor PostgreSQL real compilado a WASM, licencia Apache-2.0) para validar DDL, restricciones relacionales, idempotencia y rutas HTTP de Fastify sin requerir demonio Docker.

5. **Aislamiento del bundle frío del cliente:**
   - ESLint prohíbe explícitamente importar `fastify`, `pg`, `@electric-sql/pglite` o `apps/api/*` dentro de `src/**`, garantizando `0 KB` de código backend en el bundle del navegador (`< 2 MB` gzip).

## Consecuencias

- **Positivas:** Arquitectura 100 % portable a Linode; pruebas de integración SQL y HTTP deterministas en cualquier máquina; contrato único en Zod; cero fugas de dependencias de servidor al cliente.
- **Pendientes explícitos (etapas siguientes):** Autenticación real Argon2id + sesiones + TOTP MFA + recuperación (E10), endpoints de sincronización de partidas por ranura (E11) y telemetría/panel admin real (E12–E13).
