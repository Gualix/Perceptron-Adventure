import type { TranslationCatalog } from '../../core/i18n';

export const esCatalog = {
  brand: {
    title: 'PERCEPTRON',
    subtitle: 'Crónica de los Siete Dominios',
    archipelago: 'El Archipiélago Sintético',
  },
  common: {
    backToMenu: 'Volver al menú',
    returnToSplash: 'Pantalla de presentación',
    languageLabel: 'Idioma',
    languageAria: 'Seleccionar idioma de la interfaz',
    provisionalMarker: 'PERCEPTRON v1.0.0-beta.1 · 5 Territorios · 26 Islas',
    pendingLabel: 'Pendiente',
    demoDataLabel: 'Datos ficticios de muestra',
    close: 'Cerrar',
    reset: 'Restablecer',
    enabled: 'Activado',
    disabled: 'Desactivado',
    stageTag: 'Etapa {{stage}}',
  },
  prototype: {
    originVillage: 'Aldea Brisa',
    protagonistRole: 'Explorador de Aldea Brisa · 18 años',
  },
  splash: {
    premise:
      'Hace treinta años, una tormenta de ruido separó las islas del Archipiélago Sintético. La antigua red dejó de conectar a sus habitantes y los siete Primarios se dispersaron. En Aldea Brisa, un joven explorador descubre una señal que podría devolver al mundo sus conexiones y revelar la verdad sobre la expedición de su padre. La aventura comienza con una pregunta, no con una respuesta.',
    enterCta: 'Entrar al menú',
    keyboardHint: 'Pulsa Enter o Espacio para entrar al menú principal',
    scopeNote: 'Prototipo visual navegable · Gráficos 100 % procedurales bajo demanda',
  },
  menu: {
    premiseShort:
      'Treinta años después de la Tormenta de Ruido, una señal despierta en Aldea Brisa. Reúne a los siete Primarios y descubre qué ocurrió con la expedición de Darío.',
    navAria: 'Menú principal de PERCEPTRON',
    actions: {
      newAdventure: 'Nueva aventura',
      continue: 'Continuar',
      settings: 'Configuración',
      credits: 'Créditos',
    },
    descriptions: {
      newAdventure: 'Ver introducción narrativa y personalizar a {{playerName}}',
      continue: 'Cargar, guardar o eliminar ranuras locales demo (IndexedDB)',
      settings: 'Idioma, accesibilidad, reducción de movimiento y vista previa de paleta',
      credits: 'Canon narrativo, dirección de arte, arquitectura 3D y notas técnicas',
    },
    mockLinks: {
      techDemo3d: 'Explorar Mundo 3D · 26 Islas',
      accountMock: 'Acceso (Maqueta DEMO)',
      adminMock: 'Panel Admin (Mock)',
    },
    keyboardHint: '↑↓ o Tab para navegar · Enter para abrir · Esc para volver',
  },
  newAdventure: {
    heading: 'Nueva aventura',
    subheading: 'RPG 3D procedural · Aldea Brisa, 5 territorios y 26 islas',
    protagonistHeading: 'Protagonista configurado',
    protagonistBio:
      'Explorador actual: {{playerName}}. Parte desde la Casa de las Ventanas Verdes con el cuaderno y el instrumento de navegación de su padre.',
    customizationNotice:
      'Puedes cambiar nombre y apariencia modular en cualquier momento sin afectar estadísticas ni jugabilidad.',
    profileSavedTag: 'Perfil guardado localmente en este navegador',
    profileDefaultTag: 'Perfil inicial (aún sin confirmar)',
    startIntroCta: 'Iniciar introducción',
    replayIntroCta: 'Repetir introducción',
    customizeCta: 'Personalizar protagonista',
    demoSavesCta: 'Gestionar ranuras demo',
    chapterPreviewHeading: 'Punto de partida previsto',
    chapterPreviewTitle: 'Parte I · El despertar — Aldea Brisa',
    chapterPreviewBody:
      'Una mañana, los molinos sintéticos de las Colinas del Viento se detienen y la antigua terminal emite destellos naranjas procedentes del Sendero de los Cristales.',
    pendingHeading: 'Módulos aún pendientes de etapas posteriores',
    pendingSummary:
      'Todos los sistemas centrales están activos: mundo 3D procedural, 7 Primarios, 5 territorios (26 islas) y campaña de 42 capítulos.',
    startBlockedNote:
      'Inicia en la Casa de Mito y explora las 26 islas del archipiélago con el Atlas (tecla G).',
  },
  intro: {
    heading: 'Prólogo · Cuando las islas dejaron de cantar',
    stepCounter: 'Escena {{current}} de {{total}}',
    skipCta: 'Saltar introducción',
    previousCta: 'Anterior',
    nextCta: 'Siguiente',
    finishCta: 'Ir al creador de protagonista',
    autoPlayOn: 'Avance automático: activado',
    autoPlayOff: 'Avance automático: en pausa',
    keyboardHint: '← → para cambiar de escena · Espacio para pausar · Esc para volver',
    segments: {
      archipelago: {
        title: '1. El mundo sobre las nubes',
        subtitle:
          'Durante siglos, las comunidades del Archipiélago Sintético construyeron hogares sobre verdes colinas suspendidas en el cielo, uniendo la naturaleza con la tecnología.',
        caption: 'Era del Descubrimiento · Islas suspendidas sobre minerales energéticos',
      },
      sevenDomains: {
        title: '2. El Pacto de los Siete Dominios',
        subtitle:
          'Los investigadores comprendieron que ningún conocimiento basta por sí solo. Nacieron siete Agentes Primarios —Nimbo, Pixel, Nodo, Prisma, Crono, Vector y Lumo— coordinados por NEXO.',
        caption: 'Era de la Convergencia · Elara Lumen, Aster Varen y la Red Raíz',
      },
      stormOfNoise: {
        title: '3. La Tormenta de Ruido',
        subtitle:
          'Hace treinta años, las decisiones precipitadas rompieron el equilibrio. La Red Raíz se fragmentó, las estaciones se apagaron y los siete Primarios se dispersaron por el archipiélago.',
        caption: 'Año 0 · Silencio en las rutas aéreas y separación de los Núcleos',
      },
      darioExpedition: {
        title: '4. La Casa de las Ventanas Verdes',
        subtitle:
          'En Aldea Brisa, Darío partió hace tres años tras una pista sobre NEXO y nunca volvió. Su último mensaje dejó apenas unas palabras y una coordenada incompleta.',
        caption: 'Año 27 · El cuaderno de rutas y la brújula del cartógrafo',
      },
      firstSignal: {
        title: '5. La primera señal',
        subtitle:
          'Hoy los molinos de las Colinas del Viento se han detenido. La antigua terminal de la plaza parpadea en naranja hacia el Sendero de los Cristales. La aventura comienza con una pregunta.',
        caption: 'Año 30 · El despertar en Aldea Brisa',
      },
    },
  },
  creator: {
    heading: 'Creador de protagonista',
    subheading: 'Nombre Unicode y estudio 3D modular 100 % procedural',
    previewNote:
      'Estudio 3D modular procedural bajo demanda (Three.js Low Poly). Todas las opciones son estéticas y no alteran atributos.',
    viewAngles: {
      front: 'Frontal',
      threeQuarter: '3/4',
      back: 'Espalda',
    },
    zoomLabel: 'Zoom',
    nameLabel: 'Nombre del explorador',
    nameHint:
      'Entre 2 y 20 caracteres Unicode (es, en, pt-BR, ja, hi). Sin etiquetas HTML ni correos personales.',
    graphemeCount: '{{count}} / {{max}} caracteres',
    useCanonicalName: 'Usar Mito',
    randomizeCta: 'Aleatorio',
    resetMitoCta: 'Restablecer a Mito',
    confirmCta: 'Confirmar y guardar explorador',
    replayIntroCta: 'Repetir introducción',
    confirmedBanner:
      'Perfil guardado localmente para {{playerName}}. La configuración se conserva al recargar y ya puedes entrar al mundo 3D.',
    tabs: {
      faceHair: 'Rostro y pelo',
      clothing: 'Vestuario',
      gear: 'Equipo',
      finish: 'Acabados',
    },
    poses: {
      idle: 'Reposo',
      walk: 'Caminar',
      run: 'Correr',
    },
    sections: {
      hairstyle: 'Peinado',
      hairColor: 'Color de cabello',
      eyebrowStyle: 'Cejas',
      facialFeature: 'Rasgo facial',
      eyeColor: 'Color de ojos',
      skinTone: 'Tono de piel',
      outfit: 'Vestimenta',
      outfitColor: 'Color de ropa',
      outfitPattern: 'Patrón de tela',
      pantsColor: 'Pantalón',
      backGear: 'Mochila / Capa',
      materialFinish: 'Acabado de material',
      footwear: 'Calzado',
      accessory: 'Accesorio',
      accessoryColor: 'Color de accesorios',
    },
    validation: {
      empty: 'Escribe un nombre para el explorador antes de confirmar.',
      tooShort: 'El nombre debe tener al menos {{min}} caracteres.',
      tooLong: 'El nombre no puede superar los {{max}} caracteres.',
      forbiddenCharacters:
        'Evita caracteres de control o símbolos reservados como <, >, {, }, [ o ].',
      personalInfo:
        'No utilices correos electrónicos ni enlaces web como nombre del personaje.',
    },
    options: {
      hairstyles: {
        mitoSpiky: 'Puntas brisa',
        shortCurly: 'Rizado corto',
        wavyShoulder: 'Ondulado medio',
        braidedCrown: 'Trenza viajera',
        croppedFade: 'Corte urbano',
        highPonytail: 'Coleta alta',
        sidePartBob: 'Media melena',
        twinBuns: 'Moños dobles',
        layeredWolf: 'Corte lobo en capas',
        twinBraids: 'Trenzas gemelas',
        curtainBangs: 'Flequillo cortina',
        explorerLocs: 'Rastas viajeras',
        halfUpBraid: 'Semirecogido trenzado',
        windsweptWaves: 'Ondas al viento',
        sculptedPompadour: 'Tupé ondulado',
        messyCurlyBun: 'Moño alto rizado',
        wavyLowBun: 'Ondas recogidas',
      },
      hairColors: {
        jetBlack: 'Azabache',
        warmChestnut: 'Castaño',
        copperRust: 'Cobre',
        sunlitGold: 'Dorado',
        silverMist: 'Plateado',
        deepIndigo: 'Índigo',
        forestTeal: 'Turquesa brisa',
        roseAuburn: 'Caoba rosado',
        ashBlonde: 'Rubio ceniza',
        glacierBlue: 'Azul glaciar',
        prismLavender: 'Lavanda prisma',
        sageLeaf: 'Verde salvia',
      },
      eyebrows: {
        classic: 'Clásicas',
        determined: 'Decididas',
        arched: 'Arqueadas',
        thick: 'Pobladas',
      },
      facialFeatures: {
        none: 'Natural',
        freckles: 'Pecas cálidas',
        bandaid: 'Curita viajera',
        rosyCheeks: 'Mejillas cálidas',
        windMark: 'Marca del viento',
        shortBeard: 'Barba corta',
        fullBeard: 'Barba completa',
      },
      eyeColors: {
        breezeGreen: 'Verde brisa',
        warmAmber: 'Ámbar',
        skyBlue: 'Celeste',
        hazelEarth: 'Avellana',
        violetPrism: 'Violeta',
        obsidianSpark: 'Ónix',
      },
      skinTones: {
        porcelain: 'Claro frío',
        warmPeach: 'Claro cálido',
        goldenOlive: 'Oliva dorado',
        caramelTan: 'Canela',
        richUmber: 'Ámbar oscuro',
        deepEspresso: 'Ébano cálido',
      },
      outfits: {
        breezeJacket: 'Chaqueta de Aldea Brisa',
        cartographerTunic: 'Túnica de cartógrafo',
        workshopOveralls: 'Overol del Workshop',
        hillsPoncho: 'Poncho de las colinas',
        skyVest: 'Chaleco de aviador',
        guardianCoat: 'Abrigo de guardián',
        rangerParka: 'Parka de explorador',
        aeroPilotJacket: 'Chaqueta de piloto',
        scholarRobe: 'Toga de erudito',
        nomadLayeredVest: 'Chaleco nómada',
        dawnCeremonialTunic: 'Túnica del alba',
        mechanicFieldCoat: 'Gabardina de taller',
      },
      outfitColors: {
        default: 'Original',
        cobaltSky: 'Cobalto cielo',
        emeraldGrove: 'Esmeralda bosque',
        warmTerracotta: 'Terracota cálida',
        sunlitOchre: 'Ocre solar',
        nightSlate: 'Pizarra nocturna',
        linenCream: 'Lino crema',
        emberCrimson: 'Carmesí brasa',
        breezeTeal: 'Turquesa brisa',
      },
      outfitPatterns: {
        solid: 'Sin estampado',
        breezeStripes: 'Rayas de brisa',
        hillsDiamond: 'Rombos de colina',
        chevronTrail: 'Chevrón viajero',
        gridTartan: 'Cuadrícula artesanal',
        windBands: 'Bandas del viento',
        quiltedStitch: 'Costura acolchada',
        botanicalDots: 'Motivo botánico',
      },
      accessoryColors: {
        default: 'Original',
        brassGold: 'Latón dorado',
        breezeEmerald: 'Esmeralda brisa',
        cobaltWind: 'Cobalto viento',
        terracottaClay: 'Arcilla terracota',
        crimsonEmber: 'Brasa carmesí',
        ivoryLinen: 'Lino marfil',
        obsidianInk: 'Tinta obsidiana',
      },
      pantsColors: {
        slateDenim: 'Pizarra',
        earthKhaki: 'Caqui',
        forestMoss: 'Musgo',
        charcoalInk: 'Carbón',
        indigoWeave: 'Índigo',
        sandDune: 'Arena duna',
        burgundyCraft: 'Borgoña',
        deepTeal: 'Petróleo',
      },
      backGear: {
        none: 'Sin equipo',
        explorerPack: 'Mochila exploradora',
        travelCape: 'Capa de viajero',
        crystalSatchel: 'Morral de cristales',
        windGliderPack: 'Alas plegadas',
        cartographerScrollPack: 'Mochila de mapas',
        lanternCampPack: 'Mochila con farol',
      },
      footwear: {
        trailBoots: 'Botas de sendero',
        windSneakers: 'Zapatillas de brisa',
        workshopGreaves: 'Botas de taller',
        rangerMoccasins: 'Botines de ruta',
        highExplorerBoots: 'Botas altas',
        ridgeSandals: 'Sandalias de risco',
        oxfordShoes: 'Zapatos Oxford',
        canvasHighTops: 'Tenis altos',
        buckleLoafers: 'Mocasines de hebilla',
        armoredStriders: 'Botas de guardián',
      },
      accessories: {
        none: 'Ninguno',
        windGoggles: 'Gafas de viento',
        darioCompass: 'Brújula de Darío',
        greenScarf: 'Pañuelo verde',
        scholarGlasses: 'Lentes de lectura',
        explorerHat: 'Sombrero viajero',
        headband: 'Cinta de viento',
        workshopBeret: 'Boina de taller',
        crystalEarrings: 'Aretes de cristal',
        bandanaNeckerchief: 'Pañuelo al cuello',
      },
      materials: {
        matteCloth: 'Tela mate',
        wovenCanvas: 'Lona tejida',
        craftLeather: 'Cuero artesanal',
        polishedTrim: 'Detalles pulidos',
        mountainWool: 'Lana de montaña',
        quiltedLinen: 'Lino acolchado',
        agedSuede: 'Gamuza curtida',
      },
    },
    studio3d: {
      modeLabel3d: 'Estudio 3D modular procedural',
      canvasAria: 'Vista previa 3D interactiva de {{playerName}}',
      dragHint: 'Arrastra 360°',
      loading: 'Cargando estudio 3D de Mito bajo demanda…',
    },
  },
  continueScreen: {
    heading: 'Continuar · Guardado demo',
    subheading: 'Tres ranuras locales de demostración (IndexedDB · sin servidor)',
    pendingNotice:
      'MODO LOCAL: estas ranuras se guardan en este navegador (IndexedDB con respaldo seguro). Inicia sesión en Cuenta para sincronizar tus partidas con el servidor.',
    slotTitle: 'Ranura {{slot}}',
    occupiedStatus: 'Guardado demo',
    emptyStatus: 'Vacía',
    activeSlotTag: 'Ranura activa en sesión demo',
    syncLocalOnly: 'Solo local · DEMO',
    revisionLabel: 'rev. {{rev}}',
    demoChapter: 'Cap. 1 · Aldea Brisa (muestra)',
    companionsLabel: 'Compañeros activos: {{count}} / 3',
    playtimeLabel: 'Tiempo de muestra: {{minutes}} min',
    emptyDetail: 'Ranura libre. Puedes guardar aquí el perfil actual de {{playerName}}.',
    loadingNotice: 'Cargando ranuras locales de demostración...',
    storageIndexedDb: 'Almacenamiento local: IndexedDB activo (solo en este dispositivo)',
    storageFallback:
      'Almacenamiento local: respaldo compatible (IndexedDB no disponible)',
    loadCta: 'Cargar',
    saveHereCta: 'Guardar perfil actual',
    overwriteCta: 'Sobrescribir',
    deleteCta: 'Eliminar',
    confirmDeletePrompt:
      '¿Eliminar la ranura demo {{slot}}? Esta acción borra solo los datos locales de prueba.',
    confirmDeleteCta: 'Confirmar eliminación',
    confirmOverwritePrompt:
      '¿Sobrescribir la ranura {{slot}} con el perfil actual de {{playerName}}?',
    confirmOverwriteCta: 'Confirmar sobrescritura',
    cancelCta: 'Cancelar',
    resetSeedsCta: 'Restablecer muestras demo',
    confirmResetPrompt: '¿Restaurar las 3 ranuras al estado inicial de muestra?',
    confirmResetCta: 'Restaurar muestras',
    loadedFeedback:
      'Ranura demo {{slot}} cargada: explorador {{playerName}} listo en Nueva aventura y Creador.',
    savedFeedback:
      'Perfil de {{playerName}} guardado localmente en la ranura demo {{slot}}.',
    deletedFeedback: 'Ranura demo {{slot}} eliminada localmente.',
    resetFeedback: 'Ranuras de demostración restauradas al estado inicial.',
    openAdventureCta: 'Ir a Nueva aventura',
  },
  accountMock: {
    heading: 'Acceso de cuenta · Maqueta DEMO',
    subheading: 'Vista previa de flujo UX (sin autenticación real ni contraseñas)',
    demoBanner:
      'VISTA DEMO LOCAL: esta vista previa no almacena contraseñas ni abre sesiones reales. Usa la pestaña Cuenta Real para autenticación Argon2id y MFA.',
    tabs: {
      login: 'Iniciar sesión',
      register: 'Crear cuenta',
      recovery: 'Recuperar acceso',
    },
    handleLabel: 'Nombre de cuenta (muestra ficticia)',
    handlePlaceholder: 'ej. explorador_brisa',
    emailLabel: 'Correo de recuperación (solo maqueta)',
    emailPlaceholder: 'demo@ejemplo.invalido',
    passwordNotice:
      'Campo de contraseña omitido en esta vista demo; usa Cuenta Real para autenticación real.',
    submitLoginCta: 'Simular vista de sesión demo',
    submitRegisterCta: 'Simular alta demo',
    submitRecoveryCta: 'Simular solicitud de recuperación',
    validationError:
      'Introduce un alias de muestra de al menos 3 caracteres (sin espacios ni contraseñas).',
    demoResultLogin:
      'Vista previa completada para alias ficticio "{{handle}}". No se ha creado sesión real ni cookie.',
    demoResultRegister:
      'Flujo demo revisado para "{{handle}}". Usa Cuenta Real para registro validado en servidor.',
    demoResultRecovery:
      'Flujo demo de recuperación revisado. Usa Cuenta Real para recuperación en servidor.',
  },
  adminMock: {
    heading: 'Panel de administración · Maqueta DEMO',
    subheading: 'Indicadores sintéticos agregados · Sin motor 3D · Sin datos personales',
    demoBanner:
      'MODO DEMO · DATOS 100 % SINTÉTICOS: las cifras no representan jugadores reales ni se mezclan con partidas locales. Usa el panel Admin Real con RBAC y MFA para datos en vivo.',
    breadcrumb: 'PERCEPTRON Admin (DEMO) / Métricas sintéticas',
    lastUpdatedLabel: 'Última actualización sintética: {{timestamp}}',
    exportCsvCta: 'Exportar reporte CSV (DEMO)',
    exportSuccess:
      'Reporte agregado sintético descargado (encabezado DEMO_SYNTHETIC_DATA).',
    roleSection: 'Rol simulado (vista previa RBAC)',
    roles: {
      analyst: 'Analista (agregados)',
      support: 'Soporte limitado',
      editor: 'Editor de catálogo',
      admin: 'Administrador (maqueta)',
    },
    rolePermissions: {
      analyst:
        'Solo lectura de indicadores agregados y exportación sin identificadores personales.',
      support:
        'Consulta seudónima de eventos técnicos recientes; sin acceso a credenciales ni edición de progreso.',
      editor: 'Revisión de progreso por territorios y balance de los siete Primarios.',
      admin:
        'Vista consolidada de auditoría simulada; el panel Admin Real exige MFA TOTP obligatorio en servidor.',
    },
    filters: {
      rangeLabel: 'Rango',
      localeLabel: 'Idioma',
      versionLabel: 'Versión',
      allLocales: 'Todos',
      allVersions: 'Todas',
      range7d: '7 días',
      range30d: '30 días',
      range90d: '90 días',
    },
    originServer: 'Verificado por servidor (simulado)',
    originClient: 'Reportado por cliente (simulado)',
    kpis: {
      registered: 'Jugadores registrados (demo)',
      active: 'Jugadores activos (≥1 sesión)',
      saves: 'Partidas guardadas (demo)',
      avgSession: 'Tiempo medio de sesión',
      introRate: 'Finalización de intro',
      errorRate: 'Tasa de error cliente',
      minutesUnit: 'min',
    },
    sections: {
      territoriesTitle: 'Progreso sintético por territorio',
      territoriesNote:
        'Cifras ficticias distribuidas en los cinco territorios del canon (42 capítulos).',
      agentsTitle: 'Uso y formas de los siete Primarios',
      agentsNote:
        'Catálogo cerrado a los 7 Primarios canónicos (Núcleo / Especialista / Maestro) y sesiones de Workshop.',
      eventsTitle: 'Catálogo reciente de eventos sintéticos',
      eventsNote:
        'Identificadores seudónimos; sin contraseñas, teclas ni nombres reales de avatar.',
      emptyEvents:
        'No hay eventos sintéticos para la combinación actual de idioma y versión.',
    },
    table: {
      agent: 'Agente',
      domain: 'Dominio',
      usage: 'Uso activo',
      avgLevel: 'Nivel medio',
      forms: 'Núcleo / Esp. / Maestro',
      workshop: 'Workshop',
      eventType: 'Evento',
      origin: 'Origen',
      pseudoId: 'ID seudónimo',
      localeVersion: 'Idioma / Versión',
      timestamp: 'Fecha UTC',
    },
    territories: {
      breeze: 'Territorios de Brisa',
      central: 'Tierras Centrales',
      celestial: 'Cordillera Celeste',
      threshold: 'Tierras del Umbral',
      silence: 'Tierras del Silencio',
    },
    domains: {
      information: 'Información',
      perception: 'Percepción',
      action: 'Acción',
      memory: 'Memoria',
      compute: 'Energía y cómputo',
      reasoning: 'Razonamiento',
      learning: 'Aprendizaje',
    },
    events: {
      sessionStarted: 'Inicio de sesión sintético registrado',
      introCompleted: 'Introducción narrativa completada',
      characterCreated: 'Perfil modular validado y creado',
      saveSynced: 'Snapshot de partida sincronizado (demo)',
      encounterCompleted: 'Encuentro con Eco resuelto',
      minigameCompleted: 'Minijuego de sincronización completado',
      trainingCompleted: 'Actividad de Workshop finalizada',
      clientError: 'Advertencia técnica recuperable en cliente',
    },
  },
  settings: {
    heading: 'Configuración',
    subheading: 'Preferencias locales, calidad visual y accesibilidad',
    languageSection: 'Idioma de la interfaz',
    languageHelp:
      'Catálogos separados en cinco idiomas con carga diferida de fuentes japonesas y devanagari.',
    accessibilitySection: 'Accesibilidad y lectura',
    reducedMotionLabel: 'Reducir movimiento',
    reducedMotionDesc:
      'Detiene la rotación de los molinos, el desplazamiento de nubes y las partículas del fondo.',
    highContrastLabel: 'Alto contraste',
    highContrastDesc:
      'Refuerza los bordes dorados, los marcos de cristal y el contraste del texto para máxima legibilidad.',
    textScaleLabel: 'Tamaño de texto',
    textScaleNormal: 'Normal',
    textScaleLarge: 'Grande',
    themeSection: 'Modo de interfaz (Neumorfismo)',
    themeDesc:
      'Alterna entre la estética Neumórfica Oscura y Clara en todos los paneles, botones, formularios y el cielo procedural.',
    themes: {
      dark: 'Oscuro',
      light: 'Claro',
    },
    paletteSection: 'Vista previa de paleta (Dirección de Arte)',
    paletteDesc:
      'Alterna las tres paletas Low Poly de alto detalle definidas en la guía artística sobre el fondo procedural.',
    palettes: {
      adventure: 'Aventura',
      dusk: 'Crepúsculo',
      frost: 'Helada',
    },
    audioSection: 'Audio (preferencias provisionales)',
    audioPendingNote:
      'El motor de audio y la banda sonora aún no están implementados; los controles guardan la preferencia local sin simular reproducción.',
    masterVolume: 'Volumen general',
    musicVolume: 'Música',
    sfxVolume: 'Efectos',
    privacySection: 'Privacidad y telemetría (opcional)',
    telemetryConsentLabel: 'Compartir telemetría técnica seudónima',
    telemetryConsentDesc:
      'Desactivada por defecto. Envía únicamente métricas agregadas de progreso y errores técnicos cuando tienes una cuenta activa.',
    telemetryConsentNote:
      'Nunca se recopilan contraseñas, correos, nombres de avatar, teclas ni coordenadas.',
    resetDefaults: 'Restablecer valores',
    savedNotice: 'Preferencias guardadas localmente en este navegador.',
  },
  credits: {
    heading: 'Créditos y alcance',
    subheading: 'PERCEPTRON · Crónica de los Siete Dominios',
    projectSection: 'Identidad del proyecto',
    projectBody:
      'RPG web 3D individual de aventura, exploración y coordinación de compañeros sintéticos. El conocimiento no es el destino: es el camino.',
    canonSection: 'Fuentes de canon y arte',
    canonItems: {
      narrative:
        'Canon narrativo: PerceptronAdventure.pdf (42 capítulos, 5 territorios, 7 Primarios).',
      art: 'Dirección de arte: Low Poly de alto detalle (geometría facetada, madera, piedra y pergamino).',
      plan: 'Planificación: PLAN_MAESTRO_PERCEPTRON.md, AGENTS.md y ADR-001 (tipografías ligeras y pnpm).',
    },
    prototypeSection: 'Edición actual (v1.0.0-beta.1 · 100 % procedural)',
    prototypeBody:
      'Portada, menús, cinco idiomas, intro, creador 3D, 7 Primarios, 5 territorios (26 islas), campaña de 42 capítulos, guardados locales y sincronizados, y backend Fastify + PostgreSQL con RBAC y MFA.',
    i18nSection: 'Internacionalización',
    i18nBody:
      'Español como fuente narrativa base junto a inglés, portugués (pt-BR), japonés e hindi verificados automáticamente por paridad de claves y tokens.',
  },
  pending: {
    authTitle: 'Cuenta y acceso seguro',
    authDetail:
      'Registro, inicio de sesión, recuperación y MFA en backend propio (sin autenticación en P0).',
    syncTitle: 'Sincronización remota y conflictos',
    syncDetail:
      'Guardado versionado en PostgreSQL/Linode con resolución de conflictos multidispositivo.',
    world3dTitle: 'Escena 3D de Aldea Brisa',
    world3dDetail:
      'Escena Three.js 100 % procedural bajo demanda (Low Poly facetado); excluida de portada y panel admin.',
  },
  diorama: {
    ariaLabel:
      'Ilustración Low Poly facetada de Aldea Brisa sobre islas flotantes con colinas verdes, molinos, casas coloridas y agua turquesa',
  },
  techDemo3d: {
    heading: 'Diorama 3D · Aldea Brisa',
    subheading: 'Aldea Brisa Low Poly · 100 % Procedural · InstancedMesh · LOD',
    canvasAria: 'Escena 3D interactiva y procedural de Aldea Brisa',
    controlsAria: 'Controles de calidad, atmósfera y telemetría 3D',
    showControls: 'Mostrar panel',
    hideControls: 'Ocultar panel',
    loadingTitle: 'Generando diorama 3D procedural de Aldea Brisa…',
    loadingBody:
      'El motor WebGL 2, el terreno insular, los edificios y el faro de la Red Raíz se generan de forma procedural bajo demanda para mantener la portada bajo 2 MB.',
    errorTitle: 'No se pudo inicializar WebGL 2',
    errorFallback: 'El navegador no pudo crear el contexto gráfico de Three.js.',
    contextLostNotice: 'Contexto WebGL perdido. Esperando recuperación del navegador…',
    qualityLabel: 'Nivel de calidad',
    qualities: {
      low: 'Baja',
      medium: 'Media',
      high: 'Alta',
    },
    runBenchmarkCta: 'Medir ruta 3D',
    benchmarkRunning: 'Midiendo {{pct}}%',
    resetCameraCta: 'Reiniciar cámara',
    metricsHeading: 'Telemetría real del motor',
    metricP95: 'p95 frame',
    metricDrawCalls: 'Draw calls',
    metricTriangles: 'Triángulos',
    metricInstances: 'Instancias GPU',
    metricGpuResources: 'GPU Geo/Tex',
    metricMemory: 'Memoria JS',
    memoryUnavailable: 'No expuesta por el navegador',
    softwareWebglNote:
      'Renderizador por software detectado (SwiftShader/CPU): sombras dinámicas desactivadas para proteger fluidez.',
    benchmarkDoneTitle: 'Recorrido repetible completado',
    benchmarkDoneStats:
      '{{fps}} FPS prom · mediana {{median}} ms · p95 {{p95}} ms ({{samples}} muestras)',
    cameraHint: 'Arrastra para orbitar · Rueda para acercar · Esc para volver al menú',
    solarCycleLabel: 'Iluminación solar',
    solarAuto: 'Auto',
    solarNoon: 'Mediodía',
    solarGoldenSunset: 'Atardecer dorado',
    solarSliderAria: 'Fase solar entre mediodía soleado y atardecer dorado',
  },
  adminReal: {
    breadcrumb: 'Panel administrativo real · RBAC y auditoría',
    liveBanner:
      'Conectado a API real · Sesión autenticada como {{username}} ({{role}}) con MFA TOTP verificado.',
    heading: 'Consola administrativa',
    subheading:
      'Métricas reales verificadas en servidor, gestión saneada de cuentas, catálogo canónico y registro inmutable de auditoría.',
    sessionLabel: 'Sesión administrativa activa',
    mfaVerifiedBadge: 'MFA TOTP verificado',
    refreshCta: 'Actualizar datos',
    exportCsvCta: 'Exportar CSV',
    exportJsonCta: 'Exportar JSON',
    exportSuccess: 'Reporte {{format}} exportado y registrado en auditoría.',
    openAccountCta: 'Ir a cuenta y MFA',
    tabs: {
      metrics: 'Métricas',
      accounts: 'Cuentas',
      content: 'Contenido canónico',
      audit: 'Auditoría',
    },
    gates: {
      loading: 'Verificando sesión administrativa, rol RBAC y estado de MFA…',
      unauthenticatedTitle: 'Autenticación requerida',
      unauthenticatedBody:
        'Inicia sesión con una cuenta de personal autorizada desde la pantalla de Cuenta para acceder al panel administrativo.',
      forbiddenTitle: 'Acceso denegado por RBAC',
      forbiddenBody:
        'Tu rol actual no tiene permisos administrativos en el servidor. Todas las rutas /api/v1/admin/* rechazan cuentas de jugador.',
      mfaTitle: 'MFA TOTP obligatorio',
      mfaBody:
        'Activa y verifica un código TOTP en la pantalla de Cuenta antes de consultar métricas, cuentas o registros de auditoría.',
      networkTitle: 'API administrativa no disponible',
      networkBody:
        'No se pudo contactar con el servidor configurado. Comprueba que la API Fastify esté activa y accesible.',
    },
    filters: {
      rangeLabel: 'Ventana temporal (UTC)',
      range7d: '7 días',
      range30d: '30 días',
      range90d: '90 días',
      rangeAll: 'Todo',
      localeLabel: 'Idioma',
      allLocales: 'Todos los idiomas',
      versionLabel: 'Versión del juego',
      allVersions: 'Todas las versiones',
      sourceLabel: 'Origen de eventos',
      allSources: 'Todos los orígenes',
      sourceServer: 'Verificado por servidor',
      sourceClient: 'Reportado por cliente',
      searchPlaceholder: 'Buscar por nombre de usuario…',
      allRoles: 'Todos los roles',
      actionLabel: 'Acción auditada',
      allActions: 'Todas las acciones',
    },
    kpis: {
      totalAccounts: 'Cuentas registradas',
      activeAccounts: 'Cuentas activas',
      totalSaves: 'Partidas guardadas',
      mfaStaff: 'Personal con MFA',
      activePlayersPeriod: 'Jugadores activos (periodo)',
      serverEvents: 'Eventos verificados',
      clientEvents: 'Eventos reportados',
      clientErrors: 'Errores de cliente',
      activePlayerNote:
        'Jugador activo = sujeto seudónimo único con actividad verificada por servidor.',
    },
    sections: {
      dailyTitle: 'Agregados diarios de telemetría',
      dailyNote:
        'Cifras contrastadas directamente contra PostgreSQL; separación estricta entre eventos verificados por servidor y reportados por cliente.',
      territoriesTitle: 'Progreso por territorio',
      territoriesNote: 'Distribución real de partidas guardadas activas por región.',
      agentsTitle: 'Uso de los 7 Primarios',
      agentsNote: 'Presencia en equipo activo y eventos registrados por cada Primario.',
      accountsTitle: 'Soporte y gobierno de cuentas',
      accountsNote:
        'Vista saneada sin contraseñas, correos de recuperación ni secretos MFA. Toda modificación exige motivo y revoca sesiones activas.',
      contentTitle: 'Catálogo canónico (7 Primarios)',
      contentNote:
        'Referencia inmutable cargada desde canonical_agents junto con la distribución de versiones de contenido e idiomas.',
      versionsTitle: 'Versiones de contenido en partidas',
      localesTitle: 'Distribución de idiomas en perfiles',
      auditTitle: 'Registro de auditoría administrativa',
      auditNote:
        'Historial de lecturas, exportaciones y cambios realizados por personal.',
    },
    table: {
      date: 'Fecha UTC',
      locale: 'Idioma',
      version: 'Versión',
      activePlayers: 'Activos',
      savedGames: 'Guardados',
      serverEvents: 'Servidor',
      clientEvents: 'Cliente',
      errors: 'Errores',
      region: 'Territorio / Región',
      saves: 'Partidas',
      accounts: 'Cuentas',
      introDone: 'Intro completada',
      agent: 'Primario',
      domain: 'Dominio',
      activeSaves: 'En equipo activo',
      recruited: 'Reclutados',
      evolved: 'Evoluciones',
      workshop: 'Taller',
      username: 'Usuario',
      role: 'Rol',
      status: 'Estado',
      mfa: 'MFA',
      slots: 'Ranuras',
      actions: 'Acciones',
      timestamp: 'Fecha UTC',
      actor: 'Actor',
      action: 'Acción',
      resource: 'Recurso',
      details: 'Detalle',
      contentVersion: 'Versión de contenido',
      profiles: 'Perfiles',
    },
    status: {
      active: 'Activa',
      suspended: 'Suspendida',
      mfaOn: 'Activo',
      mfaOff: 'Inactivo',
    },
    accountActions: {
      suspendCta: 'Suspender',
      reactivateCta: 'Reactivar',
      changeRoleCta: 'Cambiar rol',
      reasonLabel: 'Motivo de auditoría (mín. 8 caracteres)',
      reasonPlaceholder: 'Ej.: Revisión de soporte o ajuste de permisos aprobados…',
      confirmCta: 'Confirmar acción',
      cancelCta: 'Cancelar',
      selfProtected: 'Cuenta propia protegida',
      supportPlayerOnly: 'Soporte solo gestiona jugadores',
      updatedSuccess:
        'Cuenta {{username}} actualizada y registrada en auditoría ({{revoked}} sesiones revocadas).',
    },
    empty: {
      daily: 'Sin agregados diarios para los filtros seleccionados.',
      territories: 'Todavía no hay partidas guardadas que coincidan con estos filtros.',
      accounts: 'No se encontraron cuentas con ese criterio.',
      audit: 'No hay registros de auditoría para este filtro.',
      versions: 'Sin versiones registradas todavía.',
    },
  },
  sceneManager: {
    zones: {
      aldea_brisa_casa: {
        name: 'Casa de Mito',
        subtitle: 'Interior · Casa de las Ventanas Verdes · Escritorio de Darío',
      },
      aldea_brisa_plaza: {
        name: 'Plaza Aldea Brisa',
        subtitle: 'Aldea · Molino de las Colinas del Viento y Faro de la Red Raíz',
      },
      sendero_cristales: {
        name: 'Sendero de los Cristales',
        subtitle: 'Ruta · Puente colgante, agujas de resonancia y claro de señal',
      },
    },
    spawns: {
      mito_desk: 'Escritorio de Mito',
      from_plaza: 'Puerta hacia la plaza',
      plaza_beacon: 'Faro de la Red Raíz',
      from_casa: 'Umbral de la Casa de Mito',
      from_sendero: 'Arco norte de Aldea Brisa',
      trailhead: 'Entrada del sendero',
      resonance_clearing: 'Claro de resonancia',
    },
    zoneSectionLabel: 'Zonas jugables (carga diferida)',
    activeZoneBadge: 'Zona activa',
    transitionsMetric: 'Cambios',
    scopesMetric: 'Scopes activos',
    loadTimeMetric: 'Carga zona',
    leakTestCta: 'Verificar sin fugas',
    leakTestRunning: 'Probando zonas…',
    leakTestPass:
      'Sin fugas tras {{transitions}} cambios · ΔGeo {{deltaGeo}} · ΔTex {{deltaTex}} · Scopes {{scopes}}',
    leakTestFail: 'Fuga detectada: {{reasons}}',
    switchingZone: 'Cambiando zona y liberando recursos GPU…',
  },
  interaction: {
    cameraFollowLabel: '3.ª persona',
    cameraOrbitLabel: 'Cámara libre',
    controlsMoveHint:
      'WASD / Flechas caminar · Shift correr · Q/R o arrastrar cámara · E interactuar',
    interactKeyBadge: 'E',
    closeInspectCta: 'Cerrar nota',
    portalBadge: 'Acceso de zona',
    inspectBadge: 'Inspección',
    positionLabel: 'Posición',
    saveSafePointCta: 'Guardar punto seguro',
    savingSafePoint: 'Guardando…',
    safePointSaved: 'Punto seguro guardado: {{zone}} (Ranura {{slot}} · rev. {{rev}})',
    safePointSaveError: 'No se pudo guardar el punto seguro.',
    enterWorldCta: 'Entrar a Aldea Brisa 3D',
    triggers: {
      exitToPlaza: {
        label: 'Puerta hacia Plaza Aldea Brisa',
        action: 'Salir a la plaza',
      },
      enterCasa: {
        label: 'Casa de las Ventanas Verdes (Mito)',
        action: 'Entrar a la casa',
      },
      goToSendero: {
        label: 'Paso hacia el Sendero de los Cristales',
        action: 'Ir al sendero',
      },
      returnToPlaza: {
        label: 'Camino de vuelta a Aldea Brisa',
        action: 'Volver a la plaza',
      },
      darioDesk: {
        label: 'Escritorio de Darío',
        action: 'Examinar libreta',
      },
      homeMap: {
        label: 'Mapa mural del Archipiélago',
        action: 'Consultar Atlas',
      },
      homeWorkbench: {
        label: 'Mesa de trabajo de Mito',
        action: 'Abrir taller',
      },
      homeBed: {
        label: 'Cama de Mito',
        action: 'Descansar',
      },
      homeChest: {
        label: 'Baúl de expedición',
        action: 'Revisar suministros',
      },
      plazaBeacon: {
        label: 'Faro de la Red Raíz',
        action: 'Inspeccionar faro',
      },
      relayArch: {
        label: 'Arco de resonancia del sendero',
        action: 'Leer inscripción',
      },
      isletLookout: {
        label: 'Mirador del islote del este',
        action: 'Observar horizonte',
      },
      windmillTerrace: {
        label: 'Terraza del molino de Aldea Brisa',
        action: 'Revisar molino',
      },
    },
    inspect: {
      darioDesk: {
        title: 'Libreta y mapa de Darío',
        body: 'Entre notas de mantenimiento y trazos incompletos sobre la Red Raíz, destaca una coordenada marcada al norte de Aldea Brisa: el Sendero de los Cristales. La brújula vibra suavemente hacia las Colinas del Viento.',
      },
      homeMap: {
        title: 'Carta mural del Archipiélago Sintético',
        body: 'El mapa trazado a mano por Darío conecta los cinco territorios y las veintiséis islas flotantes del archipiélago. Las rutas marcadas en dorado señalan los nodos de la Red Raíz por explorar.',
      },
      homeWorkbench: {
        title: 'Mesa de calibración doméstica',
        body: 'Herramientas de precisión, tornillo de banco y fragmentos minerales listos para ajustar tus módulos y fortalecer a tus Agentes Primarios antes de partir de expedición.',
      },
      homeBed: {
        title: 'Rincón de descanso',
        body: 'La brisa entra por las contraventanas verdes y el crepitar suave de la chimenea devuelve la calma. Un respiro breve basta para recuperar el foco antes de continuar el viaje.',
      },
      homeChest: {
        title: 'Baúl de suministros de Darío',
        body: 'Guarda cuerdas trenzadas, brújulas de repuesto, frascos de resonancia y cuadernos en blanco para anotar cada descubrimiento en los siete dominios.',
      },
      plazaBeacon: {
        title: 'Faro antiguo de Aldea Brisa',
        body: 'El cristal tallado marca el pulso de la Red Raíz. Aunque su latido lleva días debilitado por la caída de la señal, conserva una resonancia tenue en dirección al Sendero de los Cristales.',
      },
      relayArch: {
        title: 'Arco repetidor de las Colinas del Viento',
        body: 'Dos pilares de basalto enmarcan el claro de resonancia. Los surcos minerales aún guardan carga atmosférica reciente: un rastro claro de que algo —o alguien— cruzó este paso hace poco.',
      },
      isletLookout: {
        title: 'Piedra de vientos del islote oriental',
        body: 'Desde este mirador al otro lado del puente de madera se distinguen las islas flotantes del Archipiélago Sintético. Las corrientes de aire traen un eco constante desde las Colinas del Viento.',
      },
      windmillTerrace: {
        title: 'Molino de las Colinas del Viento',
        body: 'Construido sobre la terraza norte de Aldea Brisa, este molino sintético aprovecha las corrientes ascendentes para abastecer el taller y la plaza. Sus aspas giran con ritmo sereno mientras los postes de madera señalan el parque y el sendero.',
      },
    },
  },
  narrative: {
    ui: {
      npcBadge: 'Conversación',
      dialogueContinue: 'Continuar',
      dialogueClose: 'Terminar',
      dialogueHint: '1–3 elegir · Enter continuar · Esc cerrar',
      journalButton: 'Diario (J)',
      journalTitle: 'Diario de misiones',
      journalActiveTab: 'Activas',
      journalCompletedTab: 'Completadas',
      journalEmptyActive: 'No hay misiones activas en este momento.',
      journalEmptyCompleted: 'Todavía no has completado ninguna misión.',
      journalObjectivesHeading: 'Objetivos',
      journalRewardHeading: 'Recompensa narrativa',
      journalTrackCta: 'Fijar en HUD',
      journalTrackedLabel: 'Fijada',
      journalMainBadge: 'Principal',
      journalSideBadge: 'Secundaria',
      journalStatusActive: 'En curso',
      journalStatusCompleted: 'Completada',
      trackerHeading: 'Objetivo actual',
      trackerEmpty: 'Aldea Brisa en calma · Explora libremente',
      questStartedToast: 'Nueva misión: {{title}}',
      questCompletedToast: 'Misión completada: {{title}}',
      objectiveCompletedToast: 'Objetivo cumplido: {{label}}',
      indicatorQuestObjective: 'Objetivo activo',
      indicatorQuestAvailable: 'Misión disponible',
      indicatorDialogue: 'Disponible para hablar',
      portraitLoading: 'Preparando modelo 3D…',
      portraitAria: 'Modelo 3D procedural de {{name}}',
    },
    npcs: {
      alma: {
        name: 'Alma',
        role: 'Madre de Mito · Artesana de Aldea Brisa',
        triggerLabel: 'Alma',
        triggerAction: 'Hablar con Alma',
      },
      elara: {
        name: 'Elara',
        role: 'Archivista de la Red Raíz',
        triggerLabel: 'Elara',
        triggerAction: 'Hablar con Elara',
      },
    },
    dialogues: {
      almaBeforeDesk: {
        greet:
          'Buenos días, {{playerName}}. El viento cambió antes del amanecer y el faro de la plaza apenas emite pulso. ¿Revisaste ya la libreta que dejó Darío en el escritorio?',
        choiceDesk: '¿Qué anotó Darío antes de marcharse?',
        choiceDario: '¿Crees que la falla de la señal tenga que ver con él?',
        deskHint:
          'Acércate al escritorio del fondo y lee el mapa. Cuando tengas la coordenada, vuelve a hablar conmigo antes de salir a la plaza.',
        darioMemory:
          'Tu padre conocía cada repetidor de las Colinas del Viento mejor que nadie. Si dejó una marca en su libreta, no fue por casualidad.',
      },
      almaAfterDesk: {
        notice:
          'Lo imaginaba, {{playerName}}: la coordenada apunta al Sendero de los Cristales. No salgas sin escuchar primero a Elara junto al faro de la plaza.',
        choiceReady: 'Saldré a la plaza a buscar a Elara ahora mismo.',
        choiceSignal: '¿Por qué es tan urgente revisar ese repetidor?',
        explainNetwork:
          'Sin la Red Raíz estable, los molinos y los puentes de Aldea Brisa pierden guía. Elara lleva toda la mañana midiendo el pulso del faro y sabrá qué rastro seguir.',
        sendToElara:
          'Cruza la puerta hacia la plaza y habla con Elara. Llévate buen paso y cuídate en las alturas del sendero.',
      },
      almaFollowup: {
        encourage:
          'Elara te espera junto al faro de la plaza. Cuando llegues al Sendero de los Cristales, observa bien el arco de basalto.',
        afterRelay:
          'Ese rastro atmosférico en el arco repetidor confirma que algo despertó más allá de la aldea. Pronto el viento traerá nuevas respuestas.',
      },
      elaraIntro: {
        beaconReading:
          'Me alegra verte por aquí, {{playerName}}. El faro de la Red Raíz perdió casi toda su resonancia al amanecer, pero un eco limpio sigue llegando desde el Sendero de los Cristales.',
        trailBrief:
          'Necesito que subas al arco repetidor del sendero y verifiques la inscripción. Antes de partir, ¿podrías ayudarme también con una medición rápida del viento en el faro y el islote del este?',
        choiceAcceptSurvey: 'Sí, tomaré las dos lecturas de viento antes de avisarte.',
        choiceFocusTrail: 'Primero iré al Sendero de los Cristales; luego hablamos.',
        surveyAccepted:
          'Gracias. Examina el faro central y cruza el puente de madera hacia la piedra de vientos del islote oriental. Cuando termines, vuelve conmigo.',
        trailFarewell:
          'Entendido. El paso hacia el Sendero de los Cristales está al noreste de la plaza. Si luego te sobra tiempo, mi estudio del viento seguirá abierto.',
      },
      elaraSurveyTurnIn: {
        receiveReadings:
          'Lecturas recibidas: el pulso del faro y el eco del islote coinciden en la misma frecuencia atmosférica que baja de las Colinas del Viento.',
        confirmNimbo:
          'Buen trabajo de campo. Con estos datos en el archivo de la Red Raíz podremos rastrear con claridad qué despierta más allá del sendero.',
      },
      elaraFollowup: {
        offerSurveyAgain:
          'Las corrientes sobre la plaza siguen estables. ¿Te animas a ayudarme con las dos lecturas de viento en el faro y el islote del este?',
        choiceLater: 'En otro momento, gracias.',
        statusCheck:
          'El archivo de Aldea Brisa está al día. El paso norte al Sendero de los Cristales y el puente del islote oriental siguen despejados.',
      },
    },
    quests: {
      aldeaSignal: {
        title: 'El pulso de Aldea Brisa',
        summary:
          'La señal de la Red Raíz se debilita en Aldea Brisa. Revisa el mapa de Darío, coordina con Alma y Elara, y sigue el eco hasta el arco repetidor del Sendero de los Cristales.',
        reward: 'Coordenadas de resonancia registradas en el diario de Aldea Brisa',
        objectives: {
          inspectDesk: {
            label: 'Examinar la libreta de Darío en el escritorio',
            hint: 'Acércate al escritorio en la Casa de Mito y pulsa E.',
          },
          talkAlma: {
            label: 'Hablar con Alma sobre las coordenadas',
            hint: 'Conversa con Alma dentro de la Casa de Mito.',
          },
          talkElara: {
            label: 'Consultar a Elara en la Plaza Aldea Brisa',
            hint: 'Sal a la plaza y busca a Elara cerca del faro central.',
          },
          inspectRelay: {
            label: 'Inspeccionar el arco repetidor del Sendero de los Cristales',
            hint: 'Toma el paso norte desde la plaza y cruza el puente colgante.',
          },
        },
      },
      windSurvey: {
        title: 'Lecturas del viento oriental',
        summary:
          'Elara necesita contrastar el pulso debilitado del faro central con la corriente que llega al mirador del islote del este.',
        reward: 'Nota de archivo de la Red Raíz firmada por Elara',
        objectives: {
          inspectBeacon: {
            label: 'Inspeccionar el faro central de la plaza',
            hint: 'Acércate a la base del faro antiguo en Plaza Aldea Brisa.',
          },
          inspectIslet: {
            label: 'Observar la piedra de vientos del islote oriental',
            hint: 'Cruza el puente de madera al este de la plaza.',
          },
          reportElara: {
            label: 'Entregar ambas lecturas a Elara',
            hint: 'Regresa con Elara en Plaza Aldea Brisa.',
          },
        },
      },
    },
  },
  minimap: {
    ariaLabel: 'Brújula y minimapa de zona',
    mapAria: 'Minimapa táctico de la zona actual',
    toggleKey: 'M',
    collapseAria: 'Plegar minimapa',
    expandAria: 'Expandir minimapa',
    distanceMeters: '{{meters}} m',
    viaPortal: 'Vía {{portal}}',
    legendPortal: 'Paso',
    legendNpc: 'NPC',
    legendInspect: 'Punto',
    cardinals: {
      N: 'N',
      NE: 'NE',
      E: 'E',
      SE: 'SE',
      S: 'S',
      SW: 'SO',
      W: 'O',
      NW: 'NO',
    },
  },
} as const satisfies TranslationCatalog;
