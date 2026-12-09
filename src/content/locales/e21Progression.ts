/**
 * E21 Progression Locale Additions — 3 Canonical Forms (Núcleo / Especialista / Maestro),
 * Certifications (10->11 & 20->21), Pending XP, and 3/4/5 Function Loadout across all 5 locales.
 */

import type { LocaleCode, TranslationCatalog } from '../../core/i18n';

export const E21_PROGRESSION_LOCALE_ADDITIONS: Readonly<
  Record<LocaleCode, TranslationCatalog>
> = {
  es: {
    progression: {
      forms: {
        nucleo: 'Núcleo',
        especialista: 'Especialista',
        maestro: 'Maestro',
      },
      levelCapBadge: 'Nivel {{level}} / 30',
      pendingXpBadge: 'XP pendiente acumulada: +{{xp}} XP (sin pérdida)',
      certificationReadyTitle: 'Certificación disponible · Evolución a {{form}}',
      certificationReadyBody:
        'Nimbo alcanzó el techo de su forma actual. Aprueba la certificación para evolucionar a {{form}}, liberar toda la XP pendiente y desbloquear {{slots}} ranuras de funciones.',
      approveCertButton: 'Aprobar certificación y evolucionar',
      loadoutHeader: 'Funciones equipadas ({{equipped}} / {{max}} · {{form}})',
      equippedTag: 'Equipada',
      equipAction: 'Equipar',
      lockedRequirement: 'Requiere Nv. {{level}} · {{form}}',
      nimboFunctions: {
        ecoResonante: {
          name: 'Eco Resonante',
          description: 'Onda de señal media que devuelve +1 token de procesamiento.',
        },
        cascadaDatos: {
          name: 'Cascada de Datos',
          description: 'Descarga de Especialista de alto impacto que recarga +1 token.',
        },
        horizonteCristal: {
          name: 'Horizonte de Cristal',
          description: 'Técnica Maestra: gran daño, +30 integridad y escudo del 50 %.',
        },
      },
    },
  },

  en: {
    progression: {
      forms: {
        nucleo: 'Core',
        especialista: 'Specialist',
        maestro: 'Master',
      },
      levelCapBadge: 'Level {{level}} / 30',
      pendingXpBadge: 'Pending XP banked: +{{xp}} XP (zero loss)',
      certificationReadyTitle: 'Certification Ready · Evolve to {{form}}',
      certificationReadyBody:
        'Nimbo reached its current form cap. Approve certification to evolve into {{form}}, release all banked pending XP, and unlock {{slots}} function slots.',
      approveCertButton: 'Approve Certification & Evolve',
      loadoutHeader: 'Equipped Functions ({{equipped}} / {{max}} · {{form}})',
      equippedTag: 'Equipped',
      equipAction: 'Equip',
      lockedRequirement: 'Requires Lv. {{level}} · {{form}}',
      nimboFunctions: {
        ecoResonante: {
          name: 'Resonant Echo',
          description: 'Mid-impact signal wave that refunds +1 processing token.',
        },
        cascadaDatos: {
          name: 'Data Cascade',
          description: 'High-impact Specialist discharge that restores +1 token.',
        },
        horizonteCristal: {
          name: 'Crystal Horizon',
          description: 'Master technique: heavy damage, +30 integrity, and 50% shield.',
        },
      },
    },
  },

  'pt-BR': {
    progression: {
      forms: {
        nucleo: 'Núcleo',
        especialista: 'Especialista',
        maestro: 'Mestre',
      },
      levelCapBadge: 'Nível {{level}} / 30',
      pendingXpBadge: 'XP pendente acumulada: +{{xp}} XP (sem perda)',
      certificationReadyTitle: 'Certificação disponível · Evoluir para {{form}}',
      certificationReadyBody:
        'Nimbo atingiu o limite da forma atual. Aprove a certificação para evoluir para {{form}}, liberar toda a XP pendente e desbloquear {{slots}} espaços de funções.',
      approveCertButton: 'Aprovar certificação e evoluir',
      loadoutHeader: 'Funções equipadas ({{equipped}} / {{max}} · {{form}})',
      equippedTag: 'Equipada',
      equipAction: 'Equipar',
      lockedRequirement: 'Requer Nv. {{level}} · {{form}}',
      nimboFunctions: {
        ecoResonante: {
          name: 'Eco Ressonante',
          description: 'Onda de sinal médio que devolve +1 token de processamento.',
        },
        cascadaDatos: {
          name: 'Cascata de Dados',
          description: 'Descarga de Especialista de alto impacto que recarrega +1 token.',
        },
        horizonteCristal: {
          name: 'Horizonte de Cristal',
          description: 'Técnica Mestra: alto dano, +30 integridade e escudo de 50%.',
        },
      },
    },
  },

  ja: {
    progression: {
      forms: {
        nucleo: 'コア',
        especialista: 'スペシャリスト',
        maestro: 'マスター',
      },
      levelCapBadge: 'レベル {{level}} / 30',
      pendingXpBadge: '保留XP蓄積中: +{{xp}} XP（損失なし）',
      certificationReadyTitle: '認定試験可能 · {{form}}へ進化',
      certificationReadyBody:
        'ニンボは現在形態の上限に達しました。認定を承認して{{form}}へ進化し、保留XPをすべて反映して機能枠を{{slots}}へ拡張しましょう。',
      approveCertButton: '認定を承認して進化する',
      loadoutHeader: '装備中の機能 ({{equipped}} / {{max}} · {{form}})',
      equippedTag: '装備中',
      equipAction: '装備する',
      lockedRequirement: '必要 Lv.{{level}} · {{form}}',
      nimboFunctions: {
        ecoResonante: {
          name: 'レゾナントエコー',
          description: '中威力の信号波で攻撃し、処理トークンを+1回収します。',
        },
        cascadaDatos: {
          name: 'データカスケード',
          description: 'スペシャリスト専用の高威力放電。処理トークンを+1回復。',
        },
        horizonteCristal: {
          name: 'クリスタルホライズン',
          description: 'マスター奥義：大ダメージ＋整合性30回復＋50%シールド。',
        },
      },
    },
  },

  hi: {
    progression: {
      forms: {
        nucleo: 'कोर',
        especialista: 'विशेषज्ञ',
        maestro: 'आचार्य',
      },
      levelCapBadge: 'स्तर {{level}} / 30',
      pendingXpBadge: 'संचित लंबित XP: +{{xp}} XP (बिना हानि)',
      certificationReadyTitle: 'प्रमाणन उपलब्ध · {{form}} में विकास',
      certificationReadyBody:
        'निंबो अपने वर्तमान रूप की सीमा पर पहुँच गया है। {{form}} में विकसित होने, समस्त लंबित XP लागू करने और {{slots}} कार्य स्लॉट खोलने के लिए प्रमाणन स्वीकृत करें।',
      approveCertButton: 'प्रमाणन स्वीकृत करें और विकसित हों',
      loadoutHeader: 'सुसज्जित कार्य ({{equipped}} / {{max}} · {{form}})',
      equippedTag: 'सुसज्जित',
      equipAction: 'लगाएँ',
      lockedRequirement: 'आवश्यक स्तर {{level}} · {{form}}',
      nimboFunctions: {
        ecoResonante: {
          name: 'अनुनाद इको',
          description: 'मध्यम सिग्नल तरंग जो +1 प्रोसेसिंग टोकन वापस देती है।',
        },
        cascadaDatos: {
          name: 'डेटा प्रवाह',
          description: 'विशेषज्ञ का उच्च-प्रभाव प्रहार जो +1 टोकन पुनः भरता है।',
        },
        horizonteCristal: {
          name: 'क्रिस्टल क्षितिज',
          description: 'आचार्य तकनीक: भारी क्षति, +30 अखंडता और 50% कवच।',
        },
      },
    },
  },
};
