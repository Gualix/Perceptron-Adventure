# PERCEPTRON — Reglas permanentes de desarrollo

Antes de editar, leer `docs/` y `PLAN_MAESTRO_PERCEPTRON.md` junto con las fuentes de canon y arte del repositorio. Identificar el ID de la etapa actual, dependencias, archivos afectados y criterios de aceptación. No iniciar la siguiente etapa sin aprobación.

## Arquitectura y producto
- RPG web 3D individual; TypeScript estricto, React, Vite, Babylon.js, WebGL 2, i18next. Backend previsto: Fastify, PostgreSQL y autenticación mantenida, sujeto a ADR.
- Arte Low Poly de alto detalle; carga por zonas, GLB optimizado, instancias, materiales compartidos, LOD y eliminación de recursos. Medir antes de ampliar.
- Separar reglas puras, contenido, presentación, aplicación y adaptadores. No acoplar lógica de dominio al motor ni a React.
- Cinco idiomas `es`, `en`, `pt-BR`, `ja`, `hi`; textos por claves, nombres Unicode, fuentes apropiadas. No codificar textos de usuario directamente.
- Siete Primarios únicos, hasta tres activos, 30 niveles, tres formas. No alterar canon sin aprobación. Mantener datos versionados.
- El prototipo puede contener mocks claramente rotulados; nunca considerarlos autenticación real ni recopilar credenciales de terceros.
- No requerir servicios de IA, Gemini, Firebase ni Cloud Run en runtime. Producción en Linode; renderizado en navegador.

## Seguridad y persistencia
- No construir criptografía propia. Usar biblioteca de autenticación revisada; permisos de servidor, sesiones seguras, MFA administrativo.
- Nunca incluir secretos en frontend, commits, prompts o logs. No ejecutar despliegues, facturación, operaciones destructivas o cambios de producción sin aprobación.
- Validar todas las entradas y propiedad de recursos. Guardados con revisión, migraciones, copia válida y resolución de conflictos.
- Telemetría mínima, autorizada, seudónima y deduplicada. Distinguir eventos verificados de reportados. No registrar contraseñas ni datos personales innecesarios.
- Bases de desarrollo, pruebas y producción independientes. Backups externos y restauración probada.

## Flujo de trabajo
1. Inspeccionar y proponer un plan pequeño antes de editar.
2. Añadir pruebas de aceptación y regresión.
3. Implementar sólo el alcance aprobado; evitar duplicación y dependencias innecesarias.
4. Ejecutar lint, typecheck, tests, build y pruebas específicas de la etapa.
5. Documentar resultados reales, archivos modificados, decisiones, riesgos y limitaciones. Si una prueba no se ejecutó, declararlo.
6. Detenerse al completar la etapa y solicitar revisión. No deshabilitar pruebas para obtener resultados verdes.

El repositorio Git y el plan aprobado son la fuente oficial. Conservar el lockfile, instrucciones reproducibles y un historial de decisiones. No reescribir código funcional sin justificación.
