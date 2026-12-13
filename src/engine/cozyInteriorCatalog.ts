/**
 * Reusable Cozy Low Poly Interior Catalog for PERCEPTRON.
 *
 * Powers both playable 3D interiors (Casa de Mito and future buildings) and
 * World Studio's interactive Interior Preview:
 *   1. Procedural matte sRGB CanvasTextures (wide soft-seam honey wood planks,
 *      organic warm plaster with baked vertical/corner AO, scenic outdoor window
 *      vistas reactive to time & weather, 3 geometric rug motifs, Perceptrón
 *      tapestries, embroidered mantel/shelf cloths, framed paintings, woven runners).
 *   2. Scalable Interior Lighting:
 *      - Real localized warm non-shadow-casting PointLights on Medium (2) & High (3)
 *        quality tiers so hearth fire and lanterns physically bathe nearby floors,
 *        furniture, walls, and characters in warm light.
 *      - Automatic 0-PointLight warm-shader fallback on Low quality / Software WebGL.
 *      - Batched soft ambient-occlusion contact shadows under all furniture (1 DC!).
 *      - Lightweight unlit atmospheric shaders (window sunbeams, mullion floor sun
 *        patches, animated multi-layered Low Poly flames, warm lantern glass & halos).
 *   3. Single-draw-call `CozyVertexColorBatch` builder with instant live 5-archetype
 *      recoloring (`ΔGeo = 0`, `ΔTex = 0`) + crafted beveled Low Poly furniture,
 *      volumetric textiles, 3D rug fringes, woven baskets, brass hourglasses,
 *      armillary spheres, painted planters, and hanging macramé baskets.
 */

import * as THREE from 'three';
import type {
  WorldBiomeKind,
  WorldInteriorModuleOverrides,
} from '../../packages/contracts/src/index';
import {
  DEFAULT_INTERIOR_VARIANT_SEED,
  resolveCozyInteriorTheme,
  resolveCozyInteriorVariant,
  resolveInteriorLightingProfile,
  type CozyInteriorLightingProfile,
  type CozyInteriorThemeConfig,
  type CozyInteriorVariantConfig,
  type InteriorArchetypeId,
  type InteriorRugMotifVariant,
} from '../core/cozyInteriorThemes';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import { mergeStaticGeometries, mergeVertexColoredGeometries } from './dioramaProps';

// ============================================================================
// 1. PROCEDURAL sRGB CANVAS TEXTURE GENERATORS (Headless-safe + Deterministic)
// ============================================================================

interface ProceduralCanvasSurface {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
}

function tryCreateCanvas(width: number, height: number): ProceduralCanvasSurface | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }
    return { canvas, ctx };
  } catch {
    return null;
  }
}

function createFallbackColorTexture(hex: string): THREE.DataTexture {
  const c = new THREE.Color(hex);
  const data = new Uint8Array([
    Math.round(c.r * 255),
    Math.round(c.g * 255),
    Math.round(c.b * 255),
    255,
  ]);
  const tex = new THREE.DataTexture(data, 1, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function finalizeCanvasTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Wide, warm honey-amber wooden floorboards with soft low-contrast seams and subtle
 * longitudinal wood grain — eliminates busy repeating grid lines.
 */
export function createCozyWoodPlankTexture(
  theme: CozyInteriorThemeConfig,
  repeatX = 2,
  repeatY = 2
): THREE.Texture {
  const surf = tryCreateCanvas(256, 256);
  if (!surf) {
    return createFallbackColorTexture(theme.woodFloorBase);
  }
  const { canvas, ctx } = surf;
  ctx.fillStyle = theme.woodFloorBase;
  ctx.fillRect(0, 0, 256, 256);

  // Wider planks (2 wide boards per tile) with soft organic bevels
  const plankCols = 2;
  const colW = 256 / plankCols;
  for (let col = 0; col < plankCols; col += 1) {
    const x0 = col * colW;
    const stagger = col * 116;
    for (let seg = -1; seg <= 2; seg += 1) {
      const y0 = seg * 184 + stagger;
      const tintIdx = (col * 2 + seg + 4) % theme.woodFloorPlankTints.length;
      ctx.fillStyle = theme.woodFloorPlankTints[tintIdx];
      ctx.fillRect(x0 + 1, y0 + 1, colW - 2, 182);

      // Gentle soft horizontal bevel gradient across plank width
      const plankGrad = ctx.createLinearGradient(x0, 0, x0 + colW, 0);
      plankGrad.addColorStop(0, 'rgba(255, 240, 212, 0.10)');
      plankGrad.addColorStop(0.28, 'rgba(255, 244, 220, 0.04)');
      plankGrad.addColorStop(0.75, 'rgba(92, 50, 20, 0.03)');
      plankGrad.addColorStop(1, 'rgba(78, 42, 16, 0.11)');
      ctx.fillStyle = plankGrad;
      ctx.fillRect(x0 + 1, y0 + 1, colW - 2, 182);

      // Subtle flowing grain streaks (very soft, painterly matte)
      ctx.fillStyle = 'rgba(255, 236, 204, 0.06)';
      ctx.fillRect(x0 + 14, y0 + 8, colW * 0.24, 166);
      ctx.fillStyle = 'rgba(84, 46, 18, 0.05)';
      ctx.fillRect(x0 + colW * 0.56, y0 + 10, colW * 0.18, 162);

      // Soft plank end join (low contrast, not harsh black)
      ctx.fillStyle = 'rgba(104, 60, 28, 0.26)';
      ctx.fillRect(x0, y0, colW, 2);
      ctx.fillStyle = 'rgba(255, 238, 208, 0.12)';
      ctx.fillRect(x0, y0 + 2, colW, 1.5);
    }
    // Soft longitudinal plank seam
    ctx.fillStyle = 'rgba(96, 54, 24, 0.28)';
    ctx.fillRect(x0, 0, 2, 256);
    ctx.fillStyle = 'rgba(255, 240, 214, 0.12)';
    ctx.fillRect(x0 + 2, 0, 2, 256);
  }

  return finalizeCanvasTexture(canvas, repeatX, repeatY);
}

/**
 * Smooth organic warm plaster with baked vertical & corner Ambient Occlusion.
 * Zero repetitive geometric blotches or synthetic grids.
 */
export function createCozyPlasterTexture(theme: CozyInteriorThemeConfig): THREE.Texture {
  const surf = tryCreateCanvas(256, 256);
  if (!surf) {
    return createFallbackColorTexture(theme.plasterBase);
  }
  const { canvas, ctx } = surf;

  // Vertical AO gradient: soft shadow under ceiling rafters + warm mid wall + gentle baseboard AO
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, theme.plasterWarmShade);
  vGrad.addColorStop(0.16, theme.plasterBase);
  vGrad.addColorStop(0.45, theme.plasterHighlight);
  vGrad.addColorStop(0.84, theme.plasterBase);
  vGrad.addColorStop(1, theme.plasterWarmShade);
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal corner ambient occlusion near timber wall pilasters
  const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
  hGrad.addColorStop(0, 'rgba(116, 78, 46, 0.12)');
  hGrad.addColorStop(0.14, 'rgba(116, 78, 46, 0.0)');
  hGrad.addColorStop(0.86, 'rgba(116, 78, 46, 0.0)');
  hGrad.addColorStop(1, 'rgba(116, 78, 46, 0.12)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Ultra-soft painterly plaster warmth washes (large diffused gradients, zero hard ellipses)
  for (let i = 0; i < 6; i += 1) {
    const cx = 36 + ((i * 67) % 184);
    const cy = 44 + ((i * 53) % 168);
    const r = 56 + (i % 3) * 20;
    const wash = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    wash.addColorStop(
      0,
      i % 2 === 0 ? 'rgba(255, 246, 232, 0.08)' : 'rgba(154, 108, 70, 0.045)'
    );
    wash.addColorStop(1, 'rgba(255, 246, 232, 0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 256, 256);
  }

  return finalizeCanvasTexture(canvas, 1, 1);
}

/**
 * Painted Cozy Low Poly exterior window landscape vista (sky gradient, clouds,
 * distant peaks, rolling green hills & overhanging sunlit foliage) reactive to
 * diurnal phase and weather conditions.
 */
export function createCozyWindowVistaTexture(
  skyTopHex: string,
  skyHorizonHex: string,
  hillMidHex: string,
  hillNearHex: string,
  overcastFactor = 0,
  nightFactor = 0
): THREE.Texture {
  const surf = tryCreateCanvas(256, 192);
  if (!surf) {
    return createFallbackColorTexture(skyHorizonHex);
  }
  const { canvas, ctx } = surf;

  // 1. Atmospheric sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 140);
  skyGrad.addColorStop(0, skyTopHex);
  skyGrad.addColorStop(1, skyHorizonHex);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 256, 192);

  // 2. Warm sun glow or starry dusk accents
  if (nightFactor < 0.45 && overcastFactor < 0.7) {
    const sunGrad = ctx.createRadialGradient(184, 52, 4, 184, 52, 68);
    sunGrad.addColorStop(0, 'rgba(255, 249, 224, 0.82)');
    sunGrad.addColorStop(0.4, 'rgba(255, 224, 152, 0.34)');
    sunGrad.addColorStop(1, 'rgba(255, 224, 152, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 256, 192);
  } else if (nightFactor >= 0.45) {
    ctx.fillStyle = 'rgba(246, 244, 214, 0.85)';
    for (const [sx, sy, sr] of [
      [42, 28, 2],
      [96, 22, 1.8],
      [152, 34, 2.2],
      [212, 26, 2],
      [68, 52, 1.5],
      [196, 56, 1.6],
    ] as const) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Soft stylized low-poly clouds
  ctx.fillStyle =
    nightFactor > 0.5
      ? 'rgba(148, 168, 196, 0.25)'
      : `rgba(255, 250, 238, ${0.58 + overcastFactor * 0.24})`;
  for (const [cx, cy, rw, rh] of [
    [66, 44, 46, 12],
    [84, 38, 28, 10],
    [194, 62, 42, 11],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Distant misty mountain ridge
  ctx.fillStyle = nightFactor > 0.5 ? '#3a4f69' : '#8fb0a2';
  ctx.beginPath();
  ctx.moveTo(0, 150);
  ctx.lineTo(44, 92);
  ctx.lineTo(94, 124);
  ctx.lineTo(154, 78);
  ctx.lineTo(206, 118);
  ctx.lineTo(256, 86);
  ctx.lineTo(256, 192);
  ctx.lineTo(0, 192);
  ctx.closePath();
  ctx.fill();

  // 5. Midground rolling green hills
  ctx.fillStyle = hillMidHex;
  ctx.beginPath();
  ctx.moveTo(0, 148);
  ctx.quadraticCurveTo(64, 112, 134, 144);
  ctx.quadraticCurveTo(198, 116, 256, 142);
  ctx.lineTo(256, 192);
  ctx.lineTo(0, 192);
  ctx.closePath();
  ctx.fill();

  // 6. Sunlit foreground valley meadow
  ctx.fillStyle = hillNearHex;
  ctx.beginPath();
  ctx.moveTo(0, 164);
  ctx.quadraticCurveTo(88, 142, 168, 160);
  ctx.quadraticCurveTo(216, 150, 256, 162);
  ctx.lineTo(256, 192);
  ctx.lineTo(0, 192);
  ctx.closePath();
  ctx.fill();

  // 7. Overhanging sunlit garden tree foliage framing top corners
  ctx.fillStyle = nightFactor > 0.5 ? '#2d4a3a' : '#6ca346';
  for (const [lx, ly, r] of [
    [16, 14, 24],
    [42, 8, 18],
    [238, 16, 26],
    [212, 10, 18],
    [244, 42, 16],
  ] as const) {
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeCanvasTexture(canvas, 1, 1);
}

export function createCozyGeometricRugTexture(
  theme: CozyInteriorThemeConfig,
  variant: 'main' | 'runner' = 'main',
  motif: InteriorRugMotifVariant = 'nested_diamond'
): THREE.Texture {
  const surf = tryCreateCanvas(256, 256);
  if (!surf) {
    return createFallbackColorTexture(theme.rugField);
  }
  const { canvas, ctx } = surf;

  ctx.fillStyle = theme.rugField;
  ctx.fillRect(0, 0, 256, 256);

  // Outer warm terracotta stripe
  ctx.strokeStyle = theme.rugDiamondInner;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 240);

  // Signature wide forest-teal frame border
  ctx.strokeStyle = theme.rugBorder;
  ctx.lineWidth = 18;
  ctx.strokeRect(25, 25, 206, 206);

  // Fine inner ochre pinstripe
  ctx.strokeStyle = theme.rugDiamondOuter;
  ctx.lineWidth = 4;
  ctx.strokeRect(43, 43, 170, 170);

  const drawDiamond = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    fill: string,
    stroke?: string
  ) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  };

  // Corner diamond accents
  for (const [cx, cy] of [
    [54, 54],
    [202, 54],
    [54, 202],
    [202, 202],
  ] as const) {
    drawDiamond(cx, cy, 10, 10, theme.rugDiamondOuter);
  }

  if (variant === 'main') {
    if (motif === 'compass_medallion') {
      drawDiamond(128, 128, 70, 70, theme.rugBorder, theme.rugDiamondOuter);
      drawDiamond(128, 128, 48, 48, theme.rugField);
      drawDiamond(128, 128, 28, 28, theme.rugDiamondInner);
      drawDiamond(128, 128, 13, 13, theme.rugDiamondOuter);
      for (const [dx, dy] of [
        [128, 56],
        [128, 200],
        [56, 128],
        [200, 128],
      ] as const) {
        drawDiamond(dx, dy, 10, 10, theme.rugDiamondInner);
      }
    } else if (motif === 'stepped_border') {
      ctx.strokeStyle = theme.rugDiamondInner;
      ctx.lineWidth = 6;
      ctx.strokeRect(64, 64, 128, 128);
      drawDiamond(128, 128, 56, 62, theme.rugDiamondOuter, theme.rugBorder);
      drawDiamond(128, 128, 34, 38, theme.rugField);
      drawDiamond(128, 128, 18, 20, theme.rugBorder);
    } else {
      // Canonical Image 2 nested geometric diamond motif
      drawDiamond(128, 128, 66, 74, theme.rugDiamondOuter, theme.rugDiamondInner);
      drawDiamond(128, 128, 47, 53, theme.rugField);
      drawDiamond(128, 128, 31, 35, theme.rugBorder);
      drawDiamond(128, 128, 16, 18, theme.rugDiamondOuter);

      for (const [dx, dy] of [
        [128, 52],
        [128, 204],
        [58, 128],
        [198, 128],
      ] as const) {
        drawDiamond(dx, dy, 9, 9, theme.rugBorder);
      }
    }
  } else {
    drawDiamond(128, 128, 54, 58, theme.rugDiamondOuter, theme.rugDiamondInner);
    drawDiamond(128, 128, 34, 38, theme.rugField);
    drawDiamond(128, 128, 18, 20, theme.rugDiamondInner);
  }

  // Subtle woven linen grain
  ctx.fillStyle = 'rgba(72, 46, 24, 0.045)';
  for (let y = 0; y < 256; y += 5) {
    ctx.fillRect(0, y, 256, 1.5);
  }

  return finalizeCanvasTexture(canvas, 1, 1);
}

export function createCozyHeraldicBannerTexture(
  theme: CozyInteriorThemeConfig
): THREE.Texture {
  const surf = tryCreateCanvas(128, 192);
  if (!surf) {
    return createFallbackColorTexture(theme.bannerBg);
  }
  const { canvas, ctx } = surf;

  ctx.fillStyle = theme.bannerBg;
  ctx.fillRect(0, 0, 128, 192);

  ctx.strokeStyle = theme.bannerBorder;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 112, 176);

  ctx.strokeStyle = theme.bannerBorder;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(14, 146);
  ctx.lineTo(64, 176);
  ctx.lineTo(114, 146);
  ctx.stroke();

  ctx.fillStyle = theme.bannerEmblem;
  ctx.strokeStyle = theme.bannerEmblem;
  if (theme.bannerMotif === 'tri_diamond') {
    const drawTri = (cx: number, cy: number, s: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx + s * 0.92, cy + s * 0.65);
      ctx.lineTo(cx - s * 0.92, cy + s * 0.65);
      ctx.closePath();
      ctx.fill();
    };
    drawTri(64, 56, 19);
    drawTri(45, 93, 19);
    drawTri(83, 93, 19);
  } else if (theme.bannerMotif === 'constellation') {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(34, 62);
    ctx.lineTo(64, 42);
    ctx.lineTo(94, 68);
    ctx.lineTo(74, 112);
    ctx.lineTo(42, 102);
    ctx.closePath();
    ctx.stroke();
    for (const [sx, sy] of [
      [34, 62],
      [64, 42],
      [94, 68],
      [74, 112],
      [42, 102],
      [64, 78],
    ] as const) {
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.bannerMotif === 'gear_spark') {
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(64, 80, 24, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillRect(64 + Math.cos(a) * 28 - 5, 80 + Math.sin(a) * 28 - 5, 10, 10);
    }
    ctx.beginPath();
    ctx.arc(64, 80, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme.bannerMotif === 'merchant_scales') {
    ctx.fillRect(60, 44, 8, 72);
    ctx.fillRect(30, 56, 68, 6);
    ctx.fillRect(42, 112, 44, 7);
    ctx.beginPath();
    ctx.arc(38, 86, 13, 0, Math.PI);
    ctx.arc(90, 86, 13, 0, Math.PI);
    ctx.fill();
  } else {
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(26, 56);
    ctx.quadraticCurveTo(46, 48, 64, 60);
    ctx.quadraticCurveTo(82, 48, 102, 56);
    ctx.lineTo(102, 108);
    ctx.quadraticCurveTo(82, 98, 64, 110);
    ctx.quadraticCurveTo(46, 98, 26, 108);
    ctx.closePath();
    ctx.stroke();
    ctx.fillRect(62, 58, 4, 52);
  }

  return finalizeCanvasTexture(canvas, 1, 1);
}

/**
 * Cream embroidered mantel/shelf hanging cloth with Perceptrón emblem & teal border
 * matching Image 2's fireplace mantel runner and bookcase pennant.
 */
export function createCozyMantelClothTexture(
  theme: CozyInteriorThemeConfig
): THREE.Texture {
  const surf = tryCreateCanvas(128, 160);
  if (!surf) {
    return createFallbackColorTexture(theme.parchmentColor);
  }
  const { canvas, ctx } = surf;

  ctx.fillStyle = theme.parchmentColor;
  ctx.fillRect(0, 0, 128, 160);

  // Side accent stripes
  ctx.fillStyle = theme.accentPrimary;
  ctx.fillRect(8, 0, 10, 160);
  ctx.fillRect(110, 0, 10, 160);

  // Bottom chevron accent
  ctx.fillStyle = theme.accentPrimary;
  ctx.beginPath();
  ctx.moveTo(0, 132);
  ctx.lineTo(64, 156);
  ctx.lineTo(128, 132);
  ctx.lineTo(128, 160);
  ctx.lineTo(0, 160);
  ctx.closePath();
  ctx.fill();

  // Central gold tri-triangle Perceptrón embroidery
  ctx.fillStyle = theme.brassColor;
  const drawTri = (cx: number, cy: number, s: number) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s * 0.9, cy + s * 0.65);
    ctx.lineTo(cx - s * 0.9, cy + s * 0.65);
    ctx.closePath();
    ctx.fill();
  };
  drawTri(64, 52, 15);
  drawTri(49, 82, 15);
  drawTri(79, 82, 15);

  return finalizeCanvasTexture(canvas, 1, 1);
}

export function createCozyPaintingTexture(theme: CozyInteriorThemeConfig): THREE.Texture {
  const surf = tryCreateCanvas(128, 128);
  if (!surf) {
    return createFallbackColorTexture(theme.paintingSky);
  }
  const { canvas, ctx } = surf;

  ctx.fillStyle = theme.paintingSky;
  ctx.fillRect(0, 0, 128, 128);

  if (theme.paintingMotif === 'blueprint') {
    ctx.strokeStyle = 'rgba(240, 232, 210, 0.28)';
    ctx.lineWidth = 1.5;
    for (let i = 16; i < 128; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();
    }
    ctx.strokeStyle = theme.paintingFore;
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 30, 76, 68);
    ctx.beginPath();
    ctx.arc(64, 64, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = theme.paintingAccent;
    ctx.beginPath();
    ctx.arc(64, 64, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme.paintingMotif === 'star_chart') {
    ctx.strokeStyle = 'rgba(230, 194, 107, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, 64, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = theme.paintingAccent;
    for (const [sx, sy, sr] of [
      [34, 42, 4],
      [88, 36, 5],
      [64, 64, 6],
      [44, 88, 4],
      [92, 84, 3.5],
    ] as const) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.paintingMotif === 'botanical') {
    ctx.strokeStyle = theme.paintingFore;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, 112);
    ctx.quadraticCurveTo(60, 68, 66, 26);
    ctx.stroke();
    ctx.fillStyle = theme.paintingMid;
    for (const [lx, ly, rot] of [
      [44, 78, -0.6],
      [84, 72, 0.6],
      [46, 50, -0.5],
      [82, 46, 0.5],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(lx, ly, 16, 8, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = theme.paintingAccent;
    ctx.beginPath();
    ctx.arc(66, 26, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme.paintingMotif === 'still_life') {
    ctx.fillStyle = theme.paintingFore;
    ctx.fillRect(0, 88, 128, 40);
    ctx.fillStyle = theme.paintingMid;
    ctx.beginPath();
    ctx.ellipse(54, 74, 18, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.paintingAccent;
    ctx.beginPath();
    ctx.arc(84, 84, 13, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = theme.paintingAccent;
    ctx.beginPath();
    ctx.arc(92, 34, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.paintingMid;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(36, 58);
    ctx.lineTo(74, 96);
    ctx.lineTo(106, 62);
    ctx.lineTo(128, 92);
    ctx.lineTo(128, 128);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = theme.paintingFore;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(24, 84);
    ctx.lineTo(68, 106);
    ctx.lineTo(104, 82);
    ctx.lineTo(128, 102);
    ctx.lineTo(128, 128);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeCanvasTexture(canvas, 1, 1);
}

export function createCozyTableRunnerTexture(
  theme: CozyInteriorThemeConfig
): THREE.Texture {
  const surf = tryCreateCanvas(128, 256);
  if (!surf) {
    return createFallbackColorTexture(theme.accentPrimary);
  }
  const { canvas, ctx } = surf;

  ctx.fillStyle = theme.accentPrimary;
  ctx.fillRect(0, 0, 128, 256);

  ctx.fillStyle = theme.bannerBorder;
  ctx.fillRect(10, 0, 7, 256);
  ctx.fillRect(111, 0, 7, 256);

  // Tri-triangle Perceptrón gold motifs on both hanging ends
  ctx.fillStyle = theme.bannerEmblem;
  for (const cy of [36, 220]) {
    ctx.beginPath();
    ctx.moveTo(64, cy - 15);
    ctx.lineTo(79, cy + 4);
    ctx.lineTo(49, cy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(52, cy + 16);
    ctx.lineTo(62, cy + 28);
    ctx.lineTo(42, cy + 28);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(76, cy + 16);
    ctx.lineTo(86, cy + 28);
    ctx.lineTo(66, cy + 28);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeCanvasTexture(canvas, 1, 1);
}

// ============================================================================
// 2. ATMOSPHERIC SHADERS & CONTACT SHADOWS + SCALABLE LOCAL WARM LIGHT RIG
// ============================================================================

export function createCozyContactShadowShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uShadowColor: { value: new THREE.Color('#2a160a') },
      uOpacity: { value: 0.38 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uShadowColor;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // Soft rounded-box contact ambient occlusion falloff
        vec2 p = abs(vUv - 0.5) * 2.0;
        vec2 q = max(p - vec2(0.56, 0.56), 0.0);
        float d = length(q) / 0.44;
        float ao = smoothstep(1.0, 0.0, d);
        float alpha = ao * ao * uOpacity;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(uShadowColor, alpha);
      }
    `,
  });
}

export interface ContactShadowRectSpec {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly y?: number;
}

/**
 * Merges all furniture & rug floor contact-shadow AO rectangles into ONE draw call!
 */
export function createMergedContactShadowsMesh(
  specs: readonly ContactShadowRectSpec[],
  material: THREE.ShaderMaterial
): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [];
  for (const s of specs) {
    const g = new THREE.PlaneGeometry(s.w, s.d);
    g.rotateX(-Math.PI / 2);
    g.translate(s.x, s.y ?? 0.158, s.z);
    geos.push(g);
  }
  const mesh = new THREE.Mesh(mergeStaticGeometries(geos), material);
  mesh.name = 'cozy_contact_shadows';
  mesh.renderOrder = 1;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return mesh;
}

export function createCozySunbeamShaderMaterial(colorHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: 0.22 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        float verticalFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        float edgeFade = smoothstep(0.0, 0.24, vUv.x) * smoothstep(1.0, 0.76, vUv.x);
        float rayRib = 0.86 + 0.14 * sin(vUv.x * 12.56 + uTime * 0.35);
        float alpha = verticalFade * edgeFade * rayRib * uIntensity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

export function createCozyFloorSunPatchShaderMaterial(
  colorHex: string
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: 0.32 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        float edgeX = smoothstep(0.02, 0.14, vUv.x) * smoothstep(0.98, 0.86, vUv.x);
        float edgeY = smoothstep(0.02, 0.18, vUv.y) * smoothstep(0.98, 0.78, vUv.y);
        float mullionX = smoothstep(0.032, 0.068, abs(vUv.x - 0.5));
        float mullionY = smoothstep(0.032, 0.068, abs(vUv.y - 0.5));
        float falloff = mix(0.45, 1.0, vUv.y);
        float alpha = edgeX * edgeY * mullionX * mullionY * falloff * uIntensity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

export function createCozyFireplaceFlameShaderMaterial(
  coreHex: string,
  outerHex: string
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uCoreColor: { value: new THREE.Color(coreHex) },
      uOuterColor: { value: new THREE.Color(outerHex) },
      uTime: { value: 0 },
      uMotionScale: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uMotionScale;
      varying float vHeight;
      void main() {
        vec3 pos = position;
        float h = clamp((pos.y + 0.12) / 0.62, 0.0, 1.0);
        vHeight = h;
        float wave = sin(uTime * 6.5 + pos.x * 9.0 + pos.z * 7.0) * 0.036 * h * uMotionScale;
        float lick = cos(uTime * 8.2 + pos.z * 11.0) * 0.022 * h * uMotionScale;
        pos.x += wave;
        pos.z += lick;
        pos.y += sin(uTime * 9.0 + pos.x * 5.0) * 0.02 * h * uMotionScale;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreColor;
      uniform vec3 uOuterColor;
      uniform float uTime;
      varying float vHeight;

      void main() {
        float pulse = 0.92 + 0.08 * sin(uTime * 11.0);
        vec3 col = mix(uCoreColor, uOuterColor, smoothstep(0.18, 0.85, vHeight)) * pulse;
        float alpha = smoothstep(1.0, 0.65, vHeight) * 0.94;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createCozyLanternGlowShaderMaterial(
  colorHex: string
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: { value: 0 },
      uWarmth: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uWarmth;
      varying vec2 vUv;

      void main() {
        float candleCore = 1.0 - smoothstep(0.0, 0.65, abs(vUv.y - 0.45));
        float flicker = 0.96 + 0.04 * sin(uTime * 5.4);
        vec3 hotCenter = vec3(1.0, 0.97, 0.84);
        vec3 col = mix(uColor * 0.86, hotCenter, candleCore * 0.58) * flicker * uWarmth;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createCozyWarmHaloShaderMaterial(
  colorHex: string,
  baseOpacity = 0.24
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: baseOpacity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        float dist = length((vUv - 0.5) * 2.0);
        float radial = smoothstep(1.0, 0.0, dist);
        float pulse = 0.93 + 0.07 * sin(uTime * 4.8);
        float alpha = radial * radial * uIntensity * pulse;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Scalable localized interior warm light rig:
 * - High: 3 real non-shadow-casting PointLights (hearth fire, hanging lantern, bedside/mantel)
 * - Medium: 2 real PointLights (hearth fire + hanging lantern)
 * - Low / Software WebGL: 0 active PointLights (all removed from active light group so
 *   scene traverses 0 PointLights on Low and boosts shader halos seamlessly!).
 */
export interface CozyInteriorLocalLightRig {
  readonly group: THREE.Group;
  getActivePointLightCount(): number;
  getProfile(): CozyInteriorLightingProfile;
  applyQuality(quality: RenderQualityPreset, isSoftwareWebGL: boolean): void;
  applyTheme(theme: CozyInteriorThemeConfig): void;
  updateSolar(sunElevation: number, goldenFactor: number): void;
  updateAnimation(elapsed: number, reducedMotion: boolean): void;
}

export function createCozyInteriorLocalLightRig(
  theme: CozyInteriorThemeConfig,
  initialQuality: RenderQualityPreset,
  isSoftwareWebGL: boolean
): CozyInteriorLocalLightRig {
  const group = new THREE.Group();
  group.name = 'cozy_interior_local_lights';

  // Non-shadow-casting localized physically-attenuated warm lights (zero extra shadow passes!)
  const hearthLight = new THREE.PointLight(theme.hearthLightColor, 0, 8.2, 2);
  hearthLight.name = 'interior_light_hearth';
  hearthLight.position.set(-4.35, 1.12, 0.75);
  hearthLight.castShadow = false;

  const lanternLight = new THREE.PointLight(theme.lanternGlow, 0, 9.2, 2);
  lanternLight.name = 'interior_light_central_lantern';
  lanternLight.position.set(0.15, 2.72, -0.55);
  lanternLight.castShadow = false;

  const accentLight = new THREE.PointLight(theme.lanternGlow, 0, 5.8, 2);
  accentLight.name = 'interior_light_bedside_accent';
  accentLight.position.set(-2.62, 1.38, -4.18);
  accentLight.castShadow = false;

  let profile = resolveInteriorLightingProfile(initialQuality, isSoftwareWebGL);
  let warmthMultiplier = 1.0;

  const syncAttachedLights = () => {
    group.clear();
    if (profile.localPointLightCount >= 1) {
      hearthLight.intensity = profile.hearthLightIntensity * warmthMultiplier;
      group.add(hearthLight);
    } else {
      hearthLight.intensity = 0;
    }
    if (profile.localPointLightCount >= 2) {
      lanternLight.intensity = profile.lanternLightIntensity * warmthMultiplier;
      group.add(lanternLight);
    } else {
      lanternLight.intensity = 0;
    }
    if (profile.localPointLightCount >= 3) {
      accentLight.intensity = profile.accentLightIntensity * warmthMultiplier;
      group.add(accentLight);
    } else {
      accentLight.intensity = 0;
    }
  };

  syncAttachedLights();

  return {
    group,
    getActivePointLightCount(): number {
      return profile.localPointLightCount;
    },
    getProfile(): CozyInteriorLightingProfile {
      return profile;
    },
    applyQuality(quality: RenderQualityPreset, nextIsSoftware: boolean): void {
      profile = resolveInteriorLightingProfile(quality, nextIsSoftware);
      syncAttachedLights();
    },
    applyTheme(nextTheme: CozyInteriorThemeConfig): void {
      hearthLight.color.set(nextTheme.hearthLightColor);
      lanternLight.color.set(nextTheme.lanternGlow);
      accentLight.color.set(nextTheme.lanternGlow);
    },
    updateSolar(sunElevation: number, goldenFactor: number): void {
      const daylight = THREE.MathUtils.clamp((sunElevation + 0.08) * 1.45, 0.08, 1.0);
      warmthMultiplier = 0.92 + (1.0 - daylight) * 0.42 + goldenFactor * 0.16;
      if (profile.localPointLightCount >= 1) {
        hearthLight.intensity = profile.hearthLightIntensity * warmthMultiplier;
      }
      if (profile.localPointLightCount >= 2) {
        lanternLight.intensity = profile.lanternLightIntensity * warmthMultiplier;
      }
      if (profile.localPointLightCount >= 3) {
        accentLight.intensity = profile.accentLightIntensity * warmthMultiplier;
      }
    },
    updateAnimation(elapsed: number, reducedMotion: boolean): void {
      if (profile.localPointLightCount === 0) {
        return;
      }
      const flicker = reducedMotion
        ? 1.0
        : 0.94 + Math.sin(elapsed * 7.8) * 0.045 + Math.cos(elapsed * 13.2) * 0.025;
      hearthLight.intensity = profile.hearthLightIntensity * warmthMultiplier * flicker;
      if (profile.localPointLightCount >= 2) {
        const gentle = reducedMotion ? 1.0 : 0.98 + Math.sin(elapsed * 3.1) * 0.02;
        lanternLight.intensity =
          profile.lanternLightIntensity * warmthMultiplier * gentle;
      }
    },
  };
}

// ============================================================================
// 3. SINGLE-DRAW-CALL VERTEX-COLOR BATCHER WITH LIVE 5-ARCHETYPE RECOLORING
// ============================================================================

export type CozyColorRole =
  | 'darkTimber'
  | 'rafterWood'
  | 'sillWood'
  | 'stoneBase'
  | 'stoneAccent'
  | 'shutter'
  | 'curtain'
  | 'accentPrimary'
  | 'accentSecondary'
  | 'bedThrow'
  | 'parchment'
  | 'brass'
  | 'terracotta'
  | 'ceramicLight'
  | 'foliage'
  | 'foliageOlive'
  | 'vine'
  | 'crystal'
  | 'daisyWhite'
  | 'waxRed'
  | 'rope'
  | 'rugFringe';

export function resolveCozyRoleHex(
  role: CozyColorRole,
  theme: CozyInteriorThemeConfig
): string {
  switch (role) {
    case 'darkTimber':
      return theme.darkTimber;
    case 'rafterWood':
      return theme.rafterWood;
    case 'sillWood':
      return theme.sillWood;
    case 'stoneBase':
      return theme.stoneBase;
    case 'stoneAccent':
      return theme.stoneAccent;
    case 'shutter':
      return theme.shutterColor;
    case 'curtain':
      return theme.curtainColor;
    case 'accentPrimary':
      return theme.accentPrimary;
    case 'accentSecondary':
      return theme.accentSecondary;
    case 'bedThrow':
      return theme.bedThrowColor;
    case 'parchment':
      return theme.parchmentColor;
    case 'brass':
      return theme.brassColor;
    case 'terracotta':
      return theme.terracottaColor;
    case 'ceramicLight':
      return theme.ceramicLightColor;
    case 'foliage':
      return theme.foliagePrimary;
    case 'foliageOlive':
      return theme.foliageOlive;
    case 'vine':
      return theme.foliageTrailing;
    case 'crystal':
      return theme.crystalColor;
    case 'daisyWhite':
      return '#f8f4e8';
    case 'waxRed':
      return '#bf473b';
    case 'rope':
      return '#cfb17a';
    case 'rugFringe':
      return theme.rugFringe;
  }
}

export interface CozyBatchedMeshHandle {
  readonly mesh: THREE.Mesh;
  recolor(theme: CozyInteriorThemeConfig): void;
}

/**
 * Creates a chamfered Cozy Low Poly woodworking slab centered at the origin with exact
 * outer dimensions `w × h × d` using `THREE.ExtrudeGeometry` (1-segment crisp bevel).
 */
export function createBeveledSlabGeometry(
  w: number,
  h: number,
  d: number,
  bevel = 0.022
): THREE.BufferGeometry {
  const b = Math.max(0.002, Math.min(bevel, w * 0.22, h * 0.34, d * 0.22));
  const sw = Math.max(0.004, w - b * 2);
  const sd = Math.max(0.004, d - b * 2);
  const innerH = Math.max(0.004, h - b * 2);

  const shape = new THREE.Shape();
  shape.moveTo(-sw / 2, -sd / 2);
  shape.lineTo(sw / 2, -sd / 2);
  shape.lineTo(sw / 2, sd / 2);
  shape.lineTo(-sw / 2, sd / 2);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerH,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: 0,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -innerH / 2);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a faceted 8-sided artisanal turned wooden baluster leg (`y = 0 .. height`)
 * using `THREE.LatheGeometry` with foot pad, lower/upper collar beads, and baluster belly.
 */
export function createTurnedWoodLegGeometry(
  height: number,
  radius = 0.055,
  segments = 8
): THREE.BufferGeometry {
  const h = Math.max(0.06, height);
  const r = Math.max(0.012, radius);
  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(r * 0.84, 0),
    new THREE.Vector2(r * 0.92, h * 0.06),
    new THREE.Vector2(r * 0.62, h * 0.16),
    new THREE.Vector2(r * 0.94, h * 0.24),
    new THREE.Vector2(r * 0.72, h * 0.33),
    new THREE.Vector2(r * 1.04, h * 0.56),
    new THREE.Vector2(r * 0.74, h * 0.74),
    new THREE.Vector2(r * 0.96, h * 0.82),
    new THREE.Vector2(r * 0.92, h * 0.88),
    new THREE.Vector2(r * 1.0, h),
    new THREE.Vector2(0, h),
  ];
  const geo = new THREE.LatheGeometry(profile, Math.max(6, segments));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a chamfered round wooden disc centered at the origin (`y = -h/2 .. +h/2`)
 * for turned cottage stool seats and pedestals.
 */
export function createTurnedDiscGeometry(
  radius: number,
  height: number,
  bevel = 0.018,
  segments = 12
): THREE.BufferGeometry {
  const r = Math.max(0.03, radius);
  const h = Math.max(0.02, height);
  const b = Math.max(0.003, Math.min(bevel, r * 0.25, h * 0.36));
  const half = h / 2;
  const profile = [
    new THREE.Vector2(0, -half),
    new THREE.Vector2(r - b, -half),
    new THREE.Vector2(r, -half + b),
    new THREE.Vector2(r, half - b),
    new THREE.Vector2(r - b, half),
    new THREE.Vector2(0, half),
  ];
  const geo = new THREE.LatheGeometry(profile, Math.max(8, segments));
  geo.computeVertexNormals();
  return geo;
}

export class CozyVertexColorBatch {
  private readonly entries: { role: CozyColorRole; geo: THREE.BufferGeometry }[] = [];

  push(role: CozyColorRole, geo: THREE.BufferGeometry): void {
    this.entries.push({ role, geo });
  }

  pushBox(
    role: CozyColorRole,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    rotX = 0,
    rotZ = 0
  ): void {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotY !== 0) geo.rotateY(rotY);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    geo.translate(x, y, z);
    this.entries.push({ role, geo });
  }

  pushBeveledSlab(
    role: CozyColorRole,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    bevel = 0.022,
    rotY = 0,
    rotX = 0,
    rotZ = 0
  ): void {
    const geo = createBeveledSlabGeometry(w, h, d, bevel);
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotY !== 0) geo.rotateY(rotY);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    geo.translate(x, y, z);
    this.entries.push({ role, geo });
  }

  pushTurnedLeg(
    role: CozyColorRole,
    height: number,
    radius: number,
    x: number,
    yBase: number,
    z: number,
    segments = 8,
    rotX = 0,
    rotZ = 0
  ): void {
    const geo = createTurnedWoodLegGeometry(height, radius, segments);
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    geo.translate(x, yBase, z);
    this.entries.push({ role, geo });
  }

  pushTurnedDisc(
    role: CozyColorRole,
    radius: number,
    height: number,
    x: number,
    y: number,
    z: number,
    bevel = 0.018,
    segments = 12
  ): void {
    const geo = createTurnedDiscGeometry(radius, height, bevel, segments);
    geo.translate(x, y, z);
    this.entries.push({ role, geo });
  }

  pushCylinder(
    role: CozyColorRole,
    rTop: number,
    rBot: number,
    h: number,
    radialSegments: number,
    x: number,
    y: number,
    z: number,
    rotX = 0,
    rotZ = 0,
    rotY = 0
  ): void {
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, radialSegments);
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotY !== 0) geo.rotateY(rotY);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    geo.translate(x, y, z);
    this.entries.push({ role, geo });
  }

  pushCone(
    role: CozyColorRole,
    radius: number,
    height: number,
    radialSegments: number,
    x: number,
    y: number,
    z: number,
    rotX = 0,
    rotY = 0,
    rotZ = 0
  ): void {
    const geo = new THREE.ConeGeometry(radius, height, radialSegments);
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotY !== 0) geo.rotateY(rotY);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    geo.translate(x, y, z);
    this.entries.push({ role, geo });
  }

  pushOcta(
    role: CozyColorRole,
    radius: number,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    rotY = 0
  ): void {
    const geo = new THREE.OctahedronGeometry(radius, 0);
    geo.scale(sx, sy, sz);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(x, y, z);
    this.entries.push({ role, geo });
  }

  pushDodeca(
    role: CozyColorRole,
    radius: number,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    rotY = 0
  ): void {
    const geo = new THREE.DodecahedronGeometry(radius, 0);
    geo.scale(sx, sy, sz);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(x, y, z);
    this.entries.push({ role, geo });
  }

  build(
    material: THREE.MeshStandardMaterial,
    theme: CozyInteriorThemeConfig,
    castShadow: boolean,
    receiveShadow: boolean
  ): CozyBatchedMeshHandle | null {
    if (this.entries.length === 0) {
      return null;
    }
    const runs: { role: CozyColorRole; start: number; count: number }[] = [];
    const prepared: THREE.BufferGeometry[] = [];
    const colorScratch = new THREE.Color();
    let cursor = 0;

    for (const entry of this.entries) {
      const nonIdx = entry.geo.index ? entry.geo.toNonIndexed() : entry.geo.clone();
      entry.geo.dispose();
      const vCount = nonIdx.getAttribute('position').count;
      const colors = new Float32Array(vCount * 3);
      colorScratch.set(resolveCozyRoleHex(entry.role, theme));
      for (let i = 0; i < vCount; i += 1) {
        colors[i * 3] = colorScratch.r;
        colors[i * 3 + 1] = colorScratch.g;
        colors[i * 3 + 2] = colorScratch.b;
      }
      nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      runs.push({ role: entry.role, start: cursor, count: vCount });
      cursor += vCount;
      prepared.push(nonIdx);
    }

    const merged = mergeVertexColoredGeometries(prepared);
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;

    return {
      mesh,
      recolor(nextTheme: CozyInteriorThemeConfig): void {
        const attr = merged.getAttribute('color') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (const run of runs) {
          colorScratch.set(resolveCozyRoleHex(run.role, nextTheme));
          const end = run.start + run.count;
          for (let i = run.start; i < end; i += 1) {
            arr[i * 3] = colorScratch.r;
            arr[i * 3 + 1] = colorScratch.g;
            arr[i * 3 + 2] = colorScratch.b;
          }
        }
        attr.needsUpdate = true;
      },
    };
  }
}

// ============================================================================
// 4. REUSABLE COZY INTERIOR MATERIAL & TEXTURE KIT (5 Archetypes + Seed)
// ============================================================================

export interface CozyInteriorMaterialKit {
  readonly archetype: InteriorArchetypeId;
  readonly biome: WorldBiomeKind | null;
  readonly variant: CozyInteriorVariantConfig;
  readonly matteVertexMat: THREE.MeshStandardMaterial;
  readonly woodFloorMat: THREE.MeshStandardMaterial;
  readonly plankInstancedMat: THREE.MeshStandardMaterial;
  readonly darkTimberMat: THREE.MeshStandardMaterial;
  readonly plasterWallMat: THREE.MeshStandardMaterial;
  readonly crystalMat: THREE.MeshStandardMaterial;
  readonly windowGlassMat: THREE.MeshStandardMaterial;
  readonly windowVistaMat: THREE.MeshStandardMaterial;
  readonly mainRugMat: THREE.MeshStandardMaterial;
  readonly smallRugMat: THREE.MeshStandardMaterial;
  readonly bannerMat: THREE.MeshStandardMaterial;
  readonly mantelClothMat: THREE.MeshStandardMaterial;
  readonly paintingMat: THREE.MeshStandardMaterial;
  readonly tableRunnerMat: THREE.MeshStandardMaterial;
  readonly contactShadowMat: THREE.ShaderMaterial;
  readonly sunbeamMat: THREE.ShaderMaterial;
  readonly floorSunPatchMat: THREE.ShaderMaterial;
  readonly flameMat: THREE.ShaderMaterial;
  readonly lanternGlowMat: THREE.ShaderMaterial;
  readonly hearthHaloMat: THREE.ShaderMaterial;
  getTheme(): CozyInteriorThemeConfig;
  applyArchetype(
    nextArchetype: InteriorArchetypeId,
    nextSeed?: number,
    nextBiome?: WorldBiomeKind | null,
    nextOverrides?: Partial<WorldInteriorModuleOverrides> | null
  ): CozyInteriorThemeConfig;
  updateSolarAtmosphere(
    sunElevation: number,
    goldenFactor: number,
    haloBoost?: number,
    skyHorizonHex?: string,
    overcastFactor?: number
  ): void;
  updateAnimation(elapsed: number, reducedMotion: boolean): void;
  disposeTextures(): void;
}

export function createCozyInteriorMaterialKit(
  initialArchetype: InteriorArchetypeId = 'home',
  initialSeed: number = DEFAULT_INTERIOR_VARIANT_SEED,
  initialBiome: WorldBiomeKind | null = null,
  initialOverrides: Partial<WorldInteriorModuleOverrides> | null = null
): CozyInteriorMaterialKit {
  let activeArchetype = initialArchetype;
  let activeSeed = initialSeed;
  let activeBiome: WorldBiomeKind | null = initialBiome;
  let activeOverrides: Partial<WorldInteriorModuleOverrides> | null = initialOverrides;
  let activeVariant = resolveCozyInteriorVariant(
    activeArchetype,
    activeSeed,
    activeOverrides,
    activeBiome
  );
  let theme = resolveCozyInteriorTheme(activeArchetype, activeBiome);

  let woodTex = createCozyWoodPlankTexture(theme, 2, 2);
  let plankTex = createCozyWoodPlankTexture(theme, 1, 2);
  let plasterTex = createCozyPlasterTexture(theme);
  let vistaTex = createCozyWindowVistaTexture('#8fc7ec', '#f8e6be', '#8cb06c', '#6a9648');
  let mainRugTex = createCozyGeometricRugTexture(
    theme,
    'main',
    activeVariant.rugMotifVariant
  );
  let smallRugTex = createCozyGeometricRugTexture(
    theme,
    'runner',
    activeVariant.rugMotifVariant
  );
  let bannerTex = createCozyHeraldicBannerTexture(theme);
  let mantelClothTex = createCozyMantelClothTexture(theme);
  let paintingTex = createCozyPaintingTexture(theme);
  let runnerTex = createCozyTableRunnerTexture(theme);

  let lastVistaKey = 'day:0';

  // Strict matte PBR standard (roughness >= 0.76, metalness <= 0.12, 0 emissive)
  const matteVertexMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.03,
    flatShading: true,
  });
  const woodFloorMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: woodTex,
    roughness: 0.82,
    metalness: 0.03,
    flatShading: true,
  });
  const plankInstancedMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: plankTex,
    roughness: 0.82,
    metalness: 0.03,
    flatShading: true,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: theme.darkTimber,
    roughness: 0.84,
    metalness: 0.04,
    flatShading: true,
  });
  const plasterWallMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: plasterTex,
    roughness: 0.92,
    metalness: 0.01,
    flatShading: true,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: theme.crystalColor,
    roughness: 0.76,
    metalness: 0.08,
    flatShading: true,
  });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: '#fff5dc',
    roughness: 0.78,
    metalness: 0.02,
    transparent: true,
    opacity: 0.2,
    flatShading: true,
  });
  const windowVistaMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: vistaTex,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
  });
  const mainRugMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: mainRugTex,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const smallRugMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: smallRugTex,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: bannerTex,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
  });
  const mantelClothMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: mantelClothTex,
    roughness: 0.93,
    metalness: 0.0,
    flatShading: true,
  });
  const paintingMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: paintingTex,
    roughness: 0.88,
    metalness: 0.0,
    flatShading: true,
  });
  const tableRunnerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: runnerTex,
    roughness: 0.93,
    metalness: 0.0,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const contactShadowMat = createCozyContactShadowShaderMaterial();
  const sunbeamMat = createCozySunbeamShaderMaterial(theme.sunbeamTint);
  const floorSunPatchMat = createCozyFloorSunPatchShaderMaterial(theme.sunbeamTint);
  const flameMat = createCozyFireplaceFlameShaderMaterial(
    theme.flameCore,
    theme.flameOuter
  );
  const lanternGlowMat = createCozyLanternGlowShaderMaterial(theme.lanternGlow);
  const hearthHaloMat = createCozyWarmHaloShaderMaterial(theme.flameOuter, 0.28);

  const swapTexture = (
    mat: THREE.MeshStandardMaterial,
    prev: THREE.Texture,
    next: THREE.Texture
  ): THREE.Texture => {
    mat.map = next;
    mat.needsUpdate = true;
    prev.dispose();
    return next;
  };

  return {
    get archetype() {
      return activeArchetype;
    },
    get biome() {
      return activeBiome;
    },
    get variant() {
      return activeVariant;
    },
    matteVertexMat,
    woodFloorMat,
    plankInstancedMat,
    darkTimberMat,
    plasterWallMat,
    crystalMat,
    windowGlassMat,
    windowVistaMat,
    mainRugMat,
    smallRugMat,
    bannerMat,
    mantelClothMat,
    paintingMat,
    tableRunnerMat,
    contactShadowMat,
    sunbeamMat,
    floorSunPatchMat,
    flameMat,
    lanternGlowMat,
    hearthHaloMat,
    getTheme() {
      return theme;
    },
    applyArchetype(
      nextArchetype: InteriorArchetypeId,
      nextSeed = activeSeed,
      nextBiome: WorldBiomeKind | null = activeBiome,
      nextOverrides: Partial<WorldInteriorModuleOverrides> | null = activeOverrides
    ): CozyInteriorThemeConfig {
      const nextVariant = resolveCozyInteriorVariant(
        nextArchetype,
        nextSeed,
        nextOverrides,
        nextBiome
      );
      if (
        nextArchetype === activeArchetype &&
        nextSeed === activeSeed &&
        nextBiome === activeBiome &&
        nextVariant.rugMotifVariant === activeVariant.rugMotifVariant
      ) {
        activeOverrides = nextOverrides;
        activeVariant = nextVariant;
        return theme;
      }
      activeArchetype = nextArchetype;
      activeSeed = nextSeed;
      activeBiome = nextBiome;
      activeOverrides = nextOverrides;
      activeVariant = nextVariant;
      theme = resolveCozyInteriorTheme(activeArchetype, activeBiome);

      woodTex = swapTexture(
        woodFloorMat,
        woodTex,
        createCozyWoodPlankTexture(theme, 2, 2)
      );
      plankTex = swapTexture(
        plankInstancedMat,
        plankTex,
        createCozyWoodPlankTexture(theme, 1, 2)
      );
      plasterTex = swapTexture(
        plasterWallMat,
        plasterTex,
        createCozyPlasterTexture(theme)
      );
      mainRugTex = swapTexture(
        mainRugMat,
        mainRugTex,
        createCozyGeometricRugTexture(theme, 'main', activeVariant.rugMotifVariant)
      );
      smallRugTex = swapTexture(
        smallRugMat,
        smallRugTex,
        createCozyGeometricRugTexture(theme, 'runner', activeVariant.rugMotifVariant)
      );
      bannerTex = swapTexture(
        bannerMat,
        bannerTex,
        createCozyHeraldicBannerTexture(theme)
      );
      mantelClothTex = swapTexture(
        mantelClothMat,
        mantelClothTex,
        createCozyMantelClothTexture(theme)
      );
      paintingTex = swapTexture(
        paintingMat,
        paintingTex,
        createCozyPaintingTexture(theme)
      );
      runnerTex = swapTexture(
        tableRunnerMat,
        runnerTex,
        createCozyTableRunnerTexture(theme)
      );

      darkTimberMat.color.set(theme.darkTimber);
      crystalMat.color.set(theme.crystalColor);

      sunbeamMat.uniforms.uColor.value.set(theme.sunbeamTint);
      floorSunPatchMat.uniforms.uColor.value.set(theme.sunbeamTint);
      flameMat.uniforms.uCoreColor.value.set(theme.flameCore);
      flameMat.uniforms.uOuterColor.value.set(theme.flameOuter);
      lanternGlowMat.uniforms.uColor.value.set(theme.lanternGlow);
      hearthHaloMat.uniforms.uColor.value.set(theme.flameOuter);
      return theme;
    },
    updateSolarAtmosphere(
      sunElevation: number,
      goldenFactor: number,
      haloBoost = 1.0,
      skyHorizonHex?: string,
      overcastFactor = 0
    ): void {
      const daylight = THREE.MathUtils.clamp((sunElevation + 0.08) * 1.45, 0.08, 1.0);
      const weatherAtten = 1 - overcastFactor * 0.55;
      sunbeamMat.uniforms.uIntensity.value =
        daylight * weatherAtten * (0.19 + goldenFactor * 0.14);
      floorSunPatchMat.uniforms.uIntensity.value =
        daylight * weatherAtten * (0.28 + goldenFactor * 0.16);

      const nightWarmth = 1.0 + (1.0 - daylight) * 0.28 + goldenFactor * 0.14;
      lanternGlowMat.uniforms.uWarmth.value = nightWarmth;
      hearthHaloMat.uniforms.uIntensity.value =
        (0.22 + (1.0 - daylight) * 0.15 + goldenFactor * 0.08) * haloBoost;

      // Quantize window vista state so we only regenerate the vista texture when time/weather phase changes
      const nightFactor = THREE.MathUtils.clamp(1 - daylight * 1.15, 0, 1);
      const vistaBucket =
        nightFactor > 0.55
          ? 'night'
          : goldenFactor > 0.45
            ? 'golden'
            : overcastFactor > 0.4
              ? 'overcast'
              : 'day';
      const nextVistaKey = `${vistaBucket}:${Math.round(overcastFactor * 2)}`;
      if (nextVistaKey !== lastVistaKey) {
        lastVistaKey = nextVistaKey;
        const skyTop =
          vistaBucket === 'night'
            ? '#24344d'
            : vistaBucket === 'golden'
              ? '#e3a572'
              : vistaBucket === 'overcast'
                ? '#98a9b8'
                : '#7dbde8';
        const skyBot =
          skyHorizonHex ??
          (vistaBucket === 'night'
            ? '#3c506b'
            : vistaBucket === 'golden'
              ? '#fce0a8'
              : vistaBucket === 'overcast'
                ? '#cfd8de'
                : '#f7e6c0');
        const hillMid =
          vistaBucket === 'night'
            ? '#38514b'
            : vistaBucket === 'golden'
              ? '#8da65c'
              : '#7ea862';
        const hillNear =
          vistaBucket === 'night'
            ? '#2c4239'
            : vistaBucket === 'golden'
              ? '#769546'
              : '#629445';
        vistaTex = swapTexture(
          windowVistaMat,
          vistaTex,
          createCozyWindowVistaTexture(
            skyTop,
            skyBot,
            hillMid,
            hillNear,
            overcastFactor,
            nightFactor
          )
        );
      }
    },
    updateAnimation(elapsed: number, reducedMotion: boolean): void {
      const t = reducedMotion ? 0 : elapsed;
      sunbeamMat.uniforms.uTime.value = t;
      flameMat.uniforms.uTime.value = t;
      flameMat.uniforms.uMotionScale.value = reducedMotion ? 0.0 : 1.0;
      lanternGlowMat.uniforms.uTime.value = t;
      hearthHaloMat.uniforms.uTime.value = t;
    },
    disposeTextures(): void {
      woodTex.dispose();
      plankTex.dispose();
      plasterTex.dispose();
      vistaTex.dispose();
      mainRugTex.dispose();
      smallRugTex.dispose();
      bannerTex.dispose();
      mantelClothTex.dispose();
      paintingTex.dispose();
      runnerTex.dispose();
    },
  };
}

// ============================================================================
// 5. MODULAR BEVELED COZY ARCHITECTURE, TEXTILES & PERCEPTRON PROP BUILDERS
// ============================================================================

export interface CozyWindowOptions {
  readonly width: number;
  readonly height: number;
  readonly worldPos: THREE.Vector3;
  readonly worldRotY: number;
  readonly withHerbPot?: boolean;
  readonly withSillCrystal?: boolean;
  readonly withSillBooks?: boolean;
  readonly withHangingVine?: boolean;
  readonly withCurtains?: boolean;
  readonly curtainTieHeight?: number;
}

export function addCozyWindowToBatch(
  batch: CozyVertexColorBatch,
  glassBucket: THREE.BufferGeometry[],
  vistaBucket: THREE.BufferGeometry[],
  opts: CozyWindowOptions
): void {
  const { width, height, worldPos, worldRotY } = opts;
  const border = 0.14;
  // Interior plaster wall sits at local z = -0.02. Project the deep sculpted window box
  // proudly inward (-0.015 .. +0.265) so the sunlit exterior vista sits strictly IN FRONT
  // of the plaster wall with zero occlusion or z-fighting.
  const frameDepth = 0.28;
  const frameCenterZ = 0.125;
  const mWorld = new THREE.Matrix4().compose(
    worldPos,
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), worldRotY),
    new THREE.Vector3(1, 1, 1)
  );

  const pushLocal = (
    role: CozyColorRole | 'glass' | 'vista',
    geo: THREE.BufferGeometry,
    lx: number,
    ly: number,
    lz: number,
    localRotY = 0,
    scale: readonly [number, number, number] = [1, 1, 1],
    localRotZ = 0,
    localRotX = 0
  ) => {
    const euler = new THREE.Euler(localRotX, localRotY, localRotZ);
    const mLocal = new THREE.Matrix4().compose(
      new THREE.Vector3(lx, ly, lz),
      new THREE.Quaternion().setFromEuler(euler),
      new THREE.Vector3(scale[0], scale[1], scale[2])
    );
    geo.applyMatrix4(mLocal);
    geo.applyMatrix4(mWorld);
    if (role === 'glass') {
      glassBucket.push(geo);
    } else if (role === 'vista') {
      vistaBucket.push(geo);
    } else {
      batch.push(role, geo);
    }
  };

  // Deep chamfered timber window box frame + molded overhanging crown lintel
  pushLocal(
    'darkTimber',
    createBeveledSlabGeometry(
      width + border * 2.55,
      border * 1.18,
      frameDepth + 0.06,
      0.018
    ),
    0,
    height / 2 + border * 0.56,
    frameCenterZ + 0.03
  );
  pushLocal(
    'sillWood',
    createBeveledSlabGeometry(width + border * 2.2, 0.042, frameDepth + 0.02, 0.008),
    0,
    height / 2 + border * 0.08,
    frameCenterZ + 0.01
  );
  pushLocal(
    'darkTimber',
    createBeveledSlabGeometry(width + border * 2.0, border, frameDepth, 0.016),
    0,
    -height / 2 - border / 2,
    frameCenterZ
  );
  pushLocal(
    'darkTimber',
    createBeveledSlabGeometry(border, height, frameDepth, 0.016),
    -width / 2 - border / 2,
    0,
    frameCenterZ
  );
  pushLocal(
    'darkTimber',
    createBeveledSlabGeometry(border, height, frameDepth, 0.016),
    width / 2 + border / 2,
    0,
    frameCenterZ
  );

  // Scenic exterior landscape vista recessed cleanly INSIDE the deep timber frame at z = +0.035
  // (full +5.5 cm in front of the interior plaster wall at z = -0.02 -> crisp, never occluded!)
  pushLocal('vista', new THREE.PlaneGeometry(width + 0.02, height + 0.02), 0, 0, 0.035);

  // Translucent warm-tinted window glass (+6 cm in front of vista) & beveled cross mullions
  pushLocal('glass', new THREE.BoxGeometry(width, height, 0.014), 0, 0, 0.095);
  pushLocal(
    'darkTimber',
    createBeveledSlabGeometry(0.068, height, 0.06, 0.012),
    0,
    0,
    0.145
  );
  pushLocal(
    'darkTimber',
    createBeveledSlabGeometry(width, 0.068, 0.06, 0.012),
    0,
    0.02,
    0.145
  );

  // Deep beveled interior windowsill + under-sill dark trim & twin beveled corbel brackets
  const sillCenterY = -height / 2 - border + 0.025;
  pushLocal(
    'sillWood',
    createBeveledSlabGeometry(width + 0.52, 0.11, 0.44, 0.02),
    0,
    sillCenterY,
    0.195
  );
  pushLocal(
    'darkTimber',
    createBeveledSlabGeometry(width + 0.42, 0.044, 0.36, 0.01),
    0,
    sillCenterY - 0.075,
    0.165
  );
  for (const bx of [-width * 0.36, width * 0.36]) {
    pushLocal(
      'darkTimber',
      createBeveledSlabGeometry(0.11, 0.16, 0.24, 0.014),
      bx,
      sillCenterY - 0.16,
      0.16
    );
  }

  // Sculpted louvered shutters composed in each shutter's own local rotated frame so slats,
  // diamond inlay & brass hinges project strictly proud along shutter +Z (zero z-fighting!)
  const shutterW = 0.48;
  const shutterH = height + border * 1.48;
  const shutterThickness = 0.06;
  for (const side of [-1, 1]) {
    const sx = side * (width / 2 + border + shutterW / 2 - 0.02);
    const sRotY = side * -0.14;
    const mShutter = new THREE.Matrix4().compose(
      new THREE.Vector3(sx, 0, 0.245),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sRotY),
      new THREE.Vector3(1, 1, 1)
    );
    const pushShutterPart = (
      role: CozyColorRole,
      geo: THREE.BufferGeometry,
      px: number,
      py: number,
      pz: number,
      rotZ = 0
    ) => {
      if (rotZ !== 0) geo.rotateZ(rotZ);
      geo.translate(px, py, pz);
      geo.applyMatrix4(mShutter);
      geo.applyMatrix4(mWorld);
      batch.push(role, geo);
    };

    // Main beveled shutter board (local z: -0.03 .. +0.03)
    pushShutterPart(
      'shutter',
      createBeveledSlabGeometry(shutterW, shutterH, shutterThickness, 0.012),
      0,
      0,
      0
    );
    // Horizontal chamfered shutter louver rails strictly proud of board (+0.031 .. +0.055)
    for (const ly of [-shutterH * 0.3, 0.06, shutterH * 0.32]) {
      pushShutterPart(
        'darkTimber',
        createBeveledSlabGeometry(shutterW * 0.84, 0.048, 0.024, 0.006),
        0,
        ly,
        0.043
      );
    }
    // Signature cream diamond inlay cleanly proud on lower shutter panel (+0.031 .. +0.053)
    pushShutterPart(
      'parchment',
      createBeveledSlabGeometry(0.11, 0.145, 0.022, 0.005),
      0,
      -shutterH * 0.14,
      0.042,
      Math.PI / 4
    );
    // Brass strap hinges cleanly proud along inner shutter edge (+0.031 .. +0.055)
    for (const hy of [-shutterH * 0.32, shutterH * 0.32]) {
      pushShutterPart(
        'brass',
        createBeveledSlabGeometry(0.11, 0.052, 0.024, 0.006),
        -side * (shutterW * 0.42),
        hy,
        0.043
      );
    }
  }

  // Volumetric gathered linen curtains with curved pleats & brass tie-back bands
  if (opts.withCurtains) {
    const rodY = height / 2 + border + 0.16;
    const tieOffset = (opts.curtainTieHeight ?? 0.42) - 0.5;
    pushLocal(
      'brass',
      new THREE.CylinderGeometry(0.024, 0.024, width + 1.18, 6).rotateZ(Math.PI / 2),
      0,
      rodY,
      0.335
    );
    for (const side of [-1, 1]) {
      pushLocal(
        'brass',
        new THREE.OctahedronGeometry(0.058, 0),
        side * (width / 2 + 0.62),
        rodY,
        0.335
      );
      for (const pleat of [-0.042, 0.042]) {
        pushLocal(
          'curtain',
          new THREE.CylinderGeometry(0.072, 0.052, height * 0.58, 6),
          side * (width / 2 - 0.04) + pleat,
          height * 0.18,
          0.315,
          0,
          [1.05, 1, 0.72],
          side * 0.12
        );
      }
      pushLocal(
        'curtain',
        new THREE.CylinderGeometry(0.062, 0.135, height * 0.52, 6),
        side * (width / 2 + 0.04),
        -height * 0.24 + tieOffset * 0.12,
        0.32,
        0,
        [1.15, 1, 0.68],
        side * -0.07
      );
      pushLocal(
        'brass',
        new THREE.CylinderGeometry(0.086, 0.086, 0.048, 6),
        side * (width / 2 + 0.01),
        -height * 0.03 + tieOffset * 0.12,
        0.324,
        0,
        [1.1, 1, 0.75]
      );
    }
  }

  const sillTopY = sillCenterY + 0.055;

  // Flowering potted windowsill herb (terracotta pot + olive/forest leaves + tiny blossoms)
  if (opts.withHerbPot) {
    const potX = -width * 0.3;
    pushLocal(
      'terracotta',
      new THREE.CylinderGeometry(0.108, 0.076, 0.16, 7),
      potX,
      sillTopY + 0.08,
      0.285
    );
    pushLocal(
      'terracotta',
      new THREE.CylinderGeometry(0.122, 0.112, 0.036, 7),
      potX,
      sillTopY + 0.165,
      0.285
    );
    pushLocal(
      'foliage',
      new THREE.DodecahedronGeometry(0.105, 0),
      potX,
      sillTopY + 0.255,
      0.285,
      0,
      [1.15, 0.85, 1.05]
    );
    pushLocal(
      'foliageOlive',
      new THREE.ConeGeometry(0.065, 0.18, 5),
      potX + 0.065,
      sillTopY + 0.325,
      0.265,
      0.4,
      [1, 1, 0.6],
      -0.38
    );
    pushLocal(
      'foliage',
      new THREE.ConeGeometry(0.06, 0.16, 5),
      potX - 0.065,
      sillTopY + 0.315,
      0.295,
      -0.3,
      [1, 1, 0.6],
      0.35
    );
    pushLocal(
      'daisyWhite',
      new THREE.DodecahedronGeometry(0.038, 0),
      potX + 0.03,
      sillTopY + 0.365,
      0.295
    );
    pushLocal(
      'daisyWhite',
      new THREE.DodecahedronGeometry(0.034, 0),
      potX - 0.05,
      sillTopY + 0.355,
      0.285
    );
  }

  if (opts.withSillBooks) {
    const bx = width * 0.24;
    pushLocal(
      'accentPrimary',
      createBeveledSlabGeometry(0.28, 0.055, 0.2, 0.008),
      bx,
      sillTopY + 0.028,
      0.28,
      0.08
    );
    pushLocal(
      'accentSecondary',
      createBeveledSlabGeometry(0.24, 0.05, 0.18, 0.008),
      bx - 0.01,
      sillTopY + 0.082,
      0.28,
      -0.12
    );
  }

  if (opts.withSillCrystal) {
    const cx = width * 0.28;
    pushLocal(
      'darkTimber',
      createBeveledSlabGeometry(0.18, 0.036, 0.16, 0.007),
      cx,
      sillTopY + 0.018,
      0.28
    );
    pushLocal(
      'crystal',
      new THREE.OctahedronGeometry(0.135, 0),
      cx,
      sillTopY + 0.165,
      0.28,
      0.25,
      [0.75, 1.48, 0.75]
    );
    pushLocal(
      'crystal',
      new THREE.OctahedronGeometry(0.08, 0),
      cx - 0.085,
      sillTopY + 0.105,
      0.3,
      -0.35,
      [0.7, 1.2, 0.7],
      0.24
    );
  }

  // Organic connected window hanging vine: continuous curved stem anchored to top lintel
  // + overlapping faceted leaves sprouting cleanly along the stem (zero floating blobs!)
  if (opts.withHangingVine) {
    const vx = width * 0.32;
    const topY = height / 2 + 0.12;
    const vineZ = 0.29;
    const stemPoints: readonly [number, number, number][] = [
      [vx + 0.04, topY + 0.02, vineZ - 0.02],
      [vx - 0.02, topY - 0.12, vineZ],
      [vx + 0.03, topY - 0.28, vineZ + 0.01],
      [vx - 0.03, topY - 0.45, vineZ],
      [vx + 0.01, topY - 0.62, vineZ + 0.005],
      [vx - 0.03, topY - 0.76, vineZ],
    ];
    for (let i = 0; i < stemPoints.length - 1; i += 1) {
      const p0 = new THREE.Vector3(...stemPoints[i]);
      const p1 = new THREE.Vector3(...stemPoints[i + 1]);
      const segVec = p1.clone().sub(p0);
      const segLen = segVec.length();
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      const stemGeo = new THREE.CylinderGeometry(0.014, 0.017, segLen + 0.02, 5);
      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        segVec.normalize()
      );
      stemGeo.applyQuaternion(q);
      stemGeo.translate(mid.x, mid.y, mid.z);
      stemGeo.applyMatrix4(mWorld);
      batch.push('foliage', stemGeo);
    }
    // Lush anchor crown tucked cleanly onto upper lintel
    pushLocal(
      'foliage',
      new THREE.DodecahedronGeometry(0.11, 0),
      vx + 0.02,
      topY + 0.02,
      vineZ - 0.01,
      0.2,
      [1.35, 0.78, 0.72]
    );
    // Paired overlapping teardrop leaves sprouting left & right directly off the stem
    const leafSpecs: readonly [number, number, number, number, CozyColorRole][] = [
      [-0.08, -0.09, 0.088, 0.55, 'vine'],
      [0.08, -0.15, 0.084, -0.5, 'foliageOlive'],
      [-0.06, -0.26, 0.082, 0.45, 'foliage'],
      [0.09, -0.34, 0.078, -0.52, 'vine'],
      [-0.08, -0.45, 0.074, 0.48, 'foliageOlive'],
      [0.07, -0.54, 0.068, -0.44, 'vine'],
      [-0.06, -0.64, 0.064, 0.42, 'foliage'],
      [0.03, -0.75, 0.058, -0.25, 'vine'],
    ];
    for (const [ox, oy, r, rz, role] of leafSpecs) {
      pushLocal(
        role,
        new THREE.ConeGeometry(r * 0.72, r * 1.9, 5),
        vx + ox,
        topY + oy,
        vineZ + 0.01,
        0.22,
        [1.15, 1, 0.34],
        Math.PI + rz
      );
    }
  }
}

/**
 * Adds pitched wooden roof rafters, coffered cross-ties, diagonal timber knee-braces
 * (`ménsulas`) at post junctions, and sloped roof decking to each cutaway wall group.
 */
export function addPitchedRaftersForNorthWall(
  batch: CozyVertexColorBatch,
  wallLength = 12.5,
  wallZ = -5.08,
  eaveY = 3.74
): void {
  const rafterCount = 7;
  for (let i = 0; i < rafterCount; i += 1) {
    const rx = -wallLength * 0.46 + (i / (rafterCount - 1)) * wallLength * 0.92;
    batch.pushBox(
      'rafterWood',
      0.2,
      0.24,
      2.65,
      rx,
      eaveY + 0.44,
      wallZ + 1.18,
      0,
      -0.36,
      0
    );
  }
  // Heavy purlin & tie beam + upper sloped timber ceiling boarding
  batch.pushBox('darkTimber', wallLength + 0.2, 0.2, 0.22, 0, eaveY + 0.56, wallZ + 1.52);
  batch.pushBox(
    'darkTimber',
    wallLength + 0.16,
    0.16,
    0.18,
    0,
    eaveY + 0.88,
    wallZ + 2.38
  );
  batch.pushBox(
    'rafterWood',
    wallLength + 0.2,
    0.08,
    2.78,
    0,
    eaveY + 0.59,
    wallZ + 1.16,
    0,
    -0.36,
    0
  );
  // Diagonal dark-oak knee-braces (`ménsulas`) framing corner & center posts
  for (const [px, side] of [
    [-5.82, 1],
    [-1.8, -1],
    [-1.8, 1],
    [1.55, -1],
    [1.55, 1],
    [5.82, -1],
  ] as const) {
    batch.pushBox(
      'darkTimber',
      0.14,
      0.66,
      0.18,
      px + side * 0.24,
      eaveY - 0.28,
      wallZ + 0.08,
      0,
      0,
      side * -0.78
    );
  }
}

export function addPitchedRaftersForSideWall(
  batch: CozyVertexColorBatch,
  side: -1 | 1,
  wallX: number,
  eaveY = 3.74
): void {
  for (const rz of [-3.6, -1.6, 0.4, 2.4]) {
    batch.pushBox(
      'rafterWood',
      2.05,
      0.2,
      0.2,
      wallX - side * 0.94,
      eaveY + 0.36,
      rz,
      0,
      0,
      side * -0.34
    );
  }
  batch.pushBox('darkTimber', 0.22, 0.2, 8.74, wallX - side * 1.2, eaveY + 0.48, -0.82);
  batch.pushBox(
    'rafterWood',
    2.1,
    0.08,
    8.76,
    wallX - side * 0.92,
    eaveY + 0.48,
    -0.82,
    0,
    0,
    side * -0.34
  );
  // Side knee-braces supporting the top plate
  for (const kz of [-4.6, -1.45, 2.9]) {
    batch.pushBox(
      'darkTimber',
      0.18,
      0.62,
      0.14,
      wallX - side * 0.08,
      eaveY - 0.26,
      kz + (kz < 0 ? 0.22 : -0.22),
      0,
      kz < 0 ? 0.78 : -0.78,
      0
    );
  }
}

export function addPitchedRaftersForSouthWall(
  batch: CozyVertexColorBatch,
  wallLength = 12.5,
  wallZ = 3.45,
  eaveY = 3.74
): void {
  const rafterCount = 7;
  for (let i = 0; i < rafterCount; i += 1) {
    const rx = -wallLength * 0.46 + (i / (rafterCount - 1)) * wallLength * 0.92;
    batch.pushBox(
      'rafterWood',
      0.2,
      0.22,
      2.15,
      rx,
      eaveY + 0.36,
      wallZ - 0.96,
      0,
      0.34,
      0
    );
  }
  batch.pushBox('darkTimber', wallLength + 0.18, 0.2, 0.2, 0, eaveY + 0.46, wallZ - 1.26);
}

/**
 * Adds individual 3D braided fringe tassels along both ends of a woven rug!
 */
export function addRug3DFringesToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yBase: number,
  z: number,
  width: number,
  depth: number,
  tasselCount: number
): void {
  const span = width * 0.92;
  const fringeH = 0.014;
  const fringeY = yBase + fringeH * 0.5;
  for (let i = 0; i < tasselCount; i += 1) {
    const tx = x - span / 2 + (i / Math.max(1, tasselCount - 1)) * span;
    const len = 0.13 + (i % 2) * 0.025;
    batch.pushBox(
      'rugFringe',
      0.055,
      fringeH,
      len,
      tx,
      fringeY,
      z - depth / 2 - len * 0.48
    );
    batch.pushBox(
      'rugFringe',
      0.055,
      fringeH,
      len,
      tx,
      fringeY,
      z + depth / 2 + len * 0.48
    );
  }
}

/**
 * Painted ceramic floor planter (warm cream/terracotta body + geometric gold/terracotta
 * diamond band + sculpted multi-layered olive & forest leaves) matching Image 2!
 */
export function addPaintedCeramicPlanterToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yBase: number,
  z: number,
  scale = 1
): void {
  batch.pushCylinder(
    'ceramicLight',
    0.24 * scale,
    0.17 * scale,
    0.34 * scale,
    8,
    x,
    yBase + 0.17 * scale,
    z
  );
  batch.pushCylinder(
    'terracotta',
    0.262 * scale,
    0.245 * scale,
    0.065 * scale,
    8,
    x,
    yBase + 0.34 * scale,
    z
  );
  // Decorative geometric diamond accents around ceramic body
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    batch.pushOcta(
      'terracotta',
      0.048 * scale,
      x + Math.cos(a) * 0.215 * scale,
      yBase + 0.18 * scale,
      z + Math.sin(a) * 0.215 * scale,
      1,
      1.1,
      0.5,
      -a
    );
  }
  batch.pushCylinder(
    'darkTimber',
    0.21 * scale,
    0.21 * scale,
    0.03 * scale,
    7,
    x,
    yBase + 0.35 * scale,
    z
  );

  // Broad sculpted upright & arching leaves (alternating forest & olive green)
  const leafAngles = [0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4];
  leafAngles.forEach((angle, idx) => {
    const tilt = 0.36 + (idx % 2) * 0.24;
    const len = (0.38 + (idx % 3) * 0.07) * scale;
    const lx = x + Math.cos(angle) * 0.16 * scale;
    const lz = z + Math.sin(angle) * 0.16 * scale;
    const ly = yBase + (0.5 + (idx % 2) * 0.08) * scale;
    const leafGeo = new THREE.ConeGeometry(0.115 * scale, len, 4);
    leafGeo.scale(1.2, 1, 0.36);
    leafGeo.rotateZ(-tilt);
    leafGeo.rotateY(-angle);
    leafGeo.translate(lx, ly, lz);
    batch.push(idx % 2 === 0 ? 'foliage' : 'foliageOlive', leafGeo);
  });
  batch.pushCone(
    'foliage',
    0.105 * scale,
    0.42 * scale,
    5,
    x,
    yBase + 0.66 * scale,
    z,
    0.06,
    0.4,
    0.05
  );
}

/**
 * Woven hanging macramé rope planter suspended from upper beams with cascading foliage
 * matching the corner hanging plant in Image 1/2!
 */
export function addMacrameHangingPlantToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yHook: number,
  z: number,
  dropLen = 1.05
): void {
  const potY = yHook - dropLen;
  // Wooden ceiling hook + 3 braided suspension cords
  batch.pushCylinder('brass', 0.04, 0.04, 0.08, 6, x, yHook - 0.04, z);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const ox = Math.cos(a) * 0.14;
    const oz = Math.sin(a) * 0.14;
    const cord = new THREE.CylinderGeometry(0.016, 0.016, dropLen, 5);
    cord.rotateZ(Math.cos(a) * 0.13);
    cord.rotateX(-Math.sin(a) * 0.13);
    cord.translate(x + ox * 0.52, yHook - dropLen * 0.5, z + oz * 0.52);
    batch.push('rope', cord);
  }
  // Woven terracotta/rope basket pot
  batch.pushCylinder('terracotta', 0.18, 0.13, 0.24, 7, x, potY, z);
  batch.pushCylinder('rope', 0.19, 0.185, 0.045, 7, x, potY + 0.08, z);
  // Lush overhanging leaf crown + 3 connected cascading leafy stems (zero floating leaves)
  batch.pushDodeca('foliage', 0.22, x, potY + 0.18, z, 1.25, 0.78, 1.25);
  for (let t = 0; t < 3; t += 1) {
    const a = (t / 3) * Math.PI * 2 + 0.5;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    batch.pushCylinder(
      'foliage',
      0.014,
      0.016,
      0.56,
      5,
      x + dx * 0.23,
      potY - 0.14,
      z + dz * 0.23
    );
    for (let s = 0; s < 4; s += 1) {
      batch.pushCone(
        s % 2 === 0 ? 'vine' : 'foliageOlive',
        0.072 - s * 0.008,
        0.17 - s * 0.018,
        5,
        x + dx * (0.19 + s * 0.03),
        potY + 0.06 - s * 0.14,
        z + dz * (0.19 + s * 0.03),
        Math.PI,
        a,
        (s % 2 === 0 ? 1 : -1) * 0.34
      );
    }
  }
}

export function addCozyTrailingPlantToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yBase: number,
  z: number,
  dropDirX: number,
  dropDirZ: number,
  scale = 1
): void {
  batch.pushCylinder(
    'terracotta',
    0.16 * scale,
    0.115 * scale,
    0.22 * scale,
    7,
    x,
    yBase + 0.11 * scale,
    z
  );
  batch.pushCylinder(
    'terracotta',
    0.175 * scale,
    0.165 * scale,
    0.04 * scale,
    7,
    x,
    yBase + 0.22 * scale,
    z
  );
  batch.pushDodeca('foliage', 0.19 * scale, x, yBase + 0.29 * scale, z, 1.22, 0.9, 1.18);
  const trailSteps: readonly [number, number, number][] = [
    [0.14, 0.18, 0.125],
    [0.21, 0.03, 0.112],
    [0.24, -0.13, 0.098],
    [0.21, -0.29, 0.086],
    [0.16, -0.44, 0.072],
  ];
  for (let i = 0; i < trailSteps.length; i += 1) {
    const [fwd, dy, r] = trailSteps[i];
    if (i > 0) {
      const [pFwd, pDy] = trailSteps[i - 1];
      const p0 = new THREE.Vector3(
        x + dropDirX * pFwd * scale,
        yBase + pDy * scale,
        z + dropDirZ * pFwd * scale
      );
      const p1 = new THREE.Vector3(
        x + dropDirX * fwd * scale,
        yBase + dy * scale,
        z + dropDirZ * fwd * scale
      );
      const seg = p1.clone().sub(p0);
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      const stem = new THREE.CylinderGeometry(
        0.013 * scale,
        0.016 * scale,
        seg.length() + 0.02 * scale,
        5
      );
      stem.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          seg.normalize()
        )
      );
      stem.translate(mid.x, mid.y, mid.z);
      batch.push('foliage', stem);
    }
    batch.pushDodeca(
      i % 2 === 0 ? 'vine' : 'foliageOlive',
      r * scale,
      x + dropDirX * fwd * scale,
      yBase + dy * scale,
      z + dropDirZ * fwd * scale,
      1.08,
      0.85,
      0.85
    );
  }
}

/**
 * Woven wooden basket filled with stacked split firewood logs (matching Image 2!)
 */
export function addWovenFirewoodBasketToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yBase: number,
  z: number
): void {
  batch.pushBox('sillWood', 0.62, 0.42, 0.64, x, yBase + 0.21, z);
  batch.pushBox('darkTimber', 0.66, 0.06, 0.68, x, yBase + 0.42, z);
  batch.pushBox('darkTimber', 0.66, 0.06, 0.68, x, yBase + 0.05, z);
  // Decorative Perceptrón gold diamond emblem on basket face
  batch.pushBox(
    'brass',
    0.11,
    0.11,
    0.04,
    x + 0.315,
    yBase + 0.22,
    z,
    Math.PI / 2,
    0,
    Math.PI / 4
  );
  // Stacked split logs protruding cleanly from basket top
  for (const [ly, lz, r] of [
    [0.44, z - 0.15, 0.082],
    [0.44, z + 0.02, 0.085],
    [0.44, z + 0.18, 0.078],
    [0.56, z - 0.08, 0.076],
    [0.56, z + 0.09, 0.078],
    [0.66, z + 0.01, 0.072],
  ] as const) {
    batch.pushCylinder(
      'darkTimber',
      r,
      r * 1.04,
      0.56,
      6,
      x,
      yBase + ly,
      lz,
      0,
      Math.PI / 2
    );
    batch.pushCylinder(
      'parchment',
      r * 0.72,
      r * 0.72,
      0.58,
      6,
      x,
      yBase + ly,
      lz,
      0,
      Math.PI / 2
    );
  }
}

/**
 * Crafted brass hourglass with tapered glass bulbs and warm golden sand core (Image 2 bookcase!)
 */
export function addBrassHourglassToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yBase: number,
  z: number,
  scale = 1
): void {
  batch.pushCylinder(
    'brass',
    0.09 * scale,
    0.1 * scale,
    0.03 * scale,
    7,
    x,
    yBase + 0.015 * scale,
    z
  );
  batch.pushCylinder(
    'brass',
    0.1 * scale,
    0.09 * scale,
    0.03 * scale,
    7,
    x,
    yBase + 0.315 * scale,
    z
  );
  for (const sx of [-0.072, 0.072]) {
    batch.pushCylinder(
      'brass',
      0.012 * scale,
      0.012 * scale,
      0.3 * scale,
      5,
      x + sx * scale,
      yBase + 0.165 * scale,
      z
    );
  }
  batch.pushCone(
    'parchment',
    0.068 * scale,
    0.13 * scale,
    6,
    x,
    yBase + 0.095 * scale,
    z
  );
  batch.pushCone(
    'parchment',
    0.068 * scale,
    0.13 * scale,
    6,
    x,
    yBase + 0.235 * scale,
    z,
    Math.PI
  );
  batch.pushCone('brass', 0.048 * scale, 0.07 * scale, 6, x, yBase + 0.065 * scale, z);
}

/**
 * Crafted brass armillary sphere / Perceptrón astrolabe orb (Image 2 bookcase!)
 * Returns an optional warm glowing core geometry to merge into the lantern shader mesh.
 */
export function addArmillaryOrbToBatch(
  batch: CozyVertexColorBatch,
  glowGeos: THREE.BufferGeometry[],
  x: number,
  yBase: number,
  z: number,
  scale = 1
): void {
  batch.pushCylinder(
    'brass',
    0.09 * scale,
    0.12 * scale,
    0.05 * scale,
    7,
    x,
    yBase + 0.025 * scale,
    z
  );
  batch.pushCylinder(
    'brass',
    0.024 * scale,
    0.032 * scale,
    0.08 * scale,
    6,
    x,
    yBase + 0.08 * scale,
    z
  );
  const cy = yBase + 0.22 * scale;
  // Tilted equatorial & meridian brass rings (crafted with thin low-poly torus rings)
  const ringA = new THREE.TorusGeometry(0.13 * scale, 0.016 * scale, 5, 12);
  ringA.rotateX(0.45);
  ringA.translate(x, cy, z);
  batch.push('brass', ringA);
  const ringB = new THREE.TorusGeometry(0.125 * scale, 0.014 * scale, 5, 12);
  ringB.rotateY(Math.PI / 2);
  ringB.rotateZ(0.32);
  ringB.translate(x, cy, z);
  batch.push('brass', ringB);
  const ringC = new THREE.TorusGeometry(0.12 * scale, 0.012 * scale, 5, 12);
  ringC.rotateX(Math.PI / 2);
  ringC.translate(x, cy, z);
  batch.push('brass', ringC);

  // Warm glowing amber inner sphere merged cleanly into lanternGlowMat
  const core = new THREE.OctahedronGeometry(0.082 * scale, 1);
  core.translate(x, cy, z);
  glowGeos.push(core);
}

/**
 * Builds the animated Low Poly multi-layered fireplace flame (merged into 1 flame mesh!)
 * + 1 soft warm hearth halo on the floorboards = only 2 draw calls total!
 */
export function createCozyFireplaceFlameGroup(
  flameMat: THREE.ShaderMaterial,
  hearthHaloMat: THREE.ShaderMaterial,
  x: number,
  y: number,
  z: number
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'cozy_fireplace_flames';
  g.position.set(x, y, z);

  const mainGeo = new THREE.ConeGeometry(0.26, 0.68, 5);
  mainGeo.translate(0, 0.24, 0);
  const leftGeo = new THREE.ConeGeometry(0.16, 0.46, 5);
  leftGeo.rotateX(-0.14);
  leftGeo.translate(0.04, 0.15, -0.19);
  const rightGeo = new THREE.ConeGeometry(0.15, 0.44, 5);
  rightGeo.rotateX(0.16);
  rightGeo.translate(0.04, 0.14, 0.19);
  const centerCore = new THREE.ConeGeometry(0.14, 0.36, 5);
  centerCore.translate(0.06, 0.12, 0.02);

  const flameMesh = new THREE.Mesh(
    mergeStaticGeometries([mainGeo, leftGeo, rightGeo, centerCore]),
    flameMat
  );
  g.add(flameMesh);

  const hearthFloorHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 2.9),
    hearthHaloMat
  );
  hearthFloorHalo.rotation.x = -Math.PI / 2;
  // World y = 0.46 - 0.27 = 0.190 -> strictly clear above floorboards (0.152) and rugs (0.184)
  hearthFloorHalo.position.set(1.05, -0.27, 0);
  g.add(hearthFloorHalo);

  return g;
}

/**
 * Builds the gently swaying Cozy Low Poly hanging timber-and-brass ceiling lantern
 * batched into just 3 draw calls (1 merged frame + 1 glowing glass + 1 warm halo)!
 */
export function createCozyHangingLantern(
  matteVertexMat: THREE.MeshStandardMaterial,
  theme: CozyInteriorThemeConfig,
  lanternGlowMat: THREE.ShaderMaterial,
  hearthHaloMat: THREE.ShaderMaterial,
  x: number,
  y: number,
  z: number
): { readonly pivot: THREE.Group; readonly frameHandle: CozyBatchedMeshHandle | null } {
  const pivot = new THREE.Group();
  pivot.name = 'cozy_hanging_lantern';
  pivot.position.set(x, y, z);

  const frameBatch = new CozyVertexColorBatch();
  frameBatch.pushCylinder('brass', 0.026, 0.026, 0.66, 6, 0, -0.33, 0);
  frameBatch.pushCone('darkTimber', 0.38, 0.24, 4, 0, -0.7, 0, 0, Math.PI / 4);
  frameBatch.pushBox('darkTimber', 0.5, 0.065, 0.5, 0, -0.83, 0);
  for (const [sx, sz] of [
    [-0.175, -0.175],
    [0.175, -0.175],
    [-0.175, 0.175],
    [0.175, 0.175],
  ] as const) {
    frameBatch.pushBox('darkTimber', 0.044, 0.38, 0.044, sx, -1.02, sz);
  }
  frameBatch.pushBox('darkTimber', 0.38, 0.065, 0.38, 0, -1.22, 0);
  frameBatch.pushCone('brass', 0.08, 0.11, 4, 0, -1.3, 0, Math.PI);

  const frameHandle = frameBatch.build(matteVertexMat, theme, false, false);
  if (frameHandle) {
    pivot.add(frameHandle.mesh);
  }

  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.15, 0.36, 4),
    lanternGlowMat
  );
  glass.rotation.y = Math.PI / 4;
  glass.position.y = -1.02;
  pivot.add(glass);

  const underGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), hearthHaloMat);
  underGlow.rotation.x = -Math.PI / 2;
  underGlow.position.y = -1.28;
  pivot.add(underGlow);

  return { pivot, frameHandle };
}

export interface WindowSunbeamSpec {
  readonly windowPos: THREE.Vector3;
  readonly inwardDir: THREE.Vector3;
  readonly width: number;
  readonly floorY?: number;
}

export function addMergedWindowSunbeamsToWall(
  wallGroup: THREE.Group,
  sunbeamMat: THREE.ShaderMaterial,
  floorSunPatchMat: THREE.ShaderMaterial,
  specs: readonly WindowSunbeamSpec[]
): void {
  const beamGeos: THREE.BufferGeometry[] = [];
  const patchGeos: THREE.BufferGeometry[] = [];

  for (const spec of specs) {
    const dir = spec.inwardDir.clone().normalize();
    const yaw = Math.atan2(dir.x, dir.z);
    const floorY = spec.floorY ?? 0.192;

    const mBeamA = new THREE.Matrix4().compose(
      new THREE.Vector3(
        spec.windowPos.x + dir.x * 1.15,
        spec.windowPos.y - 0.88,
        spec.windowPos.z + dir.z * 1.15
      ),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.62, yaw, 0, 'YXZ')),
      new THREE.Vector3(1, 1, 1)
    );
    const beamA = new THREE.PlaneGeometry(spec.width * 0.92, 3.15);
    beamA.applyMatrix4(mBeamA);
    beamGeos.push(beamA);

    const mBeamB = new THREE.Matrix4().compose(
      new THREE.Vector3(
        spec.windowPos.x + dir.x * 1.12,
        spec.windowPos.y - 0.86,
        spec.windowPos.z + dir.z * 1.12
      ),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(-0.58, yaw + Math.PI / 4, 0, 'YXZ')
      ),
      new THREE.Vector3(1, 1, 1)
    );
    const beamB = new THREE.PlaneGeometry(spec.width * 0.7, 2.85);
    beamB.applyMatrix4(mBeamB);
    beamGeos.push(beamB);

    const mPatch = new THREE.Matrix4().compose(
      new THREE.Vector3(
        spec.windowPos.x + dir.x * 1.85,
        floorY,
        spec.windowPos.z + dir.z * 1.85
      ),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, yaw, 0, 'YXZ')),
      new THREE.Vector3(1, 1, 1)
    );
    const patch = new THREE.PlaneGeometry(spec.width * 1.05, 1.85);
    patch.applyMatrix4(mPatch);
    patchGeos.push(patch);
  }

  if (beamGeos.length > 0) {
    wallGroup.add(new THREE.Mesh(mergeStaticGeometries(beamGeos), sunbeamMat));
  }
  if (patchGeos.length > 0) {
    wallGroup.add(new THREE.Mesh(mergeStaticGeometries(patchGeos), floorSunPatchMat));
  }
}

// ============================================================================
// 6. ARTISANAL BEVELED WOODWORKING & TURNED-LEG FURNITURE BUILDERS
// ============================================================================

/**
 * Crafted farmhouse dining table: chamfered overhanging oak top (`topY = 0.945`),
 * recessed molded apron rails, 4 turned 8-sided baluster legs, and H-stretcher tie bars.
 */
export function addCraftedDiningTableToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yFloor: number,
  z: number
): void {
  // Chamfered overhanging tabletop (y = 0.839 .. 0.945)
  batch.pushBeveledSlab('sillWood', 1.76, 0.106, 1.2, x, 0.892, z, 0.024);
  // Recessed dark-oak under-apron skirt (y = 0.755 .. 0.839)
  batch.pushBeveledSlab('darkTimber', 1.54, 0.088, 0.98, x, 0.798, z, 0.012);
  // Four turned 8-sided wooden baluster legs standing flush on floorboards
  const legH = 0.81 - yFloor;
  for (const [ox, oz] of [
    [-0.68, -0.42],
    [0.68, -0.42],
    [-0.68, 0.42],
    [0.68, 0.42],
  ] as const) {
    batch.pushTurnedLeg('darkTimber', legH, 0.06, x + ox, yFloor, z + oz, 8);
  }
  // H-stretcher rails locking the lower turned collars together
  const stretcherY = yFloor + 0.165;
  batch.pushBeveledSlab('darkTimber', 1.36, 0.056, 0.072, x, stretcherY, z, 0.01);
  batch.pushBeveledSlab('darkTimber', 0.064, 0.056, 0.84, x - 0.68, stretcherY, z, 0.01);
  batch.pushBeveledSlab('darkTimber', 0.064, 0.056, 0.84, x + 0.68, stretcherY, z, 0.01);
}

/**
 * Crafted cottage dining chair: chamfered wooden seat, optional beveled plump cushion,
 * 4 turned wooden legs with perimeter rungs, arched crest rail, twin finials, and 3 spindles.
 */
export function addCraftedDiningChairToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yFloor: number,
  z: number,
  backDirZ: -1 | 1,
  cushioned: boolean
): void {
  // Beveled seat slab (y = 0.506 .. 0.578) + recessed under-seat apron
  batch.pushBeveledSlab('sillWood', 0.58, 0.072, 0.48, x, 0.542, z, 0.018);
  batch.pushBeveledSlab('darkTimber', 0.48, 0.052, 0.38, x, 0.486, z, 0.008);
  if (cushioned) {
    batch.pushBeveledSlab('accentPrimary', 0.48, 0.058, 0.4, x, 0.608, z, 0.02);
  }

  // 4 turned wooden legs standing cleanly on floorboards + side/front rungs
  const legH = 0.515 - yFloor;
  for (const [ox, oz] of [
    [-0.22, -0.17],
    [0.22, -0.17],
    [-0.22, 0.17],
    [0.22, 0.17],
  ] as const) {
    batch.pushTurnedLeg('darkTimber', legH, 0.038, x + ox, yFloor, z + oz, 8);
  }
  const rungY = yFloor + 0.135;
  batch.pushCylinder(
    'darkTimber',
    0.018,
    0.018,
    0.44,
    6,
    x,
    rungY,
    z - backDirZ * 0.17,
    0,
    Math.PI / 2
  );
  batch.pushCylinder(
    'darkTimber',
    0.018,
    0.018,
    0.34,
    6,
    x - 0.22,
    rungY,
    z,
    Math.PI / 2
  );
  batch.pushCylinder(
    'darkTimber',
    0.018,
    0.018,
    0.34,
    6,
    x + 0.22,
    rungY,
    z,
    Math.PI / 2
  );

  // Sculpted backrest: chamfered vertical stiles with brass finials, arched crest & 3 turned spindles
  const bz = z + backDirZ * 0.205;
  for (const sx of [-0.24, 0.24]) {
    batch.pushBeveledSlab('darkTimber', 0.076, 0.64, 0.076, x + sx, 0.875, bz, 0.012);
    batch.pushOcta('brass', 0.038, x + sx, 1.22, bz, 1, 1.15, 1);
  }
  // Curved stepped crest rail + lower backrest rail
  batch.pushBeveledSlab('darkTimber', 0.56, 0.115, 0.074, x, 1.13, bz, 0.016);
  batch.pushBeveledSlab('sillWood', 0.44, 0.055, 0.056, x, 0.72, bz, 0.01);
  // Three turned vertical backrest spindles connecting lower rail to crest rail
  for (const spx of [-0.12, 0, 0.12]) {
    batch.pushTurnedLeg('sillWood', 0.36, 0.024, x + spx, 0.73, bz, 6);
  }
}

/**
 * Crafted double-pedestal study desk (`topY = 1.02`): chamfered overhanging desktop,
 * molded under-apron, twin beveled drawer pedestals with framed proud drawer fronts &
 * brass bar pulls, central pencil drawer, back modesty panel, and knee-hole rail.
 */
export function addCraftedStudyDeskToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yFloor: number,
  z: number
): void {
  // Wide chamfered oak desktop (y = 0.905 .. 1.020) + molded under-apron
  batch.pushBeveledSlab('sillWood', 3.1, 0.115, 1.26, x, 0.9625, z, 0.026);
  batch.pushBeveledSlab('darkTimber', 2.94, 0.076, 1.12, x, 0.868, z, 0.014);

  // Central knee-hole pencil drawer proud on front + sculpted brass pull
  batch.pushBeveledSlab('sillWood', 1.22, 0.095, 0.044, x, 0.862, z + 0.565, 0.01);
  batch.pushBeveledSlab('brass', 0.22, 0.036, 0.04, x, 0.862, z + 0.598, 0.006);

  // Recessed rear modesty panel & lower foot stretcher spanning between pedestals
  batch.pushBeveledSlab('darkTimber', 1.66, 0.56, 0.06, x, yFloor + 0.4, z - 0.42, 0.01);
  batch.pushBeveledSlab('darkTimber', 1.66, 0.06, 0.08, x, yFloor + 0.14, z - 0.38, 0.01);

  // Twin beveled drawer pedestals (left & right) with stepped plinth bases & proud framed drawers
  for (const dx of [-1.11, 1.11]) {
    const px = x + dx;
    // Stepped beveled plinth base resting flush on floorboards
    batch.pushBeveledSlab('darkTimber', 0.78, 0.076, 1.08, px, yFloor + 0.038, z, 0.014);
    // Main beveled pedestal carcass (yFloor + 0.076 .. 0.84)
    const bodyH = 0.84 - (yFloor + 0.072);
    batch.pushBeveledSlab(
      'darkTimber',
      0.72,
      bodyH,
      1.02,
      px,
      yFloor + 0.072 + bodyH * 0.5,
      z,
      0.014
    );
    // Two proud beveled framed drawer faces (front face of carcass is z + 0.51)
    for (const dy of [0.69, 0.39]) {
      batch.pushBeveledSlab('sillWood', 0.58, 0.22, 0.048, px, dy, z + 0.532, 0.011);
      batch.pushBeveledSlab('brass', 0.2, 0.042, 0.038, px, dy, z + 0.568, 0.007);
      for (const bx of [-0.07, 0.07]) {
        batch.pushCylinder(
          'brass',
          0.016,
          0.016,
          0.03,
          6,
          px + bx,
          dy,
          z + 0.556,
          Math.PI / 2
        );
      }
    }
  }
}

/**
 * Artisanal turned cottage study stool: chamfered 12-sided circular oak seat (`topY = 0.625`),
 * under-seat circular apron, 4 splayed turned wooden legs, and crossed lower stretcher rungs.
 */
export function addCraftedTurnedStoolToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yFloor: number,
  z: number
): void {
  // Chamfered round seat slab (y = 0.547 .. 0.625) + circular under-apron
  batch.pushTurnedDisc('sillWood', 0.3, 0.078, x, 0.586, z, 0.02, 12);
  batch.pushTurnedDisc('darkTimber', 0.22, 0.046, x, 0.528, z, 0.01, 10);

  // 4 slightly splayed turned 8-sided wooden legs standing on floorboards
  const legH = 0.545 - yFloor;
  const splay = 0.095;
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    batch.pushTurnedLeg(
      'darkTimber',
      legH,
      0.036,
      x + sx * 0.165,
      yFloor,
      z + sz * 0.165,
      8,
      -sz * splay,
      sx * splay
    );
  }
  // Crossed turned stretcher rails bracing the splayed legs cleanly
  const rungY = yFloor + 0.165;
  batch.pushCylinder('darkTimber', 0.02, 0.02, 0.31, 6, x, rungY, z, 0, Math.PI / 2);
  batch.pushCylinder('darkTimber', 0.02, 0.02, 0.31, 6, x, rungY, z, Math.PI / 2);
}

/**
 * Crafted HOLLOW open-shelf tall bookcase (`x = -0.15, z = -4.56`, top cornice `y = 2.608`).
 * Built from real thin backpanel + side gables + closed lower drawer plinth (`y < 0.72`) +
 * 4 open beveled shelves so every book, armillary orb, brass hourglass, basket & chest sits
 * cleanly inside illuminated hollow alcoves with zero occlusion or z-fighting!
 */
export function addCraftedHollowBookcaseToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yFloor: number,
  z: number
): void {
  const totalW = 2.52;
  const sideW = 0.13;
  const innerW = totalW - sideW * 2; // 2.26
  const bodyD = 0.58;
  const bodyH = 2.34;
  const baseTopY = yFloor + 0.072; // 0.224
  const bodyCenterY = baseTopY + bodyH * 0.5;

  // 1. Stepped beveled floor plinth resting on floorboards
  batch.pushBeveledSlab(
    'darkTimber',
    totalW + 0.1,
    0.076,
    bodyD + 0.08,
    x,
    yFloor + 0.038,
    z + 0.01,
    0.014
  );

  // 2. Thin recessed oak back panel (z = z - 0.26 -> spans -0.285 .. -0.235, leaving 52 cm hollow!)
  batch.pushBox('darkTimber', innerW + 0.04, bodyH, 0.05, x, bodyCenterY, z - 0.26);

  // 3. Left & right full-height chamfered vertical side gables
  for (const side of [-1, 1]) {
    const gx = x + side * (innerW * 0.5 + sideW * 0.5);
    batch.pushBeveledSlab('darkTimber', sideW, bodyH, bodyD, gx, bodyCenterY, z, 0.014);
    // Decorative brass corner accent bracket at top of gable
    batch.pushBeveledSlab(
      'brass',
      0.06,
      0.08,
      0.032,
      gx - side * 0.01,
      2.36,
      z + bodyD * 0.5 + 0.008,
      0.005
    );
  }

  // 4. Closed lower double-drawer plinth cabinet ONLY BELOW shelf 1 (y: baseTopY .. 0.70)
  const lowerCabinetH = 0.7 - baseTopY;
  batch.pushBox(
    'darkTimber',
    innerW,
    lowerCabinetH,
    bodyD - 0.06,
    x,
    baseTopY + lowerCabinetH * 0.5,
    z - 0.01
  );
  // Twin beveled drawer fronts proudly clear of lower cabinet face (z + 0.282) + brass pulls
  for (const dx of [-0.55, 0.55]) {
    batch.pushBeveledSlab('sillWood', 1.02, 0.36, 0.048, x + dx, 0.455, z + 0.292, 0.012);
    batch.pushBeveledSlab('brass', 0.18, 0.048, 0.04, x + dx, 0.455, z + 0.326, 0.007);
  }

  // 5. Four open beveled oak shelves spanning cleanly between left & right gables
  //    Top surfaces: 0.752, 1.292, 1.852, 2.412 — completely open air above shelves 1, 2 & 3!
  for (const sy of [0.72, 1.26, 1.82, 2.38]) {
    batch.pushBeveledSlab(
      'sillWood',
      innerW,
      0.064,
      bodyD - 0.05,
      x,
      sy,
      z + 0.005,
      0.013
    );
  }

  // 6. Stepped molded overhanging crown cornice (top surface = 2.608 for top decor)
  batch.pushBeveledSlab(
    'sillWood',
    totalW + 0.06,
    0.065,
    bodyD + 0.06,
    x,
    2.47,
    z + 0.01,
    0.012
  );
  batch.pushBeveledSlab(
    'darkTimber',
    totalW + 0.18,
    0.106,
    bodyD + 0.14,
    x,
    2.555,
    z + 0.02,
    0.022
  );
}

/**
 * Crafted workshop carpenter's bench: thick beveled butcher-block top (`topY = 1.005`),
 * recessed apron frame, 4 heavy turned wooden legs, lower storage shelf, and front wood vise.
 */
export function addCraftedWorkbenchToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yFloor: number,
  z: number
): void {
  // Thick chamfered butcher-block top (y = 0.875 .. 1.005) + recessed apron
  batch.pushBeveledSlab('sillWood', 1.22, 0.13, 2.02, x, 0.94, z, 0.024);
  batch.pushBeveledSlab('darkTimber', 1.02, 0.09, 1.8, x, 0.835, z, 0.012);

  // 4 sturdy turned wooden legs standing flush on floorboards
  const legH = 0.85 - yFloor;
  for (const [ox, oz] of [
    [-0.44, -0.82],
    [0.44, -0.82],
    [-0.44, 0.82],
    [0.44, 0.82],
  ] as const) {
    batch.pushTurnedLeg('darkTimber', legH, 0.066, x + ox, yFloor, z + oz, 8);
  }
  // Beveled lower utility shelf + end stretchers
  batch.pushBeveledSlab('sillWood', 0.94, 0.068, 1.66, x, 0.39, z, 0.014);
  batch.pushBeveledSlab('darkTimber', 0.96, 0.056, 0.08, x, 0.38, z - 0.82, 0.01);
  batch.pushBeveledSlab('darkTimber', 0.96, 0.056, 0.08, x, 0.38, z + 0.82, 0.01);

  // Sculpted wooden front vise jaw & brass screw handle on room-facing (-X) edge
  batch.pushBeveledSlab('darkTimber', 0.075, 0.15, 0.42, x - 0.62, 0.88, z + 0.48, 0.012);
  batch.pushCylinder(
    'brass',
    0.024,
    0.024,
    0.12,
    6,
    x - 0.68,
    0.88,
    z + 0.48,
    0,
    Math.PI / 2
  );
  batch.pushCylinder(
    'sillWood',
    0.016,
    0.016,
    0.28,
    6,
    x - 0.72,
    0.88,
    z + 0.48,
    Math.PI / 2
  );
}

/**
 * Crafted slanted archipelago map lectern stand: stepped plinth, paneled cabinet with
 * proud brass Perceptrón diamond emblem, angled beveled desktop, chart lip, and zero-overlap map.
 */
export function addCraftedMapStandToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yFloor: number,
  z: number
): void {
  // Stepped beveled base plinth + main cabinet case
  batch.pushBeveledSlab('darkTimber', 0.76, 0.078, 1.5, x, yFloor + 0.039, z, 0.014);
  const bodyH = 0.96 - (yFloor + 0.072);
  batch.pushBeveledSlab(
    'darkTimber',
    0.66,
    bodyH,
    1.4,
    x,
    yFloor + 0.072 + bodyH * 0.5,
    z,
    0.016
  );
  // Inset front panel molding + brass diamond crest proudly clear of cabinet face (x - 0.33)
  batch.pushBeveledSlab('sillWood', 0.032, 0.56, 1.12, x - 0.34, 0.6, z, 0.008);
  batch.pushBeveledSlab(
    'brass',
    0.036,
    0.12,
    0.12,
    x - 0.368,
    0.6,
    z,
    0.006,
    0,
    Math.PI / 4
  );

  // Angled beveled reading surface (tilted down toward -X by +0.16 rad) + non-overlapping map sheet
  const tiltZ = 0.16;
  const topCx = x - 0.02;
  const topCy = 1.035;
  batch.pushBeveledSlab(
    'sillWood',
    0.84,
    0.082,
    1.58,
    topCx,
    topCy,
    z,
    0.018,
    0,
    0,
    tiltZ
  );

  // Offset parchment map strictly along the tilted desktop normal (-sin(tiltZ), +cos(tiltZ))
  const nx = -Math.sin(tiltZ);
  const ny = Math.cos(tiltZ);
  const mapOffset = 0.056; // > 0.041 half-slab + 0.012 half-map -> zero z-fighting!
  batch.pushBeveledSlab(
    'parchment',
    0.64,
    0.024,
    1.34,
    topCx + nx * mapOffset,
    topCy + ny * mapOffset,
    z,
    0.005,
    0,
    0,
    tiltZ
  );
  // Twin brass chart paperweights resting cleanly above parchment plane
  const wtOffset = 0.088;
  batch.pushCylinder(
    'brass',
    0.062,
    0.068,
    0.052,
    6,
    topCx + nx * wtOffset - 0.06,
    topCy + ny * wtOffset - 0.01,
    z - 0.32
  );
  batch.pushCylinder(
    'brass',
    0.052,
    0.058,
    0.046,
    6,
    topCx + nx * wtOffset + 0.04,
    topCy + ny * wtOffset + 0.006,
    z + 0.34
  );
}

/**
 * Crafted bedside nightstand (`topY = 0.872`): beveled overhanging oak top, 4 short turned
 * bun feet, recessed oak cabinet, proud framed drawer with brass pull, and lower shelf trim.
 */
export function addCraftedNightstandToBatch(
  batch: CozyVertexColorBatch,
  x: number,
  yFloor: number,
  z: number
): void {
  // Four short turned bun feet standing cleanly on floorboards
  const footH = 0.14;
  for (const [ox, oz] of [
    [-0.31, -0.27],
    [0.31, -0.27],
    [-0.31, 0.27],
    [0.31, 0.27],
  ] as const) {
    batch.pushTurnedLeg('darkTimber', footH, 0.048, x + ox, yFloor, z + oz, 8);
  }
  // Cabinet body resting atop turned feet (y: yFloor + 0.13 .. 0.80)
  const bodyBot = yFloor + 0.125;
  const bodyH = 0.8 - bodyBot;
  batch.pushBeveledSlab(
    'darkTimber',
    0.76,
    bodyH,
    0.68,
    x,
    bodyBot + bodyH * 0.5,
    z,
    0.016
  );
  // Molded under-top neck + beveled overhanging tabletop (y = 0.797 .. 0.872)
  batch.pushBeveledSlab('darkTimber', 0.82, 0.036, 0.74, x, 0.785, z, 0.009);
  batch.pushBeveledSlab('sillWood', 0.88, 0.076, 0.8, x, 0.834, z, 0.018);
  // Proud framed drawer front (cabinet front face is z + 0.34) + brass handle
  batch.pushBeveledSlab('sillWood', 0.6, 0.24, 0.046, x, 0.61, z + 0.358, 0.01);
  batch.pushBeveledSlab('brass', 0.15, 0.042, 0.038, x, 0.61, z + 0.39, 0.006);
}

/**
 * Crafted zero-z-fighting wall bulletin board built from 4 separate beveled oak perimeter
 * frame rails surrounding a recessed corkboard, with proud pinned parchment notes & brass tacks.
 */
export function addCraftedBulletinBoardToBatch(
  batch: CozyVertexColorBatch,
  wallInnerX: number,
  y: number,
  z: number,
  inwardDirX: -1 | 1
): void {
  const boardH = 1.48;
  const boardW = 2.08;
  const railT = 0.11;
  const frameDepth = 0.088;
  const corkDepth = 0.034;

  // Recessed corkboard panel flush against wall (inner cork face at wallInnerX + inwardDirX * 0.034)
  batch.pushBox(
    'sillWood',
    corkDepth,
    boardH - railT * 1.9,
    boardW - railT * 1.9,
    wallInnerX + inwardDirX * (corkDepth * 0.5),
    y,
    z
  );

  // Four separate beveled oak perimeter rails surrounding cork (proud by 5.4 cm, zero overlap!)
  const railCx = wallInnerX + inwardDirX * (frameDepth * 0.5);
  // Top & bottom horizontal rails
  batch.pushBeveledSlab(
    'darkTimber',
    frameDepth,
    railT,
    boardW,
    railCx,
    y + (boardH - railT) * 0.5,
    z,
    0.014
  );
  batch.pushBeveledSlab(
    'darkTimber',
    frameDepth,
    railT,
    boardW,
    railCx,
    y - (boardH - railT) * 0.5,
    z,
    0.014
  );
  // Left & right vertical stiles spanning cleanly between top & bottom rails
  const stileH = boardH - railT * 2;
  batch.pushBeveledSlab(
    'darkTimber',
    frameDepth,
    stileH,
    railT,
    railCx,
    y,
    z - (boardW - railT) * 0.5,
    0.014
  );
  batch.pushBeveledSlab(
    'darkTimber',
    frameDepth,
    stileH,
    railT,
    railCx,
    y,
    z + (boardW - railT) * 0.5,
    0.014
  );

  // Pinned parchment archipelago notes cleanly proud of corkboard face (+1.5 cm clearance!)
  const noteX = wallInnerX + inwardDirX * (corkDepth + 0.016);
  const tackX = wallInnerX + inwardDirX * (corkDepth + 0.036);
  batch.pushBeveledSlab(
    'parchment',
    0.018,
    0.62,
    0.5,
    noteX,
    y + 0.09,
    z - 0.3,
    0.004,
    0,
    0.04
  );
  batch.pushBeveledSlab(
    'parchment',
    0.018,
    0.52,
    0.44,
    noteX,
    y - 0.14,
    z + 0.36,
    0.004,
    0,
    -0.06
  );
  batch.pushBeveledSlab('brass', 0.028, 0.085, 0.085, tackX, y + 0.34, z - 0.3, 0.005);
  batch.pushBeveledSlab('brass', 0.028, 0.08, 0.08, tackX, y + 0.07, z + 0.36, 0.005);
  // Tiny terracotta expedition map seal pinned onto main parchment note
  batch.pushBeveledSlab(
    'waxRed',
    0.016,
    0.07,
    0.07,
    tackX,
    y + 0.06,
    z - 0.28,
    0.004,
    0,
    Math.PI / 4
  );
}
