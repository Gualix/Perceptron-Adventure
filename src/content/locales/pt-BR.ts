import type { TranslationCatalog } from '../../core/i18n';

export const ptBrCatalog = {
  brand: {
    title: 'PERCEPTRON',
    subtitle: 'Crônica dos Sete Domínios',
    archipelago: 'O Arquipélago Sintético',
  },
  common: {
    backToMenu: 'Voltar ao menu',
    returnToSplash: 'Tela de apresentação',
    languageLabel: 'Idioma',
    languageAria: 'Selecionar idioma da interface',
    provisionalMarker: 'Protótipo E05 · Salvamento demo e admin mock',
    pendingLabel: 'Pendente',
    demoDataLabel: 'Dados fictícios de amostra',
    close: 'Fechar',
    reset: 'Redefinir',
    enabled: 'Ativado',
    disabled: 'Desativado',
    stageTag: 'Etapa {{stage}}',
  },
  prototype: {
    originVillage: 'Aldeia Brisa',
    protagonistRole: 'Explorador de Aldeia Brisa · 18 anos',
  },
  splash: {
    premise:
      'Há trinta anos, uma Tempestade de Ruído separou as ilhas do Arquipélago Sintético. A antiga rede deixou de conectar seus habitantes e os sete Primários se dispersaram. Em Aldeia Brisa, um jovem explorador descobre um sinal que pode devolver ao mundo suas conexões e revelar a verdade sobre a expedição de seu pai. A aventura começa com uma pergunta, não com uma resposta.',
    enterCta: 'Entrar no menu',
    keyboardHint: 'Pressione Enter ou Espaço para entrar no menu principal',
    scopeNote: 'Protótipo visual navegável · Gráficos 100% procedurais sob demanda',
  },
  menu: {
    premiseShort:
      'Trinta anos após a Tempestade de Ruído, um sinal desperta em Aldeia Brisa. Reúna os sete Primários e descubra o que aconteceu com a expedição de Darío.',
    navAria: 'Menu principal de PERCEPTRON',
    actions: {
      newAdventure: 'Nova aventura',
      continue: 'Continuar',
      settings: 'Configurações',
      credits: 'Créditos',
    },
    descriptions: {
      newAdventure: 'Ver introdução narrativa e personalizar {{playerName}}',
      continue: 'Carregar, salvar ou excluir espaços locais demo (IndexedDB)',
      settings: 'Idioma, acessibilidade, redução de movimento e prévia de paleta',
      credits: 'Cânone narrativo, direção de arte, escopo E05 e notas técnicas',
    },
    mockLinks: {
      techDemo3d: 'Diorama 3D de Aldeia Brisa',
      accountMock: 'Acesso (Maquete DEMO)',
      adminMock: 'Painel Admin (Mock)',
    },
    keyboardHint: '↑↓ ou Tab para navegar · Enter para abrir · Esc para voltar',
  },
  newAdventure: {
    heading: 'Nova aventura',
    subheading: 'Etapa E05 · Intro, avatar e espaços locais de demonstração',
    protagonistHeading: 'Protagonista configurado',
    protagonistBio:
      'Explorador atual: {{playerName}}. Parte da Casa das Janelas Verdes com o caderno e o instrumento de navegação de Darío.',
    customizationNotice:
      'Você pode alterar nome e aparência modular a qualquer momento sem vantagens ou desvantagens físicas.',
    profileSavedTag: 'Perfil salvo localmente neste navegador',
    profileDefaultTag: 'Perfil inicial (ainda não confirmado)',
    startIntroCta: 'Iniciar introdução',
    replayIntroCta: 'Repetir introdução',
    customizeCta: 'Personalizar protagonista',
    demoSavesCta: 'Gerenciar espaços demo',
    chapterPreviewHeading: 'Ponto de partida previsto',
    chapterPreviewTitle: 'Parte I · O despertar — Aldeia Brisa',
    chapterPreviewBody:
      'Certa manhã, os moinhos sintéticos das Colinas do Vento param de girar e o antigo terminal emite lampejos laranjas vindos da Trilha dos Cristais.',
    pendingHeading: 'Módulos pendentes de etapas futuras',
    pendingSummary:
      'Este protótipo não simula contas reais, senhas nem carregamento do mundo 3D. Cada módulo abaixo pertence a uma etapa futura:',
    startBlockedNote:
      'A chegada jogável em 3D à Aldeia Brisa será habilitada após o teste técnico 3D (E08) e a cena de Aldeia Brisa (E18).',
  },
  intro: {
    heading: 'Prólogo · Quando as ilhas deixaram de cantar',
    stepCounter: 'Cena {{current}} de {{total}}',
    skipCta: 'Pular introdução',
    previousCta: 'Anterior',
    nextCta: 'Próxima',
    finishCta: 'Ir para o criador do protagonista',
    autoPlayOn: 'Avanço automático: ativado',
    autoPlayOff: 'Avanço automático: pausado',
    keyboardHint: '← → para mudar de cena · Espaço para pausar · Esc para voltar',
    segments: {
      archipelago: {
        title: '1. O mundo sobre as nuvens',
        subtitle:
          'Durante séculos, as comunidades do Arquipélago Sintético construíram lares sobre colinas verdes suspensas no céu, unindo natureza e tecnologia.',
        caption:
          'Era da Descoberta · Ilhas flutuantes sustentadas por minerais energéticos',
      },
      sevenDomains: {
        title: '2. O Pacto dos Sete Domínios',
        subtitle:
          'Os pesquisadores entenderam que nenhum conhecimento basta sozinho. Nasceram sete Agentes Primários — Nimbo, Pixel, Nodo, Prisma, Crono, Vector e Lumo — coordenados por NEXO.',
        caption: 'Era da Convergência · Elara Lumen, Aster Varen e a Rede Raiz',
      },
      stormOfNoise: {
        title: '3. A Tempestade de Ruído',
        subtitle:
          'Há trinta anos, decisões precipitadas romperam o equilíbrio. A Rede Raiz se fragmentou, estações se apagaram e os sete Primários se dispersaram pelo arquipélago.',
        caption: 'Ano 0 · Silêncio nas rotas aéreas e separação dos Núcleos',
      },
      darioExpedition: {
        title: '4. A Casa das Janelas Verdes',
        subtitle:
          'Em Aldeia Brisa, Darío partiu há três anos seguindo pistas sobre NEXO e nunca retornou. Sua última mensagem trouxe apenas poucas palavras e uma coordenada incompleta.',
        caption: 'Ano 27 · O caderno de rotas e a bússola do cartógrafo',
      },
      firstSignal: {
        title: '5. O primeiro sinal',
        subtitle:
          'Hoje os moinhos das Colinas do Vento pararam. O antigo terminal da praça pisca em laranja na direção da Trilha dos Cristais. A aventura começa com uma pergunta.',
        caption: 'Ano 30 · O despertar em Aldeia Brisa',
      },
    },
  },
  creator: {
    heading: 'Criador do protagonista',
    subheading: 'Nome Unicode e estúdio 3D modular 100% procedural',
    previewNote:
      'Estúdio 3D modular procedural sob demanda (Three.js Low Poly). Todas as escolhas são estéticas e sem impacto em atributos.',
    viewAngles: {
      front: 'Frente',
      threeQuarter: '3/4',
      back: 'Costas',
    },
    zoomLabel: 'Zoom',
    nameLabel: 'Nome do explorador',
    nameHint:
      'Entre 2 e 20 caracteres Unicode (es, en, pt-BR, ja, hi). Sem tags HTML nem e-mails pessoais.',
    graphemeCount: '{{count}} / {{max}} caracteres',
    useCanonicalName: 'Usar Mito',
    randomizeCta: 'Aleatório',
    resetMitoCta: 'Restaurar Mito',
    confirmCta: 'Confirmar e salvar explorador',
    replayIntroCta: 'Repetir introdução',
    confirmedBanner:
      'Perfil salvo localmente para {{playerName}}. A configuração permanece ao recarregar; Aldeia Brisa 3D chegará na etapa E18.',
    tabs: {
      faceHair: 'Rosto e cabelo',
      clothing: 'Vestuário',
      gear: 'Equipamento',
      finish: 'Acabamento',
    },
    poses: {
      idle: 'Repouso',
      walk: 'Andar',
      run: 'Correr',
    },
    sections: {
      hairstyle: 'Penteado',
      hairColor: 'Cor do cabelo',
      eyebrowStyle: 'Sobrancelhas',
      facialFeature: 'Detalhe facial',
      eyeColor: 'Cor dos olhos',
      skinTone: 'Tom de pele',
      outfit: 'Vestimenta',
      pantsColor: 'Calça',
      backGear: 'Mochila / Capa',
      materialFinish: 'Acabamento de material',
      footwear: 'Calçado',
      accessory: 'Acessório',
    },
    validation: {
      empty: 'Digite um nome para o explorador antes de confirmar.',
      tooShort: 'O nome deve ter pelo menos {{min}} caracteres.',
      tooLong: 'O nome não pode ultrapassar {{max}} caracteres.',
      forbiddenCharacters:
        'Evite caracteres de controle ou símbolos reservados como <, >, {, }, [ ou ].',
      personalInfo:
        'Não utilize endereços de e-mail ou links da web como nome do personagem.',
    },
    options: {
      hairstyles: {
        mitoSpiky: 'Brisa clássico',
        shortCurly: 'Cacheado curto',
        wavyShoulder: 'Ondulado médio',
        braidedCrown: 'Trança viajante',
        croppedFade: 'Corte curto',
        highPonytail: 'Rabo alto',
        sidePartBob: 'Corte lateral',
        twinBuns: 'Coques duplos',
      },
      hairColors: {
        jetBlack: 'Preto intenso',
        warmChestnut: 'Castanho',
        copperRust: 'Cobre',
        sunlitGold: 'Dourado',
        silverMist: 'Prateado',
        deepIndigo: 'Índigo',
        forestTeal: 'Turquesa brisa',
        roseAuburn: 'Mogno rosado',
      },
      eyebrows: {
        classic: 'Clássicas',
        determined: 'Determinadas',
        arched: 'Arqueadas',
        thick: 'Cheias',
      },
      facialFeatures: {
        none: 'Natural',
        freckles: 'Sardas suaves',
        bandaid: 'Curativo de trilha',
        rosyCheeks: 'Bochechas rosadas',
        windMark: 'Marca do vento',
        shortBeard: 'Barba curta',
      },
      eyeColors: {
        breezeGreen: 'Verde brisa',
        warmAmber: 'Âmbar',
        skyBlue: 'Azul celeste',
        hazelEarth: 'Avelã',
        violetPrism: 'Violeta',
        obsidianSpark: 'Ônix',
      },
      skinTones: {
        porcelain: 'Claro frio',
        warmPeach: 'Claro quente',
        goldenOlive: 'Oliva dourado',
        caramelTan: 'Caramelo',
        richUmber: 'Âmbar escuro',
        deepEspresso: 'Ébano quente',
      },
      outfits: {
        breezeJacket: 'Jaqueta de Aldeia Brisa',
        cartographerTunic: 'Túnica de cartógrafo',
        workshopOveralls: 'Macacão do Workshop',
        hillsPoncho: 'Poncho das colinas',
        skyVest: 'Colete de aviador',
        guardianCoat: 'Casaco de guardião',
      },
      pantsColors: {
        slateDenim: 'Ardósia',
        earthKhaki: 'Cáqui',
        forestMoss: 'Musgo',
        charcoalInk: 'Carvão',
        indigoWeave: 'Índigo',
      },
      backGear: {
        none: 'Sem equipamento',
        explorerPack: 'Mochila exploradora',
        travelCape: 'Capa de viajante',
        crystalSatchel: 'Bolsa de cristais',
        windGliderPack: 'Asas dobradas',
      },
      footwear: {
        trailBoots: 'Botas de trilha',
        windSneakers: 'Tênis de brisa',
        workshopGreaves: 'Botas de oficina',
        rangerMoccasins: 'Botinas de rota',
      },
      accessories: {
        none: 'Nenhum',
        windGoggles: 'Óculos de vento',
        darioCompass: 'Bússola de Darío',
        greenScarf: 'Lenço verde',
        scholarGlasses: 'Óculos de leitura',
        explorerHat: 'Chapéu explorador',
        headband: 'Faixa do vento',
      },
      materials: {
        matteCloth: 'Tecido fosco',
        wovenCanvas: 'Lona tecida',
        craftLeather: 'Couro artesanal',
        polishedTrim: 'Acabamento polido',
      },
    },
    studio3d: {
      modeLabel3d: 'Estúdio 3D modular procedural',
      canvasAria: 'Prévia 3D interativa de {{playerName}}',
      dragHint: 'Arraste 360°',
      loading: 'Carregando estúdio 3D de Mito sob demanda…',
    },
  },
  continueScreen: {
    heading: 'Continuar · Salvamento demo',
    subheading: 'Três espaços locais de demonstração (IndexedDB · sem servidor)',
    pendingNotice:
      'MODO DEMO: estes espaços são salvos localmente neste navegador (IndexedDB com fallback seguro) usando dados provisórios. A sincronização em Linode e resolução de conflitos chegam na etapa E11.',
    slotTitle: 'Espaço {{slot}}',
    occupiedStatus: 'Salvamento demo',
    emptyStatus: 'Vazio',
    activeSlotTag: 'Espaço ativo na sessão demo',
    syncLocalOnly: 'Apenas local · DEMO',
    revisionLabel: 'rev. {{rev}}',
    demoChapter: 'Cap. 1 · Aldeia Brisa (amostra)',
    companionsLabel: 'Companheiros ativos: {{count}} / 3',
    playtimeLabel: 'Tempo de amostra: {{minutes}} min',
    emptyDetail: 'Espaço livre. Você pode salvar aqui o perfil atual de {{playerName}}.',
    loadingNotice: 'Carregando espaços locais de demonstração...',
    storageIndexedDb: 'Armazenamento local: IndexedDB ativo (apenas neste dispositivo)',
    storageFallback: 'Armazenamento local: fallback compatível (IndexedDB indisponível)',
    loadCta: 'Carregar',
    saveHereCta: 'Salvar perfil atual',
    overwriteCta: 'Sobrescrever',
    deleteCta: 'Excluir',
    confirmDeletePrompt:
      'Excluir o espaço demo {{slot}}? Esta ação apaga apenas dados locais de teste.',
    confirmDeleteCta: 'Confirmar exclusão',
    confirmOverwritePrompt:
      'Sobrescrever o espaço {{slot}} com o perfil atual de {{playerName}}?',
    confirmOverwriteCta: 'Confirmar sobrescrita',
    cancelCta: 'Cancelar',
    resetSeedsCta: 'Restaurar amostras demo',
    confirmResetPrompt: 'Restaurar os 3 espaços para o estado inicial de amostra?',
    confirmResetCta: 'Restaurar amostras',
    loadedFeedback:
      'Espaço demo {{slot}} carregado: explorador {{playerName}} pronto em Nova aventura e Criador.',
    savedFeedback: 'Perfil de {{playerName}} salvo localmente no espaço demo {{slot}}.',
    deletedFeedback: 'Espaço demo {{slot}} excluído localmente.',
    resetFeedback: 'Espaços de demonstração restaurados ao estado inicial.',
    openAdventureCta: 'Ir para Nova aventura',
  },
  accountMock: {
    heading: 'Acesso à conta · Maquete DEMO',
    subheading: 'Prévia de fluxo UX (sem autenticação real nem senhas)',
    demoBanner:
      'MAQUETE DEMO SEM SEGURANÇA REAL: esta tela não cria contas, não armazena senhas nem inicia sessões reais. A autenticação em servidor próprio chega na etapa E10.',
    tabs: {
      login: 'Entrar',
      register: 'Criar conta',
      recovery: 'Recuperar acesso',
    },
    handleLabel: 'Nome de conta (amostra fictícia)',
    handlePlaceholder: 'ex. explorador_brisa',
    emailLabel: 'E-mail de recuperação (apenas maquete)',
    emailPlaceholder: 'demo@exemplo.invalido',
    passwordNotice:
      'Campo de senha omitido deliberadamente no protótipo P0 para evitar coletar credenciais reais.',
    submitLoginCta: 'Simular fluxo de sessão demo',
    submitRegisterCta: 'Simular cadastro demo',
    submitRecoveryCta: 'Simular recuperação',
    validationError:
      'Informe um apelido fictício de pelo menos 3 caracteres (sem espaços nem senhas).',
    demoResultLogin:
      'Prévia concluída para o apelido fictício "{{handle}}". Nenhuma sessão real ou cookie foi criado.',
    demoResultRegister:
      'Fluxo de cadastro revisado para "{{handle}}". Na E10 será validado no servidor com hash seguro.',
    demoResultRecovery:
      'Fluxo de recuperação revisado. Na E10 enviará link único por provedor autorizado.',
  },
  adminMock: {
    heading: 'Painel administrativo · Maquete DEMO',
    subheading: 'Indicadores sintéticos agregados · Sem motor 3D · Sem dados pessoais',
    demoBanner:
      'MODO DEMO · DADOS 100% SINTÉTICOS: os números não representam jogadores reais nem se misturam com partidas locais. O painel autorizado com RBAC e MFA chega na etapa E13.',
    breadcrumb: 'PERCEPTRON Admin (DEMO) / Métricas sintéticas',
    lastUpdatedLabel: 'Última atualização sintética: {{timestamp}}',
    exportCsvCta: 'Exportar relatório CSV (DEMO)',
    exportSuccess: 'Relatório agregado sintético baixado (marcado DEMO_SYNTHETIC_DATA).',
    roleSection: 'Perfil simulado (prévia RBAC)',
    roles: {
      analyst: 'Analista (agregados)',
      support: 'Suporte limitado',
      editor: 'Editor de catálogo',
      admin: 'Administrador (mock)',
    },
    rolePermissions: {
      analyst:
        'Somente leitura de indicadores agregados e exportação sem identificadores pessoais.',
      support:
        'Consulta pseudônima de eventos técnicos recentes; sem credenciais nem edição direta de progresso.',
      editor: 'Revisão de progresso por territórios e equilíbrio dos sete Primários.',
      admin:
        'Visão consolidada de auditoria simulada; em produção exige MFA obrigatório no servidor (E10/E13).',
    },
    filters: {
      rangeLabel: 'Período',
      localeLabel: 'Idioma',
      versionLabel: 'Versão',
      allLocales: 'Todos',
      allVersions: 'Todas',
      range7d: '7 dias',
      range30d: '30 dias',
      range90d: '90 dias',
    },
    originServer: 'Verificado pelo servidor (simulado)',
    originClient: 'Reportado pelo cliente (simulado)',
    kpis: {
      registered: 'Jogadores registrados (demo)',
      active: 'Jogadores ativos (≥1 sessão)',
      saves: 'Partidas salvas (demo)',
      avgSession: 'Tempo médio de sessão',
      introRate: 'Conclusão da intro',
      errorRate: 'Taxa de erro cliente',
      minutesUnit: 'min',
    },
    sections: {
      territoriesTitle: 'Progresso sintético por território',
      territoriesNote:
        'Números fictícios distribuídos pelos cinco territórios do cânone (42 capítulos).',
      agentsTitle: 'Uso e formas dos sete Primários',
      agentsNote:
        'Catálogo restrito aos 7 Primários canônicos (Núcleo / Especialista / Mestre) e sessões do Workshop.',
      eventsTitle: 'Catálogo recente de eventos sintéticos',
      eventsNote: 'Apenas IDs pseudônimos; sem senhas, teclas nem nomes reais de avatar.',
      emptyEvents:
        'Nenhum evento sintético corresponde à combinação atual de idioma e versão.',
    },
    table: {
      agent: 'Agente',
      domain: 'Domínio',
      usage: 'Uso ativo',
      avgLevel: 'Nível médio',
      forms: 'Núcleo / Esp. / Mestre',
      workshop: 'Workshop',
      eventType: 'Evento',
      origin: 'Origem',
      pseudoId: 'ID pseudônimo',
      localeVersion: 'Idioma / Versão',
      timestamp: 'Data UTC',
    },
    territories: {
      breeze: 'Territórios de Brisa',
      central: 'Terras Centrais',
      celestial: 'Cordilheira Celeste',
      threshold: 'Terras do Limiar',
      silence: 'Terras do Silêncio',
    },
    domains: {
      information: 'Informação',
      perception: 'Percepção',
      action: 'Ação',
      memory: 'Memória',
      compute: 'Energia e computação',
      reasoning: 'Raciocínio',
      learning: 'Aprendizagem',
    },
    events: {
      sessionStarted: 'Início de sessão sintética registrado',
      introCompleted: 'Introdução narrativa concluída',
      characterCreated: 'Perfil modular validado e criado',
      saveSynced: 'Snapshot de partida sincronizado (demo)',
      encounterCompleted: 'Encontro com Eco resolvido',
      minigameCompleted: 'Minijogo de sincronização concluído',
      trainingCompleted: 'Atividade do Workshop finalizada',
      clientError: 'Aviso técnico recuperável no cliente',
    },
  },
  settings: {
    heading: 'Configurações',
    subheading: 'Preferências locais do protótipo e acessibilidade',
    languageSection: 'Idioma da interface',
    languageHelp:
      'Catálogos separados em cinco idiomas com carregamento sob demanda de fontes japonesas e devanagari.',
    accessibilitySection: 'Acessibilidade e leitura',
    reducedMotionLabel: 'Reduzir movimento',
    reducedMotionDesc:
      'Pausa a rotação dos moinhos, o movimento das nuvens e as partículas flutuantes no fundo.',
    highContrastLabel: 'Alto contraste',
    highContrastDesc:
      'Reforça as bordas douradas, os painéis translúcidos e o contraste do texto para máxima leitura.',
    textScaleLabel: 'Tamanho do texto',
    textScaleNormal: 'Normal',
    textScaleLarge: 'Grande',
    themeSection: 'Modo de interface (Neumorfismo)',
    themeDesc:
      'Alterne entre o estilo Neumórfico Escuro e Claro em todos os painéis, botões, formulários e no céu procedural.',
    themes: {
      dark: 'Escuro',
      light: 'Claro',
    },
    paletteSection: 'Prévia de paleta (Direção de Arte)',
    paletteDesc:
      'Alterne as três paletas Low Poly de alto detalhe definidas no guia artístico sobre o fundo procedural.',
    palettes: {
      adventure: 'Aventura',
      dusk: 'Crepúsculo',
      frost: 'Gélida',
    },
    audioSection: 'Áudio (preferências provisórias)',
    audioPendingNote:
      'O motor de áudio e a trilha sonora ainda não foram implementados; os controles salvam preferências locais sem simular reprodução.',
    masterVolume: 'Volume geral',
    musicVolume: 'Música',
    sfxVolume: 'Efeitos sonoros',
    privacySection: 'Privacidade e telemetria (opcional)',
    telemetryConsentLabel: 'Compartilhar telemetria técnica pseudonimizada',
    telemetryConsentDesc:
      'Desativada por padrão. Envia apenas métricas agregadas de progresso e erros técnicos quando houver conta autenticada.',
    telemetryConsentNote:
      'Nunca coleta senhas, e-mails, nomes de personagem, teclas digitadas ou coordenadas reais.',
    resetDefaults: 'Restaurar padrões',
    savedNotice: 'Preferências salvas localmente neste navegador.',
  },
  credits: {
    heading: 'Créditos e escopo',
    subheading: 'PERCEPTRON · Crônica dos Sete Domínios',
    projectSection: 'Identidade do projeto',
    projectBody:
      'RPG web 3D individual de aventura, exploração e coordenação de companheiros sintéticos. O conhecimento não é o destino: é o caminho.',
    canonSection: 'Fontes de cânone e arte',
    canonItems: {
      narrative:
        'Cânone narrativo: PerceptronAdventure.pdf (42 capítulos, 5 territórios, 7 Primários).',
      art: 'Direção de arte: Low Poly de alto detalhe (geometria facetada, madeira, pedra e pergaminho).',
      plan: 'Planejamento: PLAN_MAESTRO_PERCEPTRON.md, AGENTS.md e ADR-001 (fontes leves e pnpm).',
    },
    prototypeSection: 'Escopo atual (E02–E05 · Protótipo P0 completo)',
    prototypeBody:
      'Capa, menus, cinco idiomas, introdução pulável/repetível, criador de protagonista, espaços locais demo em IndexedDB e maquetes de acesso e painel admin com dados sintéticos. Sem motor 3D na capa/admin, sem chaves de API nem serviços externos; pronto para auditoria e exportação E06.',
    i18nSection: 'Internacionalização',
    i18nBody:
      'Espanhol como fonte narrativa base junto a inglês, português (pt-BR), japonês e hindi validados automaticamente por paridade de chaves e tokens.',
  },
  pending: {
    authTitle: 'Conta e acesso seguro',
    authDetail:
      'Cadastro, login, recuperação e MFA em backend próprio (sem autenticação no P0).',
    syncTitle: 'Sincronização remota e conflitos',
    syncDetail:
      'Salvamento versionado em PostgreSQL/Linode com resolução de conflitos entre dispositivos.',
    world3dTitle: 'Cena 3D de Aldeia Brisa',
    world3dDetail:
      'Cena Three.js 100% procedural sob demanda (Low Poly facetado); excluída da capa e do painel administrativo.',
  },
  diorama: {
    ariaLabel:
      'Ilustração Low Poly facetada de Aldeia Brisa sobre ilhas flutuantes com colinas verdes, moinhos, casas coloridas e água turquesa',
  },
  techDemo3d: {
    heading: 'Diorama 3D · Aldeia Brisa',
    subheading: 'Aldeia Brisa Low Poly · 100% Procedural · InstancedMesh · LOD',
    canvasAria: 'Cena 3D interativa e procedural de Aldeia Brisa',
    controlsAria: 'Controles de qualidade, atmosfera e telemetria 3D',
    showControls: 'Mostrar painel',
    hideControls: 'Ocultar painel',
    loadingTitle: 'Gerando diorama 3D procedural de Aldeia Brisa…',
    loadingBody:
      'O motor WebGL 2, o relevo da ilha, as casas e o farol da Rede Raiz são gerados proceduralmente sob demanda, mantendo a capa abaixo de 2 MB.',
    errorTitle: 'Não foi possível iniciar o WebGL 2',
    errorFallback: 'O navegador não conseguiu criar o contexto gráfico do Three.js.',
    contextLostNotice: 'Contexto WebGL perdido. Aguardando recuperação do navegador…',
    qualityLabel: 'Nível de qualidade',
    qualities: {
      low: 'Baixa',
      medium: 'Média',
      high: 'Alta',
    },
    runBenchmarkCta: 'Medir rota 3D',
    benchmarkRunning: 'Medindo {{pct}}%',
    resetCameraCta: 'Redefinir câmera',
    metricsHeading: 'Telemetria real do motor',
    metricP95: 'p95 quadro',
    metricDrawCalls: 'Draw calls',
    metricTriangles: 'Triângulos',
    metricInstances: 'Instâncias GPU',
    metricGpuResources: 'GPU Geo/Tex',
    metricMemory: 'Memória JS',
    memoryUnavailable: 'Não exposta pelo navegador',
    softwareWebglNote:
      'Renderizador por software detectado (SwiftShader/CPU): sombras dinâmicas desativadas para manter fluidez.',
    benchmarkDoneTitle: 'Percurso repetível concluído',
    benchmarkDoneStats:
      '{{fps}} FPS méd · mediana {{median}} ms · p95 {{p95}} ms ({{samples}} amostras)',
    cameraHint: 'Arraste para orbitar · Roda para aproximar · Esc para voltar ao menu',
    solarCycleLabel: 'Iluminação solar',
    solarAuto: 'Auto',
    solarNoon: 'Meio-dia',
    solarGoldenSunset: 'Pôr do sol dourado',
    solarSliderAria: 'Fase solar entre meio-dia ensolarado e pôr do sol dourado',
  },
  adminReal: {
    breadcrumb: 'Painel administrativo real · RBAC e auditoria',
    liveBanner:
      'Conectado à API real · Sessão autenticada como {{username}} ({{role}}) com MFA TOTP verificado.',
    heading: 'Console administrativo',
    subheading:
      'Métricas verificadas pelo servidor, gestão higienizada de contas, catálogo canônico e trilha imutável de auditoria.',
    sessionLabel: 'Sessão administrativa ativa',
    mfaVerifiedBadge: 'MFA TOTP verificado',
    refreshCta: 'Atualizar dados',
    exportCsvCta: 'Exportar CSV',
    exportJsonCta: 'Exportar JSON',
    exportSuccess: 'Relatório {{format}} exportado e registrado na auditoria.',
    openAccountCta: 'Ir para conta e MFA',
    tabs: {
      metrics: 'Métricas',
      accounts: 'Contas',
      content: 'Conteúdo canônico',
      audit: 'Auditoria',
    },
    gates: {
      loading: 'Verificando sessão administrativa, função RBAC e estado de MFA…',
      unauthenticatedTitle: 'Autenticação necessária',
      unauthenticatedBody:
        'Entre com uma conta de equipe autorizada na tela de Conta para acessar o console administrativo.',
      forbiddenTitle: 'Acesso negado por RBAC',
      forbiddenBody:
        'Sua função atual não concede permissões administrativas no servidor. Todas as rotas /api/v1/admin/* rejeitam contas de jogador.',
      mfaTitle: 'MFA TOTP obrigatório',
      mfaBody:
        'Ative e verifique um código TOTP na tela de Conta antes de consultar métricas, contas ou registros de auditoria.',
      networkTitle: 'API administrativa indisponível',
      networkBody:
        'Não foi possível contatar o servidor configurado. Verifique se a API Fastify está ativa e acessível.',
    },
    filters: {
      rangeLabel: 'Janela temporal (UTC)',
      range7d: '7 dias',
      range30d: '30 dias',
      range90d: '90 dias',
      rangeAll: 'Tudo',
      localeLabel: 'Idioma',
      allLocales: 'Todos os idiomas',
      versionLabel: 'Versão do jogo',
      allVersions: 'Todas as versões',
      sourceLabel: 'Origem dos eventos',
      allSources: 'Todas as origens',
      sourceServer: 'Verificado pelo servidor',
      sourceClient: 'Reportado pelo cliente',
      searchPlaceholder: 'Buscar por nome de usuário…',
      allRoles: 'Todas as funções',
      actionLabel: 'Ação auditada',
      allActions: 'Todas as ações',
    },
    kpis: {
      totalAccounts: 'Contas registradas',
      activeAccounts: 'Contas ativas',
      totalSaves: 'Jogos salvos',
      mfaStaff: 'Equipe com MFA',
      activePlayersPeriod: 'Jogadores ativos (período)',
      serverEvents: 'Eventos verificados',
      clientEvents: 'Eventos reportados',
      clientErrors: 'Erros de cliente',
      activePlayerNote:
        'Jogador ativo = sujeito pseudônimo único com atividade verificada pelo servidor.',
    },
    sections: {
      dailyTitle: 'Agregados diários de telemetria',
      dailyNote:
        'Dados consultados diretamente do PostgreSQL com separação estrita entre eventos verificados pelo servidor e reportados pelo cliente.',
      territoriesTitle: 'Progresso por território',
      territoriesNote: 'Distribuição real de jogos salvos por região.',
      agentsTitle: 'Uso dos 7 Primários',
      agentsNote: 'Presença na equipe ativa e eventos registrados por Primário.',
      accountsTitle: 'Suporte e governança de contas',
      accountsNote:
        'Visão higienizada sem senhas, e-mails de recuperação ou segredos MFA. Toda alteração exige motivo e revoga sessões ativas.',
      contentTitle: 'Catálogo canônico (7 Primários)',
      contentNote:
        'Referência imutável carregada de canonical_agents junto com versões de conteúdo e idiomas.',
      versionsTitle: 'Versões de conteúdo nos saves',
      localesTitle: 'Distribuição de idiomas nos perfis',
      auditTitle: 'Registro de auditoria administrativa',
      auditNote: 'Histórico cronológico de leituras, exportações e alterações de equipe.',
    },
    table: {
      date: 'Data UTC',
      locale: 'Idioma',
      version: 'Versão',
      activePlayers: 'Ativos',
      savedGames: 'Salvos',
      serverEvents: 'Servidor',
      clientEvents: 'Cliente',
      errors: 'Erros',
      region: 'Território / Região',
      saves: 'Salvos',
      accounts: 'Contas',
      introDone: 'Intro concluída',
      agent: 'Primário',
      domain: 'Domínio',
      activeSaves: 'Na equipe ativa',
      recruited: 'Recrutados',
      evolved: 'Evoluções',
      workshop: 'Oficina',
      username: 'Usuário',
      role: 'Função',
      status: 'Estado',
      mfa: 'MFA',
      slots: 'Slots',
      actions: 'Ações',
      timestamp: 'Data UTC',
      actor: 'Ator',
      action: 'Ação',
      resource: 'Recurso',
      details: 'Detalhes',
      contentVersion: 'Versão de conteúdo',
      profiles: 'Perfis',
    },
    status: {
      active: 'Ativa',
      suspended: 'Suspensa',
      mfaOn: 'Ativo',
      mfaOff: 'Inativo',
    },
    accountActions: {
      suspendCta: 'Suspender',
      reactivateCta: 'Reativar',
      changeRoleCta: 'Alterar função',
      reasonLabel: 'Motivo de auditoria (mín. 8 caracteres)',
      reasonPlaceholder: 'Ex.: Revisão de suporte ou alteração de função aprovada…',
      confirmCta: 'Confirmar ação',
      cancelCta: 'Cancelar',
      selfProtected: 'Conta própria protegida',
      supportPlayerOnly: 'Suporte gerencia apenas jogadores',
      updatedSuccess:
        'Conta {{username}} atualizada e auditada ({{revoked}} sessões revogadas).',
    },
    empty: {
      daily: 'Nenhum agregado diário corresponde aos filtros selecionados.',
      territories: 'Ainda não há jogos salvos para estes filtros.',
      accounts: 'Nenhuma conta encontrada com este critério.',
      audit: 'Nenhum registro de auditoria para este filtro.',
      versions: 'Nenhuma versão registrada ainda.',
    },
  },
  sceneManager: {
    zones: {
      aldea_brisa_casa: {
        name: 'Casa de Mito',
        subtitle: 'Interior · Casa das Janelas Verdes · Mesa de Darío',
      },
      aldea_brisa_plaza: {
        name: 'Praça da Vila Brisa',
        subtitle: 'Vila · Moinho das Colinas do Vento e Farol da Rede Raiz',
      },
      sendero_cristales: {
        name: 'Trilha dos Cristais',
        subtitle: 'Trilha · Ponte suspensa, torres de ressonância e clareira de sinal',
      },
    },
    spawns: {
      mito_desk: 'Mesa de Mito',
      from_plaza: 'Porta para a praça',
      plaza_beacon: 'Farol da Rede Raiz',
      from_casa: 'Soleira da Casa de Mito',
      from_sendero: 'Arco norte da Vila Brisa',
      trailhead: 'Entrada da trilha',
      resonance_clearing: 'Clareira de ressonância',
    },
    zoneSectionLabel: 'Zonas jogáveis (carregamento sob demanda)',
    activeZoneBadge: 'Zona ativa',
    transitionsMetric: 'Trocas',
    scopesMetric: 'Escopos ativos',
    loadTimeMetric: 'Carga da zona',
    leakTestCta: 'Verificar sem vazamentos',
    leakTestRunning: 'Alternando zonas…',
    leakTestPass:
      'Sem vazamentos após {{transitions}} trocas · ΔGeo {{deltaGeo}} · ΔTex {{deltaTex}} · Escopos {{scopes}}',
    leakTestFail: 'Vazamento detectado: {{reasons}}',
    switchingZone: 'Alternando zona e liberando recursos de GPU…',
  },
  interaction: {
    cameraFollowLabel: '3ª pessoa',
    cameraOrbitLabel: 'Câmera livre',
    controlsMoveHint:
      'WASD / Setas andar · Shift correr · Q/R ou arrastar câmera · E interagir',
    interactKeyBadge: 'E',
    closeInspectCta: 'Fechar nota',
    portalBadge: 'Passagem de zona',
    inspectBadge: 'Inspeção',
    positionLabel: 'Posição',
    saveSafePointCta: 'Salvar ponto seguro',
    savingSafePoint: 'Salvando…',
    safePointSaved: 'Ponto seguro salvo: {{zone}} (Slot {{slot}} · rev. {{rev}})',
    safePointSaveError: 'Não foi possível salvar o ponto seguro.',
    enterWorldCta: 'Entrar na Vila Brisa 3D',
    triggers: {
      exitToPlaza: {
        label: 'Porta para a Praça da Vila Brisa',
        action: 'Sair para a praça',
      },
      enterCasa: {
        label: 'Casa das Janelas Verdes (Mito)',
        action: 'Entrar na casa',
      },
      goToSendero: {
        label: 'Passagem para a Trilha dos Cristais',
        action: 'Ir para a trilha',
      },
      returnToPlaza: {
        label: 'Caminho de volta à Vila Brisa',
        action: 'Voltar à praça',
      },
      darioDesk: {
        label: 'Mesa de Darío',
        action: 'Ler caderno',
      },
      plazaBeacon: {
        label: 'Farol da Rede Raiz',
        action: 'Inspecionar farol',
      },
      relayArch: {
        label: 'Arco de ressonância da trilha',
        action: 'Ler inscrição',
      },
      isletLookout: {
        label: 'Mirante da ilhota leste',
        action: 'Observar horizonte',
      },
      windmillTerrace: {
        label: 'Terraço do moinho da Vila Brisa',
        action: 'Inspecionar moinho',
      },
    },
    inspect: {
      darioDesk: {
        title: 'Caderno e mapa de Darío',
        body: 'Entre anotações técnicas e esboços incompletos da Rede Raiz, há uma coordenada destacada ao norte da Vila Brisa: a Trilha dos Cristais. A bússola puxa suavemente na direção das Colinas do Vento.',
      },
      plazaBeacon: {
        title: 'Farol antigo da Vila Brisa',
        body: 'O cristal lapidado marca o pulso local da Rede Raiz. Embora o sinal tenha enfraquecido nos últimos dias, uma ressonância discreta ainda ecoa em direção à Trilha dos Cristais.',
      },
      relayArch: {
        title: 'Arco repetidor das Colinas do Vento',
        body: 'Dois pilares de basalto emolduram a clareira de ressonância. Sulcos na pedra ainda preservam carga atmosférica recente — sinal claro de que algo passou por aqui há pouco tempo.',
      },
      isletLookout: {
        title: 'Marco de ventos da ilhota leste',
        body: 'Ao atravessar a ponte de madeira, este mirante revela as ilhas flutuantes do Arquipélago Sintético. As correntes trazem um eco constante vindo das Colinas do Vento.',
      },
      windmillTerrace: {
        title: 'Moinho das Colinas do Vento',
        body: 'Ergue-se no terraço norte da Vila Brisa para aproveitar as correntes ascendentes que abastecem a oficina e a praça. Suas pás giram com ritmo sereno sobre os caminhos sinalizados do parque.',
      },
    },
  },
  narrative: {
    ui: {
      npcBadge: 'Diálogo',
      dialogueContinue: 'Continuar',
      dialogueClose: 'Encerrar',
      dialogueHint: '1–3 escolher · Enter continuar · Esc fechar',
      journalButton: 'Diário (J)',
      journalTitle: 'Diário de missões',
      journalActiveTab: 'Ativas',
      journalCompletedTab: 'Concluídas',
      journalEmptyActive: 'Não há missões ativas no momento.',
      journalEmptyCompleted: 'Você ainda não concluiu nenhuma missão.',
      journalObjectivesHeading: 'Objetivos',
      journalRewardHeading: 'Registro narrativo',
      journalTrackCta: 'Fixar no HUD',
      journalTrackedLabel: 'Fixada',
      journalMainBadge: 'Principal',
      journalSideBadge: 'Secundária',
      journalStatusActive: 'Em andamento',
      journalStatusCompleted: 'Concluída',
      trackerHeading: 'Objetivo atual',
      trackerEmpty: 'Vila Brisa tranquila · Explore livremente',
      questStartedToast: 'Nova missão: {{title}}',
      questCompletedToast: 'Missão concluída: {{title}}',
      objectiveCompletedToast: 'Objetivo concluído: {{label}}',
      indicatorQuestObjective: 'Objetivo ativo',
      indicatorQuestAvailable: 'Missão disponível',
      indicatorDialogue: 'Pronto para conversar',
      portraitLoading: 'Preparando modelo 3D…',
      portraitAria: 'Modelo 3D procedural de {{name}}',
    },
    npcs: {
      alma: {
        name: 'Alma',
        role: 'Mãe de Mito · Artesã da Vila Brisa',
        triggerLabel: 'Alma',
        triggerAction: 'Conversar com Alma',
      },
      elara: {
        name: 'Elara',
        role: 'Arquivista da Rede Raiz',
        triggerLabel: 'Elara',
        triggerAction: 'Conversar com Elara',
      },
    },
    dialogues: {
      almaBeforeDesk: {
        greet:
          'Bom dia, {{playerName}}. O vento mudou antes do amanhecer e o farol da praça mal pulsa. Você já examinou o caderno que Darío deixou na mesa?',
        choiceDesk: 'O que Darío anotou antes de partir?',
        choiceDario: 'Você acha que a queda do sinal tem relação com ele?',
        deskHint:
          'Vá até a mesa no fundo e confira o mapa dele. Assim que tiver a coordenada, fale comigo antes de sair para a praça.',
        darioMemory:
          'Seu pai conhecia cada repetidor das Colinas do Vento melhor do que ninguém. Se deixou um ponto marcado no caderno, não foi por acaso.',
      },
      almaAfterDesk: {
        notice:
          'Como eu suspeitava, {{playerName}}: a coordenada aponta para a Trilha dos Cristais. Não suba antes de falar com Elara junto ao farol da praça.',
        choiceReady: 'Vou sair para a praça e procurar Elara agora mesmo.',
        choiceSignal: 'Por que é tão urgente verificar esse repetidor?',
        explainNetwork:
          'Sem o pulso estável da Rede Raiz, os moinhos e pontes da Vila Brisa perdem referência. Elara passou a manhã medindo o farol e saberá qual rastro seguir.',
        sendToElara:
          'Atravesse a porta para a praça e converse com Elara. Mantenha o passo firme na trilha.',
      },
      almaFollowup: {
        encourage:
          'Elara espera perto do farol da praça. Quando chegar à Trilha dos Cristais, observe bem o arco de basalto.',
        afterRelay:
          'Esse rastro atmosférico no arco repetidor prova que algo despertou além da vila. Logo o vento trará respostas.',
      },
      elaraIntro: {
        beaconReading:
          'Que bom ver você, {{playerName}}. O farol da Rede Raiz perdeu quase toda a ressonância ao amanhecer, mas um eco nítido continua descendo da Trilha dos Cristais.',
        trailBrief:
          'Preciso que você suba até o arco repetidor da trilha e verifique a inscrição. Antes de ir, poderia me ajudar com duas medições rápidas de vento no farol e na ilhota leste?',
        choiceAcceptSurvey: 'Sim, vou coletar as duas leituras e avisar você.',
        choiceFocusTrail: 'Vou primeiro à Trilha dos Cristais; falamos depois.',
        surveyAccepted:
          'Obrigada. Inspecione o farol central e atravesse a ponte de madeira até o marco de ventos da ilhota leste; depois volte para me contar.',
        trailFarewell:
          'Combinado. A passagem para a Trilha dos Cristais fica ao nordeste da praça. Se tiver tempo depois, meu levantamento dos ventos continua aberto.',
      },
      elaraSurveyTurnIn: {
        receiveReadings:
          'Leituras registradas: o pulso do farol e o eco da ilhota coincidem na mesma frequência atmosférica vinda das Colinas do Vento.',
        confirmNimbo:
          'Ótimo trabalho de campo. Com esses dados arquivados na Rede Raiz, poderemos rastrear o que desperta além da trilha.',
      },
      elaraFollowup: {
        offerSurveyAgain:
          'As correntes sobre a praça continuam firmes. Quer me ajudar com as duas leituras de vento no farol e na ilhota leste?',
        choiceLater: 'Talvez mais tarde, obrigado.',
        statusCheck:
          'O arquivo da Vila Brisa está atualizado. A passagem norte para a Trilha dos Cristais e a ponte da ilhota leste seguem livres.',
      },
    },
    quests: {
      aldeaSignal: {
        title: 'O pulso da Vila Brisa',
        summary:
          'O sinal da Rede Raiz enfraquece na Vila Brisa. Examine o mapa de Darío, fale com Alma e Elara e siga o eco até o arco repetidor da Trilha dos Cristais.',
        reward: 'Coordenadas de ressonância registradas no diário da Vila Brisa',
        objectives: {
          inspectDesk: {
            label: 'Examinar o caderno de Darío na mesa',
            hint: 'Aproxime-se da mesa na Casa de Mito e pressione E.',
          },
          talkAlma: {
            label: 'Conversar com Alma sobre as coordenadas',
            hint: 'Fale com Alma dentro da Casa de Mito.',
          },
          talkElara: {
            label: 'Consultar Elara na Praça Vila Brisa',
            hint: 'Saia para a praça e encontre Elara perto do farol central.',
          },
          inspectRelay: {
            label: 'Inspecionar o arco repetidor da Trilha dos Cristais',
            hint: 'Siga pela passagem norte da praça e cruze a ponte pênsil.',
          },
        },
      },
      windSurvey: {
        title: 'Leituras do vento leste',
        summary:
          'Elara precisa comparar o pulso enfraquecido do farol central com a brisa constante que alcança o mirante da ilhota leste.',
        reward: 'Registro de campo da Rede Raiz assinado por Elara',
        objectives: {
          inspectBeacon: {
            label: 'Inspecionar o farol central da praça',
            hint: 'Aproxime-se da base do farol antigo na Praça Vila Brisa.',
          },
          inspectIslet: {
            label: 'Observar o marco de ventos da ilhota leste',
            hint: 'Atravesse a ponte de madeira a leste da praça.',
          },
          reportElara: {
            label: 'Entregar ambas as leituras para Elara',
            hint: 'Volte até Elara na Praça Vila Brisa.',
          },
        },
      },
    },
  },
  minimap: {
    ariaLabel: 'Bússola e minimapa da zona',
    mapAria: 'Minimapa tático da zona atual',
    toggleKey: 'M',
    collapseAria: 'Recolher minimapa',
    expandAria: 'Expandir minimapa',
    distanceMeters: '{{meters}} m',
    viaPortal: 'Via {{portal}}',
    legendPortal: 'Saída',
    legendNpc: 'NPC',
    legendInspect: 'Ponto',
    cardinals: {
      N: 'N',
      NE: 'NE',
      E: 'L',
      SE: 'SE',
      S: 'S',
      SW: 'SO',
      W: 'O',
      NW: 'NO',
    },
  },
} as const satisfies TranslationCatalog;
