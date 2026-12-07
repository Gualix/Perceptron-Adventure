# ADR-008 — Panel Administrativo Real, RBAC de Servidor, MFA Obligatorio y Auditoría

- **Estado:** Aceptado (Etapa E13 — Admin real)
- **Fecha:** 2026-12-06
- **Relacionado con:** `PLAN_MAESTRO_PERCEPTRON.md` §4, §8 y §10; `ADR-004`, `ADR-005`, `ADR-006`, `ADR-007`

## Contexto

La etapa E05 introdujo un panel administrativo de maqueta (`AdminMockScreen`) con datos sintéticos deterministas, y las etapas E09–E12 entregaron la API Fastify + PostgreSQL, autenticación con Argon2id y TOTP MFA, guardado sincronizado y telemetría agregada seudónima. Para cerrar la etapa **E13 — Admin real**, el proyecto requiere una consola administrativa real conectada a PostgreSQL que:

1. Exija autenticación real, autorización estricta en servidor (RBAC) y sesión TOTP MFA verificada en **todas** las rutas `/api/v1/admin/*`.
2. Exponga métricas reales contrastables con base de datos (totales de plataforma, agregados diarios, progreso por territorio y uso de los 7 Primarios), manteniendo la separación estricta entre eventos `server-verified` y `client-reported`.
3. Permita exportación segura (CSV protegido contra inyección de fórmulas y JSON) y soporte/gobierno de cuentas saneado sin exponer contraseñas, correos de recuperación ni secretos MFA.
4. Mantenga un registro inmutable de auditoría (`admin_audit_logs`) para lecturas, exportaciones y mutaciones, y permanezca totalmente desacoplado del motor 3D/diorama.

## Alternativas evaluadas

1. **Panel SaaS externo (p. ej. Retool/Metabase/Firebase Console):** descartado por requisitos del canon (sin dependencias cloud propietarias ni servicios de terceros obligatorios; despliegue propio en Linode).
2. **Validación RBAC solo en interfaz React:** descartada porque ocultar botones no impide acceso directo a endpoints REST.
3. **Endpoints administrativos propios en Fastify (`/api/v1/admin/*`) + cliente ligero desacoplado (`RealAdminPanel`) + modo prototipo preservado:** opción elegida. Reutiliza contratos compartidos (`packages/contracts`), sesiones `HttpOnly`, CSRF en memoria y pruebas de integración reales sobre PostgreSQL embebido (PGlite en dev/test) y PostgreSQL 16 (staging/producción).

## Decisión

1. **Guardia administrativa única en servidor (`apps/api/src/admin/routes.ts`):**
   - Todas las rutas `/api/v1/admin/*` exigen cookie de sesión `HttpOnly` válida (`401 UNAUTHENTICATED`), rol administrativo autorizado (`403 FORBIDDEN`) y TOTP MFA activo y verificado en la sesión actual (`403 MFA_REQUIRED`).
   - Todas las mutaciones (`PATCH`) exigen validación estricta de `Origin`/`Referer` y `X-CSRF-Token` en tiempo constante (`403 ORIGIN_MISMATCH` / `403 CSRF_INVALID`), además de motivo de auditoría (`8–200` caracteres).
   - Rate limit dedicado (`ADMIN_RATE_LIMIT_MAX`, por defecto `60/min`) con respuesta `429 RATE_LIMITED`.

2. **Matriz RBAC de mínimo privilegio (verificada en servidor y reflejada en `src/core/adminAccess.ts`):**

| Rol | `/admin/metrics` | `/admin/metrics/export` | `/admin/accounts` | `PATCH .../status` | `PATCH .../role` | `/admin/content/overview` | `/admin/audit-logs` |
|---|---|---|---|---|---|---|---|
| `player` | Denegado (`403`) | Denegado (`403`) | Denegado (`403`) | Denegado (`403`) | Denegado (`403`) | Denegado (`403`) | Denegado (`403`) |
| `analyst` | Sí | Sí (CSV/JSON) | Denegado (`403`) | Denegado (`403`) | Denegado (`403`) | Denegado (`403`) | Denegado (`403`) |
| `support` | Sí | Denegado (`403`) | Sí (saneado) | Solo cuentas `player` | Denegado (`403`) | Denegado (`403`) | Sí |
| `editor` | Sí | Denegado (`403`) | Denegado (`403`) | Denegado (`403`) | Denegado (`403`) | Sí | Denegado (`403`) |
| `admin` | Sí | Sí (CSV/JSON) | Sí (saneado) | Sí (excepto propia) | Sí (excepto propia) | Sí | Sí |

3. **Privacidad, integridad y auditoría:**
   - Las consultas SQL están 100 % parametrizadas; el buscador de usuarios escapa caracteres especiales `LIKE` (`\`, `%`, `_`).
   - Las respuestas de cuentas excluyen explícitamente `password_hash`, `recovery_email_normalized`, secretos TOTP y códigos de recuperación.
   - Cambiar rol o suspender una cuenta se ejecuta en transacción `FOR UPDATE`, revoca de inmediato todas las `auth_sessions` activas del usuario afectado y escribe atómicamente en `admin_audit_logs`.
   - Ningún administrador puede degradar su propio rol ni suspender su propia cuenta (`400 SELF_ACTION_FORBIDDEN`).
   - La exportación CSV antepone apóstrofe a celdas con prefijos de fórmula (`=`, `+`, `-`, `@`, `\t`, `\r`).
   - Nueva migración idempotente `db/migrations/005_admin_audit_indexes.sql` con índices para consultas ordenadas de auditoría y cuentas.

4. **Interfaz administrativa desacoplada y modo dual:**
   - Cuando `VITE_API_BASE_URL` está configurado, `AdminMockScreen` delega a `RealAdminPanel` (`src/components/admin/RealAdminPanel.tsx` + `src/adapters/adminService.ts`), sin tokens en `localStorage`, respetando Minimal Soft Neumorphism (Light y Dark) y 5 idiomas (`es`, `en`, `pt-BR`, `ja`, `hi`).
   - Cuando `VITE_API_BASE_URL` no está configurado, se preserva intacto el modo prototipo sintético E05 claramente rotulado.
   - ESLint prohíbe importar `three`, `diorama/*` o `engine/*` en `AdminMockScreen.tsx`, `src/components/admin/**` y `src/adapters/adminService.ts`.

## Consecuencias

- **Positivas:** cierre completo de la puerta E13 con verificación automatizada de accesos negativos, exactitud frente a base de datos real, trazabilidad de auditoría y cero impacto en el presupuesto del bundle 3D.
- **Limitaciones honestas:** la validación con Docker Compose, PostgreSQL 16 externo en Linode y pipelines remotos de GitHub Actions queda diferida para E14 (Staging Linode).

## Disparador de revisión

Revisar este ADR en **E14 (Staging Linode)** al habilitar separación física de subdominio administrativo (`admin.*`), políticas CSP/reverse-proxy y rotación de backups externos.
