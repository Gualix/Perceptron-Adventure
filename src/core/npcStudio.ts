/**
 * Pure domain module for Admin NPC Studio & Persistent Narrative NPCs.
 *
 * Strictly framework-agnostic: zero React, DOM, network, or Three.js imports.
 * Converts persisted CustomNpcDefinition records into live NpcDef + DialogueTreeDef
 * entries merged seamlessly into the game's NarrativeCatalog.
 */

import {
  CustomNpcDefinitionSchema,
  type CustomNpcDefinition,
  type CustomNpcPalette,
  type CustomNpcStoryChapter,
} from '../../packages/contracts/src/index';
import {
  HAIR_COLOR_OPTIONS,
  OUTFIT_COLOR_OPTIONS,
  SKIN_TONE_OPTIONS,
  type AccessoryId,
  type AvatarAppearance,
  type HairstyleId,
  type OutfitId,
} from '../content/avatarCatalog';
import {
  clampBodyBuild,
  clampBodyHeight,
  createRandomizedAppearance,
  sanitizeAppearance,
} from './avatar';
import { LITERAL_TEXT_PREFIX } from './i18n';
import type {
  DialogueChoiceDef,
  DialogueNodeDef,
  DialogueTreeDef,
  NarrativeCatalog,
  NpcDef,
  NpcEarringStyle,
  NpcEyewearStyle,
  NpcHairStyle,
  NpcOutfitStyle,
  NpcPersonalityId,
} from './narrativeEngine';
import { isWorldZoneId, type WorldZoneId } from './worldManifest';

export const NPC_HAIR_STYLES: readonly NpcHairStyle[] = [
  'bun',
  'bob',
  'short_silver_crop',
  'braid',
  'spiky',
] as const;

export const NPC_OUTFIT_STYLES: readonly NpcOutfitStyle[] = [
  'artisan_tunic',
  'cardigan_blouse',
  'coat',
  'vest',
] as const;

export const NPC_EYEWEAR_STYLES: readonly NpcEyewearStyle[] = [
  'none',
  'half_rim_glasses',
  'round_glasses',
] as const;

export const NPC_EARRING_STYLES: readonly NpcEarringStyle[] = [
  'none',
  'gold_hoops',
  'studs',
] as const;

export const NPC_PROP_KINDS: readonly ('none' | 'lantern_charm' | 'archivist_tablet')[] =
  ['none', 'lantern_charm', 'archivist_tablet'] as const;

export const NPC_PERSONALITIES: readonly NpcPersonalityId[] = [
  'warm_artisan',
  'wise_scholar',
  'energetic_scout',
  'calm_guardian',
] as const;

export const NPC_STORY_CHAPTERS: readonly CustomNpcStoryChapter[] = [
  'prologo',
  'acto_1_costa',
  'acto_2_bosques',
  'acto_3_cumbres',
  'acto_4_nucleo',
  'secundaria',
] as const;

export const NPC_PRESET_TRAITS: readonly string[] = [
  'curioso',
  'protector',
  'inventivo',
  'sereno',
  'valiente',
  'sabio',
  'alegre',
  'reservado',
  'cartógrafo',
  'artesano',
] as const;

export const NPC_SKIN_SWATCHES: readonly string[] = [
  '#f0cfb4',
  '#e2b694',
  '#d9a57c',
  '#c48a62',
  '#9e6844',
  '#75482c',
] as const;

export const NPC_HAIR_SWATCHES: readonly string[] = [
  '#2f3136',
  '#3f2e28',
  '#6c3f28',
  '#b85c2d',
  '#c89c4c',
  '#7b8896',
  '#455c78',
  '#5e3a5c',
] as const;

export const NPC_CLOTH_SWATCHES: readonly string[] = [
  '#326c68',
  '#23272e',
  '#355c82',
  '#7b3f36',
  '#4c6e3c',
  '#6e4d7a',
  '#8c6a3e',
  '#b86246',
  '#c3c7cc',
  '#d4b262',
] as const;

const RANDOM_NAMES: readonly string[] = [
  'Tarek',
  'Lira',
  'Soren',
  'Nadia',
  'Kael',
  'Mina',
  'Bram',
  'Yuki',
  'Asha',
  'Mateo',
] as const;

const RANDOM_ROLES: readonly string[] = [
  'Cartógrafo del Viento',
  'Artesana de Cristales',
  'Vigia del Puente',
  'Cronista Errante',
  'Mecánico de Turbinas',
  'Botánica del Bosque',
] as const;

function literalKey(text: string): string {
  return `${LITERAL_TEXT_PREFIX}${text}`;
}

function hexToRgbTuple(hex: string): readonly [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [128, 128, 128];
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 128,
    Number.isFinite(g) ? g : 128,
    Number.isFinite(b) ? b : 128,
  ];
}

function findNearestOptionId<TId extends string>(
  hex: string,
  options: readonly { readonly id: TId; readonly primaryHex: string }[],
  fallback: TId
): TId {
  const [r, g, b] = hexToRgbTuple(hex);
  let bestId = fallback;
  let bestDist = Infinity;
  for (const opt of options) {
    if (!opt.primaryHex || !opt.primaryHex.startsWith('#')) continue;
    const [or, og, ob] = hexToRgbTuple(opt.primaryHex);
    const dist = (r - or) ** 2 + (g - og) ** 2 + (b - ob) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      bestId = opt.id;
    }
  }
  return bestId;
}

/**
 * Derives a complete modular AvatarAppearance from an NPC's palette, preserving
 * existing modularAppearance when present or mapping legacy NPC fields seamlessly.
 */
export function resolveNpcModularAppearance(palette: CustomNpcPalette): AvatarAppearance {
  if (palette.modularAppearance) {
    return sanitizeAppearance({
      ...palette.modularAppearance,
      bodyHeight: palette.bodyScale.height,
      bodyBuild: palette.bodyScale.width,
    });
  }

  const hairstyleMap: Record<NpcHairStyle, HairstyleId> = {
    bun: 'half-up-braid',
    bob: 'side-part-bob',
    short_silver_crop: 'cropped-fade',
    braid: 'twin-braids',
    spiky: 'mito-spiky',
  };
  const outfitMap: Record<NpcOutfitStyle, OutfitId> = {
    artisan_tunic: 'cartographer-tunic',
    cardigan_blouse: 'scholar-robe',
    coat: 'guardian-coat',
    vest: 'sky-vest',
  };
  const accessory: AccessoryId =
    palette.eyewear === 'half_rim_glasses' || palette.eyewear === 'round_glasses'
      ? 'scholar-glasses'
      : palette.earrings === 'gold_hoops' || palette.earrings === 'studs'
        ? 'crystal-earrings'
        : 'none';

  return sanitizeAppearance({
    hairstyle: hairstyleMap[palette.hairStyle] ?? 'mito-spiky',
    hairColor: findNearestOptionId(palette.hairHex, HAIR_COLOR_OPTIONS, 'dark-espresso'),
    eyebrowStyle: 'classic',
    facialFeature: 'none',
    eyeColor: 'breeze-green',
    skinTone: findNearestOptionId(palette.skinHex, SKIN_TONE_OPTIONS, 'warm-peach'),
    outfit: outfitMap[palette.outfitStyle] ?? 'cartographer-tunic',
    outfitColor: findNearestOptionId(
      palette.tunicHex,
      OUTFIT_COLOR_OPTIONS.filter((o) => o.id !== 'default'),
      'default'
    ),
    outfitPattern: 'solid',
    pantsColor: 'slate-denim',
    backGear:
      palette.propKind === 'lantern_charm'
        ? 'lantern-camp-pack'
        : palette.propKind === 'archivist_tablet'
          ? 'cartographer-scroll-pack'
          : 'none',
    footwear: 'trail-boots',
    accessory,
    accessoryColor: 'default',
    materialFinish: 'matte-cloth',
    bodyHeight: clampBodyHeight(palette.bodyScale.height),
    bodyBuild: clampBodyBuild(palette.bodyScale.width),
  });
}

export function sanitizeNpcIdSlug(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const base = cleaned.length >= 2 ? cleaned : 'viajero';
  return base.startsWith('npc_') ? base : `npc_${base}`;
}

export function createBlankCustomNpc(
  seed: number = Date.now(),
  zoneId: WorldZoneId = 'aldea_brisa_plaza'
): CustomNpcDefinition {
  const s = Math.abs(Math.floor(seed)) || 1;
  const suffix = (s % 9000) + 1000;
  const name = RANDOM_NAMES[s % RANDOM_NAMES.length]!;
  const role = RANDOM_ROLES[s % RANDOM_ROLES.length]!;

  return CustomNpcDefinitionSchema.parse({
    schemaVersion: 1,
    id: `npc_${name.toLowerCase()}_${suffix}`,
    name,
    role,
    bio: 'Habitante del Archipiélago Sintético con una historia propia que compartir con {{playerName}}.',
    personality: NPC_PERSONALITIES[s % NPC_PERSONALITIES.length]!,
    traits: [NPC_PRESET_TRAITS[s % NPC_PRESET_TRAITS.length]!],
    storyChapter: 'prologo',
    zoneId,
    position: [-2.4, 2.2],
    yawDegrees: 25,
    palette: {
      skinHex: NPC_SKIN_SWATCHES[s % NPC_SKIN_SWATCHES.length]!,
      hairHex: NPC_HAIR_SWATCHES[s % NPC_HAIR_SWATCHES.length]!,
      tunicHex: NPC_CLOTH_SWATCHES[s % NPC_CLOTH_SWATCHES.length]!,
      accentHex: NPC_CLOTH_SWATCHES[(s + 3) % NPC_CLOTH_SWATCHES.length]!,
      trimHex: '#d4b262',
      bootHex: '#4a3525',
      hairStyle: NPC_HAIR_STYLES[s % NPC_HAIR_STYLES.length]!,
      outfitStyle: NPC_OUTFIT_STYLES[s % NPC_OUTFIT_STYLES.length]!,
      eyewear: NPC_EYEWEAR_STYLES[s % NPC_EYEWEAR_STYLES.length]!,
      earrings: NPC_EARRING_STYLES[s % NPC_EARRING_STYLES.length]!,
      propKind: NPC_PROP_KINDS[s % NPC_PROP_KINDS.length]!,
      bodyScale: { height: 1.0, width: 1.0 },
      modularAppearance: {
        ...createRandomizedAppearance(s),
        bodyHeight: 1.0,
        bodyBuild: 1.0,
      },
    },
    dialogue: {
      greeting:
        '¡Hola, {{playerName}}! Me alegra verte por aquí. ¿En qué puedo ayudarte hoy?',
      choices: [
        {
          id: 'choice_story',
          label: 'Cuéntame sobre este lugar.',
          reply:
            'Cada isla del Archipiélago conserva ecos de antiguas expediciones. Si observas bien los cristales, encontrarás pistas valiosas.',
        },
        {
          id: 'choice_advice',
          label: '¿Tienes algún consejo para el viaje?',
          reply:
            'Mantén siempre a tu equipo de Primarios en sintonía y revisa el Taller cuando reúnas piezas nuevas.',
        },
      ],
    },
    isCanonicalOverride: false,
  });
}

export function randomizeCustomNpcAppearance(
  npc: CustomNpcDefinition,
  seed: number = Date.now()
): CustomNpcDefinition {
  const s = Math.abs(Math.floor(seed)) || 7;
  const pick = <T>(arr: readonly T[], offset: number): T =>
    arr[(s + offset * 17) % arr.length]!;
  const height = clampBodyHeight(0.86 + (s % 33) / 100);
  const width = clampBodyBuild(0.84 + ((s >> 3) % 37) / 100);
  const randomizedModular = createRandomizedAppearance(s);

  return CustomNpcDefinitionSchema.parse({
    ...npc,
    personality: pick(NPC_PERSONALITIES, 1),
    palette: {
      ...npc.palette,
      skinHex: pick(NPC_SKIN_SWATCHES, 2),
      hairHex: pick(NPC_HAIR_SWATCHES, 3),
      tunicHex: pick(NPC_CLOTH_SWATCHES, 4),
      accentHex: pick(NPC_CLOTH_SWATCHES, 5),
      trimHex: pick(NPC_CLOTH_SWATCHES, 6),
      bootHex: s % 2 === 0 ? '#4a3525' : '#353840',
      hairStyle: pick(NPC_HAIR_STYLES, 7),
      outfitStyle: pick(NPC_OUTFIT_STYLES, 8),
      eyewear: pick(NPC_EYEWEAR_STYLES, 9),
      earrings: pick(NPC_EARRING_STYLES, 10),
      propKind: pick(NPC_PROP_KINDS, 11),
      bodyScale: { height, width },
      modularAppearance: {
        ...randomizedModular,
        bodyHeight: height,
        bodyBuild: width,
      },
    },
  });
}

export function canonicalNpcToCustomDefinition(
  npcDef: NpcDef,
  resolvedName: string,
  resolvedRole: string,
  defaultGreeting: string
): CustomNpcDefinition {
  const yawDegrees = Math.max(
    -180,
    Math.min(180, Math.round((npcDef.yawRadians * 180) / Math.PI))
  );
  return CustomNpcDefinitionSchema.parse({
    schemaVersion: 1,
    id: npcDef.id,
    name: resolvedName,
    role: resolvedRole,
    bio: '',
    personality: npcDef.palette.personality ?? 'warm_artisan',
    traits: [],
    storyChapter: 'prologo',
    zoneId: npcDef.zoneId,
    position: [npcDef.position[0], npcDef.position[1]],
    yawDegrees,
    palette: {
      skinHex: npcDef.palette.skinHex,
      hairHex: npcDef.palette.hairHex,
      hairHighlightHex: npcDef.palette.hairHighlightHex,
      tunicHex: npcDef.palette.tunicHex,
      accentHex: npcDef.palette.accentHex,
      trimHex: npcDef.palette.trimHex,
      bootHex: npcDef.palette.bootHex,
      hairStyle: npcDef.palette.hairStyle,
      outfitStyle: npcDef.palette.outfitStyle ?? 'artisan_tunic',
      eyewear: npcDef.palette.eyewear ?? 'none',
      earrings: npcDef.palette.earrings ?? 'none',
      propKind: npcDef.palette.propKind,
      bodyScale: npcDef.palette.bodyScale ?? { height: 1, width: 1 },
    },
    dialogue: {
      greeting: defaultGreeting,
      choices: [],
    },
    isCanonicalOverride: true,
  });
}

export function customNpcToRuntimeNpcDef(def: CustomNpcDefinition): NpcDef {
  const safeZone: WorldZoneId = isWorldZoneId(def.zoneId)
    ? def.zoneId
    : 'aldea_brisa_plaza';
  const yawRadians = (def.yawDegrees * Math.PI) / 180;

  return {
    id: def.id,
    nameKey: literalKey(def.name),
    roleKey: literalKey(def.role),
    zoneId: safeZone,
    position: [def.position[0], def.position[1]],
    yawRadians,
    colliderRadius: 0.44,
    interactRadius: 2.0,
    triggerLabelKey: literalKey(def.name),
    triggerActionKey: 'narrative.npcs.alma.triggerAction',
    palette: {
      skinHex: def.palette.skinHex,
      hairHex: def.palette.hairHex,
      hairHighlightHex: def.palette.hairHighlightHex,
      tunicHex: def.palette.tunicHex,
      accentHex: def.palette.accentHex,
      trimHex: def.palette.trimHex,
      bootHex: def.palette.bootHex,
      hairStyle: def.palette.hairStyle,
      outfitStyle: def.palette.outfitStyle,
      eyewear: def.palette.eyewear,
      earrings: def.palette.earrings,
      bodyScale: def.palette.bodyScale,
      personality: def.personality,
      propKind: def.palette.propKind,
      modularAppearance: def.palette.modularAppearance
        ? sanitizeAppearance({
            ...def.palette.modularAppearance,
            bodyHeight: def.palette.bodyScale.height,
            bodyBuild: def.palette.bodyScale.width,
          })
        : undefined,
    },
  };
}

export function customNpcToDialogueTree(def: CustomNpcDefinition): DialogueTreeDef {
  const speakerKey = literalKey(def.name);
  const roleKey = literalKey(def.role);
  const nodes: Record<string, DialogueNodeDef> = {};
  const choices: DialogueChoiceDef[] = [];

  def.dialogue.choices.forEach((choice, idx) => {
    const replyNodeId = `reply_${idx + 1}`;
    choices.push({
      id: choice.id || `choice_${idx + 1}`,
      labelKey: literalKey(choice.label),
      nextNodeId: replyNodeId,
      setFlags: choice.setFlag ? [choice.setFlag] : undefined,
    });
    nodes[replyNodeId] = {
      id: replyNodeId,
      speakerKey,
      roleKey,
      textKey: literalKey(choice.reply),
      nextNodeId: null,
    };
  });

  nodes.greet = {
    id: 'greet',
    speakerKey,
    roleKey,
    textKey: literalKey(def.dialogue.greeting),
    setFlags: def.dialogue.setFlagOnTalk ? [def.dialogue.setFlagOnTalk] : undefined,
    choices: choices.length > 0 ? choices : undefined,
    nextNodeId: choices.length > 0 ? undefined : null,
  };

  return {
    id: `dlg_custom_${def.id}`,
    npcId: def.id,
    priority: def.isCanonicalOverride ? 5 : 10,
    conditions: [],
    startNodeId: 'greet',
    nodes,
  };
}

// ============================================================================
// Runtime Custom NPC Registry (Observable by NarrativeProvider & 3D Zones)
// ============================================================================

type RegistryListener = () => void;

const runtimeCustomNpcs = new Map<string, CustomNpcDefinition>();
const registryListeners = new Set<RegistryListener>();
let runtimeRevision = 0;

function emitRegistryChange(): void {
  runtimeRevision += 1;
  for (const listener of registryListeners) {
    listener();
  }
}

export function getRuntimeCustomNpcRevision(): number {
  return runtimeRevision;
}

export function subscribeRuntimeCustomNpcs(listener: RegistryListener): () => void {
  registryListeners.add(listener);
  return () => {
    registryListeners.delete(listener);
  };
}

export function getRuntimeCustomNpcs(): readonly CustomNpcDefinition[] {
  return [...runtimeCustomNpcs.values()];
}

export function getRuntimeCustomNpcById(npcId: string): CustomNpcDefinition | null {
  return runtimeCustomNpcs.get(npcId) ?? null;
}

export function setRuntimeCustomNpcs(definitions: readonly CustomNpcDefinition[]): void {
  runtimeCustomNpcs.clear();
  for (const def of definitions) {
    const parsed = CustomNpcDefinitionSchema.safeParse(def);
    if (parsed.success) {
      runtimeCustomNpcs.set(parsed.data.id, parsed.data);
    }
  }
  emitRegistryChange();
}

export function upsertRuntimeCustomNpc(definition: CustomNpcDefinition): void {
  const parsed = CustomNpcDefinitionSchema.parse(definition);
  runtimeCustomNpcs.set(parsed.id, parsed);
  emitRegistryChange();
}

export function removeRuntimeCustomNpc(npcId: string): boolean {
  const existed = runtimeCustomNpcs.delete(npcId);
  if (existed) {
    emitRegistryChange();
  }
  return existed;
}

export function clearRuntimeCustomNpcs(): void {
  if (runtimeCustomNpcs.size === 0) return;
  runtimeCustomNpcs.clear();
  emitRegistryChange();
}

/**
 * Merges base canonical NarrativeCatalog with all persisted Admin custom/modified NPCs.
 * - Overrides canonical NPCs in-place (preserving their canonical quests & story dialogues)
 * - Appends brand-new Admin NPCs with their custom dialogue trees
 */
export function buildEffectiveNarrativeCatalog(
  baseCatalog: NarrativeCatalog
): NarrativeCatalog {
  if (runtimeCustomNpcs.size === 0) {
    return baseCatalog;
  }

  const mergedNpcs: NpcDef[] = [];
  const mergedDialogues: DialogueTreeDef[] = [...baseCatalog.dialogues];
  const handledIds = new Set<string>();

  for (const canonical of baseCatalog.npcs) {
    const override = runtimeCustomNpcs.get(canonical.id);
    if (override) {
      handledIds.add(canonical.id);
      const runtimeNpc = customNpcToRuntimeNpcDef(override);
      mergedNpcs.push({
        ...canonical,
        nameKey: runtimeNpc.nameKey,
        roleKey: runtimeNpc.roleKey,
        zoneId: runtimeNpc.zoneId,
        position: runtimeNpc.position,
        yawRadians: runtimeNpc.yawRadians,
        triggerLabelKey: runtimeNpc.triggerLabelKey,
        palette: runtimeNpc.palette,
      });
      // If admin added custom dialogue choices on a canonical override, add fallback tree
      if (override.dialogue.choices.length > 0) {
        mergedDialogues.push(customNpcToDialogueTree(override));
      }
    } else {
      mergedNpcs.push(canonical);
    }
  }

  for (const custom of runtimeCustomNpcs.values()) {
    if (handledIds.has(custom.id)) {
      continue;
    }
    mergedNpcs.push(customNpcToRuntimeNpcDef(custom));
    mergedDialogues.push(customNpcToDialogueTree(custom));
  }

  return {
    version: `${baseCatalog.version}+npcs.${runtimeRevision}`,
    npcs: mergedNpcs,
    dialogues: mergedDialogues,
    quests: baseCatalog.quests,
  };
}
