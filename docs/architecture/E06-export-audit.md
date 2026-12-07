# E06 — Informe de Exportación, Auditoría y Traspaso P0 → P1

- **Etapa:** E06 — Exportación y auditoría (`PLAN_MAESTRO_PERCEPTRON.md` §10 y §13)
- **Versión auditada:** `0.6.0-e06`
- **Fecha:** 2026-12-05
- **Objetivo de puerta:** Código fuente limpio, dependencias y licencias auditadas, interfaces de adaptadores preparadas y ejecución local reproducible sin entorno de Google ni secretos.

---

## 1. Auditoría de dependencias y licencias

### Paquetes heredados retirados de `package.json`
Los siguientes paquetes de la plantilla inicial nunca se importaban desde `src/` y han sido eliminados:
- `@google/genai` (eliminación de acoplamiento a SDK de Google AI)
- `express` y `@types/express` (el backend futuro E09 usará Fastify según §4)
- `dotenv` (no hay servidor ni secretos en frontend)
- `motion` (las animaciones de portada usan CSS puro con soporte nativo `prefers-reduced-motion`)
- `autoprefixer` (Tailwind CSS v4 gestiona prefijos con `@tailwindcss/vite`)
- `esbuild` (no se invoca directamente desde la app)

### Manifiesto limpio vigente (`12` dependencias directas)

| Paquete | Tipo | Licencia verificada | Uso real |
|---|---|---|---|
| `react` | runtime | MIT | UI declarativa de menús y pantallas |
| `react-dom` | runtime | MIT | Montaje en navegador |
| `lucide-react` | runtime | ISC | Iconografía vectorial ligera |
| `vite` | dev | MIT | Servidor local y bundle de producción |
| `@vitejs/plugin-react` | dev | MIT | Soporte JSX/React en Vite |
| `@tailwindcss/vite` | dev | MIT | Compilación de estilos Tailwind v4 |
| `tailwindcss` | dev | MIT | Utilidades CSS |
| `typescript` | dev | Apache-2.0 | Verificación estricta (`tsc --noEmit`) |
| `tsx` | dev | MIT | Ejecución de pruebas `node:test` y script `audit:e06` |
| `@types/node` | dev | MIT | Tipos Node para `vite.config.ts`, pruebas y auditoría |
| `@types/react` | dev | MIT | Tipos React |
| `@types/react-dom` | dev | MIT | Tipos React DOM |

- **Licencias copyleft o desconocidas:** `0` (100 % MIT / ISC / Apache-2.0).
- **Dependencias de Google / Gemini / Firebase / Cloud Run en runtime:** `0`.
- **Claves API o secretos exigidos para compilar/ejecutar:** `0` (`.env.example` solo documenta `VITE_DEFAULT_LOCALE=es`).

---

## 2. Catálogo completo de pantallas (Prototipo P0)

| Pantalla (`ScreenId`) | Archivo | Estado | Observaciones |
|---|---|---|---|
| `splash` | `src/screens/SplashScreen.tsx` | Funcional (P0) | Portada ligera, idioma, teclado (`Enter`/`Espacio`), soporta `?autostart=1` |
| `menu` | `src/screens/MainMenuScreen.tsx` | Funcional (P0) | Navegación principal + accesos secundarios a maquetas demo |
| `new-adventure` | `src/screens/NewAdventureScreen.tsx` | Funcional (P0) | Resumen de perfil, accesos a intro, creador y ranuras; módulos futuros marcados |
| `intro` | `src/screens/IntroScreen.tsx` | Funcional (P0) | 5 escenas SVG/CSS omitibles y repetibles |
| `character-creator` | `src/screens/CharacterCreatorScreen.tsx` | Funcional (P0) | Validación Unicode `2–20`, 7 categorías cosméticas, preview 2D sustituible |
| `continue` | `src/screens/ContinueScreen.tsx` | Demo local (E05) | 3 ranuras editables en IndexedDB + fallback `localStorage`/memoria |
| `account-mock` | `src/screens/AccountMockScreen.tsx` | Maqueta DEMO | Sin `<input type="password">`, sin sesiones reales, delega a `AuthService` |
| `admin-mock` | `src/screens/AdminMockScreen.tsx` | Maqueta DEMO | Lienzo SaaS independiente, datos 100 % sintéticos, filtros, 7 Primarios, CSV |
| `settings` | `src/screens/SettingsScreen.tsx` | Funcional (P0) | Idioma, movimiento reducido, alto contraste, escala, paleta, volúmenes |
| `credits` | `src/screens/CreditsScreen.tsx` | Funcional (P0) | Canon, autoría y estado de prototipo |

---

## 3. Registro de módulos simulados e interfaces de sustitución (§13)

| Interfaz | Archivo | Implementación P0/E06 | Reemplazo previsto |
|---|---|---|---|
| `SaveRepository` | `src/adapters/saveRepository.ts` | `demoSaveRepository` (IndexedDB + fallback) | **E11:** IndexedDB + API Fastify/PostgreSQL con control de revisión y conflictos |
| `AuthService` | `src/adapters/authService.ts` | `demoAuthService` (solo previsualización, sin contraseñas) | **E10:** Biblioteca mantenida (candidata Better Auth, sujeta a ADR) + cookies HttpOnly/Secure + MFA admin |
| `AnalyticsService` | `src/adapters/analyticsService.ts` | `demoAnalyticsService` (datos sintéticos deterministas + CSV marcado) | **E12–E13:** Ingesta `/api/events/batch` deduplicada y consultas RBAC en servidor |
| `AssetLoader` | `src/adapters/assetLoader.ts` | `prototypeAssetLoader` (fuentes `ja`/`hi` bajo demanda, sin 3D) | **E08 / E15:** Carga diferida de Babylon.js, manifest versionado, GLB/KTX2 y limpieza de recursos |

---

## 4. Procedimiento de baseline Git e importación local (`pnpm`)

Al exportar este código al repositorio Git privado del equipo de ingeniería:

1. **Archivos específicos del contenedor de prototipado a excluir en el repositorio privado de producción:**
   - `.aistudio/` (metadatos internos del entorno generador)
   - `metadata.json` (solo usado por el visor de AI Studio; no lo importa ningún archivo de `src/`)
   - `public/assets/aistudio/` (mover los documentos originales a `docs/canon/` y `docs/art/` según §17, evitando publicarlos como estáticos servidos por Vite)
2. **Crear el baseline inicial en Git:**
   ```bash
   git init -b main
   git add .
   git commit -m "chore(E06): import P0 prototype baseline"
   git tag prototype-import
   ```
3. **Migrar definitivamente al lockfile `pnpm` (conforme a `ADR-001`):**
   ```bash
   corepack enable
   pnpm install
   rm -f bun.lock
   pnpm run audit:e06
   pnpm run typecheck
   pnpm run test
   pnpm run build
   git checkout -b feat/E07-ci-monorepo
   ```
4. **Criterio de exclusividad de fuente de verdad (§13):** Una vez importado en Git privado y validado el build local, el repositorio Git es la única fuente oficial; no mantener dos ramas divergentes.

---

## 5. Seguridad estática y privacidad verificadas en E06

- `0` campos de contraseña en el prototipo (`AccountMockScreen` solo valida un alias de muestra).
- `0` usos de `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval` o `new Function`.
- `0` claves o tokens embebidos en el código fuente o en `.env.example`.
- `0` peticiones a APIs de IA o telemetría de terceros en ejecución.
- Comprobación automatizada reproducible mediante `npm run audit:e06` (`scripts/audit-export.ts` + `src/core/auditRules.ts`).
- Nota sobre tipografías: `index.html` y `src/adapters/fontLoader.ts` cargan provisionalmente `Cinzel`, `Outfit` y (bajo demanda) `Noto Sans JP`/`Devanagari` desde Google Fonts; conforme a `ADR-001`, se sustituirán por archivos `.woff2` locales autoalojados en Linode antes de staging (**E14**).

---

## 6. Decisiones abiertas heredadas para P1/P2 (§16)

- Variante definitiva de portugués (`pt-BR` vigente en prototipo), dominio final de staging/producción y presupuesto de servidor Linode.
- Dispositivos de referencia (2–3 máquinas reales) para el benchmark obligatorio de **E08 (Babylon.js)**.
- ADR de biblioteca de autenticación (evaluar Better Auth vs. alternativas), proveedor de correo transaccional y política de retención/privacidad para menores antes de **E10–E12**.
- Revisión humana nativa de traducciones (`en`, `pt-BR`, `ja`, `hi`) antes de beta.
