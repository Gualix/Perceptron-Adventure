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
  'cozy_meadow' | 'cozy_dirt_path' | 'cozy_stone' | 'cozy_foliage' | 'cozy_facade';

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
  /** Reference world Y of village street/foundation for `cozy_facade` vertical radiosity (default 0.36). */
  readonly groundRefY?: number;
  /** Reference single-story eave height above `groundRefY` in meters (default 2.32). */
  readonly eaveRefHeight?: number;
  /** Spatial facade radiosity strength multiplier (default 1.0). */
  readonly facadeBounceStrength?: number;
  /** Warm ochre-amber ground & under-eave bounce tint for `cozy_facade` (default '#f5a658'). */
  readonly amberBounceColor?: string;
  /** Soft pastel mauve-lavender upper-wall shadow tint for `cozy_facade` (default '#a594b5'). */
  readonly lavenderShadowColor?: string;
  /** Warm honey-gold direct sun tint for `cozy_facade` (default '#ffe29e'). */
  readonly honeySunColor?: string;
}

export interface CozySurfacePaletteUpdate {
  readonly rockColor?: string | THREE.Color;
  readonly earthColor?: string | THREE.Color;
  readonly mossColor?: string | THREE.Color;
}

export interface CozyFacadeLightingUpdate {
  readonly sunDirection?: THREE.Vector3;
  readonly amberBounceColor?: string | THREE.Color;
  readonly lavenderShadowColor?: string | THREE.Color;
  readonly honeySunColor?: string | THREE.Color;
  readonly groundRefY?: number;
  readonly eaveRefHeight?: number;
  readonly facadeBounceStrength?: number;
}

export interface CozyFacadePaletteThemeLike {
  readonly sunColor: string;
  readonly sandPath: string;
  readonly hemiGround: string;
  readonly rimColor: string;
  readonly skyTop?: string;
}

interface CozySurfaceUniformBag {
  uCozyDetailTex: { value: THREE.DataTexture };
  uCozyDetailStrength: { value: number };
  uCozyMossStrength: { value: number };
  uCozyRockColor: { value: THREE.Color };
  uCozyEarthColor: { value: THREE.Color };
  uCozyMossColor: { value: THREE.Color };
  uCozySunDir: { value: THREE.Vector3 };
  uCozyAmberBounce: { value: THREE.Color };
  uCozyLavenderShadow: { value: THREE.Color };
  uCozyHoneySun: { value: THREE.Color };
  uCozyFacadeParams: { value: THREE.Vector3 };
}

const TEXTURE_SIZE = 128;
const _facadeScratchAmber = new THREE.Color();
const _facadeScratchHoney = new THREE.Color();
const _facadeScratchLav = new THREE.Color();
const _facadeScratchAux = new THREE.Color();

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

function buildVertexCommon(useTerrainSplat: boolean, needsWorldNormal: boolean): string {
  return /* glsl */ `
varying vec3 vCozyWorldPos;
varying vec3 vCozyLocalPos;
${
  useTerrainSplat
    ? `attribute vec4 aTerrainWeights;
varying vec4 vCozyTerrainWeights;`
    : ''
}
${needsWorldNormal ? 'varying vec3 vCozyWorldNormal;' : ''}
`;
}

function buildVertexAssign(useTerrainSplat: boolean, needsWorldNormal: boolean): string {
  return /* glsl */ `
vec4 cozyWp = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  cozyWp = instanceMatrix * cozyWp;
#endif
cozyWp = modelMatrix * cozyWp;
vCozyWorldPos = cozyWp.xyz;
vCozyLocalPos = transformed;
${useTerrainSplat ? 'vCozyTerrainWeights = aTerrainWeights;' : ''}
${
  needsWorldNormal
    ? `vec3 cozyObjN = normal;
#ifdef USE_INSTANCING
  cozyObjN = mat3( instanceMatrix ) * cozyObjN;
#endif
vCozyWorldNormal = normalize( mat3( modelMatrix ) * cozyObjN );`
    : ''
}
`;
}

function buildFragmentCommon(
  variant: CozySurfaceVariant,
  useTerrainSplat: boolean,
  needsWorldNormal: boolean
): string {
  const isFacade = variant === 'cozy_facade';
  return /* glsl */ `
uniform sampler2D uCozyDetailTex;
uniform float uCozyDetailStrength;
uniform float uCozyMossStrength;
uniform vec3 uCozyRockColor;
uniform vec3 uCozyEarthColor;
uniform vec3 uCozyMossColor;
${
  isFacade
    ? `uniform vec3 uCozySunDir;
uniform vec3 uCozyAmberBounce;
uniform vec3 uCozyLavenderShadow;
uniform vec3 uCozyHoneySun;
uniform vec3 uCozyFacadeParams;
vec3 cozyFacadeRadiosityMask = vec3( 0.0 );`
    : ''
}
varying vec3 vCozyWorldPos;
varying vec3 vCozyLocalPos;
${useTerrainSplat ? 'varying vec4 vCozyTerrainWeights;' : ''}
${needsWorldNormal ? 'varying vec3 vCozyWorldNormal;' : ''}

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

  if (variant === 'cozy_facade') {
    return /* glsl */ `
    {
      // Tactile limewashed stucco, clay tile & timber micro-grain in world space
      vec2 facadeUv = vec2( vCozyWorldPos.x + vCozyWorldPos.z, vCozyWorldPos.y * 1.15 );
      vec4 plasterMacro = texture2D( uCozyDetailTex, facadeUv * 0.28 );
      vec4 plasterFine = texture2D( uCozyDetailTex, cozyRotUv( facadeUv * 1.12 ) );
      float plasterGrain =
        0.968 +
        ( ( plasterMacro.r * 0.55 + plasterFine.g * 0.45 ) - 0.5 ) *
          0.088 *
          uCozyDetailStrength;

      // Outward geometric facet normal aligned with world vertex normal (immune to corner smoothing)
      vec3 rawFaceN = cross( dFdx( vCozyWorldPos ), dFdy( vCozyWorldPos ) );
      float rawFaceLen = length( rawFaceN );
      vec3 wN = rawFaceLen > 1e-10
        ? ( rawFaceN / rawFaceLen ) * ( dot( rawFaceN, vCozyWorldNormal ) < 0.0 ? -1.0 : 1.0 )
        : normalize( vCozyWorldNormal );

      float relY = vCozyWorldPos.y - uCozyFacadeParams.x;
      float eaveH = max( 1.2, uCozyFacadeParams.y );
      float bounceStrength = clamp( uCozyFacadeParams.z, 0.0, 1.8 );

      vec3 sunDir = normalize( uCozySunDir );
      float nDotL = dot( wN, sunDir );
      float sunFacing = smoothstep( -0.04, 0.66, nDotL );
      float shadeFacing = 1.0 - smoothstep( -0.18, 0.42, nDotL );

      // Architectural orientation masks: vertical walls/posts vs under-eave/porch soffits
      float wallMask = 1.0 - smoothstep( 0.36, 0.78, abs( wN.y ) );
      float downwardMask = smoothstep( -0.05, -0.56, wN.y );

      // 1. Ochre-amber street & soil bounce concentrated on lower walls/plinths (0.0 .. 1.92 m)
      float lowHeight = 1.0 - smoothstep( 0.16, 1.92, relY );
      float plinthAO = smoothstep( -0.18, 0.24, relY );
      float lowAmber = lowHeight * ( wallMask * 0.88 + 0.12 ) * ( 0.44 + 0.56 * shadeFacing );

      // 2. Warm amber pocket trapped under overhanging roof eaves, porch ceilings & window lintels
      float eaveBand1 = 1.0 - smoothstep( 0.08, 0.62, abs( relY - eaveH * 0.92 ) );
      float eaveBand2 = 1.0 - smoothstep( 0.10, 0.68, abs( relY - eaveH * 1.82 ) );
      float eavePocket = max(
        downwardMask * smoothstep( 0.32, 1.32, relY ),
        wallMask * max( eaveBand1, eaveBand2 * 0.85 ) * 0.58
      );
      float eaveAmber = eavePocket * ( 0.48 + 0.52 * shadeFacing );

      // 3. Smooth vertical gradient into soft mauve-lavender on upper shaded walls & gables (1.30 .. 3.88 m)
      float upperHeight = smoothstep( 1.28, 3.88, relY );
      float upperLav =
        upperHeight *
        shadeFacing *
        ( wallMask * 0.86 + 0.14 ) *
        ( 1.0 - downwardMask * 0.86 );

      cozyFacadeRadiosityMask = vec3( lowAmber, eaveAmber, upperLav );

      vec3 col = diffuseColor.rgb * plasterGrain;
      float luma = dot( col, vec3( 0.299, 0.587, 0.114 ) );
      float headroom = 1.0 - smoothstep( 0.62, 0.96, luma );

      // Honey-gold afternoon warmth on sunlit facades & roofs (protected against cream-stucco blowout)
      vec3 honeyTarget = col * mix( vec3( 1.03, 0.99, 0.90 ), uCozyHoneySun * 1.06, 0.44 );
      col = mix(
        col,
        honeyTarget,
        clamp( sunFacing * ( 0.24 + 0.14 * headroom ) * bounceStrength, 0.0, 0.42 )
      );

      // Warm ochre-amber ground & under-eave bounce tint
      vec3 amberTint = mix(
        col * uCozyAmberBounce * 1.26,
        uCozyAmberBounce * ( 0.40 + 0.60 * luma ),
        0.34
      );
      col = mix(
        col,
        amberTint,
        clamp( ( lowAmber * 0.34 + eaveAmber * 0.42 ) * bounceStrength, 0.0, 0.52 )
      );

      // Soft mauve-lavender shadow tint on upper walls & gables
      vec3 lavTint = mix(
        col * uCozyLavenderShadow * 1.22,
        uCozyLavenderShadow * ( 0.36 + 0.64 * luma ),
        0.28
      );
      col = mix(
        col,
        lavTint,
        clamp( upperLav * 0.30 * bounceStrength, 0.0, 0.34 )
      );

      col *= mix( 0.92, 1.0, plinthAO );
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

function buildLightsEndInjection(variant: CozySurfaceVariant): string {
  if (variant !== 'cozy_facade') {
    return '';
  }
  return /* glsl */ `
  {
    float cozyBounceScale = clamp( uCozyFacadeParams.z, 0.0, 1.8 );
    reflectedLight.indirectDiffuse +=
      diffuseColor.rgb *
      (
        uCozyAmberBounce * ( cozyFacadeRadiosityMask.x * 0.17 + cozyFacadeRadiosityMask.y * 0.26 ) +
        uCozyLavenderShadow * ( cozyFacadeRadiosityMask.z * 0.09 )
      ) *
      cozyBounceScale;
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
 * Updates `cozy_facade` spatial radiosity uniforms directly without shader recompilation.
 */
export function updateCozyFacadeLighting(
  material: THREE.MeshStandardMaterial,
  update: CozyFacadeLightingUpdate
): void {
  const uniforms = material.userData.cozyUniforms as CozySurfaceUniformBag | undefined;
  if (!uniforms || material.userData.cozySurfaceVariant !== 'cozy_facade') return;

  if (update.sunDirection !== undefined) {
    uniforms.uCozySunDir.value.copy(update.sunDirection).normalize();
  }
  if (update.amberBounceColor !== undefined) {
    uniforms.uCozyAmberBounce.value.set(update.amberBounceColor);
  }
  if (update.lavenderShadowColor !== undefined) {
    uniforms.uCozyLavenderShadow.value.set(update.lavenderShadowColor);
  }
  if (update.honeySunColor !== undefined) {
    uniforms.uCozyHoneySun.value.set(update.honeySunColor);
  }
  if (update.groundRefY !== undefined) {
    uniforms.uCozyFacadeParams.value.x = update.groundRefY;
  }
  if (update.eaveRefHeight !== undefined) {
    uniforms.uCozyFacadeParams.value.y = Math.max(1.2, update.eaveRefHeight);
  }
  if (update.facadeBounceStrength !== undefined) {
    uniforms.uCozyFacadeParams.value.z = THREE.MathUtils.clamp(
      update.facadeBounceStrength,
      0,
      1.8
    );
  }
}

/**
 * Synchronizes one or more `cozy_facade` architectural materials with a `DioramaPaletteTheme`
 * (supports `adventure`, `dusk`, `frost`, and custom island palettes with zero GC allocations).
 */
export function syncCozyFacadeMaterialsWithPalette(
  materials: readonly THREE.MeshStandardMaterial[],
  theme: CozyFacadePaletteThemeLike
): void {
  _facadeScratchHoney.set(theme.sunColor);

  // Derive warm ochre-amber street bounce from compacted sandPath + warm rim/sun
  _facadeScratchAmber.set('#f5a658');
  _facadeScratchAux.set(theme.sandPath);
  _facadeScratchAmber.lerp(_facadeScratchAux, 0.32);
  _facadeScratchAux.set(theme.rimColor);
  _facadeScratchAmber.lerp(_facadeScratchAux, 0.22);

  // Derive soft pastel mauve-lavender upper shadow from theme hemiGround + lavender anchor
  _facadeScratchLav.set('#a594b5');
  _facadeScratchAux.set(theme.hemiGround);
  _facadeScratchLav.lerp(_facadeScratchAux, 0.42);

  // Detect cool frost-like palettes (sun blue >= sun red) so bounce strength softens naturally
  const solarWarmth = THREE.MathUtils.clamp(
    (_facadeScratchHoney.r - _facadeScratchHoney.b + 0.12) / 0.42,
    0.48,
    1.08
  );

  for (let i = 0; i < materials.length; i += 1) {
    const mat = materials[i];
    const uniforms = mat.userData.cozyUniforms as CozySurfaceUniformBag | undefined;
    if (!uniforms || mat.userData.cozySurfaceVariant !== 'cozy_facade') continue;

    uniforms.uCozyEarthColor.value.set(theme.sandPath);
    uniforms.uCozyHoneySun.value.copy(_facadeScratchHoney);
    uniforms.uCozyAmberBounce.value.copy(_facadeScratchAmber);
    uniforms.uCozyLavenderShadow.value.copy(_facadeScratchLav);
    mat.userData.cozyPaletteWarmth = solarWarmth;
    uniforms.uCozyFacadeParams.value.z = THREE.MathUtils.clamp(solarWarmth, 0, 1.8);
  }
}

/**
 * Synchronizes one or more `cozy_facade` architectural materials with the live diurnal
 * sun vector, honey-gold sun color, horizon bounce, and golden-hour factor per frame.
 */
export function syncCozyFacadeMaterialsWithSun(
  materials: readonly THREE.MeshStandardMaterial[],
  sunDirection: THREE.Vector3,
  sunColor: THREE.Color,
  skyBottomColor: THREE.Color,
  goldenFactor: number
): void {
  const clampedGolden = THREE.MathUtils.clamp(goldenFactor, 0, 1);
  const daylightLift = THREE.MathUtils.clamp((sunDirection.y + 0.08) / 0.4, 0, 1);
  const sunWarmth = THREE.MathUtils.clamp(
    (sunColor.r - sunColor.b + 0.14) / 0.44,
    0.45,
    1.12
  );
  const dynamicBounceStrength =
    (0.18 + 0.82 * daylightLift) * (1 + clampedGolden * 0.26) * sunWarmth;

  _facadeScratchHoney.set('#ffe29e').lerp(sunColor, 0.62);
  _facadeScratchAmber.set('#f5a658').lerp(skyBottomColor, 0.2 + clampedGolden * 0.22);

  for (let i = 0; i < materials.length; i += 1) {
    const mat = materials[i];
    const uniforms = mat.userData.cozyUniforms as CozySurfaceUniformBag | undefined;
    if (!uniforms || mat.userData.cozySurfaceVariant !== 'cozy_facade') continue;

    const paletteWarmth =
      typeof mat.userData.cozyPaletteWarmth === 'number'
        ? (mat.userData.cozyPaletteWarmth as number)
        : 1.0;
    uniforms.uCozySunDir.value.copy(sunDirection).normalize();
    uniforms.uCozyHoneySun.value.copy(_facadeScratchHoney);
    uniforms.uCozyAmberBounce.value.copy(_facadeScratchAmber);
    uniforms.uCozyFacadeParams.value.z = THREE.MathUtils.clamp(
      dynamicBounceStrength * paletteWarmth,
      0.14,
      1.48
    );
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
  const needsWorldNormal = useTerrainSplat || variant === 'cozy_facade';
  const groundRefY = options?.groundRefY ?? 0.36;
  const eaveRefHeight = Math.max(1.2, options?.eaveRefHeight ?? 2.32);
  const facadeBounceStrength = THREE.MathUtils.clamp(
    options?.facadeBounceStrength ?? 1.0,
    0,
    1.8
  );

  const uniformBag: CozySurfaceUniformBag = {
    uCozyDetailTex: { value: detailTex },
    uCozyDetailStrength: { value: detailStrength },
    uCozyMossStrength: { value: mossStrength },
    uCozyRockColor: { value: new THREE.Color(options?.rockColor ?? '#9c968b') },
    uCozyEarthColor: { value: new THREE.Color(options?.earthColor ?? '#cca36e') },
    uCozyMossColor: { value: new THREE.Color(options?.mossColor ?? '#607d34') },
    uCozySunDir: { value: new THREE.Vector3(0.48, 0.67, 0.56).normalize() },
    uCozyAmberBounce: {
      value: new THREE.Color(options?.amberBounceColor ?? '#f5a658'),
    },
    uCozyLavenderShadow: {
      value: new THREE.Color(options?.lavenderShadowColor ?? '#a594b5'),
    },
    uCozyHoneySun: {
      value: new THREE.Color(options?.honeySunColor ?? '#ffe29e'),
    },
    uCozyFacadeParams: {
      value: new THREE.Vector3(groundRefY, eaveRefHeight, facadeBounceStrength),
    },
  };

  material.userData.cozySurfaceVariant = variant;
  material.userData.cozyTerrainSplat = useTerrainSplat;
  material.userData.cozyPainterlyTexture = detailTex;
  material.userData.cozyUniforms = uniformBag;
  // Key strictly by structural shader topology (variant + terrain splat).
  // detailStrength and mossStrength are live GLSL uniforms, not #defines,
  // so sharing the compiled WebGL program cuts shader compilations from ~18 to <= 6.
  material.customProgramCacheKey = () =>
    `perceptron-cozy-surface:${variant}:${useTerrainSplat ? 'splat' : 'base'}`;

  const vertCommon = buildVertexCommon(useTerrainSplat, needsWorldNormal);
  const vertAssign = buildVertexAssign(useTerrainSplat, needsWorldNormal);
  const fragCommon = buildFragmentCommon(variant, useTerrainSplat, needsWorldNormal);
  const fragCode = buildFragmentInjection(variant, useTerrainSplat);
  const lightsEndCode = buildLightsEndInjection(variant);

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCozyDetailTex = uniformBag.uCozyDetailTex;
    shader.uniforms.uCozyDetailStrength = uniformBag.uCozyDetailStrength;
    shader.uniforms.uCozyMossStrength = uniformBag.uCozyMossStrength;
    shader.uniforms.uCozyRockColor = uniformBag.uCozyRockColor;
    shader.uniforms.uCozyEarthColor = uniformBag.uCozyEarthColor;
    shader.uniforms.uCozyMossColor = uniformBag.uCozyMossColor;
    if (variant === 'cozy_facade') {
      shader.uniforms.uCozySunDir = uniformBag.uCozySunDir;
      shader.uniforms.uCozyAmberBounce = uniformBag.uCozyAmberBounce;
      shader.uniforms.uCozyLavenderShadow = uniformBag.uCozyLavenderShadow;
      shader.uniforms.uCozyHoneySun = uniformBag.uCozyHoneySun;
      shader.uniforms.uCozyFacadeParams = uniformBag.uCozyFacadeParams;
    }

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertCommon}`)
      .replace('#include <project_vertex>', `${vertAssign}\n#include <project_vertex>`);

    let nextFrag = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragCommon}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${fragCode}`);

    if (lightsEndCode.length > 0) {
      nextFrag = nextFrag.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>\n${lightsEndCode}`
      );
    }

    shader.fragmentShader = nextFrag;
  };

  material.needsUpdate = true;
  return material;
}

export interface ScopedMatteMaterialSpec {
  readonly color?: THREE.ColorRepresentation;
  readonly roughness?: number;
  readonly metalness?: number;
  readonly flatShading?: boolean;
  readonly vertexColors?: boolean;
  readonly side?: THREE.Side;
  readonly emissive?: THREE.ColorRepresentation;
  readonly emissiveIntensity?: number;
  readonly transparent?: boolean;
  readonly opacity?: number;
  readonly depthWrite?: boolean;
  readonly polygonOffset?: boolean;
  readonly polygonOffsetFactor?: number;
  readonly polygonOffsetUnits?: number;
}

export interface ScopedMatteMaterialPool {
  get(spec: ScopedMatteMaterialSpec): THREE.MeshStandardMaterial;
  readonly size: number;
}

const _poolColorScratch = new THREE.Color();
const _poolEmissiveScratch = new THREE.Color();

/**
 * Zone/rig-scoped matte MeshStandardMaterial deduplication pool.
 * Eliminates duplicate material instances with identical PBR signatures within a build scope
 * while remaining 100% safe for deterministic disposal (`disposeObject3DTree` deduplicates in a Set).
 */
export function createScopedMatteMaterialPool(): ScopedMatteMaterialPool {
  const cache = new Map<string, THREE.MeshStandardMaterial>();

  return {
    get(spec: ScopedMatteMaterialSpec): THREE.MeshStandardMaterial {
      const colorHex =
        spec.color !== undefined
          ? _poolColorScratch.set(spec.color).getHexString()
          : 'ffffff';
      const roughness = spec.roughness ?? 0.9;
      const metalness = spec.metalness ?? 0;
      const flatShading = spec.flatShading ?? true;
      const vertexColors = spec.vertexColors ?? false;
      const side = spec.side ?? THREE.FrontSide;
      const emissiveHex =
        spec.emissive !== undefined
          ? _poolEmissiveScratch.set(spec.emissive).getHexString()
          : '000000';
      const emissiveIntensity = spec.emissiveIntensity ?? 0;
      const transparent = spec.transparent ?? false;
      const opacity = spec.opacity ?? 1;
      const depthWrite = spec.depthWrite ?? true;
      const polygonOffset = spec.polygonOffset ?? false;
      const polygonOffsetFactor = spec.polygonOffsetFactor ?? 0;
      const polygonOffsetUnits = spec.polygonOffsetUnits ?? 0;

      const key = `${colorHex}|${roughness.toFixed(2)}|${metalness.toFixed(2)}|${flatShading ? 1 : 0}|${vertexColors ? 1 : 0}|${side}|${emissiveHex}|${emissiveIntensity.toFixed(2)}|${transparent ? 1 : 0}|${opacity.toFixed(2)}|${depthWrite ? 1 : 0}|${polygonOffset ? 1 : 0}|${polygonOffsetFactor}|${polygonOffsetUnits}`;

      const existing = cache.get(key);
      if (existing) {
        return existing;
      }

      const mat = new THREE.MeshStandardMaterial({
        color: spec.color ?? '#ffffff',
        roughness,
        metalness,
        flatShading,
        vertexColors,
        side,
        emissive: spec.emissive ?? '#000000',
        emissiveIntensity,
        transparent,
        opacity,
        depthWrite,
        polygonOffset,
        polygonOffsetFactor,
        polygonOffsetUnits,
      });
      cache.set(key, mat);
      return mat;
    },
    get size(): number {
      return cache.size;
    },
  };
}

const _bakeColorScratch = new THREE.Color();

/**
 * Bakes a uniform linear vertex color onto a BufferGeometry (converting to non-indexed
 * and stripping unused uv attributes if requested) so multiple solid-color matte meshes
 * can be merged into a single vertex-colored draw call with zero visual loss.
 */
export function bakeSolidColorToGeometry(
  source: THREE.BufferGeometry,
  color: THREE.ColorRepresentation
): THREE.BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source.clone();
  if (geo.getAttribute('uv')) {
    geo.deleteAttribute('uv');
  }
  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }
  const pos = geo.getAttribute('position');
  _bakeColorScratch.set(color);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    colors[i * 3] = _bakeColorScratch.r;
    colors[i * 3 + 1] = _bakeColorScratch.g;
    colors[i * 3 + 2] = _bakeColorScratch.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}
