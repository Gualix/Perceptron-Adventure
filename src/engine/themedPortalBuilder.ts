import * as THREE from 'three';
import { mergeStaticGeometries } from './dioramaProps';

export type ThemedPortalTheme = 'ruined_abandoned' | 'forest_crystal' | 'village_breeze';

export interface ThemedPortalSpec {
  readonly id: string;
  readonly theme: ThemedPortalTheme;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly scale?: number;
}

export interface ThemedPortalHandle {
  readonly group: THREE.Group;
  readonly update: (elapsed: number, reducedMotion: boolean) => void;
}

/**
 * Builds a faceted Low Poly stone archway portal inspired by the reference artwork:
 * - Stepped stone plinth + scattered polygonal flagstones in front
 * - Thick faceted stone blocks forming pillars & rounded arch (or broken/collapsed for 'ruined_abandoned')
 * - Theme-specific accents (moss & fallen rubble, forest moss & turquoise crystals, or warm village timber/gold)
 * - Sculpted wavy vortex membrane for active portals (animated in update()), omitted for 'ruined_abandoned'
 * Strictly matte PBR (roughness >= 0.74, metalness <= 0.12) in just 2-3 draw calls.
 */
export function buildThemedPortal(spec: ThemedPortalSpec): ThemedPortalHandle {
  const group = new THREE.Group();
  group.name = `ThemedPortal:${spec.id}`;
  const isRuined = spec.theme === 'ruined_abandoned';

  const stoneHex =
    spec.theme === 'ruined_abandoned'
      ? '#7c7872'
      : spec.theme === 'forest_crystal'
        ? '#78808a'
        : '#9a9488';
  const accentHex =
    spec.theme === 'ruined_abandoned'
      ? '#486a3a' // dark overgrown moss/vines
      : spec.theme === 'forest_crystal'
        ? '#4ab5aa' // glowing matte turquoise forest crystals
        : '#d4a64a'; // warm golden village emblem
  const vortexHex = spec.theme === 'forest_crystal' ? '#4ec5df' : '#52c4a8';

  const stoneMat = new THREE.MeshStandardMaterial({
    color: stoneHex,
    roughness: 0.91,
    metalness: 0.04,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.82,
    metalness: 0.08,
    flatShading: true,
  });

  const stoneGeos: THREE.BufferGeometry[] = [];
  const accentGeos: THREE.BufferGeometry[] = [];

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

  // 1. Stepped stone base plinth
  pushGeo(stoneGeos, new THREE.BoxGeometry(2.75, 0.22, 1.15), 0, 0.11, 0);
  pushGeo(stoneGeos, new THREE.BoxGeometry(2.35, 0.18, 0.92), 0, 0.28, 0);

  // Scattered polygonal flagstones & small rocks leading up to the portal
  const flagstones: readonly [number, number, number, number][] = [
    [-0.55, 0.95, 0.42, 0.3],
    [0.48, 1.25, 0.48, -0.4],
    [-0.18, 1.75, 0.36, 0.6],
    [0.85, 0.72, 0.34, 0.2],
  ];
  for (const [fx, fz, fr, frot] of flagstones) {
    pushGeo(
      stoneGeos,
      new THREE.CylinderGeometry(fr, fr * 1.08, 0.07, 6),
      fx,
      0.035,
      fz,
      0,
      frot
    );
  }
  // Corner rubble stones flanking the base
  pushGeo(
    stoneGeos,
    new THREE.DodecahedronGeometry(0.28, 0),
    -1.42,
    0.16,
    0.22,
    0.2,
    0.4
  );
  pushGeo(
    stoneGeos,
    new THREE.DodecahedronGeometry(0.22, 0),
    1.38,
    0.14,
    -0.18,
    0.3,
    -0.5
  );

  // 2. Faceted stacked stone blocks forming the left/right pillars & arch
  // Left pillar (3 stacked chunky faceted blocks)
  pushGeo(
    stoneGeos,
    new THREE.BoxGeometry(0.54, 0.76, 0.68),
    -0.96,
    0.74,
    0,
    0,
    0.05,
    0.04
  );
  pushGeo(
    stoneGeos,
    new THREE.BoxGeometry(0.58, 0.84, 0.72),
    -0.98,
    1.52,
    0,
    0,
    -0.04,
    -0.02
  );
  pushGeo(
    stoneGeos,
    new THREE.BoxGeometry(0.52, 0.64, 0.66),
    -0.9,
    2.22,
    0,
    0,
    0.06,
    -0.14
  );

  // Right pillar (slightly shorter/tilted if ruined)
  pushGeo(
    stoneGeos,
    new THREE.BoxGeometry(0.54, 0.76, 0.68),
    0.96,
    0.74,
    0,
    0,
    -0.05,
    -0.04
  );
  pushGeo(
    stoneGeos,
    new THREE.BoxGeometry(0.58, 0.84, 0.72),
    0.98,
    1.52,
    0,
    0,
    0.04,
    isRuined ? -0.1 : 0.02
  );

  if (isRuined) {
    // Broken arch: left upper shoulder remains, right upper block & keystone collapsed on the ground!
    pushGeo(
      stoneGeos,
      new THREE.BoxGeometry(0.56, 0.52, 0.64),
      -0.58,
      2.66,
      0,
      0,
      0.08,
      -0.55
    );
    // Fallen keystone & arch stones resting on the ground in front
    pushGeo(
      stoneGeos,
      new THREE.BoxGeometry(0.62, 0.44, 0.58),
      0.65,
      0.22,
      0.82,
      0.35,
      0.65,
      0.42
    );
    pushGeo(
      stoneGeos,
      new THREE.BoxGeometry(0.5, 0.42, 0.52),
      -0.82,
      0.2,
      0.68,
      -0.25,
      -0.45,
      0.28
    );

    // Overgrown moss & hanging vines on the abandoned stones
    pushGeo(accentGeos, new THREE.DodecahedronGeometry(0.32, 0), -0.96, 1.98, 0.28);
    pushGeo(accentGeos, new THREE.DodecahedronGeometry(0.26, 0), -0.62, 2.74, 0.22);
    pushGeo(accentGeos, new THREE.DodecahedronGeometry(0.28, 0), 0.96, 1.88, 0.26);
    pushGeo(accentGeos, new THREE.DodecahedronGeometry(0.24, 0), 0.72, 0.36, 0.84);
    pushGeo(
      accentGeos,
      new THREE.BoxGeometry(0.12, 0.68, 0.12),
      -0.78,
      2.24,
      0.34,
      0,
      0,
      0.12
    );
    pushGeo(
      accentGeos,
      new THREE.BoxGeometry(0.1, 0.52, 0.1),
      0.92,
      1.48,
      0.36,
      0,
      0,
      -0.08
    );
  } else {
    // Complete intact Low Poly stone arch
    pushGeo(
      stoneGeos,
      new THREE.BoxGeometry(0.52, 0.64, 0.66),
      0.9,
      2.22,
      0,
      0,
      -0.06,
      0.14
    );
    pushGeo(
      stoneGeos,
      new THREE.BoxGeometry(0.56, 0.52, 0.64),
      -0.56,
      2.68,
      0,
      0,
      0.05,
      -0.52
    );
    pushGeo(
      stoneGeos,
      new THREE.BoxGeometry(0.56, 0.52, 0.64),
      0.56,
      2.68,
      0,
      0,
      -0.05,
      0.52
    );
    // Crown keystone
    pushGeo(stoneGeos, new THREE.BoxGeometry(0.72, 0.48, 0.7), 0, 2.94, 0);

    if (spec.theme === 'forest_crystal') {
      // Embedded turquoise forest crystals on pillars & crown
      pushGeo(accentGeos, new THREE.OctahedronGeometry(0.24, 0), 0, 3.3, 0.08, 0, 0.3, 0);
      pushGeo(
        accentGeos,
        new THREE.OctahedronGeometry(0.18, 0),
        -1.16,
        1.56,
        0.28,
        0.2,
        0.4,
        0.35
      );
      pushGeo(
        accentGeos,
        new THREE.OctahedronGeometry(0.18, 0),
        1.16,
        1.56,
        0.28,
        0.2,
        -0.4,
        -0.35
      );
      pushGeo(
        accentGeos,
        new THREE.OctahedronGeometry(0.15, 0),
        -1.24,
        0.52,
        0.36,
        0.1,
        0.2,
        0.2
      );
      pushGeo(
        accentGeos,
        new THREE.OctahedronGeometry(0.15, 0),
        1.24,
        0.52,
        0.36,
        0.1,
        -0.2,
        -0.2
      );
    } else {
      // Village breeze golden emblem on keystone & side sconces
      pushGeo(accentGeos, new THREE.OctahedronGeometry(0.22, 0), 0, 3.26, 0.14);
      pushGeo(accentGeos, new THREE.BoxGeometry(0.22, 0.28, 0.22), -1.04, 1.62, 0.36);
      pushGeo(accentGeos, new THREE.BoxGeometry(0.22, 0.28, 0.22), 1.04, 1.62, 0.36);
    }
  }

  const stoneMesh = new THREE.Mesh(mergeStaticGeometries(stoneGeos), stoneMat);
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);

  if (accentGeos.length > 0) {
    const accentMesh = new THREE.Mesh(mergeStaticGeometries(accentGeos), accentMat);
    accentMesh.castShadow = true;
    group.add(accentMesh);
  }

  // 3. Active swirling Low Poly vortex membrane (ONLY for active portals!)
  let vortexMesh: THREE.Mesh | null = null;
  let innerSwirlMesh: THREE.Mesh | null = null;
  if (!isRuined) {
    const vortexMat = new THREE.MeshStandardMaterial({
      color: vortexHex,
      roughness: 0.76,
      metalness: 0.08,
      flatShading: true,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    });

    // Sculpted wavy oval membrane filling the arch opening
    const vortexGeo = new THREE.CircleGeometry(0.95, 10);
    vortexGeo.scale(0.84, 1.38, 1);
    const vPos = vortexGeo.attributes.position;
    for (let i = 0; i < vPos.count; i += 1) {
      const vx = vPos.getX(i);
      const vy = vPos.getY(i);
      const dist = Math.hypot(vx, vy * 0.75);
      vPos.setZ(i, Math.sin(dist * 4.5 + Math.atan2(vy, vx) * 2) * 0.14);
    }
    vortexGeo.computeVertexNormals();
    vortexMesh = new THREE.Mesh(vortexGeo, vortexMat);
    vortexMesh.position.set(0, 1.56, 0);
    group.add(vortexMesh);

    // Inner faceted core swirl that rotates smoothly
    const swirlGeo = new THREE.OctahedronGeometry(0.42, 0);
    swirlGeo.scale(0.85, 1.35, 0.28);
    innerSwirlMesh = new THREE.Mesh(swirlGeo, vortexMat);
    innerSwirlMesh.position.set(0, 1.56, 0.04);
    group.add(innerSwirlMesh);
  }

  group.position.set(spec.x, spec.y, spec.z);
  group.rotation.y = spec.rotY;
  if (spec.scale && spec.scale !== 1) {
    group.scale.setScalar(spec.scale);
  }

  return {
    group,
    update(elapsed: number, reducedMotion: boolean) {
      if (reducedMotion || !vortexMesh || !innerSwirlMesh) return;
      const pulse = 1 + Math.sin(elapsed * 2.2) * 0.035;
      vortexMesh.scale.set(pulse, 1 + Math.cos(elapsed * 1.8) * 0.025, 1);
      innerSwirlMesh.rotation.z = elapsed * 0.85;
      innerSwirlMesh.rotation.y = Math.sin(elapsed * 1.3) * 0.25;
    },
  };
}
