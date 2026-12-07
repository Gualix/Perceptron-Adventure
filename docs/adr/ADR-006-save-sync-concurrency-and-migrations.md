# ADR-006: Guardado real sincronizado, concurrencia optimista y migraciones de snapshots (E11)

- **Estado:** Aceptado (Etapa E11)
- **Fecha:** 2026-12-05
- **Contexto:** `PLAN_MAESTRO_PERCEPTRON.md` §8 (persistencia de partidas, sincronización multidispositivo, integridad y privacidad) y §10 (Puerta E11).

## Decisión

1. **Propiedad estricta en servidor (`owner_id`) e invisibilidad entre cuentas:**
   - Todos los endpoints `/api/v1/saves`, `/api/v1/saves/:id` y `/api/v1/saves/:id/revisions` requieren sesión autenticada (`HttpOnly`) y asignan `owner_id` únicamente a partir del usuario de la sesión.
   - Los contratos Zod (`CreateSaveRequestSchema`, `UpdateSaveRequestSchema`, `SaveGamePayloadSchema`) usan `.strict()` para rechazar tanto `ownerId` inyectado por el cliente como propiedades ajenas al dominio (mallas 3D, buffers del motor).
   - Cualquier acceso cruzado por ID de partida perteneciente a otra cuenta responde `404 SAVE_NOT_FOUND` sin revelar su existencia.

2. **Escrituras atómicas, concurrencia optimista, idempotencia e historial de revisiones:**
   - `createUserSave` y `updateUserSave` se ejecutan dentro de `db.transaction(tx)` con bloqueo `SELECT ... FOR UPDATE` en PostgreSQL (`PoolClient` dedicado en producción).
   - Cada actualización exige `expectedRevision`. Si el servidor está en otra revisión, la API responde `409 SAVE_CONFLICT` adjuntando el `serverSave` completo sin sobrescribir ni perder datos.
   - Cada escritura válida guarda una copia inmutable en `save_revisions` y registra `last_idempotency_key` (`db/migrations/003_save_idempotency.sql`) para que reintentos de red con la misma clave devuelvan la misma revisión de forma idempotente.
   - La eliminación (`DELETE /api/v1/saves/:id`) exige cabecera explícita `X-Confirm-Delete: true` además de cookie de sesión, `Origin` válido y `X-CSRF-Token`.

3. **Migraciones puras de snapshots y modo local-first dual:**
   - `src/core/saveMigrations.ts` define `migrateSaveSnapshot(rawPayload, fromSchemaVersion)` (actualmente `v1 → v2`) de forma pura y determinista, depurando campos de motor 3D, recuperando campos faltantes y rechazando versiones futuras (`UNSUPPORTED_FUTURE_SCHEMA`) para impedir degradación silenciosa.
   - El frontend mantiene IndexedDB como caché local-first con respaldo último válido (`perceptron.e11.lastValidSaveBackup`) y limpieza completa de caché privada al cerrar sesión (`clearPrivateLocalCache()` en `RealAccountPanel`).
   - Cuando `VITE_API_BASE_URL` no está definida, el frontend opera 100 % en modo prototipo sin llamadas de red ni dependencia de PostgreSQL. Cuando está definida, `ContinueScreen` muestra estados visibles (`Solo local`, `Guardando…`, `Local pendiente`, `Sincronizado`, `Conflicto`, `Error de sincronización`) y un banner de resolución explícita entre versión del servidor y versión local.

## Consecuencias

- **Positivas:** Cero dependencias nuevas en `package.json`, cero sobrescritura silenciosa entre dispositivos, historial completo auditable en `save_revisions` y aislamiento verificado en pruebas de integración (`apps/api/src/saves.integration.test.ts`).
- **Pendientes externas:** Validación contra PostgreSQL 16 real en Docker/Linode y ejecución remota de GitHub Actions permanecen pendientes hasta contar con ese entorno.
