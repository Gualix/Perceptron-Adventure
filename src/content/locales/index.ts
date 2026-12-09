import type { LocaleCode, TranslationCatalog, TranslationNode } from '../../core/i18n';
import { E19_LOCALE_ADDITIONS } from './e19Alpha';
import { E20_WORKSHOP_LOCALE_ADDITIONS } from './e20Workshop';
import { E21_PROGRESSION_LOCALE_ADDITIONS } from './e21Progression';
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

export const LOCALE_CATALOGS: Readonly<Record<LocaleCode, TranslationCatalog>> = {
  es: deepMergeCatalog(
    deepMergeCatalog(
      deepMergeCatalog(esCatalog, E19_LOCALE_ADDITIONS.es),
      E20_WORKSHOP_LOCALE_ADDITIONS.es
    ),
    E21_PROGRESSION_LOCALE_ADDITIONS.es
  ),
  en: deepMergeCatalog(
    deepMergeCatalog(
      deepMergeCatalog(enCatalog, E19_LOCALE_ADDITIONS.en),
      E20_WORKSHOP_LOCALE_ADDITIONS.en
    ),
    E21_PROGRESSION_LOCALE_ADDITIONS.en
  ),
  'pt-BR': deepMergeCatalog(
    deepMergeCatalog(
      deepMergeCatalog(ptBrCatalog, E19_LOCALE_ADDITIONS['pt-BR']),
      E20_WORKSHOP_LOCALE_ADDITIONS['pt-BR']
    ),
    E21_PROGRESSION_LOCALE_ADDITIONS['pt-BR']
  ),
  ja: deepMergeCatalog(
    deepMergeCatalog(
      deepMergeCatalog(jaCatalog, E19_LOCALE_ADDITIONS.ja),
      E20_WORKSHOP_LOCALE_ADDITIONS.ja
    ),
    E21_PROGRESSION_LOCALE_ADDITIONS.ja
  ),
  hi: deepMergeCatalog(
    deepMergeCatalog(
      deepMergeCatalog(hiCatalog, E19_LOCALE_ADDITIONS.hi),
      E20_WORKSHOP_LOCALE_ADDITIONS.hi
    ),
    E21_PROGRESSION_LOCALE_ADDITIONS.hi
  ),
};
