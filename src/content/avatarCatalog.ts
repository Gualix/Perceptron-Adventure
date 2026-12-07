export type HairstyleId =
  | 'mito-spiky'
  | 'short-curly'
  | 'wavy-shoulder'
  | 'braided-crown'
  | 'cropped-fade'
  | 'high-ponytail'
  | 'side-part-bob'
  | 'twin-buns';

export type HairColorId =
  | 'jet-black'
  | 'warm-chestnut'
  | 'copper-rust'
  | 'sunlit-gold'
  | 'silver-mist'
  | 'deep-indigo'
  | 'forest-teal'
  | 'rose-auburn';

export type EyebrowStyleId = 'classic' | 'determined' | 'arched' | 'thick';

export type FacialFeatureId =
  | 'none'
  | 'freckles'
  | 'bandaid'
  | 'rosy-cheeks'
  | 'wind-mark'
  | 'short-beard';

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
  | 'guardian-coat';

export type PantsColorId =
  | 'slate-denim'
  | 'earth-khaki'
  | 'forest-moss'
  | 'charcoal-ink'
  | 'indigo-weave';

export type BackGearId =
  | 'none'
  | 'explorer-pack'
  | 'travel-cape'
  | 'crystal-satchel'
  | 'wind-glider-pack';

export type FootwearId =
  | 'trail-boots'
  | 'wind-sneakers'
  | 'workshop-greaves'
  | 'ranger-moccasins';

export type AccessoryId =
  | 'none'
  | 'wind-goggles'
  | 'dario-compass'
  | 'green-scarf'
  | 'scholar-glasses'
  | 'explorer-hat'
  | 'headband';

export type MaterialFinishId =
  | 'matte-cloth'
  | 'woven-canvas'
  | 'craft-leather'
  | 'polished-trim';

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

export interface AvatarAppearance {
  readonly hairstyle: HairstyleId;
  readonly hairColor: HairColorId;
  readonly eyebrowStyle: EyebrowStyleId;
  readonly facialFeature: FacialFeatureId;
  readonly eyeColor: EyeColorId;
  readonly skinTone: SkinToneId;
  readonly outfit: OutfitId;
  readonly pantsColor: PantsColorId;
  readonly backGear: BackGearId;
  readonly footwear: FootwearId;
  readonly accessory: AccessoryId;
  readonly materialFinish: MaterialFinishId;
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
] as const;

export const HAIR_COLOR_OPTIONS: readonly SwatchOption<HairColorId>[] = [
  {
    id: 'jet-black',
    labelKey: 'creator.options.hairColors.jetBlack',
    primaryHex: '#252830',
    shadeHex: '#15171c',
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
] as const;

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
] as const;

export const BACK_GEAR_OPTIONS: readonly StyleOption<BackGearId>[] = [
  { id: 'none', labelKey: 'creator.options.backGear.none' },
  { id: 'explorer-pack', labelKey: 'creator.options.backGear.explorerPack' },
  { id: 'travel-cape', labelKey: 'creator.options.backGear.travelCape' },
  { id: 'crystal-satchel', labelKey: 'creator.options.backGear.crystalSatchel' },
  { id: 'wind-glider-pack', labelKey: 'creator.options.backGear.windGliderPack' },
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
] as const;

export const ACCESSORY_OPTIONS: readonly StyleOption<AccessoryId>[] = [
  { id: 'none', labelKey: 'creator.options.accessories.none' },
  { id: 'wind-goggles', labelKey: 'creator.options.accessories.windGoggles' },
  { id: 'dario-compass', labelKey: 'creator.options.accessories.darioCompass' },
  { id: 'green-scarf', labelKey: 'creator.options.accessories.greenScarf' },
  { id: 'scholar-glasses', labelKey: 'creator.options.accessories.scholarGlasses' },
  { id: 'explorer-hat', labelKey: 'creator.options.accessories.explorerHat' },
  { id: 'headband', labelKey: 'creator.options.accessories.headband' },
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
] as const;

export const CANONICAL_MITO_APPEARANCE: AvatarAppearance = {
  hairstyle: 'mito-spiky',
  hairColor: 'jet-black',
  eyebrowStyle: 'classic',
  facialFeature: 'none',
  eyeColor: 'breeze-green',
  skinTone: 'warm-peach',
  outfit: 'breeze-jacket',
  pantsColor: 'slate-denim',
  backGear: 'explorer-pack',
  footwear: 'trail-boots',
  accessory: 'dario-compass',
  materialFinish: 'matte-cloth',
} as const;
