import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CANONICAL_MITO_APPEARANCE } from '../content/avatarCatalog';
import { getNpcsForZone } from '../content/narrativeCatalog';
import {
  createAdaptivePerformanceState,
  resolveAdaptivePerformance,
  shouldUpdateShadowMap,
  stepAdaptivePerformanceState,
} from '../core/adaptivePerformance';
import { buildDefaultBlueprintForTerritoryZone } from '../core/worldGenerator';
import { ProceduralAssetManager } from './assetManager';
import {
  applyCozyPainterlySurface,
  createScopedMatteMaterialPool,
  type CozySurfaceVariant,
} from './cozySurfaceMaterials';
import { DIORAMA_PALETTE_THEMES } from './dioramaProps';
import { createMitoRig } from './mitoRigBuilder';
import { buildNimboRig } from './nimboRigBuilder';
import { createProceduralNpcRig } from './npcRigBuilder';
import { buildPixelRig } from './pixelRigBuilder';
import { disposeObject3DTree } from './webglRuntime';
import { buildAldeaBrisaCasaZone } from './zones/aldeaBrisaCasaZone';
import { buildAldeaBrisaPlazaZone } from './zones/aldeaBrisaPlazaZone';
import { buildBosqueDatosZone } from './zones/bosqueDatosZone';
import { buildGeneratedWorldZone } from './zones/generatedWorldZone';
import { buildSenderoCristalesZone } from './zones/senderoCristalesZone';
import type { ZoneBuildContext } from './zones/types';

interface SceneAuditMetrics {
  drawCalls: number;
  uniqueMaterials: number;
  shadowCasters: number;
  shadowTriangles: number;
  cozyShaderProgramKeys: Set<string>;
}

function auditSceneTree(root: THREE.Object3D): SceneAuditMetrics {
  let drawCalls = 0;
  let shadowCasters = 0;
  let shadowTriangles = 0;
  const materials = new Set<THREE.Material>();
  const cozyShaderProgramKeys = new Set<string>();

  root.traverseVisible((obj) => {
    if (!(
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.InstancedMesh ||
      obj instanceof THREE.Points ||
      obj instanceof THREE.LineSegments
    )) {
      return;
    }
    drawCalls += 1;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      materials.add(mat);
      if (
        mat.userData?.cozySurfaceVariant &&
        typeof mat.customProgramCacheKey === 'function'
      ) {
        const key = mat.customProgramCacheKey();
        if (key.startsWith('perceptron-cozy-surface:')) {
          cozyShaderProgramKeys.add(key);
        }
      }
    }

    if (
      obj.castShadow &&
      (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh)
    ) {
      shadowCasters += 1;
      const geo = obj.geometry;
      const triPerInstance = geo.index
        ? geo.index.count / 3
        : (geo.getAttribute('position')?.count ?? 0) / 3;
      const count = obj instanceof THREE.InstancedMesh ? obj.count : 1;
      shadowTriangles += Math.round(triPerInstance * count);
    }
  });

  return {
    drawCalls,
    uniqueMaterials: materials.size,
    shadowCasters,
    shadowTriangles,
    cozyShaderProgramKeys,
  };
}

function assertStrictMatteCompliance(root: THREE.Object3D, label: string): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        assert.ok(
          mat.roughness >= 0.72,
          `${label} mesh "${obj.name}" violates matte roughness (${mat.roughness})`
        );
        assert.ok(
          mat.metalness <= 0.16,
          `${label} mesh "${obj.name}" violates matte metalness (${mat.metalness})`
        );
      }
    }
  });
}

test('Performance Audit: Cozy shader program cache deduplicates across uniform variations (<= 6 programs)', () => {
  const variants: CozySurfaceVariant[] = [
    'cozy_meadow',
    'cozy_dirt_path',
    'cozy_stone',
    'cozy_foliage',
    'cozy_facade',
  ];
  const keys = new Set<string>();
  const created: THREE.MeshStandardMaterial[] = [];

  for (const variant of variants) {
    for (const detailStrength of [0.15, 0.35, 0.65]) {
      for (const mossStrength of [0.0, 0.25, 0.55]) {
        const mat = new THREE.MeshStandardMaterial({
          color: '#ffffff',
          roughness: 0.9,
          metalness: 0.02,
          flatShading: true,
        });
        applyCozyPainterlySurface(mat, variant, {
          detailStrength,
          mossStrength,
          useTerrainSplat: variant === 'cozy_meadow' && detailStrength > 0.5,
        });
        keys.add(mat.customProgramCacheKey());
        created.push(mat);
      }
    }
  }

  for (const mat of created) {
    mat.dispose();
  }

  // 5 base variants + 1 terrain splat variant = 6 max compiled Cozy shader programs
  assert.ok(
    keys.size <= 6,
    `Expected <= 6 deduplicated Cozy shader program keys, got ${keys.size}: ${[...keys].join(', ')}`
  );

  // Scoped matte material pool deduplicates identical specs cleanly
  const pool = createScopedMatteMaterialPool();
  const a = pool.get({ color: '#d9a468', roughness: 0.9, metalness: 0.02 });
  const b = pool.get({ color: '#d9a468', roughness: 0.9, metalness: 0.02 });
  const c = pool.get({ color: '#6b9a42', roughness: 0.9, metalness: 0.02 });
  assert.strictEqual(
    a,
    b,
    'Identical matte specs should return the exact same Material instance'
  );
  assert.notStrictEqual(
    a,
    c,
    'Different colors should produce distinct Material instances'
  );
  assert.equal(pool.size, 2);
  a.dispose();
  c.dispose();
});

function makeZoneCtx(
  assetManager: ProceduralAssetManager,
  scopeId: string
): ZoneBuildContext {
  return {
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: false,
  };
}

test('Performance Audit: all 5 zones stay strictly under draw-call, shader, and shadow-pass budgets', () => {
  const assets = new ProceduralAssetManager();

  // 1. Aldea Brisa Plaza
  const aldeaScope = 'zone:aldea_brisa_plaza';
  const aldea = buildAldeaBrisaPlazaZone(makeZoneCtx(assets, aldeaScope));
  const aldeaMetrics = auditSceneTree(aldea.root);
  assert.ok(
    aldeaMetrics.drawCalls <= 68,
    `Aldea Brisa drawCalls should be <= 68, got ${aldeaMetrics.drawCalls}`
  );
  assert.ok(
    aldeaMetrics.cozyShaderProgramKeys.size <= 6,
    `Aldea Brisa Cozy shader programs should be <= 6, got ${aldeaMetrics.cozyShaderProgramKeys.size}`
  );
  assert.ok(
    aldeaMetrics.shadowTriangles <= 86000,
    `Aldea Brisa shadow triangles should be <= 86000 after micro-shadow pruning, got ${aldeaMetrics.shadowTriangles}`
  );

  // Verify micro-shadow pruning on Aldea water ecosystem, shore boulders, and under-island cliff
  for (const prunedName of [
    'AldeaBrisaAquaticEcosystem',
    'AldeaBrisaShoreBoulders',
    'AldeaBrisaWatertightCliff',
  ]) {
    const obj = aldea.root.getObjectByName(prunedName);
    if (obj) {
      assert.equal(
        obj.castShadow,
        false,
        `Expected ${prunedName} to have castShadow === false`
      );
    }
  }
  aldea.dispose();
  assets.disposeScope(aldeaScope);

  // 2. Casa de Mito
  const casaScope = 'zone:aldea_brisa_casa';
  const casa = buildAldeaBrisaCasaZone(makeZoneCtx(assets, casaScope));
  const casaMetrics = auditSceneTree(casa.root);
  assert.ok(
    casaMetrics.drawCalls <= 46,
    `Casa de Mito drawCalls should be <= 46, got ${casaMetrics.drawCalls}`
  );
  assert.ok(
    casaMetrics.shadowCasters <= 12,
    `Casa de Mito shadow casters should be <= 12, got ${casaMetrics.shadowCasters}`
  );
  casa.dispose();
  assets.disposeScope(casaScope);

  // 3. Sendero de Cristales
  const senderoScope = 'zone:sendero_cristales';
  const sendero = buildSenderoCristalesZone(makeZoneCtx(assets, senderoScope));
  const senderoMetrics = auditSceneTree(sendero.root);
  assert.ok(
    senderoMetrics.drawCalls <= 46,
    `Sendero Cristales drawCalls should be <= 46, got ${senderoMetrics.drawCalls}`
  );
  assert.ok(
    senderoMetrics.shadowCasters <= 18,
    `Sendero Cristales shadow casters should be <= 18, got ${senderoMetrics.shadowCasters}`
  );
  const senderoEco = sendero.root.getObjectByName('SenderoAquaticEcosystem');
  if (senderoEco) {
    assert.equal(senderoEco.castShadow, false);
  }
  sendero.dispose();
  assets.disposeScope(senderoScope);

  // 4. Bosque de Datos
  const bosqueScope = 'zone:bosque_datos';
  const bosque = buildBosqueDatosZone(makeZoneCtx(assets, bosqueScope));
  const bosqueMetrics = auditSceneTree(bosque.root);
  assert.ok(
    bosqueMetrics.drawCalls <= 30,
    `Bosque de Datos drawCalls should be <= 30, got ${bosqueMetrics.drawCalls}`
  );
  assert.ok(
    bosqueMetrics.shadowCasters <= 10,
    `Bosque de Datos shadow casters should be <= 10, got ${bosqueMetrics.shadowCasters}`
  );
  bosque.dispose();
  assets.disposeScope(bosqueScope);

  // 5. Generated World (breeze_plaza blueprint)
  const blueprint = buildDefaultBlueprintForTerritoryZone('aldea_brisa_plaza');
  const genScope = `zone:generated:${blueprint.id}`;
  const gen = buildGeneratedWorldZone({
    zoneId: 'aldea_brisa_plaza',
    blueprint,
    ctx: makeZoneCtx(assets, genScope),
  });
  const genMetrics = auditSceneTree(gen.root);
  assert.ok(
    genMetrics.drawCalls <= 58,
    `Generated World drawCalls should be <= 58, got ${genMetrics.drawCalls}`
  );
  assert.ok(
    genMetrics.cozyShaderProgramKeys.size <= 6,
    `Generated World Cozy shader programs should be <= 6, got ${genMetrics.cozyShaderProgramKeys.size}`
  );
  const genEco = gen.root.getObjectByName('GeneratedAquaticEcosystem');
  if (genEco) {
    assert.equal(genEco.castShadow, false);
  }
  gen.root.traverse((obj) => {
    if (obj.name.startsWith('GeneratedCozyPathFlagstones_')) {
      assert.equal(
        obj.castShadow,
        false,
        `Expected flat flagstones "${obj.name}" to have castShadow === false`
      );
    }
  });
  gen.dispose();
  assets.disposeScope(genScope);
});

test('Performance Audit: Mito, NPCs, Nimbo, Pixel and full live Aldea combined scene stay well below 150 DC', () => {
  const assets = new ProceduralAssetManager();
  const liveRoot = new THREE.Group();

  const aldeaScope = 'zone:aldea_brisa_plaza';
  const aldea = buildAldeaBrisaPlazaZone(makeZoneCtx(assets, aldeaScope));
  liveRoot.add(aldea.root);

  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);
  const mitoMetrics = auditSceneTree(mito.root);
  assert.ok(
    mitoMetrics.drawCalls <= 40,
    `Mito consolidated drawCalls should be <= 40, got ${mitoMetrics.drawCalls}`
  );
  assert.ok(
    mitoMetrics.uniqueMaterials <= 28,
    `Mito unique materials should be <= 28, got ${mitoMetrics.uniqueMaterials}`
  );
  assertStrictMatteCompliance(mito.root, 'Mito');
  liveRoot.add(mito.root);

  const aldeaNpcs = getNpcsForZone('aldea_brisa_plaza');
  const npcRigs = aldeaNpcs.map((def) => createProceduralNpcRig(def));
  for (const npc of npcRigs) {
    const npcMetrics = auditSceneTree(npc.root);
    assert.ok(
      npcMetrics.drawCalls <= 22,
      `NPC "${npc.npcId}" drawCalls should be <= 22, got ${npcMetrics.drawCalls}`
    );
    assert.ok(
      npcMetrics.shadowCasters <= 7,
      `NPC "${npc.npcId}" shadow casters should be <= 7, got ${npcMetrics.shadowCasters}`
    );
    assertStrictMatteCompliance(npc.root, `NPC:${npc.npcId}`);
    liveRoot.add(npc.root);
  }

  const nimbo = buildNimboRig();
  const nimboMetrics = auditSceneTree(nimbo.root);
  assert.ok(
    nimboMetrics.drawCalls <= 3,
    `Nimbo Form 1 visible drawCalls should be <= 3, got ${nimboMetrics.drawCalls}`
  );
  assert.equal(
    nimboMetrics.shadowCasters,
    1,
    'Only Nimbo primary body should cast shadow'
  );
  assertStrictMatteCompliance(nimbo.root, 'Nimbo');
  liveRoot.add(nimbo.root);

  const pixel = buildPixelRig();
  const pixelMetrics = auditSceneTree(pixel.root);
  assert.ok(
    pixelMetrics.drawCalls <= 3,
    `Pixel Form 1 visible drawCalls should be <= 3, got ${pixelMetrics.drawCalls}`
  );
  assert.equal(
    pixelMetrics.shadowCasters,
    1,
    'Only Pixel primary body should cast shadow'
  );
  assertStrictMatteCompliance(pixel.root, 'Pixel');
  liveRoot.add(pixel.root);

  const combined = auditSceneTree(liveRoot);
  assert.ok(
    combined.drawCalls < 150,
    `Combined live Aldea + Mito + NPCs + Nimbo + Pixel must stay < 150 DC, got ${combined.drawCalls}`
  );
  assert.ok(
    combined.drawCalls <= 132,
    `Combined live Aldea scene should have >= 18 DC headroom below 150, got ${combined.drawCalls}`
  );

  // Clean up deterministically
  nimbo.dispose();
  pixel.dispose();
  for (const npc of npcRigs) {
    disposeObject3DTree(npc.root);
  }
  disposeObject3DTree(mito.root);
  aldea.dispose();
  assets.disposeScope(aldeaScope);
});

test('Performance Audit: adaptive 60+ FPS governor handles hysteresis, spike rejection, software WebGL, and shadow stride', () => {
  let state = createAdaptivePerformanceState();
  assert.equal(state.tier, 0);

  // 1. Spike rejection (> 250 ms tab switch / shader compile pause must not mutate EMA or tier)
  const afterSpike = stepAdaptivePerformanceState(state, 420, false);
  assert.equal(afterSpike.tier, 0);
  assert.equal(afterSpike.sampleCount, 0);
  assert.equal(afterSpike.frameCounter, 1);

  // 2. Software WebGL stays bypassed at tier 0
  let swState = state;
  for (let i = 0; i < 200; i += 1) {
    swState = stepAdaptivePerformanceState(swState, 40, true);
  }
  assert.equal(swState.tier, 0);
  const swRes = resolveAdaptivePerformance(swState, {
    preset: 'high',
    devicePixelRatio: 2,
    isSoftwareWebGL: true,
  });
  assert.equal(swRes.effectivePixelRatio, 1);
  assert.equal(swRes.shadowMapSize, 0);

  // 3. Sustained slow integrated GPU frames (~24 ms = 41 FPS) step down smoothly 0 -> 1 -> 2 -> 3
  for (let i = 0; i < 400; i += 1) {
    state = stepAdaptivePerformanceState(state, 24, false);
  }
  assert.equal(
    state.tier,
    3,
    `Expected tier 3 under sustained 24 ms frames, got ${state.tier}`
  );

  const tier3Res = resolveAdaptivePerformance(state, {
    preset: 'high',
    devicePixelRatio: 2,
    isSoftwareWebGL: false,
  });
  assert.equal(tier3Res.shadowUpdateStride, 2);
  assert.equal(tier3Res.shadowMapSize, 1024);
  assert.ok(tier3Res.effectivePixelRatio <= 0.85);
  assert.ok(tier3Res.particleScale < 1);

  // Shadow update stride skips odd frames unless forceDirty is set
  assert.equal(shouldUpdateShadowMap(2, 2, false), true);
  assert.equal(shouldUpdateShadowMap(3, 2, false), false);
  assert.equal(shouldUpdateShadowMap(3, 2, true), true);

  // 4. Sustained fast frames (10 ms = 100 FPS) recover smoothly back to tier 0
  for (let i = 0; i < 1500; i += 1) {
    state = stepAdaptivePerformanceState(state, 10, false);
  }
  assert.equal(
    state.tier,
    0,
    `Expected recovery back to tier 0 at 10 ms frames, got ${state.tier}`
  );

  const tier0Res = resolveAdaptivePerformance(state, {
    preset: 'high',
    devicePixelRatio: 2,
    isSoftwareWebGL: false,
  });
  assert.equal(tier0Res.shadowUpdateStride, 1);
  assert.equal(tier0Res.shadowMapSize, 2048);
  assert.equal(tier0Res.effectivePixelRatio, 2);
});
