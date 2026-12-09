/**
 * Pure Stage E18 World Minimap & Compass Projection Domain Module.
 *
 * Strictly framework-agnostic: zero Three.js, React, or DOM imports.
 * Projects active zone footprints, landmarks, triggers, NPCs, Mito's heading,
 * and cross-zone quest objective routing into normalized [0..100] SVG radar space
 * plus cardinal compass bearings and distances in meters.
 */

import { getAldeaPerimeterWallInnerRadius } from './aldeaTerrainMath';
import type { EvaluatedQuest, QuestObjectiveDef } from './narrativeEngine';
import { TERRITORY_LOCATION_DOSSIERS } from './territoryAtlas';
import { getZoneNavigationLayout, type ZoneTrigger } from './worldCollision';
import { mapUnitDiskToWorld, WORLD_SIZE_SPECS } from './worldGenerator';
import { WORLD_ZONE_MANIFEST, type WorldZoneId } from './worldManifest';

export type CardinalDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export type MinimapLandmarkKind =
  'building' | 'windmill' | 'water' | 'beacon' | 'crystal' | 'furniture';

export interface MinimapFootprintCircle {
  readonly kind: 'circle';
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

export interface MinimapFootprintRect {
  readonly kind: 'rect';
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type MinimapFootprintShape = MinimapFootprintCircle | MinimapFootprintRect;

export interface MinimapLandmark {
  readonly id: string;
  readonly kind: MinimapLandmarkKind;
  readonly shape: MinimapFootprintShape;
}

export interface MinimapMarker {
  readonly id: string;
  readonly kind: 'portal' | 'inspect' | 'npc';
  readonly x: number;
  readonly y: number;
  readonly labelKey: string;
  readonly isObjectiveTarget: boolean;
}

export interface MinimapObjectiveGuide {
  readonly objectiveId: string;
  readonly labelKey: string;
  readonly targetZoneId: WorldZoneId;
  readonly isCrossZone: boolean;
  readonly viaPortalLabelKey: string | null;
  readonly x: number;
  readonly y: number;
  readonly distanceMeters: number;
  readonly bearingDegrees: number;
  readonly cardinal: CardinalDirection;
}

export interface CompassHeading {
  readonly degrees: number;
  readonly cardinal: CardinalDirection;
}

export interface WorldMinimapSnapshot {
  readonly zoneId: WorldZoneId;
  readonly walkableShapes: readonly MinimapFootprintShape[];
  readonly landmarks: readonly MinimapLandmark[];
  readonly markers: readonly MinimapMarker[];
  readonly player: {
    readonly x: number;
    readonly y: number;
    readonly headingDegrees: number;
    readonly cardinal: CardinalDirection;
  };
  readonly objectiveGuide: MinimapObjectiveGuide | null;
}

interface ZoneMinimapBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

const ZONE_BOUNDS: Readonly<Record<WorldZoneId, ZoneMinimapBounds>> = Object.fromEntries(
  TERRITORY_LOCATION_DOSSIERS.map((d) => {
    if (d.id === 'aldea_brisa_casa') {
      return [d.id, { minX: -5.4, maxX: 5.4, minZ: -4.8, maxZ: 5.4 }] as const;
    }
    if (d.id === 'aldea_brisa_plaza') {
      return [d.id, { minX: -25.0, maxX: 25.0, minZ: -25.0, maxZ: 25.0 }] as const;
    }
    return [d.id, { minX: -21.5, maxX: 21.5, minZ: -21.5, maxZ: 21.5 }] as const;
  })
) as Readonly<Record<WorldZoneId, ZoneMinimapBounds>>;

const CARDINALS: readonly CardinalDirection[] = [
  'N',
  'NE',
  'E',
  'SE',
  'S',
  'SW',
  'W',
  'NW',
] as const;

export function normalizeDegrees(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function bearingDegreesToCardinal(degrees: number): CardinalDirection {
  const normalized = normalizeDegrees(degrees);
  const idx = Math.round(normalized / 45) % 8;
  return CARDINALS[idx];
}

/**
 * Converts Three.js character yaw (where targetYaw = atan2(dirX, dirZ):
 * North (-Z) = ±PI, East (+X) = +PI/2, South (+Z) = 0, West (-X) = -PI/2)
 * into standard compass degrees (0° = N, 90° = E, 180° = S, 270° = W).
 */
export function computeCompassHeading(yawRadians: number): CompassHeading {
  const dirX = Math.sin(yawRadians);
  const dirZ = Math.cos(yawRadians);
  const bearingRad = Math.atan2(dirX, -dirZ);
  const degrees = Math.round(normalizeDegrees((bearingRad * 180) / Math.PI)) % 360;
  return {
    degrees,
    cardinal: bearingDegreesToCardinal(degrees),
  };
}

/**
 * Computes standard compass bearing (0° = N, 90° = E, 180° = S, 270° = W)
 * from world point A (ax, az) to world point B (bx, bz).
 */
export function computeWorldBearingDegrees(
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const dx = bx - ax;
  const dz = bz - az;
  if (Math.hypot(dx, dz) < 1e-5) {
    return 0;
  }
  const rad = Math.atan2(dx, -dz);
  return Math.round(normalizeDegrees((rad * 180) / Math.PI)) % 360;
}

function resolveMinimapBounds(zoneId: WorldZoneId): ZoneMinimapBounds {
  const layout = getZoneNavigationLayout(zoneId);
  const first = layout.walkableRegions[0];
  if (first && first.kind === 'generated_contour') {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      const pt = mapUnitDiskToWorld(first.blueprint, Math.cos(a), Math.sin(a));
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.z < minZ) minZ = pt.z;
      if (pt.z > maxZ) maxZ = pt.z;
    }
    return {
      minX: minX - 2.5,
      maxX: maxX + 2.5,
      minZ: minZ - 2.5,
      maxZ: maxZ + 2.5,
    };
  }
  return ZONE_BOUNDS[zoneId];
}

/**
 * Uniform aspect-preserving projection from world (x, z) to [pad .. 100-pad] SVG space
 * with North (-Z) at top (smaller Y) and East (+X) at right (larger X).
 */
function createZoneProjector(zoneId: WorldZoneId) {
  const b = resolveMinimapBounds(zoneId);
  const pad = 7;
  const usable = 100 - pad * 2;
  const spanX = b.maxX - b.minX;
  const spanZ = b.maxZ - b.minZ;
  const scale = usable / Math.max(spanX, spanZ);
  const offsetX = pad + (usable - spanX * scale) * 0.5;
  const offsetY = pad + (usable - spanZ * scale) * 0.5;

  const projectPoint = (wx: number, wz: number): readonly [number, number] => [
    Number((offsetX + (wx - b.minX) * scale).toFixed(2)),
    Number((offsetY + (wz - b.minZ) * scale).toFixed(2)),
  ];

  const projectSize = (meters: number): number => Number((meters * scale).toFixed(2));

  return { projectPoint, projectSize };
}

function classifyObstacleLandmark(obstacleId: string): MinimapLandmarkKind | null {
  if (obstacleId === 'plaza_windmill_col' || obstacleId.startsWith('plaza_turbine_')) {
    return 'windmill';
  }
  if (obstacleId === 'plaza_pond_se' || obstacleId.startsWith('plaza_river_')) {
    return 'water';
  }
  if (obstacleId === 'plaza_beacon_col' || obstacleId === 'plaza_islet_cairn') {
    return 'beacon';
  }
  if (obstacleId.startsWith('plaza_cottage_')) return 'building';
  if (
    obstacleId.startsWith('sendero_crystal_') ||
    obstacleId.startsWith('sendero_pillar_')
  ) {
    return 'crystal';
  }
  if (
    obstacleId === 'casa_bed' ||
    obstacleId === 'casa_desk' ||
    obstacleId === 'casa_chest' ||
    obstacleId === 'casa_bookshelf'
  ) {
    return 'furniture';
  }
  return null;
}

/**
 * Shortest-path BFS over WORLD_ZONE_MANIFEST to identify the immediate next-hop zone
 * when the tracked objective lives in another zone.
 */
export function resolveNextZoneHop(
  fromZoneId: WorldZoneId,
  targetZoneId: WorldZoneId
): WorldZoneId | null {
  if (fromZoneId === targetZoneId) {
    return null;
  }
  const visited = new Set<WorldZoneId>([fromZoneId]);
  const queue: { readonly zoneId: WorldZoneId; readonly firstHop: WorldZoneId }[] = [];

  for (const neighbor of WORLD_ZONE_MANIFEST[fromZoneId].connectedZones) {
    if (neighbor === targetZoneId) {
      return neighbor;
    }
    visited.add(neighbor);
    queue.push({ zoneId: neighbor, firstHop: neighbor });
  }

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    for (const neighbor of WORLD_ZONE_MANIFEST[current.zoneId].connectedZones) {
      if (neighbor === targetZoneId) {
        return current.firstHop;
      }
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push({ zoneId: neighbor, firstHop: current.firstHop });
      }
    }
  }
  return null;
}

function resolveObjectiveWorldTarget(
  activeZoneId: WorldZoneId,
  objective: QuestObjectiveDef,
  triggers: readonly ZoneTrigger[]
): {
  readonly x: number;
  readonly z: number;
  readonly triggerId: string | null;
  readonly isCrossZone: boolean;
  readonly viaPortalLabelKey: string | null;
} | null {
  if (objective.zoneId === activeZoneId) {
    if (objective.targetNpcId) {
      const npcTrigger = triggers.find(
        (t) => t.kind === 'npc' && t.npcId === objective.targetNpcId
      );
      if (npcTrigger) {
        return {
          x: npcTrigger.x,
          z: npcTrigger.z,
          triggerId: npcTrigger.id,
          isCrossZone: false,
          viaPortalLabelKey: null,
        };
      }
    }
    const objectiveEvent = objective.event;
    if (objectiveEvent.kind === 'inspect') {
      const targetTriggerId = objectiveEvent.triggerId;
      const inspectTrigger = triggers.find((t) => t.id === targetTriggerId);
      if (inspectTrigger) {
        return {
          x: inspectTrigger.x,
          z: inspectTrigger.z,
          triggerId: inspectTrigger.id,
          isCrossZone: false,
          viaPortalLabelKey: null,
        };
      }
    }
    if (objectiveEvent.kind === 'talk_npc') {
      const targetNpcId = objectiveEvent.npcId;
      const npcTrigger = triggers.find(
        (t) => t.kind === 'npc' && t.npcId === targetNpcId
      );
      if (npcTrigger) {
        return {
          x: npcTrigger.x,
          z: npcTrigger.z,
          triggerId: npcTrigger.id,
          isCrossZone: false,
          viaPortalLabelKey: null,
        };
      }
    }
    return {
      x: 0,
      z: 0,
      triggerId: null,
      isCrossZone: false,
      viaPortalLabelKey: null,
    };
  }

  const nextHop = resolveNextZoneHop(activeZoneId, objective.zoneId);
  if (!nextHop) {
    return null;
  }
  const portal = triggers.find((t) => t.kind === 'portal' && t.targetZoneId === nextHop);
  if (!portal) {
    return null;
  }
  return {
    x: portal.x,
    z: portal.z,
    triggerId: portal.id,
    isCrossZone: true,
    viaPortalLabelKey: portal.labelKey,
  };
}

export interface BuildWorldMinimapInput {
  readonly zoneId: WorldZoneId;
  readonly playerX: number;
  readonly playerZ: number;
  readonly playerYaw: number;
  readonly trackedQuest: EvaluatedQuest | null;
}

/**
 * Produces a deterministic, framework-free minimap & compass snapshot for the active zone.
 */
export function buildWorldMinimapSnapshot(
  input: BuildWorldMinimapInput
): WorldMinimapSnapshot {
  const { zoneId, playerX, playerZ, playerYaw, trackedQuest } = input;
  const layout = getZoneNavigationLayout(zoneId);
  const { projectPoint, projectSize } = createZoneProjector(zoneId);
  const bounds = resolveMinimapBounds(zoneId);

  const walkableShapes: MinimapFootprintShape[] = layout.walkableRegions.map((region) => {
    if (region.kind === 'circle') {
      const [cx, cy] = projectPoint(region.cx, region.cz);
      return { kind: 'circle', cx, cy, r: projectSize(region.radius) };
    }
    if (region.kind === 'island_perimeter') {
      const [cx, cy] = projectPoint(region.cx, region.cz);
      return {
        kind: 'circle',
        cx,
        cy,
        r: projectSize(getAldeaPerimeterWallInnerRadius(0)),
      };
    }
    if (region.kind === 'generated_contour') {
      const center = mapUnitDiskToWorld(region.blueprint, 0, 0);
      const [cx, cy] = projectPoint(center.x, center.z);
      const baseR = WORLD_SIZE_SPECS[region.blueprint.sizeTier].baseRadius;
      return {
        kind: 'circle',
        cx,
        cy,
        r: projectSize(baseR),
      };
    }
    const [x1, y1] = projectPoint(region.minX, region.minZ);
    const [x2, y2] = projectPoint(region.maxX, region.maxZ);
    return {
      kind: 'rect',
      x: x1,
      y: y1,
      width: Number((x2 - x1).toFixed(2)),
      height: Number((y2 - y1).toFixed(2)),
    };
  });

  const landmarks: MinimapLandmark[] = [];
  for (const obstacle of layout.obstacles) {
    const landmarkKind = classifyObstacleLandmark(obstacle.id);
    if (!landmarkKind) {
      continue;
    }
    if (obstacle.kind === 'circle') {
      const [cx, cy] = projectPoint(obstacle.cx, obstacle.cz);
      landmarks.push({
        id: obstacle.id,
        kind: landmarkKind,
        shape: { kind: 'circle', cx, cy, r: Math.max(1.8, projectSize(obstacle.radius)) },
      });
    } else {
      // Clamp sealed wall-extension boxes to the visible interior bounds so furniture renders neatly
      const minX = Math.max(bounds.minX + 0.8, obstacle.minX);
      const maxX = Math.min(bounds.maxX - 0.8, obstacle.maxX);
      const minZ = Math.max(bounds.minZ + 0.8, obstacle.minZ);
      const maxZ = Math.min(bounds.maxZ - 0.8, obstacle.maxZ);
      const [x1, y1] = projectPoint(minX, minZ);
      const [x2, y2] = projectPoint(maxX, maxZ);
      landmarks.push({
        id: obstacle.id,
        kind: landmarkKind,
        shape: {
          kind: 'rect',
          x: x1,
          y: y1,
          width: Math.max(2, Number((x2 - x1).toFixed(2))),
          height: Math.max(2, Number((y2 - y1).toFixed(2))),
        },
      });
    }
  }

  const currentObjective = trackedQuest?.currentObjective?.def ?? null;
  const resolvedTarget = currentObjective
    ? resolveObjectiveWorldTarget(zoneId, currentObjective, layout.triggers)
    : null;

  const markers: MinimapMarker[] = layout.triggers.map((trigger) => {
    const [x, y] = projectPoint(trigger.x, trigger.z);
    return {
      id: trigger.id,
      kind: trigger.kind,
      x,
      y,
      labelKey: trigger.labelKey,
      isObjectiveTarget: resolvedTarget?.triggerId === trigger.id,
    };
  });

  const [px, py] = projectPoint(playerX, playerZ);
  const heading = computeCompassHeading(playerYaw);

  let objectiveGuide: MinimapObjectiveGuide | null = null;
  if (currentObjective && resolvedTarget) {
    const [ox, oy] = projectPoint(resolvedTarget.x, resolvedTarget.z);
    const distanceMeters = Math.round(
      Math.hypot(resolvedTarget.x - playerX, resolvedTarget.z - playerZ)
    );
    const bearingDegrees = computeWorldBearingDegrees(
      playerX,
      playerZ,
      resolvedTarget.x,
      resolvedTarget.z
    );
    objectiveGuide = {
      objectiveId: currentObjective.id,
      labelKey: currentObjective.labelKey,
      targetZoneId: currentObjective.zoneId,
      isCrossZone: resolvedTarget.isCrossZone,
      viaPortalLabelKey: resolvedTarget.viaPortalLabelKey,
      x: ox,
      y: oy,
      distanceMeters,
      bearingDegrees,
      cardinal: bearingDegreesToCardinal(bearingDegrees),
    };
  }

  return {
    zoneId,
    walkableShapes,
    landmarks,
    markers,
    player: {
      x: px,
      y: py,
      headingDegrees: heading.degrees,
      cardinal: heading.cardinal,
    },
    objectiveGuide,
  };
}
