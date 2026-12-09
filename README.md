# PERCEPTRON — Crónica de los Siete Dominios (`v1.0.0-beta.1` · E00–E27)

RPG web 3D Low Poly 100 % procedural construido con **TypeScript estricto, React 19, Vite, Three.js (WebGL 2), Fastify v5 y PostgreSQL 16**.  
Roadmap completo **E00–E27** completado y verificado en código y CI (`pnpm run ci`: `115/115` frontend + `25/25` API), listo para activación de dominio/HTTPS, backups externos y **Beta cerrada** conforme a [`docs/canon/PLAN_MAESTRO_PERCEPTRON.md`](docs/canon/PLAN_MAESTRO_PERCEPTRON.md), [`docs/roadmap/status.md`](docs/roadmap/status.md) y [`docs/operations/E27-launch-and-beta-runbook.md`](docs/operations/E27-launch-and-beta-runbook.md).

## Estado actual (`E00–E27`)

- **Entrada, 5 idiomas, intro y creador de protagonista (E02–E05):** Portada y menú Minimal Soft Neumorphism (Light/Dark), 5 idiomas (`es`, `en`, `pt-BR`, `ja`, `hi`) con paridad verificada, intro de 5 escenas omitible/repetible, creador inclusivo Unicode (`2–20`) y ranuras locales en IndexedDB.
- **Ingeniería, auditoría y CI/CD (E06–E07, E14):** Cero dependencias de IA/nube en runtime (`audit:e06`), ESLint 10 con fronteras arquitectónicas, Prettier, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, guardián de presupuesto `< 2 MB` (`verify:budget`), CI en [`.github/workflows/ci.yml`](.github/workflows/ci.yml) y despliegue Docker/GHCR a Linode en [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) (dominio/HTTPS y backups externos programados en **E27**).
- **Plataforma real Fastify + PostgreSQL (E09–E13):** Contratos compartidos `packages/contracts` (Zod v4), API `apps/api` (Fastify v5 + `pg`), migraciones SQL `001–005`, auth Argon2id + cookies `HttpOnly` + CSRF + TOTP MFA obligatorio en admin, guardados sincronizados con concurrencia optimista (`409 SAVE_CONFLICT`) e idempotencia, telemetría `opt-in` anti-PII y panel admin real con RBAC y auditoría.
- **Motor 3D 100 % procedural, movimiento y narrativa (E11.2, E15–E17):** Consolidación en **Three.js** (`0` archivos `.glb`), `WorldSceneManager` con carga diferida por zona y liberación determinista (`ΔGeo 0 · ΔTex 0`), materiales estrictamente mate (`roughness >= 0.74`, `metalness <= 0.12`), controlador 3.ª persona de Mito, guardado desde punto seguro, motor narrativo declarativo (`narrativeEngine.ts`), Diario (`J`) y NPCs 3D (Alma y Dra. Elara Lumen).
- **Aldea Brisa, Portales y Bosque de Aldea Brisa (E18–E18.2):**
  - **Estándar obligatorio de islas:** Documentado en [`docs/design/ESTANDAR_ISLAS_Y_ZONAS.md`](docs/design/ESTANDAR_ISLAS_Y_ZONAS.md) (terreno triangulado con color plano por cara, borde y acantilado sellados 360°, props nivelados con `groundHeightAt`, sombras estables `2048×2048`, `< 150` draw calls).
  - **3 zonas jugables:** `Casa de Mito`, `Plaza de Aldea Brisa` (estética Low Poly costarricense, 5 casas variadas, Capilla, ganado, 3 turbinas eólicas, Río Brisa, puente sur, horizonte Volcán Arenal y minimapa tecla `M`) y `Bosque de Aldea Brisa` (`sendero_cristales` con terreno hex-equilátero, Estación PERCEPTRON, Ceiba gigante, Cueva de Cristales, arroyo translúcido animado y cascada SE).
  - **Portales temáticos modulares:** `themedPortalBuilder.ts` (ruina abandonada, bosque cristalino y brisa de aldea).
- **Nimbo, Primer Eco y Minijuego — Hito Alpha (E19):**
  - **Núcleo RPG puro y determinista:** `companionCatalog.ts`, `companionState.ts`, `combatEngine.ts` (máquina de estados canónica con semilla RNG, tokens de procesamiento nunca negativos, enfriamientos y derrota recuperable a punto seguro sin borrar compañeros) y `lluviaDeDatos.ts`.
  - **Compañero 3D y UI en 5 idiomas:** `nimboRigBuilder.ts` (seguimiento suave en todas las zonas) y `ecoRigBuilder.ts` (PBR mate estricto), misión `quest_nimbo_awakening`, Ficha de Nimbo (`C`), combate por turnos contra el **Eco de Ruido**, minijuego **Lluvia de datos** y persistencia retrocompatible (`83/83` pruebas en verde).
- **Workshop (E20):**
  - **Dos estaciones y módulos:** `workshopEngine.ts`, `WorkshopModal.tsx` (tecla `T` y terraza del molino), entrenamiento por actividades y tiempo activo de juego (sin esperas de horas reales), estación de recuperación, 3 módulos equipables, invariante de agente entrenando no activo reflejada en 3D/combate, 5 idiomas (`e20Workshop.ts`) y persistencia retrocompatible (`87/87` pruebas en verde).
- **Progresión 1–30, Certificaciones y 3 Formas (E21):**
  - **Núcleo / Especialista / Maestro:** niveles `1–30`, puertas de certificación `10→11` y `20→21` con `pendingXp` sin pérdida, equipamiento dinámico de `3/4/5` funciones, evolución visual 3D mate en `nimboRigBuilder.ts`, migraciones retrocompatibles desde E19/E20, 5 idiomas (`e21Progression.ts`) y `90/90` pruebas en verde.
- **Pixel, Bosque de Datos y Equipos (E22):**
  - **4 zonas jugables + 2 Primarios:** nueva isla 3D **Bosque de Datos** (`bosqueDatosZone.ts` bajo `ESTANDAR_ISLAS_Y_ZONAS.md`), **Pixel** (*Percepción*, 3 formas, `pixelRigBuilder.ts`, minijuego **Patrón perdido**), `teamEngine.ts` (aislamiento total, máx. 3 activos, cero duplicados, sinergia *Claridad Visual*), combate con relevo contra **Eco de Espejismo**, Workshop multi-agente, 5 idiomas (`e22PixelTeams.ts`) y `98/98` pruebas en verde.
- **Resto de Primarios — 7 Primarios / 21 Formas (E23):**
  - **Catálogo completo:** **Vector, Crono, Lumo, Nodo y Prisma** (`42` funciones totales, `4` sinergias de equipo, `7` minijuegos deterministas con `primaryMinigames.ts` + `PrimaryMinigameOverlay.tsx`), fábrica 3D mate de `21` formas (`primaryRigFactory.ts`), seguimiento 3D de hasta 3 activos cualquiera, 5 idiomas (`e23AllPrimaries.ts`) y `102/102` pruebas en verde.
- **Territorios — 5 Territorios / 26 Ubicaciones (E24):**
  - **Archipiélago completo:** `territoryAtlas.ts` (`5` territorios, `26` ubicaciones conectadas simétricamente por BFS desde `aldea_brisa_plaza` vía `plaza_ciencia`), constructor 3D paramétrico de `7` biomas bajo `ESTANDAR_ISLAS_Y_ZONAS.md` (`territoryIslandBuilder.ts`, `3.2 KB` gzip lazy, `< 150` DC, 0 fugas), **Atlas del Archipiélago** (`WorldAtlasModal.tsx`, tecla `G`), reclutamiento/minijuegos en islas canónicas de Primarios, 5 idiomas (`e24Territories.ts`) y `105/105` pruebas en verde.
- **Campaña — 42 Capítulos, Ivo, Aster, NEXO y Epílogo (E25):**
  - **Partida completa jugable:** `campaignCatalog.ts` + `campaignEngine.ts` (`42` capítulos en `5` Actos cubriendo los `5` territorios y `26` ubicaciones), 3 encuentros climáticos de sincronización (`ENCOUNTER_IVO_DUEL`, `ENCOUNTER_ASTER_THRESHOLD`, `ENCOUNTER_NEXO_CORE`), 2 resoluciones canónicas (*Sinfonía Distribuida* y *Pacto de Equilibrio*), **Epílogo** fiel al canon con misterios abiertos (origen de los 7 Primarios y destino de Aster), **Crónica de la Campaña** (`CampaignChronicleModal.tsx`, tecla `K`), 5 idiomas (`e25Campaign.ts`) y `109/109` pruebas en verde.
- **Hardening — Seguridad, Carga k6, 3D, Accesibilidad y 5 Idiomas (E26):**
  - **Endurecimiento integral:** `nginx.conf` con CSP estricto y cabeceras preservadas en todos los bloques `location`, `COOP`/`CORP` en API + `hardening.integration.test.ts` (`25/25` API), script de carga `infra/load/k6-staging.js`, pausa `visibilitychange` + prueba de estrés 3D de 10 zonas sin fugas, auditoría `a11y` y 5 idiomas (`hardeningAudit.test.ts`, `113/113` frontend) y [`docs/operations/E26-hardening-report.md`](docs/operations/E26-hardening-report.md).
- **Beta Cerrada, Operación Final y Lanzamiento (`v1.0.0-beta.1`, E27):**
  - **Operación lista para producción:** TLS/HTTPS automático (`infra/nginx/Caddyfile.prod` + `certbot-host.conf`), backups cifrados externos + prueba de restauración aislada (`infra/backup/pg-backup.sh`, `pg-restore-verify.sh`), monitoreo ligero (`infra/monitoring/health-monitor.sh`), rollback determinista por SHA (`infra/ops/rollback-linode.sh` + `.github/workflows/rollback.yml`), runbook [`docs/operations/E27-launch-and-beta-runbook.md`](docs/operations/E27-launch-and-beta-runbook.md) y `releaseReadiness.test.ts` (`115/115` frontend + `25/25` API en verde).

## Comandos reproducibles en local

```bash
# Instalar dependencias (Node >= 20.19, pnpm >= 9)
pnpm install

# Puerta completa de CI (audit:e06 + format + lint + test + test:api + build + verify:budget)
pnpm run ci

# Pruebas unitarias de dominio y motor 3D
pnpm run test

# Pruebas de integración API + PostgreSQL + seguridad E09–E13 (usa DATABASE_URL o PGlite)
pnpm run test:api

# Levantar PostgreSQL 16 local (requiere Docker y variables definidas desde .env.example)
docker compose -f infra/docker/docker-compose.yml up -d

# Aplicar migraciones versionadas y seeds de referencia contra DATABASE_URL
pnpm run db:migrate
pnpm run db:seed

# Iniciar API Fastify local (por defecto http://127.0.0.1:4000)
pnpm run api:dev

# Servidor frontend de desarrollo (puerto 3000)
pnpm run dev
```

## Continuidad y Roadmap Actualizado

Consulta [`docs/roadmap/ROADMAP_ACTUALIZADO.md`](docs/roadmap/ROADMAP_ACTUALIZADO.md) para la arquitectura limpia post-depuración y los 3 tracks de continuación:
- **Track A (`v1.0.0`):** Activación en vivo en Linode (dominio + TLS `Caddyfile.prod`, backups cifrados S3 con restauración probada, `k6`, GPU física, simulacro de rollback y cohorte de Beta cerrada).
- **Track B (`v1.0.x`):** Pulido visual por bioma, audio procedural Web Audio API y refinamiento de cámara/feedback tras feedback de Beta.
- **Track C (`v1.1.0`):** Modularización de archivos grandes (`dioramaProps.ts`, `mitoRigBuilder.ts`, `BabylonTechTestScreen.tsx` → `WorldExplorerScreen.tsx`, `sceneManager.ts`).
