/**
 * Procedural Low-Height Rustic Stone & Timber Path Lanterns with Warm Localized Ground Pools.
 *
 * Built strictly to PERCEPTRON Cozy Low Poly & ESTANDAR_ISLAS_Y_ZONAS standards:
 * - 100% procedural multi-part Low Poly silhouette (~0.90 m tall):
 *   faceted stone plinth & pedestal -> overhanging capstone -> aged timber sill ->
 *   4-post wrought-iron lantern cage -> pitched pyramidal roof & matte brass finial
 * - Zero `THREE.PointLight` (mobile WebGL 2 safe & strict matte audit compliant)
 * - Localized warm light rendered via 2 lightweight instanced shaders:
 *   1. Glowing honey-amber lantern glass core + inner flame kernel
 *   2. Terrain-aligned soft warm ground light pool bathing nearby flagstones & curbstones
 * - Solar-cycle & palette reactive: subtle cozy warmth at midday, rich golden glow at
 *   golden hour / Dusk palette; candle flicker freezes cleanly under `reducedMotion`.
 * - Fixed 3 draw calls regardless of lantern count; deterministic disposal via scope tracking.
 */

import * as THREE from 'three';
import {
  sampleOrganicPathCurve,
  type OrganicPathCurveSpec,
} from '../core/aldeaTerrainMath';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import { applyCozyPainterlySurface } from './cozySurfaceMaterials';
import { mergeVertexColoredGeometries, type DioramaPaletteTheme } from './dioramaProps';
import { createBeveledBoxGeometry } from './mitoRigBuilder';

export interface RusticLanternSpot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly curveId: string;
}

export interface RusticPathLanternsConfig {
  readonly curves: readonly OrganicPathCurveSpec[];
  readonly heightAt: (x: number, z: number) => number;
  readonly shouldSkip?: (x: number, z: number, curveId: string) => boolean;
  readonly spacing?: number;
  readonly edgeOffset?: number;
  readonly quality: RenderQualityPreset;
  readonly theme: DioramaPaletteTheme;
}

export interface RusticPathLanternsHandle {
  readonly group: THREE.Group;
  readonly bodyMesh: THREE.InstancedMesh;
  readonly glassMesh: THREE.InstancedMesh;
  readonly poolMesh: THREE.InstancedMesh;
  readonly placements: readonly RusticLanternSpot[];
  readonly maxCount: number;
  update(elapsed: number, reducedMotion: boolean): void;
  updateSolarLighting(goldenFactor: number, sunColor?: THREE.Color): void;
  applyPalette(theme: DioramaPaletteTheme): void;
  applyQuality(quality: RenderQualityPreset): void;
  getActiveCount(): number;
}

function paintVertexColors(
  rawGeo: THREE.BufferGeometry,
  hex: string,
  jitter = 0.022
): THREE.BufferGeometry {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  rawGeo.dispose();
  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const base = new THREE.Color(hex);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const h = Math.sin(cx * 37.3 + cy * 71.1 + cz * 53.7) * 43758.5453;
    const frac = h - Math.floor(h);
    const shade =
      1 +
      (frac - 0.5) * 2 * jitter +
      THREE.MathUtils.clamp((cy - 0.4) * 0.08, -0.05, 0.06);
    const r = Math.min(1, Math.max(0, base.r * shade));
    const g = Math.min(1, Math.max(0, base.g * shade));
    const b = Math.min(1, Math.max(0, base.b * shade));
    for (let k = 0; k < 3; k += 1) {
      const idx = (i + k) * 3;
      colors[idx] = r;
      colors[idx + 1] = g;
      colors[idx + 2] = b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Builds the composite rustic low-height lantern physical geometry (pivoted at y = 0):
 * 1. Underground footing + octagonal faceted stone plinth
 * 2. Tapered beveled limestone pedestal + overhanging stone capstone
 * 3. Warm aged timber lantern sill & corner collar
 * 4. 4 slender splayed dark wrought-iron corner ribs + frame bars
 * 5. Overhanging 4-slope pyramidal iron roof + matte brass bud finial
 */
export function buildRusticLanternBodyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const push = (
    geo: THREE.BufferGeometry,
    hex: string,
    x: number,
    y: number,
    z: number,
    rotX = 0,
    rotY = 0,
    rotZ = 0,
    jitter = 0.025
  ) => {
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(x, y, z);
    parts.push(paintVertexColors(geo, hex, jitter));
  };

  // 1. Grounded stone footing & stepped octagonal plinth (extends -0.10 m below ground so slopes never gap)
  push(
    new THREE.CylinderGeometry(0.185, 0.225, 0.22, 8),
    '#91897e',
    0,
    0.01,
    0,
    0,
    Math.PI / 8,
    0,
    0.032
  );
  // Subtle accent base collar
  push(
    new THREE.CylinderGeometry(0.155, 0.175, 0.06, 8),
    '#a49c90',
    0,
    0.145,
    0,
    0,
    Math.PI / 8,
    0,
    0.028
  );

  // 2. Faceted stone pedestal shaft + overhanging chamfered capstone
  push(
    createBeveledBoxGeometry(0.225, 0.28, 0.225, 0.028),
    '#b5ada0',
    0,
    0.305,
    0,
    0,
    0,
    0,
    0.035
  );
  push(
    createBeveledBoxGeometry(0.295, 0.062, 0.295, 0.018),
    '#c6bfb2',
    0,
    0.468,
    0,
    0,
    0,
    0,
    0.028
  );

  // 3. Aged rustic oak lantern cradle & wrought-iron base collar
  push(
    createBeveledBoxGeometry(0.242, 0.052, 0.242, 0.012),
    '#7d5434',
    0,
    0.522,
    0,
    0,
    0,
    0,
    0.03
  );
  push(
    new THREE.CylinderGeometry(0.135, 0.148, 0.028, 4),
    '#343940',
    0,
    0.556,
    0,
    0,
    Math.PI / 4,
    0,
    0.018
  );

  // 4. Four splayed wrought-iron corner posts framing the warm amber panes
  const corners: readonly [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const [sx, sz] of corners) {
    push(
      new THREE.BoxGeometry(0.024, 0.235, 0.024),
      '#2f343a',
      sx * 0.095,
      0.668,
      sz * 0.095,
      sz * 0.075,
      0,
      -sx * 0.075,
      0.015
    );
  }
  // Wooden upper lantern eaves frame & dark iron collar
  push(
    createBeveledBoxGeometry(0.265, 0.038, 0.265, 0.008),
    '#754c2e',
    0,
    0.788,
    0,
    0,
    0,
    0,
    0.022
  );

  // 5. Overhanging 4-slope pyramidal dark wrought-iron canopy + brass-ochre finial
  push(
    new THREE.ConeGeometry(0.235, 0.138, 4),
    '#32373e',
    0,
    0.87,
    0,
    0,
    Math.PI / 4,
    0,
    0.02
  );
  push(
    new THREE.CylinderGeometry(0.042, 0.062, 0.032, 4),
    '#3b414a',
    0,
    0.942,
    0,
    0,
    Math.PI / 4,
    0,
    0.015
  );
  push(new THREE.OctahedronGeometry(0.034, 0), '#b89248', 0, 0.976, 0, 0, 0, 0, 0.02);

  const merged = mergeVertexColoredGeometries(parts);
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds the tapered warm lantern glass housing + tiny inner candle flame kernel
 * centered in the wrought-iron cage (y = 0.56 .. 0.77).
 */
export function buildRusticLanternGlassGeometry(): THREE.BufferGeometry {
  const glass = new THREE.CylinderGeometry(0.102, 0.08, 0.21, 4);
  glass.rotateY(Math.PI / 4);
  glass.translate(0, 0.665, 0);
  const nonIdx = glass.toNonIndexed();
  glass.dispose();
  nonIdx.computeVertexNormals();
  return nonIdx;
}

function createRusticLanternGlassMaterial(): {
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: {
    readonly uTime: { value: number };
    readonly uGoldenFactor: { value: number };
    readonly uPaletteWarmth: { value: number };
    readonly uReducedMotion: { value: number };
    readonly uCoreColor: { value: THREE.Color };
    readonly uEdgeColor: { value: THREE.Color };
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uGoldenFactor: { value: 0.12 },
    uPaletteWarmth: { value: 0.0 },
    uReducedMotion: { value: 0.0 },
    uCoreColor: { value: new THREE.Color('#fff1bd') },
    uEdgeColor: { value: new THREE.Color('#f0a23b') },
  };

  const material = new THREE.ShaderMaterial({
    name: 'RusticLanternGlassShader',
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      varying float vPhase;

      void main() {
        vLocalPos = position;
        vNormalDir = normalize(normal);
        vec3 instOrigin = vec3(0.0);
        #ifdef USE_INSTANCING
          instOrigin = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        vPhase = fract(sin(dot(instOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.283185;
        vec4 mvPosition = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uGoldenFactor;
      uniform float uPaletteWarmth;
      uniform float uReducedMotion;
      uniform vec3 uCoreColor;
      uniform vec3 uEdgeColor;

      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      varying float vPhase;

      void main() {
        // Height normalized inside glass cage (0 = bottom sill, 1 = upper roof eaves)
        float h = clamp((vLocalPos.y - 0.56) / 0.21, 0.0, 1.0);
        // Flame heart peaks softly around h = 0.42
        float flameBand = exp(-pow((h - 0.42) * 3.2, 2.0));
        float radialCenter = 1.0 - clamp(length(vLocalPos.xz) / 0.115, 0.0, 1.0);

        float motionScale = 1.0 - uReducedMotion;
        float flicker =
          1.0 +
          motionScale *
            (sin(uTime * 3.8 + vPhase) * 0.032 + cos(uTime * 7.1 - vPhase * 1.4) * 0.018);

        float duskLevel = clamp(uGoldenFactor * 0.92 + uPaletteWarmth * 0.55, 0.0, 1.0);
        // Subtle cozy amber glow at noon -> luminous warm lantern at sunset/dusk
        float brightness = mix(0.68, 1.12, duskLevel) * flicker;

        vec3 glassCol = mix(uEdgeColor, uCoreColor, clamp(flameBand * 0.68 + radialCenter * 0.35, 0.0, 1.0));
        // Gentle warm darkening right under the roof eaves for grounded architectural depth
        glassCol *= mix(0.86, 1.04, 1.0 - smoothstep(0.68, 1.0, h));
        gl_FragColor = vec4(glassCol * brightness, 1.0);
      }
    `,
  });

  return { material, uniforms };
}

function createWarmGroundPoolMaterial(): {
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: {
    readonly uTime: { value: number };
    readonly uGoldenFactor: { value: number };
    readonly uPaletteWarmth: { value: number };
    readonly uReducedMotion: { value: number };
    readonly uInnerColor: { value: THREE.Color };
    readonly uOuterColor: { value: THREE.Color };
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uGoldenFactor: { value: 0.12 },
    uPaletteWarmth: { value: 0.0 },
    uReducedMotion: { value: 0.0 },
    uInnerColor: { value: new THREE.Color('#ffdb8a') },
    uOuterColor: { value: new THREE.Color('#f2a546') },
  };

  const material = new THREE.ShaderMaterial({
    name: 'RusticLanternWarmPoolShader',
    uniforms,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      varying vec2 vLocalXZ;
      varying float vPhase;

      void main() {
        vLocalXZ = position.xz;
        vec3 instOrigin = vec3(0.0);
        #ifdef USE_INSTANCING
          instOrigin = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        vPhase = fract(sin(dot(instOrigin.xz, vec2(41.231, 93.719))) * 43758.5453) * 6.283185;
        vec4 mvPosition = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uGoldenFactor;
      uniform float uPaletteWarmth;
      uniform float uReducedMotion;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;

      varying vec2 vLocalXZ;
      varying float vPhase;

      void main() {
        float dist = length(vLocalXZ);
        if (dist >= 1.0) discard;

        // Subtle organic painterly edge breakup so the warm light pool never looks like a flat sticker
        float angle = atan(vLocalXZ.y, vLocalXZ.x);
        float organicRim = 1.0 + 0.055 * sin(angle * 4.0 + vPhase) + 0.035 * cos(angle * 7.0 - vPhase);
        float r = clamp(dist / organicRim, 0.0, 1.0);

        // Soft cutout right beneath the stone plinth center + smooth radial warm falloff
        float plinthShadow = smoothstep(0.06, 0.18, r);
        float softFalloff = pow(1.0 - r, 2.05);
        float innerCore = pow(1.0 - clamp(r * 1.45, 0.0, 1.0), 1.8);

        float motionScale = 1.0 - uReducedMotion;
        float flicker =
          1.0 +
          motionScale *
            (sin(uTime * 3.6 + vPhase) * 0.045 + cos(uTime * 6.4 - vPhase) * 0.025);

        float duskLevel = clamp(uGoldenFactor * 0.94 + uPaletteWarmth * 0.58, 0.0, 1.0);
        // Subtle warm kiss on the stones during bright midday -> rich inviting pool at sunset/dusk
        float alphaStrength = mix(0.13, 0.38, duskLevel) * flicker;
        float alpha = clamp((softFalloff * 0.82 + innerCore * 0.34) * plinthShadow * alphaStrength, 0.0, 0.44);

        vec3 col = mix(uOuterColor, uInnerColor, clamp(innerCore * 0.72 + (1.0 - r) * 0.25, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}

function resolvePaletteWarmth(theme: DioramaPaletteTheme): number {
  const fog = new THREE.Color(theme.fogColor);
  const sun = new THREE.Color(theme.sunColor);
  // Dusk palette has warm rose-ochre fog (r > b); frost has cool blue-slate fog; adventure is balanced daylight
  if (fog.r > fog.b + 0.06) {
    return 0.72;
  }
  if (sun.b > sun.r - 0.05) {
    return 0.26; // Frost twilight glow looks cozy against cool snow-slate stones
  }
  return 0.0;
}

/**
 * Generates instanced low-height rustic stone & timber lanterns along primary village paths
 * with solar-reactive warm amber glass cores and terrain-aligned warm ground light pools.
 */
export function buildRusticPathLanterns(
  config: RusticPathLanternsConfig
): RusticPathLanternsHandle {
  const group = new THREE.Group();
  group.name = 'AldeaBrisaRusticPathLanterns';

  const spacing = config.spacing ?? 3.55;
  const edgeOffset = config.edgeOffset ?? 0.44;
  const placements: RusticLanternSpot[] = [];

  const primaryCurves = config.curves.filter((c) => c.hierarchy === 'primary');

  for (let cIdx = 0; cIdx < primaryCurves.length; cIdx += 1) {
    const curve = primaryCurves[cIdx];
    const samples = sampleOrganicPathCurve(curve, 10);
    if (samples.length < 2) continue;

    let nextDist = 1.65;
    let sideFlip = cIdx % 2 === 0 ? 1 : -1;

    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      if (s.distAlong < nextDist) continue;
      // Leave clean breathing room at the very tip of each curve (doorways / portals / bridge ramps)
      const totalLen = samples[samples.length - 1].distAlong;
      if (totalLen - s.distAlong < 1.15) break;

      const perpX = -s.tz;
      const perpZ = s.tx;

      // Try preferred alternating side first, then opposite side if blocked
      let placedHere = false;
      for (const side of [sideFlip, -sideFlip] as const) {
        const lx = s.x + perpX * (s.halfWidth + edgeOffset) * side;
        const lz = s.z + perpZ * (s.halfWidth + edgeOffset) * side;

        if (config.shouldSkip?.(lx, lz, curve.id)) {
          continue;
        }
        let tooClose = false;
        for (const existing of placements) {
          if (Math.hypot(lx - existing.x, lz - existing.z) < 2.85) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const ly = config.heightAt(lx, lz);
        // Face slightly toward the road centerline so the 4-sided lantern reads cleanly along the path
        const yaw = Math.atan2(-perpX * side, -perpZ * side);
        placements.push({
          x: Number(lx.toFixed(3)),
          y: Number(ly.toFixed(3)),
          z: Number(lz.toFixed(3)),
          yaw,
          curveId: curve.id,
        });
        sideFlip = -side;
        placedHere = true;
        break;
      }

      nextDist = s.distAlong + (placedHere ? spacing : 1.1);
    }
  }

  const maxCount = Math.max(1, placements.length);

  // 1. Physical body InstancedMesh (matte vertex-colored stone + timber + wrought iron)
  const bodyGeo = buildRusticLanternBodyGeometry();
  const bodyMat = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.05,
      flatShading: true,
    }),
    'cozy_stone',
    { detailStrength: 0.72, mossStrength: 0.18 }
  );
  const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, maxCount);
  bodyMesh.name = 'RusticPathLanternBodies';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;

  // 2. Amber lantern glass InstancedMesh (solar-reactive shader)
  const glassGeo = buildRusticLanternGlassGeometry();
  const glassShader = createRusticLanternGlassMaterial();
  const glassMesh = new THREE.InstancedMesh(glassGeo, glassShader.material, maxCount);
  glassMesh.name = 'RusticPathLanternGlass';
  glassMesh.castShadow = false;
  glassMesh.receiveShadow = false;

  // 3. Soft warm localized ground light pool InstancedMesh (zero PointLight, terrain-aligned!)
  const poolGeo = new THREE.CircleGeometry(1.0, 20);
  poolGeo.rotateX(-Math.PI / 2);
  const poolShader = createWarmGroundPoolMaterial();
  const poolMesh = new THREE.InstancedMesh(poolGeo, poolShader.material, maxCount);
  poolMesh.name = 'RusticPathLanternWarmPools';
  poolMesh.castShadow = false;
  poolMesh.receiveShadow = false;
  poolMesh.renderOrder = 2;

  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);
  const slopeNormal = new THREE.Vector3();
  const slopeQuat = new THREE.Quaternion();
  const poolRadius = 1.82;

  for (let i = 0; i < placements.length; i += 1) {
    const p = placements[i];
    const scaleVar = 0.96 + ((i * 37) % 9) * 0.01;

    // Physical body & glass stay upright (plumb) with stone footing extending below ground
    dummy.position.set(p.x, p.y - 0.02, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.setScalar(scaleVar);
    dummy.updateMatrix();
    bodyMesh.setMatrixAt(i, dummy.matrix);
    glassMesh.setMatrixAt(i, dummy.matrix);

    // Ground warm light pool hugs local terrain slope seamlessly without Z-fighting
    const eps = 0.36;
    const hL = config.heightAt(p.x - eps, p.z);
    const hR = config.heightAt(p.x + eps, p.z);
    const hD = config.heightAt(p.x, p.z - eps);
    const hU = config.heightAt(p.x, p.z + eps);
    slopeNormal.set(hL - hR, 2 * eps, hD - hU).normalize();
    slopeQuat.setFromUnitVectors(upVec, slopeNormal);

    dummy.position.set(p.x, p.y + 0.036, p.z);
    dummy.quaternion.copy(slopeQuat);
    dummy.scale.set(poolRadius * scaleVar, 1, poolRadius * scaleVar);
    dummy.updateMatrix();
    poolMesh.setMatrixAt(i, dummy.matrix);
  }

  bodyMesh.count = placements.length;
  glassMesh.count = placements.length;
  poolMesh.count = placements.length;
  bodyMesh.instanceMatrix.needsUpdate = true;
  glassMesh.instanceMatrix.needsUpdate = true;
  poolMesh.instanceMatrix.needsUpdate = true;
  bodyMesh.computeBoundingSphere();
  glassMesh.computeBoundingSphere();
  poolMesh.computeBoundingSphere();

  group.add(bodyMesh, glassMesh, poolMesh);

  let currentGoldenFactor = 0.12;

  const applyPalette = (nextTheme: DioramaPaletteTheme) => {
    const warmth = resolvePaletteWarmth(nextTheme);
    glassShader.uniforms.uPaletteWarmth.value = warmth;
    poolShader.uniforms.uPaletteWarmth.value = warmth;

    const sunTint = new THREE.Color(nextTheme.sunColor);
    glassShader.uniforms.uCoreColor.value.set('#fff1bd').lerp(sunTint, 0.18);
    poolShader.uniforms.uInnerColor.value.set('#ffdb8a').lerp(sunTint, 0.22);
    poolShader.uniforms.uOuterColor.value.set(warmth > 0.5 ? '#ef9438' : '#f2a546');
  };

  const applyQuality = (q: RenderQualityPreset) => {
    const ratio = q === 'low' ? 0.62 : q === 'medium' ? 0.84 : 1.0;
    const active = Math.min(
      placements.length,
      Math.max(placements.length > 0 ? 4 : 0, Math.round(placements.length * ratio))
    );
    bodyMesh.count = active;
    glassMesh.count = active;
    poolMesh.count = active;
    bodyMesh.computeBoundingSphere();
    glassMesh.computeBoundingSphere();
    poolMesh.computeBoundingSphere();
  };

  applyPalette(config.theme);
  applyQuality(config.quality);

  return {
    group,
    bodyMesh,
    glassMesh,
    poolMesh,
    placements,
    maxCount: placements.length,
    update(elapsed: number, reducedMotion: boolean): void {
      glassShader.uniforms.uReducedMotion.value = reducedMotion ? 1.0 : 0.0;
      poolShader.uniforms.uReducedMotion.value = reducedMotion ? 1.0 : 0.0;
      if (!reducedMotion) {
        glassShader.uniforms.uTime.value = elapsed;
        poolShader.uniforms.uTime.value = elapsed;
      }
    },
    updateSolarLighting(goldenFactor: number, sunColor?: THREE.Color): void {
      currentGoldenFactor = THREE.MathUtils.clamp(goldenFactor, 0, 1);
      glassShader.uniforms.uGoldenFactor.value = currentGoldenFactor;
      poolShader.uniforms.uGoldenFactor.value = currentGoldenFactor;
      if (sunColor) {
        poolShader.uniforms.uInnerColor.value
          .set('#ffdb8a')
          .lerp(sunColor, 0.16 * currentGoldenFactor);
      }
    },
    applyPalette,
    applyQuality,
    getActiveCount(): number {
      return bodyMesh.count;
    },
  };
}
