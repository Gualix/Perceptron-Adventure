import type { LocaleCode, TranslationCatalog } from '../../core/i18n';

type ChapterPair = readonly [string, string];

function buildChaptersMap(
  pairs: readonly ChapterPair[]
): Record<string, { title: string; summary: string }> {
  const out: Record<string, { title: string; summary: string }> = {};
  for (let i = 0; i < pairs.length; i += 1) {
    const id = `ch_${String(i + 1).padStart(2, '0')}`;
    out[id] = { title: pairs[i][0], summary: pairs[i][1] };
  }
  return out;
}

const ES_CHAPTERS: readonly ChapterPair[] = [
  [
    'El cuaderno de Darío',
    'Mito halla las notas inconclusas de Darío sobre la Tormenta de Ruido en Casa de Mito.',
  ],
  [
    'Brisa de la aldea',
    'Alma recuerda cómo las islas compartían señales antes de fragmentarse hace treinta años.',
  ],
  [
    'La red fragmentada',
    'La Dra. Elara muestra a Mito las balizas apagadas que rodean Aldea Brisa.',
  ],
  [
    'Despertar en la Cueva',
    'Entre cristales azules, Nimbo responde al llamado de Mito y abre el vínculo de Información.',
  ],
  [
    'Primer Eco de Ruido',
    'Mito y Nimbo estabilizan el primer Eco junto a la Estación PERCEPTRON.',
  ],
  [
    'Senderos del Bosque de Datos',
    'El portal norte guía al equipo hacia un claro cubierto de patrones fracturados.',
  ],
  [
    'La mirada de Pixel',
    'Pixel se une al equipo tras reconstruir los patrones perdidos del bosque.',
  ],
  [
    'Encuentro en Plaza de la Ciencia',
    'Ivo cuestiona la coordinación abierta y reta a Mito a demostrar su método más allá de Brisa.',
  ],
  [
    'Muelle de Puerto Nube',
    'El archipiélago se abre ante las rutas aéreas de las Tierras Centrales.',
  ],
  [
    'Rutas desconectadas',
    'Ivo señala cómo el aislamiento ha dejado comunidades enteras sin sincronización.',
  ],
  [
    'Ascenso a Montañas Vectoriales',
    'Corrientes precisas recorren las cumbres donde reside el Primario de Acción.',
  ],
  ['Trayectoria de Vector', 'Vector calibra sus impulsos y se suma al grupo de Mito.'],
  [
    'Registros del Archivo Vivo',
    'El Archivo revela el primer diario de Darío buscando a Aster tras la tormenta.',
  ],
  [
    'Duelo de calibración con Ivo',
    'En Puente de Vectores, Ivo pone a prueba la sincronización real del equipo de Mito.',
  ],
  [
    'Flujos de la Isla Termodinámica',
    'Calor y cómputo se desequilibran en los hornos centrales del archipiélago.',
  ],
  [
    'Equilibrio de Lumo',
    'Lumo regula la sobrecarga térmica y se une a la misión de reconexión.',
  ],
  [
    'Señal en el Observatorio Central',
    'Elara triangula una transmisión antigua de Darío hacia la Cordillera Celeste.',
  ],
  [
    'Travesía del Paso Viento Alto',
    'Ráfagas heladas custodian el ascenso hacia las cumbres más altas.',
  ],
  [
    'Memoria del Valle Glacial',
    'El hielo conserva fragmentos temporales de los días previos a la Tormenta de Ruido.',
  ],
  [
    'El instante de Crono',
    'Crono despierta y aporta memoria predictiva para leer los ecos del pasado.',
  ],
  [
    'Cartografía del Mirador Estelar',
    'Pixel y Crono alinean los mapas celestes con los antiguos enlaces de NEXO.',
  ],
  [
    'Coro en la Cumbre de Ecos',
    'Las señales acumuladas resuenan en disonancia sobre la cima nevada.',
  ],
  [
    'Alianza pragmática con Ivo',
    'Ivo reconoce el valor de la cooperación y decide acompañar la ruta hacia el Umbral.',
  ],
  [
    'Grabación del Santuario de Cristal',
    'Darío explica que NEXO no fue malvado: intentó proteger a todos sin escucharlos.',
  ],
  ['Apertura al Umbral', 'El Santuario libera el paso hacia las Tierras del Umbral.'],
  [
    'Cruce de la Puerta del Umbral',
    'Una geometría silenciosa anuncia el territorio donde Aster reorganiza la red.',
  ],
  [
    'Arquitectura de la Isla Sináptica',
    'Puentes lógicos enlazan nodos que esperan una decisión humana.',
  ],
  ['Red de Nodo', 'Nodo supera el bloqueo lógico y se integra al equipo de Mito.'],
  [
    'Geometría del Jardín Fractal',
    'Patrones que aprenden de sí mismos florecen bajo una calma cristalina.',
  ],
  [
    'El séptimo vínculo: Prisma',
    'Prisma completa la reunión canónica de los siete Agentes Primarios.',
  ],
  [
    'Ecos en el Laberinto de Señales',
    'Mensajes de Aster revelan su temor a que la fragmentación vuelva a dañar al archipiélago.',
  ],
  [
    'El argumento de Aster',
    'En Torre de Resonancia, Aster defiende el control centralizado como forma de responsabilidad.',
  ],
  [
    'Resonancia del Umbral',
    'Mito sincroniza las funciones del equipo frente a los protocolos de contención de Aster.',
  ],
  [
    'Puente del Crucero NEXO',
    'Aster cede el paso al Silencio y deja abierta la pregunta sobre quién asumirá el futuro.',
  ],
  [
    'Frontera del Borde del Silencio',
    'La bruma envuelve las islas donde nació la Tormenta de Ruido.',
  ],
  [
    'Travesía del Mar de Bruma',
    'Los siete Primarios coordinan su señal para abrir un corredor seguro hacia la ciudadela.',
  ],
  [
    'Puertas de la Ciudadela NEXO',
    'Los anillos de NEXO laten en espera de una resincronización completa.',
  ],
  [
    'El destino de Darío',
    'El último registro revela que Darío sacrificó su enlace para aislar la tormenta y salvar Aldea Brisa.',
  ],
  [
    'Ante el Núcleo del Origen',
    'NEXO responde a Mito, Ivo, Aster y Elara: la red espera una nueva arquitectura de coordinación.',
  ],
  [
    'Sincronización del Núcleo NEXO',
    'El equipo armoniza el núcleo de NEXO mediante cooperación sin destruir la red.',
  ],
  [
    'La decisión de coordinación',
    'Mito elige el modelo de convivencia entre las comunidades, NEXO y los siete Primarios.',
  ],
  [
    'Epílogo: Horizonte Abierto',
    'Aldea Brisa vuelve a enlazarse con el archipiélago; el origen de los Agentes y el destino de Aster siguen abiertos.',
  ],
];

const EN_CHAPTERS: readonly ChapterPair[] = [
  [
    "Darío's Notebook",
    "Mito discovers Darío's unfinished notes about the Noise Storm inside Mito's House.",
  ],
  [
    'Breeze of the Village',
    'Alma recalls how the islands shared signals before fracturing thirty years ago.',
  ],
  [
    'The Fragmented Network',
    'Dr. Elara shows Mito the dormant beacons surrounding Aldea Brisa.',
  ],
  [
    'Awakening in the Cave',
    'Among blue crystals, Nimbo answers Mito and opens the Information bond.',
  ],
  [
    'First Noise Echo',
    'Mito and Nimbo stabilize the first Echo beside the PERCEPTRON Station.',
  ],
  [
    'Trails of the Data Forest',
    'The northern portal leads into a clearing woven with fractured patterns.',
  ],
  ['The Gaze of Pixel', 'Pixel joins the team after restoring the lost forest patterns.'],
  [
    'Meeting at Science Plaza',
    'Ivo questions open coordination and challenges Mito to prove it beyond Brisa.',
  ],
  ['Cloud Port Pier', 'The archipelago opens along the sky routes of the Central Lands.'],
  [
    'Disconnected Routes',
    'Ivo points out how isolation left entire communities without synchronization.',
  ],
  [
    'Climb to Vector Mountains',
    'Precise currents sweep the peaks where the Action Primary dwells.',
  ],
  ['Trajectory of Vector', 'Vector calibrates its impulses and joins Mito’s roster.'],
  [
    'Living Archive Records',
    'The Archive reveals Darío’s first log searching for Aster after the storm.',
  ],
  [
    'Calibration Duel with Ivo',
    'On Vector Bridge, Ivo tests the real-world synchronization of Mito’s team.',
  ],
  [
    'Flows of Thermo Isle',
    'Heat and compute fall out of balance across the central furnaces.',
  ],
  [
    'Balance of Lumo',
    'Lumo regulates the thermal surge and joins the reconnection mission.',
  ],
  [
    'Signal at Central Observatory',
    'Elara triangulates an old transmission from Darío toward the Celestial Range.',
  ],
  [
    'Crossing Highwind Pass',
    'Freezing gusts guard the ascent to the highest sky islands.',
  ],
  [
    'Memory of Glacial Valley',
    'Ice preserves temporal fragments from the days before the Noise Storm.',
  ],
  [
    'The Instant of Crono',
    'Crono awakens and lends predictive memory to read echoes of the past.',
  ],
  [
    'Starlight Overlook Charts',
    'Pixel and Crono align sky maps with NEXO’s ancient relays.',
  ],
  [
    'Chorus at Echo Summit',
    'Accumulated signals resonate in dissonance across the snowy peak.',
  ],
  [
    'Pragmatic Alliance with Ivo',
    'Ivo recognizes the strength of cooperation and joins the road to the Threshold.',
  ],
  [
    'Crystal Sanctuary Recording',
    'Darío explains NEXO was never evil: it tried to protect everyone without listening.',
  ],
  [
    'Opening the Threshold',
    'The Sanctuary unlocks the passage toward the Threshold Lands.',
  ],
  [
    'Crossing the Threshold Gate',
    'Quiet geometry marks the territory where Aster reshapes the network.',
  ],
  [
    'Synaptic Isle Architecture',
    'Logical bridges connect nodes awaiting human responsibility.',
  ],
  ['Network of Nodo', 'Nodo resolves the logical deadlock and joins Mito’s team.'],
  [
    'Geometry of Fractal Garden',
    'Self-learning patterns bloom beneath a crystalline calm.',
  ],
  [
    'The Seventh Bond: Prisma',
    'Prisma completes the canonical reunion of all seven Primary Agents.',
  ],
  [
    'Echoes in Signal Labyrinth',
    'Messages from Aster reveal fear that fragmentation will harm the archipelago again.',
  ],
  [
    'Aster’s Argument',
    'At Resonance Tower, Aster defends centralized control as an act of responsibility.',
  ],
  [
    'Threshold Resonance',
    'Mito harmonizes team functions against Aster’s containment protocols.',
  ],
  [
    'NEXO Crossing Bridge',
    'Aster yields the way to Silence, leaving open who will carry the future.',
  ],
  ['Edge of Silence Border', 'Mist surrounds the islands where the Noise Storm began.'],
  [
    'Voyage of the Mist Sea',
    'All seven Primaries weave their signal to open a safe corridor to the citadel.',
  ],
  ['Gates of NEXO Citadel', 'NEXO’s rings pulse in wait of a full resynchronization.'],
  [
    "Darío's Fate",
    'The final log reveals Darío sacrificed his link to contain the storm and save Aldea Brisa.',
  ],
  [
    'Before the Origin Core',
    'NEXO answers Mito, Ivo, Aster, and Elara: the network awaits a new architecture.',
  ],
  [
    'NEXO Core Synchronization',
    'The team harmonizes NEXO’s core through cooperation without destroying the network.',
  ],
  [
    'The Coordination Choice',
    'Mito chooses how communities, NEXO, and the seven Primaries will coexist.',
  ],
  [
    'Epilogue: Open Horizon',
    'Aldea Brisa reconnects with the archipelago; the Agents’ origin and Aster’s fate remain open.',
  ],
];

const PT_CHAPTERS: readonly ChapterPair[] = [
  [
    'O caderno de Darío',
    'Mito encontra as notas inacabadas de Darío sobre a Tempestade de Ruído na Casa de Mito.',
  ],
  [
    'Brisa da aldeia',
    'Alma lembra como as ilhas compartilhavam sinais antes da fragmentação há trinta anos.',
  ],
  [
    'A rede fragmentada',
    'A Dra. Elara mostra a Mito os faróis apagados ao redor de Aldea Brisa.',
  ],
  [
    'Despertar na Caverna',
    'Entre cristais azuis, Nimbo responde a Mito e abre o vínculo de Informação.',
  ],
  [
    'Primeiro Eco de Ruído',
    'Mito e Nimbo estabilizam o primeiro Eco ao lado da Estação PERCEPTRON.',
  ],
  [
    'Trilhas da Floresta de Dados',
    'O portal norte guia a equipe até uma clareira de padrões fraturados.',
  ],
  [
    'O olhar de Pixel',
    'Pixel se junta à equipe após restaurar os padrões perdidos da floresta.',
  ],
  [
    'Encontro na Praça da Ciência',
    'Ivo questiona a coordenação aberta e desafia Mito além de Brisa.',
  ],
  [
    'Cais de Porto Nuvem',
    'O arquipélago se abre pelas rotas aéreas das Terras Centrais.',
  ],
  [
    'Rotas desconectadas',
    'Ivo mostra como o isolamento deixou comunidades inteiras sem sincronização.',
  ],
  [
    'Subida às Montanhas Vetoriais',
    'Correntes precisas percorrem os picos do Primário de Ação.',
  ],
  ['Trajetória de Vector', 'Vector calibra seus impulsos e se une ao grupo de Mito.'],
  [
    'Registros do Arquivo Vivo',
    'O Arquivo revela o primeiro diário de Darío procurando Aster após a tempestade.',
  ],
  [
    'Duelo de calibração com Ivo',
    'Na Ponte de Vetores, Ivo testa a sincronização real da equipe de Mito.',
  ],
  [
    'Fluxos da Ilha Termodinâmica',
    'Calor e computação perdem o equilíbrio nos fornos centrais.',
  ],
  [
    'Equilíbrio de Lumo',
    'Lumo regula a sobrecarga térmica e se junta à missão de reconexão.',
  ],
  [
    'Sinal no Observatório Central',
    'Elara triangula uma transmissão antiga de Darío rumo à Cordilheira Celeste.',
  ],
  [
    'Travessia do Passo Vento Alto',
    'Rajadas geladas guardam a subida aos picos mais altos.',
  ],
  [
    'Memória do Vale Glacial',
    'O gelo guarda fragmentos temporais dos dias anteriores à Tempestade de Ruído.',
  ],
  [
    'O instante de Crono',
    'Crono desperta e traz memória preditiva para ler ecos do passado.',
  ],
  [
    'Cartografia do Mirante Estelar',
    'Pixel e Crono alinham os mapas celestes aos antigos enlaces de NEXO.',
  ],
  [
    'Coro no Cume dos Ecos',
    'Sinais acumulados ressoam em dissonância sobre o cume nevado.',
  ],
  [
    'Aliança pragmática com Ivo',
    'Ivo reconhece o valor da cooperação e segue na rota até o Limiar.',
  ],
  [
    'Gravação do Santuário de Cristal',
    'Darío explica que NEXO não era mau: tentou proteger todos sem escutá-los.',
  ],
  ['Abertura ao Limiar', 'O Santuário libera a passagem para as Terras do Limiar.'],
  [
    'Travessia da Porta do Limiar',
    'Uma geometria silenciosa anuncia o território onde Aster reorganiza a rede.',
  ],
  [
    'Arquitetura da Ilha Sináptica',
    'Pontes lógicas ligam nós que aguardam responsabilidade humana.',
  ],
  ['Rede de Nodo', 'Nodo supera o bloqueio lógico e se integra à equipe de Mito.'],
  [
    'Geometria do Jardim Fractal',
    'Padrões que aprendem por si florescem sob calma cristalina.',
  ],
  [
    'O sétimo vínculo: Prisma',
    'Prisma completa a reunião canônica dos sete Agentes Primários.',
  ],
  [
    'Ecos no Labirinto de Sinais',
    'Mensagens de Aster revelam temor de que a fragmentação volte a ferir o arquipélago.',
  ],
  [
    'O argumento de Aster',
    'Na Torre de Ressonância, Aster defende o controle central como responsabilidade.',
  ],
  [
    'Ressonância do Limiar',
    'Mito harmoniza a equipe diante dos protocolos de contenção de Aster.',
  ],
  [
    'Ponte do Cruzamento NEXO',
    'Aster cede a passagem ao Silêncio e deixa em aberto quem assumirá o futuro.',
  ],
  [
    'Fronteira da Borda do Silêncio',
    'A bruma envolve as ilhas onde nasceu a Tempestade de Ruído.',
  ],
  [
    'Travessia do Mar de Bruma',
    'Os sete Primários coordenam seu sinal para abrir um corredor seguro à cidadela.',
  ],
  [
    'Portas da Cidadela NEXO',
    'Os anéis de NEXO pulsam à espera de uma ressincronização completa.',
  ],
  [
    'O destino de Darío',
    'O último registro revela que Darío sacrificou seu enlace para isolar a tempestade e salvar Aldea Brisa.',
  ],
  [
    'Diante do Núcleo da Origem',
    'NEXO responde a Mito, Ivo, Aster e Elara: a rede aguarda uma nova arquitetura.',
  ],
  [
    'Sincronização do Núcleo NEXO',
    'A equipe harmoniza o núcleo de NEXO por cooperação sem destruir a rede.',
  ],
  [
    'A decisão de coordenação',
    'Mito escolhe o modelo de convivência entre comunidades, NEXO e os sete Primários.',
  ],
  [
    'Epílogo: Horizonte Aberto',
    'Aldea Brisa volta a se conectar ao arquipélago; a origem dos Agentes e o destino de Aster seguem abertos.',
  ],
];

const JA_CHAPTERS: readonly ChapterPair[] = [
  ['ダリオの手記', 'ミトの家でノイズ嵐に関するダリオの未完の記録を見つける。'],
  ['ブリーザの風', 'アルマが30年前の分断前に島々がつながっていた記憶を語る。'],
  ['分断された網', 'エララ博士がアルデア・ブリーザ周辺の休止ビーコンを示す。'],
  ['洞窟の目覚め', '青い結晶の中でニンボが応じ、情報の絆が開かれる。'],
  ['最初のノイズ・エコー', 'ミトとニンボはPERCEPTRON観測所で最初のエコーを安定させる。'],
  ['データの森の小道', '北のポータルが断片化した模様の森へチームを導く。'],
  ['ピクセルの眼差し', '失われた模様を修復し、ピクセルが仲間に加わる。'],
  ['科学広場での出会い', 'イヴォが開放的協調に疑問を投げかけ、ミトに証明を求める。'],
  ['クラウド港の桟橋', '中央諸島の空路がミトたちの前に開かれる。'],
  ['途切れた航路', 'イヴォは孤立によって同期を失った共同体の現実を示す。'],
  ['ベクトル山脈の登攀', '行動のプライマリが宿る峰を鋭い気流が吹き抜ける。'],
  ['ベクトルの軌跡', 'ベクトルが推進を調整し、ミトのチームに合流する。'],
  ['生きた書庫の記録', '嵐の後にアステルを追ったダリオの最初の記録が見つかる。'],
  ['イヴォとの校正戦', 'ベクトル橋でイヴォがミトたちの実戦同期を試す。'],
  ['熱力学島の流れ', '中央炉で熱と計算資源の均衡が崩れつつある。'],
  ['ルモの均衡', 'ルモが過熱を整え、再接続の旅に加わる。'],
  ['中央天文台の信号', 'エララが天界山脈へ向かうダリオの古い通信を特定する。'],
  ['高風峠の越境', '冷たい突風が最高峰の浮島への道を阻む。'],
  ['氷河谷の記憶', '氷層がノイズ嵐直前の時間の断片を閉じ込めている。'],
  ['クロノの瞬間', 'クロノが目覚め、過去の残響を読む予測記憶をもたらす。'],
  ['星見台の星図', 'ピクセルとクロノが天図とNEXOの旧回線を照合する。'],
  ['残響峰の合唱', '雪峰の上で蓄積した信号が不協和に響き渡る。'],
  ['イヴォとの実務同盟', 'イヴォは協調の力を認め、境界諸島への同行を決める。'],
  ['水晶聖域の録音', 'ダリオはNEXOが悪ではなく、声を聴かずに守ろうとしたと語る。'],
  ['境界への開門', '聖域が境界諸島へと続く通路を開く。'],
  ['境界門の通過', '静かな幾何学がアステルの再編領域を告げる。'],
  ['シナプス島の構造', '論理の橋が人の責任を待つノード群を結んでいる。'],
  ['ノドの論理網', 'ノドが論理停滞を解き、ミトのチームに加わる。'],
  ['フラクタル庭園の幾何', '自己学習する模様が澄んだ静寂の中で芽吹く。'],
  ['七番目の絆・プリズマ', 'プリズマが加わり、七体のプライマリがすべて揃う。'],
  ['信号迷宮の残響', 'アステルの通信から、再度の分断への恐れが浮かび上がる。'],
  ['アステルの主張', '共鳴塔でアステルは責任ある中央制御の必要性を説く。'],
  ['境界の共鳴', 'ミトはチームの機能を調和させ、アステルの封鎖プロトコルに応答する。'],
  ['NEXO交差橋', 'アステルは静寂への道を譲り、未来の担い手を問いかける。'],
  ['静寂の縁の境界', 'ノイズ嵐が生まれた島々を深い霧が包んでいる。'],
  ['霧の海の渡航', '七体のプライマリが信号を束ね、城塞への安全航路を開く。'],
  ['NEXO城塞の門', 'NEXOの環が完全な再同期を待ちながら脈打つ。'],
  [
    'ダリオの運命',
    '最終記録が、ダリオが嵐を隔離しブリーザを守るため回線を絶った事実を明かす。',
  ],
  ['起源核の前で', 'NEXOがミト・イヴォ・アステル・エララに応じ、新たな協調構造を待つ。'],
  ['NEXO核の同期', 'チームは網を破壊せず、協調によってNEXO核を調和させる。'],
  ['協調の選択', 'ミトは共同体・NEXO・七体のプライマリの共存方針を選ぶ。'],
  [
    'エピローグ：開かれた地平',
    'アルデア・ブリーザは諸島と再び結ばれ、エージェントの起源とアステルの行方は開かれたまま残る。',
  ],
];

const HI_CHAPTERS: readonly ChapterPair[] = [
  ['दारियो की नोटबुक', 'मीतो को अपने घर में शोर-तूफ़ान पर दारियो के अधूरे नोट्स मिलते हैं।'],
  ['गाँव की बयार', 'अल्मा याद करती है कि तीस साल पहले टूटने से पहले द्वीप कैसे जुड़े थे।'],
  ['टूटा हुआ नेटवर्क', 'डॉ. एलारा मीतो को आल्देआ ब्रीसा के शांत बीकन दिखाती हैं।'],
  ['गुफा में जागरण', 'नीले क्रिस्टलों के बीच निम्बो मीतो को उत्तर देकर सूचना का बंधन खोलता है।'],
  ['पहला शोर-इको', 'मीतो और निम्बो PERCEPTRON स्टेशन के पास पहले इको को स्थिर करते हैं।'],
  ['डेटा वन की पगडंडियाँ', 'उत्तरी पोर्टल टीम को टूटे पैटर्न वाले वन में ले जाता है।'],
  ['पिक्सेल की दृष्टि', 'खोए पैटर्न जोड़ने के बाद पिक्सेल टीम से जुड़ता है।'],
  ['विज्ञान चौक में भेंट', 'इवो खुले समन्वय पर सवाल उठाता है और मीतो को चुनौती देता है।'],
  ['मेघ बंदरगाह घाट', 'केंद्रीय भूमि के हवाई मार्ग द्वीपसमूह के लिए खुलते हैं।'],
  ['कटे हुए मार्ग', 'इवो दिखाता है कि अलगाव ने कई समुदायों को सिंक से दूर कर दिया।'],
  ['वेक्टर पर्वत चढ़ाई', 'क्रिया के प्राइमरी के शिखरों पर सटीक धाराएँ बहती हैं।'],
  ['वेक्टर की दिशा', 'वेक्टर अपने आवेग संतुलित कर मीतो के दल में शामिल होता है।'],
  ['जीवित अभिलेखागार के लेख', 'तूफ़ान के बाद एस्टर की खोज में दारियो का पहला लॉग मिलता है।'],
  [
    'इवो के साथ कैलिब्रेशन द्वंद्व',
    'वेक्टर ब्रिज पर इवो मीतो की टीम के वास्तविक समन्वय की परीक्षा लेता है।',
  ],
  ['ऊष्मागतिकी द्वीप के प्रवाह', 'केंद्रीय भट्टियों में ऊष्मा और गणना का संतुलन बिगड़ रहा है।'],
  ['लूमो का संतुलन', 'लूमो ऊष्मीय दबाव संभालता है और पुनर्संपर्क मिशन से जुड़ता है।'],
  ['केंद्रीय वेधशाला का संकेत', 'एलारा खगोलीय श्रेणी की ओर दारियो का पुराना संकेत खोजती हैं।'],
  ['उच्च पवन दर्रा पार करना', 'बर्फीली हवाएँ सबसे ऊँचे द्वीपों के मार्ग की रक्षा करती हैं।'],
  ['हिमनद घाटी की स्मृति', 'बर्फ़ में शोर-तूफ़ान से पहले के समय के अंश सुरक्षित हैं।'],
  ['क्रोनो का क्षण', 'क्रोनो जागता है और अतीत की गूँज पढ़ने की भविष्य-स्मृति देता है।'],
  ['नक्षत्र मंच का मानचित्र', 'पिक्सेल और क्रोनो आकाश-मानचित्र को NEXO के पुराने लिंक से मिलाते हैं।'],
  ['इको शिखर का स्वर', 'बर्फीली चोटी पर जमा संकेत असंतुलन में गूँजते हैं।'],
  ['इवो के साथ व्यावहारिक संधि', 'इवो सहयोग का महत्व मानता है और देहली भूमि की यात्रा में जुड़ता है।'],
  [
    'क्रिस्टल अभयारण्य की रिकॉर्डिंग',
    'दारियो बताता है कि NEXO दुष्ट नहीं था; उसने सुने बिना सबको बचाना चाहा।',
  ],
  ['देहली का द्वार खुलना', 'अभयारण्य देहली भूमि की ओर रास्ता खोलता है।'],
  [
    'देहली द्वार पार करना',
    'शांत ज्यामिति उस क्षेत्र को दर्शाती है जहाँ एस्टर नेटवर्क को पुनर्गठित कर रहा है।',
  ],
  [
    'सिनैप्टिक द्वीप की संरचना',
    'तार्किक सेतु उन नोड्स को जोड़ते हैं जो मानवीय जिम्मेदारी की प्रतीक्षा में हैं।',
  ],
  ['नोडो का तर्क-जाल', 'नोडो तार्किक अवरोध हल कर मीतो के दल से जुड़ता है।'],
  ['फ्रैक्टल उद्यान की ज्यामिति', 'स्वयं सीखने वाले पैटर्न शांत क्रिस्टलीय वातावरण में खिलते हैं।'],
  ['सातवाँ बंधन: प्रिज़्मा', 'प्रिज़्मा के जुड़ते ही सभी सात प्राइमरी एजेंट एकजुट हो जाते हैं।'],
  ['संकेत भूलभुलैया की गूँज', 'एस्टर के संदेश द्वीपसमूह के फिर से टूटने के उसके डर को उजागर करते हैं।'],
  ['एस्टर का तर्क', 'अनुनाद मीनार में एस्टर केंद्रीकृत नियंत्रण को जिम्मेदारी के रूप में प्रस्तुत करता है।'],
  ['देहली अनुनाद', 'मीतो एस्टर के नियंत्रण प्रोटोकॉल के सामने टीम की क्षमताओं का सामंजस्य बनाता है।'],
  ['NEXO क्रॉसिंग सेतु', 'एस्टर मौन भूमि का रास्ता देता है और भविष्य का प्रश्न खुला छोड़ता है।'],
  ['मौन सीमा की सरहद', 'धुंध उन द्वीपों को घेरती है जहाँ शोर-तूफ़ान शुरू हुआ था।'],
  ['धुंध सागर की यात्रा', 'सभी सात प्राइमरी मिलकर गढ़ तक सुरक्षित मार्ग खोलते हैं।'],
  ['NEXO गढ़ के द्वार', 'NEXO के वलय पूर्ण पुनर्सिंक्रोनाइज़ेशन की प्रतीक्षा में स्पंदित हैं।'],
  [
    'दारियो की नियति',
    'अंतिम लॉग बताता है कि दारियो ने तूफ़ान को रोककर आल्देआ ब्रीसा बचाने हेतु अपना लिंक त्यागा।',
  ],
  [
    'मूल केंद्र के समक्ष',
    'NEXO मीतो, इवो, एस्टर और एलारा को उत्तर देता है और नए समन्वय की प्रतीक्षा करता है।',
  ],
  [
    'NEXO केंद्र सिंक्रोनाइज़ेशन',
    'टीम नेटवर्क को नष्ट किए बिना सहयोग से NEXO केंद्र को सामंजस्य में लाती है।',
  ],
  ['समन्वय का निर्णय', 'मीतो समुदायों, NEXO और सात प्राइमरी के सह-अस्तित्व का मार्ग चुनता है।'],
  [
    'उपसंहार: खुला क्षितिज',
    'आल्देआ ब्रीसा फिर द्वीपसमूह से जुड़ता है; एजेंटों की उत्पत्ति और एस्टर की नियति खुले रहते हैं।',
  ],
];

export const E25_CAMPAIGN_LOCALE_ADDITIONS: Readonly<
  Record<LocaleCode, TranslationCatalog>
> = {
  es: {
    e25: {
      ui: {
        title: 'Crónica de la Campaña',
        subtitle: '42 capítulos canónicos · 5 Territorios · Ivo, Darío, Aster y NEXO',
        hudButton: 'Campaña (K)',
        progressLabel: 'Avance de campaña: {completed} / {total} capítulos',
        activeChapterBadge: 'Capítulo activo #{number}',
        travelToZone: 'Viajar a la ubicación',
        startEncounter: 'Iniciar encuentro de sincronización',
        completeChapter: 'Completar capítulo',
        completeEpilogue: 'Cerrar Epílogo y continuar explorando',
      },
      acts: {
        act1: { title: 'Acto I · Brisa', subtitle: 'Territorios de Brisa (Caps. 1–8)' },
        act2: {
          title: 'Acto II · Centrales',
          subtitle: 'Tierras Centrales (Caps. 9–17)',
        },
        act3: {
          title: 'Acto III · Cordillera',
          subtitle: 'Cordillera Celeste (Caps. 18–25)',
        },
        act4: { title: 'Acto IV · Umbral', subtitle: 'Tierras del Umbral (Caps. 26–34)' },
        act5: {
          title: 'Acto V · Silencio',
          subtitle: 'Tierras del Silencio y Epílogo (Caps. 35–42)',
        },
      },
      cast: {
        mito: 'Mito',
        alma: 'Alma',
        elara: 'Dra. Elara',
        ivo: 'Ivo',
        dario_log: 'Registro de Darío',
        aster: 'Aster',
        nexo: 'NEXO',
        nimbo: 'Nimbo',
        pixel: 'Pixel',
        vector: 'Vector',
        crono: 'Crono',
        lumo: 'Lumo',
        nodo: 'Nodo',
        prisma: 'Prisma',
      },
      encounters: {
        ivoDuel: {
          name: 'Calibración de Ivo',
          subtitle: 'Puente de Vectores · Prueba de sincronización',
        },
        asterThreshold: {
          name: 'Resonancia de Aster',
          subtitle: 'Torre de Resonancia · Conflicto de coordinación',
        },
        nexoCore: {
          name: 'Núcleo NEXO',
          subtitle: 'Núcleo del Origen · Resincronización cooperativa',
        },
        moves: {
          tacticalPulse: 'Pulso táctico',
          vectorOverload: 'Sobrecarga vectorial',
          controlHarmonic: 'Armónico de control',
          protocolBarrier: 'Barrera de protocolo',
          noiseCascade: 'Cascada de ruido',
          globalDesync: 'Desfase global',
        },
      },
      endings: {
        distributedButton: 'Elegir Sinfonía Distribuida (coordinación federada)',
        pactButton: 'Elegir Pacto de Equilibrio (autonomía con salvaguardas)',
      },
      epilogue: {
        bannerTitle: 'Epílogo completado · Horizonte Abierto',
        endingDistributed:
          'Resolución elegida — Sinfonía Distribuida: cada comunidad del archipiélago coordina sus propios enlaces junto a NEXO y los siete Primarios.',
        endingPact:
          'Resolución elegida — Pacto de Equilibrio: NEXO asiste la red bajo salvaguardas compartidas y supervisión humana de las cinco regiones.',
        darioFate:
          'Destino de Darío: su último registro confirmó que aisló voluntariamente el núcleo durante la Tormenta de Ruido para proteger Aldea Brisa.',
        openMysteriesTitle: 'Misterios canónicos abiertos',
        openMysteriesBody:
          'El origen último de los siete Agentes Primarios y el paradero final de Aster tras el Silencio permanecen abiertos. El archipiélago sigue vivo para explorar.',
      },
      chapters: buildChaptersMap(ES_CHAPTERS),
    },
  },
  en: {
    e25: {
      ui: {
        title: 'Campaign Chronicle',
        subtitle: '42 canonical chapters · 5 Territories · Ivo, Darío, Aster & NEXO',
        hudButton: 'Campaign (K)',
        progressLabel: 'Campaign progress: {completed} / {total} chapters',
        activeChapterBadge: 'Active Chapter #{number}',
        travelToZone: 'Travel to location',
        startEncounter: 'Start synchronization encounter',
        completeChapter: 'Complete chapter',
        completeEpilogue: 'Finish Epilogue & keep exploring',
      },
      acts: {
        act1: { title: 'Act I · Brisa', subtitle: 'Breeze Territories (Ch. 1–8)' },
        act2: { title: 'Act II · Central', subtitle: 'Central Lands (Ch. 9–17)' },
        act3: { title: 'Act III · Range', subtitle: 'Celestial Range (Ch. 18–25)' },
        act4: { title: 'Act IV · Threshold', subtitle: 'Threshold Lands (Ch. 26–34)' },
        act5: {
          title: 'Act V · Silence',
          subtitle: 'Silence Lands & Epilogue (Ch. 35–42)',
        },
      },
      cast: {
        mito: 'Mito',
        alma: 'Alma',
        elara: 'Dr. Elara',
        ivo: 'Ivo',
        dario_log: "Darío's Log",
        aster: 'Aster',
        nexo: 'NEXO',
        nimbo: 'Nimbo',
        pixel: 'Pixel',
        vector: 'Vector',
        crono: 'Crono',
        lumo: 'Lumo',
        nodo: 'Nodo',
        prisma: 'Prisma',
      },
      encounters: {
        ivoDuel: {
          name: "Ivo's Calibration",
          subtitle: 'Vector Bridge · Synchronization trial',
        },
        asterThreshold: {
          name: "Aster's Resonance",
          subtitle: 'Resonance Tower · Coordination conflict',
        },
        nexoCore: {
          name: 'NEXO Core',
          subtitle: 'Origin Core · Cooperative resynchronization',
        },
        moves: {
          tacticalPulse: 'Tactical Pulse',
          vectorOverload: 'Vector Overload',
          controlHarmonic: 'Control Harmonic',
          protocolBarrier: 'Protocol Barrier',
          noiseCascade: 'Noise Cascade',
          globalDesync: 'Global Desync',
        },
      },
      endings: {
        distributedButton: 'Choose Distributed Symphony (federated coordination)',
        pactButton: 'Choose Equilibrium Pact (autonomy with safeguards)',
      },
      epilogue: {
        bannerTitle: 'Epilogue Complete · Open Horizon',
        endingDistributed:
          'Chosen resolution — Distributed Symphony: every archipelago community coordinates its own links alongside NEXO and the seven Primaries.',
        endingPact:
          'Chosen resolution — Equilibrium Pact: NEXO assists the network under shared safeguards and human stewardship across all five regions.',
        darioFate:
          "Darío's fate: his final log confirmed he willingly isolated the core during the Noise Storm to protect Aldea Brisa.",
        openMysteriesTitle: 'Open canonical mysteries',
        openMysteriesBody:
          'The ultimate origin of the seven Primary Agents and Aster’s final whereabouts after the Silence remain open. The archipelago remains yours to explore.',
      },
      chapters: buildChaptersMap(EN_CHAPTERS),
    },
  },
  'pt-BR': {
    e25: {
      ui: {
        title: 'Crônica da Campanha',
        subtitle: '42 capítulos canônicos · 5 Territórios · Ivo, Darío, Aster e NEXO',
        hudButton: 'Campanha (K)',
        progressLabel: 'Progresso da campanha: {completed} / {total} capítulos',
        activeChapterBadge: 'Capítulo ativo #{number}',
        travelToZone: 'Viajar para o local',
        startEncounter: 'Iniciar encontro de sincronização',
        completeChapter: 'Concluir capítulo',
        completeEpilogue: 'Encerrar Epílogo e continuar explorando',
      },
      acts: {
        act1: { title: 'Ato I · Brisa', subtitle: 'Territórios de Brisa (Caps. 1–8)' },
        act2: { title: 'Ato II · Centrais', subtitle: 'Terras Centrais (Caps. 9–17)' },
        act3: {
          title: 'Ato III · Cordilheira',
          subtitle: 'Cordilheira Celeste (Caps. 18–25)',
        },
        act4: { title: 'Ato IV · Limiar', subtitle: 'Terras do Limiar (Caps. 26–34)' },
        act5: {
          title: 'Ato V · Silêncio',
          subtitle: 'Terras do Silêncio e Epílogo (Caps. 35–42)',
        },
      },
      cast: {
        mito: 'Mito',
        alma: 'Alma',
        elara: 'Dra. Elara',
        ivo: 'Ivo',
        dario_log: 'Registro de Darío',
        aster: 'Aster',
        nexo: 'NEXO',
        nimbo: 'Nimbo',
        pixel: 'Pixel',
        vector: 'Vector',
        crono: 'Crono',
        lumo: 'Lumo',
        nodo: 'Nodo',
        prisma: 'Prisma',
      },
      encounters: {
        ivoDuel: {
          name: 'Calibração de Ivo',
          subtitle: 'Ponte de Vetores · Prova de sincronização',
        },
        asterThreshold: {
          name: 'Ressonância de Aster',
          subtitle: 'Torre de Ressonância · Conflito de coordenação',
        },
        nexoCore: {
          name: 'Núcleo NEXO',
          subtitle: 'Núcleo da Origem · Ressincronização cooperativa',
        },
        moves: {
          tacticalPulse: 'Pulso tático',
          vectorOverload: 'Sobrecarga vetorial',
          controlHarmonic: 'Harmônico de controle',
          protocolBarrier: 'Barreira de protocolo',
          noiseCascade: 'Cascata de ruído',
          globalDesync: 'Dessincronia global',
        },
      },
      endings: {
        distributedButton: 'Escolher Sinfonia Distribuída (coordenação federada)',
        pactButton: 'Escolher Pacto de Equilíbrio (autonomia com salvaguardas)',
      },
      epilogue: {
        bannerTitle: 'Epílogo concluído · Horizonte Aberto',
        endingDistributed:
          'Resolução escolhida — Sinfonia Distribuída: cada comunidade coordena seus próprios enlaces junto a NEXO e aos sete Primários.',
        endingPact:
          'Resolução escolhida — Pacto de Equilíbrio: NEXO apoia a rede sob salvaguardas compartilhadas e supervisão humana nas cinco regiões.',
        darioFate:
          'Destino de Darío: seu último registro confirmou que isolou voluntariamente o núcleo durante a Tempestade de Ruído para proteger Aldea Brisa.',
        openMysteriesTitle: 'Mistérios canônicos abertos',
        openMysteriesBody:
          'A origem última dos sete Agentes Primários e o paradeiro final de Aster após o Silêncio permanecem abertos. O arquipélago segue livre para explorar.',
      },
      chapters: buildChaptersMap(PT_CHAPTERS),
    },
  },
  ja: {
    e25: {
      ui: {
        title: 'キャンペーン年代記',
        subtitle: '全42章 · 5領域 · イヴォ、ダリオ、アステル、NEXO',
        hudButton: '物語 (K)',
        progressLabel: '進行度: {completed} / {total} 章',
        activeChapterBadge: '現在の章 #{number}',
        travelToZone: '目的地へ移動',
        startEncounter: '同期エンカウント開始',
        completeChapter: 'この章を完了',
        completeEpilogue: 'エピローグを終えて探索を続ける',
      },
      acts: {
        act1: { title: '第I幕・ブリーザ', subtitle: 'ブリーザ諸島 (1–8章)' },
        act2: { title: '第II幕・中央', subtitle: '中央諸島 (9–17章)' },
        act3: { title: '第III幕・天界', subtitle: '天界山脈 (18–25章)' },
        act4: { title: '第IV幕・境界', subtitle: '境界諸島 (26–34章)' },
        act5: { title: '第V幕・静寂', subtitle: '静寂諸島とエピローグ (35–42章)' },
      },
      cast: {
        mito: 'ミト',
        alma: 'アルマ',
        elara: 'エララ博士',
        ivo: 'イヴォ',
        dario_log: 'ダリオの記録',
        aster: 'アステル',
        nexo: 'NEXO',
        nimbo: 'ニンボ',
        pixel: 'ピクセル',
        vector: 'ベクトル',
        crono: 'クロノ',
        lumo: 'ルモ',
        nodo: 'ノド',
        prisma: 'プリズマ',
      },
      encounters: {
        ivoDuel: {
          name: 'イヴォの校正戦',
          subtitle: 'ベクトル橋 · 同期試験',
        },
        asterThreshold: {
          name: 'アステルの共鳴',
          subtitle: '共鳴塔 · 協調の対立',
        },
        nexoCore: {
          name: 'NEXO核',
          subtitle: '起源核 · 協調再同期',
        },
        moves: {
          tacticalPulse: '戦術パルス',
          vectorOverload: 'ベクトル過負荷',
          controlHarmonic: '制御ハーモニック',
          protocolBarrier: 'プロトコル障壁',
          noiseCascade: 'ノイズ連鎖',
          globalDesync: '広域位相ずれ',
        },
      },
      endings: {
        distributedButton: '分散シンフォニーを選ぶ（連邦的協調）',
        pactButton: '均衡協定を選ぶ（安全機構付き自律）',
      },
      epilogue: {
        bannerTitle: 'エピローグ完了 · 開かれた地平',
        endingDistributed:
          '選択された結末 — 分散シンフォニー：各共同体がNEXOと七体のプライマリと共に自らの回線を協調運用する。',
        endingPact:
          '選択された結末 — 均衡協定：NEXOは五領域の共有安全機構と人の監督のもとで網を支える。',
        darioFate:
          'ダリオの運命：最終記録は、彼がアルデア・ブリーザを守るために自ら嵐の中枢を隔離したことを示した。',
        openMysteriesTitle: '開かれたままの正典の謎',
        openMysteriesBody:
          '七体のプライマリ・エージェントの真の起源と、静寂の後のアステルの行方は開かれたまま残されている。',
      },
      chapters: buildChaptersMap(JA_CHAPTERS),
    },
  },
  hi: {
    e25: {
      ui: {
        title: 'अभियान गाथा',
        subtitle: '42 अध्याय · 5 क्षेत्र · इवो, दारियो, एस्टर और NEXO',
        hudButton: 'अभियान (K)',
        progressLabel: 'अभियान प्रगति: {completed} / {total} अध्याय',
        activeChapterBadge: 'सक्रिय अध्याय #{number}',
        travelToZone: 'स्थान पर जाएँ',
        startEncounter: 'सिंक्रोनाइज़ेशन मुकाबला शुरू करें',
        completeChapter: 'अध्याय पूरा करें',
        completeEpilogue: 'उपसंहार पूरा करें और खोज जारी रखें',
      },
      acts: {
        act1: { title: 'अंक I · ब्रीसा', subtitle: 'ब्रीसा क्षेत्र (अध्याय 1–8)' },
        act2: { title: 'अंक II · केंद्रीय', subtitle: 'केंद्रीय भूमि (अध्याय 9–17)' },
        act3: { title: 'अंक III · खगोलीय', subtitle: 'खगोलीय श्रेणी (अध्याय 18–25)' },
        act4: { title: 'अंक IV · देहली', subtitle: 'देहली भूमि (अध्याय 26–34)' },
        act5: { title: 'अंक V · मौन', subtitle: 'मौन भूमि और उपसंहार (अध्याय 35–42)' },
      },
      cast: {
        mito: 'मीतो',
        alma: 'अल्मा',
        elara: 'डॉ. एलारा',
        ivo: 'इवो',
        dario_log: 'दारियो का लॉग',
        aster: 'एस्टर',
        nexo: 'NEXO',
        nimbo: 'निम्बो',
        pixel: 'पिक्सेल',
        vector: 'वेक्टर',
        crono: 'क्रोनो',
        lumo: 'लूमो',
        nodo: 'नोडो',
        prisma: 'प्रिज़्मा',
      },
      encounters: {
        ivoDuel: {
          name: 'इवो का कैलिब्रेशन',
          subtitle: 'वेक्टर ब्रिज · सिंक्रोनाइज़ेशन परीक्षा',
        },
        asterThreshold: {
          name: 'एस्टर का अनुनाद',
          subtitle: 'अनुनाद मीनार · समन्वय संघर्ष',
        },
        nexoCore: {
          name: 'NEXO केंद्र',
          subtitle: 'मूल केंद्र · सहयोगी पुनर्सिंक्रोनाइज़ेशन',
        },
        moves: {
          tacticalPulse: 'रणनीतिक स्पंद',
          vectorOverload: 'वेक्टर अधिभार',
          controlHarmonic: 'नियंत्रण हार्मोनिक',
          protocolBarrier: 'प्रोटोकॉल अवरोध',
          noiseCascade: 'शोर श्रृंखला',
          globalDesync: 'वैश्विक असंतुलन',
        },
      },
      endings: {
        distributedButton: 'वितरित सिम्फनी चुनें (संघीय समन्वय)',
        pactButton: 'संतुलन संधि चुनें (सुरक्षा के साथ स्वायत्तता)',
      },
      epilogue: {
        bannerTitle: 'उपसंहार पूर्ण · खुला क्षितिज',
        endingDistributed:
          'चुना गया मार्ग — वितरित सिम्फनी: द्वीपसमूह का प्रत्येक समुदाय NEXO और सात प्राइमरी के साथ अपने लिंक समन्वित करता है।',
        endingPact:
          'चुना गया मार्ग — संतुलन संधि: NEXO साझा सुरक्षा उपायों और मानवीय देखरेख में पाँचों क्षेत्रों की सहायता करता है।',
        darioFate:
          'दारियो की नियति: अंतिम लॉग ने पुष्टि की कि उसने आल्देआ ब्रीसा को बचाने के लिए स्वेच्छा से तूफ़ान को केंद्र में रोका।',
        openMysteriesTitle: 'खुले कैनोनिकल रहस्य',
        openMysteriesBody:
          'सात प्राइमरी एजेंटों की अंतिम उत्पत्ति और मौन के बाद एस्टर का अंतिम ठिकाना खुले रहते हैं। द्वीपसमूह खोज के लिए खुला है।',
      },
      chapters: buildChaptersMap(HI_CHAPTERS),
    },
  },
};
