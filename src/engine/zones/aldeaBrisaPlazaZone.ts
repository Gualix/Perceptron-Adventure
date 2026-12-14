import * as THREE from 'three';
import {
  ALDEA_KIOSK_LAYOUT,
  ALDEA_PATH_CURVES,
  computeAldeaMeadowMicroRelief,
  getRioBrisaProfile,
  isValidAldeaGrassPatchSpot,
  RIO_BRISA_PIER,
  RIO_BRISA_WATER_Y,
  sampleAldeaBrisaBedHeight,
  sampleOrganicPathCurve,
} from '../../core/aldeaTerrainMath';
import type { RenderQualityPreset } from '../../core/engineBenchmark';
import { buildAnimatedLowPolyCowHerd } from '../aldeaCowHerd';
import {
  generateCozyPathCurbstones,
  generateCozyRuralFloraAndDetails,
} from '../cozyEnvironmentBuilder';
import {
  applyCozyPainterlySurface,
  syncCozyFacadeMaterialsWithPalette,
  syncCozyFacadeMaterialsWithSun,
} from '../cozySurfaceMaterials';
import { buildThemedPortal } from '../themedPortalBuilder';
import {
  ALDEA_HOUSE_PALETTES,
  appendDistinctAldeaHouse,
  type AldeaDistinctHouseSpec,
} from '../aldeaHouseVariants';
import {
  appendColonialStreetLamp,
  appendIslandPerimeterStoneWall,
  appendUpgradedRioBrisaBridge,
} from '../aldeaPerimeterWall';
import { buildAldeaTreeVariety } from '../aldeaTreeVariety';
import {
  appendTransformedColoredGeo,
  buildCozyBuntingGarlandGeometry,
  buildCozyFlowerPlanterGeometry,
  buildCozyMilkCanPairGeometry,
  buildCozyPastureShelterGeometry,
  buildCozyRaisedCropBedGeometry,
  buildCozyWaterTroughGeometry,
  type CozyCropBedKind,
} from '../cozyBlock2Kit';
import { buildCozyRockArchetype } from '../cozyNatureCatalog';
import { appendCozyCivicBuilding } from '../cozyCivicBuildings';
import {
  batchGroupMeshesByMaterial,
  buildAldeaBrisaTerrain,
  buildChapelStainedGlassRosette,
  buildHighAltitudeClouds,
  buildProceduralRootBeacon,
  buildScenicArenalHorizon,
  buildWindTurbine,
  computeAldeaBrisaGroundHeight,
  getRioBrisaCenterZ,
  isOnAldeaPath,
  mergeStaticGeometries,
  mergeVertexColoredGeometries,
  type DioramaPaletteTheme,
  type VillageArchitectureBuckets,
} from '../dioramaProps';
import {
  createCozyAquaticEcosystemMesh,
  type CozyAquaticPlacementPoint,
} from '../cozyAquaticCatalog';
import { generateAldeaFacetedGrassPatches } from '../facetedGrassPatchGenerator';
import { generateProceduralFlagstonePaths } from '../flagstonePathGenerator';
import { buildRusticPathLanterns } from '../rusticPathLanterns';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Builds the canonical Cozy Low Poly faceted mossy shoreline boulder geometry.
 */
function buildAlpineBoulderGeometry(): THREE.BufferGeometry {
  return buildCozyRockArchetype('mossy', 311);
}

/**
 * Zone 2: Aldea Brisa (High-Craft Costa Rican Low Poly Village).
 * - Continuous triangulated vertex-colored terrain (zero Z-fighting, carved Río Brisa)
 * - 5 detailed Costa Rican gable-roof houses (including Casa de Mito with curved hammock & bougainvillea)
 * - White Capilla with real gable pediment, open 4-pillar belfry, golden bell & cross
 * - Sculpted Low Poly cows (Holstein + brown/white), multi-lobe trees & tropical palm trees
 * - 3 spinning Wind Turbines (Eólicas) + Lake/Mountains/Volcán Arenal horizon
 */
export function buildAldeaBrisaPlazaZone(ctx: ZoneBuildContext): WorldZoneInstance {
  const root = new THREE.Group();
  root.name = 'zone:aldea_brisa_plaza';

  const { assetManager, scopeId, theme, quality } = ctx;
  const computeGroundHeight = computeAldeaBrisaGroundHeight;

  // 1. Continuous triangulated terrain + carved Río Brisa + waterfall
  const terrain = buildAldeaBrisaTerrain(theme);
  const resolvedIsland = assetManager.resolveSlot('diorama.island', () => terrain.group, {
    scopeId,
  });
  root.add(resolvedIsland.object);

  // 2. Distant Scenic Horizon: Lake + Mountains + Volcán Arenal (North / -Z)
  const arenalHorizon = buildScenicArenalHorizon(theme);
  assetManager.trackInScope(scopeId, arenalHorizon.group);
  root.add(arenalHorizon.group);

  // 3. Red Raíz Beacon crystal centered on top of the walkable Plaza Kiosk deck
  const beaconResolved = assetManager.resolveSlot(
    'diorama.beacon',
    () => buildProceduralRootBeacon(),
    { scopeId }
  );
  const beaconObj = beaconResolved.object;
  beaconObj.scale.setScalar(0.48);
  beaconObj.position.set(
    0,
    sampleAldeaBrisaBedHeight(0, 0) + ALDEA_KIOSK_LAYOUT.deckHeightOffset,
    0
  );
  root.add(beaconObj);

  // 4. Three Modern Wind Turbines (Eólicas) on the NE hill — replacing the old windmill
  const turbineSpecs: readonly [number, number, number, number][] = [
    [12.0, -13.6, 0.36, 0.92],
    [15.4, -15.6, 0.22, 1.06],
    [18.2, -12.8, 0.45, 0.84],
  ];
  const turbines = turbineSpecs.map(([tx, tz, rotY, scale]) => {
    const built = buildWindTurbine(scale);
    built.group.position.set(tx, computeGroundHeight(tx, tz) - 0.08, tz);
    built.group.rotation.y = rotY;
    assetManager.trackInScope(scopeId, built.group);
    root.add(built.group);
    return built;
  });

  // 5. Batched High-Craft Village Architecture & Props (9 shared matte materials total)
  const villageGroup = new THREE.Group();
  villageGroup.name = 'AldeaBrisaE18VillageProps';

  const staticArchMat = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.03,
      flatShading: true,
    }),
    'cozy_facade',
    {
      detailStrength: 0.82,
      groundRefY: 0.36,
      eaveRefHeight: 2.32,
      earthColor: theme.sandPath,
      honeySunColor: theme.sunColor,
    }
  );
  const coloredArchMat = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.04,
      flatShading: true,
    }),
    'cozy_facade',
    {
      detailStrength: 0.84,
      groundRefY: 0.36,
      eaveRefHeight: 2.32,
      earthColor: theme.sandPath,
      honeySunColor: theme.sunColor,
    }
  );
  const cozyFacadeMats: readonly THREE.MeshStandardMaterial[] = [
    staticArchMat,
    coloredArchMat,
  ];
  syncCozyFacadeMaterialsWithPalette(cozyFacadeMats, theme);
  const accentsMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.05,
    flatShading: true,
  });

  const buckets: VillageArchitectureBuckets = {
    wall: [],
    roof: [],
    timber: [],
    stone: [],
    window: [],
    gold: [],
    pink: [],
    yellow: [],
    foliage: [],
    coloredArch: [],
  };

  const pushGeo = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    rotZ = 0
  ) => {
    if (rotZ !== 0) geo.rotateZ(rotZ);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(x, y, z);
    bucket.push(geo);
  };

  // --- 5a. Five Distinct Cozy Low Poly Village Houses (Aldea Brisa · Casas, 9-point grounded) ---
  const villageHouses: readonly AldeaDistinctHouseSpec[] = [
    {
      id: 'casa_mito',
      archetype: 'mito_cottage',
      x: -12.2,
      y: computeGroundHeight(-12.2, -2.0) - 0.08,
      z: -2.0,
      rotY: 1.38,
      palette: ALDEA_HOUSE_PALETTES.mito_cottage,
      groundHeightAt: computeGroundHeight,
    },
    {
      id: 'casa_nw_mirador',
      archetype: 'two_story_mirador',
      x: -5.8,
      y: computeGroundHeight(-5.8, -8.8) - 0.08,
      z: -8.8,
      rotY: 0.42,
      palette: ALDEA_HOUSE_PALETTES.two_story_mirador,
      groundHeightAt: computeGroundHeight,
    },
    {
      id: 'casa_e_taller',
      archetype: 'artisan_workshop',
      x: 8.4,
      y: computeGroundHeight(8.4, -1.6) - 0.08,
      z: -1.6,
      rotY: -1.25,
      palette: ALDEA_HOUSE_PALETTES.artisan_workshop,
      groundHeightAt: computeGroundHeight,
    },
    {
      id: 'casa_ne_pergola',
      archetype: 'garden_pergola',
      x: 13.8,
      y: computeGroundHeight(13.8, -7.4) - 0.08,
      z: -7.4,
      rotY: -0.68,
      palette: ALDEA_HOUSE_PALETTES.garden_pergola,
      groundHeightAt: computeGroundHeight,
    },
    {
      id: 'casa_se_patio_l',
      archetype: 'l_shaped_courtyard',
      x: 2.8,
      y: computeGroundHeight(2.8, 9.6) - 0.08,
      z: 9.6,
      rotY: -0.32,
      palette: ALDEA_HOUSE_PALETTES.l_shaped_courtyard,
      groundHeightAt: computeGroundHeight,
    },
  ];
  for (const houseSpec of villageHouses) {
    appendDistinctAldeaHouse(buckets, houseSpec);
  }
  villageGroup.userData.houseArchetypes = villageHouses.map((h) => h.archetype);
  villageGroup.userData.houseWallPalettes = villageHouses.map((h) => h.palette.wall);
  villageGroup.userData.houseRoofPalettes = villageHouses.map((h) => h.palette.roof);

  // --- 5b. Cozy Village Church (Iglesia de la Aldea) at (+4.6, -10.4) + Polychrome Stained-Glass Rosette ---
  const churchResult = appendCozyCivicBuilding(buckets.coloredArch ?? buckets.wall, {
    archetype: 'iglesia_aldea',
    x: 4.6,
    z: -10.4,
    rotY: 0,
    groundHeightAt: computeGroundHeight,
  });
  const rosettePos = churchResult.rosetteAnchor ?? {
    x: 4.85,
    y: churchResult.grounding.floorY + 3.36,
    z: -10.4 + 2.36,
  };
  const chapelRosette = buildChapelStainedGlassRosette(
    rosettePos.x,
    rosettePos.y - 3.32,
    rosettePos.z - 2.38
  );
  villageGroup.add(chapelRosette);

  // --- 5d. Spacious Walkable Hexagonal Kiosk (2 Grand N/S Staircases) + Cupola & Festive Bunting ---
  const plazaY = sampleAldeaBrisaBedHeight(0, 0);
  const deckTopH = ALDEA_KIOSK_LAYOUT.deckHeightOffset;
  const hexAlignRot = Math.PI / 6; // aligns flat hexagonal faces cleanly along North (-Z) & South (+Z)

  // Deep hexagonal stone foundation skirt + 2-step plinth & wide walkable floor deck
  pushGeo(
    buckets.stone,
    new THREE.CylinderGeometry(3.22, 3.34, 0.42, 6),
    0,
    plazaY - 0.19,
    0,
    hexAlignRot
  );
  pushGeo(
    buckets.stone,
    new THREE.CylinderGeometry(3.04, 3.22, 0.17, 6),
    0,
    plazaY + 0.085,
    0,
    hexAlignRot
  );
  pushGeo(
    buckets.stone,
    new THREE.CylinderGeometry(
      ALDEA_KIOSK_LAYOUT.deckOuterRadius,
      ALDEA_KIOSK_LAYOUT.deckOuterRadius + 0.12,
      deckTopH - 0.14,
      6
    ),
    0,
    plazaY + 0.16 + (deckTopH - 0.14) * 0.5,
    0,
    hexAlignRot
  );
  pushGeo(
    buckets.stone,
    new THREE.CylinderGeometry(
      ALDEA_KIOSK_LAYOUT.deckOuterRadius + 0.05,
      ALDEA_KIOSK_LAYOUT.deckOuterRadius + 0.05,
      0.04,
      6
    ),
    0,
    plazaY + deckTopH - 0.02,
    0,
    hexAlignRot
  );

  // Two opposite grand stone staircases (South +Z and North -Z) with 3 crisp steps & low cheek walls
  const stairW = ALDEA_KIOSK_LAYOUT.stairHalfWidth * 2;
  for (const dir of [1, -1] as const) {
    // 3 stepped masonry treads climbing smoothly from plaza ground (z=3.34) to kiosk deck (z=2.18)
    const treadConfigs: readonly [number, number, number][] = [
      [2.44, 0.48, deckTopH * 0.88],
      [2.82, 0.44, deckTopH * 0.56],
      [3.18, 0.36, deckTopH * 0.28],
    ];
    for (const [tz, td, th] of treadConfigs) {
      const groundedH = th + 0.28;
      pushGeo(
        buckets.stone,
        new THREE.BoxGeometry(stairW, groundedH, td),
        0,
        plazaY + th - groundedH * 0.5,
        dir * tz
      );
    }
    // Flanking low sculpted stone cheek walls framing each grand entrance
    for (const sx of [
      -ALDEA_KIOSK_LAYOUT.stairHalfWidth - 0.09,
      ALDEA_KIOSK_LAYOUT.stairHalfWidth + 0.09,
    ]) {
      pushGeo(
        buckets.stone,
        new THREE.BoxGeometry(0.18, deckTopH + 0.14, 1.08),
        sx,
        plazaY + (deckTopH + 0.14) * 0.5,
        dir * 2.82
      );
    }
  }

  const kioskR = ALDEA_KIOSK_LAYOUT.columnRadius;
  const openEdgeSet = new Set<number>(ALDEA_KIOSK_LAYOUT.openEdgeIndices);
  const colHeight = 2.52;
  const beamY = plazaY + deckTopH + colHeight;

  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI * 2) / 6;
    const na = ((i + 1) * Math.PI * 2) / 6;
    const px = Math.cos(a) * kioskR;
    const pz = Math.sin(a) * kioskR;
    const nx = Math.cos(na) * kioskR;
    const nz = Math.sin(na) * kioskR;
    const dx = nx - px;
    const dz = nz - pz;
    const spanLen = Math.hypot(dx, dz);
    const spanYaw = Math.atan2(dx, dz);
    const mx = (px + nx) * 0.5;
    const mz = (pz + nz) * 0.5;

    // Stone column pedestal + chamfered timber column + flared wooden capital
    pushGeo(
      buckets.stone,
      new THREE.CylinderGeometry(0.18, 0.22, 0.34, 6),
      px,
      plazaY + deckTopH + 0.17,
      pz
    );
    pushGeo(
      buckets.timber,
      new THREE.CylinderGeometry(0.115, 0.13, colHeight, 6),
      px,
      plazaY + deckTopH + colHeight * 0.5,
      pz
    );
    pushGeo(
      buckets.timber,
      new THREE.CylinderGeometry(0.19, 0.125, 0.14, 6),
      px,
      beamY - 0.08,
      pz
    );

    // Upper hexagonal eave beam + decorative wooden spandrel arch brackets (arcos de madera)
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.15, 0.17, spanLen + 0.14),
      mx,
      beamY,
      mz,
      spanYaw
    );
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.11, 0.08, spanLen - 0.18),
      mx,
      beamY - 0.14,
      mz,
      spanYaw
    );
    for (const dir of [-1, 1]) {
      const archGeo = new THREE.BoxGeometry(0.095, 0.1, 0.72);
      archGeo.rotateX(dir * 0.54);
      archGeo.rotateY(spanYaw);
      archGeo.translate(
        mx + (dx / spanLen) * dir * (spanLen * 0.31),
        beamY - 0.28,
        mz + (dz / spanLen) * dir * (spanLen * 0.31)
      );
      buckets.timber.push(archGeo);
    }

    // Warm hanging kiosk lantern (farolito) suspended under every upper arch center
    pushGeo(
      buckets.window,
      new THREE.CylinderGeometry(0.022, 0.022, 0.28, 4),
      mx * 0.94,
      beamY - 0.24,
      mz * 0.94
    );
    pushGeo(
      buckets.gold,
      new THREE.OctahedronGeometry(0.13, 0),
      mx * 0.94,
      beamY - 0.46,
      mz * 0.94
    );
    pushGeo(
      buckets.window,
      new THREE.ConeGeometry(0.14, 0.1, 6),
      mx * 0.94,
      beamY - 0.35,
      mz * 0.94
    );

    // Cozy festive triangular bunting garland (guirnalda de banderines) strung high between eave columns
    if (buckets.coloredArch) {
      const inset = 0.96;
      buckets.coloredArch.push(
        buildCozyBuntingGarlandGeometry(
          px * inset,
          beamY - 0.14,
          pz * inset,
          nx * inset,
          beamY - 0.14,
          nz * inset,
          { sag: 0.22, pennantCount: 7 }
        )
      );
    }

    // Calado openwork balustrade railings on the 4 diagonal sides (North & South grand stairs stay wide open!)
    if (!openEdgeSet.has(i)) {
      pushGeo(
        buckets.timber,
        new THREE.BoxGeometry(0.13, 0.09, spanLen - 0.08),
        mx,
        plazaY + deckTopH + 0.82,
        mz,
        spanYaw
      );
      pushGeo(
        buckets.timber,
        new THREE.BoxGeometry(0.1, 0.07, spanLen - 0.08),
        mx,
        plazaY + deckTopH + 0.24,
        mz,
        spanYaw
      );
      for (let b = 1; b <= 6; b += 1) {
        const t = b / 7;
        pushGeo(
          buckets.timber,
          new THREE.BoxGeometry(0.055, 0.56, 0.055),
          px + dx * t,
          plazaY + deckTopH + 0.53,
          pz + dz * t,
          spanYaw
        );
      }
      const diamond = new THREE.BoxGeometry(0.065, 0.36, 0.36);
      diamond.rotateX(Math.PI * 0.25);
      diamond.rotateY(spanYaw);
      diamond.translate(mx, plazaY + deckTopH + 0.53, mz);
      buckets.timber.push(diamond);
    }

    // Raised terracotta hip ridge rib climbing from column corner to cupola eaves
    const hipGeo = new THREE.BoxGeometry(0.11, 0.1, 2.94);
    hipGeo.rotateX(0.42);
    hipGeo.rotateY(Math.atan2(px, pz));
    hipGeo.translate(px * 0.72, beamY + 0.48, pz * 0.72);
    buckets.roof.push(hipGeo);
  }

  // Double-tiered hexagonal terracotta kiosk roof + stepped Cozy shingle collars + cupola
  pushGeo(
    buckets.roof,
    new THREE.CylinderGeometry(0.96, 3.62, 1.18, 6),
    0,
    beamY + 0.56,
    0,
    hexAlignRot
  );
  pushGeo(
    buckets.roof,
    new THREE.CylinderGeometry(1.78, 2.72, 0.2, 6),
    0,
    beamY + 0.64,
    0,
    hexAlignRot
  );
  pushGeo(
    buckets.roof,
    new THREE.CylinderGeometry(2.74, 3.68, 0.18, 6),
    0,
    beamY + 0.22,
    0,
    hexAlignRot
  );
  pushGeo(
    buckets.timber,
    new THREE.CylinderGeometry(3.22, 3.3, 0.12, 6),
    0,
    beamY + 0.02,
    0,
    hexAlignRot
  );
  pushGeo(
    buckets.window,
    new THREE.CylinderGeometry(0.76, 0.82, 0.44, 6),
    0,
    beamY + 1.32,
    0,
    hexAlignRot
  );
  for (let c = 0; c < 6; c += 1) {
    const ca = (c * Math.PI * 2) / 6;
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.09, 0.52, 0.09),
      Math.cos(ca) * 0.85,
      beamY + 1.33,
      Math.sin(ca) * 0.85
    );
  }
  // Upper & lower molded wooden cupola cornices (cupulín ventilado)
  pushGeo(
    buckets.timber,
    new THREE.CylinderGeometry(0.98, 1.04, 0.1, 6),
    0,
    beamY + 1.1,
    0,
    hexAlignRot
  );
  pushGeo(
    buckets.timber,
    new THREE.CylinderGeometry(1.04, 0.96, 0.1, 6),
    0,
    beamY + 1.56,
    0,
    hexAlignRot
  );
  pushGeo(
    buckets.roof,
    new THREE.ConeGeometry(1.38, 0.9, 6),
    0,
    beamY + 1.98,
    0,
    hexAlignRot
  );
  pushGeo(
    buckets.gold,
    new THREE.CylinderGeometry(0.12, 0.22, 0.16, 6),
    0,
    beamY + 2.38,
    0,
    hexAlignRot
  );
  pushGeo(buckets.gold, new THREE.OctahedronGeometry(0.18, 0), 0, beamY + 2.6, 0);
  pushGeo(buckets.gold, new THREE.ConeGeometry(0.08, 0.44, 6), 0, beamY + 2.92, 0);

  // Stylized Costa Rican colonial Plaza street lamps (farolas) set generously outside the kiosk ring
  appendColonialStreetLamp(
    buckets,
    -4.45,
    sampleAldeaBrisaBedHeight(-4.45, 0.35),
    0.35,
    0
  );
  appendColonialStreetLamp(buckets, 4.45, sampleAldeaBrisaBedHeight(4.45, 0.35), 0.35, 0);

  // Spaciously positioned Plaza wooden benches opening a wide promenade ring around the kiosk
  const addBench = (bx: number, bz: number, rotY: number) => {
    const gy = sampleAldeaBrisaBedHeight(bx, bz);
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(1.38, 0.1, 0.46),
      bx,
      gy + 0.44,
      bz,
      rotY
    );
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(1.38, 0.24, 0.08),
      bx - Math.sin(rotY) * 0.2,
      gy + 0.72,
      bz - Math.cos(rotY) * 0.2,
      rotY
    );
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.12, 0.44, 0.42),
      bx - Math.cos(rotY) * 0.48,
      gy + 0.22,
      bz + Math.sin(rotY) * 0.48,
      rotY
    );
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.12, 0.44, 0.42),
      bx + Math.cos(rotY) * 0.48,
      gy + 0.22,
      bz - Math.sin(rotY) * 0.48,
      rotY
    );
  };
  addBench(-2.65, 4.45, 0.34);
  addBench(2.65, 4.45, -0.34);

  // --- 5e. Wooden Fences + Campo Ganadero Hay Shelter + Campos Furrowed Crops ---
  const addFenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.round(len / 1.8));
    const rotY = Math.atan2(dx, dz);
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const gy = computeGroundHeight(px, pz);
      pushGeo(buckets.timber, new THREE.BoxGeometry(0.12, 0.84, 0.12), px, gy + 0.42, pz);
    }
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const my = computeGroundHeight(mx, mz);
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.08, 0.1, len),
      mx,
      my + 0.62,
      mz,
      rotY
    );
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.08, 0.1, len),
      mx,
      my + 0.34,
      mz,
      rotY
    );
  };

  // Campo Ganadero corral fence
  addFenceSegment(-15.5, 5.8, -9.6, 5.8);
  addFenceSegment(-15.5, 5.8, -15.5, 12.2);
  addFenceSegment(-15.5, 12.2, -6.8, 12.2);
  addFenceSegment(-6.8, 7.6, -6.8, 12.2);

  // Cozy Block 2 Pasture Kit: Pitched terracotta-tile hay shelter + 3 golden hay bales,
  // timber livestock water trough with crystal turquoise water, and paired matte pewter milk cans (+0 DC!)
  const coloredRuralBucket = buckets.coloredArch ?? buckets.wall;
  appendTransformedColoredGeo(
    coloredRuralBucket,
    buildCozyPastureShelterGeometry(617),
    -14.15,
    computeGroundHeight(-14.15, 7.65),
    7.65,
    0.04
  );
  appendTransformedColoredGeo(
    coloredRuralBucket,
    buildCozyWaterTroughGeometry(),
    -11.35,
    computeGroundHeight(-11.35, 6.55),
    6.55,
    0.06
  );
  appendTransformedColoredGeo(
    coloredRuralBucket,
    buildCozyMilkCanPairGeometry(),
    -12.75,
    computeGroundHeight(-12.75, 6.62),
    6.62,
    0.28
  );

  // Eólicas & East pasture fences
  addFenceSegment(9.6, -11.4, 18.8, -10.8);
  addFenceSegment(12.2, -3.4, 18.8, -1.8);

  // Campos de cultivo (+8.2..+14.2, +5.2..+10.4) with 4 grounded Cozy timber-framed raised crop beds
  // (`cabbage`, `berry_trellis`, `root_veg`) + 2 rustic wooden flower trough planters (+0 DC!)
  addFenceSegment(8.2, 5.2, 14.2, 5.2);
  addFenceSegment(14.2, 5.2, 14.2, 10.4);
  addFenceSegment(8.2, 10.4, 14.2, 10.4);
  addFenceSegment(8.2, 7.4, 8.2, 10.4);

  const raisedBedPlacements: readonly [number, number, CozyCropBedKind, number][] = [
    [9.85, 6.55, 'cabbage', 411],
    [12.55, 6.55, 'berry_trellis', 423],
    [9.85, 8.85, 'root_veg', 437],
    [12.55, 8.85, 'cabbage', 449],
  ];
  for (const [bx, bz, cropKind, bedSeed] of raisedBedPlacements) {
    appendTransformedColoredGeo(
      coloredRuralBucket,
      buildCozyRaisedCropBedGeometry(cropKind, bedSeed),
      bx,
      computeGroundHeight(bx, bz),
      bz,
      0
    );
  }
  for (const [px, pz, pYaw, pSeed] of [
    [8.55, 5.68, 0.0, 557],
    [13.65, 9.88, Math.PI * 0.5, 563],
  ] as const) {
    appendTransformedColoredGeo(
      coloredRuralBucket,
      buildCozyFlowerPlanterGeometry(pSeed),
      px,
      computeGroundHeight(px, pz),
      pz,
      pYaw
    );
  }

  villageGroup.userData.cozyBlock2Summary = {
    waterfallMouthStyle: 'stone_sluice_arch',
    coconutPalmCount: 0,
    raisedCropBeds: raisedBedPlacements.map((b) => b[2]),
    flowerPlanterCount: 5,
    hasPastureShelter: true,
    hasWaterTrough: true,
    hasMilkCans: true,
    kioskBuntingGarlands: 6,
    swallowtailBanners: 8,
  };

  // --- 5f. Upgraded Arched Timber Bridge over Río Brisa (Dressed-Stone Piers, Zero Z-Fighting & Lanterns) ---
  appendUpgradedRioBrisaBridge(buckets, computeGroundHeight, sampleAldeaBrisaBedHeight);

  // --- 5f-perimeter. Detailed Medium-Height Masonry Stone Perimeter Wall around the Island Rim ---
  const perimeterWallSummary = appendIslandPerimeterStoneWall(
    buckets,
    sampleAldeaBrisaBedHeight
  );
  villageGroup.userData.perimeterWallSummary = perimeterWallSummary;

  // --- 5f-bis. Rustic Walkable Wooden Pier (Muelle) over the Remanso Lagoon (x=5.4, z=11.45..14.65) ---
  const pierCx = RIO_BRISA_PIER.centerX;
  const pierDeckY = computeGroundHeight(pierCx, RIO_BRISA_PIER.centerZ);
  const pierStartZ = RIO_BRISA_PIER.minZ;
  const pierEndZ = RIO_BRISA_PIER.maxZ;
  const pierWidth = RIO_BRISA_PIER.maxX - RIO_BRISA_PIER.minX; // 1.90 m

  // Low stone shore abutment anchoring the north end of the pier into the bank
  pushGeo(
    buckets.stone,
    new THREE.BoxGeometry(pierWidth + 0.28, 0.48, 0.56),
    pierCx,
    pierDeckY - 0.26,
    pierStartZ - 0.05
  );

  // Two longitudinal timber deck stringers running beneath the planks
  for (const sx of [-pierWidth * 0.34, pierWidth * 0.34]) {
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.14, 0.16, pierEndZ - pierStartZ + 0.06),
      pierCx + sx,
      pierDeckY - 0.13,
      (pierStartZ + pierEndZ) * 0.5
    );
  }

  // 11 rustic wooden planks with subtle natural width/tilt variation (completely flat walkable top)
  const pierPlanks = 11;
  for (let i = 0; i < pierPlanks; i += 1) {
    const t = i / (pierPlanks - 1);
    const pz = pierStartZ + 0.14 + t * (pierEndZ - pierStartZ - 0.24);
    const wJitter = i % 3 === 0 ? 0.08 : i % 2 === 0 ? -0.04 : 0.02;
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(pierWidth + wJitter, 0.1, 0.24),
      pierCx + (i % 2 === 0 ? 0.015 : -0.015),
      pierDeckY - 0.05,
      pz
    );
  }

  // 6 sturdy vertical timber pilings driven deep into the riverbed beneath the lagoon + mooring bollard tops
  const pierPostZs = [
    pierStartZ + 0.32,
    (pierStartZ + pierEndZ) * 0.5,
    pierEndZ - 0.14,
  ] as const;
  for (const sx of [-pierWidth * 0.46, pierWidth * 0.46]) {
    const px = pierCx + sx;
    for (let pIdx = 0; pIdx < pierPostZs.length; pIdx += 1) {
      const pz = pierPostZs[pIdx];
      const bedY = sampleAldeaBrisaBedHeight(px, pz) - 0.28;
      const topY = pierDeckY + (pIdx === 2 ? 0.46 : 0.58);
      const postH = Math.max(0.95, topY - bedY);
      pushGeo(
        buckets.timber,
        new THREE.CylinderGeometry(0.085, 0.105, postH, 6),
        px,
        bedY + postH * 0.5,
        pz
      );
    }
    // Single rustic handrail connecting shore & mid posts (leaving the scenic tip open over the water)
    const railLen = pierPostZs[1] - pierPostZs[0];
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.08, 0.08, railLen),
      px,
      pierDeckY + 0.46,
      (pierPostZs[0] + pierPostZs[1]) * 0.5
    );
  }

  // Carved signpost at the south bridge landing (future Portal a la Plaza de la Ciencia)
  const signY = computeGroundHeight(-0.2, 19.6);
  pushGeo(
    buckets.timber,
    new THREE.BoxGeometry(0.14, 1.55, 0.14),
    -0.2,
    signY + 0.78,
    19.6
  );
  pushGeo(
    buckets.wall,
    new THREE.BoxGeometry(0.98, 0.44, 0.08),
    -0.2,
    signY + 1.32,
    19.6,
    0.25
  );

  // --- 5g. Decorative Pink & Yellow Flower Bushes (blossoms firmly embedded in foliage, zero floating petals) ---
  const flowerSpots: readonly [number, number, boolean][] = [
    [-3.6, 2.8, true],
    [3.8, 2.4, true],
    [2.6, -7.8, true],
    [6.6, -7.9, true],
    [-9.2, -3.8, true],
    [-11.8, 12.6, true],
    [7.6, 11.1, true],
    [-6.2, 11.8, false],
    [7.4, -4.4, false],
    [-8.6, 1.4, false],
  ];
  for (const [fx, fz, isPink] of flowerSpots) {
    const fy = computeGroundHeight(fx, fz);
    // Two snug overlapping foliage lobes seated cleanly into the terrain
    pushGeo(buckets.foliage, new THREE.DodecahedronGeometry(0.42, 0), fx, fy + 0.22, fz);
    pushGeo(
      buckets.foliage,
      new THREE.DodecahedronGeometry(0.3, 0),
      fx - 0.16,
      fy + 0.17,
      fz + 0.14
    );
    // Blossoms nestled directly inside the foliage crown (guaranteed overlap, never detached)
    pushGeo(
      isPink ? buckets.pink : buckets.yellow,
      new THREE.IcosahedronGeometry(0.2, 0),
      fx + 0.12,
      fy + 0.4,
      fz + 0.08
    );
    pushGeo(
      isPink ? buckets.pink : buckets.yellow,
      new THREE.IcosahedronGeometry(0.17, 0),
      fx - 0.14,
      fy + 0.35,
      fz - 0.1
    );
    pushGeo(
      isPink ? buckets.pink : buckets.yellow,
      new THREE.IcosahedronGeometry(0.15, 0),
      fx - 0.02,
      fy + 0.42,
      fz + 0.16
    );
  }

  const paintMergedBucket = (
    geos: THREE.BufferGeometry[],
    hex: string
  ): THREE.BufferGeometry | null => {
    if (geos.length === 0) return null;
    const merged = mergeStaticGeometries(geos);
    const col = new THREE.Color(hex);
    const count = merged.getAttribute('position').count;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      arr[i * 3] = col.r;
      arr[i * 3 + 1] = col.g;
      arr[i * 3 + 2] = col.b;
    }
    merged.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return merged;
  };

  // Batch all 4 static shadow-casting architectural buckets into 1 vertex-colored draw call (saves 3 DC!)
  const paintedStaticArch: THREE.BufferGeometry[] = [];
  const pushPaintedArchBucket = (geos: THREE.BufferGeometry[], hex: string) => {
    const painted = paintMergedBucket(geos, hex);
    if (painted) paintedStaticArch.push(painted);
  };
  pushPaintedArchBucket(buckets.wall, '#f5eddc');
  pushPaintedArchBucket(buckets.roof, '#d95343');
  pushPaintedArchBucket(buckets.timber, '#7a4f30');
  pushPaintedArchBucket(buckets.stone, '#8e969e');
  if (paintedStaticArch.length > 0) {
    const staticArchMesh = new THREE.Mesh(
      mergeVertexColoredGeometries(paintedStaticArch),
      staticArchMat
    );
    staticArchMesh.name = 'AldeaBrisaStaticArchProps';
    staticArchMesh.castShadow = true;
    staticArchMesh.receiveShadow = true;
    villageGroup.add(staticArchMesh);
  }

  // Batch all 5 static non-shadow-casting accent buckets into 1 vertex-colored draw call (saves 4 DC!)
  const paintedAccents: THREE.BufferGeometry[] = [];
  const pushPaintedAccentBucket = (geos: THREE.BufferGeometry[], hex: string) => {
    const painted = paintMergedBucket(geos, hex);
    if (painted) paintedAccents.push(painted);
  };
  pushPaintedAccentBucket(buckets.window, '#f2c65e');
  pushPaintedAccentBucket(buckets.gold, '#e4bc4e');
  pushPaintedAccentBucket(buckets.pink, '#ec6fa4');
  pushPaintedAccentBucket(buckets.yellow, '#f4ca3e');
  pushPaintedAccentBucket(buckets.foliage, '#649742');
  if (paintedAccents.length > 0) {
    const accentsMesh = new THREE.Mesh(
      mergeVertexColoredGeometries(paintedAccents),
      accentsMat
    );
    accentsMesh.name = 'AldeaBrisaVillageAccents';
    accentsMesh.castShadow = false;
    accentsMesh.receiveShadow = true;
    villageGroup.add(accentsMesh);
  }

  if (buckets.coloredArch && buckets.coloredArch.length > 0) {
    const distinctHousesMesh = new THREE.Mesh(
      mergeVertexColoredGeometries(buckets.coloredArch),
      coloredArchMat
    );
    distinctHousesMesh.name = 'AldeaBrisaDistinctHouseFacades';
    distinctHousesMesh.castShadow = true;
    distinctHousesMesh.receiveShadow = true;
    villageGroup.add(distinctHousesMesh);
  }

  // Shared damp mud patch spots on Aldea Brisa paths so flagstones & curbstones frame them cleanly without clipping
  const aldeaMudPatchSpots: readonly [number, number, number, number][] = [
    [-1.72, 7.65, 0.92, 0.35],
    [-0.92, 11.25, 0.84, -0.42],
    [-6.85, -1.62, 0.82, 0.18],
    [3.15, -5.65, 0.78, -0.6],
    [-5.85, -6.95, 0.86, 0.55],
  ];
  const isInsideMudPatch = (x: number, z: number, padScale = 0.88): boolean => {
    for (const [mx, mz, ms] of aldeaMudPatchSpots) {
      if (Math.hypot(x - mx, z - mz) < ms * padScale) return true;
    }
    return false;
  };

  // --- 5h. Individual Non-Overlapping Low Poly Flagstones (3 sculpted archetypes = 3 draw calls) ---
  const flagstonePaths = generateProceduralFlagstonePaths({
    curves: ALDEA_PATH_CURVES,
    rings: [
      {
        centerX: 0,
        centerZ: 0,
        radius: 4.35,
        count: 32,
        widthScale: 1.05,
      },
    ],
    heightAt: sampleAldeaBrisaBedHeight,
    shouldSkip: (x, z) => {
      const river = getRioBrisaProfile(x);
      if (Math.abs(z - river.centerZ) < river.waterHalfWidth + 0.48) return true;
      if (z > 12.9 && z < 17.6 && Math.abs(x + 2.0) < 2.15) return true;
      // Keep central kiosk deck & stairs crisp without stones overlapping stone steps
      if (Math.hypot(x, z) < 3.48) return true;
      if (Math.abs(x) < 1.15 && Math.abs(z) < 3.55) return true;
      // Frame damp mud puddles naturally around their rim instead of clipping through puddle water
      if (isInsideMudPatch(x, z, 0.88)) return true;
      // Clear Plaza colonial lamp pedestals & wooden plaza benches
      if (
        Math.hypot(x + 4.45, z - 0.35) < 0.62 ||
        Math.hypot(x - 4.45, z - 0.35) < 0.62 ||
        Math.hypot(x + 2.65, z - 4.45) < 0.88 ||
        Math.hypot(x - 2.65, z - 4.45) < 0.88
      ) {
        return true;
      }
      return false;
    },
    stylePreset: 'village_artisanal',
    seed: 55109,
    quality,
    theme,
    primaryMeshName: 'E18ParkSteppingPavers',
    plazaExcludeRadius: 4.88,
  });
  // --- 5i. Discreet Beveled Stone Curbstones (Bordillos) on Primary Avenues, Curves & Plaza Ring (1 DC) ---
  const curbCurvePolylines = ALDEA_PATH_CURVES.map((c) => ({
    id: c.id,
    points: sampleOrganicPathCurve(c, 6),
  }));
  const isNearOtherPath = (x: number, z: number, excludeId: string): boolean => {
    for (const poly of curbCurvePolylines) {
      if (poly.id === excludeId) continue;
      const pts = poly.points;
      for (let i = 0; i < pts.length - 1; i += 1) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const lenSq = dx * dx + dz * dz;
        const t =
          lenSq > 1e-6
            ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lenSq))
            : 0;
        const dist = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
        if (dist < (a.halfWidth + b.halfWidth) * 0.5 + 0.32) {
          return true;
        }
      }
    }
    return false;
  };
  const pathCurbstones = generateCozyPathCurbstones({
    curves: ALDEA_PATH_CURVES,
    rings: [
      {
        centerX: 0,
        centerZ: 0,
        radius: 5.04,
        spacing: 0.44,
      },
    ],
    heightAt: sampleAldeaBrisaBedHeight,
    shouldSkip: (x, z, sourceCurveId) => {
      const river = getRioBrisaProfile(x);
      if (Math.abs(z - river.centerZ) < river.waterHalfWidth + 0.62) return true;
      if (z > 12.8 && z < 17.7 && Math.abs(x + 2.0) < 2.35) return true;
      if (sourceCurveId !== 'plaza_ring' && Math.hypot(x, z) < 5.08) return true;
      if (Math.hypot(x + 2.0, z - 20.15) < 2.35) return true;
      if (isInsideMudPatch(x, z, 0.96)) return true;
      if (
        Math.hypot(x + 4.45, z - 0.35) < 0.96 ||
        Math.hypot(x - 4.45, z - 0.35) < 0.96 ||
        Math.hypot(x + 2.65, z - 4.45) < 1.05 ||
        Math.hypot(x - 2.65, z - 4.45) < 1.05
      ) {
        return true;
      }
      return isNearOtherPath(x, z, sourceCurveId);
    },
    seed: 66217,
    quality,
    theme,
  });

  // --- 5j. Low-Height Rustic Stone & Timber Path Lanterns with Warm Ground Pools (3 DC, 0 PointLight) ---
  const houseKeepoutSpots: readonly [number, number, number][] = [
    [-12.2, -2.0, 3.05], // Casa de Mito
    [-5.8, -8.8, 2.55], // Casa Mirador NO
    [4.6, -10.4, 3.05], // Capilla
    [8.4, -1.6, 2.65], // Taller Este
    [13.8, -7.4, 2.55], // Casa Pérgola NE
    [2.8, 9.6, 2.65], // Casa Patio SE
    [-9.6, -13.8, 2.3], // Portal Sendero
    [-2.0, 21.0, 2.5], // Portal Puente Sur
    [-4.45, 0.35, 1.5], // Farola alta Plaza O
    [4.45, 0.35, 1.5], // Farola alta Plaza E
    [-2.65, 4.45, 1.35], // Banca Plaza O
    [2.65, 4.45, 1.35], // Banca Plaza E
  ];
  const rusticLanterns = buildRusticPathLanterns({
    curves: ALDEA_PATH_CURVES,
    heightAt: (x, z) =>
      sampleAldeaBrisaBedHeight(x, z) + computeAldeaMeadowMicroRelief(x, z),
    shouldSkip: (x, z, curveId) => {
      const river = getRioBrisaProfile(x);
      if (Math.abs(z - river.centerZ) < river.waterHalfWidth + 0.95) return true;
      if (z > 12.1 && z < 18.2 && Math.abs(x + 2.0) < 2.6) return true;
      if (Math.hypot(x, z) < 5.3) return true;
      for (const [kx, kz, kr] of houseKeepoutSpots) {
        if (Math.hypot(x - kx, z - kz) < kr) return true;
      }
      return isNearOtherPath(x, z, curveId);
    },
    spacing: 3.35,
    edgeOffset: 0.44,
    quality,
    theme,
  });

  // Batch all static village architecture/props by shared material to cut GPU draw calls & shadow passes
  batchGroupMeshesByMaterial(villageGroup);

  villageGroup.add(flagstonePaths.group);
  villageGroup.add(pathCurbstones.mesh);
  villageGroup.add(rusticLanterns.group);
  villageGroup.updateMatrixWorld(true);
  villageGroup.traverse((obj) => {
    obj.matrixAutoUpdate = false;
  });

  assetManager.trackInScope(scopeId, villageGroup);
  root.add(villageGroup);

  // 6. Sculpted & Animated Low Poly Cows (Holstein herd + East Pasture brown/white cows)
  const cowHerd = buildAnimatedLowPolyCowHerd([
    {
      x: -11.4,
      y: computeGroundHeight(-11.4, 9.4),
      z: 9.4,
      rotY: 1.15,
      variant: 'holstein',
      pose: 'standing',
      scale: 1.05,
    },
    {
      x: -9.2,
      y: computeGroundHeight(-9.2, 8.0),
      z: 8.0,
      rotY: -0.65,
      variant: 'holstein',
      pose: 'standing',
      scale: 0.96,
    },
    {
      x: -8.6,
      y: computeGroundHeight(-8.6, 10.6),
      z: 10.6,
      rotY: 2.2,
      variant: 'holstein',
      pose: 'resting',
      scale: 0.88,
    },
    {
      x: 14.8,
      y: computeGroundHeight(14.8, -0.4),
      z: -0.4,
      rotY: -1.45,
      variant: 'brown_white',
      pose: 'standing',
      scale: 1.0,
    },
    {
      x: 17.0,
      y: computeGroundHeight(17.0, 1.2),
      z: 1.2,
      rotY: 2.35,
      variant: 'brown_white',
      pose: 'standing',
      scale: 0.94,
    },
  ]);
  cowHerd.applyPalette(theme);
  assetManager.trackInScope(scopeId, cowHerd.group);
  root.add(cowHerd.group);

  // 7. Four-Species Mountain-Tropical Tree Variety (Oaks, Tiered Cypresses, Flowering Tabebuias + Batched Palms)
  const treeVariety = buildAldeaTreeVariety(computeGroundHeight, theme, quality);
  assetManager.trackInScope(scopeId, treeVariety.group);
  root.add(treeVariety.group);

  const rand = seededRandom(202607);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // Instanced sculpted alpine boulders: Bosque + clustered Río Brisa shoreline & semi-submerged lagoon rocks
  const rockCoords: [number, number, number, number][] = [
    // Bosque outcrops
    [-15.4, -10.8, 0.98, 0],
    [-11.8, -11.4, 0.84, 0],
    [-14.0, -8.4, 0.74, 0],
    // SW waterfall & west stream bank clusters (x = -16.2 .. -4.8)
    [-15.8, getRioBrisaCenterZ(-15.8) - 1.85, 1.12, 0],
    [-15.1, getRioBrisaCenterZ(-15.1) - 1.35, 0.72, 0],
    [-14.6, getRioBrisaCenterZ(-14.6) + 1.85, 1.05, 0],
    [-12.2, getRioBrisaCenterZ(-12.2) - 1.65, 0.88, 0],
    [-11.4, getRioBrisaCenterZ(-11.4) - 1.45, 0.56, 0],
    [-9.2, getRioBrisaCenterZ(-9.2) + 1.72, 0.95, 0],
    [-8.4, getRioBrisaCenterZ(-8.4) + 1.45, 0.58, 0],
    [-6.1, getRioBrisaCenterZ(-6.1) - 1.65, 0.92, 0],
    [-5.3, getRioBrisaCenterZ(-5.3) + 1.68, 0.84, 0],
    // Bridge flank boulders (clear of bridge deck)
    [-4.35, getRioBrisaCenterZ(-4.35) - 1.75, 0.68, 0],
    [0.55, getRioBrisaCenterZ(0.55) + 1.85, 0.92, 0],
    [1.35, getRioBrisaCenterZ(1.35) + 1.55, 0.58, 0],
    // Scenic Remanso Lagoon layered bank boulders + semi-submerged stones (matching alpine reference!)
    [
      2.4,
      getRioBrisaProfile(2.4).centerZ - getRioBrisaProfile(2.4).waterHalfWidth - 0.12,
      1.08,
      0,
    ],
    [
      3.1,
      getRioBrisaProfile(3.1).centerZ - getRioBrisaProfile(3.1).waterHalfWidth + 0.25,
      0.66,
      0.08,
    ],
    [
      3.8,
      getRioBrisaProfile(3.8).centerZ + getRioBrisaProfile(3.8).waterHalfWidth - 0.05,
      1.18,
      0,
    ],
    [
      4.6,
      getRioBrisaProfile(4.6).centerZ + getRioBrisaProfile(4.6).waterHalfWidth + 0.18,
      0.74,
      0,
    ],
    [
      7.4,
      getRioBrisaProfile(7.4).centerZ - getRioBrisaProfile(7.4).waterHalfWidth - 0.08,
      1.02,
      0,
    ],
    [
      8.2,
      getRioBrisaProfile(8.2).centerZ - getRioBrisaProfile(8.2).waterHalfWidth + 0.22,
      0.64,
      0.06,
    ],
    [
      7.8,
      getRioBrisaProfile(7.8).centerZ + getRioBrisaProfile(7.8).waterHalfWidth - 0.15,
      1.24,
      0,
    ],
    [
      8.9,
      getRioBrisaProfile(8.9).centerZ + getRioBrisaProfile(8.9).waterHalfWidth + 0.08,
      0.82,
      0,
    ],
    // Partially submerged river stones visible through the translucent emerald-teal lagoon!
    [2.9, getRioBrisaCenterZ(2.9) + 0.45, 0.72, 1],
    [7.6, getRioBrisaCenterZ(7.6) + 0.28, 0.88, 1],
    [8.3, getRioBrisaCenterZ(8.3) - 0.18, 0.56, 1],
    [5.8, getRioBrisaCenterZ(5.8) + 1.65, 0.78, 1],
    [-7.6, getRioBrisaCenterZ(-7.6) - 0.35, 0.62, 1],
    [12.4, getRioBrisaCenterZ(12.4) + 0.25, 0.64, 1],
    // East stream banks & headwater rocky spring grotto (x = 11.8 .. 21.4)
    [
      11.4,
      getRioBrisaProfile(11.4).centerZ - getRioBrisaProfile(11.4).waterHalfWidth - 0.18,
      0.94,
      0,
    ],
    [
      13.6,
      getRioBrisaProfile(13.6).centerZ + getRioBrisaProfile(13.6).waterHalfWidth - 0.05,
      1.02,
      0,
    ],
    [
      16.2,
      getRioBrisaProfile(16.2).centerZ - getRioBrisaProfile(16.2).waterHalfWidth - 0.1,
      1.06,
      0,
    ],
    [18.8, getRioBrisaCenterZ(18.8) - 1.5, 1.28, 0],
    [19.4, getRioBrisaCenterZ(19.4) + 1.45, 1.18, 0],
    [20.6, getRioBrisaCenterZ(20.6) - 0.75, 1.42, 0],
    [21.0, getRioBrisaCenterZ(21.0) + 0.65, 1.26, 0],
  ];
  const maxRocks = rockCoords.length;
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  applyCozyPainterlySurface(rockMat, 'cozy_stone', {
    detailStrength: 0.88,
    mossStrength: 0.35,
  });
  const rocks = new THREE.InstancedMesh(buildAlpineBoulderGeometry(), rockMat, maxRocks);
  rocks.name = 'AldeaBrisaShoreBoulders';
  // Shoreline and submerged riverbed boulders sit low along the waterline; receiving shadows preserves grounding while saving ~8.6k shadow tris.
  rocks.castShadow = false;
  rocks.receiveShadow = true;
  const rockPalette = ['#ffffff', '#f5f0e8', '#ece7f0', '#e6e0e6'] as const;
  for (let i = 0; i < maxRocks; i += 1) {
    const [rx, rz, s, isSubmerged] = rockCoords[i];
    const bedY = sampleAldeaBrisaBedHeight(rx, rz);
    const yPos =
      isSubmerged > 0.5
        ? Math.min(bedY + 0.12 * s, RIO_BRISA_WATER_Y - 0.14 + 0.08 * s)
        : bedY - 0.03 * s;
    dummy.position.set(rx, yPos, rz);
    dummy.rotation.set(rand() * 0.14, rand() * Math.PI * 2, rand() * 0.14);
    dummy.scale.set(
      s * (1.05 + rand() * 0.22),
      s * (0.9 + rand() * 0.2),
      s * (0.98 + rand() * 0.22)
    );
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    tint.set(rockPalette[i % rockPalette.length]);
    rocks.setColorAt(i, tint);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) {
    rocks.instanceColor.needsUpdate = true;
  }

  // Unified 1-DC Cozy Aquatic Ecosystem for Río Brisa & Remanso Lagoon:
  // - Submerged smooth river pebbles visible through clear turquoise shallows
  // - Shoreline reeds with velvety brown cattails hugging riverbanks & pier shoulders
  // - Floating notched lily pads & sculpted pink lotus flowers in calm Remanso coves
  // - Remanso wooden pier lantern crane-post (0 PointLight), barrel & gently rocking wooden-and-blue rowboat
  const cattailSpots: CozyAquaticPlacementPoint[] = [];
  const reedSamplesX = [
    -15.0, -13.6, -12.0, -10.5, -8.8, -7.2, -5.6, -4.4, 0.7, 1.9, 3.0, 4.05, 6.75, 7.6,
    8.6, 9.6, 10.8, 12.2, 13.8, 15.4, 17.0, 18.4,
  ];
  for (const rx of reedSamplesX) {
    const prof = getRioBrisaProfile(rx);
    for (const side of [-1, 1] as const) {
      const rz =
        prof.centerZ + side * (prof.waterHalfWidth + 0.04 + (rand() - 0.4) * 0.28);
      if (rx >= 4.2 && rx <= 6.6 && side === -1 && rz < 12.4) continue;
      if (isOnAldeaPath(rx, rz, 0.25)) continue;
      const sx = rx + (rand() - 0.5) * 0.42;
      const bedY = sampleAldeaBrisaBedHeight(sx, rz);
      cattailSpots.push({
        x: sx,
        y: Math.max(bedY - 0.04, RIO_BRISA_WATER_Y - 0.16),
        z: rz,
        scale: 0.84 + rand() * 0.42,
        rotY: rand() * Math.PI * 2,
      });
    }
  }
  // Lush cattail tufts framing the wooden pier shoulders (just like the reference dock!)
  for (const [cx, cz, sc] of [
    [RIO_BRISA_PIER.minX - 0.36, 12.35, 1.15],
    [RIO_BRISA_PIER.minX - 0.52, 12.88, 0.96],
    [RIO_BRISA_PIER.maxX + 0.36, 12.28, 1.12],
    [RIO_BRISA_PIER.maxX + 0.56, 12.82, 0.92],
  ] as const) {
    const bedY = sampleAldeaBrisaBedHeight(cx, cz);
    cattailSpots.push({
      x: cx,
      y: Math.max(bedY - 0.04, RIO_BRISA_WATER_Y - 0.16),
      z: cz,
      scale: sc,
      rotY: rand() * Math.PI * 2,
    });
  }

  // Smooth submerged river pebbles distributed across crystal-clear shallow margins & Remanso floor
  const pebbleSpots: CozyAquaticPlacementPoint[] = [];
  const pebbleXs = [
    -14.2, -11.8, -9.4, -7.0, -4.8, 1.2, 2.6, 3.8, 4.9, 6.2, 7.4, 8.6, 10.2, 12.4, 15.2,
    17.6,
  ];
  for (let i = 0; i < pebbleXs.length; i += 1) {
    const px = pebbleXs[i];
    const prof = getRioBrisaProfile(px);
    const side = i % 2 === 0 ? 1 : -1;
    const pz = prof.centerZ + side * prof.waterHalfWidth * (0.42 + (i % 3) * 0.14);
    const bedY = sampleAldeaBrisaBedHeight(px, pz);
    pebbleSpots.push({
      x: px,
      y: bedY + 0.01,
      z: pz,
      scale: 0.78 + (i % 3) * 0.18,
      rotY: rand() * Math.PI * 2,
    });
  }
  // Extra visible shallow cobbles right around the Remanso pier & southern sunlit rim
  for (const [px, pz, sc] of [
    [3.35, getRioBrisaCenterZ(3.35) + 1.45, 0.95],
    [4.45, getRioBrisaCenterZ(4.45) + 1.85, 1.05],
    [6.15, getRioBrisaCenterZ(6.15) + 1.95, 0.92],
    [7.85, getRioBrisaCenterZ(7.85) + 1.55, 0.88],
    [4.1, getRioBrisaCenterZ(4.1) - 1.55, 0.82],
    [7.2, getRioBrisaCenterZ(7.2) - 1.35, 0.86],
  ] as const) {
    pebbleSpots.push({
      x: px,
      y: sampleAldeaBrisaBedHeight(px, pz) + 0.015,
      z: pz,
      scale: sc,
      rotY: rand() * Math.PI * 2,
    });
  }

  // Floating notched green lily pads & sculpted pink lotus blossoms in calm Remanso pools & coves
  const lilyPadSpots: (CozyAquaticPlacementPoint & { readonly hasLotus?: boolean })[] = [
    // Primary Remanso lotus cluster (center-right foreground, clear of pier & boat)
    {
      x: 4.15,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(4.15) + 0.95,
      scale: 1.08,
      rotY: 0.4,
      hasLotus: true,
    },
    {
      x: 3.68,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(3.68) + 1.28,
      scale: 0.88,
      rotY: 2.1,
    },
    {
      x: 4.55,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(4.55) + 1.38,
      scale: 0.82,
      rotY: 4.0,
    },
    // East Remanso lotus cluster near reeds & moored rowboat
    {
      x: 7.42,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(7.42) + 0.88,
      scale: 1.12,
      rotY: 1.5,
      hasLotus: true,
    },
    {
      x: 7.92,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(7.92) + 0.58,
      scale: 0.84,
      rotY: 3.7,
    },
    {
      x: 6.95,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(6.95) + 1.24,
      scale: 0.92,
      rotY: 5.2,
    },
    // South cove lotus accent
    {
      x: 5.65,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(5.65) + 1.52,
      scale: 1.02,
      rotY: 2.8,
      hasLotus: true,
    },
    {
      x: 5.18,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(5.18) + 1.65,
      scale: 0.78,
      rotY: 0.9,
    },
    // Quiet eastern bend pads
    {
      x: 11.4,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(11.4) + 0.65,
      scale: 0.96,
      rotY: 1.2,
      hasLotus: true,
    },
    {
      x: 11.88,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(11.88) + 0.42,
      scale: 0.76,
      rotY: 4.4,
    },
    // Sheltered west bank cove downstream of the bridge
    {
      x: -6.4,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(-6.4) + 0.68,
      scale: 0.94,
      rotY: 2.3,
      hasLotus: true,
    },
    {
      x: -5.92,
      y: RIO_BRISA_WATER_Y + 0.006,
      z: getRioBrisaCenterZ(-5.92) + 0.82,
      scale: 0.78,
      rotY: 5.1,
    },
  ];

  const aquaticEcosystem = createCozyAquaticEcosystemMesh({
    name: 'AldeaBrisaAquaticEcosystem',
    pebbleSpots,
    cattailSpots,
    lilyPadSpots,
    remansoPierBoat: {
      pierMinX: RIO_BRISA_PIER.minX,
      pierMaxX: RIO_BRISA_PIER.maxX,
      pierMinZ: RIO_BRISA_PIER.minZ,
      pierMaxZ: RIO_BRISA_PIER.maxZ,
      pierDeckY,
      waterY: RIO_BRISA_WATER_Y,
    },
    seed: 9411,
  });
  assetManager.trackInScope(scopeId, aquaticEcosystem.mesh);
  root.add(aquaticEcosystem.mesh);

  // Instanced lush 6-blade fanned Low Poly grass clusters concentrated along path shoulders,
  // curbstones, rocks, benches & open meadows (1 draw call, vertex-colored root-to-tip gradient!)
  const tuftBlades: THREE.BufferGeometry[] = [];
  const bladeRootCol = new THREE.Color('#5a7a30');
  const bladeTipCol = new THREE.Color('#b4cb52');
  const bladeSpecs: readonly [number, number, number, number, number, number][] = [
    // [offsetX, offsetZ, radius, height, tiltRad, yawRad]
    [0.0, 0.0, 0.068, 0.5, 0.14, 0.25],
    [-0.08, 0.05, 0.062, 0.44, 0.34, 2.35],
    [0.09, 0.04, 0.064, 0.42, 0.36, -0.75],
    [-0.05, -0.08, 0.058, 0.38, 0.38, 3.85],
    [0.07, -0.07, 0.058, 0.36, 0.4, -2.15],
    [0.01, 0.09, 0.055, 0.34, 0.42, 1.48],
  ];
  for (const [bx, bz, br, bh, tilt, yaw] of bladeSpecs) {
    const blade = new THREE.ConeGeometry(br, bh, 3);
    blade.scale(1.25, 1.0, 0.42);
    blade.translate(0, bh * 0.5, 0);
    blade.rotateZ(tilt);
    blade.rotateY(yaw);
    blade.translate(bx, 0, bz);
    const nonIdx = blade.index ? blade.toNonIndexed() : blade;
    if (nonIdx !== blade) blade.dispose();
    const posAttr = nonIdx.getAttribute('position');
    const colArr = new Float32Array(posAttr.count * 3);
    const cTmp = new THREE.Color();
    for (let v = 0; v < posAttr.count; v += 1) {
      const t = THREE.MathUtils.clamp(posAttr.getY(v) / bh, 0, 1);
      cTmp.copy(bladeRootCol).lerp(bladeTipCol, t * t * 0.88 + t * 0.12);
      colArr[v * 3] = cTmp.r;
      colArr[v * 3 + 1] = cTmp.g;
      colArr[v * 3 + 2] = cTmp.b;
    }
    nonIdx.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    tuftBlades.push(nonIdx);
  }
  const tuftGeo = mergeVertexColoredGeometries(tuftBlades);

  const grassTuftMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  applyCozyPainterlySurface(grassTuftMat, 'cozy_foliage', { detailStrength: 0.6 });

  const maxTufts = 340;
  const grassTufts = new THREE.InstancedMesh(tuftGeo, grassTuftMat, maxTufts);
  grassTufts.name = 'AldeaBrisaGrassTufts';
  grassTufts.receiveShadow = true;
  const tuftColorIndices: number[] = [];
  let placedTufts = 0;

  const tryPlaceGrassTuft = (
    gx: number,
    gz: number,
    minScale: number,
    maxScale: number,
    pathMargin = 0.06
  ): boolean => {
    if (placedTufts >= maxTufts) return false;
    const distCenter = Math.hypot(gx, gz);
    if (distCenter < 4.92 || distCenter > 22.8) return false;
    const prof = getRioBrisaProfile(gx);
    if (
      isOnAldeaPath(gx, gz, pathMargin) ||
      Math.abs(gz - prof.centerZ) < prof.bankHalfWidth + 0.12
    ) {
      return false;
    }
    const gy = computeGroundHeight(gx, gz) + computeAldeaMeadowMicroRelief(gx, gz);
    const s = minScale + rand() * (maxScale - minScale);
    dummy.position.set(gx, gy - 0.035, gz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.86 + rand() * 0.28), s);
    dummy.updateMatrix();
    grassTufts.setMatrixAt(placedTufts, dummy.matrix);
    tuftColorIndices.push(placedTufts % 4);
    placedTufts += 1;
    return true;
  };

  // Phase A: ~200 lush grass tufts hugging primary & secondary path shoulders + plaza ring
  // so soft blades organically break up the stone curbstones (just like the reference!).
  const shoulderPts = ALDEA_PATH_CURVES.flatMap((c) => sampleOrganicPathCurve(c, 11));
  for (let attempt = 0; attempt < 900 && placedTufts < 185; attempt += 1) {
    const pt = shoulderPts[Math.floor(rand() * shoulderPts.length)];
    const nx = -pt.tz;
    const nz = pt.tx;
    const side = rand() > 0.5 ? 1 : -1;
    const lat = side * (pt.halfWidth + 0.16 + rand() * 0.68);
    tryPlaceGrassTuft(
      pt.x + nx * lat + (rand() - 0.5) * 0.25,
      pt.z + nz * lat + (rand() - 0.5) * 0.25,
      0.78,
      1.26,
      0.04
    );
  }
  // Ring accents around plaza border and key bench/fence corners
  for (let i = 0; i < 24 && placedTufts < 210; i += 1) {
    const a = (i / 24) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    const r = 5.18 + rand() * 0.52;
    tryPlaceGrassTuft(Math.cos(a) * r, Math.sin(a) * r, 0.82, 1.2, 0.06);
  }

  // Phase B: Open meadow & hillside clusters filling out the Cozy rural lawns
  for (let attempt = 0; attempt < 720 && placedTufts < maxTufts; attempt += 1) {
    const a = rand() * Math.PI * 2;
    const r = 5.5 + Math.sqrt(rand()) * 17.0;
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    tryPlaceGrassTuft(gx, gz, 0.72, 1.24, 0.24);
  }
  grassTufts.count = placedTufts;
  grassTufts.instanceMatrix.needsUpdate = true;

  const applyTuftPalette = (activeTheme: DioramaPaletteTheme) => {
    const primary = new THREE.Color(activeTheme.grassPrimary);
    const sand = new THREE.Color(activeTheme.sandPath);
    const sunCol = new THREE.Color(activeTheme.sunColor);
    const isFrost = primary.b > primary.r * 1.05;
    const tones = isFrost
      ? [
          new THREE.Color('#c6dae6'),
          new THREE.Color('#d8e6ef'),
          new THREE.Color('#b4ccdc'),
          new THREE.Color('#dde8ee'),
        ]
      : [
          new THREE.Color('#ffffff'),
          new THREE.Color('#f6f3d6').lerp(sunCol, 0.12),
          new THREE.Color('#e6efc6'),
          new THREE.Color('#f4e8be').lerp(sand, 0.16),
        ];
    for (let i = 0; i < placedTufts; i += 1) {
      grassTufts.setColorAt(i, tones[tuftColorIndices[i]]);
    }
    if (grassTufts.instanceColor) {
      grassTufts.instanceColor.needsUpdate = true;
    }
  };
  applyTuftPalette(theme);
  grassTufts.computeBoundingSphere();
  assetManager.trackInScope(scopeId, grassTufts);
  root.add(grassTufts);

  // Sculpted 3D Low Poly faceted grass & moss patches across open meadows (+3 draw calls)
  const facetedGrassPatches = generateAldeaFacetedGrassPatches({
    heightAt: (x, z) =>
      sampleAldeaBrisaBedHeight(x, z) + computeAldeaMeadowMicroRelief(x, z),
    seed: 77321,
    quality,
    theme,
  });
  assetManager.trackInScope(scopeId, facetedGrassPatches.group);
  root.add(facetedGrassPatches.group);

  // Cozy Rural Flora & Ambient Ground Details: daisies, yellow clusters, lavender spikes,
  // flowering bushes, fallen mossy logs, cut tree stumps, fallen ochre leaves/cherry petals,
  // scattered border pebbles & matte mud patches
  const cozyRuralDetails = generateCozyRuralFloraAndDetails({
    radius: 23.0,
    heightAt: (x, z) =>
      sampleAldeaBrisaBedHeight(x, z) + computeAldeaMeadowMicroRelief(x, z),
    isValidMeadowSpot: (x, z, clearance) => isValidAldeaGrassPatchSpot(x, z, clearance),
    pathCurves: ALDEA_PATH_CURVES,
    shouldSkipPathDetail: (x, z) => {
      const river = getRioBrisaProfile(x);
      return (
        Math.abs(z - river.centerZ) < river.waterHalfWidth + 0.45 ||
        Math.hypot(x, z) < 4.55 ||
        (z > 13.0 && z < 17.4 && Math.abs(x + 2.0) < 2.2)
      );
    },
    mudPatchSpots: aldeaMudPatchSpots,
    fallenLogSpots: [
      [-6.8, 3.6, 1.06, 0.42],
      [7.4, -4.8, 0.98, -0.58],
      [-13.8, -5.2, 1.12, 0.88],
      [14.2, 4.6, 1.02, -0.32],
    ],
    logPileSpots: [
      [6.2, -3.6, 1.0, 0.35],
      [-13.2, -7.8, 1.06, -0.45],
    ],
    treeStumpSpots: [
      [-8.4, -2.6, 1.04],
      [6.2, 5.4, 0.96],
      [-11.2, 4.6, 1.08],
      [11.8, -6.4, 0.98],
      [-15.0, 2.8, 1.02],
    ],
    cairnSpots: [
      [-6.9, -9.8, 0.98, 0.22],
      [4.2, 11.4, 0.94, -0.48],
    ],
    rockMoundSpots: [
      [-12.6, 6.8, 1.05, 0.42],
      [13.2, 1.2, 0.96, -0.35],
    ],
    runicMonolithSpots: [[-11.8, -12.6, 1.04, 0.65]],
    densityScale: 1.18,
    seed: 60421,
    quality,
    theme,
  });
  assetManager.trackInScope(scopeId, cozyRuralDetails.group);
  root.add(cozyRuralDetails.group);

  // 8. High-altitude 3D matte sky clouds
  const skyClouds = buildHighAltitudeClouds(theme, 4041);
  assetManager.trackInScope(scopeId, skyClouds.group);
  root.add(skyClouds.group);

  const applyInstanceCounts = (q: RenderQualityPreset) => {
    const ratio = q === 'low' ? 0.6 : q === 'medium' ? 0.82 : 1.0;
    treeVariety.applyQuality(q);
    rocks.count = Math.min(maxRocks, Math.max(18, Math.round(maxRocks * ratio)));
    grassTufts.count = Math.min(
      placedTufts,
      Math.max(64, Math.round(placedTufts * ratio))
    );
    flagstonePaths.applyQuality(q);
    pathCurbstones.applyQuality(q);
    rusticLanterns.applyQuality(q);
    facetedGrassPatches.applyQuality(q);
    cozyRuralDetails.applyQuality(q);
    arenalHorizon.applyQuality?.(q);
    rocks.computeBoundingSphere();
    grassTufts.computeBoundingSphere();
  };
  applyInstanceCounts(quality);

  assetManager.trackInScope(scopeId, rocks);
  root.add(rocks);

  // 9. Themed Low Poly Stone Portals (Ruined/Abandoned at Bridge + Active Forest Crystal in NW Bosque)
  const bridgeAbandonedPortal = buildThemedPortal({
    id: 'bridge_abandoned_science',
    theme: 'ruined_abandoned',
    x: -2.0,
    y: computeGroundHeight(-2.0, 21.0) - 0.04,
    z: 21.0,
    rotY: Math.PI,
    scale: 0.96,
    groundHeightAt: computeGroundHeight,
  });
  const forestCrystalPortal = buildThemedPortal({
    id: 'forest_to_sendero',
    theme: 'forest_crystal',
    x: -9.6,
    y: computeGroundHeight(-9.6, -13.8) - 0.06,
    z: -13.8,
    rotY: 0.62,
    scale: 1.0,
    groundHeightAt: computeGroundHeight,
  });
  assetManager.trackInScope(scopeId, bridgeAbandonedPortal.group);
  assetManager.trackInScope(scopeId, forestCrystalPortal.group);
  root.add(bridgeAbandonedPortal.group, forestCrystalPortal.group);

  return {
    zoneId: 'aldea_brisa_plaza',
    root,
    groundHeightAt: computeGroundHeight,
    update(dt: number, elapsed: number, reducedMotion: boolean): void {
      cowHerd.update(dt, elapsed, reducedMotion);
      rusticLanterns.update(elapsed, reducedMotion);
      if (reducedMotion) {
        return;
      }
      for (let i = 0; i < turbines.length; i += 1) {
        turbines[i].rotorHub.rotation.z -= dt * (0.95 + i * 0.14);
      }
      beaconObj.rotation.y = elapsed * 0.25;
      forestCrystalPortal.update(elapsed, reducedMotion);
      terrain.updateWater(elapsed);
      terrain.updateWaterfallMist(elapsed);
      aquaticEcosystem.update(elapsed, reducedMotion);
      arenalHorizon.update(dt, elapsed, reducedMotion);
      skyClouds.update(dt, elapsed, reducedMotion);
    },
    updateSolarLighting(
      sunDirection: THREE.Vector3,
      sunColor: THREE.Color,
      skyBottomColor: THREE.Color,
      fogColor: THREE.Color,
      goldenFactor: number
    ): void {
      terrain.updateSunLighting(
        sunDirection,
        sunColor,
        skyBottomColor,
        fogColor,
        goldenFactor
      );
      arenalHorizon.updateSolarLighting(
        sunDirection,
        sunColor,
        skyBottomColor,
        fogColor,
        goldenFactor
      );
      rusticLanterns.updateSolarLighting(goldenFactor, sunColor);
      syncCozyFacadeMaterialsWithSun(
        cozyFacadeMats,
        sunDirection,
        sunColor,
        skyBottomColor,
        goldenFactor
      );
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      syncCozyFacadeMaterialsWithPalette(cozyFacadeMats, nextTheme);
      terrain.grassSecondaryMat.color.set(nextTheme.grassSecondary);
      terrain.sandPathMat.color.set(nextTheme.sandPath);
      terrain.applyTerrainPalette(nextTheme);
      terrain.applyWaterPalette(nextTheme);
      aquaticEcosystem.applyPalette(nextTheme);
      flagstonePaths.applyPalette(nextTheme);
      pathCurbstones.applyPalette(nextTheme);
      rusticLanterns.applyPalette(nextTheme);
      facetedGrassPatches.applyPalette(nextTheme);
      cozyRuralDetails.applyPalette(nextTheme);
      applyTuftPalette(nextTheme);
      treeVariety.applyPalette(nextTheme);
      cowHerd.applyPalette(nextTheme);
      arenalHorizon.applyPalette(nextTheme);
      skyClouds.applyPalette(nextTheme);
    },
    applyQuality(nextQuality: RenderQualityPreset): void {
      applyInstanceCounts(nextQuality);
    },
    getInstanceCount(): number {
      const flagstoneInstances = flagstonePaths.variantMeshes.reduce(
        (sum, mesh) => sum + mesh.count,
        0
      );
      const grassPatchInstances = facetedGrassPatches.variantMeshes.reduce(
        (sum, mesh) => sum + mesh.count,
        0
      );
      return (
        treeVariety.getTotalInstanceCount() +
        rocks.count +
        aquaticEcosystem.summary.cattailClusterCount +
        aquaticEcosystem.summary.lilyPadCount +
        grassTufts.count +
        flagstoneInstances +
        pathCurbstones.mesh.count +
        rusticLanterns.getActiveCount() +
        grassPatchInstances +
        cozyRuralDetails.getInstanceCount()
      );
    },
    dispose(): void {
      // Scoped resources disposed cleanly by WorldSceneManager
    },
  };
}
