# Reporte de Hardening — Etapa E26 (`PERCEPTRON`)

Fecha: `2026-12-09` · Versión: `0.26.0-e26`  
Referencia: `docs/canon/PLAN_MAESTRO_PERCEPTRON.md` §10, §13 y Definition of Done.

---

## 1. Seguridad (Frontend, Nginx y API Fastify)
- **Nginx (`infra/docker/nginx.conf`):** Corregida la anulación de cabeceras heredadas en bloques `location`. Tanto `/` como `/assets/` emiten ahora:
  - `Content-Security-Policy` estricto (`default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'`)
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin` y `Cross-Origin-Resource-Policy: same-origin`.
- **Fastify API (`apps/api/src/app.ts`):** Añadidas `Cross-Origin-Opener-Policy: same-origin` y `Cross-Origin-Resource-Policy: same-origin` junto a `Cache-Control: no-store`, `bodyLimit: 64 KB`, Argon2id, cookies `HttpOnly`, CSRF y TOTP MFA en admin.
- **Pruebas automatizadas:** `apps/api/src/hardening.integration.test.ts` valida cabeceras de seguridad, rechazo de orígenes CORS no autorizados, rechazo de cuerpos `> 64 KB` (`413`) y manejo limpio de JSON malformado (`400` sin stack traces).
- **Auditoría de dependencias (`pnpm run audit:e06`):** `0` hallazgos, cero dependencias de IA/nube en runtime.

## 2. Rendimiento 3D y Resiliencia de Ciclo de Vida
- **Pausa automática al cambiar de pestaña:** `src/engine/sceneManager.ts` escucha `visibilitychange` (con limpieza determinista en `dispose()`) para pausar el loop cuando la pestaña se oculta y reiniciar el reloj al regresar, evitando saltos de `dt`.
- **Pérdida de contexto WebGL y redimensionado:** `webglcontextlost`, `webglcontextrestored` y `resize` activos y liberados en `dispose()`.
- **Estrés de 10 transiciones repetidas de zona (`sceneLifecycle.test.ts`):** Verificado el recorrido secuencial por 10 zonas (artesanales + 7 biomas paramétricos) con `< 150` draw calls en cada salto y `0` scopes fugados.
- **Presupuesto de bundle (`pnpm run verify:budget`):** Entrada fría `< 300 KB` gzip (`< 15 %` del límite de `2 MB`), `0 KB` de `.glb`/`GLTFLoader`, Three.js estrictamente diferido.
- **Estado GPU física:** `PENDIENTE EN GPU FÍSICA` — requiere medición manual de FPS/p95 en 2–3 máquinas reales antes de lanzamiento público (E27).

## 3. Carga (`k6`) contra Staging Autorizado
- **Script reproducible:** `infra/load/k6-staging.js` con perfiles `smoke` (5 VUs) y `ramp` (hasta 50 VUs), umbrales `http_req_failed < 1%` y `p(95) < 300 ms`.
- **Ejecución autorizada (solo staging):**
  ```bash
  TARGET_URL=http://172.235.132.149 k6 run infra/load/k6-staging.js
  TARGET_URL=http://172.235.132.149 PROFILE=ramp k6 run infra/load/k6-staging.js
  ```
- **Estado ejecución en vivo:** `NO EJECUTADO EN LOCAL` (requiere binario `k6` externo y ventana autorizada sobre staging Linode).

## 4. Accesibilidad (`a11y`) y Traducciones (5 idiomas)
- **Modales interactivos (`src/core/hardeningAudit.test.ts`):** Los 9 modales/overlays de mundo declaran `role="dialog"`, `aria-modal="true"`, etiqueta accesible (`aria-label`/`aria-labelledby`), cierre con `Escape` y soporte `reducedMotion`.
- **5 idiomas (`es`, `en`, `pt-BR`, `ja`, `hi`):** Auditoría automatizada con `100 %` de paridad de claves, `0` cadenas vacías, `0` marcadores `TODO`/`FIXME`/`TBD` y paridad exacta de tokens de interpolación `{...}`.
- **Estado auditoría visual manual / `axe` en navegador:** `PENDIENTE REVISIÓN MANUAL` (navegación por teclado + zoom `200 %` en staging previo a beta E27).
