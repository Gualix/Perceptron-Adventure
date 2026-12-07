import * as THREE from 'three';
import type { RenderQualityPreset } from '../../core/engineBenchmark';
import type { DioramaPaletteTheme } from '../dioramaProps';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

/**
 * Helper: builds an architectural recessed 4-pane "Casa de las Ventanas Verdes"
 * window mounted flush on a wall. Includes solid exterior-backed painted hillside
 * diorama backing behind matte glass so you never see raw void or clipping trees
 * through the window, plus wooden cross-mullions, deep interior sill, and green shutters.
 */
function buildFramedWindow(
  width: number,
  height: number,
  mats: {
    timber: THREE.MeshStandardMaterial;
    shutter: THREE.MeshStandardMaterial;
    glass: THREE.MeshStandardMaterial;
    skyBackdrop: THREE.MeshStandardMaterial;
    hillBackdrop: THREE.MeshStandardMaterial;
    sill: THREE.MeshStandardMaterial;
    herbPot: THREE.MeshStandardMaterial;
    herbLeaf: THREE.MeshStandardMaterial;
  },
  withHerbPot: boolean
): THREE.Group {
  const win = new THREE.Group();

  // Solid recessed timber surround (top, bottom, left, right)
  const border = 0.14;
  const depth = 0.34;
  const topBar = new THREE.Mesh(
    new THREE.BoxGeometry(width + border * 2, border, depth),
    mats.timber
  );
  topBar.position.set(0, height / 2 + border / 2, 0);
  const bottomBar = new THREE.Mesh(
    new THREE.BoxGeometry(width + border * 2, border, depth),
    mats.timber
  );
  bottomBar.position.set(0, -height / 2 - border / 2, 0);
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(border, height, depth), mats.timber);
  leftBar.position.set(-width / 2 - border / 2, 0, 0);
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(border, height, depth), mats.timber);
  rightBar.position.set(width / 2 + border / 2, 0, 0);
  win.add(topBar, bottomBar, leftBar, rightBar);

  // Solid exterior shadow-box backing (painted sky + rolling green hills — zero void see-through!)
  const backingSky = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.04, height + 0.04, 0.06),
    mats.skyBackdrop
  );
  backingSky.position.set(0, 0, -0.14);
  win.add(backingSky);

  const hillBack = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.98, height * 0.36, 0.04),
    mats.hillBackdrop
  );
  hillBack.position.set(0, -height * 0.31, -0.1);
  win.add(hillBack);

  const hillPeak = new THREE.Mesh(
    new THREE.ConeGeometry(width * 0.32, height * 0.32, 4),
    mats.hillBackdrop
  );
  hillPeak.scale.set(1.2, 1, 0.18);
  hillPeak.position.set(width * 0.16, -height * 0.14, -0.09);
  win.add(hillPeak);

  // Subtle translucent matte window glass plane recessed inside the frame
  const glassPane = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.025),
    mats.glass
  );
  glassPane.position.set(0, 0, 0.03);
  win.add(glassPane);

  // Wooden '+' cross-mullions (4 neat panes)
  const vMullion = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, height, 0.08),
    mats.timber
  );
  vMullion.position.set(0, 0, 0.05);
  const hMullion = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.065, 0.08),
    mats.timber
  );
  hMullion.position.set(0, 0.02, 0.05);
  win.add(vMullion, hMullion);

  // Deep interior wooden windowsill
  const sill = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.36, 0.09, 0.44),
    mats.sill
  );
  sill.position.set(0, -height / 2 - border + 0.02, 0.11);
  sill.castShadow = true;
  sill.receiveShadow = true;
  win.add(sill);

  // Signature green louvered wooden shutters seated cleanly beside the frame
  const shutterW = 0.46;
  const shutterH = height + border * 1.4;
  for (const side of [-1, 1]) {
    const shutter = new THREE.Mesh(
      new THREE.BoxGeometry(shutterW, shutterH, 0.075),
      mats.shutter
    );
    shutter.position.set(
      side * (width / 2 + border + shutterW / 2 - 0.04),
      0,
      0.16
    );
    shutter.rotation.y = side * -0.18;
    shutter.castShadow = true;
    win.add(shutter);

    // Subtle horizontal shutter slat trim
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(shutterW * 0.78, 0.045, 0.09),
      mats.timber
    );
    slat.position.set(
      side * (width / 2 + border + shutterW / 2 - 0.04),
      0,
      0.16
    );
    slat.rotation.y = side * -0.18;
    win.add(slat);
  }

  if (withHerbPot) {
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.075, 0.15, 7),
      mats.herbPot
    );
    pot.position.set(-width * 0.28, -height / 2 - border + 0.14, 0.22);
    const leaves = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.11, 0),
      mats.herbLeaf
    );
    leaves.scale.set(1.15, 0.82, 1.0);
    leaves.position.set(-width * 0.28, -height / 2 - border + 0.26, 0.22);
    win.add(pot, leaves);
  }

  return win;
}

/**
 * Zone 1 (Alpha P3): Casa de Mito — Aldea Brisa (warmly enclosed Tilarán timber home
 * & breezy cliff veranda). Built as 100% procedural composite Low Poly groups with
 * solid back/left/right walls, framed green-shuttered windows, ceiling rafters,
 * and exact furniture-to-collider alignment.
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

  // 1. Exterior cliff terrace & timber house foundation
  const houseGroup = new THREE.Group();
  houseGroup.name = 'casa_mito_structure';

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

  const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.14, 8.2), woodFloorMat);
  mainFloor.position.set(0, 0.07, 0.2);
  mainFloor.receiveShadow = true;
  houseGroup.add(mainFloor);

  // Subtle floorboard seam accents
  for (let i = -3; i <= 3; i += 1) {
    const seam = new THREE.Mesh(
      new THREE.BoxGeometry(9.05, 0.012, 0.045),
      plankAccentMat
    );
    seam.position.set(0, 0.145, i * 1.1);
    houseGroup.add(seam);
  }

  // Solid Back, Left, and Right plaster walls enclosing the room cleanly (z = -3.76 to z = +2.32)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(9.0, 3.65, 0.28), plasterWallMat);
  backWall.position.set(0, 1.92, -3.76);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  houseGroup.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.65, 6.24), plasterWallMat);
  leftWall.position.set(-4.46, 1.92, -0.72);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  houseGroup.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.65, 6.24), plasterWallMat);
  rightWall.position.set(4.46, 1.92, -0.72);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  houseGroup.add(rightWall);

  // Interior timber baseboards along all 3 walls
  const backBaseboard = new THREE.Mesh(
    new THREE.BoxGeometry(8.92, 0.22, 0.08),
    darkTimberMat
  );
  backBaseboard.position.set(0, 0.25, -3.59);
  const leftBaseboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.22, 6.08),
    darkTimberMat
  );
  leftBaseboard.position.set(-4.29, 0.25, -0.72);
  const rightBaseboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.22, 6.08),
    darkTimberMat
  );
  rightBaseboard.position.set(4.29, 0.25, -0.72);
  houseGroup.add(backBaseboard, leftBaseboard, rightBaseboard);

  // Front doorway side piers separating interior from front veranda (wide 4.1m center passage)
  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.26, 3.65, 0.28), plasterWallMat);
    pier.position.set(side * 3.25, 1.92, 2.32);
    pier.castShadow = true;
    pier.receiveShadow = true;
    houseGroup.add(pier);

    const pierJamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.65, 0.34), darkTimberMat);
    pierJamb.position.set(side * 2.1, 1.92, 2.32);
    houseGroup.add(pierJamb);
  }
  const doorwayHeader = new THREE.Mesh(
    new THREE.BoxGeometry(4.45, 0.52, 0.32),
    darkTimberMat
  );
  doorwayHeader.position.set(0, 3.48, 2.32);
  houseGroup.add(doorwayHeader);

  // Structural corner timber posts, side top beams & exposed ceiling rafters
  const postGeo = new THREE.BoxGeometry(0.32, 3.74, 0.32);
  const postCoords: readonly [number, number][] = [
    [-4.46, -3.76],
    [4.46, -3.76],
    [-4.46, 2.32],
    [4.46, 2.32],
    [-4.46, 4.2],
    [4.46, 4.2],
  ];
  for (const [px, pz] of postCoords) {
    const post = new THREE.Mesh(postGeo, darkTimberMat);
    post.position.set(px, 1.94, pz);
    post.castShadow = true;
    houseGroup.add(post);
  }

  const backBeam = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.26, 0.38), darkTimberMat);
  backBeam.position.set(0, 3.78, -3.76);
  const leftBeam = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 6.4), darkTimberMat);
  leftBeam.position.set(-4.46, 3.78, -0.72);
  const rightBeam = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 6.4), darkTimberMat);
  rightBeam.position.set(4.46, 3.78, -0.72);
  const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.26, 0.38), darkTimberMat);
  frontBeam.position.set(0, 3.78, 2.32);
  houseGroup.add(backBeam, leftBeam, rightBeam, frontBeam);

  // Subtle exposed interior rafters (rear half only so camera view stays unobstructed)
  for (const rz of [-2.4, -1.0]) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.16, 0.18), darkTimberMat);
    rafter.position.set(0, 3.68, rz);
    houseGroup.add(rafter);
  }

  const roofEave = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.18, 2.2), tealAccentMat);
  roofEave.position.set(0, 3.94, -3.0);
  roofEave.rotation.x = 0.16;
  roofEave.castShadow = true;
  houseGroup.add(roofEave);

  const windowMats = {
    timber: darkTimberMat,
    shutter: tealAccentMat,
    glass: windowGlassMat,
    skyBackdrop: windowSkyMat,
    hillBackdrop: windowHillMat,
    sill: woodFloorMat,
    herbPot: herbPotMat,
    herbLeaf: herbLeafMat,
  };

  // Recessed 4-pane green-shuttered back window above Darío's desk
  const backWindow = buildFramedWindow(1.88, 1.12, windowMats, true);
  backWindow.position.set(1.5, 2.24, -3.65);
  houseGroup.add(backWindow);

  // Matching recessed green-shuttered side window on the new right wall
  const rightWindow = buildFramedWindow(1.52, 1.06, windowMats, false);
  rightWindow.position.set(4.34, 2.24, -1.25);
  rightWindow.rotation.y = -Math.PI / 2;
  houseGroup.add(rightWindow);

  // Framed Archipelago Wall Map hanging on left wall above the bed
  const mapFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 1.48), darkTimberMat);
  mapFrame.position.set(-4.31, 2.28, -1.55);
  const mapCanvas = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.88, 1.3), parchmentMat);
  mapCanvas.position.set(-4.27, 2.28, -1.55);
  const mapIslandDot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.34), herbLeafMat);
  mapIslandDot.position.set(-4.24, 2.32, -1.48);
  houseGroup.add(mapFrame, mapCanvas, mapIslandDot);

  // Front veranda railing (opening toward Aldea Brisa)
  for (const sideX of [-2.85, 2.85]) {
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.12, 0.14), darkTimberMat);
    railTop.position.set(sideX, 1.05, 4.2);
    houseGroup.add(railTop);
    for (let i = -2; i <= 2; i += 1) {
      const baluster = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.9, 0.1),
        darkTimberMat
      );
      baluster.position.set(sideX + i * 0.62, 0.56, 4.2);
      houseGroup.add(baluster);
    }
  }

  // Woven centerpiece rug
  const rug = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.04, 2.6), rugMat);
  rug.position.set(0.1, 0.16, 0.35);
  rug.receiveShadow = true;
  houseGroup.add(rug);

  const rugBorder = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.045, 1.95), parchmentMat);
  rugBorder.position.set(0.1, 0.165, 0.35);
  houseGroup.add(rugBorder);

  // 2. Composite Study Desk + Darío's Expedition Map + Signal Crystal Cradle
  const deskGroup = new THREE.Group();
  deskGroup.position.set(1.5, 0.14, -2.5);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 1.15), darkTimberMat);
  deskTop.position.set(0, 0.84, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  const deskLegGeo = new THREE.BoxGeometry(0.12, 0.84, 0.12);
  for (const [lx, lz] of [
    [-1.12, -0.45],
    [1.12, -0.45],
    [-1.12, 0.45],
    [1.12, 0.45],
  ]) {
    const leg = new THREE.Mesh(deskLegGeo, darkTimberMat);
    leg.position.set(lx, 0.42, lz);
    leg.castShadow = true;
    deskGroup.add(leg);
  }

  // Unrolled archipelago map on desk
  const mapSheet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 0.72), parchmentMat);
  mapSheet.position.set(-0.25, 0.92, 0.04);
  mapSheet.rotation.y = 0.08;
  deskGroup.add(mapSheet);

  // Brass cradle & resonant Root-Net signal crystal
  const cradleBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 0.12, 8),
    brassMat
  );
  cradleBase.position.set(0.68, 0.96, -0.1);
  deskGroup.add(cradleBase);

  const signalShard = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    signalCrystalMat
  );
  signalShard.position.set(0.68, 1.32, -0.1);
  signalShard.scale.set(0.75, 1.35, 0.75);
  deskGroup.add(signalShard);

  // Desk stool tucked neatly in front of desk (world 1.35, -1.78)
  const stoolSeat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.25, 0.09, 8),
    woodFloorMat
  );
  stoolSeat.position.set(-0.15, 0.5, 0.72);
  deskGroup.add(stoolSeat);
  const stoolPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.16, 0.48, 6),
    darkTimberMat
  );
  stoolPedestal.position.set(-0.15, 0.24, 0.72);
  deskGroup.add(stoolPedestal);
  houseGroup.add(deskGroup);

  // 3. Composite Bunk Bed (left wall)
  const bedGroup = new THREE.Group();
  bedGroup.position.set(-3.1, 0.14, -1.6);
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.34, 2.75), darkTimberMat);
  bedFrame.position.set(0, 0.24, 0);
  bedFrame.castShadow = true;
  bedGroup.add(bedFrame);

  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.05, 0.14), darkTimberMat);
  headboard.position.set(0, 0.62, -1.34);
  headboard.castShadow = true;
  bedGroup.add(headboard);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.24, 2.52), parchmentMat);
  mattress.position.set(0, 0.5, 0.04);
  bedGroup.add(mattress);

  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.26, 1.65), tealAccentMat);
  blanket.position.set(0, 0.52, 0.48);
  bedGroup.add(blanket);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.18, 0.48), plasterWallMat);
  pillow.position.set(0, 0.68, -0.88);
  bedGroup.add(pillow);
  houseGroup.add(bedGroup);

  // 4. Bookshelf & Artifact Display
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-1.35, 0.14, -3.32);
  const shelfBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.15, 0.54), darkTimberMat);
  shelfBody.position.set(0, 1.075, 0);
  shelfBody.castShadow = true;
  shelfGroup.add(shelfBody);

  const bookColors = ['#c25b3f', '#20a89b', '#d98e32', '#4c73b8'];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.36, 0.34),
        new THREE.MeshStandardMaterial({
          color: bookColors[(row + col) % bookColors.length],
          roughness: 0.8,
          metalness: 0.04,
          flatShading: true,
        })
      );
      book.position.set(-0.42 + col * 0.28, 0.45 + row * 0.6, 0.08);
      shelfGroup.add(book);
    }
  }
  houseGroup.add(shelfGroup);

  // 5. Explorer Supply Chest against the new Right Wall (center 3.82, 0.35; size 0.86 x 1.32)
  const chestGroup = new THREE.Group();
  chestGroup.position.set(3.82, 0.14, 0.35);
  const chestBody = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.68, 1.3), darkTimberMat);
  chestBody.position.set(0, 0.34, 0);
  chestBody.castShadow = true;
  chestBody.receiveShadow = true;
  const chestLid = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 1.34), woodFloorMat);
  chestLid.position.set(0, 0.72, 0);
  chestLid.castShadow = true;
  const chestClasp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.16), brassMat);
  chestClasp.position.set(-0.43, 0.64, 0);
  chestGroup.add(chestBody, chestLid, chestClasp);
  houseGroup.add(chestGroup);

  // 6. Hanging Veranda Lantern (sways gently)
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

  // 7. Safe-point resonance pad on veranda threshold
  const safeRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 6, 16), brassMat);
  safeRing.rotation.x = Math.PI / 2;
  safeRing.position.set(0, 0.18, 3.2);
  houseGroup.add(safeRing);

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
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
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
    dummy.rotation.y = idx * 1.1;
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
      signalShard.position.y = 1.32 + Math.sin(elapsed * 2.2) * 0.06;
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
      return treeCount;
    },
    dispose(): void {
      // Geometry/material cleanup handled deterministically by WorldSceneManager + disposeScope
    },
  };
}
