import * as THREE from 'three';
import type { AldeaFootstepSurface } from '../core/aldeaTerrainMath';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import type { DioramaPaletteTheme } from './dioramaProps';

const MAX_DUST_SLOTS = 48;
const MAX_BLADE_SLOTS = 40;

interface ParticleSlot {
  active: boolean;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  baseScale: number;
  groundY: number;
}

export interface FootstepStepInput {
  readonly dt: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly speed: number;
  readonly isSprinting: boolean;
  readonly surface: AldeaFootstepSurface | null;
  readonly enabled: boolean;
  readonly reducedMotion: boolean;
}

export interface FootstepParticleStats {
  readonly activeDust: number;
  readonly activeBlades: number;
  readonly totalEmittedDust: number;
  readonly totalEmittedBlades: number;
}

export interface FootstepParticleSystemHandle {
  readonly group: THREE.Group;
  readonly dustMesh: THREE.InstancedMesh;
  readonly bladeMesh: THREE.InstancedMesh;
  update(input: FootstepStepInput): void;
  emitLandingBurst(x: number, y: number, z: number, surface: AldeaFootstepSurface): void;
  applyPalette(theme: DioramaPaletteTheme): void;
  applyQuality(quality: RenderQualityPreset): void;
  reset(): void;
  getStats(): FootstepParticleStats;
  dispose(): void;
}

function createEmptySlot(): ParticleSlot {
  return {
    active: false,
    age: 0,
    maxAge: 0.5,
    x: 0,
    y: -999,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    baseScale: 1,
    groundY: 0,
  };
}

function buildDustPuffGeometry(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(0.115, 0);
  geo.scale(1.12, 0.86, 1.04);
  geo.computeVertexNormals();
  return geo;
}

function buildGrassBladeGeometry(): THREE.BufferGeometry {
  // Crisp sculpted 3-sided Low Poly grass blade with a subtle organic arch
  const geo = new THREE.ConeGeometry(0.044, 0.25, 3, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y + 0.125) / 0.25, 0, 1);
    const bend = t * t * 0.055;
    pos.setXYZ(i, x * 1.15, y, z * 0.48 + bend);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Pooled Low Poly footstep particle system (exactly 2 matte InstancedMeshes: dust puffs +
 * 3D spinning grass blades). Emits subtle puffs/blades while walking and expressive trails
 * while sprinting or landing, reacting accurately to grass meadows vs sandy flagstone paths.
 */
export function createFootstepParticleSystem(
  initialTheme: DioramaPaletteTheme,
  initialQuality: RenderQualityPreset = 'high'
): FootstepParticleSystemHandle {
  const group = new THREE.Group();
  group.name = 'MitoFootstepParticles';

  const dustGeo = buildDustPuffGeometry();
  const bladeGeo = buildGrassBladeGeometry();

  const dustMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.87,
    metalness: 0.02,
    flatShading: true,
  });

  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, MAX_DUST_SLOTS);
  dustMesh.name = 'FootstepDustPuffs';
  dustMesh.frustumCulled = false;
  dustMesh.castShadow = false;
  dustMesh.receiveShadow = true;

  const bladeMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, MAX_BLADE_SLOTS);
  bladeMesh.name = 'FootstepGrassBlades';
  bladeMesh.frustumCulled = false;
  bladeMesh.castShadow = false;
  bladeMesh.receiveShadow = true;

  group.add(dustMesh, bladeMesh);

  const dustSlots: ParticleSlot[] = Array.from(
    { length: MAX_DUST_SLOTS },
    createEmptySlot
  );
  const bladeSlots: ParticleSlot[] = Array.from(
    { length: MAX_BLADE_SLOTS },
    createEmptySlot
  );

  // Reusable scratch objects (zero per-frame heap allocation)
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  // Palette-derived color banks
  const pathDustColors = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
  const grassDustColors = [new THREE.Color(), new THREE.Color()];
  const woodDustColor = new THREE.Color();
  const grassBladeColors = [
    new THREE.Color(),
    new THREE.Color(),
    new THREE.Color(),
    new THREE.Color(),
  ];

  // Deterministic fast PRNG for reproducible particle spread
  let rngState = 0x51a7c3d9;
  const nextRand = (): number => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 0xffffffff;
  };

  let dustLimit = MAX_DUST_SLOTS;
  let bladeLimit = MAX_BLADE_SLOTS;
  let dustCursor = 0;
  let bladeCursor = 0;
  let strideAccumulator = 0;
  let footSide = 1;
  let totalEmittedDust = 0;
  let totalEmittedBlades = 0;

  const hideAllInstances = () => {
    dummy.position.set(0, -999, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    for (let i = 0; i < MAX_DUST_SLOTS; i += 1) {
      dustMesh.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < MAX_BLADE_SLOTS; i += 1) {
      bladeMesh.setMatrixAt(i, dummy.matrix);
    }
    dustMesh.instanceMatrix.needsUpdate = true;
    bladeMesh.instanceMatrix.needsUpdate = true;
  };

  const applyPalette = (theme: DioramaPaletteTheme) => {
    const sand = new THREE.Color(theme.sandPath);
    const primary = new THREE.Color(theme.grassPrimary);
    const secondary = new THREE.Color(theme.grassSecondary);
    const sun = new THREE.Color(theme.sunColor);

    // Warm sandy / sunlit stone dust for organic paths & flagstones
    pathDustColors[0].copy(sand).lerp(new THREE.Color('#efe2c6'), 0.45);
    pathDustColors[1].copy(sand).lerp(sun, 0.28);
    pathDustColors[2].copy(sand).lerp(new THREE.Color('#c8ba9e'), 0.35);

    // Subtle earthy loam dust for meadow turf
    grassDustColors[0].copy(sand).lerp(new THREE.Color('#b6a583'), 0.42);
    grassDustColors[1].copy(sand).lerp(primary, 0.22);

    // Light dry timber dust on bridge/pier planks
    woodDustColor.copy(sand).lerp(new THREE.Color('#d9c5a0'), 0.5);

    // Crisp Low Poly grass blade greens matching sunlit lime, meadow & olive moss
    grassBladeColors[0].copy(primary).lerp(new THREE.Color('#a6de58'), 0.46);
    grassBladeColors[1].copy(primary).lerp(new THREE.Color('#6dc045'), 0.36);
    grassBladeColors[2].copy(primary).lerp(new THREE.Color('#86a93f'), 0.52);
    grassBladeColors[3].copy(secondary).lerp(new THREE.Color('#4b8c3b'), 0.32);

    // Seed initial instance color buffers so WebGL never reads uninitialized colors
    for (let i = 0; i < MAX_DUST_SLOTS; i += 1) {
      dustMesh.setColorAt(i, pathDustColors[i % pathDustColors.length]);
    }
    for (let i = 0; i < MAX_BLADE_SLOTS; i += 1) {
      bladeMesh.setColorAt(i, grassBladeColors[i % grassBladeColors.length]);
    }
    if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;
    if (bladeMesh.instanceColor) bladeMesh.instanceColor.needsUpdate = true;
  };

  const applyQuality = (quality: RenderQualityPreset) => {
    const ratio = quality === 'low' ? 0.5 : quality === 'medium' ? 0.78 : 1.0;
    dustLimit = Math.max(12, Math.round(MAX_DUST_SLOTS * ratio));
    bladeLimit = Math.max(10, Math.round(MAX_BLADE_SLOTS * ratio));
    dustMesh.count = dustLimit;
    bladeMesh.count = bladeLimit;
  };

  hideAllInstances();
  applyPalette(initialTheme);
  applyQuality(initialQuality);

  const spawnDust = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    baseScale: number,
    maxAge: number,
    surface: AldeaFootstepSurface
  ) => {
    const idx = dustCursor % dustLimit;
    dustCursor = (dustCursor + 1) % dustLimit;
    const slot = dustSlots[idx];
    slot.active = true;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.rx = nextRand() * Math.PI * 2;
    slot.ry = nextRand() * Math.PI * 2;
    slot.rz = nextRand() * Math.PI * 2;
    slot.vrx = (nextRand() - 0.5) * 3.4;
    slot.vry = (nextRand() - 0.5) * 3.8;
    slot.vrz = (nextRand() - 0.5) * 3.2;
    slot.baseScale = baseScale;
    slot.groundY = y;

    if (surface === 'grass') {
      tmpColor.copy(grassDustColors[idx % grassDustColors.length]);
    } else if (surface === 'wood') {
      tmpColor.copy(woodDustColor);
    } else {
      tmpColor.copy(pathDustColors[idx % pathDustColors.length]);
    }
    tmpColor.multiplyScalar(0.94 + nextRand() * 0.12);
    dustMesh.setColorAt(idx, tmpColor);
    if (dustMesh.instanceColor) {
      dustMesh.instanceColor.needsUpdate = true;
    }
    totalEmittedDust += 1;
  };

  const spawnBlade = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    baseScale: number,
    maxAge: number
  ) => {
    const idx = bladeCursor % bladeLimit;
    bladeCursor = (bladeCursor + 1) % bladeLimit;
    const slot = bladeSlots[idx];
    slot.active = true;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.rx = (nextRand() - 0.5) * 1.1;
    slot.ry = nextRand() * Math.PI * 2;
    slot.rz = (nextRand() - 0.5) * 1.1;
    slot.vrx = (nextRand() - 0.5) * 9.5;
    slot.vry = (nextRand() - 0.5) * 8.0;
    slot.vrz = (nextRand() - 0.5) * 9.5;
    slot.baseScale = baseScale;
    slot.groundY = y;

    tmpColor.copy(grassBladeColors[idx % grassBladeColors.length]);
    tmpColor.multiplyScalar(0.92 + nextRand() * 0.16);
    bladeMesh.setColorAt(idx, tmpColor);
    if (bladeMesh.instanceColor) {
      bladeMesh.instanceColor.needsUpdate = true;
    }
    totalEmittedBlades += 1;
  };

  const emitFootstep = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    isSprinting: boolean,
    surface: AldeaFootstepSurface
  ) => {
    // Facing forward vector in Three.js (+Z at yaw=0): (sin(yaw), cos(yaw))
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = fwdZ;
    const rightZ = -fwdX;

    footSide = -footSide;
    const footX = x + rightX * (0.16 * footSide) - fwdX * 0.14;
    const footZ = z + rightZ * (0.16 * footSide) - fwdZ * 0.14;
    const baseY = y + 0.05;

    if (surface === 'grass') {
      // Subtle on walk (1 dust + 1-2 blades), lively & expressive on sprint (2-3 dust + 3-4 blades)
      const dustCount = isSprinting ? 2 + (nextRand() > 0.45 ? 1 : 0) : 1;
      const bladeCount = isSprinting
        ? 3 + (nextRand() > 0.5 ? 1 : 0)
        : 1 + (nextRand() > 0.55 ? 1 : 0);

      for (let i = 0; i < dustCount; i += 1) {
        const spreadX = (nextRand() - 0.5) * (isSprinting ? 0.9 : 0.48);
        const spreadZ = (nextRand() - 0.5) * (isSprinting ? 0.9 : 0.48);
        const kick = isSprinting ? 1.15 : 0.48;
        spawnDust(
          footX + (nextRand() - 0.5) * 0.14,
          baseY,
          footZ + (nextRand() - 0.5) * 0.14,
          -fwdX * kick + spreadX,
          (isSprinting ? 0.95 : 0.55) + nextRand() * (isSprinting ? 0.65 : 0.35),
          -fwdZ * kick + spreadZ,
          (isSprinting ? 0.92 : 0.64) + nextRand() * 0.34,
          (isSprinting ? 0.48 : 0.38) + nextRand() * 0.16,
          'grass'
        );
      }

      for (let i = 0; i < bladeCount; i += 1) {
        const kick = isSprinting ? 1.65 : 0.72;
        const sideKick = (nextRand() - 0.5) * (isSprinting ? 1.85 : 0.95);
        spawnBlade(
          footX + (nextRand() - 0.5) * 0.18,
          baseY + 0.03,
          footZ + (nextRand() - 0.5) * 0.18,
          -fwdX * kick + rightX * sideKick,
          (isSprinting ? 2.25 : 1.45) + nextRand() * (isSprinting ? 0.85 : 0.55),
          -fwdZ * kick + rightZ * sideKick,
          (isSprinting ? 1.05 : 0.82) + nextRand() * 0.38,
          (isSprinting ? 0.62 : 0.48) + nextRand() * 0.18
        );
      }
      return;
    }

    if (surface === 'path' || surface === 'plaza') {
      // Warm sandy/stone dust puffs only (zero grass blades on paths or flagstones!)
      const dustCount = isSprinting ? 3 + (nextRand() > 0.4 ? 1 : 0) : 2;
      for (let i = 0; i < dustCount; i += 1) {
        const kick = isSprinting ? 1.25 : 0.52;
        const spreadX = (nextRand() - 0.5) * (isSprinting ? 1.15 : 0.58);
        const spreadZ = (nextRand() - 0.5) * (isSprinting ? 1.15 : 0.58);
        spawnDust(
          footX + (nextRand() - 0.5) * 0.16,
          baseY,
          footZ + (nextRand() - 0.5) * 0.16,
          -fwdX * kick + spreadX,
          (isSprinting ? 1.12 : 0.68) + nextRand() * (isSprinting ? 0.72 : 0.4),
          -fwdZ * kick + spreadZ,
          (isSprinting ? 1.08 : 0.74) + nextRand() * 0.4,
          (isSprinting ? 0.56 : 0.44) + nextRand() * 0.18,
          surface
        );
      }
      return;
    }

    // Wooden bridge / pier: subtle dry dust puff
    const woodCount = isSprinting ? 2 : 1;
    for (let i = 0; i < woodCount; i += 1) {
      spawnDust(
        footX + (nextRand() - 0.5) * 0.12,
        baseY,
        footZ + (nextRand() - 0.5) * 0.12,
        (nextRand() - 0.5) * 0.5,
        0.55 + nextRand() * 0.38,
        (nextRand() - 0.5) * 0.5,
        0.58 + nextRand() * 0.24,
        0.34 + nextRand() * 0.12,
        'wood'
      );
    }
  };

  const emitLandingBurst = (
    x: number,
    y: number,
    z: number,
    surface: AldeaFootstepSurface
  ) => {
    const dustCount = surface === 'wood' ? 3 : 5;
    for (let i = 0; i < dustCount; i += 1) {
      const angle = (i / dustCount) * Math.PI * 2 + nextRand() * 0.5;
      const spd = 0.85 + nextRand() * 0.65;
      spawnDust(
        x + Math.cos(angle) * 0.16,
        y + 0.06,
        z + Math.sin(angle) * 0.16,
        Math.cos(angle) * spd,
        0.9 + nextRand() * 0.55,
        Math.sin(angle) * spd,
        0.88 + nextRand() * 0.34,
        0.48 + nextRand() * 0.16,
        surface
      );
    }
    if (surface === 'grass') {
      const bladeCount = 5;
      for (let i = 0; i < bladeCount; i += 1) {
        const angle = (i / bladeCount) * Math.PI * 2 + nextRand() * 0.5;
        const spd = 1.15 + nextRand() * 0.85;
        spawnBlade(
          x + Math.cos(angle) * 0.14,
          y + 0.08,
          z + Math.sin(angle) * 0.14,
          Math.cos(angle) * spd,
          2.05 + nextRand() * 0.85,
          Math.sin(angle) * spd,
          0.96 + nextRand() * 0.36,
          0.58 + nextRand() * 0.16
        );
      }
    }
  };

  const reset = () => {
    strideAccumulator = 0;
    totalEmittedDust = 0;
    totalEmittedBlades = 0;
    for (let i = 0; i < MAX_DUST_SLOTS; i += 1) {
      dustSlots[i].active = false;
    }
    for (let i = 0; i < MAX_BLADE_SLOTS; i += 1) {
      bladeSlots[i].active = false;
    }
    hideAllInstances();
  };

  const update = (input: FootstepStepInput) => {
    const dt = Math.min(0.05, Math.max(0, input.dt));

    // 1. Emit footstep particles along Mito's stride when moving on exterior ground
    if (input.enabled && !input.reducedMotion && input.surface && input.speed > 0.35) {
      const strideLength = input.isSprinting ? 0.62 : 0.96;
      strideAccumulator += input.speed * dt;
      while (strideAccumulator >= strideLength) {
        strideAccumulator -= strideLength;
        emitFootstep(
          input.x,
          input.y,
          input.z,
          input.yaw,
          input.isSprinting,
          input.surface
        );
      }
    } else if (input.speed <= 0.1) {
      // Prime half a stride so the very first step when starting to move gives instant feedback
      strideAccumulator = Math.min(strideAccumulator, 0.45);
    }

    // 2. Step dust puff physics (soft buoyancy + drag + pop-in / shrink-out scale envelope)
    let dustDirty = false;
    for (let i = 0; i < dustLimit; i += 1) {
      const s = dustSlots[i];
      if (!s.active) continue;
      dustDirty = true;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        dummy.position.set(0, -999, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        dustMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const lifeT = s.age / s.maxAge;
      const drag = Math.exp(-3.4 * dt);
      s.vx *= drag;
      s.vz *= drag;
      s.vy = s.vy * Math.exp(-2.2 * dt) - 1.45 * dt;
      s.x += s.vx * dt;
      s.y = Math.max(s.groundY - 0.02, s.y + s.vy * dt);
      s.z += s.vz * dt;
      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      s.rz += s.vrz * dt;

      // Smooth puff envelope: quick expand (0..0.24), gentle dissolve (0.24..1.0)
      const scaleEnvelope =
        lifeT < 0.24
          ? 0.45 + (lifeT / 0.24) * 0.72
          : 1.17 * Math.pow(1 - (lifeT - 0.24) / 0.76, 1.35);
      const finalScale = Math.max(0.001, s.baseScale * scaleEnvelope);

      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(s.rx, s.ry, s.rz);
      dummy.scale.set(finalScale, finalScale * 0.85, finalScale);
      dummy.updateMatrix();
      dustMesh.setMatrixAt(i, dummy.matrix);
    }
    if (dustDirty) {
      dustMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Step grass blade physics (crisp parabolic hop + gravity + lively 3D tumble)
    let bladeDirty = false;
    for (let i = 0; i < bladeLimit; i += 1) {
      const s = bladeSlots[i];
      if (!s.active) continue;
      bladeDirty = true;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        dummy.position.set(0, -999, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        bladeMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const lifeT = s.age / s.maxAge;
      const airDrag = Math.exp(-1.5 * dt);
      s.vx *= airDrag;
      s.vz *= airDrag;
      s.vy -= 7.8 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.y < s.groundY) {
        s.y = s.groundY;
        s.vy *= -0.22;
        s.vx *= 0.55;
        s.vz *= 0.55;
      }
      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      s.rz += s.vrz * dt;

      const scaleEnvelope =
        lifeT < 0.14 ? 0.6 + (lifeT / 0.14) * 0.4 : lifeT > 0.72 ? (1 - lifeT) / 0.28 : 1;
      const finalScale = Math.max(0.001, s.baseScale * scaleEnvelope);

      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(s.rx, s.ry, s.rz);
      dummy.scale.set(finalScale, finalScale, finalScale);
      dummy.updateMatrix();
      bladeMesh.setMatrixAt(i, dummy.matrix);
    }
    if (bladeDirty) {
      bladeMesh.instanceMatrix.needsUpdate = true;
    }
  };

  const getStats = (): FootstepParticleStats => {
    let activeDust = 0;
    let activeBlades = 0;
    for (let i = 0; i < dustLimit; i += 1) {
      if (dustSlots[i].active) activeDust += 1;
    }
    for (let i = 0; i < bladeLimit; i += 1) {
      if (bladeSlots[i].active) activeBlades += 1;
    }
    return {
      activeDust,
      activeBlades,
      totalEmittedDust,
      totalEmittedBlades,
    };
  };

  const dispose = () => {
    dustGeo.dispose();
    bladeGeo.dispose();
    dustMat.dispose();
    bladeMat.dispose();
  };

  return {
    group,
    dustMesh,
    bladeMesh,
    update,
    emitLandingBurst,
    applyPalette,
    applyQuality,
    reset,
    getStats,
    dispose,
  };
}
