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
      audioSection: 'Audio procedural adaptativo y espacial',
      audioPendingNote:
        'Motor Web Audio 100 % procedural: combina viento alpino y música orquestal suave adaptable en menús, además de audio espacial en las islas 3D.',
      musicVolume: 'Atmósfera y música',
      audioMutedLabel: 'Silenciar todo el sonido',
      audioMutedDesc: 'Desactiva la salida de audio sin perder tus niveles guardados.',
    },
    audio: {
      soundOn: 'Sonido',
      soundMuted: 'Silencio',
      muteAria: 'Silenciar el audio del mundo 3D',
      unmuteAria: 'Activar el audio del mundo 3D',
      menuMuteAria: 'Silenciar el sonido y la música del menú',
      menuUnmuteAria: 'Activar el sonido y la música del menú',
    },
  },
  en: {
    settings: {
      audioSection: 'Adaptive & Spatial Procedural Audio',
      audioPendingNote:
        '100% procedural Web Audio engine: blends alpine wind and adaptive soft orchestral music across menus, plus spatial proximity audio in 3D islands.',
      musicVolume: 'Ambience & Music',
      audioMutedLabel: 'Mute all sound',
      audioMutedDesc: 'Silences audio output without resetting your saved volume levels.',
    },
    audio: {
      soundOn: 'Sound',
      soundMuted: 'Muted',
      muteAria: 'Mute 3D world audio',
      unmuteAria: 'Unmute 3D world audio',
      menuMuteAria: 'Mute menu music and wind ambience',
      menuUnmuteAria: 'Enable menu music and wind ambience',
    },
  },
  'pt-BR': {
    settings: {
      audioSection: 'Áudio procedural adaptativo e espacial',
      audioPendingNote:
        'Motor Web Audio 100% procedural: combina vento alpino e música orquestral suave adaptativa nos menus, além de áudio espacial nas ilhas 3D.',
      musicVolume: 'Atmosfera e música',
      audioMutedLabel: 'Silenciar todo o som',
      audioMutedDesc: 'Silencia a saída de áudio sem perder seus níveis salvos.',
    },
    audio: {
      soundOn: 'Som',
      soundMuted: 'Mudo',
      muteAria: 'Silenciar áudio do mundo 3D',
      unmuteAria: 'Ativar áudio do mundo 3D',
      menuMuteAria: 'Silenciar música e vento do menu',
      menuUnmuteAria: 'Ativar música e vento do menu',
    },
  },
  ja: {
    settings: {
      audioSection: '適応型・空間プロシージャル音声',
      audioPendingNote:
        '100%プロシージャルWeb Audioエンジン：メニューでは風の環境音と画面に応じたオーケストラ調シンセ音楽、3D島では空間オーディオを再生します。',
      musicVolume: '環境音・音楽',
      audioMutedLabel: 'すべての音声をミュート',
      audioMutedDesc: '保存した音量バランスを保ったまま出力を消音します。',
    },
    audio: {
      soundOn: '音声オン',
      soundMuted: '消音中',
      muteAria: '3Dワールドの音声をミュート',
      unmuteAria: '3Dワールドの音声をオンにする',
      menuMuteAria: 'メニューの音楽と風音をミュート',
      menuUnmuteAria: 'メニューの音楽と風音をオンにする',
    },
  },
  hi: {
    settings: {
      audioSection: 'अनुकूली और स्थानिक प्रोसीजरल ऑडियो',
      audioPendingNote:
        '100% प्रोसीजरल Web Audio इंजन: मेनू में पहाड़ी हवा और स्क्रीन के अनुसार सौम्य ऑर्केस्ट्रा संगीत, तथा 3D द्वीपों में स्थानिक ऑडियो चलाता है।',
      musicVolume: 'वातावरण और संगीत',
      audioMutedLabel: 'सभी ध्वनि म्यूट करें',
      audioMutedDesc: 'आपके सहेजे गए वॉल्यूम स्तरों को बदले बिना ध्वनि बंद करता है।',
    },
    audio: {
      soundOn: 'ध्वनि',
      soundMuted: 'म्यूट',
      muteAria: '3D विश्व का ऑडियो म्यूट करें',
      unmuteAria: '3D विश्व का ऑडियो चालू करें',
      menuMuteAria: 'मेनू का संगीत और हवा ध्वनि म्यूट करें',
      menuUnmuteAria: 'मेनू का संगीत और हवा ध्वनि चालू करें',
    },
  },
};
