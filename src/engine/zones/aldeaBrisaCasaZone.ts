import * as THREE from 'three';
import type { WorldBiomeKind } from '../../../packages/contracts/src/index';
import {
  BIOME_INTERIOR_PROFILES,
  computeInteriorVariantStructuralKey,
  DEFAULT_INTERIOR_VARIANT_SEED,
  resolveCozyInteriorVariant,
  type InteriorArchetypeId,
} from '../../core/cozyInteriorThemes';
import type { RenderQualityPreset } from '../../core/engineBenchmark';
import {
  addArmillaryOrbToBatch,
  addBrassHourglassToBatch,
  addCozyTrailingPlantToBatch,
  addCozyWindowToBatch,
  addCraftedBulletinBoardToBatch,
  addCraftedDiningChairToBatch,
  addCraftedDiningTableToBatch,
  addCraftedHollowBookcaseToBatch,
  addCraftedMapStandToBatch,
  addCraftedNightstandToBatch,
  addCraftedStudyDeskToBatch,
  addCraftedTurnedStoolToBatch,
  addCraftedWorkbenchToBatch,
  addMacrameHangingPlantToBatch,
  addMergedWindowSunbeamsToWall,
  addPaintedCeramicPlanterToBatch,
  addPitchedRaftersForNorthWall,
  addPitchedRaftersForSideWall,
  addPitchedRaftersForSouthWall,
  addRug3DFringesToBatch,
  addWovenFirewoodBasketToBatch,
  CozyVertexColorBatch,
  createCozyFireplaceFlameGroup,
  createCozyHangingLantern,
  createCozyInteriorLocalLightRig,
  createCozyInteriorMaterialKit,
  createMergedContactShadowsMesh,
  type ContactShadowRectSpec,
  type CozyBatchedMeshHandle,
} from '../cozyInteriorCatalog';
import { mergeStaticGeometries, type DioramaPaletteTheme } from '../dioramaProps';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

function pushStaticBox(
  bucket: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number
): void {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(x, y, z);
  bucket.push(geo);
}

interface CutawayWallBuckets {
  readonly plaster: THREE.BufferGeometry[];
  readonly glass: THREE.BufferGeometry[];
  readonly vista: THREE.BufferGeometry[];
  readonly solid: CozyVertexColorBatch;
}

function createCutawayWallBuckets(): CutawayWallBuckets {
  return {
    plaster: [],
    glass: [],
    vista: [],
    solid: new CozyVertexColorBatch(),
  };
}

/**
 * Zone 1 (Cozy Low Poly Standard): Casa de Mito — Aldea Brisa.
 *
 * Built on PERCEPTRON's reusable seeded + 5-archetype Cozy Low Poly interior kit
 * (Vivienda / Laboratorio / Taller / Tienda / Biblioteca), preserving the exact
 * 12.4 m × 10.7 m layout, collisions, NPC positions, and interactive triggers while
 * delivering:
 *   - Real localized non-shadow-casting hearth & lantern PointLights on Medium (2) &
 *     High (3), seamlessly dropping to 0 PointLights + boosted warm shaders on Low/SW.
 *   - Batched ambient-occlusion contact shadows beneath furniture & rugs (1 DC).
 *   - Wider soft-seam floorboards, organic baked-AO plaster, scenic time/weather window
 *     vistas, beveled furniture, volumetric textiles, 3D rug fringes, woven firewood
 *     basket, embroidered mantel cloth, brass hourglass, armillary orb, painted ceramic
 *     planters, and hanging macramé foliage — all within ~43 meshes (< 125 DC w/ Mito+NPC).
 */
export function buildAldeaBrisaCasaZone(ctx: ZoneBuildContext): WorldZoneInstance {
  const root = new THREE.Group();
  root.name = 'zone:aldea_brisa_casa';

  const { assetManager, scopeId, theme } = ctx;
  const initialArchetype: InteriorArchetypeId = ctx.interiorArchetype ?? 'home';
  const variantSeed = ctx.interiorVariantSeed ?? DEFAULT_INTERIOR_VARIANT_SEED;
  let activeBiome: WorldBiomeKind | null = ctx.interiorBiome ?? null;
  const interiorModuleOverrides = ctx.interiorModuleOverrides ?? null;
  const variant = resolveCozyInteriorVariant(
    initialArchetype,
    variantSeed,
    interiorModuleOverrides,
    activeBiome
  );
  const structuralKey = computeInteriorVariantStructuralKey(variant);

  const kit = createCozyInteriorMaterialKit(
    initialArchetype,
    variantSeed,
    activeBiome,
    interiorModuleOverrides
  );
  const initialTheme = kit.getTheme();

  // Scalable real localized warm lights (High: 3, Medium: 2, Low/SW: 0 + shader halo boost)
  const localLightRig = createCozyInteriorLocalLightRig(
    initialTheme,
    ctx.quality,
    ctx.isSoftwareWebGL
  );

  let lastSunElevation = 0.52;
  let lastGoldenFactor = 0.25;
  let lastSkyHorizonHex: string | undefined;
  let lastOvercastFactor = 0;
  let activeDioramaTheme = theme;

  const batchedHandles: CozyBatchedMeshHandle[] = [];

  // Exterior meadow & cliff strata materials (synced with diorama palette or active biome)
  const grassMat = new THREE.MeshStandardMaterial({
    color: theme.grassPrimary,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const strataMat = new THREE.MeshStandardMaterial({
    color: theme.strataColors[0],
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });

  const houseGroup = new THREE.Group();
  houseGroup.name = 'casa_mito_structure';
  houseGroup.add(localLightRig.group);

  const woodFloorGeos: THREE.BufferGeometry[] = [];
  const plasterBaseGeos: THREE.BufferGeometry[] = [];
  const staticLanternGlowGeos: THREE.BufferGeometry[] = [];
  const mantelClothGeos: THREE.BufferGeometry[] = [];
  const permanentSolid = new CozyVertexColorBatch();

  // ============================================================================
  // 1. FLOATING CLIFF MEADOW, STONE PLINTH & WIDE SOFT-SEAM WOOD FLOORBOARDS
  // ============================================================================
  const meadowMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(11.8, 10.6, 0.52, 8),
    grassMat
  );
  meadowMesh.position.set(0, -0.49, 0.2);
  meadowMesh.receiveShadow = true;
  houseGroup.add(meadowMesh);

  const strataMesh = new THREE.Mesh(new THREE.ConeGeometry(10.2, 5.4, 8), strataMat);
  strataMesh.rotation.x = Math.PI;
  strataMesh.position.set(0, -3.45, 0.2);
  houseGroup.add(strataMesh);

  // Foundation stone plinth + warm wooden sub-deck (exact 12.4 m × 10.7 m footprint)
  permanentSolid.pushBox('stoneBase', 12.84, 0.34, 11.14, 0, -0.17, 0.25);
  pushStaticBox(woodFloorGeos, 12.4, 0.28, 10.7, 0, 0.0, 0.25);

  // Strict zero-overlap floor vertical hierarchy:
  //   sub-deck top: 0.140 -> planks: 0.140..0.152 -> contact AO: 0.158 ->
  //   rugs & fringes: 0.160..0.184 -> hearth halo: 0.190 -> sun patches: 0.192
  const FLOOR_TOP_Y = 0.152;
  const plankCols = 12;
  const plankRows = 3;
  const plankCount = plankCols * plankRows;
  const plankGeo = new THREE.BoxGeometry(0.99, 0.012, 3.48);
  const plankInstanced = new THREE.InstancedMesh(
    plankGeo,
    kit.plankInstancedMat,
    plankCount
  );
  plankInstanced.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();

  const applyPlankTints = () => {
    const tints = kit.getTheme().woodFloorPlankTints;
    for (let i = 0; i < plankCount; i += 1) {
      const col = Math.floor(i / plankRows);
      const row = i % plankRows;
      tintColor
        .set(tints[(col * 3 + row * 2) % tints.length])
        .lerp(new THREE.Color('#ffffff'), 0.58);
      plankInstanced.setColorAt(i, tintColor);
    }
    if (plankInstanced.instanceColor) {
      plankInstanced.instanceColor.needsUpdate = true;
    }
  };

  let plankIdx = 0;
  for (let col = 0; col < plankCols; col += 1) {
    const px = -5.62 + col * 1.02;
    const zStagger = (col % 2) * 0.22 - 0.11;
    for (let row = 0; row < plankRows; row += 1) {
      const pz = -3.22 + row * 3.5 + zStagger;
      dummy.position.set(px, 0.146, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 0.994);
      dummy.updateMatrix();
      plankInstanced.setMatrixAt(plankIdx, dummy.matrix);
      plankIdx += 1;
    }
  }
  plankInstanced.instanceMatrix.needsUpdate = true;
  applyPlankTints();
  houseGroup.add(plankInstanced);

  // ============================================================================
  // 2. PERMANENT LOW BASEBOARDS & BEVELED WAINSCOT MOLDING (Always readable 360°)
  // ============================================================================
  pushStaticBox(plasterBaseGeos, 12.4, 0.34, 0.26, 0, 0.31, -5.1);
  permanentSolid.pushBox('darkTimber', 12.52, 0.1, 0.36, 0, 0.5, -5.1);
  permanentSolid.pushBox('sillWood', 12.48, 0.04, 0.32, 0, 0.56, -5.1);
  permanentSolid.pushBox('darkTimber', 12.48, 0.08, 0.32, 0, 0.18, -5.06);

  pushStaticBox(plasterBaseGeos, 0.26, 0.34, 8.75, -6.1, 0.31, -0.82);
  permanentSolid.pushBox('darkTimber', 0.36, 0.1, 8.86, -6.1, 0.5, -0.82);
  permanentSolid.pushBox('sillWood', 0.32, 0.04, 8.82, -6.1, 0.56, -0.82);
  permanentSolid.pushBox('darkTimber', 0.32, 0.08, 8.8, -6.06, 0.18, -0.82);

  pushStaticBox(plasterBaseGeos, 0.26, 0.34, 8.75, 6.1, 0.31, -0.82);
  permanentSolid.pushBox('darkTimber', 0.36, 0.1, 8.86, 6.1, 0.5, -0.82);
  permanentSolid.pushBox('sillWood', 0.32, 0.04, 8.82, 6.1, 0.56, -0.82);
  permanentSolid.pushBox('darkTimber', 0.32, 0.08, 8.8, 6.06, 0.18, -0.82);

  for (const side of [-1, 1] as const) {
    pushStaticBox(plasterBaseGeos, 3.9, 0.34, 0.26, side * 4.15, 0.31, 3.45);
    permanentSolid.pushBox('darkTimber', 3.98, 0.1, 0.36, side * 4.15, 0.5, 3.45);
    permanentSolid.pushBox('sillWood', 3.94, 0.04, 0.32, side * 4.15, 0.56, 3.45);
    permanentSolid.pushBox('darkTimber', 3.94, 0.08, 0.32, side * 4.15, 0.18, 3.45);
  }

  // ============================================================================
  // 3. FOUR INDEPENDENT UPPER WALL GROUPS + PITCHED RAFTERS & KNEE-BRACES (360°)
  // ============================================================================
  const northBuckets = createCutawayWallBuckets();
  const southBuckets = createCutawayWallBuckets();
  const eastBuckets = createCutawayWallBuckets();
  const westBuckets = createCutawayWallBuckets();

  const wallUpperH = 3.16;
  const wallUpperCenterY = 0.54 + wallUpperH / 2;

  // --- NORTH WALL UPPER (z = -5.1) + Pitched Timber Rafters + 2 Signature Windows ---
  pushStaticBox(northBuckets.plaster, 12.4, wallUpperH, 0.24, 0, wallUpperCenterY, -5.1);
  northBuckets.solid.pushBox('darkTimber', 12.56, 0.24, 0.38, 0, 3.74, -5.1);
  for (const px of [-6.06, -1.8, 1.55, 6.06]) {
    northBuckets.solid.pushBox(
      'darkTimber',
      0.22,
      wallUpperH + 0.12,
      0.34,
      px,
      wallUpperCenterY,
      -5.05
    );
  }
  addPitchedRaftersForNorthWall(northBuckets.solid);

  addCozyWindowToBatch(northBuckets.solid, northBuckets.glass, northBuckets.vista, {
    width: 1.86,
    height: 1.32,
    worldPos: new THREE.Vector3(-3.85, 2.28, -4.96),
    worldRotY: 0,
    withHerbPot: true,
    withSillBooks: true,
    withHangingVine: true,
    withCurtains: true,
    curtainTieHeight: variant.curtainTieHeight,
  });
  addCozyWindowToBatch(northBuckets.solid, northBuckets.glass, northBuckets.vista, {
    width: 2.1,
    height: 1.32,
    worldPos: new THREE.Vector3(3.55, 2.28, -4.96),
    worldRotY: 0,
    withHerbPot: true,
    withSillCrystal: true,
    withHangingVine: true,
    withCurtains: true,
    curtainTieHeight: variant.curtainTieHeight,
  });

  if (variant.hasMacrameHangingPlant) {
    addMacrameHangingPlantToBatch(northBuckets.solid, 1.48, 3.84, -4.18, 0.96);
  }

  // --- WEST WALL UPPER (x = -6.1) + Rafters + Window + Tapered Chimney & Banner ---
  pushStaticBox(
    westBuckets.plaster,
    0.24,
    wallUpperH,
    8.75,
    -6.1,
    wallUpperCenterY,
    -0.82
  );
  westBuckets.solid.pushBox('darkTimber', 0.38, 0.24, 8.86, -6.1, 3.74, -0.82);
  westBuckets.solid.pushBox(
    'darkTimber',
    0.34,
    wallUpperH + 0.12,
    0.22,
    -6.05,
    wallUpperCenterY,
    -1.45
  );
  addPitchedRaftersForSideWall(westBuckets.solid, -1, -6.08);

  // Tapered cut-stone chimney breast + wooden banner dowel with brass finials
  westBuckets.solid.pushBox('stoneBase', 0.82, 1.15, 1.66, -5.6, 2.46, 0.75);
  westBuckets.solid.pushBox('stoneAccent', 0.86, 0.12, 1.72, -5.58, 3.04, 0.75);
  westBuckets.solid.pushBox('stoneBase', 0.64, 1.15, 1.3, -5.69, 3.58, 0.75);
  westBuckets.solid.pushBox('stoneAccent', 0.52, 0.56, 1.08, -5.75, 4.34, 0.75);
  westBuckets.solid.pushCylinder(
    'sillWood',
    0.036,
    0.036,
    1.04,
    6,
    -5.13,
    2.96,
    0.75,
    Math.PI / 2
  );
  westBuckets.solid.pushOcta('brass', 0.06, -5.13, 2.96, 0.2);
  westBuckets.solid.pushOcta('brass', 0.06, -5.13, 2.96, 1.3);

  addCozyWindowToBatch(westBuckets.solid, westBuckets.glass, westBuckets.vista, {
    width: 1.68,
    height: 1.24,
    worldPos: new THREE.Vector3(-5.96, 2.24, -3.25),
    worldRotY: Math.PI / 2,
    withHerbPot: true,
    withCurtains: true,
    curtainTieHeight: variant.curtainTieHeight,
  });

  // --- EAST WALL UPPER (x = +6.1) + Rafters + Framed Wall Map + Workshop Window ---
  pushStaticBox(
    eastBuckets.plaster,
    0.24,
    wallUpperH,
    8.75,
    6.1,
    wallUpperCenterY,
    -0.82
  );
  eastBuckets.solid.pushBox('darkTimber', 0.38, 0.24, 8.86, 6.1, 3.74, -0.82);
  eastBuckets.solid.pushBox(
    'darkTimber',
    0.34,
    wallUpperH + 0.12,
    0.22,
    6.05,
    wallUpperCenterY,
    -0.2
  );
  addPitchedRaftersForSideWall(eastBuckets.solid, 1, 6.08);

  // Crafted 4-rail mitered bulletin board with recessed cork & proud pinned notes (0 z-fighting)
  addCraftedBulletinBoardToBatch(eastBuckets.solid, 5.98, 2.26, -1.65, -1);

  addCozyWindowToBatch(eastBuckets.solid, eastBuckets.glass, eastBuckets.vista, {
    width: 1.56,
    height: 1.18,
    worldPos: new THREE.Vector3(5.96, 2.26, 1.2),
    worldRotY: -Math.PI / 2,
    withHerbPot: true,
    withSillBooks: true,
    withHangingVine: true,
  });

  // --- SOUTH DOORWAY WALL UPPER (z = +3.45) + Wide 4.4 m Portal + Flanking Windows ---
  pushStaticBox(
    southBuckets.plaster,
    3.9,
    wallUpperH,
    0.24,
    -4.15,
    wallUpperCenterY,
    3.45
  );
  pushStaticBox(
    southBuckets.plaster,
    3.9,
    wallUpperH,
    0.24,
    4.15,
    wallUpperCenterY,
    3.45
  );
  pushStaticBox(southBuckets.plaster, 4.4, 0.56, 0.24, 0, 3.42, 3.45);
  southBuckets.solid.pushBox('darkTimber', 12.56, 0.24, 0.38, 0, 3.74, 3.45);
  southBuckets.solid.pushBox('darkTimber', 4.78, 0.22, 0.4, 0, 3.12, 3.45);
  southBuckets.solid.pushBox('darkTimber', 0.24, 2.68, 0.38, -2.2, 1.88, 3.45);
  southBuckets.solid.pushBox('darkTimber', 0.24, 2.68, 0.38, 2.2, 1.88, 3.45);
  addPitchedRaftersForSouthWall(southBuckets.solid);

  addCozyWindowToBatch(southBuckets.solid, southBuckets.glass, southBuckets.vista, {
    width: 1.25,
    height: 1.05,
    worldPos: new THREE.Vector3(-4.15, 2.18, 3.31),
    worldRotY: Math.PI,
    withCurtains: true,
    curtainTieHeight: variant.curtainTieHeight,
  });
  addCozyWindowToBatch(southBuckets.solid, southBuckets.glass, southBuckets.vista, {
    width: 1.25,
    height: 1.05,
    worldPos: new THREE.Vector3(4.15, 2.18, 3.31),
    worldRotY: Math.PI,
    withCurtains: true,
    curtainTieHeight: variant.curtainTieHeight,
  });

  // ============================================================================
  // 4. FIVE CRAFTED COZY LOW POLY AREAS (Beveled Furniture + Parameterized Seed)
  // ============================================================================

  // --- AREA A: DORMITORIO (NW: x -5.6..-3.2, z -4.6..-2.4) ---
  permanentSolid.pushBox('darkTimber', 2.48, 0.3, 2.26, -4.4, 0.34, -3.5);
  permanentSolid.pushBox('sillWood', 2.42, 0.08, 2.2, -4.4, 0.5, -3.5);
  // Variant headboard silhouette (arched_crest / paneled_crown / spindle_frame)
  if (variant.headboardStyle === 'arched_crest') {
    permanentSolid.pushBox('darkTimber', 2.54, 1.04, 0.16, -4.4, 0.86, -4.58);
    permanentSolid.pushBox('darkTimber', 1.86, 0.26, 0.18, -4.4, 1.48, -4.58);
    permanentSolid.pushBox('darkTimber', 1.18, 0.16, 0.18, -4.4, 1.66, -4.58);
    permanentSolid.pushBox('sillWood', 1.72, 0.72, 0.07, -4.4, 1.08, -4.49);
    permanentSolid.pushBox(
      'brass',
      0.18,
      0.18,
      0.07,
      -4.4,
      1.34,
      -4.46,
      0,
      0,
      Math.PI / 4
    );
  } else if (variant.headboardStyle === 'paneled_crown') {
    permanentSolid.pushBox('darkTimber', 2.56, 1.16, 0.16, -4.4, 0.94, -4.58);
    permanentSolid.pushBox('sillWood', 2.64, 0.11, 0.22, -4.4, 1.54, -4.58);
    for (const px of [-5.14, -4.4, -3.66]) {
      permanentSolid.pushBox('sillWood', 0.62, 0.74, 0.07, px, 1.04, -4.49);
    }
    permanentSolid.pushBox(
      'brass',
      0.14,
      0.14,
      0.07,
      -4.4,
      1.4,
      -4.46,
      0,
      0,
      Math.PI / 4
    );
  } else {
    permanentSolid.pushBox('darkTimber', 2.54, 0.42, 0.16, -4.4, 0.62, -4.58);
    permanentSolid.pushBox('darkTimber', 2.54, 0.15, 0.18, -4.4, 1.44, -4.58);
    for (let s = 0; s < 7; s += 1) {
      const sx = -5.3 + s * 0.3;
      permanentSolid.pushCylinder('sillWood', 0.042, 0.046, 0.68, 6, sx, 1.12, -4.58);
    }
    permanentSolid.pushBox(
      'brass',
      0.15,
      0.15,
      0.07,
      -4.4,
      1.44,
      -4.48,
      0,
      0,
      Math.PI / 4
    );
  }
  // Footboard with inset wood panel & turned corner posts with brass finials
  permanentSolid.pushBox('darkTimber', 2.52, 0.56, 0.14, -4.4, 0.52, -2.38);
  permanentSolid.pushBox('sillWood', 2.12, 0.26, 0.07, -4.4, 0.54, -2.3);
  for (const [bx, bz, postH] of [
    [-5.62, -4.58, 1.44],
    [-3.18, -4.58, 1.44],
    [-5.62, -2.38, 1.12],
    [-3.18, -2.38, 1.12],
  ] as const) {
    permanentSolid.pushBox('darkTimber', 0.18, postH, 0.18, bx, 0.14 + postH / 2, bz);
    permanentSolid.pushBox('sillWood', 0.21, 0.07, 0.21, bx, 0.14 + postH - 0.06, bz);
    permanentSolid.pushBox('brass', 0.14, 0.12, 0.14, bx, 0.14 + postH + 0.06, bz);
  }
  // Layered plush mattress, forest quilt, folded cream sheet & terracotta fringed throw
  permanentSolid.pushBox('parchment', 2.28, 0.24, 2.04, -4.4, 0.58, -3.48);
  permanentSolid.pushBox('accentPrimary', 2.34, 0.18, 1.54, -4.4, 0.72, -3.18);
  permanentSolid.pushBox('parchment', 2.36, 0.085, 0.24, -4.4, 0.79, -3.86);
  permanentSolid.pushBox('bedThrow', 2.38, 0.09, 0.56, -4.4, 0.81, -2.72);
  permanentSolid.pushBox('bedThrow', 0.09, 0.44, 0.56, -3.21, 0.62, -2.72);
  permanentSolid.pushBox(
    'brass',
    0.11,
    0.11,
    0.04,
    -3.16,
    0.66,
    -2.72,
    Math.PI / 2,
    0,
    Math.PI / 4
  );
  // Individual 3D braided fringe tassels along terracotta bed throw edge!
  for (let i = 0; i < 6; i += 1) {
    const fz = -2.96 + i * 0.095;
    permanentSolid.pushBox('rugFringe', 0.04, 0.09, 0.036, -3.21, 0.37, fz);
  }
  // Volumetric puffed pillows with cleanly proud triangular gold corner embroidery
  permanentSolid.pushBeveledSlab(
    'parchment',
    0.9,
    0.2,
    0.48,
    -4.92,
    0.78,
    -4.16,
    0.04,
    0.06,
    0.11
  );
  permanentSolid.pushBeveledSlab(
    'parchment',
    0.9,
    0.2,
    0.48,
    -3.88,
    0.78,
    -4.16,
    0.04,
    -0.05,
    0.11
  );
  permanentSolid.pushBeveledSlab(
    'brass',
    0.12,
    0.024,
    0.12,
    -4.92,
    0.896,
    -4.12,
    0.005,
    Math.PI / 4,
    0.11
  );
  permanentSolid.pushBeveledSlab(
    'brass',
    0.12,
    0.024,
    0.12,
    -3.88,
    0.896,
    -4.12,
    0.005,
    Math.PI / 4,
    0.11
  );

  // Crafted nightstand with beveled top, turned bun feet, lantern & stacked beveled books
  addCraftedNightstandToBatch(permanentSolid, -2.55, FLOOR_TOP_Y, -4.35);
  permanentSolid.pushCylinder('brass', 0.11, 0.14, 0.07, 6, -2.68, 0.907, -4.38);
  permanentSolid.pushCone(
    'darkTimber',
    0.16,
    0.11,
    4,
    -2.68,
    1.215,
    -4.38,
    0,
    Math.PI / 4
  );
  permanentSolid.pushBeveledSlab(
    'accentPrimary',
    0.25,
    0.056,
    0.34,
    -2.34,
    0.9,
    -4.24,
    0.008,
    0.18
  );
  permanentSolid.pushBeveledSlab(
    'accentSecondary',
    0.22,
    0.048,
    0.3,
    -2.34,
    0.954,
    -4.24,
    0.008,
    -0.08
  );

  // --- AREA B: ESTUDIO DE DARÍO (NE: hollow open-shelf bookcase + desk + stool + map stand) ---
  addCraftedHollowBookcaseToBatch(permanentSolid, -0.15, FLOOR_TOP_Y, -4.56);

  // Optional hanging embroidered mini-banner proud in front of upper bookcase crown (0 overlap!)
  if (variant.hasBookcaseBanner) {
    const miniBannerGeo = new THREE.PlaneGeometry(0.4, 0.52);
    miniBannerGeo.translate(-1.02, 2.22, -4.16);
    mantelClothGeos.push(miniBannerGeo);
  }

  // Open shelf top surfaces: shelf1 = 0.752, shelf2 = 1.292, shelf3 = 1.852, crownTop = 2.608
  // Parameterized bookcase curiosities (`armillary_hourglass` / `crystals_scrolls` / `alchemical_vessels`)
  if (variant.bookcaseCurioSet === 'armillary_hourglass') {
    // Glowing brass armillary sphere clearly visible on open upper shelf (bay 3)
    addArmillaryOrbToBatch(
      permanentSolid,
      staticLanternGlowGeos,
      0.06,
      1.852,
      -4.48,
      0.96
    );
    // Crafted brass hourglass clearly visible on open middle-right shelf (bay 2)
    addBrassHourglassToBatch(permanentSolid, 0.68, 1.292, -4.48, 0.98);
    // Woven storage basket with gold diamond + leather-strapped expedition chest on open shelf 1
    permanentSolid.pushBeveledSlab(
      'sillWood',
      0.5,
      0.27,
      0.34,
      -0.58,
      0.888,
      -4.48,
      0.012
    );
    permanentSolid.pushBeveledSlab(
      'accentPrimary',
      0.52,
      0.062,
      0.36,
      -0.58,
      1.055,
      -4.48,
      0.01
    );
    permanentSolid.pushBeveledSlab(
      'brass',
      0.1,
      0.1,
      0.036,
      -0.58,
      0.89,
      -4.298,
      0.006,
      0,
      0,
      Math.PI / 4
    );
    permanentSolid.pushBeveledSlab(
      'darkTimber',
      0.52,
      0.28,
      0.34,
      0.54,
      0.892,
      -4.48,
      0.012
    );
    permanentSolid.pushBeveledSlab(
      'terracotta',
      0.54,
      0.088,
      0.36,
      0.54,
      1.076,
      -4.48,
      0.014
    );
    permanentSolid.pushBeveledSlab(
      'brass',
      0.056,
      0.34,
      0.372,
      0.37,
      0.935,
      -4.48,
      0.008
    );
    permanentSolid.pushBeveledSlab(
      'brass',
      0.056,
      0.34,
      0.372,
      0.71,
      0.935,
      -4.48,
      0.008
    );
    permanentSolid.pushBeveledSlab(
      'brass',
      0.088,
      0.088,
      0.038,
      0.54,
      0.935,
      -4.29,
      0.006
    );
    // Top crown props sitting cleanly on crownTop (2.608)
    addPaintedCeramicPlanterToBatch(permanentSolid, -0.96, 2.608, -4.52, 0.55);
    permanentSolid.pushCone(
      'sillWood',
      0.14,
      0.22,
      4,
      0.78,
      2.718,
      -4.52,
      0,
      Math.PI / 4
    );
    permanentSolid.pushOcta('foliageOlive', 0.11, 0.96, 2.758, -4.5, 0.9, 1.35, 0.9);
  } else if (variant.bookcaseCurioSet === 'crystals_scrolls') {
    permanentSolid.pushBeveledSlab(
      'sillWood',
      0.44,
      0.27,
      0.32,
      0.05,
      1.428,
      -4.48,
      0.01
    );
    permanentSolid.pushBeveledSlab('brass', 0.05, 0.29, 0.34, -0.09, 1.432, -4.48, 0.006);
    permanentSolid.pushBeveledSlab('brass', 0.05, 0.29, 0.34, 0.19, 1.432, -4.48, 0.006);
    permanentSolid.pushBeveledSlab('brass', 0.08, 0.08, 0.036, 0.05, 1.438, -4.3, 0.005);
    permanentSolid.pushCylinder(
      'parchment',
      0.065,
      0.065,
      0.38,
      7,
      0.56,
      0.818,
      -4.46,
      Math.PI / 2,
      0,
      0.18
    );
    permanentSolid.pushCylinder(
      'parchment',
      0.06,
      0.06,
      0.36,
      7,
      0.72,
      0.814,
      -4.47,
      Math.PI / 2,
      0,
      -0.12
    );
    permanentSolid.pushOcta('crystal', 0.13, 0.12, 2.02, -4.48, 0.78, 1.4, 0.78, 0.3);
    permanentSolid.pushOcta('crystal', 0.09, 0.0, 1.96, -4.47, 0.7, 1.15, 0.7, -0.4);
    permanentSolid.pushOcta('crystal', 0.085, 0.24, 1.95, -4.49, 0.7, 1.1, 0.7, 0.5);
    permanentSolid.pushCylinder('terracotta', 0.08, 0.13, 0.26, 7, -0.92, 2.738, -4.52);
    permanentSolid.pushCylinder('terracotta', 0.065, 0.08, 0.1, 7, -0.92, 2.91, -4.52);
    addCozyTrailingPlantToBatch(permanentSolid, 0.88, 2.608, -4.48, 0.35, 0.75, 0.96);
  } else {
    // Alchemical & scientific vessels resting cleanly on open shelves
    addBrassHourglassToBatch(permanentSolid, -0.02, 1.852, -4.48, 0.95);
    permanentSolid.pushCylinder('crystal', 0.085, 0.11, 0.24, 7, 0.48, 1.412, -4.48);
    permanentSolid.pushCylinder('brass', 0.045, 0.055, 0.09, 6, 0.48, 1.572, -4.48);
    permanentSolid.pushCylinder('terracotta', 0.095, 0.12, 0.26, 7, 0.72, 1.422, -4.48);
    permanentSolid.pushCylinder('ceramicLight', 0.08, 0.11, 0.22, 7, -0.52, 0.862, -4.48);
    permanentSolid.pushBeveledSlab(
      'darkTimber',
      0.56,
      0.26,
      0.34,
      0.5,
      0.882,
      -4.48,
      0.012
    );
    permanentSolid.pushBeveledSlab('brass', 0.14, 0.08, 0.036, 0.5, 0.892, -4.298, 0.006);
    addCozyTrailingPlantToBatch(permanentSolid, 0.88, 2.608, -4.48, 0.35, 0.75, 0.92);
    permanentSolid.pushCylinder('ceramicLight', 0.09, 0.13, 0.28, 7, -0.92, 2.748, -4.52);
  }

  // Framed landscape painting atop bookcase crown (y = 2.608)
  permanentSolid.pushBeveledSlab(
    'darkTimber',
    0.6,
    0.5,
    0.07,
    -0.12,
    2.86,
    -4.54,
    0.012,
    0,
    -0.08
  );
  const bookcasePainting = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.36),
    kit.paintingMat
  );
  bookcasePainting.position.set(-0.12, 2.86, -4.496);
  bookcasePainting.rotation.x = -0.08;
  houseGroup.add(bookcasePainting);

  // Instanced colorful books resting flush inside open hollow bookcase shelves (24 books -> 1 DC)
  const bookCount = 24;
  const bookBaseH = 0.33;
  const bookGeo = new THREE.BoxGeometry(0.11, bookBaseH, 0.26);
  const bookMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const bookInstanced = new THREE.InstancedMesh(bookGeo, bookMat, bookCount);
  bookInstanced.castShadow = false;
  bookInstanced.receiveShadow = true;
  // [x, shelfTopY, heightScale] — each book sits mathematically flush on its beveled oak shelf!
  const bookSlots: readonly [number, number, number][] = [
    [-1.14, 0.752, 0.96],
    [-1.01, 0.752, 0.84],
    [-0.18, 0.752, 1.02],
    [-0.05, 0.752, 0.88],
    [0.08, 0.752, 0.92],
    [-1.12, 1.292, 1.04],
    [-0.99, 1.292, 0.9],
    [-0.86, 1.292, 0.84],
    [-0.73, 1.292, 0.96],
    [-0.6, 1.292, 0.88],
    [-0.47, 1.292, 0.94],
    [-0.34, 1.292, 0.82],
    [-0.18, 1.292, 0.96],
    [-0.04, 1.292, 0.9],
    [0.1, 1.292, 0.86],
    [0.24, 1.292, 0.98],
    [-0.78, 1.852, 0.94],
    [-0.65, 1.852, 1.04],
    [-0.52, 1.852, 0.86],
    [-0.39, 1.852, 0.92],
    [0.48, 1.852, 0.98],
    [0.61, 1.852, 0.88],
    [0.74, 1.852, 0.96],
    [0.87, 1.852, 0.86],
  ];
  const applyBookColors = () => {
    const pal = kit.getTheme().bookPalette;
    for (let i = 0; i < bookCount; i += 1) {
      tintColor.set(pal[i % pal.length]);
      bookInstanced.setColorAt(i, tintColor);
    }
    if (bookInstanced.instanceColor) {
      bookInstanced.instanceColor.needsUpdate = true;
    }
  };
  bookSlots.forEach(([bx, shelfTopY, hScale], i) => {
    const bookCenterY = shelfTopY + bookBaseH * hScale * 0.5;
    dummy.position.set(bx, bookCenterY, -4.5);
    dummy.rotation.set(0, 0, i % 7 === 0 ? 0.08 : 0);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    bookInstanced.setMatrixAt(i, dummy.matrix);
  });
  bookInstanced.instanceMatrix.needsUpdate = true;
  applyBookColors();
  houseGroup.add(bookInstanced);

  // Crafted Dario's Double-Pedestal Study Desk (x: 2.05..5.05, z: -4.65..-3.39, topY = 1.020)
  addCraftedStudyDeskToBatch(permanentSolid, 3.55, FLOOR_TOP_Y, -4.02);
  // Beveled woven desk runner cleanly proud above desktop (1.020) & front edge (-3.39)
  permanentSolid.pushBeveledSlab('brass', 0.46, 0.016, 1.28, 3.45, 1.032, -4.01, 0.004);
  permanentSolid.pushBeveledSlab('brass', 0.46, 0.34, 0.02, 3.45, 0.862, -3.368, 0.005);
  permanentSolid.pushBeveledSlab(
    'accentPrimary',
    0.74,
    0.028,
    0.52,
    3.45,
    1.054,
    -3.88,
    0.006,
    -0.08
  );
  permanentSolid.pushBeveledSlab(
    'parchment',
    0.33,
    0.032,
    0.46,
    3.28,
    1.076,
    -3.87,
    0.006,
    -0.08,
    0,
    0.04
  );
  permanentSolid.pushBeveledSlab(
    'parchment',
    0.33,
    0.032,
    0.46,
    3.62,
    1.076,
    -3.89,
    0.006,
    -0.08,
    0,
    -0.04
  );
  permanentSolid.pushCylinder('waxRed', 0.042, 0.045, 0.018, 7, 3.63, 1.1, -3.84);
  permanentSolid.pushCylinder('accentPrimary', 0.055, 0.075, 0.11, 7, 3.98, 1.078, -4.05);
  permanentSolid.pushCone(
    'parchment',
    0.048,
    0.34,
    4,
    4.04,
    1.26,
    -4.06,
    0.12,
    0.25,
    -0.34
  );
  permanentSolid.pushBeveledSlab(
    'parchment',
    0.28,
    0.022,
    0.18,
    2.92,
    1.034,
    -3.72,
    0.005,
    0.18
  );
  permanentSolid.pushCylinder('waxRed', 0.028, 0.028, 0.014, 6, 2.92, 1.052, -3.72);
  permanentSolid.pushBeveledSlab(
    'accentSecondary',
    0.34,
    0.075,
    0.24,
    4.14,
    1.06,
    -3.76,
    0.01,
    -0.1
  );
  permanentSolid.pushBeveledSlab(
    'accentPrimary',
    0.3,
    0.07,
    0.22,
    4.12,
    1.135,
    -3.77,
    0.01,
    0.06
  );
  permanentSolid.pushCylinder(
    'parchment',
    0.06,
    0.06,
    0.62,
    7,
    2.55,
    1.08,
    -4.16,
    0,
    Math.PI / 2
  );
  permanentSolid.pushCylinder('brass', 0.18, 0.23, 0.08, 7, 4.55, 1.06, -4.05);
  permanentSolid.pushCylinder('brass', 0.11, 0.14, 0.05, 7, 4.55, 1.12, -4.05);

  const signalShard = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    kit.crystalMat
  );
  signalShard.position.set(4.55, 1.46, -4.05);
  signalShard.castShadow = false;
  houseGroup.add(signalShard);

  // Crafted 4-Legged Turned Cottage Study Stool (x: 3.45, z: -2.95)
  addCraftedTurnedStoolToBatch(permanentSolid, 3.45, FLOOR_TOP_Y, -2.95);

  // Crafted Archipelago Map Lectern Stand (x: 5.52, z: -1.65)
  addCraftedMapStandToBatch(permanentSolid, 5.52, FLOOR_TOP_Y, -1.65);

  // --- AREA C: COMEDOR Y CHIMENEA (SW: stepped ashlar stone hearth + firewood + dining) ---
  // Stepped hearth plinth + beveled cut-stone ashlar jambs (`sillares`)
  permanentSolid.pushBox('stoneBase', 1.26, 0.24, 2.4, -5.38, 0.26, 0.75);
  permanentSolid.pushBox('stoneAccent', 1.02, 0.1, 1.36, -5.42, 0.4, 0.75);
  permanentSolid.pushBox('stoneBase', 0.96, 1.38, 0.5, -5.52, 0.97, -0.14);
  permanentSolid.pushBox('stoneBase', 0.96, 1.38, 0.5, -5.52, 0.97, 1.64);
  // Staggered protruding cut-stone ashlar quoins on both hearth piers (matching Image 2!)
  for (const [qy, qDepth] of [
    [0.54, 0.54],
    [0.86, 0.58],
    [1.18, 0.54],
    [1.48, 0.6],
  ] as const) {
    permanentSolid.pushBox('stoneAccent', 0.24, 0.22, qDepth, -5.04, qy, -0.14);
    permanentSolid.pushBox('stoneAccent', 0.24, 0.22, qDepth, -5.04, qy, 1.64);
  }
  // Stepped stone lintel arch + twin beveled corbels supporting heavy wood mantelpiece
  permanentSolid.pushBox('stoneBase', 1.04, 0.28, 2.34, -5.45, 1.72, 0.75);
  permanentSolid.pushBox('stoneAccent', 0.28, 0.26, 0.3, -4.98, 1.72, -0.18);
  permanentSolid.pushBox('stoneAccent', 0.28, 0.26, 0.3, -4.98, 1.72, 1.68);
  permanentSolid.pushBox('darkTimber', 1.18, 0.14, 2.58, -5.4, 1.9, 0.75);
  permanentSolid.pushBox('sillWood', 1.24, 0.075, 2.66, -5.38, 1.99, 0.75);
  permanentSolid.pushBox('stoneAccent', 0.18, 1.24, 1.24, -5.88, 0.98, 0.75);

  // Embroidered cream Perceptrón mantel cloth cleanly proud of mantelpiece (0 z-fighting!)
  if (variant.hasMantelRunner) {
    const mantelTop = new THREE.PlaneGeometry(0.68, 0.52);
    mantelTop.rotateX(-Math.PI / 2);
    mantelTop.translate(-5.16, 2.04, 0.75);
    const mantelDrop = new THREE.PlaneGeometry(0.52, 0.54);
    mantelDrop.rotateY(Math.PI / 2);
    mantelDrop.translate(-4.742, 1.76, 0.75);
    mantelClothGeos.push(mantelTop, mantelDrop);
  }

  // Stacked hearth fire logs inside firebox
  permanentSolid.pushCylinder(
    'darkTimber',
    0.085,
    0.09,
    0.84,
    6,
    -5.45,
    0.5,
    0.74,
    Math.PI / 2,
    0.15
  );
  permanentSolid.pushCylinder(
    'darkTimber',
    0.08,
    0.085,
    0.78,
    6,
    -5.36,
    0.55,
    0.78,
    Math.PI / 2,
    -0.22
  );
  permanentSolid.pushCylinder(
    'darkTimber',
    0.07,
    0.075,
    0.66,
    6,
    -5.48,
    0.58,
    0.72,
    1.32,
    0.35
  );

  // Parameterized firewood storage (`woven_basket` vs `timber_rack`) beside fireplace jamb
  if (variant.hearthStorageStyle === 'woven_basket') {
    addWovenFirewoodBasketToBatch(permanentSolid, -5.42, FLOOR_TOP_Y, 2.22);
  } else {
    permanentSolid.pushBox('darkTimber', 0.56, 0.07, 0.62, -5.42, 0.2, 2.22);
    for (const [rx, rz] of [
      [-5.66, 1.96],
      [-5.18, 1.96],
      [-5.66, 2.48],
      [-5.18, 2.48],
    ] as const) {
      permanentSolid.pushBox('darkTimber', 0.07, 0.62, 0.07, rx, 0.48, rz);
    }
    permanentSolid.pushBox('darkTimber', 0.56, 0.06, 0.06, -5.42, 0.66, 1.96);
    permanentSolid.pushBox('darkTimber', 0.56, 0.06, 0.06, -5.42, 0.66, 2.48);
    for (const [ly, lz] of [
      [0.3, 2.08],
      [0.3, 2.24],
      [0.3, 2.38],
      [0.44, 2.14],
      [0.44, 2.3],
      [0.57, 2.22],
    ] as const) {
      permanentSolid.pushCylinder(
        'sillWood',
        0.072,
        0.075,
        0.54,
        6,
        -5.42,
        ly,
        lz,
        0,
        Math.PI / 2
      );
    }
  }

  // Mantelpiece props: lush trailing vine, upright books, crystal & mantel brass lantern
  addCozyTrailingPlantToBatch(permanentSolid, -5.3, 2.02, 1.62, 0.85, 0.15, 0.96);
  permanentSolid.pushBox('accentPrimary', 0.24, 0.34, 0.075, -5.3, 2.2, 1.24, 0.04);
  permanentSolid.pushBox('accentSecondary', 0.22, 0.3, 0.07, -5.3, 2.18, 1.15, -0.05);
  permanentSolid.pushBox('terracotta', 0.22, 0.28, 0.07, -5.3, 2.17, 1.06, 0.03);
  permanentSolid.pushOcta('crystal', 0.13, -5.3, 2.17, 0.4, 0.78, 1.44, 0.78, 0.35);
  permanentSolid.pushBox('darkTimber', 0.24, 0.055, 0.24, -5.28, 2.05, -0.06);
  permanentSolid.pushCone('darkTimber', 0.2, 0.14, 4, -5.28, 2.43, -0.06, 0, Math.PI / 4);

  // Merge static warm lantern glass cores + armillary core into ONE draw call!
  const bedsideGlassGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.22, 4);
  bedsideGlassGeo.rotateY(Math.PI / 4);
  bedsideGlassGeo.translate(-2.68, 1.05, -4.38);
  staticLanternGlowGeos.push(bedsideGlassGeo);
  const mantelGlassGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.28, 4);
  mantelGlassGeo.rotateY(Math.PI / 4);
  mantelGlassGeo.translate(-5.28, 2.21, -0.06);
  staticLanternGlowGeos.push(mantelGlassGeo);

  // Animated Low Poly Fireplace Flames + Warm Hearth Glow Halo (2 draw calls total)
  const fireplaceFlames = createCozyFireplaceFlameGroup(
    kit.flameMat,
    kit.hearthHaloMat,
    -5.4,
    0.46,
    0.75
  );
  houseGroup.add(fireplaceFlames);

  // Crafted Dining Table + 2 Turned-Leg Chairs + Embroidered Fringed Runner + Centerpiece
  addCraftedDiningTableToBatch(permanentSolid, -3.0, FLOOR_TOP_Y, 1.05);
  addCraftedDiningChairToBatch(
    permanentSolid,
    -3.0,
    FLOOR_TOP_Y,
    0.42,
    -1,
    variant.hasCushionedChairs
  );
  addCraftedDiningChairToBatch(
    permanentSolid,
    -3.0,
    FLOOR_TOP_Y,
    1.68,
    1,
    variant.hasCushionedChairs
  );

  // Patterned woven table runner cleanly proud of beveled tabletop (0.945) & edges (0.45 / 1.65)
  const runnerTopGeo = new THREE.PlaneGeometry(0.46, 1.22);
  runnerTopGeo.rotateX(-Math.PI / 2);
  runnerTopGeo.translate(-3.0, 0.956, 1.05);
  const runnerFrontGeo = new THREE.PlaneGeometry(0.46, 0.34);
  runnerFrontGeo.translate(-3.0, 0.785, 1.666);
  const runnerBackGeo = new THREE.PlaneGeometry(0.46, 0.34);
  runnerBackGeo.rotateY(Math.PI);
  runnerBackGeo.translate(-3.0, 0.785, 0.434);
  houseGroup.add(
    new THREE.Mesh(
      mergeStaticGeometries([runnerTopGeo, runnerFrontGeo, runnerBackGeo]),
      kit.tableRunnerMat
    )
  );
  for (let t = 0; t < 5; t += 1) {
    const tx = -3.18 + t * 0.09;
    permanentSolid.pushBox('brass', 0.032, 0.065, 0.025, tx, 0.59, 1.672);
    permanentSolid.pushBox('brass', 0.032, 0.065, 0.025, tx, 0.59, 0.428);
  }

  // Parameterized dining table centerpiece (`daisy_vase` / `lantern_books` / `ceramic_tea`)
  if (variant.tableCenterpiece === 'daisy_vase') {
    permanentSolid.pushCylinder('terracotta', 0.1, 0.125, 0.22, 8, -3.0, 1.066, 1.05);
    permanentSolid.pushCylinder('terracotta', 0.115, 0.095, 0.05, 8, -3.0, 1.186, 1.05);
    permanentSolid.pushOcta('brass', 0.04, -3.0, 1.076, 1.16, 1, 1, 0.4);
    for (const [fx, fy, fz] of [
      [-3.0, 1.356, 1.05],
      [-3.12, 1.316, 1.1],
      [-2.88, 1.326, 1.01],
      [-3.05, 1.296, 0.96],
      [-2.94, 1.286, 1.12],
    ] as const) {
      permanentSolid.pushCylinder('foliage', 0.014, 0.014, 0.18, 4, fx, fy - 0.08, fz);
      permanentSolid.pushDodeca('daisyWhite', 0.056, fx, fy, fz, 1.15, 0.45, 1.15);
      permanentSolid.pushOcta('brass', 0.026, fx, fy + 0.02, fz);
    }
    permanentSolid.pushBeveledSlab(
      'accentPrimary',
      0.34,
      0.064,
      0.26,
      -2.56,
      0.988,
      1.24,
      0.01,
      0.24
    );
    permanentSolid.pushCylinder(
      'ceramicLight',
      0.064,
      0.056,
      0.12,
      7,
      -2.74,
      1.016,
      0.86
    );
    permanentSolid.pushCylinder('parchment', 0.072, 0.088, 0.16, 7, -3.42, 1.036, 0.88);
  } else if (variant.tableCenterpiece === 'lantern_books') {
    permanentSolid.pushBeveledSlab(
      'darkTimber',
      0.22,
      0.05,
      0.22,
      -3.0,
      0.982,
      1.05,
      0.008
    );
    permanentSolid.pushCone(
      'darkTimber',
      0.18,
      0.13,
      4,
      -3.0,
      1.345,
      1.05,
      0,
      Math.PI / 4
    );
    const tblLanternGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.24, 4);
    tblLanternGeo.rotateY(Math.PI / 4);
    tblLanternGeo.translate(-3.0, 1.135, 1.05);
    staticLanternGlowGeos.push(tblLanternGeo);
    permanentSolid.pushBeveledSlab(
      'accentPrimary',
      0.34,
      0.068,
      0.24,
      -2.56,
      0.99,
      1.2,
      0.01,
      -0.18
    );
    permanentSolid.pushBeveledSlab(
      'accentSecondary',
      0.3,
      0.06,
      0.22,
      -2.58,
      1.054,
      1.2,
      0.01,
      0.12
    );
    permanentSolid.pushCylinder('terracotta', 0.06, 0.052, 0.11, 7, -3.38, 1.01, 0.92);
  } else {
    permanentSolid.pushCylinder('ceramicLight', 0.1, 0.13, 0.18, 8, -3.0, 1.05, 1.05);
    permanentSolid.pushCylinder('terracotta', 0.065, 0.08, 0.05, 8, -3.0, 1.16, 1.05);
    permanentSolid.pushCylinder('terracotta', 0.056, 0.048, 0.1, 7, -2.68, 1.01, 1.16);
    permanentSolid.pushCylinder('ceramicLight', 0.056, 0.048, 0.1, 7, -3.32, 1.01, 0.94);
    permanentSolid.pushBeveledSlab(
      'sillWood',
      0.44,
      0.032,
      0.32,
      -3.0,
      0.972,
      1.05,
      0.008
    );
  }

  // --- AREA D: RINCÓN DE TALLER DOMÉSTICO (SE: crafted workbench + tools + beveled chest) ---
  addCraftedWorkbenchToBatch(permanentSolid, 5.28, FLOOR_TOP_Y, 1.1);
  permanentSolid.pushBeveledSlab(
    'stoneAccent',
    0.24,
    0.18,
    0.28,
    4.86,
    1.095,
    0.55,
    0.016
  );
  permanentSolid.pushBeveledSlab(
    'parchment',
    0.48,
    0.022,
    0.66,
    5.32,
    1.022,
    1.18,
    0.005,
    0.08
  );
  permanentSolid.pushBeveledSlab(
    'brass',
    0.28,
    0.06,
    0.09,
    5.18,
    1.045,
    1.66,
    0.01,
    -0.35
  );
  permanentSolid.pushOcta('crystal', 0.15, 5.54, 1.14, 0.68, 0.82, 1.32, 0.82, 0.2);

  // Crafted Beveled Expedition Supply Chest (x: 3.4, z: 2.6)
  permanentSolid.pushBeveledSlab('darkTimber', 1.44, 0.61, 0.82, 3.4, 0.457, 2.6, 0.018);
  permanentSolid.pushBeveledSlab('sillWood', 1.48, 0.18, 0.86, 3.4, 0.848, 2.6, 0.024);
  permanentSolid.pushBeveledSlab('sillWood', 1.42, 0.084, 0.66, 3.4, 0.968, 2.6, 0.018);
  permanentSolid.pushBeveledSlab('brass', 0.12, 0.82, 0.89, 2.94, 0.562, 2.6, 0.012);
  permanentSolid.pushBeveledSlab('brass', 0.12, 0.82, 0.89, 3.86, 0.562, 2.6, 0.012);
  permanentSolid.pushBeveledSlab('brass', 0.18, 0.16, 0.08, 3.4, 0.745, 2.155, 0.012);

  // --- AREA E: SALÓN CENTRAL (ZERO-OVERLAP RUGS + 3D FRINGES, PAINTED PLANTERS) & VERANDA ---
  // Rugs span strictly y = 0.160 .. 0.184 (+8 mm clear of floorboards 0.152, +2 mm above AO 0.158!)
  const mainRugMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.75, 0.024, 4.1),
    kit.mainRugMat
  );
  mainRugMesh.position.set(0.15, 0.172, -0.55);
  mainRugMesh.receiveShadow = true;
  houseGroup.add(mainRugMesh);
  addRug3DFringesToBatch(permanentSolid, 0.15, 0.16, -0.55, 3.75, 4.1, 20);

  const bedsideRugGeo = new THREE.BoxGeometry(1.48, 0.024, 1.88);
  bedsideRugGeo.translate(-2.55, 0.172, -3.25);
  const welcomeRugGeo = new THREE.BoxGeometry(2.35, 0.024, 1.25);
  welcomeRugGeo.translate(0, 0.172, 4.55);
  const smallRugsMesh = new THREE.Mesh(
    mergeStaticGeometries([bedsideRugGeo, welcomeRugGeo]),
    kit.smallRugMat
  );
  smallRugsMesh.receiveShadow = true;
  houseGroup.add(smallRugsMesh);
  addRug3DFringesToBatch(permanentSolid, -2.55, 0.16, -3.25, 1.48, 1.88, 9);
  addRug3DFringesToBatch(permanentSolid, 0, 0.16, 4.55, 2.35, 1.25, 13);

  // Painted cream-and-terracotta ceramic floor planters resting flush on FLOOR_TOP_Y
  addPaintedCeramicPlanterToBatch(permanentSolid, -1.78, FLOOR_TOP_Y, -4.45, 0.98);
  addPaintedCeramicPlanterToBatch(permanentSolid, 1.56, FLOOR_TOP_Y, -4.45, 0.94);
  addPaintedCeramicPlanterToBatch(permanentSolid, -4.55, FLOOR_TOP_Y, 2.88, 1.02);

  // Wide Front Veranda (z: 3.45..5.55) with timber posts, brass caps, railings & flower boxes
  for (const vx of [-6.05, -2.25, 2.25, 6.05]) {
    permanentSolid.pushBox('darkTimber', 0.24, 1.18, 0.24, vx, 0.73, 5.42);
    permanentSolid.pushBox('brass', 0.2, 0.1, 0.2, vx, 1.36, 5.42);
  }
  for (const side of [-1, 1] as const) {
    permanentSolid.pushBox('darkTimber', 3.85, 0.11, 0.16, side * 4.15, 1.06, 5.42);
    permanentSolid.pushBox('darkTimber', 3.85, 0.08, 0.11, side * 4.15, 0.34, 5.42);
    permanentSolid.pushBox('darkTimber', 0.16, 0.11, 1.95, side * 6.05, 1.06, 4.46);
    permanentSolid.pushBox('darkTimber', 1.85, 0.26, 0.34, side * 4.15, 1.2, 5.42);
    for (const fx of [-0.6, 0, 0.6]) {
      permanentSolid.pushDodeca(
        'foliage',
        0.21,
        side * 4.15 + fx,
        1.4,
        5.42,
        1.08,
        0.76,
        1.0
      );
    }
  }
  const balusterCount = 12;
  const balusterGeo = new THREE.BoxGeometry(0.08, 0.68, 0.08);
  const balusterInstanced = new THREE.InstancedMesh(
    balusterGeo,
    kit.darkTimberMat,
    balusterCount
  );
  for (let i = 0; i < 6; i += 1) {
    dummy.position.set(-5.55 + i * 0.56, 0.7, 5.42);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    balusterInstanced.setMatrixAt(i, dummy.matrix);

    dummy.position.set(2.75 + i * 0.56, 0.7, 5.42);
    dummy.updateMatrix();
    balusterInstanced.setMatrixAt(6 + i, dummy.matrix);
  }
  balusterInstanced.instanceMatrix.needsUpdate = true;
  houseGroup.add(balusterInstanced);

  // ============================================================================
  // 5. BATCHED CONTACT AO SHADOWS (1 DC) + MERGED STATIC & 360° CUTAWAY WALLS
  // ============================================================================
  const contactShadowSpecs: ContactShadowRectSpec[] = [
    { x: -4.4, z: -3.5, w: 2.95, d: 2.7 }, // Bed
    { x: -2.55, z: -4.35, w: 1.05, d: 0.96 }, // Nightstand
    { x: -0.15, z: -4.52, w: 2.86, d: 0.92 }, // Tall bookcase
    { x: 3.55, z: -4.02, w: 3.4, d: 1.56 }, // Dario's desk
    { x: 3.45, z: -2.95, w: 0.72, d: 0.72 }, // Study stool
    { x: 5.5, z: -1.65, w: 1.04, d: 1.8 }, // Map stand
    { x: -5.36, z: 0.75, w: 1.58, d: 2.78 }, // Fireplace plinth
    { x: -5.42, z: 2.22, w: 0.88, d: 0.88 }, // Firewood basket/rack
    { x: -3.0, z: 1.05, w: 2.15, d: 1.65 }, // Dining table
    { x: -3.0, z: 0.42, w: 0.82, d: 0.72 }, // North dining chair
    { x: -3.0, z: 1.68, w: 0.82, d: 0.72 }, // South dining chair
    { x: 5.28, z: 1.1, w: 1.52, d: 2.34 }, // Workshop bench
    { x: 3.4, z: 2.6, w: 1.76, d: 1.14 }, // Supply chest
    { x: -1.78, z: -4.45, w: 0.68, d: 0.68 }, // Planter NW
    { x: 1.56, z: -4.45, w: 0.66, d: 0.66 }, // Planter NE
    { x: -4.55, z: 2.88, w: 0.72, d: 0.72 }, // Planter SW
    { x: 0.15, z: -0.55, w: 4.02, d: 4.38, y: 0.158 }, // Main rug edge AO (strictly clear of planks 0.152 & rug 0.160)
  ];
  houseGroup.add(
    createMergedContactShadowsMesh(contactShadowSpecs, kit.contactShadowMat)
  );

  // Merge all static warm lantern & armillary glow cores into ONE mesh (1 DC)
  if (staticLanternGlowGeos.length > 0) {
    houseGroup.add(
      new THREE.Mesh(mergeStaticGeometries(staticLanternGlowGeos), kit.lanternGlowMat)
    );
  }

  // Merge mantel embroidered cloth & bookcase mini-banner into ONE mesh (1 DC)
  if (mantelClothGeos.length > 0) {
    houseGroup.add(
      new THREE.Mesh(mergeStaticGeometries(mantelClothGeos), kit.mantelClothMat)
    );
  }

  const addMergedStatic = (
    target: THREE.Group,
    geos: THREE.BufferGeometry[],
    mat: THREE.MeshStandardMaterial,
    castShadow: boolean,
    receiveShadow: boolean
  ) => {
    if (geos.length === 0) return;
    const mesh = new THREE.Mesh(mergeStaticGeometries(geos), mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    target.add(mesh);
  };

  addMergedStatic(houseGroup, woodFloorGeos, kit.woodFloorMat, false, true);
  addMergedStatic(houseGroup, plasterBaseGeos, kit.plasterWallMat, false, true);
  const permHandle = permanentSolid.build(kit.matteVertexMat, initialTheme, true, true);
  if (permHandle) {
    permHandle.mesh.matrixAutoUpdate = false;
    permHandle.mesh.updateMatrix();
    houseGroup.add(permHandle.mesh);
    batchedHandles.push(permHandle);
  }

  const buildCutawayWallGroup = (name: string, b: CutawayWallBuckets): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    addMergedStatic(g, b.plaster, kit.plasterWallMat, true, true);
    const solidHandle = b.solid.build(kit.matteVertexMat, initialTheme, true, true);
    if (solidHandle) {
      solidHandle.mesh.matrixAutoUpdate = false;
      solidHandle.mesh.updateMatrix();
      g.add(solidHandle.mesh);
      batchedHandles.push(solidHandle);
    }
    addMergedStatic(g, b.vista, kit.windowVistaMat, false, false);
    addMergedStatic(g, b.glass, kit.windowGlassMat, false, false);
    houseGroup.add(g);
    return g;
  };

  const northWallUpper = buildCutawayWallGroup('casa_wall_north_upper', northBuckets);
  const southWallUpper = buildCutawayWallGroup('casa_wall_south_upper', southBuckets);
  const eastWallUpper = buildCutawayWallGroup('casa_wall_east_upper', eastBuckets);
  const westWallUpper = buildCutawayWallGroup('casa_wall_west_upper', westBuckets);

  // Heraldic Perceptrón Tapestry Banner hung cleanly proud (+6 cm) of West chimney breast (-5.19)
  const chimneyBanner = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.08), kit.bannerMat);
  chimneyBanner.rotation.y = Math.PI / 2;
  chimneyBanner.position.set(-5.13, 2.42, 0.75);
  westWallUpper.add(chimneyBanner);

  // Soft diagonal window sunlight shafts + window-grid floor light pools (merged per wall!)
  addMergedWindowSunbeamsToWall(northWallUpper, kit.sunbeamMat, kit.floorSunPatchMat, [
    {
      windowPos: new THREE.Vector3(-3.85, 2.28, -4.82),
      inwardDir: new THREE.Vector3(0.22, 0, 1),
      width: 1.75,
    },
    {
      windowPos: new THREE.Vector3(3.55, 2.28, -4.82),
      inwardDir: new THREE.Vector3(-0.18, 0, 1),
      width: 1.95,
    },
  ]);
  addMergedWindowSunbeamsToWall(westWallUpper, kit.sunbeamMat, kit.floorSunPatchMat, [
    {
      windowPos: new THREE.Vector3(-5.82, 2.24, -3.25),
      inwardDir: new THREE.Vector3(1, 0, 0.16),
      width: 1.55,
    },
  ]);

  // Gently swaying Cozy Hanging Central Lantern (3 draw calls total)
  const hangingLantern = createCozyHangingLantern(
    kit.matteVertexMat,
    initialTheme,
    kit.lanternGlowMat,
    kit.hearthHaloMat,
    0.15,
    4.02,
    -0.55
  );
  if (hangingLantern.frameHandle) {
    batchedHandles.push(hangingLantern.frameHandle);
  }
  houseGroup.add(hangingLantern.pivot);

  const resolvedHouse = assetManager.resolveSlot('diorama.cottage', () => houseGroup, {
    scopeId,
  });
  root.add(resolvedHouse.object);

  // ============================================================================
  // 6. EXTERIOR PINES FRAMING THE COTTAGE (Instanced -> 1 draw call)
  // ============================================================================
  const treeCount = 8;
  const pineCanopyGeo = new THREE.ConeGeometry(0.82, 2.05, 6);
  const pineCanopyMat = new THREE.MeshStandardMaterial({
    color: theme.foliageTints[0],
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const pineInstances = new THREE.InstancedMesh(pineCanopyGeo, pineCanopyMat, treeCount);
  const exteriorTreeCoords: readonly [number, number, number][] = [
    [-8.6, -1.2, 1.08],
    [-8.8, 2.8, 0.96],
    [8.6, -1.0, 1.06],
    [8.8, 3.0, 0.94],
    [-7.4, -7.2, 1.15],
    [7.4, -7.0, 1.12],
    [-2.4, -7.8, 1.04],
    [2.8, -7.6, 1.02],
  ];
  exteriorTreeCoords.forEach(([x, z, s], idx) => {
    dummy.position.set(x, 0.72 * s, z);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, idx * 1.1, 0);
    dummy.updateMatrix();
    pineInstances.setMatrixAt(idx, dummy.matrix);
    tintColor.set(theme.foliageTints[idx % theme.foliageTints.length]);
    pineInstances.setColorAt(idx, tintColor);
  });
  pineInstances.instanceMatrix.needsUpdate = true;
  if (pineInstances.instanceColor) {
    pineInstances.instanceColor.needsUpdate = true;
  }
  pineInstances.computeBoundingSphere();
  assetManager.trackInScope(scopeId, pineInstances);
  root.add(pineInstances);

  const applySurroundBiomePalette = (biome: WorldBiomeKind | null) => {
    if (biome && biome !== 'breeze_plaza') {
      const profile = BIOME_INTERIOR_PROFILES[biome];
      grassMat.color.set(profile.foliageTone);
      strataMat.color.set(profile.stoneBase);
      pineCanopyMat.color.set(profile.foliageTone);
    } else {
      grassMat.color.set(activeDioramaTheme.grassPrimary);
      strataMat.color.set(activeDioramaTheme.strataColors[0]);
      pineCanopyMat.color.set(activeDioramaTheme.foliageTints[0]);
    }
  };

  applySurroundBiomePalette(activeBiome);

  const recolorAllBatches = () => {
    const activeThemeCfg = kit.getTheme();
    for (const h of batchedHandles) {
      h.recolor(activeThemeCfg);
    }
  };

  const syncAtmosphereAndLocalLights = () => {
    const haloBoost = localLightRig.getProfile().shaderHaloBoost;
    kit.updateSolarAtmosphere(
      lastSunElevation,
      lastGoldenFactor,
      haloBoost,
      lastSkyHorizonHex,
      lastOvercastFactor
    );
    localLightRig.updateSolar(lastSunElevation, lastGoldenFactor);
  };

  syncAtmosphereAndLocalLights();

  const skyScratch = new THREE.Color();

  return {
    zoneId: 'aldea_brisa_casa',
    root,
    groundHeightAt(x: number, z: number): number {
      if (Math.abs(x) <= 6.25 && z >= -5.25 && z <= 5.65) {
        return 0.14;
      }
      return -0.23;
    },
    update(_dt: number, elapsed: number, reducedMotion: boolean): void {
      kit.updateAnimation(elapsed, reducedMotion);
      localLightRig.updateAnimation(elapsed, reducedMotion);
      if (reducedMotion) {
        return;
      }
      signalShard.rotation.y = elapsed * 1.15;
      signalShard.position.y = 1.46 + Math.sin(elapsed * 2.2) * 0.06;
      hangingLantern.pivot.rotation.z = Math.sin(elapsed * 1.25) * 0.036;
    },
    updateCameraView(cameraPosition: THREE.Vector3, targetPosition: THREE.Vector3): void {
      northWallUpper.visible = !(
        cameraPosition.z < -4.35 ||
        (cameraPosition.z < targetPosition.z - 1.1 && cameraPosition.z < -2.4)
      );
      westWallUpper.visible = !(
        cameraPosition.x < -5.25 ||
        (cameraPosition.x < targetPosition.x - 1.1 && cameraPosition.x < -3.0)
      );
      eastWallUpper.visible = !(
        cameraPosition.x > 5.25 ||
        (cameraPosition.x > targetPosition.x + 1.1 && cameraPosition.x > 3.0)
      );
      southWallUpper.visible = !(cameraPosition.z > 2.75 && targetPosition.z < 3.45);
    },
    updateSolarLighting(
      sunDirection: THREE.Vector3,
      _sunColor: THREE.Color,
      skyBottomColor: THREE.Color,
      _fogColor: THREE.Color,
      goldenFactor: number,
      overcastFactor = 0
    ): void {
      lastSunElevation = sunDirection.y;
      lastGoldenFactor = goldenFactor;
      lastOvercastFactor = overcastFactor;
      skyScratch
        .copy(skyBottomColor)
        .lerp(new THREE.Color('#f7e4bc'), 0.35 + goldenFactor * 0.25);
      lastSkyHorizonHex = `#${skyScratch.getHexString()}`;
      syncAtmosphereAndLocalLights();
    },
    setInteriorArchetype(archetype: InteriorArchetypeId): void {
      const nextTheme = kit.applyArchetype(
        archetype,
        variantSeed,
        activeBiome,
        interiorModuleOverrides
      );
      localLightRig.applyTheme(nextTheme);
      recolorAllBatches();
      applyPlankTints();
      applyBookColors();
    },
    getInteriorArchetype(): InteriorArchetypeId {
      return kit.archetype;
    },
    setInteriorBiome(biome: WorldBiomeKind | null): void {
      activeBiome = biome;
      const nextTheme = kit.applyArchetype(
        kit.archetype,
        variantSeed,
        activeBiome,
        interiorModuleOverrides
      );
      localLightRig.applyTheme(nextTheme);
      applySurroundBiomePalette(activeBiome);
      recolorAllBatches();
      applyPlankTints();
      applyBookColors();
    },
    getInteriorBiome(): WorldBiomeKind | null {
      return activeBiome;
    },
    getInteriorVariantSeed(): number {
      return variantSeed;
    },
    getInteriorStructuralKey(): string {
      return structuralKey;
    },
    getLocalPointLightCount(): number {
      return localLightRig.getActivePointLightCount();
    },
    getInteriorLightingBias() {
      const t = kit.getTheme();
      return {
        sunTint: t.interiorSunTint,
        bounceGround: t.interiorBounceGround,
      };
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      activeDioramaTheme = nextTheme;
      applySurroundBiomePalette(activeBiome);
    },
    applyQuality(quality: RenderQualityPreset): void {
      localLightRig.applyQuality(quality, ctx.isSoftwareWebGL);
      syncAtmosphereAndLocalLights();
    },
    getInstanceCount(): number {
      return treeCount + plankCount + bookCount + balusterCount;
    },
    dispose(): void {
      kit.disposeTextures();
    },
  };
}
