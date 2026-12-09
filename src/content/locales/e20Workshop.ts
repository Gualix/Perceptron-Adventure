/**
 * E20 Workshop Locale Additions across all 5 canonical locales (es, en, pt-BR, ja, hi).
 */

import type { LocaleCode, TranslationCatalog } from '../../core/i18n';

export const E20_WORKSHOP_LOCALE_ADDITIONS: Readonly<
  Record<LocaleCode, TranslationCatalog>
> = {
  es: {
    workshop: {
      hudButton: 'Workshop (T)',
      openFromMillCta: 'Abrir Workshop de Aldea Brisa',
      title: 'Workshop de Aldea Brisa',
      subtitle:
        'Dos estaciones de soporte · Avance por juego sin esperas de horas reales',
      close: 'Cerrar',
      completedSessions: 'Sesiones completadas: {{count}}',
      recoveryCount: 'Recuperaciones: {{count}}',
      trainingBanner:
        'Nimbo está entrenando en el Workshop y no integra tu equipo activo hasta finalizar o retirarlo.',
      combatBlockedNotice:
        'Nimbo está entrenando en el Workshop. Retíralo o reclama su entrenamiento antes de entrar a combate.',
      openWorkshopCta: 'Ir al Workshop',
      trainingStation: {
        title: 'Estación 1 · Entrenamiento',
        subtitle:
          'Asigna a un agente para ganar XP mediante actividades de juego o tiempo activo (el agente entrenando no puede estar activo).',
        idleHint: 'Estación libre. Puedes asignar a Nimbo cuando quieras.',
        needNimboHint:
          'Despierta primero a Nimbo en el Bosque de Aldea Brisa para entrenarlo aquí.',
        assignButton: 'Asignar a Nimbo (+{{xp}} XP)',
        activeBadge: 'Entrenando · No activo en campo',
        readyBadge: 'Entrenamiento completado',
        progressActivities: 'Actividades de juego: {{done}} / {{total}}',
        progressPlayTime: 'Tiempo activo de juego: {{done}}s / {{total}}s',
        playLluviaCta: 'Avanzar con Lluvia de datos',
        claimButton: 'Reclamar +{{xp}} XP y reactivar',
        withdrawButton: 'Retirar sin pérdida',
      },
      recoveryStation: {
        title: 'Estación 2 · Recuperación',
        subtitle:
          'Restaura la integridad y recarga los tokens de procesamiento de tu compañero sin penalizaciones.',
        recoverButton: 'Restaurar integridad y tokens',
        recoveredNotice: '¡Nimbo recuperó toda su integridad y energía de procesamiento!',
      },
      modulesSection: {
        title: 'Módulos del Workshop (máx. 2 equipados)',
        equipped: 'Equipado',
        available: 'Equipar',
        locked: 'Requiere {{sessions}} sesión completada',
      },
      modules: {
        signalAmp: {
          name: 'Amplificador de Señal',
          description:
            'Otorga +10 XP adicional al reclamar cada sesión de entrenamiento.',
        },
        calmCore: {
          name: 'Núcleo de Calma',
          description:
            'La Estación de Recuperación recarga también todos los tokens al máximo.',
        },
        quickSync: {
          name: 'Sincronizador Ágil',
          description:
            'Reduce los requisitos de cada entrenamiento para completarlo más rápido.',
        },
      },
    },
  },

  en: {
    workshop: {
      hudButton: 'Workshop (T)',
      openFromMillCta: 'Open Breeze Village Workshop',
      title: 'Breeze Village Workshop',
      subtitle:
        'Two support stations · Gameplay-driven progress with zero real-hour waits',
      close: 'Close',
      completedSessions: 'Completed sessions: {{count}}',
      recoveryCount: 'Recoveries: {{count}}',
      trainingBanner:
        'Nimbo is training at the Workshop and is not in your active party until claimed or withdrawn.',
      combatBlockedNotice:
        'Nimbo is currently training at the Workshop. Claim or withdraw Nimbo before entering combat.',
      openWorkshopCta: 'Open Workshop',
      trainingStation: {
        title: 'Station 1 · Training',
        subtitle:
          'Assign a companion to earn XP through gameplay activities or active play-time (training agents cannot be active).',
        idleHint: 'Station idle. You can assign Nimbo anytime.',
        needNimboHint: 'Awaken Nimbo in Breeze Village Forest first to train here.',
        assignButton: 'Assign Nimbo (+{{xp}} XP)',
        activeBadge: 'Training · Inactive in field',
        readyBadge: 'Training complete',
        progressActivities: 'Gameplay activities: {{done}} / {{total}}',
        progressPlayTime: 'Active play-time: {{done}}s / {{total}}s',
        playLluviaCta: 'Advance with Data Rain',
        claimButton: 'Claim +{{xp}} XP & reactivate',
        withdrawButton: 'Withdraw without loss',
      },
      recoveryStation: {
        title: 'Station 2 · Recovery',
        subtitle:
          'Restore your companion’s integrity and recharge processing tokens with zero penalty.',
        recoverButton: 'Restore integrity & tokens',
        recoveredNotice: 'Nimbo’s integrity and processing tokens have been restored!',
      },
      modulesSection: {
        title: 'Workshop Modules (max 2 equipped)',
        equipped: 'Equipped',
        available: 'Equip',
        locked: 'Requires {{sessions}} completed session',
      },
      modules: {
        signalAmp: {
          name: 'Signal Amplifier',
          description: 'Grants +10 bonus XP when claiming each training session.',
        },
        calmCore: {
          name: 'Calm Core',
          description:
            'Recovery Station also refills processing tokens to full capacity.',
        },
        quickSync: {
          name: 'Quick Sync',
          description: 'Reduces training requirements so sessions complete faster.',
        },
      },
    },
  },

  'pt-BR': {
    workshop: {
      hudButton: 'Workshop (T)',
      openFromMillCta: 'Abrir Workshop de Aldeia Brisa',
      title: 'Workshop de Aldeia Brisa',
      subtitle:
        'Duas estações de suporte · Progresso por jogo sem esperas de horas reais',
      close: 'Fechar',
      completedSessions: 'Sessões concluídas: {{count}}',
      recoveryCount: 'Recuperações: {{count}}',
      trainingBanner:
        'Nimbo está treinando no Workshop e não faz parte da equipe ativa até concluir ou ser retirado.',
      combatBlockedNotice:
        'Nimbo está treinando no Workshop. Resgate ou retire Nimbo antes de entrar em combate.',
      openWorkshopCta: 'Ir ao Workshop',
      trainingStation: {
        title: 'Estação 1 · Treinamento',
        subtitle:
          'Designe um agente para ganhar XP por atividades de jogo ou tempo ativo (agente treinando não pode estar ativo).',
        idleHint: 'Estação livre. Você pode designar Nimbo quando quiser.',
        needNimboHint:
          'Desperte Nimbo na Floresta de Aldeia Brisa primeiro para treinar aqui.',
        assignButton: 'Designar Nimbo (+{{xp}} XP)',
        activeBadge: 'Treinando · Inativo em campo',
        readyBadge: 'Treinamento concluído',
        progressActivities: 'Atividades de jogo: {{done}} / {{total}}',
        progressPlayTime: 'Tempo ativo de jogo: {{done}}s / {{total}}s',
        playLluviaCta: 'Avançar com Chuva de Dados',
        claimButton: 'Resgatar +{{xp}} XP e reativar',
        withdrawButton: 'Retirar sem perda',
      },
      recoveryStation: {
        title: 'Estação 2 · Recuperação',
        subtitle:
          'Restaura a integridade e recarrega os tokens de processamento do companheiro sem penalidades.',
        recoverButton: 'Restaurar integridade e tokens',
        recoveredNotice: 'Nimbo recuperou toda a integridade e energia de processamento!',
      },
      modulesSection: {
        title: 'Módulos do Workshop (máx. 2 equipados)',
        equipped: 'Equipado',
        available: 'Equipar',
        locked: 'Requer {{sessions}} sessão concluída',
      },
      modules: {
        signalAmp: {
          name: 'Amplificador de Sinal',
          description: 'Concede +10 XP bônus ao resgatar cada sessão de treinamento.',
        },
        calmCore: {
          name: 'Núcleo de Calma',
          description: 'A Estação de Recuperação também enche todos os tokens ao máximo.',
        },
        quickSync: {
          name: 'Sincronizador Ágil',
          description: 'Reduz os requisitos de treinamento para concluir mais rápido.',
        },
      },
    },
  },

  ja: {
    workshop: {
      hudButton: 'ワークショップ (T)',
      openFromMillCta: 'ブリーズ村ワークショップを開く',
      title: 'ブリーズ村ワークショップ',
      subtitle: '2つの支援ステーション · 実時間待ちなしのプレイ進行',
      close: '閉じる',
      completedSessions: '完了セッション: {{count}}',
      recoveryCount: '回復回数: {{count}}',
      trainingBanner:
        'ニンボはワークショップで訓練中のため、完了または解除するまでアクティブ編成に入りません。',
      combatBlockedNotice:
        'ニンボはワークショップで訓練中です。戦闘前に報酬を受け取るか訓練を解除してください。',
      openWorkshopCta: 'ワークショップへ',
      trainingStation: {
        title: 'ステーション1 · トレーニング',
        subtitle:
          '仲間を配置してプレイ活動や稼働時間でXPを獲得します（訓練中の仲間はアクティブ不可）。',
        idleHint: 'ステーションは空いています。いつでもニンボを配置できます。',
        needNimboHint: 'ここで訓練するには先に森でニンボを目覚めさせてください。',
        assignButton: 'ニンボを配置 (+{{xp}} XP)',
        activeBadge: '訓練中 · フィールド非同行',
        readyBadge: '訓練完了',
        progressActivities: 'プレイ活動: {{done}} / {{total}}',
        progressPlayTime: 'プレイ稼働時間: {{done}}秒 / {{total}}秒',
        playLluviaCta: 'データレインで進める',
        claimButton: '+{{xp}} XPを受け取り復帰',
        withdrawButton: 'ペナルティなしで解除',
      },
      recoveryStation: {
        title: 'ステーション2 · リカバリー',
        subtitle: '仲間の整合性を全回復し、処理トークンをペナルティなしで再充填します。',
        recoverButton: '整合性とトークンを回復',
        recoveredNotice: 'ニンボの整合性と処理トークンが回復しました！',
      },
      modulesSection: {
        title: 'ワークショップモジュール（最大2つ装備）',
        equipped: '装備中',
        available: '装備する',
        locked: '訓練{{sessions}}回完了で解放',
      },
      modules: {
        signalAmp: {
          name: 'シグナル増幅器',
          description: '訓練完了時の獲得XPを+10増加させます。',
        },
        calmCore: {
          name: 'カームコア',
          description: 'リカバリー時に処理トークンも最大まで回復します。',
        },
        quickSync: {
          name: 'クイックシンク',
          description: '訓練の必要進行量を減らし、より早く完了できます。',
        },
      },
    },
  },

  hi: {
    workshop: {
      hudButton: 'वर्कशॉप (T)',
      openFromMillCta: 'ब्रीज़ गाँव वर्कशॉप खोलें',
      title: 'ब्रीज़ गाँव वर्कशॉप',
      subtitle: 'दो सहायता स्टेशन · वास्तविक घंटों की प्रतीक्षा के बिना खेल-आधारित प्रगति',
      close: 'बंद करें',
      completedSessions: 'पूर्ण सत्र: {{count}}',
      recoveryCount: 'पुनर्प्राप्तियाँ: {{count}}',
      trainingBanner:
        'निंबो वर्कशॉप में प्रशिक्षण ले रहा है और पूर्ण या वापस लेने तक सक्रिय दल में नहीं है।',
      combatBlockedNotice:
        'निंबो अभी वर्कशॉप में प्रशिक्षण ले रहा है। युद्ध से पहले उसे वापस लें या पुरस्कार प्राप्त करें।',
      openWorkshopCta: 'वर्कशॉप खोलें',
      trainingStation: {
        title: 'स्टेशन 1 · प्रशिक्षण',
        subtitle:
          'खेल गतिविधियों या सक्रिय खेल-समय से XP कमाने के लिए साथी नियुक्त करें (प्रशिक्षणरत साथी सक्रिय नहीं हो सकता)।',
        idleHint: 'स्टेशन खाली है। आप कभी भी निंबो को नियुक्त कर सकते हैं।',
        needNimboHint: 'यहाँ प्रशिक्षण के लिए पहले जंगल में निंबो को जगाएँ।',
        assignButton: 'निंबो को नियुक्त करें (+{{xp}} XP)',
        activeBadge: 'प्रशिक्षणरत · क्षेत्र में निष्क्रिय',
        readyBadge: 'प्रशिक्षण पूर्ण',
        progressActivities: 'खेल गतिविधियाँ: {{done}} / {{total}}',
        progressPlayTime: 'सक्रिय खेल-समय: {{done}}से / {{total}}से',
        playLluviaCta: 'डेटा वर्षा से आगे बढ़ाएँ',
        claimButton: '+{{xp}} XP लें और सक्रिय करें',
        withdrawButton: 'बिना हानि वापस लें',
      },
      recoveryStation: {
        title: 'स्टेशन 2 · पुनर्प्राप्ति',
        subtitle: 'बिना किसी दंड के अपने साथी की अखंडता बहाल करें और प्रोसेसिंग टोकन भरें।',
        recoverButton: 'अखंडता और टोकन बहाल करें',
        recoveredNotice: 'निंबो की अखंडता और प्रोसेसिंग ऊर्जा बहाल हो गई!',
      },
      modulesSection: {
        title: 'वर्कशॉप मॉड्यूल (अधिकतम 2 सक्रिय)',
        equipped: 'सक्रिय',
        available: 'लगाएँ',
        locked: '{{sessions}} पूर्ण सत्र आवश्यक',
      },
      modules: {
        signalAmp: {
          name: 'सिग्नल एम्पलीफायर',
          description: 'प्रत्येक प्रशिक्षण सत्र पूरा होने पर +10 अतिरिक्त XP देता है।',
        },
        calmCore: {
          name: 'शांत कोर',
          description: 'पुनर्प्राप्ति स्टेशन सभी प्रोसेसिंग टोकन भी पूर्ण भरता है।',
        },
        quickSync: {
          name: 'त्वरित सिंक',
          description: 'प्रशिक्षण की आवश्यकता कम करता है ताकि सत्र तेजी से पूरा हो।',
        },
      },
    },
  },
};
