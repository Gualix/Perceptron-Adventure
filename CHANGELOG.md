# Changelog — PERCEPTRON: Crónica de los Siete Dominios

Registro cronológico de entregas por etapa conforme a `PLAN_MAESTRO_PERCEPTRON.md`.

## [0.11.0-e11] — Etapa E11: Guardado real sincronizado (P2 — Persistencia y conflictos)
- Añadida migración SQL idempotente `db/migrations/003_save_idempotency.sql` (`last_idempotency_key` en `save_games` e `idempotency_key` en `save_revisions`) y extendidos los contratos compartidos `packages/contracts` con esquemas Zod `.strict()` (`CreateSaveRequestSchema`, `UpdateSaveRequestSchema`, `SaveListResponseSchema`, `SaveRevisionsResponseSchema`, `SaveConflictResponseSchema`).
- Extraída guardia compartida de sesión/CSRF/Origin (`apps/api/src/auth/guard.ts`) e implementado módulo `apps/api/src/saves/` con rutas autenticadas y aisladas por propietario (`GET/POST /api/v1/saves`, `GET/PUT/DELETE /api/v1/saves/:id`, `GET /api/v1/saves/:id/revisions`), transacciones atómicas `db.transaction` con `FOR UPDATE`, concurrencia optimista por `expectedRevision` (`409 SAVE_CONFLICT` con `serverSave`), idempotencia por `X-Idempotency-Key`/`idempotencyKey`, confirmación explícita `X-Confirm-Delete: true` e historial automático en `save_revisions`.
- Implementadas migraciones puras de snapshots `v1 → v2` y reglas de sincronización en `src/core/saveMigrations.ts` (eliminación de propiedades de motor 3D, rechazo de versiones futuras `UNSUPPORTED_FUTURE_SCHEMA` y detección determinista de conflictos), respaldo último válido y limpieza de caché privada al cerrar sesión (`clearPrivateLocalCache` en `src/adapters/saveRepository.ts` y `RealAccountPanel.tsx`).
- Actualizada `ContinueScreen.tsx` con etiquetas visibles de sincronización (`Solo local`, `Guardando…`, `Local pendiente`, `Sincronizado`, `Conflicto`, `Error de sincronización`), botón de sincronización y banner de resolución de conflictos sin pérdida de datos cuando `VITE_API_BASE_URL` está configurada, manteniendo intacto el modo prototipo sin PostgreSQL.
- Añadidas suites `src/core/saves.test.ts` y `apps/api/src/saves.integration.test.ts` (sin nuevas dependencias externas) y registrado `docs/adr/ADR-006-save-sync-concurrency-and-migrations.md`.

## [0.10.0-e10] — Etapa E10: Cuenta real y MFA (P2 — Identidad y seguridad)
- Añadida migración SQL `db/migrations/002_auth_sessions_mfa.sql` (`auth_credentials`, `auth_sessions`, `auth_mfa_totp`, `auth_mfa_recovery_codes`, `auth_action_tokens`) sin almacenar contraseñas, tokens de sesión ni tokens de recuperación en texto claro.
- Implementado módulo de identidad y seguridad en `apps/api/src/auth/` con **`@node-rs/argon2`** (Argon2id + contraseñas largas >= 12 caracteres sin reglas arbitrarias), **`@fastify/cookie`** (`HttpOnly`, `SameSite=Lax`, `Secure` obligatorio en producción), **`@fastify/rate-limit`**, protección anti-enumeración, validación de `Origin` + `X-CSRF-Token`, recuperación de contraseña con revocación global de sesiones, verificación opcional de correo (`MailDeliveryAdapter` desacoplado) y **TOTP MFA (`otpauth`)** obligatorio para roles administrativos (`GET /api/v1/admin/guard-check`) con cifrado AES-256-GCM en reposo, anti-replay y códigos de respaldo de un solo uso.
- Extendidos `packages/contracts` con esquemas Zod `.strict()` (bloqueando asignación masiva de `role`/`userId`) y `src/adapters/authService.ts` + `src/components/auth/RealAccountPanel.tsx` en modo dual: mantiene el modo prototipo sin PostgreSQL cuando `VITE_API_BASE_URL` no está definida y conecta la API real con CSRF solo en memoria cuando se configura.
- Añadida suite de seguridad negativa y aislamiento entre cuentas `apps/api/src/auth.integration.test.ts`, bloqueados paquetes auth de servidor en `eslint.config.js` para `src/**`, actualizado `.env.example` y registrado `docs/adr/ADR-005-auth-argon2id-sessions-totp-mfa.md`.

## [0.9.0-e09] — Etapa E09: API y base (Inicio de P2 — Plataforma real)
- Creado paquete compartido **`packages/contracts`** (`@perceptron/contracts`) con esquemas **Zod v4** para los 5 idiomas, 7 Primarios canónicos, 5 roles, guardados por ranura (`1..3`), eventos con UUID, `/api/health`, `/api/v1/meta` y errores estructurados.
- Creado backend portable **`apps/api`** (`@perceptron/api`) sobre **Fastify v5** y **PostgreSQL (`pg`)**, con configuración validada por Zod, cabeceras de seguridad, CORS por lista blanca exacta, rutas `GET /api/health` y `GET /api/v1/meta`, y degradación segura `503` sin fuga de credenciales.
- Añadidas migraciones SQL versionadas e idempotentes (`db/migrations/001_initial_platform.sql`) con verificación SHA-256 en `schema_migrations`, seeds de referencia de los 7 Primarios (`db/seeds/001_canonical_reference.sql`, sin usuarios ni contraseñas reales) y `infra/docker/docker-compose.yml` (`postgres:16-alpine` enlazado a `127.0.0.1:5432`).
- Añadida suite de integración `apps/api/src/integration.test.ts` (`npm run test:api`) sobre PostgreSQL real (`pg` con `DATABASE_URL` o `@electric-sql/pglite` WASM en cero-Docker), integrada en `npm run ci` y `.github/workflows/ci.yml`.
- Endurecidas las reglas de `eslint.config.js` (prohibiendo importar `fastify`, `pg`, `@electric-sql/pglite` o `apps/api/*` desde `src/**`), ampliada la auditoría `audit:e06` a `apps/api` y `packages/contracts`, actualizado `.env.example` y registrado `docs/adr/ADR-004-api-fastify-postgresql-contracts.md`.
- Revisión de cierre E09 (`docs/architecture/E09-closure-review.md`): movido `@electric-sql/pglite` y `@types/pg` a `devDependencies`, añadido bloqueo en tiempo de ejecución de PGlite en `NODE_ENV=production`, añadidos `DATABASE_SSL`/`DATABASE_POOL_MAX` y rechazo de credenciales de desarrollo en producción para Linode, conectada `VITE_DEFAULT_LOCALE` en `src/App.tsx`, bloqueados secretos en variables `VITE_*` dentro de `auditRules.ts`, eliminado `bun.lock` e ignorados lockfiles no-`pnpm` en `.gitignore`.

## [0.8.0-e08] — Etapa E08: Prueba técnica Babylon.js (Puerta obligatoria 3D)
- Integrado **`@babylonjs/core` + `@babylonjs/loaders`** (Apache-2.0) exclusivamente bajo carga diferida (`src/engine/dioramaBenchmark.ts`), protegido por ESLint para prohibir imports de `@babylonjs/*` en portada, UI o panel admin.
- Creado generador y activo binario glTF 2.0 original `public/assets/models/red_raiz_beacon.glb` (`14 KB`, Faro de la Red Raíz) cargado en vivo mediante `SceneLoader.ImportMeshAsync`.
- Construido diorama 3D Low Poly de Aldea Brisa en WebGL 2: isla flotante con acantilado facetado, 3 islotes satélite, molino animado, 3 casas estilo Tilarán, estanque/cascada turquesa, muelle y vegetación/rocas/nubes/motas con GPU `Thin Instances` (`316` en Media / `528` en Alta manteniendo `71` draw calls).
- Añadida pantalla `BabylonTechTestScreen` con niveles de calidad (`Baja`/`Media`/`Alta`), paletas artísticas en vivo (`Aventura`/`Crepúsculo`/`Helada`), telemetría real (FPS, p95, draw calls, triángulos, memoria JS, carga GLB), recorrido repetible de 5,5 s, manejo de `webglcontextlost` y `dispose()` completo al salir.
- Actualizados `verify:budget` (distinguiendo bundle inicial frío `< 2 MB` vs. chunks 3D diferidos `< 10 MB`), los 5 catálogos de idioma (`es`, `en`, `pt-BR`, `ja`, `hi`), las pruebas unitarias (`16/16`) y registrado `docs/adr/ADR-003-babylon-engine-and-budgets.md`.

## [0.7.0-e07] — Etapa E07: Ingeniería y CI
- Configurado **ESLint 10 (flat config)** (`eslint.config.js`) con `typescript-eslint` (fijando `typescript@~6.0.3` por compatibilidad oficial de parser), `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `eslint-config-prettier` y reglas automáticas de frontera arquitectónica (`src/core` sin React/DOM/UI; `AdminMockScreen` sin diorama ni motor 3D; bloqueo de dependencias prohibidas).
- Añadidos **Prettier** (`.prettierrc.json`, `.prettierignore`) y `.editorconfig` con scripts `format` y `format:check`.
- Creado `pnpm-workspace.yaml` y `docs/adr/ADR-002-engineering-ci-and-workspace.md` para monorepo incremental sin carpetas vacías prematuras.
- Añadido guardián automático de presupuesto de transferencia en frío (`src/core/budget.ts`, `scripts/verify-bundle-budget.ts`, script `verify:budget`) y nueva suite `src/core/architecture.test.ts`.
- Creado pipeline CI reproducible en `.github/workflows/ci.yml` (`permissions: contents: read`) con `audit:e06`, `format:check`, `lint`, `typecheck`, `test`, `build`, `verify:budget` y verificación smoke sobre `vite preview`.
- Añadido comando unificado `ci` en `package.json` para ejecutar toda la puerta de calidad en local.

## [0.6.0-e06] — Etapa E06: Exportación y auditoría (Traspaso P0 → P1)
- Eliminadas 7 dependencias heredadas no utilizadas en `package.json` (`@google/genai`, `express`, `@types/express`, `dotenv`, `motion`, `autoprefixer`, `esbuild`) y clasificadas las herramientas de compilación bajo `devDependencies`.
- Declarados `packageManager: "pnpm@9.15.4"`, `engines` (`node >=20.19.0`, `pnpm >=9.0.0`) y `.nvmrc` (`22`) siguiendo `ADR-001`.
- Limpiado `.env.example` para eliminar cualquier clave externa (`GEMINI_API_KEY`) y endurecido `.gitignore` para baseline Git limpio.
- Colocado `AGENTS.md` en la raíz del repositorio conforme a `PLAN_MAESTRO_PERCEPTRON.md` §2 y §13.
- Introducidos los contratos de adaptadores `AuthService`, `AnalyticsService` y `AssetLoader` (junto a `SaveRepository` existente) y conectados a `AccountMockScreen`, `AdminMockScreen` y `App.tsx`.
- Añadidas reglas puras de auditoría (`src/core/auditRules.ts`) y script ejecutable `npm run audit:e06` (`scripts/audit-export.ts`) para validar manifiesto, licencias permisivas, ausencia de secretos y patrones inseguros.
- Documentado el traspaso completo en `docs/architecture/E06-export-audit.md` y estado de hitos en `docs/roadmap/status.md`.

## [0.5.0-e05] — Etapa E05: Guardado demo y admin mock (Cierre P0)
- Gestor editable de 3 ranuras de guardado demo en IndexedDB (`SaveRepository`) con respaldo automático a `localStorage`/memoria, carga, sobrescritura y eliminación con confirmación accesible en línea.
- Pantalla `Acceso (Maqueta DEMO)` sin campos de contraseña ni sesiones reales.
- Panel `Admin (Mock)` independiente sobre lienzo SaaS neutro, datos 100 % sintéticos, cambio de rol simulado, filtros vivos, 5 territorios, 7 Primarios canónicos y exportación CSV marcada.

## [0.4.0-e04] — Etapa E04: Introducción narrativa y creador de protagonista
- Introducción de 5 escenas SVG/CSS Low Poly omitible y repetible con atajos de teclado.
- Creador inclusivo de protagonista con validación Unicode por grafemas (`2–20`), 7 categorías cosméticas, preview 2D sustituible (3 ángulos + zoom) y persistencia local.
- Registrado `docs/adr/ADR-001-fonts-and-package-manager.md`.

## [0.3.0-e03] — Etapa E03: Cinco idiomas
- Catálogos completos para `es`, `en`, `pt-BR`, `ja` e `hi`, carga bajo demanda de tipografías japonesas y devanagari, y pruebas automáticas de paridad de claves e interpolaciones.

## [0.2.0-e02] — Etapa E02: Prototipo de portada y menú
- Portada (Splash) y menú principal con diorama SVG/CSS Low Poly original de Aldea Brisa, interfaz táctil madera/piedra/pergamino, paletas artísticas y accesibilidad por teclado.
