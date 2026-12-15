import {
  ACCESSORY_COLOR_OPTIONS,
  ACCESSORY_OPTIONS,
  BACK_GEAR_OPTIONS,
  BODY_BUILD_DEFAULT,
  BODY_BUILD_MAX,
  BODY_BUILD_MIN,
  BODY_HEIGHT_DEFAULT,
  BODY_HEIGHT_MAX,
  BODY_HEIGHT_MIN,
  BODY_SILHOUETTE_DEFAULT,
  BODY_SILHOUETTE_OPTIONS,
  CANONICAL_MITO_APPEARANCE,
  EYE_COLOR_OPTIONS,
  EYEBROW_STYLE_OPTIONS,
  FACE_SHAPE_DEFAULT,
  FACE_SHAPE_OPTIONS,
  FACIAL_FEATURE_OPTIONS,
  FOOTWEAR_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIRSTYLE_OPTIONS,
  MATERIAL_FINISH_OPTIONS,
  OUTFIT_COLOR_OPTIONS,
  OUTFIT_OPTIONS,
  OUTFIT_PATTERN_OPTIONS,
  PANTS_COLOR_OPTIONS,
  SKIN_TONE_OPTIONS,
  type AccessoryColorId,
  type AccessoryId,
  type AvatarAppearance,
  type BackGearId,
  type BodySilhouetteId,
  type EyebrowStyleId,
  type EyeColorId,
  type FaceShapeId,
  type FacialFeatureId,
  type FootwearId,
  type HairColorId,
  type HairstyleId,
  type MaterialFinishId,
  type OutfitColorId,
  type OutfitId,
  type OutfitPatternId,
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

function clampBodyProportion(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim().length > 0
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(num)) {
    return fallback;
  }
  const clamped = Math.min(max, Math.max(min, num));
  return Math.round(clamped * 100) / 100;
}

export function clampBodyHeight(value: unknown): number {
  return clampBodyProportion(
    value,
    BODY_HEIGHT_MIN,
    BODY_HEIGHT_MAX,
    BODY_HEIGHT_DEFAULT
  );
}

export function clampBodyBuild(value: unknown): number {
  return clampBodyProportion(value, BODY_BUILD_MIN, BODY_BUILD_MAX, BODY_BUILD_DEFAULT);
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
    faceShape: pickValidId<FaceShapeId>(
      r.faceShape,
      FACE_SHAPE_OPTIONS,
      FACE_SHAPE_DEFAULT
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
    outfitColor: pickValidId<OutfitColorId>(
      r.outfitColor,
      OUTFIT_COLOR_OPTIONS,
      CANONICAL_MITO_APPEARANCE.outfitColor
    ),
    outfitPattern: pickValidId<OutfitPatternId>(
      r.outfitPattern,
      OUTFIT_PATTERN_OPTIONS,
      CANONICAL_MITO_APPEARANCE.outfitPattern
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
    accessoryColor: pickValidId<AccessoryColorId>(
      r.accessoryColor,
      ACCESSORY_COLOR_OPTIONS,
      CANONICAL_MITO_APPEARANCE.accessoryColor
    ),
    materialFinish: pickValidId<MaterialFinishId>(
      r.materialFinish,
      MATERIAL_FINISH_OPTIONS,
      CANONICAL_MITO_APPEARANCE.materialFinish
    ),
    bodyHeight: clampBodyHeight(r.bodyHeight),
    bodyBuild: clampBodyBuild(r.bodyBuild),
    bodySilhouette: pickValidId<BodySilhouetteId>(
      r.bodySilhouette,
      BODY_SILHOUETTE_OPTIONS,
      BODY_SILHOUETTE_DEFAULT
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
    faceShape: pick(FACE_SHAPE_OPTIONS, 16),
    eyebrowStyle: pick(EYEBROW_STYLE_OPTIONS, 3),
    facialFeature: pick(FACIAL_FEATURE_OPTIONS, 4),
    eyeColor: pick(EYE_COLOR_OPTIONS, 5),
    skinTone: pick(SKIN_TONE_OPTIONS, 6),
    outfit: pick(OUTFIT_OPTIONS, 7),
    outfitColor: pick(OUTFIT_COLOR_OPTIONS, 13),
    outfitPattern: pick(OUTFIT_PATTERN_OPTIONS, 14),
    pantsColor: pick(PANTS_COLOR_OPTIONS, 8),
    backGear: pick(BACK_GEAR_OPTIONS, 9),
    footwear: pick(FOOTWEAR_OPTIONS, 10),
    accessory: pick(ACCESSORY_OPTIONS, 11),
    accessoryColor: pick(ACCESSORY_COLOR_OPTIONS, 15),
    materialFinish: pick(MATERIAL_FINISH_OPTIONS, 12),
    bodyHeight: clampBodyHeight(0.88 + (Math.abs(Math.floor(seed * 7)) % 27) / 100),
    bodyBuild: clampBodyBuild(0.86 + (Math.abs(Math.floor(seed * 13)) % 31) / 100),
    bodySilhouette: pick(BODY_SILHOUETTE_OPTIONS, 17),
  };
}

export type CreatorEmoteActionId = 'wave' | 'celebrate' | 'think' | 'inspect' | 'jump';

export type CreatorStylePresetId =
  | 'breeze-classic'
  | 'wind-guardian'
  | 'dawn-chronicler'
  | 'workshop-scout'
  | 'wind-pilot'
  | 'crystal-scholar'
  | 'hills-ranger'
  | 'horizon-nomad';

export interface CreatorStylePreset {
  readonly id: CreatorStylePresetId;
  readonly labelKey: string;
  readonly accentHex: string;
  readonly appearance: AvatarAppearance;
}

export const CREATOR_STYLE_PRESETS: readonly CreatorStylePreset[] = [
  {
    id: 'breeze-classic',
    labelKey: 'creatorStudio.presets.breezeClassic',
    accentHex: '#67b33a',
    appearance: { ...CANONICAL_MITO_APPEARANCE },
  },
  {
    id: 'wind-guardian',
    labelKey: 'creatorStudio.presets.windGuardian',
    accentHex: '#4ab5aa',
    appearance: {
      hairstyle: 'high-ponytail',
      hairColor: 'silver-mist',
      eyebrowStyle: 'determined',
      facialFeature: 'wind-mark',
      eyeColor: 'sky-blue',
      skinTone: 'warm-peach',
      outfit: 'guardian-coat',
      outfitColor: 'default',
      outfitPattern: 'chevron-trail',
      pantsColor: 'indigo-weave',
      backGear: 'wind-glider-pack',
      footwear: 'wind-sneakers',
      accessory: 'wind-goggles',
      accessoryColor: 'cobalt-wind',
      materialFinish: 'polished-trim',
    },
  },
  {
    id: 'dawn-chronicler',
    labelKey: 'creatorStudio.presets.dawnChronicler',
    accentHex: '#d4a64a',
    appearance: {
      hairstyle: 'wavy-shoulder',
      hairColor: 'copper-rust',
      eyebrowStyle: 'arched',
      facialFeature: 'freckles',
      eyeColor: 'warm-amber',
      skinTone: 'golden-olive',
      outfit: 'cartographer-tunic',
      outfitColor: 'default',
      outfitPattern: 'grid-tartan',
      pantsColor: 'earth-khaki',
      backGear: 'cartographer-scroll-pack',
      footwear: 'ranger-moccasins',
      accessory: 'scholar-glasses',
      accessoryColor: 'brass-gold',
      materialFinish: 'quilted-linen',
    },
  },
  {
    id: 'workshop-scout',
    labelKey: 'creatorStudio.presets.workshopScout',
    accentHex: '#c97848',
    appearance: {
      hairstyle: 'cropped-fade',
      hairColor: 'warm-chestnut',
      eyebrowStyle: 'thick',
      facialFeature: 'bandaid',
      eyeColor: 'hazel-earth',
      skinTone: 'caramel-tan',
      outfit: 'mechanic-field-coat',
      outfitColor: 'default',
      outfitPattern: 'quilted-stitch',
      pantsColor: 'forest-moss',
      backGear: 'lantern-camp-pack',
      footwear: 'workshop-greaves',
      accessory: 'workshop-beret',
      accessoryColor: 'terracotta-clay',
      materialFinish: 'craft-leather',
    },
  },
  {
    id: 'wind-pilot',
    labelKey: 'creatorStudio.presets.windPilot',
    accentHex: '#b86843',
    appearance: {
      hairstyle: 'layered-wolf',
      hairColor: 'ash-blonde',
      eyebrowStyle: 'determined',
      facialFeature: 'bandaid',
      eyeColor: 'sky-blue',
      skinTone: 'warm-peach',
      outfit: 'aero-pilot-jacket',
      outfitColor: 'default',
      outfitPattern: 'breeze-stripes',
      pantsColor: 'charcoal-ink',
      backGear: 'wind-glider-pack',
      footwear: 'high-explorer-boots',
      accessory: 'wind-goggles',
      accessoryColor: 'brass-gold',
      materialFinish: 'aged-suede',
    },
  },
  {
    id: 'crystal-scholar',
    labelKey: 'creatorStudio.presets.crystalScholar',
    accentHex: '#8d72c4',
    appearance: {
      hairstyle: 'half-up-braid',
      hairColor: 'prism-lavender',
      eyebrowStyle: 'arched',
      facialFeature: 'rosy-cheeks',
      eyeColor: 'violet-prism',
      skinTone: 'porcelain',
      outfit: 'scholar-robe',
      outfitColor: 'default',
      outfitPattern: 'botanical-dots',
      pantsColor: 'deep-teal',
      backGear: 'crystal-satchel',
      footwear: 'ranger-moccasins',
      accessory: 'crystal-earrings',
      accessoryColor: 'ivory-linen',
      materialFinish: 'polished-trim',
    },
  },
  {
    id: 'hills-ranger',
    labelKey: 'creatorStudio.presets.hillsRanger',
    accentHex: '#4f9c65',
    appearance: {
      hairstyle: 'windswept-waves',
      hairColor: 'sage-leaf',
      eyebrowStyle: 'classic',
      facialFeature: 'freckles',
      eyeColor: 'breeze-green',
      skinTone: 'golden-olive',
      outfit: 'ranger-parka',
      outfitColor: 'default',
      outfitPattern: 'hills-diamond',
      pantsColor: 'earth-khaki',
      backGear: 'lantern-camp-pack',
      footwear: 'high-explorer-boots',
      accessory: 'bandana-neckerchief',
      accessoryColor: 'breeze-emerald',
      materialFinish: 'mountain-wool',
    },
  },
  {
    id: 'horizon-nomad',
    labelKey: 'creatorStudio.presets.horizonNomad',
    accentHex: '#d48d46',
    appearance: {
      hairstyle: 'explorer-locs',
      hairColor: 'deep-indigo',
      eyebrowStyle: 'determined',
      facialFeature: 'wind-mark',
      eyeColor: 'warm-amber',
      skinTone: 'rich-umber',
      outfit: 'nomad-layered-vest',
      outfitColor: 'warm-terracotta',
      outfitPattern: 'wind-bands',
      pantsColor: 'sand-dune',
      backGear: 'travel-cape',
      footwear: 'ridge-sandals',
      accessory: 'headband',
      accessoryColor: 'crimson-ember',
      materialFinish: 'woven-canvas',
    },
  },
] as const;

export function areAppearancesEqual(a: AvatarAppearance, b: AvatarAppearance): boolean {
  return (
    a.hairstyle === b.hairstyle &&
    a.hairColor === b.hairColor &&
    (a.faceShape ?? FACE_SHAPE_DEFAULT) === (b.faceShape ?? FACE_SHAPE_DEFAULT) &&
    a.eyebrowStyle === b.eyebrowStyle &&
    a.facialFeature === b.facialFeature &&
    a.eyeColor === b.eyeColor &&
    a.skinTone === b.skinTone &&
    a.outfit === b.outfit &&
    a.outfitColor === b.outfitColor &&
    a.outfitPattern === b.outfitPattern &&
    a.pantsColor === b.pantsColor &&
    a.backGear === b.backGear &&
    a.footwear === b.footwear &&
    a.accessory === b.accessory &&
    a.accessoryColor === b.accessoryColor &&
    a.materialFinish === b.materialFinish &&
    clampBodyHeight(a.bodyHeight) === clampBodyHeight(b.bodyHeight) &&
    clampBodyBuild(a.bodyBuild) === clampBodyBuild(b.bodyBuild) &&
    (a.bodySilhouette ?? BODY_SILHOUETTE_DEFAULT) ===
      (b.bodySilhouette ?? BODY_SILHOUETTE_DEFAULT)
  );
}

export const APPEARANCE_HISTORY_LIMIT = 20;

export interface AppearanceHistoryState {
  readonly past: readonly AvatarAppearance[];
  readonly present: AvatarAppearance;
}

export function createAppearanceHistory(
  initial: AvatarAppearance
): AppearanceHistoryState {
  return {
    past: [],
    present: { ...initial },
  };
}

export function pushAppearanceHistory(
  state: AppearanceHistoryState,
  next: AvatarAppearance
): AppearanceHistoryState {
  if (areAppearancesEqual(state.present, next)) {
    return state;
  }
  const nextPast = [...state.past, state.present].slice(-APPEARANCE_HISTORY_LIMIT);
  return {
    past: nextPast,
    present: { ...next },
  };
}

export function undoAppearanceHistory(
  state: AppearanceHistoryState
): AppearanceHistoryState {
  if (state.past.length === 0) {
    return state;
  }
  const previous = state.past[state.past.length - 1]!;
  return {
    past: state.past.slice(0, -1),
    present: { ...previous },
  };
}

export const CREATOR_DRAFT_SCHEMA_VERSION = 1;

export const CREATOR_CATEGORY_IDS = [
  'faceHair',
  'clothing',
  'gear',
  'finish',
  'colors',
  'view',
] as const;

export type CreatorCategoryId = (typeof CREATOR_CATEGORY_IDS)[number];

export interface CreatorDraft {
  readonly schemaVersion: number;
  readonly name: string;
  readonly appearance: AvatarAppearance;
  readonly activeCategory: CreatorCategoryId;
  readonly updatedAt: string;
}

export function sanitizeCreatorCategory(raw: unknown): CreatorCategoryId {
  if (typeof raw === 'string') {
    for (const id of CREATOR_CATEGORY_IDS) {
      if (id === raw) {
        return id;
      }
    }
  }
  return 'faceHair';
}

function stripControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code > 0x1f && !(code >= 0x7f && code <= 0x9f)) {
      out += input[i];
    }
  }
  return out;
}

export function sanitizeCreatorDraft(raw: unknown): CreatorDraft | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const r = raw as Record<string, unknown>;
  const hasName = typeof r.name === 'string';
  const hasAppearance = Boolean(r.appearance && typeof r.appearance === 'object');
  if (!hasName && !hasAppearance) {
    return null;
  }

  const rawName = hasName ? stripControlChars(r.name as string).slice(0, 32) : '';
  const updatedAt =
    typeof r.updatedAt === 'string' && r.updatedAt.trim().length > 0
      ? r.updatedAt
      : new Date(0).toISOString();

  return {
    schemaVersion: CREATOR_DRAFT_SCHEMA_VERSION,
    name: rawName,
    appearance: sanitizeAppearance(r.appearance),
    activeCategory: sanitizeCreatorCategory(r.activeCategory),
    updatedAt,
  };
}

export function isCreatorDraftDifferentFromProfile(
  draft: Pick<CreatorDraft, 'name' | 'appearance'>,
  profile: ProtagonistProfile
): boolean {
  const normalizedDraftName = draft.name.trim().replace(/\s+/g, ' ');
  const normalizedProfileName = profile.name.trim().replace(/\s+/g, ' ');
  if (normalizedDraftName !== normalizedProfileName) {
    return true;
  }
  return !areAppearancesEqual(draft.appearance, profile.appearance);
}
