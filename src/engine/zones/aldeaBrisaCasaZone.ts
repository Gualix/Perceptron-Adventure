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
  rotX = 0
): void {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (rotX !== 0) geo.rotateX(rotX);
  if (rotY !== 0) geo.rotateY(rotY);
  geo.translate(x, y, z);
  bucket.push(geo);
}

function addWindowParts(
  buckets: {
    timber: THREE.BufferGeometry[];
    shutter: THREE.BufferGeometry[];
    glass: THREE.BufferGeometry[];
    skyBackdrop: THREE.BufferGeometry[];
    hillBackdrop: THREE.BufferGeometry[];
    sill: THREE.BufferGeometry[];
    herbPot: THREE.BufferGeometry[];
    herbLeaf: THREE.BufferGeometry[];
  },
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

  // Solid recessed timber surround (top, bottom, left, right)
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

  // Solid exterior shadow-box backing (painted sky + rolling green hills — zero void see-through!)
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

  // Subtle translucent matte window glass plane recessed inside the frame
  pushLocal(buckets.glass, new THREE.BoxGeometry(width, height, 0.025), 0, 0, 0.03);

  // Wooden '+' cross-mullions (4 neat panes)
  pushLocal(buckets.timber, new THREE.BoxGeometry(0.065, height, 0.08), 0, 0, 0.05);
  pushLocal(buckets.timber, new THREE.BoxGeometry(width, 0.065, 0.08), 0, 0.02, 0.05);

  // Deep interior wooden windowsill
  pushLocal(
    buckets.sill,
    new THREE.BoxGeometry(width + 0.36, 0.09, 0.44),
    0,
    -height / 2 - border + 0.02,
    0.11
  );

  // Signature green louvered wooden shutters seated cleanly beside the frame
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

/**
 * Zone 1 (Alpha P3): Casa de Mito — Aldea Brisa (warmly enclosed Tilarán timber home
 * & breezy cliff veranda). Built as 100% procedural Low Poly architecture with static
 * per-material geometry batching + GPU instancing for books, floorboards, and balusters
 * so total draw calls stay well under the 150 budget.
 */
export function buildAldeaBrisaCasaZone(ctx: ZoneBuildContext): WorldZoneInstance {
  const root = new THREE.Group();
  root.name = 'zone:aldea_brisa_casa';

  const { assetManager, scopeId, theme } = ctx;

  // Materials (strictly matte Minimal Soft Neumorphism compliance, roughness >= 0.74, metalness <= 0.12)
  const woodFloorMat = new THREE.MeshStandardMaterial({
    color: '#b68554',
    roughness: 0.82,
    metalness: 0.04,
    flatShading: true,
  });
  const plankAccentMat = new THREE.MeshStandardMaterial({
    color: '#a37344',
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
    color: '#e5edf4',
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
    color: '#d4b262',
    roughness: 0.84,
    metalness: 0.04,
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

  // Static per-material geometry buckets merged into 1 draw call per material
  const woodFloorGeos: THREE.BufferGeometry[] = [];
  const darkTimberGeos: THREE.BufferGeometry[] = [];
  const plasterWallGeos: THREE.BufferGeometry[] = [];
  const tealAccentGeos: THREE.BufferGeometry[] = [];
  const parchmentGeos: THREE.BufferGeometry[] = [];
  const brassGeos: THREE.BufferGeometry[] = [];
  const windowGlassGeos: THREE.BufferGeometry[] = [];
  const windowSkyGeos: THREE.BufferGeometry[] = [];
  const windowHillGeos: THREE.BufferGeometry[] = [];
  const herbPotGeos: THREE.BufferGeometry[] = [];
  const herbLeafGeos: THREE.BufferGeometry[] = [];

  // 1. Exterior cliff terrace & stone plinth
  const terraceGrass = new THREE.Mesh(
    new THREE.CylinderGeometry(9.6, 8.2, 0.72, 16),
    grassMat
  );
  terraceGrass.position.set(0, -0.58, 0.8);
  terraceGrass.receiveShadow = true;
  houseGroup.add(terraceGrass);

  const terraceStrata = new THREE.Mesh(
    new THREE.CylinderGeometry(8.1, 4.9, 2.5, 12),
    strataMat
  );
  terraceStrata.position.set(0, -2.14, 0.8);
  houseGroup.add(terraceStrata);

  const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.42, 8.8), stonePlinthMat);
  stoneBase.position.set(0, -0.21, 0.2);
  stoneBase.receiveShadow = true;
  houseGroup.add(stoneBase);

  // Main wooden floor
  addBoxPart(woodFloorGeos, 9.2, 0.14, 8.2, 0, 0.07, 0.2);

  // Subtle floorboard seam accents (1 InstancedMesh)
  const dummy = new THREE.Object3D();
  const seamInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(9.05, 0.012, 0.045),
    plankAccentMat,
    7
  );
  for (let i = -3; i <= 3; i += 1) {
    dummy.position.set(0, 0.145, i * 1.1);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    seamInst.setMatrixAt(i + 3, dummy.matrix);
  }
  seamInst.instanceMatrix.needsUpdate = true;
  seamInst.computeBoundingSphere();
  houseGroup.add(seamInst);

  // Solid Back, Left, and Right plaster walls enclosing the room cleanly (z = -3.76 to z = +2.32)
  addBoxPart(plasterWallGeos, 9.0, 3.65, 0.28, 0, 1.92, -3.76);
  addBoxPart(plasterWallGeos, 0.28, 3.65, 6.24, -4.46, 1.92, -0.72);
  addBoxPart(plasterWallGeos, 0.28, 3.65, 6.24, 4.46, 1.92, -0.72);

  // Interior timber baseboards along all 3 walls
  addBoxPart(darkTimberGeos, 8.92, 0.22, 0.08, 0, 0.25, -3.59);
  addBoxPart(darkTimberGeos, 0.08, 0.22, 6.08, -4.29, 0.25, -0.72);
  addBoxPart(darkTimberGeos, 0.08, 0.22, 6.08, 4.29, 0.25, -0.72);

  // Front doorway side piers separating interior from front veranda (wide 4.1m center passage)
  for (const side of [-1, 1]) {
    addBoxPart(plasterWallGeos, 2.26, 3.65, 0.28, side * 3.25, 1.92, 2.32);
    addBoxPart(darkTimberGeos, 0.24, 3.65, 0.34, side * 2.1, 1.92, 2.32);
  }
  addBoxPart(darkTimberGeos, 4.45, 0.52, 0.32, 0, 3.48, 2.32);

  // Structural corner timber posts, side top beams & exposed ceiling rafters
  const postCoords: readonly [number, number][] = [
    [-4.46, -3.76],
    [4.46, -3.76],
    [-4.46, 2.32],
    [4.46, 2.32],
    [-4.46, 4.2],
    [4.46, 4.2],
  ];
  for (const [px, pz] of postCoords) {
    addBoxPart(darkTimberGeos, 0.32, 3.74, 0.32, px, 1.94, pz);
  }
  addBoxPart(darkTimberGeos, 9.4, 0.26, 0.38, 0, 3.78, -3.76);
  addBoxPart(darkTimberGeos, 0.38, 0.26, 6.4, -4.46, 3.78, -0.72);
  addBoxPart(darkTimberGeos, 0.38, 0.26, 6.4, 4.46, 3.78, -0.72);
  addBoxPart(darkTimberGeos, 9.4, 0.26, 0.38, 0, 3.78, 2.32);
  for (const rz of [-2.4, -1.0]) {
    addBoxPart(darkTimberGeos, 8.9, 0.16, 0.18, 0, 3.68, rz);
  }

  // Front veranda railings & balusters
  for (const sideX of [-2.85, 2.85]) {
    addBoxPart(darkTimberGeos, 3.1, 0.12, 0.14, sideX, 1.05, 4.2);
    for (let i = -2; i <= 2; i += 1) {
      addBoxPart(darkTimberGeos, 0.1, 0.9, 0.1, sideX + i * 0.62, 0.56, 4.2);
    }
  }

  // Roof eave
  addBoxPart(tealAccentGeos, 9.6, 0.18, 2.2, 0, 3.94, -3.0, 0, 0.16);

  // Recessed 4-pane green-shuttered back & right windows (batched into material buckets)
  const windowBuckets = {
    timber: darkTimberGeos,
    shutter: tealAccentGeos,
    glass: windowGlassGeos,
    skyBackdrop: windowSkyGeos,
    hillBackdrop: windowHillGeos,
    sill: woodFloorGeos,
    herbPot: herbPotGeos,
    herbLeaf: herbLeafGeos,
  };
  addWindowParts(windowBuckets, 1.88, 1.12, new THREE.Vector3(1.5, 2.24, -3.65), 0, true);
  addWindowParts(
    windowBuckets,
    1.52,
    1.06,
    new THREE.Vector3(4.34, 2.24, -1.25),
    -Math.PI / 2,
    false
  );

  // Framed Archipelago Wall Map hanging on left wall above the bed
  addBoxPart(darkTimberGeos, 0.08, 1.05, 1.48, -4.31, 2.28, -1.55);
  addBoxPart(parchmentGeos, 0.05, 0.88, 1.3, -4.27, 2.28, -1.55);
  addBoxPart(herbLeafGeos, 0.03, 0.24, 0.34, -4.24, 2.32, -1.48);

  // Woven centerpiece rug
  const rug = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.04, 2.6), rugMat);
  rug.position.set(0.1, 0.16, 0.35);
  rug.receiveShadow = true;
  houseGroup.add(rug);
  addBoxPart(parchmentGeos, 3.2, 0.045, 1.95, 0.1, 0.165, 0.35);

  // 2. Study Desk + Darío's Expedition Map + Signal Crystal Cradle + Stool (desk origin 1.5, 0.14, -2.5)
  addBoxPart(darkTimberGeos, 2.5, 0.12, 1.15, 1.5, 0.98, -2.5);
  for (const [lx, lz] of [
    [-1.12, -0.45],
    [1.12, -0.45],
    [-1.12, 0.45],
    [1.12, 0.45],
  ]) {
    addBoxPart(darkTimberGeos, 0.12, 0.84, 0.12, 1.5 + lx, 0.56, -2.5 + lz);
  }
  addBoxPart(parchmentGeos, 1.1, 0.02, 0.72, 1.25, 1.06, -2.46, 0.08);

  const cradleGeo = new THREE.CylinderGeometry(0.16, 0.22, 0.12, 8);
  cradleGeo.translate(2.18, 1.1, -2.6);
  brassGeos.push(cradleGeo);

  const signalShard = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    signalCrystalMat
  );
  signalShard.position.set(2.18, 1.46, -2.6);
  signalShard.scale.set(0.75, 1.35, 0.75);
  houseGroup.add(signalShard);

  const stoolSeatGeo = new THREE.CylinderGeometry(0.28, 0.25, 0.09, 8);
  stoolSeatGeo.translate(1.35, 0.64, -1.78);
  woodFloorGeos.push(stoolSeatGeo);
  const stoolPedGeo = new THREE.CylinderGeometry(0.075, 0.16, 0.48, 6);
  stoolPedGeo.translate(1.35, 0.38, -1.78);
  darkTimberGeos.push(stoolPedGeo);

  // 3. Bunk Bed (origin -3.1, 0.14, -1.6)
  addBoxPart(darkTimberGeos, 1.85, 0.34, 2.75, -3.1, 0.38, -1.6);
  addBoxPart(darkTimberGeos, 1.9, 1.05, 0.14, -3.1, 0.76, -2.94);
  addBoxPart(parchmentGeos, 1.66, 0.24, 2.52, -3.1, 0.64, -1.56);
  addBoxPart(tealAccentGeos, 1.7, 0.26, 1.65, -3.1, 0.66, -1.12);
  addBoxPart(plasterWallGeos, 1.05, 0.18, 0.48, -3.1, 0.82, -2.48);

  // 4. Bookshelf & Instanced Artifact Books (origin -1.35, 0.14, -3.32)
  addBoxPart(darkTimberGeos, 1.5, 2.15, 0.54, -1.35, 1.215, -3.32);

  const bookColors = ['#c25b3f', '#20a89b', '#d98e32', '#4c73b8'];
  const bookMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.8,
    metalness: 0.04,
    flatShading: true,
  });
  const bookInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.24, 0.36, 0.34),
    bookMat,
    12
  );
  const tintColor = new THREE.Color();
  let bookIdx = 0;
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      dummy.position.set(
        -1.35 - 0.42 + col * 0.28,
        0.14 + 0.45 + row * 0.6,
        -3.32 + 0.08
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bookInst.setMatrixAt(bookIdx, dummy.matrix);
      tintColor.set(bookColors[(row + col) % bookColors.length]);
      bookInst.setColorAt(bookIdx, tintColor);
      bookIdx += 1;
    }
  }
  bookInst.instanceMatrix.needsUpdate = true;
  if (bookInst.instanceColor) {
    bookInst.instanceColor.needsUpdate = true;
  }
  bookInst.computeBoundingSphere();
  houseGroup.add(bookInst);

  // 5. Explorer Supply Chest against the Right Wall (3.82, 0.14, 0.35)
  addBoxPart(darkTimberGeos, 0.84, 0.68, 1.3, 3.82, 0.48, 0.35);
  addBoxPart(woodFloorGeos, 0.88, 0.14, 1.34, 3.82, 0.86, 0.35);
  addBoxPart(brassGeos, 0.08, 0.14, 0.16, 3.39, 0.78, 0.35);

  // 5b. E18 Artisanal Workshop Props (0 extra draw calls — merged into existing material buckets)
  // Wall workshop shelf & folded travel pack mounted above supply chest (right wall x = 4.18)
  addBoxPart(darkTimberGeos, 0.34, 0.08, 1.46, 4.15, 1.68, 0.35);
  addBoxPart(brassGeos, 0.24, 0.16, 0.06, 4.18, 1.56, -0.18);
  addBoxPart(brassGeos, 0.24, 0.16, 0.06, 4.18, 1.56, 0.88);
  addBoxPart(tealAccentGeos, 0.24, 0.26, 0.42, 4.14, 1.85, 0.68);
  const shelfPotGeo = new THREE.CylinderGeometry(0.09, 0.07, 0.16, 7);
  shelfPotGeo.translate(4.14, 1.8, -0.05);
  herbPotGeos.push(shelfPotGeo);
  const shelfLeafGeo = new THREE.DodecahedronGeometry(0.11, 0);
  shelfLeafGeo.translate(4.14, 1.94, -0.05);
  herbLeafGeos.push(shelfLeafGeo);

  // Rolled blueprint scroll, wooden journal & brass compass dial atop Darío's study desk
  const scrollGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.66, 7);
  scrollGeo.rotateZ(Math.PI / 2);
  scrollGeo.rotateY(-0.22);
  scrollGeo.translate(0.76, 1.1, -2.72);
  parchmentGeos.push(scrollGeo);
  addBoxPart(tealAccentGeos, 0.34, 0.06, 0.24, 1.94, 1.07, -2.22, -0.18);
  const deskCompassGeo = new THREE.CylinderGeometry(0.1, 0.11, 0.04, 8);
  deskCompassGeo.translate(1.74, 1.06, -2.68);
  brassGeos.push(deskCompassGeo);

  // Woven Aldea Brisa wall tapestry hanging between bookshelf and back window
  addBoxPart(darkTimberGeos, 0.82, 0.06, 0.08, -0.16, 2.82, -3.58);
  addBoxPart(tealAccentGeos, 0.68, 0.92, 0.04, -0.16, 2.34, -3.59);
  addBoxPart(brassGeos, 0.56, 0.06, 0.05, -0.16, 2.02, -3.57);

  // Exterior veranda flower boxes mounted outside front railings (z = 4.38)
  for (const sideX of [-2.85, 2.85]) {
    addBoxPart(darkTimberGeos, 1.56, 0.26, 0.3, sideX, 0.92, 4.39);
    addBoxPart(herbPotGeos, 1.44, 0.12, 0.22, sideX, 1.02, 4.39);
    for (const bx of [-0.46, 0, 0.46]) {
      const bushGeo = new THREE.DodecahedronGeometry(0.17, 0);
      bushGeo.scale(1.2, 0.78, 0.95);
      bushGeo.translate(sideX + bx, 1.16, 4.39);
      herbLeafGeos.push(bushGeo);
    }
  }

  // 6. Safe-point resonance pad on veranda threshold
  const safeRingGeo = new THREE.TorusGeometry(0.68, 0.045, 6, 16);
  safeRingGeo.rotateX(Math.PI / 2);
  safeRingGeo.translate(0, 0.18, 3.2);
  brassGeos.push(safeRingGeo);

  // Commit merged static meshes (1 draw call per shared material)
  const addMerged = (
    geos: THREE.BufferGeometry[],
    mat: THREE.MeshStandardMaterial,
    castShadow: boolean,
    receiveShadow: boolean
  ) => {
    if (geos.length === 0) return;
    const mesh = new THREE.Mesh(mergeStaticGeometries(geos), mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    houseGroup.add(mesh);
  };

  addMerged(woodFloorGeos, woodFloorMat, true, true);
  addMerged(darkTimberGeos, darkTimberMat, true, true);
  addMerged(plasterWallGeos, plasterWallMat, true, true);
  addMerged(tealAccentGeos, tealAccentMat, true, false);
  addMerged(parchmentGeos, parchmentMat, false, true);
  addMerged(brassGeos, brassMat, false, false);
  addMerged(windowSkyGeos, windowSkyMat, false, false);
  addMerged(windowHillGeos, windowHillMat, false, false);
  addMerged(windowGlassGeos, windowGlassMat, false, false);
  addMerged(herbPotGeos, herbPotMat, false, false);
  addMerged(herbLeafGeos, herbLeafMat, false, false);

  // 7. Hanging Veranda Lantern (sways gently)
  const lanternPivot = new THREE.Group();
  lanternPivot.position.set(0, 3.62, 3.5);
  const lanternChain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6),
    brassMat
  );
  lanternChain.position.y = -0.28;
  lanternPivot.add(lanternChain);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 6), darkTimberMat);
  lanternCap.position.y = -0.56;
  lanternPivot.add(lanternCap);
  const lanternBulb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.12, 0.28, 6),
    lanternGlowMat
  );
  lanternBulb.position.y = -0.76;
  lanternPivot.add(lanternBulb);
  houseGroup.add(lanternPivot);

  const resolvedHouse = assetManager.resolveSlot('diorama.cottage', () => houseGroup, {
    scopeId,
  });
  root.add(resolvedHouse.object);

  // Exterior pines placed cleanly clear of all house walls so no branch ever clips inside
  const treeCount = 6;
  const pineCanopyGeo = new THREE.ConeGeometry(0.75, 1.85, 6);
  const pineCanopyMat = new THREE.MeshStandardMaterial({
    color: theme.foliageTints[0],
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const pineInstances = new THREE.InstancedMesh(pineCanopyGeo, pineCanopyMat, treeCount);
  const exteriorTreeCoords: readonly [number, number, number][] = [
    [-7.1, 0.2, 1.05],
    [-7.2, 3.1, 0.92],
    [7.1, 0.4, 1.06],
    [7.2, 3.2, 0.94],
    [-6.2, -5.6, 1.15],
    [6.4, -5.4, 1.1],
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
      if (Math.abs(x) <= 4.6 && z >= -3.9 && z <= 4.3) {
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
      lanternPivot.rotation.z = Math.sin(elapsed * 1.3) * 0.045;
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
      return treeCount + 12 + 7;
    },
    dispose(): void {
      // Geometry/material cleanup handled deterministically by WorldSceneManager + disposeScope
    },
  };
}
