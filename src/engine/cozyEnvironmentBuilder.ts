/**
 * Reusable Cozy Low Poly Environment Kit (100% Procedural, GPU-Instanced, Strict Matte PBR).
 *
 * Shared visual foundation for Aldea Brisa (full rural European "Clásica Acogedora" dressing)
 * as well as Sendero de los Cristales, Bosque de Datos, and the Procedural World Generator:
 * - Beveled stone curbstones (bordillos de piedra) along primary avenues, curves & plaza rings
 * - Multi-species rural wildflowers (white daisies, yellow clusters, purple lavender spikes)
 * - Rounded flowering bushes & scattered border pebbles / small field rocks
 * - Ambient ground details: fallen ochre leaves/cherry petals & matte damp-earth/mud patches
 */

import * as THREE from 'three';
import {
  sampleOrganicPathCurve,
  type OrganicPathCurveSpec,
} from '../core/aldeaTerrainMath';
import {
  COZY_CLASICA_PALETTE,
  sampleCozyRegionalField,
} from '../core/cozyTerrainPalette';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import {
  buildCozyRockArchetype,
  buildCozyRockComposition,
  buildCozyWoodArchetype,
} from './cozyNatureCatalog';
import { applyCozyPainterlySurface } from './cozySurfaceMaterials';
import { mergeVertexColoredGeometries, type DioramaPaletteTheme } from './dioramaProps';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function paintSolidVertexColors(
  geo: THREE.BufferGeometry,
  colorHex: string | THREE.Color
): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  if (nonIdx !== geo) geo.dispose();
  const pos = nonIdx.getAttribute('position');
  const col = colorHex instanceof THREE.Color ? colorHex : new THREE.Color(colorHex);
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  nonIdx.computeVertexNormals();
  return nonIdx;
}

function computeTerrainBasis(
  x: number,
  z: number,
  tx: number,
  tz: number,
  heightAt: (px: number, pz: number) => number,
  outQuat: THREE.Quaternion,
  tmpUp: THREE.Vector3,
  tmpForward: THREE.Vector3,
  tmpRight: THREE.Vector3,
  tmpBasis: THREE.Matrix4
): void {
  const eps = 0.28;
  const hL = heightAt(x - eps, z);
  const hR = heightAt(x + eps, z);
  const hB = heightAt(x, z - eps);
  const hF = heightAt(x, z + eps);

  tmpUp.set(hL - hR, 2 * eps, hB - hF).normalize();
  tmpForward.set(tx, 0, tz);
  tmpForward.addScaledVector(tmpUp, -tmpForward.dot(tmpUp));
  if (tmpForward.lengthSq() < 1e-6) {
    tmpForward.set(0, 0, 1);
  } else {
    tmpForward.normalize();
  }
  tmpRight.crossVectors(tmpUp, tmpForward).normalize();
  tmpForward.crossVectors(tmpRight, tmpUp).normalize();
  tmpBasis.makeBasis(tmpRight, tmpUp, tmpForward);
  outQuat.setFromRotationMatrix(tmpBasis);
}

/**
 * Sculpts a single beveled Low Poly curbstone block (bordillo de piedra) with lighter
 * warm-gray top cap and slightly shaded bevel flanks, tucked beneath ground level so
 * stones never float on sloped avenues.
 */
function buildCurbstoneBlockGeometry(): THREE.BufferGeometry {
  const topColor = new THREE.Color(COZY_CLASICA_PALETTE.curbStoneTop).lerp(
    new THREE.Color('#d6cbb8'),
    0.34
  );
  const sideColor = new THREE.Color(COZY_CLASICA_PALETTE.curbStoneSide).lerp(
    new THREE.Color('#b5a998'),
    0.28
  );
  const baseColor = sideColor.clone().multiplyScalar(0.84);

  const hwTop = 0.088;
  const hlTop = 0.192;
  const hwMid = 0.118;
  const hlMid = 0.218;
  const hwBot = 0.128;
  const hlBot = 0.228;

  const yTop = 0.076;
  const yMid = 0.042;
  const yBot = -0.055;

  const ring = (hw: number, hl: number, y: number): [number, number, number][] => [
    [-hw, y, -hl],
    [hw, y, -hl],
    [hw, y, hl],
    [-hw, y, hl],
  ];

  const top = ring(hwTop, hlTop, yTop);
  const mid = ring(hwMid, hlMid, yMid);
  const bot = ring(hwBot, hlBot, yBot);

  const positions: number[] = [];
  const colors: number[] = [];
  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    col: THREE.Color
  ) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  };

  // Top face (+Y normal)
  pushTri(top[0], top[3], top[2], topColor);
  pushTri(top[0], top[2], top[1], topColor);

  // Upper chamfered bevels + lower grounded skirt
  for (let i = 0; i < 4; i += 1) {
    const next = (i + 1) % 4;
    pushTri(top[i], top[next], mid[next], sideColor);
    pushTri(top[i], mid[next], mid[i], sideColor);
    pushTri(mid[i], mid[next], bot[next], baseColor);
    pushTri(mid[i], bot[next], bot[i], baseColor);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export interface CozyCurbstoneRingSpec {
  readonly centerX: number;
  readonly centerZ: number;
  readonly radius: number;
  readonly spacing?: number;
}

export interface CozyCurbstoneOptions {
  readonly curves: readonly OrganicPathCurveSpec[];
  readonly rings?: readonly CozyCurbstoneRingSpec[];
  readonly heightAt: (x: number, z: number) => number;
  /** Returns true if a curbstone at (x, z) should be skipped (e.g. water, bridge, stairs, another path corridor). */
  readonly shouldSkip?: (x: number, z: number, sourceCurveId: string) => boolean;
  readonly seed?: number;
  readonly quality?: RenderQualityPreset;
  readonly theme?: DioramaPaletteTheme;
}

export interface CozyCurbstonesHandle {
  readonly mesh: THREE.InstancedMesh;
  readonly totalPlaced: number;
  readonly applyQuality: (q: RenderQualityPreset) => void;
  readonly applyPalette: (theme: DioramaPaletteTheme) => void;
}

interface PlacedCurbstone {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly tx: number;
  readonly tz: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly scaleZ: number;
  readonly shade: number;
  readonly warmShift: number;
}

/**
 * Generates beveled Low Poly stone curbstones (bordillos de piedra) along primary
 * village avenues, curves, and optional central plaza rings in a single draw call.
 * Automatically leaves secondary trails uncurbed for clear path hierarchy.
 */
export function generateCozyPathCurbstones(
  options: CozyCurbstoneOptions
): CozyCurbstonesHandle {
  const rand = seededRandom(options.seed ?? 88341);
  const placements: PlacedCurbstone[] = [];
  const stepSpacing = 0.44;

  // 1. Primary path curves (left & right shoulders — continuous closely-abutted rustic border)
  for (const curve of options.curves) {
    if ((curve.hierarchy ?? 'primary') !== 'primary') continue;
    const samples = sampleOrganicPathCurve(curve, 16);
    if (samples.length < 2) continue;
    const totalLen = samples[samples.length - 1].distAlong;

    for (const side of [-1, 1] as const) {
      let nextDist = 0.4 + rand() * 0.1;
      for (let i = 1; i < samples.length - 1; i += 1) {
        const pt = samples[i];
        if (pt.distAlong < nextDist) continue;
        if (totalLen - pt.distAlong < 0.36) break;

        const nx = -pt.tz;
        const nz = pt.tx;
        const lat = side * (pt.halfWidth * 0.96 + 0.06 + (rand() - 0.5) * 0.035);
        const cx = pt.x + nx * lat;
        const cz = pt.z + nz * lat;

        if (options.shouldSkip?.(cx, cz, curve.id)) {
          nextDist = pt.distAlong + stepSpacing * 0.85;
          continue;
        }

        // Prevent crowding against already-placed curbstones near junctions
        let tooClose = false;
        for (
          let k = placements.length - 1;
          k >= Math.max(0, placements.length - 36);
          k -= 1
        ) {
          const prev = placements[k];
          if (Math.hypot(cx - prev.x, cz - prev.z) < 0.36) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) {
          nextDist = pt.distAlong + stepSpacing * 0.65;
          continue;
        }

        placements.push({
          x: cx,
          y: options.heightAt(cx, cz) + 0.004,
          z: cz,
          tx: pt.tx,
          tz: pt.tz,
          scaleX: 0.94 + rand() * 0.16,
          scaleY: 0.9 + rand() * 0.22,
          scaleZ: 0.92 + rand() * 0.16,
          shade: 0.92 + rand() * 0.15,
          warmShift: (rand() - 0.5) * 0.11,
        });
        nextDist = pt.distAlong + stepSpacing * (0.95 + rand() * 0.12);
      }
    }
  }

  // 2. Optional Plaza perimeter curbstone ring (breaks naturally where paths enter)
  if (options.rings) {
    for (const ring of options.rings) {
      const spacing = ring.spacing ?? 0.48;
      const circumference = Math.PI * 2 * ring.radius;
      const count = Math.max(12, Math.round(circumference / spacing));
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2;
        const wobble = (rand() - 0.5) * 0.06;
        const r = ring.radius + wobble;
        const cx = ring.centerX + Math.cos(a) * r;
        const cz = ring.centerZ + Math.sin(a) * r;
        if (options.shouldSkip?.(cx, cz, 'plaza_ring')) continue;
        placements.push({
          x: cx,
          y: options.heightAt(cx, cz) + 0.004,
          z: cz,
          tx: -Math.sin(a),
          tz: Math.cos(a),
          scaleX: 0.96 + rand() * 0.18,
          scaleY: 0.92 + rand() * 0.2,
          scaleZ: 0.92 + rand() * 0.18,
          shade: 0.92 + rand() * 0.14,
          warmShift: (rand() - 0.5) * 0.1,
        });
      }
    }
  }

  const geo = buildCurbstoneBlockGeometry();
  const mat = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.89,
      metalness: 0.03,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    'cozy_stone',
    { detailStrength: 0.95, mossStrength: 0.42 }
  );

  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, placements.length));
  mesh.name = 'CozyPathCurbstones';
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tmpUp = new THREE.Vector3();
  const tmpFwd = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tmpBasis = new THREE.Matrix4();
  const tmpCol = new THREE.Color();
  const warmCol = new THREE.Color('#fff1dc');
  const coolCol = new THREE.Color('#e6edf5');

  const resolveTint = (t?: DioramaPaletteTheme): THREE.Color => {
    if (!t) return new THREE.Color('#ffffff');
    return new THREE.Color('#ffffff')
      .lerp(new THREE.Color(t.sunColor), 0.14)
      .lerp(new THREE.Color(t.sandPath), 0.08);
  };

  for (let i = 0; i < placements.length; i += 1) {
    const p = placements[i];
    dummy.position.set(p.x, p.y, p.z);
    computeTerrainBasis(
      p.x,
      p.z,
      p.tx,
      p.tz,
      options.heightAt,
      dummy.quaternion,
      tmpUp,
      tmpFwd,
      tmpRight,
      tmpBasis
    );
    dummy.scale.set(p.scaleX, p.scaleY, p.scaleZ);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.count = placements.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();

  const applyPalette = (nextTheme: DioramaPaletteTheme) => {
    const base = resolveTint(nextTheme);
    for (let i = 0; i < placements.length; i += 1) {
      const p = placements[i];
      tmpCol.copy(base).multiplyScalar(p.shade);
      if (p.warmShift > 0) tmpCol.lerp(warmCol, p.warmShift);
      else tmpCol.lerp(coolCol, -p.warmShift);
      mesh.setColorAt(i, tmpCol);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  applyPalette(
    options.theme ?? {
      skyTop: '#5b7fa3',
      skyMid: '#9eb8cf',
      skyBottom: '#d7e1ec',
      fogColor: '#c5d2e0',
      sunColor: '#fff1d6',
      sunIntensity: 1.48,
      hemiSky: '#dce9f5',
      hemiGround: '#826b4b',
      hemiIntensity: 0.78,
      rimColor: '#c8dceb',
      grassPrimary: COZY_CLASICA_PALETTE.meadowGreen,
      grassSecondary: COZY_CLASICA_PALETTE.oliveGreen,
      sandPath: COZY_CLASICA_PALETTE.ochreEarth,
      strataColors: ['#9e6f52', '#825943', '#664638', '#4c3630'],
      waterColor: '#367d82',
      waterGlow: '#5c9fa3',
      roofPrimary: '#a65442',
      roofSecondary: '#346966',
      foliageTints: ['#5b863e', '#729a42', '#4c6d36', '#8ca446'],
    }
  );

  const applyQuality = (q: RenderQualityPreset) => {
    // Keep curbstones intact on medium/high; gently preserve continuous look on low
    mesh.count =
      placements.length === 0
        ? 0
        : q === 'low'
          ? Math.max(1, Math.round(placements.length * 0.85))
          : placements.length;
    mesh.computeBoundingSphere();
  };
  applyQuality(options.quality ?? 'high');

  return {
    mesh,
    totalPlaced: placements.length,
    applyQuality,
    applyPalette,
  };
}

// ============================================================================
// Procedural Cozy Rural Flora & Ambient Ground Detail Archetypes
// ============================================================================

/**
 * Multi-blossom white daisy tuft (margaritas) matching reference silhouette:
 * low olive-green basal rosette + 3 crisp white petal crowns with golden centers.
 */
function buildDaisyClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const leafColor = '#5d843a';
  const stemColor = '#6f9642';
  const petalColor = '#faf6ec';
  const centerColor = '#f0be38';

  const bladeSpecs: readonly [number, number, number, number][] = [
    [-0.08, 0.05, 0.35, 0.22],
    [0.09, -0.04, -0.32, -0.24],
    [0.01, -0.09, 0.14, -0.38],
    [-0.05, -0.06, -0.22, 0.3],
  ];
  for (const [bx, bz, rx, rz] of bladeSpecs) {
    const blade = new THREE.ConeGeometry(0.036, 0.18, 4);
    blade.translate(0, 0.08, 0);
    blade.rotateX(rx);
    blade.rotateZ(rz);
    blade.translate(bx, -0.01, bz);
    parts.push(paintSolidVertexColors(blade, leafColor));
  }

  const blooms: readonly [number, number, number, number][] = [
    [-0.07, 0.16, 0.05, 1.0],
    [0.08, 0.14, -0.03, 0.88],
    [-0.01, 0.12, -0.09, 0.78],
  ];
  for (const [fx, fy, fz, s] of blooms) {
    const stem = new THREE.CylinderGeometry(0.011 * s, 0.014 * s, fy, 4);
    stem.translate(fx, fy * 0.5 - 0.01, fz);
    parts.push(paintSolidVertexColors(stem, stemColor));

    // 5 fanned petals arranged around golden center
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2;
      const petal = new THREE.OctahedronGeometry(0.036 * s, 0);
      petal.scale(1.25, 0.38, 0.78);
      petal.rotateY(-a);
      petal.translate(fx + Math.cos(a) * 0.042 * s, fy, fz + Math.sin(a) * 0.042 * s);
      parts.push(paintSolidVertexColors(petal, petalColor));
    }
    const core = new THREE.OctahedronGeometry(0.028 * s, 0);
    core.scale(1, 0.65, 1);
    core.translate(fx, fy + 0.012 * s, fz);
    parts.push(paintSolidVertexColors(core, centerColor));
  }

  return mergeVertexColoredGeometries(parts);
}

/**
 * Warm yellow buttercup / meadow flower cluster matching reference silhouette.
 */
function buildYellowFlowerClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const leafColor = '#5a8038';
  const bloomBright = '#f4c73b';
  const bloomWarm = '#e4a62a';

  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + 0.3;
    const leaf = new THREE.ConeGeometry(0.042, 0.2, 4);
    leaf.translate(0, 0.09, 0);
    leaf.rotateZ(0.32);
    leaf.rotateY(a);
    leaf.translate(Math.cos(a) * 0.04, -0.01, Math.sin(a) * 0.04);
    parts.push(paintSolidVertexColors(leaf, leafColor));
  }

  const buds: readonly [number, number, number, number, boolean][] = [
    [0.0, 0.24, 0.0, 1.05, true],
    [-0.08, 0.19, 0.05, 0.9, false],
    [0.08, 0.2, 0.04, 0.88, true],
    [0.02, 0.16, -0.08, 0.82, false],
  ];
  for (const [bx, by, bz, s, bright] of buds) {
    const stem = new THREE.CylinderGeometry(0.012, 0.015, by, 4);
    stem.translate(bx, by * 0.5 - 0.01, bz);
    parts.push(paintSolidVertexColors(stem, leafColor));

    const flower = new THREE.DodecahedronGeometry(0.055 * s, 0);
    flower.scale(1.15, 0.65, 1.15);
    flower.translate(bx, by, bz);
    parts.push(paintSolidVertexColors(flower, bright ? bloomBright : bloomWarm));
  }

  return mergeVertexColoredGeometries(parts);
}

/**
 * Vertical purple-lilac lavender / lupine spike cluster matching reference silhouette.
 */
function buildLavenderSpikeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const baseLeafColor = '#587c3e';
  const deepViolet = '#7f5db3';
  const midLilac = '#9b79cb';
  const tipLilac = '#bca0e6';

  // Fanned sage-green basal leaves
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const leaf = new THREE.ConeGeometry(0.042, 0.24, 4);
    leaf.translate(0, 0.11, 0);
    leaf.rotateZ(0.36);
    leaf.rotateY(a);
    leaf.translate(Math.cos(a) * 0.03, -0.01, Math.sin(a) * 0.03);
    parts.push(paintSolidVertexColors(leaf, baseLeafColor));
  }

  // 3 tiered floral spikes at varying heights
  const spikes: readonly [number, number, number, number][] = [
    [0, 0, 0.48, 0.04],
    [-0.09, 0.05, 0.37, 0.14],
    [0.08, -0.06, 0.33, -0.12],
  ];
  for (const [sx, sz, h, tilt] of spikes) {
    const stem = new THREE.CylinderGeometry(0.014, 0.018, h * 0.72, 4);
    stem.translate(0, h * 0.34, 0);
    stem.rotateZ(tilt);
    stem.translate(sx, -0.01, sz);
    parts.push(paintSolidVertexColors(stem, baseLeafColor));

    const tierColors = [deepViolet, midLilac, tipLilac] as const;
    for (let t = 0; t < 3; t += 1) {
      const ty = h * (0.5 + t * 0.2);
      const rad = (0.068 - t * 0.015) * (h / 0.45);
      const bud = new THREE.OctahedronGeometry(rad, 0);
      bud.scale(0.86, 1.38, 0.86);
      bud.translate(0, ty, 0);
      bud.rotateZ(tilt);
      bud.translate(sx, 0, sz);
      parts.push(paintSolidVertexColors(bud, tierColors[t]));
    }
  }

  return mergeVertexColoredGeometries(parts);
}

/**
 * Rounded Cozy Low Poly flowering bush with warm olive-meadow lobes & nestled blossoms.
 */
function buildCozyFloweringBushGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const mainLobe = new THREE.DodecahedronGeometry(0.42, 0);
  mainLobe.scale(1.12, 0.82, 1.06);
  mainLobe.translate(0, 0.24, 0);
  parts.push(paintSolidVertexColors(mainLobe, '#648e3b'));

  const sideA = new THREE.DodecahedronGeometry(0.32, 0);
  sideA.scale(1.06, 0.78, 1.0);
  sideA.translate(-0.24, 0.17, 0.14);
  parts.push(paintSolidVertexColors(sideA, '#577d34'));

  const sideB = new THREE.DodecahedronGeometry(0.3, 0);
  sideB.scale(1.04, 0.8, 1.04);
  sideB.translate(0.24, 0.18, -0.1);
  parts.push(paintSolidVertexColors(sideB, '#769f43'));

  // Embedded blossom accents (firmly seated inside foliage lobes, zero floating)
  const blossoms: readonly [number, number, number, string][] = [
    [0.14, 0.44, 0.16, '#f094b4'],
    [-0.18, 0.36, 0.18, '#f6d25a'],
    [0.02, 0.48, -0.12, '#f8f2e4'],
    [-0.26, 0.28, -0.06, '#f094b4'],
    [0.24, 0.32, 0.08, '#f6d25a'],
  ];
  for (const [bx, by, bz, hex] of blossoms) {
    const b = new THREE.OctahedronGeometry(0.082, 0);
    b.scale(1.15, 0.82, 1.15);
    b.translate(bx, by, bz);
    parts.push(paintSolidVertexColors(b, hex));
  }

  return mergeVertexColoredGeometries(parts);
}

/**
 * Flat Low Poly fallen leaf / cherry petal cluster (3 tiny organic leaves lying flush).
 */
function buildFallenLeafClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const leafSpecs: readonly [number, number, number, number][] = [
    [0, 0, 0.085, 0.3],
    [0.14, 0.08, 0.068, 1.9],
    [-0.11, 0.12, 0.062, -1.1],
  ];
  for (const [lx, lz, rad, yaw] of leafSpecs) {
    const leaf = new THREE.CylinderGeometry(rad, rad * 0.92, 0.012, 5);
    leaf.scale(1.38, 1, 0.72);
    leaf.rotateY(yaw);
    leaf.translate(lx, 0.008, lz);
    parts.push(paintSolidVertexColors(leaf, '#ffffff'));
  }
  return mergeVertexColoredGeometries(parts);
}

/**
 * Organic matte damp-earth / mud patch (parche de barro) matching the hero reference:
 * dark warm-umber outer rim + muted sky-tinted matte puddle core + 3 tiny edge pebbles.
 * Strictly matte PBR (`roughness >= 0.76`, `metalness <= 0.06`, 0 emissive).
 */
function buildDampMudPatchGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Outer irregular damp-soil halo
  const outer = new THREE.CylinderGeometry(0.68, 0.76, 0.026, 9);
  const oPos = outer.attributes.position;
  for (let i = 0; i < oPos.count; i += 1) {
    const x = oPos.getX(i);
    const y = oPos.getY(i);
    const z = oPos.getZ(i);
    const a = Math.atan2(z, x);
    const wave = 1 + Math.sin(a * 3 + 0.5) * 0.22 + Math.cos(a * 2 - 0.8) * 0.16;
    oPos.setXYZ(i, x * wave * 1.24, y, z * wave * 0.84);
  }
  outer.translate(0, 0.004, 0);
  parts.push(paintSolidVertexColors(outer, COZY_CLASICA_PALETTE.dampEarth));

  // Inner soft matte mud-puddle reflection tint (warm-slate muted sky tone, strictly matte!)
  const inner = new THREE.CylinderGeometry(0.42, 0.48, 0.018, 8);
  const iPos = inner.attributes.position;
  for (let i = 0; i < iPos.count; i += 1) {
    const x = iPos.getX(i);
    const y = iPos.getY(i);
    const z = iPos.getZ(i);
    const a = Math.atan2(z, x);
    const wave = 1 + Math.sin(a * 3 + 0.6) * 0.18 + Math.cos(a * 2 - 0.5) * 0.14;
    iPos.setXYZ(i, x * wave * 1.18, y, z * wave * 0.78);
  }
  inner.translate(0.05, 0.014, -0.02);
  parts.push(paintSolidVertexColors(inner, '#9ca8b0'));

  // Tiny edge pebbles nestled in the damp mud margin
  const rimPebbles: readonly [number, number, number][] = [
    [-0.48, 0.18, 0.075],
    [0.44, -0.22, 0.068],
    [-0.12, -0.38, 0.058],
  ];
  for (const [px, pz, r] of rimPebbles) {
    const peb = new THREE.DodecahedronGeometry(r, 0);
    peb.scale(1.25, 0.58, 1.0);
    peb.translate(px, 0.018, pz);
    parts.push(paintSolidVertexColors(peb, COZY_CLASICA_PALETTE.grayStone));
  }

  return mergeVertexColoredGeometries(parts);
}

/**
 * Paired Low Poly border pebble / small rustic rock cluster.
 */
function buildScatteredPebbleClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const main = new THREE.DodecahedronGeometry(0.14, 0);
  main.scale(1.28, 0.62, 0.96);
  main.translate(0, 0.032, 0);
  parts.push(paintSolidVertexColors(main, COZY_CLASICA_PALETTE.grayStone));

  const companion = new THREE.DodecahedronGeometry(0.085, 0);
  companion.scale(1.15, 0.58, 1.05);
  companion.translate(0.16, 0.02, 0.09);
  parts.push(paintSolidVertexColors(companion, COZY_CLASICA_PALETTE.warmStone));

  const chip = new THREE.DodecahedronGeometry(0.055, 0);
  chip.scale(1.2, 0.55, 0.9);
  chip.translate(-0.14, 0.015, 0.1);
  parts.push(paintSolidVertexColors(chip, COZY_CLASICA_PALETTE.creamStone));

  return mergeVertexColoredGeometries(parts);
}

export interface CozyFloraAndDetailsOptions {
  readonly radius: number;
  readonly heightAt: (x: number, z: number) => number;
  /** Returns true if (x, z) is valid for meadow flora (outside paths, water, buildings, crops). */
  readonly isValidMeadowSpot: (x: number, z: number, clearance: number) => boolean;
  /** Optional curated spots for damp mud patches along main avenues [x, z, scale, yaw]. */
  readonly mudPatchSpots?: readonly (readonly [number, number, number, number])[];
  /** Optional curated spots for fallen mossy / hollow logs [x, z, scale, yaw]. */
  readonly fallenLogSpots?: readonly (readonly [number, number, number, number])[];
  /** Optional curated spots for stacked 3-log timber piles [x, z, scale, yaw]. */
  readonly logPileSpots?: readonly (readonly [number, number, number, number])[];
  /** Optional curated spots for cut tree stumps (plain & mushroom-detailed) [x, z, scale]. */
  readonly treeStumpSpots?: readonly (readonly [number, number, number])[];
  /** Optional curated spots for stacked zen rock cairns (Rocas apiladas) [x, z, scale, yaw]. */
  readonly cairnSpots?: readonly (readonly [number, number, number, number])[];
  /** Optional curated spots for mossy rock mounds (Montículo con rocas) [x, z, scale, yaw]. */
  readonly rockMoundSpots?: readonly (readonly [number, number, number, number])[];
  /** Optional curated spots for carved runic monoliths (Rocas decorativas) [x, z, scale, yaw]. */
  readonly runicMonolithSpots?: readonly (readonly [number, number, number, number])[];
  /** Optional spots along path shoulders for fallen leaves, wildflowers & border pebbles. */
  readonly pathCurves?: readonly OrganicPathCurveSpec[];
  readonly shouldSkipPathDetail?: (x: number, z: number) => boolean;
  readonly densityScale?: number;
  readonly seed?: number;
  readonly quality?: RenderQualityPreset;
  readonly theme: DioramaPaletteTheme;
}

export interface CozyFloraAndDetailsHandle {
  readonly group: THREE.Group;
  readonly meshes: readonly THREE.Mesh[];
  readonly speciesCounts: Readonly<Record<string, number>>;
  readonly applyQuality: (q: RenderQualityPreset) => void;
  readonly applyPalette: (theme: DioramaPaletteTheme) => void;
  readonly getInstanceCount: () => number;
}

interface TieredVertexBuckets {
  low: { pos: number[]; norm: number[]; col: number[] };
  medium: { pos: number[]; norm: number[]; col: number[] };
  high: { pos: number[]; norm: number[]; col: number[] };
}

function createTieredBuckets(): TieredVertexBuckets {
  return {
    low: { pos: [], norm: [], col: [] },
    medium: { pos: [], norm: [], col: [] },
    high: { pos: [], norm: [], col: [] },
  };
}

function pickLodTier(index: number, alwaysLow = false): 'low' | 'medium' | 'high' {
  if (alwaysLow || index === 0) return 'low';
  const slot = (index * 37 + 13) % 100;
  if (slot < 52) return 'low';
  if (slot < 80) return 'medium';
  return 'high';
}

function appendTemplateToBucket(
  bucket: { pos: number[]; norm: number[]; col: number[] },
  template: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  normalMatrix: THREE.Matrix3,
  tint: THREE.Color,
  tmpPos: THREE.Vector3,
  tmpNorm: THREE.Vector3
): void {
  const posAttr = template.getAttribute('position');
  const normAttr = template.getAttribute('normal');
  const colAttr = template.getAttribute('color');
  if (!posAttr) return;

  normalMatrix.getNormalMatrix(matrix);
  const tr = tint.r;
  const tg = tint.g;
  const tb = tint.b;

  for (let v = 0; v < posAttr.count; v += 1) {
    tmpPos.set(posAttr.getX(v), posAttr.getY(v), posAttr.getZ(v)).applyMatrix4(matrix);
    bucket.pos.push(tmpPos.x, tmpPos.y, tmpPos.z);

    if (normAttr) {
      tmpNorm
        .set(normAttr.getX(v), normAttr.getY(v), normAttr.getZ(v))
        .applyMatrix3(normalMatrix)
        .normalize();
      bucket.norm.push(tmpNorm.x, tmpNorm.y, tmpNorm.z);
    } else {
      bucket.norm.push(0, 1, 0);
    }

    if (colAttr) {
      bucket.col.push(colAttr.getX(v) * tr, colAttr.getY(v) * tg, colAttr.getZ(v) * tb);
    } else {
      bucket.col.push(tr, tg, tb);
    }
  }
}

function finalizeTieredGeometry(buckets: TieredVertexBuckets): {
  geometry: THREE.BufferGeometry;
  lowVerts: number;
  mediumVerts: number;
  highVerts: number;
} {
  const lowVerts = buckets.low.pos.length / 3;
  const medOnlyVerts = buckets.medium.pos.length / 3;
  const highOnlyVerts = buckets.high.pos.length / 3;
  const mediumVerts = lowVerts + medOnlyVerts;
  const highVerts = mediumVerts + highOnlyVerts;

  const pos = new Float32Array(highVerts * 3);
  const norm = new Float32Array(highVerts * 3);
  const col = new Float32Array(highVerts * 3);

  let offset = 0;
  for (const part of [buckets.low, buckets.medium, buckets.high]) {
    if (part.pos.length === 0) continue;
    pos.set(part.pos, offset);
    norm.set(part.norm, offset);
    col.set(part.col, offset);
    offset += part.pos.length;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.computeBoundingSphere();

  return { geometry, lowVerts, mediumVerts, highVerts };
}

/**
 * Populates a zone with reusable Cozy Low Poly wildflowers (daisies, yellow clusters,
 * lavender spikes), flowering bushes, fallen mossy logs, cut tree stumps, fallen leaves/petals,
 * damp matte mud patches, and scattered border pebbles batched into just 2 static vertex-colored
 * draw calls (`CozyRuralFloraBatch` + `CozyGroundDetailsBatch`) with `drawRange` mobile LOD scaling.
 */
export function generateCozyRuralFloraAndDetails(
  options: CozyFloraAndDetailsOptions
): CozyFloraAndDetailsHandle {
  const rand = seededRandom(options.seed ?? 60421);
  const density = options.densityScale ?? 1.0;
  const group = new THREE.Group();
  group.name = 'CozyRuralFloraAndDetails';

  const floraMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.87,
    metalness: 0.02,
    flatShading: true,
  });
  applyCozyPainterlySurface(floraMat, 'cozy_foliage', { detailStrength: 0.72 });

  const groundDecalMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.04,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);
  const surfNorm = new THREE.Vector3();
  const slopeQuat = new THREE.Quaternion();
  const yawQuat = new THREE.Quaternion();
  const tint = new THREE.Color();
  const normalMat = new THREE.Matrix3();
  const tmpPos = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();

  const sampleNormal = (x: number, z: number) => {
    const eps = 0.35;
    const hL = options.heightAt(x - eps, z);
    const hR = options.heightAt(x + eps, z);
    const hB = options.heightAt(x, z - eps);
    const hF = options.heightAt(x, z + eps);
    surfNorm.set(hL - hR, 2 * eps, hB - hF).normalize();
  };

  // Pre-sample path curves once for edge-concentrated wildflowers & bushes
  const sampledPathPts =
    options.pathCurves?.flatMap((curve) => sampleOrganicPathCurve(curve, 10)) ?? [];

  // Helper to concentrate lush wildflowers & bushes right along path shoulders (matching reference!)
  const scatterAlongPathShoulders = (
    targetCount: number,
    clearance: number,
    minGap: number,
    shoulderMinOffset: number,
    shoulderMaxOffset: number,
    existing: [number, number][]
  ): void => {
    if (sampledPathPts.length === 0 || targetCount <= 0) return;
    let placed = 0;
    const maxAttempts = targetCount * 14;
    for (let attempt = 0; attempt < maxAttempts && placed < targetCount; attempt += 1) {
      const pt = sampledPathPts[Math.floor(rand() * sampledPathPts.length)];
      const nx = -pt.tz;
      const nz = pt.tx;
      const side = rand() > 0.5 ? 1 : -1;
      const lat =
        side *
        (pt.halfWidth +
          shoulderMinOffset +
          rand() * (shoulderMaxOffset - shoulderMinOffset));
      const px = pt.x + nx * lat + (rand() - 0.5) * 0.32;
      const pz = pt.z + nz * lat + (rand() - 0.5) * 0.32;
      if (!options.isValidMeadowSpot(px, pz, clearance)) continue;
      let overlap = false;
      for (const [ex, ez] of existing) {
        if (Math.hypot(px - ex, pz - ez) < minGap) {
          overlap = true;
          break;
        }
      }
      if (!overlap) {
        existing.push([px, pz]);
        placed += 1;
      }
    }
  };

  // Helper to generate organic clustered meadow spots (avoiding repetitive grid uniformity)
  const scatterClusteredMeadow = (
    targetCount: number,
    clearance: number,
    clusterSpread: number,
    minGap: number,
    maxAttempts: number,
    seedSpots: [number, number][] = []
  ): [number, number][] => {
    const spots: [number, number][] = [...seedSpots];
    let attempts = 0;
    while (spots.length < targetCount && attempts < maxAttempts) {
      attempts += 1;
      const a = rand() * Math.PI * 2;
      const r = 4.2 + Math.sqrt(rand()) * Math.max(4, options.radius - 5.4);
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      if (!options.isValidMeadowSpot(cx, cz, clearance)) continue;

      const clusterSize = 1 + Math.floor(rand() * 3);
      for (let c = 0; c < clusterSize && spots.length < targetCount; c += 1) {
        const ox = c === 0 ? 0 : (rand() - 0.5) * clusterSpread * 2;
        const oz = c === 0 ? 0 : (rand() - 0.5) * clusterSpread * 2;
        const px = cx + ox;
        const pz = cz + oz;
        if (!options.isValidMeadowSpot(px, pz, clearance)) continue;
        let overlap = false;
        for (const [ex, ez] of spots) {
          if (Math.hypot(px - ex, pz - ez) < minGap) {
            overlap = true;
            break;
          }
        }
        if (!overlap) spots.push([px, pz]);
      }
    }
    return spots;
  };

  // 1. White Daisies (Margaritas) — ~55% concentrated beside path borders, ~45% meadow clusters
  const daisyTarget = Math.round(62 * density);
  const daisyEdgeSeed: [number, number][] = [];
  scatterAlongPathShoulders(
    Math.round(daisyTarget * 0.56),
    0.24,
    0.46,
    0.28,
    1.28,
    daisyEdgeSeed
  );
  const daisySpots = scatterClusteredMeadow(
    daisyTarget,
    0.26,
    1.05,
    0.52,
    460,
    daisyEdgeSeed
  );

  // 2. Yellow Meadow Flowers — ~55% concentrated beside paths & cottage yards
  const yellowTarget = Math.round(48 * density);
  const yellowEdgeSeed: [number, number][] = [];
  scatterAlongPathShoulders(
    Math.round(yellowTarget * 0.56),
    0.24,
    0.5,
    0.3,
    1.35,
    yellowEdgeSeed
  );
  const yellowSpots = scatterClusteredMeadow(
    yellowTarget,
    0.26,
    1.1,
    0.56,
    420,
    yellowEdgeSeed
  );

  // 3. Purple Lavender Spikes — ~52% nestled near borders, trees & fences
  const lavenderTarget = Math.round(34 * density);
  const lavenderEdgeSeed: [number, number][] = [];
  scatterAlongPathShoulders(
    Math.round(lavenderTarget * 0.52),
    0.32,
    0.62,
    0.42,
    1.55,
    lavenderEdgeSeed
  );
  const lavenderSpots = scatterClusteredMeadow(
    lavenderTarget,
    0.34,
    0.92,
    0.68,
    380,
    lavenderEdgeSeed
  );

  // 4. Cozy Flowering Bushes — ~50% framing curves, benches & meadow transitions
  const bushTarget = Math.round(20 * density);
  const bushEdgeSeed: [number, number][] = [];
  scatterAlongPathShoulders(
    Math.round(bushTarget * 0.5),
    0.78,
    2.1,
    0.68,
    1.85,
    bushEdgeSeed
  );
  const bushSpots = scatterClusteredMeadow(
    bushTarget,
    0.85,
    1.45,
    2.3,
    340,
    bushEdgeSeed
  );

  // 4b. Fallen Mossy Logs & Cut Tree Stumps (curated or procedural valid-spot fallback)
  const resolvedLogSpots: [number, number, number, number][] = [];
  if (options.fallenLogSpots && options.fallenLogSpots.length > 0) {
    for (const spot of options.fallenLogSpots) {
      resolvedLogSpots.push([spot[0], spot[1], spot[2], spot[3]]);
    }
  } else if (options.radius >= 15) {
    const autoLogs = scatterClusteredMeadow(
      Math.max(1, Math.round(2 * density)),
      0.95,
      1.6,
      5.5,
      180
    );
    for (const [lx, lz] of autoLogs) {
      resolvedLogSpots.push([lx, lz, 0.92 + rand() * 0.24, rand() * Math.PI * 2]);
    }
  }

  const resolvedStumpSpots: [number, number, number][] = [];
  if (options.treeStumpSpots && options.treeStumpSpots.length > 0) {
    for (const spot of options.treeStumpSpots) {
      resolvedStumpSpots.push([spot[0], spot[1], spot[2]]);
    }
  } else if (options.radius >= 15) {
    const autoStumps = scatterClusteredMeadow(
      Math.max(2, Math.round(3 * density)),
      0.66,
      1.4,
      4.5,
      180
    );
    for (const [sx, sz] of autoStumps) {
      resolvedStumpSpots.push([sx, sz, 0.88 + rand() * 0.26]);
    }
  }

  // 4c. Stacked 3-log piles, Zen Rock Cairns, Mossy Rock Mounds, Runic Monoliths & Rock-Flora Clusters
  const resolveOptional4TupleSpots = (
    curated: readonly (readonly [number, number, number, number])[] | undefined,
    autoCount: number,
    clearance: number,
    minGap: number,
    minScale: number,
    scaleSpan: number
  ): [number, number, number, number][] => {
    if (curated && curated.length > 0) {
      return curated.map((s) => [s[0], s[1], s[2], s[3]]);
    }
    if (options.radius < 14 || autoCount <= 0) return [];
    const pts = scatterClusteredMeadow(autoCount, clearance, 1.5, minGap, 180);
    return pts.map(([x, z]) => [
      x,
      z,
      minScale + rand() * scaleSpan,
      rand() * Math.PI * 2,
    ]);
  };

  const resolvedLogPileSpots = resolveOptional4TupleSpots(
    options.logPileSpots,
    Math.max(1, Math.round(1.4 * density)),
    1.15,
    6.5,
    0.88,
    0.18
  );
  const resolvedCairnSpots = resolveOptional4TupleSpots(
    options.cairnSpots,
    Math.max(1, Math.round(2.0 * density)),
    0.72,
    5.4,
    0.84,
    0.24
  );
  const resolvedRockMoundSpots = resolveOptional4TupleSpots(
    options.rockMoundSpots,
    Math.max(1, Math.round(2.0 * density)),
    1.1,
    5.8,
    0.82,
    0.26
  );
  const resolvedRunicSpots = resolveOptional4TupleSpots(
    options.runicMonolithSpots,
    1,
    1.05,
    8.0,
    0.92,
    0.16
  );
  const resolvedRockFloraSpots = resolveOptional4TupleSpots(
    undefined,
    Math.max(3, Math.round(7 * density)),
    0.84,
    3.6,
    0.76,
    0.34
  );

  // 5. Fallen Leaves & Cherry Petals along path edges + open lawns
  const leafSpots: [number, number, number, boolean][] = [];
  if (options.pathCurves) {
    for (const curve of options.pathCurves) {
      const pts = sampleOrganicPathCurve(curve, 8);
      for (let i = 1; i < pts.length - 1; i += 1) {
        if (rand() > 0.52 * density) continue;
        const pt = pts[i];
        const nx = -pt.tz;
        const nz = pt.tx;
        const side = rand() > 0.5 ? 1 : -1;
        const lat = side * (pt.halfWidth * (0.42 + rand() * 0.64));
        const lx = pt.x + nx * lat;
        const lz = pt.z + nz * lat;
        if (options.shouldSkipPathDetail?.(lx, lz)) continue;
        // Favor cherry pink petals near NW/SW pink flowering trees, golden ochre elsewhere
        const isPink = lx < -3.5 && lz < 8.5 && rand() > 0.35;
        leafSpots.push([lx, lz, 0.82 + rand() * 0.55, isPink]);
      }
    }
  }
  const extraMeadowLeaves = scatterClusteredMeadow(
    Math.round(34 * density),
    0.22,
    1.4,
    0.7,
    260
  );
  for (const [lx, lz] of extraMeadowLeaves) {
    leafSpots.push([lx, lz, 0.85 + rand() * 0.5, lx < -4.0 && rand() > 0.42]);
  }

  // 6. Scattered Border Pebbles & Small Field Rocks (especially along secondary paths & transitions)
  const pebbleSpots: [number, number, number][] = [];
  if (options.pathCurves) {
    for (const curve of options.pathCurves) {
      const isSecondary = (curve.hierarchy ?? 'primary') === 'secondary';
      const pts = sampleOrganicPathCurve(curve, 10);
      for (let i = 1; i < pts.length - 1; i += 1) {
        if (rand() > (isSecondary ? 0.58 : 0.32) * density) continue;
        const pt = pts[i];
        const nx = -pt.tz;
        const nz = pt.tx;
        const side = rand() > 0.5 ? 1 : -1;
        const lat = side * (pt.halfWidth * (0.76 + rand() * 0.4));
        const px = pt.x + nx * lat;
        const pz = pt.z + nz * lat;
        if (options.shouldSkipPathDetail?.(px, pz)) continue;
        pebbleSpots.push([px, pz, 0.72 + rand() * 0.64]);
      }
    }
  }
  const meadowPebbles = scatterClusteredMeadow(
    Math.round(24 * density),
    0.35,
    1.2,
    1.15,
    240
  );
  for (const [px, pz] of meadowPebbles) {
    pebbleSpots.push([px, pz, 0.85 + rand() * 0.82]);
  }

  // 7. Matte Damp Mud Patches (curated spots on main road edges & damp shoulders)
  const mudSpots = options.mudPatchSpots ?? [];

  const floraBuckets = createTieredBuckets();
  const detailBuckets = createTieredBuckets();
  const tierInstanceCounts = { low: 0, medium: 0, high: 0 };

  const recordTierCount = (tier: 'low' | 'medium' | 'high') => {
    if (tier === 'low') {
      tierInstanceCounts.low += 1;
      tierInstanceCounts.medium += 1;
      tierInstanceCounts.high += 1;
    } else if (tier === 'medium') {
      tierInstanceCounts.medium += 1;
      tierInstanceCounts.high += 1;
    } else {
      tierInstanceCounts.high += 1;
    }
  };

  const bakeMeadowSpecies = (
    template: THREE.BufferGeometry,
    spots: readonly [number, number][],
    minScale: number,
    maxScale: number,
    yOffset: number,
    alignToSlope: boolean
  ) => {
    for (let i = 0; i < spots.length; i += 1) {
      const [x, z] = spots[i];
      const y = options.heightAt(x, z);
      const s = minScale + rand() * (maxScale - minScale);
      dummy.position.set(x, y + yOffset, z);
      if (alignToSlope) {
        sampleNormal(x, z);
        slopeQuat.setFromUnitVectors(upVec, surfNorm);
        yawQuat.setFromAxisAngle(upVec, rand() * Math.PI * 2);
        dummy.quaternion.copy(slopeQuat).multiply(yawQuat);
      } else {
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      }
      dummy.scale.set(s, s * (0.9 + rand() * 0.22), s);
      dummy.updateMatrix();

      // Subtle regional luminance & warmth modulation so clusters feel naturally lit
      const reg = sampleCozyRegionalField(x, z);
      const lum = 0.94 + reg.sunlit * 0.12 + (rand() - 0.5) * 0.08;
      tint.setRGB(lum, lum, lum * (0.98 + reg.lush * 0.04));

      const tier = pickLodTier(i);
      recordTierCount(tier);
      appendTemplateToBucket(
        floraBuckets[tier],
        template,
        dummy.matrix,
        normalMat,
        tint,
        tmpPos,
        tmpNorm
      );
    }
    template.dispose();
  };

  bakeMeadowSpecies(buildDaisyClusterGeometry(), daisySpots, 0.9, 1.36, -0.015, true);
  bakeMeadowSpecies(
    buildYellowFlowerClusterGeometry(),
    yellowSpots,
    0.88,
    1.32,
    -0.015,
    true
  );
  bakeMeadowSpecies(
    buildLavenderSpikeGeometry(),
    lavenderSpots,
    0.92,
    1.38,
    -0.015,
    false
  );
  bakeMeadowSpecies(
    buildCozyFloweringBushGeometry(),
    bushSpots,
    0.84,
    1.26,
    -0.04,
    false
  );

  // Fallen logs cycling hollow_log (with dark cavity & Amanita mushrooms), mossy_log, and simple_log (0 extra DC)
  let hollowLogCount = 0;
  if (resolvedLogSpots.length > 0) {
    const hollowTemplate = buildCozyWoodArchetype('hollow_log', 511);
    const mossyTemplate = buildCozyWoodArchetype('mossy_log', 523);
    const simpleTemplate = buildCozyWoodArchetype('simple_log', 537);
    const logTemplates = [hollowTemplate, mossyTemplate, simpleTemplate] as const;

    for (let i = 0; i < resolvedLogSpots.length; i += 1) {
      const [lx, lz, s, yaw] = resolvedLogSpots[i];
      const y = options.heightAt(lx, lz);
      sampleNormal(lx, lz);
      slopeQuat.setFromUnitVectors(upVec, surfNorm);
      yawQuat.setFromAxisAngle(upVec, yaw);
      dummy.position.set(lx, y - 0.03, lz);
      dummy.quaternion.copy(slopeQuat).multiply(yawQuat);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      tint.set('#ffffff');

      const tmplIdx = i % logTemplates.length;
      if (tmplIdx === 0) hollowLogCount += 1;
      const tier = pickLodTier(i, true);
      recordTierCount(tier);
      appendTemplateToBucket(
        floraBuckets[tier],
        logTemplates[tmplIdx],
        dummy.matrix,
        normalMat,
        tint,
        tmpPos,
        tmpNorm
      );
    }
    hollowTemplate.dispose();
    mossyTemplate.dispose();
    simpleTemplate.dispose();
  }

  // Stacked 3-log timber piles (Pila de troncos, always visible across LOD, 0 extra DC)
  if (resolvedLogPileSpots.length > 0) {
    const pileTemplate = buildCozyWoodArchetype('log_pile', 551);
    for (let i = 0; i < resolvedLogPileSpots.length; i += 1) {
      const [px, pz, s, yaw] = resolvedLogPileSpots[i];
      const y = options.heightAt(px, pz);
      sampleNormal(px, pz);
      slopeQuat.setFromUnitVectors(upVec, surfNorm);
      yawQuat.setFromAxisAngle(upVec, yaw);
      dummy.position.set(px, y - 0.028, pz);
      dummy.quaternion.copy(slopeQuat).multiply(yawQuat);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      tint.set('#ffffff');

      const tier = pickLodTier(i, true);
      recordTierCount(tier);
      appendTemplateToBucket(
        floraBuckets[tier],
        pileTemplate,
        dummy.matrix,
        normalMat,
        tint,
        tmpPos,
        tmpNorm
      );
    }
    pileTemplate.dispose();
  }

  // Cut tree stumps alternating detailed_stump (6 flared roots + moss + red Amanita mushrooms) & classic stump
  if (resolvedStumpSpots.length > 0) {
    const detailedStumpTemplate = buildCozyWoodArchetype('detailed_stump', 571);
    const plainStumpTemplate = buildCozyWoodArchetype('stump', 587);
    for (let i = 0; i < resolvedStumpSpots.length; i += 1) {
      const [sx, sz, s] = resolvedStumpSpots[i];
      const y = options.heightAt(sx, sz);
      dummy.position.set(sx, y - 0.04, sz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(s, s * (0.94 + rand() * 0.14), s);
      dummy.updateMatrix();
      tint.set('#ffffff');

      const tmpl = i % 3 === 2 ? plainStumpTemplate : detailedStumpTemplate;
      const tier = pickLodTier(i, true);
      recordTierCount(tier);
      appendTemplateToBucket(
        floraBuckets[tier],
        tmpl,
        dummy.matrix,
        normalMat,
        tint,
        tmpPos,
        tmpNorm
      );
    }
    detailedStumpTemplate.dispose();
    plainStumpTemplate.dispose();
  }

  // Zen stacked rock cairns (Rocas apiladas), Mossy Rock Mounds, Runic Monoliths & Rock-Flora Clusters (0 extra DC!)
  const bakeStaticCatalogSpots = (
    spots: readonly [number, number, number, number][],
    templates: readonly THREE.BufferGeometry[],
    alwaysLow: boolean,
    yOffset = -0.02
  ) => {
    for (let i = 0; i < spots.length; i += 1) {
      const [x, z, s, yaw] = spots[i];
      const y = options.heightAt(x, z);
      sampleNormal(x, z);
      slopeQuat.setFromUnitVectors(upVec, surfNorm);
      yawQuat.setFromAxisAngle(upVec, yaw);
      dummy.position.set(x, y + yOffset, z);
      dummy.quaternion.copy(slopeQuat).multiply(yawQuat);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      tint.set('#ffffff');

      const tier = pickLodTier(i, alwaysLow);
      recordTierCount(tier);
      appendTemplateToBucket(
        floraBuckets[tier],
        templates[i % templates.length],
        dummy.matrix,
        normalMat,
        tint,
        tmpPos,
        tmpNorm
      );
    }
  };

  if (resolvedCairnSpots.length > 0) {
    const cairnGeo = buildCozyRockArchetype('stacked', 611);
    bakeStaticCatalogSpots(resolvedCairnSpots, [cairnGeo], true, -0.015);
    cairnGeo.dispose();
  }
  if (resolvedRockMoundSpots.length > 0) {
    const moundGeo = buildCozyRockComposition('mossy_rock_mound', 623);
    bakeStaticCatalogSpots(resolvedRockMoundSpots, [moundGeo], true, -0.03);
    moundGeo.dispose();
  }
  if (resolvedRunicSpots.length > 0) {
    const runicGeo = buildCozyRockComposition('runic_monolith', 641);
    bakeStaticCatalogSpots(resolvedRunicSpots, [runicGeo], true, -0.025);
    runicGeo.dispose();
  }
  if (resolvedRockFloraSpots.length > 0) {
    const rockFloraTemplates = [
      buildCozyRockComposition('rock_lavender_cluster', 653),
      buildCozyRockComposition('rock_flower_cluster', 661),
      buildCozyRockArchetype('mossy', 673),
      buildCozyRockArchetype('cracked', 683),
      buildCozyRockArchetype('clustered', 691),
      buildCozyRockArchetype('flat', 709),
      buildCozyRockArchetype('irregular', 719),
    ];
    bakeStaticCatalogSpots(resolvedRockFloraSpots, rockFloraTemplates, false, -0.02);
    for (const g of rockFloraTemplates) g.dispose();
  }

  // Scattered border pebbles & small rocks (baked into CozyRuralFloraBatch)
  const pebbleTemplate = buildScatteredPebbleClusterGeometry();
  for (let i = 0; i < pebbleSpots.length; i += 1) {
    const [x, z, s] = pebbleSpots[i];
    const y = options.heightAt(x, z);
    sampleNormal(x, z);
    slopeQuat.setFromUnitVectors(upVec, surfNorm);
    yawQuat.setFromAxisAngle(upVec, rand() * Math.PI * 2);
    dummy.position.set(x, y - 0.008, z);
    dummy.quaternion.copy(slopeQuat).multiply(yawQuat);
    dummy.scale.set(s, s * 0.9, s);
    dummy.updateMatrix();
    const shade = 0.88 + rand() * 0.22;
    tint.setRGB(shade, shade * 0.99, shade * 0.96);

    const tier = pickLodTier(i);
    recordTierCount(tier);
    appendTemplateToBucket(
      floraBuckets[tier],
      pebbleTemplate,
      dummy.matrix,
      normalMat,
      tint,
      tmpPos,
      tmpNorm
    );
  }
  pebbleTemplate.dispose();

  // Matte damp mud / wet earth patches (baked into CozyGroundDetailsBatch, always visible)
  if (mudSpots.length > 0) {
    const mudTemplate = buildDampMudPatchGeometry();
    tint.set('#ffffff');
    for (let i = 0; i < mudSpots.length; i += 1) {
      const [x, z, s, yaw] = mudSpots[i];
      const y = options.heightAt(x, z);
      sampleNormal(x, z);
      slopeQuat.setFromUnitVectors(upVec, surfNorm);
      yawQuat.setFromAxisAngle(upVec, yaw);
      dummy.position.set(x, y + 0.018, z);
      dummy.quaternion.copy(slopeQuat).multiply(yawQuat);
      dummy.scale.set(s, 1, s);
      dummy.updateMatrix();

      recordTierCount('low');
      appendTemplateToBucket(
        detailBuckets.low,
        mudTemplate,
        dummy.matrix,
        normalMat,
        tint,
        tmpPos,
        tmpNorm
      );
    }
    mudTemplate.dispose();
  }

  // Fallen leaves & cherry petals (baked into CozyGroundDetailsBatch)
  const leafTemplate = buildFallenLeafClusterGeometry();
  const ochreLeafTones = ['#e2ad42', '#d29336', '#ebb954', '#c57f34'] as const;
  const pinkPetalTones = ['#ec86a8', '#f4a2be', '#df6d94'] as const;
  for (let i = 0; i < leafSpots.length; i += 1) {
    const [x, z, s, isPink] = leafSpots[i];
    const y = options.heightAt(x, z);
    sampleNormal(x, z);
    slopeQuat.setFromUnitVectors(upVec, surfNorm);
    yawQuat.setFromAxisAngle(upVec, rand() * Math.PI * 2);
    dummy.position.set(x, y + 0.022, z);
    dummy.quaternion.copy(slopeQuat).multiply(yawQuat);
    dummy.scale.set(s, 1, s);
    dummy.updateMatrix();
    const palette = isPink ? pinkPetalTones : ochreLeafTones;
    tint.set(palette[i % palette.length]);

    const tier = pickLodTier(i);
    recordTierCount(tier);
    appendTemplateToBucket(
      detailBuckets[tier],
      leafTemplate,
      dummy.matrix,
      normalMat,
      tint,
      tmpPos,
      tmpNorm
    );
  }
  leafTemplate.dispose();

  const floraFinal = finalizeTieredGeometry(floraBuckets);
  const floraBatchMesh = new THREE.Mesh(floraFinal.geometry, floraMat);
  floraBatchMesh.name = 'CozyRuralFloraBatch';
  floraBatchMesh.castShadow = false;
  floraBatchMesh.receiveShadow = true;
  group.add(floraBatchMesh);

  const detailFinal = finalizeTieredGeometry(detailBuckets);
  const detailsBatchMesh = new THREE.Mesh(detailFinal.geometry, groundDecalMat);
  detailsBatchMesh.name = 'CozyGroundDetailsBatch';
  detailsBatchMesh.castShadow = false;
  detailsBatchMesh.receiveShadow = true;
  group.add(detailsBatchMesh);

  const speciesCounts: Readonly<Record<string, number>> = {
    daisies: daisySpots.length,
    yellowFlowers: yellowSpots.length,
    lavenderSpikes: lavenderSpots.length,
    floweringBushes: bushSpots.length,
    fallenLogs: resolvedLogSpots.length,
    hollowLogs: hollowLogCount,
    logPiles: resolvedLogPileSpots.length,
    treeStumps: resolvedStumpSpots.length,
    stackedCairns: resolvedCairnSpots.length,
    rockMounds: resolvedRockMoundSpots.length,
    runicMonoliths: resolvedRunicSpots.length,
    rockFloraClusters: resolvedRockFloraSpots.length,
    pebbles: pebbleSpots.length,
    fallenLeaves: leafSpots.length,
    dampMudPatches: mudSpots.length,
  };
  group.userData.cozySpeciesCounts = speciesCounts;

  const meshes: THREE.Mesh[] = [floraBatchMesh, detailsBatchMesh];
  let activeQuality: RenderQualityPreset = options.quality ?? 'high';

  const applyQuality = (q: RenderQualityPreset) => {
    activeQuality = q;
    const floraVerts =
      q === 'low'
        ? floraFinal.lowVerts
        : q === 'medium'
          ? floraFinal.mediumVerts
          : floraFinal.highVerts;
    const detailVerts =
      q === 'low'
        ? detailFinal.lowVerts
        : q === 'medium'
          ? detailFinal.mediumVerts
          : detailFinal.highVerts;
    floraFinal.geometry.setDrawRange(0, floraVerts);
    detailFinal.geometry.setDrawRange(0, detailVerts);
  };
  applyQuality(activeQuality);

  const applyPalette = (nextTheme: DioramaPaletteTheme) => {
    const sunTint = new THREE.Color(nextTheme.sunColor);
    const hemiTint = new THREE.Color(nextTheme.hemiSky);
    // Gently shift flora & ground decals toward active sun/atmosphere (dusk warm / frost crisp)
    floraMat.color.set('#ffffff').lerp(sunTint, 0.12).lerp(hemiTint, 0.06);
    groundDecalMat.color.set('#ffffff').lerp(sunTint, 0.14);
  };
  applyPalette(options.theme);

  return {
    group,
    meshes,
    speciesCounts,
    applyQuality,
    applyPalette,
    getInstanceCount: () => tierInstanceCounts[activeQuality],
  };
}
