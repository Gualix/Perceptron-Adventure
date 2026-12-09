/**
 * E24 5-Territory, 26-Location Atlas Locale Additions across all 5 canonical locales
 * (es, en, pt-BR, ja, hi).
 */

import type { LocaleCode, TranslationCatalog } from '../../core/i18n';

function buildTerritoryLocale(cfg: {
  readonly atlasHud: string;
  readonly atlasTitle: string;
  readonly atlasSubtitle: string;
  readonly currentBadge: string;
  readonly travelButton: string;
  readonly recruitPrimary: string;
  readonly defaultSpawn: string;
  readonly goToCienciaLabel: string;
  readonly goToCienciaAction: string;
  readonly portalLabel: string;
  readonly portalAction: string;
  readonly monumentLabel: string;
  readonly monumentAction: string;
  readonly territories: Readonly<Record<string, string>>;
  readonly locations: Readonly<Record<string, readonly [string, string]>>;
}): TranslationCatalog {
  const locObj: Record<string, { readonly name: string; readonly subtitle: string }> = {};
  for (const [id, [name, subtitle]] of Object.entries(cfg.locations)) {
    locObj[id] = { name, subtitle };
  }
  return {
    e24: {
      atlas: {
        hudButton: cfg.atlasHud,
        title: cfg.atlasTitle,
        subtitle: cfg.atlasSubtitle,
        currentBadge: cfg.currentBadge,
        travelButton: cfg.travelButton,
        recruitPrimary: cfg.recruitPrimary,
      },
      world: {
        defaultSpawnLabel: cfg.defaultSpawn,
        goToPlazaCiencia: {
          label: cfg.goToCienciaLabel,
          action: cfg.goToCienciaAction,
        },
        portalGeneric: {
          label: cfg.portalLabel,
          action: cfg.portalAction,
        },
        monumentTrigger: {
          label: cfg.monumentLabel,
          action: cfg.monumentAction,
        },
      },
      territories: cfg.territories,
      locations: locObj,
    },
  };
}

export const E24_TERRITORIES_LOCALE_ADDITIONS: Readonly<
  Record<LocaleCode, TranslationCatalog>
> = {
  es: buildTerritoryLocale({
    atlasHud: 'Atlas (G)',
    atlasTitle: 'Atlas del Archipiélago · 5 Territorios · 26 Ubicaciones',
    atlasSubtitle:
      'Explora los cinco territorios conectados y viaja entre islas sintéticas',
    currentBadge: 'Ubicación actual',
    travelButton: 'Viajar a esta isla',
    recruitPrimary: 'Vincular a {{name}} al equipo',
    defaultSpawn: 'Entrada de la isla',
    goToCienciaLabel: 'Portal sur · Plaza de la Ciencia',
    goToCienciaAction: 'Viajar a Plaza de la Ciencia',
    portalLabel: 'Portal territorial',
    portalAction: 'Cruzar portal',
    monumentLabel: 'Hito de la isla',
    monumentAction: 'Inspeccionar hito',
    territories: {
      territorios_brisa: 'Territorios de Brisa',
      tierras_centrales: 'Tierras Centrales',
      cordillera_celeste: 'Cordillera Celeste',
      tierras_umbral: 'Tierras del Umbral',
      tierras_silencio: 'Tierras del Silencio',
    },
    locations: {
      plaza_ciencia: [
        'Plaza de la Ciencia',
        'Nexo académico y puerta hacia las Tierras Centrales',
      ],
      puerto_nube: [
        'Puerto de las Nubes',
        'Muelle aéreo de enlace entre Brisa y las cumbres',
      ],
      montanas_vectoriales: [
        'Montañas Vectoriales',
        'Cumbres cinéticas donde aguarda Vector',
      ],
      archivo_vivo: ['Archivo Vivo', 'Biblioteca abierta de memoria distribuida'],
      puente_vectores: [
        'Puente de los Vectores',
        'Pasarela geométrica sobre corrientes ascendentes',
      ],
      isla_termodinamica: [
        'Isla Termodinámica',
        'Forja de equilibrio energético donde habita Lumo',
      ],
      observatorio_central: [
        'Observatorio Central',
        'Mirador de corrientes hacia la Cordillera Celeste',
      ],
      paso_viento_alto: [
        'Paso del Viento Alto',
        'Desfiladero alpino de la Cordillera Celeste',
      ],
      valle_glacial: ['Valle Glacial', 'Glaciar sereno de memoria donde aguarda Crono'],
      mirador_estelar: [
        'Mirador Estelar',
        'Terraza de hielo orientada a las constelaciones',
      ],
      cumbre_ecos: [
        'Cumbre de los Ecos',
        'Cresta resonante donde convergen señales antiguas',
      ],
      santuario_cristal: [
        'Santuario de Cristal',
        'Templo prismático previo a las Tierras del Umbral',
      ],
      puerta_umbral: [
        'Puerta del Umbral',
        'Arco fronterizo hacia las islas de razonamiento',
      ],
      isla_sinaptica: ['Isla Sináptica', 'Red de pilares lógicos donde aguarda Nodo'],
      jardin_fractal: ['Jardín Fractal', 'Invernadero geométrico donde florece Prisma'],
      laberinto_seniales: [
        'Laberinto de Señales',
        'Senderos entrelazados de validación óptica',
      ],
      torre_resonancia: ['Torre de Resonancia', 'Repetidor mayor de los Siete Dominios'],
      crucero_nexo: [
        'Crucero del Nexo',
        'Antesala suspendida frente a las Tierras del Silencio',
      ],
      borde_silencio: ['Borde del Silencio', 'Frontera serena donde cesa el viento'],
      mar_bruma: ['Mar de Bruma', 'Islote de basalto rodeado de niebla profunda'],
      ciudadela_nexo: [
        'Ciudadela de NEXO',
        'Fortaleza geométrica del coordinador central',
      ],
      nucleo_origen: ['Núcleo del Origen', 'Cámara final donde nació la Red Raíz'],
    },
  }),

  en: buildTerritoryLocale({
    atlasHud: 'Atlas (G)',
    atlasTitle: 'Archipelago Atlas · 5 Territories · 26 Locations',
    atlasSubtitle:
      'Explore all five connected territories and travel across synthetic islands',
    currentBadge: 'Current location',
    travelButton: 'Travel to island',
    recruitPrimary: 'Bond {{name}} to party',
    defaultSpawn: 'Island Entrance',
    goToCienciaLabel: 'South Portal · Science Plaza',
    goToCienciaAction: 'Travel to Science Plaza',
    portalLabel: 'Territory Portal',
    portalAction: 'Cross portal',
    monumentLabel: 'Island Landmark',
    monumentAction: 'Inspect landmark',
    territories: {
      territorios_brisa: 'Breeze Territories',
      tierras_centrales: 'Central Lands',
      cordillera_celeste: 'Celestial Range',
      tierras_umbral: 'Threshold Lands',
      tierras_silencio: 'Silence Lands',
    },
    locations: {
      plaza_ciencia: ['Science Plaza', 'Academic nexus and gateway to the Central Lands'],
      puerto_nube: ['Cloud Harbor', 'Sky dock linking Breeze to the central peaks'],
      montanas_vectoriales: ['Vector Mountains', 'Kinetic ridges where Vector awaits'],
      archivo_vivo: ['Living Archive', 'Open-air library of distributed memory'],
      puente_vectores: ['Vector Bridge', 'Geometric span above rising updrafts'],
      isla_termodinamica: [
        'Thermodynamic Island',
        'Energy balance forge where Lumo dwells',
      ],
      observatorio_central: ['Central Observatory', 'Lookout facing the Celestial Range'],
      paso_viento_alto: ['High Wind Pass', 'Alpine pass into the Celestial Range'],
      valle_glacial: ['Glacial Valley', 'Serene memory glacier where Crono awaits'],
      mirador_estelar: ['Starlight Overlook', 'Ice terrace facing the constellations'],
      cumbre_ecos: ['Echo Summit', 'Resonant ridge where ancient signals converge'],
      santuario_cristal: [
        'Crystal Sanctuary',
        'Prismatic shrine before the Threshold Lands',
      ],
      puerta_umbral: ['Threshold Gate', 'Boundary arch toward the reasoning islands'],
      isla_sinaptica: ['Synaptic Island', 'Network of logical pillars where Nodo awaits'],
      jardin_fractal: ['Fractal Garden', 'Geometric conservatory where Prisma blooms'],
      laberinto_seniales: ['Signal Labyrinth', 'Interwoven paths of optical validation'],
      torre_resonancia: ['Resonance Tower', 'Grand relay of the Seven Domains'],
      crucero_nexo: ['NEXO Crossing', 'Suspended ante-chamber facing the Silence Lands'],
      borde_silencio: ['Edge of Silence', 'Still frontier where the winds fade'],
      mar_bruma: ['Mist Sea', 'Basalt islet surrounded by deep fog'],
      ciudadela_nexo: [
        'Citadel of NEXO',
        'Geometric stronghold of the central coordinator',
      ],
      nucleo_origen: ['Origin Core', 'Final chamber where the Root-Net began'],
    },
  }),

  'pt-BR': buildTerritoryLocale({
    atlasHud: 'Atlas (G)',
    atlasTitle: 'Atlas do Arquipélago · 5 Territórios · 26 Locais',
    atlasSubtitle:
      'Explore os cinco territórios conectados e viaje entre ilhas sintéticas',
    currentBadge: 'Local atual',
    travelButton: 'Viajar para esta ilha',
    recruitPrimary: 'Vincular {{name}} à equipe',
    defaultSpawn: 'Entrada da ilha',
    goToCienciaLabel: 'Portal sul · Praça da Ciência',
    goToCienciaAction: 'Viajar para Praça da Ciência',
    portalLabel: 'Portal territorial',
    portalAction: 'Cruzar portal',
    monumentLabel: 'Marco da ilha',
    monumentAction: 'Inspecionar marco',
    territories: {
      territorios_brisa: 'Territórios de Brisa',
      tierras_centrales: 'Terras Centrais',
      cordillera_celeste: 'Cordilheira Celeste',
      tierras_umbral: 'Terras do Limiar',
      tierras_silencio: 'Terras do Silêncio',
    },
    locations: {
      plaza_ciencia: ['Praça da Ciência', 'Nexo acadêmico e portal às Terras Centrais'],
      puerto_nube: ['Porto das Nuvens', 'Cais aéreo entre Brisa e os picos centrais'],
      montanas_vectoriales: [
        'Montanhas Vetoriais',
        'Picos cinéticos onde Vector aguarda',
      ],
      archivo_vivo: ['Arquivo Vivo', 'Biblioteca aberta de memória distribuída'],
      puente_vectores: [
        'Ponte dos Vetores',
        'Passarela geométrica sobre correntes de ar',
      ],
      isla_termodinamica: [
        'Ilha Termodinâmica',
        'Forja de equilíbrio energético onde Lumo habita',
      ],
      observatorio_central: [
        'Observatório Central',
        'Mirante voltado à Cordilheira Celeste',
      ],
      paso_viento_alto: [
        'Passo do Vento Alto',
        'Desfiladeiro alpino da Cordilheira Celeste',
      ],
      valle_glacial: ['Vale Glacial', 'Geleira serena de memória onde Crono aguarda'],
      mirador_estelar: ['Mirante Estelar', 'Terraço de gelo voltado às constelações'],
      cumbre_ecos: ['Cume dos Ecos', 'Crista ressonante de sinais antigos'],
      santuario_cristal: [
        'Santuário de Cristal',
        'Templo prismático antes das Terras do Limiar',
      ],
      puerta_umbral: ['Porta do Limiar', 'Arco fronteiriço para as ilhas de raciocínio'],
      isla_sinaptica: ['Ilha Sináptica', 'Rede de pilares lógicos onde Nodo aguarda'],
      jardin_fractal: ['Jardim Fractal', 'Estufa geométrica onde Prisma floresce'],
      laberinto_seniales: [
        'Labirinto de Sinais',
        'Caminhos entrelaçados de validação óptica',
      ],
      torre_resonancia: ['Torre de Ressonância', 'Repetidor maior dos Sete Domínios'],
      crucero_nexo: [
        'Cruzamento do NEXO',
        'Antessala suspensa frente às Terras do Silêncio',
      ],
      borde_silencio: ['Borda do Silêncio', 'Fronteira serena onde o vento cessa'],
      mar_bruma: ['Mar de Bruma', 'Ilhota de basalto cercada por névoa profunda'],
      ciudadela_nexo: ['Cidadela de NEXO', 'Fortaleza geométrica do coordenador central'],
      nucleo_origen: ['Núcleo da Origem', 'Câmara final onde nasceu a Rede Raiz'],
    },
  }),

  ja: buildTerritoryLocale({
    atlasHud: 'アトラス (G)',
    atlasTitle: '群島アトラス · 5領域 · 26拠点',
    atlasSubtitle: '5つの領域と26の合成島を巡るナビゲーション',
    currentBadge: '現在地',
    travelButton: 'この島へ移動',
    recruitPrimary: '{{name}}を仲間に入れる',
    defaultSpawn: '島の入口',
    goToCienciaLabel: '南ポータル · 科学の広場',
    goToCienciaAction: '科学の広場へ移動',
    portalLabel: '領域ポータル',
    portalAction: 'ポータルを通過',
    monumentLabel: '島のランドマーク',
    monumentAction: 'ランドマークを調べる',
    territories: {
      territorios_brisa: 'ブリーズ領域',
      tierras_centrales: '中央諸島',
      cordillera_celeste: '蒼穹山脈',
      tierras_umbral: '境界諸島',
      tierras_silencio: '静寂の地',
    },
    locations: {
      plaza_ciencia: ['科学の広場', '中央諸島へ続く学術の結節点'],
      puerto_nube: ['雲の港', 'ブリーズと中央山脈を結ぶ空の港'],
      montanas_vectoriales: ['ベクター山脈', 'ベクターが待つ運動の峰'],
      archivo_vivo: ['生きた書庫', '分散記憶の屋外図書館'],
      puente_vectores: ['ベクター大橋', '上昇気流に架かる幾何学の橋'],
      isla_termodinamica: ['熱力学島', 'ルモが棲むエネルギー均衡の炉'],
      observatorio_central: ['中央天文台', '蒼穹山脈を望む観測拠点'],
      paso_viento_alto: ['高風の峠', '蒼穹山脈への高山峠'],
      valle_glacial: ['氷河の谷', 'クロノが待つ静かな記憶の氷河'],
      mirador_estelar: ['星見の展望台', '星座を仰ぐ氷のテラス'],
      cumbre_ecos: ['エコー山頂', '古の信号が集う共鳴の尾根'],
      santuario_cristal: ['水晶の聖域', '境界諸島の手前にあるプリズム神殿'],
      puerta_umbral: ['境界の門', '推論の島々へ続く境界アーチ'],
      isla_sinaptica: ['シナプス島', 'ノードが待つ論理柱のネットワーク'],
      jardin_fractal: ['フラクタル庭園', 'プリズマが咲く幾何学庭園'],
      laberinto_seniales: ['信号の迷宮', '光学検証が交錯する小道'],
      torre_resonancia: ['共鳴の塔', '七領域を結ぶ大中継塔'],
      crucero_nexo: ['NEXO交差点', '静寂の地を望む空中前室'],
      borde_silencio: ['静寂の縁', '風が止む穏やかな境界'],
      mar_bruma: ['霧の海', '深い霧に包まれた玄武岩の小島'],
      ciudadela_nexo: ['NEXO城塞', '中央調整者の幾何学要塞'],
      nucleo_origen: ['起源の核', 'ルートネット誕生の最終室'],
    },
  }),

  hi: buildTerritoryLocale({
    atlasHud: 'एटलस (G)',
    atlasTitle: 'द्वीपसमूह एटलस · 5 क्षेत्र · 26 स्थान',
    atlasSubtitle: 'सभी पाँच जुड़े क्षेत्रों का अन्वेषण करें और कृत्रिम द्वीपों की यात्रा करें',
    currentBadge: 'वर्तमान स्थान',
    travelButton: 'इस द्वीप पर जाएँ',
    recruitPrimary: '{{name}} को दल में जोड़ें',
    defaultSpawn: 'द्वीप प्रवेश',
    goToCienciaLabel: 'दक्षिण पोर्टल · विज्ञान चौक',
    goToCienciaAction: 'विज्ञान चौक जाएँ',
    portalLabel: 'क्षेत्र पोर्टल',
    portalAction: 'पोर्टल पार करें',
    monumentLabel: 'द्वीप स्मारक',
    monumentAction: 'स्मारक देखें',
    territories: {
      territorios_brisa: 'ब्रीज़ क्षेत्र',
      tierras_centrales: 'मध्य भूमि',
      cordillera_celeste: 'दिव्य पर्वतमाला',
      tierras_umbral: 'सीमांत भूमि',
      tierras_silencio: 'मौन भूमि',
    },
    locations: {
      plaza_ciencia: ['विज्ञान चौक', 'मध्य भूमि की ओर शैक्षणिक केंद्र'],
      puerto_nube: ['मेघ बंदरगाह', 'ब्रीज़ और मध्य शिखरों को जोड़ने वाला आकाश घाट'],
      montanas_vectoriales: ['वेक्टर पर्वत', 'गतिज शिखर जहाँ वेक्टर प्रतीक्षारत है'],
      archivo_vivo: ['जीवित अभिलेखागार', 'वितरित स्मृति का खुला पुस्तकालय'],
      puente_vectores: ['वेक्टर सेतु', 'ऊर्ध्व वायु धाराओं पर ज्यामितीय पुल'],
      isla_termodinamica: ['ऊष्मागतिक द्वीप', 'ऊर्जा संतुलन केंद्र जहाँ लूमो रहता है'],
      observatorio_central: ['केंद्रीय वेधशाला', 'दिव्य पर्वतमाला की ओर वेधशाला'],
      paso_viento_alto: ['उच्च पवन दर्रा', 'दिव्य पर्वतमाला का अल्पाइन दर्रा'],
      valle_glacial: ['हिमनद घाटी', 'शांत स्मृति हिमनद जहाँ क्रोनो प्रतीक्षारत है'],
      mirador_estelar: ['तारामंडल मंच', 'नक्षत्रों की ओर हिम छत'],
      cumbre_ecos: ['इको शिखर', 'प्राचीन संकेतों का अनुनाद शिखर'],
      santuario_cristal: ['क्रिस्टल देवालय', 'सीमांत भूमि से पहले का प्रिज़्म मंदिर'],
      puerta_umbral: ['सीमांत द्वार', 'तर्क द्वीपों का सीमा द्वार'],
      isla_sinaptica: ['सिनेप्टिक द्वीप', 'तार्किक स्तंभों का जाल जहाँ नोडो है'],
      jardin_fractal: ['फ्रैक्टल उद्यान', 'ज्यामितीय उद्यान जहाँ प्रिज़्मा खिलता है'],
      laberinto_seniales: ['संकेत भूलभुलैया', 'ऑप्टिकल सत्यापन की पगडंडियाँ'],
      torre_resonancia: ['अनुनाद मीनार', 'सात क्षेत्रों का प्रमुख रिले'],
      crucero_nexo: ['नेक्सो चौराहा', 'मौन भूमि के सामने निलंबित कक्ष'],
      borde_silencio: ['मौन की सीमा', 'शांत सीमा जहाँ पवन थम जाती है'],
      mar_bruma: ['धुंध सागर', 'गहरी धुंध से घिरा बेसाल्ट द्वीप'],
      ciudadela_nexo: ['नेक्सो दुर्ग', 'केंद्रीय समन्वयक का ज्यामितीय दुर्ग'],
      nucleo_origen: ['उद्गम केंद्र', 'अंतिम कक्ष जहाँ रूट-नेट जन्मा था'],
    },
  }),
};
