export type LocaleCode = 'es' | 'en' | 'pt-BR' | 'ja' | 'hi';

export interface LocaleDescriptor {
  readonly code: LocaleCode;
  readonly shortCode: string;
  readonly nativeName: string;
  readonly bcp47: string;
  readonly requiresDynamicFont: boolean;
}

export const SUPPORTED_LOCALES: readonly LocaleDescriptor[] = [
  {
    code: 'es',
    shortCode: 'ES',
    nativeName: 'Español',
    bcp47: 'es',
    requiresDynamicFont: false,
  },
  {
    code: 'en',
    shortCode: 'EN',
    nativeName: 'English',
    bcp47: 'en',
    requiresDynamicFont: false,
  },
  {
    code: 'pt-BR',
    shortCode: 'PT-BR',
    nativeName: 'Português (BR)',
    bcp47: 'pt-BR',
    requiresDynamicFont: false,
  },
  {
    code: 'ja',
    shortCode: 'JA',
    nativeName: '日本語',
    bcp47: 'ja',
    requiresDynamicFont: true,
  },
  {
    code: 'hi',
    shortCode: 'HI',
    nativeName: 'हिन्दी',
    bcp47: 'hi',
    requiresDynamicFont: true,
  },
] as const;

export const DEFAULT_LOCALE: LocaleCode = 'es';
export const FALLBACK_LOCALE: LocaleCode = 'en';

export type TranslationNode = string | { readonly [key: string]: TranslationNode };
export type TranslationCatalog = { readonly [key: string]: TranslationNode };

export function isSupportedLocale(value: unknown): value is LocaleCode {
  return (
    value === 'es' ||
    value === 'en' ||
    value === 'pt-BR' ||
    value === 'ja' ||
    value === 'hi'
  );
}

export function resolveLocale(candidate: unknown): LocaleCode {
  if (isSupportedLocale(candidate)) {
    return candidate;
  }
  if (typeof candidate === 'string') {
    const lower = candidate.toLowerCase();
    if (lower.startsWith('es')) return 'es';
    if (lower.startsWith('pt')) return 'pt-BR';
    if (lower.startsWith('ja')) return 'ja';
    if (lower.startsWith('hi')) return 'hi';
    if (lower.startsWith('en')) return 'en';
  }
  return DEFAULT_LOCALE;
}

function getNestedValue(catalog: TranslationCatalog, key: string): string | null {
  const segments = key.split('.');
  let current: TranslationNode | undefined = catalog;
  for (const segment of segments) {
    if (!current || typeof current === 'string') {
      return null;
    }
    current = current[segment];
  }
  return typeof current === 'string' ? current : null;
}

export function interpolateTemplate(
  template: string,
  params?: Readonly<Record<string, string | number>>
): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{\{(\w+)\}\}/g, (match, token: string) => {
    const replacement = params[token];
    return replacement !== undefined ? String(replacement) : match;
  });
}

export const LITERAL_TEXT_PREFIX = 'literal:';

export function translateKey(
  catalogs: Readonly<Record<LocaleCode, TranslationCatalog>>,
  locale: LocaleCode,
  key: string,
  params?: Readonly<Record<string, string | number>>
): string {
  if (key.startsWith(LITERAL_TEXT_PREFIX)) {
    return interpolateTemplate(key.slice(LITERAL_TEXT_PREFIX.length), params);
  }

  const localized =
    getNestedValue(catalogs[locale], key) ??
    getNestedValue(catalogs[FALLBACK_LOCALE], key) ??
    getNestedValue(catalogs[DEFAULT_LOCALE], key);

  if (localized === null) {
    return key;
  }
  return interpolateTemplate(localized, params);
}

export function flattenCatalogKeys(catalog: TranslationCatalog, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [entryKey, value] of Object.entries(catalog)) {
    const fullKey = prefix ? `${prefix}.${entryKey}` : entryKey;
    if (typeof value === 'string') {
      keys.push(fullKey);
    } else {
      keys.push(...flattenCatalogKeys(value, fullKey));
    }
  }
  return keys.sort();
}

export function extractTemplateTokens(text: string): string[] {
  const matches = text.match(/\{\{(\w+)\}\}/g) ?? [];
  return [...new Set(matches)].sort();
}
