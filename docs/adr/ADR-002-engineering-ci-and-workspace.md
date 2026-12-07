# ADR-002: Puerta de ingeniería local, ESLint por capas, CI y monorepo incremental

- **Estado:** Aprobado (Etapa E07 — Ingeniería y CI)
- **Fecha:** 2026-12-05
- **Relacionado con:** `ADR-001` (`pnpm`), `PLAN_MAESTRO_PERCEPTRON.md` §4, §10 y §12

## Contexto
Al cerrar la auditoría de exportación (**E06**), el proyecto necesita una puerta de ingeniería reproducible antes de incorporar el motor 3D (**E08: Babylon.js**) y el backend Fastify/PostgreSQL (**E09**). Al mismo tiempo, `PLAN_MAESTRO_PERCEPTRON.md` §4 establece explícitamente: *"Comenzar con un repositorio de frontend sencillo. Modularizar por necesidad tras la exportación; objetivo de estructura, no obligación de crear carpetas vacías"*.

## Alternativas consideradas
1. **Crear inmediatamente `apps/{game,admin,api}` y `packages/*` vacíos en E07.** Descartado: añade fricción prematura y carpetas vacías antes de existir API real (E09) o motor 3D (E08).
2. **Mantener el paquete raíz ejecutable, configurar `pnpm-workspace.yaml` preparado y hacer cumplir las fronteras de arquitectura mediante ESLint + CI.** Elegida.

## Decisiones aprobadas
1. **ESLint 10 (flat config) con reglas de frontera de capas (`eslint.config.js`) y `typescript@~6.0.3`:**
   - Se fija `typescript` en `~6.0.3` conforme a `PLAN_MAESTRO_PERCEPTRON.md` §4 (*"Seleccionar versiones estables compatibles al implementar"*), dado que `typescript-eslint@8.74` declara compatibilidad oficial con `>=4.8.4 <6.1.0` (y no soporta TS 7.0 sin API JS). Se revisará al publicar soporte oficial de `typescript-eslint` para TS 7.1+.
   - `src/core/**` (salvo pruebas) tiene prohibido importar `react`, `react-dom`, `../screens/*`, `../components/*`, `../adapters/*` o `@babylonjs/*`.
   - `src/screens/AdminMockScreen.tsx` tiene prohibido importar `../components/diorama/*` o `@babylonjs/*`.
   - Todo `src/**` tiene prohibido importar paquetes externos vetados (`@google/genai`, `firebase`, `express`, `dotenv`, `motion`).
2. **Formateo uniforme (`Prettier` + `.editorconfig`):** Validado en CI con `format:check` y sin conflictos con ESLint (`eslint-config-prettier`).
3. **Presupuesto de transferencia medido en CI (`verify:budget`):** `scripts/verify-bundle-budget.ts` comprime con `gzip` todos los artefactos JS/CSS de `dist/assets/` y bloquea CI si el total supera `2 MB` en frío (aviso preventivo al `75 %`).
4. **Pipeline CI con privilegios mínimos (`.github/workflows/ci.yml`):** `permissions: contents: read`, instalación desde lockfile `pnpm`, `audit:e06`, `format:check`, `lint`, `typecheck`, `test`, `build`, `verify:budget` y verificación smoke sobre `vite preview`.
5. **Monorepo incremental (`pnpm-workspace.yaml`):** Incluye `.`, `apps/*` y `packages/*`; al llegar E09 (`apps/api`) y E13 (`apps/admin`), las aplicaciones se extraen sin reconfigurar el workspace.

## Consecuencias
- Las reglas arquitectónicas del plan maestro se verifican automáticamente en cada cambio en lugar de depender solo de revisión manual.
- El prototipo sigue ejecutándose con latencia mínima en un único comando local (`dev`/`build`/`ci`) hasta que existan múltiples servicios reales.

## Condición de revisión
Revisar al iniciar **E09 (API y base)** para extraer `packages/core`, `packages/contracts`, `apps/game` y `apps/api` dentro del workspace `pnpm` ya declarado.
