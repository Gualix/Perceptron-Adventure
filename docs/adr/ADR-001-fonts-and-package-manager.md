# ADR-001: Estrategia ligera de tipografías y gestor de paquetes pnpm

- **Estado:** Aprobado (transición E02 → E04)
- **Fecha:** 2026-12-05

## Contexto
PERCEPTRON debe mantener una carga inicial por debajo de `2 MB` comprimidos en frío (portada y menús sin motor 3D) y evolucionar hacia un monorepo modular (`apps/game`, `apps/admin`, `apps/api`, `packages/*`) alojado en Linode.

## Decisiones aprobadas
1. **Tipografías orientadas a máxima ligereza:**
   - Cargar únicamente los pesos estrictamente necesarios para escritura latina (`Cinzel` 700/800 y `Outfit` 400/600/700) con `display=swap` y respaldo inmediato a fuentes geométricas del sistema.
   - Cargar `Noto Sans JP` (`ja`) y `Noto Sans Devanagari` (`hi`) exclusivamente bajo demanda cuando el usuario selecciona dichos idiomas (`src/adapters/fontLoader.ts`), evitando descargar megabytes de glifos en sesiones latinas.
   - En la migración a producción en Linode (**E06 / E14**), servir subconjuntos `.woff2` estáticos con caché inmutable (`Cache-Control: public, max-age=31536000, immutable`) y compresión Brotli/gzip desde Nginx para minimizar latencia y dependencias externas.
2. **Gestor de paquetes definitivo: `pnpm`:**
   - Adoptado para la estructura modular de workspaces (juego, panel administrativo, API y paquetes compartidos) a partir de la exportación e ingeniería local (**E06 / E07**).
   - Durante el prototipo en el entorno actual se preserva compatibilidad con los scripts estándar de `package.json` y el lockfile vigente hasta generar `pnpm-lock.yaml` en el repositorio definitivo.
3. **Catálogos de idiomas (`es`, `en`, `pt-BR`, `ja`, `hi`):**
   - Aprobados en su estructura actual; toda etapa nueva mantiene paridad exacta de claves y tokens verificada mediante pruebas unitarias.

## Consecuencias
- Transferencia en frío muy reducida para portada, menús, introducción y creador de protagonista.
- Preparación limpia para migrar `src/core` y `src/content` a `packages/core`, `packages/content` y `packages/localization` bajo `pnpm` workspaces.
