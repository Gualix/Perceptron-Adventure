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

export interface CozyWaterfallSplashHandle {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  update(elapsed: number, reducedMotion: boolean): void;
  applyPalette(theme: DioramaPaletteTheme): void;
  updateSolarLighting(sunColor: THREE.Color, goldenFactor: number): void;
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
  const skyBotCol = new THREE.Color(theme.skyBottom);
  const isFrost = sandCol.b > sandCol.r;
  const isDusk = !isFrost && skyBotCol.r > skyBotCol.b + 0.08;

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
          0.5 + 0.5 * sin(vFlowUv.y * 22.0 + sin(vFlowUv.x * 2.2 - t * 4.4) * 1.4);
        float streakFall =
          0.5 + 0.5 * sin(vFlowUv.x * 5.2 - t * 7.8 + streamBands * 2.2);
        float cascadeFoam =
          vCascade * (0.42 + 0.54 * smoothstep(0.18, 0.86, streamBands * 0.65 + streakFall * 0.5));
        float crestCurl =
          smoothstep(0.32, 0.62, vCascade) * (1.0 - smoothstep(0.68, 0.95, vCascade)) * 0.42;

        float foamAmount = clamp(shoreWisp + cascadeFoam + crestCurl, 0.0, 0.94);
        vec3 tintedFoam = mix(uFoamColor, uFoamColor * vec3(1.0, 0.94, 0.86), golden * 0.55);
        // Aerated sky-turquoise tint beneath bright white cascade foam
        vec3 cascadeBase = mix(uShallowColor, uFoamColor, 0.42);
        waterCol = mix(waterCol, cascadeBase, vCascade * 0.45);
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
