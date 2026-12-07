import type { DioramaPalette, UiThemeMode } from './settings';

export const DEFAULT_BACKDROP_SEED = 70421;

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export interface ProceduralStar {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly phase: number;
  readonly twinkleSpeed: number;
}

export interface ProceduralCloud {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly speed: number;
  readonly depth: 0 | 1;
  readonly lobes: readonly {
    readonly dx: number;
    readonly dy: number;
    readonly rx: number;
    readonly ry: number;
  }[];
}

export interface ProceduralDistantIslet {
  readonly cx: number;
  readonly cy: number;
  readonly width: number;
  readonly height: number;
  readonly bobPhase: number;
  readonly hasSpire: boolean;
  readonly treeOffsets: readonly number[];
}

export interface ProceduralTree {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly kind: 'pine' | 'broadleaf';
  readonly tintIndex: 0 | 1 | 2;
}

export interface ProceduralCottage {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly roofTone: 0 | 1 | 2;
  readonly greenShutters: boolean;
}

export interface ProceduralWindmill {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly speed: number;
  readonly phase: number;
}

export interface ProceduralCrystalShard {
  readonly dx: number;
  readonly dy: number;
  readonly width: number;
  readonly length: number;
  readonly pulsePhase: number;
}

export interface ProceduralMote {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly speedX: number;
  readonly speedY: number;
  readonly phase: number;
  readonly isCyan: boolean;
}

export interface ProceduralBird {
  readonly x: number;
  readonly y: number;
  readonly speed: number;
  readonly scale: number;
  readonly flapPhase: number;
}

export interface ProceduralArchipelagoBlueprint {
  readonly seed: number;
  readonly stars: readonly ProceduralStar[];
  readonly clouds: readonly ProceduralCloud[];
  readonly distantIslets: readonly ProceduralDistantIslet[];
  readonly heroCenter: Vec2;
  readonly satelliteCenter: Vec2;
  readonly heroCliffProfile: readonly Vec2[];
  readonly satelliteCliffProfile: readonly Vec2[];
  readonly underCrystals: readonly ProceduralCrystalShard[];
  readonly trees: readonly ProceduralTree[];
  readonly cottages: readonly ProceduralCottage[];
  readonly windmills: readonly ProceduralWindmill[];
  readonly motes: readonly ProceduralMote[];
  readonly birds: readonly ProceduralBird[];
}

export interface BackdropColorProfile {
  readonly skyTop: string;
  readonly skyMid: string;
  readonly skyHorizon: string;
  readonly sunOrb: string;
  readonly sunGlow: string;
  readonly starColor: string;
  readonly starOpacity: number;
  readonly cloudTop: string;
  readonly cloudShadow: string;
  readonly distantRock: string;
  readonly distantGrass: string;
  readonly grassLight: string;
  readonly grassMid: string;
  readonly grassDark: string;
  readonly pathSand: string;
  readonly rockTop: string;
  readonly rockMid: string;
  readonly rockDeep: string;
  readonly waterTop: string;
  readonly waterGlow: string;
  readonly waterfallFoam: string;
  readonly crystalBright: string;
  readonly crystalCore: string;
  readonly crystalGlow: string;
  readonly treePalette: readonly [string, string, string];
  readonly treeShade: string;
  readonly wallLight: string;
  readonly wallShade: string;
  readonly roofPalette: readonly [string, string, string];
  readonly windowGlow: string;
  readonly shutterGreen: string;
  readonly timber: string;
  readonly sailCloth: string;
  readonly moteGold: string;
  readonly moteCyan: string;
  readonly birdColor: string;
  readonly horizonMist: string;
}

/** Deterministic fast 32-bit PRNG (Mulberry32) */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerpRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

export function generateArchipelagoBlueprint(
  seed: number = DEFAULT_BACKDROP_SEED
): ProceduralArchipelagoBlueprint {
  const rng = createSeededRng(seed);

  // 1. Procedural Starfield (top 58% of sky)
  const stars: ProceduralStar[] = [];
  for (let i = 0; i < 48; i += 1) {
    stars.push({
      x: rng(),
      y: lerpRange(rng, 0.03, 0.54),
      radius: lerpRange(rng, 0.9, 2.3),
      phase: lerpRange(rng, 0, Math.PI * 2),
      twinkleSpeed: lerpRange(rng, 0.8, 2.2),
    });
  }

  // 2. Procedural Faceted Cloud Clusters (2 parallax depth layers)
  const clouds: ProceduralCloud[] = [];
  for (let i = 0; i < 11; i += 1) {
    const depth: 0 | 1 = i < 6 ? 0 : 1;
    const lobeCount = 3 + Math.floor(rng() * 3);
    const lobes: { dx: number; dy: number; rx: number; ry: number }[] = [];
    for (let j = 0; j < lobeCount; j += 1) {
      const t = lobeCount > 1 ? j / (lobeCount - 1) - 0.5 : 0;
      lobes.push({
        dx: t * lerpRange(rng, 68, 92),
        dy: -Math.abs(t) * lerpRange(rng, -6, 12) - lerpRange(rng, 0, 10),
        rx: lerpRange(rng, 28, 52) * (1 - Math.abs(t) * 0.45),
        ry: lerpRange(rng, 14, 25) * (1 - Math.abs(t) * 0.35),
      });
    }
    clouds.push({
      x: (i + lerpRange(rng, 0.1, 0.85)) / 11,
      y: depth === 0 ? lerpRange(rng, 0.07, 0.22) : lerpRange(rng, 0.16, 0.31),
      scale: depth === 0 ? lerpRange(rng, 0.62, 0.98) : lerpRange(rng, 0.82, 1.18),
      speed: depth === 0 ? lerpRange(rng, 0.004, 0.009) : lerpRange(rng, 0.009, 0.016),
      depth,
      lobes,
    });
  }

  // 3. Distant Floating Mountain-Spire Islets
  const distantIslets: ProceduralDistantIslet[] = [
    {
      cx: lerpRange(rng, 0.14, 0.2),
      cy: lerpRange(rng, 0.32, 0.38),
      width: lerpRange(rng, 0.085, 0.115),
      height: lerpRange(rng, 0.075, 0.105),
      bobPhase: lerpRange(rng, 0, Math.PI * 2),
      hasSpire: true,
      treeOffsets: [-0.26, 0.08, 0.28],
    },
    {
      cx: lerpRange(rng, 0.34, 0.41),
      cy: lerpRange(rng, 0.23, 0.29),
      width: lerpRange(rng, 0.068, 0.09),
      height: lerpRange(rng, 0.06, 0.082),
      bobPhase: lerpRange(rng, 0, Math.PI * 2),
      hasSpire: false,
      treeOffsets: [-0.2, 0.16],
    },
    {
      cx: lerpRange(rng, 0.84, 0.91),
      cy: lerpRange(rng, 0.22, 0.27),
      width: lerpRange(rng, 0.075, 0.098),
      height: lerpRange(rng, 0.065, 0.088),
      bobPhase: lerpRange(rng, 0, Math.PI * 2),
      hasSpire: true,
      treeOffsets: [-0.24, 0.04, 0.24],
    },
    {
      cx: lerpRange(rng, 0.18, 0.25),
      cy: lerpRange(rng, 0.72, 0.78),
      width: lerpRange(rng, 0.095, 0.125),
      height: lerpRange(rng, 0.07, 0.09),
      bobPhase: lerpRange(rng, 0, Math.PI * 2),
      hasSpire: false,
      treeOffsets: [-0.3, -0.05, 0.22],
    },
  ];

  // 4. Hero Floating Island (Aldea Brisa) & Companion Satellite Islet
  const heroCenter: Vec2 = { x: 0.65, y: 0.56 };
  const satelliteCenter: Vec2 = { x: 0.89, y: 0.46 };

  // Procedural faceted cliff profile (normalized offsets around heroCenter)
  const heroCliffProfile: Vec2[] = [
    { x: -0.23, y: 0.0 },
    { x: -0.18, y: lerpRange(rng, 0.085, 0.105) },
    { x: -0.11, y: lerpRange(rng, 0.155, 0.185) },
    { x: -0.03, y: lerpRange(rng, 0.23, 0.265) },
    { x: 0.05, y: lerpRange(rng, 0.21, 0.245) },
    { x: 0.13, y: lerpRange(rng, 0.14, 0.17) },
    { x: 0.2, y: lerpRange(rng, 0.075, 0.1) },
    { x: 0.24, y: 0.0 },
  ];

  const satelliteCliffProfile: Vec2[] = [
    { x: -0.085, y: 0.0 },
    { x: -0.06, y: lerpRange(rng, 0.055, 0.072) },
    { x: -0.015, y: lerpRange(rng, 0.115, 0.138) },
    { x: 0.045, y: lerpRange(rng, 0.07, 0.09) },
    { x: 0.082, y: 0.0 },
  ];

  // Hanging Root Network Energy Crystals beneath hero island
  const underCrystals: ProceduralCrystalShard[] = [
    { dx: -0.08, dy: 0.155, width: 11, length: 34, pulsePhase: 0.4 },
    { dx: -0.015, dy: 0.235, width: 15, length: 48, pulsePhase: 1.9 },
    { dx: 0.065, dy: 0.185, width: 12, length: 38, pulsePhase: 3.3 },
    { dx: 0.13, dy: 0.135, width: 9, length: 28, pulsePhase: 4.7 },
  ];

  // Procedural Low Poly Forest distributed cleanly along island meadows
  const treeAnchors: readonly [number, number][] = [
    [-0.19, -0.035],
    [-0.165, -0.062],
    [-0.14, -0.025],
    [-0.115, -0.078],
    [-0.085, -0.09],
    [-0.055, -0.048],
    [0.055, -0.085],
    [0.09, -0.068],
    [0.125, -0.042],
    [0.16, -0.058],
    [0.185, -0.032],
    [0.205, -0.015],
    [-0.13, 0.012],
    [0.14, 0.008],
  ];

  const trees: ProceduralTree[] = treeAnchors
    .map(([ax, ay], idx) => ({
      x: ax + lerpRange(rng, -0.008, 0.008),
      y: ay + lerpRange(rng, -0.006, 0.006),
      scale: lerpRange(rng, 0.78, 1.24),
      kind: (idx % 3 === 0 ? 'broadleaf' : 'pine') as 'pine' | 'broadleaf',
      tintIndex: (idx % 3) as 0 | 1 | 2,
    }))
    .sort((a, b) => a.y - b.y);

  // Village Cottages (Aldea Brisa) including Casa de las Ventanas Verdes
  const cottages: ProceduralCottage[] = [
    { x: -0.105, y: -0.024, scale: 1.06, roofTone: 0, greenShutters: true },
    { x: -0.048, y: -0.012, scale: 0.92, roofTone: 1, greenShutters: false },
    { x: 0.082, y: -0.028, scale: 0.96, roofTone: 2, greenShutters: false },
    { x: 0.145, y: -0.018, scale: 0.84, roofTone: 0, greenShutters: true },
  ];

  // Animated Windmills on ridge peaks
  const windmills: ProceduralWindmill[] = [
    { x: -0.15, y: -0.066, scale: 1.05, speed: 0.55, phase: lerpRange(rng, 0, Math.PI) },
    { x: 0.12, y: -0.072, scale: 0.92, speed: 0.72, phase: lerpRange(rng, 0, Math.PI) },
  ];

  // Ambient Drifting Breeze & Root Network Motes
  const motes: ProceduralMote[] = [];
  for (let i = 0; i < 26; i += 1) {
    motes.push({
      x: rng(),
      y: lerpRange(rng, 0.12, 0.88),
      radius: lerpRange(rng, 1.6, 4.1),
      speedX: lerpRange(rng, 0.006, 0.016),
      speedY: lerpRange(rng, -0.008, -0.002),
      phase: lerpRange(rng, 0, Math.PI * 2),
      isCyan: i % 2 === 0,
    });
  }

  // Distant Gliding Sky Birds
  const birds: ProceduralBird[] = [];
  for (let i = 0; i < 5; i += 1) {
    birds.push({
      x: lerpRange(rng, 0.38, 0.92),
      y: lerpRange(rng, 0.15, 0.34),
      speed: lerpRange(rng, 0.014, 0.024),
      scale: lerpRange(rng, 0.75, 1.18),
      flapPhase: lerpRange(rng, 0, Math.PI * 2),
    });
  }

  return {
    seed,
    stars,
    clouds,
    distantIslets,
    heroCenter,
    satelliteCenter,
    heroCliffProfile,
    satelliteCliffProfile,
    underCrystals,
    trees,
    cottages,
    windmills,
    motes,
    birds,
  };
}

export function getBackdropColorProfile(
  palette: DioramaPalette,
  uiTheme: UiThemeMode
): BackdropColorProfile {
  if (uiTheme === 'light') {
    if (palette === 'dusk') {
      return {
        skyTop: '#7d93b0',
        skyMid: '#c4b0a8',
        skyHorizon: '#e5edf4',
        sunOrb: '#e2cba0',
        sunGlow: 'rgba(0, 0, 0, 0)',
        starColor: '#eef3f8',
        starOpacity: 0.14,
        cloudTop: '#edf2f7',
        cloudShadow: '#c5d2e0',
        distantRock: '#8d98a8',
        distantGrass: '#7c9984',
        grassLight: '#8ab067',
        grassMid: '#689154',
        grassDark: '#4d7343',
        pathSand: '#dfd2bc',
        rockTop: '#a6826d',
        rockMid: '#856455',
        rockDeep: '#5e4742',
        waterTop: '#4e9ba1',
        waterGlow: '#7db8bc',
        waterfallFoam: 'rgba(237, 242, 247, 0.78)',
        crystalBright: '#4ab5aa',
        crystalCore: '#388f86',
        crystalGlow: 'rgba(0, 0, 0, 0)',
        treePalette: ['#528757', '#669c64', '#406e48'],
        treeShade: '#31543a',
        wallLight: '#edf2f7',
        wallShade: '#cfd8e2',
        roofPalette: ['#b86555', '#b58d46', '#4a7a92'],
        windowGlow: '#d4b262',
        shutterGreen: '#3d8858',
        timber: '#695040',
        sailCloth: '#edf2f7',
        moteGold: '#ab8024',
        moteCyan: '#3d8882',
        birdColor: '#4e6682',
        horizonMist: 'rgba(215, 225, 236, 0.44)',
      };
    }

    if (palette === 'frost') {
      return {
        skyTop: '#8aa4c0',
        skyMid: '#bfd2e4',
        skyHorizon: '#e5edf4',
        sunOrb: '#eef4fa',
        sunGlow: 'rgba(0, 0, 0, 0)',
        starColor: '#f3f7fb',
        starOpacity: 0.12,
        cloudTop: '#edf2f7',
        cloudShadow: '#c5d2e0',
        distantRock: '#8fa4ba',
        distantGrass: '#8cb3b8',
        grassLight: '#9cc2be',
        grassMid: '#73a3a0',
        grassDark: '#528082',
        pathSand: '#dde6f0',
        rockTop: '#8c9eb2',
        rockMid: '#6d8096',
        rockDeep: '#4d5f75',
        waterTop: '#4c94b3',
        waterGlow: '#7eb6ce',
        waterfallFoam: 'rgba(237, 242, 247, 0.8)',
        crystalBright: '#4f9fb5',
        crystalCore: '#397b91',
        crystalGlow: 'rgba(0, 0, 0, 0)',
        treePalette: ['#569188', '#6da89e', '#427570'],
        treeShade: '#315959',
        wallLight: '#edf2f7',
        wallShade: '#cbd7e4',
        roofPalette: ['#4a7499', '#538a8f', '#6b6d9c'],
        windowGlow: '#c9aa63',
        shutterGreen: '#3d8575',
        timber: '#5a687a',
        sailCloth: '#edf2f7',
        moteGold: '#8a6418',
        moteCyan: '#3a7f96',
        birdColor: '#4e6682',
        horizonMist: 'rgba(215, 225, 236, 0.48)',
      };
    }

    // Adventure × Light (Minimal Soft Neumorphism Cool Blue-Gray Matte)
    return {
      skyTop: '#84a4c4',
      skyMid: '#b9cee2',
      skyHorizon: '#d7e1ec',
      sunOrb: '#ece5d0',
      sunGlow: 'rgba(0, 0, 0, 0)',
      starColor: '#edf2f7',
      starOpacity: 0.08,
      cloudTop: '#edf2f7',
      cloudShadow: '#c5d2e0',
      distantRock: '#869bb3',
      distantGrass: '#77a387',
      grassLight: '#7ab360',
      grassMid: '#5fa833',
      grassDark: '#3d731c',
      pathSand: '#dfd4be',
      rockTop: '#a88164',
      rockMid: '#87634d',
      rockDeep: '#614639',
      waterTop: '#4599a1',
      waterGlow: '#75b8be',
      waterfallFoam: 'rgba(237, 242, 247, 0.8)',
      crystalBright: '#4ab5aa',
      crystalCore: '#358880',
      crystalGlow: 'rgba(0, 0, 0, 0)',
      treePalette: ['#4d9150', '#63a65e', '#3d7844'],
      treeShade: '#2d5c37',
      wallLight: '#edf2f7',
      wallShade: '#cdd8e3',
      roofPalette: ['#b86352', '#b88c42', '#3f7996'],
      windowGlow: '#d4b262',
      shutterGreen: '#3d8858',
      timber: '#694e3b',
      sailCloth: '#edf2f7',
      moteGold: '#8a6418',
      moteCyan: '#388580',
      birdColor: '#314965',
      horizonMist: 'rgba(215, 225, 236, 0.46)',
    };
  }

  // DARK MODE — Minimal Soft Neumorphism Matte (Petroleum Blue, Charcoal Gray & Deep Navy)
  if (palette === 'dusk') {
    return {
      skyTop: '#101b26',
      skyMid: '#262b3d',
      skyHorizon: '#594245',
      sunOrb: '#d4b262',
      sunGlow: 'rgba(0, 0, 0, 0)',
      starColor: '#c1d0de',
      starOpacity: 0.48,
      cloudTop: '#4d4859',
      cloudShadow: '#2a2c3b',
      distantRock: '#242a3a',
      distantGrass: '#2e4548',
      grassLight: '#61874c',
      grassMid: '#496e40',
      grassDark: '#335234',
      pathSand: '#9e8970',
      rockTop: '#6e5047',
      rockMid: '#4f3836',
      rockDeep: '#332428',
      waterTop: '#2c6d75',
      waterGlow: '#488d94',
      waterfallFoam: 'rgba(193, 208, 222, 0.56)',
      crystalBright: '#4ab5aa',
      crystalCore: '#2f7d75',
      crystalGlow: 'rgba(0, 0, 0, 0)',
      treePalette: ['#3c6e46', '#4d824f', '#2b5438'],
      treeShade: '#1d3b29',
      wallLight: '#b5ada3',
      wallShade: '#877f78',
      roofPalette: ['#9c5045', '#997538', '#345e73'],
      windowGlow: '#c9a659',
      shutterGreen: '#32704a',
      timber: '#4a352c',
      sailCloth: '#c4bdb4',
      moteGold: '#d4b262',
      moteCyan: '#4ab5aa',
      birdColor: '#8fa5ba',
      horizonMist: 'rgba(16, 27, 38, 0.36)',
    };
  }

  if (palette === 'frost') {
    return {
      skyTop: '#101b26',
      skyMid: '#182b3d',
      skyHorizon: '#2a4761',
      sunOrb: '#c1d0de',
      sunGlow: 'rgba(0, 0, 0, 0)',
      starColor: '#c1d0de',
      starOpacity: 0.52,
      cloudTop: '#46617a',
      cloudShadow: '#24384a',
      distantRock: '#1c2f42',
      distantGrass: '#2f5966',
      grassLight: '#669c9c',
      grassMid: '#487f85',
      grassDark: '#325f69',
      pathSand: '#8fa5ba',
      rockTop: '#4a5f75',
      rockMid: '#334659',
      rockDeep: '#1f2e3d',
      waterTop: '#2b6f8a',
      waterGlow: '#4e93ad',
      waterfallFoam: 'rgba(193, 208, 222, 0.6)',
      crystalBright: '#5c9eb5',
      crystalCore: '#387187',
      crystalGlow: 'rgba(0, 0, 0, 0)',
      treePalette: ['#3a736e', '#4f8c85', '#2a595a'],
      treeShade: '#1c4045',
      wallLight: '#b5c4d4',
      wallShade: '#7d92a6',
      roofPalette: ['#3a5e80', '#407078', '#52557d'],
      windowGlow: '#c9aa63',
      shutterGreen: '#2f7566',
      timber: '#394859',
      sailCloth: '#c1d0de',
      moteGold: '#d4b262',
      moteCyan: '#7cb3de',
      birdColor: '#8fa5ba',
      horizonMist: 'rgba(16, 27, 38, 0.34)',
    };
  }

  // Adventure × Dark (Minimal Soft Neumorphism Petroleum Blue & Charcoal Matte)
  return {
    skyTop: '#101b26',
    skyMid: '#182c3f',
    skyHorizon: '#274661',
    sunOrb: '#d4b262',
    sunGlow: 'rgba(0, 0, 0, 0)',
    starColor: '#c1d0de',
    starOpacity: 0.44,
    cloudTop: '#56728c',
    cloudShadow: '#273c4f',
    distantRock: '#1c3145',
    distantGrass: '#2c5c52',
    grassLight: '#679e47',
    grassMid: '#4a853c',
    grassDark: '#316132',
    pathSand: '#b5a385',
    rockTop: '#7d5b44',
    rockMid: '#593f32',
    rockDeep: '#382622',
    waterTop: '#2a7c85',
    waterGlow: '#4ab5aa',
    waterfallFoam: 'rgba(193, 208, 222, 0.6)',
    crystalBright: '#4ab5aa',
    crystalCore: '#2f7d75',
    crystalGlow: 'rgba(0, 0, 0, 0)',
    treePalette: ['#3b7843', '#4f8f4c', '#2b5e36'],
    treeShade: '#1c4228',
    wallLight: '#c9c2b6',
    wallShade: '#968f84',
    roofPalette: ['#9e5144', '#a37b36', '#33647d'],
    windowGlow: '#d4b262',
    shutterGreen: '#317548',
    timber: '#4f3a2c',
    sailCloth: '#d4cec4',
    moteGold: '#d4b262',
    moteCyan: '#4ab5aa',
    birdColor: '#8fa5ba',
    horizonMist: 'rgba(16, 27, 38, 0.36)',
  };
}
