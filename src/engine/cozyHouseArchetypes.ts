import * as THREE from 'three';
import {
  COZY_ARCH_PALETTE,
  COZY_ROOF_PALETTES,
  appendCozyArchedDoor,
  appendCozyBarrel,
  appendCozyClimbingVines,
  appendCozyConicalTurretRoof,
  appendCozyDormer,
  appendCozyHalfTimberWall,
  appendCozyHangingLantern,
  appendCozyHangingSign,
  appendCozyPerimeterGarden,
  appendCozyShingledRoof,
  appendCozyStoneChimney,
  appendCozyStoneFoundationAndStairs,
  appendCozyThatchedRoof,
  appendCozyWindowWithFlowerbox,
  appendCozyWoodenCrate,
  computeBuildingSiteGrounding,
  createCozyBuildingBuilder,
  type BuildingSiteGrounding,
  type CozyBuildingBuilder,
} from './cozyArchitectureKit';
import {
  appendTransformedColoredGeo,
  buildCozyStripedAwningGeometry,
} from './cozyBlock2Kit';

/**
 * Official 6 Cozy Low Poly House Archetypes ("Aldea Brisa · Casas" Art Direction Sheet):
 * 1. casa_protagonista — Terracotta shingled cottage, stone chimney, green door & shutters, pink garden
 * 2. casa_familiar     — Slate-blue roof, dual dormers, dual chimneys, central gable timber porch
 * 3. casa_balcon       — Moss-green roof, 2-story floral wooden balcony, cascading ivy vines & barrel
 * 4. casa_esquina      — Teal roof, octagonal corner turret, striped awning shop stall & hanging sign
 * 5. casa_jardin       — Golden wavy thatched roof, rose-framed arched door, wisteria pergola & garden bed
 * 6. casa_alta_atico   — 2.5-story charcoal slate roof, attic dormer, pitched porch & autumn climbing vines
 */
export type CozyHouseArchetypeId =
  | 'casa_protagonista'
  | 'casa_familiar'
  | 'casa_balcon'
  | 'casa_esquina'
  | 'casa_jardin'
  | 'casa_alta_atico';

export const COZY_HOUSE_ARCHETYPE_IDS: readonly CozyHouseArchetypeId[] = [
  'casa_protagonista',
  'casa_familiar',
  'casa_balcon',
  'casa_esquina',
  'casa_jardin',
  'casa_alta_atico',
] as const;

export interface CozyHouseBuildSpec {
  readonly archetype: CozyHouseArchetypeId;
  readonly x: number;
  readonly z: number;
  readonly rotY: number;
  readonly groundHeightAt: (wx: number, wz: number) => number;
}

export interface CozyHouseBuildResult {
  readonly grounding: BuildingSiteGrounding;
  readonly footprintRadius: number;
}

function appendStreetLanternPost(b: CozyBuildingBuilder, lx: number, lz: number): void {
  b.pushOnGround(
    new THREE.CylinderGeometry(0.14, 0.18, 0.34, 6),
    COZY_ARCH_PALETTE.stoneMid,
    lx,
    0.16,
    lz
  );
  b.pushOnGround(
    new THREE.CylinderGeometry(0.055, 0.065, 2.05, 6),
    COZY_ARCH_PALETTE.ironDark,
    lx,
    1.28,
    lz
  );
  b.pushOnGround(
    new THREE.CylinderGeometry(0.14, 0.11, 0.24, 6),
    COZY_ARCH_PALETTE.windowAmber,
    lx,
    2.38,
    lz
  );
  b.pushOnGround(
    new THREE.ConeGeometry(0.22, 0.18, 6),
    COZY_ARCH_PALETTE.ironDark,
    lx,
    2.58,
    lz
  );
}

/**
 * 1. Casa del Protagonista (Casa de Mito)
 */
function buildCasaProtagonista(b: CozyBuildingBuilder): void {
  const w = 3.85;
  const d = 3.15;
  const h = 2.28;
  const gableH = 1.48;

  appendCozyStoneFoundationAndStairs(b, {
    width: w,
    depth: d,
    doorOffsetX: 0.72,
    stairWidth: 1.25,
  });
  appendCozyHalfTimberWall(b, {
    width: w,
    height: h,
    depth: d,
    gableHeight: gableH,
    wallHex: COZY_ARCH_PALETTE.plasterCream,
  });
  appendCozyShingledRoof(b, {
    width: w,
    depth: d,
    eaveY: h,
    peakHeight: gableH,
    style: 'terracotta',
    overhangX: 0.44,
    overhangZ: 0.42,
  });

  // Stone chimney on rear-right roof slope
  appendCozyStoneChimney(b, {
    lx: 0.92,
    baseY: h + 0.55,
    lz: -0.72,
    height: 1.65,
    width: 0.62,
  });

  // Front green recessed door on right + shuttered window with pink flowerbox on left
  appendCozyArchedDoor(b, {
    lx: 0.72,
    lz: d * 0.5 + 0.02,
    width: 0.96,
    height: 1.64,
    doorHex: COZY_ARCH_PALETTE.doorGreen,
  });
  appendCozyWindowWithFlowerbox(b, {
    lx: -0.82,
    ly: 1.15,
    lz: d * 0.5 + 0.02,
    width: 0.88,
    height: 0.84,
    shutterHex: COZY_ARCH_PALETTE.shutterGreen,
    flowerHex: COZY_ARCH_PALETTE.rosePink,
  });

  // Side windows on left & right walls
  appendCozyWindowWithFlowerbox(b, {
    lx: -(w * 0.5 + 0.02),
    ly: 1.18,
    lz: 0,
    width: 0.82,
    height: 0.78,
    localRotY: -Math.PI * 0.5,
    flowerHex: COZY_ARCH_PALETTE.flowerYellow,
  });
  appendCozyWindowWithFlowerbox(b, {
    lx: w * 0.5 + 0.02,
    ly: 1.18,
    lz: -0.25,
    width: 0.82,
    height: 0.78,
    localRotY: Math.PI * 0.5,
    flowerHex: COZY_ARCH_PALETTE.rosePink,
  });

  // Warm hanging wrought-iron lantern beside entrance
  appendCozyHangingLantern(b, 1.54, 1.68, d * 0.5 + 0.06);

  // Low wooden fence & pink flowering shrubs seated on terrain
  appendCozyPerimeterGarden(b, {
    halfWidth: w * 0.5,
    halfDepth: d * 0.5,
    flowerHex: COZY_ARCH_PALETTE.rosePink,
    includeFence: true,
  });
}

/**
 * 2. Casa Familiar (Slate-blue shingled roof, dual dormers, dual chimneys, central gable porch)
 */
function buildCasaFamiliar(b: CozyBuildingBuilder): void {
  const w = 4.25;
  const d = 3.2;
  const h = 2.25;
  const gableH = 1.55;

  appendCozyStoneFoundationAndStairs(b, {
    width: w,
    depth: d,
    doorOffsetX: 0,
    stairWidth: 1.48,
  });
  appendCozyHalfTimberWall(b, {
    width: w,
    height: h,
    depth: d,
    gableHeight: gableH,
    wallHex: COZY_ARCH_PALETTE.plasterWarm,
  });
  // Rotate roof 90° so the long shingled face faces the front with twin dormers
  appendCozyShingledRoof(b, {
    width: d,
    depth: w,
    eaveY: h,
    peakHeight: gableH,
    style: 'slateBlue',
    overhangX: 0.42,
    overhangZ: 0.38,
    localRotY: Math.PI * 0.5,
  });

  // Dual roof dormers facing front (+Z)
  appendCozyDormer(b, { lx: -1.08, baseY: h + 0.36, lz: 1.05, style: 'slateBlue' });
  appendCozyDormer(b, { lx: 1.08, baseY: h + 0.36, lz: 1.05, style: 'slateBlue' });

  // Dual flanking stone chimneys
  appendCozyStoneChimney(b, {
    lx: -1.68,
    baseY: h + 0.55,
    lz: -0.35,
    height: 1.75,
    width: 0.58,
  });
  appendCozyStoneChimney(b, {
    lx: 1.68,
    baseY: h + 0.55,
    lz: -0.35,
    height: 1.75,
    width: 0.58,
  });

  // Central timber gable entrance porch over green door
  const porchZ = d * 0.5 + 0.48;
  for (const px of [-0.74, 0.74]) {
    b.pushBox(0.15, 1.85, 0.15, COZY_ARCH_PALETTE.timberMid, px, 0.92, porchZ);
  }
  const pSlopeAngle = Math.atan2(0.62, 0.96);
  const pSlopeLen = Math.hypot(1.06, 0.68);
  for (const side of [-1, 1]) {
    b.pushBox(
      pSlopeLen,
      0.11,
      1.18,
      COZY_ROOF_PALETTES.slateBlue.base,
      side * 0.48,
      2.14,
      d * 0.5 + 0.32,
      0,
      0,
      -side * pSlopeAngle
    );
  }
  appendCozyArchedDoor(b, {
    lx: 0,
    lz: d * 0.5 + 0.02,
    width: 0.94,
    height: 1.62,
    doorHex: COZY_ARCH_PALETTE.doorGreen,
  });
  appendCozyHangingLantern(b, 0, 1.98, d * 0.5 + 0.36);

  // Symmetrical front shuttered windows with flowerboxes
  appendCozyWindowWithFlowerbox(b, {
    lx: -1.42,
    ly: 1.12,
    lz: d * 0.5 + 0.02,
    width: 0.82,
    height: 0.8,
    flowerHex: COZY_ARCH_PALETTE.flowerYellow,
  });
  appendCozyWindowWithFlowerbox(b, {
    lx: 1.42,
    ly: 1.12,
    lz: d * 0.5 + 0.02,
    width: 0.82,
    height: 0.8,
    flowerHex: COZY_ARCH_PALETTE.rosePink,
  });

  appendCozyPerimeterGarden(b, {
    halfWidth: w * 0.5,
    halfDepth: d * 0.5,
    flowerHex: COZY_ARCH_PALETTE.flowerYellow,
    includeFence: true,
  });
}

/**
 * 3. Casa con Balcón (Moss-green shingled roof, 2nd-floor floral balcony, cascading ivy & barrel)
 */
function buildCasaBalcon(b: CozyBuildingBuilder): void {
  const w = 3.75;
  const d = 3.25;
  const h = 3.55;
  const gableH = 1.48;

  appendCozyStoneFoundationAndStairs(b, {
    width: w,
    depth: d,
    doorOffsetX: 0.82,
    stairWidth: 1.2,
  });
  appendCozyHalfTimberWall(b, {
    width: w,
    height: h,
    depth: d,
    gableHeight: gableH,
    wallHex: '#f3ead2',
    includeMidBand: true,
  });
  appendCozyShingledRoof(b, {
    width: w,
    depth: d,
    eaveY: h,
    peakHeight: gableH,
    style: 'mossGreen',
    overhangX: 0.48,
    overhangZ: 0.44,
  });

  // Side dormer & chimney
  appendCozyStoneChimney(b, {
    lx: -0.95,
    baseY: h + 0.55,
    lz: -0.78,
    height: 1.6,
    width: 0.58,
  });

  // Ground-floor window + side entrance door
  appendCozyWindowWithFlowerbox(b, {
    lx: -0.68,
    ly: 1.05,
    lz: d * 0.5 + 0.02,
    width: 0.96,
    height: 0.84,
    flowerHex: COZY_ARCH_PALETTE.flowerYellow,
  });
  appendCozyArchedDoor(b, {
    lx: 0.88,
    lz: d * 0.5 + 0.02,
    width: 0.88,
    height: 1.56,
    doorHex: COZY_ARCH_PALETTE.doorWood,
  });

  // 2nd-floor protruding wooden balcony overflowing with flowers
  const balY = 1.98;
  const balW = 2.68;
  const balD = 0.82;
  const balZ = d * 0.5 + balD * 0.5;
  b.pushBox(balW, 0.14, balD, COZY_ARCH_PALETTE.timberMid, -0.18, balY, balZ);
  // Diagonal support corbels under balcony deck
  for (const bx of [-1.25, 0.88]) {
    b.pushBox(
      0.14,
      0.56,
      0.14,
      COZY_ARCH_PALETTE.timberDark,
      bx,
      balY - 0.3,
      d * 0.5 + 0.34,
      0.52
    );
  }
  // Balcony corner posts & top rail + balusters
  for (const bx of [-1.46, 1.1]) {
    b.pushBox(
      0.14,
      0.86,
      0.14,
      COZY_ARCH_PALETTE.timberDark,
      bx,
      balY + 0.46,
      d * 0.5 + balD - 0.06
    );
  }
  b.pushBox(
    balW,
    0.1,
    0.12,
    COZY_ARCH_PALETTE.timberLight,
    -0.18,
    balY + 0.86,
    d * 0.5 + balD - 0.06
  );
  for (let i = 0; i < 6; i += 1) {
    const px = -1.2 + i * 0.42;
    b.pushBox(
      0.08,
      0.72,
      0.08,
      COZY_ARCH_PALETTE.timberMid,
      px,
      balY + 0.44,
      d * 0.5 + balD - 0.06
    );
    // Colorful flower cluster along balcony rail
    b.push(
      new THREE.OctahedronGeometry(0.17, 0),
      i % 2 === 0 ? COZY_ARCH_PALETTE.rosePink : COZY_ARCH_PALETTE.flowerYellow,
      px,
      balY + 0.94,
      d * 0.5 + balD - 0.04
    );
  }

  // Upper balcony double window & hanging lantern
  appendCozyWindowWithFlowerbox(b, {
    lx: -0.18,
    ly: 2.75,
    lz: d * 0.5 + 0.02,
    width: 1.06,
    height: 0.9,
    withFlowerbox: false,
  });
  appendCozyHangingLantern(b, -1.35, 3.12, d * 0.5 + 0.18);

  // Cascading green ivy vines draping from roof down balcony & facade
  appendCozyClimbingVines(b, {
    lx: -1.62,
    startY: 3.45,
    lz: d * 0.5 + 0.14,
    length: 2.6,
    kind: 'ivy',
  });
  appendCozyClimbingVines(b, {
    lx: 1.08,
    startY: 2.75,
    lz: d * 0.5 + 0.24,
    length: 2.2,
    kind: 'ivy',
  });

  // Ground-seated barrel & garden
  appendCozyBarrel(b, -1.65, d * 0.5 + 0.45);
  appendCozyPerimeterGarden(b, {
    halfWidth: w * 0.5,
    halfDepth: d * 0.5,
    flowerHex: COZY_ARCH_PALETTE.wisteriaPurple,
    includeFence: true,
  });
}

/**
 * 4. Casa de Esquina (Teal roof, octagonal corner turret, striped awning shop display & sign)
 */
function buildCasaEsquina(b: CozyBuildingBuilder): void {
  const w = 3.75;
  const d = 3.2;
  const h = 2.68;
  const gableH = 1.48;

  appendCozyStoneFoundationAndStairs(b, {
    width: w + 0.35,
    depth: d + 0.2,
    doorOffsetX: 1.28,
    stairWidth: 1.15,
  });
  appendCozyHalfTimberWall(b, {
    width: w,
    height: h,
    depth: d,
    gableHeight: gableH,
    wallHex: '#f5ebd6',
  });
  appendCozyShingledRoof(b, {
    width: w,
    depth: d,
    eaveY: h,
    peakHeight: gableH,
    style: 'teal',
    overhangX: 0.42,
    overhangZ: 0.4,
  });

  // Octagonal Corner Turret on front-right (+X, +Z) with conical teal roof & golden finial
  const tx = 1.45;
  const tz = 1.18;
  const turretH = 3.35;
  b.push(
    new THREE.CylinderGeometry(0.96, 1.02, turretH, 8),
    '#f6eedb',
    tx,
    turretH * 0.5,
    tz
  );
  // Turret stone belt course
  b.push(
    new THREE.CylinderGeometry(1.06, 1.06, 0.14, 8),
    COZY_ARCH_PALETTE.stoneLight,
    tx,
    1.95,
    tz
  );
  appendCozyConicalTurretRoof(b, {
    lx: tx,
    baseY: turretH - 0.05,
    lz: tz,
    radius: 1.08,
    height: 1.62,
    style: 'teal',
    segments: 8,
  });

  // Arched teal turret doorway + upper turret window
  appendCozyArchedDoor(b, {
    lx: tx,
    lz: tz + 0.94,
    width: 0.84,
    height: 1.56,
    doorHex: COZY_ARCH_PALETTE.doorTeal,
  });
  appendCozyWindowWithFlowerbox(b, {
    lx: tx,
    ly: 2.65,
    lz: tz + 0.94,
    width: 0.68,
    height: 0.68,
    withShutters: false,
    flowerHex: COZY_ARCH_PALETTE.rosePink,
  });

  // Striped teal/cream shop awning & outdoor display shelf with golden honey jars
  const awningGeo = buildCozyStripedAwningGeometry({
    width: 2.1,
    projection: 0.92,
    drop: 0.44,
    stripeCount: 6,
    stripeColorA: COZY_ROOF_PALETTES.teal.base,
    stripeColorB: COZY_ARCH_PALETTE.plasterCream,
    includeBrackets: true,
  });
  const awningWorld = new THREE.Group();
  void awningWorld;
  const { wx, wz } = b.localToWorldXZ(-0.55, d * 0.5 + 0.04);
  appendTransformedColoredGeo(b.bucket, awningGeo, wx, b.originY + 1.88, wz, b.rotY);

  // Display counter + jars under awning
  b.pushBox(1.88, 0.78, 0.54, COZY_ARCH_PALETTE.timberMid, -0.58, 0.42, d * 0.5 + 0.34);
  b.pushBox(1.96, 0.08, 0.62, COZY_ARCH_PALETTE.timberLight, -0.58, 0.84, d * 0.5 + 0.34);
  for (let i = 0; i < 4; i += 1) {
    b.push(
      new THREE.CylinderGeometry(0.08, 0.09, 0.2, 6),
      i % 2 === 0 ? COZY_ARCH_PALETTE.brassGold : COZY_ARCH_PALETTE.terracottaPot,
      -1.22 + i * 0.42,
      0.98,
      d * 0.5 + 0.34
    );
  }

  // Upper gable window, hanging shop sign, wall lantern & street lamp
  appendCozyWindowWithFlowerbox(b, {
    lx: -0.58,
    ly: 2.88,
    lz: d * 0.5 + 0.02,
    width: 0.76,
    height: 0.72,
    withShutters: false,
    flowerHex: COZY_ARCH_PALETTE.flowerYellow,
  });
  appendCozyHangingLantern(b, 0.44, 1.72, d * 0.5 + 0.08);
  appendCozyHangingSign(b, tx + 0.82, 1.95, tz + 0.15, COZY_ARCH_PALETTE.brassGold);
  appendStreetLanternPost(b, -(w * 0.5 + 0.72), d * 0.5 + 0.65);

  appendCozyPerimeterGarden(b, {
    halfWidth: w * 0.5,
    halfDepth: d * 0.5,
    flowerHex: COZY_ARCH_PALETTE.flowerYellow,
    includeFence: false,
  });
}

/**
 * 5. Casa de Jardín (Wavy golden thatched roof, rose arch door, purple wisteria pergola & veggie bed)
 */
function buildCasaJardin(b: CozyBuildingBuilder): void {
  const w = 3.85;
  const d = 3.15;
  const h = 2.2;
  const gableH = 1.55;

  appendCozyStoneFoundationAndStairs(b, {
    width: w,
    depth: d,
    doorOffsetX: -0.45,
    stairWidth: 1.25,
  });
  appendCozyHalfTimberWall(b, {
    width: w,
    height: h,
    depth: d,
    gableHeight: gableH,
    wallHex: '#f7eedb',
  });
  appendCozyThatchedRoof(b, {
    width: w,
    depth: d,
    eaveY: h,
    peakHeight: gableH,
  });

  // Stone chimney rising through thatched roof
  appendCozyStoneChimney(b, {
    lx: -0.95,
    baseY: h + 0.65,
    lz: -0.58,
    height: 1.65,
    width: 0.62,
  });

  // Arched wooden door framed by pink climbing roses
  appendCozyArchedDoor(b, {
    lx: -0.45,
    lz: d * 0.5 + 0.02,
    width: 0.96,
    height: 1.62,
    doorHex: COZY_ARCH_PALETTE.doorWood,
  });
  appendCozyClimbingVines(b, {
    lx: -1.1,
    startY: 1.95,
    lz: d * 0.5 + 0.14,
    length: 1.7,
    kind: 'roses',
  });
  appendCozyClimbingVines(b, {
    lx: 0.2,
    startY: 1.95,
    lz: d * 0.5 + 0.14,
    length: 1.7,
    kind: 'roses',
  });
  // Rose crown over door arch
  for (let i = 0; i < 4; i += 1) {
    b.push(
      new THREE.OctahedronGeometry(0.15, 0),
      i % 2 === 0 ? COZY_ARCH_PALETTE.rosePink : COZY_ARCH_PALETTE.vineGreen,
      -0.88 + i * 0.28,
      1.98 + Math.sin((i / 3) * Math.PI) * 0.16,
      d * 0.5 + 0.16
    );
  }

  // Front window with green shutters & flowerbox
  appendCozyWindowWithFlowerbox(b, {
    lx: 1.05,
    ly: 1.15,
    lz: d * 0.5 + 0.02,
    width: 0.84,
    height: 0.8,
    flowerHex: COZY_ARCH_PALETTE.flowerYellow,
  });
  appendCozyHangingLantern(b, 0.25, 1.56, d * 0.5 + 0.1);

  // Side timber pergola on +X with hanging purple wisteria & raised vegetable garden bed
  const px0 = w * 0.5 + 0.12;
  const px1 = w * 0.5 + 1.55;
  for (const px of [px0, px1]) {
    for (const pz of [-0.75, 0.85]) {
      b.pushOnGround(
        new THREE.BoxGeometry(0.14, 2.05, 0.14),
        COZY_ARCH_PALETTE.timberMid,
        px,
        1.0,
        pz
      );
    }
  }
  for (const pz of [-0.75, -0.22, 0.32, 0.85]) {
    b.pushBox(
      1.62,
      0.11,
      0.11,
      COZY_ARCH_PALETTE.timberLight,
      (px0 + px1) * 0.5,
      2.02,
      pz
    );
    // Hanging purple wisteria clusters
    b.push(
      new THREE.ConeGeometry(0.16, 0.55, 6),
      COZY_ARCH_PALETTE.wisteriaPurple,
      px1 - 0.28,
      1.72,
      pz,
      Math.PI
    );
    b.push(
      new THREE.OctahedronGeometry(0.24, 0),
      COZY_ARCH_PALETTE.vineGreen,
      (px0 + px1) * 0.5,
      2.18,
      pz
    );
  }
  // Raised wooden garden bed with sculpted Low Poly cabbages under the wisteria pergola
  const bedCx = (px0 + px1) * 0.5;
  b.pushOnGround(
    new THREE.BoxGeometry(1.18, 0.34, 1.38),
    COZY_ARCH_PALETTE.timberMid,
    bedCx,
    0.16,
    0.05
  );
  b.pushOnGround(new THREE.BoxGeometry(1.04, 0.08, 1.24), '#6f4c30', bedCx, 0.32, 0.05);
  for (const gx of [-0.26, 0.26]) {
    for (const gz of [-0.34, 0.05, 0.44]) {
      b.pushOnGround(
        new THREE.OctahedronGeometry(0.18, 0),
        gz === 0.05 ? COZY_ARCH_PALETTE.bushLight : COZY_ARCH_PALETTE.vineGreen,
        bedCx + gx,
        0.44,
        gz
      );
    }
  }

  appendCozyPerimeterGarden(b, {
    halfWidth: w * 0.5,
    halfDepth: d * 0.5,
    flowerHex: COZY_ARCH_PALETTE.rosePink,
    includeFence: true,
  });
}

/**
 * 6. Casa Alta / Ático (2.5-story charcoal-slate roof, attic dormer, pitched porch & autumn vines)
 */
function buildCasaAltaAtico(b: CozyBuildingBuilder): void {
  const w = 3.55;
  const d = 3.15;
  const h = 3.85;
  const gableH = 1.65;

  appendCozyStoneFoundationAndStairs(b, {
    width: w,
    depth: d,
    doorOffsetX: -0.52,
    stairWidth: 1.22,
  });
  appendCozyHalfTimberWall(b, {
    width: w,
    height: h,
    depth: d,
    gableHeight: gableH,
    wallHex: '#f4e8d2',
    includeMidBand: true,
  });
  appendCozyShingledRoof(b, {
    width: w,
    depth: d,
    eaveY: h,
    peakHeight: gableH,
    style: 'charcoal',
    overhangX: 0.44,
    overhangZ: 0.42,
  });

  // Attic dormer & tall rear chimney
  appendCozyDormer(b, { lx: -0.42, baseY: h + 0.35, lz: 1.05, style: 'charcoal' });
  appendCozyStoneChimney(b, {
    lx: 1.15,
    baseY: h + 0.55,
    lz: -0.65,
    height: 1.85,
    width: 0.62,
  });

  // Ground-floor pitched entrance porch on left
  for (const px of [-1.18, 0.14]) {
    b.pushBox(0.14, 1.8, 0.14, COZY_ARCH_PALETTE.timberDark, px, 0.9, d * 0.5 + 0.46);
  }
  const pAngle = Math.atan2(0.58, 0.85);
  for (const side of [-1, 1]) {
    b.pushBox(
      1.02,
      0.1,
      1.1,
      COZY_ROOF_PALETTES.charcoal.base,
      -0.52 + side * 0.42,
      2.06,
      d * 0.5 + 0.3,
      0,
      0,
      -side * pAngle
    );
  }
  appendCozyArchedDoor(b, {
    lx: -0.52,
    lz: d * 0.5 + 0.02,
    width: 0.9,
    height: 1.58,
    doorHex: COZY_ARCH_PALETTE.doorWood,
  });
  appendCozyHangingLantern(b, -1.16, 1.56, d * 0.5 + 0.32);

  // Stacked vertical windows on floors 1 & 2
  appendCozyWindowWithFlowerbox(b, {
    lx: 0.95,
    ly: 1.12,
    lz: d * 0.5 + 0.02,
    width: 0.78,
    height: 0.78,
    flowerHex: COZY_ARCH_PALETTE.autumnOrange,
  });
  appendCozyWindowWithFlowerbox(b, {
    lx: -0.52,
    ly: 2.95,
    lz: d * 0.5 + 0.02,
    width: 0.86,
    height: 0.82,
    flowerHex: COZY_ARCH_PALETTE.flowerYellow,
  });
  appendCozyWindowWithFlowerbox(b, {
    lx: 0.95,
    ly: 2.95,
    lz: d * 0.5 + 0.02,
    width: 0.78,
    height: 0.78,
    withShutters: false,
    flowerHex: COZY_ARCH_PALETTE.rosePink,
  });

  // Autumn-orange climbing vine up the center post + crate + street lamp
  appendCozyClimbingVines(b, {
    lx: 0.32,
    startY: 2.55,
    lz: d * 0.5 + 0.14,
    length: 2.25,
    kind: 'autumn',
  });
  appendCozyWoodenCrate(b, 1.48, d * 0.5 + 0.52, 0.48);
  appendStreetLanternPost(b, w * 0.5 + 0.75, d * 0.5 + 0.42);

  appendCozyPerimeterGarden(b, {
    halfWidth: w * 0.5,
    halfDepth: d * 0.5,
    flowerHex: COZY_ARCH_PALETTE.autumnOrange,
    includeFence: true,
  });
}

const ARCHETYPE_FOOTPRINTS: Readonly<
  Record<
    CozyHouseArchetypeId,
    { readonly width: number; readonly depth: number; readonly radius: number }
  >
> = {
  casa_protagonista: { width: 3.85, depth: 3.15, radius: 2.35 },
  casa_familiar: { width: 4.25, depth: 3.2, radius: 2.45 },
  casa_balcon: { width: 3.75, depth: 3.25, radius: 2.3 },
  casa_esquina: { width: 4.1, depth: 3.4, radius: 2.45 },
  casa_jardin: { width: 3.85, depth: 3.15, radius: 2.4 },
  casa_alta_atico: { width: 3.55, depth: 3.15, radius: 2.2 },
};

/**
 * Builds any of the 6 Cozy Low Poly house archetypes directly into a shared
 * vertex-colored geometry bucket with 9-point adaptive slope grounding.
 */
export function appendCozyHouseArchetype(
  bucket: THREE.BufferGeometry[],
  spec: CozyHouseBuildSpec
): CozyHouseBuildResult {
  const fp = ARCHETYPE_FOOTPRINTS[spec.archetype];
  const grounding = computeBuildingSiteGrounding({
    x: spec.x,
    z: spec.z,
    rotY: spec.rotY,
    width: fp.width,
    depth: fp.depth,
    stairProjection: 1.05,
    plinthHeight: 0.4,
    groundHeightAt: spec.groundHeightAt,
  });

  const builder = createCozyBuildingBuilder({
    x: spec.x,
    z: spec.z,
    rotY: spec.rotY,
    grounding,
    groundHeightAt: spec.groundHeightAt,
    bucket,
  });

  switch (spec.archetype) {
    case 'casa_protagonista':
      buildCasaProtagonista(builder);
      break;
    case 'casa_familiar':
      buildCasaFamiliar(builder);
      break;
    case 'casa_balcon':
      buildCasaBalcon(builder);
      break;
    case 'casa_esquina':
      buildCasaEsquina(builder);
      break;
    case 'casa_jardin':
      buildCasaJardin(builder);
      break;
    case 'casa_alta_atico':
      buildCasaAltaAtico(builder);
      break;
  }

  return {
    grounding,
    footprintRadius: fp.radius,
  };
}
