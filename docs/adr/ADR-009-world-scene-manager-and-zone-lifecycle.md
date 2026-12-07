# ADR-009 — Gestor de escenas 3D por zonas (`WorldSceneManager`) y ciclo de vida determinista de recursos

- **Estado:** Aceptado (Etapa E15 — Motor y recursos · Hito P3 Alpha)
- **Fecha:** 2026-12-06
- **Relacionado con:** `ADR-003` (Three.js 100 % procedural), `PLAN_MAESTRO_PERCEPTRON.md` §4, §6, §10 y §11

## Contexto

Al iniciar el Hito P3 (**Alpha "El despertar de Nimbo"**), PERCEPTRON deja de tener una única escena 3D monolítica y necesita transitar repetidamente entre las tres zonas jugables del primer arco:

1. **Casa de Mito (`aldea_brisa_casa`)** — interior de la Casa de las Ventanas Verdes con el escritorio de Darío y porche hacia la aldea.
2. **Plaza Aldea Brisa (`aldea_brisa_plaza`)** — isla terrazada con molino de las Colinas del Viento, casas LOD y faro de la Red Raíz.
3. **Sendero de los Cristales (`sendero_cristales`)** — mesetas de basalto separadas por un puente colgante hacia las agujas de resonancia y el arco de relevo.

Crear un `WebGLRenderer` nuevo en cada cambio de zona provoca agotamiento de contextos WebGL en el navegador, tartamudeo al recompilar shaders/PMREM y fugas persistentes de geometrías/texturas en GPU. Asimismo, cargar las tres zonas en el bundle inicial comprometería el presupuesto de portada (`< 2 MB` gzip).

## Alternativas evaluadas

1. **Un `WebGLRenderer` por zona o montaje/desmontaje del canvas React:** rechazado por costo de inicialización WebGL 2, riesgo de `webglcontextlost` y pérdida del `RoomEnvironment` PMREM.
2. **Mantener todas las zonas cargadas en memoria en un solo `THREE.Scene` alternando `visible`:** rechazado porque escala mal hacia los 5 territorios del canon (42 capítulos), eleva memoria GPU innecesariamente y viola la carga por zonas de `PLAN_MAESTRO_PERCEPTRON.md` §6.
3. **Contexto WebGL persistente + `WorldSceneManager` con carga diferida por zona y liberación determinista por scopes (`ProceduralAssetManager`):** elegido.

## Decisión

1. **Manifiesto puro de zonas (`src/core/worldManifest.ts`):**
   - Módulo de dominio 100 % puro (cero imports de Three.js, React o DOM), probado unitariamente.
   - Define `ALPHA_ZONE_IDS`, `WORLD_ZONE_MANIFEST` (conexiones simétricas entre zonas, `requiredSlots`, puntos seguros `spawnPoints` con `safePointId`, presets de cámara y presupuestos de recursos), `resolveZoneSpawnPoint`, `validateWorldManifest` y el evaluador determinista `evaluateZoneTransitionLeak`.
2. **Gestor central de escenas (`src/engine/sceneManager.ts`):**
   - Mantiene un único `ManagedWebGLContext` (`WebGLRenderer`, `RoomEnvironment` PMREM, `SkyDome` e iluminación de 3 puntos) persistente mientras el jugador permanece en el mundo 3D.
   - Carga cada zona mediante `import()` dinámico en chunks independientes (`aldeaBrisaCasaZone`, `aldeaBrisaPlazaZone`, `senderoCristalesZone`), conservando **0 KB** de Three.js en la entrada fría (`index.html`).
   - Protege transiciones concurrentes mediante un `transitionToken` monotónico: si una carga es reemplazada o desmontada antes de resolverse, la zona obsoleta se libera de inmediato sin montarse.
   - Ejecuta una secuencia determinista de descarga antes de montar la nueva zona:
     `zone.dispose()` → `scene.remove(zone.root)` → `disposeObject3DTree(zone.root)` → `assetManager.disposeScope(scopeId)` → `renderer.renderLists.dispose()`.
   - Preserva materiales compartidos marcados con `sharedResource: true` entre cambios de zona y los libera íntegramente en `assetManager.disposeAll()` al salir del mundo 3D.
3. **Interfaz común de zona (`src/engine/zones/types.ts`):**
   - Cada zona expone `groundHeightAt(x, z)`, `update(dt, elapsed, reducedMotion)`, `applyPalette(theme)`, `applyQuality(quality)`, `getInstanceCount()` y `dispose()`, preparando directamente la Etapa **E16 (Movimiento e interacción)**.
4. **Verificación automatizada de fugas (`runLeakStressTest()`):**
   - Ejecuta un ciclo reproducible de 5 transiciones consecutivas entre las 3 zonas volviendo a la zona base, comparando `renderer.info.memory.geometries`, `renderer.info.memory.textures` y `assetManager.getScopeStats().activeScopeCount` con tolerancia `0` de fuga persistente.

## Consecuencias

- **Positivas:**
  - Cambio repetido entre las 3 zonas Alpha validado en Chromium con **ΔGeo = 0**, **ΔTex = 0**, **1 scope activo** y **0 errores de consola** tras 5 transiciones consecutivas.
  - Entrada fría mantenida en `240,9 KB` gzip (`11,76 %` del presupuesto de `2 MB`); cada zona 3D se descarga bajo demanda en `1,6–2,3 KB` gzip.
  - Contratos `groundHeightAt(x, z)` y `spawnPoints` listos para recibir el avatar jugable y las colisiones de E16 sin refactorizar el ciclo de vida del motor.
- **Compromisos y riesgos:**
  - En renderizadores por software (SwiftShader/CPU) el render mantiene `fenceSync` y sombras desactivadas para estabilidad; las métricas finales de 60 FPS deben validarse en GPU física.
  - Cuando E18/E19 añadan NPCs, compañeros sintéticos y disparadores de portal, sus mallas deberán registrarse estrictamente en el `scopeId` de la zona activa para preservar la garantía `ΔGeo = 0`.

## Criterio de revisión

Revisar al integrar movimiento/colisiones en **E16** y portales jugables entre Casa, Plaza y Sendero en **E18**.
