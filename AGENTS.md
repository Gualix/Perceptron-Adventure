# PERCEPTRON — Reglas permanentes de desarrollo

## Carga de contexto (ahorro de tokens)
- Antes de editar, leer SOLO la sección de la etapa actual en `docs/canon/PLAN_MAESTRO_PERCEPTRON.md`.
- Consultar `docs/`, canon o referencias de arte ÚNICAMENTE si la tarea modifica esas áreas.
- No escanear archivos binarios (`.glb`, imágenes) ni carpetas `dist/` o `node_modules/`.
- No iniciar la siguiente etapa sin aprobación.

## Arquitectura y producto
- RPG web 3D individual: TypeScript estricto, React, Vite, Three.js (WebGL 2), i18n tipado en 5 idiomas. Backend: Fastify, PostgreSQL y auth mantenida (sujeto a ADR).
- Arte Low Poly 100 % procedural (0 GLB): carga diferida por zonas, fusión de geometrías, instancias GPU, materiales compartidos, LOD y dispose determinista de recursos. Medir antes de ampliar.
- Estándar de islas y espacios 3D: toda nueva isla o zona debe seguir obligatoriamente el estándar de referencia de Aldea Brisa en `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md` (terreno triangulado con color plano por triángulo, borde sellado, piedras/props nivelados con `groundHeightAt`, portales temáticos, sombras estables `2048`, PBR mate estricto y `< 150` draw calls).
- Separar reglas puras, contenido, presentación, aplicación y adaptadores. No acoplar dominio al motor ni a React.
- 5 idiomas (`es`, `en`, `pt-BR`, `ja`, `hi`) por claves i18n; nombres Unicode; sin textos de usuario hardcodeados.
- Canon: 7 Primarios únicos, máx. 3 activos, 30 niveles, 3 formas. No alterar sin aprobación; versionar datos.
- Mocks claramente rotulados; nunca tratarlos como auth real ni pedir credenciales de terceros.
- Sin servicios de IA, Gemini, Firebase ni Cloud Run en runtime. Producción en Linode; render en navegador.

## Seguridad y persistencia
- Sin criptografía propia; usar librería auditada, permisos en servidor, sesiones seguras y MFA admin.
- Nunca incluir secretos en frontend, commits, prompts o logs. Sin despliegues ni cambios destructivos sin aprobación.
- Validar entradas y propiedad de recursos. Guardados con revisión, migraciones, copia válida y resolución de conflictos.
- Telemetría mínima, autorizada, seudónima y deduplicada; distinguir eventos verificados de reportados.
- Bases dev/test/prod independientes con backups externos y restauración probada.

## Flujo de trabajo
1. Inspeccionar solo archivos relevantes y proponer un plan breve antes de editar.
2. Añadir pruebas de aceptación/regresión e implementar solo el alcance aprobado.
3. Verificar con pruebas focalizadas primero; al cerrar etapa ejecutar:
   `pnpm lint && pnpm typecheck && pnpm test && pnpm build` *(ajusta los nombres a tus scripts reales)*.
4. Responder con un resumen conciso (máx. 6 viñetas): archivos tocados, resultado de pruebas, riesgos o pruebas omitidas.
5. Detenerse al completar la etapa y pedir revisión. No deshabilitar tests para forzar verde ni reescribir código funcional sin justificación.