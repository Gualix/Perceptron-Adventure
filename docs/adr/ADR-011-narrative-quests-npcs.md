# ADR-011: Motor narrativo declarativo, misiones por datos y NPCs 3D procedurales (E17)

- **Estado:** Aprobado e implementado en local (Etapa E17 — Hito P3 Alpha)
- **Fecha:** 2026-12-07
- **Relacionado con:** `PLAN_MAESTRO_PERCEPTRON.md` §10–§11, `ADR-006` (guardado v2 y `storyFlags`), `ADR-009` (ciclo de vida por scopes), `ADR-010` (movimiento, colisiones y materiales mate)

## Contexto
La etapa **E17 (Narrativa y misiones)** requiere diálogos ramificados, diario de misiones, objetivos activos en HUD, banderas de progreso persistentes en guardado y personajes no jugables (NPCs) con presencia física en Aldea Brisa, cumpliendo la puerta de aceptación:

> *Agregar una misión nueva por datos actualiza objetivos, diario, banderas e indicadores de NPC sin modificar código del motor 3D ni de React.*

## Decisiones

1. **Motor narrativo puro en `src/core/narrativeEngine.ts`:**
   - Sin dependencias de React, DOM ni Three.js.
   - Evalúa condiciones sobre `StoryFlagMap`, gestiona árboles de diálogo condicionales/ramificados (`selectNpcDialogueTree`, `startDialogueSession`, `advanceDialogueSession`), despacha eventos de mundo (`inspect`, `talk_npc`, `dialogue_flag`, `visit_zone`) de forma idempotente en punto fijo y calcula el estado de indicadores de NPC (`quest_objective`, `quest_available`, `dialogue`, `none`).
   - Incluye `validateNarrativeCatalog` para detectar claves rotas, saltos inválidos o duplicados en tiempo de prueba.

2. **Catálogo declarativo versionado (`src/content/narrativeCatalog.ts`):**
   - Versión `0.17.0-e17` con dos NPCs canónicos (`npc_alma` en `aldea_brisa_casa` y `npc_elara` en `aldea_brisa_plaza`), 8 árboles de diálogo condicionales y 2 misiones declarativas (`quest_aldea_signal` principal y `quest_wind_survey` secundaria), con cobertura completa e interpolación `{{playerName}}` en los 5 idiomas (`es`, `en`, `pt-BR`, `ja`, `hi`).
   - `src/core/worldCollision.ts` fusiona automáticamente los colisionadores circulares y triggers `kind: 'npc'` a partir del catálogo declarativo.

3. **NPCs 3D Low Poly procedurales y presupuesto de draw calls (`src/engine/npcRigBuilder.ts`):**
   - Alma y Elara se construyen proceduralmente con materiales PBR mate estrictos (`roughness >= 0.80`, `metalness <= 0.12`, cero `emissive`/`clearcoat`), agrupación por material (`batchGroupMeshesByMaterial`), giro suave hacia Mito e indicador diegético mate reactivo sobre la cabeza.
   - Cada NPC se registra en el scope activo de `WorldSceneManager` y se libera determinísticamente al cambiar de zona (`ΔGeo 0 · ΔTex 0 · Scopes 1`), manteniendo las zonas por debajo de `150` draw calls.

4. **Persistencia sin ruptura de esquema (`src/core/saves.ts`):**
   - Se reutiliza el campo `storyFlags` ya existente en el esquema de guardado v2 (`src/core/saveMigrations.ts` y `packages/contracts`) y se almacena `trackedQuestId` en la ranura local, preservando compatibilidad hacia atrás con guardados v1/v2.

5. **Interfaz Minimal Soft Neumorphism (`src/components/world/NarrativeHudOverlay.tsx`):**
   - Rastreador compacto de objetivo en HUD, modal de diálogo ramificado (teclas `1–3`, `Enter`, `Esc`) y modal de Diario de misiones (tecla `J` o botón en dock/HUD) con pestañas `Activas` / `Completadas`, checklist de objetivos y fijado en HUD, pausando la locomoción 3D mientras cualquier modal está abierto y sin usar `backdrop-filter` sobre el canvas WebGL.

## Consecuencias y riesgos
- **Beneficio:** Cualquier nueva misión de E18–E19 (p. ej., encuentro con Nimbo y Eco) se incorpora extendiendo el catálogo declarativo y los diccionarios i18n sin tocar `WorldSceneManager` ni la UI.
- **Limitación conocida:** La medición de FPS/p95 en GPU física real sigue pendiente fuera del entorno WebGL por software.
