import * as THREE from 'three';
import { batchGroupMeshesByMaterial } from './dioramaProps';

export interface StudioShadowConfigOptions {
  readonly isSoftwareWebGL: boolean;
  readonly isPortrait?: boolean;
}

/**
 * Calibrates studio key-light shadows for Low Poly flat-shaded characters:
 * 2048x2048 soft shadow map, tight character-to-island frustum supporting tall
 * proportions (up to 1.24x), and balanced bias + normalBias to prevent both
 * facet self-shadow acne and detached footwear shadows.
 */
export function configureStudioShadows(
  keyLight: THREE.DirectionalLight,
  options: StudioShadowConfigOptions
): void {
  const mapResolution = options.isPortrait ? 1024 : 2048;
  keyLight.castShadow = !options.isSoftwareWebGL;
  keyLight.shadow.mapSize.set(mapResolution, mapResolution);
  keyLight.shadow.camera.left = -1.85;
  keyLight.shadow.camera.right = 1.85;
  keyLight.shadow.camera.top = 2.75;
  keyLight.shadow.camera.bottom = -0.65;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.bias = -0.00025;
  keyLight.shadow.normalBias = 0.024;
  keyLight.shadow.radius = 2.6;
  keyLight.shadow.camera.updateProjectionMatrix();
}

export function createSoftContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(18, 28, 40, 0.36)');
  grad.addColorStop(0.55, 'rgba(18, 28, 40, 0.18)');
  grad.addColorStop(1, 'rgba(18, 28, 40, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Shared watertight 12-sided Low Poly floating island pedestal used by both
 * Character Creator (`mitoStudioScene.ts`) and Admin NPC Studio (`npcPortraitScene.ts`).
 *
 * Geometry guarantees:
 * - Strict 12-sided radial alignment across every vertical tier (grass top, grass rim,
 *   stepped earth collar, and tapered cliff core) so zero brown cliff vertices ever
 *   pierce the green grass rim from any orbit elevation.
 * - Stone courtyard top rests flush at Y = 0.000 with polygonOffset separation.
 * - Soft radial contact grounding disc anchors boots & sandals cleanly even in
 *   software WebGL mode.
 * - Strict matte PBR (`roughness >= 0.80`, `metalness <= 0.04`, `flatShading: true`,
 *   zero emissive/glow).
 */
export function buildSharedFloatingIslandPedestal(
  name = 'AldeaBrisaFloatingIslandPedestal'
): THREE.Group {
  const pedestal = new THREE.Group();
  pedestal.name = name;

  const SIDES = 12;

  const cliffMainMat = new THREE.MeshStandardMaterial({
    color: '#9c6948',
    roughness: 0.92,
    metalness: 0.03,
    flatShading: true,
  });
  const cliffShadeMat = new THREE.MeshStandardMaterial({
    color: '#6e4c3a',
    roughness: 0.94,
    metalness: 0.03,
    flatShading: true,
  });
  const grassEdgeMat = new THREE.MeshStandardMaterial({
    color: '#64b039',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const grassTopMat = new THREE.MeshStandardMaterial({
    color: '#86cd45',
    roughness: 0.84,
    metalness: 0.02,
    flatShading: true,
  });
  const plazaStoneMat = new THREE.MeshStandardMaterial({
    color: '#dad0b6',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const plazaBorderMat = new THREE.MeshStandardMaterial({
    color: '#b8aa8e',
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // 1) Top grass plateau (top Y = -0.004, bottom Y = -0.079)
  const grassTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.24, 0.075, SIDES),
    grassTopMat
  );
  grassTop.name = 'PedestalGrassTop';
  grassTop.position.y = -0.0415;
  grassTop.receiveShadow = true;
  pedestal.add(grassTop);

  // 2) Grass overhang rim (top Y = -0.079, bottom Y = -0.209, radius 1.24 -> 1.16)
  const grassUnderRim = new THREE.Mesh(
    new THREE.CylinderGeometry(1.24, 1.16, 0.13, SIDES),
    grassEdgeMat
  );
  grassUnderRim.name = 'PedestalGrassUnderRim';
  grassUnderRim.position.y = -0.144;
  grassUnderRim.receiveShadow = true;
  pedestal.add(grassUnderRim);

  // 3) Stepped earth collar inset strictly inside grass overhang (radius 1.04 <= 1.16, zero piercing!)
  const earthCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.04, 0.94, 0.13, SIDES),
    cliffShadeMat
  );
  earthCollar.name = 'PedestalEarthCollar';
  earthCollar.position.y = -0.273;
  earthCollar.receiveShadow = true;
  pedestal.add(earthCollar);

  // 4) Tapered faceted cliff core cleanly aligned to earth collar bottom (radius 0.94, top Y = -0.338)
  const cliffCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.94, 0.78, SIDES),
    cliffMainMat
  );
  cliffCore.name = 'PedestalCliffCore';
  cliffCore.rotation.x = Math.PI;
  cliffCore.position.y = -0.728;
  cliffCore.receiveShadow = true;
  pedestal.add(cliffCore);

  // 5) Secondary sculpted rock spurs tucked safely below Y = -0.36 & inside radius 0.88
  const spurGroup = new THREE.Group();
  spurGroup.name = 'PedestalRockSpurs';
  const spurSpecs: readonly [number, number, number, number, number][] = [
    [-0.44, -0.58, 0.28, 0.34, 0.44],
    [0.46, -0.56, 0.24, 0.32, 0.42],
    [0.08, -0.62, -0.44, 0.36, 0.46],
    [-0.18, -0.76, 0.14, 0.24, 0.36],
  ];
  for (let i = 0; i < spurSpecs.length; i += 1) {
    const [x, y, z, radius, height] = spurSpecs[i];
    const spur = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 6),
      i % 2 === 0 ? cliffShadeMat : cliffMainMat
    );
    spur.rotation.x = Math.PI;
    spur.rotation.y = i * 0.9;
    spur.position.set(x, y, z);
    spurGroup.add(spur);
  }
  batchGroupMeshesByMaterial(spurGroup);
  pedestal.add(spurGroup);

  // 6) Warm circular stone-paved courtyard flush at Y = 0.000 + artisanal flagstone mosaic & curbstone ring
  const stoneOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.89, 0.018, SIDES),
    plazaBorderMat
  );
  stoneOuter.name = 'PedestalStoneOuter';
  stoneOuter.position.y = -0.011;
  stoneOuter.receiveShadow = true;
  pedestal.add(stoneOuter);

  const stoneCenter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.77, 0.8, 0.014, SIDES),
    plazaStoneMat
  );
  stoneCenter.name = 'PedestalStoneCenter';
  stoneCenter.position.y = -0.008;
  stoneCenter.receiveShadow = true;
  pedestal.add(stoneCenter);

  const mosaicGroup = new THREE.Group();
  mosaicGroup.name = 'PedestalFlagstoneMosaic';
  const flagstoneMats = [
    new THREE.MeshStandardMaterial({
      color: '#e5dbc5',
      roughness: 0.89,
      metalness: 0.02,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    new THREE.MeshStandardMaterial({
      color: '#d4c6aa',
      roughness: 0.91,
      metalness: 0.02,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    new THREE.MeshStandardMaterial({
      color: '#c7b798',
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  ];
  const curbMat = new THREE.MeshStandardMaterial({
    color: '#a89b84',
    roughness: 0.93,
    metalness: 0.02,
    flatShading: true,
  });

  // Central stepping stone + 6 inner radial flagstones + 10 outer flagstones
  const centerSlab = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.23, 0.012, 7),
    flagstoneMats[0]
  );
  centerSlab.position.set(0, -0.005, 0);
  centerSlab.receiveShadow = true;
  mosaicGroup.add(centerSlab);

  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.22;
    const slab = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.175, 0.012, 6),
      flagstoneMats[(i + 1) % flagstoneMats.length]
    );
    slab.scale.set(1.12, 1, 0.88);
    slab.rotation.y = a + 0.3;
    slab.position.set(Math.cos(a) * 0.42, -0.005, Math.sin(a) * 0.42);
    slab.receiveShadow = true;
    mosaicGroup.add(slab);
  }

  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + 0.1;
    const slab = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.155, 0.012, 6),
      flagstoneMats[(i + 2) % flagstoneMats.length]
    );
    slab.scale.set(1.18, 1, 0.84);
    slab.rotation.y = a;
    slab.position.set(Math.cos(a) * 0.65, -0.005, Math.sin(a) * 0.65);
    slab.receiveShadow = true;
    mosaicGroup.add(slab);
  }

  // Low beveled curbstone blocks framing the stone courtyard
  for (let i = 0; i < SIDES; i += 1) {
    const a = ((i + 0.5) / SIDES) * Math.PI * 2;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.034, 0.075), curbMat);
    curb.position.set(Math.cos(a) * 0.81, 0.006, Math.sin(a) * 0.81);
    curb.rotation.y = -a + Math.PI / 2;
    curb.receiveShadow = true;
    mosaicGroup.add(curb);
  }
  batchGroupMeshesByMaterial(mosaicGroup);
  pedestal.add(mosaicGroup);

  // 7) Soft radial contact shadow directly beneath character footwear
  const contactTex = createSoftContactShadowTexture();
  const contactShadowMat = contactTex
    ? new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    : new THREE.MeshBasicMaterial({
        color: '#14202d',
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 20),
    contactShadowMat
  );
  contactShadow.name = 'StudioContactShadow';
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.002;
  pedestal.add(contactShadow);

  // 8) Cozy Low Poly perimeter diorama: boulders, 3-blade grass fans, shrubs, wildflowers & stump with mushrooms
  const decorGroup = new THREE.Group();
  decorGroup.name = 'PedestalDecor';

  const boulderMat = new THREE.MeshStandardMaterial({
    color: '#8b949d',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const boulderShadeMat = new THREE.MeshStandardMaterial({
    color: '#737c86',
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#4e9b34',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const bladeLightMat = new THREE.MeshStandardMaterial({
    color: '#6bb842',
    roughness: 0.84,
    metalness: 0.02,
    flatShading: true,
  });
  const shrubMat = new THREE.MeshStandardMaterial({
    color: '#468f34',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#7a5235',
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });
  const woodTopMat = new THREE.MeshStandardMaterial({
    color: '#c29d70',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const mushroomCapMat = new THREE.MeshStandardMaterial({
    color: '#c8553d',
    roughness: 0.82,
    metalness: 0.02,
    flatShading: true,
  });
  const petalCreamMat = new THREE.MeshStandardMaterial({
    color: '#f8f5ec',
    roughness: 0.82,
    metalness: 0.01,
    flatShading: true,
  });
  const petalCoralMat = new THREE.MeshStandardMaterial({
    color: '#e8826b',
    roughness: 0.82,
    metalness: 0.01,
    flatShading: true,
  });
  const petalLavenderMat = new THREE.MeshStandardMaterial({
    color: '#b89ce0',
    roughness: 0.82,
    metalness: 0.01,
    flatShading: true,
  });
  const centerMat = new THREE.MeshStandardMaterial({
    color: '#f2c144',
    roughness: 0.8,
    metalness: 0.02,
    flatShading: true,
  });

  // Layered perimeter boulders & pebbles
  const boulderSpecs: readonly [number, number, number, number, boolean][] = [
    [-0.92, 0.032, 0.36, 0.115, false],
    [-0.82, 0.022, 0.52, 0.068, true],
    [0.92, 0.036, 0.28, 0.12, false],
    [0.84, 0.02, 0.45, 0.062, true],
    [0.78, 0.03, -0.58, 0.105, false],
    [-0.64, 0.024, -0.74, 0.088, true],
  ];
  for (const [x, y, z, r, shade] of boulderSpecs) {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 0),
      shade ? boulderShadeMat : boulderMat
    );
    rock.scale.set(1.26, 0.64, 1.04);
    rock.position.set(x, y, z);
    rock.receiveShadow = true;
    decorGroup.add(rock);
  }

  // Cozy faceted shrubs in rear perimeter framing the character silhouette
  const shrubSpecs: readonly [number, number, number][] = [
    [-0.78, -0.56, 0.16],
    [0.72, -0.68, 0.18],
    [0.92, -0.22, 0.135],
  ];
  for (const [x, z, r] of shrubSpecs) {
    const mainPuff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), shrubMat);
    mainPuff.scale.set(1.18, 0.82, 1.08);
    mainPuff.position.set(x, r * 0.56, z);
    mainPuff.receiveShadow = true;
    const topPuff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r * 0.68, 0),
      bladeLightMat
    );
    topPuff.position.set(x + r * 0.24, r * 0.92, z - r * 0.14);
    decorGroup.add(mainPuff, topPuff);
  }

  // Mini rustic wood stump + 2 cozy mushrooms in back-left rim
  const stumpX = -0.92;
  const stumpZ = -0.34;
  const stump = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.105, 0.14, 7),
    woodMat
  );
  stump.position.set(stumpX, 0.062, stumpZ);
  stump.receiveShadow = true;
  const stumpTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.076, 0.08, 0.014, 7),
    woodTopMat
  );
  stumpTop.position.set(stumpX, 0.132, stumpZ);
  decorGroup.add(stump, stumpTop);

  for (const [mx, mz, scale] of [
    [stumpX + 0.095, stumpZ + 0.055, 1.0],
    [stumpX + 0.055, stumpZ + 0.115, 0.72],
  ] as const) {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014 * scale, 0.018 * scale, 0.055 * scale, 5),
      petalCreamMat
    );
    stem.position.set(mx, 0.025 * scale, mz);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.042 * scale, 0.036 * scale, 6),
      mushroomCapMat
    );
    cap.position.set(mx, 0.062 * scale, mz);
    decorGroup.add(stem, cap);
  }

  // 3-blade fanned grass tufts around rim (replaces single stiff cones)
  const tuftCoords: readonly [number, number][] = [
    [-0.98, 0.14],
    [-0.88, 0.34],
    [0.98, 0.1],
    [0.86, 0.38],
    [-0.56, 0.82],
    [0.54, 0.84],
    [-0.18, -0.96],
    [0.24, -0.94],
  ];
  for (let t = 0; t < tuftCoords.length; t += 1) {
    const [x, z] = tuftCoords[t];
    for (let b = -1; b <= 1; b += 1) {
      const h = b === 0 ? 0.15 : 0.115;
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.026, h, 4),
        (t + b) % 2 === 0 ? bladeMat : bladeLightMat
      );
      blade.position.set(x + b * 0.026, h * 0.44, z + (b === 0 ? 0 : 0.014));
      blade.rotation.z = b * -0.28;
      blade.rotation.y = t * 0.7;
      blade.receiveShadow = true;
      decorGroup.add(blade);
    }
  }

  // Varied warm meadow wildflowers
  const flowerSpecs: readonly [number, number, THREE.MeshStandardMaterial][] = [
    [-0.84, 0.46, petalCreamMat],
    [-0.96, 0.24, petalCoralMat],
    [0.88, 0.44, petalLavenderMat],
    [0.96, 0.18, petalCreamMat],
    [0.56, -0.78, petalCoralMat],
    [-0.42, -0.86, petalLavenderMat],
    [0.34, 0.9, petalCreamMat],
  ];
  for (const [x, z, pMat] of flowerSpecs) {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.011, 0.088, 4),
      bladeMat
    );
    stem.position.set(x, 0.038, z);
    decorGroup.add(stem);

    const petals = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.032, 0.016, 6),
      pMat
    );
    petals.position.set(x, 0.084, z);
    decorGroup.add(petals);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), centerMat);
    core.position.set(x, 0.098, z);
    decorGroup.add(core);
  }

  batchGroupMeshesByMaterial(decorGroup);
  pedestal.add(decorGroup);

  return pedestal;
}
