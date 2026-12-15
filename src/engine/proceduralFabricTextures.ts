import * as THREE from 'three';
import type { MaterialFinishId, OutfitPatternId } from '../content/avatarCatalog';

interface RgbTuple {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

const TEXTURE_SIZE = 128;

function parseHexColor(hex: string): RgbTuple {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean.padEnd(6, '0').slice(0, 6);
  const parsed = Number.parseInt(normalized, 16);
  if (!Number.isFinite(parsed)) {
    return { r: 120, g: 132, b: 140 };
  }
  return {
    r: (parsed >> 16) & 0xff,
    g: (parsed >> 8) & 0xff,
    b: parsed & 0xff,
  };
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function mixRgb(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  const k = Math.max(0, Math.min(1, t));
  return {
    r: a.r + (b.r - a.r) * k,
    g: a.g + (b.g - a.g) * k,
    b: a.b + (b.b - a.b) * k,
  };
}

function hash2d(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 0xffffffff;
}

/**
 * Returns subtle matte surface grain / weave modulation in [-14, +14] RGB units
 * tailored to each PERCEPTRON procedural material finish.
 */
function evaluateFinishGrain(finish: MaterialFinishId, x: number, y: number): number {
  switch (finish) {
    case 'matte-cloth':
      return ((x + y) & 1) === 0 ? 1.5 : -1.5;
    case 'woven-canvas': {
      const cellX = x & 3;
      const cellY = y & 3;
      const warp = ((x >> 2) + (y >> 2)) & 1;
      const rib =
        warp === 0
          ? cellX === 1 || cellX === 2
            ? 7
            : -5
          : cellY === 1 || cellY === 2
            ? 7
            : -5;
      return rib;
    }
    case 'craft-leather': {
      const n = (hash2d(x >> 1, y >> 1) - 0.5) * 14;
      const seam = y % 32 === 0 && x % 4 < 2 ? -9 : 0;
      return n + seam;
    }
    case 'polished-trim': {
      const twill = (x + y * 2) % 6;
      return twill === 0 ? 5 : twill === 3 ? -3.5 : 0;
    }
    case 'mountain-wool': {
      const rib = ((x + Math.floor(y / 2)) & 3) < 2 ? 9 : -8;
      const fuzz = (hash2d(x, y) - 0.5) * 7;
      return rib + fuzz;
    }
    case 'quilted-linen': {
      const weave = (x & 1) === (y & 1) ? 4.5 : -4.5;
      const tuck = (x + y) % 16 === 0 || (x - y + 64) % 16 === 0 ? -9 : 2;
      return weave + tuck;
    }
    case 'aged-suede': {
      const coarse = (hash2d(x >> 2, y >> 2) - 0.5) * 11;
      const fine = (hash2d(x, y) - 0.5) * 7;
      return coarse + fine;
    }
  }
}

function evaluateOutfitPatternPixel(
  pattern: OutfitPatternId,
  x: number,
  y: number,
  primary: RgbTuple,
  shade: RgbTuple,
  accent: RgbTuple
): RgbTuple {
  switch (pattern) {
    case 'solid':
      return primary;

    case 'breeze-stripes': {
      // Crisp vertical tailored stripes matching the UI preview card
      const band = x % 32;
      if (band < 10) {
        return mixRgb(primary, shade, 0.72);
      }
      if (band === 12 || band === 13 || band === 14) {
        return mixRgb(primary, accent, 0.85);
      }
      if (band >= 22 && band < 26) {
        return mixRgb(primary, shade, 0.48);
      }
      return primary;
    }

    case 'hills-diamond': {
      const tx = (x % 32) - 16;
      const ty = (y % 32) - 16;
      const manhattan = Math.abs(tx) + Math.abs(ty);
      if (manhattan <= 4) {
        return mixRgb(primary, accent, 0.9);
      }
      if (manhattan >= 9 && manhattan <= 12) {
        return mixRgb(primary, shade, 0.82);
      }
      if (manhattan > 16) {
        return mixRgb(primary, shade, 0.42);
      }
      return primary;
    }

    case 'chevron-trail': {
      const half = 32;
      const vx = x % (half * 2);
      const zig = vx < half ? vx : half * 2 - vx;
      const band = (y + zig) % 32;
      if (band < 11) {
        return mixRgb(primary, shade, 0.78);
      }
      if (band >= 12 && band <= 15) {
        return mixRgb(primary, accent, 0.86);
      }
      return primary;
    }

    case 'grid-tartan': {
      const gx = x % 32;
      const gy = y % 32;
      const inBandX = gx < 8;
      const inBandY = gy < 8;
      if (inBandX && inBandY) {
        return mixRgb(shade, { r: 22, g: 26, b: 34 }, 0.28);
      }
      if (inBandX || inBandY) {
        return mixRgb(primary, shade, 0.74);
      }
      if (gx === 19 || gx === 20 || gy === 19 || gy === 20) {
        return mixRgb(primary, accent, 0.84);
      }
      return primary;
    }

    case 'wind-bands': {
      // Crisp diagonal wind bands matching the UI preview card
      const diag = (x + y) % 48;
      if (diag < 14) {
        return mixRgb(primary, shade, 0.76);
      }
      if (diag >= 16 && diag <= 20) {
        return mixRgb(primary, accent, 0.88);
      }
      if (diag >= 30 && diag <= 36) {
        return mixRgb(primary, shade, 0.48);
      }
      return primary;
    }

    case 'quilted-stitch': {
      const u = (x + y) % 32;
      const v = (x - y + 128) % 32;
      const onSeamU = u <= 1 || u >= 30;
      const onSeamV = v <= 1 || v >= 30;
      if (onSeamU && onSeamV) {
        return mixRgb(primary, accent, 0.88);
      }
      if (onSeamU || onSeamV) {
        const dash = ((x + y) >> 2) % 3 === 0;
        return dash ? mixRgb(primary, accent, 0.65) : mixRgb(primary, shade, 0.86);
      }
      const distEdge = Math.min(u, 31 - u, v, 31 - v);
      const lift = Math.min(1, distEdge / 10);
      return mixRgb(mixRgb(primary, shade, 0.22), primary, lift);
    }

    case 'botanical-dots': {
      const row = Math.floor(y / 32);
      const offsetX = (row & 1) === 0 ? 0 : 16;
      const cx = ((x + offsetX) % 32) - 16;
      const cy = (y % 32) - 16;
      const d = Math.abs(cx) + Math.abs(cy);
      if (d <= 5) {
        return mixRgb(primary, accent, 0.92);
      }
      if (d === 3 && (cx === 0 || cy === 0)) {
        return mixRgb(primary, shade, 0.78);
      }
      if (Math.abs(cx) === 6 && Math.abs(cy) === 6) {
        return mixRgb(primary, shade, 0.55);
      }
      return primary;
    }
  }
}

export interface ProceduralFabricTextureOptions {
  readonly pattern: OutfitPatternId;
  readonly finish: MaterialFinishId;
  readonly primaryHex: string;
  readonly shadeHex: string;
  readonly accentHex: string;
  readonly repeatX?: number;
  readonly repeatY?: number;
}

/**
 * Generates a deterministic 64x64 procedural matte sRGB DataTexture for outfits and
 * textured finishes (zero external assets, zero DOM canvas dependency so it runs
 * identically in WebGL 2 and Node headless tests).
 * Returns null only for plain canonical `solid` + `matte-cloth` so default flat-shaded
 * look remains completely crisp without unnecessary texture sampling.
 */
export function createProceduralFabricTexture(
  options: ProceduralFabricTextureOptions
): THREE.DataTexture | null {
  const {
    pattern,
    finish,
    primaryHex,
    shadeHex,
    accentHex,
    repeatX = 2.2,
    repeatY = 2.2,
  } = options;

  if (pattern === 'solid' && finish === 'matte-cloth') {
    return null;
  }

  const primary = parseHexColor(primaryHex);
  const shade = parseHexColor(shadeHex);
  const accent = parseHexColor(accentHex);

  const data = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 4);
  for (let y = 0; y < TEXTURE_SIZE; y += 1) {
    for (let x = 0; x < TEXTURE_SIZE; x += 1) {
      const base = evaluateOutfitPatternPixel(pattern, x, y, primary, shade, accent);
      const grain = evaluateFinishGrain(finish, x, y);
      const idx = (y * TEXTURE_SIZE + x) * 4;
      data[idx] = clampByte(base.r + grain);
      data[idx + 1] = clampByte(base.g + grain);
      data[idx + 2] = clampByte(base.b + grain);
      data[idx + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(
    data,
    TEXTURE_SIZE,
    TEXTURE_SIZE,
    THREE.RGBAFormat
  );
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a subtle procedural weave texture for cloth accessories & capes when a
 * textured finish or non-solid outfit pattern is active, keeping matte harmony.
 */
export function createAccessoryFabricTexture(
  finish: MaterialFinishId,
  primaryHex: string,
  shadeHex: string,
  accentHex: string
): THREE.DataTexture | null {
  if (finish === 'matte-cloth') {
    return null;
  }
  return createProceduralFabricTexture({
    pattern: 'solid',
    finish,
    primaryHex,
    shadeHex,
    accentHex,
    repeatX: 1.6,
    repeatY: 1.6,
  });
}
