import * as THREE from 'three';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import {
  buildCozyBroadleafCanopyGeometry,
  buildCozyBroadleafTrunkGeometry,
  buildCozyPineCanopyGeometry,
} from './cozyNatureCatalog';
import { applyCozyPainterlySurface } from './cozySurfaceMaterials';
import { type DioramaPaletteTheme } from './dioramaProps';

export type AldeaTreeSpecies =
  'oak' | 'cypress' | 'blossom_gold' | 'blossom_pink' | 'blossom_cream' | 'fruit';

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
  readonly goldBlossomCanopies: THREE.InstancedMesh;
  readonly creamBlossomCanopies: THREE.InstancedMesh;
  readonly fruitTrunks: THREE.InstancedMesh;
  readonly fruitCanopies: THREE.InstancedMesh;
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
 * Curated Aldea Brisa 6-species Cozy forest & village orchard distribution matching the Cozy reference sheets:
 * - Árbol frondoso (`oak`): lush layered broadleaf oaks framing Bosque NW and riverbanks
 * - Pino (`cypress`): 5-tier drooping scalloped alpine pines on Bosque NW & Capilla ridge
 * - Árbol otoñal (`blossom_gold`), Árbol florido sakura (`blossom_pink`) & Árbol florido crema (`blossom_cream`)
 * - Árbol frutal (`fruit`): orchard apple trees with sculpted red apples near gardens & village patios
 * Zero tropical coconut palms; all coordinates are verified clear of paths, riverbanks, buildings, and colliders.
 */
export const ALDEA_TREE_PLACEMENTS: readonly AldeaTreePlacement[] = [
  // 1. Árbol frondoso (Broadleaf Mountain Oaks)
  { x: -18.2, z: -13.8, scale: 1.32, species: 'oak', tintSlot: 0 },
  { x: -13.0, z: -17.6, scale: 1.28, species: 'oak', tintSlot: 2 },
  { x: -16.8, z: -10.6, scale: 1.36, species: 'oak', tintSlot: 0 },
  { x: -18.8, z: -5.4, scale: 1.16, species: 'oak', tintSlot: 1 },
  { x: -17.2, z: 1.6, scale: 1.08, species: 'oak', tintSlot: 0 },
  { x: -18.4, z: 8.2, scale: 1.12, species: 'oak', tintSlot: 1 },
  { x: 18.8, z: 5.4, scale: 1.12, species: 'oak', tintSlot: 2 },
  { x: 16.2, z: 9.6, scale: 1.04, species: 'oak', tintSlot: 0 },
  { x: 11.8, z: 15.6, scale: 1.0, species: 'oak', tintSlot: 1 },
  { x: -15.2, z: 6.2, scale: 1.02, species: 'oak', tintSlot: 2 },

  // 2. Pino (5-tier scalloped drooping Alpine Pines)
  { x: -16.4, z: -16.8, scale: 1.28, species: 'cypress', tintSlot: 0 },
  { x: -19.6, z: -9.8, scale: 1.22, species: 'cypress', tintSlot: 1 },
  { x: -13.6, z: -13.2, scale: 1.18, species: 'cypress', tintSlot: 2 },
  { x: -10.6, z: -15.4, scale: 1.24, species: 'cypress', tintSlot: 0 },
  { x: 1.2, z: -15.2, scale: 1.22, species: 'cypress', tintSlot: 1 },
  { x: 11.4, z: -15.8, scale: 1.26, species: 'cypress', tintSlot: 0 },
  { x: 17.4, z: -11.4, scale: 1.18, species: 'cypress', tintSlot: 2 },
  { x: -15.4, z: 12.2, scale: 1.06, species: 'cypress', tintSlot: 1 },

  // 3 & 4. Árbol otoñal (golden-amber) & Árbol florido (sakura pink)
  { x: -7.6, z: -14.6, scale: 1.2, species: 'blossom_gold', tintSlot: 0 },
  { x: -2.4, z: -12.6, scale: 1.14, species: 'blossom_gold', tintSlot: 1 },
  { x: 18.4, z: -7.8, scale: 1.16, species: 'blossom_gold', tintSlot: 2 },
  { x: 9.4, z: -14.8, scale: 1.12, species: 'blossom_pink', tintSlot: 0 },
  { x: -5.8, z: 7.6, scale: 0.98, species: 'blossom_pink', tintSlot: 1 },
  { x: 11.2, z: 3.8, scale: 1.04, species: 'blossom_pink', tintSlot: 2 },
  { x: -15.6, z: -1.4, scale: 1.06, species: 'blossom_pink', tintSlot: 0 },

  // 5. Árbol florido crema (Creamy-white village & chapel blossom trees)
  { x: 9.2, z: -9.2, scale: 1.04, species: 'blossom_cream', tintSlot: 0 },
  { x: 17.8, z: -1.6, scale: 1.1, species: 'blossom_cream', tintSlot: 1 },
  { x: 9.8, z: 11.4, scale: 1.02, species: 'blossom_cream', tintSlot: 2 },
  { x: -3.8, z: -11.4, scale: 1.0, species: 'blossom_cream', tintSlot: 0 },
  { x: 15.2, z: -6.2, scale: 1.04, species: 'blossom_cream', tintSlot: 1 },

  // 6. Árbol frutal (Orchard Apple Trees with sculpted red apples)
  { x: 5.8, z: 6.2, scale: 1.04, species: 'fruit', tintSlot: 0 },
  { x: 11.4, z: 7.4, scale: 1.08, species: 'fruit', tintSlot: 1 },
  { x: -8.8, z: 2.4, scale: 0.98, species: 'fruit', tintSlot: 2 },
  { x: 12.8, z: -3.2, scale: 1.06, species: 'fruit', tintSlot: 0 },
];

/**
 * Luminous tint multipliers applied atop vertex-colored reference-sheet canopies.
 * Keeping adventure tints near white preserves each species' baked sunlit-to-shadow
 * palette without darkening or muddying cross-channel multiplication.
 */
function resolveSpeciesTints(theme: DioramaPaletteTheme): {
  oak: readonly [string, string, string];
  cypress: readonly [string, string, string];
  blossomGold: readonly [string, string, string];
  blossomPink: readonly [string, string, string];
  blossomCream: readonly [string, string, string];
  fruitTint: readonly [string, string, string];
  trunkTint: string;
} {
  const sandCol = new THREE.Color(theme.sandPath);
  const skyBotCol = new THREE.Color(theme.skyBottom);
  const isFrost = sandCol.b > sandCol.r;
  const isDusk = !isFrost && skyBotCol.r > skyBotCol.b + 0.08;

  if (isFrost) {
    return {
      oak: ['#d2ecf5', '#c8e4f0', '#dcf2fa'],
      cypress: ['#cdeeff', '#d8f3ff', '#c2e7ff'],
      blossomGold: ['#f2ecd4', '#eae3c6', '#f7f1dd'],
      blossomPink: ['#f2e4f0', '#e8d8e8', '#faeef8'],
      blossomCream: ['#eef6ff', '#e4f0fb', '#f5faff'],
      fruitTint: ['#d6ecf2', '#cde4ec', '#e2f2f7'],
      trunkTint: '#d6d4d8',
    };
  }
  if (isDusk) {
    return {
      oak: ['#ffebd0', '#f7e0c2', '#fff2dc'],
      cypress: ['#f0e4ce', '#e6d8c0', '#f5ebd8'],
      blossomGold: ['#ffe8c4', '#f7dcaf', '#fff0d2'],
      blossomPink: ['#ffdce6', '#f5cedb', '#ffe6ee'],
      blossomCream: ['#ffedd6', '#f8e2c6', '#fff4e4'],
      fruitTint: ['#ffe8ce', '#f7dec2', '#fff0db'],
      trunkTint: '#edd3be',
    };
  }
  return {
    oak: ['#ffffff', '#f5ffe9', '#eff7e2'],
    cypress: ['#f2f8de', '#edf5d8', '#e6f0d2'],
    blossomGold: ['#ffffff', '#fff7e4', '#fffdf0'],
    blossomPink: ['#ffffff', '#fff2f7', '#ffeaf3'],
    blossomCream: ['#ffffff', '#fffaf0', '#fdf6e7'],
    fruitTint: ['#ffffff', '#f6faec', '#fff9ee'],
    trunkTint: '#ffffff',
  };
}

/**
 * Builds all 6 sculpted Cozy tree species for Aldea Brisa in 7 strictly matte InstancedMeshes (7 DC):
 * - 1 shared flared-root grooved trunk mesh (`AldeaTreeTrunks`)
 * - 6 species canopies with pure baked vertex-color palettes (`oak`, `cypress`, `blossom_gold`,
 *   `blossom_pink`, `blossom_cream`, and `fruit` with sculpted red apples).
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
  const goldSpecs = ALDEA_TREE_PLACEMENTS.filter((t) => t.species === 'blossom_gold');
  const pinkSpecs = ALDEA_TREE_PLACEMENTS.filter((t) => t.species === 'blossom_pink');
  const creamSpecs = ALDEA_TREE_PLACEMENTS.filter((t) => t.species === 'blossom_cream');
  const fruitSpecs = ALDEA_TREE_PLACEMENTS.filter((t) => t.species === 'fruit');

  const initialTints = resolveSpeciesTints(initialTheme);

  const sharedBarkMat = new THREE.MeshStandardMaterial({
    color: initialTints.trunkTint,
    vertexColors: true,
    roughness: 0.91,
    metalness: 0.02,
    flatShading: true,
  });

  const makeCanopyMat = () =>
    applyCozyPainterlySurface(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.86,
        metalness: 0.02,
        flatShading: true,
      }),
      'cozy_foliage',
      { detailStrength: 0.85 }
    );

  const sharedTrunks = new THREE.InstancedMesh(
    buildCozyBroadleafTrunkGeometry(701),
    sharedBarkMat,
    ALDEA_TREE_PLACEMENTS.length
  );
  sharedTrunks.name = 'AldeaTreeTrunks';

  const oakCanopies = new THREE.InstancedMesh(
    buildCozyBroadleafCanopyGeometry('frondoso', 801),
    makeCanopyMat(),
    oakSpecs.length
  );
  oakCanopies.name = 'AldeaOakCanopies';

  const cypressCanopies = new THREE.InstancedMesh(
    buildCozyPineCanopyGeometry(),
    makeCanopyMat(),
    cypressSpecs.length
  );
  cypressCanopies.name = 'AldeaCypressCanopies';

  const goldBlossomCanopies = new THREE.InstancedMesh(
    buildCozyBroadleafCanopyGeometry('otonal', 821),
    makeCanopyMat(),
    goldSpecs.length
  );
  goldBlossomCanopies.name = 'AldeaGoldBlossomCanopies';

  const blossomCanopies = new THREE.InstancedMesh(
    buildCozyBroadleafCanopyGeometry('florido', 833),
    makeCanopyMat(),
    pinkSpecs.length
  );
  blossomCanopies.name = 'AldeaBlossomCanopies';

  const creamBlossomCanopies = new THREE.InstancedMesh(
    buildCozyBroadleafCanopyGeometry('florido_crema', 849),
    makeCanopyMat(),
    creamSpecs.length
  );
  creamBlossomCanopies.name = 'AldeaCreamBlossomCanopies';

  const fruitCanopies = new THREE.InstancedMesh(
    buildCozyBroadleafCanopyGeometry('frutal', 867),
    makeCanopyMat(),
    fruitSpecs.length
  );
  fruitCanopies.name = 'AldeaFruitCanopies';

  const allMeshes = [
    sharedTrunks,
    oakCanopies,
    cypressCanopies,
    goldBlossomCanopies,
    blossomCanopies,
    creamBlossomCanopies,
    fruitCanopies,
  ];
  for (const mesh of allMeshes) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const rand = seededRand(202612);
  const dummy = new THREE.Object3D();

  const oakTrunkMats: THREE.Matrix4[] = [];
  const cypressTrunkMats: THREE.Matrix4[] = [];
  const goldTrunkMats: THREE.Matrix4[] = [];
  const pinkTrunkMats: THREE.Matrix4[] = [];
  const creamTrunkMats: THREE.Matrix4[] = [];
  const fruitTrunkMats: THREE.Matrix4[] = [];

  // 1. Broadleaf Oaks (Árbol frondoso)
  for (let i = 0; i < oakSpecs.length; i += 1) {
    const t = oakSpecs[i];
    const gy = groundHeightAt(t.x, t.z) - 0.05;
    const ry = rand() * Math.PI * 2;
    const tiltX = (rand() - 0.5) * 0.05;
    const tiltZ = (rand() - 0.5) * 0.05;
    dummy.position.set(t.x, gy, t.z);
    dummy.rotation.set(tiltX, ry, tiltZ);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    oakTrunkMats.push(dummy.matrix.clone());

    dummy.position.set(t.x, gy + 2.48 * t.scale, t.z);
    dummy.rotation.set(tiltX * 0.6, ry, tiltZ * 0.6);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    oakCanopies.setMatrixAt(i, dummy.matrix);
  }

  // 2. 5-Tier Scalloped Alpine Pines (Pino)
  for (let i = 0; i < cypressSpecs.length; i += 1) {
    const t = cypressSpecs[i];
    const gy = groundHeightAt(t.x, t.z) - 0.05;
    const ry = rand() * Math.PI * 2;
    const hScale = t.scale * (0.96 + rand() * 0.14);
    dummy.position.set(t.x, gy, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale * 0.78, hScale * 0.72, t.scale * 0.78);
    dummy.updateMatrix();
    cypressTrunkMats.push(dummy.matrix.clone());

    dummy.position.set(t.x, gy + 0.88 * hScale, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, hScale, t.scale);
    dummy.updateMatrix();
    cypressCanopies.setMatrixAt(i, dummy.matrix);
  }

  // 3. Golden Autumn Trees (Árbol otoñal)
  for (let i = 0; i < goldSpecs.length; i += 1) {
    const t = goldSpecs[i];
    const gy = groundHeightAt(t.x, t.z) - 0.05;
    const ry = rand() * Math.PI * 2;
    dummy.position.set(t.x, gy, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    goldTrunkMats.push(dummy.matrix.clone());

    dummy.position.set(t.x, gy + 2.44 * t.scale, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    goldBlossomCanopies.setMatrixAt(i, dummy.matrix);
  }

  // 4. Sakura Pink Blossom Trees (Árbol florido)
  for (let i = 0; i < pinkSpecs.length; i += 1) {
    const t = pinkSpecs[i];
    const gy = groundHeightAt(t.x, t.z) - 0.05;
    const ry = rand() * Math.PI * 2;
    dummy.position.set(t.x, gy, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    pinkTrunkMats.push(dummy.matrix.clone());

    dummy.position.set(t.x, gy + 2.44 * t.scale, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    blossomCanopies.setMatrixAt(i, dummy.matrix);
  }

  // 5. Creamy-White Blossom Trees (Árbol florido crema)
  for (let i = 0; i < creamSpecs.length; i += 1) {
    const t = creamSpecs[i];
    const gy = groundHeightAt(t.x, t.z) - 0.05;
    const ry = rand() * Math.PI * 2;
    dummy.position.set(t.x, gy, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    creamTrunkMats.push(dummy.matrix.clone());

    dummy.position.set(t.x, gy + 2.44 * t.scale, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    creamBlossomCanopies.setMatrixAt(i, dummy.matrix);
  }

  // 6. Orchard Apple Fruit Trees (Árbol frutal)
  for (let i = 0; i < fruitSpecs.length; i += 1) {
    const t = fruitSpecs[i];
    const gy = groundHeightAt(t.x, t.z) - 0.05;
    const ry = rand() * Math.PI * 2;
    dummy.position.set(t.x, gy, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    fruitTrunkMats.push(dummy.matrix.clone());

    dummy.position.set(t.x, gy + 2.46 * t.scale, t.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    fruitCanopies.setMatrixAt(i, dummy.matrix);
  }

  for (const mesh of [
    oakCanopies,
    cypressCanopies,
    goldBlossomCanopies,
    blossomCanopies,
    creamBlossomCanopies,
    fruitCanopies,
  ]) {
    mesh.instanceMatrix.needsUpdate = true;
  }

  const colorTmp = new THREE.Color();
  const applyPalette = (theme: DioramaPaletteTheme) => {
    const tints = resolveSpeciesTints(theme);
    sharedBarkMat.color.set(tints.trunkTint);

    for (let i = 0; i < oakSpecs.length; i += 1) {
      colorTmp.set(tints.oak[oakSpecs[i].tintSlot]);
      oakCanopies.setColorAt(i, colorTmp);
    }
    for (let i = 0; i < cypressSpecs.length; i += 1) {
      colorTmp.set(tints.cypress[cypressSpecs[i].tintSlot]);
      cypressCanopies.setColorAt(i, colorTmp);
    }
    for (let i = 0; i < goldSpecs.length; i += 1) {
      colorTmp.set(tints.blossomGold[goldSpecs[i].tintSlot]);
      goldBlossomCanopies.setColorAt(i, colorTmp);
    }
    for (let i = 0; i < pinkSpecs.length; i += 1) {
      colorTmp.set(tints.blossomPink[pinkSpecs[i].tintSlot]);
      blossomCanopies.setColorAt(i, colorTmp);
    }
    for (let i = 0; i < creamSpecs.length; i += 1) {
      colorTmp.set(tints.blossomCream[creamSpecs[i].tintSlot]);
      creamBlossomCanopies.setColorAt(i, colorTmp);
    }
    for (let i = 0; i < fruitSpecs.length; i += 1) {
      colorTmp.set(tints.fruitTint[fruitSpecs[i].tintSlot]);
      fruitCanopies.setColorAt(i, colorTmp);
    }

    if (oakCanopies.instanceColor) oakCanopies.instanceColor.needsUpdate = true;
    if (cypressCanopies.instanceColor) cypressCanopies.instanceColor.needsUpdate = true;
    if (goldBlossomCanopies.instanceColor)
      goldBlossomCanopies.instanceColor.needsUpdate = true;
    if (blossomCanopies.instanceColor) blossomCanopies.instanceColor.needsUpdate = true;
    if (creamBlossomCanopies.instanceColor)
      creamBlossomCanopies.instanceColor.needsUpdate = true;
    if (fruitCanopies.instanceColor) fruitCanopies.instanceColor.needsUpdate = true;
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
    const goldCount = Math.max(
      2,
      Math.min(goldSpecs.length, Math.round(goldSpecs.length * ratio))
    );
    const pinkCount = Math.max(
      2,
      Math.min(pinkSpecs.length, Math.round(pinkSpecs.length * ratio))
    );
    const creamCount = Math.max(
      2,
      Math.min(creamSpecs.length, Math.round(creamSpecs.length * ratio))
    );
    const fruitCount = Math.max(
      2,
      Math.min(fruitSpecs.length, Math.round(fruitSpecs.length * ratio))
    );

    oakCanopies.count = oakCount;
    cypressCanopies.count = cypressCount;
    goldBlossomCanopies.count = goldCount;
    blossomCanopies.count = pinkCount;
    creamBlossomCanopies.count = creamCount;
    fruitCanopies.count = fruitCount;

    // Synchronize shared trunk matrix buffer 1:1 with every active canopy instance
    let cursor = 0;
    for (let i = 0; i < oakCount; i += 1) {
      sharedTrunks.setMatrixAt(cursor, oakTrunkMats[i]);
      cursor += 1;
    }
    for (let i = 0; i < cypressCount; i += 1) {
      sharedTrunks.setMatrixAt(cursor, cypressTrunkMats[i]);
      cursor += 1;
    }
    for (let i = 0; i < goldCount; i += 1) {
      sharedTrunks.setMatrixAt(cursor, goldTrunkMats[i]);
      cursor += 1;
    }
    for (let i = 0; i < pinkCount; i += 1) {
      sharedTrunks.setMatrixAt(cursor, pinkTrunkMats[i]);
      cursor += 1;
    }
    for (let i = 0; i < creamCount; i += 1) {
      sharedTrunks.setMatrixAt(cursor, creamTrunkMats[i]);
      cursor += 1;
    }
    for (let i = 0; i < fruitCount; i += 1) {
      sharedTrunks.setMatrixAt(cursor, fruitTrunkMats[i]);
      cursor += 1;
    }
    sharedTrunks.count = cursor;
    sharedTrunks.instanceMatrix.needsUpdate = true;

    for (const mesh of allMeshes) {
      mesh.computeBoundingSphere();
    }
  };

  applyPalette(initialTheme);
  applyQuality(initialQuality);

  return {
    group,
    oakTrunks: sharedTrunks,
    oakCanopies,
    cypressTrunks: sharedTrunks,
    cypressCanopies,
    blossomTrunks: sharedTrunks,
    blossomCanopies,
    goldBlossomCanopies,
    creamBlossomCanopies,
    fruitTrunks: sharedTrunks,
    fruitCanopies,
    applyPalette,
    applyQuality,
    getTotalInstanceCount: () =>
      sharedTrunks.count +
      oakCanopies.count +
      cypressCanopies.count +
      goldBlossomCanopies.count +
      blossomCanopies.count +
      creamBlossomCanopies.count +
      fruitCanopies.count,
  };
}
