# PERCEPTRON — Refinamiento global del sistema visual (Minimal Soft Neumorphism)

## Alcance
Refinamiento visual transversal del sistema de diseño Light y Dark (`src/index.css` y componentes compartidos/pantallas) para transicionar a una estética **Minimal Soft Neumorphism** sobria, mate, legible y de bajo resplandor, sin alterar funcionalidad, persistencia, autenticación, telemetría, traducciones ni canon narrativo.

## Cambios realizados

### 1. Tokens globales y escala centralizada de elevación (`src/index.css`)
- **Escala Elevation 0–3** explícita en variables (`--elevation-0`, `--elevation-1`, `--elevation-2`, `--elevation-2-hover`, `--elevation-3`, `--elevation-inset`, `--elevation-pressed`) y utilidades `.elevation-0` a `.elevation-3` más `.glass-modal`.
  - **Elevation 0**: Superficies planas (`.glass-subcard` dentro de paneles, `.glass-badge` embebidos, cabecera fija del panel admin) sin acumulación de sombras anidadas.
  - **Elevation 1**: Paneles y tarjetas principales (`.glass-panel`, `.glass-panel-gold`, `.glass-panel-solid`).
  - **Elevation 2**: Controles interactivos independientes, controles segmentados activos y CTA principal.
  - **Elevation 3**: Modales y avisos flotantes (`.glass-modal`, alertas de pérdida de contexto WebGL).
- **Superficies mate sólidas**: Eliminados los degradados especulares de paneles, subtarjetas, botones y píldoras; `backdrop-filter` mantenido en cero para máxima nitidez sobre Canvas 2D y WebGL 2.
- **Reducción de resplandores (60 %–80 %+)**:
  - Eliminados por completo los halos blancos exteriores (`-8px -8px 20px rgba(255, 255, 255, 0.86)`) y los bordes blancos brillantes (`rgba(255, 255, 255, 0.85)`) en Modo Light.
  - Eliminado el halo difuso blanco en la tipografía hero (`--hero-shadow`) sobre el cielo procedural claro.
  - Eliminados los brillos azules/neón y el resplandor verde de `.btn-lime-cta` en Modo Dark y Light.
- **Paletas refinadas**:
  - **Modo Light**: Gris azulado claro mate (`#e5edf4`, `#edf2f7`, `#d8e2ec`), bordes pizarra discretos (`#c5d2e0`), textos en azul marino (`#14273e`, `#314965`, `#4e6682`) y acentos dorados envejecidos discretos (`#8a6418`).
  - **Modo Dark**: Azul petróleo, gris carbón y azul marino mate (`#162431`, `#1c2c3b`, `#101b26`), sombras oscuras suaves, textos claros legibles (`#edf3f8`, `#c1d0de`, `#8fa5ba`) y acento dorado cepillado (`#d4b262`).
- **Estados activos y accesibilidad**:
  - Estados activos expresados mediante contraste sólido de color y borde nítido (`.pill-option-active`, `.segmented-item-active`), sin resplandores.
  - Indicadores de foco por teclado (`:focus-visible`) nítidos y de alto contraste (`outline: 2.5px solid var(--focus-ring)` con anillo separador sin desenfoque) en ambos modos y en alto contraste.
  - Deslizadores (`input[type='range'].tactile-range`) con borde de superficie mate en lugar de blanco puro.

### 2. Ajustes en componentes y pantallas
- `src/components/ui/TactileFrame.tsx`: Emblema Red Raíz ajustado a azul marino mate y dorado cepillado discreto; reducida la sombra proyectada intensa en `TitleLockup`.
- `src/components/ui/LanguageSelector.tsx`: Indicador activo refinado a dorado discreto (`--accent-gold`) en lugar de punto verde neón.
- `src/screens/IntroScreen.tsx`: Eliminado el resplandor decorativo `shadow-[0_0_12px_rgba(132,230,46,0.45)]` en la barra de progreso activa.
- `src/screens/SettingsScreen.tsx`, `src/screens/CharacterCreatorScreen.tsx`, `src/screens/BabylonTechTestScreen.tsx`: Sustituidos los bordes `border-white/90` y `border-white/85` de muestras y orbes de paleta por `border-[var(--panel-border-strong)]`; overlays de carga/error/pérdida de contexto migrados a `.glass-modal` / `elevation-3` y `.glass-status-danger`.
- `src/components/avatar/ProtagonistStudio3D.tsx`: Eliminada la sombra anidada pesada (`shadow-[0_14px_34px_...]`) del visor 3D dentro del panel; aviso de pérdida de contexto migrado a `.glass-status-danger elevation-3`.
- `src/screens/AdminMockScreen.tsx`: Cabecera superior plana en `elevation-0` con separador sutil.

## Validación realizada
- **Comparativa visual antes/después en Chromium headless**: Menú principal y Configuración en Light y Dark (`1440×900`), más Nueva aventura, Continuar (guardados), Acceso, foco por teclado (`Tab`) y móvil responsive (`390×844`).
- **Cinco idiomas verificados en vivo**: `es`, `en`, `pt-BR`, `ja`, `hi` sin desbordamiento horizontal (`overflow: false`) ni errores de consola (`0` errores).
- **Regresión y presupuesto**: Ejecutados `npm run format` y `npm run ci` (`audit:e06`, ESLint, Prettier, TypeScript, pruebas unitarias y de integración frontend + API, build de producción y verificación de presupuesto `< 2 MB`).
