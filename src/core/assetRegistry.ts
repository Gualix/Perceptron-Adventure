/**
 * Pure 100% procedural 3D asset catalog, triangle budgets, and LOD rules
 * (ADR-003 / E11.2 — Arquitectura gráfica 3D 100 % procedural en Three.js).
 * Zero Three.js, DOM, or React imports so it can be unit-tested deterministically.
 */

export type AssetSlotId =
  | 'diorama.island'
  | 'diorama.water'
  | 'diorama.beacon'
  | 'diorama.windmill'
  | 'diorama.cottage'
  | 'diorama.tree'
  | 'mito.full'
  | 'mito.hair'
  | 'mito.outfit'
  | 'mito.accessory';

export type AssetSlotCategory =
  'terrain' | 'water' | 'landmark' | 'structure' | 'foliage' | 'character-slot';

export type AssetSourceMode = 'procedural';

export type LodTier = 'high' | 'medium' | 'low';

export interface AssetSlotDescriptor {
  readonly id: AssetSlotId;
  readonly category: AssetSlotCategory;
  readonly source: AssetSourceMode;
  readonly targetHeight: number;
  readonly maxTriangles: number;
  readonly supportsInstancing: boolean;
  readonly lodDistances: readonly [number, number] | null;
}

export interface AssetSlotRuntimeState {
  readonly slotId: AssetSlotId;
  readonly source: AssetSourceMode;
  readonly assetLabel: string;
  readonly triangles: number;
  readonly buildMs: number;
  readonly withinTriangleBudget: boolean;
}

export const PROCEDURAL_ASSET_CATALOG: Readonly<
  Record<AssetSlotId, AssetSlotDescriptor>
> = {
  'diorama.island': {
    id: 'diorama.island',
    category: 'terrain',
    source: 'procedural',
    targetHeight: 14.5,
    maxTriangles: 14_000,
    supportsInstancing: false,
    lodDistances: null,
  },
  'diorama.water': {
    id: 'diorama.water',
    category: 'water',
    source: 'procedural',
    targetHeight: 8.5,
    maxTriangles: 3_000,
    supportsInstancing: false,
    lodDistances: null,
  },
  'diorama.beacon': {
    id: 'diorama.beacon',
    category: 'landmark',
    source: 'procedural',
    targetHeight: 3.0,
    maxTriangles: 4_000,
    supportsInstancing: false,
    lodDistances: [24, 48],
  },
  'diorama.windmill': {
    id: 'diorama.windmill',
    category: 'structure',
    source: 'procedural',
    targetHeight: 6.4,
    maxTriangles: 6_000,
    supportsInstancing: false,
    lodDistances: [28, 56],
  },
  'diorama.cottage': {
    id: 'diorama.cottage',
    category: 'structure',
    source: 'procedural',
    targetHeight: 3.4,
    maxTriangles: 5_000,
    supportsInstancing: false,
    lodDistances: [26, 52],
  },
  'diorama.tree': {
    id: 'diorama.tree',
    category: 'foliage',
    source: 'procedural',
    targetHeight: 3.2,
    maxTriangles: 1_500,
    supportsInstancing: true,
    lodDistances: [22, 42],
  },
  'mito.full': {
    id: 'mito.full',
    category: 'character-slot',
    source: 'procedural',
    targetHeight: 1.72,
    maxTriangles: 8_000,
    supportsInstancing: false,
    lodDistances: null,
  },
  'mito.hair': {
    id: 'mito.hair',
    category: 'character-slot',
    source: 'procedural',
    targetHeight: 0.42,
    maxTriangles: 2_500,
    supportsInstancing: false,
    lodDistances: null,
  },
  'mito.outfit': {
    id: 'mito.outfit',
    category: 'character-slot',
    source: 'procedural',
    targetHeight: 0.72,
    maxTriangles: 3_000,
    supportsInstancing: false,
    lodDistances: null,
  },
  'mito.accessory': {
    id: 'mito.accessory',
    category: 'character-slot',
    source: 'procedural',
    targetHeight: 0.36,
    maxTriangles: 1_800,
    supportsInstancing: false,
    lodDistances: null,
  },
};

/**
 * Deterministic LOD distance band resolver aligned with THREE.LOD thresholds.
 */
export function resolveLodTier(
  cameraDistance: number,
  mediumThreshold: number,
  lowThreshold: number
): LodTier {
  const dist = Number.isFinite(cameraDistance) ? Math.max(0, cameraDistance) : 0;
  if (dist >= lowThreshold) {
    return 'low';
  }
  if (dist >= mediumThreshold) {
    return 'medium';
  }
  return 'high';
}

export function getAssetSlotDescriptor(slotId: AssetSlotId): AssetSlotDescriptor {
  return PROCEDURAL_ASSET_CATALOG[slotId];
}

export function isWithinSlotTriangleBudget(
  slotId: AssetSlotId,
  triangles: number
): boolean {
  const descriptor = PROCEDURAL_ASSET_CATALOG[slotId];
  return (
    Number.isFinite(triangles) && triangles >= 0 && triangles <= descriptor.maxTriangles
  );
}

export function createInitialSlotState(slotId: AssetSlotId): AssetSlotRuntimeState {
  return {
    slotId,
    source: 'procedural',
    assetLabel: `${slotId}:procedural`,
    triangles: 0,
    buildMs: 0,
    withinTriangleBudget: true,
  };
}
