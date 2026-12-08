import * as THREE from 'three';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import { type DioramaPaletteTheme, mergeStaticGeometries } from './dioramaProps';

export type AldeaTreeSpecies = 'oak' | 'cypress' | 'blossom_gold' | 'blossom_pink';

export interface AldeaTreePlacement {
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly species: AldeaTreeSpecies;
  readonly tintSlot: 0 | 1 | 2;
}

export interface AldeaTreeVarietyHandle {
  readonly group: THREE.Group;
  readonly oakTrunks: THREE.InstancedMesh;
  readonly oakCanopies: THREE.InstancedMesh;
  readonly cypressTrunks: THREE.InstancedMesh;
  readonly cypressCanopies: THREE.InstancedMesh;
  readonly blossomTrunks: THREE.InstancedMesh;
  readonly blossomCanopies: THREE.InstancedMesh;
  applyPalette(theme: DioramaPaletteTheme): void;
  applyQuality(quality: RenderQualityPreset): void;
  getTotalInstanceCount(): number;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * 1. Broadleaf Mountain Oak (Roble / Higuerón):
 * Buttressed fluted root flare + sturdy main bole + 2 angled upper limb forks,
 * paired with a lush 5-lobe asymmetric faceted crown.
 */
function buildOakTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Main bole
  const bole = new THREE.CylinderGeometry(0.18, 0.34, 1.9, 6);
  bole.translate(0, 0.95, 0);
  parts.push(bole);
  // 3 flared buttress roots gripping the slope
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const root = new THREE.ConeGeometry(0.16, 0.65, 4);
    root.rotateZ(0.52);
    root.rotateY(a);
    root.translate(Math.cos(a) * 0.22, 0.2, Math.sin(a) * 0.22);
    parts.push(root);
  }
  // Two upper limb forks cradling the multi-lobe canopy
  const limbA = new THREE.CylinderGeometry(0.08, 0.14, 0.78, 5);
  limbA.rotateZ(-0.46);
  limbA.translate(0.24, 1.98, 0.08);
  parts.push(limbA);

  const limbB = new THREE.CylinderGeometry(0.075, 0.13, 0.72, 5);
  limbB.rotateZ(0.42);
  limbB.rotateY(1.9);
  limbB.translate(-0.22, 1.94, -0.1);
  parts.push(limbB);

  return mergeStaticGeometries(parts);
}

function buildOakCanopyGeometry(): THREE.BufferGeometry {
  const specs: readonly [number, number, number, number, number, number, number][] = [
    [0, 0.28, 0, 1.05, 1.12, 0.82, 1.06],
    [-0.64, -0.02, 0.34, 0.74, 1.05, 0.8, 0.96],
    [0.62, 0.02, -0.26, 0.76, 1.04, 0.82, 1.02],
    [0.14, 0.0, 0.64, 0.68, 1.0, 0.76, 0.94],
    [-0.22, 0.56, -0.2, 0.62, 1.06, 0.78, 1.0],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, y, z, r, sx, sy, sz] of specs) {
    const lobe = new THREE.IcosahedronGeometry(r, 0);
    lobe.scale(sx, sy, sz);
    lobe.translate(x, y, z);
    parts.push(lobe);
  }
  return mergeStaticGeometries(parts);
}

/**
 * 2. Tiered Mountain Cypress / Alpine Pine (Ciprés de montaña):
 * Straight tapered bole + 4 overlapping twisted faceted pine tiers tapering to a spire.
 */
function buildCypressTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bole = new THREE.CylinderGeometry(0.11, 0.25, 1.45, 6);
  bole.translate(0, 0.72, 0);
  parts.push(bole);
  return mergeStaticGeometries(parts);
}

function buildCypressCanopyGeometry(): THREE.BufferGeometry {
  const tiers: readonly [number, number, number, number, number][] = [
    [0.0, 1.12, 1.32, 7, 0.0],
    [0.72, 0.92, 1.24, 7, 0.45],
    [1.38, 0.68, 1.12, 6, 0.92],
    [1.96, 0.42, 0.96, 6, 1.35],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [ty, radius, height, segs, rotY] of tiers) {
    const cone = new THREE.ConeGeometry(radius, height, segs, 1);
    const pos = cone.attributes.position as THREE.BufferAttribute;
    // Slight organic scalloped rim variation on bottom tier vertices for natural Low Poly pine feel
    for (let i = 0; i < pos.count; i += 1) {
      const py = pos.getY(i);
      if (py < -height * 0.35) {
        const px = pos.getX(i);
        const pz = pos.getZ(i);
        const ang = Math.atan2(pz, px);
        const jag = 1 + Math.sin(ang * 3 + ty * 2.1) * 0.1;
        pos.setXYZ(i, px * jag, py + Math.cos(ang * 4 + ty) * 0.06, pz * jag);
      }
    }
    cone.rotateY(rotY);
    cone.translate(0, ty + height * 0.5, 0);
    cone.computeVertexNormals();
    parts.push(cone);
  }
  return mergeStaticGeometries(parts);
}

/**
 * 3. Flowering Mountain Tabebuia (Corteza Amarilla & Roble de Sabana):
 * Graceful Y-forked trunk + airy crown of 6 sculpted blossom clusters.
 */
function buildBlossomTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const base = new THREE.CylinderGeometry(0.15, 0.27, 1.32, 6);
  base.translate(0, 0.66, 0);
  parts.push(base);

  const forkSpecs: readonly [number, number, number, number, number][] = [
    [0.34, 1.62, 0.14, -0.44, 0.25],
    [-0.32, 1.56, -0.18, 0.46, 0.5],
    [0.04, 1.68, -0.28, -0.1, -0.42],
  ];
  for (const [fx, fy, fz, rz, rx] of forkSpecs) {
    const b = new THREE.CylinderGeometry(0.07, 0.13, 0.95, 5);
    b.rotateZ(rz);
    b.rotateX(rx);
    b.translate(fx, fy, fz);
    parts.push(b);
  }
  return mergeStaticGeometries(parts);
}

function buildBlossomCanopyGeometry(): THREE.BufferGeometry {
  const puffs: readonly [number, number, number, number, number][] = [
    [0.48, 0.18, 0.24, 0.72, 0.74],
    [-0.5, 0.12, -0.22, 0.7, 0.76],
    [0.06, 0.32, -0.48, 0.66, 0.72],
    [0.02, 0.48, 0.12, 0.68, 0.72],
    [-0.24, -0.02, 0.46, 0.56, 0.74],
    [0.46, -0.04, -0.34, 0.54, 0.76],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, y, z, r, sy] of puffs) {
    const p = new THREE.DodecahedronGeometry(r, 0);
    p.scale(1.06, sy, 1.02);
    p.translate(x, y, z);
    parts.push(p);
  }
  return mergeStaticGeometries(parts);
}

/**
 * Curated Aldea Brisa mountain-tropical forest & village accent distribution:
 * - Bosque NW blends broadleaf mountain oaks & tall tiered cypresses
 * - Capilla ridge & NE perimeter gain dramatic cypress silhouettes
 * - Village plaza, gardens & hillsides glow with Corteza Amarilla & Roble Sabana blossoms
 * All coordinates are verified clear of paths, riverbanks, buildings, and colliders.
 */
export const ALDEA_TREE_PLACEMENTS: readonly AldeaTreePlacement[] = [
  // Broadleaf Mountain Oaks (Robles / Higuerones)
  { x: -18.2, z: -13.8, scale: 1.32, species: 'oak', tintSlot: 0 },
  { x: -13.0, z: -17.6, scale: 1.28, species: 'oak', tintSlot: 2 },
  { x: -16.8, z: -10.6, scale: 1.36, species: 'oak', tintSlot: 0 },
  { x: -18.8, z: -5.4, scale: 1.16, species: 'oak', tintSlot: 1 },
  { x: -17.2, z: 1.6, scale: 1.08, species: 'oak', tintSlot: 0 },
  { x: -18.4, z: 8.2, scale: 1.12, species: 'oak', tintSlot: 1 },
  { x: 18.8, z: 5.4, scale: 1.12, species: 'oak', tintSlot: 2 },
  { x: 16.2, z: 9.6, scale: 1.04, species: 'oak', tintSlot: 0 },
  { x: 11.8, z: 15.6, scale: 1.0, species: 'oak', tintSlot: 1 },

  // Tiered Mountain Cypresses / Pines (Cipreses de montaña)
  { x: -16.4, z: -16.8, scale: 1.28, species: 'cypress', tintSlot: 0 },
  { x: -19.6, z: -9.8, scale: 1.22, species: 'cypress', tintSlot: 1 },
  { x: -13.6, z: -13.2, scale: 1.18, species: 'cypress', tintSlot: 2 },
  { x: -10.6, z: -15.4, scale: 1.24, species: 'cypress', tintSlot: 0 },
  { x: 1.2, z: -15.2, scale: 1.22, species: 'cypress', tintSlot: 1 },
  { x: 11.4, z: -15.8, scale: 1.26, species: 'cypress', tintSlot: 0 },
  { x: 17.4, z: -11.4, scale: 1.18, species: 'cypress', tintSlot: 2 },
  { x: -15.4, z: 12.2, scale: 1.06, species: 'cypress', tintSlot: 1 },

  // Flowering Tabebuias: Corteza Amarilla (gold) & Roble de Sabana (pink)
  { x: -7.6, z: -14.6, scale: 1.2, species: 'blossom_gold', tintSlot: 0 },
  { x: -2.4, z: -12.6, scale: 1.14, species: 'blossom_gold', tintSlot: 1 },
  { x: 18.4, z: -7.8, scale: 1.16, species: 'blossom_gold', tintSlot: 2 },
  { x: 9.4, z: -14.8, scale: 1.12, species: 'blossom_pink', tintSlot: 0 },
  { x: -5.8, z: 7.6, scale: 0.98, species: 'blossom_pink', tintSlot: 1 },
  { x: 11.2, z: 3.8, scale: 1.04, species: 'blossom_pink', tintSlot: 2 },
];

function resolveSpeciesTints(theme: DioramaPaletteTheme): {
  oak: readonly [string, string, string];
  cypress: readonly [string, string, string];
  blossomGold: readonly [string, string, string];
  blossomPink: readonly [string, string, string];
  oakTrunk: string;
  cypressTrunk: string;
  blossomTrunk: string;
} {
  // Detect frost / dusk atmosphere reliably from sandPath & skyBottom color channels
  const sandCol = new THREE.Color(theme.sandPath);
  const skyBotCol = new THREE.Color(theme.skyBottom);
  const isFrost = sandCol.b > sandCol.r;
  const isDusk = !isFrost && skyBotCol.r > skyBotCol.b + 0.08;

  if (isFrost) {
    return {
      oak: [theme.foliageTints[0], theme.foliageTints[1], theme.foliageTints[2]],
      cypress: ['#4f7982', '#648d94', '#7ea3aa'],
      blossomGold: ['#e8cf8a', '#dfd19e', '#d6bf7c'],
      blossomPink: ['#d69eb8', '#c88ea8', '#dfb2c6'],
      oakTrunk: '#5d4a3f',
      cypressTrunk: '#4d3d35',
      blossomTrunk: '#69564a',
    };
  }
  if (isDusk) {
    return {
      oak: [theme.foliageTints[0], theme.foliageTints[1], theme.foliageTints[2]],
      cypress: ['#2e5b46', '#37674e', '#264d3c'],
      blossomGold: ['#e8aa35', '#de982c', '#f0bd48'],
      blossomPink: ['#d95e8b', '#e2749e', '#c9507c'],
      oakTrunk: '#644028',
      cypressTrunk: '#503422',
      blossomTrunk: '#6e4a31',
    };
  }
  return {
    oak: [theme.foliageTints[0], theme.foliageTints[1], theme.foliageTints[2]],
    cypress: ['#2f6b47', '#387950', '#275b3d'],
    blossomGold: ['#f2c438', '#e8b32c', '#f7d254'],
    blossomPink: ['#e8689e', '#f07eb0', '#db578d'],
    oakTrunk: '#6b472b',
    cypressTrunk: '#573a24',
    blossomTrunk: '#745034',
  };
}

/**
 * Builds the 3 instanced mountain-tropical tree species for Aldea Brisa (6 strictly matte
 * InstancedMeshes = 6 DC total; +4 DC net over the previous single-species forest).
 */
export function buildAldeaTreeVariety(
  groundHeightAt: (x: number, z: number) => number,
  initialTheme: DioramaPaletteTheme,
  initialQuality: RenderQualityPreset = 'high'
): AldeaTreeVarietyHandle {
  const group = new THREE.Group();
  group.name = 'AldeaBrisaTreeVariety';

  const oakSpecs = ALDEA_TREE_PLACEMENTS.filter((t) => t.species === 'oak');
  const cypressSpecs = ALDEA_TREE_PLACEMENTS.filter((t) => t.species === 'cypress');
  const blossomSpecs = ALDEA_TREE_PLACEMENTS.filter(
    (t) => t.species === 'blossom_gold' || t.species === 'blossom_pink'
  );

  const initialTints = resolveSpeciesTints(initialTheme);

  const oakTrunkMat = new THREE.MeshStandardMaterial({
    color: initialTints.oakTrunk,
    roughness: 0.91,
    metalness: 0.02,
    flatShading: true,
  });
  const cypressTrunkMat = new THREE.MeshStandardMaterial({
    color: initialTints.cypressTrunk,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });
  const blossomTrunkMat = new THREE.MeshStandardMaterial({
    color: initialTints.blossomTrunk,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });

  const makeCanopyMat = () =>
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.87,
      metalness: 0.02,
      flatShading: true,
    });

  const oakCanopyMat = makeCanopyMat();
  const cypressCanopyMat = makeCanopyMat();
  const blossomCanopyMat = makeCanopyMat();

  const oakTrunks = new THREE.InstancedMesh(
    buildOakTrunkGeometry(),
    oakTrunkMat,
    oakSpecs.length
  );
  oakTrunks.name = 'AldeaOakTrunks';
  const oakCanopies = new THREE.InstancedMesh(
    buildOakCanopyGeometry(),
    oakCanopyMat,
    oakSpecs.length
  );
  oakCanopies.name = 'AldeaOakCanopies';

  const cypressTrunks = new THREE.InstancedMesh(
    buildCypressTrunkGeometry(),
    cypressTrunkMat,
    cypressSpecs.length
  );
  cypressTrunks.name = 'AldeaCypressTrunks';
  const cypressCanopies = new THREE.InstancedMesh(
    buildCypressCanopyGeometry(),
    cypressCanopyMat,
    cypressSpecs.length
  );
  cypressCanopies.name = 'AldeaCypressCanopies';

  const blossomTrunks = new THREE.InstancedMesh(
    buildBlossomTrunkGeometry(),
    blossomTrunkMat,
    blossomSpecs.length
  );
  blossomTrunks.name = 'AldeaBlossomTrunks';
  const blossomCanopies = new THREE.InstancedMesh(
    buildBlossomCanopyGeometry(),
    blossomCanopyMat,
    blossomSpecs.length
  );
  blossomCanopies.name = 'AldeaBlossomCanopies';

  for (const mesh of [
    oakTrunks,
    oakCanopies,
    cypressTrunks,
    cypressCanopies,
    blossomTrunks,
    blossomCanopies,
  ]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }

  const rand = seededRand(202612);
  const dummy = new THREE.Object3D();

  // Populate Oaks (pivot grounded cleanly at y = groundHeightAt - 0.06)
  for (let i = 0; i < oakSpecs.length; i += 1) {
    const t = oakSpecs[i];
    const gy = groundHeightAt(t.x, t.z) - 0.06;
    const ry = rand() * Math.PI * 2;
    const tiltX = (rand() - 0.5) * 0.06;
    const tiltZ = (rand() - 0.5) * 0.06;
    dummy.position.set(t.x, gy, t.z);
    dummy.rotation.set(tiltX, ry, tiltZ);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    oakTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, gy + 2.38 * t.scale, t.z);
    dummy.rotation.set(tiltX * 0.6, ry, tiltZ * 0.6);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    oakCanopies.setMatrixAt(i, dummy.matrix);
  }

  // Populate Tiered Mountain Cypresses
  for (let i = 0; i < cypressSpecs.length; i += 1) {
    const t = cypressSpecs[i];
    const gy = groundHeightAt(t.x, t.z) - 0.06;
    const ry = rand() * Math.PI * 2;
    const hScale = t.scale * (0.96 + rand() * 0.16);
    dummy.position.set(t.x, gy, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, hScale, t.scale);
    dummy.updateMatrix();
    cypressTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, gy + 0.92 * hScale, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, hScale, t.scale);
    dummy.updateMatrix();
    cypressCanopies.setMatrixAt(i, dummy.matrix);
  }

  // Populate Flowering Tabebuias (Corteza Amarilla & Roble Sabana)
  for (let i = 0; i < blossomSpecs.length; i += 1) {
    const t = blossomSpecs[i];
    const gy = groundHeightAt(t.x, t.z) - 0.06;
    const ry = rand() * Math.PI * 2;
    dummy.position.set(t.x, gy, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    blossomTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, gy + 2.26 * t.scale, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    blossomCanopies.setMatrixAt(i, dummy.matrix);
  }

  for (const mesh of [
    oakTrunks,
    oakCanopies,
    cypressTrunks,
    cypressCanopies,
    blossomTrunks,
    blossomCanopies,
  ]) {
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
  }

  const colorTmp = new THREE.Color();
  const applyPalette = (theme: DioramaPaletteTheme) => {
    const tints = resolveSpeciesTints(theme);
    oakTrunkMat.color.set(tints.oakTrunk);
    cypressTrunkMat.color.set(tints.cypressTrunk);
    blossomTrunkMat.color.set(tints.blossomTrunk);

    for (let i = 0; i < oakSpecs.length; i += 1) {
      colorTmp.set(tints.oak[oakSpecs[i].tintSlot]);
      oakCanopies.setColorAt(i, colorTmp);
    }
    for (let i = 0; i < cypressSpecs.length; i += 1) {
      colorTmp.set(tints.cypress[cypressSpecs[i].tintSlot]);
      cypressCanopies.setColorAt(i, colorTmp);
    }
    for (let i = 0; i < blossomSpecs.length; i += 1) {
      const spec = blossomSpecs[i];
      const palette =
        spec.species === 'blossom_gold' ? tints.blossomGold : tints.blossomPink;
      colorTmp.set(palette[spec.tintSlot]);
      blossomCanopies.setColorAt(i, colorTmp);
    }

    if (oakCanopies.instanceColor) oakCanopies.instanceColor.needsUpdate = true;
    if (cypressCanopies.instanceColor) cypressCanopies.instanceColor.needsUpdate = true;
    if (blossomCanopies.instanceColor) blossomCanopies.instanceColor.needsUpdate = true;
  };

  const applyQuality = (quality: RenderQualityPreset) => {
    const ratio = quality === 'low' ? 0.65 : quality === 'medium' ? 0.85 : 1.0;
    const oakCount = Math.max(
      4,
      Math.min(oakSpecs.length, Math.round(oakSpecs.length * ratio))
    );
    const cypressCount = Math.max(
      4,
      Math.min(cypressSpecs.length, Math.round(cypressSpecs.length * ratio))
    );
    const blossomCount = Math.max(
      4,
      Math.min(blossomSpecs.length, Math.round(blossomSpecs.length * ratio))
    );

    oakTrunks.count = oakCount;
    oakCanopies.count = oakCount;
    cypressTrunks.count = cypressCount;
    cypressCanopies.count = cypressCount;
    blossomTrunks.count = blossomCount;
    blossomCanopies.count = blossomCount;

    for (const mesh of [
      oakTrunks,
      oakCanopies,
      cypressTrunks,
      cypressCanopies,
      blossomTrunks,
      blossomCanopies,
    ]) {
      mesh.computeBoundingSphere();
    }
  };

  applyPalette(initialTheme);
  applyQuality(initialQuality);

  return {
    group,
    oakTrunks,
    oakCanopies,
    cypressTrunks,
    cypressCanopies,
    blossomTrunks,
    blossomCanopies,
    applyPalette,
    applyQuality,
    getTotalInstanceCount: () =>
      oakTrunks.count +
      oakCanopies.count +
      cypressTrunks.count +
      cypressCanopies.count +
      blossomTrunks.count +
      blossomCanopies.count,
  };
}
