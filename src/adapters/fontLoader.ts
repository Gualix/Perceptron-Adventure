import type { LocaleCode } from '../core/i18n';

const loadedFonts = new Set<LocaleCode>();

const DYNAMIC_FONT_URLS: Partial<Record<LocaleCode, string>> = {
  ja: 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap',
  hi: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;700&display=swap',
};

/**
 * Loads script-specific fonts lazily only when ja or hi is selected,
 * keeping cold-boot transfer under the E02 budget (< 2 MB).
 */
export function ensureLocaleFontLoaded(locale: LocaleCode): void {
  if (typeof document === 'undefined' || loadedFonts.has(locale)) {
    return;
  }
  const href = DYNAMIC_FONT_URLS[locale];
  if (!href) {
    return;
  }
  const linkId = `perceptron-font-${locale}`;
  if (document.getElementById(linkId)) {
    loadedFonts.add(locale);
    return;
  }
  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
  loadedFonts.add(locale);
}
