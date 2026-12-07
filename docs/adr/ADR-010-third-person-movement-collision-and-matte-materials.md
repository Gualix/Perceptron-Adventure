# ADR-010 — Controlador de Mito en 3.ª persona, colisiones puras, triggers interactivos y rigor mate Minimal Soft Neumorphism (Etapa E16)

- **Estado**: Aceptada (implementada y verificada en local)
- **Fecha**: 2026-12-06
- **Etapa del roadmap**: E16 — Movimiento e interacción (`PLAN_MAESTRO_PERCEPTRON.md` §10)
- **Relacionada con**: `ADR-008`, `ADR-009`

## Contexto

Con el ciclo de vida de zonas y recursos GPU consolidado en `E15`, el paso `E16` exige introducir al protagonista jugable (Mito) con movimiento fluido en tercera persona, cámara estable sin atravesar el suelo ni vibrar, colisiones deterministas contra obstáculos y bordes de plataforma, y disparadores interactivos (portales reales entre las tres zonas Alfa y puntos de inspección narrativa).

En paralelo, se estableció el requisito visual de purgar todo brillo especular, resplandor emisivo (`emissive`), halo radial o barniz `clearcoat` tanto en el lienzo de fondo `ProceduralArchipelagoCanvas` como en todos los materiales procedurales 3D de Three.js, alineando el 100 % de la escena con la paleta mate Minimal Soft Neumorphism de `src/index.css`.

## Decisión

1. **Reglas puras de colisión, locomoción y triggers (`src/core/worldCollision.ts`)**:
   - Se modelan regiones transitables (`box` y `circle`), obstáculos sólidos (`circle` y `box`) y triggers (`portal` e `inspect`) para las tres zonas Alfa (`aldea_brisa_casa`, `aldea_brisa_plaza`, `sendero_cristales`) sin ninguna dependencia de Three.js, React ni el DOM.
   - `resolveZoneCollision()` ejecuta dos pasadas de relajación para ofrecer deslizamiento suave en esquinas sin vibración y acotar estrictamente el puente colgante de `sendero_cristales` (`x ∈ [-1.12, 1.12]`).
   - `stepCharacterMovement()` convierte entrada relativa a la cámara (`WASD`/Flechas + `Shift` para correr) y resuelve giro suavizado exponencial + detección del trigger más cercano.

2. **Controlador de Mito y cámara en 3.ª persona (`src/engine/sceneManager.ts`)**:
   - Se instancia un único rig modular procedural de Mito (`createMitoRig`) sincronizado con `profile.appearance`, persistente durante toda la sesión del visor 3D (y liberado únicamente en `dispose()`), garantizando `ΔGeo = 0` y `ΔTex = 0` al cambiar de zona.
   - Se ofrece alternancia entre modo `follow` (3.ª persona por defecto con amortiguación exponencial `THREE.MathUtils.damp`, límite de altura `>= groundHeightAt + 1.65` anti-clipping y giro suave por arrastre o teclas `Q`/`R`, acotado en interiores de `aldea_brisa_casa`) y modo `orbit` libre.
   - Cada zona genera marcadores diegéticos mate (anillos dorados antiguos `#d4b262` para portales y anillos turquesa `#4ab5aa` para inspección) registrados dentro del `scopeId` activo para su limpieza determinista.

3. **Auditoría estricta mate Minimal Soft Neumorphism**:
   - Se eliminaron halos radiales en `ProceduralArchipelagoCanvas`, luces `PointLight` decorativas, `MeshPhysicalMaterial`/`clearcoat` y propiedades `emissive` en zonas, props y accesorios de Mito; se bajó `scene.environmentIntensity` a `0.14` en `sceneManager.ts` y `mitoStudioScene.ts`.
   - Se añadió una prueba automática de regresión en `src/engine/sceneLifecycle.test.ts` que recorre los tres mapas en las tres paletas y el rig de Mito asegurando cero luces emisivas, cero `MeshPhysicalMaterial`, `roughness >= 0.65` y `metalness <= 0.15`.

4. **HUD contextual y 5 idiomas**:
   - Se conectaron avisos contextuales de interacción (`[E]` / botón táctil), diálogos modales mate de inspección narrativa y selector de modo de cámara en `BabylonTechTestScreen.tsx` con claves al 100 % en `es`, `en`, `pt-BR`, `ja` y `hi`.

5. **Guardado y reanudación desde punto seguro (`src/core/saves.ts`, `App.tsx`, `ContinueScreen.tsx`)**:
   - Se amplió `DemoSavePayload` con `zoneId` y `safePointId` junto con el resolvedor puro `resolveWorldResumePoint()` (con respaldo determinista para ranuras heredadas v1/v2) y el mapeo de sincronización `toServerSavePayload()` / `applyServerSaveToSlot()`.
   - Desde la barra táctil del mundo 3D (`Guardar punto seguro`), Mito guarda la zona y punto seguro activos en la ranura activa de IndexedDB (incrementando `revision`), y `ContinueScreen` / `NewAdventureScreen` reanudan el visor 3D exactamente en esa zona y punto seguro (`initialZoneId` + `initialSpawnPointId`).

## Consecuencias y riesgos

- **Positivas**: Movimiento jugable real y comprobable en las 3 zonas conectadas mediante portales reales, guardado y reanudación desde punto seguro extremo a extremo, cero fugas GPU verificables y cohesión estética total entre UI neumórfica mate y mundo 3D Low Poly.
- **Limitaciones conocidas**: Las mediciones de FPS/p95 en navegador headless se ejecutan sobre SwiftShader CPU; la validación de fluidez a 60 FPS en GPU física queda pendiente para pruebas en hardware dedicado.
