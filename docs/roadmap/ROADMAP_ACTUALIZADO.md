# Roadmap Actualizado y Guía de Continuidad — PERCEPTRON (`v1.0.0-beta.1`)

> Documento maestro operativo para continuar el desarrollo y lanzamiento de **PERCEPTRON — Crónica de los Siete Dominios** a partir de la base depurada y verificada tras completar `E00–E27`.

---

## 1. Estado Actual Verificado (`v1.0.0-beta.1`)

El plan maestro original (`docs/canon/PLAN_MAESTRO_PERCEPTRON.md`, etapas **E00–E27**) está **100 % completado en código, pruebas y CI**, y la base fue auditada y depurada para continuar con bajo acoplamiento y cero residuos de prototipos anteriores.

| Indicador | Estado actual |
|---|---|
| **Versión unificada** | `1.0.0-beta.1` (raíz, `@perceptron/api` y `@perceptron/contracts` sincronizados) |
| **Pruebas automatizadas** | `115/115` frontend + `25/25` API (`pnpm run ci` en verde) |
| **Motor 3D** | Three.js `0.187.0` 100 % procedural (`0` archivos `.glb`), PBR mate estricto (`roughness >= 0.74`, `metalness <= 0.12`), `< 150` draw calls, `ΔGeo 0 · ΔTex 0` al cambiar zonas |
| **Contenido canónico** | 7 Primarios (`21` formas, `42` funciones), `5` territorios, `26` ubicaciones, `42` capítulos de campaña + 2 finales + Epílogo, `5` idiomas (`es`, `en`, `pt-BR`, `ja`, `hi`) con 100 % de paridad |
| **Seguridad y despliegue** | Fastify v5 + PostgreSQL 16, Argon2id, sesiones `HttpOnly`, CSRF, RBAC + TOTP MFA, Nginx CSP/COOP/CORP, Docker/GHCR → Linode (`http://172.235.132.149/`), scripts de TLS/backups/monitoreo/rollback listos |
| **Limpieza aplicada** | Eliminados `public/assets/aistudio/` (`-7.5 MB`), `metadata.json`, `src/engine/threeDioramaScene.ts` (`-884 L`) y 4 constructores muertos en `dioramaProps.ts` (`-957 L`); `vite.config.ts` optimizado con `manualChunks` (`vendor-react`, `vendor-three`, `vendor-icons`) |

---

## 2. Arquitectura Limpia del Repositorio

```mermaid
flowchart LR
  subgraph Frontend["Frontend (React 19 + Vite + Tailwind 4)"]
    Screens["src/screens & src/components"]
    Core["src/core (Reglas puras, 0 DOM/3D)"]
    Content["src/content (Catálogos + 5 idiomas)"]
    Adapters["src/adapters (HTTP, IndexedDB, Auth, Telemetría)"]
    Engine["src/engine (Three.js 100% procedural + zones/*)"]
  end

  subgraph Shared["Contratos compartidos"]
    Contracts["packages/contracts (Zod v4)"]
  end

  subgraph Backend["Backend (Fastify v5 + PostgreSQL 16)"]
    API["apps/api/src (auth, saves, telemetry, admin, db)"]
    SQL["db/migrations & db/seeds"]
  end

  subgraph Ops["Infraestructura & CI/CD"]
    Infra["infra/ (docker, nginx, backup, monitoring, load, ops)"]
    CI[".github/workflows (ci, deploy, rollback)"]
  end

  Screens --> Core
  Screens --> Content
  Screens --> Adapters
  Screens --> Engine
  Engine --> Core
  Adapters --> Contracts
  API --> Contracts
  API --> SQL
  CI --> Infra
```

### Fronteras arquitectónicas (validadas por ESLint + `architecture.test.ts`)
- **`src/core/`**: 100 % lógica pura y determinista (combate, progresión, equipos, campaña, colisiones, atlas, migraciones). Nunca importa React, DOM ni Three.js.
- **`src/content/`**: Catálogos narrativos, de avatar y diccionarios en 5 idiomas (`es`, `en`, `pt-BR`, `ja`, `hi`). Sin textos de usuario hardcodeados en UI.
- **`src/engine/`**: Escenas 3D, rigs de personajes/Primarios y zonas bajo `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md`. Se carga siempre de forma diferida (*lazy*) y nunca entra en el bundle frío inicial.
- **`src/adapters/`**: Frontera de I/O (API REST, IndexedDB, fuentes, analítica).
- **`apps/api/` y `packages/contracts/`**: API con validación Zod, permisos en servidor y pruebas de integración contra PGlite / PostgreSQL 16.

---

## 3. Roadmap Post-Beta (Tracks Priorizados)

### Track A — Lanzamiento `v1.0.0` (Operación en vivo en Linode)
Objetivo: pasar de `v1.0.0-beta.1` (staging IP) a producción pública con dominio, HTTPS, respaldos verificados y cohorte Beta cerrada.

| Prioridad | Tarea | Artefactos existentes | Criterio de cierre |
|---|---|---|---|
| **P0** | Configurar dominio DNS hacia `172.235.132.149` y activar HTTPS/TLS | `infra/nginx/Caddyfile.prod`, `infra/nginx/certbot-host.conf` | Sitio accesible vía `https://<dominio>` con `COOKIE_SECURE=true` y `CORS_ORIGIN` estricto |
| **P0** | Activar backups externos cifrados y verificar restauración | `infra/backup/pg-backup.sh`, `pg-restore-verify.sh`, `cron.example` | Backup diario subido a S3/Object Storage + restauración aislada verificada con SHA-256 |
| **P0** | Activar monitoreo ligero y probar rollback por SHA | `infra/monitoring/health-monitor.sh`, `.github/workflows/rollback.yml` | Cron de salud activo + 1 simulacro de rollback exitoso en staging |
| **P1** | Medir rendimiento real y carga en vivo | `infra/load/k6-staging.js`, `docs/operations/E26-hardening-report.md` | `k6` en verde (`p95 < 300 ms`, errores `< 1 %`) + FPS/p95 registrados en 2–3 GPUs físicas |
| **P1** | Ejecutar cohorte de **Beta cerrada** (5–15 jugadores) | `docs/operations/E27-launch-and-beta-runbook.md` | Checklist Go / No-Go aprobado sin bugs P0/P1 → etiqueta **`v1.0.0`** |

---

### Track B — Pulido de Juego y Experiencia (`v1.0.x`)
Objetivo: elevar la inmersión visual, sonora y táctil sin introducir dependencias pesadas ni archivos `.glb`.

| Prioridad | Iniciativa | Alcance sugerido |
|---|---|---|
| **P1** | **Enriquecimiento visual por bioma** | Diferenciar aún más props emblemáticos y paletas atmosféricas en los 7 biomas de `src/engine/zones/territoryIslandBuilder.ts` manteniendo `< 150` draw calls |
| **P1** | **Audio procedural Web Audio API** | Motor ligero sin dependencias externas para pasos, portales, combate, notificaciones y ambiente suave por bioma, con controles de volumen ya previstos en `SettingsScreen` |
| **P2** | **Pulido de cámara, transiciones y feedback 3D** | Suavizado de colisión de cámara en bordes de isla, partículas sutiles en portales/combate y micro-animaciones de los 7 Primarios |
| **P2** | **UX de Beta y telemetría accionable** | Ajustes de equilibrio de XP/combate/minijuegos basados en hallazgos reales de la Beta cerrada |

---

### Track C — Refactorización y Mantenibilidad (`v1.1.0`)
Objetivo: dividir los archivos grandes acumulados durante el desarrollo intensivo para acelerar futuros cambios sin riesgo.

| Archivo actual | Tamaño | Refactorización objetivo |
|---|---|---|
| `src/engine/dioramaProps.ts` | ~4,013 L | Dividir en submódulos cohesivos bajo `src/engine/props/` (`geometryBatch.ts`, `skyAndClouds.ts`, `aldeaTerrain.ts`, `arenalHorizon.ts`, `villageArchitecture.ts`) manteniendo re-exports compatibles |
| `src/engine/mitoRigBuilder.ts` | ~3,521 L | Separar estructura base del rig, piezas de vestuario/cabello y controlador de animación |
| `src/screens/BabylonTechTestScreen.tsx` | ~2,115 L | Renombrar a `WorldExplorerScreen.tsx` y extraer hooks (`useWorldExploration`, `useWorldModals`) y barra HUD dedicada |
| `src/engine/sceneManager.ts` | ~1,851 L | Extraer controlador de cámara/movimiento y ciclo de vida de entidades (compañeros/NPCs) |
| `src/screens/AccountMockScreen.tsx` & `AdminMockScreen.tsx` | ~752 L | Evaluar retiro o aislamiento bajo flag explícito `VITE_ENABLE_DEMO_MOCKS` cuando Auth/SMTP real estén 100 % en producción |

---

## 4. Protocolo Permanente para Continuar Limpio

1. **Una iniciativa a la vez:** abrir cada bloque con `/plan`, alcance acotado y pruebas de aceptación/regresión antes de cerrar.
2. **Puerta de calidad obligatoria antes de cada commit/deploy:**
   ```bash
   pnpm run ci
   ```
   Valida `audit:e06` → `format:check` → `lint` (ESLint + `tsc --noEmit`) → `test` → `test:api` → `build` → `verify:budget`.
3. **Presupuestos inviolables:**
   - Entrada fría `< 2 MB` gzip (`0` fugas de Three.js en el entry inicial).
   - 3D 100 % procedural (`0` `.glb`), PBR mate (`roughness >= 0.74`, `metalness <= 0.12`), `< 150` draw calls por zona y `0` fugas en `sceneLifecycle.test.ts`.
   - 5 idiomas (`es`, `en`, `pt-BR`, `ja`, `hi`) con paridad total de claves y `{tokens}`.
   - Cero secretos en código, commits o logs; cero servicios de IA/Firebase/Cloud Run en runtime.
4. **Higiene continua del repositorio:**
   - No subir imágenes/prototipos temporales en `public/` sin consumidor real.
   - Mantener sincronizadas las versiones de `package.json`, `apps/api/package.json` y `packages/contracts/package.json` en cada release.
