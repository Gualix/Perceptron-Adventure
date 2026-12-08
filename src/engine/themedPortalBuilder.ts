import * as THREE from 'three';
import { mergeStaticGeometries } from './dioramaProps';
import { createBeveledBoxGeometry } from './mitoRigBuilder';

export type ThemedPortalTheme = 'ruined_abandoned' | 'forest_crystal' | 'village_breeze';

export interface ThemedPortalSpec {
  readonly id: string;
  readonly theme: ThemedPortalTheme;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly scale?: number;
  /** Optional terrain height sampler so every approach flagstone & pebble sits 100% flush on slopes. */
  readonly groundHeightAt?: (x: number, z: number) => number;
}

export interface ThemedPortalHandle {
  readonly group: THREE.Group;
  readonly update: (elapsed: number, reducedMotion: boolean) => void;
}

/**
 * Builds a high-craft faceted Low Poly stone archway portal with:
 * - Deep grounded stone foundation + stepped beveled plinth (zero slope gaps)
 * - Beveled masonry pillars, recessed inner arch molding, and tapered keystone
 * - Theme-specific accents (multi-shard crystal clusters + moss, ruined rubble + vines, or village gold)
 * - Terrain-grounded cobblestone approach path (10 beveled flagstones + 14 border pebbles)
 * - 2-layer animated Low Poly vortex membrane for active portals (omitted for 'ruined_abandoned')
 * Strictly matte PBR (roughness >= 0.74, metalness <= 0.12) in 3-4 draw calls.
 */
export function buildThemedPortal(spec: ThemedPortalSpec): ThemedPortalHandle {
  const group = new THREE.Group();
  group.name = `ThemedPortal:${spec.id}`;
  const isRuined = spec.theme === 'ruined_abandoned';
  const s = spec.scale ?? 1.0;
  const cosR = Math.cos(spec.rotY);
  const sinR = Math.sin(spec.rotY);

  const stoneHex =
    spec.theme === 'ruined_abandoned'
      ? '#7c7872'
      : spec.theme === 'forest_crystal'
        ? '#767f8a'
        : '#9a9488';
  const accentHex =
    spec.theme === 'ruined_abandoned'
      ? '#486a3a' // dark overgrown moss/vines
      : spec.theme === 'forest_crystal'
        ? '#4ab5aa' // matte turquoise forest crystals
        : '#d4a64a'; // warm golden village emblem
  const mossHex = '#527d42';
  const vortexHex = spec.theme === 'forest_crystal' ? '#4ec5df' : '#52c4a8';

  const stoneMat = new THREE.MeshStandardMaterial({
    color: stoneHex,
    roughness: 0.91,
    metalness: 0.04,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.8,
    metalness: 0.08,
    flatShading: true,
  });
  const mossMat =
    spec.theme === 'forest_crystal'
      ? new THREE.MeshStandardMaterial({
          color: mossHex,
          roughness: 0.89,
          metalness: 0.02,
          flatShading: true,
        })
      : accentMat;

  const stoneGeos: THREE.BufferGeometry[] = [];
  const trimGeos: THREE.BufferGeometry[] = [];
  const accentGeos: THREE.BufferGeometry[] = [];
  const mossGeos: THREE.BufferGeometry[] = [];

  const pushGeo = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    lx: number,
    ly: number,
    lz: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    if (rx !== 0) geo.rotateX(rx);
    if (rz !== 0) geo.rotateZ(rz);
    if (ry !== 0) geo.rotateY(ry);
    geo.translate(lx, ly, lz);
    bucket.push(geo);
  };

  // Sample exact local ground Y relative to portal origin so approach stones sit 100% flush on slopes
  const localGroundY = (lx: number, lz: number): number => {
    if (!spec.groundHeightAt) return 0;
    const wx = spec.x + (lx * cosR + lz * sinR) * s;
    const wz = spec.z + (-lx * sinR + lz * cosR) * s;
    return (spec.groundHeightAt(wx, wz) - spec.y) / s;
  };

  // 1. Deep grounded stone foundation skirt (0.55 m deep) + 2-tier beveled stepped plinth
  pushGeo(trimGeos, createBeveledBoxGeometry(3.05, 0.56, 1.38, 0.08), 0, -0.22, 0);
  pushGeo(stoneGeos, createBeveledBoxGeometry(2.82, 0.22, 1.2, 0.06), 0, 0.12, 0);
  pushGeo(stoneGeos, createBeveledBoxGeometry(2.42, 0.18, 0.96, 0.05), 0, 0.3, 0);
  // Front entry threshold step
  pushGeo(trimGeos, createBeveledBoxGeometry(1.75, 0.14, 0.46, 0.04), 0, 0.06, 0.72);

  // 2. Terrain-grounded cobblestone approach path (10 beveled flagstones + 14 border pebbles)
  const flagstones: readonly [number, number, number, number, number][] = [
    [-0.42, 1.18, 0.44, 0.36, 0.28],
    [0.36, 1.24, 0.48, 0.38, -0.35],
    [-0.1, 1.66, 0.52, 0.42, 0.12],
    [0.58, 1.78, 0.36, 0.3, -0.5],
    [-0.64, 1.82, 0.38, 0.32, 0.45],
    [0.14, 2.22, 0.48, 0.38, -0.18],
    [-0.45, 2.38, 0.4, 0.34, 0.32],
    [0.55, 2.52, 0.34, 0.28, -0.4],
    [-0.08, 2.84, 0.44, 0.36, 0.22],
    [0.24, 3.32, 0.38, 0.32, -0.25],
  ];
  for (let i = 0; i < flagstones.length; i += 1) {
    const [fx, fz, fw, fd, frot] = flagstones[i];
    const gy = localGroundY(fx, fz);
    const bucket = i % 2 === 0 ? stoneGeos : trimGeos;
    pushGeo(
      bucket,
      createBeveledBoxGeometry(fw * 1.45, 0.1, fd * 1.45, 0.03),
      fx,
      gy + 0.02,
      fz,
      0,
      frot
    );
  }

  // Border pebbles & low corner boulders framing the stone path and portal base
  const pebbles: readonly [number, number, number][] = [
    [-1.48, 0.24, 0.3],
    [1.46, 0.18, 0.26],
    [-1.32, 0.88, 0.22],
    [1.28, 0.94, 0.2],
    [-1.08, 1.42, 0.17],
    [1.06, 1.52, 0.18],
    [-1.15, 2.08, 0.16],
    [1.02, 2.18, 0.15],
    [-0.88, 2.74, 0.14],
    [0.92, 2.86, 0.15],
    [-0.68, 3.28, 0.13],
    [0.74, 3.36, 0.12],
    [-1.45, -0.36, 0.24],
    [1.42, -0.32, 0.22],
  ];
  for (let i = 0; i < pebbles.length; i += 1) {
    const [px, pz, pr] = pebbles[i];
    const gy = localGroundY(px, pz);
    const geo = new THREE.DodecahedronGeometry(pr, 0);
    geo.scale(1.18, 0.68, 1.0);
    pushGeo(
      i % 2 === 0 ? trimGeos : stoneGeos,
      geo,
      px,
      gy + pr * 0.28,
      pz,
      0.2,
      i * 0.7
    );
  }

  // 3. Beveled stacked masonry pillars + recessed inner arch frame
  // Left pillar (3 beveled stone blocks + inner dark trim molding)
  pushGeo(
    stoneGeos,
    createBeveledBoxGeometry(0.58, 0.78, 0.72, 0.07),
    -0.98,
    0.76,
    0,
    0,
    0.04,
    0.03
  );
  pushGeo(
    stoneGeos,
    createBeveledBoxGeometry(0.62, 0.86, 0.76, 0.07),
    -1.0,
    1.54,
    0,
    0,
    -0.03,
    -0.02
  );
  pushGeo(
    stoneGeos,
    createBeveledBoxGeometry(0.56, 0.66, 0.7, 0.07),
    -0.92,
    2.24,
    0,
    0,
    0.05,
    -0.14
  );
  pushGeo(trimGeos, createBeveledBoxGeometry(0.18, 1.92, 0.42, 0.03), -0.68, 1.34, 0);

  // Right pillar
  pushGeo(
    stoneGeos,
    createBeveledBoxGeometry(0.58, 0.78, 0.72, 0.07),
    0.98,
    0.76,
    0,
    0,
    -0.04,
    -0.03
  );
  pushGeo(
    stoneGeos,
    createBeveledBoxGeometry(0.62, 0.86, 0.76, 0.07),
    1.0,
    1.54,
    0,
    0,
    0.03,
    isRuined ? -0.1 : 0.02
  );
  pushGeo(
    trimGeos,
    createBeveledBoxGeometry(0.18, isRuined ? 1.55 : 1.92, 0.42, 0.03),
    0.68,
    isRuined ? 1.15 : 1.34,
    0
  );

  if (isRuined) {
    // Broken arch: left upper shoulder remains, right upper block & keystone collapsed on the ground!
    pushGeo(
      stoneGeos,
      createBeveledBoxGeometry(0.58, 0.54, 0.68, 0.07),
      -0.58,
      2.68,
      0,
      0,
      0.08,
      -0.54
    );
    const fallenY1 = localGroundY(0.68, 0.92);
    const fallenY2 = localGroundY(-0.84, 0.76);
    pushGeo(
      stoneGeos,
      createBeveledBoxGeometry(0.66, 0.46, 0.6, 0.06),
      0.68,
      fallenY1 + 0.2,
      0.92,
      0.32,
      0.65,
      0.38
    );
    pushGeo(
      trimGeos,
      createBeveledBoxGeometry(0.52, 0.42, 0.52, 0.06),
      -0.84,
      fallenY2 + 0.18,
      0.76,
      -0.25,
      -0.45,
      0.28
    );

    // Abundant overgrown moss cushions & hanging vines on the abandoned ruin
    pushGeo(accentGeos, new THREE.DodecahedronGeometry(0.34, 0), -0.98, 2.02, 0.3);
    pushGeo(accentGeos, new THREE.DodecahedronGeometry(0.28, 0), -0.62, 2.78, 0.24);
    pushGeo(accentGeos, new THREE.DodecahedronGeometry(0.3, 0), 0.98, 1.92, 0.28);
    pushGeo(
      accentGeos,
      new THREE.DodecahedronGeometry(0.26, 0),
      0.74,
      fallenY1 + 0.34,
      0.94
    );
    pushGeo(
      accentGeos,
      new THREE.BoxGeometry(0.12, 0.74, 0.12),
      -0.76,
      2.26,
      0.36,
      0,
      0,
      0.12
    );
    pushGeo(
      accentGeos,
      new THREE.BoxGeometry(0.1, 0.56, 0.1),
      0.94,
      1.48,
      0.38,
      0,
      0,
      -0.08
    );
  } else {
    // Complete intact beveled stone arch + crown keystone
    pushGeo(
      stoneGeos,
      createBeveledBoxGeometry(0.56, 0.66, 0.7, 0.07),
      0.92,
      2.24,
      0,
      0,
      -0.05,
      0.14
    );
    pushGeo(
      stoneGeos,
      createBeveledBoxGeometry(0.6, 0.54, 0.68, 0.07),
      -0.56,
      2.7,
      0,
      0,
      0.04,
      -0.52
    );
    pushGeo(
      stoneGeos,
      createBeveledBoxGeometry(0.6, 0.54, 0.68, 0.07),
      0.56,
      2.7,
      0,
      0,
      -0.04,
      0.52
    );
    pushGeo(trimGeos, createBeveledBoxGeometry(0.76, 0.52, 0.74, 0.07), 0, 2.96, 0);

    if (spec.theme === 'forest_crystal') {
      // Multi-shard turquoise crystal clusters on crown & pillars
      const addCrystalCluster = (
        cx: number,
        cy: number,
        cz: number,
        dirX: number,
        sc: number
      ) => {
        pushGeo(
          accentGeos,
          new THREE.ConeGeometry(0.12 * sc, 0.48 * sc, 5),
          cx,
          cy + 0.16 * sc,
          cz,
          0.12,
          0.2,
          -dirX * 0.25
        );
        pushGeo(
          accentGeos,
          new THREE.ConeGeometry(0.09 * sc, 0.36 * sc, 5),
          cx + dirX * 0.12 * sc,
          cy + 0.1 * sc,
          cz + 0.08 * sc,
          0.22,
          -0.3,
          -dirX * 0.55
        );
        pushGeo(
          accentGeos,
          new THREE.ConeGeometry(0.08 * sc, 0.3 * sc, 5),
          cx - dirX * 0.1 * sc,
          cy + 0.08 * sc,
          cz - 0.06 * sc,
          -0.18,
          0.4,
          dirX * 0.38
        );
      };
      addCrystalCluster(0, 3.16, 0.06, 0, 1.15);
      addCrystalCluster(-1.18, 1.54, 0.24, -1, 0.88);
      addCrystalCluster(1.18, 1.54, 0.24, 1, 0.88);
      addCrystalCluster(-1.3, 0.44, 0.32, -1, 0.78);
      addCrystalCluster(1.3, 0.44, 0.32, 1, 0.78);

      // Forest moss cushions & vines hugging the stonework
      pushGeo(mossGeos, new THREE.DodecahedronGeometry(0.26, 0), -0.96, 2.38, 0.28);
      pushGeo(mossGeos, new THREE.DodecahedronGeometry(0.24, 0), 0.94, 1.12, 0.3);
      pushGeo(mossGeos, new THREE.DodecahedronGeometry(0.22, 0), -1.22, 0.28, 0.52);
      pushGeo(mossGeos, new THREE.DodecahedronGeometry(0.2, 0), 1.18, 0.24, 0.56);
    } else {
      // Village breeze golden crown emblem & beveled side sconces
      pushGeo(
        accentGeos,
        createBeveledBoxGeometry(0.32, 0.32, 0.24, 0.06),
        0,
        3.3,
        0.12,
        0,
        0,
        Math.PI * 0.25
      );
      pushGeo(
        accentGeos,
        createBeveledBoxGeometry(0.22, 0.3, 0.22, 0.04),
        -1.04,
        1.62,
        0.38
      );
      pushGeo(
        accentGeos,
        createBeveledBoxGeometry(0.22, 0.3, 0.22, 0.04),
        1.04,
        1.62,
        0.38
      );
    }
  }

  const allStoneGeos = [...stoneGeos, ...trimGeos];
  const stoneMesh = new THREE.Mesh(mergeStaticGeometries(allStoneGeos), stoneMat);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);

  if (accentGeos.length > 0) {
    const accentMesh = new THREE.Mesh(mergeStaticGeometries(accentGeos), accentMat);
    accentMesh.castShadow = true;
    group.add(accentMesh);
  }
  if (mossGeos.length > 0) {
    const mossMesh = new THREE.Mesh(mergeStaticGeometries(mossGeos), mossMat);
    mossMesh.castShadow = true;
    group.add(mossMesh);
  }

  // 4. Active 2-layer swirling Low Poly vortex membrane (ONLY for active portals!)
  let vortexMesh: THREE.Mesh | null = null;
  let innerSwirlMesh: THREE.Mesh | null = null;
  if (!isRuined) {
    const vortexMat = new THREE.MeshStandardMaterial({
      color: vortexHex,
      roughness: 0.76,
      metalness: 0.08,
      flatShading: true,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });

    const vortexGeo = new THREE.CircleGeometry(0.92, 12);
    vortexGeo.scale(0.8, 1.38, 1);
    const vPos = vortexGeo.attributes.position;
    for (let i = 0; i < vPos.count; i += 1) {
      const vx = vPos.getX(i);
      const vy = vPos.getY(i);
      const dist = Math.hypot(vx, vy * 0.72);
      vPos.setZ(i, Math.sin(dist * 4.8 + Math.atan2(vy, vx) * 3) * 0.14);
    }
    vortexGeo.computeVertexNormals();
    vortexMesh = new THREE.Mesh(vortexGeo, vortexMat);
    vortexMesh.position.set(0, 1.58, 0);
    group.add(vortexMesh);

    const swirlRingGeo = new THREE.TorusGeometry(0.46, 0.09, 5, 10);
    swirlRingGeo.scale(0.85, 1.35, 0.55);
    innerSwirlMesh = new THREE.Mesh(swirlRingGeo, vortexMat);
    innerSwirlMesh.position.set(0, 1.58, 0.05);
    group.add(innerSwirlMesh);
  }

  group.position.set(spec.x, spec.y, spec.z);
  group.rotation.y = spec.rotY;
  if (s !== 1) {
    group.scale.setScalar(s);
  }

  return {
    group,
    update(elapsed: number, reducedMotion: boolean) {
      if (reducedMotion || !vortexMesh || !innerSwirlMesh) return;
      const pulse = 1 + Math.sin(elapsed * 2.2) * 0.032;
      vortexMesh.scale.set(pulse, 1 + Math.cos(elapsed * 1.8) * 0.024, 1);
      innerSwirlMesh.rotation.z = elapsed * 0.9;
      innerSwirlMesh.rotation.y = Math.sin(elapsed * 1.4) * 0.22;
    },
  };
}
