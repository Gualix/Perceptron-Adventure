# Revisión de Cierre — Etapa E09 (API y base)

Revisión obligatoria previa al inicio de **E10 (Cuenta real y MFA)** conforme a `PLAN_MAESTRO_PERCEPTRON.md` §4, §8, §9 y §10, y `ADR-001`–`ADR-004`.

---

## 1. Matriz de variables de entorno (código fuente vs. `.env.example` vs. `docker-compose.yml`)

| Variable | Ámbito | Leída en código / infra | En `.env.example` | Obligatoria en modo prototipo (`dev`) | Obligatoria en API (`api:dev` / Linode) |
|---|---|---|---|---|---|
| `VITE_DEFAULT_LOCALE` | Cliente (pública) | `src/App.tsx` (`import.meta.env.VITE_DEFAULT_LOCALE`) | Sí (`es`) | Opcional (`es` por defecto) | Opcional |
| `NODE_ENV` | Solo servidor | `apps/api/src/config.ts`, `db/client.ts` | Sí (`development`) | No | Opcional (`development` por defecto; `production` en Linode) |
| `API_HOST` | Solo servidor | `apps/api/src/config.ts` | Sí (`127.0.0.1`) | No | Opcional (`127.0.0.1` por defecto) |
| `API_PORT` | Solo servidor | `apps/api/src/config.ts` | Sí (`4000`) | No | Opcional (`4000` por defecto) |
| `CORS_ORIGIN` | Solo servidor | `apps/api/src/config.ts`, `app.ts` | Sí (`http://localhost:3000`) | No | Opcional (`https://...` obligatorio en `production`) |
| `APP_VERSION` | Solo servidor | `apps/api/src/config.ts` | Sí (`0.9.0-e09`) | No | Opcional |
| `DATABASE_URL` | Solo servidor | `apps/api/src/config.ts`, `server.ts`, `cli.ts`, `integration.test.ts` | Sí (placeholder local) | **No** | **Sí** (en `production` rechaza placeholders `CHANGE_ME`/`perceptron_dev`) |
| `DATABASE_SSL` | Solo servidor | `apps/api/src/config.ts`, `db/client.ts` | Sí (`disable`) | No | Opcional (`disable` en dev; `require` por defecto y `verify-full` recomendado en Linode) |
| `DATABASE_POOL_MAX` | Solo servidor | `apps/api/src/config.ts`, `db/client.ts` | Sí (`10`) | No | Opcional (`1..50`) |
| `POSTGRES_DB` | Docker local | `infra/docker/docker-compose.yml` | Sí (`perceptron_dev`) | No | Solo Docker Compose local |
| `POSTGRES_USER` | Docker local | `infra/docker/docker-compose.yml` | Sí (`perceptron_app`) | No | Solo Docker Compose local |
| `POSTGRES_PASSWORD` | Docker local | `infra/docker/docker-compose.yml` (`:?` obligatoria) | Sí (`CHANGE_ME_LOCAL_DEV_ONLY`) | No | Solo Docker Compose local |

---

## 2. Base de datos embebida (`@electric-sql/pglite`) solo para desarrollo y pruebas

- Ubicada exclusivamente en **`devDependencies`** tanto en `package.json` raíz como en `apps/api/package.json`.
- Cargada de forma dinámica (`await import('@electric-sql/pglite')`) dentro de `createEmbeddedPostgresClient()` para que un despliegue de producción instalado con `--prod` nunca la requiera.
- Bloqueo en tiempo de ejecución: `createEmbeddedPostgresClient()` lanza error inmediato si `NODE_ENV === 'production'`.
- Regla automática en `src/core/auditRules.ts` (`DEV_ONLY_IN_RUNTIME_DEPS`) que hace fallar `audit:e06` si `@electric-sql/pglite` vuelve a declararse en `dependencies`.

## 3. Preparación de PostgreSQL real para despliegue en Linode

- Driver oficial **`pg` (`Pool`)** con timeouts explícitos (`idleTimeoutMillis: 30000`, `connectionTimeoutMillis: 5000`), tamaño de pool configurable (`DATABASE_POOL_MAX`) y soporte TLS configurable (`DATABASE_SSL=disable|require|verify-full`, por defecto `require` en `production`).
- `infra/docker/docker-compose.yml` enlaza PostgreSQL 16 estrictamente a `127.0.0.1:5432` para desarrollo local.
- Migraciones SQL puras versionadas (`db/migrations/001_initial_platform.sql`) con validación SHA-256 en `schema_migrations`, sin dependencia de Cloud SQL, Firebase ni servicios propietarios.

## 4. Modo prototipo sin PostgreSQL externo

- `pnpm run dev` y `pnpm run build` (frontend Vite) **no exigen** PostgreSQL externo, `DATABASE_URL` ni servidor API activo; operan con los adaptadores locales demo (`IndexedDB`/`localStorage`).
- ESLint prohíbe importar `fastify`, `pg`, `@electric-sql/pglite` o `apps/api/*` dentro de `src/**` (`0 KB` de backend en el bundle del navegador).

## 5. Separación de credenciales desarrollo vs. producción y bloqueo en `VITE_*`

- `.env*` está ignorado en `.gitignore` (solo se versiona `.env.example` con placeholders `CHANGE_ME_LOCAL_DEV_ONLY`).
- `assertSafeProductionConfig()` en `apps/api/src/config.ts` rechaza arrancar en `NODE_ENV=production` si `DATABASE_URL` contiene `CHANGE_ME`, `LOCAL_DEV_ONLY` o `perceptron_dev`, o si `CORS_ORIGIN` no usa `https://`.
- `src/core/auditRules.ts` bloquea automáticamente cualquier variable `VITE_*` con patrones de contraseña, secreto, token o `DATABASE_URL` tanto en `.env.example` como en el código fuente (`CLIENT_EXPOSED_SECRET_ENV`).

## 6. Gestor oficial `pnpm`, justificación de Bun y política de lockfiles

- **Gestor oficial vigente (`ADR-001`, E06):** `pnpm` (`packageManager: "pnpm@9.15.4"`, `engines.pnpm: ">=9.0.0"`, `pnpm-workspace.yaml`, `.github/workflows/ci.yml` con `pnpm/action-setup@v4`).
- **Justificación del uso puntual de Bun en el contenedor de generación:** Este entorno aislado no incluye el binario global `pnpm`, sino únicamente `npm` y `bun`. La herramienta del contenedor generó un `bun.lock` auxiliar al instalar paquetes y se usó `bun audit` de forma puntual como escáner de vulnerabilidades de solo lectura.
- **Higiene de lockfiles:** Se eliminó `bun.lock` del repositorio y se añadieron `bun.lock`, `bun.lockb`, `package-lock.json` y `yarn.lock` a `.gitignore` para impedir que se versionen lockfiles secundarios. El único lockfile oficial para Git y CI debe ser `pnpm-lock.yaml`, generado en el entorno local del equipo con `pnpm install`.

---

## 7. Pruebas ejecutadas vs. pruebas pendientes (**NO EJECUTADO**)

| Verificación | Estado real | Detalle / Limitación |
|---|---|---|
| `npm run ci` (`audit:e06`, `format:check`, `lint`, `tsc`, `test`, `test:api`, `build`, `verify:budget`) | **APROBADO (local)** | `16/16` unitarias + `8/8` integración Fastify/PostgreSQL (vía PGlite) + portada fría `208,9 KB` gzip |
| `tsx apps/api/src/cli.ts migrate --embedded` y `seed --embedded` | **APROBADO (embebido)** | Aplicada `001_initial_platform.sql` y sembrados 7 Primarios en PGlite en memoria |
| `docker compose -f infra/docker/docker-compose.yml up -d` | **NO EJECUTADO** | Sin demonio `docker` en este contenedor; ejecutar en máquina local con Docker |
| `pnpm run db:migrate`, `db:seed`, `test:api` y `api:dev` contra PostgreSQL 16 real (`DATABASE_URL`) | **NO EJECUTADO** | Sin servidor PostgreSQL 16 externo en este contenedor; ejecutar contra Docker local o staging Linode |
| `pnpm install --frozen-lockfile` y generación de `pnpm-lock.yaml` | **NO EJECUTADO** | Sin binario global `pnpm` en este contenedor; generar y commitear `pnpm-lock.yaml` en máquina local |
| Workflow `.github/workflows/ci.yml` en GitHub Actions | **NO EJECUTADO** | Requiere repositorio remoto en GitHub con `pnpm-lock.yaml` versionado |
