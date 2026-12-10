/**
 * Dynamic Procedural Weather, 24h Day/Night Cycle & Ambient Particles
 * Locale Additions across all 5 canonical locales (es, en, pt-BR, ja, hi)
 * with 100% key and interpolation token parity.
 */

import type { LocaleCode, TranslationCatalog } from '../../core/i18n';

export const WEATHER_LOCALE_ADDITIONS: Readonly<Record<LocaleCode, TranslationCatalog>> =
  {
    es: {
      weather: {
        settingsSection: 'Atmósfera y Clima 3D',
        settingsDesc:
          'Configura el ciclo día/noche de 24 horas, la neblina atmosférica, la lluvia ligera y las partículas orgánicas del mundo Low Poly.',
        timeCycleLabel: 'Ciclo día y noche (24 h)',
        timeCycleDesc:
          'Avance continuo del sol y la luna o fija una hora exacta para explorar y editar.',
        timeModes: {
          auto: 'Ciclo 24 h',
          fixed: 'Hora fija',
        },
        hourSliderLabel: 'Hora del día (00:00 – 23:45)',
        presets: {
          dawn: 'Alba',
          noon: 'Mediodía',
          dusk: 'Ocaso',
          night: 'Noche',
        },
        periods: {
          dawn: 'Amanecer',
          day: 'Día',
          dusk: 'Atardecer',
          night: 'Noche',
        },
        weatherModeLabel: 'Clima atmosférico',
        weatherModeDesc:
          'Alterna entre clima dinámico automático o fija cielo despejado, neblina suave o lluvia ligera.',
        modes: {
          auto: 'Automático',
          clear: 'Despejado',
          mist: 'Neblina',
          light_rain: 'Lluvia ligera',
        },
        conditions: {
          clear: 'Despejado',
          mist: 'Neblina',
          light_rain: 'Lluvia ligera',
        },
        particlesLabel: 'Luciérnagas del bosque y polvo en plazas',
        particlesHint:
          'Partículas flotantes sutiles: luciérnagas doradas al anochecer y motas de polvo iluminadas por el sol en las plazas.',
        hudButtonAria: 'Abrir controles de hora y clima 3D',
        hudTitle: 'Clima y Hora 3D',
      },
    },
    en: {
      weather: {
        settingsSection: '3D Atmosphere & Weather',
        settingsDesc:
          'Configure the 24-hour day/night cycle, atmospheric fog, light rain, and organic ambient particles across the Low Poly world.',
        timeCycleLabel: 'Day & night cycle (24h)',
        timeCycleDesc:
          'Continuous sun and moon progression or pin a fixed hour while exploring and editing.',
        timeModes: {
          auto: '24h Cycle',
          fixed: 'Fixed hour',
        },
        hourSliderLabel: 'Time of day (00:00 – 23:45)',
        presets: {
          dawn: 'Dawn',
          noon: 'Noon',
          dusk: 'Dusk',
          night: 'Night',
        },
        periods: {
          dawn: 'Dawn',
          day: 'Daytime',
          dusk: 'Dusk',
          night: 'Night',
        },
        weatherModeLabel: 'Atmospheric weather',
        weatherModeDesc:
          'Switch between automatic dynamic transitions or lock clear skies, soft mist, or light rain.',
        modes: {
          auto: 'Auto',
          clear: 'Clear',
          mist: 'Mist',
          light_rain: 'Light rain',
        },
        conditions: {
          clear: 'Clear',
          mist: 'Mist',
          light_rain: 'Light rain',
        },
        particlesLabel: 'Forest fireflies & plaza dust motes',
        particlesHint:
          'Subtle floating particles: warm fireflies drifting at dusk/night and sunlit dust suspended over plazas.',
        hudButtonAria: 'Open 3D time and weather controls',
        hudTitle: '3D Time & Weather',
      },
    },
    'pt-BR': {
      weather: {
        settingsSection: 'Atmosfera e Clima 3D',
        settingsDesc:
          'Configure o ciclo dia/noite de 24 horas, neblina atmosférica, chuva leve e partículas orgânicas no mundo Low Poly.',
        timeCycleLabel: 'Ciclo dia e noite (24 h)',
        timeCycleDesc:
          'Avanço contínuo do sol e da lua ou fixe uma hora exata para explorar e editar.',
        timeModes: {
          auto: 'Ciclo 24 h',
          fixed: 'Hora fixa',
        },
        hourSliderLabel: 'Hora do dia (00:00 – 23:45)',
        presets: {
          dawn: 'Alba',
          noon: 'Meio-dia',
          dusk: 'Crepúsculo',
          night: 'Noite',
        },
        periods: {
          dawn: 'Amanhecer',
          day: 'Dia',
          dusk: 'Entardecer',
          night: 'Noite',
        },
        weatherModeLabel: 'Clima atmosférico',
        weatherModeDesc:
          'Alterne entre transições dinâmicas automáticas ou fixe céu limpo, neblina suave ou chuva leve.',
        modes: {
          auto: 'Automático',
          clear: 'Céu limpo',
          mist: 'Neblina',
          light_rain: 'Chuva leve',
        },
        conditions: {
          clear: 'Céu limpo',
          mist: 'Neblina',
          light_rain: 'Chuva leve',
        },
        particlesLabel: 'Vaga-lumes da floresta e poeira nas praças',
        particlesHint:
          'Partículas sutis flutuantes: vaga-lumes dourados ao anoitecer e poeira iluminada pelo sol nas praças.',
        hudButtonAria: 'Abrir controles de hora e clima 3D',
        hudTitle: 'Clima e Hora 3D',
      },
    },
    ja: {
      weather: {
        settingsSection: '3D大気・天候システム',
        settingsDesc:
          '24時間の昼夜サイクル、大気フォグ、小雨、ローポリ世界の自然な浮遊パーティクルを設定します。',
        timeCycleLabel: '昼夜サイクル（24時間）',
        timeCycleDesc: '太陽と月の連続変化、または探索・編集用の固定時刻を選択できます。',
        timeModes: {
          auto: '24時間循環',
          fixed: '時刻を固定',
        },
        hourSliderLabel: '時刻（00:00 – 23:45）',
        presets: {
          dawn: '夜明け',
          noon: '正午',
          dusk: '夕暮れ',
          night: '夜',
        },
        periods: {
          dawn: '明け方',
          day: '日中',
          dusk: '夕刻',
          night: '夜間',
        },
        weatherModeLabel: '天候モード',
        weatherModeDesc:
          '自動の天候変化、または快晴・薄霧・小雨への手動固定を切り替えます。',
        modes: {
          auto: '自動',
          clear: '快晴',
          mist: '薄霧',
          light_rain: '小雨',
        },
        conditions: {
          clear: '快晴',
          mist: '薄霧',
          light_rain: '小雨',
        },
        particlesLabel: '森のホタルと広場の浮遊塵',
        particlesHint:
          '夕暮れ・夜に漂う森のホタルと、日中の広場に浮かぶ柔らかな光塵を表示します。',
        hudButtonAria: '3D時刻・天候コントロールを開く',
        hudTitle: '3D時刻と天候',
      },
    },
    hi: {
      weather: {
        settingsSection: '3D वातावरण और मौसम',
        settingsDesc:
          '24-घंटे का दिन/रात चक्र, वातावरणीय कोहरा, हल्की बारिश और लो-पॉली संसार के स्वाभाविक तैरते कण सेट करें।',
        timeCycleLabel: 'दिन और रात चक्र (24 घंटे)',
        timeCycleDesc:
          'सूर्य और चंद्रमा की निरंतर गति चुनें या खोज व संपादन के लिए एक निश्चित समय तय करें।',
        timeModes: {
          auto: '24 घंटे चक्र',
          fixed: 'निश्चित समय',
        },
        hourSliderLabel: 'दिन का समय (00:00 – 23:45)',
        presets: {
          dawn: 'भोर',
          noon: 'दोपहर',
          dusk: 'संध्या',
          night: 'रात',
        },
        periods: {
          dawn: 'प्रभात',
          day: 'दिन',
          dusk: 'गोधूलि',
          night: 'रात्रि',
        },
        weatherModeLabel: 'वातावरणीय मौसम',
        weatherModeDesc:
          'स्वचालित गतिशील मौसम चुनें या साफ आसमान, हल्की धुंध या हल्की बारिश लॉक करें।',
        modes: {
          auto: 'स्वचालित',
          clear: 'साफ',
          mist: 'धुंध',
          light_rain: 'हल्की बारिश',
        },
        conditions: {
          clear: 'साफ',
          mist: 'धुंध',
          light_rain: 'हल्की बारिश',
        },
        particlesLabel: 'जंगल के जुगनू और चौकों की धूल',
        particlesHint:
          'सूक्ष्म तैरते कण: शाम/रात में जंगल के सुनहरे जुगनू और धूप में चौकों पर तैरती कोमल धूल।',
        hudButtonAria: '3D समय और मौसम नियंत्रण खोलें',
        hudTitle: '3D समय और मौसम',
      },
    },
  };
