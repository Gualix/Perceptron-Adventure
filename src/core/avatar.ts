import {
  ACCESSORY_OPTIONS,
  BACK_GEAR_OPTIONS,
  CANONICAL_MITO_APPEARANCE,
  EYE_COLOR_OPTIONS,
  EYEBROW_STYLE_OPTIONS,
  FACIAL_FEATURE_OPTIONS,
  FOOTWEAR_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIRSTYLE_OPTIONS,
  MATERIAL_FINISH_OPTIONS,
  OUTFIT_OPTIONS,
  PANTS_COLOR_OPTIONS,
  SKIN_TONE_OPTIONS,
  type AccessoryId,
  type AvatarAppearance,
  type BackGearId,
  type EyebrowStyleId,
  type EyeColorId,
  type FacialFeatureId,
  type FootwearId,
  type HairColorId,
  type HairstyleId,
  type MaterialFinishId,
  type OutfitId,
  type PantsColorId,
  type SkinToneId,
} from '../content/avatarCatalog';
import { DEFAULT_PROTAGONIST } from '../content/prototypeData';

export const AVATAR_SCHEMA_VERSION = 1;
export const NAME_MIN_GRAPHEMES = 2;
export const NAME_MAX_GRAPHEMES = 20;

export type PreviewAngle = 'front' | 'threeQuarter' | 'back';
export type PreviewZoom = 1 | 1.25 | 1.5;
export type PreviewAnimationPose = 'idle' | 'walk' | 'run';

export type NameValidationErrorCode =
  'empty' | 'too-short' | 'too-long' | 'forbidden-characters' | 'personal-info';

export interface NameValidationResult {
  readonly isValid: boolean;
  readonly normalized: string;
  readonly graphemeCount: number;
  readonly errorCode: NameValidationErrorCode | null;
}

export interface ProtagonistProfile {
  readonly schemaVersion: number;
  readonly name: string;
  readonly appearance: AvatarAppearance;
  readonly isConfirmed: boolean;
  readonly updatedAt: string | null;
}

export function countGraphemes(input: string): number {
  if (!input) {
    return 0;
  }
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    let count = 0;
    for (const _ of segmenter.segment(input)) {
      count += 1;
    }
    return count;
  }
  return Array.from(input).length;
}

function hasControlCharacters(input: string): boolean {
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

const HTML_OR_SCRIPT_REGEX = /[<>`\\{}[\]]/;
const EMAIL_OR_URL_REGEX = /(@|\bhttps?:\/\/|\bwww\.)/i;

export function validateProtagonistName(raw: string): NameValidationResult {
  const normalized = raw.trim().replace(/\s+/g, ' ');
  const graphemeCount = countGraphemes(normalized);

  if (graphemeCount === 0) {
    return {
      isValid: false,
      normalized,
      graphemeCount: 0,
      errorCode: 'empty',
    };
  }

  if (hasControlCharacters(raw) || HTML_OR_SCRIPT_REGEX.test(normalized)) {
    return {
      isValid: false,
      normalized,
      graphemeCount,
      errorCode: 'forbidden-characters',
    };
  }

  if (EMAIL_OR_URL_REGEX.test(normalized)) {
    return {
      isValid: false,
      normalized,
      graphemeCount,
      errorCode: 'personal-info',
    };
  }

  if (graphemeCount < NAME_MIN_GRAPHEMES) {
    return {
      isValid: false,
      normalized,
      graphemeCount,
      errorCode: 'too-short',
    };
  }

  if (graphemeCount > NAME_MAX_GRAPHEMES) {
    return {
      isValid: false,
      normalized,
      graphemeCount,
      errorCode: 'too-long',
    };
  }

  return {
    isValid: true,
    normalized,
    graphemeCount,
    errorCode: null,
  };
}

function pickValidId<TId extends string>(
  value: unknown,
  options: readonly { readonly id: TId }[],
  fallback: TId
): TId {
  if (typeof value === 'string') {
    for (const opt of options) {
      if (opt.id === value) {
        return opt.id;
      }
    }
  }
  return fallback;
}

export function sanitizeAppearance(raw: unknown): AvatarAppearance {
  if (!raw || typeof raw !== 'object') {
    return { ...CANONICAL_MITO_APPEARANCE };
  }
  const r = raw as Record<string, unknown>;
  return {
    hairstyle: pickValidId<HairstyleId>(
      r.hairstyle,
      HAIRSTYLE_OPTIONS,
      CANONICAL_MITO_APPEARANCE.hairstyle
    ),
    hairColor: pickValidId<HairColorId>(
      r.hairColor,
      HAIR_COLOR_OPTIONS,
      CANONICAL_MITO_APPEARANCE.hairColor
    ),
    eyebrowStyle: pickValidId<EyebrowStyleId>(
      r.eyebrowStyle,
      EYEBROW_STYLE_OPTIONS,
      CANONICAL_MITO_APPEARANCE.eyebrowStyle
    ),
    facialFeature: pickValidId<FacialFeatureId>(
      r.facialFeature,
      FACIAL_FEATURE_OPTIONS,
      CANONICAL_MITO_APPEARANCE.facialFeature
    ),
    eyeColor: pickValidId<EyeColorId>(
      r.eyeColor,
      EYE_COLOR_OPTIONS,
      CANONICAL_MITO_APPEARANCE.eyeColor
    ),
    skinTone: pickValidId<SkinToneId>(
      r.skinTone,
      SKIN_TONE_OPTIONS,
      CANONICAL_MITO_APPEARANCE.skinTone
    ),
    outfit: pickValidId<OutfitId>(
      r.outfit,
      OUTFIT_OPTIONS,
      CANONICAL_MITO_APPEARANCE.outfit
    ),
    pantsColor: pickValidId<PantsColorId>(
      r.pantsColor,
      PANTS_COLOR_OPTIONS,
      CANONICAL_MITO_APPEARANCE.pantsColor
    ),
    backGear: pickValidId<BackGearId>(
      r.backGear,
      BACK_GEAR_OPTIONS,
      CANONICAL_MITO_APPEARANCE.backGear
    ),
    footwear: pickValidId<FootwearId>(
      r.footwear,
      FOOTWEAR_OPTIONS,
      CANONICAL_MITO_APPEARANCE.footwear
    ),
    accessory: pickValidId<AccessoryId>(
      r.accessory,
      ACCESSORY_OPTIONS,
      CANONICAL_MITO_APPEARANCE.accessory
    ),
    materialFinish: pickValidId<MaterialFinishId>(
      r.materialFinish,
      MATERIAL_FINISH_OPTIONS,
      CANONICAL_MITO_APPEARANCE.materialFinish
    ),
  };
}

export function createDefaultProtagonistProfile(): ProtagonistProfile {
  return {
    schemaVersion: AVATAR_SCHEMA_VERSION,
    name: DEFAULT_PROTAGONIST.name,
    appearance: { ...CANONICAL_MITO_APPEARANCE },
    isConfirmed: false,
    updatedAt: null,
  };
}

export function sanitizeProtagonistProfile(raw: unknown): ProtagonistProfile {
  const defaults = createDefaultProtagonistProfile();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const r = raw as Record<string, unknown>;
  const nameCheck = typeof r.name === 'string' ? validateProtagonistName(r.name) : null;

  return {
    schemaVersion: AVATAR_SCHEMA_VERSION,
    name: nameCheck?.isValid ? nameCheck.normalized : defaults.name,
    appearance: sanitizeAppearance(r.appearance),
    isConfirmed: typeof r.isConfirmed === 'boolean' ? r.isConfirmed : false,
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : null,
  };
}

export function createRandomizedAppearance(seed: number): AvatarAppearance {
  const pick = <TId extends string>(
    list: readonly { readonly id: TId }[],
    offset: number
  ): TId => {
    const idx = Math.abs(Math.floor(seed * 31 + offset * 17)) % list.length;
    return list[idx].id;
  };
  return {
    hairstyle: pick(HAIRSTYLE_OPTIONS, 1),
    hairColor: pick(HAIR_COLOR_OPTIONS, 2),
    eyebrowStyle: pick(EYEBROW_STYLE_OPTIONS, 3),
    facialFeature: pick(FACIAL_FEATURE_OPTIONS, 4),
    eyeColor: pick(EYE_COLOR_OPTIONS, 5),
    skinTone: pick(SKIN_TONE_OPTIONS, 6),
    outfit: pick(OUTFIT_OPTIONS, 7),
    pantsColor: pick(PANTS_COLOR_OPTIONS, 8),
    backGear: pick(BACK_GEAR_OPTIONS, 9),
    footwear: pick(FOOTWEAR_OPTIONS, 10),
    accessory: pick(ACCESSORY_OPTIONS, 11),
    materialFinish: pick(MATERIAL_FINISH_OPTIONS, 12),
  };
}
