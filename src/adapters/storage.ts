import type { LocaleCode } from '../core/i18n';
import { isSupportedLocale } from '../core/i18n';
import type { AppSettings } from '../core/settings';
import { sanitizeSettings } from '../core/settings';
import {
  createDefaultProtagonistProfile,
  sanitizeCreatorDraft,
  sanitizeProtagonistProfile,
  type CreatorDraft,
  type ProtagonistProfile,
} from '../core/avatar';

const LOCALE_STORAGE_KEY = 'perceptron.e04.locale';
const LEGACY_LOCALE_KEY = 'perceptron.e02.locale';
const SETTINGS_STORAGE_KEY = 'perceptron.e04.settings';
const LEGACY_SETTINGS_KEY = 'perceptron.e02.settings';
const PROFILE_STORAGE_KEY = 'perceptron.e04.protagonist';
const CREATOR_DRAFT_STORAGE_KEY = 'perceptron.e04.creatorDraft';
const INTRO_SEEN_STORAGE_KEY = 'perceptron.e04.introCompleted';

export function loadStoredLocale(): LocaleCode | null {
  try {
    const raw =
      window.localStorage.getItem(LOCALE_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_LOCALE_KEY);
    return isSupportedLocale(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function saveStoredLocale(locale: LocaleCode): void {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage unavailability in restricted browser contexts.
  }
}

export function detectSystemReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function loadStoredSettings(): AppSettings {
  const systemReducedMotion = detectSystemReducedMotion();
  try {
    const raw =
      window.localStorage.getItem(SETTINGS_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (!raw) {
      return sanitizeSettings(null, systemReducedMotion);
    }
    return sanitizeSettings(JSON.parse(raw), systemReducedMotion);
  } catch {
    return sanitizeSettings(null, systemReducedMotion);
  }
}

export function saveStoredSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage unavailability in restricted browser contexts.
  }
}

export function loadStoredProtagonistProfile(): ProtagonistProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      return createDefaultProtagonistProfile();
    }
    return sanitizeProtagonistProfile(JSON.parse(raw));
  } catch {
    return createDefaultProtagonistProfile();
  }
}

export function saveStoredProtagonistProfile(profile: ProtagonistProfile): void {
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage unavailability in restricted browser contexts.
  }
}

export function loadCreatorDraft(): CreatorDraft | null {
  try {
    const raw = window.localStorage.getItem(CREATOR_DRAFT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return sanitizeCreatorDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveCreatorDraft(draft: CreatorDraft): void {
  try {
    window.localStorage.setItem(CREATOR_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage unavailability in restricted browser contexts.
  }
}

export function clearCreatorDraft(): void {
  try {
    window.localStorage.removeItem(CREATOR_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage unavailability in restricted browser contexts.
  }
}

export function loadIntroCompleted(): boolean {
  try {
    return window.localStorage.getItem(INTRO_SEEN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveIntroCompleted(completed: boolean): void {
  try {
    window.localStorage.setItem(INTRO_SEEN_STORAGE_KEY, completed ? 'true' : 'false');
  } catch {
    // Ignore storage unavailability in restricted browser contexts.
  }
}
