# Estado del Roadmap — PERCEPTRON

Seguimiento de puertas de calidad según `docs/canon/PLAN_MAESTRO_PERCEPTRON.md` §10.  
Última sincronización: **E21 — Progresión completada**.

## Etapas completadas y en curso (`E00–E21`)

| ID | Etapa | Hito | Estado | Evidencia clave |
|---|---|---|---|---|
| E00 | Canon y alcance | P0 | Aprobado | `docs/canon/PLAN_MAESTRO_PERCEPTRON.md`, `docs/canon/PerceptronAdventure.pdf`, guía de arte Low Poly |
| E01 | Sistema visual | P0 | Completado | Tokens CSS, paletas `adventure`/`dusk`/`frost`, UI táctil madera/piedra/pergamino |
| E02 | Prototipo de entrada | P0 | Completado | Portada + menú + diorama Aldea Brisa, teclado y foco |
| E03 | Idiomas | P0 | Completado | 5 catálogos (`es`, `en`, `pt-BR`, `ja`, `hi`), paridad verificada, carga diferida `ja`/`hi` |
| E04 | Intro y avatar | P0 | Completado | Intro 5 escenas omitible/repetible, creador inclusivo Unicode `2–20`, `ADR-001` |
| E05 | Guardado demo y admin mock | P0 | Completado | IndexedDB 3 ranuras editables, cuenta maqueta sin contraseñas, admin sintético + CSV |
| E06 | Exportación y auditoría | P1 | Completado | Dependencias limpias (`0` Google/Gemini), licencias verificadas, `AGENTS.md` raíz, adaptadores `AuthService`/`AnalyticsService`/`AssetLoader`, `audit:e06` |
| E07 | Ingeniería y CI | P1 | Completado | ESLint 10 con fronteras de capas, `typescript@~6.0.3`, Prettier, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `ADR-002`, guardián `< 2 MB` (`verify:budget`), CI `.github/workflows/ci.yml` activo en GitHub Actions |
| E08 | Prueba técnica 3D | P1 | Completado (reemplazado por E11.2) | Puerta 3D inicial en Babylon.js v9 (`ADR-003`), posteriormente consolidada en Three.js 100 % procedural en E11.2 |
| E09 | API y base | P2 | Completado en local y CI (PG externo pendiente) | `packages/contracts` (Zod v4), `apps/api` (Fastify v5 + `pg` con TLS/pool), `001_initial_platform.sql` + seed 7 Primarios, guardias dev/prod (`PGlite` solo dev/test), `ADR-004` y `docs/architecture/E09-closure-review.md`. **Pendiente:** validación contra PostgreSQL 16 externo gestionado |
| E10 | Cuenta real y MFA | P2 | Completado en local y CI (SMTP/PG externo pendiente) | `002_auth_sessions_mfa.sql`, Argon2id (`@node-rs/argon2`), sesiones `HttpOnly`, CSRF/Origin, rate limit, RBAC + TOTP MFA (`otpauth`) obligatorio en admin, `RealAccountPanel`, `auth.integration.test.ts` y `ADR-005`. **Pendiente:** proveedor SMTP aprobado y validación contra PostgreSQL 16 externo |
| E11 | Guardado real | P2 | Completado en local y CI (PG externo pendiente) | `003_save_idempotency.sql`, `/api/v1/saves*` aislados por propietario, `FOR UPDATE`, `409 SAVE_CONFLICT`, idempotencia, `save_revisions`, migraciones puras `v1 → v2` (`saveMigrations.ts`), `ContinueScreen`, `saves.test.ts` + `saves.integration.test.ts` y `ADR-006` |
| E11.1 | Consolidación gráfica en Three.js | P2 | Completado (reemplazado por E11.2) | Migración inicial desde Babylon.js a Three.js (`three@0.187.0`), estudio 3D modular de Mito y compatibilidad v1/v2 |
| E11.2 | Limpieza total, UI Neumorphic y 3D 100 % procedural | P2 | Completado (GPU física pendiente) | Retirados ~3,7 MB temporales + vistas 2D/SVG legadas + `GLTFLoader`/`.glb`; `ProceduralAssetManager` centralizado (`0` peticiones `.glb`), diorama 3D procedural y `ADR-003` actualizado. **Pendiente:** medición FPS/p95 en GPU física |
| E12 | Telemetría inicial | P2 | Completado en local y CI (PG externo pendiente) | `004_telemetry_initial.sql`, contratos Zod, `POST /api/v1/events/batch` `opt-in` deduplicado por UUID, filtro anti-PII, separación `server-verified` vs `client-reported`, `GET /api/v1/telemetry/daily` con RBAC + MFA + auditoría, `ADR-007` |
| E12.1 | Refinamiento Minimal Soft Neumorphism | P2 | Completado | Tokens Light/Dark (`src/index.css`), escala `Elevation 0–3`, superficies mate sólidas y foco `:focus-visible` validados en 5 idiomas (`docs/design/minimal-soft-neumorphism-refinement.md`) |
| E13 | Admin real | P2 | Completado en local y CI (PG externo pendiente) | `005_admin_audit_indexes.sql`, `adminAccess.ts` (RBAC + CSV anti-fórmulas), `/api/v1/admin/*` con MFA TOTP obligatorio, auditoría `admin_audit_logs`, `RealAdminPanel`, `admin.integration.test.ts` y `ADR-008` |
| E14 | Staging Linode | P2 | **En progreso (60 %)** | **Hecho:** `infra/docker/Dockerfile.web`, `Dockerfile.api`, `nginx.conf`, `docker-compose.prod.yml` (`--profile local-db` PostgreSQL 16), despliegue automático `.github/workflows/deploy.yml` (GHCR → SSH Linode) sirviendo en vivo (`http://172.235.132.149/`). **Pendiente para cerrar puerta:** dominio + HTTPS/TLS, backups externos automatizados con restauración probada, monitoreo/alertas y rollback verificado |
| E15 | Motor y recursos | P3 | Completado en local y CI | `worldManifest.ts`, `WorldSceneManager` (`src/engine/sceneManager.ts`) con carga diferida por zona y liberación determinista (`ΔGeo 0 · ΔTex 0 · Scopes 1`), 3 zonas procedurales y `ADR-009` |
| E16 | Movimiento e interacción | P3 | Completado en local y CI | Materiales estrictamente mate (`roughness >= 0.74`, `metalness <= 0.12`), `worldCollision.ts`, controlador 3.ª persona de Mito, portales reales, inspecciones, guardado/reanudación desde punto seguro y `ADR-010` |
| E17 | Narrativa y misiones | P3 | Completado en local y CI | `narrativeEngine.ts`, catálogo `narrativeCatalog.ts` (principal + secundaria), NPCs 3D (Alma y Elara), `NarrativeHudOverlay` (diálogos + Diario `J`), persistencia de `storyFlags` y `ADR-011` |
| E18 | Aldea Brisa | P3 | Completado en local y CI | Props optimizados por fusión e instanciado GPU, minimapa/brújula (`worldMinimap.ts` + `WorldMinimapHud.tsx`, tecla `M`), `< 150` draw calls y `ADR-012` |
| E18.1 | Estandarización visual de Aldea Brisa y portales | P3 | Completado y desplegado | Rediseño costarricense Low Poly de Aldea Brisa (`aldeaTerrainMath.ts`, `solarCycle.ts`, `aldeaCowHerd.ts`, `aldeaHouseVariants.ts`, `aldeaPerimeterWall.ts`, `aldeaTreeVariety.ts`, `flagstonePathGenerator.ts`, `facetedGrassPatchGenerator.ts`, `footstepParticleSystem.ts`), sombras estables `2048×2048`, NPCs Alma y Elara al estándar de Mito, portales temáticos modulares (`themedPortalBuilder.ts`) y norma obligatoria en `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md` |
| E18.2 | Reconstrucción del Bosque de Aldea Brisa (`sendero_cristales`) | P3 | Completado y desplegado | Terreno hex-equilátero uniforme (`14` anillos, sin pinwheel), borde y acantilado sellados 360°, Estación PERCEPTRON anclada, Ceiba gigante, Cueva de Cristales, arroyo translúcido animado + puente con estribos + cascada SE, flora densa y horizonte de mar de nubes (`buildScenicArenalHorizon`), `< 150` DC y `74/74` pruebas frontend en verde |
| E19 | Primer compañero (Nimbo) y primer Eco | P3 (**Alpha**) | **Completado en local y CI** | `companionCatalog.ts`, `companionState.ts`, `combatEngine.ts` (máquina de estados canónica determinista con semilla, tokens nunca negativos, enfriamientos y derrota recuperable a punto seguro), `lluviaDeDatos.ts`, rigs 3D mate `nimboRigBuilder.ts` (seguimiento suave) y `ecoRigBuilder.ts`, misión `quest_nimbo_awakening`, UI (`CompanionSheetModal` tecla `C`, `CombatEncounterOverlay`, `LluviaDeDatosOverlay`) en 5 idiomas (`e19Alpha.ts`), persistencia `nimboState` retrocompatible y `83/83` pruebas en verde |
| E20 | Workshop | P3+ | **Completado en local y CI** | `workshopEngine.ts` + `workshopEngine.test.ts`: dos estaciones (Entrenamiento por actividades/tiempo activo de juego sin esperas de horas reales y Recuperación), 3 módulos (`mod_signal_amp`, `mod_calm_core`, `mod_quick_sync`), invariante estricta de agente entrenando no activo (reflejado en 3D y combate), `WorkshopModal.tsx` (tecla `T` y terraza del molino), 5 idiomas (`e20Workshop.ts`), persistencia `workshopState` retrocompatible y `87/87` pruebas en verde |
| E21 | Progresión | P4 | **Completado en local y CI** | `companionCatalog.ts`, `companionState.ts`, `progression.test.ts`: niveles `1–30`, certificaciones `10→11` y `20→21` con acumulación de `pendingXp` sin pérdida, 3 formas canónicas (*Núcleo / Especialista / Maestro*) con reflejo 3D mate en `nimboRigBuilder.ts`, equipamiento dinámico de `3/4/5` funciones (`cascada_datos`, `horizonte_cristal`, `eco_resonante`), migración retrocompatible desde E19/E20, 5 idiomas (`e21Progression.ts`) y `90/90` pruebas en verde |

## Hoja de ruta de continuación (`E14 cierre · E22–E27`)

| ID | Etapa | Hito | Estado | Alcance clave |
|---|---|---|---|---|
| E14 (cierre) | Operación Linode completa | P2 | **Pendiente de cierre** | Dominio + HTTPS/TLS, backups externos de PostgreSQL + restauración probada, monitoreo y prueba de rollback |
| E22 | Pixel y equipos | P4 | **Siguiente (producto)** | Segundo Primario (*Percepción* / *Patrón perdido*), Bosque de Datos bajo `ESTANDAR_ISLAS_Y_ZONAS.md` y límite de 3 activos |
| E23 | Resto de Primarios | P4 | Pendiente | Vector, Crono, Lumo, Nodo y Prisma (21 formas y 5 minijuegos) |
| E24 | Territorios | P4 | Pendiente | 5 territorios y 26 ubicaciones por paquetes (iniciando por Plaza de la Ciencia desde el portal sur de Aldea Brisa) |
| E25 | Campaña | P4 | Pendiente | Adaptación de 42 capítulos, Ivo, Aster, NEXO y epílogo |
| E26 | Hardening | P5 | Pendiente | FPS/p95 en GPU física, carga `k6`, accesibilidad `axe`, seguridad y traducciones |
| E27 | Beta y lanzamiento | P5 | Pendiente | Beta cerrada, feedback, soporte, monitoreo y publicación |
