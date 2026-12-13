/**
 * Pure domain definitions for PERCEPTRON's reusable Cozy Low Poly 3D interior
 * direction across 5 building archetypes + deterministic procedural seed variants
 * and scalable lighting quality profiles:
 *   - home (Vivienda — default for Casa de Mito)
 *   - laboratory (Laboratorio)
 *   - workshop (Taller)
 *   - shop (Tienda)
 *   - library (Biblioteca)
 *
 * Zero Three.js or DOM dependencies so themes, variants, and lighting profiles
 * remain 100% testable and portable across gameplay interiors and World Studio.
 */

import type { RenderQualityPreset } from './engineBenchmark';

export type InteriorArchetypeId = 'home' | 'laboratory' | 'workshop' | 'shop' | 'library';

export const INTERIOR_ARCHETYPE_IDS: readonly InteriorArchetypeId[] = [
  'home',
  'laboratory',
  'workshop',
  'shop',
  'library',
] as const;

export const DEFAULT_INTERIOR_VARIANT_SEED = 101;

export type InteriorBannerMotif =
  'tri_diamond' | 'constellation' | 'gear_spark' | 'merchant_scales' | 'open_tome';

export type InteriorPaintingMotif =
  'archipelago' | 'botanical' | 'blueprint' | 'still_life' | 'star_chart';

export type InteriorHeadboardStyle = 'arched_crest' | 'paneled_crown' | 'spindle_frame';
export type InteriorHearthStorageStyle = 'woven_basket' | 'timber_rack';
export type InteriorBookcaseCurioSet =
  'armillary_hourglass' | 'crystals_scrolls' | 'alchemical_vessels';
export type InteriorTableCenterpiece = 'daisy_vase' | 'lantern_books' | 'ceramic_tea';
export type InteriorRugMotifVariant =
  'nested_diamond' | 'compass_medallion' | 'stepped_border';

export interface CozyInteriorVariantConfig {
  readonly archetype: InteriorArchetypeId;
  readonly seed: number;
  readonly headboardStyle: InteriorHeadboardStyle;
  readonly hearthStorageStyle: InteriorHearthStorageStyle;
  readonly bookcaseCurioSet: InteriorBookcaseCurioSet;
  readonly tableCenterpiece: InteriorTableCenterpiece;
  readonly rugMotifVariant: InteriorRugMotifVariant;
  readonly hasMacrameHangingPlant: boolean;
  readonly hasMantelRunner: boolean;
  readonly hasBookcaseBanner: boolean;
  readonly hasCushionedChairs: boolean;
  readonly curtainTieHeight: number;
  readonly plankWarmthShift: number;
}

export interface CozyInteriorLightingProfile {
  readonly quality: RenderQualityPreset;
  readonly localPointLightCount: 0 | 2 | 3;
  readonly enableContactShadows: boolean;
  readonly enableSunbeams: boolean;
  readonly hearthLightIntensity: number;
  readonly lanternLightIntensity: number;
  readonly accentLightIntensity: number;
  readonly shaderHaloBoost: number;
}

export interface CozyInteriorThemeConfig {
  readonly id: InteriorArchetypeId;
  readonly swatchHex: string;
  // Wider honey/caramel/walnut wood plank tones
  readonly woodFloorBase: string;
  readonly woodFloorPlankTints: readonly [string, string, string, string];
  readonly woodGrainSeam: string;
  readonly darkTimber: string;
  readonly rafterWood: string;
  readonly sillWood: string;
  // Smooth organic warm stucco with baked corner/vertical AO
  readonly plasterBase: string;
  readonly plasterWarmShade: string;
  readonly plasterHighlight: string;
  readonly stoneBase: string;
  readonly stoneAccent: string;
  // Shutters, curtains, cushions & soft textiles
  readonly shutterColor: string;
  readonly curtainColor: string;
  readonly curtainTrim: string;
  readonly accentPrimary: string;
  readonly accentSecondary: string;
  readonly bedThrowColor: string;
  readonly parchmentColor: string;
  readonly brassColor: string;
  readonly terracottaColor: string;
  readonly ceramicLightColor: string;
  readonly foliagePrimary: string;
  readonly foliageOlive: string;
  readonly foliageTrailing: string;
  readonly crystalColor: string;
  // Geometric patterned rug palette
  readonly rugField: string;
  readonly rugBorder: string;
  readonly rugDiamondOuter: string;
  readonly rugDiamondInner: string;
  readonly rugFringe: string;
  // Wall tapestry / heraldic banner
  readonly bannerBg: string;
  readonly bannerBorder: string;
  readonly bannerEmblem: string;
  readonly bannerMotif: InteriorBannerMotif;
  // Framed wall painting
  readonly paintingSky: string;
  readonly paintingMid: string;
  readonly paintingFore: string;
  readonly paintingAccent: string;
  readonly paintingMotif: InteriorPaintingMotif;
  // Bookshelf spine palette
  readonly bookPalette: readonly [string, string, string, string, string, string];
  // Warm lighting & shader colors
  readonly flameCore: string;
  readonly flameOuter: string;
  readonly hearthLightColor: string;
  readonly lanternGlow: string;
  readonly sunbeamTint: string;
  readonly interiorSunTint: string;
  readonly interiorBounceGround: string;
}

export const COZY_INTERIOR_THEMES: Readonly<
  Record<InteriorArchetypeId, CozyInteriorThemeConfig>
> = {
  home: {
    id: 'home',
    swatchHex: '#c8884e',
    woodFloorBase: '#c7884e',
    woodFloorPlankTints: ['#d29459', '#c18148', '#cc8e53', '#b87942'],
    woodGrainSeam: '#8e572d',
    darkTimber: '#643d22',
    rafterWood: '#764828',
    sillWood: '#c5864c',
    plasterBase: '#efe2ce',
    plasterWarmShade: '#d5bea0',
    plasterHighlight: '#f7eee0',
    stoneBase: '#97918b',
    stoneAccent: '#7b7671',
    shutterColor: '#3a6f59',
    curtainColor: '#efe2cb',
    curtainTrim: '#417665',
    accentPrimary: '#387469',
    accentSecondary: '#c96f46',
    bedThrowColor: '#ca6342',
    parchmentColor: '#f3e8d4',
    brassColor: '#dcb054',
    terracottaColor: '#be6a40',
    ceramicLightColor: '#ede0c8',
    foliagePrimary: '#568d43',
    foliageOlive: '#738e43',
    foliageTrailing: '#6ba247',
    crystalColor: '#4cc6bc',
    rugField: '#f1e6d0',
    rugBorder: '#3e776c',
    rugDiamondOuter: '#dca150',
    rugDiamondInner: '#c86c45',
    rugFringe: '#e4d4b6',
    bannerBg: '#366f64',
    bannerBorder: '#dfaf54',
    bannerEmblem: '#e8c166',
    bannerMotif: 'tri_diamond',
    paintingSky: '#f3ddb2',
    paintingMid: '#769a6f',
    paintingFore: '#4e754d',
    paintingAccent: '#dba052',
    paintingMotif: 'archipelago',
    bookPalette: ['#bf573f', '#38766c', '#d8a248', '#4c6d92', '#895863', '#678848'],
    flameCore: '#fff3ad',
    flameOuter: '#f28226',
    hearthLightColor: '#ff903d',
    lanternGlow: '#ffd476',
    sunbeamTint: '#ffe3a6',
    interiorSunTint: '#ffdfb0',
    interiorBounceGround: '#9c663d',
  },
  laboratory: {
    id: 'laboratory',
    swatchHex: '#4a9496',
    woodFloorBase: '#b8946e',
    woodFloorPlankTints: ['#c29e78', '#b08c68', '#bc9974', '#a5825f'],
    woodGrainSeam: '#7d6146',
    darkTimber: '#4e443c',
    rafterWood: '#5e5146',
    sillWood: '#ba9670',
    plasterBase: '#e9ecea',
    plasterWarmShade: '#cfd8d5',
    plasterHighlight: '#f4f7f5',
    stoneBase: '#8a9298',
    stoneAccent: '#6c757c',
    shutterColor: '#3c6b78',
    curtainColor: '#d7e1de',
    curtainTrim: '#3a7b85',
    accentPrimary: '#357b87',
    accentSecondary: '#c89a4a',
    bedThrowColor: '#468490',
    parchmentColor: '#edeae0',
    brassColor: '#d5b05e',
    terracottaColor: '#9f7054',
    ceramicLightColor: '#e5eae6',
    foliagePrimary: '#4d8b66',
    foliageOlive: '#688c5b',
    foliageTrailing: '#5fa078',
    crystalColor: '#48d0d6',
    rugField: '#e8edea',
    rugBorder: '#3a7482',
    rugDiamondOuter: '#66a7a3',
    rugDiamondInner: '#cfa050',
    rugFringe: '#d2dbd8',
    bannerBg: '#305c6f',
    bannerBorder: '#d2b262',
    bannerEmblem: '#74d4cf',
    bannerMotif: 'constellation',
    paintingSky: '#d9ece9',
    paintingMid: '#548578',
    paintingFore: '#3a665c',
    paintingAccent: '#d6b05c',
    paintingMotif: 'botanical',
    bookPalette: ['#3b7488', '#4d8978', '#c99f50', '#58668a', '#786b88', '#98644f'],
    flameCore: '#e8f9c8',
    flameOuter: '#4ec4b8',
    hearthLightColor: '#7be0c8',
    lanternGlow: '#ffe498',
    sunbeamTint: '#eaf2d8',
    interiorSunTint: '#f2ead6',
    interiorBounceGround: '#7e7663',
  },
  workshop: {
    id: 'workshop',
    swatchHex: '#b5733c',
    woodFloorBase: '#9f7048',
    woodFloorPlankTints: ['#a97951', '#956740', '#a1724a', '#895d38'],
    woodGrainSeam: '#684428',
    darkTimber: '#4f3422',
    rafterWood: '#5d3d27',
    sillWood: '#a47349',
    plasterBase: '#e4d4bc',
    plasterWarmShade: '#cab69a',
    plasterHighlight: '#efe2cf',
    stoneBase: '#817c77',
    stoneAccent: '#635f5b',
    shutterColor: '#695038',
    curtainColor: '#d2bb99',
    curtainTrim: '#b05f35',
    accentPrimary: '#a65833',
    accentSecondary: '#cb9640',
    bedThrowColor: '#9c5231',
    parchmentColor: '#ebdec6',
    brassColor: '#d19d44',
    terracottaColor: '#ab5937',
    ceramicLightColor: '#e2d3b9',
    foliagePrimary: '#608543',
    foliageOlive: '#7a8a44',
    foliageTrailing: '#71954c',
    crystalColor: '#e0a044',
    rugField: '#e3d3b8',
    rugBorder: '#8b4b2f',
    rugDiamondOuter: '#c98d42',
    rugDiamondInner: '#5b695c',
    rugFringe: '#ccb99a',
    bannerBg: '#7d4329',
    bannerBorder: '#d7a54e',
    bannerEmblem: '#e9bf6a',
    bannerMotif: 'gear_spark',
    paintingSky: '#3b5b73',
    paintingMid: '#547b94',
    paintingFore: '#d8cfb8',
    paintingAccent: '#e2b45a',
    paintingMotif: 'blueprint',
    bookPalette: ['#9d4d33', '#6b5c47', '#c78f3e', '#4c6778', '#7c533c', '#587851'],
    flameCore: '#fff1a8',
    flameOuter: '#ee6e24',
    hearthLightColor: '#ff7d30',
    lanternGlow: '#ffc966',
    sunbeamTint: '#ffd89a',
    interiorSunTint: '#ffcf96',
    interiorBounceGround: '#875533',
  },
  shop: {
    id: 'shop',
    swatchHex: '#d27a52',
    woodFloorBase: '#c98752',
    woodFloorPlankTints: ['#d4935e', '#bf7d49', '#ce8d57', '#b57340'],
    woodGrainSeam: '#8c552f',
    darkTimber: '#6c4028',
    rafterWood: '#7b492d',
    sillWood: '#cc8b55',
    plasterBase: '#f3e1cc',
    plasterWarmShade: '#dec3a5',
    plasterHighlight: '#faeedf',
    stoneBase: '#9b9188',
    stoneAccent: '#7f766e',
    shutterColor: '#bf6745',
    curtainColor: '#eed9ba',
    curtainTrim: '#c26240',
    accentPrimary: '#be6040',
    accentSecondary: '#3e8276',
    bedThrowColor: '#d79444',
    parchmentColor: '#f5ead6',
    brassColor: '#dfb354',
    terracottaColor: '#c76943',
    ceramicLightColor: '#f2e3c9',
    foliagePrimary: '#5b9648',
    foliageOlive: '#789647',
    foliageTrailing: '#70aa52',
    crystalColor: '#54c5a6',
    rugField: '#f4e6ce',
    rugBorder: '#b6593b',
    rugDiamondOuter: '#dda14a',
    rugDiamondInner: '#3e8076',
    rugFringe: '#e4d0b0',
    bannerBg: '#b6583b',
    bannerBorder: '#e5bc62',
    bannerEmblem: '#f5d98a',
    bannerMotif: 'merchant_scales',
    paintingSky: '#f5deb8',
    paintingMid: '#c87c54',
    paintingFore: '#5d8a5e',
    paintingAccent: '#e2b254',
    paintingMotif: 'still_life',
    bookPalette: ['#c95e42', '#e0a448', '#42857b', '#a85468', '#688f4c', '#547399'],
    flameCore: '#fff4b0',
    flameOuter: '#f28c30',
    hearthLightColor: '#ff9640',
    lanternGlow: '#ffda7c',
    sunbeamTint: '#ffe5ae',
    interiorSunTint: '#ffe0b3',
    interiorBounceGround: '#a46a40',
  },
  library: {
    id: 'library',
    swatchHex: '#5e4b6e',
    woodFloorBase: '#916647',
    woodFloorPlankTints: ['#9c7151', '#875e40', '#95694a', '#7b5438'],
    woodGrainSeam: '#5d3e29',
    darkTimber: '#4a3223',
    rafterWood: '#583b29',
    sillWood: '#9a6d4b',
    plasterBase: '#e8dcc7',
    plasterWarmShade: '#cfc0a5',
    plasterHighlight: '#f2e8d8',
    stoneBase: '#86807d',
    stoneAccent: '#696562',
    shutterColor: '#395e4f',
    curtainColor: '#7a444e',
    curtainTrim: '#cfa454',
    accentPrimary: '#7c434d',
    accentSecondary: '#3a6a5a',
    bedThrowColor: '#7b444e',
    parchmentColor: '#eee3cb',
    brassColor: '#d5aa52',
    terracottaColor: '#a56144',
    ceramicLightColor: '#e7dac2',
    foliagePrimary: '#4d804a',
    foliageOlive: '#688247',
    foliageTrailing: '#5d9454',
    crystalColor: '#8d8de0',
    rugField: '#ebe0c9',
    rugBorder: '#6e3d47',
    rugDiamondOuter: '#c99c4e',
    rugDiamondInner: '#3b6b5c',
    rugFringe: '#d4c4a8',
    bannerBg: '#663945',
    bannerBorder: '#d9ae58',
    bannerEmblem: '#efe0ba',
    bannerMotif: 'open_tome',
    paintingSky: '#2e4159',
    paintingMid: '#49637d',
    paintingFore: '#d6c6a5',
    paintingAccent: '#e6c26b',
    paintingMotif: 'star_chart',
    bookPalette: ['#853e49', '#386859', '#c49642', '#44587d', '#6e4c7a', '#8c5d3f'],
    flameCore: '#fff0aa',
    flameOuter: '#e87e2c',
    hearthLightColor: '#ff8a38',
    lanternGlow: '#ffd37a',
    sunbeamTint: '#f7dfa8',
    interiorSunTint: '#f5d7a6',
    interiorBounceGround: '#7a5237',
  },
};

export function getCozyInteriorTheme(
  archetype: InteriorArchetypeId
): CozyInteriorThemeConfig {
  return COZY_INTERIOR_THEMES[archetype];
}

export function isValidInteriorArchetype(value: unknown): value is InteriorArchetypeId {
  return (
    typeof value === 'string' &&
    (INTERIOR_ARCHETYPE_IDS as readonly string[]).includes(value)
  );
}

function hashSeed(seed: number, salt: number): number {
  let h = (Math.floor(seed) ^ (salt * 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 0xffffffff;
}

/**
 * Deterministically resolves furniture silhouettes, decorative curiosities, textile accents,
 * and subtle wood warmth variation from an archetype + procedural seed.
 * Canonical seed `101` for `home` matches PERCEPTRON's reference Casa de Mito layout.
 */
export function resolveCozyInteriorVariant(
  archetype: InteriorArchetypeId,
  seed: number = DEFAULT_INTERIOR_VARIANT_SEED
): CozyInteriorVariantConfig {
  const normalizedSeed = Math.max(
    1,
    Math.floor(Math.abs(seed)) || DEFAULT_INTERIOR_VARIANT_SEED
  );

  if (archetype === 'home' && normalizedSeed === DEFAULT_INTERIOR_VARIANT_SEED) {
    return {
      archetype,
      seed: normalizedSeed,
      headboardStyle: 'arched_crest',
      hearthStorageStyle: 'woven_basket',
      bookcaseCurioSet: 'armillary_hourglass',
      tableCenterpiece: 'daisy_vase',
      rugMotifVariant: 'nested_diamond',
      hasMacrameHangingPlant: true,
      hasMantelRunner: true,
      hasBookcaseBanner: true,
      hasCushionedChairs: true,
      curtainTieHeight: 0.42,
      plankWarmthShift: 0,
    };
  }

  const archSalt = INTERIOR_ARCHETYPE_IDS.indexOf(archetype) + 1;
  const headboards: readonly InteriorHeadboardStyle[] = [
    'arched_crest',
    'paneled_crown',
    'spindle_frame',
  ];
  const curioSets: readonly InteriorBookcaseCurioSet[] = [
    'armillary_hourglass',
    'crystals_scrolls',
    'alchemical_vessels',
  ];
  const centerpieces: readonly InteriorTableCenterpiece[] = [
    'daisy_vase',
    'lantern_books',
    'ceramic_tea',
  ];
  const rugMotifs: readonly InteriorRugMotifVariant[] = [
    'nested_diamond',
    'compass_medallion',
    'stepped_border',
  ];

  const r0 = hashSeed(normalizedSeed, archSalt * 11 + 1);
  const r1 = hashSeed(normalizedSeed, archSalt * 13 + 3);
  const r2 = hashSeed(normalizedSeed, archSalt * 17 + 5);
  const r3 = hashSeed(normalizedSeed, archSalt * 19 + 7);
  const r4 = hashSeed(normalizedSeed, archSalt * 23 + 9);
  const r5 = hashSeed(normalizedSeed, archSalt * 29 + 11);

  return {
    archetype,
    seed: normalizedSeed,
    headboardStyle: headboards[Math.floor(r0 * headboards.length)],
    hearthStorageStyle:
      archetype === 'workshop' || r1 > 0.55 ? 'timber_rack' : 'woven_basket',
    bookcaseCurioSet:
      archetype === 'laboratory'
        ? 'alchemical_vessels'
        : curioSets[Math.floor(r2 * curioSets.length)],
    tableCenterpiece: centerpieces[Math.floor(r3 * centerpieces.length)],
    rugMotifVariant: rugMotifs[Math.floor(r4 * rugMotifs.length)],
    hasMacrameHangingPlant: r5 > 0.25,
    hasMantelRunner: archetype !== 'workshop' || r2 > 0.45,
    hasBookcaseBanner: archetype === 'library' || archetype === 'home' || r3 > 0.4,
    hasCushionedChairs: archetype !== 'workshop' || r4 > 0.5,
    curtainTieHeight: 0.36 + r5 * 0.14,
    plankWarmthShift: (r0 - 0.5) * 0.06,
  };
}

/**
 * Scales localized interior warm lights cleanly across desktop & mobile quality tiers:
 * - High: 3 real localized non-shadow-casting PointLights (hearth, central lantern, accent)
 * - Medium: 2 real localized PointLights (hearth + central lantern)
 * - Low or Software WebGL: 0 PointLights (100% shader warm bounce fallback)
 */
export function resolveInteriorLightingProfile(
  quality: RenderQualityPreset,
  isSoftwareWebGL: boolean
): CozyInteriorLightingProfile {
  if (isSoftwareWebGL || quality === 'low') {
    return {
      quality,
      localPointLightCount: 0,
      enableContactShadows: true,
      enableSunbeams: true,
      hearthLightIntensity: 0,
      lanternLightIntensity: 0,
      accentLightIntensity: 0,
      shaderHaloBoost: 1.38,
    };
  }
  if (quality === 'medium') {
    return {
      quality,
      localPointLightCount: 2,
      enableContactShadows: true,
      enableSunbeams: true,
      hearthLightIntensity: 3.1,
      lanternLightIntensity: 2.4,
      accentLightIntensity: 0,
      shaderHaloBoost: 1.0,
    };
  }
  return {
    quality,
    localPointLightCount: 3,
    enableContactShadows: true,
    enableSunbeams: true,
    hearthLightIntensity: 3.6,
    lanternLightIntensity: 2.75,
    accentLightIntensity: 1.55,
    shaderHaloBoost: 0.92,
  };
}
