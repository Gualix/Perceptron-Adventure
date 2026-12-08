import type { TranslationCatalog } from '../../core/i18n';

export const enCatalog = {
  brand: {
    title: 'PERCEPTRON',
    subtitle: 'Chronicle of the Seven Domains',
    archipelago: 'The Synthetic Archipelago',
  },
  common: {
    backToMenu: 'Back to Menu',
    returnToSplash: 'Title Presentation',
    languageLabel: 'Language',
    languageAria: 'Select interface language',
    provisionalMarker: 'Prototype E05 · Demo Saves & Mock Admin',
    pendingLabel: 'Pending',
    demoDataLabel: 'Fictional sample data',
    close: 'Close',
    reset: 'Reset',
    enabled: 'Enabled',
    disabled: 'Disabled',
    stageTag: 'Stage {{stage}}',
  },
  prototype: {
    originVillage: 'Breeze Village',
    protagonistRole: 'Explorer from Breeze Village · Age 18',
  },
  splash: {
    premise:
      'Thirty years ago, a Storm of Noise severed the islands of the Synthetic Archipelago. The ancient network stopped linking its communities and the seven Primaries were scattered. In Breeze Village, a young explorer uncovers a signal that could restore the world’s connections and reveal the truth about his father’s expedition. The journey begins with a question, not an answer.',
    enterCta: 'Enter Menu',
    keyboardHint: 'Press Enter or Space to open the main menu',
    scopeNote: 'Navigable visual prototype · 100% procedural graphics on demand',
  },
  menu: {
    premiseShort:
      'Thirty years after the Storm of Noise, a signal awakens in Breeze Village. Reunite the seven Primaries and uncover what happened to Darío’s expedition.',
    navAria: 'PERCEPTRON Main Menu',
    actions: {
      newAdventure: 'New Adventure',
      continue: 'Continue',
      settings: 'Settings',
      credits: 'Credits',
    },
    descriptions: {
      newAdventure: 'Watch narrative intro and customize {{playerName}}',
      continue: 'Load, save, or delete local demo slots (IndexedDB)',
      settings: 'Language, accessibility, reduced motion, and palette preview',
      credits: 'Narrative canon, art direction, E05 scope, and technical notes',
    },
    mockLinks: {
      techDemo3d: 'Breeze Village 3D Diorama',
      accountMock: 'Account (DEMO Mockup)',
      adminMock: 'Admin Panel (Mock)',
    },
    keyboardHint: '↑↓ or Tab to navigate · Enter to open · Esc to go back',
  },
  newAdventure: {
    heading: 'New Adventure',
    subheading: 'Stage E05 · Intro, avatar, and local demo save slots',
    protagonistHeading: 'Configured Protagonist',
    protagonistBio:
      'Current explorer: {{playerName}}. Setting out from the House of Green Windows with Darío’s notebook and navigation instrument.',
    customizationNotice:
      'You can update name and modular appearance at any time with zero gameplay stat impact.',
    profileSavedTag: 'Profile saved locally in this browser',
    profileDefaultTag: 'Initial profile (not confirmed yet)',
    startIntroCta: 'Start Introduction',
    replayIntroCta: 'Replay Introduction',
    customizeCta: 'Customize Protagonist',
    demoSavesCta: 'Manage Demo Slots',
    chapterPreviewHeading: 'Planned Starting Point',
    chapterPreviewTitle: 'Part I · The Awakening — Breeze Village',
    chapterPreviewBody:
      'One morning, the synthetic windmills of the Wind Hills stop turning and the old terminal flashes orange pulses coming from the Crystal Trail.',
    pendingHeading: 'Modules Pending Later Stages',
    pendingSummary:
      'This prototype does not simulate real accounts, passwords, or 3D world loading. Each module below belongs to a later roadmap stage:',
    startBlockedNote:
      'Playable 3D arrival at Breeze Village will unlock after the 3D technical test (E08) and Breeze Village scene (E18) stages.',
  },
  intro: {
    heading: 'Prologue · When the Islands Stopped Singing',
    stepCounter: 'Scene {{current}} of {{total}}',
    skipCta: 'Skip Introduction',
    previousCta: 'Previous',
    nextCta: 'Next',
    finishCta: 'Continue to Protagonist Creator',
    autoPlayOn: 'Auto-advance: On',
    autoPlayOff: 'Auto-advance: Paused',
    keyboardHint: '← → to switch scenes · Space to pause · Esc to go back',
    segments: {
      archipelago: {
        title: '1. The World Above the Clouds',
        subtitle:
          'For centuries, the communities of the Synthetic Archipelago built homes across green hills suspended in the sky, blending nature with technology.',
        caption: 'Era of Discovery · Floating islands sustained by energy minerals',
      },
      sevenDomains: {
        title: '2. The Pact of the Seven Domains',
        subtitle:
          'Researchers realized no single form of knowledge was enough. Seven Primary Agents — Nimbo, Pixel, Nodo, Prisma, Crono, Vector, and Lumo — were coordinated by NEXO.',
        caption: 'Era of Convergence · Elara Lumen, Aster Varen, and the Root Network',
      },
      stormOfNoise: {
        title: '3. The Storm of Noise',
        subtitle:
          'Thirty years ago, rushed decisions broke that balance. The Root Network fragmented, stations fell dark, and the seven Primaries were scattered across the archipelago.',
        caption: 'Year 0 · Silent sky routes and separated Primary Cores',
      },
      darioExpedition: {
        title: '4. The House of Green Windows',
        subtitle:
          'In Breeze Village, Darío departed three years ago following a lead on NEXO and never returned. His last transmission held only a few words and an incomplete coordinate.',
        caption: 'Year 27 · The cartographer’s notebook and brass compass',
      },
      firstSignal: {
        title: '5. The First Signal',
        subtitle:
          'This morning, the windmills of the Wind Hills came to a halt. The old square terminal pulses orange toward the Crystal Trail. The adventure begins with a question.',
        caption: 'Year 30 · Awakening in Breeze Village',
      },
    },
  },
  creator: {
    heading: 'Protagonist Creator',
    subheading: 'Unicode name & 100% procedural modular 3D studio',
    previewNote:
      'On-demand procedural modular 3D studio (Low Poly Three.js). All appearance choices are purely cosmetic with no stat advantages.',
    viewAngles: {
      front: 'Front',
      threeQuarter: '3/4',
      back: 'Back',
    },
    zoomLabel: 'Zoom',
    nameLabel: 'Explorer Name',
    nameHint:
      'Between 2 and 20 Unicode characters (es, en, pt-BR, ja, hi). No HTML tags or personal emails.',
    graphemeCount: '{{count}} / {{max}} characters',
    useCanonicalName: 'Use Mito',
    randomizeCta: 'Randomize',
    resetMitoCta: 'Reset to Mito',
    confirmCta: 'Confirm & Save Explorer',
    replayIntroCta: 'Replay Introduction',
    confirmedBanner:
      'Profile saved locally for {{playerName}}. Settings persist across reloads; 3D Breeze Village arrives in stage E18.',
    tabs: {
      faceHair: 'Face & Hair',
      clothing: 'Wardrobe',
      gear: 'Gear',
      finish: 'Finish',
    },
    poses: {
      idle: 'Idle',
      walk: 'Walk',
      run: 'Run',
    },
    sections: {
      hairstyle: 'Hairstyle',
      hairColor: 'Hair Color',
      eyebrowStyle: 'Eyebrows',
      facialFeature: 'Facial Detail',
      eyeColor: 'Eye Color',
      skinTone: 'Skin Tone',
      outfit: 'Outfit',
      pantsColor: 'Trousers',
      backGear: 'Backpack / Cape',
      materialFinish: 'Material Finish',
      footwear: 'Footwear',
      accessory: 'Accessory',
    },
    validation: {
      empty: 'Enter an explorer name before confirming.',
      tooShort: 'Name must be at least {{min}} characters long.',
      tooLong: 'Name cannot exceed {{max}} characters.',
      forbiddenCharacters:
        'Avoid control characters or reserved symbols such as <, >, {, }, [, or ].',
      personalInfo: 'Do not enter email addresses or web links as a character name.',
    },
    options: {
      hairstyles: {
        mitoSpiky: 'Classic Breeze',
        shortCurly: 'Short Curly',
        wavyShoulder: 'Wavy Medium',
        braidedCrown: 'Traveler Braid',
        croppedFade: 'Cropped Fade',
        highPonytail: 'High Ponytail',
        sidePartBob: 'Side-Part Bob',
        twinBuns: 'Twin Buns',
      },
      hairColors: {
        jetBlack: 'Jet Black',
        warmChestnut: 'Chestnut',
        copperRust: 'Copper',
        sunlitGold: 'Golden',
        silverMist: 'Silver',
        deepIndigo: 'Indigo',
        forestTeal: 'Breeze Teal',
        roseAuburn: 'Rose Auburn',
      },
      eyebrows: {
        classic: 'Classic',
        determined: 'Determined',
        arched: 'Arched',
        thick: 'Full',
      },
      facialFeatures: {
        none: 'Natural',
        freckles: 'Warm Freckles',
        bandaid: 'Trail Bandage',
        rosyCheeks: 'Rosy Cheeks',
        windMark: 'Wind Mark',
        shortBeard: 'Short Beard',
      },
      eyeColors: {
        breezeGreen: 'Breeze Green',
        warmAmber: 'Amber',
        skyBlue: 'Sky Blue',
        hazelEarth: 'Hazel',
        violetPrism: 'Violet',
        obsidianSpark: 'Obsidian',
      },
      skinTones: {
        porcelain: 'Cool Light',
        warmPeach: 'Warm Light',
        goldenOlive: 'Golden Olive',
        caramelTan: 'Caramel',
        richUmber: 'Rich Umber',
        deepEspresso: 'Deep Espresso',
      },
      outfits: {
        breezeJacket: 'Breeze Village Jacket',
        cartographerTunic: 'Cartographer Tunic',
        workshopOveralls: 'Workshop Overalls',
        hillsPoncho: 'Wind Hills Poncho',
        skyVest: 'Aviator Vest',
        guardianCoat: 'Guardian Coat',
      },
      pantsColors: {
        slateDenim: 'Slate',
        earthKhaki: 'Khaki',
        forestMoss: 'Moss',
        charcoalInk: 'Charcoal',
        indigoWeave: 'Indigo',
      },
      backGear: {
        none: 'No Gear',
        explorerPack: 'Explorer Pack',
        travelCape: 'Traveler Cape',
        crystalSatchel: 'Crystal Satchel',
        windGliderPack: 'Folded Glider',
      },
      footwear: {
        trailBoots: 'Trail Boots',
        windSneakers: 'Breeze Sneakers',
        workshopGreaves: 'Workshop Boots',
        rangerMoccasins: 'Ranger Boots',
      },
      accessories: {
        none: 'None',
        windGoggles: 'Wind Goggles',
        darioCompass: 'Darío’s Compass',
        greenScarf: 'Green Scarf',
        scholarGlasses: 'Reading Glasses',
        explorerHat: 'Explorer Hat',
        headband: 'Wind Headband',
      },
      materials: {
        matteCloth: 'Matte Cloth',
        wovenCanvas: 'Woven Canvas',
        craftLeather: 'Craft Leather',
        polishedTrim: 'Polished Trim',
      },
    },
    studio3d: {
      modeLabel3d: 'Procedural Modular 3D Studio',
      canvasAria: 'Interactive 3D preview of {{playerName}}',
      dragHint: 'Drag 360°',
      loading: 'Loading Mito 3D studio on demand…',
    },
  },
  continueScreen: {
    heading: 'Continue · Demo Saves',
    subheading: 'Three local demonstration save slots (IndexedDB · offline)',
    pendingNotice:
      'DEMO MODE: these slots persist locally in this browser (IndexedDB with safe fallback) using provisional sample data. Linode server sync and conflict resolution arrive in stage E11.',
    slotTitle: 'Slot {{slot}}',
    occupiedStatus: 'Demo save',
    emptyStatus: 'Empty',
    activeSlotTag: 'Active demo session slot',
    syncLocalOnly: 'Local only · DEMO',
    revisionLabel: 'rev. {{rev}}',
    demoChapter: 'Ch. 1 · Breeze Village (sample)',
    companionsLabel: 'Active companions: {{count}} / 3',
    playtimeLabel: 'Sample playtime: {{minutes}} min',
    emptyDetail: 'Empty slot. You can save the current profile for {{playerName}} here.',
    loadingNotice: 'Loading local demonstration save slots...',
    storageIndexedDb: 'Local storage: IndexedDB active (this device only)',
    storageFallback: 'Local storage: compatible fallback (IndexedDB unavailable)',
    loadCta: 'Load',
    saveHereCta: 'Save Current Profile',
    overwriteCta: 'Overwrite',
    deleteCta: 'Delete',
    confirmDeletePrompt: 'Delete demo slot {{slot}}? This only clears local sample data.',
    confirmDeleteCta: 'Confirm Delete',
    confirmOverwritePrompt:
      'Overwrite slot {{slot}} with {{playerName}}’s current profile?',
    confirmOverwriteCta: 'Confirm Overwrite',
    cancelCta: 'Cancel',
    resetSeedsCta: 'Reset Demo Samples',
    confirmResetPrompt: 'Restore all 3 slots to the initial sample state?',
    confirmResetCta: 'Restore Samples',
    loadedFeedback:
      'Demo slot {{slot}} loaded: explorer {{playerName}} is ready in New Adventure and Creator.',
    savedFeedback: 'Profile for {{playerName}} saved locally to demo slot {{slot}}.',
    deletedFeedback: 'Demo slot {{slot}} deleted locally.',
    resetFeedback: 'Demonstration slots restored to initial sample state.',
    openAdventureCta: 'Go to New Adventure',
  },
  accountMock: {
    heading: 'Account Access · DEMO Mockup',
    subheading: 'UX flow preview (no real authentication or passwords)',
    demoBanner:
      'NON-FUNCTIONAL DEMO MOCKUP: this screen does not create accounts, store passwords, or open real sessions. Server-backed authentication arrives in stage E10.',
    tabs: {
      login: 'Sign In',
      register: 'Create Account',
      recovery: 'Recover Access',
    },
    handleLabel: 'Account handle (fictional sample)',
    handlePlaceholder: 'e.g. breeze_explorer',
    emailLabel: 'Recovery email (mockup only)',
    emailPlaceholder: 'demo@example.invalid',
    passwordNotice:
      'Password input is intentionally omitted in the P0 prototype so no real credentials are ever collected.',
    submitLoginCta: 'Preview Demo Session Flow',
    submitRegisterCta: 'Preview Demo Sign-Up',
    submitRecoveryCta: 'Preview Recovery Flow',
    validationError:
      'Enter a fictional sample handle of at least 3 characters (no spaces or passwords).',
    demoResultLogin:
      'Preview completed for fictional handle "{{handle}}". No real session or cookie was created.',
    demoResultRegister:
      'Registration flow previewed for "{{handle}}". Stage E10 will validate server-side with secure hashing.',
    demoResultRecovery:
      'Recovery flow previewed. Stage E10 will send a one-time link via an approved email provider.',
  },
  adminMock: {
    heading: 'Admin Dashboard · DEMO Mockup',
    subheading: 'Synthetic aggregate metrics · No 3D engine · No personal data',
    demoBanner:
      'DEMO MODE · 100% SYNTHETIC DATA: figures do not represent real players and never mix with local saves. Authorized RBAC + MFA administration arrives in stage E13.',
    breadcrumb: 'PERCEPTRON Admin (DEMO) / Synthetic Metrics',
    lastUpdatedLabel: 'Last synthetic snapshot: {{timestamp}}',
    exportCsvCta: 'Export CSV Report (DEMO)',
    exportSuccess:
      'Synthetic aggregate CSV report downloaded (marked DEMO_SYNTHETIC_DATA).',
    roleSection: 'Simulated Role (RBAC Preview)',
    roles: {
      analyst: 'Analyst (aggregates)',
      support: 'Limited Support',
      editor: 'Catalog Editor',
      admin: 'Administrator (mock)',
    },
    rolePermissions: {
      analyst:
        'Read-only access to aggregated indicators and exports without personal identifiers.',
      support:
        'Pseudonymous view of recent technical events; no credentials and no direct progress edits.',
      editor:
        'Review of territory progression and balance across the seven Primary Agents.',
      admin:
        'Consolidated mock audit view; production requires mandatory server-side MFA (E10/E13).',
    },
    filters: {
      rangeLabel: 'Range',
      localeLabel: 'Language',
      versionLabel: 'Version',
      allLocales: 'All',
      allVersions: 'All',
      range7d: '7 days',
      range30d: '30 days',
      range90d: '90 days',
    },
    originServer: 'Server-verified (simulated)',
    originClient: 'Client-reported (simulated)',
    kpis: {
      registered: 'Registered players (demo)',
      active: 'Active players (≥1 session)',
      saves: 'Saved games (demo)',
      avgSession: 'Avg. session time',
      introRate: 'Intro completion',
      errorRate: 'Client error rate',
      minutesUnit: 'min',
    },
    sections: {
      territoriesTitle: 'Synthetic Progress by Territory',
      territoriesNote:
        'Fictional figures distributed across the five canonical territories (42 chapters).',
      agentsTitle: 'Seven Primary Agents Usage & Forms',
      agentsNote:
        'Strictly limited to the 7 canonical Primaries (Core / Specialist / Master) and Workshop sessions.',
      eventsTitle: 'Recent Synthetic Event Catalog',
      eventsNote:
        'Pseudonymous IDs only; no passwords, keystrokes, or real avatar names.',
      emptyEvents: 'No synthetic events match the current language and version filter.',
    },
    table: {
      agent: 'Agent',
      domain: 'Domain',
      usage: 'Active usage',
      avgLevel: 'Avg. level',
      forms: 'Core / Spec. / Master',
      workshop: 'Workshop',
      eventType: 'Event',
      origin: 'Origin',
      pseudoId: 'Pseudonymous ID',
      localeVersion: 'Lang / Version',
      timestamp: 'Timestamp UTC',
    },
    territories: {
      breeze: 'Breeze Territories',
      central: 'Central Lands',
      celestial: 'Celestial Range',
      threshold: 'Threshold Lands',
      silence: 'Silence Lands',
    },
    domains: {
      information: 'Information',
      perception: 'Perception',
      action: 'Action',
      memory: 'Memory',
      compute: 'Energy & Compute',
      reasoning: 'Reasoning',
      learning: 'Learning',
    },
    events: {
      sessionStarted: 'Synthetic session start recorded',
      introCompleted: 'Narrative introduction completed',
      characterCreated: 'Modular profile validated and created',
      saveSynced: 'Save snapshot synced (demo)',
      encounterCompleted: 'Echo encounter resolved',
      minigameCompleted: 'Synchronization minigame completed',
      trainingCompleted: 'Workshop training activity finished',
      clientError: 'Recoverable client technical warning',
    },
  },
  settings: {
    heading: 'Settings',
    subheading: 'Local prototype preferences and accessibility',
    languageSection: 'Interface Language',
    languageHelp:
      'Externalized catalogs in five languages with on-demand loading for Japanese and Devanagari fonts.',
    accessibilitySection: 'Accessibility & Readability',
    reducedMotionLabel: 'Reduce Motion',
    reducedMotionDesc:
      'Pauses windmill rotation, drifting clouds, and ambient floating particles in the backdrop.',
    highContrastLabel: 'High Contrast',
    highContrastDesc:
      'Strengthens golden rims, glass borders, and text contrast for maximum readability.',
    textScaleLabel: 'Text Size',
    textScaleNormal: 'Normal',
    textScaleLarge: 'Large',
    themeSection: 'Interface Mode (Neumorphism)',
    themeDesc:
      'Switch between Dark and Light Neumorphic styling across all panels, buttons, forms, and the procedural sky.',
    themes: {
      dark: 'Dark',
      light: 'Light',
    },
    paletteSection: 'Diorama Palette Preview (Art Direction)',
    paletteDesc:
      'Preview the three high-detail Low Poly palettes defined in the art direction guide on the procedural backdrop.',
    palettes: {
      adventure: 'Adventure',
      dusk: 'Dusk',
      frost: 'Frost',
    },
    audioSection: 'Audio (Provisional Preferences)',
    audioPendingNote:
      'The audio engine and soundtrack are not implemented yet; sliders store local preferences without simulating playback.',
    masterVolume: 'Master Volume',
    musicVolume: 'Music',
    sfxVolume: 'Sound Effects',
    privacySection: 'Privacy & Telemetry (Optional)',
    telemetryConsentLabel: 'Share pseudonymous technical telemetry',
    telemetryConsentDesc:
      'Off by default. Sends only aggregated gameplay progress and technical error counters when signed into a real account.',
    telemetryConsentNote:
      'Never collects passwords, emails, protagonist names, keystrokes, or real-world coordinates.',
    resetDefaults: 'Reset Defaults',
    savedNotice: 'Preferences saved locally in this browser.',
  },
  credits: {
    heading: 'Credits & Scope',
    subheading: 'PERCEPTRON · Chronicle of the Seven Domains',
    projectSection: 'Project Identity',
    projectBody:
      'Single-player 3D web RPG of adventure, exploration, and synthetic companion coordination. Knowledge is not the destination: it is the path.',
    canonSection: 'Canon & Art Sources',
    canonItems: {
      narrative:
        'Narrative canon: PerceptronAdventure.pdf (42 chapters, 5 territories, 7 Primaries).',
      art: 'Art direction: High-detail Low Poly (faceted geometry, wood, stone, and parchment UI).',
      plan: 'Roadmap & governance: PLAN_MAESTRO_PERCEPTRON.md, AGENTS.md, and ADR-001 (lightweight fonts & pnpm).',
    },
    prototypeSection: 'Current Scope (E02–E05 · Complete P0 Prototype)',
    prototypeBody:
      'Title screen, menus, five languages, skippable/replayable intro, protagonist creator, editable local IndexedDB demo slots, and synthetic account/admin mockups. No 3D engine on title/admin, no API keys, and no external services; ready for E06 audit and export.',
    i18nSection: 'Internationalization',
    i18nBody:
      'Spanish serves as the narrative source alongside English, Brazilian Portuguese, Japanese, and Hindi verified automatically for key and token parity.',
  },
  pending: {
    authTitle: 'Account & Secure Sign-In',
    authDetail:
      'Registration, login, recovery, and MFA on dedicated backend (no auth in P0).',
    syncTitle: 'Remote Sync & Conflict Handling',
    syncDetail:
      'Versioned saves on PostgreSQL/Linode with multi-device conflict resolution.',
    world3dTitle: 'Breeze Village 3D Scene',
    world3dDetail:
      'On-demand 100% procedural Three.js scene (faceted Low Poly); excluded from title and admin panel.',
  },
  diorama: {
    ariaLabel:
      'Faceted Low Poly illustration of Breeze Village on floating islands with green hills, windmills, colorful houses, and turquoise water',
  },
  techDemo3d: {
    heading: 'Breeze Village · 3D Diorama',
    subheading: 'Low Poly Breeze Village · 100% Procedural · InstancedMesh · LOD',
    canvasAria: 'Interactive procedural 3D Breeze Village diorama',
    controlsAria: '3D quality, atmosphere, and telemetry controls',
    showControls: 'Show panel',
    hideControls: 'Hide panel',
    loadingTitle: 'Generating procedural 3D Breeze Village diorama…',
    loadingBody:
      'The WebGL 2 renderer, floating island terrain, village props, and Root Network crystal beacon are generated procedurally on demand so the title stays under 2 MB.',
    errorTitle: 'Could not initialize WebGL 2',
    errorFallback: 'The browser could not create a Three.js graphics context.',
    contextLostNotice: 'WebGL context lost. Waiting for browser recovery…',
    qualityLabel: 'Quality preset',
    qualities: {
      low: 'Low',
      medium: 'Medium',
      high: 'High',
    },
    runBenchmarkCta: 'Run 3D sweep',
    benchmarkRunning: 'Measuring {{pct}}%',
    resetCameraCta: 'Reset camera',
    metricsHeading: 'Live engine telemetry',
    metricP95: 'p95 frame',
    metricDrawCalls: 'Draw calls',
    metricTriangles: 'Triangles',
    metricInstances: 'GPU instances',
    metricGpuResources: 'GPU Geo/Tex',
    metricMemory: 'JS heap',
    memoryUnavailable: 'Not exposed by browser',
    softwareWebglNote:
      'Software WebGL renderer detected (SwiftShader/CPU): dynamic shadows disabled to protect frame pacing.',
    benchmarkDoneTitle: 'Repeatable sweep completed',
    benchmarkDoneStats:
      '{{fps}} avg FPS · median {{median}} ms · p95 {{p95}} ms ({{samples}} samples)',
    cameraHint: 'Drag to orbit · Scroll to zoom · Esc to return to menu',
    solarCycleLabel: 'Solar lighting',
    solarAuto: 'Auto',
    solarNoon: 'Sunny noon',
    solarGoldenSunset: 'Golden sunset',
    solarSliderAria: 'Solar lighting phase between sunny noon and golden sunset',
  },
  adminReal: {
    breadcrumb: 'Live admin console · RBAC & audit',
    liveBanner:
      'Connected to real API · Authenticated as {{username}} ({{role}}) with verified TOTP MFA.',
    heading: 'Administrative console',
    subheading:
      'Server-verified metrics, sanitized account support, canonical content registry, and immutable audit trail.',
    sessionLabel: 'Active staff session',
    mfaVerifiedBadge: 'TOTP MFA verified',
    refreshCta: 'Refresh data',
    exportCsvCta: 'Export CSV',
    exportJsonCta: 'Export JSON',
    exportSuccess: '{{format}} report exported and recorded in audit logs.',
    openAccountCta: 'Open account & MFA',
    tabs: {
      metrics: 'Metrics',
      accounts: 'Accounts',
      content: 'Canonical content',
      audit: 'Audit log',
    },
    gates: {
      loading: 'Verifying staff session, RBAC role, and MFA status…',
      unauthenticatedTitle: 'Authentication required',
      unauthenticatedBody:
        'Sign in with an authorized staff account from the Account screen to access the administrative console.',
      forbiddenTitle: 'Access denied by RBAC',
      forbiddenBody:
        'Your current role does not grant administrative permissions on the server. All /api/v1/admin/* endpoints reject player accounts.',
      mfaTitle: 'TOTP MFA required',
      mfaBody:
        'Enable and verify a TOTP code in the Account screen before reading metrics, managing accounts, or viewing audit logs.',
      networkTitle: 'Administrative API unavailable',
      networkBody:
        'Could not reach the configured backend server. Verify that the Fastify API is running and accessible.',
    },
    filters: {
      rangeLabel: 'Date window (UTC)',
      range7d: '7 days',
      range30d: '30 days',
      range90d: '90 days',
      rangeAll: 'All',
      localeLabel: 'Language',
      allLocales: 'All languages',
      versionLabel: 'Game version',
      allVersions: 'All versions',
      sourceLabel: 'Event source',
      allSources: 'All sources',
      sourceServer: 'Server-verified',
      sourceClient: 'Client-reported',
      searchPlaceholder: 'Search by username…',
      allRoles: 'All roles',
      actionLabel: 'Audited action',
      allActions: 'All actions',
    },
    kpis: {
      totalAccounts: 'Registered accounts',
      activeAccounts: 'Active accounts',
      totalSaves: 'Saved games',
      mfaStaff: 'MFA-enabled staff',
      activePlayersPeriod: 'Active players (range)',
      serverEvents: 'Server-verified events',
      clientEvents: 'Client-reported events',
      clientErrors: 'Client errors',
      activePlayerNote:
        'Active player = distinct pseudonymous subject with server-verified activity.',
    },
    sections: {
      dailyTitle: 'Daily telemetry aggregates',
      dailyNote:
        'Figures queried directly from PostgreSQL with strict separation between server-verified and client-reported events.',
      territoriesTitle: 'Territory progression',
      territoriesNote: 'Live distribution of saved games across regions.',
      agentsTitle: '7 Primaries usage',
      agentsNote: 'Active party presence and recorded events per canonical Primary.',
      accountsTitle: 'Account support & governance',
      accountsNote:
        'Sanitized view excluding passwords, recovery emails, and MFA secrets. Every change requires an audit reason and revokes active sessions.',
      contentTitle: 'Canonical registry (7 Primaries)',
      contentNote:
        'Immutable reference loaded from canonical_agents alongside live content version and locale distributions.',
      versionsTitle: 'Content versions in saves',
      localesTitle: 'Locale distribution in profiles',
      auditTitle: 'Administrative audit trail',
      auditNote: 'Chronological record of staff reads, exports, and account mutations.',
    },
    table: {
      date: 'UTC date',
      locale: 'Locale',
      version: 'Version',
      activePlayers: 'Active',
      savedGames: 'Saves',
      serverEvents: 'Server',
      clientEvents: 'Client',
      errors: 'Errors',
      region: 'Territory / Region',
      saves: 'Saves',
      accounts: 'Accounts',
      introDone: 'Intro completed',
      agent: 'Primary',
      domain: 'Domain',
      activeSaves: 'In active party',
      recruited: 'Recruited',
      evolved: 'Evolutions',
      workshop: 'Workshop',
      username: 'Username',
      role: 'Role',
      status: 'Status',
      mfa: 'MFA',
      slots: 'Slots',
      actions: 'Actions',
      timestamp: 'UTC timestamp',
      actor: 'Actor',
      action: 'Action',
      resource: 'Resource',
      details: 'Details',
      contentVersion: 'Content version',
      profiles: 'Profiles',
    },
    status: {
      active: 'Active',
      suspended: 'Suspended',
      mfaOn: 'Enabled',
      mfaOff: 'Off',
    },
    accountActions: {
      suspendCta: 'Suspend',
      reactivateCta: 'Reactivate',
      changeRoleCta: 'Change role',
      reasonLabel: 'Audit reason (min. 8 characters)',
      reasonPlaceholder: 'E.g., Support ticket verification or approved role change…',
      confirmCta: 'Confirm action',
      cancelCta: 'Cancel',
      selfProtected: 'Own account protected',
      supportPlayerOnly: 'Support manages players only',
      updatedSuccess:
        'Account {{username}} updated and audited ({{revoked}} sessions revoked).',
    },
    empty: {
      daily: 'No daily aggregates match the selected filters.',
      territories: 'No saved games match these filters yet.',
      accounts: 'No accounts matched this query.',
      audit: 'No audit log entries match this filter.',
      versions: 'No content versions recorded yet.',
    },
  },
  sceneManager: {
    zones: {
      aldea_brisa_casa: {
        name: 'Mito’s House',
        subtitle: 'Interior · House of Green Windows · Darío’s Study Desk',
      },
      aldea_brisa_plaza: {
        name: 'Breeze Village Square',
        subtitle: 'Village · Wind Hills Mill & Root Network Beacon',
      },
      sendero_cristales: {
        name: 'Crystal Trail',
        subtitle: 'Trail · Suspension Bridge, Resonance Spires & Signal Clearing',
      },
    },
    spawns: {
      mito_desk: 'Mito’s desk',
      from_plaza: 'Doorway from the square',
      plaza_beacon: 'Root Network beacon',
      from_casa: 'Threshold of Mito’s House',
      from_sendero: 'North arch of Breeze Village',
      trailhead: 'Trailhead entrance',
      resonance_clearing: 'Resonance clearing',
    },
    zoneSectionLabel: 'Playable zones (lazy loaded)',
    activeZoneBadge: 'Active zone',
    transitionsMetric: 'Switches',
    scopesMetric: 'Active scopes',
    loadTimeMetric: 'Zone load',
    leakTestCta: 'Verify zero leaks',
    leakTestRunning: 'Cycling zones…',
    leakTestPass:
      'Zero leaks after {{transitions}} switches · ΔGeo {{deltaGeo}} · ΔTex {{deltaTex}} · Scopes {{scopes}}',
    leakTestFail: 'Leak detected: {{reasons}}',
    switchingZone: 'Switching zone and disposing GPU resources…',
  },
  interaction: {
    cameraFollowLabel: '3rd person',
    cameraOrbitLabel: 'Free orbit',
    controlsMoveHint:
      'WASD / Arrows walk · Shift sprint · Q/R or drag camera · E interact',
    interactKeyBadge: 'E',
    closeInspectCta: 'Close note',
    portalBadge: 'Zone passage',
    inspectBadge: 'Inspect',
    positionLabel: 'Position',
    saveSafePointCta: 'Save safe point',
    savingSafePoint: 'Saving…',
    safePointSaved: 'Safe point saved: {{zone}} (Slot {{slot}} · rev. {{rev}})',
    safePointSaveError: 'Could not save safe point.',
    enterWorldCta: 'Enter Breeze Village 3D',
    triggers: {
      exitToPlaza: {
        label: 'Doorway to Breeze Village Square',
        action: 'Step outside',
      },
      enterCasa: {
        label: 'House of Green Windows (Mito’s Home)',
        action: 'Enter house',
      },
      goToSendero: {
        label: 'Path to the Crystal Trail',
        action: 'Head to trail',
      },
      returnToPlaza: {
        label: 'Path back to Breeze Village',
        action: 'Return to square',
      },
      darioDesk: {
        label: 'Darío’s Study Desk',
        action: 'Read notebook',
      },
      plazaBeacon: {
        label: 'Root Network Beacon',
        action: 'Inspect beacon',
      },
      relayArch: {
        label: 'Trail Resonance Archway',
        action: 'Read inscription',
      },
      isletLookout: {
        label: 'East Islet Wind Lookout',
        action: 'Survey horizon',
      },
      windmillTerrace: {
        label: 'Breeze Village Windmill Terrace',
        action: 'Inspect windmill',
      },
    },
    inspect: {
      darioDesk: {
        title: 'Darío’s Notebook & Map',
        body: 'Between maintenance logs and unfinished Root Network sketches sits a highlighted coordinate north of Breeze Village: the Crystal Trail. The brass compass gently pulls toward the Wind Hills.',
      },
      plazaBeacon: {
        title: 'Breeze Village Ancient Beacon',
        body: 'The carved mineral spire anchors the local Root Network pulse. Though the signal has dimmed over the past few days, a steady resonance still echoes toward the Crystal Trail.',
      },
      relayArch: {
        title: 'Wind Hills Relay Archway',
        body: 'Twin basalt pillars frame the resonance clearing. Fresh atmospheric traces cling to the stone grooves—a clear sign that something, or someone, passed through not long ago.',
      },
      isletLookout: {
        title: 'Eastern Islet Wind Cairn',
        body: 'Across the timber footbridge, this quiet overlook faces the drifting islands of the Synthetic Archipelago. Steady breezes carry a faint resonance from the Wind Hills.',
      },
      windmillTerrace: {
        title: 'Wind Hills Synthetic Mill',
        body: 'Perched on the upper northern terrace of Breeze Village, this timber-and-stone mill harnesses steady updrafts for the plaza and workshop. Wooden signposts below mark the park paths and trailhead.',
      },
    },
  },
  narrative: {
    ui: {
      npcBadge: 'Dialogue',
      dialogueContinue: 'Continue',
      dialogueClose: 'Finish',
      dialogueHint: '1–3 choose · Enter continue · Esc close',
      journalButton: 'Journal (J)',
      journalTitle: 'Quest Journal',
      journalActiveTab: 'Active',
      journalCompletedTab: 'Completed',
      journalEmptyActive: 'No active quests right now.',
      journalEmptyCompleted: 'You have not completed any quests yet.',
      journalObjectivesHeading: 'Objectives',
      journalRewardHeading: 'Narrative Record',
      journalTrackCta: 'Pin to HUD',
      journalTrackedLabel: 'Pinned',
      journalMainBadge: 'Main',
      journalSideBadge: 'Side',
      journalStatusActive: 'Active',
      journalStatusCompleted: 'Completed',
      trackerHeading: 'Current Objective',
      trackerEmpty: 'Breeze Village at ease · Explore freely',
      questStartedToast: 'New quest: {{title}}',
      questCompletedToast: 'Quest completed: {{title}}',
      objectiveCompletedToast: 'Objective complete: {{label}}',
      indicatorQuestObjective: 'Active objective',
      indicatorQuestAvailable: 'Quest available',
      indicatorDialogue: 'Ready to talk',
      portraitLoading: 'Preparing 3D model…',
      portraitAria: 'Procedural 3D model of {{name}}',
    },
    npcs: {
      alma: {
        name: 'Alma',
        role: 'Mito’s Mother · Breeze Village Artisan',
        triggerLabel: 'Alma',
        triggerAction: 'Talk to Alma',
      },
      elara: {
        name: 'Elara',
        role: 'Root Network Archivist',
        triggerLabel: 'Elara',
        triggerAction: 'Talk to Elara',
      },
    },
    dialogues: {
      almaBeforeDesk: {
        greet:
          'Good morning, {{playerName}}. The wind shifted before dawn and the plaza beacon barely pulses. Have you checked the notebook Darío left on the desk?',
        choiceDesk: 'What did Darío write down before he left?',
        choiceDario: 'Do you think the signal drop is connected to him?',
        deskHint:
          'Step over to the study desk and inspect his map. Once you have the coordinate, come talk to me before heading out to the plaza.',
        darioMemory:
          'Your father knew every relay in the Wind Hills better than anyone. If he marked a spot in his notebook, he had a reason.',
      },
      almaAfterDesk: {
        notice:
          'Just as I thought, {{playerName}}—the coordinate points to the Crystal Trail. Do not head up there without speaking to Elara by the plaza beacon first.',
        choiceReady: 'I will head out to the plaza and find Elara right away.',
        choiceSignal: 'Why is checking that relay so urgent?',
        explainNetwork:
          'Without a steady Root Network pulse, the mills and sky-bridges of Breeze Village lose their bearings. Elara has been logging beacon readings all morning and will know what to look for.',
        sendToElara:
          'Step through the doorway into the plaza and talk with Elara. Keep steady footing up on the trail.',
      },
      almaFollowup: {
        encourage:
          'Elara is waiting near the plaza beacon. Once you reach the Crystal Trail, inspect the basalt relay arch closely.',
        afterRelay:
          'That fresh atmospheric trace on the relay arch proves something awakened beyond the village. The wind will bring answers soon.',
      },
      elaraIntro: {
        beaconReading:
          'Glad you are here, {{playerName}}. The Root Network beacon lost nearly all resonance at dawn, yet a clear echo still drifts down from the Crystal Trail.',
        trailBrief:
          'I need you to climb to the trail relay arch and check its stone inscription. Before you go, could you also help me log quick wind readings at the plaza beacon and the eastern islet?',
        choiceAcceptSurvey: 'Yes, I will gather both wind readings and report back.',
        choiceFocusTrail: 'I will head for the Crystal Trail first; let us talk later.',
        surveyAccepted:
          'Thank you. Inspect the central beacon and cross the timber footbridge to the eastern islet wind cairn, then bring your observations back to me.',
        trailFarewell:
          'Understood. The trailhead to the Crystal Trail lies northeast of the plaza. If you have time later, my wind survey will still be open.',
      },
      elaraSurveyTurnIn: {
        receiveReadings:
          'Readings logged—both the plaza beacon pulse and the eastern islet echo match the same atmospheric frequency rolling off the Wind Hills.',
        confirmNimbo:
          'Solid fieldwork. With both readings archived in the Root Network ledger, we can trace whatever is stirring beyond the trail.',
      },
      elaraFollowup: {
        offerSurveyAgain:
          'Air currents over the plaza remain steady. Would you like to help me log the wind readings at the beacon and the eastern islet?',
        choiceLater: 'Maybe later, thanks.',
        statusCheck:
          'The Breeze Village archive is up to date. Both the north path to the Crystal Trail and the eastern islet footbridge are clear.',
      },
    },
    quests: {
      aldeaSignal: {
        title: 'The Pulse of Breeze Village',
        summary:
          'The Root Network signal is fading across Breeze Village. Check Darío’s map, speak with Alma and Elara, and follow the echo to the Crystal Trail relay arch.',
        reward: 'Resonance coordinates logged in the Breeze Village journal',
        objectives: {
          inspectDesk: {
            label: 'Inspect Darío’s notebook on the desk',
            hint: 'Approach the desk inside Mito’s House and press E.',
          },
          talkAlma: {
            label: 'Speak with Alma about the coordinates',
            hint: 'Talk with Alma inside Mito’s House.',
          },
          talkElara: {
            label: 'Meet Elara in Breeze Village Plaza',
            hint: 'Exit to the plaza and find Elara near the central beacon.',
          },
          inspectRelay: {
            label: 'Inspect the Crystal Trail relay archway',
            hint: 'Take the north path from the plaza and cross the suspension bridge.',
          },
        },
      },
      windSurvey: {
        title: 'Eastern Wind Survey',
        summary:
          'Elara needs to compare the weakened central beacon pulse against the steady breeze reaching the eastern islet lookout.',
        reward: 'Root Network field entry signed by Elara',
        objectives: {
          inspectBeacon: {
            label: 'Inspect the central plaza beacon',
            hint: 'Approach the ancient beacon in Breeze Village Plaza.',
          },
          inspectIslet: {
            label: 'Inspect the eastern islet wind cairn',
            hint: 'Cross the wooden footbridge east of the plaza.',
          },
          reportElara: {
            label: 'Report both readings to Elara',
            hint: 'Return to Elara in Breeze Village Plaza.',
          },
        },
      },
    },
  },
  minimap: {
    ariaLabel: 'Zone compass and minimap',
    mapAria: 'Tactical minimap of the active zone',
    toggleKey: 'M',
    collapseAria: 'Collapse minimap',
    expandAria: 'Expand minimap',
    distanceMeters: '{{meters}} m',
    viaPortal: 'Via {{portal}}',
    legendPortal: 'Exit',
    legendNpc: 'NPC',
    legendInspect: 'Point',
    cardinals: {
      N: 'N',
      NE: 'NE',
      E: 'E',
      SE: 'SE',
      S: 'S',
      SW: 'SW',
      W: 'W',
      NW: 'NW',
    },
  },
} as const satisfies TranslationCatalog;
