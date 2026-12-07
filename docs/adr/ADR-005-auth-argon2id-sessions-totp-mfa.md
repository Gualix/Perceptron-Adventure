# ADR-005: Autenticación real Argon2id, sesiones revocables, CSRF y TOTP MFA (Etapa E10)

- **Estado:** Aprobado (Etapa E10 — Plataforma real)
- **Fecha:** 2026-12-05
- **Referencias:** `PLAN_MAESTRO_PERCEPTRON.md` §8, §9, §10; `AGENTS.md`; `ADR-004`

## Contexto

La etapa **E10 (Cuenta real y MFA)** reemplaza la maqueta de acceso cuando existe un backend configurado, exigiendo:
1. Separación estricta entre cuenta (`users` + `auth_credentials`), perfil (`profiles`) y partidas (`save_games`).
2. Contraseñas largas sin reglas arbitrarias de composición, hasheadas con una biblioteca revisada (**Argon2id**) y sin criptografía propia.
3. Sesiones revocables en servidor entregadas en cookies `HttpOnly`, `SameSite=Lax` y `Secure` (obligatorio en producción), sin guardar contraseñas ni tokens privilegiados en `localStorage`.
4. Protección anti-enumeración, `rate limiting`, validación de `Origin` y token `X-CSRF-Token` en peticiones autenticadas mutadoras.
5. **RBAC del servidor** y **TOTP MFA** obligatorio para cualquier rol administrativo (`analyst`, `support`, `editor`, `admin`), con verificación y recuperación de correo mediante adaptador desacoplado (`MailDeliveryAdapter`) sin inventar proveedores SMTP.
6. Mantener intacto el **modo prototipo** (`VITE_API_BASE_URL` vacío) para que el frontend pueda ejecutarse sin PostgreSQL externo.

## Decisión

1. **Bibliotecas revisadas con licencia MIT (`apps/api` únicamente):**
   - `@node-rs/argon2` (`Argon2id`, `memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`) + verificación contra hash ficticio cuando el usuario no existe (mitigación de enumeración por latencia).
   - `@fastify/cookie` + `@fastify/rate-limit` para cookies `HttpOnly` y limitación de intentos en rutas `/api/v1/auth/*`.
   - `otpauth` (RFC 6238 TOTP de 6 dígitos / 30 s) con protección anti-replay (`last_used_step`) y 8 códigos de respaldo de un solo uso hasheados en SHA-256.
   - ESLint prohíbe importar cualquiera de estas bibliotecas en `src/**` (`0 KB` en el bundle del navegador).

2. **Persistencia segura (`db/migrations/002_auth_sessions_mfa.sql`):**
   - `auth_credentials` almacena únicamente hashes Argon2id y contadores de bloqueo temporal (`locked_until`).
   - `auth_sessions` almacena únicamente el hash SHA-256 del token opaco de sesión, el `csrf_token` ligado a sesión, `mfa_verified_at`, `expires_at` y `revoked_at`.
   - `auth_mfa_totp` cifra el secreto Base32 en reposo con AES-256-GCM (`node:crypto`) usando `AUTH_ENCRYPTION_KEY` (obligatoria y única en `NODE_ENV=production`).
   - `auth_action_tokens` guarda tokens de un solo uso hasheados con expiración de 30 minutos para `password_reset` y `email_verify`; confirmar recuperación revoca **todas** las sesiones activas del usuario.

3. **Aislamiento de cuentas y modo dual en frontend:**
   - Todas las rutas `/api/v1/me*` derivan `userId` exclusivamente de la sesión del servidor; los esquemas Zod `.strict()` rechazan campos inyectados como `role` o `userId`.
   - `GET /api/v1/admin/guard-check` exige rol administrativo y `mfaVerified === true`, devolviendo `403 FORBIDDEN` o `403 MFA_REQUIRED`.
   - `src/adapters/authService.ts` conserva `demoAuthService` en modo prototipo y habilita `createApiAuthService` + `RealAccountPanel` únicamente cuando `VITE_API_BASE_URL` está definida, manteniendo el token CSRF solo en memoria.

## Consecuencias y pendientes

- **Verificado en local (PGlite embebido):** Registro, login anti-enumeración, aislamiento entre cuentas, bloqueo de elevación de rol, CSRF/Origin, cierre/expiración de sesión, recuperación con revocación global, verificación de correo, TOTP MFA obligatorio + anti-replay + código de respaldo y rate limiting `429`.
- **Pendiente de verificación externa (`NO EJECUTADO`):** Pruebas contra PostgreSQL 16 real (Docker/Linode), generación de `pnpm-lock.yaml` con `pnpm`, workflow remoto de GitHub Actions y conexión de proveedor de correo aprobado en **E14 (Linode staging)**.
