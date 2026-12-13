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

function createSoftContactShadowTexture(): THREE.CanvasTexture | null {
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

  // 6) Warm circular stone-paved courtyard flush at Y = 0.000
  const stoneOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.88, 0.018, SIDES),
    plazaBorderMat
  );
  stoneOuter.name = 'PedestalStoneOuter';
  stoneOuter.position.y = -0.011;
  stoneOuter.receiveShadow = true;
  pedestal.add(stoneOuter);

  const stoneCenter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.79, 0.014, SIDES),
    plazaStoneMat
  );
  stoneCenter.name = 'PedestalStoneCenter';
  stoneCenter.position.y = -0.007;
  stoneCenter.receiveShadow = true;
  pedestal.add(stoneCenter);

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

  // 8) Batched decorative rim boulders, grass tufts & meadow wildflowers (no harsh shadow casting)
  const decorGroup = new THREE.Group();
  decorGroup.name = 'PedestalDecor';

  const boulderMat = new THREE.MeshStandardMaterial({
    color: '#8b949d',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#4e9b34',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const petalMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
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

  const boulderSpecs: readonly [number, number, number, number][] = [
    [-0.84, 0.032, 0.42, 0.11],
    [0.88, 0.038, 0.34, 0.125],
    [-0.76, 0.026, -0.58, 0.095],
    [0.74, 0.032, -0.56, 0.105],
  ];
  for (const [x, y, z, r] of boulderSpecs) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), boulderMat);
    rock.scale.set(1.25, 0.68, 1.05);
    rock.position.set(x, y, z);
    rock.castShadow = false;
    rock.receiveShadow = true;
    decorGroup.add(rock);
  }

  const tuftCoords: readonly [number, number, number][] = [
    [-0.94, 0.16, 0.24],
    [-0.86, 0.28, -0.32],
    [0.94, 0.14, -0.24],
    [0.84, 0.38, 0.36],
    [-0.58, 0.74, 0.15],
    [0.54, 0.76, -0.2],
  ];
  for (const [x, z, tilt] of tuftCoords) {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.19, 4), bladeMat);
    blade.position.set(x, 0.08, z);
    blade.rotation.z = tilt;
    blade.castShadow = false;
    blade.receiveShadow = true;
    decorGroup.add(blade);
  }

  const flowerCoords: readonly [number, number][] = [
    [-0.8, 0.44],
    [-0.9, 0.24],
    [0.84, 0.42],
    [0.94, 0.18],
    [0.58, -0.74],
  ];
  for (const [x, z] of flowerCoords) {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.012, 0.095, 4),
      bladeMat
    );
    stem.position.set(x, 0.04, z);
    decorGroup.add(stem);

    const petals = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.035, 0.018, 6),
      petalMat
    );
    petals.position.set(x, 0.09, z);
    decorGroup.add(petals);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), centerMat);
    core.position.set(x, 0.105, z);
    decorGroup.add(core);
  }

  batchGroupMeshesByMaterial(decorGroup);
  pedestal.add(decorGroup);

  return pedestal;
}
