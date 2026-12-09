/**
 * E22 Pixel, Bosque de Datos, Patrón Perdido & Multi-Agent Team Locale Additions
 * across all 5 canonical locales (es, en, pt-BR, ja, hi).
 */

import type { LocaleCode, TranslationCatalog } from '../../core/i18n';

export const E22_PIXEL_TEAMS_LOCALE_ADDITIONS: Readonly<
  Record<LocaleCode, TranslationCatalog>
> = {
  es: {
    e22: {
      domains: {
        perception: 'Percepción',
      },
      pixel: {
        name: 'Pixel',
        title: 'Agente Primario de la Percepción',
        description:
          'Compañero óptico-geométrico capaz de detectar patrones ocultos, atravesar espejismos de Eco y potenciar a tu equipo.',
        joinPrompt: 'Despertar y vincular a Pixel',
        functions: {
          destelloOptico: {
            name: 'Destello Óptico',
            description:
              'Pulso de enfoque rápido que inflige daño base y recarga +2 tokens.',
          },
          enfoquePatron: {
            name: 'Enfoque de Patrón',
            description: 'Disparo perforante que explota fallas estructurales del Eco.',
          },
          veloPrisma: {
            name: 'Velo Prisma',
            description: 'Restaura integridad y crea una refracción defensiva del 50 %.',
          },
          barridoMatriz: {
            name: 'Barrido de Matriz',
            description: 'Escaneo ofensivo medio que devuelve +1 token de procesamiento.',
          },
          lenteEspectral: {
            name: 'Lente Espectral',
            description:
              'Descarga de Especialista de gran precisión que recarga +1 token.',
          },
          mosaicoTotal: {
            name: 'Mosaico Total',
            description: 'Técnica Maestra: daño elevado, curación y escudo del 50 %.',
          },
        },
      },
      team: {
        hudButton: 'Equipo ({{active}}/3 · C)',
        rosterHeader: 'Equipo activo ({{active}} / 3)',
        activeBadge: 'Activo en equipo',
        reserveBadge: 'En reserva',
        trainingBadge: 'Entrenando',
        activateAction: 'Activar en equipo',
        deactivateAction: 'Mover a reserva',
        teamFullNotice: 'Equipo completo (máximo 3 activos).',
        synergyActiveLabel: 'Sinergia activa',
        selectAgentLabel: 'Seleccionar agente',
      },
      synergies: {
        claridadVisual: {
          name: 'Claridad Visual',
          description:
            'Nimbo + Pixel activos: +1 token inicial en combate y +15 % de daño perforante.',
        },
      },
      combat: {
        startEspejismo: 'Enfrentar al Eco de Espejismo',
        switchLabel: 'Relevo de equipo',
        ecoEspejismo: {
          name: 'Eco de Espejismo',
          subtitle: 'Anomalía de refracción · Bosque de Datos',
        },
        ecoMoves: {
          mirrorGlare: 'Destello de Espejismo',
          patternFracture: 'Fractura de Patrón',
        },
        log: {
          relaySwitch: 'Cambio de compañero activo en combate.',
        },
      },
      minigame: {
        patron: {
          title: 'Patrón perdido',
          subtitle:
            'Calibración de Pixel · Identifica la pieza geométrica que completa la matriz 3×3',
          openButton: 'Jugar Patrón perdido',
          roundProgress: 'Matriz {{current}} / {{total}}',
          choosePrompt: 'Elige la pieza faltante (teclas 1, 2 o 3):',
          optionLabel: 'Opción {{index}}',
          glyphs: {
            triangle: 'Triángulo',
            square: 'Cuadrado',
            diamond: 'Rombo',
          },
          feedbackCorrect: '¡Patrón reconstruido con precisión!',
          feedbackWrong: 'Desajuste óptico, analiza la siguiente matriz.',
          completedPassed: '¡Calibración de percepción superada! (+{{xp}} XP).',
          completedRetry:
            'Sesión registrada (+{{xp}} XP). Puedes reintentar para mejorar.',
        },
      },
      world: {
        bosqueDatos: {
          name: 'Bosque de Datos',
          subtitle: 'Claro de Percepción · Monolitos Prismáticos y Terminal de Patrones',
        },
        spawns: {
          dataTrailhead: 'Entrada del Bosque de Datos',
          perceptionClearing: 'Claro de Percepción',
          fromBosqueDatos: 'Portal del Bosque de Datos',
        },
        triggers: {
          goToBosqueDatos: {
            label: 'Portal al Bosque de Datos',
            action: 'Cruzar al Bosque de Datos',
          },
          returnToSendero: {
            label: 'Portal al Sendero de los Cristales',
            action: 'Volver al Sendero',
          },
          perceptionRing: {
            label: 'Anillo de Percepción',
            action: 'Inspeccionar monolitos',
          },
          patternTerminal: {
            label: 'Terminal de Patrones',
            action: 'Calibrar Patrón perdido',
          },
        },
        inspect: {
          perceptionRing: {
            title: 'Anillo de Percepción del Bosque de Datos',
            body: 'Seis monolitos prismáticos proyectan una retícula serena entre los árboles. Aquí aguarda Pixel rodeado por un Eco de Espejismo.',
          },
          patternTerminal: {
            title: 'Terminal de Calibración de Patrones',
            body: 'Un monolito de diagnóstico del Bosque de Datos listo para entrenar la percepción de Pixel con Patrón perdido.',
          },
        },
      },
      quests: {
        pixelBosque: {
          title: 'El claro del Bosque de Datos',
          summary:
            'Un nuevo portal se abrió al oeste del Sendero de los Cristales. Explora el Bosque de Datos, vincula a Pixel, purifica el Eco de Espejismo en equipo y calibra Patrón perdido.',
          reward: 'Pixel en tu equipo · Sinergia Claridad Visual desbloqueada',
          objectives: {
            visitBosque: {
              label: 'Cruzar el portal hacia el Bosque de Datos',
              hint: 'Usa el portal cristalino al oeste del Sendero de los Cristales.',
            },
            bindPixel: {
              label: 'Despertar y vincular a Pixel en el Anillo de Percepción',
              hint: 'Acércate a los monolitos del noreste del Bosque de Datos y pulsa E.',
            },
            purifyEspejismo: {
              label: 'Purificar al Eco de Espejismo con tu equipo',
              hint: 'Inicia el enfrentamiento en el Anillo de Percepción.',
            },
            calibratePatron: {
              label: 'Completar una calibración en Patrón perdido',
              hint: 'Usa la Terminal de Patrones o la ficha de Pixel (C).',
            },
          },
        },
      },
    },
  },

  en: {
    e22: {
      domains: {
        perception: 'Perception',
      },
      pixel: {
        name: 'Pixel',
        title: 'Primary Agent of Perception',
        description:
          'An optical-geometric companion able to spot hidden patterns, pierce Echo mirages, and empower your active party.',
        joinPrompt: 'Awaken & Bond with Pixel',
        functions: {
          destelloOptico: {
            name: 'Optical Flash',
            description:
              'Quick focused pulse dealing base damage and restoring +2 tokens.',
          },
          enfoquePatron: {
            name: 'Pattern Focus',
            description: 'Piercing strike that exploits structural flaws in an Echo.',
          },
          veloPrisma: {
            name: 'Prism Veil',
            description: 'Restores integrity and raises a 50% refractive defense shield.',
          },
          barridoMatriz: {
            name: 'Matrix Sweep',
            description: 'Mid-impact scan strike that refunds +1 processing token.',
          },
          lenteEspectral: {
            name: 'Spectral Lens',
            description: 'High-precision Specialist discharge that restores +1 token.',
          },
          mosaicoTotal: {
            name: 'Total Mosaic',
            description: 'Master technique: heavy damage, healing, and 50% shield.',
          },
        },
      },
      team: {
        hudButton: 'Team ({{active}}/3 · C)',
        rosterHeader: 'Active Team ({{active}} / 3)',
        activeBadge: 'Active in party',
        reserveBadge: 'In reserve',
        trainingBadge: 'Training',
        activateAction: 'Set active',
        deactivateAction: 'Move to reserve',
        teamFullNotice: 'Party full (maximum 3 active).',
        synergyActiveLabel: 'Active synergy',
        selectAgentLabel: 'Select agent',
      },
      synergies: {
        claridadVisual: {
          name: 'Visual Clarity',
          description:
            'Nimbo + Pixel active: +1 starting combat token and +15% piercing attack damage.',
        },
      },
      combat: {
        startEspejismo: 'Confront the Mirage Echo',
        switchLabel: 'Party relay',
        ecoEspejismo: {
          name: 'Mirage Echo',
          subtitle: 'Refraction Anomaly · Data Forest',
        },
        ecoMoves: {
          mirrorGlare: 'Mirage Glare',
          patternFracture: 'Pattern Fracture',
        },
        log: {
          relaySwitch: 'Switched active companion in combat.',
        },
      },
      minigame: {
        patron: {
          title: 'Missing Pattern',
          subtitle:
            'Pixel Calibration · Identify the geometric glyph completing the 3×3 matrix',
          openButton: 'Play Missing Pattern',
          roundProgress: 'Matrix {{current}} / {{total}}',
          choosePrompt: 'Choose the missing glyph (keys 1, 2, or 3):',
          optionLabel: 'Option {{index}}',
          glyphs: {
            triangle: 'Triangle',
            square: 'Square',
            diamond: 'Diamond',
          },
          feedbackCorrect: 'Pattern reconstructed cleanly!',
          feedbackWrong: 'Optical mismatch—inspect the next matrix.',
          completedPassed: 'Perception calibration passed! (+{{xp}} XP).',
          completedRetry:
            'Session logged (+{{xp}} XP). Retry anytime to beat your score.',
        },
      },
      world: {
        bosqueDatos: {
          name: 'Data Forest',
          subtitle: 'Perception Clearing · Prismatic Monoliths & Pattern Terminal',
        },
        spawns: {
          dataTrailhead: 'Data Forest Entrance',
          perceptionClearing: 'Perception Clearing',
          fromBosqueDatos: 'Data Forest Portal',
        },
        triggers: {
          goToBosqueDatos: {
            label: 'Portal to Data Forest',
            action: 'Cross to Data Forest',
          },
          returnToSendero: {
            label: 'Portal to Crystal Trail',
            action: 'Return to Trail',
          },
          perceptionRing: {
            label: 'Perception Ring',
            action: 'Inspect monoliths',
          },
          patternTerminal: {
            label: 'Pattern Terminal',
            action: 'Calibrate Missing Pattern',
          },
        },
        inspect: {
          perceptionRing: {
            title: 'Data Forest Perception Ring',
            body: 'Six prismatic monoliths project a calm grid beneath the canopy. Pixel awaits here beside a Mirage Echo.',
          },
          patternTerminal: {
            title: 'Pattern Calibration Terminal',
            body: 'A Data Forest diagnostic monolith ready to train Pixel’s perception with Missing Pattern.',
          },
        },
      },
      quests: {
        pixelBosque: {
          title: 'Clearing of the Data Forest',
          summary:
            'A new portal opened west of Crystal Trail. Explore Data Forest, bond with Pixel, purify the Mirage Echo as a team, and calibrate Missing Pattern.',
          reward: 'Pixel joined your party · Visual Clarity synergy unlocked',
          objectives: {
            visitBosque: {
              label: 'Cross the portal into Data Forest',
              hint: 'Take the crystal portal on the western side of Crystal Trail.',
            },
            bindPixel: {
              label: 'Awaken and bond with Pixel at the Perception Ring',
              hint: 'Approach the northeast monoliths in Data Forest and press E.',
            },
            purifyEspejismo: {
              label: 'Purify the Mirage Echo with your party',
              hint: 'Start the encounter at the Perception Ring.',
            },
            calibratePatron: {
              label: 'Complete a Missing Pattern calibration',
              hint: 'Use the Pattern Terminal or Pixel’s companion sheet (C).',
            },
          },
        },
      },
    },
  },

  'pt-BR': {
    e22: {
      domains: {
        perception: 'Percepção',
      },
      pixel: {
        name: 'Pixel',
        title: 'Agente Primário da Percepção',
        description:
          'Companheiro óptico-geométrico capaz de detectar padrões ocultos, atravessar miragens de Eco e fortalecer sua equipe.',
        joinPrompt: 'Despertar e vincular Pixel',
        functions: {
          destelloOptico: {
            name: 'Clarão Óptico',
            description:
              'Pulso de foco rápido que causa dano base e recarrega +2 tokens.',
          },
          enfoquePatron: {
            name: 'Foco de Padrão',
            description: 'Disparo perfurante que explora falhas estruturais do Eco.',
          },
          veloPrisma: {
            name: 'Véu Prisma',
            description: 'Restaura integridade e ergue uma refração defensiva de 50%.',
          },
          barridoMatriz: {
            name: 'Varredura de Matriz',
            description:
              'Ataque de varredura média que devolve +1 token de processamento.',
          },
          lenteEspectral: {
            name: 'Lente Espectral',
            description:
              'Descarga de Especialista de alta precisão que recarrega +1 token.',
          },
          mosaicoTotal: {
            name: 'Mosaico Total',
            description: 'Técnica Mestra: alto dano, cura e escudo de 50%.',
          },
        },
      },
      team: {
        hudButton: 'Equipe ({{active}}/3 · C)',
        rosterHeader: 'Equipe ativa ({{active}} / 3)',
        activeBadge: 'Ativo na equipe',
        reserveBadge: 'Na reserva',
        trainingBadge: 'Treinando',
        activateAction: 'Ativar na equipe',
        deactivateAction: 'Mover para reserva',
        teamFullNotice: 'Equipe cheia (máximo 3 ativos).',
        synergyActiveLabel: 'Sinergia ativa',
        selectAgentLabel: 'Selecionar agente',
      },
      synergies: {
        claridadVisual: {
          name: 'Clareza Visual',
          description:
            'Nimbo + Pixel ativos: +1 token inicial em combate e +15% de dano perfurante.',
        },
      },
      combat: {
        startEspejismo: 'Enfrentar o Eco de Miragem',
        switchLabel: 'Revezamento de equipe',
        ecoEspejismo: {
          name: 'Eco de Miragem',
          subtitle: 'Anomalia de refração · Floresta de Dados',
        },
        ecoMoves: {
          mirrorGlare: 'Brilho de Miragem',
          patternFracture: 'Fratura de Padrão',
        },
        log: {
          relaySwitch: 'Troca de companheiro ativo em combate.',
        },
      },
      minigame: {
        patron: {
          title: 'Padrão Perdido',
          subtitle:
            'Calibração de Pixel · Identifique a peça geométrica que completa a matriz 3×3',
          openButton: 'Jogar Padrão Perdido',
          roundProgress: 'Matriz {{current}} / {{total}}',
          choosePrompt: 'Escolha a peça faltante (teclas 1, 2 ou 3):',
          optionLabel: 'Opção {{index}}',
          glyphs: {
            triangle: 'Triângulo',
            square: 'Quadrado',
            diamond: 'Losango',
          },
          feedbackCorrect: 'Padrão reconstruído com precisão!',
          feedbackWrong: 'Desajuste óptico, analise a próxima matriz.',
          completedPassed: 'Calibração de percepção aprovada! (+{{xp}} XP).',
          completedRetry:
            'Sessão registrada (+{{xp}} XP). Tente novamente para melhorar.',
        },
      },
      world: {
        bosqueDatos: {
          name: 'Floresta de Dados',
          subtitle: 'Clareira da Percepção · Monólitos Prismáticos e Terminal de Padrões',
        },
        spawns: {
          dataTrailhead: 'Entrada da Floresta de Dados',
          perceptionClearing: 'Clareira da Percepção',
          fromBosqueDatos: 'Portal da Floresta de Dados',
        },
        triggers: {
          goToBosqueDatos: {
            label: 'Portal para a Floresta de Dados',
            action: 'Cruzar para a Floresta de Dados',
          },
          returnToSendero: {
            label: 'Portal para a Trilha dos Cristais',
            action: 'Voltar para a Trilha',
          },
          perceptionRing: {
            label: 'Anel da Percepção',
            action: 'Inspecionar monólitos',
          },
          patternTerminal: {
            label: 'Terminal de Padrões',
            action: 'Calibrar Padrão Perdido',
          },
        },
        inspect: {
          perceptionRing: {
            title: 'Anel da Percepção da Floresta de Dados',
            body: 'Seis monólitos prismáticos projetam uma grade serena sob a copa. Pixel aguarda aqui junto a um Eco de Miragem.',
          },
          patternTerminal: {
            title: 'Terminal de Calibração de Padrões',
            body: 'Um monólito de diagnóstico da Floresta de Dados pronto para treinar a percepção de Pixel com Padrão Perdido.',
          },
        },
      },
      quests: {
        pixelBosque: {
          title: 'A clareira da Floresta de Dados',
          summary:
            'Um novo portal se abriu a oeste da Trilha dos Cristais. Explore a Floresta de Dados, vincule Pixel, purifique o Eco de Miragem em equipe e calibre Padrão Perdido.',
          reward: 'Pixel na equipe · Sinergia Clareza Visual desbloqueada',
          objectives: {
            visitBosque: {
              label: 'Cruzar o portal até a Floresta de Dados',
              hint: 'Use o portal cristalino a oeste da Trilha dos Cristais.',
            },
            bindPixel: {
              label: 'Despertar e vincular Pixel no Anel da Percepção',
              hint: 'Aproxime-se dos monólitos no nordeste da Floresta de Dados e pressione E.',
            },
            purifyEspejismo: {
              label: 'Purificar o Eco de Miragem com sua equipe',
              hint: 'Inicie o confronto no Anel da Percepção.',
            },
            calibratePatron: {
              label: 'Concluir uma calibração em Padrão Perdido',
              hint: 'Use o Terminal de Padrões ou a ficha de Pixel (C).',
            },
          },
        },
      },
    },
  },

  ja: {
    e22: {
      domains: {
        perception: '知覚',
      },
      pixel: {
        name: 'ピクセル',
        title: '知覚のプライマリ・エージェント',
        description:
          '隠れたパターンを見抜き、エコーの蜃気楼を貫いてチーム全体を強化する光学幾何学の相棒。',
        joinPrompt: 'ピクセルを目覚めさせる',
        functions: {
          destelloOptico: {
            name: 'オプティカルフラッシュ',
            description: '素早い焦点パルスで攻撃し、処理トークンを+2回復します。',
          },
          enfoquePatron: {
            name: 'パターンフォーカス',
            description: 'エコーの構造的欠陥を突く貫通ショット。',
          },
          veloPrisma: {
            name: 'プリズムベール',
            description: '整合性を回復し、50%軽減の屈折シールドを展開します。',
          },
          barridoMatriz: {
            name: 'マトリクススイープ',
            description: '中威力の走査攻撃で処理トークンを+1回収します。',
          },
          lenteEspectral: {
            name: 'スペクトルレンズ',
            description: 'スペシャリスト専用の高精度放電。トークン+1回復。',
          },
          mosaicoTotal: {
            name: 'トータルモザイク',
            description: 'マスター奥義：大ダメージ＋回復＋50%シールド。',
          },
        },
      },
      team: {
        hudButton: 'チーム ({{active}}/3 · C)',
        rosterHeader: 'アクティブチーム ({{active}} / 3)',
        activeBadge: '編成中',
        reserveBadge: '待機中',
        trainingBadge: '訓練中',
        activateAction: '編成に入れる',
        deactivateAction: '待機へ移す',
        teamFullNotice: 'チーム上限（最大3体）に達しています。',
        synergyActiveLabel: '発動シナジー',
        selectAgentLabel: 'エージェント選択',
      },
      synergies: {
        claridadVisual: {
          name: 'クリアビジョン',
          description:
            'ニンボ＋ピクセル同時編成：戦闘開始トークン+1、貫通攻撃ダメージ+15%。',
        },
      },
      combat: {
        startEspejismo: 'ミラージュエコーに挑む',
        switchLabel: '交代リレー',
        ecoEspejismo: {
          name: 'ミラージュエコー',
          subtitle: '屈折異常 · データの森',
        },
        ecoMoves: {
          mirrorGlare: 'ミラージュグレア',
          patternFracture: 'パターンフラクチャー',
        },
        log: {
          relaySwitch: '戦闘中のアクティブ仲間を交代しました。',
        },
      },
      minigame: {
        patron: {
          title: '失われたパターン',
          subtitle: 'ピクセル較正 · 3×3マトリクスの欠けた図形を見抜こう',
          openButton: '失われたパターンを遊ぶ',
          roundProgress: 'マトリクス {{current}} / {{total}}',
          choosePrompt: '欠けた図形を選択（キー 1 / 2 / 3）：',
          optionLabel: '選択肢 {{index}}',
          glyphs: {
            triangle: '三角',
            square: '四角',
            diamond: '菱形',
          },
          feedbackCorrect: '正確にパターンを再構築しました！',
          feedbackWrong: '光学ずれ検出。次のマトリクスへ。',
          completedPassed: '知覚較正に合格しました！ (+{{xp}} XP)。',
          completedRetry: '記録しました (+{{xp}} XP)。再挑戦でスコア更新できます。',
        },
      },
      world: {
        bosqueDatos: {
          name: 'データの森',
          subtitle: '知覚の広場 · プリズム石碑とパターン端末',
        },
        spawns: {
          dataTrailhead: 'データの森 入口',
          perceptionClearing: '知覚の広場',
          fromBosqueDatos: 'データの森ポータル',
        },
        triggers: {
          goToBosqueDatos: {
            label: 'データの森へのポータル',
            action: 'データの森へ移動',
          },
          returnToSendero: {
            label: '水晶の小道へのポータル',
            action: '小道へ戻る',
          },
          perceptionRing: {
            label: '知覚の石環',
            action: '石碑を調べる',
          },
          patternTerminal: {
            label: 'パターン端末',
            action: '失われたパターンを較正',
          },
        },
        inspect: {
          perceptionRing: {
            title: 'データの森・知覚の石環',
            body: '6本のプリズム石碑が静かな格子を映しています。ミラージュエコーの傍でピクセルが待っています。',
          },
          patternTerminal: {
            title: 'パターン較正ターミナル',
            body: 'データの森の診断端末。「失われたパターン」でピクセルの知覚を鍛えられます。',
          },
        },
      },
      quests: {
        pixelBosque: {
          title: 'データの森の広場',
          summary:
            '水晶の小道の西に新たなポータルが開きました。データの森を探索し、ピクセルと共鳴してミラージュエコーを浄化しましょう。',
          reward: 'ピクセル加入 · シナジー「クリアビジョン」解放',
          objectives: {
            visitBosque: {
              label: 'ポータルからデータの森へ入る',
              hint: '水晶の小道の西側にあるポータルを通過します。',
            },
            bindPixel: {
              label: '知覚の石環でピクセルを目覚めさせる',
              hint: 'データの森の北東の石碑へ近づき E キーを押します。',
            },
            purifyEspejismo: {
              label: 'チームでミラージュエコーを浄化する',
              hint: '知覚の石環でエコー戦を開始します。',
            },
            calibratePatron: {
              label: '失われたパターンの較正を完了する',
              hint: 'パターン端末またはピクセルのシート(C)から開始できます。',
            },
          },
        },
      },
    },
  },

  hi: {
    e22: {
      domains: {
        perception: 'अनुभूति',
      },
      pixel: {
        name: 'पिक्सेल',
        title: 'अनुभूति का प्राथमिक एजेंट',
        description:
          'एक ऑप्टिकल-ज्यामितीय साथी जो छिपे पैटर्न पहचानता है, इको मृगतृष्णा को भेदता है और दल को सशक्त बनाता है।',
        joinPrompt: 'पिक्सेल को जगाएँ और जोड़ें',
        functions: {
          destelloOptico: {
            name: 'ऑप्टिकल फ्लैश',
            description: 'तेज़ केंद्रित प्रहार जो आधार क्षति देता है और +2 टोकन भरता है।',
          },
          enfoquePatron: {
            name: 'पैटर्न फ़ोकस',
            description: 'भेदी प्रहार जो इको की संरचनात्मक कमजोरियों को भेदता है।',
          },
          veloPrisma: {
            name: 'प्रिज़्म आवरण',
            description: 'अखंडता बहाल करता है और 50% रक्षात्मक कवच बनाता है।',
          },
          barridoMatriz: {
            name: 'मैट्रिक्स स्वीप',
            description: 'मध्यम स्कैन प्रहार जो +1 प्रोसेसिंग टोकन वापस देता है।',
          },
          lenteEspectral: {
            name: 'स्पेक्ट्रल लेंस',
            description: 'विशेषज्ञ का उच्च-सटीक प्रहार जो +1 टोकन पुनः भरता है।',
          },
          mosaicoTotal: {
            name: 'संपूर्ण मोज़ेक',
            description: 'आचार्य तकनीक: भारी क्षति, उपचार और 50% कवच।',
          },
        },
      },
      team: {
        hudButton: 'दल ({{active}}/3 · C)',
        rosterHeader: 'सक्रिय दल ({{active}} / 3)',
        activeBadge: 'दल में सक्रिय',
        reserveBadge: 'रिज़र्व में',
        trainingBadge: 'प्रशिक्षणरत',
        activateAction: 'सक्रिय करें',
        deactivateAction: 'रिज़र्व में भेजें',
        teamFullNotice: 'दल पूर्ण है (अधिकतम 3 सक्रिय)।',
        synergyActiveLabel: 'सक्रिय तालमेल',
        selectAgentLabel: 'एजेंट चुनें',
      },
      synergies: {
        claridadVisual: {
          name: 'दृश्य स्पष्टता',
          description:
            'निंबो + पिक्सेल सक्रिय: युद्ध प्रारंभ में +1 टोकन और भेदी प्रहार में +15% क्षति।',
        },
      },
      combat: {
        startEspejismo: 'मृगतृष्णा इको का सामना करें',
        switchLabel: 'दल अदला-बदली',
        ecoEspejismo: {
          name: 'मृगतृष्णा इको',
          subtitle: 'अपवर्तन विसंगति · डेटा वन',
        },
        ecoMoves: {
          mirrorGlare: 'मृगतृष्णा चमक',
          patternFracture: 'पैटर्न विखंडन',
        },
        log: {
          relaySwitch: 'युद्ध में सक्रिय साथी बदला गया।',
        },
      },
      minigame: {
        patron: {
          title: 'लुप्त पैटर्न',
          subtitle: 'पिक्सेल कैलिब्रेशन · 3×3 मैट्रिक्स पूरा करने वाली ज्यामितीय आकृति पहचानें',
          openButton: 'लुप्त पैटर्न खेलें',
          roundProgress: 'मैट्रिक्स {{current}} / {{total}}',
          choosePrompt: 'लुप्त आकृति चुनें (कुंजी 1, 2 या 3):',
          optionLabel: 'विकल्प {{index}}',
          glyphs: {
            triangle: 'त्रिभुज',
            square: 'वर्ग',
            diamond: 'हीरा',
          },
          feedbackCorrect: 'पैटर्न सटीक रूप से पूर्ण हुआ!',
          feedbackWrong: 'ऑप्टिकल त्रुटि, अगली मैट्रिक्स जाँचें।',
          completedPassed: 'अनुभूति कैलिब्रेशन सफल! (+{{xp}} XP)।',
          completedRetry: 'सत्र सहेजा गया (+{{xp}} XP)। बेहतर स्कोर के लिए पुनः प्रयास करें।',
        },
      },
      world: {
        bosqueDatos: {
          name: 'डेटा वन',
          subtitle: 'अनुभूति प्रांगण · प्रिज़्म स्तंभ और पैटर्न टर्मिनल',
        },
        spawns: {
          dataTrailhead: 'डेटा वन प्रवेश',
          perceptionClearing: 'अनुभूति प्रांगण',
          fromBosqueDatos: 'डेटा वन पोर्टल',
        },
        triggers: {
          goToBosqueDatos: {
            label: 'डेटा वन पोर्टल',
            action: 'डेटा वन में जाएँ',
          },
          returnToSendero: {
            label: 'क्रिस्टल पगडंडी पोर्टल',
            action: 'पगडंडी पर लौटें',
          },
          perceptionRing: {
            label: 'अनुभूति वलय',
            action: 'स्तंभों का निरीक्षण करें',
          },
          patternTerminal: {
            label: 'पैटर्न टर्मिनल',
            action: 'लुप्त पैटर्न कैलिब्रेट करें',
          },
        },
        inspect: {
          perceptionRing: {
            title: 'डेटा वन का अनुभूति वलय',
            body: 'छह प्रिज़्म स्तंभ वृक्षों के नीचे शांत ग्रिड बनाते हैं। यहाँ मृगतृष्णा इको के पास पिक्सेल प्रतीक्षा कर रहा है।',
          },
          patternTerminal: {
            title: 'पैटर्न कैलिब्रेशन टर्मिनल',
            body: 'डेटा वन का निदान स्तंभ जो लुप्त पैटर्न के साथ पिक्सेल की अनुभूति प्रशिक्षित करने के लिए तैयार है।',
          },
        },
      },
      quests: {
        pixelBosque: {
          title: 'डेटा वन का प्रांगण',
          summary:
            'क्रिस्टल पगडंडी के पश्चिम में नया पोर्टल खुला है। डेटा वन खोजें, पिक्सेल से जुड़ें, दल के साथ मृगतृष्णा इको शुद्ध करें और लुप्त पैटर्न कैलिब्रेट करें।',
          reward: 'पिक्सेल दल में शामिल · दृश्य स्पष्टता तालमेल खुला',
          objectives: {
            visitBosque: {
              label: 'पोर्टल से डेटा वन में प्रवेश करें',
              hint: 'क्रिस्टल पगडंडी के पश्चिम में क्रिस्टल पोर्टल का उपयोग करें।',
            },
            bindPixel: {
              label: 'अनुभूति वलय में पिक्सेल को जगाएँ और जोड़ें',
              hint: 'डेटा वन के उत्तर-पूर्व स्तंभों के पास जाएँ और E दबाएँ।',
            },
            purifyEspejismo: {
              label: 'अपने दल के साथ मृगतृष्णा इको को शुद्ध करें',
              hint: 'अनुभूति वलय में मुकाबला शुरू करें।',
            },
            calibratePatron: {
              label: 'लुप्त पैटर्न कैलिब्रेशन पूरा करें',
              hint: 'पैटर्न टर्मिनल या पिक्सेल की शीट (C) खोलें।',
            },
          },
        },
      },
    },
  },
};
