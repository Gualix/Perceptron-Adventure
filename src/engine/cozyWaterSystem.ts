import * as THREE from 'three';
import type { DioramaPaletteTheme } from './dioramaProps';

/**
 * Official 5-swatch Cozy Water Palette from the PERCEPTRON water art reference:
 * - Turquesa clara: crystal-clear shallow rims & sunlit current
 * - Azul natural: vibrant mid-depth river, lake & pond body
 * - Azul profundo: deep Remanso lagoon core & basins
 * - Verde acuático: translucent shallow emerald tint over visible submerged stones
 * - Espuma (blanco suave): delicate shoreline lace, rapids crests & waterfall plumes
 */
export const COZY_WATER_PALETTE = {
  turquesaClara: '#12dae6',
  azulNatural: '#1696e4',
  azulProfundo: '#0d4fa6',
  verdeAcuatico: '#169e8e',
  espumaBlanca: '#f2f8fa',
} as const;

export interface ResolvedCozyWaterPalette {
  readonly shallow: THREE.Color;
  readonly mid: THREE.Color;
  readonly deep: THREE.Color;
  readonly aquaticGreen: THREE.Color;
  readonly sky: THREE.Color;
  readonly foam: THREE.Color;
  readonly sun: THREE.Color;
  readonly fog: THREE.Color;
}

export interface CozyWaterUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  readonly uTime: { value: number };
  readonly uShallowColor: { value: THREE.Color };
  readonly uMidColor: { value: THREE.Color };
  readonly uDeepColor: { value: THREE.Color };
  readonly uAquaticGreen: { value: THREE.Color };
  readonly uSkyColor: { value: THREE.Color };
  readonly uFoamColor: { value: THREE.Color };
  readonly uSunColor: { value: THREE.Color };
  readonly uSunDir: { value: THREE.Vector3 };
  readonly uFogColor: { value: THREE.Color };
  readonly uFogNear: { value: number };
  readonly uFogFar: { value: number };
  readonly uGoldenFactor: { value: number };
  readonly uFlowSpeed: { value: number };
  readonly uReflectionStrength: { value: number };
  readonly uPlungeFadeEnabled: { value: number };
}

export interface CozyWaterMaterialOptions {
  readonly theme: DioramaPaletteTheme;
  readonly customWaterHex?: string;
  readonly flowSpeed?: number;
  readonly reflectionStrength?: number;
  readonly plungeFadeEnabled?: boolean;
  readonly fogNear?: number;
  readonly fogFar?: number;
}

export interface CozyWaterMaterialHandle {
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: CozyWaterUniforms;
  update(elapsed: number, reducedMotion: boolean): void;
  applyPalette(theme: DioramaPaletteTheme, customWaterHex?: string): void;
  updateSolarLighting(
    sunDirection: THREE.Vector3,
    sunColor: THREE.Color,
    skyBottomColor: THREE.Color,
    fogColor: THREE.Color,
    goldenFactor: number
  ): void;
}

export interface CozyWaterfallSplashRibbonSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly height: number;
  readonly rotY: number;
  readonly pitchX: number;
  readonly seed: number;
}

export type CozyWaterfallMouthStyle = 'stone_sluice_arch' | 'mossy_rock_lip';

export interface CozyWaterfallMouthOptions {
  readonly style: CozyWaterfallMouthStyle;
  readonly x: number;
  readonly waterY: number;
  readonly z: number;
  readonly flowAngleY: number;
  readonly spanWidth?: number;
  readonly seed?: number;
}

export interface CozyWaterfallSprayOptions {
  readonly x: number;
  readonly waterY: number;
  readonly z: number;
  readonly flowAngleY: number;
  readonly spanWidth?: number;
  readonly plungeDepth?: number;
  readonly seed?: number;
}

export interface CozyWaterfallSplashHandle {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  update(elapsed: number, reducedMotion: boolean): void;
  applyPalette(theme: DioramaPaletteTheme): void;
  updateSolarLighting(sunColor: THREE.Color, goldenFactor: number): void;
}

/**
 * Computes `flowAngleY` so local `+Z` points along the downstream world direction `(dx, dz)`.
 */
export function resolveWaterfallFlowAngleY(dx: number, dz: number): number {
  return Math.atan2(dx, dz);
}

/**
 * Resolves the 5-swatch Cozy Water Palette cleanly across Adventure, Dusk, Frost,
 * and Generated World custom biome water tints without muddying transparency.
 */
export function resolveCozyWaterPalette(
  theme: DioramaPaletteTheme,
  customWaterHex?: string
): ResolvedCozyWaterPalette {
  const sandCol = new THREE.Color(theme.sandPath);
  const skyTopCol = new THREE.Color(theme.skyTop);
  const skyBotCol = new THREE.Color(theme.skyBottom);
  const isFrost = sandCol.b > sandCol.r;
  const isDusk =
    !isFrost && skyTopCol.b - skyTopCol.r < 0.25 && skyBotCol.r > skyBotCol.b + 0.08;

  const shallow = new THREE.Color('#22e0ea');
  const mid = new THREE.Color('#1fa6ea');
  const deep = new THREE.Color('#1368be');
  const aquaticGreen = new THREE.Color('#28c4b4');
  const foam = new THREE.Color(COZY_WATER_PALETTE.espumaBlanca);

  if (isFrost) {
    shallow.set('#6ae6f4');
    mid.set('#3eaee8');
    deep.set('#1f66b4');
    aquaticGreen.set('#44c6c0');
    foam.set('#f5fbff');
  } else if (isDusk) {
    shallow.set('#30cedc');
    mid.set('#268cd0');
    deep.set('#18509a');
    aquaticGreen.set('#2ba49a');
    foam.set('#fdf3eb');
  }

  if (customWaterHex) {
    const custom = new THREE.Color(customWaterHex);
    const hsl = { h: 0, s: 0, l: 0 };
    custom.getHSL(hsl);
    // Keep water luminous and vibrant while harmonizing exotic biomes (e.g., glacial, thermo, data)
    shallow.lerp(custom.clone().offsetHSL(0, 0.05, 0.18), 0.24);
    mid.lerp(custom, 0.36);
    deep.lerp(custom.clone().multiplyScalar(0.62), 0.36);
    aquaticGreen.lerp(custom.clone().offsetHSL(-0.04, 0, 0.06), 0.22);
  }

  const sky = new THREE.Color(theme.skyBottom)
    .lerp(new THREE.Color(theme.skyMid), 0.42)
    .lerp(new THREE.Color('#9adfff'), isDusk ? 0.15 : 0.32);
  const sun = new THREE.Color(theme.sunColor);
  const fog = new THREE.Color(theme.fogColor);

  return { shallow, mid, deep, aquaticGreen, sky, foam, sun, fog };
}

/**
 * Builds the unified PERCEPTRON Cozy Stylized Water ShaderMaterial:
 * - Luminous, crystal-clear 4-tone depth transition (aquatic green -> turquoise -> sky blue -> serene lagoon blue)
 * - Soft, monochrome wide-cell Voronoi caustics (`causticPattern`) gently broken into sunlit shallow pools (0 RGB split)
 * - Clear shallow transparency so submerged pebbles and riverbeds read naturally underneath
 * - Silky Fresnel sky/cloud/canopy band reflections + subtle golden sunset corridor & `softWaveSparkle`
 * - Feathered natural shoreline with delicate broken foam wisps and aerated multi-stream waterfall curtains
 */
export function createCozyWaterMaterial(
  options: CozyWaterMaterialOptions
): CozyWaterMaterialHandle {
  const {
    theme,
    customWaterHex,
    flowSpeed = 1.0,
    reflectionStrength = 1.0,
    plungeFadeEnabled = false,
    fogNear = 52.0,
    fogFar = 148.0,
  } = options;

  const pal = resolveCozyWaterPalette(theme, customWaterHex);

  const uniforms: CozyWaterUniforms = {
    uTime: { value: 0 },
    uShallowColor: { value: pal.shallow },
    uMidColor: { value: pal.mid },
    uDeepColor: { value: pal.deep },
    uAquaticGreen: { value: pal.aquaticGreen },
    uSkyColor: { value: pal.sky },
    uFoamColor: { value: pal.foam },
    uSunColor: { value: pal.sun },
    uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
    uFogColor: { value: pal.fog },
    uFogNear: { value: fogNear },
    uFogFar: { value: fogFar },
    uGoldenFactor: { value: 0.0 },
    uFlowSpeed: { value: flowSpeed },
    uReflectionStrength: { value: reflectionStrength },
    uPlungeFadeEnabled: { value: plungeFadeEnabled ? 1.0 : 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlowSpeed;

      attribute float aWaterDepth;
      attribute float aBankEdge;
      attribute vec2 aFlowUv;
      attribute float aCascade;

      varying float vDepth;
      varying float vBankEdge;
      varying vec2 vFlowUv;
      varying float vCascade;
      varying vec3 vWorldPos;
      varying float vWaveHeight;

      void main() {
        vec3 pos = position;
        // Soft flowing surface undulation dampened at banks so water stays seamless along earth/rocks
        float shoreMask = smoothstep(0.0, 0.36, aBankEdge);
        float t = uTime * uFlowSpeed;
        float w1 = sin(aFlowUv.x * 1.8 - t * 1.85 + aFlowUv.y * 3.8);
        float w2 = cos(aFlowUv.x * 3.0 - t * 2.5 - aFlowUv.y * 5.8);
        float wave = (w1 * 0.6 + w2 * 0.4) * 0.018 * shoreMask * (1.0 - aCascade * 0.68);
        pos.y += wave;

        vDepth = aWaterDepth;
        vBankEdge = aBankEdge;
        vFlowUv = aFlowUv;
        vCascade = aCascade;
        vWaveHeight = wave;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uMidColor;
      uniform vec3 uDeepColor;
      uniform vec3 uAquaticGreen;
      uniform vec3 uSkyColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform float uGoldenFactor;
      uniform float uFlowSpeed;
      uniform float uReflectionStrength;
      uniform float uPlungeFadeEnabled;

      varying float vDepth;
      varying float vBankEdge;
      varying vec2 vFlowUv;
      varying float vCascade;
      varying vec3 vWorldPos;
      varying float vWaveHeight;

      vec2 cellHash2(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.xx + p3.yz) * p3.zy);
      }

      // Delicate 3x3 Voronoi cellular caustic filament (soft, wide cells, zero harsh white web)
      float voronoiCaustic(vec2 uv, float phase) {
        vec2 n = floor(uv);
        vec2 f = fract(uv);
        float d1 = 8.0;
        float d2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 h = cellHash2(n + g);
            vec2 o = 0.5 + 0.36 * sin(phase * 0.9 + 6.28318 * h);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < d1) {
              d2 = d1;
              d1 = d;
            } else if (d < d2) {
              d2 = d;
            }
          }
        }
        float edge = sqrt(d2) - sqrt(d1);
        float softWeb = 1.0 - smoothstep(0.0, 0.16, edge);
        return pow(clamp(softWeb, 0.0, 1.0), 2.1);
      }

      // Single-layer organically warped Cozy caustics broken up by gentle sunlit patches
      float causticPattern(vec2 uv, float phase) {
        vec2 organicWarp = vec2(
          sin(uv.y * 1.4 + phase * 0.65) * 0.24,
          cos(uv.x * 1.3 - phase * 0.55) * 0.24
        );
        float cell = voronoiCaustic(uv + organicWarp, phase * 0.72);
        // Gentle patch modulation so caustics shimmer organically in sunlit spots rather than forming a uniform grid
        float sunPatch =
          0.52 +
          0.48 *
            sin(uv.x * 0.85 - phase * 0.32 + sin(uv.y * 0.75 + phase * 0.24)) *
            cos(uv.y * 0.78 + phase * 0.26);
        return cell * smoothstep(0.18, 0.92, sunPatch);
      }

      // Deterministic pseudo-random hash for soft dancing micro-glints
      float glintHash(vec2 cell) {
        return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
      }

      float softWaveSparkle(vec2 uv, float phase) {
        vec2 cell = floor(uv);
        vec2 local = fract(uv) - 0.5;
        float h = glintHash(cell);
        vec2 center = (vec2(fract(h * 17.3), fract(h * 31.7)) - 0.5) * 0.44;
        float d = length(local - center);
        float star = smoothstep(0.28, 0.04, d);
        float twinkle = 0.5 + 0.5 * sin(phase * (2.1 + h * 2.2) + h * 6.28318);
        return star * pow(twinkle, 2.6) * smoothstep(0.54, 0.94, h);
      }

      void main() {
        float t = uTime * uFlowSpeed;
        float golden = clamp(uGoldenFactor, 0.0, 1.0);
        vec2 p = vWorldPos.xz;

        // Multi-scale gentle wave field flowing smoothly downstream
        float flowShift = vFlowUv.x * 1.15 - t * 1.35;
        float r1 = sin(flowShift * 2.2 + p.y * 2.4 + sin(p.x * 1.2 + t * 0.75) * 0.65);
        float r2 = cos(p.x * 3.1 - p.y * 2.7 + t * 1.4);
        float r3 = sin((p.x + p.y) * 4.4 - t * 1.85);
        float r4 = cos((p.x * 1.1 - p.y * 1.5) * 3.6 + t * 1.15);

        float calmFactor = 1.0 - vCascade * 0.55;
        vec3 baseN = normalize(vec3(
          (r1 * 0.042 + r2 * 0.032 + r4 * 0.016) * calmFactor,
          1.0,
          (r2 * 0.042 + r3 * 0.026 - r4 * 0.015) * calmFactor
        ));
        vec3 softN = normalize(vec3(
          (r1 * 0.02 + r2 * 0.014) * calmFactor,
          1.0,
          (r2 * 0.02 + r3 * 0.012) * calmFactor
        ));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(baseN, viewDir), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.85);

        // 1. Luminous 4-Tone Cozy Water Gradient (clear turquoise rivers, deep blue reserved for true lagoon cores)
        float shallowZone = smoothstep(0.0, 0.28, vDepth);
        float midZone = smoothstep(0.24, 0.7, vDepth);
        float deepZone = smoothstep(0.64, 1.18, vDepth);

        vec3 waterCol = mix(uAquaticGreen, uShallowColor, shallowZone);
        waterCol = mix(waterCol, uMidColor, midZone);
        waterCol = mix(waterCol, uDeepColor, deepZone);

        // Soft sunlit water-volume glow in clear rivers & coves
        float sunlitDepth = (1.0 - deepZone * 0.75) * (1.0 - vCascade);
        float gentleRippleLift = smoothstep(-0.2, 0.85, r1 * 0.6 + r2 * 0.4) * sunlitDepth;
        waterCol = mix(waterCol, mix(uShallowColor, vec3(0.55, 0.96, 1.0), 0.22), gentleRippleLift * 0.14);

        // 2. Subtle Monochrome Soft Voronoi Caustics (strictly in sunlit shallow/clear areas, 0 RGB aberration)
        vec2 refractShift =
          (baseN.xz * 0.28 - viewDir.xz * (0.14 / max(ndv, 0.42))) * (0.22 + vDepth * 0.45);
        vec2 causticUv =
          p * 0.46 + vec2(vFlowUv.x * 0.12 - t * 0.14, sin(p.x * 0.32) * 0.08) + refractShift;

        float causticVal = causticPattern(causticUv, t * 0.52);
        // Visible mostly in clear shallows and fades smoothly before deep water or bank edge
        float causticMask =
          (1.0 - smoothstep(0.28, 0.76, vDepth)) *
          smoothstep(0.06, 0.24, vBankEdge) *
          (1.0 - vCascade * 0.9);
        vec3 causticTint = mix(
          mix(uShallowColor, vec3(0.84, 0.99, 1.0), 0.48),
          vec3(1.0, 0.92, 0.68),
          golden * 0.72
        );
        waterCol = mix(
          waterCol,
          causticTint,
          clamp(causticVal * causticMask * mix(0.24, 0.3, golden), 0.0, 0.32)
        );

        // 3. Silky Stylized Sky, Soft Cloud Bands & Subtle Shore Canopy Reflections ("Agua con reflejo")
        vec3 reflDir = reflect(-viewDir, softN);
        float cloudWave =
          sin(reflDir.x * 3.8 + p.x * 0.22 + r1 * 0.32 + t * 0.16) *
          cos(reflDir.z * 3.4 + p.y * 0.2 + r2 * 0.28);
        float cloudBand = smoothstep(0.28, 0.84, 0.5 + 0.5 * cloudWave);
        vec3 baseSkyRefl = mix(uSkyColor, vec3(0.94, 0.98, 1.0), cloudBand * 0.38);
        vec3 goldenSkyRefl = mix(baseSkyRefl, vec3(1.0, 0.78, 0.5), golden * 0.5);
        // Subtle green canopy sheen near sheltered banks
        float bankCanopyHint = (1.0 - smoothstep(0.18, 0.68, vBankEdge)) * 0.14 * (1.0 - golden * 0.5);
        vec3 reflCol = mix(goldenSkyRefl, vec3(0.24, 0.68, 0.54), bankCanopyHint);
        float reflWeight = fresnel * mix(0.32, 0.48, golden) * uReflectionStrength * (1.0 - vCascade * 0.72);
        waterCol = mix(waterCol, reflCol, clamp(reflWeight, 0.0, 0.52));

        // 4. Gentle Solar Specular Corridor & Sparse Micro-Sparkles
        vec3 halfVec = normalize(uSunDir + viewDir);
        float ndh = max(dot(baseN, halfVec), 0.0);
        float softNdh = max(dot(softN, halfVec), 0.0);

        float sunCorridor = pow(softNdh, mix(26.0, 11.0, golden)) * mix(0.14, 0.32, golden);
        float waveCrestSpec = smoothstep(0.3, 0.75, pow(ndh, 58.0)) * mix(0.18, 0.38, golden);

        vec2 glintUvA = p * 1.9 + vec2(vFlowUv.x * 0.24 - t * 0.36, t * 0.1) + baseN.xz * 1.2;
        vec2 glintUvB = p * 2.7 - vec2(vFlowUv.x * 0.18 + t * 0.26, -t * 0.14) - baseN.xz * 1.0;
        float sparkleField =
          softWaveSparkle(glintUvA, t) * 0.55 + softWaveSparkle(glintUvB, t * 1.1) * 0.4;
        float glintEnvelope = pow(softNdh, mix(14.0, 5.2, golden)) * (0.4 + 0.6 * fresnel);
        float sparkleMask = smoothstep(0.08, 0.28, vBankEdge) * (1.0 - vCascade * 0.85);
        float goldenSparkles = sparkleField * glintEnvelope * sparkleMask * mix(0.34, 0.88, golden);

        vec3 warmGlintColor = mix(
          uSunColor,
          mix(uSunColor, vec3(1.0, 0.88, 0.56), 0.52),
          golden
        );
        waterCol += warmGlintColor * (sunCorridor + waveCrestSpec);
        waterCol += mix(vec3(0.96, 0.99, 1.0), vec3(1.0, 0.9, 0.62), golden) * goldenSparkles;

        // 5. Soft Natural Shoreline Feathering (broken delicate wisps, zero hard white border) & Aerated Waterfall Curtains
        float shoreBreak =
          0.5 +
          0.5 *
            sin(vFlowUv.x * 2.8 - t * 1.4 + p.x * 1.3) *
            cos(p.y * 1.7 + vFlowUv.x * 1.6);
        float shoreWispMask = smoothstep(0.52, 0.88, shoreBreak);
        float shoreWisp =
          (1.0 - smoothstep(0.02, 0.13, vBankEdge)) *
          smoothstep(0.015, 0.065, vBankEdge) *
          shoreWispMask *
          0.26;

        // Multi-stream vertical aerated blue-white waterfall curtain (matching the reference sheet!)
        float streamBands =
          0.5 + 0.5 * sin(vFlowUv.y * 24.0 + sin(vFlowUv.x * 2.3 - t * 4.6) * 1.45);
        float fineThreads =
          0.5 + 0.5 * cos(vFlowUv.y * 46.0 - sin(vFlowUv.x * 3.6 - t * 6.2) * 1.1);
        float streakFall =
          0.5 + 0.5 * sin(vFlowUv.x * 5.6 - t * 8.1 + streamBands * 2.3);
        float cascadeFoam =
          vCascade *
          (0.4 +
            0.56 *
              smoothstep(
                0.16,
                0.86,
                streamBands * 0.52 + fineThreads * 0.24 + streakFall * 0.44
              ));
        float crestCurl =
          smoothstep(0.28, 0.58, vCascade) * (1.0 - smoothstep(0.68, 0.96, vCascade)) * 0.46;

        float foamAmount = clamp(shoreWisp + cascadeFoam + crestCurl, 0.0, 0.95);
        vec3 tintedFoam = mix(uFoamColor, uFoamColor * vec3(1.0, 0.94, 0.86), golden * 0.55);
        // Aerated sky-turquoise tint beneath bright white cascade foam
        vec3 cascadeBase = mix(uShallowColor, uFoamColor, 0.44);
        waterCol = mix(waterCol, cascadeBase, vCascade * 0.48);
        waterCol = mix(waterCol, tintedFoam, foamAmount);

        // 6. Crystal-Clear Shallow Alpha -> Luminous Mid -> Rich Deep Lagoon (submerged pebbles clearly visible!)
        float edgeFeather = smoothstep(0.0, 0.14, vBankEdge);
        float bodyAlpha = mix(0.2, 0.48, midZone);
        bodyAlpha = mix(bodyAlpha, 0.78, deepZone);
        float glintAlphaBoost = clamp(goldenSparkles * 0.14 + sunCorridor * 0.1, 0.0, 0.12);

        float plungeFade = mix(1.0, smoothstep(-10.2, -5.2, vWorldPos.y), uPlungeFadeEnabled);
        float plungeMist = mix(0.0, 1.0 - smoothstep(-8.8, -3.4, vWorldPos.y), uPlungeFadeEnabled);

        float finalAlpha = clamp(
          (max(bodyAlpha + glintAlphaBoost, foamAmount * 0.86) * edgeFeather +
            vCascade * 0.38) *
            plungeFade,
          0.0,
          0.95
        );

        // Distance horizon fog + optional valley plunge mist integration
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, dist);
        waterCol = mix(waterCol, uFogColor, clamp(max(fogFactor, plungeMist * 0.85), 0.0, 1.0));

        gl_FragColor = vec4(waterCol, finalAlpha);
      }
    `,
  });

  const applyPalette = (nextTheme: DioramaPaletteTheme, nextCustomHex?: string) => {
    const next = resolveCozyWaterPalette(nextTheme, nextCustomHex ?? customWaterHex);
    uniforms.uShallowColor.value.copy(next.shallow);
    uniforms.uMidColor.value.copy(next.mid);
    uniforms.uDeepColor.value.copy(next.deep);
    uniforms.uAquaticGreen.value.copy(next.aquaticGreen);
    uniforms.uSkyColor.value.copy(next.sky);
    uniforms.uFoamColor.value.copy(next.foam);
    uniforms.uSunColor.value.copy(next.sun);
    uniforms.uFogColor.value.copy(next.fog);
  };

  const updateSolarLighting = (
    sunDirection: THREE.Vector3,
    sunColor: THREE.Color,
    skyBottomColor: THREE.Color,
    fogColor: THREE.Color,
    goldenFactor: number
  ) => {
    uniforms.uSunDir.value.copy(sunDirection).normalize();
    uniforms.uSunColor.value.copy(sunColor);
    uniforms.uSkyColor.value.copy(skyBottomColor);
    uniforms.uFogColor.value.copy(fogColor);
    uniforms.uGoldenFactor.value = goldenFactor;
  };

  return {
    material,
    uniforms,
    update(elapsed: number, reducedMotion: boolean) {
      if (reducedMotion) return;
      uniforms.uTime.value = elapsed;
    },
    applyPalette,
    updateSolarLighting,
  };
}

/**
 * Builds a single-draw-call volumetric translucent waterfall crest & splash plume mesh
 * (1 DC, soft animated frothy clouds, ZERO opaque grey polyhedron balls).
 */
export function createCozyWaterfallSplashMesh(
  ribbons: readonly CozyWaterfallSplashRibbonSpec[],
  theme: DioramaPaletteTheme,
  name = 'CozyWaterfallSplashMist'
): CozyWaterfallSplashHandle {
  const positions: number[] = [];
  const uvs: number[] = [];
  const seeds: number[] = [];
  const indices: number[] = [];

  const qMat = new THREE.Matrix4();
  const qEuler = new THREE.Euler();
  const qPos = new THREE.Vector3();
  const qQuat = new THREE.Quaternion();
  const qScale = new THREE.Vector3(1, 1, 1);
  const vTmp = new THREE.Vector3();

  for (const r of ribbons) {
    const baseVertex = positions.length / 3;
    const hw = r.width * 0.5;
    const hh = r.height * 0.5;
    const corners: readonly [number, number, number, number][] = [
      [-hw, -hh, 0, 0],
      [hw, -hh, 1, 0],
      [-hw, hh, 0, 1],
      [hw, hh, 1, 1],
    ];
    qPos.set(r.x, r.y, r.z);
    qEuler.set(r.pitchX, r.rotY, 0, 'YXZ');
    qQuat.setFromEuler(qEuler);
    qMat.compose(qPos, qQuat, qScale);

    for (const [lx, ly, u, v] of corners) {
      vTmp.set(lx, ly, 0).applyMatrix4(qMat);
      positions.push(vTmp.x, vTmp.y, vTmp.z);
      uvs.push(u, v);
      seeds.push(r.seed);
    }
    indices.push(
      baseVertex,
      baseVertex + 1,
      baseVertex + 2,
      baseVertex + 1,
      baseVertex + 3,
      baseVertex + 2
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSpraySeed', new THREE.Float32BufferAttribute(seeds, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const uniforms = {
    uTime: { value: 0 },
    uFoamColor: { value: new THREE.Color(COZY_WATER_PALETTE.espumaBlanca) },
    uTurquoiseTint: { value: new THREE.Color(COZY_WATER_PALETTE.turquesaClara) },
    uSunColor: { value: new THREE.Color(theme.sunColor) },
    uGoldenFactor: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aSpraySeed;
      varying vec2 vUv;
      varying float vSeed;

      void main() {
        vec3 pos = position;
        float sway = sin(uTime * 2.1 + aSpraySeed * 2.3) * 0.075;
        float bob = cos(uTime * 2.4 + aSpraySeed * 1.7) * 0.06;
        pos.x += sway * (0.35 + uv.y * 0.65);
        pos.y += bob * (0.4 + uv.y * 0.6);
        vUv = uv;
        vSeed = aSpraySeed;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uFoamColor;
      uniform vec3 uTurquoiseTint;
      uniform vec3 uSunColor;
      uniform float uGoldenFactor;
      varying vec2 vUv;
      varying float vSeed;

      void main() {
        vec2 c = vUv - vec2(0.5, 0.48);
        float radial = 1.0 - smoothstep(0.14, 0.52, length(c * vec2(1.0, 1.08)));
        float flowT = uTime * 3.1 + vSeed * 2.1;
        float puffA = 0.5 + 0.5 * sin(vUv.x * 11.5 + sin(vUv.y * 6.5 + flowT) * 1.5);
        float puffB = 0.5 + 0.5 * cos(vUv.y * 9.5 + flowT * 1.25 - vUv.x * 7.2);
        float froth = smoothstep(0.2, 0.86, puffA * 0.58 + puffB * 0.42);

        float alpha = radial * (0.34 + 0.48 * froth) * 0.78;
        if (alpha < 0.02) discard;

        vec3 baseCol = mix(uTurquoiseTint, uFoamColor, 0.76 + 0.22 * froth);
        vec3 warmCol = mix(baseCol, baseCol * mix(vec3(1.0), uSunColor, 0.45), clamp(uGoldenFactor, 0.0, 1.0) * 0.65);
        gl_FragColor = vec4(warmCol, clamp(alpha, 0.0, 0.86));
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.renderOrder = 3;

  return {
    mesh,
    material,
    update(elapsed: number, reducedMotion: boolean) {
      if (reducedMotion) return;
      uniforms.uTime.value = elapsed;
    },
    applyPalette(nextTheme: DioramaPaletteTheme) {
      const next = resolveCozyWaterPalette(nextTheme);
      uniforms.uFoamColor.value.copy(next.foam);
      uniforms.uTurquoiseTint.value.copy(next.shallow);
      uniforms.uSunColor.value.copy(next.sun);
    },
    updateSolarLighting(sunColor: THREE.Color, goldenFactor: number) {
      uniforms.uSunColor.value.copy(sunColor);
      uniforms.uGoldenFactor.value = goldenFactor;
    },
  };
}

function waterfallSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function shadeWaterfallMouthPart(
  geo: THREE.BufferGeometry,
  topHex: string,
  midHex: string,
  botHex: string,
  minY: number,
  maxY: number
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.computeVertexNormals();

  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const norm = g.getAttribute('normal') as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);

  const cTop = new THREE.Color(topHex);
  const cMid = new THREE.Color(midHex);
  const cBot = new THREE.Color(botHex);
  const tmp = new THREE.Color();
  const invSpan = 1 / Math.max(0.05, maxY - minY);

  for (let i = 0; i < pos.count; i += 3) {
    const ny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
    const nx = (norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2)) / 3;
    const avgY = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const hT = THREE.MathUtils.clamp((avgY - minY) * invSpan, 0, 1);
    const sunDot = THREE.MathUtils.clamp(ny * 0.72 + nx * 0.24, -1, 1);
    const lightT = THREE.MathUtils.clamp(hT * 0.52 + (sunDot * 0.5 + 0.5) * 0.48, 0, 1);

    if (lightT >= 0.5) {
      tmp.copy(cMid).lerp(cTop, (lightT - 0.5) * 2);
    } else {
      tmp.copy(cBot).lerp(cMid, lightT * 2);
    }

    for (let k = 0; k < 3; k += 1) {
      const idx = (i + k) * 3;
      cols[idx] = tmp.r;
      cols[idx + 1] = tmp.g;
      cols[idx + 2] = tmp.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

function mergeWaterfallMouthParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (const p of parts) {
    totalVerts += p.getAttribute('position').count;
  }
  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const colOut = new Float32Array(totalVerts * 3);

  let cursor = 0;
  for (const p of parts) {
    const pAttr = p.getAttribute('position') as THREE.BufferAttribute;
    const nAttr = p.getAttribute('normal') as THREE.BufferAttribute;
    const cAttr = p.getAttribute('color') as THREE.BufferAttribute;
    posOut.set(pAttr.array as Float32Array, cursor * 3);
    normOut.set(nAttr.array as Float32Array, cursor * 3);
    colOut.set(cAttr.array as Float32Array, cursor * 3);
    cursor += pAttr.count;
    p.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colOut, 3));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/**
 * Sculpts a grounded Cozy Low Poly waterfall outlet mouth in flat-shaded vertex colors:
 * - `'stone_sluice_arch'`: Segmented masonry sluice culvert archway with keystone, voussoirs,
 *   beveled parapet coping, mossy wet abutment piers, and recessed spillway threshold (ideal for
 *   walled village rims like Aldea Brisa).
 * - `'mossy_rock_lip'`: Stratified faceted gorge boulders, overhanging 2-tone moss cushions, and
 *   stepped wet slate spillway ledges (ideal for natural forest streams & procedural islands).
 */
export function buildCozyWaterfallMouthGeometry(
  options: CozyWaterfallMouthOptions
): THREE.BufferGeometry {
  const {
    style,
    x,
    waterY,
    z,
    flowAngleY,
    spanWidth = style === 'stone_sluice_arch' ? 3.2 : 2.8,
    seed = 307,
  } = options;
  const rand = waterfallSeededRand(seed);
  const parts: THREE.BufferGeometry[] = [];
  const halfSpan = Math.max(0.95, spanWidth * 0.5);

  if (style === 'stone_sluice_arch') {
    // 1. Recessed wet slate spillway threshold & stepped lip weir stones below waterY
    const sill = new THREE.BoxGeometry(spanWidth + 0.44, 0.34, 0.92);
    sill.translate(0, -0.32, 0.06);
    parts.push(
      shadeWaterfallMouthPart(sill, '#5c6672', '#444d58', '#2f363f', -0.5, -0.1)
    );

    const lowerDropLedge = new THREE.BoxGeometry(spanWidth + 0.2, 0.62, 0.54);
    lowerDropLedge.translate(0, -0.76, 0.24);
    parts.push(
      shadeWaterfallMouthPart(lowerDropLedge, '#56606c', '#3f4752', '#2b313a', -1.1, -0.4)
    );

    for (const side of [-1, 1] as const) {
      const weirShoulder = new THREE.BoxGeometry(0.46, 0.22, 0.54);
      weirShoulder.translate(side * (halfSpan - 0.18), -0.14, 0.2);
      parts.push(
        shadeWaterfallMouthPart(weirShoulder, '#8bc034', '#638f26', '#44631c', -0.26, 0.0)
      );
    }

    // 2. Left & right dressed masonry abutment piers grounded deep into the cliff rim
    const pierX = halfSpan + 0.42;
    for (const side of [-1, 1] as const) {
      const lowerPlinth = new THREE.BoxGeometry(0.92, 1.32, 1.22);
      lowerPlinth.translate(side * pierX, -0.74, 0.04);
      parts.push(
        shadeWaterfallMouthPart(lowerPlinth, '#7ca832', '#5b8225', '#3e5420', -1.4, -0.05)
      );

      const midAshlar = new THREE.BoxGeometry(0.84, 1.18, 1.1);
      midAshlar.translate(side * pierX, 0.5, 0.02);
      parts.push(
        shadeWaterfallMouthPart(midAshlar, '#b3bcc4', '#8f99a3', '#6e7883', -0.1, 1.12)
      );

      // Decorative ashlar rustication quoins on downstream & upstream pier faces
      for (let q = 0; q < 2; q += 1) {
        const quoin = new THREE.BoxGeometry(0.9, 0.24, 0.96);
        quoin.translate(side * pierX, 0.2 + q * 0.48, 0.02);
        parts.push(
          shadeWaterfallMouthPart(quoin, '#c7cfd6', '#9ba5af', '#77818c', 0.05, 0.9)
        );
      }
    }

    // 3. Segmented 7-voussoir masonry arch ring + proud central keystone spanning cleanly over waterY
    const archSpanR = halfSpan + 0.16;
    const archRise = 0.82;
    const archBaseY = 0.34;
    const voussoirCount = 7;
    for (let v = 0; v < voussoirCount; v += 1) {
      const t = (v + 0.5) / voussoirCount;
      const theta = Math.PI * (1 - t); // PI (left) -> 0 (right)
      const isKeystone = v === 3;
      const vx = Math.cos(theta) * archSpanR;
      const vy = archBaseY + Math.sin(theta) * archRise + (isKeystone ? 0.04 : 0);
      const tangAngle = theta - Math.PI * 0.5;

      const vw = isKeystone ? archSpanR * 0.52 : archSpanR * 0.46;
      const vh = isKeystone ? 0.44 : 0.32;
      const vd = isKeystone ? 1.04 : 0.94;
      const voussoir = new THREE.BoxGeometry(vw, vh, vd);
      voussoir.rotateZ(tangAngle);
      voussoir.translate(vx, vy, 0.02);
      parts.push(
        shadeWaterfallMouthPart(
          voussoir,
          isKeystone ? '#dde4ea' : v % 2 === 0 ? '#c3ccd4' : '#aeb8c2',
          isKeystone ? '#b6c0c9' : v % 2 === 0 ? '#99a3ad' : '#858f99',
          '#69737d',
          archBaseY,
          archBaseY + archRise + 0.3
        )
      );
    }

    // 4. Spandrel masonry backing & continuous beveled parapet coping capstone
    for (const side of [-1, 1] as const) {
      const spandrel = new THREE.BoxGeometry(halfSpan * 0.62, 0.38, 0.84);
      spandrel.translate(side * (halfSpan * 0.66), 1.04, 0.02);
      parts.push(
        shadeWaterfallMouthPart(spandrel, '#b5bec6', '#929ca6', '#727b85', 0.82, 1.25)
      );
    }

    const copingBeam = new THREE.BoxGeometry(spanWidth + 1.88, 0.19, 1.08);
    copingBeam.translate(0, 1.32, 0.02);
    parts.push(
      shadeWaterfallMouthPart(copingBeam, '#dae1e7', '#b4bec7', '#8b959f', 1.2, 1.44)
    );
  } else {
    // `'mossy_rock_lip'`: Stratified wet slate spillway threshold + asymmetric mossy gorge boulders
    const wetSill = new THREE.DodecahedronGeometry(1.0, 0);
    wetSill.scale(halfSpan * 0.96, 0.24, 0.58);
    wetSill.translate(0, -0.24, 0.12);
    parts.push(
      shadeWaterfallMouthPart(wetSill, '#676270', '#4b4754', '#33303a', -0.45, -0.04)
    );

    // Stepped wet cliff ledges behind the plunging water curtain
    for (let step = 0; step < 2; step += 1) {
      const ledge = new THREE.DodecahedronGeometry(0.95, 0);
      ledge.scale(halfSpan * (0.86 - step * 0.14), 0.34, 0.46);
      ledge.rotateY((rand() - 0.5) * 0.24);
      ledge.translate((rand() - 0.5) * 0.22, -0.62 - step * 0.54, 0.28 + step * 0.18);
      parts.push(
        shadeWaterfallMouthPart(ledge, '#766f7a', '#55505c', '#393642', -1.45, -0.3)
      );
    }

    // Flanking faceted gorge boulders + overhanging 2-tone Cozy moss cushions on both banks
    for (const side of [-1, 1] as const) {
      for (let b = 0; b < 3; b += 1) {
        const rx = 0.52 + rand() * 0.24;
        const ry = 0.48 + (b === 0 ? 0.34 : rand() * 0.22);
        const rz = 0.5 + rand() * 0.22;
        const rock = new THREE.DodecahedronGeometry(1.0, 1);
        const rPos = rock.getAttribute('position') as THREE.BufferAttribute;
        const phase = rand() * Math.PI * 2;
        for (let i = 0; i < rPos.count; i += 1) {
          const ux = rPos.getX(i);
          const uy = rPos.getY(i);
          const uz = rPos.getZ(i);
          const facet =
            1.0 + Math.sin(ux * 3.1 + phase) * Math.cos(uz * 2.9 - phase) * 0.14;
          rPos.setXYZ(i, ux * rx * facet, uy * ry * facet, uz * rz * facet);
        }
        const bx = side * (halfSpan + 0.22 + b * 0.34);
        const by = -0.32 + (b === 1 ? 0.22 : -0.06 * b);
        const bz = -0.18 + b * 0.26;
        rock.translate(bx, by, bz);
        parts.push(
          shadeWaterfallMouthPart(rock, '#b2a8ac', '#867d86', '#5c5763', -1.25, 0.65)
        );

        // Lush overhanging moss cap on top of each bank boulder
        const moss = new THREE.IcosahedronGeometry(1.0, 1);
        moss.scale(rx * 0.86, 0.18 + rand() * 0.06, rz * 0.84);
        moss.translate(bx - side * 0.04, by + ry * 0.78, bz + 0.03);
        parts.push(
          shadeWaterfallMouthPart(
            moss,
            '#97ce38',
            '#6da02b',
            '#476d1f',
            by + ry * 0.58,
            by + ry * 1.02
          )
        );
      }
    }
  }

  const merged = mergeWaterfallMouthParts(parts);
  merged.rotateY(flowAngleY);
  merged.translate(x, waterY, z);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Generates layered translucent frothy crest plumes, mid-curtain spray wisps, and wide lower
 * plunge mist clouds aligned to `flowAngleY`, ready for `createCozyWaterfallSplashMesh` (1 DC).
 */
export function buildCozyWaterfallSpraySpecs(
  options: CozyWaterfallSprayOptions
): CozyWaterfallSplashRibbonSpec[] {
  const {
    x,
    waterY,
    z,
    flowAngleY,
    spanWidth = 2.8,
    plungeDepth = 6.2,
    seed = 1.7,
  } = options;

  const sinA = Math.sin(flowAngleY);
  const cosA = Math.cos(flowAngleY);
  const toWorld = (localX: number, localZ: number): [number, number] => [
    x + localX * cosA + localZ * sinA,
    z - localX * sinA + localZ * cosA,
  ];

  const w = Math.max(1.6, spanWidth);
  const specs: CozyWaterfallSplashRibbonSpec[] = [];

  // 1. Frothy crest curl right at the waterfall lip
  const crestConfigs: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ][] = [
    [0, -0.12, 0.42, w * 0.92, 0.95, 0.0, -0.34],
    [-w * 0.24, -0.22, 0.5, w * 0.62, 0.88, 0.28, -0.26],
    [w * 0.24, -0.22, 0.5, w * 0.62, 0.88, -0.28, -0.26],
  ];
  crestConfigs.forEach(([lx, dy, lz, rw, rh, dYaw, pitch], idx) => {
    const [wx, wz] = toWorld(lx, lz);
    specs.push({
      x: wx,
      y: waterY + dy,
      z: wz,
      width: rw,
      height: rh,
      rotY: flowAngleY + dYaw,
      pitchX: pitch,
      seed: seed + idx * 1.13,
    });
  });

  // 2. Aerated mid-curtain spray wisps
  const midConfigs: readonly [number, number, number, number, number, number, number][] =
    [
      [0, -plungeDepth * 0.3, 0.78, w * 0.88, 1.65, 0.0, -0.1],
      [-w * 0.18, -plungeDepth * 0.52, 0.96, w * 0.76, 1.78, 0.36, -0.06],
      [w * 0.18, -plungeDepth * 0.56, 0.98, w * 0.76, 1.78, -0.36, -0.06],
    ];
  midConfigs.forEach(([lx, dy, lz, rw, rh, dYaw, pitch], idx) => {
    const [wx, wz] = toWorld(lx, lz);
    specs.push({
      x: wx,
      y: waterY + dy,
      z: wz,
      width: rw,
      height: rh,
      rotY: flowAngleY + dYaw,
      pitchX: pitch,
      seed: seed + 3.7 + idx * 1.29,
    });
  });

  // 3. Billowing lower plunge mist clouds cushioning the transition into the lower cloud sea
  const plungeConfigs: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ][] = [
    [0, -plungeDepth * 0.84, 1.18, w * 1.32, 2.15, 0.0, -0.18],
    [-w * 0.32, -plungeDepth * 0.94, 1.34, w * 1.08, 1.95, 0.48, -0.24],
    [w * 0.32, -plungeDepth * 0.94, 1.34, w * 1.08, 1.95, -0.48, -0.24],
    [0, -plungeDepth * 1.02, 1.56, w * 1.46, 1.75, 0.0, -0.58],
  ];
  plungeConfigs.forEach(([lx, dy, lz, rw, rh, dYaw, pitch], idx) => {
    const [wx, wz] = toWorld(lx, lz);
    specs.push({
      x: wx,
      y: waterY + dy,
      z: wz,
      width: rw,
      height: rh,
      rotY: flowAngleY + dYaw,
      pitchX: pitch,
      seed: seed + 7.4 + idx * 1.41,
    });
  });

  return specs;
}
