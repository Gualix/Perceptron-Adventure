/**
 * 100% Procedural Matte Low Poly Asset Builders for PERCEPTRON World Studio (E28).
 *
 * Strictly complies with `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md`:
 * - Zero .glb assets; 100% procedural geometries merged or GPU-instanced (< 150 DC total)
 * - Strict matte PBR (`roughness >= 0.76`, `metalness <= 0.11`, `flatShading: true`, 0 emissive)
 * - Deep Latin American artisanal village aesthetic:
 *   - Houses: painted zócalos, limewashed walls, ribbed clay tejas roofs with cumbrera & wooden
 *     canecillos rafters, porches/corredores with chamfered posts & ménsulas, deeply recessed
 *     panelled doors with lintels & iron hardware, angled open contraventanas shutters,
 *     wrought-iron rejas, clay flowerboxes & terracotta-capped stone chimneys.
 *   - Trees: flared-root branched broadleaf/guayacán with blossoms & setColorAt tint variation,
 *     4-tier mountain cypress/pines, arched multi-frond royal palms, monumental ceiba &
 *     bougainvillea shrubs.
 *   - Streets: multi-tone vertex-colored colonial cobblestones (adoquines), raised curbs
 *     (bordillos), corner bollards & paved plaza apron aligned to terrain slope.
 *   - Streetlamps & Props: wrought-iron colonial faroles with stone pedestals, scrolled brackets,
 *     hexagonal cages & matte amber glass; tiled colonial wells, iron-framed benches & tinajas.
 *   - Rocks: 3-piece stratified boulder clusters with faceted mossy crowns & setColorAt variation.
 */

import * as THREE from 'three';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import type {
  AnimalPlacement,
  BridgePlacement,
  FenceSegmentPlacement,
  HousePlacement,
  PathPolyline,
  RiverBranchLayout,
  RockPlacement,
  SolvedGeneratedWorldLayout,
  TreePlacement,
  VillagePropPlacement,
  WorkshopPlacement,
  WorldBiomeKind,
  WorldCustomPalette,
  WorldPathStyle,
} from '../core/worldGenerator';
import { buildAnimatedLowPolyCowHerd, type AnimatedCowHerdHandle } from './aldeaCowHerd';
import {
  createCozyAquaticEcosystemMesh,
  type CozyAquaticEcosystemHandle,
  type CozyAquaticPlacementPoint,
} from './cozyAquaticCatalog';
import {
  appendTransformedColoredGeo,
  buildCozyFlowerPlanterGeometry,
  buildCozyGableHalfTimberGeometry,
  buildCozyMilkCanPairGeometry,
  buildCozyPastureShelterGeometry,
  buildCozyRaisedCropBedGeometry,
  buildCozyStripedAwningGeometry,
  buildCozySwallowtailBannerGeometry,
  buildCozyWallTimberFrameGeometry,
  buildCozyWaterTroughGeometry,
  type CozyCropBedKind,
} from './cozyBlock2Kit';
import {
  applyCozyPainterlySurface,
  bakeSolidColorToGeometry,
  syncCozyFacadeMaterialsWithPalette,
  syncCozyFacadeMaterialsWithSun,
  type CozyFacadePaletteThemeLike,
} from './cozySurfaceMaterials';
import {
  buildCozyBroadleafCanopyGeometry,
  buildCozyBroadleafTrunkGeometry,
  buildCozyPineCanopyGeometry,
  buildCozyPineTrunkGeometry,
  buildCozyRockArchetype,
  buildCozyRockComposition,
  buildCozyWoodArchetype,
  mergeCozyColoredParts,
  type CozyWoodArchetype,
} from './cozyNatureCatalog';
import {
  buildCozyWaterfallMouthGeometry,
  buildCozyWaterfallSpraySpecs,
  createCozyWaterfallSplashMesh,
  createCozyWaterMaterial,
  type CozyWaterfallSplashHandle,
  type CozyWaterfallSplashRibbonSpec,
  type CozyWaterMaterialHandle,
} from './cozyWaterSystem';
import {
  appendLowPolyPalmTree,
  DIORAMA_PALETTE_THEMES,
  mergeStaticGeometries,
  type DioramaPaletteTheme,
  type LowPolyCowSpec,
} from './dioramaProps';
import { createBeveledBoxGeometry } from './mitoRigBuilder';

export interface BiomeAssetColors {
  readonly wallHex: string;
  readonly zocaloHex: string;
  readonly roofHex: string;
  readonly timberHex: string;
  readonly stoneHex: string;
  readonly ironHex: string;
  readonly windowHex: string;
  readonly foliagePrimaryHex: string;
  readonly foliageSecondaryHex: string;
  readonly trunkHex: string;
  readonly waterHex: string;
  readonly foamHex: string;
  readonly rockHex: string;
}

export const BIOME_ASSET_COLORS: Readonly<Record<WorldBiomeKind, BiomeAssetColors>> = {
  breeze_plaza: {
    wallHex: '#f2ebdc',
    zocaloHex: '#b9583c',
    roofHex: '#b85134',
    timberHex: '#633e25',
    stoneHex: '#7d8289',
    ironHex: '#2f353d',
    windowHex: '#335d7a',
    foliagePrimaryHex: '#3f8f4b',
    foliageSecondaryHex: '#52a357',
    trunkHex: '#65432c',
    waterHex: '#3aa3b5',
    foamHex: '#e6f5f8',
    rockHex: '#798088',
  },
  vector_peaks: {
    wallHex: '#ece1cd',
    zocaloHex: '#9e4a35',
    roofHex: '#9d4f38',
    timberHex: '#5b3b26',
    stoneHex: '#726962',
    ironHex: '#303238',
    windowHex: '#3c5f75',
    foliagePrimaryHex: '#5e8246',
    foliageSecondaryHex: '#4b6e3c',
    trunkHex: '#5b3f2b',
    waterHex: '#4097ad',
    foamHex: '#e4f2f6',
    rockHex: '#6e635b',
  },
  glacial_valley: {
    wallHex: '#e4edf5',
    zocaloHex: '#4a6b88',
    roofHex: '#4a6b88',
    timberHex: '#4e5461',
    stoneHex: '#6c7c8e',
    ironHex: '#2d3440',
    windowHex: '#2f5373',
    foliagePrimaryHex: '#3d6f7c',
    foliageSecondaryHex: '#4f8594',
    trunkHex: '#4d4644',
    waterHex: '#56a8cc',
    foamHex: '#eef8fc',
    rockHex: '#6c7d8e',
  },
  thermo_forge: {
    wallHex: '#e5d8c8',
    zocaloHex: '#8c3f2f',
    roofHex: '#8c3f2f',
    timberHex: '#4f3528',
    stoneHex: '#5e534e',
    ironHex: '#2b292b',
    windowHex: '#435b6e',
    foliagePrimaryHex: '#8d6536',
    foliageSecondaryHex: '#a37843',
    trunkHex: '#4d3326',
    waterHex: '#46949e',
    foamHex: '#e4f0f2',
    rockHex: '#5a4e4a',
  },
  synaptic_isle: {
    wallHex: '#e4e9f4',
    zocaloHex: '#524b85',
    roofHex: '#564d8c',
    timberHex: '#49455e',
    stoneHex: '#646c80',
    ironHex: '#2c2f3f',
    windowHex: '#365880',
    foliagePrimaryHex: '#38857b',
    foliageSecondaryHex: '#4a9c91',
    trunkHex: '#4a4358',
    waterHex: '#499ab8',
    foamHex: '#e7f4fa',
    rockHex: '#5e667a',
  },
  fractal_garden: {
    wallHex: '#efeae0',
    zocaloHex: '#36756b',
    roofHex: '#b85b3f',
    timberHex: '#5e4530',
    stoneHex: '#6a7a7e',
    ironHex: '#2d373b',
    windowHex: '#316175',
    foliagePrimaryHex: '#36997b',
    foliageSecondaryHex: '#4fb08f',
    trunkHex: '#5d432e',
    waterHex: '#36a6a8',
    foamHex: '#e5f8f7',
    rockHex: '#627378',
  },
  silence_citadel: {
    wallHex: '#d5dae3',
    zocaloHex: '#4b5568',
    roofHex: '#454c5c',
    timberHex: '#3e424d',
    stoneHex: '#555c69',
    ironHex: '#262a33',
    windowHex: '#33495e',
    foliagePrimaryHex: '#4e5966',
    foliageSecondaryHex: '#5e6a78',
    trunkHex: '#3c404a',
    waterHex: '#4b8096',
    foamHex: '#dde9ef',
    rockHex: '#4b505b',
  },
};

export function resolveBiomeAssetColors(
  biome: WorldBiomeKind,
  customPalette?: WorldCustomPalette | null
): BiomeAssetColors {
  const base = BIOME_ASSET_COLORS[biome];
  if (!customPalette) {
    return base;
  }
  return {
    ...base,
    wallHex: customPalette.wallHex ?? base.wallHex,
    zocaloHex: customPalette.zocaloHex ?? base.zocaloHex,
    roofHex: customPalette.roofHex ?? base.roofHex,
    timberHex: customPalette.timberHex ?? base.timberHex,
    stoneHex: customPalette.stoneHex ?? base.stoneHex,
    rockHex: customPalette.stoneHex ?? base.rockHex,
    foliagePrimaryHex: customPalette.foliagePrimaryHex ?? base.foliagePrimaryHex,
    foliageSecondaryHex: customPalette.foliageSecondaryHex ?? base.foliageSecondaryHex,
    waterHex: customPalette.waterHex ?? base.waterHex,
  };
}

function makeMatteMaterial(
  color: string,
  roughness = 0.86,
  metalness = 0.05,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: Math.max(0.76, roughness),
    metalness: Math.min(0.11, metalness),
    flatShading: true,
    ...extra,
  });
}

function paintGeometrySolidColor(
  geometry: THREE.BufferGeometry,
  color: THREE.Color
): THREE.BufferGeometry {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry;
  if (geo !== geometry) {
    geometry.dispose();
  }
  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }
  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function mergeColoredGeometries(
  geometries: readonly THREE.BufferGeometry[]
): THREE.BufferGeometry {
  let totalVerts = 0;
  for (const g of geometries) {
    totalVerts += g.getAttribute('position').count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of geometries) {
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const col = g.getAttribute('color');
    const count = pos.count;
    for (let i = 0; i < count; i += 1) {
      const idx = (offset + i) * 3;
      positions[idx] = pos.getX(i);
      positions[idx + 1] = pos.getY(i);
      positions[idx + 2] = pos.getZ(i);
      normals[idx] = norm ? norm.getX(i) : 0;
      normals[idx + 1] = norm ? norm.getY(i) : 1;
      normals[idx + 2] = norm ? norm.getZ(i) : 0;
      colors[idx] = col ? col.getX(i) : 1;
      colors[idx + 1] = col ? col.getY(i) : 1;
      colors[idx + 2] = col ? col.getZ(i) : 1;
    }
    offset += count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return merged;
}

interface ArtisanalArchBuckets {
  readonly wall: THREE.BufferGeometry[];
  readonly zocalo: THREE.BufferGeometry[];
  readonly roof: THREE.BufferGeometry[];
  readonly timber: THREE.BufferGeometry[];
  readonly stone: THREE.BufferGeometry[];
  readonly iron: THREE.BufferGeometry[];
  readonly window: THREE.BufferGeometry[];
  readonly gold: THREE.BufferGeometry[];
  readonly pink: THREE.BufferGeometry[];
  readonly yellow: THREE.BufferGeometry[];
  readonly foliage: THREE.BufferGeometry[];
  readonly cozyColored: THREE.BufferGeometry[];
}

type LocalPusher = (
  bucket: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  lx: number,
  ly: number,
  lz: number,
  rx?: number,
  ry?: number,
  rz?: number
) => void;

function createHouseLocalPusher(
  x: number,
  y: number,
  z: number,
  rotY: number
): LocalPusher {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  return (bucket, geo, lx, ly, lz, rx = 0, ry = 0, rz = 0) => {
    if (rx !== 0) geo.rotateX(rx);
    if (ry !== 0) geo.rotateY(ry);
    if (rz !== 0) geo.rotateZ(rz);
    geo.rotateY(rotY);
    const wx = x + lx * cosR + lz * sinR;
    const wz = z - lx * sinR + lz * cosR;
    geo.translate(wx, y + ly, wz);
    bucket.push(geo);
  };
}

/**
 * True triangular prism for attic gables (flush under pitched roof slopes, 0 boxy steps).
 */
function createGablePrismGeometry(
  baseWidth: number,
  peakHeight: number,
  depth: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-baseWidth * 0.5, 0);
  shape.lineTo(baseWidth * 0.5, 0);
  shape.lineTo(0, peakHeight);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Appends a sloped clay-tile roof plane with parallel barrel-tile ribs (tejas de barro)
 * and exposed wooden eaves rafters (canecillos) underneath.
 */
function appendClayTileRoofSlope(
  buckets: ArtisanalArchBuckets,
  push: LocalPusher,
  options: {
    readonly width: number;
    readonly run: number;
    readonly cx: number;
    readonly cy: number;
    readonly cz: number;
    readonly rx?: number;
    readonly rz?: number;
    readonly ribCount: number;
    readonly alongAxis: 'x' | 'z';
  }
): void {
  const { width, run, cx, cy, cz, rx = 0, rz = 0, ribCount, alongAxis } = options;

  if (alongAxis === 'z') {
    // Roof ridge runs along X; slope descends along ±Z (rx != 0)
    push(
      buckets.roof,
      createBeveledBoxGeometry(width, 0.14, run, 0.03),
      cx,
      cy,
      cz,
      rx,
      0,
      rz
    );
    const usableW = width - 0.24;
    for (let i = 0; i < ribCount; i += 1) {
      const t = ribCount === 1 ? 0 : i / (ribCount - 1) - 0.5;
      const ox = t * usableW;
      // Barrel tile ridge (teja acanalada)
      push(
        buckets.roof,
        createBeveledBoxGeometry(0.11, 0.09, run + 0.04, 0.025),
        cx + ox,
        cy + 0.09,
        cz,
        rx,
        0,
        rz
      );
      // Exposed wooden rafter tail (canecillo) protruding along lower eaves every 2 ribs
      if (i % 2 === 0) {
        const signZ = rx >= 0 ? 1 : -1;
        const eaveZ = cz + signZ * (run * 0.44) * Math.cos(rx);
        const eaveY = cy - Math.abs(Math.sin(rx)) * (run * 0.44) - 0.09;
        push(
          buckets.timber,
          createBeveledBoxGeometry(0.09, 0.11, 0.48, 0.015),
          cx + ox,
          eaveY,
          eaveZ,
          rx * 0.45,
          0,
          0
        );
      }
    }
  } else {
    // Roof ridge runs along Z; slope descends along ±X (rz != 0)
    push(
      buckets.roof,
      createBeveledBoxGeometry(run, 0.14, width, 0.03),
      cx,
      cy,
      cz,
      rx,
      0,
      rz
    );
    const usableW = width - 0.24;
    for (let i = 0; i < ribCount; i += 1) {
      const t = ribCount === 1 ? 0 : i / (ribCount - 1) - 0.5;
      const oz = t * usableW;
      push(
        buckets.roof,
        createBeveledBoxGeometry(run + 0.04, 0.09, 0.11, 0.025),
        cx,
        cy + 0.09,
        cz + oz,
        rx,
        0,
        rz
      );
      if (i % 2 === 0) {
        const signX = rz <= 0 ? 1 : -1;
        const eaveX = cx + signX * (run * 0.44) * Math.cos(rz);
        const eaveY = cy - Math.abs(Math.sin(rz)) * (run * 0.44) - 0.09;
        push(
          buckets.timber,
          createBeveledBoxGeometry(0.48, 0.11, 0.09, 0.015),
          eaveX,
          eaveY,
          cz + oz,
          0,
          0,
          rz * 0.45
        );
      }
    }
  }
}

/**
 * Deeply recessed artisanal colonial wooden door with carved surround, heavy lintel,
 * raised panels, stone threshold stoop, iron ring handle, and transom fanlight.
 */
function appendArtisanalColonialDoor(
  buckets: ArtisanalArchBuckets,
  push: LocalPusher,
  lx: number,
  baseY: number,
  lz: number,
  facingRotY = 0,
  doubleDoor = false
): void {
  const doorW = doubleDoor ? 1.24 : 0.92;
  const doorH = 1.56;

  const dPush = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    dx: number,
    dy: number,
    dz: number
  ) => {
    const cosF = Math.cos(facingRotY);
    const sinF = Math.sin(facingRotY);
    const rx = lx + dx * cosF + dz * sinF;
    const rz = lz - dx * sinF + dz * cosF;
    push(bucket, geo, rx, baseY + dy, rz, 0, facingRotY, 0);
  };

  // Stone threshold step
  dPush(
    buckets.stone,
    createBeveledBoxGeometry(doorW + 0.44, 0.18, 0.46, 0.03),
    0,
    0.05,
    0.16
  );
  // Thick timber outer jambs & projecting carved lintel header (dintel)
  for (const sx of [-1, 1]) {
    dPush(
      buckets.timber,
      createBeveledBoxGeometry(0.14, doorH + 0.1, 0.2, 0.02),
      sx * (doorW * 0.5 + 0.05),
      doorH * 0.5 + 0.08,
      0.04
    );
  }
  dPush(
    buckets.timber,
    createBeveledBoxGeometry(doorW + 0.36, 0.18, 0.26, 0.025),
    0,
    doorH + 0.16,
    0.06
  );

  // Recessed main door leaf
  dPush(
    buckets.timber,
    createBeveledBoxGeometry(doorW, doorH, 0.09, 0.015),
    0,
    doorH * 0.5 + 0.08,
    -0.01
  );

  // Raised colonial wood panels & center seam
  const panelCols = doubleDoor ? [-0.28, 0.28] : [0];
  const panelW = doubleDoor ? 0.38 : 0.62;
  for (const px of panelCols) {
    dPush(
      buckets.timber,
      createBeveledBoxGeometry(panelW, 0.46, 0.06, 0.015),
      px,
      0.52,
      0.035
    );
    dPush(
      buckets.timber,
      createBeveledBoxGeometry(panelW, 0.48, 0.06, 0.015),
      px,
      1.16,
      0.035
    );
  }
  // Transom glass fanlight nestled beneath the lintel
  dPush(
    buckets.window,
    createBeveledBoxGeometry(doorW - 0.18, 0.2, 0.06, 0.01),
    0,
    doorH - 0.04,
    0.02
  );
  // Wrought-iron decorative hinge straps & brass/gold door knocker
  for (const hy of [0.38, 1.24]) {
    dPush(
      buckets.iron,
      createBeveledBoxGeometry(0.24, 0.06, 0.04, 0.008),
      -doorW * 0.34,
      hy,
      0.055
    );
  }
  dPush(
    buckets.gold,
    createBeveledBoxGeometry(0.1, 0.14, 0.08, 0.02),
    doubleDoor ? 0.08 : doorW * 0.32,
    0.86,
    0.065
  );
  if (doubleDoor) {
    dPush(
      buckets.gold,
      createBeveledBoxGeometry(0.1, 0.14, 0.08, 0.02),
      -0.08,
      0.86,
      0.065
    );
  }
}

/**
 * Colonial window with wooden surround, cross mullions, angled open louvered shutters
 * (contraventanas), wrought-iron reja bars, protruding sill, and optional flowering macetero.
 */
function appendColonialShutteredWindow(
  buckets: ArtisanalArchBuckets,
  push: LocalPusher,
  lx: number,
  centerY: number,
  lz: number,
  facingRotY = 0,
  options?: {
    readonly width?: number;
    readonly height?: number;
    readonly withFlowerbox?: boolean;
    readonly withReja?: boolean;
  }
): void {
  const winW = options?.width ?? 0.74;
  const winH = options?.height ?? 0.84;
  const withFlowerbox = options?.withFlowerbox ?? true;
  const withReja = options?.withReja ?? true;

  const cosF = Math.cos(facingRotY);
  const sinF = Math.sin(facingRotY);
  const wPush = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    dx: number,
    dy: number,
    dz: number,
    ryLocal = 0
  ) => {
    const rx = lx + dx * cosF + dz * sinF;
    const rz = lz - dx * sinF + dz * cosF;
    push(bucket, geo, rx, centerY + dy, rz, 0, facingRotY + ryLocal, 0);
  };

  // Recessed matte glass pane
  wPush(buckets.window, createBeveledBoxGeometry(winW, winH, 0.08, 0.01), 0, 0, -0.01);

  // Outer timber frame & cross mullions (parteluces)
  wPush(
    buckets.timber,
    createBeveledBoxGeometry(winW + 0.18, 0.11, 0.16, 0.02),
    0,
    winH * 0.5 + 0.03,
    0.04
  );
  wPush(
    buckets.timber,
    createBeveledBoxGeometry(winW + 0.24, 0.12, 0.22, 0.02),
    0,
    -winH * 0.5 - 0.04,
    0.07
  );
  wPush(buckets.timber, createBeveledBoxGeometry(0.06, winH, 0.1, 0.01), 0, 0, 0.03);
  wPush(buckets.timber, createBeveledBoxGeometry(winW, 0.06, 0.1, 0.01), 0, 0.04, 0.03);

  // Hinged wooden louvered shutters (contraventanas) angled openly on both flanks
  const shutterW = winW * 0.44;
  for (const sx of [-1, 1]) {
    const hingeX = sx * (winW * 0.5 + shutterW * 0.48);
    wPush(
      buckets.zocalo,
      createBeveledBoxGeometry(shutterW, winH + 0.04, 0.06, 0.012),
      hingeX,
      0,
      0.1,
      -sx * 0.42
    );
    wPush(
      buckets.timber,
      createBeveledBoxGeometry(shutterW * 0.72, winH * 0.65, 0.08, 0.01),
      hingeX,
      0,
      0.1,
      -sx * 0.42
    );
  }

  // Wrought-iron colonial grille bars (rejas)
  if (withReja) {
    for (const bx of [-0.22, 0, 0.22]) {
      wPush(
        buckets.iron,
        createBeveledBoxGeometry(0.032, winH + 0.04, 0.032, 0.005),
        bx * (winW / 0.74),
        0,
        0.11
      );
    }
    wPush(
      buckets.iron,
      createBeveledBoxGeometry(winW + 0.04, 0.032, 0.032, 0.005),
      0,
      0,
      0.11
    );
  }

  // Hanging clay flowerbox (macetero) with lush leaves & tropical blooms
  if (withFlowerbox) {
    const boxY = -winH * 0.5 - 0.21;
    wPush(
      buckets.roof,
      createBeveledBoxGeometry(winW + 0.1, 0.2, 0.24, 0.025),
      0,
      boxY,
      0.14
    );
    wPush(
      buckets.foliage,
      createBeveledBoxGeometry(winW, 0.14, 0.18, 0.03),
      0,
      boxY + 0.13,
      0.15
    );
    wPush(
      buckets.pink,
      createBeveledBoxGeometry(0.14, 0.11, 0.14, 0.02),
      -0.18,
      boxY + 0.22,
      0.16
    );
    wPush(
      buckets.yellow,
      createBeveledBoxGeometry(0.14, 0.11, 0.14, 0.02),
      0.16,
      boxY + 0.22,
      0.16
    );
  }
}

/**
 * Stepped stone chimney topped with clay terracotta rain-cap (chimenea artesanal).
 */
function appendColonialChimney(
  buckets: ArtisanalArchBuckets,
  push: LocalPusher,
  lx: number,
  baseY: number,
  lz: number,
  height = 1.4
): void {
  push(
    buckets.stone,
    createBeveledBoxGeometry(0.54, height, 0.54, 0.04),
    lx,
    baseY + height * 0.5,
    lz
  );
  push(
    buckets.stone,
    createBeveledBoxGeometry(0.68, 0.14, 0.68, 0.03),
    lx,
    baseY + height + 0.04,
    lz
  );
  // 4 little corner bricks + pitched clay rain cap
  for (const sx of [-0.2, 0.2]) {
    for (const sz of [-0.2, 0.2]) {
      push(
        buckets.roof,
        createBeveledBoxGeometry(0.1, 0.2, 0.1, 0.015),
        lx + sx,
        baseY + height + 0.2,
        lz + sz
      );
    }
  }
  push(
    buckets.roof,
    createBeveledBoxGeometry(0.74, 0.11, 0.74, 0.03),
    lx,
    baseY + height + 0.34,
    lz
  );
}

/**
 * Typology 1: Casa de Corredor (Single-story Latin American veranda cottage).
 */
function appendCasaDeCorredor(
  buckets: ArtisanalArchBuckets,
  house: HousePlacement
): void {
  const push = createHouseLocalPusher(house.x, house.y, house.z, house.rotY);
  const w = house.width * 1.06;
  const d = house.depth * 0.94;
  const h = Math.max(2.05, house.wallHeight * 1.04);
  const porchDepth = 1.18;
  const bodyZ = -porchDepth * 0.35;

  // Raised tiled veranda floor deck extending forward under the corredor
  push(
    buckets.stone,
    createBeveledBoxGeometry(w + 0.32, 0.24, d + porchDepth + 0.22, 0.04),
    0,
    0.04,
    porchDepth * 0.15
  );
  // Front stone access steps
  push(
    buckets.stone,
    createBeveledBoxGeometry(1.55, 0.16, 0.52, 0.03),
    0,
    -0.02,
    bodyZ + d * 0.5 + porchDepth + 0.26
  );

  // Limewashed adobe wall body + painted colonial zócalo lower band
  push(buckets.wall, createBeveledBoxGeometry(w, h, d, 0.05), 0, h * 0.5 + 0.12, bodyZ);
  push(
    buckets.zocalo,
    createBeveledBoxGeometry(w + 0.06, 0.68, d + 0.06, 0.03),
    0,
    0.46,
    bodyZ
  );

  // Corner masonry pilasters / timber structural columns
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      push(
        buckets.timber,
        createBeveledBoxGeometry(0.18, h + 0.06, 0.18, 0.025),
        sx * (w * 0.5),
        h * 0.5 + 0.12,
        bodyZ + sz * (d * 0.5)
      );
    }
  }

  // Front corredor (veranda porch): 4 chamfered cedar posts on stone bases, ménsulas & railing
  const porchFrontZ = bodyZ + d * 0.5 + porchDepth;
  const postXs = [-w * 0.46, -0.82, 0.82, w * 0.46];
  for (const px of postXs) {
    push(
      buckets.stone,
      createBeveledBoxGeometry(0.24, 0.36, 0.24, 0.03),
      px,
      0.28,
      porchFrontZ
    );
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.14, h - 0.16, 0.14, 0.02),
      px,
      0.42 + (h - 0.16) * 0.5,
      porchFrontZ
    );
    // Carved diagonal ménsula corbel brackets supporting the porch header beam
    for (const sx of [-1, 1]) {
      push(
        buckets.timber,
        createBeveledBoxGeometry(0.32, 0.09, 0.1, 0.015),
        px + sx * 0.18,
        h - 0.08,
        porchFrontZ,
        0,
        0,
        sx * 0.62
      );
    }
  }
  // Porch top timber girder beam
  push(
    buckets.timber,
    createBeveledBoxGeometry(w + 0.22, 0.16, 0.16, 0.02),
    0,
    h + 0.06,
    porchFrontZ
  );
  // Porch balustrade railings flanking the central entrance
  for (const [x0, x1] of [
    [-w * 0.46, -0.82],
    [0.82, w * 0.46],
  ] as const) {
    const segW = Math.abs(x1 - x0);
    const midX = (x0 + x1) * 0.5;
    push(
      buckets.timber,
      createBeveledBoxGeometry(segW, 0.08, 0.1, 0.015),
      midX,
      0.92,
      porchFrontZ
    );
    push(
      buckets.timber,
      createBeveledBoxGeometry(segW, 0.07, 0.08, 0.015),
      midX,
      0.26,
      porchFrontZ
    );
    const balusters = Math.max(2, Math.floor(segW / 0.36));
    for (let b = 1; b < balusters; b += 1) {
      const bx = x0 + ((x1 - x0) * b) / balusters;
      push(
        buckets.timber,
        createBeveledBoxGeometry(0.06, 0.64, 0.06, 0.01),
        bx,
        0.59,
        porchFrontZ
      );
    }
  }

  // Artisanal recessed front door + shuttered windows (front & sides)
  appendArtisanalColonialDoor(buckets, push, 0, 0.12, bodyZ + d * 0.5, 0, false);
  for (const sx of [-1, 1]) {
    appendColonialShutteredWindow(
      buckets,
      push,
      sx * (w * 0.3),
      1.18,
      bodyZ + d * 0.5,
      0,
      { width: 0.68, height: 0.78, withFlowerbox: true, withReja: true }
    );
    appendColonialShutteredWindow(
      buckets,
      push,
      sx * (w * 0.5),
      1.18,
      bodyZ,
      sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      { width: 0.74, height: 0.8, withFlowerbox: true, withReja: true }
    );
  }

  // True triangular gable attic prisms on left & right ends
  const peakH = 1.08;
  const roofBaseY = h + 0.12;
  const gable = createGablePrismGeometry(d + 0.02, peakH, w - 0.04);
  gable.rotateY(Math.PI * 0.5);
  push(buckets.wall, gable, 0, roofBaseY, bodyZ);
  // Decorative timber gable vents on both ends
  for (const sx of [-1, 1]) {
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.12, 0.34, 0.42, 0.015),
      sx * (w * 0.5),
      roofBaseY + peakH * 0.48,
      bodyZ
    );
  }

  // Barrel-tile (tejas de barro) dual-pitched roof extending smoothly over the front corredor
  const ribCount = Math.max(7, Math.round(w * 2.2));
  const rearRun = d * 0.64 + 0.46;
  const frontRun = d * 0.64 + porchDepth + 0.35;
  appendClayTileRoofSlope(buckets, push, {
    width: w + 0.72,
    run: rearRun,
    cx: 0,
    cy: roofBaseY + peakH * 0.52,
    cz: bodyZ - rearRun * 0.42,
    rx: -0.44,
    ribCount,
    alongAxis: 'z',
  });
  appendClayTileRoofSlope(buckets, push, {
    width: w + 0.72,
    run: frontRun,
    cx: 0,
    cy: roofBaseY + peakH * 0.42,
    cz: bodyZ + frontRun * 0.43,
    rx: 0.36,
    ribCount,
    alongAxis: 'z',
  });
  // Heavy terracotta ridge cap beam (cumbrera)
  push(
    buckets.roof,
    createBeveledBoxGeometry(w + 0.8, 0.22, 0.28, 0.05),
    0,
    roofBaseY + peakH + 0.04,
    bodyZ
  );

  // Rear stone chimney with clay rain cap
  appendColonialChimney(
    buckets,
    push,
    w * 0.26,
    roofBaseY + 0.25,
    bodyZ - d * 0.26,
    1.35
  );

  // Ground-level artisanal accent (wooden porch bench or stacked firewood)
  if (house.accentStyle === 'firewood') {
    for (let i = 0; i < 3; i += 1) {
      const log = new THREE.CylinderGeometry(0.1, 0.11, 0.85, 6);
      log.rotateZ(Math.PI * 0.5);
      push(buckets.timber, log, -w * 0.5 - 0.26, 0.22 + i * 0.18, bodyZ - 0.3);
    }
  } else {
    push(
      buckets.timber,
      createBeveledBoxGeometry(1.15, 0.1, 0.36, 0.02),
      -w * 0.3,
      0.48,
      porchFrontZ - 0.42
    );
    push(
      buckets.iron,
      createBeveledBoxGeometry(0.08, 0.36, 0.32, 0.015),
      -w * 0.3 - 0.46,
      0.3,
      porchFrontZ - 0.42
    );
    push(
      buckets.iron,
      createBeveledBoxGeometry(0.08, 0.36, 0.32, 0.015),
      -w * 0.3 + 0.46,
      0.3,
      porchFrontZ - 0.42
    );
  }

  // Cozy Block 2 exterior architectural details: gable half-timbering, striped awnings & flower planter
  for (const sx of [-1, 1] as const) {
    const sideRot = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    push(
      buckets.cozyColored,
      buildCozyGableHalfTimberGeometry(d * 0.94, peakH * 0.95),
      sx * (w * 0.5 + 0.025),
      roofBaseY,
      bodyZ,
      0,
      sideRot,
      0
    );
    push(
      buckets.cozyColored,
      buildCozyStripedAwningGeometry({
        width: 1.18,
        projection: 0.54,
        drop: 0.28,
        stripeCount: 5,
      }),
      sx * (w * 0.5 + 0.03),
      1.66,
      bodyZ,
      0,
      sideRot,
      0
    );
  }
  push(
    buckets.cozyColored,
    buildCozyFlowerPlanterGeometry(511),
    w * 0.32,
    0.02,
    porchFrontZ + 0.32
  );
}

/**
 * Typology 2: Casona Colonial de Dos Pisos (Two-story Latin American house with cantilevered
 * wooden balcony, corbels, double portal door, shuttered windows & clay teja roof).
 */
function appendCasonaColonialDosPisos(
  buckets: ArtisanalArchBuckets,
  house: HousePlacement
): void {
  const push = createHouseLocalPusher(house.x, house.y, house.z, house.rotY);
  const w = house.width * 1.04;
  const d = house.depth;
  const h1 = 1.95;
  const h2 = 1.72;
  const totalH = h1 + h2;

  // Ground floor limewashed body + rich painted colonial zócalo band + stone molding
  push(buckets.wall, createBeveledBoxGeometry(w, h1, d, 0.05), 0, h1 * 0.5, 0);
  push(
    buckets.zocalo,
    createBeveledBoxGeometry(w + 0.08, 0.82, d + 0.08, 0.03),
    0,
    0.42,
    0
  );
  // Second floor body
  push(
    buckets.wall,
    createBeveledBoxGeometry(w * 0.96, h2, d * 0.94, 0.05),
    0,
    h1 + h2 * 0.5,
    0
  );

  // Horizontal carved timber floor belt & corner structural columns
  push(buckets.timber, createBeveledBoxGeometry(w + 0.2, 0.18, d + 0.2, 0.025), 0, h1, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      push(
        buckets.timber,
        createBeveledBoxGeometry(0.2, totalH + 0.06, 0.2, 0.025),
        sx * (w * 0.49),
        totalH * 0.5,
        sz * (d * 0.49)
      );
    }
  }

  // Grand ground-floor colonial double door + flanking shuttered ground windows
  appendArtisanalColonialDoor(buckets, push, 0, 0.02, d * 0.5, 0, true);
  for (const sx of [-1, 1]) {
    appendColonialShutteredWindow(buckets, push, sx * (w * 0.34), 1.12, d * 0.5, 0, {
      width: 0.64,
      height: 0.78,
      withFlowerbox: true,
      withReja: true,
    });
  }

  // Full-width cantilevered 2nd-floor wooden balcony (balcón corrido colonial)
  const balcD = 1.02;
  const balcFrontZ = d * 0.47 + balcD;
  push(
    buckets.timber,
    createBeveledBoxGeometry(w + 0.16, 0.14, balcD + 0.12, 0.02),
    0,
    h1 + 0.04,
    d * 0.47 + balcD * 0.5
  );
  // Exposed carved cantilevered support joists (vigas voladas) under the balcony
  const joistCount = 5;
  for (let j = 0; j < joistCount; j += 1) {
    const jx = (j / (joistCount - 1) - 0.5) * (w - 0.4);
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.12, 0.16, balcD + 0.26, 0.02),
      jx,
      h1 - 0.08,
      d * 0.47 + balcD * 0.46
    );
  }
  // Balcony railing + turned wooden balusters + upper balcony canopy posts & ménsulas
  push(
    buckets.timber,
    createBeveledBoxGeometry(w + 0.14, 0.09, 0.1, 0.015),
    0,
    h1 + 0.88,
    balcFrontZ
  );
  for (const sx of [-1, 1]) {
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.1, 0.09, balcD, 0.015),
      sx * (w * 0.5),
      h1 + 0.88,
      d * 0.47 + balcD * 0.5
    );
  }
  const balusterCount = Math.max(7, Math.round(w * 2.2));
  for (let b = 0; b < balusterCount; b += 1) {
    const bx = (b / (balusterCount - 1) - 0.5) * (w - 0.12);
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.06, 0.78, 0.06, 0.01),
      bx,
      h1 + 0.48,
      balcFrontZ
    );
  }
  for (const px of [-w * 0.46, -w * 0.15, w * 0.15, w * 0.46]) {
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.13, h2 - 0.05, 0.13, 0.02),
      px,
      h1 + h2 * 0.5,
      balcFrontZ
    );
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.28, 0.08, 0.09, 0.015),
      px,
      totalH - 0.18,
      balcFrontZ - 0.16,
      0.6
    );
  }
  // Upper balcony timber fascia girder
  push(
    buckets.timber,
    createBeveledBoxGeometry(w + 0.22, 0.14, 0.14, 0.02),
    0,
    totalH - 0.04,
    balcFrontZ
  );
  // Balcony hanging clay flowerboxes
  for (const fx of [-w * 0.28, w * 0.28]) {
    push(
      buckets.roof,
      createBeveledBoxGeometry(0.76, 0.2, 0.22, 0.025),
      fx,
      h1 + 0.78,
      balcFrontZ + 0.12
    );
    push(
      buckets.foliage,
      createBeveledBoxGeometry(0.66, 0.14, 0.16, 0.025),
      fx,
      h1 + 0.91,
      balcFrontZ + 0.13
    );
    push(
      buckets.pink,
      createBeveledBoxGeometry(0.16, 0.12, 0.14, 0.02),
      fx - 0.15,
      h1 + 1.0,
      balcFrontZ + 0.14
    );
    push(
      buckets.yellow,
      createBeveledBoxGeometry(0.16, 0.12, 0.14, 0.02),
      fx + 0.16,
      h1 + 1.0,
      balcFrontZ + 0.14
    );
  }

  // Upper floor shuttered windows (front balcony + both side facades)
  for (const sx of [-0.26, 0.26]) {
    appendColonialShutteredWindow(buckets, push, sx * w, h1 + h2 * 0.52, d * 0.47, 0, {
      width: 0.68,
      height: 0.92,
      withFlowerbox: false,
      withReja: false,
    });
  }
  for (const sx of [-1, 1]) {
    appendColonialShutteredWindow(
      buckets,
      push,
      sx * (w * 0.48),
      h1 + h2 * 0.5,
      0,
      sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      { width: 0.76, height: 0.84, withFlowerbox: true, withReja: true }
    );
  }

  // True triangular gable prisms & steep clay teja roof sweeping over the balcony
  const peakH = 1.24;
  const gable = createGablePrismGeometry(d * 0.96, peakH, w * 0.96);
  gable.rotateY(Math.PI * 0.5);
  push(buckets.wall, gable, 0, totalH, 0);

  const ribCount = Math.max(8, Math.round(w * 2.3));
  const rearRun = d * 0.62 + 0.46;
  const frontRun = d * 0.62 + balcD + 0.36;
  appendClayTileRoofSlope(buckets, push, {
    width: w + 0.72,
    run: rearRun,
    cx: 0,
    cy: totalH + peakH * 0.52,
    cz: -rearRun * 0.42,
    rx: -0.48,
    ribCount,
    alongAxis: 'z',
  });
  appendClayTileRoofSlope(buckets, push, {
    width: w + 0.72,
    run: frontRun,
    cx: 0,
    cy: totalH + peakH * 0.42,
    cz: frontRun * 0.42,
    rx: 0.4,
    ribCount,
    alongAxis: 'z',
  });
  // Ridge cap beam (cumbrera)
  push(
    buckets.roof,
    createBeveledBoxGeometry(w + 0.8, 0.24, 0.3, 0.05),
    0,
    totalH + peakH + 0.04,
    0
  );

  // Tall colonial chimney with clay cap
  appendColonialChimney(buckets, push, w * 0.26, totalH + 0.3, -d * 0.22, 1.55);

  // Cozy Block 2 exterior details: upper half-timber wall & gable framing, striped awnings & village Δ banner
  for (const sx of [-1, 1] as const) {
    const sideRot = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    push(
      buckets.cozyColored,
      buildCozyGableHalfTimberGeometry(d * 0.9, peakH * 0.94),
      sx * (w * 0.48 + 0.025),
      totalH,
      0,
      0,
      sideRot,
      0
    );
    push(
      buckets.cozyColored,
      buildCozyWallTimberFrameGeometry(d * 0.88, h2 * 0.92),
      sx * (w * 0.48 + 0.02),
      h1 + 0.04,
      0,
      0,
      sideRot,
      0
    );
    push(
      buckets.cozyColored,
      buildCozyStripedAwningGeometry({
        width: 1.08,
        projection: 0.5,
        drop: 0.26,
        stripeCount: 5,
      }),
      sx * (w * 0.34),
      1.6,
      d * 0.5 + 0.03
    );
  }
  push(
    buckets.cozyColored,
    buildCozySwallowtailBannerGeometry({
      scale: 0.82,
      clothHex: '#4e7e54',
      trimHex: '#e6be56',
    }),
    w * 0.46,
    h1 + h2 * 0.72,
    balcFrontZ + 0.06
  );
}

/**
 * Typology 3: Quinta Colonial en L (L-shaped courtyard homestead with tiled patio,
 * arched timber veranda, cross-gabled clay teja roofs & shuttered windows).
 */
function appendQuintaColonialEnL(
  buckets: ArtisanalArchBuckets,
  house: HousePlacement
): void {
  const push = createHouseLocalPusher(house.x, house.y, house.z, house.rotY);
  const w = house.width * 1.1;
  const d = house.depth * 1.04;
  const h = Math.max(2.1, house.wallHeight * 1.06);
  const mainD = d * 0.62;
  const mainZ = -d * 0.19;
  const wingW = w * 0.46;
  const wingD = d * 0.52;
  const wingX = w * 0.27;
  const wingZ = d * 0.24;

  // Raised tiled courtyard patio deck in the L-nook
  push(
    buckets.stone,
    createBeveledBoxGeometry(w * 0.56, 0.22, wingD + 0.28, 0.04),
    -w * 0.22,
    0.04,
    wingZ + 0.04
  );

  // Main rear wing + painted zócalo
  push(
    buckets.wall,
    createBeveledBoxGeometry(w, h, mainD, 0.05),
    0,
    h * 0.5 + 0.1,
    mainZ
  );
  push(
    buckets.zocalo,
    createBeveledBoxGeometry(w + 0.06, 0.72, mainD + 0.06, 0.03),
    0,
    0.46,
    mainZ
  );

  // Perpendicular front-right wing + painted zócalo
  push(
    buckets.wall,
    createBeveledBoxGeometry(wingW, h * 0.96, wingD, 0.05),
    wingX,
    h * 0.48 + 0.1,
    wingZ
  );
  push(
    buckets.zocalo,
    createBeveledBoxGeometry(wingW + 0.06, 0.72, wingD + 0.06, 0.03),
    wingX,
    0.46,
    wingZ
  );

  // Corner timber structural columns on both wings
  for (const sx of [-1, 1]) {
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.18, h + 0.06, 0.18, 0.025),
      sx * (w * 0.5),
      h * 0.5 + 0.1,
      mainZ - mainD * 0.5
    );
  }
  push(
    buckets.timber,
    createBeveledBoxGeometry(0.18, h, 0.18, 0.025),
    wingX + wingW * 0.5,
    h * 0.48 + 0.1,
    wingZ + wingD * 0.5
  );

  // Sheltered corner patio veranda posts, carved ménsulas & tiled shed roof overhang
  const patioFrontZ = wingZ + wingD * 0.46;
  for (const px of [-w * 0.46, -w * 0.1]) {
    push(
      buckets.stone,
      createBeveledBoxGeometry(0.24, 0.34, 0.24, 0.03),
      px,
      0.26,
      patioFrontZ
    );
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.15, h - 0.16, 0.15, 0.02),
      px,
      0.38 + (h - 0.16) * 0.5,
      patioFrontZ
    );
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.32, 0.09, 0.1, 0.015),
      px + (px < -w * 0.25 ? 0.18 : -0.18),
      h - 0.1,
      patioFrontZ,
      0,
      0,
      px < -w * 0.25 ? 0.6 : -0.6
    );
  }
  push(
    buckets.timber,
    createBeveledBoxGeometry(w * 0.54, 0.16, 0.16, 0.02),
    -w * 0.24,
    h + 0.04,
    patioFrontZ
  );

  // Artisanal front door inside the sheltered L-nook + shuttered windows on wing & flank
  appendArtisanalColonialDoor(
    buckets,
    push,
    -w * 0.24,
    0.1,
    mainZ + mainD * 0.5,
    0,
    false
  );
  appendColonialShutteredWindow(buckets, push, wingX, 1.22, wingZ + wingD * 0.5, 0, {
    width: 0.78,
    height: 0.84,
    withFlowerbox: true,
    withReja: true,
  });
  appendColonialShutteredWindow(buckets, push, -w * 0.5, 1.22, mainZ, -Math.PI * 0.5, {
    width: 0.76,
    height: 0.82,
    withFlowerbox: true,
    withReja: true,
  });
  appendColonialShutteredWindow(
    buckets,
    push,
    wingX + wingW * 0.5,
    1.22,
    wingZ,
    Math.PI * 0.5,
    { width: 0.72, height: 0.8, withFlowerbox: true, withReja: true }
  );

  // True triangular gable prisms for main wing & perpendicular front wing
  const mainPeakH = 1.04;
  const roofBaseY = h + 0.1;
  const mainGable = createGablePrismGeometry(mainD + 0.02, mainPeakH, w - 0.04);
  mainGable.rotateY(Math.PI * 0.5);
  push(buckets.wall, mainGable, 0, roofBaseY, mainZ);

  const wingPeakH = 0.84;
  const wingGable = createGablePrismGeometry(wingW - 0.02, wingPeakH, wingD - 0.04);
  push(buckets.wall, wingGable, wingX, roofBaseY - 0.06, wingZ);

  // Main barrel-tile roof (tejas de barro) + front porch extension + perpendicular cross-gable roof
  const mainRibs = Math.max(7, Math.round(w * 2.2));
  appendClayTileRoofSlope(buckets, push, {
    width: w + 0.68,
    run: mainD * 0.64 + 0.42,
    cx: 0,
    cy: roofBaseY + mainPeakH * 0.52,
    cz: mainZ - mainD * 0.28 - 0.14,
    rx: -0.46,
    ribCount: mainRibs,
    alongAxis: 'z',
  });
  appendClayTileRoofSlope(buckets, push, {
    width: w + 0.68,
    run: mainD * 0.64 + wingD * 0.72,
    cx: 0,
    cy: roofBaseY + mainPeakH * 0.38,
    cz: mainZ + mainD * 0.34 + wingD * 0.26,
    rx: 0.32,
    ribCount: mainRibs,
    alongAxis: 'z',
  });
  push(
    buckets.roof,
    createBeveledBoxGeometry(w + 0.74, 0.22, 0.26, 0.05),
    0,
    roofBaseY + mainPeakH + 0.04,
    mainZ
  );

  // Perpendicular front-wing cross-gable teja roof
  const wingRibs = Math.max(5, Math.round(wingD * 2.1));
  appendClayTileRoofSlope(buckets, push, {
    width: wingD + 0.52,
    run: wingW * 0.68 + 0.32,
    cx: wingX - wingW * 0.28,
    cy: roofBaseY + wingPeakH * 0.48,
    cz: wingZ + 0.06,
    rz: 0.48,
    ribCount: wingRibs,
    alongAxis: 'x',
  });
  appendClayTileRoofSlope(buckets, push, {
    width: wingD + 0.52,
    run: wingW * 0.68 + 0.32,
    cx: wingX + wingW * 0.28,
    cy: roofBaseY + wingPeakH * 0.48,
    cz: wingZ + 0.06,
    rz: -0.48,
    ribCount: wingRibs,
    alongAxis: 'x',
  });
  push(
    buckets.roof,
    createBeveledBoxGeometry(0.24, 0.2, wingD + 0.58, 0.04),
    wingX,
    roofBaseY + wingPeakH + 0.02,
    wingZ + 0.06
  );

  // Chimney with clay rain cap + courtyard clay planter with tropical blooms
  appendColonialChimney(
    buckets,
    push,
    -w * 0.3,
    roofBaseY + 0.25,
    mainZ - mainD * 0.22,
    1.4
  );
  push(
    buckets.roof,
    createBeveledBoxGeometry(0.54, 0.38, 0.54, 0.06),
    -w * 0.42,
    0.3,
    patioFrontZ + 0.42
  );
  push(
    buckets.foliage,
    new THREE.IcosahedronGeometry(0.32, 0),
    -w * 0.42,
    0.62,
    patioFrontZ + 0.42
  );
  push(
    buckets.pink,
    createBeveledBoxGeometry(0.18, 0.14, 0.18, 0.02),
    -w * 0.42,
    0.84,
    patioFrontZ + 0.42
  );

  // Cozy Block 2 exterior details: front wing gable half-timbering, striped awning & flower trough planter
  push(
    buckets.cozyColored,
    buildCozyGableHalfTimberGeometry(wingW * 0.94, wingPeakH * 0.95),
    wingX,
    roofBaseY - 0.06,
    wingZ + wingD * 0.5 + 0.025
  );
  push(
    buckets.cozyColored,
    buildCozyStripedAwningGeometry({
      width: 1.22,
      projection: 0.54,
      drop: 0.28,
      stripeCount: 5,
    }),
    wingX,
    1.7,
    wingZ + wingD * 0.5 + 0.03
  );
  push(
    buckets.cozyColored,
    buildCozyFlowerPlanterGeometry(529),
    -w * 0.14,
    0.14,
    patioFrontZ + 0.34
  );
}

function appendProceduralWorkshopToBuckets(
  buckets: ArtisanalArchBuckets,
  workshop: WorkshopPlacement
): THREE.Mesh {
  const cosR = Math.cos(workshop.rotY);
  const sinR = Math.sin(workshop.rotY);
  const push = createHouseLocalPusher(workshop.x, workshop.y, workshop.z, workshop.rotY);

  // Deep slope foundation plinth + stone steps
  push(buckets.stone, createBeveledBoxGeometry(5.1, 1.2, 4.4, 0.08), 0, -0.36, 0);
  push(buckets.stone, createBeveledBoxGeometry(2.1, 0.45, 0.96, 0.05), 0, -0.02, 2.32);

  // Main artisanal calibration workshop hall + colonial painted zócalo band
  push(buckets.wall, createBeveledBoxGeometry(4.4, 2.52, 3.6, 0.06), 0, 1.42, 0);
  push(buckets.zocalo, createBeveledBoxGeometry(4.48, 0.78, 3.68, 0.03), 0, 0.55, 0);

  // Corner timber structural pillars & eaves beams
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      push(
        buckets.timber,
        createBeveledBoxGeometry(0.24, 2.62, 0.24, 0.03),
        sx * 2.14,
        1.45,
        sz * 1.74
      );
    }
  }

  // Grand double workshop portal + overhanging timber porch canopy
  appendArtisanalColonialDoor(buckets, push, 0, 0.18, 1.8, 0, true);
  push(buckets.timber, createBeveledBoxGeometry(2.55, 0.14, 1.05, 0.03), 0, 2.26, 2.22);
  for (const sx of [-1.1, 1.1]) {
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.14, 2.08, 0.14, 0.02),
      sx,
      1.22,
      2.62
    );
  }

  // Side shuttered calibration windows with wrought-iron rejas
  for (const sx of [-1, 1]) {
    appendColonialShutteredWindow(
      buckets,
      push,
      sx * 2.2,
      1.54,
      0,
      sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      { width: 1.05, height: 0.92, withFlowerbox: true, withReja: true }
    );
  }

  // True gable triangles + barrel-tile workshop roof + skylight lantern monitor
  const gable = createGablePrismGeometry(4.44, 1.18, 3.58);
  push(buckets.wall, gable, 0, 2.68, 0);
  appendClayTileRoofSlope(buckets, push, {
    width: 4.2,
    run: 2.72,
    cx: -1.16,
    cy: 3.16,
    cz: 0,
    rz: 0.44,
    ribCount: 9,
    alongAxis: 'x',
  });
  appendClayTileRoofSlope(buckets, push, {
    width: 4.2,
    run: 2.72,
    cx: 1.16,
    cy: 3.16,
    cz: 0,
    rz: -0.44,
    ribCount: 9,
    alongAxis: 'x',
  });
  push(buckets.timber, createBeveledBoxGeometry(1.36, 0.58, 2.35, 0.04), 0, 3.74, 0);
  push(buckets.window, createBeveledBoxGeometry(1.24, 0.32, 2.2, 0.02), 0, 3.74, 0);
  push(buckets.roof, createBeveledBoxGeometry(1.66, 0.16, 2.6, 0.03), 0, 4.08, 0);

  // Exterior workbench & brass calibration crates
  push(
    buckets.timber,
    createBeveledBoxGeometry(1.25, 0.72, 0.65, 0.04),
    -1.55,
    0.52,
    2.15
  );
  push(buckets.gold, createBeveledBoxGeometry(0.44, 0.34, 0.4, 0.03), -1.55, 1.02, 2.15);
  push(buckets.gold, createBeveledBoxGeometry(0.48, 0.44, 0.48, 0.03), 1.56, 0.42, 2.12);

  // Cozy Block 2 workshop gable half-timbering, striped awnings & Δ banner
  push(buckets.cozyColored, buildCozyGableHalfTimberGeometry(4.22, 1.12), 0, 2.68, 1.81);
  push(
    buckets.cozyColored,
    buildCozyGableHalfTimberGeometry(4.22, 1.12),
    0,
    2.68,
    -1.81,
    0,
    Math.PI,
    0
  );
  for (const sx of [-1, 1] as const) {
    push(
      buckets.cozyColored,
      buildCozyStripedAwningGeometry({
        width: 1.44,
        projection: 0.58,
        drop: 0.3,
        stripeCount: 5,
        stripeColorA: '#c9533b',
        stripeColorB: '#f7efe0',
      }),
      sx * 2.22,
      2.06,
      0,
      0,
      sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      0
    );
  }
  push(
    buckets.cozyColored,
    buildCozySwallowtailBannerGeometry({
      scale: 0.86,
      clothHex: '#bc4c3a',
      trimHex: '#f0c85b',
    }),
    1.1,
    2.04,
    2.68
  );

  // Animated octagonal brass gear emblem mounted on front gable (1 mesh)
  const gearParts: THREE.BufferGeometry[] = [];
  const hubGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 8);
  hubGeo.rotateX(Math.PI * 0.5);
  gearParts.push(hubGeo);
  for (let i = 0; i < 8; i += 1) {
    const tooth = createBeveledBoxGeometry(0.16, 0.22, 0.12, 0.02);
    const a = (i / 8) * Math.PI * 2;
    tooth.rotateZ(a);
    tooth.translate(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0);
    gearParts.push(tooth);
  }
  const gearMesh = new THREE.Mesh(
    mergeStaticGeometries(gearParts),
    makeMatteMaterial('#d4ae5c', 0.78, 0.1)
  );
  const gx = workshop.x + 1.9 * sinR;
  const gz = workshop.z + 1.9 * cosR;
  gearMesh.position.set(gx, workshop.y + 3.05, gz);
  gearMesh.rotation.y = workshop.rotY;
  gearMesh.castShadow = true;
  return gearMesh;
}

export interface GeneratedArchitectureHandle {
  readonly group: THREE.Group;
  update(elapsed: number, reducedMotion: boolean): void;
  updateSolarLighting(
    sunDirection: THREE.Vector3,
    sunColor: THREE.Color,
    skyBottomColor: THREE.Color,
    goldenFactor: number
  ): void;
  applyPalette(theme: CozyFacadePaletteThemeLike): void;
}

export interface GeneratedRuralKitContext {
  readonly biome: WorldBiomeKind;
  readonly groundHeightAt: (x: number, z: number) => number;
  readonly animals?: readonly AnimalPlacement[];
  readonly isValidRuralSpot?: (x: number, z: number, clearance: number) => boolean;
  readonly seed?: number;
}

export function buildGeneratedArchitectureGroup(
  houses: readonly HousePlacement[],
  workshop: WorkshopPlacement | null,
  colors: BiomeAssetColors,
  ruralContext?: GeneratedRuralKitContext
): GeneratedArchitectureHandle {
  const group = new THREE.Group();
  group.name = 'GeneratedVillageAndWorkshop';

  const buckets: ArtisanalArchBuckets = {
    wall: [],
    zocalo: [],
    roof: [],
    timber: [],
    stone: [],
    iron: [],
    window: [],
    gold: [],
    pink: [],
    yellow: [],
    foliage: [],
    cozyColored: [],
  };

  for (const house of houses) {
    // Deep slope foundation plinth so houses sit rock-solid on hills & sculpted terraces
    const plinth = createBeveledBoxGeometry(
      house.width + 0.68,
      1.65,
      house.depth + 0.85,
      0.07
    );
    plinth.rotateY(house.rotY);
    plinth.translate(house.x, house.y - 0.78, house.z);
    buckets.stone.push(plinth);

    if (house.architecture === 'two_story') {
      appendCasonaColonialDosPisos(buckets, house);
    } else if (house.architecture === 'l_wing') {
      appendQuintaColonialEnL(buckets, house);
    } else {
      appendCasaDeCorredor(buckets, house);
    }
  }

  let workshopGearMesh: THREE.Mesh | null = null;
  if (workshop) {
    workshopGearMesh = appendProceduralWorkshopToBuckets(buckets, workshop);
    group.add(workshopGearMesh);
  }

  // Cozy Block 2 rural farming beds & pasture kit grounded via groundHeightAt (+0 extra DC)
  let cropBedCount = 0;
  let hasPastureKit = false;
  if (
    ruralContext &&
    ruralContext.biome !== 'thermo_forge' &&
    ruralContext.biome !== 'silence_citadel'
  ) {
    const canPlace = ruralContext.isValidRuralSpot ?? (() => true);
    const cropCycle: readonly CozyCropBedKind[] = [
      'cabbage',
      'berry_trellis',
      'root_veg',
    ];
    const seedBase = ruralContext.seed ?? 911;

    for (let hIdx = 0; hIdx < houses.length && cropBedCount < 3; hIdx += 1) {
      const h = houses[hIdx];
      const cosH = Math.cos(h.rotY);
      const sinH = Math.sin(h.rotY);
      const sideOffset = h.width * 0.5 + 1.85;
      for (const side of [1, -1] as const) {
        const bx = h.x + side * sideOffset * cosH;
        const bz = h.z - side * sideOffset * sinH;
        if (canPlace(bx, bz, 0.95)) {
          const by = ruralContext.groundHeightAt(bx, bz);
          const cropKind = cropCycle[cropBedCount % cropCycle.length];
          appendTransformedColoredGeo(
            buckets.cozyColored,
            buildCozyRaisedCropBedGeometry(cropKind, seedBase + hIdx * 43),
            bx,
            by,
            bz,
            h.rotY + Math.PI * 0.5,
            0.94
          );
          cropBedCount += 1;
          break;
        }
      }
    }

    const animals = ruralContext.animals ?? [];
    if (animals.length > 0 || houses.length >= 2) {
      const anchorX = animals.length > 0 ? animals[0].x : houses[houses.length - 1].x;
      const anchorZ = animals.length > 0 ? animals[0].z : houses[houses.length - 1].z;
      const searchRadius = animals.length > 0 ? 2.8 : 4.4;
      for (let aStep = 0; aStep < 8; aStep += 1) {
        const ang = (aStep / 8) * Math.PI * 2 + 0.35;
        const px = anchorX + Math.cos(ang) * searchRadius;
        const pz = anchorZ + Math.sin(ang) * searchRadius;
        if (canPlace(px, pz, 1.35)) {
          const py = ruralContext.groundHeightAt(px, pz);
          const shelterYaw = ang + Math.PI * 0.5;
          appendTransformedColoredGeo(
            buckets.cozyColored,
            buildCozyPastureShelterGeometry(seedBase + 271),
            px,
            py,
            pz,
            shelterYaw,
            0.94
          );
          const tx = px + Math.cos(shelterYaw) * 1.95;
          const tz = pz - Math.sin(shelterYaw) * 1.95;
          appendTransformedColoredGeo(
            buckets.cozyColored,
            buildCozyWaterTroughGeometry(),
            tx,
            ruralContext.groundHeightAt(tx, tz),
            tz,
            shelterYaw + 0.18,
            0.95
          );
          const mx = px - Math.cos(shelterYaw) * 1.35;
          const mz = pz + Math.sin(shelterYaw) * 1.35;
          appendTransformedColoredGeo(
            buckets.cozyColored,
            buildCozyMilkCanPairGeometry(),
            mx,
            ruralContext.groundHeightAt(mx, mz),
            mz,
            shelterYaw,
            0.96
          );
          hasPastureKit = true;
          break;
        }
      }
    }
  }
  group.userData.cozyBlock2Arch = { cropBedCount, hasPastureKit };

  const avgGroundY =
    houses.length > 0
      ? houses.reduce((sum, h) => sum + h.y, 0) / houses.length
      : (workshop?.y ?? 0.38);

  const facadeBucketSpecs: readonly [THREE.BufferGeometry[], string, number, number][] = [
    [buckets.wall, colors.wallHex, 0.88, 0.03],
    [buckets.zocalo, colors.zocaloHex, 0.86, 0.04],
    [buckets.roof, colors.roofHex, 0.84, 0.05],
    [buckets.timber, colors.timberHex, 0.88, 0.04],
    [buckets.stone, colors.stoneHex, 0.9, 0.04],
  ];

  const facadeMaterials: THREE.MeshStandardMaterial[] = [];

  for (const [geos, hex, rough, metal] of facadeBucketSpecs) {
    if (geos.length === 0) continue;
    const mat = makeMatteMaterial(hex, rough, metal);
    applyCozyPainterlySurface(mat, 'cozy_facade', {
      detailStrength: 0.82,
      groundRefY: avgGroundY,
      eaveRefHeight: 2.35,
      rockColor: colors.stoneHex,
      earthColor: DIORAMA_PALETTE_THEMES.adventure.sandPath,
    });
    facadeMaterials.push(mat);
    const mesh = new THREE.Mesh(mergeStaticGeometries(geos), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Merge non-facade solid matte accents (iron rejas, window panes, finials, flowerbox blooms)
  // into 1 vertex-colored draw call with castShadow=false (saves 5 DC + 6 micro shadow passes).
  const accentColoredGeos: THREE.BufferGeometry[] = [];
  const accentSpecs: readonly [THREE.BufferGeometry[], string][] = [
    [buckets.iron, colors.ironHex],
    [buckets.window, colors.windowHex],
    [buckets.gold, '#d4af5a'],
    [buckets.pink, '#d94e74'],
    [buckets.yellow, '#e8b642'],
    [buckets.foliage, colors.foliagePrimaryHex],
  ];
  for (const [geos, hex] of accentSpecs) {
    if (geos.length === 0) continue;
    const merged = mergeStaticGeometries(geos);
    accentColoredGeos.push(bakeSolidColorToGeometry(merged, hex));
    merged.dispose();
  }
  if (accentColoredGeos.length > 0) {
    const accentMesh = new THREE.Mesh(
      mergeCozyColoredParts(accentColoredGeos),
      makeMatteMaterial('#ffffff', 0.82, 0.06, { vertexColors: true })
    );
    accentMesh.name = 'GeneratedVillageAccentDetails';
    accentMesh.castShadow = false;
    accentMesh.receiveShadow = true;
    group.add(accentMesh);
  }

  if (buckets.cozyColored.length > 0) {
    const cozyMat = makeMatteMaterial('#ffffff', 0.86, 0.04, { vertexColors: true });
    applyCozyPainterlySurface(cozyMat, 'cozy_facade', {
      detailStrength: 0.72,
      groundRefY: avgGroundY,
      eaveRefHeight: 2.35,
      rockColor: colors.stoneHex,
      earthColor: DIORAMA_PALETTE_THEMES.adventure.sandPath,
    });
    facadeMaterials.push(cozyMat);
    const cozyMesh = new THREE.Mesh(mergeCozyColoredParts(buckets.cozyColored), cozyMat);
    cozyMesh.name = 'GeneratedCozyArchitecturalDetails';
    cozyMesh.castShadow = true;
    cozyMesh.receiveShadow = true;
    group.add(cozyMesh);
  }

  return {
    group,
    update(elapsed: number, reducedMotion: boolean): void {
      if (workshopGearMesh && !reducedMotion) {
        workshopGearMesh.rotation.z = elapsed * 0.65;
      }
    },
    updateSolarLighting(
      sunDirection: THREE.Vector3,
      sunColor: THREE.Color,
      skyBottomColor: THREE.Color,
      goldenFactor: number
    ): void {
      syncCozyFacadeMaterialsWithSun(
        facadeMaterials,
        sunDirection,
        sunColor,
        skyBottomColor,
        goldenFactor
      );
    },
    applyPalette(theme: CozyFacadePaletteThemeLike): void {
      syncCozyFacadeMaterialsWithPalette(facadeMaterials, theme);
    },
  };
}

/**
 * Builds sculpted Latin American colonial village furniture & streetlamps:
 * - Wrought-iron colonial faroles (octagonal stone pedestal, fluted iron post,
 *   decorative collar rings, scrolled ménsula bracket, hexagonal iron lantern cage,
 *   stepped pyramid cap & finial, matte sunlit warm-amber glass core — 0 emissive)
 * - Tiled colonial stone well with wooden canopy & iron crank
 * - Iron-framed slatted park benches, clay tinajas/barrels & carved signposts
 * Merged cleanly into at most 5 draw calls.
 */
export function buildGeneratedVillagePropsGroup(
  props: readonly VillagePropPlacement[],
  colors: BiomeAssetColors
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'GeneratedVillageProps';
  if (props.length === 0) {
    return group;
  }

  const stoneGeos: THREE.BufferGeometry[] = [];
  const ironGeos: THREE.BufferGeometry[] = [];
  const timberGeos: THREE.BufferGeometry[] = [];
  const roofGeos: THREE.BufferGeometry[] = [];
  const amberGeos: THREE.BufferGeometry[] = [];

  for (const prop of props) {
    const push = createHouseLocalPusher(prop.x, prop.y, prop.z, prop.rotY);

    switch (prop.kind) {
      case 'well': {
        // Stepped octagonal base & stone masonry cylinder ring
        push(stoneGeos, new THREE.CylinderGeometry(1.16, 1.26, 0.28, 8), 0, -0.02, 0);
        push(stoneGeos, new THREE.CylinderGeometry(0.92, 1.0, 0.92, 8), 0, 0.44, 0);
        push(stoneGeos, new THREE.CylinderGeometry(1.06, 1.02, 0.16, 8), 0, 0.94, 0);
        // Chamfered cedar support posts & ménsula braces
        for (const sx of [-1, 1]) {
          push(
            timberGeos,
            createBeveledBoxGeometry(0.15, 1.72, 0.15, 0.02),
            sx * 0.84,
            1.56,
            0
          );
          push(
            timberGeos,
            createBeveledBoxGeometry(0.32, 0.09, 0.1, 0.015),
            sx * 0.68,
            2.12,
            0,
            0,
            0,
            -sx * 0.58
          );
        }
        // Wooden pulley roller + iron crank handle
        const roller = new THREE.CylinderGeometry(0.08, 0.08, 1.72, 6);
        roller.rotateZ(Math.PI * 0.5);
        push(timberGeos, roller, 0, 1.56, 0);
        push(ironGeos, createBeveledBoxGeometry(0.08, 0.34, 0.08, 0.01), 1.0, 1.44, 0.08);
        // Miniature clay-tile pitched well canopy + ridge beam
        push(
          roofGeos,
          createBeveledBoxGeometry(2.24, 0.14, 1.08, 0.03),
          0,
          2.48,
          -0.38,
          -0.46
        );
        push(
          roofGeos,
          createBeveledBoxGeometry(2.24, 0.14, 1.08, 0.03),
          0,
          2.48,
          0.38,
          0.46
        );
        push(roofGeos, createBeveledBoxGeometry(2.3, 0.16, 0.2, 0.03), 0, 2.74, 0);
        break;
      }
      case 'lantern': {
        // Authentic Latin American wrought-iron colonial streetlamp (farol colonial)
        // Deep octagonal stone pedestal (grounded -0.22m so 0 floating on slopes)
        push(stoneGeos, new THREE.CylinderGeometry(0.28, 0.36, 0.56, 8), 0, 0.06, 0);
        push(stoneGeos, new THREE.CylinderGeometry(0.24, 0.28, 0.14, 8), 0, 0.38, 0);
        // Fluted tapered wrought-iron column with decorative collar rings
        push(ironGeos, new THREE.CylinderGeometry(0.095, 0.135, 0.72, 8), 0, 0.78, 0);
        push(ironGeos, new THREE.CylinderGeometry(0.14, 0.14, 0.08, 8), 0, 1.14, 0);
        push(ironGeos, new THREE.CylinderGeometry(0.055, 0.082, 1.62, 8), 0, 1.94, 0);
        push(ironGeos, new THREE.CylinderGeometry(0.11, 0.09, 0.09, 8), 0, 2.74, 0);
        // Top decorative finial spire above post
        push(ironGeos, new THREE.ConeGeometry(0.07, 0.24, 6), 0, 2.9, 0);
        // Scrolled wrought-iron ménsula bracket arm extending forward
        push(ironGeos, createBeveledBoxGeometry(0.07, 0.08, 0.74, 0.015), 0, 2.66, 0.34);
        push(
          ironGeos,
          createBeveledBoxGeometry(0.06, 0.44, 0.06, 0.01),
          0,
          2.46,
          0.22,
          0.62
        );
        // Tapered hexagonal colonial lantern housing
        const lz = 0.64;
        push(ironGeos, new THREE.CylinderGeometry(0.11, 0.07, 0.08, 6), 0, 2.02, lz);
        push(amberGeos, new THREE.CylinderGeometry(0.19, 0.13, 0.36, 6), 0, 2.24, lz);
        // 4 wrought-iron cage ribs framing the warm matte glass
        for (let r = 0; r < 4; r += 1) {
          const ang = (r / 4) * Math.PI * 2 + Math.PI * 0.25;
          push(
            ironGeos,
            createBeveledBoxGeometry(0.032, 0.4, 0.032, 0.005),
            Math.cos(ang) * 0.17,
            2.24,
            lz + Math.sin(ang) * 0.17
          );
        }
        // Stepped pyramidal wrought-iron lantern cap + hanging loop + bottom drop finial
        push(ironGeos, new THREE.ConeGeometry(0.28, 0.22, 6), 0, 2.52, lz);
        push(ironGeos, new THREE.ConeGeometry(0.05, 0.14, 5), 0, 1.92, lz, Math.PI);
        break;
      }
      case 'bench': {
        // Slatted cedar colonial park bench with wrought-iron armrests & stone footings
        for (const sz of [-0.14, 0.0, 0.14]) {
          push(
            timberGeos,
            createBeveledBoxGeometry(1.62, 0.06, 0.11, 0.015),
            0,
            0.46,
            sz
          );
        }
        for (const by of [0.68, 0.84]) {
          push(
            timberGeos,
            createBeveledBoxGeometry(1.62, 0.11, 0.06, 0.015),
            0,
            by,
            -0.22,
            -0.16
          );
        }
        for (const sx of [-0.66, 0.66]) {
          push(stoneGeos, createBeveledBoxGeometry(0.18, 0.14, 0.54, 0.02), sx, 0.02, 0);
          push(ironGeos, createBeveledBoxGeometry(0.08, 0.52, 0.46, 0.015), sx, 0.3, 0);
          push(
            ironGeos,
            createBeveledBoxGeometry(0.08, 0.46, 0.08, 0.015),
            sx,
            0.68,
            -0.2
          );
          push(
            ironGeos,
            createBeveledBoxGeometry(0.09, 0.07, 0.44, 0.015),
            sx,
            0.6,
            0.02
          );
        }
        break;
      }
      case 'barrel_cluster': {
        // Coopered oak barrels with iron bands + clay terracotta tinaja amphora
        push(
          timberGeos,
          new THREE.CylinderGeometry(0.27, 0.25, 0.68, 8),
          -0.26,
          0.32,
          0.08
        );
        push(
          ironGeos,
          new THREE.CylinderGeometry(0.285, 0.285, 0.05, 8),
          -0.26,
          0.5,
          0.08
        );
        push(
          ironGeos,
          new THREE.CylinderGeometry(0.285, 0.285, 0.05, 8),
          -0.26,
          0.16,
          0.08
        );
        // Sculpted terracotta tinaja jar (amphora)
        push(roofGeos, new THREE.CylinderGeometry(0.16, 0.26, 0.42, 8), 0.28, 0.2, -0.1);
        push(roofGeos, new THREE.CylinderGeometry(0.22, 0.15, 0.28, 8), 0.28, 0.52, -0.1);
        push(roofGeos, new THREE.CylinderGeometry(0.16, 0.13, 0.14, 8), 0.28, 0.72, -0.1);
        // Small supply crate
        push(
          timberGeos,
          createBeveledBoxGeometry(0.46, 0.42, 0.46, 0.03),
          0.12,
          0.2,
          0.38
        );
        break;
      }
      case 'signpost': {
        push(stoneGeos, new THREE.CylinderGeometry(0.22, 0.28, 0.34, 6), 0, 0.08, 0);
        push(timberGeos, createBeveledBoxGeometry(0.16, 2.25, 0.16, 0.02), 0, 1.06, 0);
        push(
          ironGeos,
          new THREE.ConeGeometry(0.14, 0.18, 4),
          0,
          2.26,
          0,
          0,
          Math.PI * 0.25
        );
        push(
          timberGeos,
          createBeveledBoxGeometry(1.12, 0.25, 0.08, 0.02),
          0.38,
          1.78,
          0.08,
          0,
          0.18
        );
        push(
          timberGeos,
          createBeveledBoxGeometry(1.0, 0.23, 0.08, 0.02),
          -0.32,
          1.42,
          -0.06,
          0,
          -0.28
        );
        break;
      }
    }
  }

  // Merge all 5 matte prop materials into 1 vertex-colored draw call (-4 DC)
  const propColoredGeos: THREE.BufferGeometry[] = [];
  const specs: readonly [THREE.BufferGeometry[], string][] = [
    [stoneGeos, colors.stoneHex],
    [ironGeos, colors.ironHex],
    [timberGeos, colors.timberHex],
    [roofGeos, colors.roofHex],
    [amberGeos, '#e6b856'],
  ];
  for (const [geos, hex] of specs) {
    if (geos.length === 0) continue;
    const merged = mergeStaticGeometries(geos);
    propColoredGeos.push(bakeSolidColorToGeometry(merged, hex));
    merged.dispose();
  }
  if (propColoredGeos.length > 0) {
    const mesh = new THREE.Mesh(
      mergeCozyColoredParts(propColoredGeos),
      makeMatteMaterial('#ffffff', 0.86, 0.05, { vertexColors: true })
    );
    mesh.name = 'GeneratedVillagePropsMerged';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  return group;
}

/**
 * Builds post-and-rail wooden fences and/or dry-stone pasture walls whose posts & rails
 * follow `groundHeightAt(x, z)` across slopes in at most 2 draw calls total.
 */
export function buildGeneratedFencesGroup(
  fences: readonly FenceSegmentPlacement[],
  groundHeightAt: (x: number, z: number) => number,
  colors: BiomeAssetColors
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'GeneratedFences';
  if (fences.length === 0) {
    return group;
  }

  const woodGeos: THREE.BufferGeometry[] = [];
  const stoneGeos: THREE.BufferGeometry[] = [];
  const zAxis = new THREE.Vector3(0, 0, 1);
  const dirVec = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const mat4 = new THREE.Matrix4();

  for (const seg of fences) {
    const totalLen = Math.hypot(seg.x1 - seg.x0, seg.z1 - seg.z0);
    const spans = Math.max(1, Math.round(totalLen / 1.85));

    for (let i = 0; i <= spans; i += 1) {
      const t = i / spans;
      const px = seg.x0 + (seg.x1 - seg.x0) * t;
      const pz = seg.z0 + (seg.z1 - seg.z0) * t;
      const py = groundHeightAt(px, pz);

      if (seg.material === 'wood') {
        const post = createBeveledBoxGeometry(0.15, 1.15, 0.15, 0.02);
        post.translate(px, py + 0.35, pz);
        woodGeos.push(post);
      } else {
        const pillar = createBeveledBoxGeometry(0.36, 1.08, 0.36, 0.04);
        pillar.translate(px, py + 0.28, pz);
        stoneGeos.push(pillar);
      }

      if (i < spans) {
        const nt = (i + 1) / spans;
        const nx = seg.x0 + (seg.x1 - seg.x0) * nt;
        const nz = seg.z0 + (seg.z1 - seg.z0) * nt;
        const ny = groundHeightAt(nx, nz);

        dirVec.set(nx - px, ny - py, nz - pz);
        const spanLen = dirVec.length();
        if (spanLen < 0.05) continue;
        dirVec.normalize();
        quat.setFromUnitVectors(zAxis, dirVec);
        const midX = (px + nx) * 0.5;
        const midY = (py + ny) * 0.5;
        const midZ = (pz + nz) * 0.5;

        if (seg.material === 'wood') {
          for (const railY of [0.34, 0.68]) {
            const rail = createBeveledBoxGeometry(0.08, 0.1, spanLen + 0.06, 0.015);
            mat4.compose(
              new THREE.Vector3(midX, midY + railY, midZ),
              quat,
              new THREE.Vector3(1, 1, 1)
            );
            rail.applyMatrix4(mat4);
            woodGeos.push(rail);
          }
        } else {
          const wallSpan = createBeveledBoxGeometry(0.3, 0.84, spanLen + 0.08, 0.04);
          mat4.compose(
            new THREE.Vector3(midX, midY + 0.18, midZ),
            quat,
            new THREE.Vector3(1, 1, 1)
          );
          wallSpan.applyMatrix4(mat4);
          stoneGeos.push(wallSpan);
        }
      }
    }
  }

  const fenceColoredGeos: THREE.BufferGeometry[] = [];
  if (woodGeos.length > 0) {
    const merged = mergeStaticGeometries(woodGeos);
    fenceColoredGeos.push(bakeSolidColorToGeometry(merged, colors.timberHex));
    merged.dispose();
  }
  if (stoneGeos.length > 0) {
    const merged = mergeStaticGeometries(stoneGeos);
    fenceColoredGeos.push(bakeSolidColorToGeometry(merged, colors.stoneHex));
    merged.dispose();
  }
  if (fenceColoredGeos.length > 0) {
    const fenceMesh = new THREE.Mesh(
      mergeCozyColoredParts(fenceColoredGeos),
      makeMatteMaterial('#ffffff', 0.89, 0.04, { vertexColors: true })
    );
    fenceMesh.name = 'GeneratedFencesMerged';
    fenceMesh.castShadow = true;
    fenceMesh.receiveShadow = true;
    group.add(fenceMesh);
  }

  return group;
}

export interface GeneratedAnimalsHandle {
  readonly group: THREE.Group;
  readonly instanceCount: number;
  update(dt: number, elapsed: number, reducedMotion: boolean): void;
  applyPalette(theme: DioramaPaletteTheme): void;
}

/**
 * Builds sculpted Low Poly animal herds (cows, sheep, and chickens) grounded at
 * `groundHeightAt(x, z)` with gentle grazing/pecking idle motion.
 */
export function buildGeneratedAnimalsGroup(
  animals: readonly AnimalPlacement[]
): GeneratedAnimalsHandle {
  const group = new THREE.Group();
  group.name = 'GeneratedAnimals';

  const cows = animals.filter((a) => a.species === 'cow');
  const sheep = animals.filter((a) => a.species === 'sheep');
  const chickens = animals.filter((a) => a.species === 'chicken');

  let cowHerd: AnimatedCowHerdHandle | null = null;
  if (cows.length > 0) {
    const cowSpecs: LowPolyCowSpec[] = cows.map((c, idx) => ({
      x: c.x,
      y: c.y,
      z: c.z,
      rotY: c.rotY,
      variant: idx % 2 === 0 ? 'holstein' : 'brown_white',
      pose: idx % 4 === 3 ? 'resting' : 'standing',
      scale: c.scale,
    }));
    cowHerd = buildAnimatedLowPolyCowHerd(cowSpecs);
    group.add(cowHerd.group);
  }

  let sheepWoolInst: THREE.InstancedMesh | null = null;
  let sheepLimbsInst: THREE.InstancedMesh | null = null;
  if (sheep.length > 0) {
    const woolMain = new THREE.IcosahedronGeometry(0.42, 0);
    woolMain.scale(0.95, 0.85, 1.25);
    woolMain.translate(0, 0.56, 0);
    const woolNeck = new THREE.IcosahedronGeometry(0.24, 0);
    woolNeck.translate(0, 0.72, 0.36);
    const woolGeo = mergeStaticGeometries([woolMain, woolNeck]);

    const head = createBeveledBoxGeometry(0.22, 0.24, 0.3, 0.04);
    head.translate(0, 0.72, 0.52);
    const legParts: THREE.BufferGeometry[] = [head];
    for (const lx of [-0.18, 0.18]) {
      for (const lz of [-0.26, 0.26]) {
        const leg = new THREE.CylinderGeometry(0.045, 0.038, 0.42, 6);
        leg.translate(lx, 0.21, lz);
        legParts.push(leg);
      }
    }
    const limbsGeo = mergeStaticGeometries(legParts);

    sheepWoolInst = new THREE.InstancedMesh(
      woolGeo,
      makeMatteMaterial('#f3efe6', 0.9, 0.02),
      sheep.length
    );
    sheepLimbsInst = new THREE.InstancedMesh(
      limbsGeo,
      makeMatteMaterial('#333138', 0.88, 0.03),
      sheep.length
    );
    sheepWoolInst.castShadow = true;
    sheepWoolInst.receiveShadow = true;
    sheepLimbsInst.castShadow = true;
    group.add(sheepWoolInst, sheepLimbsInst);
  }

  let chickenBodyInst: THREE.InstancedMesh | null = null;
  let chickenAccentInst: THREE.InstancedMesh | null = null;
  if (chickens.length > 0) {
    const cBody = new THREE.OctahedronGeometry(0.18, 0);
    cBody.scale(0.85, 0.9, 1.18);
    cBody.translate(0, 0.22, 0);
    const cHead = new THREE.OctahedronGeometry(0.1, 0);
    cHead.translate(0, 0.35, 0.14);
    const cTail = new THREE.ConeGeometry(0.08, 0.18, 4);
    cTail.rotateX(-0.65);
    cTail.translate(0, 0.29, -0.18);
    const bodyGeo = mergeStaticGeometries([cBody, cHead, cTail]);

    const comb = createBeveledBoxGeometry(0.035, 0.07, 0.09, 0.01);
    comb.translate(0, 0.44, 0.14);
    const beak = new THREE.ConeGeometry(0.035, 0.09, 4);
    beak.rotateX(Math.PI * 0.5);
    beak.translate(0, 0.34, 0.24);
    const accentGeo = mergeStaticGeometries([comb, beak]);

    chickenBodyInst = new THREE.InstancedMesh(
      bodyGeo,
      makeMatteMaterial('#f0e5cf', 0.88, 0.02),
      chickens.length
    );
    chickenAccentInst = new THREE.InstancedMesh(
      accentGeo,
      makeMatteMaterial('#d1493b', 0.84, 0.03),
      chickens.length
    );
    chickenBodyInst.castShadow = true;
    group.add(chickenBodyInst, chickenAccentInst);
  }

  const dummy = new THREE.Object3D();
  const updatePoses = (elapsed: number, reducedMotion: boolean) => {
    if (sheepWoolInst && sheepLimbsInst) {
      sheep.forEach((s, idx) => {
        const grazePitch = reducedMotion
          ? 0
          : Math.max(0, Math.sin(elapsed * 1.15 + idx * 1.9)) * 0.18;
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(grazePitch, s.rotY, 0);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        sheepWoolInst!.setMatrixAt(idx, dummy.matrix);
        sheepLimbsInst!.setMatrixAt(idx, dummy.matrix);
      });
      sheepWoolInst.instanceMatrix.needsUpdate = true;
      sheepLimbsInst.instanceMatrix.needsUpdate = true;
    }
    if (chickenBodyInst && chickenAccentInst) {
      chickens.forEach((c, idx) => {
        const peckPitch = reducedMotion
          ? 0
          : Math.max(0, Math.sin(elapsed * 3.8 + idx * 2.4)) * 0.45;
        const hopY = reducedMotion
          ? 0
          : Math.abs(Math.sin(elapsed * 2.1 + idx * 1.5)) * 0.03;
        dummy.position.set(c.x, c.y + hopY, c.z);
        dummy.rotation.set(peckPitch, c.rotY + Math.sin(elapsed * 0.6 + idx) * 0.25, 0);
        dummy.scale.setScalar(c.scale);
        dummy.updateMatrix();
        chickenBodyInst!.setMatrixAt(idx, dummy.matrix);
        chickenAccentInst!.setMatrixAt(idx, dummy.matrix);
      });
      chickenBodyInst.instanceMatrix.needsUpdate = true;
      chickenAccentInst.instanceMatrix.needsUpdate = true;
    }
  };
  updatePoses(0, true);

  return {
    group,
    instanceCount: cows.length + sheep.length + chickens.length,
    update(dt: number, elapsed: number, reducedMotion: boolean): void {
      cowHerd?.update(dt, elapsed, reducedMotion);
      if (!reducedMotion) {
        updatePoses(elapsed, false);
      }
    },
    applyPalette(theme: DioramaPaletteTheme): void {
      cowHerd?.applyPalette(theme);
    },
  };
}

export interface GeneratedRiversHandle {
  readonly waterGroup: THREE.Group;
  readonly bridgesGroup: THREE.Group;
  update(elapsed: number, reducedMotion: boolean): void;
  applyPalette(theme: DioramaPaletteTheme): void;
  updateSolarLighting(
    sunDirection: THREE.Vector3,
    sunColor: THREE.Color,
    skyBottomColor: THREE.Color,
    fogColor: THREE.Color,
    goldenFactor: number
  ): void;
}

/**
 * Builds Cozy Low Poly animated river ribbons with Voronoi caustics, depth clarity &
 * Fresnel reflections (`GeneratedCozyWaterRibbon`, 1 DC), translucent waterfall splash
 * curtains (`GeneratedWaterfallSplash`, 1 DC), shoreline aquatic ecosystem with submerged
 * river pebbles, faceted river stones, cattails & floating lotus lily pads
 * (`GeneratedAquaticEcosystem`, 1 DC), plus arched stone/timber bridges (`bridgesGroup`).
 */
export function buildGeneratedRiversGroup(
  rivers: readonly RiverBranchLayout[],
  bridges: readonly BridgePlacement[],
  colors: BiomeAssetColors,
  theme: DioramaPaletteTheme = DIORAMA_PALETTE_THEMES.adventure,
  biome?: WorldBiomeKind
): GeneratedRiversHandle {
  const waterGroup = new THREE.Group();
  waterGroup.name = 'GeneratedRiversWater';
  const bridgesGroup = new THREE.Group();
  bridgesGroup.name = 'GeneratedRiversBridges';

  const cols = 6;
  const wPos: number[] = [];
  const wDepth: number[] = [];
  const wBank: number[] = [];
  const wFlow: number[] = [];
  const wCasc: number[] = [];
  const wIdx: number[] = [];

  const splashSpecs: CozyWaterfallSplashRibbonSpec[] = [];
  const waterfallMouthGeos: THREE.BufferGeometry[] = [];
  const pebbleSpots: CozyAquaticPlacementPoint[] = [];
  const riverStoneSpots: CozyAquaticPlacementPoint[] = [];
  const cattailSpots: CozyAquaticPlacementPoint[] = [];
  const lilyPadSpots: (CozyAquaticPlacementPoint & { hasLotus?: boolean })[] = [];

  const supportsAquaticFlora = biome !== 'thermo_forge';
  const supportsLilyPads = biome !== 'thermo_forge' && biome !== 'silence_citadel';

  const appendSubdividedRibbon = (
    rows: readonly {
      x: number;
      y: number;
      z: number;
      nx: number;
      nz: number;
      halfW: number;
      flowDist: number;
      cascade: number;
      centerDepth: number;
    }[]
  ) => {
    if (rows.length < 2) return;
    const baseVertex = wPos.length / 3;
    for (let r = 0; r < rows.length; r += 1) {
      const row = rows[r];
      for (let c = 0; c <= cols; c += 1) {
        const u = c / cols;
        const offset = (u * 2 - 1) * row.halfW;
        const bankEdge = 1 - Math.abs(u * 2 - 1);
        const depth = Math.pow(Math.max(0, bankEdge), 0.72) * row.centerDepth;
        wPos.push(row.x + row.nx * offset, row.y, row.z + row.nz * offset);
        wDepth.push(depth);
        wBank.push(bankEdge);
        wFlow.push(row.flowDist, u);
        wCasc.push(row.cascade);
      }
      if (r > 0) {
        const rowA = baseVertex + (r - 1) * (cols + 1);
        const rowB = baseVertex + r * (cols + 1);
        for (let c = 0; c < cols; c += 1) {
          wIdx.push(rowA + c, rowB + c, rowA + c + 1);
          wIdx.push(rowA + c + 1, rowB + c, rowB + c + 1);
        }
      }
    }
  };

  for (let bIdx = 0; bIdx < rivers.length; bIdx += 1) {
    const branch = rivers[bIdx];
    const pts = branch.points;
    if (pts.length < 2) continue;

    const rows: {
      x: number;
      y: number;
      z: number;
      nx: number;
      nz: number;
      halfW: number;
      flowDist: number;
      cascade: number;
      centerDepth: number;
    }[] = [];

    let flowAccum = 0;
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i];
      if (i > 0) {
        const prev = pts[i - 1];
        flowAccum += Math.hypot(a.x - prev.x, a.z - prev.z) * 0.42;
      }
      const anx = -a.tangentZ;
      const anz = a.tangentX;
      const ahw = a.width * 0.54;
      const centerDepth = Math.min(0.84, 0.36 + a.width * 0.11);

      rows.push({
        x: a.x,
        y: a.waterY,
        z: a.z,
        nx: anx,
        nz: anz,
        halfW: ahw,
        flowDist: flowAccum,
        cascade: 0,
        centerDepth,
      });

      if (i > 0 && i < pts.length - 1) {
        const nearBridge = bridges.some(
          (br) => Math.hypot(a.x - br.x, a.z - br.z) < br.spanLength * 0.72
        );
        if (!nearBridge) {
          // Submerged smooth river pebbles visible through clear shallow turquoise edges
          if (i % 2 === 0 && pebbleSpots.length < 28) {
            const lat = (((i + bIdx) % 3) - 1) * ahw * 0.48;
            pebbleSpots.push({
              x: a.x + anx * lat,
              y: a.waterY - 0.24,
              z: a.z + anz * lat,
              scale: 0.78 + ((i + bIdx) % 4) * 0.1,
              rotY: i * 1.37 + bIdx * 0.7,
            });
          }

          // Faceted river boulders along alternating shorelines
          if (i % 2 === 1 && riverStoneSpots.length < 24) {
            const side = i % 4 === 1 ? 1 : -1;
            riverStoneSpots.push({
              x: a.x + anx * side * (ahw + 0.32),
              y: a.waterY - 0.08,
              z: a.z + anz * side * (ahw + 0.32),
              scale: 0.74 + (i % 3) * 0.16,
              rotY: i * 1.15 + bIdx,
            });
          }

          // Lush shoreline reeds & brown-tipped cattails
          if (supportsAquaticFlora && i % 2 === 0 && cattailSpots.length < 24) {
            const side = (i + bIdx) % 4 === 0 ? -1 : 1;
            cattailSpots.push({
              x: a.x + anx * side * (ahw + 0.22),
              y: a.waterY - 0.12,
              z: a.z + anz * side * (ahw + 0.22),
              scale: 0.8 + (i % 3) * 0.12,
              rotY: i * 0.92 + bIdx * 1.3,
            });
          }

          // Floating notched lily pads & pink lotus blossoms in calm bends
          if (
            supportsLilyPads &&
            i % 4 === 2 &&
            i < pts.length - 3 &&
            a.width >= 1.9 &&
            lilyPadSpots.length < 10
          ) {
            const side = (i + bIdx) % 8 === 2 ? 0.38 : -0.38;
            lilyPadSpots.push({
              x: a.x + anx * ahw * side,
              y: a.waterY + 0.015,
              z: a.z + anz * ahw * side,
              scale: 0.84 + (lilyPadSpots.length % 3) * 0.1,
              rotY: i * 1.48 + bIdx,
              hasLotus: lilyPadSpots.length % 2 === 0,
            });
          }
        }
      }
    }

    // Parabolic multi-step cliff waterfall curtain connected seamlessly to the river crest
    if (branch.hasWaterfall && pts.length >= 2) {
      const end = pts[pts.length - 1];
      const enx = -end.tangentZ;
      const enz = end.tangentX;
      const hw = end.width * 0.52;
      const dropSteps = 6;
      const dropDepth = 7.6;

      for (let s = 1; s <= dropSteps; s += 1) {
        const t = s / dropSteps;
        const out = t * 1.05;
        const y = end.waterY - t * t * dropDepth;
        rows.push({
          x: end.x + end.tangentX * out,
          y,
          z: end.z + end.tangentZ * out,
          nx: enx,
          nz: enz,
          halfW: hw * (1 + t * 0.14),
          flowDist: flowAccum + t * 4.2,
          cascade: Math.min(1, 0.32 + t * 0.82),
          centerDepth: 0.42,
        });
      }

      const fallYaw = Math.atan2(end.tangentX, end.tangentZ);
      const spanW = Math.max(2.2, end.width * 1.08);
      waterfallMouthGeos.push(
        buildCozyWaterfallMouthGeometry({
          style: biome === 'breeze_plaza' ? 'stone_sluice_arch' : 'mossy_rock_lip',
          x: end.x - end.tangentX * 0.08,
          waterY: end.waterY,
          z: end.z - end.tangentZ * 0.08,
          flowAngleY: fallYaw,
          spanWidth: spanW,
          seed: 601 + bIdx * 37,
        })
      );
      splashSpecs.push(
        ...buildCozyWaterfallSpraySpecs({
          x: end.x,
          waterY: end.waterY,
          z: end.z,
          flowAngleY: fallYaw,
          spanWidth: spanW,
          plungeDepth: 6.4,
          seed: 1.4 + bIdx * 2.3,
        })
      );
    }

    appendSubdividedRibbon(rows);
  }

  if (waterfallMouthGeos.length > 0) {
    const mouthMat = makeMatteMaterial('#ffffff', 0.9, 0.04, { vertexColors: true });
    applyCozyPainterlySurface(mouthMat, 'cozy_stone', { detailStrength: 0.72 });
    const mouthMesh = new THREE.Mesh(mergeCozyColoredParts(waterfallMouthGeos), mouthMat);
    mouthMesh.name = 'GeneratedWaterfallMouths';
    mouthMesh.castShadow = true;
    mouthMesh.receiveShadow = true;
    waterGroup.add(mouthMesh);
  }

  let waterHandle: CozyWaterMaterialHandle | null = null;
  if (wPos.length > 0) {
    waterHandle = createCozyWaterMaterial({
      theme,
      customWaterHex: colors.waterHex,
      flowSpeed: 1.05,
      reflectionStrength: 0.95,
      plungeFadeEnabled: true,
    });
    const waterGeo = new THREE.BufferGeometry();
    waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
    waterGeo.setAttribute('aWaterDepth', new THREE.Float32BufferAttribute(wDepth, 1));
    waterGeo.setAttribute('aBankEdge', new THREE.Float32BufferAttribute(wBank, 1));
    waterGeo.setAttribute('aFlowUv', new THREE.Float32BufferAttribute(wFlow, 2));
    waterGeo.setAttribute('aCascade', new THREE.Float32BufferAttribute(wCasc, 1));
    waterGeo.setIndex(wIdx);
    waterGeo.computeVertexNormals();
    const waterMesh = new THREE.Mesh(waterGeo, waterHandle.material);
    waterMesh.name = 'GeneratedCozyWaterRibbon';
    waterMesh.renderOrder = 2;
    waterGroup.add(waterMesh);
  }

  let splashHandle: CozyWaterfallSplashHandle | null = null;
  if (splashSpecs.length > 0) {
    splashHandle = createCozyWaterfallSplashMesh(
      splashSpecs,
      theme,
      'GeneratedWaterfallSplash'
    );
    waterGroup.add(splashHandle.mesh);
  }

  let aquaticHandle: CozyAquaticEcosystemHandle | null = null;
  if (
    pebbleSpots.length > 0 ||
    riverStoneSpots.length > 0 ||
    cattailSpots.length > 0 ||
    lilyPadSpots.length > 0
  ) {
    aquaticHandle = createCozyAquaticEcosystemMesh({
      name: 'GeneratedAquaticEcosystem',
      pebbleSpots,
      riverStoneSpots,
      cattailSpots,
      lilyPadSpots,
      seed: 88201,
    });
    waterGroup.add(aquaticHandle.mesh);
  }

  // Arched stone & timber bridges with deep abutments, vertical posts & curbs
  if (bridges.length > 0) {
    const stoneBridgeGeos: THREE.BufferGeometry[] = [];
    const timberBridgeGeos: THREE.BufferGeometry[] = [];

    for (const br of bridges) {
      const cosR = Math.cos(br.rotY);
      const sinR = Math.sin(br.rotY);
      const pushBr = (
        arr: THREE.BufferGeometry[],
        geo: THREE.BufferGeometry,
        lx: number,
        ly: number,
        lz: number,
        rx = 0
      ) => {
        if (rx !== 0) geo.rotateX(rx);
        geo.rotateY(br.rotY);
        const wx = br.x + lx * cosR + lz * sinR;
        const wz = br.z - lx * sinR + lz * cosR;
        geo.translate(wx, br.deckY + ly, wz);
        arr.push(geo);
      };

      const halfSpan = br.spanLength * 0.5;
      for (const sz of [-1, 1]) {
        pushBr(
          stoneBridgeGeos,
          createBeveledBoxGeometry(br.width + 0.45, 1.45, 0.95, 0.05),
          0,
          -0.68,
          sz * (halfSpan - 0.28)
        );
        for (const sx of [-1, 1]) {
          pushBr(
            stoneBridgeGeos,
            createBeveledBoxGeometry(0.4, 1.05, 0.4, 0.04),
            sx * (br.width * 0.52),
            0.38,
            sz * (halfSpan - 0.24)
          );
          pushBr(
            stoneBridgeGeos,
            createBeveledBoxGeometry(0.48, 0.14, 0.48, 0.03),
            sx * (br.width * 0.52),
            0.94,
            sz * (halfSpan - 0.24)
          );
        }
      }

      const planks = 9;
      for (let p = 0; p < planks; p += 1) {
        const u = (p / (planks - 1)) * 2 - 1;
        const archY = (1 - u * u) * 0.26;
        const lz = u * (halfSpan - 0.34);
        pushBr(
          timberBridgeGeos,
          createBeveledBoxGeometry(br.width, 0.14, (br.spanLength / planks) * 0.9, 0.02),
          0,
          archY,
          lz
        );
        if (p === 2 || p === 4 || p === 6) {
          for (const sx of [-1, 1]) {
            pushBr(
              timberBridgeGeos,
              createBeveledBoxGeometry(0.11, 0.68, 0.11, 0.02),
              sx * (br.width * 0.5),
              archY + 0.36,
              lz
            );
          }
        }
      }
      for (const sx of [-1, 1]) {
        pushBr(
          timberBridgeGeos,
          createBeveledBoxGeometry(0.14, 0.16, br.spanLength - 0.28, 0.02),
          sx * (br.width * 0.48),
          0.18,
          0
        );
        pushBr(
          timberBridgeGeos,
          createBeveledBoxGeometry(0.12, 0.12, br.spanLength - 0.28, 0.02),
          sx * (br.width * 0.5),
          0.74,
          0
        );
      }
    }

    const bridgeColoredGeos: THREE.BufferGeometry[] = [];
    if (stoneBridgeGeos.length > 0) {
      const merged = mergeStaticGeometries(stoneBridgeGeos);
      bridgeColoredGeos.push(bakeSolidColorToGeometry(merged, colors.stoneHex));
      merged.dispose();
    }
    if (timberBridgeGeos.length > 0) {
      const merged = mergeStaticGeometries(timberBridgeGeos);
      bridgeColoredGeos.push(bakeSolidColorToGeometry(merged, colors.timberHex));
      merged.dispose();
    }
    if (bridgeColoredGeos.length > 0) {
      const m = new THREE.Mesh(
        mergeCozyColoredParts(bridgeColoredGeos),
        makeMatteMaterial('#ffffff', 0.89, 0.04, { vertexColors: true })
      );
      m.name = 'GeneratedBridgesMerged';
      m.castShadow = true;
      m.receiveShadow = true;
      bridgesGroup.add(m);
    }
  }

  return {
    waterGroup,
    bridgesGroup,
    update(elapsed: number, reducedMotion: boolean): void {
      if (reducedMotion) return;
      waterHandle?.update(elapsed, reducedMotion);
      splashHandle?.update(elapsed, reducedMotion);
      aquaticHandle?.update(elapsed, reducedMotion);
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      waterHandle?.applyPalette(nextTheme, colors.waterHex);
      splashHandle?.applyPalette(nextTheme);
      aquaticHandle?.applyPalette(nextTheme);
    },
    updateSolarLighting(
      sunDirection: THREE.Vector3,
      sunColor: THREE.Color,
      skyBottomColor: THREE.Color,
      fogColor: THREE.Color,
      goldenFactor: number
    ): void {
      waterHandle?.updateSolarLighting(
        sunDirection,
        sunColor,
        skyBottomColor,
        fogColor,
        goldenFactor
      );
      splashHandle?.updateSolarLighting(sunColor, goldenFactor);
    },
  };
}

/**
 * Sculpts a rounded 6/7-sided double-bevel Cozy Low Poly polygonal flagstone with
 * sunlit pillowed crown, chamfered upper rim, and dark earthen skirt (baked vertex colors).
 */
function createCozyPolygonalFlagstone(
  rx: number,
  rz: number,
  height: number,
  sides: number,
  shapeSeed: number,
  baseColor: THREE.Color
): THREE.BufferGeometry {
  let s = (Math.floor(shapeSeed * 997) + 17) >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
  const n = Math.max(5, sides);
  const rawAngles: number[] = [];
  const rawRadii: number[] = [];
  for (let i = 0; i < n; i += 1) {
    rawAngles.push((i / n) * Math.PI * 2 + (rand() - 0.5) * (Math.PI / n) * 0.34);
    rawRadii.push(0.88 + rand() * 0.24);
  }
  const radii = rawRadii.map((r, idx) => {
    const prev = rawRadii[(idx - 1 + n) % n];
    const next = rawRadii[(idx + 1) % n];
    return r * 0.62 + (prev + next) * 0.19;
  });

  const bottomY = -0.035;
  const shoulderY = height * 0.54;
  const rimY = height * 0.92;
  const crownY = height + 0.014;

  const crownCol = baseColor.clone().multiplyScalar(1.04);
  const rimCol = baseColor.clone().multiplyScalar(0.95);
  const bevelCol = baseColor.clone().multiplyScalar(0.84);
  const skirtCol = baseColor.clone().multiplyScalar(0.7);

  const positions: number[] = [];
  const colors: number[] = [];
  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    ca: THREE.Color,
    cb: THREE.Color = ca,
    cc: THREE.Color = ca
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };
  const ringPt = (idx: number, sc: number): [number, number] => [
    Math.cos(rawAngles[idx]) * rx * radii[idx] * sc,
    Math.sin(rawAngles[idx]) * rz * radii[idx] * sc,
  ];

  for (let i = 0; i < n; i += 1) {
    const next = (i + 1) % n;
    const [cx0, cz0] = ringPt(i, 0.62);
    const [cx1, cz1] = ringPt(next, 0.62);
    const [tx0, tz0] = ringPt(i, 0.84);
    const [tx1, tz1] = ringPt(next, 0.84);
    const [mx0, mz0] = ringPt(i, 1.0);
    const [mx1, mz1] = ringPt(next, 1.0);
    const [bx0, bz0] = ringPt(i, 1.04);
    const [bx1, bz1] = ringPt(next, 1.04);

    pushTri(0, crownY, 0, cx1, height, cz1, cx0, height, cz0, crownCol);
    pushTri(
      cx0,
      height,
      cz0,
      cx1,
      height,
      cz1,
      tx1,
      rimY,
      tz1,
      crownCol,
      crownCol,
      rimCol
    );
    pushTri(cx0, height, cz0, tx1, rimY, tz1, tx0, rimY, tz0, crownCol, rimCol, rimCol);
    pushTri(
      tx0,
      rimY,
      tz0,
      tx1,
      rimY,
      tz1,
      mx1,
      shoulderY,
      mz1,
      rimCol,
      rimCol,
      bevelCol
    );
    pushTri(
      tx0,
      rimY,
      tz0,
      mx1,
      shoulderY,
      mz1,
      mx0,
      shoulderY,
      mz0,
      rimCol,
      bevelCol,
      bevelCol
    );
    pushTri(
      mx0,
      shoulderY,
      mz0,
      mx1,
      shoulderY,
      mz1,
      bx1,
      bottomY,
      bz1,
      bevelCol,
      bevelCol,
      skirtCol
    );
    pushTri(
      mx0,
      shoulderY,
      mz0,
      bx1,
      bottomY,
      bz1,
      bx0,
      bottomY,
      bz0,
      bevelCol,
      skirtCol,
      skirtCol
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds Cozy Low Poly 4-tier village & trail paths in a SINGLE merged vertex-colored draw call (+1 DC):
 * - `'curbed'`: Empedrado principal (rounded polygonal flagstones + rounded stone curbstones & corner bollards)
 * - `'cobble'`: Tierra + piedra mixto (organic polygonal flagstones nestled in warm ochre earth)
 * - `'dirt'`: Sendero secundario (loose polygonal stepping stones + rounded river-pebble borders)
 * - `'mossy_cobble'`: Empedrado con musgo (weathered flagstones + 3D velvety green moss cushions in joints)
 */
export function buildGeneratedPathFlagstones(
  paths: readonly PathPolyline[],
  groundHeightAt: (x: number, z: number) => number,
  layout: SolvedGeneratedWorldLayout,
  colors: BiomeAssetColors,
  pathStyle: WorldPathStyle = 'cobble'
): THREE.Mesh | null {
  const stones: THREE.BufferGeometry[] = [];
  const baseStone = new THREE.Color(colors.stoneHex);
  const warmSand = new THREE.Color('#dfd3be');
  const warmTaupe = new THREE.Color('#c8b69c');
  const coolGrey = new THREE.Color('#8e9196');
  const mossTint = new THREE.Color('#7ca34b');
  const mossDeep = new THREE.Color('#5a8034');

  const tonePalette =
    pathStyle === 'mossy_cobble'
      ? [
          baseStone.clone().lerp(warmSand, 0.42).lerp(mossTint, 0.14),
          baseStone.clone().lerp(warmTaupe, 0.34).lerp(mossTint, 0.22),
          baseStone.clone().lerp(coolGrey, 0.25).lerp(mossTint, 0.18),
          baseStone.clone().lerp(warmSand, 0.26),
        ]
      : [
          baseStone.clone().lerp(warmSand, 0.52),
          baseStone.clone().lerp(warmTaupe, 0.44),
          baseStone.clone().lerp(warmSand, 0.24),
          baseStone.clone().lerp(coolGrey, 0.22),
        ];
  const curbTone = baseStone.clone().lerp(warmSand, 0.36);

  const upAxis = new THREE.Vector3(0, 1, 0);
  const slopeNormal = new THREE.Vector3();
  const tiltQuat = new THREE.Quaternion();
  const yawQuat = new THREE.Quaternion();
  const combinedQuat = new THREE.Quaternion();
  const placeMat = new THREE.Matrix4();
  const posVec = new THREE.Vector3();
  const scaleVec = new THREE.Vector3(1, 1, 1);

  const placePrecoloredOnSlope = (
    geo: THREE.BufferGeometry,
    px: number,
    pz: number,
    yOffset: number,
    yaw: number
  ) => {
    const py = groundHeightAt(px, pz);
    const eps = 0.42;
    const dhx = (groundHeightAt(px + eps, pz) - groundHeightAt(px - eps, pz)) / (2 * eps);
    const dhz = (groundHeightAt(px, pz + eps) - groundHeightAt(px, pz - eps)) / (2 * eps);
    slopeNormal.set(-dhx, 1, -dhz).normalize();
    tiltQuat.setFromUnitVectors(upAxis, slopeNormal);
    yawQuat.setFromAxisAngle(upAxis, yaw);
    combinedQuat.copy(tiltQuat).multiply(yawQuat);
    posVec.set(px, py + yOffset, pz);
    placeMat.compose(posVec, combinedQuat, scaleVec);
    geo.applyMatrix4(placeMat);
    stones.push(geo);
  };

  const placeSolidOnSlope = (
    geo: THREE.BufferGeometry,
    px: number,
    pz: number,
    yOffset: number,
    yaw: number,
    color: THREE.Color
  ) => {
    placePrecoloredOnSlope(paintGeometrySolidColor(geo, color), px, pz, yOffset, yaw);
  };

  // Central Cozy plaza polygonal cobblestone ring apron (unless dirt-only)
  if (pathStyle !== 'dirt') {
    const ringCount = 20;
    const ringRadius = 3.18;
    for (let r = 0; r < ringCount; r += 1) {
      const a = (r / ringCount) * Math.PI * 2;
      const radJit = ringRadius + ((r % 3) - 1) * 0.14;
      const px = Math.cos(a) * radJit;
      const pz = Math.sin(a) * radJit;
      const slab = createCozyPolygonalFlagstone(
        0.44,
        0.34,
        0.056,
        r % 2 === 0 ? 7 : 6,
        100 + r,
        tonePalette[r % 4]
      );
      placePrecoloredOnSlope(slab, px, pz, 0.012, -a + Math.PI * 0.5 + (r % 3) * 0.18);

      if (pathStyle === 'mossy_cobble' && r % 2 === 0) {
        const ma = a + Math.PI / ringCount;
        const mossPuff = new THREE.IcosahedronGeometry(0.16, 0);
        mossPuff.scale(1.15, 0.34, 0.92);
        placeSolidOnSlope(
          mossPuff,
          Math.cos(ma) * ringRadius,
          Math.sin(ma) * ringRadius,
          0.01,
          -ma,
          r % 4 === 0 ? mossTint : mossDeep
        );
      }
    }
  }

  let stoneIdx = 0;
  for (const path of paths) {
    for (let i = 0; i < path.points.length - 1; i += 1) {
      const a = path.points[i];
      const b = path.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const spacing =
        pathStyle === 'curbed'
          ? 0.88
          : pathStyle === 'mossy_cobble'
            ? 0.96
            : pathStyle === 'cobble'
              ? 1.08
              : 1.95;
      const steps = Math.max(2, Math.floor(len / spacing));
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const nx = Math.cos(yaw);
      const nz = -Math.sin(yaw);

      for (let s = 1; s < steps; s += 1) {
        const t = s / steps;
        const bx = a.x + (b.x - a.x) * t;
        const bz = a.z + (b.z - a.z) * t;
        const nearBridge = layout.bridges.some(
          (br) => Math.hypot(bx - br.x, bz - br.z) < br.spanLength * 0.72
        );
        if (nearBridge) continue;

        if (pathStyle === 'curbed') {
          // 1. Empedrado principal: dense interlocking 6/7-sided rounded flagstones + rounded stone curbs
          const offsets = s % 2 === 0 ? [-0.54, 0.0, 0.54] : [-0.32, 0.32];
          for (const frac of offsets) {
            const lat = frac * path.halfWidth * 0.82;
            const alongJit = (((stoneIdx * 7) % 5) - 2) * 0.045;
            const px = bx + nx * lat + Math.sin(yaw) * alongJit;
            const pz = bz + nz * lat + Math.cos(yaw) * alongJit;
            const rx =
              Math.min(0.36, path.halfWidth * 0.25) * (0.92 + (stoneIdx % 3) * 0.08);
            const rz = rx * (0.86 + ((stoneIdx + 1) % 3) * 0.09);
            const slab = createCozyPolygonalFlagstone(
              rx,
              rz,
              0.055,
              stoneIdx % 2 === 0 ? 7 : 6,
              300 + stoneIdx,
              tonePalette[stoneIdx % 4]
            );
            placePrecoloredOnSlope(
              slab,
              px,
              pz,
              0.012,
              yaw + ((stoneIdx * 1.37) % (Math.PI * 2))
            );
            stoneIdx += 1;
          }
          // Rounded double-bevel stone curbstones (bordillos) framing the avenue
          for (const side of [-1, 1]) {
            const cx = bx + nx * (path.halfWidth * 0.98) * side;
            const cz = bz + nz * (path.halfWidth * 0.98) * side;
            const curb = createCozyPolygonalFlagstone(
              0.15,
              0.41,
              0.095,
              6,
              700 + s * 3 + (side > 0 ? 1 : 0),
              curbTone
            );
            placePrecoloredOnSlope(curb, cx, cz, 0.016, yaw);
            if (s % 6 === 3) {
              const bollard = new THREE.CylinderGeometry(0.1, 0.13, 0.38, 7);
              placeSolidOnSlope(
                bollard,
                cx + nx * side * 0.13,
                cz + nz * side * 0.13,
                0.16,
                yaw,
                tonePalette[3]
              );
            }
          }
        } else if (pathStyle === 'cobble') {
          // 2. Tierra + piedra (mixto): rounded polygonal flagstones balanced ~55/45 with warm ochre earth
          const offsets = s % 2 === 0 ? [-0.42, 0.32] : [-0.08, 0.48];
          for (const frac of offsets) {
            const lat = frac * path.halfWidth * 0.78;
            const alongJit = (((stoneIdx * 5) % 5) - 2) * 0.06;
            const px = bx + nx * lat + Math.sin(yaw) * alongJit;
            const pz = bz + nz * lat + Math.cos(yaw) * alongJit;
            const rx = 0.28 + (stoneIdx % 3) * 0.055;
            const rz = 0.25 + ((stoneIdx + 1) % 3) * 0.05;
            const slab = createCozyPolygonalFlagstone(
              rx,
              rz,
              0.052,
              stoneIdx % 2 === 0 ? 7 : 6,
              500 + stoneIdx,
              tonePalette[stoneIdx % 4]
            );
            placePrecoloredOnSlope(
              slab,
              px,
              pz,
              0.011,
              yaw + ((stoneIdx * 1.61) % (Math.PI * 2))
            );
            stoneIdx += 1;
          }
          // Small chinking cobble on alternating steps
          if (s % 2 === 1) {
            const cobbleLat = (s % 4 === 1 ? -0.56 : 0.14) * path.halfWidth * 0.76;
            const cobble = createCozyPolygonalFlagstone(
              0.14,
              0.13,
              0.042,
              6,
              900 + stoneIdx,
              tonePalette[(stoneIdx + 2) % 4]
            );
            placePrecoloredOnSlope(
              cobble,
              bx + nx * cobbleLat,
              bz + nz * cobbleLat,
              0.01,
              yaw + stoneIdx * 0.9
            );
            stoneIdx += 1;
          }
        } else if (pathStyle === 'mossy_cobble') {
          // 4. Empedrado con musgo: weathered polygonal flagstones + 3D low-poly velvety moss cushions
          const offsets = s % 2 === 0 ? [-0.44, 0.28] : [-0.14, 0.46];
          for (const frac of offsets) {
            const lat = frac * path.halfWidth * 0.8;
            const px = bx + nx * lat;
            const pz = bz + nz * lat;
            const rx = 0.29 + (stoneIdx % 3) * 0.05;
            const rz = 0.26 + ((stoneIdx + 2) % 3) * 0.045;
            const slab = createCozyPolygonalFlagstone(
              rx,
              rz,
              0.052,
              stoneIdx % 2 === 0 ? 7 : 6,
              1100 + stoneIdx,
              tonePalette[stoneIdx % 4]
            );
            placePrecoloredOnSlope(
              slab,
              px,
              pz,
              0.011,
              yaw + ((stoneIdx * 1.49) % (Math.PI * 2))
            );
            stoneIdx += 1;
          }
          // Velvety 3D moss tufts nestled in mortar joints and along damp path shoulders
          const mossOffsets = s % 2 === 0 ? [-0.08, 0.68] : [-0.66, 0.16];
          for (let m = 0; m < mossOffsets.length; m += 1) {
            const mLat = mossOffsets[m] * path.halfWidth * 0.84;
            const mossGeo = new THREE.IcosahedronGeometry(0.15 + (m % 2) * 0.04, 0);
            mossGeo.scale(1.22, 0.32, 0.96);
            placeSolidOnSlope(
              mossGeo,
              bx + nx * mLat,
              bz + nz * mLat,
              0.008,
              yaw + (s + m) * 0.75,
              (s + m) % 2 === 0 ? mossTint : mossDeep
            );
          }
        } else {
          // 3. Sendero secundario ('dirt'): warm ochre dirt trail with scattered polygonal stepping stones & pebbles
          const lat = (s % 2 === 0 ? 0.22 : -0.22) * path.halfWidth;
          const px = bx + nx * lat;
          const pz = bz + nz * lat;
          const stepStone = createCozyPolygonalFlagstone(
            0.25,
            0.21,
            0.045,
            6,
            1400 + s,
            tonePalette[s % 4]
          );
          placePrecoloredOnSlope(stepStone, px, pz, 0.01, yaw + s * 0.85);
          for (const side of [-1, 1]) {
            if ((s + (side > 0 ? 1 : 0)) % 2 !== 0) continue;
            const cx = bx + nx * (path.halfWidth * 0.84) * side;
            const cz = bz + nz * (path.halfWidth * 0.84) * side;
            const pebble = new THREE.DodecahedronGeometry(0.11, 0);
            pebble.scale(1.2, 0.52, 0.96);
            placeSolidOnSlope(pebble, cx, cz, 0.012, yaw + side * 0.35, tonePalette[2]);
          }
        }
      }
    }
  }

  if (stones.length === 0) return null;
  const mesh = new THREE.Mesh(
    mergeColoredGeometries(stones),
    makeMatteMaterial('#ffffff', 0.9, 0.03, { vertexColors: true })
  );
  mesh.name = `GeneratedCozyPathFlagstones_${pathStyle}`;
  mesh.receiveShadow = true;
  // Flat ground flagstones hug the terrain: receiving shadows preserves 100% grounding while saving ~7.6k shadow tris.
  mesh.castShadow = false;
  return mesh;
}

export interface GeneratedVegetationHandle {
  readonly group: THREE.Group;
  applyQuality(quality: RenderQualityPreset): void;
  getInstanceCount(): number;
}

/**
 * Builds sculpted multi-species Latin American trees & stratified mossy boulder clusters:
 * - Broadleaf / Roble de Sabana & Guayacán: flared root buttresses, 3 forked branches,
 *   asymmetric 4-lobe sculpted canopy + tropical blossom tufts + per-instance setColorAt
 * - Mountain Pine / Ciprés: flared bark trunk + 4 rotated scalloped whorls + setColorAt
 * - Palma Real / Cocotero: curved ringed trunk + coconut cluster + arched palm fronds
 * - Monumental Ceiba, bougainvillea shrubs & mossy fallen logs
 * - Stratified 3-piece mossy rock clusters with per-vertex shading & setColorAt
 */
export function buildGeneratedVegetationGroup(
  trees: readonly TreePlacement[],
  rocks: readonly RockPlacement[],
  biome: WorldBiomeKind,
  colors: BiomeAssetColors,
  quality: RenderQualityPreset
): GeneratedVegetationHandle {
  const group = new THREE.Group();
  group.name = 'GeneratedVegetationAndRocks';

  const broadleafList = trees.filter((t) => t.kind === 'broadleaf');
  const secondaryList = trees.filter((t) => t.kind === 'conifer_or_palm');
  const landmarkList = trees.filter((t) => t.kind === 'landmark');
  const bushList = trees.filter((t) => t.kind === 'bush');
  const logList = trees.filter((t) => t.kind === 'fallen_log');

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  const whiteCol = new THREE.Color('#ffffff');
  const baseFoliage = new THREE.Color(colors.foliagePrimaryHex);
  const altFoliage = new THREE.Color(colors.foliageSecondaryHex);
  // Village (`breeze_plaza`) and garden (`fractal_garden`) islands use pure Cozy alpine pines (0 coconut palms)
  const isWarmPalmBiome = biome === 'synaptic_isle';

  // 1. Sculpted 5 Broadleaf Species from the Cozy Nature Catalog (Frondoso, Otoñal, Florido, Florido Crema, Frutal)
  // All share one flared-root grooved trunk InstancedMesh; canopies carry pure sunlit-to-shadow vertex colors.
  const trunkGeo = buildCozyBroadleafTrunkGeometry(1101);
  const frondosoGeo = buildCozyBroadleafCanopyGeometry('frondoso', 1111);
  frondosoGeo.translate(0, 2.48, 0);

  const frondosoList: TreePlacement[] = [];
  const otonalList: TreePlacement[] = [];
  const floridoList: TreePlacement[] = [];
  const floridoCremaList: TreePlacement[] = [];
  const frutalList: TreePlacement[] = [];
  broadleafList.forEach((t, idx) => {
    const slot = idx % 7;
    if (slot === 1) otonalList.push(t);
    else if (slot === 2) floridoList.push(t);
    else if (slot === 4) floridoCremaList.push(t);
    else if (slot === 6) frutalList.push(t);
    else frondosoList.push(t);
  });

  const trunkTint = whiteCol.clone().lerp(new THREE.Color(colors.trunkHex), 0.18);
  const broadleafTrunks = new THREE.InstancedMesh(
    trunkGeo,
    makeMatteMaterial(`#${trunkTint.getHexString()}`, 0.91, 0.03, { vertexColors: true }),
    Math.max(1, broadleafList.length)
  );
  broadleafTrunks.name = 'GeneratedCozyBroadleafTrunks';

  const sharedCanopyMat = makeMatteMaterial('#ffffff', 0.87, 0.03, {
    vertexColors: true,
  });
  const broadleafCrowns = new THREE.InstancedMesh(
    frondosoGeo,
    sharedCanopyMat,
    Math.max(1, frondosoList.length)
  );
  broadleafCrowns.name = 'GeneratedCozyFrondosoCrowns';
  let otonalCrowns: THREE.InstancedMesh | null = null;
  if (otonalList.length > 0) {
    const otonalGeo = buildCozyBroadleafCanopyGeometry('otonal', 1117);
    otonalGeo.translate(0, 2.48, 0);
    otonalCrowns = new THREE.InstancedMesh(otonalGeo, sharedCanopyMat, otonalList.length);
    otonalCrowns.name = 'GeneratedCozyOtonalCrowns';
  }
  let floridoCrowns: THREE.InstancedMesh | null = null;
  if (floridoList.length > 0) {
    const floridoGeo = buildCozyBroadleafCanopyGeometry('florido', 1123);
    floridoGeo.translate(0, 2.48, 0);
    floridoCrowns = new THREE.InstancedMesh(
      floridoGeo,
      sharedCanopyMat,
      floridoList.length
    );
    floridoCrowns.name = 'GeneratedCozyFloridoCrowns';
  }
  let floridoCremaCrowns: THREE.InstancedMesh | null = null;
  if (floridoCremaList.length > 0) {
    const floridoCremaGeo = buildCozyBroadleafCanopyGeometry('florido_crema', 1126);
    floridoCremaGeo.translate(0, 2.48, 0);
    floridoCremaCrowns = new THREE.InstancedMesh(
      floridoCremaGeo,
      sharedCanopyMat,
      floridoCremaList.length
    );
    floridoCremaCrowns.name = 'GeneratedCozyFloridoCremaCrowns';
  }
  let frutalCrowns: THREE.InstancedMesh | null = null;
  if (frutalList.length > 0) {
    const frutalGeo = buildCozyBroadleafCanopyGeometry('frutal', 1129);
    frutalGeo.translate(0, 2.48, 0);
    frutalCrowns = new THREE.InstancedMesh(frutalGeo, sharedCanopyMat, frutalList.length);
    frutalCrowns.name = 'GeneratedCozyFrutalCrowns';
  }

  let trunkCursor = 0;
  const populateCanopySpecies = (
    list: readonly TreePlacement[],
    mesh: THREE.InstancedMesh | null,
    useBiomeLuminousTint: boolean
  ) => {
    if (!mesh) return;
    list.forEach((t, idx) => {
      dummy.position.set(t.x, t.y - 0.06, t.z);
      dummy.rotation.set(((idx % 5) - 2) * 0.02, t.rotY, (((idx + 2) % 5) - 2) * 0.02);
      dummy.scale.set(
        t.scale * (0.94 + (idx % 3) * 0.05),
        t.scale * (0.95 + ((idx + 1) % 3) * 0.05),
        t.scale * (0.94 + ((idx + 2) % 3) * 0.05)
      );
      dummy.updateMatrix();
      broadleafTrunks.setMatrixAt(trunkCursor, dummy.matrix);
      trunkCursor += 1;
      mesh.setMatrixAt(idx, dummy.matrix);

      if (useBiomeLuminousTint) {
        const mix = (idx % 4) / 3;
        tintColor.copy(baseFoliage).lerp(altFoliage, mix);
        // Keep vertex-colored canopies luminous by blending lightly from white
        tintColor.lerp(whiteCol, 0.78);
        mesh.setColorAt(idx, tintColor);
      }
    });
    mesh.count = list.length;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  populateCanopySpecies(frondosoList, broadleafCrowns, true);
  populateCanopySpecies(otonalList, otonalCrowns, false);
  populateCanopySpecies(floridoList, floridoCrowns, false);
  populateCanopySpecies(floridoCremaList, floridoCremaCrowns, false);
  populateCanopySpecies(frutalList, frutalCrowns, false);

  broadleafTrunks.count = trunkCursor;
  broadleafTrunks.castShadow = true;
  broadleafTrunks.receiveShadow = true;
  broadleafTrunks.instanceMatrix.needsUpdate = true;
  if (broadleafList.length > 0) {
    group.add(broadleafTrunks, broadleafCrowns);
    if (otonalCrowns) group.add(otonalCrowns);
    if (floridoCrowns) group.add(floridoCrowns);
    if (floridoCremaCrowns) group.add(floridoCremaCrowns);
    if (frutalCrowns) group.add(frutalCrowns);
  }

  // 2. Sculpted 5-tier drooping Pino conifers (+ arched Royal Palms only in synaptic_isle)
  let secondaryCount = secondaryList.length;
  let pineTrunks: THREE.InstancedMesh | null = null;
  let pineCones: THREE.InstancedMesh | null = null;
  if (secondaryList.length > 0) {
    const palmTargets = isWarmPalmBiome
      ? secondaryList.filter((_, idx) => idx % 3 !== 0)
      : [];
    const pineTargets = isWarmPalmBiome
      ? secondaryList.filter((_, idx) => idx % 3 === 0)
      : secondaryList;

    if (palmTargets.length > 0) {
      const palmTrunks: THREE.BufferGeometry[] = [];
      const palmFronds: THREE.BufferGeometry[] = [];
      const coconutGeos: THREE.BufferGeometry[] = [];
      for (const p of palmTargets) {
        appendLowPolyPalmTree(
          palmTrunks,
          palmFronds,
          p.x,
          p.y - 0.14,
          p.z,
          p.scale,
          p.rotY
        );
        for (let c = 0; c < 3; c += 1) {
          const ca = p.rotY + (c * Math.PI * 2) / 3;
          const nut = new THREE.IcosahedronGeometry(0.13 * p.scale, 0);
          nut.translate(
            p.x + Math.cos(ca) * 0.22 * p.scale + Math.sin(p.rotY) * 0.55 * p.scale,
            p.y + 3.65 * p.scale,
            p.z + Math.sin(ca) * 0.22 * p.scale + Math.cos(p.rotY) * 0.55 * p.scale
          );
          coconutGeos.push(nut);
        }
      }
      if (palmTrunks.length > 0) {
        const m = new THREE.Mesh(
          mergeStaticGeometries([...palmTrunks, ...coconutGeos]),
          makeMatteMaterial(colors.trunkHex, 0.9, 0.03)
        );
        m.name = 'GeneratedPalmTrunks';
        m.castShadow = true;
        group.add(m);
      }
      if (palmFronds.length > 0) {
        const m = new THREE.Mesh(
          mergeStaticGeometries(palmFronds),
          makeMatteMaterial(colors.foliageSecondaryHex, 0.86, 0.03)
        );
        m.name = 'GeneratedPalmFronds';
        m.castShadow = true;
        group.add(m);
      }
    }

    if (pineTargets.length > 0) {
      const pTrunkGeo = buildCozyPineTrunkGeometry();
      const pConeGeo = buildCozyPineCanopyGeometry();
      pConeGeo.translate(0, 0.92, 0);

      const sharedWoodRockMat = makeMatteMaterial('#ffffff', 0.9, 0.035, {
        vertexColors: true,
      });
      pineTrunks = new THREE.InstancedMesh(
        pTrunkGeo,
        sharedWoodRockMat,
        pineTargets.length
      );
      pineTrunks.name = 'GeneratedCozyPineTrunks';
      pineCones = new THREE.InstancedMesh(pConeGeo, sharedCanopyMat, pineTargets.length);
      pineCones.name = 'GeneratedCozyPineCanopies';
      pineTargets.forEach((t, idx) => {
        dummy.position.set(t.x, t.y - 0.06, t.z);
        dummy.rotation.set(((idx % 3) - 1) * 0.02, t.rotY, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        pineTrunks!.setMatrixAt(idx, dummy.matrix);
        pineCones!.setMatrixAt(idx, dummy.matrix);

        tintColor.copy(altFoliage).lerp(whiteCol, 0.82);
        pineCones!.setColorAt(idx, tintColor);
      });
      pineTrunks.castShadow = true;
      pineCones.castShadow = true;
      pineCones.receiveShadow = true;
      if (pineCones.instanceColor) pineCones.instanceColor.needsUpdate = true;
      group.add(pineTrunks, pineCones);
    }
  }

  // 3. Giant Monumental Ceiba / Guanacaste, Sculpted Wood Catalog & Flowering Bougainvillea Bushes
  const extraTrunkGeos: THREE.BufferGeometry[] = [];
  const extraFoliageGeos: THREE.BufferGeometry[] = [];
  const bushFlowerGeos: THREE.BufferGeometry[] = [];
  const cozyWoodGeos: THREE.BufferGeometry[] = [];

  for (const lm of landmarkList) {
    const mainT = new THREE.CylinderGeometry(0.46, 0.96, 4.4, 8);
    mainT.translate(lm.x, lm.y + 1.9, lm.z);
    extraTrunkGeos.push(mainT);
    // 5 flared tabular buttress roots
    for (let b = 0; b < 5; b += 1) {
      const a = lm.rotY + (b * Math.PI * 2) / 5;
      const rootFin = createBeveledBoxGeometry(0.28, 1.55, 1.32, 0.05);
      rootFin.rotateY(a);
      rootFin.translate(
        lm.x + Math.cos(a) * 0.78,
        lm.y + 0.45,
        lm.z + Math.sin(a) * 0.78
      );
      extraTrunkGeos.push(rootFin);
    }
    // 3 heavy forked upper boughs
    for (let b = 0; b < 3; b += 1) {
      const a = lm.rotY + (b * Math.PI * 2) / 3 + 0.4;
      const bough = new THREE.CylinderGeometry(0.18, 0.34, 2.3, 6);
      bough.rotateZ(0.68);
      bough.rotateY(a);
      bough.translate(lm.x + Math.cos(a) * 0.95, lm.y + 3.65, lm.z + Math.sin(a) * 0.95);
      extraTrunkGeos.push(bough);
    }
    // Sprawling 6-lobe Guanacaste / Ceiba umbrella canopy
    for (const [ox, oy, oz, r] of [
      [0, 4.75, 0, 2.35],
      [-1.55, 4.25, 0.92, 1.65],
      [1.62, 4.35, -0.78, 1.7],
      [0.45, 4.45, 1.55, 1.48],
      [-0.78, 4.5, -1.45, 1.52],
      [0.18, 5.45, -0.15, 1.38],
    ] as const) {
      const canopy = new THREE.IcosahedronGeometry(r, 0);
      canopy.scale(1.22, 0.58, 1.18);
      canopy.translate(lm.x + ox, lm.y + oy, lm.z + oz);
      extraFoliageGeos.push(canopy);
    }
  }

  const woodCycle: readonly CozyWoodArchetype[] = [
    'hollow_log',
    'mossy_log',
    'log_pile',
    'detailed_stump',
    'simple_log',
    'stump',
  ];
  logList.forEach((lg, idx) => {
    const kind = woodCycle[idx % woodCycle.length];
    const woodGeo = buildCozyWoodArchetype(kind, 1401 + idx * 29);
    const sc = lg.scale * (kind === 'log_pile' ? 0.92 : 0.98);
    woodGeo.scale(sc, sc, sc);
    woodGeo.rotateY(lg.rotY);
    woodGeo.translate(lg.x, lg.y - 0.02, lg.z);
    cozyWoodGeos.push(woodGeo);
  });

  bushList.forEach((b, idx) => {
    const mainB = new THREE.IcosahedronGeometry(0.56 * b.scale, 0);
    mainB.scale(1.2, 0.78, 1.12);
    mainB.translate(b.x, b.y + 0.24, b.z);
    extraFoliageGeos.push(mainB);
    const sideB = new THREE.IcosahedronGeometry(0.38 * b.scale, 0);
    sideB.scale(1.1, 0.72, 1.05);
    sideB.translate(
      b.x + Math.cos(b.rotY) * 0.38 * b.scale,
      b.y + 0.18,
      b.z + Math.sin(b.rotY) * 0.38 * b.scale
    );
    extraFoliageGeos.push(sideB);

    if (idx % 2 === 0) {
      const flower = new THREE.IcosahedronGeometry(0.18 * b.scale, 0);
      flower.translate(
        b.x - Math.sin(b.rotY) * 0.2 * b.scale,
        b.y + 0.52 * b.scale,
        b.z + Math.cos(b.rotY) * 0.2 * b.scale
      );
      bushFlowerGeos.push(flower);
    }
  });

  const sharedPropRockMat = makeMatteMaterial('#ffffff', 0.9, 0.04, {
    vertexColors: true,
  });

  if (cozyWoodGeos.length > 0) {
    const woodMesh = new THREE.Mesh(
      mergeCozyColoredParts(cozyWoodGeos),
      sharedPropRockMat
    );
    woodMesh.name = 'GeneratedCozyWoodProps';
    woodMesh.castShadow = true;
    woodMesh.receiveShadow = true;
    group.add(woodMesh);
  }

  // Merge landmark trunks, canopies, shrubs & bougainvillea flowers into 1 vertex-colored draw call (-2 DC)
  const extraVegColoredGeos: THREE.BufferGeometry[] = [];
  if (extraTrunkGeos.length > 0) {
    const merged = mergeStaticGeometries(extraTrunkGeos);
    extraVegColoredGeos.push(bakeSolidColorToGeometry(merged, colors.trunkHex));
    merged.dispose();
  }
  if (extraFoliageGeos.length > 0) {
    const merged = mergeStaticGeometries(extraFoliageGeos);
    extraVegColoredGeos.push(bakeSolidColorToGeometry(merged, colors.foliagePrimaryHex));
    merged.dispose();
  }
  if (bushFlowerGeos.length > 0) {
    const merged = mergeStaticGeometries(bushFlowerGeos);
    extraVegColoredGeos.push(bakeSolidColorToGeometry(merged, '#d84f78'));
    merged.dispose();
  }
  if (extraVegColoredGeos.length > 0) {
    const extraVegMesh = new THREE.Mesh(
      mergeCozyColoredParts(extraVegColoredGeos),
      sharedCanopyMat
    );
    extraVegMesh.name = 'GeneratedExtraVegetation';
    extraVegMesh.castShadow = true;
    extraVegMesh.receiveShadow = true;
    group.add(extraVegMesh);
  }

  // 4. Sculpted Cozy Rock Catalog (instanced mossy boulders + baked special compositions:
  // cracked boulders, stacked cairns, mossy rock mounds, lavender/flower clusters & runic monolith)
  const specialRockIndices = new Set<number>();
  const specialRockGeos: THREE.BufferGeometry[] = [];
  const maxSpecials = Math.min(6, rocks.length);
  for (let s = 0; s < maxSpecials; s += 1) {
    const idx = Math.floor((s * rocks.length) / maxSpecials);
    if (specialRockIndices.has(idx)) continue;
    specialRockIndices.add(idx);
    const r = rocks[idx];
    let geo: THREE.BufferGeometry;
    if (s === 0) geo = buildCozyRockComposition('runic_monolith', 1501 + idx);
    else if (s === 1) geo = buildCozyRockArchetype('stacked', 1511 + idx);
    else if (s === 2) geo = buildCozyRockComposition('mossy_rock_mound', 1521 + idx);
    else if (s === 3) geo = buildCozyRockArchetype('cracked', 1531 + idx);
    else if (s === 4) geo = buildCozyRockComposition('rock_lavender_cluster', 1541 + idx);
    else geo = buildCozyRockComposition('rock_flower_cluster', 1551 + idx);
    const sc = Math.max(0.72, Math.min(1.15, r.scale * 0.92));
    geo.scale(sc, sc, sc);
    geo.rotateY(r.rotY);
    geo.translate(r.x, r.y - 0.03 * sc, r.z);
    specialRockGeos.push(geo);
  }
  if (specialRockGeos.length > 0) {
    const specialMesh = new THREE.Mesh(
      mergeCozyColoredParts(specialRockGeos),
      sharedPropRockMat
    );
    specialMesh.name = 'GeneratedCozySpecialRocks';
    specialMesh.castShadow = true;
    specialMesh.receiveShadow = true;
    group.add(specialMesh);
  }

  const instancedRocks = rocks.filter((_, idx) => !specialRockIndices.has(idx));
  const rockClusterGeo = buildCozyRockArchetype('mossy', 1151);

  const rockInst = new THREE.InstancedMesh(
    rockClusterGeo,
    sharedPropRockMat,
    Math.max(1, instancedRocks.length)
  );
  rockInst.name = 'GeneratedCozyRocks';
  const baseRockTint = whiteCol.clone().lerp(new THREE.Color(colors.rockHex), 0.22);
  const warmRockTint = baseRockTint.clone().offsetHSL(0.02, 0.02, 0.03);
  instancedRocks.forEach((r, idx) => {
    dummy.position.set(r.x, r.y - r.scale * 0.04, r.z);
    dummy.rotation.set(r.rotX * 0.25, r.rotY, r.rotZ * 0.25);
    dummy.scale.set(
      r.scale * (0.94 + (idx % 3) * 0.08),
      r.scale * (0.86 + ((idx + 1) % 3) * 0.1),
      r.scale * (0.92 + ((idx + 2) % 3) * 0.08)
    );
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
    tintColor.copy(baseRockTint).lerp(warmRockTint, (idx % 4) / 3);
    rockInst.setColorAt(idx, tintColor);
  });
  rockInst.count = instancedRocks.length;
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  if (instancedRocks.length > 0) {
    group.add(rockInst);
  }

  const pineTotal = pineTrunks ? pineTrunks.count : 0;
  const applyQuality = (q: RenderQualityPreset) => {
    const ratio = q === 'low' ? 0.5 : q === 'medium' ? 0.8 : 1.0;
    broadleafCrowns.count = Math.ceil(frondosoList.length * ratio);
    if (otonalCrowns) otonalCrowns.count = Math.ceil(otonalList.length * ratio);
    if (floridoCrowns) floridoCrowns.count = Math.ceil(floridoList.length * ratio);
    if (floridoCremaCrowns)
      floridoCremaCrowns.count = Math.ceil(floridoCremaList.length * ratio);
    if (frutalCrowns) frutalCrowns.count = Math.ceil(frutalList.length * ratio);
    broadleafTrunks.count = Math.ceil(broadleafList.length * ratio);
    if (pineTrunks && pineCones) {
      pineTrunks.count = Math.ceil(pineTotal * ratio);
      pineCones.count = pineTrunks.count;
      secondaryCount = pineTrunks.count + (secondaryList.length - pineTotal);
    }
    rockInst.count = Math.ceil(instancedRocks.length * ratio);
  };
  applyQuality(quality);

  return {
    group,
    applyQuality,
    getInstanceCount(): number {
      return (
        broadleafTrunks.count +
        broadleafCrowns.count +
        (otonalCrowns ? otonalCrowns.count : 0) +
        (floridoCrowns ? floridoCrowns.count : 0) +
        (floridoCremaCrowns ? floridoCremaCrowns.count : 0) +
        (frutalCrowns ? frutalCrowns.count : 0) +
        secondaryCount +
        landmarkList.length +
        bushList.length +
        logList.length +
        specialRockGeos.length +
        rockInst.count
      );
    },
  };
}
