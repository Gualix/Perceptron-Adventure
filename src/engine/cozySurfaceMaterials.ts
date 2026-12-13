/**
 * Reusable Cozy Low Poly Painterly Surface & Procedural Micro-Texture Kit.
 *
 * 100% procedural (zero external image files, zero DOM/Canvas dependency so Node unit tests
 * and WebGL 2 browsers share the exact same deterministic pipeline):
 * - Synthesizes a seamless tileable 128x128 4-channel procedural DataTexture in memory:
 *   R = painterly macro brushwork / dappled mottling
 *   G = fine sandy ochre soil & porous stone mineral grain
 *   B = stylized vertical/diagonal grass-blade brushwork strokes
 *   A = subtle micro-fleck mask (tiny pebbles on earth, clover/sunlit tips on meadow)
 * - Extends standard THREE.MeshStandardMaterial via `onBeforeCompile` using world-space XZ
 *   dual-octave sampling (zero UV dependency, zero tiling seams across terrain/paths/mounds,
 *   full compatibility with shadows, fog, hemisphere bounce, and strict matte PBR).
 */

import * as THREE from 'three';

export type CozySurfaceVariant =
  'cozy_meadow' | 'cozy_dirt_path' | 'cozy_stone' | 'cozy_foliage';

export interface CozySurfaceStyleOptions {
  /** Overall micro-detail strength multiplier (default 1.0). */
  readonly detailStrength?: number;
  /** Optional moss whisper intensity on stones and alpine rock crevices (default 0.35). */
  readonly mossStrength?: number;
  /**
   * Enables per-vertex `aTerrainWeights` (vec4: earth, alpineRock, moisture, crestSun)
   * height-blended alpine multi-layer splatting on smooth-shaded terrain meshes.
   */
  readonly useTerrainSplat?: boolean;
  /** Optional initial theme-calibrated rock color for alpine splat transitions. */
  readonly rockColor?: string;
  /** Optional initial theme-calibrated compacted earth color for path transitions. */
  readonly earthColor?: string;
  /** Optional initial theme-calibrated mossy crevice color. */
  readonly mossColor?: string;
}

export interface CozySurfacePaletteUpdate {
  readonly rockColor?: string | THREE.Color;
  readonly earthColor?: string | THREE.Color;
  readonly mossColor?: string | THREE.Color;
}

interface CozySurfaceUniformBag {
  uCozyDetailTex: { value: THREE.DataTexture };
  uCozyDetailStrength: { value: number };
  uCozyMossStrength: { value: number };
  uCozyRockColor: { value: THREE.Color };
  uCozyEarthColor: { value: THREE.Color };
  uCozyMossColor: { value: THREE.Color };
}

const TEXTURE_SIZE = 128;

function tileHash2D(ix: number, iy: number, period: number, salt: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = (x * 374761393 + y * 668265263 + salt * 1442695041) ^ 0x5bf03635;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 0xffffffff;
}

function smoothTileValueNoise(
  u: number,
  v: number,
  period: number,
  salt: number
): number {
  const fx = u * period;
  const fy = v * period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);

  const v00 = tileHash2D(x0, y0, period, salt);
  const v10 = tileHash2D(x0 + 1, y0, period, salt);
  const v01 = tileHash2D(x0, y0 + 1, period, salt);
  const v11 = tileHash2D(x0 + 1, y0 + 1, period, salt);

  const a = v00 + (v10 - v00) * sx;
  const b = v01 + (v11 - v01) * sx;
  return a + (b - a) * sy;
}

function tileFbm(u: number, v: number, basePeriod: number, salt: number): number {
  const n0 = smoothTileValueNoise(u, v, basePeriod, salt);
  const n1 = smoothTileValueNoise(u, v, basePeriod * 2, salt + 17);
  const n2 = smoothTileValueNoise(u, v, basePeriod * 4, salt + 43);
  return n0 * 0.56 + n1 * 0.3 + n2 * 0.14;
}

let cachedPainterlyTexture: THREE.DataTexture | null = null;

/**
 * Generates (and caches as a shared GPU resource) the 128x128 seamless 4-channel
 * procedural painterly surface texture used by all Cozy Low Poly materials.
 */
export function getSharedCozyPainterlyTexture(): THREE.DataTexture {
  if (cachedPainterlyTexture) {
    return cachedPainterlyTexture;
  }

  const data = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 4);
  for (let y = 0; y < TEXTURE_SIZE; y += 1) {
    const v = y / TEXTURE_SIZE;
    for (let x = 0; x < TEXTURE_SIZE; x += 1) {
      const u = x / TEXTURE_SIZE;

      // R: Soft painterly meadow/soil brushwork (broad organic dappled variation)
      const warpU = u + (smoothTileValueNoise(u, v, 4, 3) - 0.5) * 0.08;
      const warpV = v + (smoothTileValueNoise(u, v, 4, 9) - 0.5) * 0.08;
      const brush = tileFbm(warpU, warpV, 6, 11);

      // G: Fine tactile sandy soil & mineral stone grain
      const gritCoarse = smoothTileValueNoise(u, v, 16, 29);
      const gritFine = smoothTileValueNoise(u, v, 32, 53);
      const grain = gritCoarse * 0.52 + gritFine * 0.48;

      // B: Anisotropic grass-blade painterly strokes (slightly stretched along two gentle diagonals)
      const strokeA = smoothTileValueNoise(u * 2.0 + v * 0.5, v * 0.5, 16, 71);
      const strokeB = smoothTileValueNoise(u * 0.5 - v * 1.5, v * 2.0, 16, 89);
      const blades = strokeA * 0.58 + strokeB * 0.42;

      // A: Crisp organic micro-flecks (tiny bright clover buds / tiny embedded ochre pebbles)
      const speckRaw = smoothTileValueNoise(u, v, 32, 107);
      const speck = Math.max(0, Math.min(1, (speckRaw - 0.68) * 3.1));

      const idx = (y * TEXTURE_SIZE + x) * 4;
      data[idx] = Math.round(Math.max(0, Math.min(1, brush)) * 255);
      data[idx + 1] = Math.round(Math.max(0, Math.min(1, grain)) * 255);
      data[idx + 2] = Math.round(Math.max(0, Math.min(1, blades)) * 255);
      data[idx + 3] = Math.round(Math.max(0, Math.min(1, speck)) * 255);
    }
  }

  const tex = new THREE.DataTexture(
    data,
    TEXTURE_SIZE,
    TEXTURE_SIZE,
    THREE.RGBAFormat,
    THREE.UnsignedByteType
  );
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  tex.userData.sharedResource = true;
  tex.userData.cozyPainterlyTexture = true;

  cachedPainterlyTexture = tex;
  return tex;
}

function buildVertexCommon(useTerrainSplat: boolean): string {
  return /* glsl */ `
varying vec3 vCozyWorldPos;
varying vec3 vCozyLocalPos;
${
  useTerrainSplat
    ? `attribute vec4 aTerrainWeights;
varying vec4 vCozyTerrainWeights;
varying vec3 vCozyWorldNormal;`
    : ''
}
`;
}

function buildVertexAssign(useTerrainSplat: boolean): string {
  return /* glsl */ `
vec4 cozyWp = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  cozyWp = instanceMatrix * cozyWp;
#endif
cozyWp = modelMatrix * cozyWp;
vCozyWorldPos = cozyWp.xyz;
vCozyLocalPos = transformed;
${
  useTerrainSplat
    ? `vCozyTerrainWeights = aTerrainWeights;
vCozyWorldNormal = normalize( mat3( modelMatrix ) * normal );`
    : ''
}
`;
}

function buildFragmentCommon(useTerrainSplat: boolean): string {
  return /* glsl */ `
uniform sampler2D uCozyDetailTex;
uniform float uCozyDetailStrength;
uniform float uCozyMossStrength;
uniform vec3 uCozyRockColor;
uniform vec3 uCozyEarthColor;
uniform vec3 uCozyMossColor;
varying vec3 vCozyWorldPos;
varying vec3 vCozyLocalPos;
${
  useTerrainSplat
    ? `varying vec4 vCozyTerrainWeights;
varying vec3 vCozyWorldNormal;`
    : ''
}

vec2 cozyRotUv( vec2 p ) {
  return vec2( p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8 );
}
`;
}

function buildFragmentInjection(
  variant: CozySurfaceVariant,
  useTerrainSplat: boolean
): string {
  if (variant === 'cozy_meadow' && useTerrainSplat) {
    return /* glsl */ `
    {
      vec2 wp = vCozyWorldPos.xz;
      vec4 macroTex = texture2D( uCozyDetailTex, wp * 0.135 );
      vec4 midTex = texture2D( uCozyDetailTex, cozyRotUv( wp * 0.34 ) );
      vec4 fineTex = texture2D( uCozyDetailTex, wp * 0.94 + vec2( 0.17, 0.31 ) );
      vec4 rockStrataTex = texture2D(
        uCozyDetailTex,
        vec2( wp.x * 0.24 + wp.y * 0.18, vCozyWorldPos.y * 0.72 + macroTex.r * 0.14 )
      );

      float brush = macroTex.r * 0.58 + midTex.r * 0.42;
      float grit = midTex.g * 0.44 + fineTex.g * 0.56;
      float blades = midTex.b * 0.44 + fineTex.b * 0.56;
      float fleck = fineTex.a;

      // Semantic alpine terrain weights from vertex attribute (x=earth, y=alpineRock, z=moisture, w=crestSun)
      float earthW = clamp( vCozyTerrainWeights.x, 0.0, 1.0 );
      float rockW = clamp( vCozyTerrainWeights.y, 0.0, 1.0 );
      float moistW = clamp( vCozyTerrainWeights.z, 0.0, 1.0 );
      float crestW = clamp( vCozyTerrainWeights.w, 0.0, 1.0 );

      // Height-modulated organic transition masks so borders never look linearly washed out
      float organicWarp = ( brush - 0.5 ) * 0.32 + ( blades - 0.5 ) * 0.22;
      float soilMask = smoothstep( 0.16, 0.78, earthW + organicWarp * ( 0.35 + earthW * 0.55 ) );
      float dryRimBand = smoothstep( 0.05, 0.36, earthW ) * ( 1.0 - soilMask );

      // Gentle slope-driven alpine limestone/granite emergence along hills, cliffs & riverbanks
      float slopeSteep = clamp( ( 1.0 - clamp( vCozyWorldNormal.y, 0.0, 1.0 ) ) * 3.1, 0.0, 1.0 );
      float combinedRockDrive = max( rockW, slopeSteep * ( 1.0 - soilMask * 0.85 ) * 0.88 );
      float rockHeightBreak = ( rockStrataTex.r - 0.5 ) * 0.3 + ( grit - 0.5 ) * 0.2;
      float rockMask = smoothstep( 0.22, 0.76, combinedRockDrive + rockHeightBreak * 0.65 );
      // Keep primary compacted paths clean of protruding cliff rock
      rockMask *= ( 1.0 - smoothstep( 0.45, 0.82, soilMask ) );

      // 1. Warm alpine meadow turf layer (valley lushness -> sunny olive-gold crests)
      vec3 sunlitMeadow = diffuseColor.rgb * vec3( 1.09, 1.07, 0.89 );
      vec3 oliveShade = diffuseColor.rgb * vec3( 0.86, 0.91, 0.84 );
      vec3 meadowCol = mix( oliveShade, sunlitMeadow, smoothstep( 0.22, 0.78, brush ) );
      // Richer emerald-olive depth in moist river hollows & warm alpine glow on sunlit crests
      meadowCol = mix( meadowCol, meadowCol * vec3( 0.89, 0.98, 0.87 ), moistW * 0.42 );
      meadowCol = mix( meadowCol, meadowCol * vec3( 1.07, 1.04, 0.89 ), crestW * 0.38 );
      // Warm dry-ochre grass feathering along irregular path margins
      vec3 dryGrassTone = mix( meadowCol, uCozyEarthColor * vec3( 1.04, 1.02, 0.86 ), 0.58 );
      meadowCol = mix( meadowCol, dryGrassTone, clamp( dryRimBand * 0.82, 0.0, 0.78 ) );
      meadowCol *= 0.95 + ( blades - 0.5 ) * 0.14 * uCozyDetailStrength;
      meadowCol = mix( meadowCol, meadowCol * vec3( 1.11, 1.1, 0.94 ), fleck * 0.34 * uCozyDetailStrength );

      // 2. Compacted rural ochre earth layer (fine sandy grain + embedded limestone micro-pebbles)
      vec3 baseEarth = mix( diffuseColor.rgb, uCozyEarthColor, 0.46 );
      vec3 sandyTop = baseEarth * vec3( 1.07, 1.02, 0.93 );
      vec3 clayDeep = baseEarth * vec3( 0.84, 0.8, 0.75 );
      vec3 soilCol = mix( clayDeep, sandyTop, smoothstep( 0.22, 0.8, brush * 0.62 + grit * 0.38 ) );
      soilCol *= 0.94 + ( grit - 0.5 ) * 0.18 * uCozyDetailStrength;
      soilCol = mix( soilCol, soilCol * vec3( 1.1, 1.07, 1.0 ), fleck * 0.3 * uCozyDetailStrength );

      // 3. Soft alpine rock layer (warm-gray stratified limestone with subtle crevices & mossy margins)
      float strataWave = sin( vCozyWorldPos.y * 5.2 + rockStrataTex.r * 3.8 ) * 0.5 + 0.5;
      vec3 rockLit = uCozyRockColor * vec3( 1.1, 1.08, 1.04 );
      vec3 rockCrevice = uCozyRockColor * vec3( 0.78, 0.8, 0.84 );
      vec3 rockCol = mix( rockCrevice, rockLit, smoothstep( 0.2, 0.82, strataWave * 0.55 + rockStrataTex.g * 0.45 ) );
      rockCol *= 0.93 + ( grit - 0.5 ) * 0.16 * uCozyDetailStrength;
      rockCol = mix( rockCol, rockCol * vec3( 1.08, 1.07, 1.03 ), fleck * 0.22 * uCozyDetailStrength );
      // Soft mossy feathering where meadow turf hugs the rock outcrops
      float rockEdgeMoss = 4.0 * rockMask * ( 1.0 - rockMask ) * smoothstep( 0.35, 0.78, brush + moistW * 0.25 );
      rockCol = mix( rockCol, uCozyMossColor, clamp( rockEdgeMoss * 0.58 * uCozyMossStrength * 2.0, 0.0, 0.48 ) );

      // Combine cleanly: meadow -> compacted earth -> soft alpine slope/river rock
      vec3 blended = mix( meadowCol, soilCol, soilMask );
      blended = mix( blended, rockCol, rockMask * 0.88 );

      // Soft broad dappled sunlight across the alpine meadow
      float dapple = 0.965 + ( macroTex.r - 0.5 ) * 0.1;
      diffuseColor.rgb = blended * dapple;
    }
    `;
  }

  if (variant === 'cozy_meadow') {
    return /* glsl */ `
    {
      vec2 wp = vCozyWorldPos.xz;
      vec4 macroTex = texture2D( uCozyDetailTex, wp * 0.145 );
      vec4 midTex = texture2D( uCozyDetailTex, cozyRotUv( wp * 0.34 ) );
      vec4 fineTex = texture2D( uCozyDetailTex, wp * 0.92 + vec2( 0.17, 0.31 ) );

      float brush = macroTex.r * 0.58 + midTex.r * 0.42;
      float grit = midTex.g * 0.45 + fineTex.g * 0.55;
      float blades = midTex.b * 0.45 + fineTex.b * 0.55;
      float fleck = fineTex.a;

      // Distinguish lush meadow vs. ochre soil/sand transitions cleanly from blended vertex albedo
      float grassness = smoothstep( -0.025, 0.065, diffuseColor.g - diffuseColor.r * 0.89 );
      float transBand = 4.0 * grassness * ( 1.0 - grassness );
      float organicNibble = ( brush - 0.5 ) * 0.52 + ( blades - 0.5 ) * 0.34;
      float refinedGrass = clamp( grassness + organicNibble * transBand * 0.85, 0.0, 1.0 );

      vec3 sunlitMeadow = diffuseColor.rgb * vec3( 1.09, 1.07, 0.88 );
      vec3 oliveShade = diffuseColor.rgb * vec3( 0.86, 0.91, 0.84 );
      vec3 meadowCol = mix( oliveShade, sunlitMeadow, smoothstep( 0.24, 0.78, brush ) );
      meadowCol *= 0.95 + ( blades - 0.5 ) * 0.14 * uCozyDetailStrength;
      meadowCol = mix( meadowCol, meadowCol * vec3( 1.12, 1.11, 0.94 ), fleck * 0.36 * uCozyDetailStrength );

      vec3 warmSoil = diffuseColor.rgb * vec3( 1.07, 1.01, 0.92 );
      vec3 dampClay = diffuseColor.rgb * vec3( 0.84, 0.81, 0.78 );
      vec3 soilCol = mix( dampClay, warmSoil, smoothstep( 0.22, 0.78, brush * 0.65 + grit * 0.35 ) );
      soilCol *= 0.94 + ( grit - 0.5 ) * 0.17 * uCozyDetailStrength;
      soilCol = mix( soilCol, soilCol * vec3( 1.1, 1.06, 0.98 ), fleck * 0.28 * uCozyDetailStrength );

      float dapple = 0.96 + ( macroTex.r - 0.5 ) * 0.11;
      diffuseColor.rgb = mix( soilCol, meadowCol, refinedGrass ) * dapple;
    }
    `;
  }

  if (variant === 'cozy_dirt_path') {
    return /* glsl */ `
    {
      vec2 wp = vCozyWorldPos.xz;
      vec4 macroTex = texture2D( uCozyDetailTex, wp * 0.18 );
      vec4 midTex = texture2D( uCozyDetailTex, cozyRotUv( wp * 0.48 ) );
      vec4 fineTex = texture2D( uCozyDetailTex, wp * 1.28 + vec2( 0.29, 0.11 ) );

      float mottle = macroTex.r * 0.52 + midTex.r * 0.48;
      float grit = midTex.g * 0.42 + fineTex.g * 0.58;
      float pebbleFleck = fineTex.a;

      // Rich compacted rural European ochre dirt matching the terrain earth splat seamlessly
      vec3 baseEarth = mix( diffuseColor.rgb, uCozyEarthColor, 0.28 );
      vec3 sandyTop = baseEarth * vec3( 1.07, 1.02, 0.93 );
      vec3 clayDeep = baseEarth * vec3( 0.83, 0.79, 0.74 );
      vec3 col = mix( clayDeep, sandyTop, smoothstep( 0.2, 0.82, mottle ) );
      col *= 0.94 + ( grit - 0.5 ) * 0.19 * uCozyDetailStrength;
      // Embedded tiny warm-limestone gravel flecks inside the compacted earth joints
      col = mix( col, col * vec3( 1.11, 1.08, 1.02 ), pebbleFleck * 0.34 * uCozyDetailStrength );
      // Soft grounded transition where the feathered ribbon meets the meadow edge
      float skirtEdge = smoothstep( -0.042, 0.012, vCozyLocalPos.y );
      col *= mix( 0.91, 1.0, skirtEdge );
      diffuseColor.rgb = col;
    }
    `;
  }

  if (variant === 'cozy_stone') {
    return /* glsl */ `
    {
      vec2 wp = vCozyWorldPos.xz;
      vec4 stoneMacro = texture2D( uCozyDetailTex, wp * 0.52 );
      vec4 stoneFine = texture2D( uCozyDetailTex, cozyRotUv( wp * 1.85 ) );

      float mineral = stoneMacro.r * 0.52 + stoneFine.g * 0.48;
      float speck = stoneFine.a;

      // Tactile hand-dressed limestone / river-cobble mineral grain
      vec3 col = diffuseColor.rgb * ( 0.93 + ( mineral - 0.5 ) * 0.17 * uCozyDetailStrength );
      col = mix( col, col * vec3( 1.08, 1.06, 1.01 ), speck * 0.24 * uCozyDetailStrength );

      // Warm earthen contact AO deep inside fine dirt joints + soft sunlit catchlight on rounded pillowed top
      float baseAO = smoothstep( -0.028, 0.036, vCozyLocalPos.y );
      float crownCatch = smoothstep( 0.032, 0.056, vCozyLocalPos.y );
      vec3 worldFaceN = normalize( cross( dFdx( vCozyWorldPos ), dFdy( vCozyWorldPos ) ) );
      float topFace = smoothstep( 0.58, 0.95, abs( worldFaceN.y ) );
      float bevelLip = smoothstep( 0.38, 0.72, abs( worldFaceN.y ) ) * ( 1.0 - topFace * 0.65 );

      col = mix( col * vec3( 0.78, 0.74, 0.68 ), col, baseAO );
      col *= mix( 0.94, 1.045, topFace );
      col *= 1.0 + bevelLip * 0.035 + crownCatch * 0.035;

      // Subtle olive-moss whisper strictly along shaded lower flanks in damp/meadow pockets
      float mossMask =
        smoothstep( 0.58, 0.88, stoneMacro.r ) *
        ( 1.0 - topFace * 0.82 ) *
        ( 1.0 - crownCatch * 0.8 ) *
        uCozyMossStrength;
      col = mix( col, uCozyMossColor, clamp( mossMask, 0.0, 0.3 ) );

      diffuseColor.rgb = col;
    }
    `;
  }

  // 'cozy_foliage': warm sunlit crown lift + soft painterly leaf mottling for canopies & bushes
  return /* glsl */ `
  {
    vec2 wp = vCozyWorldPos.xz + vec2( vCozyWorldPos.y * 0.35 );
    vec4 leafTex = texture2D( uCozyDetailTex, wp * 0.55 );
    float mottle = 0.94 + ( leafTex.r - 0.5 ) * 0.14 * uCozyDetailStrength;
    float crownLift = smoothstep( -0.35, 0.65, vCozyLocalPos.y );
    vec3 shadedUnder = diffuseColor.rgb * vec3( 0.86, 0.9, 0.88 );
    vec3 sunlitTop = diffuseColor.rgb * vec3( 1.09, 1.07, 0.94 );
    diffuseColor.rgb = mix( shadedUnder, sunlitTop, crownLift ) * mottle;
  }
  `;
}

/**
 * Updates theme-reactive alpine rock, compacted earth, and moss uniform colors on any
 * material enhanced with `applyCozyPainterlySurface` without recompiling GLSL shaders.
 */
export function updateCozySurfacePalette(
  material: THREE.MeshStandardMaterial,
  palette: CozySurfacePaletteUpdate
): void {
  const uniforms = material.userData.cozyUniforms as CozySurfaceUniformBag | undefined;
  if (!uniforms) return;
  if (palette.rockColor !== undefined) {
    uniforms.uCozyRockColor.value.set(palette.rockColor);
  }
  if (palette.earthColor !== undefined) {
    uniforms.uCozyEarthColor.value.set(palette.earthColor);
  }
  if (palette.mossColor !== undefined) {
    uniforms.uCozyMossColor.value.set(palette.mossColor);
  }
}

/**
 * Enhances any strict matte THREE.MeshStandardMaterial with the reusable Cozy Low Poly
 * world-space painterly micro-texture & alpine multi-layer shading hook via `onBeforeCompile`.
 * Preserves 100% of Three.js PBR shadows, fog, hemisphere lighting, and matte invariants.
 */
export function applyCozyPainterlySurface(
  material: THREE.MeshStandardMaterial,
  variant: CozySurfaceVariant,
  options?: CozySurfaceStyleOptions
): THREE.MeshStandardMaterial {
  const detailTex = getSharedCozyPainterlyTexture();
  const detailStrength = options?.detailStrength ?? 1.0;
  const mossStrength = options?.mossStrength ?? 0.32;
  const useTerrainSplat = options?.useTerrainSplat === true && variant === 'cozy_meadow';

  const uniformBag: CozySurfaceUniformBag = {
    uCozyDetailTex: { value: detailTex },
    uCozyDetailStrength: { value: detailStrength },
    uCozyMossStrength: { value: mossStrength },
    uCozyRockColor: { value: new THREE.Color(options?.rockColor ?? '#9c968b') },
    uCozyEarthColor: { value: new THREE.Color(options?.earthColor ?? '#cca36e') },
    uCozyMossColor: { value: new THREE.Color(options?.mossColor ?? '#607d34') },
  };

  material.userData.cozySurfaceVariant = variant;
  material.userData.cozyTerrainSplat = useTerrainSplat;
  material.userData.cozyPainterlyTexture = detailTex;
  material.userData.cozyUniforms = uniformBag;
  material.customProgramCacheKey = () =>
    `perceptron-cozy-surface:${variant}:${useTerrainSplat ? 'splat' : 'base'}:${detailStrength.toFixed(2)}:${mossStrength.toFixed(2)}`;

  const vertCommon = buildVertexCommon(useTerrainSplat);
  const vertAssign = buildVertexAssign(useTerrainSplat);
  const fragCommon = buildFragmentCommon(useTerrainSplat);
  const fragCode = buildFragmentInjection(variant, useTerrainSplat);

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCozyDetailTex = uniformBag.uCozyDetailTex;
    shader.uniforms.uCozyDetailStrength = uniformBag.uCozyDetailStrength;
    shader.uniforms.uCozyMossStrength = uniformBag.uCozyMossStrength;
    shader.uniforms.uCozyRockColor = uniformBag.uCozyRockColor;
    shader.uniforms.uCozyEarthColor = uniformBag.uCozyEarthColor;
    shader.uniforms.uCozyMossColor = uniformBag.uCozyMossColor;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertCommon}`)
      .replace('#include <project_vertex>', `${vertAssign}\n#include <project_vertex>`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragCommon}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${fragCode}`);
  };

  material.needsUpdate = true;
  return material;
}
