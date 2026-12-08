# PERCEPTRON — Estándar de Referencia para Islas y Espacios 3D

Este documento codifica la arquitectura visual, geométrica y técnica lograda en **Aldea Brisa (`aldea_brisa_plaza`)** como **estándar obligatorio de referencia** para todas las islas, zonas y espacios 3D que se construyan o mejoren en PERCEPTRON (*Sendero de Cristales*, *Plaza de la Ciencia* y territorios futuros).

---

## 1. Terreno Low Poly Continuo y Sellado
- **Malla triangulada con color plano por triángulo:** Generar el terreno como una malla continua convertida con `toNonIndexed()` y asignar **un color plano por centroide de triángulo** (evitar interpolación suave de colores por vértice que produce bordes borrosos).
- **Función pura de altura compartida:** Toda zona debe exponer `groundHeightAt(x, z)` determinista y compartida entre la malla 3D, la locomoción de Mito y el anclaje de props/edificios.
- **Borde de isla con volumen y acantilado sellado:**
  - Coser un **labio de pasto/roca grueso** al borde exterior del terreno.
  - Los estratos inferiores del acantilado deben tener relieve rocoso facetado y el estrato superior debe ser abierto (`openEnded: true`) o quedar estrictamente por debajo del lecho más profundo para **nunca atravesar el suelo ni los ríos**.
- **Horizonte escénico:** Incluir un fondo lejano acorde al bioma (lago, cordillera, volcán, mar de nubes o siluetas distantes) agrupado en pocos draw calls y reactivo al cambio de paleta.

## 2. Caminos, Agua y Anclaje al Terreno
- **Caminos sin *Z-fighting*:** Integrar los caminos orgánicos al terreno y superponer **lajas biseladas y guijarros de borde** cuya altura se calcule individualmente con `groundHeightAt(wx, wz)` para asentarse a ras de cualquier pendiente.
- **Agua encajada en cauces tallados:** Tallar el lecho del río/lago por debajo del nivel del terreno y usar una cinta continua o shader translúcido conectado limpiamente a cascadas (nunca cajas sueltas superpuestas).
- **Cero objetos flotantes:** Enterrar ligeramente las bases de edificios (`-0.06` a `-0.10 m`), cimientos de portales (`-0.55 m`), troncos, rocas y postes para que nunca muestren huecos en pendientes.

## 3. Arquitectura, Vegetación y Personajes/Fauna
- **Geometría esculpida/biselada:** Usar `createBeveledBoxGeometry` y constructores modulares compartidos (`src/engine/mitoRigBuilder.ts`, `src/engine/dioramaProps.ts`); evitar bloques crudos sin bisel en elementos protagónicos.
- **Edificios coherentes con su bioma:** Techos reales (a dos aguas o propios de la región), aleros, porches con columnas limpiamente **debajo** del alero (nunca atravesando el tejado), ventanas con marcos/crucetas y detalles vivos (flores, linternas, señalización).
- **Vegetación multiespecie y filtrada:** Variar especies de árboles y copas multicapa con `InstancedMesh`. Filtrar matas de pasto y flores silvestres fuera de caminos y cauces (`!isOnPath`).
- **Personajes, NPCs y fauna:** Compartir el estándar facetado articulado de Mito (`Hips → Torso → Neck → Head` y expresiones faciales vivas en NPCs; fauna esculpida con formas octogonales/biseladas).

## 4. Portales Temáticos Diegéticos
- **Constructor estándar:** Usar `src/engine/themedPortalBuilder.ts` (`buildThemedPortal`) y ampliar sus temas (`ruined_abandoned`, `forest_crystal`, `village_breeze`, etc.) para que **cada transición refleje visualmente su destino y estado**:
  - **Activo:** Arco de sillares biselados, moldura interior, acentos del bioma y vórtice orgánico animado de 2 capas.
  - **Inactivo / futuro:** Ruina vieja y abandonada (bloques caídos, musgo, enredaderas, sin energía).
- **Camino empedrado nivelado:** Pasar siempre `groundHeightAt` al portal para asentar su cimiento profundo (`0.55 m`), sus lajas biseladas y sus guijarros de borde.
- **Sin marcadores genéricos:** Ocultar aros cyan genéricos en `src/engine/sceneManager.ts` para todo trigger que cuente con portal 3D temático propio.

## 5. Iluminación y Sombras Estables
- **Cero temblor (*shadow-map texel swimming*):** Mantener el sol estable por defecto (`mode: 'manual'`), dejando el ciclo solar automático como opción bajo demanda.
- **Parámetros base de sombras:** `shadowMapSize: 2048` en Media/Alta, `shadow.bias = -0.00025`, `shadow.normalBias = 0.048`, `shadow.radius = 2.5` y frustum ajustado (`near = 6, far = 68`).

## 6. Presupuesto y Disciplina de Recursos
- **PBR mate estricto:** `roughness >= 0.74`, `metalness <= 0.12`, `flatShading: true`; prohibido *clearcoat* o *glow* artificial.
- **Presupuesto de draw calls:** Mantener estrictamente **`< 150` draw calls totales** por zona (incluyendo Mito + NPCs + partículas) usando batching por material (`mergeStaticGeometries`) e `InstancedMesh`.
- **Ciclo de vida limpio:** Registrar todos los objetos en `assetManager.trackInScope(scopeId, ...)` y garantizar **0 fugas de geometrías/materiales** al entrar y salir de la zona.

## 7. Checklist Obligatorio al Cerrar una Isla o Espacio
1. `groundHeightAt(x, z)` compartido y cero objetos flotantes (árboles, rocas, lajas, edificios, portales).
2. Borde de isla sellado y sin estratos inferiores atravesando el suelo o cauces.
3. Portales 3D temáticos con `groundHeightAt` y sin aros cyan genéricos encima.
4. Matas de pasto y flores filtradas fuera de caminos y agua.
5. Sombras estables sin temblor ni *shadow acne*.
6. Auditoría PBR mate (`roughness >= 0.74`, `metalness <= 0.12`) y `< 150` draw calls verificados en `sceneLifecycle.test.ts`.
7. Colisiones, spawns, triggers y minimapa sincronizados en `worldCollision.ts`, `worldManifest.ts` y `worldMinimap.ts`.
8. `pnpm run format:check && pnpm run lint && pnpm run test && pnpm run build` en verde.
