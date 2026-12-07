# ADR-003: Arquitectura gráfica 3D 100 % procedural en Three.js, ProceduralAssetManager y presupuestos (E08 → E11.2)

- **Estado:** Actualizado y consolidado en **E11.2 — Limpieza total y arquitectura gráfica 100 % procedural en Three.js** (retira `GLTFLoader` y cualquier modelo `.glb`/`.gltf` externo tras sustituir Babylon.js en E11.1)
- **Fecha inicial (E08):** 2026-12-05
- **Fecha de actualización (E11.1 → E11.2):** 2026-12-06
- **Relacionado con:** `docs/canon/PLAN_MAESTRO_PERCEPTRON.md` §4, §6, §10; `docs/canon/direccion-de-arte-low-poly.md`; `ADR-001`; `ADR-002`; `docs/roadmap/status.md`

## Contexto y evolución (E08 → E11.1 → E11.2)
1. **E08 (Puerta 3D inicial):** Se validó WebGL 2 con Babylon.js v9 (`1021,9 KB` gzip en chunks diferidos) y un `.glb` de prueba (`red_raiz_beacon.glb`).
2. **E11.1 (Migración a Three.js):** Se retiró Babylon.js por completo (`0 KB` en todo el proyecto) y se adoptó `three@^0.187.0` (MIT, `pnpm` oficial) con un `AssetManager` centralizado.
3. **E11.2 (Consolidación 100 % procedural + limpieza total previa a E12):** Para maximizar ligereza, determinismo, cohesión artística Low Poly y cero errores de descarga de mallas externas:
   - Se eliminó por completo `GLTFLoader`, el archivo `red_raiz_beacon.glb`, su script generador, los controles/cadenas de importación `.glb`/`.gltf` y las vistas legadas 2D/SVG sin uso (`LowPolyArchipelago.tsx`, `ProtagonistPreview2D.tsx`).
   - Se reubicaron y resguardaron los documentos oficiales de canon en `docs/canon/` (`PLAN_MAESTRO_PERCEPTRON.md`, `direccion-de-arte-low-poly.md`, `PerceptronAdventure.pdf`) y se limpiaron ~3,7 MB de adjuntos temporales que existían en `public/assets/aistudio/`.
   - Se consolidó el diseño **Dark & Light Neumorphic UI** estandarizado (`glass-panel`, `btn-tactile`, `glass-input`, cero `backdrop-filter` sobre `<canvas>`) con un fondo procedural animado en Canvas 2D para portada y menú.

## Decisión arquitectónica vigente (E11.2)

1. **Motor 3D diferido único (`three@^0.187.0`, licencia MIT, `pnpm` oficial):**
   - `0 KB` de Babylon.js y `0 KB` de `GLTFLoader` en todo `dist/` (auditado automáticamente por `scripts/verify-bundle-budget.ts`).
   - `0 KB` de Three.js en la entrada fría (portada / acceso / menú / configuración / admin).
   - `eslint.config.js` restringe las importaciones de `three` exclusivamente a `src/engine/**`.
2. **`ProceduralAssetManager` centralizado (`src/core/assetRegistry.ts` + `src/engine/assetManager.ts`):**
   - Catálogo puro `PROCEDURAL_ASSET_CATALOG` de 10 ranuras 100 % procedurales (`diorama.island`, `diorama.water`, `diorama.beacon`, `diorama.windmill`, `diorama.cottage`, `diorama.tree`, `mito.full`, `mito.hair`, `mito.outfit`, `mito.accessory`) con presupuestos máximos de triángulos, altura objetivo, bandera de instancing y umbrales `THREE.LOD`.
   - Registro compartido de materiales PBR (`sharedResource: true`), caché de plantillas procedurales clonables, seguimiento por ámbito (`scopeId`) y liberación determinista GPU/CPU (`disposeScope()` / `disposeAll()`).
3. **Escenas 3D 100 % procedurales:**
   - **Diorama 3D de Aldea Brisa (`src/engine/dioramaProps.ts` + `src/engine/threeDioramaScene.ts`):** isla flotante escalonada con 4 estratos de terracota, cojines de césped biselados, islotes satélites, puente de madera en arco, estanque con nenúfares + arroyo y cascada procedural con bruma animada, casas compuestas con chimenea/humo (`THREE.LOD`), molino con aspas giratorias (`THREE.LOD`), baliza cristalina central de la Red Raíz (`buildProceduralRootBeacon`) y vegetación/rocas/flores/nubes/motas con `THREE.InstancedMesh`.
   - **Estudio 3D modular de Mito (`src/engine/mitoRigBuilder.ts` + `src/engine/mitoStudioScene.ts`):** rig articulado 100 % procedural con cabello, vestimenta, calzado, accesorios y 4 acabados PBR (`materialFinish`), iluminación de 3 puntos + entorno `RoomEnvironment` PMREM y **100 % compatibilidad con partidas guardadas v1/v2**.
4. **Protección de WebGL por software y resiliencia:**
   - Detección de SwiftShader/CPU desactivando sombras dinámicas y regulando el bucle con `fenceSync`.
   - Manejo de `webglcontextlost`/`webglcontextrestored`, soporte `prefers-reduced-motion` y limpieza estricta en `dispose()`.

## Mediciones reales verificadas en E11.2

### 1. Tamaño de descarga y aislamiento (`npm run build && npm run verify:budget`)
- **Bundle inicial frío (Portada / Acceso / Menú, sin 3D):** **`219,5 KB / 2048,0 KB` gzip** (**10,72 %** del límite `< 2 MB`).
  - `dist/assets/index-*.js`: `758,2 KB` bruto / `209,4 KB` gzip.
  - `dist/assets/index-*.css`: `49,6 KB` bruto / `10,1 KB` gzip.
- **Presencia de Babylon.js y `GLTFLoader` en `dist/`:** **`0 KB`**.
- **Presencia de Three.js en carga inicial fría:** **`0 KB`** (verificado estáticamente en `dist/` y en runtime mediante `performance.getEntriesByType('resource')` en `/`).
- **Chunks 3D diferidos (Three.js + OrbitControls + RoomEnvironment + ProceduralAssetManager + Diorama + Estudio Mito):** **`160,2 KB / 10240,0 KB` gzip** (**1,56 %** del límite `< 10 MB`; **reducción del 84,3 %** frente a E08 y `-20,4 KB` gzip adicionales respecto a E11.1 al retirar `GLTFLoader`).
  - `assetManager` + `three` core: `590,3 KB` bruto / `146,5 KB` gzip.
  - `threeDioramaScene`: `23,8 KB` bruto / `8,5 KB` gzip.
  - `mitoStudioScene`: `13,8 KB` bruto / `5,2 KB` gzip.
- **Limpieza del directorio público:** retirados ~3,7 MB de adjuntos temporales y `red_raiz_beacon.glb` de `public/`.

### 2. Validación visual y telemetría en Chromium Headless (`1440×900`, SwiftShader CPU)
- **Portada / Menú / Configuración (Dark & Light Neumorphic + fondo Canvas 2D procedural):** verificado visualmente en ambos temas, contraste legible, selector de idioma centralizado en Configuración, `threeLoaded: false`, `glbRequests: []`, `0` errores de consola.
- **Estudio 3D modular de Mito (`/?screen=character-creator`):** renderizado 100 % procedural, sin botón 2D legado ni controles GLB, `glbRequests: []`, `0` errores de consola.
- **Diorama 3D de Aldea Brisa (`/?screen=tech-demo-3d`, calidad Media):** `100 / 150` draw calls · `16.166` triángulos · `432` instancias GPU · `101G / 2T` recursos GPU · `LOD HIGH` · `assetSource: "procedural"` · `glbRequests: []` · Memoria JS `42,6 MB` · `0` errores de consola.

### 3. Pruebas automatizadas ejecutadas (`npm run ci`)
- `npm run audit:e06`: **PASS** (`0` hallazgos de licencias o dependencias prohibidas).
- `npm run format:check` y `npm run lint` (`eslint . && tsc --noEmit`): **PASS** (`0` errores).
- `npm run test` (unitarias y regresión frontend, incluye `assets.test.ts`, `proceduralBackdrop.test.ts` y paridad de 5 idiomas): **27/27 PASS**.
- `npm run test:api` (integración E09/E10/E11 sobre PGlite): **15/15 PASS** (6 suites, cero regresiones en auth/guardados).

## Limitaciones y pruebas pendientes (declaración honesta)
> **Pruebas NO ejecutadas en este entorno y pendientes antes de producción/E18:**
> 1. **Rendimiento real en GPU física (60 FPS / mínimo 30 FPS, `p95 <= 33,3 ms`):** el contenedor ejecuta SwiftShader sobre CPU (`~0,9–1,2 FPS`); las metas reales de FPS/p95 y sombras `PCFSoftShadowMap` deben medirse en 2–3 equipos físicos reales (escritorio + portátil integrado + móvil).
> 2. **Infraestructura externa heredada de E09–E11:** Docker Compose, PostgreSQL 16 externo en Linode, generación de `pnpm-lock.yaml` con CLI `pnpm` real y ejecución de GitHub Actions remoto siguen pendientes de entorno externo.

## Consecuencias para etapas siguientes
- **Three.js 100 % procedural + `ProceduralAssetManager`** queda establecido como la arquitectura gráfica oficial y depurada de PERCEPTRON.
- Los documentos canónicos residen en `docs/canon/` y `AGENTS.md`, fuera del directorio público de despliegue.
- La siguiente etapa aprobada del roadmap es **E12 — Telemetría inicial**.
