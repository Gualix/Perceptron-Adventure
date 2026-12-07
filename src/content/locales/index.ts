import type { LocaleCode, TranslationCatalog } from '../../core/i18n';
import { esCatalog } from './es';
import { enCatalog } from './en';
import { ptBrCatalog } from './pt-BR';
import { jaCatalog } from './ja';
import { hiCatalog } from './hi';

export const LOCALE_CATALOGS: Readonly<Record<LocaleCode, TranslationCatalog>> = {
  es: esCatalog,
  en: enCatalog,
  'pt-BR': ptBrCatalog,
  ja: jaCatalog,
  hi: hiCatalog,
};
