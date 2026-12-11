import * as THREE from 'three';
import type { RenderQualityPreset } from '../../core/engineBenchmark';
import { mergeStaticGeometries, type DioramaPaletteTheme } from '../dioramaProps';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

function addBoxPart(
  bucket: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0
): void {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (rotX !== 0) geo.rotateX(rotX);
  if (rotY !== 0) geo.rotateY(rotY);
  if (rotZ !== 0) geo.rotateZ(rotZ);
  geo.translate(x, y, z);
  bucket.push(geo);
}

function addCylinderPart(
  bucket: THREE.BufferGeometry[],
  rTop: number,
  rBot: number,
  h: number,
  radialSegments: number,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  rotZ = 0
): void {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, radialSegments);
  if (rotX !== 0) geo.rotateX(rotX);
  if (rotZ !== 0) geo.rotateZ(rotZ);
  geo.translate(x, y, z);
  bucket.push(geo);
}

function addDodecaPart(
  bucket: THREE.BufferGeometry[],
  radius: number,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1
): void {
  const geo = new THREE.DodecahedronGeometry(radius, 0);
  geo.scale(sx, sy, sz);
  geo.translate(x, y, z);
  bucket.push(geo);
}

interface WindowBuckets {
  timber: THREE.BufferGeometry[];
  shutter: THREE.BufferGeometry[];
  glass: THREE.BufferGeometry[];
  skyBackdrop: THREE.BufferGeometry[];
  hillBackdrop: THREE.BufferGeometry[];
  sill: THREE.BufferGeometry[];
  herbPot: THREE.BufferGeometry[];
  herbLeaf: THREE.BufferGeometry[];
}

function addWindowParts(
  buckets: WindowBuckets,
  width: number,
  height: number,
  worldPos: THREE.Vector3,
  worldRotY: number,
  withHerbPot: boolean
): void {
  const border = 0.14;
  const depth = 0.34;
  const mWorld = new THREE.Matrix4().compose(
    worldPos,
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), worldRotY),
    new THREE.Vector3(1, 1, 1)
  );

  const pushLocal = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    lx: number,
    ly: number,
    lz: number,
    localRotY = 0,
    scale: readonly [number, number, number] = [1, 1, 1]
  ) => {
    const mLocal = new THREE.Matrix4().compose(
      new THREE.Vector3(lx, ly, lz),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), localRotY),
      new THREE.Vector3(scale[0], scale[1], scale[2])
    );
    geo.applyMatrix4(mLocal);
    geo.applyMatrix4(mWorld);
    bucket.push(geo);
  };

  // Recessed timber frame
  pushLocal(
    buckets.timber,
    new THREE.BoxGeometry(width + border * 2, border, depth),
    0,
    height / 2 + border / 2,
    0
  );
  pushLocal(
    buckets.timber,
    new THREE.BoxGeometry(width + border * 2, border, depth),
    0,
    -height / 2 - border / 2,
    0
  );
  pushLocal(
    buckets.timber,
    new THREE.BoxGeometry(border, height, depth),
    -width / 2 - border / 2,
    0,
    0
  );
  pushLocal(
    buckets.timber,
    new THREE.BoxGeometry(border, height, depth),
    width / 2 + border / 2,
    0,
    0
  );

  // Exterior shadow-box backing (sky + rolling green hills)
  pushLocal(
    buckets.skyBackdrop,
    new THREE.BoxGeometry(width + 0.04, height + 0.04, 0.06),
    0,
    0,
    -0.14
  );
  pushLocal(
    buckets.hillBackdrop,
    new THREE.BoxGeometry(width * 0.98, height * 0.36, 0.04),
    0,
    -height * 0.31,
    -0.1
  );
  pushLocal(
    buckets.hillBackdrop,
    new THREE.ConeGeometry(width * 0.32, height * 0.32, 4),
    width * 0.16,
    -height * 0.14,
    -0.09,
    0,
    [1.2, 1, 0.18]
  );

  // Translucent matte window glass
  pushLocal(buckets.glass, new THREE.BoxGeometry(width, height, 0.025), 0, 0, 0.03);

  // Cross-mullions
  pushLocal(buckets.timber, new THREE.BoxGeometry(0.065, height, 0.08), 0, 0, 0.05);
  pushLocal(buckets.timber, new THREE.BoxGeometry(width, 0.065, 0.08), 0, 0.02, 0.05);

  // Deep interior windowsill
  pushLocal(
    buckets.sill,
    new THREE.BoxGeometry(width + 0.36, 0.09, 0.44),
    0,
    -height / 2 - border + 0.02,
    0.11
  );

  // Signature green louvered shutters
  const shutterW = 0.46;
  const shutterH = height + border * 1.4;
  for (const side of [-1, 1]) {
    const sx = side * (width / 2 + border + shutterW / 2 - 0.04);
    const sRotY = side * -0.18;
    pushLocal(
      buckets.shutter,
      new THREE.BoxGeometry(shutterW, shutterH, 0.075),
      sx,
      0,
      0.16,
      sRotY
    );
    pushLocal(
      buckets.timber,
      new THREE.BoxGeometry(shutterW * 0.78, 0.045, 0.09),
      sx,
      0,
      0.16,
      sRotY
    );
  }

  if (withHerbPot) {
    pushLocal(
      buckets.herbPot,
      new THREE.CylinderGeometry(0.095, 0.075, 0.15, 7),
      -width * 0.28,
      -height / 2 - border + 0.14,
      0.22
    );
    pushLocal(
      buckets.herbLeaf,
      new THREE.DodecahedronGeometry(0.11, 0),
      -width * 0.28,
      -height / 2 - border + 0.26,
      0.22,
      0,
      [1.15, 0.82, 1.0]
    );
  }
}

interface WallBucketSet {
  plaster: THREE.BufferGeometry[];
  timber: THREE.BufferGeometry[];
  stone: THREE.BufferGeometry[];
  shutter: THREE.BufferGeometry[];
  glass: THREE.BufferGeometry[];
  skyBackdrop: THREE.BufferGeometry[];
  hillBackdrop: THREE.BufferGeometry[];
  sill: THREE.BufferGeometry[];
  herbPot: THREE.BufferGeometry[];
  herbLeaf: THREE.BufferGeometry[];
  parchment: THREE.BufferGeometry[];
  brass: THREE.BufferGeometry[];
}

function createWallBucketSet(): WallBucketSet {
  return {
    plaster: [],
    timber: [],
    stone: [],
    shutter: [],
    glass: [],
    skyBackdrop: [],
    hillBackdrop: [],
    sill: [],
    herbPot: [],
    herbLeaf: [],
    parchment: [],
    brass: [],
  };
}

/**
 * Zone 1 (Alpha P3 — Expanded Interior): Casa de Mito — Aldea Brisa.
 * 12.4 m × 10.6 m 100% procedural Low Poly timber home & wide veranda with
 * 5 detailed rooms/corners, automatic 360° camera wall cutaway, and per-material
 * geometry batching so total draw calls stay well under 90 DC.
 */
export function buildAldeaBrisaCasaZone(ctx: ZoneBuildContext): WorldZoneInstance {
  const root = new THREE.Group();
  root.name = 'zone:aldea_brisa_casa';

  const { assetManager, scopeId, theme } = ctx;

  // Materials (strict matte PBR compliance: roughness >= 0.74, metalness <= 0.12, 0 emissive)
  const woodFloorMat = new THREE.MeshStandardMaterial({
    color: '#b98756',
    roughness: 0.82,
    metalness: 0.04,
    flatShading: true,
  });
  const plankAccentMat = new THREE.MeshStandardMaterial({
    color: '#a37243',
    roughness: 0.84,
    metalness: 0.04,
    flatShading: true,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: '#634128',
    roughness: 0.84,
    metalness: 0.05,
    flatShading: true,
  });
  const plasterWallMat = new THREE.MeshStandardMaterial({
    color: '#efe5d0',
    roughness: 0.9,
    metalness: 0.01,
    flatShading: true,
  });
  const stonePlinthMat = new THREE.MeshStandardMaterial({
    color: '#7c8289',
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });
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
  const rugMat = new THREE.MeshStandardMaterial({
    color: theme.roofPrimary,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const tealAccentMat = new THREE.MeshStandardMaterial({
    color: theme.roofSecondary,
    roughness: 0.84,
    metalness: 0.04,
    flatShading: true,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d4b262',
    roughness: 0.78,
    metalness: 0.12,
    flatShading: true,
  });
  const parchmentMat = new THREE.MeshStandardMaterial({
    color: '#ebe4d2',
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
  });
  const signalCrystalMat = new THREE.MeshStandardMaterial({
    color: '#4ab5aa',
    roughness: 0.8,
    metalness: 0.06,
    flatShading: true,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: '#e2b758',
    roughness: 0.82,
    metalness: 0.04,
    flatShading: true,
  });
  const hearthEmberMat = new THREE.MeshStandardMaterial({
    color: '#d6743c',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: '#d8e6f0',
    roughness: 0.78,
    metalness: 0.04,
    transparent: true,
    opacity: 0.34,
    flatShading: true,
  });
  const windowSkyMat = new THREE.MeshStandardMaterial({
    color: theme.skyMid,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
  });
  const windowHillMat = new THREE.MeshStandardMaterial({
    color: theme.grassSecondary,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const herbPotMat = new THREE.MeshStandardMaterial({
    color: '#b4623d',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const herbLeafMat = new THREE.MeshStandardMaterial({
    color: '#4d9244',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });

  const houseGroup = new THREE.Group();
  houseGroup.name = 'casa_mito_structure';

  // Permanent floor, baseboard & furniture buckets (always visible in 360°)
  const woodFloorGeos: THREE.BufferGeometry[] = [];
  const darkTimberGeos: THREE.BufferGeometry[] = [];
  const plasterBaseGeos: THREE.BufferGeometry[] = [];
  const stoneGeos: THREE.BufferGeometry[] = [];
  const tealAccentGeos: THREE.BufferGeometry[] = [];
  const rugGeos: THREE.BufferGeometry[] = [];
  const parchmentGeos: THREE.BufferGeometry[] = [];
  const brassGeos: THREE.BufferGeometry[] = [];
  const herbPotGeos: THREE.BufferGeometry[] = [];
  const herbLeafGeos: THREE.BufferGeometry[] = [];
  const emberGeos: THREE.BufferGeometry[] = [];

  // 1. Floating cliff meadow & rock plinth outside the expanded house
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

  // Foundation stone plinth + main wooden deck (12.4m x 10.7m)
  addBoxPart(stoneGeos, 12.8, 0.34, 11.1, 0, -0.17, 0.25);
  addBoxPart(woodFloorGeos, 12.4, 0.28, 10.7, 0, 0.0, 0.25);

  // Instanced floor planks (18 alternating subtle planks across 12m width)
  const plankCount = 18;
  const plankGeo = new THREE.BoxGeometry(0.62, 0.02, 10.35);
  const plankInstanced = new THREE.InstancedMesh(plankGeo, plankAccentMat, plankCount);
  plankInstanced.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < plankCount; i += 1) {
    const px = -5.75 + i * 0.675;
    dummy.position.set(px, 0.142, 0.25);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    plankInstanced.setMatrixAt(i, dummy.matrix);
  }
  plankInstanced.instanceMatrix.needsUpdate = true;
  houseGroup.add(plankInstanced);

  // 2. Permanent Low Baseboards (height 0.34m) around all 4 perimeter walls so floorplan always reads clearly
  // North baseboard (z = -5.1)
  addBoxPart(plasterBaseGeos, 12.4, 0.34, 0.26, 0, 0.31, -5.1);
  addBoxPart(darkTimberGeos, 12.48, 0.1, 0.32, 0, 0.49, -5.1);
  // West baseboard (x = -6.1)
  addBoxPart(plasterBaseGeos, 0.26, 0.34, 8.75, -6.1, 0.31, -0.82);
  addBoxPart(darkTimberGeos, 0.32, 0.1, 8.82, -6.1, 0.49, -0.82);
  // East baseboard (x = +6.1)
  addBoxPart(plasterBaseGeos, 0.26, 0.34, 8.75, 6.1, 0.31, -0.82);
  addBoxPart(darkTimberGeos, 0.32, 0.1, 8.82, 6.1, 0.49, -0.82);
  // South doorway pier baseboards (z = +3.45, leaving 4.4m center doorway open)
  addBoxPart(plasterBaseGeos, 3.9, 0.34, 0.26, -4.15, 0.31, 3.45);
  addBoxPart(darkTimberGeos, 3.96, 0.1, 0.32, -4.15, 0.49, 3.45);
  addBoxPart(plasterBaseGeos, 3.9, 0.34, 0.26, 4.15, 0.31, 3.45);
  addBoxPart(darkTimberGeos, 3.96, 0.1, 0.32, 4.15, 0.49, 3.45);

  // 3. Four Independent Upper Wall Groups (for automatic 360° camera cutaway)
  const northBuckets = createWallBucketSet();
  const southBuckets = createWallBucketSet();
  const eastBuckets = createWallBucketSet();
  const westBuckets = createWallBucketSet();

  const wallUpperH = 3.16; // from y = 0.54 to y = 3.70
  const wallUpperCenterY = 0.54 + wallUpperH / 2;

  // --- NORTH WALL UPPER (z = -5.1) with 2 signature green-shutter windows ---
  addBoxPart(northBuckets.plaster, 12.4, wallUpperH, 0.24, 0, wallUpperCenterY, -5.1);
  addBoxPart(northBuckets.timber, 12.56, 0.22, 0.36, 0, 3.74, -5.1);
  // Corner & mid timber pilasters
  for (const px of [-6.06, -1.8, 1.55, 6.06]) {
    addBoxPart(
      northBuckets.timber,
      0.22,
      wallUpperH + 0.1,
      0.32,
      px,
      wallUpperCenterY,
      -5.06
    );
  }
  addWindowParts(
    northBuckets,
    1.85,
    1.28,
    new THREE.Vector3(-3.85, 2.28, -4.96),
    0,
    true
  );
  addWindowParts(northBuckets, 2.1, 1.32, new THREE.Vector3(3.55, 2.28, -4.96), 0, true);

  // --- WEST WALL UPPER (x = -6.1) with window & stone fireplace chimney breast ---
  addBoxPart(westBuckets.plaster, 0.24, wallUpperH, 8.75, -6.1, wallUpperCenterY, -0.82);
  addBoxPart(westBuckets.timber, 0.36, 0.22, 8.86, -6.1, 3.74, -0.82);
  addBoxPart(
    westBuckets.timber,
    0.32,
    wallUpperH + 0.1,
    0.22,
    -6.06,
    wallUpperCenterY,
    -1.4
  );
  // Upper stone chimney breast rising over the SW fireplace
  addBoxPart(westBuckets.stone, 0.72, 2.25, 1.48, -5.66, 2.75, 0.75);
  addBoxPart(westBuckets.stone, 0.52, 0.75, 1.12, -5.74, 4.18, 0.75);
  addWindowParts(
    westBuckets,
    1.65,
    1.22,
    new THREE.Vector3(-5.96, 2.24, -3.25),
    Math.PI / 2,
    false
  );

  // --- EAST WALL UPPER (x = +6.1) with framed Archipelago Wall Map + Workshop window ---
  addBoxPart(eastBuckets.plaster, 0.24, wallUpperH, 8.75, 6.1, wallUpperCenterY, -0.82);
  addBoxPart(eastBuckets.timber, 0.36, 0.22, 8.86, 6.1, 3.74, -0.82);
  addBoxPart(
    eastBuckets.timber,
    0.32,
    wallUpperH + 0.1,
    0.22,
    6.06,
    wallUpperCenterY,
    -0.2
  );
  // Framed Archipelago Wall Map hanging above the chart stand (z = -1.65)
  addBoxPart(eastBuckets.timber, 0.1, 1.45, 2.05, 5.95, 2.25, -1.65);
  addBoxPart(eastBuckets.parchment, 0.06, 1.24, 1.84, 5.92, 2.25, -1.65);
  addBoxPart(eastBuckets.brass, 0.08, 0.12, 0.12, 5.89, 2.48, -1.85);
  addBoxPart(eastBuckets.brass, 0.08, 0.1, 0.1, 5.89, 2.08, -1.35);
  addWindowParts(
    eastBuckets,
    1.55,
    1.18,
    new THREE.Vector3(5.96, 2.26, 1.2),
    -Math.PI / 2,
    true
  );

  // --- SOUTH DOORWAY WALL UPPER (z = +3.45) with wide 4.4m timber portal ---
  addBoxPart(southBuckets.plaster, 3.9, wallUpperH, 0.24, -4.15, wallUpperCenterY, 3.45);
  addBoxPart(southBuckets.plaster, 3.9, wallUpperH, 0.24, 4.15, wallUpperCenterY, 3.45);
  // Overhead doorway lintel beam spanning x = -2.2..+2.2
  addBoxPart(southBuckets.plaster, 4.4, 0.56, 0.24, 0, 3.42, 3.45);
  addBoxPart(southBuckets.timber, 12.56, 0.22, 0.36, 0, 3.74, 3.45);
  addBoxPart(southBuckets.timber, 4.76, 0.22, 0.36, 0, 3.12, 3.45);
  // Door jambs
  addBoxPart(southBuckets.timber, 0.24, 2.68, 0.34, -2.2, 1.88, 3.45);
  addBoxPart(southBuckets.timber, 0.24, 2.68, 0.34, 2.2, 1.88, 3.45);
  // Small decorative cottage windows flanking the front door
  addWindowParts(
    southBuckets,
    1.25,
    1.05,
    new THREE.Vector3(-4.15, 2.18, 3.31),
    Math.PI,
    false
  );
  addWindowParts(
    southBuckets,
    1.25,
    1.05,
    new THREE.Vector3(4.15, 2.18, 3.31),
    Math.PI,
    false
  );

  // ============================================================================
  // 4. FIVE DETAILED LOW POLY INTERIOR AREAS (always visible, merged by material)
  // ============================================================================

  // --- AREA A: DORMITORIO (Noroeste: bed + headboard + pillows + nightstand + bedside rug) ---
  // Bed frame & carved headboard (x: -5.6..-3.2, z: -4.6..-2.4)
  addBoxPart(darkTimberGeos, 2.48, 0.34, 2.26, -4.4, 0.31, -3.5);
  addBoxPart(darkTimberGeos, 2.54, 1.18, 0.16, -4.4, 0.92, -4.58);
  addBoxPart(darkTimberGeos, 2.52, 0.54, 0.14, -4.4, 0.52, -2.38);
  // Corner bedposts with brass finials
  for (const [bx, bz] of [
    [-5.62, -4.58],
    [-3.18, -4.58],
    [-5.62, -2.38],
    [-3.18, -2.38],
  ]) {
    addBoxPart(darkTimberGeos, 0.16, 1.28, 0.16, bx, 0.78, bz);
    addBoxPart(brassGeos, 0.12, 0.12, 0.12, bx, 1.46, bz);
  }
  // Mattress, teal quilt & folded ochre throw
  addBoxPart(parchmentGeos, 2.28, 0.24, 2.04, -4.4, 0.56, -3.48);
  addBoxPart(tealAccentGeos, 2.32, 0.16, 1.48, -4.4, 0.68, -3.2);
  addBoxPart(rugGeos, 2.34, 0.08, 0.42, -4.4, 0.76, -2.62);
  // Two plump pillows
  addBoxPart(parchmentGeos, 0.88, 0.18, 0.46, -4.92, 0.75, -4.18, 0.06);
  addBoxPart(parchmentGeos, 0.88, 0.18, 0.46, -3.88, 0.75, -4.18, -0.05);
  // Warm bedside rug
  addBoxPart(rugGeos, 1.45, 0.03, 1.85, -2.55, 0.155, -3.25);

  // Nightstand with warm lantern & journal (x: -2.55, z: -4.35)
  addBoxPart(darkTimberGeos, 0.76, 0.66, 0.68, -2.55, 0.47, -4.35);
  addBoxPart(woodFloorGeos, 0.84, 0.07, 0.76, -2.55, 0.82, -4.35);
  addBoxPart(brassGeos, 0.14, 0.05, 0.06, -2.55, 0.62, -3.99);
  addCylinderPart(brassGeos, 0.11, 0.14, 0.08, 6, -2.64, 0.89, -4.36);
  addCylinderPart(emberGeos, 0.09, 0.09, 0.22, 6, -2.64, 1.04, -4.36);
  addCylinderPart(darkTimberGeos, 0.05, 0.14, 0.09, 6, -2.64, 1.19, -4.36);
  addBoxPart(tealAccentGeos, 0.24, 0.05, 0.32, -2.35, 0.88, -4.24, 0.25);

  // --- AREA B: ESTUDIO DE DARÍO (Noreste: tall bookshelf + expanded desk + stool + chart stand) ---
  // Tall bookshelf along North wall (x: -1.35..+1.05, z: -4.8..-4.15)
  addBoxPart(darkTimberGeos, 2.42, 2.38, 0.56, -0.15, 1.33, -4.55);
  addBoxPart(woodFloorGeos, 2.52, 0.1, 0.64, -0.15, 2.55, -4.55);
  for (const sy of [0.68, 1.22, 1.76, 2.26]) {
    addBoxPart(woodFloorGeos, 2.24, 0.06, 0.5, -0.15, sy, -4.5);
  }
  // Instanced colorful books filling the bookshelf (24 books -> 1 draw call)
  const bookCount = 24;
  const bookGeo = new THREE.BoxGeometry(0.11, 0.32, 0.26);
  const bookMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const bookInstanced = new THREE.InstancedMesh(bookGeo, bookMat, bookCount);
  const bookPalette = ['#c95b42', '#357b76', '#d8a648', '#4d6f9e', '#7e5a8c', '#5b8a4e'];
  const tintColor = new THREE.Color();
  for (let i = 0; i < bookCount; i += 1) {
    const shelfIdx = Math.floor(i / 8);
    const colIdx = i % 8;
    const bx = -1.06 + colIdx * 0.26 + ((i % 3) - 1) * 0.02;
    const by = 0.87 + shelfIdx * 0.54;
    const bz = -4.46;
    const hScale = 0.82 + (i % 4) * 0.09;
    dummy.position.set(bx, by + (hScale - 1) * 0.14, bz);
    dummy.rotation.set(0, 0, i % 7 === 0 ? 0.12 : 0);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    bookInstanced.setMatrixAt(i, dummy.matrix);
    tintColor.set(bookPalette[i % bookPalette.length]);
    bookInstanced.setColorAt(i, tintColor);
  }
  bookInstanced.instanceMatrix.needsUpdate = true;
  if (bookInstanced.instanceColor) {
    bookInstanced.instanceColor.needsUpdate = true;
  }
  houseGroup.add(bookInstanced);

  // Dario's Expanded Study Desk (x: 2.05..5.05, z: -4.6..-3.4)
  addBoxPart(woodFloorGeos, 3.02, 0.12, 1.18, 3.55, 0.96, -4.02);
  // Left & right drawer pedestals
  addBoxPart(darkTimberGeos, 0.72, 0.82, 1.04, 2.44, 0.55, -4.02);
  addBoxPart(darkTimberGeos, 0.72, 0.82, 1.04, 4.66, 0.55, -4.02);
  // Brass drawer pulls
  for (const dx of [2.44, 4.66]) {
    addBoxPart(brassGeos, 0.22, 0.05, 0.06, dx, 0.72, -3.48);
    addBoxPart(brassGeos, 0.22, 0.05, 0.06, dx, 0.44, -3.48);
  }
  // Open Dario's Notebook + rolled blueprint + brass compass + astrolabe pedestal on desk
  addBoxPart(parchmentGeos, 0.68, 0.04, 0.48, 3.45, 1.04, -3.88, -0.08);
  addBoxPart(tealAccentGeos, 0.72, 0.025, 0.52, 3.45, 1.028, -3.88, -0.08);
  addCylinderPart(parchmentGeos, 0.06, 0.06, 0.62, 6, 2.55, 1.08, -4.16, 0, Math.PI / 2);
  addCylinderPart(brassGeos, 0.18, 0.22, 0.08, 7, 4.55, 1.06, -4.05);
  // Animated Signal Crystal hovering above Dario's astrolabe
  const signalShard = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    signalCrystalMat
  );
  signalShard.position.set(4.55, 1.46, -4.05);
  signalShard.castShadow = true;
  houseGroup.add(signalShard);

  // Turned Study Stool (x: 3.45, z: -2.95)
  addCylinderPart(woodFloorGeos, 0.28, 0.26, 0.08, 8, 3.45, 0.58, -2.95);
  addCylinderPart(darkTimberGeos, 0.07, 0.12, 0.44, 6, 3.45, 0.36, -2.95);
  addCylinderPart(darkTimberGeos, 0.22, 0.24, 0.06, 8, 3.45, 0.17, -2.95);

  // Archipelago Map Chart Stand (x: 5.5, z: -1.65)
  addBoxPart(darkTimberGeos, 0.68, 0.88, 1.42, 5.52, 0.58, -1.65);
  addBoxPart(woodFloorGeos, 0.78, 0.08, 1.54, 5.5, 1.04, -1.65, 0, 0, 0.16);
  addBoxPart(parchmentGeos, 0.62, 0.03, 1.34, 5.48, 1.09, -1.65, 0, 0, 0.16);
  addCylinderPart(brassGeos, 0.07, 0.07, 0.06, 6, 5.42, 1.12, -1.95);

  // --- AREA C: COMEDOR Y CHIMENEA (Suroeste: stone fireplace + dining table + 2 chairs + kettle) ---
  // Stone Low Poly Fireplace hearth (x: -5.45, z: 0.75)
  addBoxPart(stoneGeos, 1.12, 0.22, 2.24, -5.42, 0.25, 0.75);
  addBoxPart(stoneGeos, 0.92, 1.38, 0.46, -5.52, 0.95, -0.1);
  addBoxPart(stoneGeos, 0.92, 1.38, 0.46, -5.52, 0.95, 1.6);
  addBoxPart(stoneGeos, 0.98, 0.24, 2.18, -5.48, 1.7, 0.75);
  addBoxPart(darkTimberGeos, 1.06, 0.12, 2.34, -5.44, 1.86, 0.75);
  // Firewood logs & matte glowing amber ember prism
  addCylinderPart(
    darkTimberGeos,
    0.09,
    0.09,
    0.86,
    6,
    -5.42,
    0.46,
    0.75,
    Math.PI / 2,
    0.12
  );
  addCylinderPart(
    darkTimberGeos,
    0.08,
    0.08,
    0.78,
    6,
    -5.34,
    0.54,
    0.78,
    Math.PI / 2,
    -0.2
  );
  addDodecaPart(emberGeos, 0.22, -5.36, 0.62, 0.75, 0.9, 1.25, 1.1);
  // Decorative mantelpiece jars & candle
  addCylinderPart(herbPotGeos, 0.09, 0.08, 0.22, 7, -5.34, 2.02, 0.25);
  addCylinderPart(brassGeos, 0.07, 0.09, 0.18, 6, -5.34, 2.0, 1.22);

  // Dining Table + 2 tucked chairs + teapot & mugs (x: -3.0, z: 1.05)
  addBoxPart(woodFloorGeos, 1.66, 0.1, 1.12, -3.0, 0.88, 1.05);
  for (const [lx, lz] of [
    [-3.72, 0.58],
    [-2.28, 0.58],
    [-3.72, 1.52],
    [-2.28, 1.52],
  ]) {
    addBoxPart(darkTimberGeos, 0.1, 0.74, 0.1, lx, 0.51, lz);
  }
  // Two tucked chairs (North & South sides of dining table)
  for (const [cz, backOffset] of [
    [0.44, -0.18],
    [1.66, 0.18],
  ] as const) {
    addBoxPart(darkTimberGeos, 0.56, 0.08, 0.46, -3.0, 0.54, cz);
    addBoxPart(darkTimberGeos, 0.56, 0.58, 0.08, -3.0, 0.84, cz + backOffset);
    addBoxPart(darkTimberGeos, 0.07, 0.4, 0.07, -3.22, 0.34, cz - 0.16);
    addBoxPart(darkTimberGeos, 0.07, 0.4, 0.07, -2.78, 0.34, cz - 0.16);
    addBoxPart(darkTimberGeos, 0.07, 0.4, 0.07, -3.22, 0.34, cz + 0.16);
    addBoxPart(darkTimberGeos, 0.07, 0.4, 0.07, -2.78, 0.34, cz + 0.16);
  }
  // Teapot, 2 ceramic mugs & woven table runner
  addBoxPart(tealAccentGeos, 0.42, 0.02, 1.06, -3.0, 0.94, 1.05);
  addDodecaPart(herbPotGeos, 0.14, -3.0, 1.05, 1.05, 1.0, 0.85, 1.0);
  addCylinderPart(parchmentGeos, 0.06, 0.05, 0.11, 6, -3.35, 0.99, 0.86);
  addCylinderPart(parchmentGeos, 0.06, 0.05, 0.11, 6, -2.66, 0.99, 1.24);

  // --- AREA D: RINCÓN DE TALLER DOMÉSTICO (Sureste: workbench + tools + supply chest) ---
  // Mito's Heavy Timber Workbench (x: 5.25, z: 1.1)
  addBoxPart(woodFloorGeos, 1.12, 0.14, 1.92, 5.28, 0.94, 1.1);
  addBoxPart(darkTimberGeos, 0.98, 0.78, 0.14, 5.28, 0.53, 0.24);
  addBoxPart(darkTimberGeos, 0.98, 0.78, 0.14, 5.28, 0.53, 1.96);
  addBoxPart(woodFloorGeos, 0.86, 0.08, 1.66, 5.28, 0.38, 1.1);
  // Bench vise, brass caliper, schematic & raw crystal block on workbench
  addBoxPart(stoneGeos, 0.24, 0.18, 0.28, 4.86, 1.08, 0.55);
  addBoxPart(parchmentGeos, 0.46, 0.025, 0.64, 5.32, 1.02, 1.18, 0.08);
  addBoxPart(brassGeos, 0.26, 0.08, 0.1, 5.18, 1.05, 1.66, -0.35);
  addDodecaPart(tealAccentGeos, 0.15, 5.54, 1.12, 0.68, 0.85, 1.25, 0.85);

  // Expedition Supply Chest (x: 3.4, z: 2.6)
  addBoxPart(darkTimberGeos, 1.42, 0.62, 0.82, 3.4, 0.45, 2.6);
  addBoxPart(woodFloorGeos, 1.46, 0.18, 0.86, 3.4, 0.84, 2.6);
  addBoxPart(brassGeos, 0.12, 0.78, 0.88, 2.94, 0.53, 2.6);
  addBoxPart(brassGeos, 0.12, 0.78, 0.88, 3.86, 0.53, 2.6);
  addBoxPart(brassGeos, 0.18, 0.16, 0.1, 3.4, 0.74, 2.16);

  // --- AREA E: SALÓN CENTRAL, PLANTAS Y TERRAZA FRONTAL ---
  // Large artisan woven carpet in central lounge (x: 0.15, z: -0.55)
  addBoxPart(rugGeos, 3.8, 0.03, 4.2, 0.15, 0.155, -0.55);
  addBoxPart(parchmentGeos, 3.24, 0.036, 3.64, 0.15, 0.158, -0.55);
  addBoxPart(tealAccentGeos, 2.65, 0.04, 3.05, 0.15, 0.16, -0.55);
  addBoxPart(parchmentGeos, 1.9, 0.044, 2.3, 0.15, 0.162, -0.55);

  // Cozy indoor potted plants in 3 corners (all tucked against furniture/walls)
  for (const [px, pz, scale] of [
    [-1.78, -4.45, 1.0],
    [1.56, -4.45, 0.92],
    [-4.35, 2.85, 1.05],
  ] as const) {
    addCylinderPart(
      herbPotGeos,
      0.24 * scale,
      0.18 * scale,
      0.36 * scale,
      7,
      px,
      0.32 * scale,
      pz
    );
    addDodecaPart(herbLeafGeos, 0.3 * scale, px, 0.68 * scale, pz, 1.0, 1.15, 1.0);
    addDodecaPart(
      herbLeafGeos,
      0.22 * scale,
      px + 0.12,
      0.92 * scale,
      pz - 0.06,
      0.9,
      1.1,
      0.9
    );
  }

  // Wide Front Veranda (z: 3.45..5.55) with timber posts, railings & flower boxes
  for (const vx of [-6.05, -2.25, 2.25, 6.05]) {
    addBoxPart(darkTimberGeos, 0.22, 1.18, 0.22, vx, 0.73, 5.42);
    addBoxPart(brassGeos, 0.18, 0.08, 0.18, vx, 1.34, 5.42);
  }
  // Left & Right front veranda top/bottom rails (leaving wide 4.5m center opening for portal)
  for (const side of [-1, 1]) {
    addBoxPart(darkTimberGeos, 3.85, 0.1, 0.14, side * 4.15, 1.06, 5.42);
    addBoxPart(darkTimberGeos, 3.85, 0.08, 0.1, side * 4.15, 0.34, 5.42);
    // Side veranda rails (x = ±6.05, z = 3.5..5.42)
    addBoxPart(darkTimberGeos, 0.14, 0.1, 1.95, side * 6.05, 1.06, 4.46);
    // Flower planter box on front rail
    addBoxPart(darkTimberGeos, 1.85, 0.26, 0.34, side * 4.15, 1.2, 5.42);
    for (const fx of [-0.6, 0, 0.6]) {
      addDodecaPart(herbLeafGeos, 0.22, side * 4.15 + fx, 1.4, 5.42, 1.05, 0.78, 1.0);
    }
  }
  // Veranda balusters (instanced -> 1 draw call)
  const balusterCount = 12;
  const balusterGeo = new THREE.BoxGeometry(0.08, 0.68, 0.08);
  const balusterInstanced = new THREE.InstancedMesh(
    balusterGeo,
    darkTimberMat,
    balusterCount
  );
  for (let i = 0; i < 6; i += 1) {
    const lx = -5.55 + i * 0.56;
    dummy.position.set(lx, 0.7, 5.42);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    balusterInstanced.setMatrixAt(i, dummy.matrix);

    const rx = 2.75 + i * 0.56;
    dummy.position.set(rx, 0.7, 5.42);
    dummy.updateMatrix();
    balusterInstanced.setMatrixAt(6 + i, dummy.matrix);
  }
  balusterInstanced.instanceMatrix.needsUpdate = true;
  houseGroup.add(balusterInstanced);

  // Welcome mat on veranda before exit portal
  addBoxPart(rugGeos, 2.2, 0.03, 1.15, 0, 0.155, 4.55);
  addBoxPart(brassGeos, 1.9, 0.036, 0.9, 0, 0.158, 4.55);

  // Helper to merge buckets into a target group (1 draw call per material)
  const addMergedTo = (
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

  // Merge permanent floor, baseboards & furniture into houseGroup
  addMergedTo(houseGroup, woodFloorGeos, woodFloorMat, true, true);
  addMergedTo(houseGroup, darkTimberGeos, darkTimberMat, true, true);
  addMergedTo(houseGroup, plasterBaseGeos, plasterWallMat, false, true);
  addMergedTo(houseGroup, stoneGeos, stonePlinthMat, true, true);
  addMergedTo(houseGroup, tealAccentGeos, tealAccentMat, true, false);
  addMergedTo(houseGroup, rugGeos, rugMat, false, true);
  addMergedTo(houseGroup, parchmentGeos, parchmentMat, false, true);
  addMergedTo(houseGroup, brassGeos, brassMat, false, false);
  addMergedTo(houseGroup, herbPotGeos, herbPotMat, false, false);
  addMergedTo(houseGroup, herbLeafGeos, herbLeafMat, false, false);
  addMergedTo(houseGroup, emberGeos, hearthEmberMat, false, false);

  // Build each of the 4 independent cutaway upper wall groups
  const buildCutawayWallGroup = (name: string, b: WallBucketSet): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    addMergedTo(g, b.plaster, plasterWallMat, true, true);
    addMergedTo(g, b.timber, darkTimberMat, true, true);
    addMergedTo(g, b.stone, stonePlinthMat, true, true);
    addMergedTo(g, b.shutter, tealAccentMat, true, false);
    addMergedTo(g, b.sill, woodFloorMat, false, true);
    addMergedTo(g, b.skyBackdrop, windowSkyMat, false, false);
    addMergedTo(g, b.hillBackdrop, windowHillMat, false, false);
    addMergedTo(g, b.glass, windowGlassMat, false, false);
    addMergedTo(g, b.herbPot, herbPotMat, false, false);
    addMergedTo(g, b.herbLeaf, herbLeafMat, false, false);
    addMergedTo(g, b.parchment, parchmentMat, false, false);
    addMergedTo(g, b.brass, brassMat, false, false);
    houseGroup.add(g);
    return g;
  };

  const northWallUpper = buildCutawayWallGroup('casa_wall_north_upper', northBuckets);
  const southWallUpper = buildCutawayWallGroup('casa_wall_south_upper', southBuckets);
  const eastWallUpper = buildCutawayWallGroup('casa_wall_east_upper', eastBuckets);
  const westWallUpper = buildCutawayWallGroup('casa_wall_west_upper', westBuckets);

  // 5. Gently swaying hanging central lantern (merged static lantern parts)
  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0.15, 3.85, -0.55);
  const lanternChain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6),
    brassMat
  );
  lanternChain.position.y = -0.28;
  lanternPivot.add(lanternChain);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 6), darkTimberMat);
  lanternCap.position.y = -0.58;
  lanternPivot.add(lanternCap);
  const lanternBulb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.13, 0.3, 6),
    lanternGlowMat
  );
  lanternBulb.position.y = -0.78;
  lanternPivot.add(lanternBulb);
  houseGroup.add(lanternPivot);

  const resolvedHouse = assetManager.resolveSlot('diorama.cottage', () => houseGroup, {
    scopeId,
  });
  root.add(resolvedHouse.object);

  // 6. Exterior pines placed cleanly clear of the expanded 12.4m x 10.7m cottage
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
      if (reducedMotion) {
        return;
      }
      signalShard.rotation.y = elapsed * 1.15;
      signalShard.position.y = 1.46 + Math.sin(elapsed * 2.2) * 0.06;
      lanternPivot.rotation.z = Math.sin(elapsed * 1.3) * 0.04;
    },
    updateCameraView(cameraPosition: THREE.Vector3, targetPosition: THREE.Vector3): void {
      // Automatic 360° wall cutaway: hide any upper wall positioned between camera and Mito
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
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      grassMat.color.set(nextTheme.grassPrimary);
      strataMat.color.set(nextTheme.strataColors[0]);
      rugMat.color.set(nextTheme.roofPrimary);
      tealAccentMat.color.set(nextTheme.roofSecondary);
      pineCanopyMat.color.set(nextTheme.foliageTints[0]);
      windowSkyMat.color.set(nextTheme.skyMid);
      windowHillMat.color.set(nextTheme.grassSecondary);
    },
    applyQuality(_quality: RenderQualityPreset): void {
      // Interior poly count stays well under low-tier budget on every preset
    },
    getInstanceCount(): number {
      return treeCount + plankCount + bookCount + balusterCount;
    },
    dispose(): void {
      // Geometry/material cleanup handled deterministically by WorldSceneManager + disposeScope
    },
  };
}
