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
 * Official 6 Cozy Low Poly Civic Buildings ("Aldea Brisa · Edificios" Art Direction Sheet):
 * 1. iglesia_aldea           — Village Church with side stone bell tower, slate spire, rosette & arched double doors
 * 2. taller_oficios          — Moss-roofed Artisan Workshop with open timber forge bay, workbench, anvil & lumber
 * 3. laboratorio_observatorio — Slate observatory dome with brass telescope, crystal greenhouse wing & astrolabe
 * 4. taller_inventos         — Curved copper barrel-roof Inventor Workshop with gears, wind turbine, boiler & dish
 * 5. posada_comunal          — 2-story slate Inn with round corner turret, floral balcony & outdoor café umbrellas
 * 6. biblioteca_archivo      — Grand stone & teal-roofed Library with golden cupola, arched book window & wisteria
 */
export type CozyCivicBuildingId =
  | 'iglesia_aldea'
  | 'taller_oficios'
  | 'laboratorio_observatorio'
  | 'taller_inventos'
  | 'posada_comunal'
  | 'biblioteca_archivo';

export const COZY_CIVIC_BUILDING_IDS: readonly CozyCivicBuildingId[] = [
  'iglesia_aldea',
  'taller_oficios',
  'laboratorio_observatorio',
  'taller_inventos',
  'posada_comunal',
  'biblioteca_archivo',
] as const;

export interface CozyCivicBuildSpec {
  readonly archetype: CozyCivicBuildingId;
  readonly x: number;
  readonly z: number;
  readonly rotY: number;
  readonly groundHeightAt: (wx: number, wz: number) => number;
}

export interface CozyCivicBuildResult {
  readonly grounding: BuildingSiteGrounding;
  readonly footprintRadius: number;
  /** World-space anchor for mounting the polychrome stained-glass rosette on `iglesia_aldea`. */
  readonly rosetteAnchor?: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
  };
}

/**
 * 1. Iglesia de la Aldea (Village Church — replaces legacy flat chapel at +4.6, -10.4)
 */
function buildIglesiaAldea(b: CozyBuildingBuilder): {
  readonly rosetteLocalX: number;
  readonly rosetteLocalY: number;
  readonly rosetteLocalZ: number;
} {
  const w = 3.95;
  const d = 4.45;
  const h = 2.58;
  const gableH = 1.62;

  // Deep 9-point grounded masonry plinth & adaptive stone entrance stairs
  appendCozyStoneFoundationAndStairs(b, {
    width: w,
    depth: d,
    doorOffsetX: 0.25,
    stairWidth: 1.72,
  });

  // Main warm cream nave walls (omit front gable braces so polychrome rosette sits cleanly on cream plaster!)
  appendCozyHalfTimberWall(b, {
    width: w,
    height: h,
    depth: d,
    gableHeight: gableH,
    omitFrontGableBraces: true,
    wallHex: COZY_ARCH_PALETTE.plasterCream,
  });

  // Slate-blue sculpted shingled roof with tucked under-eave rafters (zero poking rafters!)
  appendCozyShingledRoof(b, {
    width: w,
    depth: d,
    eaveY: h,
    peakHeight: gableH,
    style: 'slateBlue',
    overhangX: 0.44,
    overhangZ: 0.42,
  });

  // Side-integrated Stone Bell Tower positioned cleanly outside the left roof slope (-X corner)
  const tx = -(w * 0.5 + 0.52);
  const tz = 1.28;
  const towerBaseW = 1.22;
  const towerH = 4.25;
  const skirtBottom = b.grounding.localSkirtBottomY;
  const towerFullH = towerH - skirtBottom;
  // Stone plinth base around tower bottom + warm cream tower shaft
  b.pushBox(
    towerBaseW + 0.2,
    Math.max(0.7, 0.12 - skirtBottom),
    towerBaseW + 0.2,
    COZY_ARCH_PALETTE.stoneMid,
    tx,
    skirtBottom + Math.max(0.7, 0.12 - skirtBottom) * 0.5,
    tz
  );
  b.pushBox(
    towerBaseW,
    towerFullH,
    towerBaseW,
    COZY_ARCH_PALETTE.plasterWarm,
    tx,
    skirtBottom + towerFullH * 0.5,
    tz
  );
  // Sculpted stone corner quoins & mid stone belt band so tower shaft looks handcrafted
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const qy of [0.55, 2.35]) {
        b.pushBox(
          0.22,
          0.28,
          0.22,
          qy > 1.5 ? COZY_ARCH_PALETTE.stoneLight : COZY_ARCH_PALETTE.stoneMid,
          tx + sx * (towerBaseW * 0.5 - 0.02),
          qy,
          tz + sz * (towerBaseW * 0.5 - 0.02)
        );
      }
    }
  }
  // Tower lancet window seated cleanly BELOW the main roof eave (never clipped!)
  appendCozyWindowWithFlowerbox(b, {
    lx: tx,
    ly: 1.56,
    lz: tz + towerBaseW * 0.5 + 0.02,
    width: 0.44,
    height: 0.82,
    withShutters: false,
    withFlowerbox: false,
  });
  // Stone corner quoins & horizontal molding bands on bell tower
  b.pushBox(
    towerBaseW + 0.14,
    0.16,
    towerBaseW + 0.14,
    COZY_ARCH_PALETTE.stoneLight,
    tx,
    2.95,
    tz
  );
  b.pushBox(
    towerBaseW + 0.16,
    0.16,
    towerBaseW + 0.16,
    COZY_ARCH_PALETTE.stoneLight,
    tx,
    towerH,
    tz
  );
  // Open belfry chamber with 4 corner stone piers & golden bell hanging inside
  const belfryBaseY = towerH + 0.08;
  const belfryH = 1.05;
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-0.46, 0.46]) {
      b.pushBox(
        0.22,
        belfryH,
        0.22,
        COZY_ARCH_PALETTE.stoneLight,
        tx + sx,
        belfryBaseY + belfryH * 0.5,
        tz + sz
      );
    }
  }
  b.pushBox(
    0.95,
    0.1,
    0.12,
    COZY_ARCH_PALETTE.timberDark,
    tx,
    belfryBaseY + belfryH - 0.16,
    tz
  );
  b.push(
    new THREE.ConeGeometry(0.28, 0.44, 6),
    COZY_ARCH_PALETTE.brassGold,
    tx,
    belfryBaseY + 0.48,
    tz
  );
  // Slate-blue conical spire + golden weathervane finial
  appendCozyConicalTurretRoof(b, {
    lx: tx,
    baseY: belfryBaseY + belfryH - 0.04,
    lz: tz,
    radius: 0.96,
    height: 1.58,
    style: 'slateBlue',
    segments: 4,
  });
  b.pushBox(
    0.06,
    0.52,
    0.06,
    COZY_ARCH_PALETTE.brassGold,
    tx,
    belfryBaseY + belfryH + 1.82,
    tz
  );
  b.pushBox(
    0.36,
    0.06,
    0.06,
    COZY_ARCH_PALETTE.brassGold,
    tx,
    belfryBaseY + belfryH + 1.94,
    tz
  );

  // Front arched double doors with stone voussoirs & twin warm hanging lanterns
  appendCozyArchedDoor(b, {
    lx: 0.25,
    lz: d * 0.5 + 0.02,
    width: 1.28,
    height: 1.84,
    doorHex: COZY_ARCH_PALETTE.doorWood,
    doubleDoor: true,
  });
  appendCozyHangingLantern(b, -0.86, 1.56, d * 0.5 + 0.06);
  appendCozyHangingLantern(b, 1.36, 1.56, d * 0.5 + 0.06);

  // Side arched windows along right & left nave walls
  for (const wz of [-1.05, 0.65]) {
    appendCozyWindowWithFlowerbox(b, {
      lx: w * 0.5 + 0.02,
      ly: 1.38,
      lz: wz,
      width: 0.72,
      height: 1.04,
      localRotY: Math.PI * 0.5,
      withShutters: false,
      withFlowerbox: false,
    });
    appendCozyWindowWithFlowerbox(b, {
      lx: -(w * 0.5 + 0.02),
      ly: 1.38,
      lz: wz,
      width: 0.72,
      height: 1.04,
      localRotY: -Math.PI * 0.5,
      withShutters: false,
      withFlowerbox: false,
    });
  }

  // Climbing green ivy along right gable corner + pink flowering shrubs & low stone garden wall
  appendCozyClimbingVines(b, {
    lx: 1.82,
    startY: 2.65,
    lz: d * 0.5 + 0.12,
    length: 2.1,
    kind: 'ivy',
  });
  appendCozyPerimeterGarden(b, {
    halfWidth: w * 0.5,
    halfDepth: d * 0.5,
    flowerHex: COZY_ARCH_PALETTE.rosePink,
    includeFence: true,
  });

  return {
    rosetteLocalX: 0.25,
    rosetteLocalY: h + gableH * 0.48,
    rosetteLocalZ: d * 0.5 + 0.14,
  };
}

/**
 * 2. Taller (Artisan Workshop — moss-green roof, open timber forge bay, workbench, anvil & lumber)
 */
function buildTallerOficios(b: CozyBuildingBuilder): void {
  const w = 4.45;
  const d = 3.35;
  const h = 2.45;
  const gableH = 1.48;

  appendCozyStoneFoundationAndStairs(b, {
    width: w,
    depth: d,
    doorOffsetX: 0.95,
    stairWidth: 1.7,
    includeStairs: true,
  });

  // Left enclosed workshop room (x: -2.2..0)
  b.pushBox(2.22, h, d, COZY_ARCH_PALETTE.plasterWarm, -1.11, h * 0.5, 0);
  // Right open-air timber forge/carpentry bay (x: 0..+2.22): open front & right with heavy timber posts
  b.pushBox(
    2.22,
    h,
    0.24,
    COZY_ARCH_PALETTE.plasterShade,
    1.11,
    h * 0.5,
    -d * 0.5 + 0.12
  );
  for (const [px, pz] of [
    [0.05, d * 0.5 - 0.12],
    [2.12, d * 0.5 - 0.12],
    [2.12, -d * 0.5 + 0.12],
  ]) {
    b.pushBox(0.22, h, 0.22, COZY_ARCH_PALETTE.timberDark, px, h * 0.5, pz);
  }
  b.pushBox(2.28, 0.18, 0.22, COZY_ARCH_PALETTE.timberMid, 1.11, h - 0.1, d * 0.5 - 0.12);

  // Moss-green shingled roof spanning both enclosed room & open workshop bay + stone chimney
  appendCozyShingledRoof(b, {
    width: w,
    depth: d,
    eaveY: h,
    peakHeight: gableH,
    style: 'mossGreen',
    overhangX: 0.45,
    overhangZ: 0.42,
  });
  appendCozyStoneChimney(b, {
    lx: -0.65,
    baseY: h + 0.65,
    lz: -0.55,
    height: 1.65,
    width: 0.64,
  });

  // Left shuttered window with yellow flowerbox
  appendCozyWindowWithFlowerbox(b, {
    lx: -1.15,
    ly: 1.24,
    lz: d * 0.5 + 0.02,
    width: 0.92,
    height: 0.82,
    flowerHex: COZY_ARCH_PALETTE.flowerYellow,
  });

  // Visible interior workbench, hanging warm lamp & wall tool rack inside open bay
  b.pushBox(1.55, 0.86, 0.72, COZY_ARCH_PALETTE.timberMid, 1.12, 0.44, -0.55);
  b.pushBox(1.66, 0.1, 0.82, COZY_ARCH_PALETTE.timberLight, 1.12, 0.9, -0.55);
  appendCozyHangingLantern(b, 1.12, 1.98, 0.2);

  // Outdoor anvil on wooden stump + stacked lumber planks + barrel + crate + hanging wrench sign
  b.pushOnGround(
    new THREE.CylinderGeometry(0.28, 0.34, 0.54, 6),
    COZY_ARCH_PALETTE.timberDark,
    1.92,
    0.26,
    d * 0.5 + 0.55
  );
  b.pushOnGround(
    new THREE.BoxGeometry(0.56, 0.24, 0.26),
    COZY_ARCH_PALETTE.ironDark,
    1.92,
    0.64,
    d * 0.5 + 0.55
  );
  for (let i = 0; i < 3; i += 1) {
    b.pushOnGround(
      new THREE.BoxGeometry(0.14, 1.35, 0.26),
      COZY_ARCH_PALETTE.timberLight,
      -(w * 0.5 + 0.38) - i * 0.12,
      0.66,
      0.85,
      0.14 * i
    );
  }
  appendCozyBarrel(b, -0.25, d * 0.5 + 0.48);
  appendCozyWoodenCrate(b, -1.65, d * 0.5 + 0.62, 0.54);
  appendCozyHangingSign(
    b,
    w * 0.5 + 0.02,
    1.92,
    d * 0.5 - 0.12,
    COZY_ARCH_PALETTE.brassGold
  );

  appendCozyPerimeterGarden(b, {
    halfWidth: w * 0.5,
    halfDepth: d * 0.5,
    flowerHex: COZY_ARCH_PALETTE.flowerYellow,
    includeFence: false,
  });
}

/**
 * 3. Laboratorio (Observatory Dome + Crystal Greenhouse Wing + Brass Telescope)
 */
function buildLaboratorioObservatorio(b: CozyBuildingBuilder): void {
  const w = 4.65;
  const d = 3.55;
  const h = 2.65;

  appendCozyStoneFoundationAndStairs(b, {
    width: w,
    depth: d,
    doorOffsetX: 1.05,
    stairWidth: 1.35,
  });

  // Right cylindrical stone observatory tower with slate-blue dome & protruding brass telescope
  const ox = 1.05;
  const oz = -0.15;
  b.push(
    new THREE.CylinderGeometry(1.48, 1.56, h + 0.4, 8),
    COZY_ARCH_PALETTE.plasterCream,
    ox,
    (h + 0.4) * 0.5,
    oz
  );
  b.push(
    new THREE.CylinderGeometry(1.62, 1.62, 0.16, 8),
    COZY_ARCH_PALETTE.stoneLight,
    ox,
    h + 0.4,
    oz
  );
  // Observatory dome
  b.push(
    new THREE.SphereGeometry(1.48, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52),
    COZY_ROOF_PALETTES.slateBlue.base,
    ox,
    h + 0.44,
    oz
  );
  // Brass telescope tube emerging from dome slot
  b.push(
    new THREE.CylinderGeometry(0.24, 0.32, 1.65, 7),
    COZY_ARCH_PALETTE.brassGold,
    ox + 0.72,
    h + 1.48,
    oz + 0.35,
    0,
    0,
    -0.88
  );

  // Left glass-framed crystal greenhouse wing with glowing matte violet crystals inside
  b.pushBox(2.25, 1.75, 2.35, '#89c3d4', -1.15, 0.92, 0.25);
  b.pushBox(2.35, 0.12, 2.45, COZY_ARCH_PALETTE.ironDark, -1.15, 1.82, 0.25);
  // Sloped glass roof on greenhouse
  b.pushBox(2.4, 0.12, 2.55, '#9ed1e0', -1.15, 2.25, 0.25, 0, 0, 0.28);
  // Violet crystal clusters inside & outside greenhouse
  for (const [cx, cz, ch] of [
    [-1.62, 0.55, 0.95],
    [-1.08, 0.75, 1.18],
    [-1.45, d * 0.5 + 0.45, 0.72],
  ]) {
    b.push(
      new THREE.OctahedronGeometry(0.28, 0),
      COZY_ARCH_PALETTE.wisteriaPurple,
      cx,
      ch * 0.55,
      cz
    );
    b.push(
      new THREE.OctahedronGeometry(0.18, 0),
      COZY_ARCH_PALETTE.wisteriaLight,
      cx + 0.18,
      ch * 0.42,
      cz + 0.14
    );
  }

  // Green arched entrance door + purple research banner + chalkboard easel + barrels
  appendCozyArchedDoor(b, {
    lx: ox,
    lz: oz + 1.46,
    width: 0.96,
    height: 1.66,
    doorHex: COZY_ARCH_PALETTE.doorGreen,
  });
  b.pushBox(0.56, 0.96, 0.08, '#6a489e', ox, 2.45, oz + 1.54);
  appendCozyHangingLantern(b, ox - 0.82, 1.58, oz + 1.44);
  appendCozyBarrel(b, 0.15, d * 0.5 + 0.42);
  appendCozyBarrel(b, 2.15, d * 0.5 + 0.36);

  appendCozyPerimeterGarden(b, {
    halfWidth: w * 0.5,
    halfDepth: d * 0.5,
    flowerHex: COZY_ARCH_PALETTE.wisteriaPurple,
    includeFence: false,
  });
}

/**
 * 4. Taller de Inventos (Curved Copper Roof, Brass Gears, Wind Vane, Copper Boiler & Dish)
 */
function buildTallerInventos(b: CozyBuildingBuilder): void {
  const w = 4.25;
  const d = 3.35;
  const h = 2.65;

  appendCozyStoneFoundationAndStairs(b, {
    width: w,
    depth: d,
    doorOffsetX: -0.35,
    stairWidth: 1.25,
  });
  appendCozyHalfTimberWall(b, {
    width: w,
    height: h,
    depth: d,
    wallHex: COZY_ARCH_PALETTE.plasterWarm,
  });

  // Curved copper barrel roof (half-cylinder along Z)
  b.push(
    new THREE.CylinderGeometry(w * 0.56, w * 0.56, d + 0.72, 8, 1, false, 0, Math.PI),
    COZY_ROOF_PALETTES.copper.base,
    0,
    h,
    0,
    Math.PI * 0.5,
    0,
    Math.PI * 0.5
  );

  // Brass gear wheel mounted on upper facade + wind-vane turbine & copper boiler on left (-X)
  b.push(
    new THREE.CylinderGeometry(0.46, 0.46, 0.12, 8),
    COZY_ARCH_PALETTE.brassGold,
    -0.75,
    h + 0.55,
    d * 0.5 + 0.12,
    Math.PI * 0.5
  );
  b.push(
    new THREE.CylinderGeometry(0.62, 0.68, 2.15, 7),
    COZY_ARCH_PALETTE.stoneDark,
    -(w * 0.5 + 0.58),
    1.1,
    0.35
  );
  b.push(
    new THREE.CylinderGeometry(0.16, 0.22, 1.55, 6),
    COZY_ROOF_PALETTES.copper.altA,
    -(w * 0.5 + 0.58),
    2.85,
    0.35
  );
  // Roof resonance dish on right (+X)
  b.push(
    new THREE.ConeGeometry(0.55, 0.28, 7),
    COZY_ARCH_PALETTE.stoneLight,
    1.35,
    h + 1.55,
    -0.25,
    0.45,
    0,
    -0.45
  );

  // Arched teal door + striped teal/cream shop awning over outdoor prototype table
  appendCozyArchedDoor(b, {
    lx: -0.35,
    lz: d * 0.5 + 0.02,
    width: 0.94,
    height: 1.62,
    doorHex: COZY_ARCH_PALETTE.doorTeal,
  });
  const awningGeo = buildCozyStripedAwningGeometry({
    width: 1.85,
    projection: 0.82,
    drop: 0.38,
    stripeCount: 5,
    stripeColorA: COZY_ROOF_PALETTES.teal.base,
    stripeColorB: COZY_ARCH_PALETTE.plasterCream,
  });
  const { wx, wz } = b.localToWorldXZ(1.05, d * 0.5 + 0.04);
  appendTransformedColoredGeo(b.bucket, awningGeo, wx, b.originY + 1.85, wz, b.rotY);
  b.pushBox(1.65, 0.82, 0.58, COZY_ARCH_PALETTE.timberMid, 1.05, 0.42, d * 0.5 + 0.36);
  appendCozyHangingLantern(b, -0.35, 1.98, d * 0.5 + 0.14);

  appendCozyPerimeterGarden(b, {
    halfWidth: w * 0.5,
    halfDepth: d * 0.5,
    flowerHex: COZY_ARCH_PALETTE.flowerYellow,
    includeFence: false,
  });
}

/**
 * 5. Posada / Casa Comunal (2-story Inn with round corner turret, floral balcony & outdoor umbrellas)
 */
function buildPosadaComunal(b: CozyBuildingBuilder): void {
  const w = 4.65;
  const d = 3.45;
  const h = 3.55;
  const gableH = 1.45;

  appendCozyStoneFoundationAndStairs(b, {
    width: w,
    depth: d,
    doorOffsetX: 0.25,
    stairWidth: 1.55,
  });
  appendCozyHalfTimberWall(b, {
    width: w,
    height: h,
    depth: d,
    gableHeight: gableH,
    gableAxis: 'x',
    wallHex: COZY_ARCH_PALETTE.plasterWarm,
    includeMidBand: true,
  });
  appendCozyShingledRoof(b, {
    width: d,
    depth: w,
    eaveY: h,
    peakHeight: gableH,
    style: 'charcoal',
    overhangX: 0.42,
    overhangZ: 0.38,
    localRotY: Math.PI * 0.5,
  });
  appendCozyDormer(b, { lx: -0.75, baseY: h + 0.32, lz: 1.08, style: 'charcoal' });
  appendCozyDormer(b, { lx: 1.15, baseY: h + 0.32, lz: 1.08, style: 'charcoal' });

  // Round stone corner turret on left (-X) with terracotta conical roof & red flag
  const tx = -(w * 0.5 + 0.48);
  const tz = 0.25;
  b.push(
    new THREE.CylinderGeometry(0.88, 0.96, 4.15, 8),
    COZY_ARCH_PALETTE.stoneMid,
    tx,
    2.08,
    tz
  );
  appendCozyConicalTurretRoof(b, {
    lx: tx,
    baseY: 4.1,
    lz: tz,
    radius: 1.05,
    height: 1.65,
    style: 'terracotta',
    segments: 8,
    withFlag: true,
  });

  // 2nd-floor floral balcony + arched entrance door + twin lanterns + hanging inn sign
  b.pushBox(3.45, 0.14, 0.78, COZY_ARCH_PALETTE.timberMid, 0.25, 1.98, d * 0.5 + 0.38);
  b.pushBox(3.45, 0.1, 0.12, COZY_ARCH_PALETTE.timberLight, 0.25, 2.78, d * 0.5 + 0.72);
  appendCozyArchedDoor(b, {
    lx: 0.25,
    lz: d * 0.5 + 0.02,
    width: 1.15,
    height: 1.72,
    doorHex: COZY_ARCH_PALETTE.doorWood,
    doubleDoor: true,
  });
  appendCozyHangingLantern(b, -0.58, 1.65, d * 0.5 + 0.1);
  appendCozyHangingLantern(b, 1.08, 1.65, d * 0.5 + 0.1);
  appendCozyHangingSign(
    b,
    w * 0.5 + 0.02,
    2.25,
    d * 0.5 - 0.1,
    COZY_ARCH_PALETTE.brassGold
  );

  // Two outdoor café tables with cream umbrellas seated on ground
  for (const ux of [-1.45, 1.85]) {
    const uz = d * 0.5 + 1.18;
    b.pushOnGround(
      new THREE.BoxGeometry(0.85, 0.65, 0.65),
      COZY_ARCH_PALETTE.timberLight,
      ux,
      0.32,
      uz
    );
    b.pushOnGround(
      new THREE.CylinderGeometry(0.05, 0.05, 1.85, 5),
      COZY_ARCH_PALETTE.timberDark,
      ux,
      1.0,
      uz
    );
    b.pushOnGround(
      new THREE.ConeGeometry(0.95, 0.38, 6),
      COZY_ARCH_PALETTE.plasterCream,
      ux,
      1.95,
      uz
    );
  }
}

/**
 * 6. Biblioteca / Archivo (Grand Stone & Teal-Roofed Library with Golden Cupola & Wisteria)
 */
function buildBibliotecaArchivo(b: CozyBuildingBuilder): void {
  const w = 4.75;
  const d = 3.55;
  const h = 3.15;

  appendCozyStoneFoundationAndStairs(b, {
    width: w,
    depth: d,
    doorOffsetX: 0,
    stairWidth: 1.85,
  });

  // Grand cream-stone facade + corner pilasters + teal shingled hip/pitched roof
  b.pushBox(w, h, d, COZY_ARCH_PALETTE.plasterCream, 0, h * 0.5, 0);
  for (const px of [-w * 0.46, -1.25, 1.25, w * 0.46]) {
    b.pushBox(
      0.32,
      h + 0.12,
      0.32,
      COZY_ARCH_PALETTE.stoneLight,
      px,
      h * 0.5,
      d * 0.5 + 0.04
    );
  }
  b.pushBox(w + 0.24, 0.2, d + 0.24, COZY_ARCH_PALETTE.stoneLight, 0, h + 0.08, 0);

  appendCozyShingledRoof(b, {
    width: d,
    depth: w,
    eaveY: h + 0.12,
    peakHeight: 1.35,
    style: 'teal',
    overhangX: 0.35,
    overhangZ: 0.35,
    localRotY: Math.PI * 0.5,
  });

  // Central golden-ribbed teal cupola dome crowning the library
  b.push(
    new THREE.CylinderGeometry(0.92, 1.02, 0.55, 8),
    COZY_ARCH_PALETTE.stoneLight,
    0,
    h + 1.48,
    0
  );
  b.push(
    new THREE.SphereGeometry(0.92, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55),
    COZY_ROOF_PALETTES.teal.base,
    0,
    h + 1.72,
    0
  );
  b.push(
    new THREE.OctahedronGeometry(0.18, 0),
    COZY_ARCH_PALETTE.brassGold,
    0,
    h + 2.75,
    0
  );

  // Grand arched library upper window + arched teal double doors + blue book banners
  b.pushBox(1.85, 1.15, 0.14, COZY_ARCH_PALETTE.windowAmber, 0, 2.38, d * 0.5 + 0.04);
  b.pushBox(0.08, 1.15, 0.18, COZY_ARCH_PALETTE.timberMid, -0.45, 2.38, d * 0.5 + 0.06);
  b.pushBox(0.08, 1.15, 0.18, COZY_ARCH_PALETTE.timberMid, 0.45, 2.38, d * 0.5 + 0.06);

  appendCozyArchedDoor(b, {
    lx: 0,
    lz: d * 0.5 + 0.02,
    width: 1.32,
    height: 1.75,
    doorHex: COZY_ARCH_PALETTE.doorTeal,
    doubleDoor: true,
  });
  for (const sx of [-1.52, 1.52]) {
    b.pushBox(0.54, 0.92, 0.08, '#3d5e94', sx, 1.78, d * 0.5 + 0.08);
    b.pushBox(0.28, 0.24, 0.1, COZY_ARCH_PALETTE.plasterCream, sx, 1.82, d * 0.5 + 0.1);
  }
  appendCozyHangingLantern(b, -0.92, 1.56, d * 0.5 + 0.1);
  appendCozyHangingLantern(b, 0.92, 1.56, d * 0.5 + 0.1);

  // Cascading purple wisteria vines + outdoor brass globe on pedestal
  appendCozyClimbingVines(b, {
    lx: -1.95,
    startY: 3.1,
    lz: d * 0.5 + 0.16,
    length: 1.65,
    kind: 'wisteria',
  });
  appendCozyClimbingVines(b, {
    lx: 1.95,
    startY: 3.1,
    lz: d * 0.5 + 0.16,
    length: 1.65,
    kind: 'wisteria',
  });
  b.pushOnGround(
    new THREE.BoxGeometry(0.45, 0.65, 0.45),
    COZY_ARCH_PALETTE.timberDark,
    1.95,
    0.32,
    d * 0.5 + 0.58
  );
  b.pushOnGround(
    new THREE.OctahedronGeometry(0.26, 1),
    COZY_ARCH_PALETTE.brassGold,
    1.95,
    0.92,
    d * 0.5 + 0.58
  );

  appendCozyPerimeterGarden(b, {
    halfWidth: w * 0.5,
    halfDepth: d * 0.5,
    flowerHex: COZY_ARCH_PALETTE.wisteriaPurple,
    includeFence: false,
  });
}

const CIVIC_FOOTPRINTS: Readonly<
  Record<
    CozyCivicBuildingId,
    { readonly width: number; readonly depth: number; readonly radius: number }
  >
> = {
  iglesia_aldea: { width: 3.95, depth: 4.45, radius: 2.55 },
  taller_oficios: { width: 4.45, depth: 3.35, radius: 2.55 },
  laboratorio_observatorio: { width: 4.65, depth: 3.55, radius: 2.7 },
  taller_inventos: { width: 4.25, depth: 3.35, radius: 2.55 },
  posada_comunal: { width: 4.65, depth: 3.45, radius: 2.7 },
  biblioteca_archivo: { width: 4.75, depth: 3.55, radius: 2.75 },
};

/**
 * Builds any of the 6 Cozy Low Poly civic buildings directly into a shared
 * vertex-colored geometry bucket with 9-point adaptive slope grounding.
 */
export function appendCozyCivicBuilding(
  bucket: THREE.BufferGeometry[],
  spec: CozyCivicBuildSpec
): CozyCivicBuildResult {
  const fp = CIVIC_FOOTPRINTS[spec.archetype];
  const grounding = computeBuildingSiteGrounding({
    x: spec.x,
    z: spec.z,
    rotY: spec.rotY,
    width: fp.width,
    depth: fp.depth,
    stairProjection: 1.1,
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

  let rosetteAnchor:
    { readonly x: number; readonly y: number; readonly z: number } | undefined;

  switch (spec.archetype) {
    case 'iglesia_aldea': {
      const r = buildIglesiaAldea(builder);
      const { wx, wz } = builder.localToWorldXZ(r.rosetteLocalX, r.rosetteLocalZ);
      rosetteAnchor = {
        x: wx,
        y: builder.originY + r.rosetteLocalY,
        z: wz,
      };
      break;
    }
    case 'taller_oficios':
      buildTallerOficios(builder);
      break;
    case 'laboratorio_observatorio':
      buildLaboratorioObservatorio(builder);
      break;
    case 'taller_inventos':
      buildTallerInventos(builder);
      break;
    case 'posada_comunal':
      buildPosadaComunal(builder);
      break;
    case 'biblioteca_archivo':
      buildBibliotecaArchivo(builder);
      break;
  }

  return {
    grounding,
    footprintRadius: fp.radius,
    rosetteAnchor,
  };
}
