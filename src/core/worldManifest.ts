/**
 * Pure World Zone Manifest, Spawn Points & Scene Lifecycle Rules
 * (Stage E15 — Motor y recursos, PLAN_MAESTRO_PERCEPTRON.md §4, §6, §10, §11).
 *
 * Framework-agnostic: zero Three.js, React, DOM, or network imports so
 * zone graphs, safe points, budgets, and leak checks are unit-testable.
 */

import { PROCEDURAL_ASSET_CATALOG, type AssetSlotId } from './assetRegistry';
import type { DioramaPalette } from './settings';
import {
  ALL_WORLD_ZONE_IDS,
  LOCATION_DOSSIER_BY_ID,
  TERRITORY_LOCATION_DOSSIERS,
  type ExtendedWorldZoneId,
  type TerritoryId,
} from './territoryAtlas';
import {
  computeSafeSpawnForBlueprint,
  getDefaultTerritoryBlueprint,
  getEffectiveZoneBlueprint,
  hasRuntimeZoneBlueprintOverride,
} from './worldGenerator';

export type { TerritoryId };
export { ALL_WORLD_ZONE_IDS };
export type WorldZoneId = ExtendedWorldZoneId;

export type SceneTransitionState = 'idle' | 'loading' | 'active' | 'disposing' | 'error';

export type Vec3Tuple = readonly [number, number, number];

export interface ZoneSpawnPoint {
  readonly id: string;
  readonly safePointId: string;
  readonly labelKey: string;
  readonly position: Vec3Tuple;
  readonly yawRadians: number;
  readonly isDefault?: boolean;
}

export interface ZoneCameraPreset {
  readonly position: Vec3Tuple;
  readonly target: Vec3Tuple;
  readonly minDistance: number;
  readonly maxDistance: number;
  readonly maxPolarAngle: number;
}

export interface ZoneResourceBudget {
  readonly maxDrawCalls: number;
  readonly maxTriangles: number;
  readonly maxGeometries: number;
  readonly maxTextures: number;
}

export interface ZoneManifestEntry {
  readonly id: WorldZoneId;
  readonly territoryId: TerritoryId;
  readonly kind: 'interior' | 'village' | 'trail';
  readonly nameKey: string;
  readonly subtitleKey: string;
  readonly defaultPalette: DioramaPalette;
  readonly connectedZones: readonly WorldZoneId[];
  readonly requiredSlots: readonly AssetSlotId[];
  readonly spawnPoints: readonly ZoneSpawnPoint[];
  readonly cameraPreset: ZoneCameraPreset;
  readonly resourceBudget: ZoneResourceBudget;
}

export const ALPHA_ZONE_IDS: readonly WorldZoneId[] = [
  'aldea_brisa_casa',
  'aldea_brisa_plaza',
  'sendero_cristales',
  'bosque_datos',
] as const;

const HANDCRAFTED_ZONE_MANIFEST: Readonly<
  Record<
    'aldea_brisa_casa' | 'aldea_brisa_plaza' | 'sendero_cristales' | 'bosque_datos',
    ZoneManifestEntry
  >
> = {
  aldea_brisa_casa: {
    id: 'aldea_brisa_casa',
    territoryId: 'territorios_brisa',
    kind: 'interior',
    nameKey: 'sceneManager.zones.aldea_brisa_casa.name',
    subtitleKey: 'sceneManager.zones.aldea_brisa_casa.subtitle',
    defaultPalette: 'adventure',
    connectedZones: ['aldea_brisa_plaza'],
    requiredSlots: ['diorama.cottage', 'diorama.beacon', 'mito.full'],
    spawnPoints: [
      {
        id: 'mito_desk',
        safePointId: 'casa_mito_escritorio',
        labelKey: 'sceneManager.spawns.mito_desk',
        position: [1.55, 0.14, -1.55],
        yawRadians: 0.55,
        isDefault: true,
      },
      {
        id: 'from_plaza',
        safePointId: 'casa_mito_puerta',
        labelKey: 'sceneManager.spawns.from_plaza',
        position: [0.0, 0.14, 2.35],
        yawRadians: Math.PI,
      },
    ],
    cameraPreset: {
      position: [10.4, 8.2, 12.2],
      target: [0, 1.35, -0.2],
      minDistance: 5.5,
      maxDistance: 22,
      maxPolarAngle: Math.PI * 0.44,
    },
    resourceBudget: {
      maxDrawCalls: 95,
      maxTriangles: 60_000,
      maxGeometries: 140,
      maxTextures: 24,
    },
  },
  aldea_brisa_plaza: {
    id: 'aldea_brisa_plaza',
    territoryId: 'territorios_brisa',
    kind: 'village',
    nameKey: 'sceneManager.zones.aldea_brisa_plaza.name',
    subtitleKey: 'sceneManager.zones.aldea_brisa_plaza.subtitle',
    defaultPalette: 'adventure',
    connectedZones: ['aldea_brisa_casa', 'sendero_cristales', 'plaza_ciencia'],
    requiredSlots: [
      'diorama.island',
      'diorama.water',
      'diorama.beacon',
      'diorama.windmill',
      'diorama.cottage',
      'diorama.tree',
    ],
    spawnPoints: [
      {
        id: 'plaza_beacon',
        safePointId: 'faro_red_raiz',
        labelKey: 'sceneManager.spawns.plaza_beacon',
        position: [0.0, 0.34, 5.4],
        yawRadians: Math.PI,
        isDefault: true,
      },
      {
        id: 'from_casa',
        safePointId: 'casa_mito_umbral',
        labelKey: 'sceneManager.spawns.from_casa',
        position: [-8.6, 0.34, -1.5],
        yawRadians: Math.PI * 0.5,
      },
      {
        id: 'from_sendero',
        safePointId: 'arco_norte_brisa',
        labelKey: 'sceneManager.spawns.from_sendero',
        position: [-8.2, 0.34, -11.4],
        yawRadians: 0.35,
      },
    ],
    cameraPreset: {
      position: [26.0, 18.5, 30.0],
      target: [0, 1.8, -2.0],
      minDistance: 12,
      maxDistance: 72,
      maxPolarAngle: Math.PI * 0.47,
    },
    resourceBudget: {
      maxDrawCalls: 150,
      maxTriangles: 180_000,
      maxGeometries: 220,
      maxTextures: 32,
    },
  },
  sendero_cristales: {
    id: 'sendero_cristales',
    territoryId: 'territorios_brisa',
    kind: 'trail',
    nameKey: 'sceneManager.zones.sendero_cristales.name',
    subtitleKey: 'sceneManager.zones.sendero_cristales.subtitle',
    defaultPalette: 'adventure',
    connectedZones: ['aldea_brisa_plaza', 'bosque_datos'],
    requiredSlots: ['diorama.island', 'diorama.beacon', 'diorama.tree'],
    spawnPoints: [
      {
        id: 'trailhead',
        safePointId: 'sendero_cristales_entrada',
        labelKey: 'sceneManager.spawns.trailhead',
        position: [-4.6, 0.42, 10.2],
        yawRadians: Math.PI,
        isDefault: true,
      },
      {
        id: 'resonance_clearing',
        safePointId: 'claro_nimbo',
        labelKey: 'sceneManager.spawns.resonance_clearing',
        position: [9.4, 0.65, -4.4],
        yawRadians: 0.4,
      },
      {
        id: 'from_bosque_datos',
        safePointId: 'sendero_cristales_entrada',
        labelKey: 'e22.world.spawns.fromBosqueDatos',
        position: [-8.4, 0.52, 4.8],
        yawRadians: Math.PI * 0.5,
      },
    ],
    cameraPreset: {
      position: [22.0, 15.5, 24.0],
      target: [0, 1.8, -1.5],
      minDistance: 10,
      maxDistance: 58,
      maxPolarAngle: Math.PI * 0.46,
    },
    resourceBudget: {
      maxDrawCalls: 120,
      maxTriangles: 120_000,
      maxGeometries: 180,
      maxTextures: 24,
    },
  },
  bosque_datos: {
    id: 'bosque_datos',
    territoryId: 'territorios_brisa',
    kind: 'trail',
    nameKey: 'e22.world.bosqueDatos.name',
    subtitleKey: 'e22.world.bosqueDatos.subtitle',
    defaultPalette: 'adventure',
    connectedZones: ['sendero_cristales'],
    requiredSlots: ['diorama.island', 'diorama.beacon', 'diorama.tree'],
    spawnPoints: [
      {
        id: 'data_trailhead',
        safePointId: 'bosque_datos_entrada',
        labelKey: 'e22.world.spawns.dataTrailhead',
        position: [-4.8, 0.42, 10.6],
        yawRadians: Math.PI,
        isDefault: true,
      },
      {
        id: 'perception_clearing',
        safePointId: 'claro_pixel',
        labelKey: 'e22.world.spawns.perceptionClearing',
        position: [7.6, 0.68, -4.6],
        yawRadians: 0.45,
      },
    ],
    cameraPreset: {
      position: [22.0, 15.5, 24.0],
      target: [0, 1.8, -1.5],
      minDistance: 10,
      maxDistance: 58,
      maxPolarAngle: Math.PI * 0.46,
    },
    resourceBudget: {
      maxDrawCalls: 130,
      maxTriangles: 120_000,
      maxGeometries: 180,
      maxTextures: 24,
    },
  },
};

function buildGeneratedManifestEntries(): Record<WorldZoneId, ZoneManifestEntry> {
  const entries: Partial<Record<WorldZoneId, ZoneManifestEntry>> = {
    ...HANDCRAFTED_ZONE_MANIFEST,
  };
  for (const dossier of TERRITORY_LOCATION_DOSSIERS) {
    if (dossier.handcrafted) continue;
    const defaultSpawn = computeSafeSpawnForBlueprint(
      getDefaultTerritoryBlueprint(dossier.id)
    );
    entries[dossier.id] = {
      id: dossier.id,
      territoryId: dossier.territoryId,
      kind: dossier.id === 'plaza_ciencia' ? 'village' : 'trail',
      nameKey: dossier.nameKey,
      subtitleKey: dossier.subtitleKey,
      defaultPalette:
        dossier.biome === 'glacial_valley'
          ? 'frost'
          : dossier.biome === 'thermo_forge' || dossier.biome === 'silence_citadel'
            ? 'dusk'
            : 'adventure',
      connectedZones: dossier.connectedZones,
      requiredSlots: ['diorama.island', 'diorama.beacon', 'diorama.tree'],
      spawnPoints: [
        {
          id: 'island_entry',
          safePointId: `${dossier.id}_entrada`,
          labelKey: 'e24.world.defaultSpawnLabel',
          position: [defaultSpawn.x, defaultSpawn.y, defaultSpawn.z],
          yawRadians: Math.PI,
          isDefault: true,
        },
      ],
      cameraPreset: {
        position: [22.0, 15.5, 24.0],
        target: [0, 1.8, -1.5],
        minDistance: 10,
        maxDistance: 58,
        maxPolarAngle: Math.PI * 0.46,
      },
      resourceBudget: {
        maxDrawCalls: 140,
        maxTriangles: 120_000,
        maxGeometries: 180,
        maxTextures: 24,
      },
    };
  }
  return entries as Record<WorldZoneId, ZoneManifestEntry>;
}

export const WORLD_ZONE_MANIFEST: Readonly<Record<WorldZoneId, ZoneManifestEntry>> =
  buildGeneratedManifestEntries();

export interface ResourceLedgerSnapshot {
  readonly zoneId: WorldZoneId;
  readonly geometries: number;
  readonly textures: number;
  readonly activeScopes: number;
  readonly trackedObjects: number;
  readonly transitionCount: number;
}

export interface ZoneLeakEvaluation {
  readonly passed: boolean;
  readonly deltaGeometries: number;
  readonly deltaTextures: number;
  readonly activeScopesAfter: number;
  readonly reasons: readonly string[];
}

export interface LeakStressTestReport {
  readonly completedAtUtc: string;
  readonly sequence: readonly WorldZoneId[];
  readonly transitionsExecuted: number;
  readonly baseline: ResourceLedgerSnapshot;
  readonly final: ResourceLedgerSnapshot;
  readonly evaluation: ZoneLeakEvaluation;
}

export function isWorldZoneId(value: unknown): value is WorldZoneId {
  return typeof value === 'string' && value in LOCATION_DOSSIER_BY_ID;
}

export function getZoneManifest(zoneId: WorldZoneId): ZoneManifestEntry {
  const base = WORLD_ZONE_MANIFEST[zoneId];
  const dossier = LOCATION_DOSSIER_BY_ID[zoneId];
  if (!dossier || dossier.handcrafted || !hasRuntimeZoneBlueprintOverride(zoneId)) {
    return base;
  }
  const bp = getEffectiveZoneBlueprint(zoneId);
  const safeSpawn = computeSafeSpawnForBlueprint(bp);
  return {
    ...base,
    spawnPoints: base.spawnPoints.map((sp, idx) =>
      idx === 0 ? { ...sp, position: [safeSpawn.x, safeSpawn.y, safeSpawn.z] } : sp
    ),
  };
}

export function resolveZoneSpawnPoint(
  zoneId: WorldZoneId,
  requestedSpawnId?: string
): ZoneSpawnPoint {
  const zone = getZoneManifest(zoneId);
  if (requestedSpawnId) {
    const exact = zone.spawnPoints.find(
      (sp) => sp.id === requestedSpawnId || sp.safePointId === requestedSpawnId
    );
    if (exact) {
      return exact;
    }
  }
  return zone.spawnPoints.find((sp) => sp.isDefault) ?? zone.spawnPoints[0];
}

/**
 * Evaluates whether switching across multiple zones and returning to the baseline zone
 * leaked persistent GPU geometries, textures, or undisposed AssetManager scopes.
 */
export function evaluateZoneTransitionLeak(
  baseline: ResourceLedgerSnapshot,
  finalSnapshot: ResourceLedgerSnapshot,
  options?: {
    readonly maxAllowedGeometryDelta?: number;
    readonly maxAllowedTextureDelta?: number;
    readonly expectedActiveScopes?: number;
  }
): ZoneLeakEvaluation {
  const maxGeoDelta = options?.maxAllowedGeometryDelta ?? 0;
  const maxTexDelta = options?.maxAllowedTextureDelta ?? 0;
  const expectedScopes = options?.expectedActiveScopes ?? 1;

  const deltaGeometries = finalSnapshot.geometries - baseline.geometries;
  const deltaTextures = finalSnapshot.textures - baseline.textures;
  const reasons: string[] = [];

  if (baseline.zoneId !== finalSnapshot.zoneId) {
    reasons.push(
      `Zone mismatch for leak comparison: baseline=${baseline.zoneId}, final=${finalSnapshot.zoneId}`
    );
  }
  if (deltaGeometries > maxGeoDelta) {
    reasons.push(
      `GPU geometry leak detected: +${deltaGeometries} geometries after round-trip`
    );
  }
  if (deltaTextures > maxTexDelta) {
    reasons.push(
      `GPU texture leak detected: +${deltaTextures} textures after round-trip`
    );
  }
  if (finalSnapshot.activeScopes > expectedScopes) {
    reasons.push(
      `Undisposed asset scope leak: ${finalSnapshot.activeScopes} active scopes (expected <= ${expectedScopes})`
    );
  }

  return {
    passed: reasons.length === 0,
    deltaGeometries,
    deltaTextures,
    activeScopesAfter: finalSnapshot.activeScopes,
    reasons,
  };
}

export function validateWorldManifest(): {
  readonly ok: boolean;
  readonly errors: readonly string[];
} {
  const errors: string[] = [];

  for (const zoneId of ALPHA_ZONE_IDS) {
    const zone = WORLD_ZONE_MANIFEST[zoneId];
    if (!zone) {
      errors.push(`Missing manifest entry for ${zoneId}`);
      continue;
    }
    if (zone.spawnPoints.length === 0) {
      errors.push(`Zone ${zoneId} has no spawn points`);
    }
    for (const slot of zone.requiredSlots) {
      if (!PROCEDURAL_ASSET_CATALOG[slot]) {
        errors.push(`Zone ${zoneId} references unknown asset slot ${slot}`);
      }
    }
    for (const neighbor of zone.connectedZones) {
      const target = WORLD_ZONE_MANIFEST[neighbor];
      if (!target) {
        errors.push(`Zone ${zoneId} links to unknown zone ${neighbor}`);
      } else if (!target.connectedZones.includes(zoneId)) {
        errors.push(`Asymmetric zone connection: ${zoneId} -> ${neighbor}`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
  };
}
