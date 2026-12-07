# PERCEPTRON
## Crónica de los Siete Dominios — Plan maestro de producción y desarrollo web

Versión del plan: 1.0 (propuesta para aprobación) · 5 de diciembre de 2026

Documento de referencia para el equipo de desarrollo. No representa código implementado ni pruebas ejecutadas. Las fuentes narrativas son `PerceptronAdventure.pdf` y el documento de dirección artística Low Poly de alto detalle proporcionado por el creador. Los requisitos aprobados prevalecen sobre ejemplos ilustrativos de UI. Las decisiones técnicas y presupuestos de rendimiento de este plan son propuestas verificables.

## 1. Visión y alcance

Perceptron es un RPG 3D para navegador, individual, de aventura, exploración, estrategia por turnos y gestión de compañeros sintéticos. El protagonista canónico es Mito, de 18 años, originario de Aldea Brisa; el jugador puede asignarle un nombre y apariencia propios. El archipiélago se fragmentó hace treinta años durante la Tormenta de Ruido. La aventura recupera las conexiones entre comunidades, reúne los siete Agentes Primarios y revela el destino de Darío. NEXO y Aster representan un conflicto de coordinación y responsabilidad, no una lucha contra una IA intrínsecamente malvada.

Requisitos del producto:
- Navegador, sin instalación del juego; escritorio como primer objetivo, controles táctiles y móviles incorporados progresivamente.
- Arte Low Poly de alto detalle para personajes, escenarios, agentes, objetos y efectos; interfaz orgánica, angular y legible.
- Cinco idiomas desde el primer prototipo: español (`es`), inglés (`en`), portugués (`pt-BR`, variante propuesta), japonés (`ja`) e hindi (`hi`).
- Pantalla de presentación, premisa narrativa, selección de idioma, menú, registro y acceso con usuario y contraseña, recuperación de cuenta, personalización del protagonista y continuación de partida.
- Guardado local recuperable y remoto asociado a la cuenta. Panel de administración independiente, con estadísticas de juego sincronizadas y autorizadas.
- Alojamiento de producción del juego, API, base de datos y recursos en Linode; renderizado en el dispositivo del jugador.
- Siete Primarios únicos, máximo tres activos simultáneamente, 30 niveles por Agente, tres formas: Núcleo, Especialista y Maestro; otros agentes pueden habitar el Workshop sin integrar el equipo de Mito.
- Cinco territorios, 26 localizaciones principales, 42 capítulos adaptados a misiones. Los encuentros se orientan a sincronizar, resolver problemas y cooperar; no introducir atributos ni armas de un RPG genérico sin aprobación narrativa.
- Entrenamiento en el Workshop mediante actividades y tiempo de juego; sin esperas obligatorias de horas reales ni pérdida permanente de compañeros al fallar.
- El origen de los Agentes y el destino de Aster permanecen parcialmente abiertos. No crear un octavo Primario.

Fuera del alcance inicial: multijugador en tiempo real, PvP en línea, chat social, VR, compras, anuncios, modelos generativos en ejecución, voz para todos los diálogos, mundo abierto continuo y desarrollo simultáneo de las 26 localizaciones. Ninguno es requisito para la primera versión.

## 2. Estrategia de ahorro y herramientas

Separar tres entornos de trabajo: (A) prototipo visual y funcional con datos ficticios, (B) ingeniería local y pruebas, (C) despliegue y operación en Linode. El repositorio privado será la fuente de verdad; no habrá dos versiones divergentes mantenidas simultáneamente.

El flujo solicitado por el creador contempla Google AI Studio para prototipos y Antigravity IDE para continuar. Ambos servicios están restringidos a mayores de 18 años según sus condiciones vigentes consultadas el 05-12-2026. Su uso corresponde únicamente a colaboradores elegibles que operen sus propias cuentas. El plan completo también se puede ejecutar en VS Code u otro editor local compatible, con Node.js, Git, React y Babylon.js, sin necesidad de usar esas herramientas de IA. No compartir credenciales ni eludir restricciones de edad.

Un colaborador elegible puede producir el prototipo en AI Studio Build, exportar el código fuente como ZIP o a un repositorio GitHub privado y entregarlo al equipo de ingeniería. No se necesita publicar el prototipo ni contratar alojamiento de Google para validarlo. El código exportado debe revisarse: no asumir que incluye dependencias completas, pruebas, licencias o autenticación segura. En Antigravity, AGENTS.md es una ubicación documentada de reglas de proyecto; también se puede leer manualmente desde cualquier editor. Se conservará el archivo en la raíz.

Ahorro real: utilizar componentes reutilizables, recursos procedurales simples y modelos provisionales; generar solamente las pantallas necesarias, no solicitar toda la campaña en una sesión; revisar diffs pequeños; congelar versiones en Git. No usar API Gemini, Firebase, Cloud Run ni otros servicios obligatorios de Google en el producto final. El uso de herramientas de generación puede estar sujeto a cuotas o costos; no se garantiza producción gratuita. La infraestructura, almacenamiento, dominio, correo y respaldos tendrán costos operativos según las opciones contratadas.

## 3. Hitos y límites del prototipo

P0: prototipo navegable de la experiencia de entrada, con vista artística de Aldea Brisa, cinco idiomas, menú, introducción, creador de personaje, configuración y guardado local ficticio; escena técnica pequeña opcional para comprobar Babylon.js. Acceso y administración sólo como maquetas con datos sintéticos y señal visible de DEMO. No recoger nombres de usuario reales, contraseñas ni telemetría de terceros. No presentar una simulación como seguridad real.

P1: código importado, revisado, con compilación reproducible, arquitectura mínima, tests y prueba gráfica medida. Se conserva lo útil del prototipo; no se reescribe por defecto.

P2: plataforma real: autenticación, autorización, base de datos, guardado sincronizado, administración básica y despliegue privado de staging en Linode.

P3: Alpha — El despertar de Nimbo: aproximadamente 30–45 minutos como meta provisional. Desde el inicio de sesión hasta explorar la casa, conocer a Alma y Elara, encontrar a Nimbo, completar el primer Eco, experimentar un minijuego y guardar/continuar. La Alpha demuestra calidad de todo el ciclo.

P4: RPG completo en miniatura: Plaza de la Ciencia, Workshop, Pixel y equipos; después ampliar el catálogo de Primarios. Validar diversión, dificultad, economía y rendimiento antes de multiplicar contenido.

P5: campaña completa; beta y lanzamiento. Cada hito requiere revisión humana, evidencias de pruebas, lista de defectos pendientes y aprobación explícita antes de cambiar de alcance.

## 4. Stack y arquitectura propuesta

Frontend: TypeScript estricto, React, Vite, CSS/SVG, i18next y Babylon.js (WebGL 2 de base, WebGPU opcional sólo tras pruebas). Zustand opcional para estado de UI; evitar duplicar el estado del dominio. Backend: Node.js LTS, Fastify, PostgreSQL, migraciones SQL versionadas, Zod para validar contratos y una biblioteca mantenida de autenticación (Better Auth como candidata; validar compatibilidad y recuperación de cuenta en un ADR). IndexedDB para persistencia local. Vitest, Playwright, ESLint, Prettier, axe y k6 para calidad. Git, CI y Docker Compose. Blender y GLB/glTF con texturas optimizadas. Seleccionar versiones estables compatibles al implementar; registrar lockfile y versiones de Node y gestor de paquetes. No incorporar dependencias por moda.

Arquitectura lógica:
- Game core: reglas puras, deterministas cuando proceda; no importa React, Babylon, DOM ni servicios de red. Modela misiones, inventario, equipos, encuentros y progreso.
- Contenido: catálogos validados de agentes, diálogos, misiones, zonas, habilidades, objetos y parámetros de balance. IDs estables; textos por claves i18n.
- Presentación: React para menús y HUD; Babylon para renderizado, movimiento, cámara, animaciones y efectos. El motor representa el resultado de reglas, no es su autoridad.
- Aplicación: coordina eventos, carga de escenas, interacción, guardado y transición entre estados. Estado de sesión efímero separado del estado persistible.
- Adaptadores: repositorios locales/remotos, API, telemetría y recursos; sustituir implementación mock por real manteniendo interfaces.
- Backend: autentica, autoriza, valida reglas e invariantes relevantes; emite datos privados y calcula agregados. No confía en IDs de usuario, roles o recompensas enviados por el cliente.
- Admin: aplicación separada y permisos específicos del servidor; no importar el motor 3D. La API del jugador no expone estadísticas de otros jugadores.

Comenzar con un repositorio de frontend sencillo. Modularizar por necesidad tras la exportación; objetivo de estructura, no obligación de crear carpetas vacías:

```text
perceptron/
  AGENTS.md
  README.md
  CHANGELOG.md
  package.json / lockfile / workspace config
  apps/
    game/src/{screens,ui,engine,scenes,application,adapters}
    admin/src/{pages,analytics,components,services}
    api/src/{auth,routes,services,repositories,workers}
  packages/
    core/
    content/
    contracts/
    localization/
    persistence/
    telemetry/
  assets/{source,runtime,manifests}
  db/{migrations,seeds,tests}
  infra/{docker,nginx,backup,monitoring}
  tests/{integration,e2e,performance}
  docs/{canon,art,design,architecture,adr,roadmap,testing,operations}
  .github/workflows/
```

En prototipo usar `src/` equivalente; migrar a workspaces pnpm cuando existan varias aplicaciones. No cambiar el gestor de paquetes antes de reproducir la exportación. Separar assets de Blender originales de los archivos de runtime. Mantener un inventario de licencias, autoría y origen; no descargar arte de terceros sin derechos.

## 5. Experiencia de entrada y diseño UX

Flujo nuevo jugador: presentación ligera → elegir idioma → premisa breve y menú → crear cuenta → sesión válida → introducción completa (omitible y repetible) → nombre y apariencia → confirmación y guardado inicial → casa de Aldea Brisa. Jugador existente: menú → iniciar sesión → seleccionar partida → continuar desde un punto seguro. Acceso público a la premisa, configuración y créditos; el juego persistente requiere cuenta según el requisito actual. Tres ranuras como propuesta inicial. Nombre de cuenta único; nombre del personaje no tiene que ser único. No se requiere repetir introducción al continuar. Cambiar idioma en cualquier momento sin perder partida.

Pantallas: splash, idioma, portada/menú, acceso, registro, recuperación, selección de ranura, cinemática, creador, configuración, carga, HUD, mapa, diario, inventario, agentes, encuentros, Workshop, entrenamiento, evolución, pausa, créditos, errores y administración. Diseñar estados de carga, vacío, conexión perdida y error. Navegación accesible con teclado, foco visible, subtítulos, reducir movimiento, control de volumen, contraste y alternativas a colores; interfaz adaptable a tamaños de pantalla. No ocultar acciones reales detrás de iconos ambiguos.

Premisa de entrada propuesta (texto original): Hace treinta años, una tormenta de ruido separó las islas del Archipiélago Sintético. La antigua red dejó de conectar a sus habitantes y los siete Primarios se dispersaron. En Aldea Brisa, un joven explorador descubre una señal que podría devolver al mundo sus conexiones y revelar la verdad sobre la expedición de su padre. La aventura comienza con una pregunta, no con una respuesta.

Intro de 60–120 segundos como máximo orientativo, preferir ilustraciones optimizadas y transiciones CSS/SVG sobre video pesado. Subtítulos por segmentos y opción de saltar. Personaje: nombre, peinado, cabello, ojos, tono de piel, ropa, calzado y accesorios; opciones inclusivas no asociadas a ventajas o desventajas físicas. Rig común, piezas intercambiables y catálogo de IDs permitidos. Preview 3D lazy-loaded, rotación y zoom controlado, placeholder 2D hasta disponer del modelo. Validación de nombres Unicode por longitud de grafemas, sin HTML, caracteres de control ni campos de información personal. No usar correo o usuario de cuenta como nombre público.

## 6. Dirección artística y optimización

Usar facetas visibles, aristas y flat shading, apariencia de diorama, color y composición, microdetalles reutilizados, sombras selectivas y agua estilizada. Paletas del documento de arte: aventura (#6CC437, #20D3C2, #D98E32, #C25B3F, #87CEFA, #8E9297); crepúsculo (#B84A39, #CC6324, #543828, #2E4F32, #3F7373, #999999); helada (#A8D8F0, #1B7A8C, #F4F7FA, #586E7D, #2F5D46, #DFCDA9). Interfaz de madera, piedra, pergamino y bordes biselados; CSS/SVG e imágenes livianas, no mallas 3D para cada botón. Admin con interfaz funcional y accesible. Aldea Brisa inspira su arquitectura en Tilarán; las islas tecnológicas mantienen el mismo estilo geométrico.

Presupuestos preliminares (medir y revisar con P1):

| Métrica | Meta inicial |
|---|---|
| Descarga de acceso y menú, sin escena 3D | < 2 MB transferidos en frío, comprimidos; cargar fuentes por idioma |
| Primera zona jugable | 10–20 MB transferidos como presupuesto inicial, con carga progresiva |
| Personaje principal / agente básico | 3.000–8.000 / 500–2.500 triángulos |
| Edificio común / árbol / arbusto | 800–3.000 / 100–500 / 30–150 triángulos |
| Triángulos visibles / draw calls | 100.000–300.000 / <150 en calidad media como referencia |
| FPS | objetivo 60 en equipo medio; mínimo objetivo 30 en equipo de referencia básico |
| Texturas | principalmente 256–1024 px, atlas y paletas compartidas |

Definir dos o tres máquinas reales de referencia, resolución, navegador, calidad, versión y ruta repetible. Registrar mediana y percentiles de frame time (p95 objetivo <=33,3 ms en calidad mínima), uso de memoria, tiempos y bytes de carga, draw calls y triángulos. No declarar compatibilidad general con base en un equipo. Probar pérdida de contexto WebGL, cambio de pestaña, resize y cambio repetido de zona. Evitar que la memoria crezca indefinidamente; liberar escenas, texturas, eventos y recursos.

Pipeline: concepto → Blender (metros, origen y rig documentados) → material compartido → LOD cuando se justifique → colisiones simplificadas → GLB → validación glTF → compresión Meshopt/Draco y KTX2 según mediciones → manifest versionado → prueba visual y de rendimiento. Instancing/thin instances para vegetación y decoración, agrupación por material, culling, carga de zonas, sombra limitada, oclusión ambiental horneada donde sea útil. Colisiones sólo para elementos relevantes. Cachear archivos con hash y precargar recursos próximos sin descargar todo el mundo. Niveles Baja/Media/Alta y Ultra opcional; modificar efectos y densidad, nunca reglas o visibilidad de objetivos críticos. La UI no debe importar Babylon hasta que lo necesite.

## 7. Internacionalización

Carpetas de recursos `es/en/pt-BR/ja/hi`, separadas en common, menus, intro, dialogue, quests, agents y errors. Español fuente narrativa; inglés respaldo propuesto. Claves estables y parámetros como `{{playerName}}`, pluralización mediante i18next y fechas/números mediante Intl. No concatenar frases que dificulten traducción. Cargar fuentes latinas, japonesas y devanagari sólo cuando se necesiten; verificar composición de glifos y saltos de línea. Traducir textos alternativos, estados vacíos y errores de API mediante códigos. No traducir IDs de agentes/objetos ni valores persistidos. CI verifica paridad de claves, parámetros y formatos; revisión humana de traducciones antes de publicar. Las traducciones del prototipo pueden ser preliminares, identificadas como tales.

## 8. Autenticación, persistencia y administración

### Identidad y seguridad

Separar cuenta (UUID interno, usuario único normalizado, credenciales administradas por biblioteca), perfil, nombre de avatar y partida. Validar login con usuario y contraseña mediante una biblioteca revisada; correo de recuperación verificado cuando corresponda y mecanismo de recuperación documentado. Hash resistente (Argon2id o alternativa mantenida), contraseñas largas, evitar límites de composición arbitrarios, rate limiting, respuestas que no revelen si existe una cuenta. HTTPS; sesiones revocables en cookies HttpOnly, Secure y SameSite apropiado; controles CSRF y validación de origen; no almacenar contraseña, sesión ni tokens privilegiados en localStorage. CORS restrictivo si hay orígenes diferentes. RBAC del servidor y MFA obligatorio de administración. No implementar criptografía propia. Pruebas de acceso cruzado entre cuentas, elevación de rol, cierre de sesión, expiración y reset de contraseña.

### Datos y guardado

Modelo inicial: auth/users/sessions según biblioteca, profiles, player_settings, save_games, save_revisions, game_events, game_sessions, daily_metrics y admin_audit_logs. Catálogos de contenido versionados en repositorio. Al crecer, normalizar únicamente aquello que necesite consultas transaccionales; no duplicar fuentes de verdad. El snapshot versionado de partida es la fuente inicial de progreso; las proyecciones analíticas derivan del snapshot y los eventos. Guardar personaje, región, punto seguro, flags de historia, misiones, inventario, agentes, nivel/XP/forma, funciones, equipo, mejoras, entrenamiento y preferencias pertinentes. No persistir mallas ni objetos del motor.

Contrato `SaveGame`: id, ownerId asignado por servidor, schemaVersion, contentVersion, revision, updatedAt de servidor, payload validado. Escritura atómica y control de concurrencia por revisión esperada. Peticiones repetidas idempotentes. Guardar local primero cuando procede, sincronizar al completar hitos, cambio de zona, evolución y guardado manual; no enviar cada fotograma. Etiquetas visibles: guardando, local pendiente, sincronizado, error. Detectar conflicto de dispositivos; conservar versiones y permitir elegir sin sobrescribir silenciosamente. Migraciones puras y fixtures de versiones antiguas, copia del último estado válido. Reanudar en punto seguro, no durante una animación. Cerrar sesión limpia caché privada local o solicita consentimiento para conservarla en dispositivo personal; separar cuentas. El modo desconectado no permite crear una identidad nueva ni omitir permisos. Definir política de recuperación si IndexedDB falla o se agota.

Endpoints conceptuales (sujetos a contratos): autenticación mediante biblioteca; GET /api/me, GET/POST /api/saves, GET/PUT /api/saves/:id con revisión, DELETE /api/saves/:id con confirmación; POST /api/events/batch; GET /api/admin/metrics con rango y filtros. API asigna identidad de la sesión y comprueba propiedad de cada recurso. Errores con códigos, logs sin datos privados, paginación y límites. No poner secrets en variables VITE_.

### Telemetría y administración

Admin independiente, panel de indicadores y consulta limitada según rol. Requisitos: jugadores registrados y activos (definición explícita), partidas, tiempo activo de juego, progreso por capítulo/territorio, agentes utilizados, evolución y niveles, habilidades, resultados, minijuegos, uso de Workshop, errores técnicos, versión e idioma. Filtrar por rango, versión e idioma; exportar reportes agregados; mostrar últimos datos y fecha de actualización. Separar indicadores verificados por servidor de eventos reportados por cliente. Un RPG local no produce estadísticas competitivas antifraude por defecto.

Catálogo inicial de eventos: session_started, session_ended, intro_completed, character_created, save_synced, quest_completed, region_entered, agent_recruited, agent_evolved, encounter_completed, minigame_completed, training_completed, client_error. UUID, tipo, timestamp del servidor al recibir, versión de esquema y juego, identificador seudónimo asignado por servidor, payload limitado y validado. Deduplicar por UUID; no capturar teclas, chats, contraseñas, coordenadas reales ni nombres de avatar en métricas. No enviar eventos de uso no esenciales sin autorización conforme a edad y normativa aplicables. Definir plazos de retención, eliminación de cuenta y datos, acceso limitado y auditoría. Para menores: minimizar datos, evitar publicidad personalizada y revisar requisitos de consentimiento y privacidad antes de beta pública. Los datos de partidas exclusivamente locales no están disponibles en el panel. Admin no muestra credenciales ni permite cambios directos de progreso sin proceso autorizado y auditado. Roles: jugador, analista (agregados), soporte limitado, editor y administrador (gestión autorizada). Datos de demo nunca se mezclan con producción.

## 9. Linode y operación

Propuesta: un Linode de CPU compartida de 4 GB RAM para alpha, sujeto a medición; Ubuntu LTS, Docker Compose, Nginx, HTTPS, API Node, PostgreSQL en red privada, archivos estáticos versionados y worker de métricas cuando sea necesario. No GPU en servidor. Ajustar memoria, CPU, disco y transferencia con carga real; no garantizar concurrencia sin pruebas. Alojamiento inicial de modelos y audio en disco del servidor; respaldo externo cifrado separado del VPS. Escalar a almacenamiento/CDN sólo si se decide expresamente. Dominio pendiente; preferir API bajo mismo origen `/api` para el jugador y dominio administrativo separado con autorización propia. Separar dev/test/staging/prod con credenciales y bases distintas; staging privado y con datos sintéticos. Las operaciones de cuenta, facturación y servidor deben ser realizadas por la persona autorizada.

Orden de infraestructura: establecer control de acceso y presupuesto → preparar Linux y firewall → SSH con llave y permisos mínimos → Docker/red privada → Nginx/HTTPS → base de datos, migraciones y backups → publicar build reproducible de staging → smoke y pruebas de restauración → producción sólo tras aprobación. Exponer sólo HTTPS/HTTP para redirección y SSH restringido; no exponer PostgreSQL ni Docker daemon. Variables de entorno en servidor, permisos mínimos, imágenes versionadas, logs rotados, alertas de CPU/RAM/disco/errores, renovaciones TLS. Correo de verificación/recuperación mediante proveedor aprobado; no inventar servicio o credenciales. Backups de PostgreSQL diarios como propuesta, copias externas y prueba de restauración aislada; objetivo provisional RPO 24 h/RTO 4 h a validar. Rollback de aplicación mediante versión previa y migraciones compatibles; no revertir base destructivamente sin plan y copia. CI no toca producción sin revisión y aprobación explícita.

## 10. Roadmap de 28 etapas y puertas de calidad

Todas las etapas parten de una tarea pequeña, rama Git, criterios de aceptación, pruebas, revisión y evidencia. El orden está ajustado para detectar riesgos de renderizado antes de construir la plataforma completa. Los números no son fechas ni horas estimadas. La columna “Salida” define lo que se entrega; “Puerta” lo que debe demostrarse para avanzar.

| ID | Etapa / ámbito | Salida | Puerta de aceptación |
|---|---|---|---|
| 00 | Canon y alcance | GDD mínimo, requisitos y decisiones abiertas | Canon revisado y alcance Alpha aprobado |
| 01 | Sistema visual | Tokens CSS, componentes, guías low poly y bocetos | UI coherente, teclado y contraste revisados |
| 02 | Prototipo de entrada | Portada, premisa, menú, pantallas ficticias de cuenta | Navegación real; sin credenciales ni servicios externos |
| 03 | Idiomas | Cinco catálogos, selector y persistencia de preferencia | Sin claves faltantes; japonés e hindi legibles |
| 04 | Intro y avatar | Intro omitible, nombre y apariencia modular, preview placeholder | Configuración se conserva al recargar; intro repetible |
| 05 | Guardado demo y admin mock | Ranuras locales ficticias, dashboard con métricas sintéticas | Cargar/eliminar con confirmación; demo claramente marcada |
| 06 | Exportación y auditoría | Fuente exportada, baseline Git, licencias y dependencias revisadas | Se ejecuta localmente sin entorno de Google ni secretos |
| 07 | Ingeniería y CI | TypeScript estricto, lint, tests, build, monorepo por necesidad | Instalación reproducible y smoke test aprobados |
| 08 | Prueba técnica Babylon | Escena de diorama, carga GLB, cámara, instancias, calidad | Medir FPS, memoria, carga; ADR de motor y presupuestos |
| 09 | API y base | Contratos, migraciones, seeds, servicio de salud | Integración reproducible en base de pruebas |
| 10 | Cuenta real | Registro/login/reset, sesión, roles, MFA admin | Casos negativos y aislamiento entre cuentas aprobados |
| 11 | Guardado real | IndexedDB, API, revisión, sincronización, migraciones | Conflictos, recuperación y compatibilidad probados |
| 12 | Telemetría inicial | Catálogo, deduplicación, sesiones y agregados | Métricas reproducibles, privacidad y límites verificados |
| 13 | Admin real | Panel separado, filtros, roles, auditoría | Acceso indebido denegado; cifras contrastadas con datos de prueba |
| 14 | Linode staging | Contenedores, dominio/HTTPS, backup y monitorización | Despliegue privado, smoke, restauración y rollback probados |
| 15 | Motor y recursos | Gestor de escenas, manifest, cargas y limpieza | Cambiar escena sin errores ni fugas persistentes |
| 16 | Movimiento | Cámara tercera persona, WASD, colisión, interacción | Recorrido estable y guardado desde punto seguro |
| 17 | Narrativa y misiones | Diálogos, flags, objetivos, diario, NPC | Misión nueva basada en datos sin reescribir motor |
| 18 | Aldea Brisa | Casa, parque, molino, Elara, sendero, props optimizados | Recorrido inicial probado y dentro de presupuesto revisado |
| 19 | Nimbo y primer Eco | Seguimiento, ficha, turnos, tokens, integridad, minijuego | Reglas deterministas, derrota recuperable y Alpha completa |
| 20 | Workshop | Dos estaciones, entrenamiento, recuperación y módulos | Avance por juego; agente entrenando no puede estar activo |
| 21 | Progresión | Niveles, certificaciones, tres formas, habilidades | Límites 1–30, desbloqueos y migraciones comprobados |
| 22 | Pixel y equipos | Segundo agente, combinaciones y límite de tres | Aislamiento de equipo, sin cuarto activo ni duplicados |
| 23 | Resto de Primarios | Vector, Crono, Lumo, Nodo, Prisma; 21 formas | Cada compañero validado individualmente y en equipos |
| 24 | Territorios | Cinco territorios y 26 ubicaciones, por paquetes | Cada región aprobada por historia, navegación y rendimiento |
| 25 | Campaña | Adaptación de 42 capítulos, Ivo, Aster, NEXO, epílogo | Partida completa jugable; finales y misterios fieles al canon |
| 26 | Hardening | Carga, accesibilidad, seguridad, rendimiento y traducciones | Sin defectos críticos; objetivos medidos y recuperación validada |
| 27 | Beta y lanzamiento | Beta cerrada, feedback, soporte, publicación | Aprobación humana, rollback, monitoreo y privacidad revisados |

Etapas 02–05 son el alcance del prototipo de bajo costo, no el backend definitivo. Etapa 06 marca el traspaso al entorno de ingeniería. Si el prototipo excede los presupuestos, congelar e importar antes. Etapas 08 y 14 son puertas obligatorias de viabilidad. La Alpha se alcanza al aprobar etapa 19; etapa 20 puede aportar un entrenamiento básico adicional al hito, sin bloquear la demostración si no se ha aprobado todavía. No llamar a la Alpha “completa” si falta alguno de sus requisitos.

## 11. Diseño del núcleo RPG y contenido

| Agente | Dominio | Encuentro inicial | Minijuego |
|---|---|---|---|
| Nimbo | Información | Sendero de los Cristales | Lluvia de datos |
| Pixel | Percepción | Bosque de Datos | Patrón perdido |
| Vector | Acción | Montañas Vectoriales | Laboratorio de trayectorias |
| Crono | Memoria/predicción | Valle Glacial | El siguiente instante |
| Lumo | Energía/cómputo | Isla Termodinámica | Equilibrio de recursos |
| Nodo | Razonamiento | Isla Sináptica | Red lógica |
| Prisma | Aprendizaje | Jardín Fractal | Descenso del error |

Integridad, tokens y enfriamiento visibles en primeros encuentros; contexto, robustez, precisión, latencia, afinidad y parámetros se incorporan cuando tengan reglas claras. Tokens son una metáfora de procesamiento, no moneda real. Enfrentamiento como máquina de estados: inicio → selección de función → validación → resolución → reacción del Eco → fin de turno → éxito/fallo. Semilla de aleatoriedad controlable para repetir pruebas. Reglas independientes de visuales. Funciones equipadas 3/4/5 según forma; máximo nivel 30. Propuesta: certificación al pasar de 10 a 11 y 20 a 21; acumular XP pendiente sin perderla y limitar forma hasta aprobar, sujeto a diseño. Mientras Nimbo sea único, entrenamiento inicial corto y actividades sin agente para evitar bloqueo. Derrota devuelve a punto seguro con recuperación, no borra compañeros. No forzar llegar a nivel 30 para concluir historia.

Misiones definidas por IDs, requisitos, objetivos y recompensas; eventos de progreso idempotentes. Las 26 localizaciones se agrupan en Territorios de Brisa (5), Tierras Centrales (6), Cordillera Celeste (5), Tierras del Umbral (6), Tierras del Silencio (4). Cada zona necesita dossier: propósito narrativo, mapa y conexiones, lista de assets, NPC, interacciones, encuentros, recursos, audio, traducciones, límites de carga, pruebas y salidas seguras. Producir en greybox antes del arte final; no modelar zonas no aprobadas.

## 12. Calidad y pruebas continuas

- Unitarias: tokens no negativos, límites de nivel, equipo máximo tres, no duplicados, agentes en entrenamiento no activos, progreso de misión y migraciones. Objetivo provisional de cobertura de ramas del núcleo 85%; medir, no usar cobertura como único indicador.
- Integración: contratos API, DB aislada, autenticación, permisos, revisiones concurrentes, idempotencia, agregación de métricas, backup/restore.
- E2E: nueva cuenta → idioma → intro → personaje → guardar → cerrar → volver → continuar; otro usuario no accede; admin autorizado; cambio de idioma durante partida; error de red. Chromium, Firefox y WebKit, más dispositivos reales. Datos de test desechables.
- Arte/visual: capturas de menús en cinco idiomas, catálogos GLB, texturas, colisiones y clipping de prendas. Pruebas manuales de control, diálogo y animación.
- Accesibilidad: navegación teclado, contraste, foco, lector de pantalla para UI, subtítulos, reducir movimiento, tamaño de texto, zoom; usar axe y revisión manual.
- Rendimiento: ruta de escena reproducible, bytes en frío/caliente, p95 frame time, memoria, draw calls y cambios repetidos de región; k6 contra staging autorizado con perfiles de carga crecientes, no contra producción sin autorización.
- Seguridad: revisión de dependencias, secretos, autorización, validación, cookies, CSRF, rate limiting, contenido escapado, eliminación y auditoría. Sin críticos conocidos antes de lanzamiento.
- CI: instalar desde lockfile, lint, typecheck, test, build, smoke E2E. Pruebas de DB y carga en workflows adecuados; publicar resultados reales, nunca inventar evidencia.

Definition of Done: requisitos y alcance satisfechos; tests añadidos y ejecutados; todos los checks obligatorios verdes; revisión de seguridad, rendimiento y traducciones pertinente; cambios documentados; migraciones/rollback revisados; sin errores críticos conocidos; aprobación humana. Si un test no pudo ejecutarse, marcarlo NO EJECUTADO y bloquear la puerta cuando sea obligatorio. No deshabilitar checks para pasar CI.

## 13. Traspaso de prototipo a ingeniería

El entregable de P0 debe incluir fuente completa y assets autorizados, manifest de dependencias, instrucciones de arranque, catálogo de pantallas, lista de funciones simuladas, traducciones, decisiones, pendientes y capturas. Guardar ZIP de respaldo y, preferentemente, commit en repo privado. No transferir `.env` reales, node_modules, builds pesados ni datos personales. Verificar que los archivos exportados existen y que el entorno de ejecución no depende de Google. En cualquier editor local: inspeccionar package.json/scripts, revisar dependencias y archivos desconocidos antes de instalar; usar gestor y lockfile exportados, generar lockfile revisado si falta; compilar y arrancar localmente; verificar rutas, traducciones, guardado y errores. Crear baseline `prototype-import` y una rama de refactor. Introducir interfaces `AuthService`, `SaveRepository`, `AnalyticsService` y `AssetLoader` donde sean necesarias; sustituir mocks mediante adaptadores gradualmente. El prototipo no se despliega públicamente con mocks. No sincronizar cambios en dos direcciones sin revisar conflictos; una vez aceptado P1, Git local/remoto es la única fuente oficial. 

## 14. Trabajo por tareas y gobernanza de asistentes

Cada solicitud incluye ID, objetivo, contexto, requisitos, dependencias, límites, criterios de aceptación, pruebas y entregables. Usar ramas `feat/E02-menu`, `fix/...`; commits pequeños y mensajes claros. ADR para decisiones de motor, backend, datos, autenticación, sincronización y despliegue: contexto, alternativas, decisión, consecuencias, condición de revisión. Usar nombres de código en inglés y documentación en español. No autorizar acciones destructivas, servicios de pago, acceso a secretos, cambios de producción ni instalaciones no revisadas automáticamente. Pedir aprobación si aparecen cambios de alcance o arquitectura. Mantener backlog en docs/roadmap y reporte de cierre por etapa.

## 15. Primer sprint — orden de trabajo inmediato

Día o sesión 1: confirmar canon, definir pantallas y estado de cada una, incorporar documentación y reglas AGENTS.md al proyecto. No programar backend aún.

Sesión 2: implementar una portada y menú HTML/CSS con fondo artístico provisional de islas, molinos y vegetación. Crear router/estado de pantallas y componentes reutilizables. Probar teclado, navegación y errores. 

Sesión 3: añadir cinco idiomas y selector persistido. Probar rutas con japonés/hindi, traducciones faltantes y cambio de idioma.

Sesión 4: implementar intro por segmentos, salto y repetición; creador de nombre/apariencia con catálogo. Mantener preview simple y sustituible.

Sesión 5: persistencia local del prototipo y maquetas de login/admin, con datos de muestra; probar recarga. Cerrar y exportar P0 con evidencia, no añadir misiones todavía.

Sesión 6 en adelante: reproducir y auditar código, añadir CI y prueba técnica Babylon antes de construir backend real. Avanzar al roadmap sólo tras superar cada puerta. Las sesiones indican secuencia, no duración garantizada.

## 16. Decisiones pendientes y riesgos

Confirmar: variante de portugués, dominio, dispositivos de referencia, biblioteca de autenticación, número de ranuras, recuperación por correo, límites de desconexión, duración de campaña, presupuesto de servidor, reglas de certificación, política de telemetría/retención y requisitos legales según público. Confirmar también por qué los registros de Oren no permitieron contactar a Alma antes, y la denominación de sublocalizaciones del atlas. Evitar desviar el canon mediante ejemplos visuales de armas o clases genéricas.

Riesgos principales: código generado difícil de mantener (mitigar por auditoría y tareas pequeñas); renderizado costoso por densidad (benchmark temprano); autenticación débil (biblioteca mantenida y pruebas negativas); pérdida de partidas (versionado, revisiones y backups); duplicación de métricas (deduplicación); costos de transferencia (presupuesto de assets); traducciones incompletas (CI y revisión humana); exposición de menores (minimización, controles y revisión previa); proveedor único (código portable y respaldo); crecimiento de alcance (puertas y Alpha reducida).

## 17. Fuentes y estado del plan

Documentos internos: PerceptronAdventure.pdf, 42 páginas, en especial anexos de agentes, atlas y mecánicas; Dirección de Arte: Estilo Low Poly de Alto Detalle, secciones 1–5. No se adjuntan copias de esos originales en este paquete; conservarlos en docs/canon y docs/art.

Referencias oficiales verificadas el 05-12-2026: documentación de Build de Google AI Studio (portabilidad de fuente); condiciones Gemini API/AI Studio (edad y uso); FAQ y reglas de Google Antigravity (elegibilidad y AGENTS.md); documentación Akamai Cloud Computing sobre instancias Linode. Referencias de documentación: https://ai.google.dev/gemini-api/docs/aistudio-build-mode ; https://ai.google.dev/gemini-api/terms ; https://antigravity.google/docs/rules/ . Consultar las versiones vigentes en el momento de implementación. Recursos y cuotas pueden cambiar.

El plan no instala herramientas, no crea cuentas, no contrata Linode, no configura servidor y no ejecuta pruebas del juego. Se entrega como guía de implementación y debe evolucionar con ADR y resultados reales.
