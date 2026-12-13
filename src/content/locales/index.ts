import type { LocaleCode, TranslationCatalog, TranslationNode } from '../../core/i18n';
import { E19_LOCALE_ADDITIONS } from './e19Alpha';
import { E20_WORKSHOP_LOCALE_ADDITIONS } from './e20Workshop';
import { E21_PROGRESSION_LOCALE_ADDITIONS } from './e21Progression';
import { E22_PIXEL_TEAMS_LOCALE_ADDITIONS } from './e22PixelTeams';
import { E23_ALL_PRIMARIES_LOCALE_ADDITIONS } from './e23AllPrimaries';
import { E24_TERRITORIES_LOCALE_ADDITIONS } from './e24Territories';
import { E25_CAMPAIGN_LOCALE_ADDITIONS } from './e25Campaign';
import { E28_WORLD_GENERATOR_LOCALE_ADDITIONS } from './e28WorldGenerator';
import { E29_NPC_STUDIO_LOCALE_ADDITIONS } from './e29NpcStudio';
import { E31_AUDIO_LOCALE_ADDITIONS } from './e31Audio';
import { WEATHER_LOCALE_ADDITIONS } from './weatherLocales';
import { TITLE_MENU_LOCALE_ADDITIONS } from './titleMenuLocales';
import { HUD_DEV_LOCALE_ADDITIONS } from './hudDevLocales';
import { SERVER_AUTH_LOCALE_ADDITIONS } from './serverAuthLocales';
import { enCatalog } from './en';
import { esCatalog } from './es';
import { hiCatalog } from './hi';
import { jaCatalog } from './ja';
import { ptBrCatalog } from './pt-BR';

function deepMergeCatalog(
  base: TranslationCatalog,
  addition: TranslationCatalog
): TranslationCatalog {
  const result: Record<string, TranslationNode> = { ...base };
  for (const [key, value] of Object.entries(addition)) {
    const existing = result[key];
    if (existing && typeof existing === 'object' && value && typeof value === 'object') {
      result[key] = deepMergeCatalog(
        existing as TranslationCatalog,
        value as TranslationCatalog
      );
    } else {
      result[key] = value;
    }
  }
  return result;
}

function mergeAll(
  base: TranslationCatalog,
  ...additions: readonly TranslationCatalog[]
): TranslationCatalog {
  return additions.reduce((acc, next) => deepMergeCatalog(acc, next), base);
}

export const LOCALE_CATALOGS: Readonly<Record<LocaleCode, TranslationCatalog>> = {
  es: mergeAll(
    esCatalog,
    E19_LOCALE_ADDITIONS.es,
    E20_WORKSHOP_LOCALE_ADDITIONS.es,
    E21_PROGRESSION_LOCALE_ADDITIONS.es,
    E22_PIXEL_TEAMS_LOCALE_ADDITIONS.es,
    E23_ALL_PRIMARIES_LOCALE_ADDITIONS.es,
    E24_TERRITORIES_LOCALE_ADDITIONS.es,
    E25_CAMPAIGN_LOCALE_ADDITIONS.es,
    E28_WORLD_GENERATOR_LOCALE_ADDITIONS.es,
    E29_NPC_STUDIO_LOCALE_ADDITIONS.es,
    E31_AUDIO_LOCALE_ADDITIONS.es,
    WEATHER_LOCALE_ADDITIONS.es,
    TITLE_MENU_LOCALE_ADDITIONS.es,
    HUD_DEV_LOCALE_ADDITIONS.es,
    SERVER_AUTH_LOCALE_ADDITIONS.es
  ),
  en: mergeAll(
    enCatalog,
    E19_LOCALE_ADDITIONS.en,
    E20_WORKSHOP_LOCALE_ADDITIONS.en,
    E21_PROGRESSION_LOCALE_ADDITIONS.en,
    E22_PIXEL_TEAMS_LOCALE_ADDITIONS.en,
    E23_ALL_PRIMARIES_LOCALE_ADDITIONS.en,
    E24_TERRITORIES_LOCALE_ADDITIONS.en,
    E25_CAMPAIGN_LOCALE_ADDITIONS.en,
    E28_WORLD_GENERATOR_LOCALE_ADDITIONS.en,
    E29_NPC_STUDIO_LOCALE_ADDITIONS.en,
    E31_AUDIO_LOCALE_ADDITIONS.en,
    WEATHER_LOCALE_ADDITIONS.en,
    TITLE_MENU_LOCALE_ADDITIONS.en,
    HUD_DEV_LOCALE_ADDITIONS.en,
    SERVER_AUTH_LOCALE_ADDITIONS.en
  ),
  'pt-BR': mergeAll(
    ptBrCatalog,
    E19_LOCALE_ADDITIONS['pt-BR'],
    E20_WORKSHOP_LOCALE_ADDITIONS['pt-BR'],
    E21_PROGRESSION_LOCALE_ADDITIONS['pt-BR'],
    E22_PIXEL_TEAMS_LOCALE_ADDITIONS['pt-BR'],
    E23_ALL_PRIMARIES_LOCALE_ADDITIONS['pt-BR'],
    E24_TERRITORIES_LOCALE_ADDITIONS['pt-BR'],
    E25_CAMPAIGN_LOCALE_ADDITIONS['pt-BR'],
    E28_WORLD_GENERATOR_LOCALE_ADDITIONS['pt-BR'],
    E29_NPC_STUDIO_LOCALE_ADDITIONS['pt-BR'],
    E31_AUDIO_LOCALE_ADDITIONS['pt-BR'],
    WEATHER_LOCALE_ADDITIONS['pt-BR'],
    TITLE_MENU_LOCALE_ADDITIONS['pt-BR'],
    HUD_DEV_LOCALE_ADDITIONS['pt-BR'],
    SERVER_AUTH_LOCALE_ADDITIONS['pt-BR']
  ),
  ja: mergeAll(
    jaCatalog,
    E19_LOCALE_ADDITIONS.ja,
    E20_WORKSHOP_LOCALE_ADDITIONS.ja,
    E21_PROGRESSION_LOCALE_ADDITIONS.ja,
    E22_PIXEL_TEAMS_LOCALE_ADDITIONS.ja,
    E23_ALL_PRIMARIES_LOCALE_ADDITIONS.ja,
    E24_TERRITORIES_LOCALE_ADDITIONS.ja,
    E25_CAMPAIGN_LOCALE_ADDITIONS.ja,
    E28_WORLD_GENERATOR_LOCALE_ADDITIONS.ja,
    E29_NPC_STUDIO_LOCALE_ADDITIONS.ja,
    E31_AUDIO_LOCALE_ADDITIONS.ja,
    WEATHER_LOCALE_ADDITIONS.ja,
    TITLE_MENU_LOCALE_ADDITIONS.ja,
    HUD_DEV_LOCALE_ADDITIONS.ja,
    SERVER_AUTH_LOCALE_ADDITIONS.ja
  ),
  hi: mergeAll(
    hiCatalog,
    E19_LOCALE_ADDITIONS.hi,
    E20_WORKSHOP_LOCALE_ADDITIONS.hi,
    E21_PROGRESSION_LOCALE_ADDITIONS.hi,
    E22_PIXEL_TEAMS_LOCALE_ADDITIONS.hi,
    E23_ALL_PRIMARIES_LOCALE_ADDITIONS.hi,
    E24_TERRITORIES_LOCALE_ADDITIONS.hi,
    E25_CAMPAIGN_LOCALE_ADDITIONS.hi,
    E28_WORLD_GENERATOR_LOCALE_ADDITIONS.hi,
    E29_NPC_STUDIO_LOCALE_ADDITIONS.hi,
    E31_AUDIO_LOCALE_ADDITIONS.hi,
    WEATHER_LOCALE_ADDITIONS.hi,
    TITLE_MENU_LOCALE_ADDITIONS.hi,
    HUD_DEV_LOCALE_ADDITIONS.hi,
    SERVER_AUTH_LOCALE_ADDITIONS.hi
  ),
};
