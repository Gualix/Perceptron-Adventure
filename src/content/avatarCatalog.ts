export type HairstyleId =
  | 'mito-spiky'
  | 'short-curly'
  | 'wavy-shoulder'
  | 'braided-crown'
  | 'cropped-fade'
  | 'high-ponytail'
  | 'side-part-bob'
  | 'twin-buns'
  | 'layered-wolf'
  | 'twin-braids'
  | 'curtain-bangs'
  | 'explorer-locs'
  | 'half-up-braid'
  | 'windswept-waves'
  | 'sculpted-pompadour'
  | 'messy-curly-bun'
  | 'wavy-low-bun';

export type HairColorId =
  | 'jet-black'
  | 'warm-chestnut'
  | 'copper-rust'
  | 'sunlit-gold'
  | 'silver-mist'
  | 'deep-indigo'
  | 'forest-teal'
  | 'rose-auburn'
  | 'ash-blonde'
  | 'glacier-blue'
  | 'prism-lavender'
  | 'sage-leaf';

export type EyebrowStyleId = 'classic' | 'determined' | 'arched' | 'thick';

export type FaceShapeId = 'oval' | 'heart' | 'square' | 'round' | 'angular';

export const FACE_SHAPE_DEFAULT: FaceShapeId = 'oval';

export type FacialFeatureId =
  | 'none'
  | 'freckles'
  | 'bandaid'
  | 'rosy-cheeks'
  | 'wind-mark'
  | 'short-beard'
  | 'full-beard';

export type EyeColorId =
  | 'breeze-green'
  | 'warm-amber'
  | 'sky-blue'
  | 'hazel-earth'
  | 'violet-prism'
  | 'obsidian-spark';

export type SkinToneId =
  | 'porcelain'
  | 'warm-peach'
  | 'golden-olive'
  | 'caramel-tan'
  | 'rich-umber'
  | 'deep-espresso';

export type OutfitId =
  | 'breeze-jacket'
  | 'cartographer-tunic'
  | 'workshop-overalls'
  | 'hills-poncho'
  | 'sky-vest'
  | 'guardian-coat'
  | 'ranger-parka'
  | 'aero-pilot-jacket'
  | 'scholar-robe'
  | 'nomad-layered-vest'
  | 'dawn-ceremonial-tunic'
  | 'mechanic-field-coat';

export type OutfitColorId =
  | 'default'
  | 'cobalt-sky'
  | 'emerald-grove'
  | 'warm-terracotta'
  | 'sunlit-ochre'
  | 'night-slate'
  | 'linen-cream'
  | 'ember-crimson'
  | 'breeze-teal';

export type OutfitPatternId =
  | 'solid'
  | 'breeze-stripes'
  | 'hills-diamond'
  | 'chevron-trail'
  | 'grid-tartan'
  | 'wind-bands'
  | 'quilted-stitch'
  | 'botanical-dots';

export type AccessoryColorId =
  | 'default'
  | 'brass-gold'
  | 'breeze-emerald'
  | 'cobalt-wind'
  | 'terracotta-clay'
  | 'crimson-ember'
  | 'ivory-linen'
  | 'obsidian-ink';

export type PantsColorId =
  | 'slate-denim'
  | 'earth-khaki'
  | 'forest-moss'
  | 'charcoal-ink'
  | 'indigo-weave'
  | 'sand-dune'
  | 'burgundy-craft'
  | 'deep-teal';

export type BackGearId =
  | 'none'
  | 'explorer-pack'
  | 'travel-cape'
  | 'crystal-satchel'
  | 'wind-glider-pack'
  | 'cartographer-scroll-pack'
  | 'lantern-camp-pack';

export type FootwearId =
  | 'trail-boots'
  | 'wind-sneakers'
  | 'workshop-greaves'
  | 'ranger-moccasins'
  | 'high-explorer-boots'
  | 'ridge-sandals'
  | 'oxford-shoes'
  | 'canvas-high-tops'
  | 'buckle-loafers'
  | 'armored-striders';

export type AccessoryId =
  | 'none'
  | 'wind-goggles'
  | 'dario-compass'
  | 'green-scarf'
  | 'scholar-glasses'
  | 'explorer-hat'
  | 'headband'
  | 'workshop-beret'
  | 'crystal-earrings'
  | 'bandana-neckerchief';

export type MaterialFinishId =
  | 'matte-cloth'
  | 'woven-canvas'
  | 'craft-leather'
  | 'polished-trim'
  | 'mountain-wool'
  | 'quilted-linen'
  | 'aged-suede';

export interface SwatchOption<TId extends string> {
  readonly id: TId;
  readonly labelKey: string;
  readonly primaryHex: string;
  readonly shadeHex: string;
  readonly accentHex?: string;
}

export interface MaterialFinishOption extends SwatchOption<MaterialFinishId> {
  readonly roughness: number;
  readonly metalness: number;
  readonly trimRoughness: number;
  readonly trimMetalness: number;
  readonly flatShading: boolean;
}

export interface StyleOption<TId extends string> {
  readonly id: TId;
  readonly labelKey: string;
}

export const BODY_HEIGHT_MIN = 0.8;
export const BODY_HEIGHT_MAX = 1.24;
export const BODY_HEIGHT_DEFAULT = 1.0;

export const BODY_BUILD_MIN = 0.78;
export const BODY_BUILD_MAX = 1.28;
export const BODY_BUILD_DEFAULT = 1.0;

export interface BodyProportionPreset {
  readonly id: string;
  readonly labelKey: string;
  readonly value: number;
}

export const BODY_HEIGHT_PRESETS: readonly BodyProportionPreset[] = [
  { id: 'short', labelKey: 'creatorStudio.bodyPresets.short', value: 0.86 },
  { id: 'medium', labelKey: 'creatorStudio.bodyPresets.medium', value: 1.0 },
  { id: 'tall', labelKey: 'creatorStudio.bodyPresets.tall', value: 1.13 },
  { id: 'veryTall', labelKey: 'creatorStudio.bodyPresets.veryTall', value: 1.22 },
] as const;

export const BODY_BUILD_PRESETS: readonly BodyProportionPreset[] = [
  { id: 'slender', labelKey: 'creatorStudio.bodyPresets.slender', value: 0.82 },
  { id: 'standard', labelKey: 'creatorStudio.bodyPresets.standard', value: 1.0 },
  { id: 'sturdy', labelKey: 'creatorStudio.bodyPresets.sturdy', value: 1.14 },
  { id: 'broad', labelKey: 'creatorStudio.bodyPresets.broad', value: 1.26 },
] as const;

export type BodySilhouetteId = 'standard' | 'slender' | 'athletic';

export const BODY_SILHOUETTE_DEFAULT: BodySilhouetteId = 'standard';

export const BODY_SILHOUETTE_OPTIONS: readonly StyleOption<BodySilhouetteId>[] = [
  { id: 'standard', labelKey: 'creatorStudio.silhouettes.standard' },
  { id: 'slender', labelKey: 'creatorStudio.silhouettes.slender' },
  { id: 'athletic', labelKey: 'creatorStudio.silhouettes.athletic' },
] as const;

export const FACE_SHAPE_OPTIONS: readonly StyleOption<FaceShapeId>[] = [
  { id: 'oval', labelKey: 'creatorStudio.faceShapes.oval' },
  { id: 'heart', labelKey: 'creatorStudio.faceShapes.heart' },
  { id: 'square', labelKey: 'creatorStudio.faceShapes.square' },
  { id: 'round', labelKey: 'creatorStudio.faceShapes.round' },
  { id: 'angular', labelKey: 'creatorStudio.faceShapes.angular' },
] as const;

export interface AvatarAppearance {
  readonly hairstyle: HairstyleId;
  readonly hairColor: HairColorId;
  readonly faceShape?: FaceShapeId;
  readonly eyebrowStyle: EyebrowStyleId;
  readonly facialFeature: FacialFeatureId;
  readonly eyeColor: EyeColorId;
  readonly skinTone: SkinToneId;
  readonly outfit: OutfitId;
  readonly outfitColor: OutfitColorId;
  readonly outfitPattern: OutfitPatternId;
  readonly pantsColor: PantsColorId;
  readonly backGear: BackGearId;
  readonly footwear: FootwearId;
  readonly accessory: AccessoryId;
  readonly accessoryColor: AccessoryColorId;
  readonly materialFinish: MaterialFinishId;
  readonly bodyHeight?: number;
  readonly bodyBuild?: number;
  readonly bodySilhouette?: BodySilhouetteId;
}

export const HAIRSTYLE_OPTIONS: readonly StyleOption<HairstyleId>[] = [
  { id: 'mito-spiky', labelKey: 'creator.options.hairstyles.mitoSpiky' },
  { id: 'short-curly', labelKey: 'creator.options.hairstyles.shortCurly' },
  { id: 'wavy-shoulder', labelKey: 'creator.options.hairstyles.wavyShoulder' },
  { id: 'braided-crown', labelKey: 'creator.options.hairstyles.braidedCrown' },
  { id: 'cropped-fade', labelKey: 'creator.options.hairstyles.croppedFade' },
  { id: 'high-ponytail', labelKey: 'creator.options.hairstyles.highPonytail' },
  { id: 'side-part-bob', labelKey: 'creator.options.hairstyles.sidePartBob' },
  { id: 'twin-buns', labelKey: 'creator.options.hairstyles.twinBuns' },
  { id: 'layered-wolf', labelKey: 'creator.options.hairstyles.layeredWolf' },
  { id: 'twin-braids', labelKey: 'creator.options.hairstyles.twinBraids' },
  { id: 'curtain-bangs', labelKey: 'creator.options.hairstyles.curtainBangs' },
  { id: 'explorer-locs', labelKey: 'creator.options.hairstyles.explorerLocs' },
  { id: 'half-up-braid', labelKey: 'creator.options.hairstyles.halfUpBraid' },
  { id: 'windswept-waves', labelKey: 'creator.options.hairstyles.windsweptWaves' },
  { id: 'sculpted-pompadour', labelKey: 'creator.options.hairstyles.sculptedPompadour' },
  { id: 'messy-curly-bun', labelKey: 'creator.options.hairstyles.messyCurlyBun' },
  { id: 'wavy-low-bun', labelKey: 'creator.options.hairstyles.wavyLowBun' },
] as const;

export const HAIR_COLOR_OPTIONS: readonly SwatchOption<HairColorId>[] = [
  {
    id: 'jet-black',
    labelKey: 'creator.options.hairColors.jetBlack',
    primaryHex: '#2c313c',
    shadeHex: '#181c24',
  },
  {
    id: 'warm-chestnut',
    labelKey: 'creator.options.hairColors.warmChestnut',
    primaryHex: '#6a4026',
    shadeHex: '#462816',
  },
  {
    id: 'copper-rust',
    labelKey: 'creator.options.hairColors.copperRust',
    primaryHex: '#b85032',
    shadeHex: '#84341e',
  },
  {
    id: 'sunlit-gold',
    labelKey: 'creator.options.hairColors.sunlitGold',
    primaryHex: '#d9a441',
    shadeHex: '#a57523',
  },
  {
    id: 'silver-mist',
    labelKey: 'creator.options.hairColors.silverMist',
    primaryHex: '#c8d1d8',
    shadeHex: '#8d9aa4',
  },
  {
    id: 'deep-indigo',
    labelKey: 'creator.options.hairColors.deepIndigo',
    primaryHex: '#35486e',
    shadeHex: '#212e4a',
  },
  {
    id: 'forest-teal',
    labelKey: 'creator.options.hairColors.forestTeal',
    primaryHex: '#2b6b68',
    shadeHex: '#1b4745',
  },
  {
    id: 'rose-auburn',
    labelKey: 'creator.options.hairColors.roseAuburn',
    primaryHex: '#8e4552',
    shadeHex: '#612b35',
  },
  {
    id: 'ash-blonde',
    labelKey: 'creator.options.hairColors.ashBlonde',
    primaryHex: '#d4c298',
    shadeHex: '#9f8d68',
  },
  {
    id: 'glacier-blue',
    labelKey: 'creator.options.hairColors.glacierBlue',
    primaryHex: '#66a5c4',
    shadeHex: '#3e7390',
  },
  {
    id: 'prism-lavender',
    labelKey: 'creator.options.hairColors.prismLavender',
    primaryHex: '#9676ba',
    shadeHex: '#664a89',
  },
  {
    id: 'sage-leaf',
    labelKey: 'creator.options.hairColors.sageLeaf',
    primaryHex: '#6d9670',
    shadeHex: '#47694a',
  },
] as const;

export const EYEBROW_STYLE_OPTIONS: readonly StyleOption<EyebrowStyleId>[] = [
  { id: 'classic', labelKey: 'creator.options.eyebrows.classic' },
  { id: 'determined', labelKey: 'creator.options.eyebrows.determined' },
  { id: 'arched', labelKey: 'creator.options.eyebrows.arched' },
  { id: 'thick', labelKey: 'creator.options.eyebrows.thick' },
] as const;

export const FACIAL_FEATURE_OPTIONS: readonly StyleOption<FacialFeatureId>[] = [
  { id: 'none', labelKey: 'creator.options.facialFeatures.none' },
  { id: 'freckles', labelKey: 'creator.options.facialFeatures.freckles' },
  { id: 'bandaid', labelKey: 'creator.options.facialFeatures.bandaid' },
  { id: 'rosy-cheeks', labelKey: 'creator.options.facialFeatures.rosyCheeks' },
  { id: 'wind-mark', labelKey: 'creator.options.facialFeatures.windMark' },
  { id: 'short-beard', labelKey: 'creator.options.facialFeatures.shortBeard' },
  { id: 'full-beard', labelKey: 'creator.options.facialFeatures.fullBeard' },
] as const;

export const EYE_COLOR_OPTIONS: readonly SwatchOption<EyeColorId>[] = [
  {
    id: 'breeze-green',
    labelKey: 'creator.options.eyeColors.breezeGreen',
    primaryHex: '#2d8a3e',
    shadeHex: '#1b5a27',
  },
  {
    id: 'warm-amber',
    labelKey: 'creator.options.eyeColors.warmAmber',
    primaryHex: '#c97e24',
    shadeHex: '#8e5413',
  },
  {
    id: 'sky-blue',
    labelKey: 'creator.options.eyeColors.skyBlue',
    primaryHex: '#2d85b8',
    shadeHex: '#1c5a80',
  },
  {
    id: 'hazel-earth',
    labelKey: 'creator.options.eyeColors.hazelEarth',
    primaryHex: '#6c5234',
    shadeHex: '#47341f',
  },
  {
    id: 'violet-prism',
    labelKey: 'creator.options.eyeColors.violetPrism',
    primaryHex: '#7d56b8',
    shadeHex: '#523480',
  },
  {
    id: 'obsidian-spark',
    labelKey: 'creator.options.eyeColors.obsidianSpark',
    primaryHex: '#2b3340',
    shadeHex: '#171c24',
  },
] as const;

export const SKIN_TONE_OPTIONS: readonly SwatchOption<SkinToneId>[] = [
  {
    id: 'porcelain',
    labelKey: 'creator.options.skinTones.porcelain',
    primaryHex: '#f6d8c3',
    shadeHex: '#e2bda4',
  },
  {
    id: 'warm-peach',
    labelKey: 'creator.options.skinTones.warmPeach',
    primaryHex: '#efc29e',
    shadeHex: '#d9a681',
  },
  {
    id: 'golden-olive',
    labelKey: 'creator.options.skinTones.goldenOlive',
    primaryHex: '#d7a574',
    shadeHex: '#bc8858',
  },
  {
    id: 'caramel-tan',
    labelKey: 'creator.options.skinTones.caramelTan',
    primaryHex: '#b97e50',
    shadeHex: '#966139',
  },
  {
    id: 'rich-umber',
    labelKey: 'creator.options.skinTones.richUmber',
    primaryHex: '#885334',
    shadeHex: '#653b23',
  },
  {
    id: 'deep-espresso',
    labelKey: 'creator.options.skinTones.deepEspresso',
    primaryHex: '#593622',
    shadeHex: '#3f2415',
  },
] as const;

export const OUTFIT_OPTIONS: readonly SwatchOption<OutfitId>[] = [
  {
    id: 'breeze-jacket',
    labelKey: 'creator.options.outfits.breezeJacket',
    primaryHex: '#2c3138',
    shadeHex: '#1c2026',
    accentHex: '#469943',
  },
  {
    id: 'cartographer-tunic',
    labelKey: 'creator.options.outfits.cartographerTunic',
    primaryHex: '#426b8c',
    shadeHex: '#2c4c66',
    accentHex: '#d4a64a',
  },
  {
    id: 'workshop-overalls',
    labelKey: 'creator.options.outfits.workshopOveralls',
    primaryHex: '#a35638',
    shadeHex: '#7a3c24',
    accentHex: '#3c9990',
  },
  {
    id: 'hills-poncho',
    labelKey: 'creator.options.outfits.hillsPoncho',
    primaryHex: '#3d7849',
    shadeHex: '#285432',
    accentHex: '#d49a42',
  },
  {
    id: 'sky-vest',
    labelKey: 'creator.options.outfits.skyVest',
    primaryHex: '#6e4e35',
    shadeHex: '#4d3522',
    accentHex: '#dfd3bc',
  },
  {
    id: 'guardian-coat',
    labelKey: 'creator.options.outfits.guardianCoat',
    primaryHex: '#2d4a5c',
    shadeHex: '#1e3340',
    accentHex: '#d4b262',
  },
  {
    id: 'ranger-parka',
    labelKey: 'creator.options.outfits.rangerParka',
    primaryHex: '#3b6959',
    shadeHex: '#26473c',
    accentHex: '#e0c690',
  },
  {
    id: 'aero-pilot-jacket',
    labelKey: 'creator.options.outfits.aeroPilotJacket',
    primaryHex: '#7e4a31',
    shadeHex: '#57311e',
    accentHex: '#ece2cf',
  },
  {
    id: 'scholar-robe',
    labelKey: 'creator.options.outfits.scholarRobe',
    primaryHex: '#394d78',
    shadeHex: '#243354',
    accentHex: '#dfb65b',
  },
  {
    id: 'nomad-layered-vest',
    labelKey: 'creator.options.outfits.nomadLayeredVest',
    primaryHex: '#8c5d3c',
    shadeHex: '#613e25',
    accentHex: '#3f9b94',
  },
  {
    id: 'dawn-ceremonial-tunic',
    labelKey: 'creator.options.outfits.dawnCeremonialTunic',
    primaryHex: '#c7b89c',
    shadeHex: '#9c8d71',
    accentHex: '#c9543e',
  },
  {
    id: 'mechanic-field-coat',
    labelKey: 'creator.options.outfits.mechanicFieldCoat',
    primaryHex: '#4a5a68',
    shadeHex: '#313e4a',
    accentHex: '#d98936',
  },
] as const;

export const OUTFIT_COLOR_OPTIONS: readonly SwatchOption<OutfitColorId>[] = [
  {
    id: 'default',
    labelKey: 'creator.options.outfitColors.default',
    primaryHex: '#8aa4c2',
    shadeHex: '#485d78',
    accentHex: '#f0c46c',
  },
  {
    id: 'cobalt-sky',
    labelKey: 'creator.options.outfitColors.cobaltSky',
    primaryHex: '#346194',
    shadeHex: '#214166',
    accentHex: '#e2b859',
  },
  {
    id: 'emerald-grove',
    labelKey: 'creator.options.outfitColors.emeraldGrove',
    primaryHex: '#32754f',
    shadeHex: '#205035',
    accentHex: '#dfb45c',
  },
  {
    id: 'warm-terracotta',
    labelKey: 'creator.options.outfitColors.warmTerracotta',
    primaryHex: '#a65239',
    shadeHex: '#753522',
    accentHex: '#e8cda0',
  },
  {
    id: 'sunlit-ochre',
    labelKey: 'creator.options.outfitColors.sunlitOchre',
    primaryHex: '#b88934',
    shadeHex: '#85601f',
    accentHex: '#2e4d5e',
  },
  {
    id: 'night-slate',
    labelKey: 'creator.options.outfitColors.nightSlate',
    primaryHex: '#2b3342',
    shadeHex: '#1b202b',
    accentHex: '#55b5a8',
  },
  {
    id: 'linen-cream',
    labelKey: 'creator.options.outfitColors.linenCream',
    primaryHex: '#cfc3ac',
    shadeHex: '#9e927c',
    accentHex: '#4a738a',
  },
  {
    id: 'ember-crimson',
    labelKey: 'creator.options.outfitColors.emberCrimson',
    primaryHex: '#8e333c',
    shadeHex: '#612027',
    accentHex: '#e3ba64',
  },
  {
    id: 'breeze-teal',
    labelKey: 'creator.options.outfitColors.breezeTeal',
    primaryHex: '#2d787d',
    shadeHex: '#1d5256',
    accentHex: '#e5b963',
  },
] as const;

export interface ResolvedOutfitPalette {
  readonly primaryHex: string;
  readonly shadeHex: string;
  readonly accentHex: string;
}

export function resolveOutfitPalette(
  outfitId: OutfitId,
  outfitColorId: OutfitColorId
): ResolvedOutfitPalette {
  const baseOutfit =
    OUTFIT_OPTIONS.find((item) => item.id === outfitId) ?? OUTFIT_OPTIONS[0];
  if (outfitColorId === 'default') {
    return {
      primaryHex: baseOutfit.primaryHex,
      shadeHex: baseOutfit.shadeHex,
      accentHex: baseOutfit.accentHex ?? '#d4a64a',
    };
  }
  const dye = OUTFIT_COLOR_OPTIONS.find((item) => item.id === outfitColorId);
  if (!dye) {
    return {
      primaryHex: baseOutfit.primaryHex,
      shadeHex: baseOutfit.shadeHex,
      accentHex: baseOutfit.accentHex ?? '#d4a64a',
    };
  }
  return {
    primaryHex: dye.primaryHex,
    shadeHex: dye.shadeHex,
    accentHex: dye.accentHex ?? baseOutfit.accentHex ?? '#d4a64a',
  };
}

export const OUTFIT_PATTERN_OPTIONS: readonly StyleOption<OutfitPatternId>[] = [
  { id: 'solid', labelKey: 'creator.options.outfitPatterns.solid' },
  { id: 'breeze-stripes', labelKey: 'creator.options.outfitPatterns.breezeStripes' },
  { id: 'hills-diamond', labelKey: 'creator.options.outfitPatterns.hillsDiamond' },
  { id: 'chevron-trail', labelKey: 'creator.options.outfitPatterns.chevronTrail' },
  { id: 'grid-tartan', labelKey: 'creator.options.outfitPatterns.gridTartan' },
  { id: 'wind-bands', labelKey: 'creator.options.outfitPatterns.windBands' },
  { id: 'quilted-stitch', labelKey: 'creator.options.outfitPatterns.quiltedStitch' },
  { id: 'botanical-dots', labelKey: 'creator.options.outfitPatterns.botanicalDots' },
] as const;

export const ACCESSORY_COLOR_OPTIONS: readonly SwatchOption<AccessoryColorId>[] = [
  {
    id: 'default',
    labelKey: 'creator.options.accessoryColors.default',
    primaryHex: '#5ca95e',
    shadeHex: '#3c773e',
    accentHex: '#d9b154',
  },
  {
    id: 'brass-gold',
    labelKey: 'creator.options.accessoryColors.brassGold',
    primaryHex: '#c89b3f',
    shadeHex: '#8d6822',
    accentHex: '#f1d68c',
  },
  {
    id: 'breeze-emerald',
    labelKey: 'creator.options.accessoryColors.breezeEmerald',
    primaryHex: '#3f9663',
    shadeHex: '#286441',
    accentHex: '#c7e39b',
  },
  {
    id: 'cobalt-wind',
    labelKey: 'creator.options.accessoryColors.cobaltWind',
    primaryHex: '#3e78a8',
    shadeHex: '#274f72',
    accentHex: '#aed8f2',
  },
  {
    id: 'terracotta-clay',
    labelKey: 'creator.options.accessoryColors.terracottaClay',
    primaryHex: '#ba5d3f',
    shadeHex: '#823b25',
    accentHex: '#ecc08e',
  },
  {
    id: 'crimson-ember',
    labelKey: 'creator.options.accessoryColors.crimsonEmber',
    primaryHex: '#a43b45',
    shadeHex: '#71252d',
    accentHex: '#e6b273',
  },
  {
    id: 'ivory-linen',
    labelKey: 'creator.options.accessoryColors.ivoryLinen',
    primaryHex: '#dfd3bc',
    shadeHex: '#afa187',
    accentHex: '#c79748',
  },
  {
    id: 'obsidian-ink',
    labelKey: 'creator.options.accessoryColors.obsidianInk',
    primaryHex: '#363f4c',
    shadeHex: '#202630',
    accentHex: '#a5b7c9',
  },
] as const;

export interface ResolvedAccessoryPalette {
  readonly isCustom: boolean;
  readonly primaryHex: string;
  readonly shadeHex: string;
  readonly accentHex: string;
}

export function resolveAccessoryPalette(
  accessoryColorId: AccessoryColorId
): ResolvedAccessoryPalette {
  const entry =
    ACCESSORY_COLOR_OPTIONS.find((item) => item.id === accessoryColorId) ??
    ACCESSORY_COLOR_OPTIONS[0];
  return {
    isCustom: entry.id !== 'default',
    primaryHex: entry.primaryHex,
    shadeHex: entry.shadeHex,
    accentHex: entry.accentHex ?? '#d9b154',
  };
}

export const PANTS_COLOR_OPTIONS: readonly SwatchOption<PantsColorId>[] = [
  {
    id: 'slate-denim',
    labelKey: 'creator.options.pantsColors.slateDenim',
    primaryHex: '#3b4652',
    shadeHex: '#28313a',
  },
  {
    id: 'earth-khaki',
    labelKey: 'creator.options.pantsColors.earthKhaki',
    primaryHex: '#8d7a5e',
    shadeHex: '#685942',
  },
  {
    id: 'forest-moss',
    labelKey: 'creator.options.pantsColors.forestMoss',
    primaryHex: '#3e5441',
    shadeHex: '#293a2b',
  },
  {
    id: 'charcoal-ink',
    labelKey: 'creator.options.pantsColors.charcoalInk',
    primaryHex: '#262b33',
    shadeHex: '#181c22',
  },
  {
    id: 'indigo-weave',
    labelKey: 'creator.options.pantsColors.indigoWeave',
    primaryHex: '#34496b',
    shadeHex: '#22324c',
  },
  {
    id: 'sand-dune',
    labelKey: 'creator.options.pantsColors.sandDune',
    primaryHex: '#baa583',
    shadeHex: '#8e7b5c',
  },
  {
    id: 'burgundy-craft',
    labelKey: 'creator.options.pantsColors.burgundyCraft',
    primaryHex: '#6e343d',
    shadeHex: '#4a2027',
  },
  {
    id: 'deep-teal',
    labelKey: 'creator.options.pantsColors.deepTeal',
    primaryHex: '#255259',
    shadeHex: '#17373c',
  },
] as const;

export const BACK_GEAR_OPTIONS: readonly StyleOption<BackGearId>[] = [
  { id: 'none', labelKey: 'creator.options.backGear.none' },
  { id: 'explorer-pack', labelKey: 'creator.options.backGear.explorerPack' },
  { id: 'travel-cape', labelKey: 'creator.options.backGear.travelCape' },
  { id: 'crystal-satchel', labelKey: 'creator.options.backGear.crystalSatchel' },
  { id: 'wind-glider-pack', labelKey: 'creator.options.backGear.windGliderPack' },
  {
    id: 'cartographer-scroll-pack',
    labelKey: 'creator.options.backGear.cartographerScrollPack',
  },
  { id: 'lantern-camp-pack', labelKey: 'creator.options.backGear.lanternCampPack' },
] as const;

export const FOOTWEAR_OPTIONS: readonly SwatchOption<FootwearId>[] = [
  {
    id: 'trail-boots',
    labelKey: 'creator.options.footwear.trailBoots',
    primaryHex: '#6e4528',
    shadeHex: '#4a2d18',
  },
  {
    id: 'wind-sneakers',
    labelKey: 'creator.options.footwear.windSneakers',
    primaryHex: '#36758f',
    shadeHex: '#244e61',
  },
  {
    id: 'workshop-greaves',
    labelKey: 'creator.options.footwear.workshopGreaves',
    primaryHex: '#4b5560',
    shadeHex: '#2f3740',
  },
  {
    id: 'ranger-moccasins',
    labelKey: 'creator.options.footwear.rangerMoccasins',
    primaryHex: '#875c3c',
    shadeHex: '#5c3c24',
  },
  {
    id: 'high-explorer-boots',
    labelKey: 'creator.options.footwear.highExplorerBoots',
    primaryHex: '#593824',
    shadeHex: '#3b2315',
  },
  {
    id: 'ridge-sandals',
    labelKey: 'creator.options.footwear.ridgeSandals',
    primaryHex: '#9c7349',
    shadeHex: '#6e4e2e',
  },
  {
    id: 'oxford-shoes',
    labelKey: 'creator.options.footwear.oxfordShoes',
    primaryHex: '#7c4824',
    shadeHex: '#3e2414',
  },
  {
    id: 'canvas-high-tops',
    labelKey: 'creator.options.footwear.canvasHighTops',
    primaryHex: '#8d363a',
    shadeHex: '#2f343d',
  },
  {
    id: 'buckle-loafers',
    labelKey: 'creator.options.footwear.buckleLoafers',
    primaryHex: '#373e4c',
    shadeHex: '#222730',
  },
  {
    id: 'armored-striders',
    labelKey: 'creator.options.footwear.armoredStriders',
    primaryHex: '#3e5463',
    shadeHex: '#263540',
  },
] as const;

export const ACCESSORY_OPTIONS: readonly StyleOption<AccessoryId>[] = [
  { id: 'none', labelKey: 'creator.options.accessories.none' },
  { id: 'wind-goggles', labelKey: 'creator.options.accessories.windGoggles' },
  { id: 'dario-compass', labelKey: 'creator.options.accessories.darioCompass' },
  { id: 'green-scarf', labelKey: 'creator.options.accessories.greenScarf' },
  { id: 'scholar-glasses', labelKey: 'creator.options.accessories.scholarGlasses' },
  { id: 'explorer-hat', labelKey: 'creator.options.accessories.explorerHat' },
  { id: 'headband', labelKey: 'creator.options.accessories.headband' },
  { id: 'workshop-beret', labelKey: 'creator.options.accessories.workshopBeret' },
  { id: 'crystal-earrings', labelKey: 'creator.options.accessories.crystalEarrings' },
  {
    id: 'bandana-neckerchief',
    labelKey: 'creator.options.accessories.bandanaNeckerchief',
  },
] as const;

export const MATERIAL_FINISH_OPTIONS: readonly MaterialFinishOption[] = [
  {
    id: 'matte-cloth',
    labelKey: 'creator.options.materials.matteCloth',
    primaryHex: '#5a6c73',
    shadeHex: '#3b4a50',
    roughness: 0.86,
    metalness: 0.04,
    trimRoughness: 0.78,
    trimMetalness: 0.1,
    flatShading: true,
  },
  {
    id: 'woven-canvas',
    labelKey: 'creator.options.materials.wovenCanvas',
    primaryHex: '#8d7a5e',
    shadeHex: '#63533d',
    roughness: 0.92,
    metalness: 0.02,
    trimRoughness: 0.82,
    trimMetalness: 0.08,
    flatShading: true,
  },
  {
    id: 'craft-leather',
    labelKey: 'creator.options.materials.craftLeather',
    primaryHex: '#7e4d30',
    shadeHex: '#54321e',
    roughness: 0.78,
    metalness: 0.06,
    trimRoughness: 0.76,
    trimMetalness: 0.12,
    flatShading: true,
  },
  {
    id: 'polished-trim',
    labelKey: 'creator.options.materials.polishedTrim',
    primaryHex: '#4a7f8c',
    shadeHex: '#2f5660',
    roughness: 0.74,
    metalness: 0.08,
    trimRoughness: 0.74,
    trimMetalness: 0.12,
    flatShading: false,
  },
  {
    id: 'mountain-wool',
    labelKey: 'creator.options.materials.mountainWool',
    primaryHex: '#7c6f64',
    shadeHex: '#524840',
    roughness: 0.95,
    metalness: 0.01,
    trimRoughness: 0.86,
    trimMetalness: 0.05,
    flatShading: true,
  },
  {
    id: 'quilted-linen',
    labelKey: 'creator.options.materials.quiltedLinen',
    primaryHex: '#9c927d',
    shadeHex: '#6f6756',
    roughness: 0.89,
    metalness: 0.02,
    trimRoughness: 0.8,
    trimMetalness: 0.07,
    flatShading: true,
  },
  {
    id: 'aged-suede',
    labelKey: 'creator.options.materials.agedSuede',
    primaryHex: '#8c6248',
    shadeHex: '#5e3f2d',
    roughness: 0.84,
    metalness: 0.04,
    trimRoughness: 0.77,
    trimMetalness: 0.1,
    flatShading: true,
  },
] as const;

export const CANONICAL_MITO_APPEARANCE: AvatarAppearance = {
  hairstyle: 'mito-spiky',
  hairColor: 'jet-black',
  faceShape: FACE_SHAPE_DEFAULT,
  eyebrowStyle: 'classic',
  facialFeature: 'none',
  eyeColor: 'breeze-green',
  skinTone: 'warm-peach',
  outfit: 'breeze-jacket',
  outfitColor: 'default',
  outfitPattern: 'solid',
  pantsColor: 'slate-denim',
  backGear: 'explorer-pack',
  footwear: 'trail-boots',
  accessory: 'dario-compass',
  accessoryColor: 'default',
  materialFinish: 'matte-cloth',
  bodyHeight: BODY_HEIGHT_DEFAULT,
  bodyBuild: BODY_BUILD_DEFAULT,
  bodySilhouette: BODY_SILHOUETTE_DEFAULT,
} as const;
