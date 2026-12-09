/**
 * E23 Remaining 5 Primaries (Vector, Crono, Lumo, Nodo, Prisma), 30 Functions,
 * 3 Synergies & 5 Minigames across all 5 canonical locales (es, en, pt-BR, ja, hi).
 */

import type { LocaleCode, TranslationCatalog } from '../../core/i18n';

function buildPrimaryLocalePack(cfg: {
  readonly domains: {
    readonly action: string;
    readonly memory: string;
    readonly energy: string;
    readonly reasoning: string;
    readonly learning: string;
  };
  readonly synergies: {
    readonly impulsoName: string;
    readonly impulsoDesc: string;
    readonly circuitoName: string;
    readonly circuitoDesc: string;
    readonly sintesisName: string;
    readonly sintesisDesc: string;
  };
  readonly minigames: {
    readonly vectorTitle: string;
    readonly vectorSub: string;
    readonly cronoTitle: string;
    readonly cronoSub: string;
    readonly lumoTitle: string;
    readonly lumoSub: string;
    readonly nodoTitle: string;
    readonly nodoSub: string;
    readonly prismaTitle: string;
    readonly prismaSub: string;
  };
  readonly primaries: Readonly<
    Record<
      'vector' | 'crono' | 'lumo' | 'nodo' | 'prisma',
      {
        readonly name: string;
        readonly title: string;
        readonly description: string;
        readonly fNames: readonly [string, string, string, string, string, string];
        readonly fDescs: readonly [string, string, string, string, string, string];
      }
    >
  >;
}): TranslationCatalog {
  const packPrimary = (id: 'vector' | 'crono' | 'lumo' | 'nodo' | 'prisma') => {
    const p = cfg.primaries[id];
    return {
      name: p.name,
      title: p.title,
      description: p.description,
      functions: {
        f1: { name: p.fNames[0], description: p.fDescs[0] },
        f2: { name: p.fNames[1], description: p.fDescs[1] },
        f3: { name: p.fNames[2], description: p.fDescs[2] },
        f4: { name: p.fNames[3], description: p.fDescs[3] },
        f5: { name: p.fNames[4], description: p.fDescs[4] },
        f6: { name: p.fNames[5], description: p.fDescs[5] },
      },
    };
  };

  return {
    e23: {
      domains: cfg.domains,
      synergies: {
        impulsoPredictivo: {
          name: cfg.synergies.impulsoName,
          description: cfg.synergies.impulsoDesc,
        },
        circuitoRazonado: {
          name: cfg.synergies.circuitoName,
          description: cfg.synergies.circuitoDesc,
        },
        sintesisAprendizaje: {
          name: cfg.synergies.sintesisName,
          description: cfg.synergies.sintesisDesc,
        },
      },
      minigames: {
        laboratorio_trayectorias: {
          title: cfg.minigames.vectorTitle,
          subtitle: cfg.minigames.vectorSub,
        },
        siguiente_instante: {
          title: cfg.minigames.cronoTitle,
          subtitle: cfg.minigames.cronoSub,
        },
        equilibrio_recursos: {
          title: cfg.minigames.lumoTitle,
          subtitle: cfg.minigames.lumoSub,
        },
        red_logica: {
          title: cfg.minigames.nodoTitle,
          subtitle: cfg.minigames.nodoSub,
        },
        descenso_error: {
          title: cfg.minigames.prismaTitle,
          subtitle: cfg.minigames.prismaSub,
        },
      },
      primaries: {
        vector: packPrimary('vector'),
        crono: packPrimary('crono'),
        lumo: packPrimary('lumo'),
        nodo: packPrimary('nodo'),
        prisma: packPrimary('prisma'),
      },
    },
  };
}

export const E23_ALL_PRIMARIES_LOCALE_ADDITIONS: Readonly<
  Record<LocaleCode, TranslationCatalog>
> = {
  es: buildPrimaryLocalePack({
    domains: {
      action: 'Acción',
      memory: 'Memoria / Predicción',
      energy: 'Energía / Cómputo',
      reasoning: 'Razonamiento',
      learning: 'Aprendizaje',
    },
    synergies: {
      impulsoName: 'Impulso Predictivo',
      impulsoDesc: 'Vector + Crono activos: +1 token inicial y +15 % daño perforante.',
      circuitoName: 'Circuito Razonado',
      circuitoDesc: 'Lumo + Nodo activos: +1 token inicial y +15 % daño perforante.',
      sintesisName: 'Síntesis de Aprendizaje',
      sintesisDesc: 'Prisma + Nimbo activos: +1 token inicial y +20 % daño perforante.',
    },
    minigames: {
      vectorTitle: 'Laboratorio de trayectorias',
      vectorSub: 'Calcula el impulso exacto para alcanzar la distancia objetivo.',
      cronoTitle: 'El siguiente instante',
      cronoSub: 'Predice el próximo valor de la secuencia temporal.',
      lumoTitle: 'Equilibrio de recursos',
      lumoSub: 'Balancea la carga energética del tercer nodo hasta 100 %.',
      nodoTitle: 'Red lógica',
      nodoSub: 'Resuelve la salida de la compuerta lógica AND, OR o XOR.',
      prismaTitle: 'Descenso del error',
      prismaSub: 'Elige el ajuste que minimiza el error residual.',
    },
    primaries: {
      vector: {
        name: 'Vector',
        title: 'Agente Primario de la Acción',
        description:
          'Especialista cinético de las Montañas Vectoriales; convierte dirección e impulso en ataques precisos.',
        fNames: [
          'Impulso Lineal',
          'Corte Vectorial',
          'Guardia Inercial',
          'Giro Cinemático',
          'Salto de Trayectoria',
          'Catapulta Absoluta',
        ],
        fDescs: [
          'Ataque directo que recarga +2 tokens.',
          'Embiste perforante de alto impacto.',
          'Restaura integridad y crea escudo del 45 %.',
          'Maniobra media que devuelve +1 token.',
          'Descarga de Especialista +1 token.',
          'Técnica Maestra: gran daño, curación y escudo.',
        ],
      },
      crono: {
        name: 'Crono',
        title: 'Agente Primario de la Memoria',
        description:
          'Guardián del Valle Glacial que anticipa patrones temporales y estabiliza al equipo.',
        fNames: [
          'Eco Temporal',
          'Previsión Exacta',
          'Bucle de Calma',
          'Marca de Instante',
          'Ventana Futura',
          'Síntesis Crono',
        ],
        fDescs: [
          'Pulso temporal que recarga +2 tokens.',
          'Golpe anticipado de alta precisión.',
          'Restaura integridad y mitiga 45 %.',
          'Impacto medio que devuelve +1 token.',
          'Ataque de Especialista +1 token.',
          'Técnica Maestra: daño, gran curación y escudo.',
        ],
      },
      lumo: {
        name: 'Lumo',
        title: 'Agente Primario de la Energía',
        description:
          'Núcleo termodinámico de la Isla Termodinámica que administra energía y cómputo sin sobrecargas.',
        fNames: [
          'Chispa Térmica',
          'Descarga de Flujo',
          'Celda de Equilibrio',
          'Pulso Dinamo',
          'Sobrecarga Estable',
          'Reactor Armónico',
        ],
        fDescs: [
          'Descarga base que recarga +2 tokens.',
          'Chorro energético perforante.',
          'Restaura integridad y escudo del 45 %.',
          'Golpe estable que devuelve +1 token.',
          'Descarga de Especialista +1 token.',
          'Técnica Maestra: alto daño, curación y escudo.',
        ],
      },
      nodo: {
        name: 'Nodo',
        title: 'Agente Primario del Razonamiento',
        description:
          'Arquitecto lógico de la Isla Sináptica que deduce fallas estructurales y teje defensas.',
        fNames: [
          'Enlace Claro',
          'Deducción Pura',
          'Malla Defensiva',
          'Puente Lógico',
          'Inferencia Crítica',
          'Grafo Maestro',
        ],
        fDescs: [
          'Impulso lógico que recarga +2 tokens.',
          'Ataque deductivo perforante.',
          'Restaura integridad y escudo del 50 %.',
          'Ataque medio que devuelve +1 token.',
          'Golpe de Especialista +1 token.',
          'Técnica Maestra: daño, curación y escudo.',
        ],
      },
      prisma: {
        name: 'Prisma',
        title: 'Agente Primario del Aprendizaje',
        description:
          'Cristal adaptativo del Jardín Fractal que ajusta su estrategia y eleva el rendimiento del equipo.',
        fNames: [
          'Ajuste Fino',
          'Gradiente Focal',
          'Reflejo Adaptativo',
          'Iteración Rápida',
          'Convergencia de Luz',
          'Espectro Óptimo',
        ],
        fDescs: [
          'Pulso iterativo que recarga +2 tokens.',
          'Rayo refractado de alto impacto.',
          'Restaura integridad y escudo del 50 %.',
          'Ataque rápido que devuelve +1 token.',
          'Descarga de Especialista +1 token.',
          'Técnica Maestra: alto daño, curación y escudo del 55 %.',
        ],
      },
    },
  }),

  en: buildPrimaryLocalePack({
    domains: {
      action: 'Action',
      memory: 'Memory / Prediction',
      energy: 'Energy / Compute',
      reasoning: 'Reasoning',
      learning: 'Learning',
    },
    synergies: {
      impulsoName: 'Predictive Thrust',
      impulsoDesc: 'Vector + Crono active: +1 starting token and +15% piercing damage.',
      circuitoName: 'Reasoned Circuit',
      circuitoDesc: 'Lumo + Nodo active: +1 starting token and +15% piercing damage.',
      sintesisName: 'Learning Synthesis',
      sintesisDesc: 'Prisma + Nimbo active: +1 starting token and +20% piercing damage.',
    },
    minigames: {
      vectorTitle: 'Trajectory Lab',
      vectorSub: 'Calculate the exact thrust needed to hit the target distance.',
      cronoTitle: 'The Next Instant',
      cronoSub: 'Predict the next value in the deterministic time sequence.',
      lumoTitle: 'Resource Balance',
      lumoSub: 'Balance the third node load to reach an exact 100% total.',
      nodoTitle: 'Logic Network',
      nodoSub: 'Resolve the output of the AND, OR, or XOR logic gate.',
      prismaTitle: 'Error Descent',
      prismaSub: 'Choose the step that minimizes residual loss.',
    },
    primaries: {
      vector: {
        name: 'Vector',
        title: 'Primary Agent of Action',
        description:
          'Kinetic specialist from the Vector Mountains turning momentum into sharp strikes.',
        fNames: [
          'Linear Thrust',
          'Vector Slash',
          'Inertial Guard',
          'Kinetic Turn',
          'Trajectory Leap',
          'Absolute Catapult',
        ],
        fDescs: [
          'Direct strike restoring +2 tokens.',
          'High-impact piercing lunge.',
          'Restores integrity with a 45% shield.',
          'Mid strike refunding +1 token.',
          'Specialist surge +1 token.',
          'Master technique: heavy damage, heal, and shield.',
        ],
      },
      crono: {
        name: 'Crono',
        title: 'Primary Agent of Memory',
        description:
          'Guardian of the Glacial Valley who anticipates temporal sequences and steadies allies.',
        fNames: [
          'Temporal Echo',
          'Exact Forecast',
          'Calm Loop',
          'Instant Mark',
          'Future Window',
          'Chrono Synthesis',
        ],
        fDescs: [
          'Temporal pulse restoring +2 tokens.',
          'Anticipated high-precision strike.',
          'Restores integrity with a 45% shield.',
          'Mid hit refunding +1 token.',
          'Specialist strike +1 token.',
          'Master technique: damage, heavy heal, and shield.',
        ],
      },
      lumo: {
        name: 'Lumo',
        title: 'Primary Agent of Energy',
        description:
          'Thermodynamic core from Thermodynamic Island balancing power and compute.',
        fNames: [
          'Thermal Spark',
          'Flux Discharge',
          'Balance Cell',
          'Dynamo Pulse',
          'Stable Surge',
          'Harmonic Reactor',
        ],
        fDescs: [
          'Base discharge restoring +2 tokens.',
          'Piercing energy burst.',
          'Restores integrity with a 45% shield.',
          'Steady strike refunding +1 token.',
          'Specialist burst +1 token.',
          'Master technique: heavy damage, heal, and shield.',
        ],
      },
      nodo: {
        name: 'Nodo',
        title: 'Primary Agent of Reasoning',
        description:
          'Logical architect from Synaptic Island deducing Echo flaws and weaving defenses.',
        fNames: [
          'Clear Link',
          'Pure Deduction',
          'Defense Mesh',
          'Logic Bridge',
          'Critical Inference',
          'Master Graph',
        ],
        fDescs: [
          'Logical pulse restoring +2 tokens.',
          'Piercing deductive strike.',
          'Restores integrity with a 50% shield.',
          'Mid strike refunding +1 token.',
          'Specialist strike +1 token.',
          'Master technique: damage, heal, and shield.',
        ],
      },
      prisma: {
        name: 'Prisma',
        title: 'Primary Agent of Learning',
        description:
          'Adaptive crystal from the Fractal Garden refining tactics across every turn.',
        fNames: [
          'Fine Tune',
          'Focal Gradient',
          'Adaptive Mirror',
          'Quick Iteration',
          'Light Convergence',
          'Optimal Spectrum',
        ],
        fDescs: [
          'Iterative pulse restoring +2 tokens.',
          'High-impact refracted beam.',
          'Restores integrity with a 50% shield.',
          'Quick strike refunding +1 token.',
          'Specialist discharge +1 token.',
          'Master technique: heavy damage, heal, and 55% shield.',
        ],
      },
    },
  }),

  'pt-BR': buildPrimaryLocalePack({
    domains: {
      action: 'Ação',
      memory: 'Memória / Predição',
      energy: 'Energia / Cômputo',
      reasoning: 'Raciocínio',
      learning: 'Aprendizagem',
    },
    synergies: {
      impulsoName: 'Impulso Preditivo',
      impulsoDesc: 'Vector + Crono ativos: +1 token inicial e +15% de dano perfurante.',
      circuitoName: 'Circuito Racional',
      circuitoDesc: 'Lumo + Nodo ativos: +1 token inicial e +15% de dano perfurante.',
      sintesisName: 'Síntese de Aprendizagem',
      sintesisDesc: 'Prisma + Nimbo ativos: +1 token inicial e +20% de dano perfurante.',
    },
    minigames: {
      vectorTitle: 'Laboratório de Trajetórias',
      vectorSub: 'Calcule o impulso exato para atingir a distância alvo.',
      cronoTitle: 'O Próximo Instante',
      cronoSub: 'Preveja o próximo valor na sequência temporal.',
      lumoTitle: 'Equilíbrio de Recursos',
      lumoSub: 'Equilibre a carga do terceiro nó até somar 100%.',
      nodoTitle: 'Rede Lógica',
      nodoSub: 'Resolva a saída da porta lógica AND, OR ou XOR.',
      prismaTitle: 'Descida do Erro',
      prismaSub: 'Escolha o passo que minimiza o erro residual.',
    },
    primaries: {
      vector: {
        name: 'Vector',
        title: 'Agente Primário da Ação',
        description:
          'Especialista cinético das Montanhas Vetoriais que transforma direção em golpes precisos.',
        fNames: [
          'Impulso Linear',
          'Corte Vetorial',
          'Guarda Inercial',
          'Giro Cinemático',
          'Salto de Trajetória',
          'Catapulta Absoluta',
        ],
        fDescs: [
          'Ataque direto que recarrega +2 tokens.',
          'Investida perfurante de alto impacto.',
          'Restaura integridade e escudo de 45%.',
          'Manobra média que devolve +1 token.',
          'Descarga de Especialista +1 token.',
          'Técnica Mestra: alto dano, cura e escudo.',
        ],
      },
      crono: {
        name: 'Crono',
        title: 'Agente Primário da Memória',
        description:
          'Guardião do Vale Glacial que antecipa padrões temporais e estabiliza aliados.',
        fNames: [
          'Eco Temporal',
          'Previsão Exata',
          'Ciclo Calmo',
          'Marca do Instante',
          'Janela Futura',
          'Síntese Crono',
        ],
        fDescs: [
          'Pulso temporal que recarrega +2 tokens.',
          'Golpe antecipado de alta precisão.',
          'Restaura integridade e escudo de 45%.',
          'Impacto médio que devolve +1 token.',
          'Ataque de Especialista +1 token.',
          'Técnica Mestra: dano, grande cura e escudo.',
        ],
      },
      lumo: {
        name: 'Lumo',
        title: 'Agente Primário da Energia',
        description:
          'Núcleo termodinâmico da Ilha Termodinâmica que equilibra energia e computação.',
        fNames: [
          'Faísca Térmica',
          'Descarga de Fluxo',
          'Célula de Equilíbrio',
          'Pulso Dínamo',
          'Sobrecarga Estável',
          'Reator Harmônico',
        ],
        fDescs: [
          'Descarga base que recarrega +2 tokens.',
          'Rajada energética perfurante.',
          'Restaura integridade e escudo de 45%.',
          'Golpe estável que devolve +1 token.',
          'Descarga de Especialista +1 token.',
          'Técnica Mestra: alto dano, cura e escudo.',
        ],
      },
      nodo: {
        name: 'Nodo',
        title: 'Agente Primário do Raciocínio',
        description:
          'Arquiteto lógico da Ilha Sináptica que deduz falhas estruturais e cria defesas.',
        fNames: [
          'Elo Claro',
          'Dedução Pura',
          'Malha Defensiva',
          'Ponte Lógica',
          'Inferência Crítica',
          'Grafo Mestre',
        ],
        fDescs: [
          'Pulso lógico que recarrega +2 tokens.',
          'Ataque dedutivo perfurante.',
          'Restaura integridade e escudo de 50%.',
          'Ataque médio que devolve +1 token.',
          'Golpe de Especialista +1 token.',
          'Técnica Mestra: dano, cura e escudo.',
        ],
      },
      prisma: {
        name: 'Prisma',
        title: 'Agente Primário da Aprendizagem',
        description:
          'Cristal adaptativo do Jardim Fractal que refina estratégias a cada turno.',
        fNames: [
          'Ajuste Fino',
          'Gradiente Focal',
          'Reflexo Adaptativo',
          'Iteração Rápida',
          'Convergência de Luz',
          'Espectro Ótimo',
        ],
        fDescs: [
          'Pulso iterativo que recarrega +2 tokens.',
          'Feixe refratado de alto impacto.',
          'Restaura integridade e escudo de 50%.',
          'Ataque rápido que devolve +1 token.',
          'Descarga de Especialista +1 token.',
          'Técnica Mestra: alto dano, cura e escudo de 55%.',
        ],
      },
    },
  }),

  ja: buildPrimaryLocalePack({
    domains: {
      action: '行動',
      memory: '記憶・予測',
      energy: 'エネルギー・計算',
      reasoning: '推論',
      learning: '学習',
    },
    synergies: {
      impulsoName: '予測推進',
      impulsoDesc: 'ベクター＋クロノ同時編成：開始トークン+1、貫通ダメージ+15%。',
      circuitoName: '推論回路',
      circuitoDesc: 'ルモ＋ノード同時編成：開始トークン+1、貫通ダメージ+15%。',
      sintesisName: '学習統合',
      sintesisDesc: 'プリズマ＋ニンボ同時編成：開始トークン+1、貫通ダメージ+20%。',
    },
    minigames: {
      vectorTitle: '軌道ラボ',
      vectorSub: '目標距離に到達する正確な推進力を計算しよう。',
      cronoTitle: '次の瞬間',
      cronoSub: '時系列パターンの次の値を予測しよう。',
      lumoTitle: 'リソース均衡',
      lumoSub: '3つ目のノード負荷を調整して合計100%にしよう。',
      nodoTitle: '論理ネットワーク',
      nodoSub: 'AND・OR・XORゲートの出力を判定しよう。',
      prismaTitle: '誤差降下',
      prismaSub: '残差エラーを最小にする調整ステップを選ぼう。',
    },
    primaries: {
      vector: {
        name: 'ベクター',
        title: '行動のプライマリ・エージェント',
        description: 'ベクター山脈の運動専門家。方向と推進力を鋭い一撃へ変換する。',
        fNames: [
          'リニア推進',
          'ベクター斬',
          '慣性ガード',
          'キネティック旋回',
          '軌道跳躍',
          '絶対カタパルト',
        ],
        fDescs: [
          '直接攻撃しトークン+2。',
          '高威力の貫通突撃。',
          '回復＋45%シールド。',
          '中攻撃しトークン+1。',
          'スペシャリスト技＋トークン+1。',
          'マスター奥義：大ダメージ＋回復＋シールド。',
        ],
      },
      crono: {
        name: 'クロノ',
        title: '記憶と予測のプライマリ',
        description: '氷河の谷の守護者。時間パターンを先読みし仲間を支える。',
        fNames: [
          'タイムエコー',
          '精密予測',
          '静寂ループ',
          '瞬間刻印',
          '未来窓',
          'クロノ統合',
        ],
        fDescs: [
          '時間波でトークン+2。',
          '高精度の先読み打撃。',
          '回復＋45%シールド。',
          '中攻撃しトークン+1。',
          'スペシャリスト技＋トークン+1。',
          'マスター奥義：ダメージ＋大回復＋シールド。',
        ],
      },
      lumo: {
        name: 'ルモ',
        title: 'エネルギーのプライマリ',
        description: '熱力学島の演算核。エネルギーと計算負荷を最適に配分する。',
        fNames: [
          'サーマルスパーク',
          'フラックス放電',
          '均衡セル',
          'ダイナモパルス',
          '安定過負荷',
          '調和リアクター',
        ],
        fDescs: [
          '基本放電しトークン+2。',
          '貫通エネルギー放射。',
          '回復＋45%シールド。',
          '安定攻撃しトークン+1。',
          'スペシャリスト放電＋トークン+1。',
          'マスター奥義：大ダメージ＋回復＋シールド。',
        ],
      },
      nodo: {
        name: 'ノード',
        title: '推論のプライマリ',
        description: 'シナプス島の論理設計者。エコーの欠陥を推論し防御網を築く。',
        fNames: [
          'クリアリンク',
          '純粋演繹',
          '防御メッシュ',
          '論理ブリッジ',
          '臨界推論',
          'マスターグラフ',
        ],
        fDescs: [
          '論理波でトークン+2。',
          '貫通演繹ストライク。',
          '回復＋50%シールド。',
          '中攻撃しトークン+1。',
          'スペシャリスト技＋トークン+1。',
          'マスター奥義：ダメージ＋回復＋シールド。',
        ],
      },
      prisma: {
        name: 'プリズマ',
        title: '学習のプライマリ',
        description: 'フラクタル庭園の適応結晶。毎ターン戦略を最適化してチームを高める。',
        fNames: [
          'ファインチューン',
          '焦点勾配',
          '適応ミラー',
          '高速反復',
          '光収束',
          '最適スペクトル',
        ],
        fDescs: [
          '反復波でトークン+2。',
          '高威力の屈折光線。',
          '回復＋50%シールド。',
          '迅速攻撃しトークン+1。',
          'スペシャリスト技＋トークン+1。',
          'マスター奥義：大ダメージ＋回復＋55%シールド。',
        ],
      },
    },
  }),

  hi: buildPrimaryLocalePack({
    domains: {
      action: 'क्रिया',
      memory: 'स्मृति / पूर्वानुमान',
      energy: 'ऊर्जा / गणना',
      reasoning: 'तर्क',
      learning: 'अधिगम',
    },
    synergies: {
      impulsoName: 'पूर्वानुमानित वेग',
      impulsoDesc: 'वेक्टर + क्रोनो सक्रिय: +1 प्रारंभिक टोकन और +15% भेदी क्षति।',
      circuitoName: 'तार्किक परिपथ',
      circuitoDesc: 'लूमो + नोडो सक्रिय: +1 प्रारंभिक टोकन और +15% भेदी क्षति।',
      sintesisName: 'अधिगम संश्लेषण',
      sintesisDesc: 'प्रिज़्मा + निंबो सक्रिय: +1 प्रारंभिक टोकन और +20% भेदी क्षति।',
    },
    minigames: {
      vectorTitle: 'प्रक्षेपवक्र प्रयोगशाला',
      vectorSub: 'लक्ष्य दूरी तक पहुँचने के लिए सटीक वेग की गणना करें।',
      cronoTitle: 'अगला क्षण',
      cronoSub: 'समय अनुक्रम में अगला मान पूर्वानुमानित करें।',
      lumoTitle: 'संसाधन संतुलन',
      lumoSub: 'कुल 100% के लिए तीसरे नोड का ऊर्जा भार संतुलित करें।',
      nodoTitle: 'तर्क नेटवर्क',
      nodoSub: 'AND, OR या XOR लॉजिक गेट का परिणाम हल करें।',
      prismaTitle: 'त्रुटि अवरोहण',
      prismaSub: 'वह कदम चुनें जो शेष त्रुटि को न्यूनतम करे।',
    },
    primaries: {
      vector: {
        name: 'वेक्टर',
        title: 'क्रिया का प्राथमिक एजेंट',
        description: 'वेक्टर पर्वतों का गतिज विशेषज्ञ जो दिशा और वेग को सटीक प्रहार में बदलता है।',
        fNames: [
          'रेखीय वेग',
          'वेक्टर प्रहार',
          'जड़त्व रक्षक',
          'गतिज मोड़',
          'प्रक्षेप छलांग',
          'परम गुलेल',
        ],
        fDescs: [
          'सीधा प्रहार +2 टोकन।',
          'उच्च-प्रभाव भेदी प्रहार।',
          'उपचार + 45% कवच।',
          'मध्यम प्रहार +1 टोकन।',
          'विशेषज्ञ प्रहार +1 टोकन।',
          'आचार्य तकनीक: भारी क्षति, उपचार और कवच।',
        ],
      },
      crono: {
        name: 'क्रोनो',
        title: 'स्मृति का प्राथमिक एजेंट',
        description: 'हिमनद घाटी का रक्षक जो समय के पैटर्न भाँपता है और दल को स्थिर रखता है।',
        fNames: [
          'समय इको',
          'सटीक पूर्वानुमान',
          'शांत चक्र',
          'क्षण चिह्न',
          'भविष्य झरोखा',
          'क्रोनो संश्लेषण',
        ],
        fDescs: [
          'समय पल्स +2 टोकन।',
          'पूर्वानुमानित सटीक प्रहार।',
          'उपचार + 45% कवच।',
          'मध्यम प्रहार +1 टोकन।',
          'विशेषज्ञ प्रहार +1 टोकन।',
          'आचार्य तकनीक: क्षति, भारी उपचार और कवच।',
        ],
      },
      lumo: {
        name: 'लूमो',
        title: 'ऊर्जा का प्राथमिक एजेंट',
        description: 'ऊष्मागतिक द्वीप का कोर जो ऊर्जा और गणना को संतुलित रखता है।',
        fNames: [
          'तापीय चिंगारी',
          'प्रवाह विसर्जन',
          'संतुलन सेल',
          'डायनेमो पल्स',
          'स्थिर उभार',
          'सामंजस्य रिएक्टर',
        ],
        fDescs: [
          'आधार प्रहार +2 टोकन।',
          'भेदी ऊर्जा विस्फोट।',
          'उपचार + 45% कवच।',
          'स्थिर प्रहार +1 टोकन।',
          'विशेषज्ञ प्रहार +1 टोकन।',
          'आचार्य तकनीक: भारी क्षति, उपचार और कवच।',
        ],
      },
      nodo: {
        name: 'नोडो',
        title: 'तर्क का प्राथमिक एजेंट',
        description: 'सिनेप्टिक द्वीप का तार्किक वास्तुकार जो कमजोरियाँ खोजता है और रक्षा बुनता है।',
        fNames: [
          'स्पष्ट कड़ी',
          'शुद्ध निगमन',
          'रक्षा जाल',
          'तर्क सेतु',
          'निर्णायक अनुमान',
          'आचार्य ग्राफ़',
        ],
        fDescs: [
          'तर्क पल्स +2 टोकन।',
          'भेदी तार्किक प्रहार।',
          'उपचार + 50% कवच।',
          'मध्यम प्रहार +1 टोकन।',
          'विशेषज्ञ प्रहार +1 टोकन।',
          'आचार्य तकनीक: क्षति, उपचार और कवच।',
        ],
      },
      prisma: {
        name: 'प्रिज़्मा',
        title: 'अधिगम का प्राथमिक एजेंट',
        description: 'फ्रैक्टल उद्यान का अनुकूली क्रिस्टल जो हर बारी में रणनीति बेहतर करता है।',
        fNames: [
          'सूक्ष्म समायोजन',
          'केंद्रित ढाल',
          'अनुकूली दर्पण',
          'त्वरित पुनरावृत्ति',
          'प्रकाश अभिसरण',
          'इष्टतम स्पेक्ट्रम',
        ],
        fDescs: [
          'पुनरावृत्ति पल्स +2 टोकन।',
          'उच्च-प्रभाव अपवर्तित किरण।',
          'उपचार + 50% कवच।',
          'त्वरित प्रहार +1 टोकन।',
          'विशेषज्ञ प्रहार +1 टोकन।',
          'आचार्य तकनीक: भारी क्षति, उपचार और 55% कवच।',
        ],
      },
    },
  }),
};
