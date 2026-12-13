import test from 'node:test';
import assert from 'node:assert/strict';
import { CustomNpcDefinitionSchema } from '../../packages/contracts/src/index';
import { CANONICAL_MITO_APPEARANCE } from '../content/avatarCatalog';
import {
  ALDEA_BRISA_NARRATIVE_CATALOG,
  getNpcsForZone,
} from '../content/narrativeCatalog';
import { LOCALE_CATALOGS } from '../content/locales';
import { translateKey } from './i18n';
import {
  buildEffectiveNarrativeCatalog,
  clearRuntimeCustomNpcs,
  createBlankCustomNpc,
  customNpcToDialogueTree,
  customNpcToRuntimeNpcDef,
  randomizeCustomNpcAppearance,
  removeRuntimeCustomNpc,
  resolveNpcModularAppearance,
  sanitizeNpcIdSlug,
  upsertRuntimeCustomNpc,
} from './npcStudio';
import { selectNpcDialogueTree } from './narrativeEngine';

test('translateKey resolves literal: prefixed admin text with template interpolation', () => {
  assert.equal(
    translateKey(LOCALE_CATALOGS, 'es', 'literal:¡Hola, {{playerName}}!', {
      playerName: 'Mito',
    }),
    '¡Hola, Mito!'
  );
  assert.equal(translateKey(LOCALE_CATALOGS, 'en', 'literal:Tarek'), 'Tarek');
});

test('createBlankCustomNpc and randomizeCustomNpcAppearance produce valid unique NPCs', () => {
  const npc = createBlankCustomNpc(42, 'bosque_datos');
  assert.equal(npc.zoneId, 'bosque_datos');
  assert.ok(npc.name.length >= 1);
  assert.ok(npc.dialogue.choices.length >= 1);

  const randomized = randomizeCustomNpcAppearance(npc, 9991);
  assert.equal(randomized.id, npc.id);
  assert.ok(randomized.palette.bodyScale.height >= 0.8);
  assert.ok(randomized.palette.bodyScale.height <= 1.24);
  assert.ok(randomized.palette.bodyScale.width >= 0.78);
  assert.ok(randomized.palette.bodyScale.width <= 1.28);
  assert.ok(randomized.palette.modularAppearance);
  assert.equal(sanitizeNpcIdSlug('  Profesor Solís! '), 'npc_profesor_solis');
});

test('runtime custom NPC registry merges new and modified NPCs into NarrativeCatalog and zones', () => {
  clearRuntimeCustomNpcs();
  try {
    const custom = {
      ...createBlankCustomNpc(101, 'sendero_cristales'),
      id: 'npc_tarek_custom',
      name: 'Tarek',
      role: 'Vigía de Cristales',
      personality: 'calm_guardian' as const,
      storyChapter: 'acto_1_costa' as const,
    };

    const runtimeDef = customNpcToRuntimeNpcDef(custom);
    assert.equal(runtimeDef.id, 'npc_tarek_custom');
    assert.equal(runtimeDef.zoneId, 'sendero_cristales');
    assert.equal(runtimeDef.palette.personality, 'calm_guardian');

    const dlgTree = customNpcToDialogueTree(custom);
    assert.equal(dlgTree.npcId, 'npc_tarek_custom');
    assert.ok(dlgTree.nodes.greet);

    upsertRuntimeCustomNpc(custom);
    const effective = buildEffectiveNarrativeCatalog(ALDEA_BRISA_NARRATIVE_CATALOG);
    assert.equal(effective.npcs.length, ALDEA_BRISA_NARRATIVE_CATALOG.npcs.length + 1);
    assert.ok(
      getNpcsForZone('sendero_cristales').some((n) => n.id === 'npc_tarek_custom')
    );
    assert.equal(
      selectNpcDialogueTree(effective, 'npc_tarek_custom', {})?.id,
      dlgTree.id
    );

    // Override canonical Alma without losing her canonical count or quests
    const almaOverride = {
      ...createBlankCustomNpc(202, 'aldea_brisa_casa'),
      id: 'npc_alma',
      name: 'Alma (Renovada)',
      role: 'Maestra de Aldea Brisa',
      isCanonicalOverride: true,
    };
    upsertRuntimeCustomNpc(almaOverride);
    const afterOverride = buildEffectiveNarrativeCatalog(ALDEA_BRISA_NARRATIVE_CATALOG);
    assert.equal(
      afterOverride.npcs.length,
      ALDEA_BRISA_NARRATIVE_CATALOG.npcs.length + 1
    );
    const almaDef = afterOverride.npcs.find((n) => n.id === 'npc_alma');
    assert.equal(almaDef?.nameKey, 'literal:Alma (Renovada)');

    assert.equal(removeRuntimeCustomNpc('npc_tarek_custom'), true);
    assert.equal(
      getNpcsForZone('sendero_cristales').some((n) => n.id === 'npc_tarek_custom'),
      false
    );
  } finally {
    clearRuntimeCustomNpcs();
  }
});

test('CustomNpcDefinitionSchema validates widened proportions, full modularAppearance parity, and legacy NPC backward compatibility', () => {
  const base = createBlankCustomNpc(777, 'aldea_brisa_plaza');
  const modularNpc = {
    ...base,
    palette: {
      ...base.palette,
      bodyScale: { height: 1.24, width: 1.28 },
      modularAppearance: {
        ...CANONICAL_MITO_APPEARANCE,
        hairstyle: 'layered-wolf' as const,
        outfit: 'ranger-parka' as const,
        outfitColor: 'cobalt-sky' as const,
        outfitPattern: 'chevron-trail' as const,
        backGear: 'wind-glider-pack' as const,
        footwear: 'ridge-sandals' as const,
        accessory: 'headband' as const,
        accessoryColor: 'brass-gold' as const,
        materialFinish: 'mountain-wool' as const,
        bodyHeight: 1.24,
        bodyBuild: 1.28,
      },
    },
  };

  const parsedModular = CustomNpcDefinitionSchema.parse(modularNpc);
  assert.equal(parsedModular.palette.bodyScale.height, 1.24);
  assert.equal(parsedModular.palette.bodyScale.width, 1.28);
  assert.equal(parsedModular.palette.modularAppearance?.hairstyle, 'layered-wolf');
  assert.equal(parsedModular.palette.modularAppearance?.backGear, 'wind-glider-pack');
  assert.equal(parsedModular.palette.modularAppearance?.bodyHeight, 1.24);
  assert.equal(parsedModular.palette.modularAppearance?.bodyBuild, 1.28);

  const runtimeModular = customNpcToRuntimeNpcDef(parsedModular);
  assert.equal(runtimeModular.palette.modularAppearance?.outfit, 'ranger-parka');
  assert.equal(runtimeModular.palette.modularAppearance?.bodyBuild, 1.28);

  // Legacy NPC record without modularAppearance stays valid and resolves cleanly via resolveNpcModularAppearance
  const legacyPalette = { ...base.palette };
  delete legacyPalette.modularAppearance;
  const legacyNpc = {
    ...base,
    palette: {
      ...legacyPalette,
      bodyScale: { height: 0.82, width: 0.8 },
    },
  };
  const parsedLegacy = CustomNpcDefinitionSchema.parse(legacyNpc);
  assert.equal(parsedLegacy.palette.modularAppearance, undefined);
  const resolved = resolveNpcModularAppearance(parsedLegacy.palette);
  assert.equal(resolved.bodyHeight, 0.82);
  assert.equal(resolved.bodyBuild, 0.8);
});
