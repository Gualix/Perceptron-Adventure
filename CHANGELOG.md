# Changelog — PERCEPTRON: Crónica de los Siete Dominios

Registro cronológico de entregas por etapa conforme a `docs/canon/PLAN_MAESTRO_PERCEPTRON.md`.

## [1.0.0-beta.1] — Etapa E27: Beta Cerrada, Operación Final y Lanzamiento (P5)
- Añadida la configuración de **Dominio + HTTPS/TLS automático** (`infra/nginx/Caddyfile.prod` con Let's Encrypt y HSTS, más alternativa `infra/nginx/certbot-host.conf`).
- Implementada la suite de **backups externos cifrados de PostgreSQL** (`infra/backup/pg-backup.sh` AES-256-CBC PBKDF2 + subida S3/`rclone`, `infra/backup/pg-restore-verify.sh` de restauración aislada sin tocar producción y `infra/backup/cron.example`), más **monitoreo ligero** (`infra/monitoring/health-monitor.sh`).
- Creado el **rollback determinista por SHA inmutable** (`infra/ops/rollback-linode.sh` + workflow manual `.github/workflows/rollback.yml`), el runbook maestro de **Beta cerrada y Go/No-Go** (`docs/operations/E27-launch-and-beta-runbook.md`), la validación automatizada `src/core/releaseReadiness.test.ts` y `pnpm run ci` completo en verde (`115/115` frontend + `25/25` API).

## [0.26.0-e26] — Etapa E26: Hardening — Seguridad, Carga k6, Rendimiento 3D, Accesibilidad y 5 Idiomas (P5)
- Endurecido `infra/docker/nginx.conf` corrigiendo la pérdida de cabeceras heredadas en bloques `location` y aplicando `Content-Security-Policy` estricto, `COOP`, `CORP`, `X-Frame-Options`, `X-Content-Type-Options` y `Referrer-Policy` tanto en `/` como en `/assets/`.
- Añadidas cabeceras `COOP`/`CORP` en `apps/api/src/app.ts`, pruebas de integración de seguridad (`apps/api/src/hardening.integration.test.ts`, `25/25` API en verde) y script de carga `k6` parametrizado para staging autorizado (`infra/load/k6-staging.js`).
- Implementada pausa automática por cambio de pestaña (`visibilitychange`) en `src/engine/sceneManager.ts`, prueba de estrés 3D de 10 transiciones repetidas sin fugas (`sceneLifecycle.test.ts`), auditoría automatizada de modales `a11y` y 5 idiomas (`src/core/hardeningAudit.test.ts`, `113/113` frontend) y reporte `docs/operations/E26-hardening-report.md` con `pnpm run ci` completo en verde.

## [0.25.0-e25] — Etapa E25: Campaña — 42 Capítulos, Ivo, Aster, NEXO y Epílogo (P4)
- Implementado el catálogo y motor puro de la campaña completa de **42 capítulos** repartidos en **5 Actos** (`src/core/campaignCatalog.ts`, `src/core/campaignEngine.ts`, `src/core/campaignEngine.test.ts`), cubriendo los **5 territorios y las 26 ubicaciones** de E24 con los arcos canónicos de **Ivo**, el destino de **Darío**, **Aster** y **NEXO**.
- Añadidos los 3 encuentros climáticos de sincronización cooperativa en `src/core/combatEngine.ts` (`ENCOUNTER_IVO_DUEL`, `ENCOUNTER_ASTER_THRESHOLD` y `ENCOUNTER_NEXO_CORE`), las 2 resoluciones canónicas del Capítulo 41 (*Sinfonía Distribuida* y *Pacto de Equilibrio*) y el **Capítulo 42 — Epílogo** manteniendo parcialmente abiertos el origen de los 7 Primarios y el destino final de Aster.
- Creada la **Crónica de la Campaña** (`src/components/world/CampaignChronicleModal.tsx`, tecla `K` y botón HUD en `BabylonTechTestScreen.tsx`), persistencia 100 % retrocompatible vía `storyFlags`, traducciones completas de los 42 capítulos en 5 idiomas (`src/content/locales/e25Campaign.ts`) y `109/109` pruebas en verde.

## [0.24.0-e24] — Etapa E24: Territorios — 5 Territorios y 26 Ubicaciones (P4)
- Creado el atlas puro de dominio (`src/core/territoryAtlas.ts` + `territoryAtlas.test.ts`) con los **5 Territorios** y **26 ubicaciones canónicas** (`5 + 6 + 5 + 6 + 4 = 26`), 7 biomas y grafo 100 % simétrico y conexo BFS desde `aldea_brisa_plaza` (abriendo el portal sur hacia `plaza_ciencia`), propagado a `worldManifest.ts`, `worldCollision.ts` y `worldMinimap.ts`.
- Construido el generador 3D paramétrico de islas por bioma (`src/engine/zones/territoryIslandBuilder.ts`, `3.2 KB` gzip lazy) conforme a `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md`: terreno hex-equilátero de 14 anillos, color plano por triángulo, acantilado sellado 360°, monumento central, Primario residente en 3D (`montanas_vectoriales`, `valle_glacial`, `isla_termodinamica`, `isla_sinaptica`, `jardin_fractal`), portales temáticos (`buildThemedPortal`), PBR mate estricto, `< 150` draw calls y 0 fugas de memoria verificadas en `sceneLifecycle.test.ts`.
- Añadido el **Atlas del Archipiélago** interactivo (`src/components/world/WorldAtlasModal.tsx`, tecla `G` y dock HUD), interacciones de monumento para reclutar Primarios y lanzar sus minijuegos en territorio, traducciones completas en los 5 idiomas (`src/content/locales/e24Territories.ts`) y `105/105` pruebas en verde.

## [0.23.0-e23] — Etapa E23: Resto de Primarios — 7 Primarios y 21 Formas (P4)
- Completado el catálogo canónico de los **7 Primarios** en `src/core/companionCatalog.ts` añadiendo **Vector** (*Acción*), **Crono** (*Memoria/Predicción*), **Lumo** (*Energía/Cómputo*), **Nodo** (*Razonamiento*) y **Prisma** (*Aprendizaje*) con **21 formas** (`7 × 3`) y **42 funciones** (`6` por agente).
- Implementados los 5 minijuegos deterministas restantes (`src/core/primaryMinigames.ts` + `PrimaryMinigameOverlay.tsx`: *Laboratorio de trayectorias*, *El siguiente instante*, *Equilibrio de recursos*, *Red lógica* y *Descenso del error*) y 3 nuevas sinergias de equipo (`impulso_predictivo`, `circuito_razonado`, `sintesis_aprendizaje`).
- Creada fábrica 3D procedural mate de las **21 formas** (`src/engine/primaryRigFactory.ts`), formación 3D de seguimiento para hasta 3 activos cualquiera (`sceneManager.ts`), 5 idiomas (`e23AllPrimaries.ts`), validación individual y en equipos (`allPrimaries.test.ts`) y `102/102` pruebas en verde.

## [0.22.0-e22] — Etapa E22: Pixel, Bosque de Datos y Equipos (P4)
- Añadido el segundo Agente Primario **Pixel** (*Percepción*, 3 formas *Núcleo / Especialista / Maestro*, 6 funciones desbloqueables) con rig 3D procedural mate (`src/engine/pixelRigBuilder.ts`) y minijuego determinista **Patrón perdido** (`src/core/patronPerdido.ts` + `PatronPerdidoOverlay.tsx`).
- Implementado el motor puro de equipos y sinergias (`src/core/teamEngine.ts` + `teamEngine.test.ts`): aislamiento de progresión por compañero, límite estricto de 3 activos (rechazo de 4.º activo), cero duplicados, exclusión de agentes en entrenamiento del Workshop y sinergia **Claridad Visual** (*Nimbo + Pixel*: `+1` token inicial y `+15 %` daño perforante).
- Construida la cuarta zona 3D **Bosque de Datos** (`src/engine/zones/bosqueDatosZone.ts`, `3.2 KB` gzip lazy) bajo `ESTANDAR_ISLAS_Y_ZONAS.md`, conectada por portal temático desde `sendero_cristales`, con formación de seguimiento multi-compañero, combate con relevo contra el **Eco de Espejismo**, Workshop multi-agente, misión `quest_pixel_bosque_datos`, 5 idiomas (`e22PixelTeams.ts`) y `98/98` pruebas en verde.

## [0.21.0-e21] — Etapa E21: Progresión, certificaciones y 3 formas (P4)
- Implementadas las reglas puras de progresión `1–30` en `src/core/companionCatalog.ts`, `companionState.ts` y `progression.test.ts`: puertas de certificación `10→11` (*Núcleo → Especialista*) y `20→21` (*Especialista → Maestro*) con acumulación de `pendingXp` sin pérdida y liberación automática al aprobar.
- Ampliado el equipamiento dinámico de funciones (`3/4/5` ranuras según forma) con `eco_resonante`, `cascada_datos` y `horizonte_cristal` integrados en combate (`combatEngine.ts`) y migración retrocompatible para guardados E19/E20.
- Añadido reflejo 3D mate de las 3 formas de Nimbo en `nimboRigBuilder.ts` (`setForm(1 | 2 | 3)`), controles de certificación y equipamiento en `CompanionSheetModal.tsx`, 5 idiomas en `src/content/locales/e21Progression.ts` y `90/90` pruebas en verde.

## [0.20.0-e20] — Etapa E20: Workshop (P3+)
- Implementado motor puro del Workshop (`src/core/workshopEngine.ts` + `workshopEngine.test.ts`): dos estaciones (**Entrenamiento** por actividades y tiempo activo de juego sin esperas de horas reales, y **Recuperación** de integridad/tokens), 3 módulos (`mod_signal_amp`, `mod_calm_core`, `mod_quick_sync`) y retiro anticipado sin pérdida para evitar bloqueos mientras Nimbo sea único.
- Aplicada la invariante canónica obligatoria: un agente en entrenamiento no puede integrar el equipo activo, deja de seguir a Mito en la escena 3D y queda bloqueado para combate hasta reclamar o retirarlo.
- Añadido `WorkshopModal.tsx` (tecla `T`, botón HUD y acceso desde la terraza del molino de Aldea Brisa), 5 idiomas en `src/content/locales/e20Workshop.ts`, persistencia retrocompatible de `workshopState` en `saves.ts` y `87/87` pruebas en verde.

## [0.19.0-e19] — Etapa E19: Nimbo y primer Eco (Hito Alpha)
- Implementado núcleo RPG puro y determinista (`src/core/companionCatalog.ts`, `companionState.ts`, `combatEngine.ts`, `lluviaDeDatos.ts`): **Nimbo (Forma 1)** con 3 funciones equipadas, máquina de estados canónica (`inicio → selección de función → validación → resolución → reacción del Eco → fin de turno → éxito/fallo`) con semilla RNG controlable, tokens de procesamiento nunca negativos, enfriamientos y derrota recuperable a punto seguro sin pérdida de compañeros.
- Añadidos rigs 3D Low Poly 100 % procedurales con PBR mate estricto y limpieza determinista: `nimboRigBuilder.ts` (seguimiento suave tras despertar en la Cueva de Cristales) y `ecoRigBuilder.ts` (**Eco de Ruido** en `sendero_cristales`).
- Añadida misión principal `quest_nimbo_awakening`, terminal de la Estación PERCEPTRON (`inspect_station_console`), UI Minimal Soft Neumorphism (`CompanionSheetModal` tecla `C`, `CombatEncounterOverlay`, `LluviaDeDatosOverlay`) en los 5 idiomas (`src/content/locales/e19Alpha.ts`), persistencia retrocompatible de `nimboState` en `saves.ts` y `83/83` pruebas en verde.

## [0.18.2-e18.2] — Reconstrucción del Bosque de Aldea Brisa (`sendero_cristales`)
- Reconstruida la zona `sendero_cristales` bajo `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md`: terreno hex-equilátero uniforme (`14` anillos, sin artefacto radial/pinwheel), borde verde y acantilado marrón sellados 360°, desniveles orgánicos y horizonte de mar de nubes (`buildScenicArenalHorizon`).
- Añadidos y anclados al terreno: Estación de Investigación PERCEPTRON con cimiento profundo (`2,5 m`) y escalinata, Ceiba gigante con raíces tabulares, Cueva de Cristales, arroyo translúcido animado que nace dentro de la cueva, puente de piedra con estribos sólidos, cascada SE con neblina instanciada, 26 árboles, 7 palmas, 5 troncos caídos con musgo y flora tropical densa (`< 150` draw calls, `74/74` pruebas frontend).

## [0.18.1-e18.1] — Estandarización visual de Aldea Brisa, portales temáticos y sombras estables
- Rediseñada `aldea_brisa_plaza` con estética Low Poly costarricense: terreno triangulado con color plano por cara (`aldeaTerrainMath.ts`), ciclo solar estable en modo manual (`solarCycle.ts`), sombras `2048×2048` sin parpadeo ni acné, 5 casas variadas (`aldeaHouseVariants.ts`), Capilla, ganado (`aldeaCowHerd.ts`), 3 turbinas eólicas, Río Brisa con puente sur y horizonte Volcán Arenal.
- Reconstruidos NPCs **Alma** y **Dra. Elara Lumen** al estándar Low Poly facetado de Mito, creado sistema modular de portales temáticos (`themedPortalBuilder.ts`) y codificado el estándar obligatorio en `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md` y `AGENTS.md`.

## [0.18.0-e18] — Etapa E18: Aldea Brisa y minimapa (P3)
- Completado el entorno optimizado de Aldea Brisa con fusión de geometrías e instanciado GPU (`< 150` DC), mirador interactivo, proyección pura de minimapa/brújula (`src/core/worldMinimap.ts`), HUD plegable tecla `M` (`WorldMinimapHud.tsx`) en 5 idiomas y `docs/adr/ADR-012-aldea-brisa-e18-budget.md`.

## [0.17.0-e17] — Etapa E17: Narrativa y misiones (P3)
- Implementado motor narrativo declarativo (`src/core/narrativeEngine.ts`), catálogo versionado (`src/content/narrativeCatalog.ts`), misión principal y secundaria, NPCs 3D (Alma y Elara), `NarrativeHudOverlay` (diálogos ramificados y Diario tecla `J`), persistencia de `storyFlags` y `docs/adr/ADR-011-narrative-quests-npcs.md`.

## [0.16.0-e16] — Etapa E16: Movimiento e interacción (P3)
- Implementado controlador 3.ª persona de Mito, colisiones y triggers puros (`src/core/worldCollision.ts`), auditoría estricta de materiales mate PBR, portales reales entre zonas, guardado/reanudación desde punto seguro y `docs/adr/ADR-010-third-person-movement-collision-and-matte-materials.md`.

## [0.15.0-e15] — Etapa E15: Motor y recursos por zonas (P3)
- Introducidos `src/core/worldManifest.ts` y `WorldSceneManager` (`src/engine/sceneManager.ts`) con carga diferida para 3 zonas (`Casa de Mito`, `Plaza Aldea Brisa`, `Sendero de los Cristales`), limpieza determinista por scopes (`ΔGeo 0 · ΔTex 0`) y `docs/adr/ADR-009-world-scene-manager-and-zone-lifecycle.md`.

## [0.14.0-e14] — Etapa E14: Contenedores y despliegue continuo en Linode (P2)
- Añadidos `infra/docker/Dockerfile.web`, `Dockerfile.api`, `nginx.conf`, `docker-compose.prod.yml` (`--profile local-db` PostgreSQL 16) y pipeline `.github/workflows/deploy.yml` (GHCR → SSH Linode) sirviendo en vivo.
- Por decisión del creador, **dominio/HTTPS, backups externos con restauración probada, monitoreo y rollback productivo** se consolidan al final del proyecto en **E27 — Beta, operación final y lanzamiento**, dando por cerrada la etapa E14 en alcance de staging.

## [0.13.0-e13] — Etapa E13: Panel Admin real y auditoría (P2)
- Añadida migración `005_admin_audit_indexes.sql`, reglas RBAC y CSV anti-fórmulas (`src/core/adminAccess.ts`), endpoints `/api/v1/admin/*` con MFA TOTP obligatorio y auditoría en `admin_audit_logs`, `RealAdminPanel`, `apps/api/src/admin.integration.test.ts` y `docs/adr/ADR-008-real-admin-rbac-and-audit.md`.

## [0.12.1-e12.1] — Refinamiento visual Minimal Soft Neumorphism
- Refactorizados tokens Light y Dark (`src/index.css`) con escala `Elevation 0–3`, superficies mate sólidas y foco accesible `:focus-visible` (`docs/design/minimal-soft-neumorphism-refinement.md`).

## [0.12.0-e12] — Etapa E12: Telemetría inicial (P2)
- Añadida migración `004_telemetry_initial.sql`, ingesta `POST /api/v1/events/batch` `opt-in` deduplicada por UUID con filtro anti-PII, separación `server-verified` vs `client-reported`, lectura agregada `GET /api/v1/telemetry/daily` protegida con RBAC + MFA y `docs/adr/ADR-007-telemetry-and-privacy.md`.

## [0.11.2-e11.2] — Consolidación 3D 100 % procedural en Three.js
- Reemplazado Babylon.js/GLB por **Three.js (`three@0.187.0`) 100 % procedural** con `ProceduralAssetManager`, retirados ~3,7 MB de activos legados y actualizado `docs/adr/ADR-003-babylon-engine-and-budgets.md`.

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
