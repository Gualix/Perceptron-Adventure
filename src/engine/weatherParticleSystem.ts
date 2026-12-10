/**
 * Procedural Real-Time 3D Weather & Ambient Particle System for PERCEPTRON.
 *
 * Strictly adheres to PERCEPTRON's Low Poly engine invariants:
 * - 100% procedural geometries (0 GLB, 0 external textures)
 * - At most +4 InstancedMesh draw calls (0 DC when inactive via mesh visibility culling)
 * - Uses lightweight translucent MeshBasicMaterial (never violates matte MeshStandardMaterial
 *   emissive/roughness audits and adds zero PointLights)
 * - Zero per-frame heap allocations; staggered terrain-height caching; FPS-adaptive densityScale;
 *   deterministic disposal; respects quality & reducedMotion.
 */

import * as THREE from 'three';
import type { RenderQualityPreset } from '../core/engineBenchmark';

const MAX_RAIN_DROPS = 260;
const MAX_RAIN_RIPPLES = 48;
const MAX_FIREFLIES = 76;
const MAX_PLAZA_DUST = 92;

export interface WeatherParticleStepInput {
  readonly dt: number;
  readonly elapsedSec: number;
  readonly anchorX: number;
  readonly anchorZ: number;
  readonly areaRadius: number;
  readonly rainFactor: number;
  readonly windStrength: number;
  readonly fireflyIntensity: number;
  readonly plazaDustIntensity: number;
  /** Optional 0.2..1.0 FPS-adaptive density multiplier from the shared performance governor. */
  readonly densityScale?: number;
  readonly visible: boolean;
  readonly reducedMotion: boolean;
  readonly groundHeightAt: (x: number, z: number) => number;
}

export interface WeatherParticleStats {
  readonly activeRainDrops: number;
  readonly activeRainRipples: number;
  readonly activeFireflies: number;
  readonly activePlazaDust: number;
  readonly visibleMeshes: number;
  readonly appliedDensityScale: number;
  readonly groundQueriesLastFrame: number;
}

export interface WeatherParticleSystemHandle {
  readonly group: THREE.Group;
  readonly rainMesh: THREE.InstancedMesh;
  readonly rippleMesh: THREE.InstancedMesh;
  readonly fireflyMesh: THREE.InstancedMesh;
  readonly dustMesh: THREE.InstancedMesh;
  update(input: WeatherParticleStepInput): void;
  applyQuality(quality: RenderQualityPreset, isSoftwareWebGL?: boolean): void;
  getStats(): WeatherParticleStats;
  dispose(): void;
}

interface RainDropSlot {
  ox: number;
  y: number;
  oz: number;
  speed: number;
  length: number;
  cachedGy: number;
  hasGround: boolean;
}

interface RainRippleSlot {
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface FireflySeed {
  readonly angle: number;
  readonly radiusFrac: number;
  readonly baseHeight: number;
  readonly freqA: number;
  readonly freqB: number;
  readonly phase: number;
  readonly pulseFreq: number;
  readonly pulsePhase: number;
  readonly warmMix: number;
  readonly baseScale: number;
}

interface DustSeed {
  readonly angle: number;
  readonly radiusFrac: number;
  readonly baseHeight: number;
  readonly driftSpeed: number;
  readonly windFactor: number;
  readonly riseSpeed: number;
  readonly phase: number;
  readonly baseScale: number;
  readonly toneMix: number;
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export function createWeatherParticleSystem(
  initialQuality: RenderQualityPreset = 'high',
  isSoftwareWebGL = false,
  seed = 0x7319b42d
): WeatherParticleSystemHandle {
  const rand = createSeededRng(seed);
  const group = new THREE.Group();
  group.name = 'ProceduralWeatherAndAmbientParticles';

  // 1. Light rain streaks — slender translucent faceted prisms
  const rainGeo = new THREE.CylinderGeometry(0.011, 0.017, 0.72, 3, 1, true);
  const rainMat = new THREE.MeshBasicMaterial({
    color: '#d4e6f5',
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, MAX_RAIN_DROPS);
  rainMesh.name = 'WeatherRainStreaks';
  rainMesh.frustumCulled = false;
  rainMesh.castShadow = false;
  rainMesh.receiveShadow = false;
  rainMesh.visible = false;

  // 2. Subtle rain ground impact ripples
  const rippleGeo = new THREE.RingGeometry(0.09, 0.145, 8);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: '#dcebf7',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rippleMesh = new THREE.InstancedMesh(rippleGeo, rippleMat, MAX_RAIN_RIPPLES);
  rippleMesh.name = 'WeatherRainRipples';
  rippleMesh.frustumCulled = false;
  rippleMesh.castShadow = false;
  rippleMesh.receiveShadow = false;
  rippleMesh.visible = false;

  // 3. Organic forest fireflies — delicate warm golden-lime faceted motes
  const fireflyGeo = new THREE.OctahedronGeometry(0.062, 0);
  const fireflyMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const fireflyMesh = new THREE.InstancedMesh(fireflyGeo, fireflyMat, MAX_FIREFLIES);
  fireflyMesh.name = 'AmbientForestFireflies';
  fireflyMesh.frustumCulled = false;
  fireflyMesh.castShadow = false;
  fireflyMesh.receiveShadow = false;
  fireflyMesh.visible = false;

  // 4. Suspended sunlit plaza & floating-island wind-pollen dust motes
  const dustGeo = new THREE.TetrahedronGeometry(0.044, 0);
  const dustMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, MAX_PLAZA_DUST);
  dustMesh.name = 'AmbientPlazaDustMotes';
  dustMesh.frustumCulled = false;
  dustMesh.castShadow = false;
  dustMesh.receiveShadow = false;
  dustMesh.visible = false;

  group.add(rainMesh, rippleMesh, fireflyMesh, dustMesh);

  // Pre-allocate deterministic particle pools (zero GC during animation)
  const rainDrops: RainDropSlot[] = Array.from({ length: MAX_RAIN_DROPS }, () => ({
    ox: (rand() * 2 - 1) * 1.0,
    y: rand() * 15.0,
    oz: (rand() * 2 - 1) * 1.0,
    speed: 11.5 + rand() * 4.5,
    length: 0.72 + rand() * 0.55,
    cachedGy: 0,
    hasGround: false,
  }));

  const ripples: RainRippleSlot[] = Array.from(
    { length: MAX_RAIN_RIPPLES },
    (_, idx) => ({
      x: (rand() * 2 - 1) * 12,
      y: 0,
      z: (rand() * 2 - 1) * 12,
      age: (idx / MAX_RAIN_RIPPLES) * 0.65,
      maxAge: 0.48 + rand() * 0.34,
      maxScale: 0.85 + rand() * 0.7,
    })
  );

  const fireflies: readonly FireflySeed[] = Array.from({ length: MAX_FIREFLIES }, () => ({
    angle: rand() * Math.PI * 2,
    radiusFrac: 0.14 + Math.sqrt(rand()) * 0.84,
    baseHeight: 0.65 + rand() * 2.25,
    freqA: 0.32 + rand() * 0.42,
    freqB: 0.24 + rand() * 0.36,
    phase: rand() * Math.PI * 2,
    pulseFreq: 1.05 + rand() * 1.25,
    pulsePhase: rand() * Math.PI * 2,
    warmMix: rand(),
    baseScale: 0.72 + rand() * 0.56,
  }));

  const dustMotes: readonly DustSeed[] = Array.from({ length: MAX_PLAZA_DUST }, () => ({
    angle: rand() * Math.PI * 2,
    radiusFrac: 0.08 + Math.sqrt(rand()) * 0.88,
    baseHeight: 0.45 + rand() * 3.35,
    driftSpeed: 0.18 + rand() * 0.28,
    windFactor: 0.45 + rand() * 0.75,
    riseSpeed: 0.1 + rand() * 0.18,
    phase: rand() * Math.PI * 2,
    baseScale: 0.66 + rand() * 0.62,
    toneMix: rand(),
  }));

  // Pre-allocated ground elevation caches (slashing per-frame groundHeightAt calls by ~75%)
  const fireflyGroundCache = new Float32Array(MAX_FIREFLIES);
  const fireflyGroundSeeded = new Uint8Array(MAX_FIREFLIES);
  const dustGroundCache = new Float32Array(MAX_PLAZA_DUST);
  const dustGroundSeeded = new Uint8Array(MAX_PLAZA_DUST);

  // Reusable scratch objects (zero per-frame heap allocation)
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const fireflyColorA = new THREE.Color('#eef79b'); // soft chartreuse-gold
  const fireflyColorB = new THREE.Color('#ffd478'); // warm honey amber
  const dustColorA = new THREE.Color('#fff5dc'); // sunlit cream
  const dustColorB = new THREE.Color('#d8f0c8'); // airy archipelago pollen-sage

  let rainCap = MAX_RAIN_DROPS;
  let rippleCap = MAX_RAIN_RIPPLES;
  let fireflyCap = MAX_FIREFLIES;
  let dustCap = MAX_PLAZA_DUST;

  let lastActiveRain = 0;
  let lastActiveRipples = 0;
  let lastActiveFireflies = 0;
  let lastActiveDust = 0;
  let lastDensityScale = 1;
  let lastGroundQueries = 0;

  let frameCounter = 0;
  let lastAnchorX = Number.NaN;
  let lastAnchorZ = Number.NaN;

  // Initialize instance color buffers once so WebGL never reads uninitialized attributes
  for (let i = 0; i < MAX_FIREFLIES; i += 1) {
    tmpColor.copy(fireflyColorA).lerp(fireflyColorB, fireflies[i]!.warmMix);
    fireflyMesh.setColorAt(i, tmpColor);
  }
  if (fireflyMesh.instanceColor) fireflyMesh.instanceColor.needsUpdate = true;

  for (let i = 0; i < MAX_PLAZA_DUST; i += 1) {
    tmpColor.copy(dustColorA).lerp(dustColorB, dustMotes[i]!.toneMix);
    dustMesh.setColorAt(i, tmpColor);
  }
  if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;

  const applyQuality = (quality: RenderQualityPreset, softwareFlag = isSoftwareWebGL) => {
    const baseRatio = quality === 'low' ? 0.45 : quality === 'medium' ? 0.74 : 1.0;
    const ratio = softwareFlag ? Math.min(baseRatio, 0.55) : baseRatio;
    rainCap = Math.max(48, Math.round(MAX_RAIN_DROPS * ratio));
    rippleCap = Math.max(14, Math.round(MAX_RAIN_RIPPLES * ratio));
    fireflyCap = Math.max(20, Math.round(MAX_FIREFLIES * ratio));
    dustCap = Math.max(24, Math.round(MAX_PLAZA_DUST * ratio));
  };

  applyQuality(initialQuality, isSoftwareWebGL);

  const update = (input: WeatherParticleStepInput) => {
    lastGroundQueries = 0;

    if (!input.visible) {
      rainMesh.visible = false;
      rippleMesh.visible = false;
      fireflyMesh.visible = false;
      dustMesh.visible = false;
      lastActiveRain = 0;
      lastActiveRipples = 0;
      lastActiveFireflies = 0;
      lastActiveDust = 0;
      return;
    }

    frameCounter = (frameCounter + 1) & 0x7fffffff;
    const strideBucket = frameCounter & 3; // 4-way staggered refresh bucket

    const anchorMovedFar =
      !Number.isFinite(lastAnchorX) ||
      Math.hypot(input.anchorX - lastAnchorX, input.anchorZ - lastAnchorZ) > 1.85;
    if (anchorMovedFar) {
      lastAnchorX = input.anchorX;
      lastAnchorZ = input.anchorZ;
    }

    const dt = Math.min(0.05, Math.max(0, input.dt));
    const t = input.reducedMotion ? 0 : input.elapsedSec;
    const radius = Math.max(8, input.areaRadius);
    const windStrength = Math.max(0, Math.min(2, input.windStrength));
    const windTilt = 0.08 + windStrength * 0.16;
    const rainFactor = Math.max(0, Math.min(1, input.rainFactor));
    const fireflyIntensity = Math.max(0, Math.min(1, input.fireflyIntensity));
    const plazaDustIntensity = Math.max(0, Math.min(1, input.plazaDustIntensity));

    const rawScale = input.densityScale ?? 1;
    const densityScale = Number.isFinite(rawScale)
      ? Math.max(0.22, Math.min(1, rawScale))
      : 1;
    lastDensityScale = densityScale;

    // 1. Light Rain Streaks & Ground Ripples
    if (rainFactor > 0.025) {
      const rainCount = Math.max(10, Math.round(rainCap * rainFactor * densityScale));
      rainMesh.visible = true;
      rainMesh.count = rainCount;
      rainMat.opacity = 0.12 + rainFactor * 0.24;
      lastActiveRain = rainCount;

      const rainSpan = Math.min(34, radius * 1.15);
      const rainCeiling = 15.5;
      const windDriftX = (0.8 + windStrength * 2.2) * (input.reducedMotion ? 0 : dt);
      const windDriftZ = (0.35 + windStrength * 0.8) * (input.reducedMotion ? 0 : dt);

      for (let i = 0; i < rainCount; i += 1) {
        const drop = rainDrops[i]!;
        let wrapped = false;
        if (!input.reducedMotion) {
          drop.y -= drop.speed * dt;
          drop.ox += windDriftX / rainSpan;
          drop.oz += windDriftZ / rainSpan;
          if (drop.ox > 1) {
            drop.ox -= 2;
            wrapped = true;
          }
          if (drop.ox < -1) {
            drop.ox += 2;
            wrapped = true;
          }
          if (drop.oz > 1) {
            drop.oz -= 2;
            wrapped = true;
          }
          if (drop.oz < -1) {
            drop.oz += 2;
            wrapped = true;
          }
        }
        const wx = input.anchorX + drop.ox * rainSpan;
        const wz = input.anchorZ + drop.oz * rainSpan;

        if (!drop.hasGround || wrapped || anchorMovedFar || (i & 3) === strideBucket) {
          drop.cachedGy = input.groundHeightAt(wx, wz);
          drop.hasGround = true;
          lastGroundQueries += 1;
        }
        const gy = drop.cachedGy;

        if (drop.y < gy + 0.15) {
          drop.y = gy + rainCeiling * (0.72 + (i % 7) * 0.045);
        }

        dummy.position.set(wx, drop.y, wz);
        dummy.rotation.set(windTilt * 0.45, 0, -windTilt);
        dummy.scale.set(1, drop.length, 1);
        dummy.updateMatrix();
        rainMesh.setMatrixAt(i, dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;

      // Ground splash rings
      const rippleCount = Math.max(5, Math.round(rippleCap * rainFactor * densityScale));
      rippleMesh.visible = !input.reducedMotion;
      rippleMesh.count = rippleCount;
      rippleMat.opacity = 0.1 + rainFactor * 0.22;
      lastActiveRipples = input.reducedMotion ? 0 : rippleCount;

      if (!input.reducedMotion) {
        const rippleRadius = Math.min(24, radius * 0.82);
        for (let i = 0; i < rippleCount; i += 1) {
          const r = ripples[i]!;
          r.age += dt;
          if (r.age >= r.maxAge) {
            r.age -= r.maxAge;
            const ang = rand() * Math.PI * 2;
            const dist = Math.sqrt(rand()) * rippleRadius;
            r.x = input.anchorX + Math.cos(ang) * dist;
            r.z = input.anchorZ + Math.sin(ang) * dist;
            r.y = input.groundHeightAt(r.x, r.z) + 0.045;
            lastGroundQueries += 1;
          }
          const life = Math.max(0, Math.min(1, r.age / r.maxAge));
          const scale = (0.28 + life * 1.15) * r.maxScale;
          const fadeScale = life > 0.72 ? (1 - life) / 0.28 : 1;
          dummy.position.set(r.x, r.y, r.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(scale, 1, scale * Math.max(0.05, fadeScale));
          dummy.updateMatrix();
          rippleMesh.setMatrixAt(i, dummy.matrix);
        }
        rippleMesh.instanceMatrix.needsUpdate = true;
      }
    } else {
      rainMesh.visible = false;
      rippleMesh.visible = false;
      lastActiveRain = 0;
      lastActiveRipples = 0;
    }

    // 2. Organic Forest Fireflies
    if (fireflyIntensity > 0.03) {
      const activeCount = Math.max(
        6,
        Math.round(fireflyCap * fireflyIntensity * densityScale)
      );
      fireflyMesh.visible = true;
      fireflyMesh.count = activeCount;
      fireflyMat.opacity = 0.35 + fireflyIntensity * 0.54;
      lastActiveFireflies = activeCount;

      const spread = Math.min(28, radius * 0.94);
      const gentleWindPush = windStrength * 0.55;
      for (let i = 0; i < activeCount; i += 1) {
        const f = fireflies[i]!;
        const baseX = input.anchorX + Math.cos(f.angle) * f.radiusFrac * spread;
        const baseZ = input.anchorZ + Math.sin(f.angle) * f.radiusFrac * spread;
        const wx =
          baseX +
          Math.sin(t * f.freqA + f.phase) * (1.35 + gentleWindPush * 0.4) +
          Math.cos(t * f.freqB * 0.7 + f.phase * 1.7) * 0.6;
        const wz =
          baseZ +
          Math.cos(t * f.freqB + f.phase * 1.3) * 1.35 +
          Math.sin(t * f.freqA * 0.65 + f.phase) * 0.55;

        if (!fireflyGroundSeeded[i] || anchorMovedFar || (i & 3) === strideBucket) {
          fireflyGroundCache[i] = input.groundHeightAt(wx, wz);
          fireflyGroundSeeded[i] = 1;
          lastGroundQueries += 1;
        }
        const gy = fireflyGroundCache[i]!;
        const bob = Math.sin(t * (f.freqA + 0.45) + f.phase) * 0.32;
        const wy = gy + f.baseHeight + bob;

        // Organic breathing glow pulse + gentle outer-rim distance taper
        const rawPulse = input.reducedMotion
          ? 0.75
          : 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(t * f.pulseFreq + f.pulsePhase));
        const edgeAtten = f.radiusFrac > 0.85 ? 1 - (f.radiusFrac - 0.85) * 2.4 : 1;
        const finalScale = Math.max(
          0.08,
          f.baseScale * (0.55 + rawPulse * 0.85) * Math.max(0.35, edgeAtten)
        );

        dummy.position.set(wx, wy, wz);
        dummy.rotation.set(t * 0.4 + f.phase, t * 0.6, 0);
        dummy.scale.setScalar(finalScale);
        dummy.updateMatrix();
        fireflyMesh.setMatrixAt(i, dummy.matrix);
      }
      fireflyMesh.instanceMatrix.needsUpdate = true;
    } else {
      fireflyMesh.visible = false;
      lastActiveFireflies = 0;
    }

    // 3. Suspended Sunlit Plaza Dust & Floating-Island Wind Pollen Motes
    if (plazaDustIntensity > 0.03) {
      const activeCount = Math.max(
        8,
        Math.round(dustCap * plazaDustIntensity * densityScale)
      );
      dustMesh.visible = true;
      dustMesh.count = activeCount;
      dustMat.opacity = 0.22 + plazaDustIntensity * 0.38;
      lastActiveDust = activeCount;

      const spread = Math.min(25, radius * 0.82);
      const windGust = 0.55 + windStrength * 0.95;
      for (let i = 0; i < activeCount; i += 1) {
        const d = dustMotes[i]!;
        // Wind-carried diagonal circulation smoothly wrapped around the island terrace
        const windAdvance = (t * d.driftSpeed * 0.28 * windGust * d.windFactor) % 2;
        const localAngle = d.angle + Math.sin(t * 0.14 + d.phase) * 0.18;
        const baseX = input.anchorX + Math.cos(localAngle) * d.radiusFrac * spread;
        const baseZ = input.anchorZ + Math.sin(localAngle) * d.radiusFrac * spread;
        const driftX =
          Math.sin(t * d.driftSpeed + d.phase) * 1.25 + (windAdvance - 1) * 1.45;
        const driftZ =
          Math.cos(t * d.driftSpeed * 0.82 + d.phase * 1.4) * 1.15 +
          (windAdvance - 1) * 0.62;
        const wx = baseX + driftX;
        const wz = baseZ + driftZ;

        if (!dustGroundSeeded[i] || anchorMovedFar || (i & 3) === strideBucket) {
          dustGroundCache[i] = input.groundHeightAt(wx, wz);
          dustGroundSeeded[i] = 1;
          lastGroundQueries += 1;
        }
        const gy = dustGroundCache[i]!;
        const verticalLoop = ((d.baseHeight + t * d.riseSpeed) % 3.6) + 0.35;
        const wy = gy + verticalLoop;

        // Soft fade-in near ground, fade-out near sky ceiling & outer island edge
        const heightNorm = Math.max(0, Math.min(1, (verticalLoop - 0.35) / 3.6));
        const edgeFade = Math.sin(heightNorm * Math.PI);
        const radialFade = d.radiusFrac > 0.82 ? 1 - (d.radiusFrac - 0.82) * 2.2 : 1;
        const scale = Math.max(
          0.05,
          d.baseScale * (0.4 + edgeFade * 0.75) * Math.max(0.35, radialFade)
        );

        dummy.position.set(wx, wy, wz);
        dummy.rotation.set(t * 0.25 + d.phase, t * 0.35, d.phase);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        dustMesh.setMatrixAt(i, dummy.matrix);
      }
      dustMesh.instanceMatrix.needsUpdate = true;
    } else {
      dustMesh.visible = false;
      lastActiveDust = 0;
    }
  };

  const getStats = (): WeatherParticleStats => ({
    activeRainDrops: lastActiveRain,
    activeRainRipples: lastActiveRipples,
    activeFireflies: lastActiveFireflies,
    activePlazaDust: lastActiveDust,
    visibleMeshes:
      (rainMesh.visible ? 1 : 0) +
      (rippleMesh.visible ? 1 : 0) +
      (fireflyMesh.visible ? 1 : 0) +
      (dustMesh.visible ? 1 : 0),
    appliedDensityScale: lastDensityScale,
    groundQueriesLastFrame: lastGroundQueries,
  });

  const dispose = () => {
    rainGeo.dispose();
    rainMat.dispose();
    rippleGeo.dispose();
    rippleMat.dispose();
    fireflyGeo.dispose();
    fireflyMat.dispose();
    dustGeo.dispose();
    dustMat.dispose();
    group.clear();
  };

  return {
    group,
    rainMesh,
    rippleMesh,
    fireflyMesh,
    dustMesh,
    update,
    applyQuality,
    getStats,
    dispose,
  };
}
