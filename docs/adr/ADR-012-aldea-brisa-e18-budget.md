# ADR-012 — Etapa E18: Aldea Brisa, orientación diegética/HUD y presupuesto 3D revisado

- **Estado:** Aprobado (verificado en local y Chromium; medición FPS/p95 en GPU física pendiente)
- **Fecha:** 2026-12-07
- **Etapa:** E18 — Aldea Brisa (`PLAN_MAESTRO_PERCEPTRON.md` §10, Hito P3 Alpha)
- **Puerta de aceptación:** Recorrido inicial completo (Casa de Mito, Plaza y parque, Molino de las Colinas del Viento, Elara, taller artesanal y Sendero de los Cristales) probado y dentro del presupuesto revisado (`< 150` draw calls en calidad Media, `< 2 MB` entrada fría gzip, `0` fugas WebGL).

## Contexto

Con las etapas E15–E17 quedaron operativos el gestor de zonas con scopes WebGL, la locomoción en 3.ª persona de Mito, los portales e inspecciones, el motor narrativo declarativo y los NPCs Alma y Elara. Para cerrar E18 y entregar una Aldea Brisa cohesiva, habitable y fácil de recorrer en la primera sesión sin romper el presupuesto de rendimiento ni las fronteras arquitectónicas, debíamos resolver tres frentes:

1. **Enriquecimiento del entorno 3D Low Poly** en las tres zonas iniciales (detalles del taller interior en Casa de Mito; parque, 5 bancas, 6 jardineras octogonales, 6 farolas mate, cerca y sacos del Molino, banco de taller artesanal y 4 postes señalizadores en Plaza; 2 postes señalizadores, 4 faroles de acantilado y 6 hitos de piedra en Sendero).
2. **Orientación y navegación sin acoplar UI al motor 3D**: una brújula y minimapa compacto en HUD con enrutamiento de objetivos tanto en la misma zona como entre zonas conectadas, complementado por señalización física 3D en el mundo.
3. **Presupuesto estricto `< 150` draw calls** en todas las vistas (3.ª persona y cámara libre panorámica) manteniendo el acabado mate estricto *Minimal Soft Neumorphism* (cero `emissive`, cero `PointLight` decorativa, cero `clearcoat`).

## Decisión

### 1. Proyección pura de minimapa, brújula y enrutamiento (`src/core/worldMinimap.ts`)
- Toda la lógica de brújula (`computeCompassHeading`, `bearingDegreesToCardinal`, `computeWorldBearingDegrees`), búsqueda de siguiente salto entre zonas por BFS sobre `WORLD_ZONE_MANIFEST` (`resolveNextZoneHop`) y proyección normalizada a coordenadas SVG `[0..100]` (`buildWorldMinimapSnapshot`) vive en `src/core/` sin dependencias de React ni Three.js.
- Cuando el objetivo activo de la misión rastreada está en otra zona, el minimapa resuelve automáticamente el portal intermedio óptimo y muestra distancia, rumbo cardinal y etiqueta localizada (`Vía <portal>`).

### 2. Agrupación por material e instanciado GPU en props y marcadores
- **Casa de Mito (`src/engine/zones/aldeaBrisaCasaZone.ts`):** los nuevos props del taller artesanal (repisa, mochila plegada, maceta de hierbas, pergamino, diario, brújula de latón, tapiz mural y jardineras exteriores) se fusionan en los cubos estáticos ya existentes (**+0 draw calls**).
- **Plaza Aldea Brisa (`src/engine/zones/aldeaBrisaPlazaZone.ts`):** los props de parque, bancas, 4 postes señalizadores 3D, 6 farolas mate, 6 jardineras, cerca/sacos del Molino, taller artesanal y mampostería estática del hito del islote oriental se fusionan en 6 mallas compartidas por material más 1 `InstancedMesh` de `18` losas de paso (`E18ParkSteppingPavers`).
- **Sendero de los Cristales (`src/engine/zones/senderoCristalesZone.ts`):** los 2 postes señalizadores y 4 faroles de acantilado se fusionan por material junto a 1 `InstancedMesh` de `6` hitos de piedra (`SenderoTrailCairnInstances`), estrictamente fuera del corredor del puente colgante (`|x| >= 3.4`).
- **Marcadores diegéticos (`src/engine/sceneManager.ts`):** `buildZoneTriggerMarkers` fusiona los aros/postes/remates estáticos por material dentro del scope de cada zona (conservando animados únicamente los diamantes flotantes de inspección), reduciendo ~10 draw calls en Plaza para mantener holgura incluso en cámara libre panorámica.

### 3. Colisiones, mirador del Molino y HUD compacto en 5 idiomas
- `src/core/worldCollision.ts` incorpora colisionadores sólidos para bancas, postes señalizadores, jardineras y banco de taller, además del disparador de inspección `inspect_windmill_terrace` en la terraza del Molino de las Colinas del Viento.
- `src/components/world/WorldMinimapHud.tsx` presenta la brújula cardinal y el minimapa SVG plegable (atajo `M`, oculto automáticamente ante diálogos/Diario) con estilo mate *Minimal Soft Neumorphism* sin `backdrop-filter`, con paridad 100 % en `es`, `en`, `pt-BR`, `ja` y `hi`.

## Evidencia medida (real)

| Indicador | Resultado medido | Presupuesto / Objetivo |
|---|---|---|
| Casa de Mito (Chromium 3.ª persona) | `103 DC` · `5.798` tris · `103G / 2T` | `< 150 DC` |
| Plaza Aldea Brisa (Chromium 3.ª persona / panorámica libre) | `139–142 DC` · `13.248` tris · `139–142G / 2T` | `< 150 DC` |
| Sendero de los Cristales (Chromium 3.ª persona) | `93 DC` · `4.728` tris · `93G / 2T` | `< 150 DC` |
| Prueba de fugas (5 cambios consecutivos de zona) | `ΔGeo 0` · `ΔTex 0` · `Scopes 1` | `0` fugas |
| Errores de consola / página en recorrido Chromium | `0` errores | `0` |
| Entrada fría gzip (`verify:budget`) | `285,9 KB` (`13,96 %`) | `< 2048 KB` |
| Chunks 3D diferidos gzip (`Three.js` + zonas) | `181,5 KB` (`1,77 %`), `0 KB` en entrada fría | Diferido 100 % |
| Pruebas automatizadas (`npm run test` + `test:api`) | `81/81` (`60` frontend/motor + `21` API) | 100 % en verde |

## Limitaciones y pruebas no ejecutadas

- **NO EJECUTADO aún:** medición de FPS sostenido y latencia p95 en GPU física (las verificaciones de Chromium se ejecutaron con rasterizador WebGL SwiftShader headless), despliegue en Docker Compose / PostgreSQL 16 externo y ejecución remota de GitHub Actions.
