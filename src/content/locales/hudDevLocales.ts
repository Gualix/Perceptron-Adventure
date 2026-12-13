/**
 * Minimalist 3D HUD & Developer Mode Locale Additions
 * across all 5 canonical locales (es, en, pt-BR, ja, hi)
 * with 100% key and interpolation token parity.
 */

import type { LocaleCode, TranslationCatalog } from '../../core/i18n';

export const HUD_DEV_LOCALE_ADDITIONS: Readonly<Record<LocaleCode, TranslationCatalog>> =
  {
    es: {
      developerMode: {
        title: 'Modo Desarrollador',
        desc: 'Muestra telemetría WebGL, cámara libre, ajustes manuales de clima/hora y herramientas de prueba en el mundo 3D.',
        switchLabel: 'Herramientas de prueba y ajuste',
        shortcutHint: 'Atajo rápido en juego: F9 o Alt + Shift + D',
        badge: 'DEV',
        toolbarAria: 'Herramientas de desarrollador y pruebas',
        enabledToast: 'Modo desarrollador activado (F9)',
        disabledToast: 'Modo desarrollador desactivado',
        interiorThemeLabel: 'Tema de interior (vista previa)',
        interiorThemes: {
          home: 'Vivienda',
          laboratory: 'Laboratorio',
          workshop: 'Taller',
          shop: 'Tienda',
          library: 'Biblioteca',
        },
      },
      hud: {
        menuShort: 'Menú',
        saveShort: 'Guardar',
        collapseObjectiveAria: 'Contraer objetivo actual',
        expandObjectiveAria: 'Desplegar objetivo actual',
      },
      worldStudioInterior: {
        sectionTitle: 'Vista previa de interior (Cozy Low Poly)',
        exteriorMode: 'Exterior',
        interiorMode: 'Interior',
        archetypeLabel: 'Arquetipo de edificio',
        seedLabel: 'Semilla de variante',
        randomizeSeed: 'Nueva variante aleatoria',
        lightsHint:
          'Calidad Media/Alta activa luces locales cálidas en chimenea y faroles.',
      },
    },
    en: {
      developerMode: {
        title: 'Developer Mode',
        desc: 'Shows WebGL telemetry, free orbit camera, manual weather/time tuning, and QA stress tools in the 3D world.',
        switchLabel: 'Testing and tuning tools',
        shortcutHint: 'Quick in-game shortcut: F9 or Alt + Shift + D',
        badge: 'DEV',
        toolbarAria: 'Developer and testing toolbar',
        enabledToast: 'Developer mode enabled (F9)',
        disabledToast: 'Developer mode disabled',
        interiorThemeLabel: 'Interior theme (preview)',
        interiorThemes: {
          home: 'Home',
          laboratory: 'Laboratory',
          workshop: 'Workshop',
          shop: 'Shop',
          library: 'Library',
        },
      },
      hud: {
        menuShort: 'Menu',
        saveShort: 'Save',
        collapseObjectiveAria: 'Collapse current objective',
        expandObjectiveAria: 'Expand current objective',
      },
      worldStudioInterior: {
        sectionTitle: 'Interior preview (Cozy Low Poly)',
        exteriorMode: 'Exterior',
        interiorMode: 'Interior',
        archetypeLabel: 'Building archetype',
        seedLabel: 'Variant seed',
        randomizeSeed: 'Randomize variant',
        lightsHint:
          'Medium/High quality enables localized warm fireplace and lantern lights.',
      },
    },
    'pt-BR': {
      developerMode: {
        title: 'Modo Desenvolvedor',
        desc: 'Exibe telemetria WebGL, câmera livre, ajustes manuais de clima/hora e ferramentas de teste no mundo 3D.',
        switchLabel: 'Ferramentas de teste e ajuste',
        shortcutHint: 'Atalho rápido no jogo: F9 ou Alt + Shift + D',
        badge: 'DEV',
        toolbarAria: 'Barra de ferramentas de desenvolvedor e testes',
        enabledToast: 'Modo desenvolvedor ativado (F9)',
        disabledToast: 'Modo desenvolvedor desativado',
        interiorThemeLabel: 'Tema de interior (prévia)',
        interiorThemes: {
          home: 'Moradia',
          laboratory: 'Laboratório',
          workshop: 'Oficina',
          shop: 'Loja',
          library: 'Biblioteca',
        },
      },
      hud: {
        menuShort: 'Menu',
        saveShort: 'Salvar',
        collapseObjectiveAria: 'Recolher objetivo atual',
        expandObjectiveAria: 'Expandir objetivo atual',
      },
      worldStudioInterior: {
        sectionTitle: 'Prévia de interior (Cozy Low Poly)',
        exteriorMode: 'Exterior',
        interiorMode: 'Interior',
        archetypeLabel: 'Arquétipo de edifício',
        seedLabel: 'Semente de variante',
        randomizeSeed: 'Nova variante aleatória',
        lightsHint:
          'Qualidade Média/Alta ativa luzes locais quentes na lareira e lanternas.',
      },
    },
    ja: {
      developerMode: {
        title: '開発者モード',
        desc: '3DワールドでWebGLテレメトリ、自由カメラ、天候・時刻の手動調整、検証ツールを表示します。',
        switchLabel: 'テスト・調整ツール',
        shortcutHint: 'ゲーム内ショートカット：F9 または Alt + Shift + D',
        badge: 'DEV',
        toolbarAria: '開発者・検証ツールバー',
        enabledToast: '開発者モードを有効にしました（F9）',
        disabledToast: '開発者モードを無効にしました',
        interiorThemeLabel: 'インテリアテーマ（プレビュー）',
        interiorThemes: {
          home: '住居',
          laboratory: '研究室',
          workshop: '工房',
          shop: '商店',
          library: '図書館',
        },
      },
      hud: {
        menuShort: 'メニュー',
        saveShort: '保存',
        collapseObjectiveAria: '現在の目標を折りたたむ',
        expandObjectiveAria: '現在の目標を展開する',
      },
      worldStudioInterior: {
        sectionTitle: 'インテリアプレビュー（Cozy Low Poly）',
        exteriorMode: '外観',
        interiorMode: '内装',
        archetypeLabel: '建物アーキタイプ',
        seedLabel: 'バリアントシード',
        randomizeSeed: 'ランダムなバリエーション',
        lightsHint: '中・高品質では暖炉とランタンの局所暖色ライトが有効になります。',
      },
    },
    hi: {
      developerMode: {
        title: 'डेवलपर मोड',
        desc: '3D दुनिया में WebGL टेलीमेट्री, फ्री कैमरा, मौसम/समय का मैनुअल समायोजन और परीक्षण उपकरण दिखाता है।',
        switchLabel: 'परीक्षण और समायोजन उपकरण',
        shortcutHint: 'गेम में त्वरित शॉर्टकट: F9 या Alt + Shift + D',
        badge: 'DEV',
        toolbarAria: 'डेवलपर और परीक्षण टूलबार',
        enabledToast: 'डेवलपर मोड सक्रिय (F9)',
        disabledToast: 'डेवलपर मोड निष्क्रिय',
        interiorThemeLabel: 'आंतरिक थीम (पूर्वावलोकन)',
        interiorThemes: {
          home: 'आवास',
          laboratory: 'प्रयोगशाला',
          workshop: 'कार्यशाला',
          shop: 'दुकान',
          library: 'पुस्तकालय',
        },
      },
      hud: {
        menuShort: 'मेनू',
        saveShort: 'सहेजें',
        collapseObjectiveAria: 'वर्तमान लक्ष्य समेटें',
        expandObjectiveAria: 'वर्तमान लक्ष्य फैलाएँ',
      },
      worldStudioInterior: {
        sectionTitle: 'आंतरिक पूर्वावलोकन (Cozy Low Poly)',
        exteriorMode: 'बाहरी',
        interiorMode: 'आंतरिक',
        archetypeLabel: 'भवन शैली',
        seedLabel: 'वेरिएंट सीड',
        randomizeSeed: 'नया वेरिएंट चुनें',
        lightsHint: 'मध्यम/उच्च गुणवत्ता में चिमनी और लालटेन की स्थानीय गर्म रोशनी सक्रिय होती है।',
      },
    },
  };
