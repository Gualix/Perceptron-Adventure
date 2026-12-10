/**
 * E31 Procedural Spatial Audio Locale Additions & Overrides across all 5 canonical locales
 * (es, en, pt-BR, ja, hi) with 100% key parity.
 */

import type { LocaleCode, TranslationCatalog } from '../../core/i18n';

export const E31_AUDIO_LOCALE_ADDITIONS: Readonly<
  Record<LocaleCode, TranslationCatalog>
> = {
  es: {
    settings: {
      audioSection: 'Audio procedural espacial',
      audioPendingNote:
        'Motor Web Audio 100 % procedural: responde por proximidad al portal abandonado del puente, la atmósfera mágica del bosque y los cruces de portal.',
      musicVolume: 'Atmósfera y música',
      audioMutedLabel: 'Silenciar todo el sonido',
      audioMutedDesc: 'Desactiva la salida de audio sin perder tus niveles guardados.',
    },
    audio: {
      soundOn: 'Sonido',
      soundMuted: 'Silencio',
      muteAria: 'Silenciar el audio del mundo 3D',
      unmuteAria: 'Activar el audio del mundo 3D',
    },
  },
  en: {
    settings: {
      audioSection: 'Spatial Procedural Audio',
      audioPendingNote:
        '100% procedural Web Audio engine: responds by proximity to the abandoned bridge portal, the magical forest atmosphere, and portal transitions.',
      musicVolume: 'Ambience & Music',
      audioMutedLabel: 'Mute all sound',
      audioMutedDesc: 'Silences audio output without resetting your saved volume levels.',
    },
    audio: {
      soundOn: 'Sound',
      soundMuted: 'Muted',
      muteAria: 'Mute 3D world audio',
      unmuteAria: 'Unmute 3D world audio',
    },
  },
  'pt-BR': {
    settings: {
      audioSection: 'Áudio procedural espacial',
      audioPendingNote:
        'Motor Web Audio 100% procedural: responde por proximidade ao portal abandonado da ponte, à atmosfera mágica da floresta e às travessias de portal.',
      musicVolume: 'Atmosfera e música',
      audioMutedLabel: 'Silenciar todo o som',
      audioMutedDesc: 'Silencia a saída de áudio sem perder seus níveis salvos.',
    },
    audio: {
      soundOn: 'Som',
      soundMuted: 'Mudo',
      muteAria: 'Silenciar áudio do mundo 3D',
      unmuteAria: 'Ativar áudio do mundo 3D',
    },
  },
  ja: {
    settings: {
      audioSection: '空間プロシージャル音声',
      audioPendingNote:
        '100%プロシージャルWeb Audioエンジン：橋の朽ちたポータル、神秘的な森の気配、ポータル移動に距離と定位で反応します。',
      musicVolume: '環境音・音楽',
      audioMutedLabel: 'すべての音声をミュート',
      audioMutedDesc: '保存した音量バランスを保ったまま出力を消音します。',
    },
    audio: {
      soundOn: '音声オン',
      soundMuted: '消音中',
      muteAria: '3Dワールドの音声をミュート',
      unmuteAria: '3Dワールドの音声をオンにする',
    },
  },
  hi: {
    settings: {
      audioSection: 'स्थानिक प्रोसीजरल ऑडियो',
      audioPendingNote:
        '100% प्रोसीजरल Web Audio इंजन: पुल के परित्यक्त पोर्टल, जादुई वन के वातावरण और पोर्टल पार करने पर दूरी के अनुसार प्रतिक्रिया करता है।',
      musicVolume: 'वातावरण और संगीत',
      audioMutedLabel: 'सभी ध्वनि म्यूट करें',
      audioMutedDesc: 'आपके सहेजे गए वॉल्यूम स्तरों को बदले बिना ध्वनि बंद करता है।',
    },
    audio: {
      soundOn: 'ध्वनि',
      soundMuted: 'म्यूट',
      muteAria: '3D विश्व का ऑडियो म्यूट करें',
      unmuteAria: '3D विश्व का ऑडियो चालू करें',
    },
  },
};
