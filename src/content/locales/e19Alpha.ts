/**
 * E19 Alpha Locale Additions — Nimbo, First Eco Combat, Lluvia de Datos, and
 * Quest "El despertar de Nimbo" across all 5 canonical locales (es, en, pt-BR, ja, hi).
 */

import type { LocaleCode, TranslationCatalog } from '../../core/i18n';

export const E19_LOCALE_ADDITIONS: Readonly<Record<LocaleCode, TranslationCatalog>> = {
  es: {
    interaction: {
      triggers: {
        stationConsole: {
          label: 'Consola de la Estación PERCEPTRON',
          action: 'Calibrar Lluvia de datos',
        },
      },
      inspect: {
        stationConsole: {
          title: 'Terminal de calibración de la Estación PERCEPTRON',
          body: 'Los paneles solares alimentan una consola de diagnóstico del Bosque de Aldea Brisa. Aquí puedes entrenar la recepción de Nimbo con Lluvia de datos.',
        },
      },
    },
    narrative: {
      quests: {
        nimboAwakening: {
          title: 'El despertar de Nimbo',
          summary:
            'En la Cueva de Cristales aguarda Nimbo, rodeado por una anomalía de ruido. Vincula a tu primer compañero, purifica el Eco de Ruido y calibra su señal en Lluvia de datos.',
          reward: 'Vínculo estable con Nimbo · Hito Alpha completado',
          objectives: {
            bindNimbo: {
              label: 'Despertar y vincular a Nimbo en la Cueva de Cristales',
              hint: 'Acércate al altar de cristales en el noreste del bosque y pulsa E.',
            },
            purifyEco: {
              label: 'Purificar el Eco de Ruido en combate por turnos',
              hint: 'Inicia el enfrentamiento en la Cueva de Cristales junto a Nimbo.',
            },
            calibrateLluvia: {
              label: 'Completar una calibración en Lluvia de datos',
              hint: 'Usa la consola de la Estación PERCEPTRON o abre la ficha de Nimbo (C).',
            },
          },
        },
      },
    },
    companion: {
      hudButton: 'Nimbo (C)',
      hudJoinPrompt: 'Despertar a Nimbo',
      sheetTitle: 'Ficha de compañero',
      close: 'Cerrar',
      formLabel: 'Forma {{form}}',
      levelLabel: 'Nivel {{level}}',
      xpLabel: 'XP {{xp}} / {{next}}',
      domainLabel: 'Dominio',
      integrityLabel: 'Integridad',
      tokensLabel: 'Tokens de procesamiento',
      tokensHint: 'Energía de cálculo por turno (nunca negativa).',
      equippedFunctions: 'Funciones equipadas (Forma 1 · 3/3)',
      costTokens: 'Coste: {{cost}} tok',
      freeCost: 'Sin coste',
      cooldownTurns: 'Enfriamiento: {{turns}} t',
      noCooldown: 'Sin enfriamiento',
      openMinigame: 'Jugar Lluvia de datos',
      bestScore: 'Mejor puntuación: {{score}}',
      followingStatus: 'Siguiendo a Mito',
      waitingStatus: 'Esperando en Cueva de Cristales',
      domains: {
        information: 'Información',
      },
      nimbo: {
        name: 'Nimbo',
        title: 'Agente Primario de la Información',
        description:
          'Pequeña nube cristalina capaz de ordenar señales dispersas, filtrar interferencias y proteger la integridad del equipo.',
        functions: {
          pulsoClaridad: {
            name: 'Pulso de Claridad',
            description:
              'Ataque directo de señal limpia que recarga +2 tokens de procesamiento.',
          },
          filtroSenial: {
            name: 'Filtro de Señal',
            description: 'Descarga focalizada de alto impacto contra el ruido del Eco.',
          },
          escudoContexto: {
            name: 'Escudo de Contexto',
            description:
              'Restaura integridad y mitiga el 45 % del próximo ataque del Eco.',
          },
        },
      },
    },
    combat: {
      title: 'Enfrentamiento de Eco',
      turnLabel: 'Turno {{turn}}',
      seedLabel: 'Semilla #{{seed}}',
      startEncounter: 'Enfrentar al Eco de Ruido',
      retreatSafe: 'Retirarse a punto seguro',
      continueExploration: 'Continuar exploración',
      recoverAtSafePoint: 'Recuperarse en punto seguro',
      defeatNotice:
        'Nimbo agotó su integridad, pero permanece contigo. Regresarás al punto seguro con integridad y tokens restaurados.',
      victoryNotice:
        '¡Eco purificado! Nimbo ganó +{{xp}} XP y la cueva recuperó su claridad.',
      shieldActive: 'Escudo activo ({{pct}}%)',
      ready: 'Lista',
      onCooldown: 'Enfriamiento ({{turns}} t)',
      notEnoughTokens: 'Faltan tokens',
      phases: {
        inicio: 'Inicio',
        seleccion_funcion: 'Selección de función',
        validacion: 'Validación',
        resolucion: 'Resolución',
        reaccion_eco: 'Reacción del Eco',
        fin_turno: 'Fin de turno',
        exito: 'Victoria',
        fallo: 'Derrota recuperable',
      },
      encounters: {
        ecoRuido: {
          name: 'Eco de Ruido',
          subtitle: 'Anomalía de interferencia · Sendero de los Cristales',
        },
      },
      ecoMoves: {
        staticPulse: 'Pulso Estático',
        distortionWave: 'Onda de Distorsión',
      },
      log: {
        encounterStart:
          'Un Eco de Ruido distorsiona los cristales. ¡Elige la función de Nimbo!',
        companionAttack:
          'Nimbo lanzó Filtro de Señal e infligió {{damage}} de daño al Eco.',
        companionAttackCharge:
          'Nimbo usó Pulso de Claridad: {{damage}} de daño y +{{tokens}} tokens de procesamiento.',
        companionShieldHeal:
          'Nimbo activó Escudo de Contexto: +{{heal}} de integridad y {{shieldPct}}% de mitigación.',
        ecoAttack:
          'El Eco respondió con interferencia e infligió {{damage}} de daño a Nimbo.',
        ecoAttackDrain:
          'El Eco lanzó Onda de Distorsión: {{damage}} de daño y drenó {{drain}} token.',
        victory: '¡El Eco de Ruido se ha disipado! Recompensa: +{{xp}} XP.',
        recoverableDefeat:
          'Nimbo necesita recuperarse. Retorno seguro disponible sin pérdida de compañeros.',
      },
    },
    minigame: {
      lluvia: {
        title: 'Lluvia de datos',
        subtitle: 'Calibración de Nimbo · Acepta señal limpia y filtra el ruido corrupto',
        roundProgress: 'Paquete {{current}} / {{total}}',
        scoreLabel: 'Puntuación',
        streakLabel: 'Racha',
        acceptButton: 'Aceptar señal (A / ←)',
        filterButton: 'Filtrar ruido (D / →)',
        signalTag: 'SEÑAL LIMPIA',
        noiseTag: 'RUIDO CORRUPTO',
        feedbackCorrect: '¡Clasificación precisa!',
        feedbackWrong: 'Interferencia detectada, sigue intentando.',
        completedPassed: '¡Calibración superada! Nimbo afinó su recepción (+{{xp}} XP).',
        completedRetry:
          'Calibración registrada (+{{xp}} XP). Puedes reintentar para mejorar la puntuación.',
        retryButton: 'Reintentar',
        finishButton: 'Volver al mundo',
        packets: {
          signalTelemetry: 'Pulso limpio de Red Raíz',
          signalPulse: 'Coordenada de Aldea Brisa',
          signalArchive: 'Fragmento de archivo intacto',
          noiseStatic: 'Estática de Eco fracturado',
          noiseGlitch: 'Paquete corrupto sin firma',
          noiseEcho: 'Interferencia de cristal oscuro',
        },
      },
    },
  },

  en: {
    interaction: {
      triggers: {
        stationConsole: {
          label: 'PERCEPTRON Station Console',
          action: 'Calibrate Data Rain',
        },
      },
      inspect: {
        stationConsole: {
          title: 'PERCEPTRON Station Calibration Terminal',
          body: 'Solar panels power a field diagnostic console for Breeze Village Forest. You can calibrate Nimbo here with Data Rain.',
        },
      },
    },
    narrative: {
      quests: {
        nimboAwakening: {
          title: 'Awakening of Nimbo',
          summary:
            'Nimbo awaits inside the Crystal Cave, surrounded by a noise anomaly. Bond with your first companion, purify the Noise Echo, and calibrate its signal in Data Rain.',
          reward: 'Stable bond with Nimbo · Alpha Milestone complete',
          objectives: {
            bindNimbo: {
              label: 'Awaken and bond with Nimbo at the Crystal Cave',
              hint: 'Approach the crystal altar in the northeast forest and press E.',
            },
            purifyEco: {
              label: 'Purify the Noise Echo in turn-based combat',
              hint: 'Start the encounter at the Crystal Cave with Nimbo.',
            },
            calibrateLluvia: {
              label: 'Complete a Data Rain calibration',
              hint: 'Use the PERCEPTRON Station console or open Nimbo’s sheet (C).',
            },
          },
        },
      },
    },
    companion: {
      hudButton: 'Nimbo (C)',
      hudJoinPrompt: 'Awaken Nimbo',
      sheetTitle: 'Companion Sheet',
      close: 'Close',
      formLabel: 'Form {{form}}',
      levelLabel: 'Level {{level}}',
      xpLabel: 'XP {{xp}} / {{next}}',
      domainLabel: 'Domain',
      integrityLabel: 'Integrity',
      tokensLabel: 'Processing Tokens',
      tokensHint: 'Turn compute energy (never negative).',
      equippedFunctions: 'Equipped Functions (Form 1 · 3/3)',
      costTokens: 'Cost: {{cost}} tok',
      freeCost: 'No cost',
      cooldownTurns: 'Cooldown: {{turns}} t',
      noCooldown: 'No cooldown',
      openMinigame: 'Play Data Rain',
      bestScore: 'Best score: {{score}}',
      followingStatus: 'Following Mito',
      waitingStatus: 'Waiting at Crystal Cave',
      domains: {
        information: 'Information',
      },
      nimbo: {
        name: 'Nimbo',
        title: 'Primary Agent of Information',
        description:
          'A crystalline cloud companion able to sort scattered signals, filter interference, and shield team integrity.',
        functions: {
          pulsoClaridad: {
            name: 'Clarity Pulse',
            description: 'Direct clean-signal strike that restores +2 processing tokens.',
          },
          filtroSenial: {
            name: 'Signal Filter',
            description: 'Focused high-impact discharge against Echo noise.',
          },
          escudoContexto: {
            name: 'Context Shield',
            description: 'Restores integrity and reduces the next Echo attack by 45%.',
          },
        },
      },
    },
    combat: {
      title: 'Echo Encounter',
      turnLabel: 'Turn {{turn}}',
      seedLabel: 'Seed #{{seed}}',
      startEncounter: 'Confront the Noise Echo',
      retreatSafe: 'Retreat to safe point',
      continueExploration: 'Continue exploring',
      recoverAtSafePoint: 'Recover at safe point',
      defeatNotice:
        'Nimbo’s integrity reached zero, but Nimbo stays with you. You will return to a safe point with integrity and tokens restored.',
      victoryNotice: 'Echo purified! Nimbo gained +{{xp}} XP and the cave is clear.',
      shieldActive: 'Shield active ({{pct}}%)',
      ready: 'Ready',
      onCooldown: 'Cooldown ({{turns}} t)',
      notEnoughTokens: 'Not enough tokens',
      phases: {
        inicio: 'Start',
        seleccion_funcion: 'Select Function',
        validacion: 'Validation',
        resolucion: 'Resolution',
        reaccion_eco: 'Echo Reaction',
        fin_turno: 'End of Turn',
        exito: 'Victory',
        fallo: 'Recoverable Defeat',
      },
      encounters: {
        ecoRuido: {
          name: 'Noise Echo',
          subtitle: 'Interference Anomaly · Crystal Trail',
        },
      },
      ecoMoves: {
        staticPulse: 'Static Pulse',
        distortionWave: 'Distortion Wave',
      },
      log: {
        encounterStart: 'A Noise Echo distorts the crystals. Choose Nimbo’s function!',
        companionAttack:
          'Nimbo used Signal Filter and dealt {{damage}} damage to the Echo.',
        companionAttackCharge:
          'Nimbo used Clarity Pulse: {{damage}} damage and +{{tokens}} processing tokens.',
        companionShieldHeal:
          'Nimbo activated Context Shield: +{{heal}} integrity and {{shieldPct}}% mitigation.',
        ecoAttack:
          'The Echo retaliated with static and dealt {{damage}} damage to Nimbo.',
        ecoAttackDrain:
          'The Echo unleashed Distortion Wave: {{damage}} damage and drained {{drain}} token.',
        victory: 'The Noise Echo has dissipated! Reward: +{{xp}} XP.',
        recoverableDefeat:
          'Nimbo needs recovery. Safe return available with zero companion loss.',
      },
    },
    minigame: {
      lluvia: {
        title: 'Data Rain',
        subtitle: 'Nimbo Calibration · Accept clean signal and filter corrupted noise',
        roundProgress: 'Packet {{current}} / {{total}}',
        scoreLabel: 'Score',
        streakLabel: 'Streak',
        acceptButton: 'Accept Signal (A / ←)',
        filterButton: 'Filter Noise (D / →)',
        signalTag: 'CLEAN SIGNAL',
        noiseTag: 'CORRUPTED NOISE',
        feedbackCorrect: 'Clean classification!',
        feedbackWrong: 'Interference slipped through—keep going.',
        completedPassed:
          'Calibration passed! Nimbo sharpened its reception (+{{xp}} XP).',
        completedRetry:
          'Calibration logged (+{{xp}} XP). Retry anytime to beat your score.',
        retryButton: 'Retry',
        finishButton: 'Return to world',
        packets: {
          signalTelemetry: 'Clean Root-Net pulse',
          signalPulse: 'Breeze Village coordinate',
          signalArchive: 'Intact archive shard',
          noiseStatic: 'Fractured Echo static',
          noiseGlitch: 'Unsigned corrupted packet',
          noiseEcho: 'Dark crystal interference',
        },
      },
    },
  },

  'pt-BR': {
    interaction: {
      triggers: {
        stationConsole: {
          label: 'Console da Estação PERCEPTRON',
          action: 'Calibrar Chuva de Dados',
        },
      },
      inspect: {
        stationConsole: {
          title: 'Terminal de Calibração da Estação PERCEPTRON',
          body: 'Os painéis solares alimentam um console de diagnóstico da Floresta de Aldeia Brisa. Você pode calibrar Nimbo aqui com Chuva de Dados.',
        },
      },
    },
    narrative: {
      quests: {
        nimboAwakening: {
          title: 'O despertar de Nimbo',
          summary:
            'Nimbo aguarda na Caverna dos Cristais, cercado por uma anomalia de ruído. Vincule seu primeiro companheiro, purifique o Eco de Ruído e calibre seu sinal em Chuva de Dados.',
          reward: 'Vínculo estável com Nimbo · Marco Alpha concluído',
          objectives: {
            bindNimbo: {
              label: 'Despertar e vincular Nimbo na Caverna dos Cristais',
              hint: 'Aproxime-se do altar de cristais no nordeste da floresta e pressione E.',
            },
            purifyEco: {
              label: 'Purificar o Eco de Ruído em combate por turnos',
              hint: 'Inicie o confronto na Caverna dos Cristais junto com Nimbo.',
            },
            calibrateLluvia: {
              label: 'Concluir uma calibração em Chuva de Dados',
              hint: 'Use o console da Estação PERCEPTRON ou abra a ficha de Nimbo (C).',
            },
          },
        },
      },
    },
    companion: {
      hudButton: 'Nimbo (C)',
      hudJoinPrompt: 'Despertar Nimbo',
      sheetTitle: 'Ficha do Companheiro',
      close: 'Fechar',
      formLabel: 'Forma {{form}}',
      levelLabel: 'Nível {{level}}',
      xpLabel: 'XP {{xp}} / {{next}}',
      domainLabel: 'Domínio',
      integrityLabel: 'Integridade',
      tokensLabel: 'Tokens de processamento',
      tokensHint: 'Energia de cálculo por turno (nunca negativa).',
      equippedFunctions: 'Funções equipadas (Forma 1 · 3/3)',
      costTokens: 'Custo: {{cost}} tok',
      freeCost: 'Sem custo',
      cooldownTurns: 'Recarga: {{turns}} t',
      noCooldown: 'Sem recarga',
      openMinigame: 'Jogar Chuva de Dados',
      bestScore: 'Melhor pontuação: {{score}}',
      followingStatus: 'Seguindo Mito',
      waitingStatus: 'Aguardando na Caverna dos Cristais',
      domains: {
        information: 'Informação',
      },
      nimbo: {
        name: 'Nimbo',
        title: 'Agente Primário da Informação',
        description:
          'Pequena nuvem cristalina capaz de ordenar sinais dispersos, filtrar interferências e proteger a integridade da equipe.',
        functions: {
          pulsoClaridad: {
            name: 'Pulso de Clareza',
            description:
              'Ataque direto de sinal limpo que recarrega +2 tokens de processamento.',
          },
          filtroSenial: {
            name: 'Filtro de Sinal',
            description: 'Descarga focalizada de alto impacto contra o ruído do Eco.',
          },
          escudoContexto: {
            name: 'Escudo de Contexto',
            description: 'Restaura integridade e reduz em 45% o próximo ataque do Eco.',
          },
        },
      },
    },
    combat: {
      title: 'Confronto de Eco',
      turnLabel: 'Turno {{turn}}',
      seedLabel: 'Semente #{{seed}}',
      startEncounter: 'Enfrentar o Eco de Ruído',
      retreatSafe: 'Recuar ao ponto seguro',
      continueExploration: 'Continuar exploração',
      recoverAtSafePoint: 'Recuperar no ponto seguro',
      defeatNotice:
        'A integridade de Nimbo chegou a zero, mas ele continua com você. Você retornará ao ponto seguro com integridade e tokens restaurados.',
      victoryNotice:
        'Eco purificado! Nimbo ganhou +{{xp}} XP e a caverna voltou a brilhar.',
      shieldActive: 'Escudo ativo ({{pct}}%)',
      ready: 'Pronta',
      onCooldown: 'Recarga ({{turns}} t)',
      notEnoughTokens: 'Tokens insuficientes',
      phases: {
        inicio: 'Início',
        seleccion_funcion: 'Seleção de função',
        validacion: 'Validação',
        resolucion: 'Resolução',
        reaccion_eco: 'Reação do Eco',
        fin_turno: 'Fim de turno',
        exito: 'Vitória',
        fallo: 'Derrota recuperável',
      },
      encounters: {
        ecoRuido: {
          name: 'Eco de Ruído',
          subtitle: 'Anomalia de interferência · Trilha dos Cristais',
        },
      },
      ecoMoves: {
        staticPulse: 'Pulso Estático',
        distortionWave: 'Onda de Distorção',
      },
      log: {
        encounterStart:
          'Um Eco de Ruído distorce os cristais. Escolha a função de Nimbo!',
        companionAttack: 'Nimbo usou Filtro de Sinal e causou {{damage}} de dano ao Eco.',
        companionAttackCharge:
          'Nimbo usou Pulso de Clareza: {{damage}} de dano e +{{tokens}} tokens de processamento.',
        companionShieldHeal:
          'Nimbo ativou Escudo de Contexto: +{{heal}} de integridade e {{shieldPct}}% de mitigação.',
        ecoAttack:
          'O Eco contra-atacou com estática e causou {{damage}} de dano a Nimbo.',
        ecoAttackDrain:
          'O Eco disparou Onda de Distorção: {{damage}} de dano e drenou {{drain}} token.',
        victory: 'O Eco de Ruído se dissipou! Recompensa: +{{xp}} XP.',
        recoverableDefeat:
          'Nimbo precisa se recuperar. Retorno seguro disponível sem perda de companheiros.',
      },
    },
    minigame: {
      lluvia: {
        title: 'Chuva de Dados',
        subtitle: 'Calibração de Nimbo · Aceite sinal limpo e filtre o ruído corrompido',
        roundProgress: 'Pacote {{current}} / {{total}}',
        scoreLabel: 'Pontuação',
        streakLabel: 'Sequência',
        acceptButton: 'Aceitar sinal (A / ←)',
        filterButton: 'Filtrar ruído (D / →)',
        signalTag: 'SINAL LIMPO',
        noiseTag: 'RUÍDO CORROMPIDO',
        feedbackCorrect: 'Classificação precisa!',
        feedbackWrong: 'Interferência detectada, continue tentando.',
        completedPassed: 'Calibração aprovada! Nimbo afinou sua recepção (+{{xp}} XP).',
        completedRetry:
          'Calibração registrada (+{{xp}} XP). Tente novamente para melhorar.',
        retryButton: 'Tentar novamente',
        finishButton: 'Voltar ao mundo',
        packets: {
          signalTelemetry: 'Pulso limpo da Rede Raiz',
          signalPulse: 'Coordenada de Aldeia Brisa',
          signalArchive: 'Fragmento de arquivo intacto',
          noiseStatic: 'Estática de Eco fraturado',
          noiseGlitch: 'Pacote corrompido sem assinatura',
          noiseEcho: 'Interferência de cristal escuro',
        },
      },
    },
  },

  ja: {
    interaction: {
      triggers: {
        stationConsole: {
          label: 'PERCEPTRON基地コンソール',
          action: 'データレインを調整',
        },
      },
      inspect: {
        stationConsole: {
          title: 'PERCEPTRON基地 較正ターミナル',
          body: 'ソーラーパネルで稼働する森の診断端末です。ここでニンボの受信を「データレイン」で較正できます。',
        },
      },
    },
    narrative: {
      quests: {
        nimboAwakening: {
          title: 'ニンボの目覚め',
          summary:
            '水晶の洞窟でノイズ異常に囲まれたニンボが待っています。最初の仲間と共鳴し、ノイズエコーを浄化してデータレインで較正しましょう。',
          reward: 'ニンボとの安定した絆 · Alphaマイルストーン達成',
          objectives: {
            bindNimbo: {
              label: '水晶の洞窟でニンボを目覚めさせる',
              hint: '森の北東にある水晶の祭壇へ近づき E キーを押します。',
            },
            purifyEco: {
              label: 'ターン制バトルでノイズエコーを浄化する',
              hint: 'ニンボと共に水晶の洞窟でエコー戦を開始します。',
            },
            calibrateLluvia: {
              label: 'データレインの較正を完了する',
              hint: 'PERCEPTRON基地の端末かニンボのシート(C)から開始できます。',
            },
          },
        },
      },
    },
    companion: {
      hudButton: 'ニンボ (C)',
      hudJoinPrompt: 'ニンボを目覚めさせる',
      sheetTitle: '仲間シート',
      close: '閉じる',
      formLabel: '形態 {{form}}',
      levelLabel: 'レベル {{level}}',
      xpLabel: 'XP {{xp}} / {{next}}',
      domainLabel: '領域',
      integrityLabel: '整合性',
      tokensLabel: '処理トークン',
      tokensHint: 'ターンごとの演算エネルギー（負になりません）。',
      equippedFunctions: '装備中の機能（形態1 · 3/3）',
      costTokens: '消費: {{cost}} tok',
      freeCost: '消費なし',
      cooldownTurns: '待機: {{turns}} ターン',
      noCooldown: '待機なし',
      openMinigame: 'データレインを遊ぶ',
      bestScore: '最高スコア: {{score}}',
      followingStatus: 'ミトに同行中',
      waitingStatus: '水晶の洞窟で待機中',
      domains: {
        information: '情報',
      },
      nimbo: {
        name: 'ニンボ',
        title: '情報のプライマリ・エージェント',
        description:
          '散らばった信号を整え、干渉ノイズを除去して仲間の整合性を守る水晶雲の相棒。',
        functions: {
          pulsoClaridad: {
            name: 'クリアパルス',
            description: '澄んだ信号で直接攻撃し、処理トークンを+2回復します。',
          },
          filtroSenial: {
            name: 'シグナルフィルター',
            description: 'エコーのノイズに対して高威力の収束放電を放ちます。',
          },
          escudoContexto: {
            name: 'コンテキストシールド',
            description: '整合性を回復し、次のエコー攻撃を45%軽減します。',
          },
        },
      },
    },
    combat: {
      title: 'エコー遭遇戦',
      turnLabel: 'ターン {{turn}}',
      seedLabel: 'シード #{{seed}}',
      startEncounter: 'ノイズエコーに挑む',
      retreatSafe: '安全地点へ退避',
      continueExploration: '探索を続ける',
      recoverAtSafePoint: '安全地点で回復する',
      defeatNotice:
        'ニンボの整合性が尽きましたが、仲間は失われません。整合性とトークンを回復して安全地点へ戻ります。',
      victoryNotice: 'エコーを浄化しました！ニンボは +{{xp}} XP を獲得しました。',
      shieldActive: 'シールド展開中 ({{pct}}%)',
      ready: '使用可能',
      onCooldown: '待機中 ({{turns}}T)',
      notEnoughTokens: 'トークン不足',
      phases: {
        inicio: '開始',
        seleccion_funcion: '機能選択',
        validacion: '検証',
        resolucion: '解決',
        reaccion_eco: 'エコーの反応',
        fin_turno: 'ターン終了',
        exito: '勝利',
        fallo: '回復可能な敗北',
      },
      encounters: {
        ecoRuido: {
          name: 'ノイズエコー',
          subtitle: '干渉異常 · 水晶の小道',
        },
      },
      ecoMoves: {
        staticPulse: 'スタティックパルス',
        distortionWave: 'ディストーションウェーブ',
      },
      log: {
        encounterStart: 'ノイズエコーが水晶を歪めている。ニンボの機能を選ぼう！',
        companionAttack: 'ニンボのシグナルフィルター！エコーに {{damage}} ダメージ。',
        companionAttackCharge:
          'ニンボのクリアパルス！{{damage}} ダメージ＆処理トークン +{{tokens}}。',
        companionShieldHeal:
          'ニンボのコンテキストシールド！整合性 +{{heal}}、ダメージ {{shieldPct}}% 軽減。',
        ecoAttack: 'エコーの干渉反撃！ニンボに {{damage}} ダメージ。',
        ecoAttackDrain:
          'エコーのディストーションウェーブ！{{damage}} ダメージ＆トークン {{drain}} 減少。',
        victory: 'ノイズエコーが霧散した！報酬: +{{xp}} XP。',
        recoverableDefeat: 'ニンボの回復が必要です。仲間を失わずに安全地点へ戻れます。',
      },
    },
    minigame: {
      lluvia: {
        title: 'データレイン',
        subtitle: 'ニンボ較正 · 正常な信号を受信し、破損ノイズを除去しよう',
        roundProgress: 'パケット {{current}} / {{total}}',
        scoreLabel: 'スコア',
        streakLabel: '連続成功',
        acceptButton: '信号を受信 (A / ←)',
        filterButton: 'ノイズを除去 (D / →)',
        signalTag: '正常信号',
        noiseTag: '破損ノイズ',
        feedbackCorrect: '正確な分類です！',
        feedbackWrong: '干渉を逃しました。次で取り戻そう。',
        completedPassed: '較正成功！ニンボの受信精度が向上しました (+{{xp}} XP)。',
        completedRetry: '較正を記録しました (+{{xp}} XP)。再挑戦して記録を伸ばせます。',
        retryButton: '再挑戦',
        finishButton: 'ワールドへ戻る',
        packets: {
          signalTelemetry: '正常なルートネット信号',
          signalPulse: 'ブリーズ村の座標データ',
          signalArchive: '無傷のアーカイブ断片',
          noiseStatic: '割れたエコーの静電気',
          noiseGlitch: '署名なしの破損パケット',
          noiseEcho: '暗水晶の干渉波',
        },
      },
    },
  },

  hi: {
    interaction: {
      triggers: {
        stationConsole: {
          label: 'PERCEPTRON स्टेशन कंसोल',
          action: 'डेटा वर्षा कैलिब्रेट करें',
        },
      },
      inspect: {
        stationConsole: {
          title: 'PERCEPTRON स्टेशन कैलिब्रेशन टर्मिनल',
          body: 'सौर पैनल जंगल के इस निदान कंसोल को ऊर्जा देते हैं। आप यहाँ डेटा वर्षा के साथ निंबो का सिग्नल कैलिब्रेट कर सकते हैं।',
        },
      },
    },
    narrative: {
      quests: {
        nimboAwakening: {
          title: 'निंबो का जागरण',
          summary:
            'क्रिस्टल गुफा में शोर विसंगति से घिरा निंबो प्रतीक्षा कर रहा है। अपने पहले साथी से जुड़ें, शोर इको को शुद्ध करें और डेटा वर्षा में उसका सिग्नल कैलिब्रेट करें।',
          reward: 'निंबो के साथ स्थिर बंधन · Alpha मील का पत्थर पूर्ण',
          objectives: {
            bindNimbo: {
              label: 'क्रिस्टल गुफा में निंबो को जगाएँ और जोड़ें',
              hint: 'जंगल के उत्तर-पूर्व में क्रिस्टल वेदी के पास जाएँ और E दबाएँ।',
            },
            purifyEco: {
              label: 'टर्न-आधारित युद्ध में शोर इको को शुद्ध करें',
              hint: 'क्रिस्टल गुफा में निंबो के साथ मुकाबला शुरू करें।',
            },
            calibrateLluvia: {
              label: 'डेटा वर्षा कैलिब्रेशन पूरा करें',
              hint: 'PERCEPTRON स्टेशन कंसोल या निंबो की शीट (C) खोलें।',
            },
          },
        },
      },
    },
    companion: {
      hudButton: 'निंबो (C)',
      hudJoinPrompt: 'निंबो को जगाएँ',
      sheetTitle: 'साथी प्रोफ़ाइल',
      close: 'बंद करें',
      formLabel: 'रूप {{form}}',
      levelLabel: 'स्तर {{level}}',
      xpLabel: 'XP {{xp}} / {{next}}',
      domainLabel: 'क्षेत्र',
      integrityLabel: 'अखंडता',
      tokensLabel: 'प्रोसेसिंग टोकन',
      tokensHint: 'प्रति बारी गणना ऊर्जा (कभी ऋणात्मक नहीं)।',
      equippedFunctions: 'सुसज्जित कार्य (रूप 1 · 3/3)',
      costTokens: 'लागत: {{cost}} टोकन',
      freeCost: 'निःशुल्क',
      cooldownTurns: 'विराम: {{turns}} बारी',
      noCooldown: 'कोई विराम नहीं',
      openMinigame: 'डेटा वर्षा खेलें',
      bestScore: 'सर्वश्रेष्ठ स्कोर: {{score}}',
      followingStatus: 'मितो के साथ चल रहा है',
      waitingStatus: 'क्रिस्टल गुफा में प्रतीक्षारत',
      domains: {
        information: 'सूचना',
      },
      nimbo: {
        name: 'निंबो',
        title: 'सूचना का प्राथमिक एजेंट',
        description:
          'एक क्रिस्टलीय बादल साथी जो बिखरे संकेतों को व्यवस्थित करता है, शोर को छानता है और टीम की अखंडता बचाता है।',
        functions: {
          pulsoClaridad: {
            name: 'स्पष्टता पल्स',
            description: 'सीधा स्वच्छ-सिग्नल प्रहार जो +2 प्रोसेसिंग टोकन पुनः भरता है।',
          },
          filtroSenial: {
            name: 'सिग्नल फ़िल्टर',
            description: 'इको के शोर के विरुद्ध उच्च-प्रभाव केंद्रित प्रहार।',
          },
          escudoContexto: {
            name: 'संदर्भ कवच',
            description: 'अखंडता बहाल करता है और अगले इको हमले को 45% कम करता है।',
          },
        },
      },
    },
    combat: {
      title: 'इको मुकाबला',
      turnLabel: 'बारी {{turn}}',
      seedLabel: 'सीड #{{seed}}',
      startEncounter: 'शोर इको का सामना करें',
      retreatSafe: 'सुरक्षित बिंदु पर लौटें',
      continueExploration: 'अन्वेषण जारी रखें',
      recoverAtSafePoint: 'सुरक्षित बिंदु पर स्वस्थ हों',
      defeatNotice:
        'निंबो की अखंडता शून्य हो गई, पर निंबो आपके साथ बना रहता है। आप पूर्ण अखंडता और टोकन के साथ सुरक्षित बिंदु पर लौटेंगे।',
      victoryNotice: 'इको शुद्ध हुआ! निंबो को +{{xp}} XP मिले और गुफा स्पष्ट हो गई।',
      shieldActive: 'कवच सक्रिय ({{pct}}%)',
      ready: 'तैयार',
      onCooldown: 'विराम ({{turns}} बारी)',
      notEnoughTokens: 'पर्याप्त टोकन नहीं',
      phases: {
        inicio: 'प्रारंभ',
        seleccion_funcion: 'कार्य चयन',
        validacion: 'सत्यापन',
        resolucion: 'निष्पादन',
        reaccion_eco: 'इको प्रतिक्रिया',
        fin_turno: 'बारी समाप्त',
        exito: 'विजय',
        fallo: 'पुनर्प्राप्य हार',
      },
      encounters: {
        ecoRuido: {
          name: 'शोर इको',
          subtitle: 'हस्तक्षेप विसंगति · क्रिस्टल पगडंडी',
        },
      },
      ecoMoves: {
        staticPulse: 'स्टैटिक पल्स',
        distortionWave: 'विकृति तरंग',
      },
      log: {
        encounterStart: 'एक शोर इको क्रिस्टलों को विकृत कर रहा है। निंबो का कार्य चुनें!',
        companionAttack: 'निंबो ने सिग्नल फ़िल्टर चलाया और इको को {{damage}} क्षति दी।',
        companionAttackCharge:
          'निंबो ने स्पष्टता पल्स चलाया: {{damage}} क्षति और +{{tokens}} प्रोसेसिंग टोकन।',
        companionShieldHeal:
          'निंबो ने संदर्भ कवच सक्रिय किया: +{{heal}} अखंडता और {{shieldPct}}% सुरक्षा।',
        ecoAttack: 'इको ने स्थैतिक प्रहार किया और निंबो को {{damage}} क्षति दी।',
        ecoAttackDrain: 'इको ने विकृति तरंग छोड़ी: {{damage}} क्षति और {{drain}} टोकन कम हुए।',
        victory: 'शोर इको शांत हो गया! पुरस्कार: +{{xp}} XP।',
        recoverableDefeat:
          'निंबो को विश्राम चाहिए। किसी साथी को खोए बिना सुरक्षित वापसी उपलब्ध है।',
      },
    },
    minigame: {
      lluvia: {
        title: 'डेटा वर्षा',
        subtitle: 'निंबो कैलिब्रेशन · स्वच्छ सिग्नल स्वीकारें और दूषित शोर फ़िल्टर करें',
        roundProgress: 'पैकेट {{current}} / {{total}}',
        scoreLabel: 'स्कोर',
        streakLabel: 'लगातार सही',
        acceptButton: 'सिग्नल स्वीकारें (A / ←)',
        filterButton: 'शोर फ़िल्टर करें (D / →)',
        signalTag: 'स्वच्छ सिग्नल',
        noiseTag: 'दूषित शोर',
        feedbackCorrect: 'सटीक वर्गीकरण!',
        feedbackWrong: 'शोर निकल गया, प्रयास जारी रखें।',
        completedPassed: 'कैलिब्रेशन सफल! निंबो का सिग्नल और स्पष्ट हुआ (+{{xp}} XP)।',
        completedRetry: 'कैलिब्रेशन सहेजा गया (+{{xp}} XP)। बेहतर स्कोर के लिए पुनः प्रयास करें।',
        retryButton: 'पुनः प्रयास',
        finishButton: 'दुनिया में लौटें',
        packets: {
          signalTelemetry: 'स्वच्छ रूट-नेट पल्स',
          signalPulse: 'ब्रीज़ गाँव निर्देशांक',
          signalArchive: 'अखंड संग्रह अंश',
          noiseStatic: 'खंडित इको स्टैटिक',
          noiseGlitch: 'अहस्ताक्षरित दूषित पैकेट',
          noiseEcho: 'गहरे क्रिस्टल का हस्तक्षेप',
        },
      },
    },
  },
};
