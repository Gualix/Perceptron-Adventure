import * as THREE from 'three';
import {
  ALDEA_KIOSK_LAYOUT,
  ALDEA_PATH_CURVES,
  computeAldeaMeadowMicroRelief,
  getRioBrisaProfile,
  RIO_BRISA_PIER,
  RIO_BRISA_WATER_Y,
  sampleAldeaBrisaBedHeight,
} from '../../core/aldeaTerrainMath';
import type { RenderQualityPreset } from '../../core/engineBenchmark';
import { buildAnimatedLowPolyCowHerd } from '../aldeaCowHerd';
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
  appendAldeaBrisaChapel,
  appendLowPolyPalmTree,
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
import { generateAldeaFacetedGrassPatches } from '../facetedGrassPatchGenerator';
import { generateProceduralFlagstonePaths } from '../flagstonePathGenerator';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Builds an angular alpine Low Poly shoreline boulder geometry (faceted, asymmetrical, grounded).
 */
function buildAlpineBoulderGeometry(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(0.76, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const flatBottom = y < -0.22 ? -0.22 + (y + 0.22) * 0.35 : y;
    const ridge = 1 + Math.sin(x * 3.1 + z * 2.4) * 0.12;
    pos.setXYZ(i, x * 1.16 * ridge, flatBottom * 0.82, z * 0.96 * ridge);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a lush 6-blade fanned Low Poly shoreline reed cluster (juncos).
 */
function buildReedClusterGeometry(): THREE.BufferGeometry {
  const specs: readonly [number, number, number, number, number, number][] = [
    [-0.14, 0.04, 0.06, 0.92, 0.18, 0.08],
    [0.12, -0.05, 0.06, 1.04, -0.16, -0.1],
    [0.0, 0.11, 0.055, 1.12, 0.05, 0.2],
    [-0.08, -0.12, 0.055, 0.84, 0.14, -0.22],
    [0.17, 0.08, 0.05, 0.78, -0.26, 0.14],
    [-0.18, -0.04, 0.05, 0.74, 0.28, -0.06],
  ];
  const blades: THREE.BufferGeometry[] = [];
  for (const [bx, bz, r, h, tiltZ, tiltX] of specs) {
    const blade = new THREE.ConeGeometry(r, h, 4);
    blade.translate(0, h * 0.5, 0);
    blade.rotateZ(tiltZ);
    blade.rotateX(tiltX);
    blade.translate(bx, -0.04, bz);
    blades.push(blade);
  }
  return mergeStaticGeometries(blades);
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

  const wallMat = new THREE.MeshStandardMaterial({
    color: '#f5eddc',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#d95343',
    roughness: 0.85,
    metalness: 0.03,
    flatShading: true,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: '#7a4f30',
    roughness: 0.87,
    metalness: 0.03,
    flatShading: true,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#8e969e',
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: '#2e495e',
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#e0b84c',
    roughness: 0.78,
    metalness: 0.12,
    flatShading: true,
  });
  const pinkFlowerMat = new THREE.MeshStandardMaterial({
    color: '#e8689e',
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });
  const yellowFlowerMat = new THREE.MeshStandardMaterial({
    color: '#f0c438',
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: '#4e9442',
    roughness: 0.87,
    metalness: 0.02,
    flatShading: true,
  });

  const coloredArchMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.04,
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

  // --- 5a. Five Distinct Costa Rican Village Houses (Casa de Mito + 4 Unique Architectural Styles) ---
  const villageHouses: readonly AldeaDistinctHouseSpec[] = [
    {
      id: 'casa_mito',
      archetype: 'mito_cottage',
      x: -12.2,
      y: computeGroundHeight(-12.2, -2.0) - 0.08,
      z: -2.0,
      rotY: 1.38,
      palette: ALDEA_HOUSE_PALETTES.mito_cottage,
    },
    {
      id: 'casa_nw_mirador',
      archetype: 'two_story_mirador',
      x: -5.8,
      y: computeGroundHeight(-5.8, -8.8) - 0.08,
      z: -8.8,
      rotY: 0.42,
      palette: ALDEA_HOUSE_PALETTES.two_story_mirador,
    },
    {
      id: 'casa_e_taller',
      archetype: 'artisan_workshop',
      x: 8.4,
      y: computeGroundHeight(8.4, -1.6) - 0.08,
      z: -1.6,
      rotY: -1.25,
      palette: ALDEA_HOUSE_PALETTES.artisan_workshop,
    },
    {
      id: 'casa_ne_pergola',
      archetype: 'garden_pergola',
      x: 13.8,
      y: computeGroundHeight(13.8, -7.4) - 0.08,
      z: -7.4,
      rotY: -0.68,
      palette: ALDEA_HOUSE_PALETTES.garden_pergola,
    },
    {
      id: 'casa_se_patio_l',
      archetype: 'l_shaped_courtyard',
      x: 2.8,
      y: computeGroundHeight(2.8, 9.6) - 0.08,
      z: 9.6,
      rotY: -0.32,
      palette: ALDEA_HOUSE_PALETTES.l_shaped_courtyard,
    },
  ];
  for (const houseSpec of villageHouses) {
    appendDistinctAldeaHouse(buckets, houseSpec);
  }
  villageGroup.userData.houseArchetypes = villageHouses.map((h) => h.archetype);
  villageGroup.userData.houseWallPalettes = villageHouses.map((h) => h.palette.wall);
  villageGroup.userData.houseRoofPalettes = villageHouses.map((h) => h.palette.roof);

  // --- 5b. White Village Chapel (Capilla) at (+4.6, -10.4) + Polychrome Stained-Glass Rosette ---
  const chapelY = computeGroundHeight(4.6, -10.4) - 0.08;
  appendAldeaBrisaChapel(buckets, 4.6, chapelY, -10.4);
  const chapelRosette = buildChapelStainedGlassRosette(4.6, chapelY, -10.4);
  villageGroup.add(chapelRosette);

  // --- 5c. Five Ringed Tropical Coconut Palms (Casa de Mito, Chapel, East Pasture & Riverbanks) ---
  appendLowPolyPalmTree(
    buckets.timber,
    buckets.foliage,
    -15.6,
    computeGroundHeight(-15.6, -1.4) - 0.05,
    -1.4,
    1.05,
    -0.4
  );
  appendLowPolyPalmTree(
    buckets.timber,
    buckets.foliage,
    9.2,
    computeGroundHeight(9.2, -9.2) - 0.05,
    -9.2,
    0.88,
    0.7
  );
  appendLowPolyPalmTree(
    buckets.timber,
    buckets.foliage,
    17.8,
    computeGroundHeight(17.8, -1.6) - 0.05,
    -1.6,
    1.1,
    -2.2
  );
  appendLowPolyPalmTree(
    buckets.timber,
    buckets.foliage,
    9.8,
    computeGroundHeight(9.8, 11.4) - 0.05,
    11.4,
    0.96,
    -1.15
  );
  appendLowPolyPalmTree(
    buckets.timber,
    buckets.foliage,
    -15.2,
    computeGroundHeight(-15.2, 6.2) - 0.05,
    6.2,
    0.92,
    0.85
  );

  // --- 5d. Spacious Walkable Hexagonal Kiosk (2 Grand N/S Staircases) + Colonial Lamps + Benches ---
  const plazaY = sampleAldeaBrisaBedHeight(0, 0);
  const deckTopH = ALDEA_KIOSK_LAYOUT.deckHeightOffset;
  const hexAlignRot = Math.PI / 6; // aligns flat hexagonal faces cleanly along North (-Z) & South (+Z)

  // 2-step hexagonal stone base plinth & wide walkable floor deck (top flush at plazaY + deckTopH)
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
      pushGeo(
        buckets.stone,
        new THREE.BoxGeometry(stairW, th, td),
        0,
        plazaY + th * 0.5,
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

  // Double-tiered hexagonal terracotta kiosk roof + ventilated cupola lantern + sculpted golden finial
  pushGeo(
    buckets.roof,
    new THREE.CylinderGeometry(0.96, 3.62, 1.18, 6),
    0,
    beamY + 0.56,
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
      new THREE.BoxGeometry(0.09, 0.48, 0.09),
      Math.cos(ca) * 0.84,
      beamY + 1.32,
      Math.sin(ca) * 0.84
    );
  }
  pushGeo(
    buckets.roof,
    new THREE.ConeGeometry(1.32, 0.86, 6),
    0,
    beamY + 1.92,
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

  // Hay shelter + 2 golden hay bales
  const hayY = computeGroundHeight(-14.2, 7.6);
  for (const [hx, hz] of [
    [-15.0, 6.8],
    [-13.4, 6.8],
    [-15.0, 8.4],
    [-13.4, 8.4],
  ]) {
    pushGeo(buckets.timber, new THREE.BoxGeometry(0.14, 1.5, 0.14), hx, hayY + 0.75, hz);
  }
  pushGeo(
    buckets.roof,
    new THREE.BoxGeometry(2.2, 0.16, 2.1),
    -14.2,
    hayY + 1.56,
    7.6,
    0,
    0.12
  );
  pushGeo(
    buckets.yellow,
    new THREE.BoxGeometry(0.7, 0.54, 0.64),
    -14.55,
    hayY + 0.27,
    7.55
  );
  pushGeo(
    buckets.yellow,
    new THREE.BoxGeometry(0.7, 0.54, 0.64),
    -13.78,
    hayY + 0.27,
    7.65
  );

  // Eólicas & East pasture fences
  addFenceSegment(9.6, -11.4, 18.8, -10.8);
  addFenceSegment(12.2, -3.4, 18.8, -1.8);

  // Campos de cultivo (+8.2..+14.2, +5.2..+10.4) with raised soil furrows & rosette crops
  addFenceSegment(8.2, 5.2, 14.2, 5.2);
  addFenceSegment(14.2, 5.2, 14.2, 10.4);
  addFenceSegment(8.2, 10.4, 14.2, 10.4);
  addFenceSegment(8.2, 7.4, 8.2, 10.4);

  const cropBaseY = computeGroundHeight(11.2, 7.8);
  for (let row = 0; row < 4; row += 1) {
    const cz = 6.2 + row * 1.05;
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(4.8, 0.16, 0.62),
      11.2,
      cropBaseY + 0.08,
      cz
    );
    for (let col = 0; col < 5; col += 1) {
      const cx = 9.2 + col * 1.0;
      pushGeo(
        buckets.foliage,
        new THREE.DodecahedronGeometry(0.28, 0),
        cx,
        cropBaseY + 0.28,
        cz
      );
      if ((row + col) % 2 === 0) {
        pushGeo(
          buckets.yellow,
          new THREE.OctahedronGeometry(0.14, 0),
          cx,
          cropBaseY + 0.48,
          cz
        );
      }
    }
  }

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

  const addBatchedMesh = (
    geos: THREE.BufferGeometry[],
    mat: THREE.Material,
    name: string,
    castShadow = true
  ) => {
    if (geos.length === 0) return;
    const mesh = new THREE.Mesh(mergeStaticGeometries(geos), mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    villageGroup.add(mesh);
  };

  addBatchedMesh(buckets.wall, wallMat, 'AldeaBrisaWallProps');
  addBatchedMesh(buckets.roof, roofMat, 'AldeaBrisaRoofProps');
  addBatchedMesh(buckets.timber, timberMat, 'AldeaBrisaTimberProps');
  addBatchedMesh(buckets.stone, stoneMat, 'AldeaBrisaStoneProps');
  addBatchedMesh(buckets.window, windowMat, 'AldeaBrisaWindowProps', false);
  addBatchedMesh(buckets.gold, goldMat, 'AldeaBrisaGoldAccents', false);
  addBatchedMesh(buckets.pink, pinkFlowerMat, 'AldeaBrisaPinkFlowers', false);
  addBatchedMesh(buckets.yellow, yellowFlowerMat, 'AldeaBrisaYellowFlowers', false);
  addBatchedMesh(buckets.foliage, foliageMat, 'AldeaBrisaFoliageProps', false);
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

  // --- 5h. Procedural Low Poly Flagstone Path Segments (3 artisanal variants = 3 draw calls) ---
  const flagstonePaths = generateProceduralFlagstonePaths({
    curves: ALDEA_PATH_CURVES,
    rings: [
      {
        centerX: 0,
        centerZ: 0,
        radius: 4.55,
        count: 18,
        widthScale: 0.78,
      },
    ],
    heightAt: sampleAldeaBrisaBedHeight,
    shouldSkip: (x, z) => {
      const river = getRioBrisaProfile(x);
      return Math.abs(z - river.centerZ) < river.waterHalfWidth + 0.44;
    },
    stylePreset: 'village_artisanal',
    seed: 55109,
    quality,
    theme,
    primaryMeshName: 'E18ParkSteppingPavers',
    plazaExcludeRadius: 5.05,
  });
  // Batch all static village architecture/props by shared material to cut GPU draw calls & shadow passes
  batchGroupMeshesByMaterial(villageGroup);

  villageGroup.add(flagstonePaths.group);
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
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  const rocks = new THREE.InstancedMesh(buildAlpineBoulderGeometry(), rockMat, maxRocks);
  rocks.name = 'AldeaBrisaShoreBoulders';
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  const rockPalette = ['#a2aab2', '#9098a0', '#adb5bc', '#838c94'] as const;
  for (let i = 0; i < maxRocks; i += 1) {
    const [rx, rz, s, isSubmerged] = rockCoords[i];
    const bedY = sampleAldeaBrisaBedHeight(rx, rz);
    const yPos =
      isSubmerged > 0.5
        ? Math.min(bedY + 0.34 * s, RIO_BRISA_WATER_Y - 0.02 + 0.14 * s)
        : bedY + 0.1 * s;
    dummy.position.set(rx, yPos, rz);
    dummy.rotation.set(rand() * 0.25, rand() * Math.PI * 2, rand() * 0.22);
    dummy.scale.set(
      s * (1.1 + rand() * 0.25),
      s * (0.72 + rand() * 0.22),
      s * (0.95 + rand() * 0.25)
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

  // Tall Stylized Shoreline Reeds / Cattails (Juncos) hugging Río Brisa, Remanso & Pier (1 draw call)
  const reedMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const reedCoords: [number, number, number][] = [];
  const reedSamplesX = [
    -15.0, -13.6, -12.0, -10.5, -8.8, -7.2, -5.6, -4.4, 0.7, 1.9, 3.0, 4.05, 6.75, 7.6,
    8.6, 9.6, 10.8, 12.2, 13.8, 15.4, 17.0, 18.4,
  ];
  for (const rx of reedSamplesX) {
    const prof = getRioBrisaProfile(rx);
    for (const side of [-1, 1] as const) {
      const rz =
        prof.centerZ + side * (prof.waterHalfWidth + 0.04 + (rand() - 0.4) * 0.28);
      // Keep pier approach & bridge landing clear of tall reeds
      if (rx >= 4.2 && rx <= 6.6 && side === -1 && rz < 12.4) continue;
      if (isOnAldeaPath(rx, rz, 0.25)) continue;
      reedCoords.push([rx + (rand() - 0.5) * 0.45, rz, 0.82 + rand() * 0.46]);
    }
  }
  // Lush accent reed tufts framing the wooden pier shoulders (just like reference docks!)
  reedCoords.push(
    [RIO_BRISA_PIER.minX - 0.35, 12.35, 1.15],
    [RIO_BRISA_PIER.minX - 0.52, 12.85, 0.96],
    [RIO_BRISA_PIER.maxX + 0.36, 12.28, 1.12],
    [RIO_BRISA_PIER.maxX + 0.55, 12.78, 0.92]
  );

  const maxReeds = reedCoords.length;
  const riverReeds = new THREE.InstancedMesh(
    buildReedClusterGeometry(),
    reedMat,
    maxReeds
  );
  riverReeds.name = 'AldeaBrisaRiverReeds';
  riverReeds.castShadow = true;
  riverReeds.receiveShadow = true;
  const reedPalette = ['#59a842', '#6bb84a', '#4b9238', '#78be4e'] as const;
  for (let i = 0; i < maxReeds; i += 1) {
    const [rx, rz, s] = reedCoords[i];
    const bedY = sampleAldeaBrisaBedHeight(rx, rz);
    dummy.position.set(rx, Math.max(bedY - 0.04, RIO_BRISA_WATER_Y - 0.18), rz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.9 + rand() * 0.35), s);
    dummy.updateMatrix();
    riverReeds.setMatrixAt(i, dummy.matrix);
    tint.set(reedPalette[i % reedPalette.length]);
    riverReeds.setColorAt(i, tint);
  }
  riverReeds.instanceMatrix.needsUpdate = true;
  if (riverReeds.instanceColor) {
    riverReeds.instanceColor.needsUpdate = true;
  }
  riverReeds.computeBoundingSphere();
  assetManager.trackInScope(scopeId, riverReeds);
  root.add(riverReeds);

  // Instanced Low Poly grass tufts scattered across meadows & hills (+1 draw call, palette-harmonized!)
  const tuftBladeA = new THREE.ConeGeometry(0.09, 0.42, 4);
  tuftBladeA.rotateZ(0.24);
  tuftBladeA.translate(-0.08, 0.2, 0.04);
  const tuftBladeB = new THREE.ConeGeometry(0.08, 0.36, 4);
  tuftBladeB.rotateZ(-0.26);
  tuftBladeB.translate(0.09, 0.17, -0.04);
  const tuftBladeC = new THREE.ConeGeometry(0.08, 0.46, 4);
  tuftBladeC.rotateX(0.2);
  tuftBladeC.translate(0.0, 0.22, 0.08);
  const tuftGeo = mergeStaticGeometries([tuftBladeA, tuftBladeB, tuftBladeC]);

  const grassTuftMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.87,
    metalness: 0.02,
    flatShading: true,
  });

  const maxTufts = 156;
  const grassTufts = new THREE.InstancedMesh(tuftGeo, grassTuftMat, maxTufts);
  grassTufts.name = 'AldeaBrisaGrassTufts';
  grassTufts.receiveShadow = true;
  const tuftColorIndices: number[] = [];
  let placedTufts = 0;
  for (let attempt = 0; attempt < 520 && placedTufts < maxTufts; attempt += 1) {
    const a = rand() * Math.PI * 2;
    const r = 5.5 + Math.sqrt(rand()) * 17.2;
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    const prof = getRioBrisaProfile(gx);
    if (
      isOnAldeaPath(gx, gz, 0.3) ||
      Math.abs(gz - prof.centerZ) < prof.bankHalfWidth + 0.15
    ) {
      continue;
    }
    const gy = computeGroundHeight(gx, gz) + computeAldeaMeadowMicroRelief(gx, gz);
    const s = 0.72 + rand() * 0.65;
    dummy.position.set(gx, gy - 0.05, gz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    grassTufts.setMatrixAt(placedTufts, dummy.matrix);
    tuftColorIndices.push(placedTufts % 4);
    placedTufts += 1;
  }
  grassTufts.count = placedTufts;
  grassTufts.instanceMatrix.needsUpdate = true;

  const applyTuftPalette = (activeTheme: DioramaPaletteTheme) => {
    const primary = new THREE.Color(activeTheme.grassPrimary);
    const secondary = new THREE.Color(activeTheme.grassSecondary);
    const tones = [
      primary.clone().lerp(new THREE.Color('#78c74a'), 0.42),
      primary.clone().lerp(new THREE.Color('#95d152'), 0.35),
      secondary.clone().lerp(new THREE.Color('#4c8f3b'), 0.35),
      new THREE.Color(activeTheme.foliageTints[1]),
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

  // Instanced Low Poly wildflowers (grounded rosette blossoms seated directly on ground — zero floating petals)
  const petalA = new THREE.OctahedronGeometry(0.11, 0);
  petalA.translate(-0.07, 0.07, 0.04);
  const petalB = new THREE.OctahedronGeometry(0.095, 0);
  petalB.translate(0.07, 0.06, -0.04);
  const petalC = new THREE.OctahedronGeometry(0.1, 0);
  petalC.translate(0.0, 0.08, -0.06);
  const stemBase = new THREE.CylinderGeometry(0.12, 0.16, 0.08, 5);
  stemBase.translate(0, 0.02, 0);
  const wildflowerGeo = mergeStaticGeometries([stemBase, petalA, petalB, petalC]);
  const wildflowerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const maxFlowers = 60;
  const wildflowers = new THREE.InstancedMesh(wildflowerGeo, wildflowerMat, maxFlowers);
  wildflowers.name = 'AldeaBrisaWildflowers';
  const flowerPalette = ['#f27eb0', '#f5cf47', '#f7f3e8'] as const;
  let placedFlowers = 0;
  for (let attempt = 0; attempt < 280 && placedFlowers < maxFlowers; attempt += 1) {
    const a = rand() * Math.PI * 2;
    const r = 5.8 + Math.sqrt(rand()) * 16.5;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    const prof = getRioBrisaProfile(fx);
    if (
      isOnAldeaPath(fx, fz, 0.35) ||
      Math.abs(fz - prof.centerZ) < prof.bankHalfWidth + 0.35
    ) {
      continue;
    }
    const fy = computeGroundHeight(fx, fz);
    const s = 0.72 + rand() * 0.48;
    dummy.position.set(fx, fy - 0.02, fz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    wildflowers.setMatrixAt(placedFlowers, dummy.matrix);
    tint.set(flowerPalette[placedFlowers % flowerPalette.length]);
    wildflowers.setColorAt(placedFlowers, tint);
    placedFlowers += 1;
  }
  wildflowers.count = placedFlowers;
  wildflowers.instanceMatrix.needsUpdate = true;
  if (wildflowers.instanceColor) {
    wildflowers.instanceColor.needsUpdate = true;
  }
  wildflowers.computeBoundingSphere();
  assetManager.trackInScope(scopeId, wildflowers);
  root.add(wildflowers);

  // 8. High-altitude 3D matte sky clouds
  const skyClouds = buildHighAltitudeClouds(theme, 4041);
  assetManager.trackInScope(scopeId, skyClouds.group);
  root.add(skyClouds.group);

  const applyInstanceCounts = (q: RenderQualityPreset) => {
    const ratio = q === 'low' ? 0.6 : q === 'medium' ? 0.82 : 1.0;
    treeVariety.applyQuality(q);
    rocks.count = Math.min(maxRocks, Math.max(18, Math.round(maxRocks * ratio)));
    riverReeds.count = Math.min(maxReeds, Math.max(18, Math.round(maxReeds * ratio)));
    grassTufts.count = Math.min(
      placedTufts,
      Math.max(64, Math.round(placedTufts * ratio))
    );
    flagstonePaths.applyQuality(q);
    facetedGrassPatches.applyQuality(q);
    rocks.computeBoundingSphere();
    riverReeds.computeBoundingSphere();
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
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      terrain.grassSecondaryMat.color.set(nextTheme.grassSecondary);
      terrain.sandPathMat.color.set(nextTheme.sandPath);
      terrain.applyTerrainPalette(nextTheme);
      terrain.applyWaterPalette(nextTheme);
      flagstonePaths.applyPalette(nextTheme);
      facetedGrassPatches.applyPalette(nextTheme);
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
        riverReeds.count +
        grassTufts.count +
        flagstoneInstances +
        grassPatchInstances
      );
    },
    dispose(): void {
      // Scoped resources disposed cleanly by WorldSceneManager
    },
  };
}
