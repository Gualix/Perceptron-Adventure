/**
 * Pure domain state for PERCEPTRON World Studio.
 *
 * Framework-agnostic (0 React, 0 Three.js, 0 DOM):
 * - Tool rail taxonomy, layer visibility flags, camera projection & navigation modes
 * - Immutable Undo / Redo blueprint history stack with structural equality deduplication
 * - Deterministic relief modifier actions (raise / lower / smooth / flatten)
 */

import type { WorldMapBlueprint } from '../../packages/contracts/src/index';

export type WorldStudioToolId =
  | 'select'
  | 'terrain'
  | 'heights'
  | 'paint'
  | 'atmosphere'
  | 'water'
  | 'paths'
  | 'vegetation'
  | 'buildings'
  | 'objects'
  | 'gameplay';

export const WORLD_STUDIO_TOOL_IDS: readonly WorldStudioToolId[] = [
  'select',
  'terrain',
  'heights',
  'paint',
  'atmosphere',
  'water',
  'paths',
  'vegetation',
  'buildings',
  'objects',
  'gameplay',
] as const;

export type WorldStudioCameraMode = 'perspective' | 'orthographic' | 'top';

export type WorldStudioNavMode = 'select' | 'pan' | 'rotate';

export type WorldStudioReliefAction = 'raise' | 'lower' | 'smooth' | 'flatten';

export interface WorldStudioLayerVisibility {
  readonly terrain: boolean;
  readonly vegetation: boolean;
  readonly structures: boolean;
  readonly gameplay: boolean;
  readonly atmosphere: boolean;
}

export const DEFAULT_WORLD_STUDIO_LAYERS: WorldStudioLayerVisibility = {
  terrain: true,
  vegetation: true,
  structures: true,
  gameplay: true,
  atmosphere: true,
};

export interface WorldStudioTerrainInspection {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly slope: number;
  readonly surface: 'ground' | 'path' | 'river' | 'cliff';
}

export interface WorldBlueprintHistory {
  readonly past: readonly WorldMapBlueprint[];
  readonly present: WorldMapBlueprint;
  readonly future: readonly WorldMapBlueprint[];
  readonly maxDepth: number;
}

export function blueprintsEqual(a: WorldMapBlueprint, b: WorldMapBlueprint): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function createBlueprintHistory(
  initial: WorldMapBlueprint,
  maxDepth = 50
): WorldBlueprintHistory {
  return {
    past: [],
    present: initial,
    future: [],
    maxDepth: Math.max(5, maxDepth),
  };
}

export function pushBlueprintHistory(
  history: WorldBlueprintHistory,
  nextBlueprint: WorldMapBlueprint
): WorldBlueprintHistory {
  if (blueprintsEqual(history.present, nextBlueprint)) {
    return history;
  }
  const nextPast = [...history.past, history.present];
  const trimmedPast =
    nextPast.length > history.maxDepth
      ? nextPast.slice(nextPast.length - history.maxDepth)
      : nextPast;
  return {
    ...history,
    past: trimmedPast,
    present: nextBlueprint,
    future: [],
  };
}

export function canUndoBlueprintHistory(history: WorldBlueprintHistory): boolean {
  return history.past.length > 0;
}

export function canRedoBlueprintHistory(history: WorldBlueprintHistory): boolean {
  return history.future.length > 0;
}

export function undoBlueprintHistory(
  history: WorldBlueprintHistory
): WorldBlueprintHistory {
  if (history.past.length === 0) {
    return history;
  }
  const previous = history.past[history.past.length - 1]!;
  return {
    ...history,
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoBlueprintHistory(
  history: WorldBlueprintHistory
): WorldBlueprintHistory {
  if (history.future.length === 0) {
    return history;
  }
  const next = history.future[0]!;
  return {
    ...history,
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
  };
}

/**
 * Applies a studio relief brush preset (`raise`, `lower`, `smooth`, `flatten`)
 * scaled by the inspector's brush size (1..10) and intensity (0.1..1.0) controls,
 * keeping all values strictly within `WorldMapBlueprintSchema` bounds.
 */
export function applyReliefBrushPreset(
  blueprint: WorldMapBlueprint,
  action: WorldStudioReliefAction,
  brushSize: number,
  brushIntensity: number
): WorldMapBlueprint {
  const clampedSize = Math.max(1, Math.min(10, brushSize));
  const clampedIntensity = Math.max(0.1, Math.min(1.0, brushIntensity));
  const step = Number((0.35 + clampedIntensity * 0.75 + clampedSize * 0.04).toFixed(2));

  switch (action) {
    case 'raise': {
      const nextAmp = Math.min(
        5.5,
        Number((blueprint.elevation.amplitude + step).toFixed(2))
      );
      const nextTerraces = Math.min(
        4,
        blueprint.elevation.terraceLevels + (clampedIntensity >= 0.65 ? 1 : 0)
      );
      return {
        ...blueprint,
        elevation: {
          ...blueprint.elevation,
          amplitude: nextAmp,
          terraceLevels: nextTerraces,
          profile:
            blueprint.elevation.profile === 'gentle_rolling' && nextAmp >= 3.2
              ? 'stepped_plateaus'
              : blueprint.elevation.profile,
        },
      };
    }
    case 'lower': {
      const nextAmp = Math.max(
        0.5,
        Number((blueprint.elevation.amplitude - step).toFixed(2))
      );
      return {
        ...blueprint,
        elevation: {
          ...blueprint.elevation,
          amplitude: nextAmp,
        },
      };
    }
    case 'smooth': {
      const softened = Math.max(
        0.8,
        Number((blueprint.elevation.amplitude * (1 - clampedIntensity * 0.28)).toFixed(2))
      );
      return {
        ...blueprint,
        elevation: {
          ...blueprint.elevation,
          profile: 'gentle_rolling',
          amplitude: softened,
          terraceLevels: Math.max(1, blueprint.elevation.terraceLevels - 1),
        },
      };
    }
    case 'flatten': {
      const targetAmp = Math.max(
        0.5,
        Number((0.5 + (1 - clampedIntensity) * 0.7).toFixed(2))
      );
      return {
        ...blueprint,
        elevation: {
          ...blueprint.elevation,
          profile: 'gentle_rolling',
          amplitude: targetAmp,
          terraceLevels: 1,
        },
      };
    }
  }
}

export interface LatamVillagePalettePreset {
  readonly id:
    | 'aldea_colonial'
    | 'oaxaca_terracota'
    | 'cartagena_caribe'
    | 'antigua_andina'
    | 'valle_niebla';
  readonly labelKey: string;
  readonly wallHex: string;
  readonly zocaloHex: string;
  readonly roofHex: string;
  readonly timberHex: string;
  readonly stoneHex: string;
  readonly foliagePrimaryHex: string;
  readonly foliageSecondaryHex: string;
  readonly waterHex: string;
}

/**
 * Curated Latin American village matte PBR architectural & landscape palettes.
 */
export const LATAM_VILLAGE_PALETTES: readonly LatamVillagePalettePreset[] = [
  {
    id: 'aldea_colonial',
    labelKey: 'e28.studio.latamPalettes.aldea_colonial',
    wallHex: '#f2ebdc',
    zocaloHex: '#b9583c',
    roofHex: '#b85134',
    timberHex: '#633e25',
    stoneHex: '#7d8289',
    foliagePrimaryHex: '#3f8e4a',
    foliageSecondaryHex: '#55a458',
    waterHex: '#39a0b2',
  },
  {
    id: 'oaxaca_terracota',
    labelKey: 'e28.studio.latamPalettes.oaxaca_terracota',
    wallHex: '#edd9b4',
    zocaloHex: '#9e3f32',
    roofHex: '#a5442b',
    timberHex: '#5a3722',
    stoneHex: '#877768',
    foliagePrimaryHex: '#4e8349',
    foliageSecondaryHex: '#649654',
    waterHex: '#3c9496',
  },
  {
    id: 'cartagena_caribe',
    labelKey: 'e28.studio.latamPalettes.cartagena_caribe',
    wallHex: '#f4e5b8',
    zocaloHex: '#2e5c7f',
    roofHex: '#c25c38',
    timberHex: '#5e3624',
    stoneHex: '#968d7d',
    foliagePrimaryHex: '#389457',
    foliageSecondaryHex: '#54ad66',
    waterHex: '#33a8ba',
  },
  {
    id: 'antigua_andina',
    labelKey: 'e28.studio.latamPalettes.antigua_andina',
    wallHex: '#ece4d5',
    zocaloHex: '#c28a34',
    roofHex: '#994330',
    timberHex: '#523624',
    stoneHex: '#6d6864',
    foliagePrimaryHex: '#3f7349',
    foliageSecondaryHex: '#528758',
    waterHex: '#3e8ea6',
  },
  {
    id: 'valle_niebla',
    labelKey: 'e28.studio.latamPalettes.valle_niebla',
    wallHex: '#e5ecec',
    zocaloHex: '#49687d',
    roofHex: '#7b4c3d',
    timberHex: '#483a31',
    stoneHex: '#68737a',
    foliagePrimaryHex: '#377b66',
    foliageSecondaryHex: '#4a947a',
    waterHex: '#4693a8',
  },
] as const;

export const MAX_WORLD_RELIEF_STAMPS = 64;

export function appendReliefStampToBlueprint(
  blueprint: WorldMapBlueprint,
  stamp: WorldMapBlueprint['reliefStamps'][number]
): WorldMapBlueprint {
  const clampedStamp: WorldMapBlueprint['reliefStamps'][number] = {
    x: Number(Math.max(-240, Math.min(240, stamp.x)).toFixed(2)),
    z: Number(Math.max(-240, Math.min(240, stamp.z)).toFixed(2)),
    radius: Number(Math.max(1.5, Math.min(24, stamp.radius)).toFixed(2)),
    delta: Number(Math.max(-3.5, Math.min(3.5, stamp.delta)).toFixed(3)),
    mode: stamp.mode,
    ...(stamp.targetHeight !== undefined
      ? {
          targetHeight: Number(Math.max(-4, Math.min(14, stamp.targetHeight)).toFixed(2)),
        }
      : {}),
  };

  const existing = blueprint.reliefStamps ?? [];
  const last = existing.length > 0 ? existing[existing.length - 1] : null;

  // Coalesce repeated clicks on the exact same spot (< 1.1m) for raise/lower to keep stamp list clean
  if (
    last &&
    last.mode === clampedStamp.mode &&
    (clampedStamp.mode === 'raise' || clampedStamp.mode === 'lower') &&
    Math.hypot(last.x - clampedStamp.x, last.z - clampedStamp.z) < 1.1 &&
    Math.abs(last.radius - clampedStamp.radius) < 0.75
  ) {
    const combinedDelta = Math.max(
      -3.5,
      Math.min(3.5, Number((last.delta + clampedStamp.delta).toFixed(3)))
    );
    const merged = {
      ...last,
      x: Number(((last.x + clampedStamp.x) * 0.5).toFixed(2)),
      z: Number(((last.z + clampedStamp.z) * 0.5).toFixed(2)),
      delta: combinedDelta,
    };
    return {
      ...blueprint,
      reliefStamps: [...existing.slice(0, -1), merged],
    };
  }

  const nextStamps = [...existing, clampedStamp];
  const capped =
    nextStamps.length > MAX_WORLD_RELIEF_STAMPS
      ? nextStamps.slice(nextStamps.length - MAX_WORLD_RELIEF_STAMPS)
      : nextStamps;
  return {
    ...blueprint,
    reliefStamps: capped,
  };
}

export function clearReliefStampsFromBlueprint(
  blueprint: WorldMapBlueprint
): WorldMapBlueprint {
  if (!blueprint.reliefStamps || blueprint.reliefStamps.length === 0) {
    return blueprint;
  }
  return {
    ...blueprint,
    reliefStamps: [],
  };
}

export function applyCustomPalettePreset(
  blueprint: WorldMapBlueprint,
  presetId: LatamVillagePalettePreset['id'] | null
): WorldMapBlueprint {
  if (!presetId) {
    return { ...blueprint, customPalette: null };
  }
  const preset = LATAM_VILLAGE_PALETTES.find((p) => p.id === presetId);
  if (!preset) {
    return blueprint;
  }
  return {
    ...blueprint,
    customPalette: {
      presetId: preset.id,
      wallHex: preset.wallHex,
      zocaloHex: preset.zocaloHex,
      roofHex: preset.roofHex,
      timberHex: preset.timberHex,
      stoneHex: preset.stoneHex,
      foliagePrimaryHex: preset.foliagePrimaryHex,
      foliageSecondaryHex: preset.foliageSecondaryHex,
      waterHex: preset.waterHex,
    },
  };
}

export function updateCustomPaletteColor(
  blueprint: WorldMapBlueprint,
  field:
    | 'wallHex'
    | 'zocaloHex'
    | 'roofHex'
    | 'timberHex'
    | 'stoneHex'
    | 'foliagePrimaryHex'
    | 'foliageSecondaryHex'
    | 'waterHex',
  hex: string
): WorldMapBlueprint {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) {
    return blueprint;
  }
  return {
    ...blueprint,
    customPalette: {
      ...(blueprint.customPalette ?? {}),
      presetId: 'custom',
      [field]: hex.toLowerCase(),
    },
  };
}
