/**
 * Pure E16 World Collision, Character Locomotion & Interactive Trigger Rules
 * (Stage E16 — Movimiento e interacción, PLAN_MAESTRO_PERCEPTRON.md §10).
 *
 * Strictly framework-agnostic: zero Three.js, React, or DOM imports so
 * walkable bounds, obstacle sliding, third-person movement, and zone portals
 * are 100% deterministic and unit-testable.
 */

import { getNpcsForZone } from '../content/narrativeCatalog';
import {
  ALDEA_KIOSK_LAYOUT,
  buildRioBrisaCollisionBlockers,
  getAldeaPerimeterWallInnerRadius,
} from './aldeaTerrainMath';
import {
  LOCATION_DOSSIER_BY_ID,
  TERRITORY_LOCATION_DOSSIERS,
  type LocationDossier,
} from './territoryAtlas';
import {
  clampWorldPointToBlueprint,
  computeSafeSpawnForBlueprint,
  getDefaultTerritoryBlueprint,
  getEffectiveZoneBlueprint,
  hasRuntimeZoneBlueprintOverride,
  mapUnitDiskToWorld,
  solveGeneratedWorldLayout,
  type WorldMapBlueprint,
} from './worldGenerator';
import type { WorldZoneId } from './worldManifest';

export interface WalkableBoxRegion {
  readonly kind: 'box';
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface WalkableCircleRegion {
  readonly kind: 'circle';
  readonly cx: number;
  readonly cz: number;
  readonly radius: number;
}

export interface WalkableIslandPerimeterRegion {
  readonly kind: 'island_perimeter';
  readonly cx: number;
  readonly cz: number;
}

export interface WalkableGeneratedContourRegion {
  readonly kind: 'generated_contour';
  readonly blueprint: WorldMapBlueprint;
}

export type WalkableRegion =
  | WalkableBoxRegion
  | WalkableCircleRegion
  | WalkableIslandPerimeterRegion
  | WalkableGeneratedContourRegion;

export interface CircleObstacle {
  readonly id: string;
  readonly kind: 'circle';
  readonly cx: number;
  readonly cz: number;
  readonly radius: number;
}

export interface BoxObstacle {
  readonly id: string;
  readonly kind: 'box';
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export type SolidObstacle = CircleObstacle | BoxObstacle;

export interface ZoneTrigger {
  readonly id: string;
  readonly zoneId: WorldZoneId;
  readonly kind: 'portal' | 'inspect' | 'npc';
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly labelKey: string;
  readonly actionKey: string;
  readonly npcId?: string;
  readonly targetZoneId?: WorldZoneId;
  readonly targetSpawnPointId?: string;
  readonly inspectTitleKey?: string;
  readonly inspectBodyKey?: string;
  /** Optional doorway/passage heading in Three.js radians (0 = +Z) for subtle ground thresholds & directional chevrons. */
  readonly facingYaw?: number;
  /** Optional vertical offset (meters above ground) for the subtle proximity cue & projected screen tag. */
  readonly anchorHeight?: number;
}

export interface ProjectedTriggerAnchor {
  readonly triggerId: string;
  readonly visible: boolean;
  readonly xPx: number;
  readonly yPx: number;
  readonly clamped: boolean;
}

export interface CameraWallBlocker {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface InteriorCameraContainment {
  readonly wallBlockers: readonly CameraWallBlocker[];
  readonly interiorMaxZ: number;
  readonly minInteriorY: number;
  readonly maxInteriorY: number;
  readonly cutawayRoofClearY: number;
  readonly minDistanceFromTarget: number;
  /**
   * When true, the camera passes freely through interior walls in 360° while
   * the zone's dynamic wall cutaway hides obstructing walls automatically.
   */
  readonly passThroughWalls?: boolean;
}

export interface ZoneNavigationLayout {
  readonly zoneId: WorldZoneId;
  /** Extra boundary clearance added to CHARACTER_COLLIDER_RADIUS against zone perimeter walls. */
  readonly boundaryPadding: number;
  readonly walkableRegions: readonly WalkableRegion[];
  readonly obstacles: readonly SolidObstacle[];
  readonly triggers: readonly ZoneTrigger[];
  readonly cameraContainment?: InteriorCameraContainment;
}

export interface CharacterMotionState {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly speed: number;
  readonly isMoving: boolean;
  readonly isSprinting: boolean;
}

export interface MovementStepInput {
  readonly moveX: number;
  readonly moveZ: number;
  readonly cameraYaw: number;
  readonly sprint: boolean;
  readonly dt: number;
}

export interface MovementStepResult {
  readonly state: CharacterMotionState;
  readonly collidedObstacle: boolean;
  readonly clampedToBounds: boolean;
  readonly activeTrigger: ZoneTrigger | null;
}

export interface Vec3Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface CameraContainmentResult {
  readonly position: Vec3Point;
  readonly clipped: boolean;
}

export const CHARACTER_COLLIDER_RADIUS = 0.42;
export const WALK_SPEED_MPS = 4.6;
export const SPRINT_SPEED_MPS = 7.4;

/**
 * Generates precise solid colliders for the walkable hexagonal Plaza Central Kiosk:
 * - Compact central crystal pedestal (leaves generous ~1.9 m walking ring around the crystal)
 * - 6 slender hexagonal corner columns
 * - Thin balustrade edge blockers on the 4 closed diagonal sides (leaving the wide North & South staircases completely open!)
 */
function buildWalkableKioskColliders(): readonly CircleObstacle[] {
  const obs: CircleObstacle[] = [
    {
      id: 'plaza_beacon_col',
      kind: 'circle',
      cx: ALDEA_KIOSK_LAYOUT.centerX,
      cz: ALDEA_KIOSK_LAYOUT.centerZ,
      radius: ALDEA_KIOSK_LAYOUT.crystalPedestalRadius,
    },
  ];
  const r = ALDEA_KIOSK_LAYOUT.columnRadius;
  const openSet = new Set<number>(ALDEA_KIOSK_LAYOUT.openEdgeIndices);

  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI * 2) / 6;
    const na = ((i + 1) * Math.PI * 2) / 6;
    const px = Math.cos(a) * r;
    const pz = Math.sin(a) * r;
    obs.push({
      id: `plaza_kiosk_col_${i}`,
      kind: 'circle',
      cx: Number(px.toFixed(3)),
      cz: Number(pz.toFixed(3)),
      radius: 0.22,
    });

    if (!openSet.has(i)) {
      const nx = Math.cos(na) * r;
      const nz = Math.sin(na) * r;
      for (let s = 1; s <= 4; s += 1) {
        const t = s / 5;
        obs.push({
          id: `plaza_kiosk_rail_${i}_${s}`,
          kind: 'circle',
          cx: Number((px + (nx - px) * t).toFixed(3)),
          cz: Number((pz + (nz - pz) * t).toFixed(3)),
          radius: 0.16,
        });
      }
    }
  }
  return obs;
}

const BASE_ZONE_NAVIGATION_LAYOUTS: Readonly<
  Record<
    'aldea_brisa_casa' | 'aldea_brisa_plaza' | 'sendero_cristales' | 'bosque_datos',
    ZoneNavigationLayout
  >
> = {
  aldea_brisa_casa: {
    zoneId: 'aldea_brisa_casa',
    // Full collider radius (0.42m) + 0.08m silhouette cushion = 0.50m from inner baseboards & railings
    boundaryPadding: 0.08,
    walkableRegions: [
      {
        kind: 'box',
        // Expanded 12.0m x 10.1m interior + wide front veranda
        minX: -5.85,
        maxX: 5.85,
        minZ: -4.85,
        maxZ: 5.25,
      },
    ],
    obstacles: [
      // NW Bedroom: large carved bed + headboard sealed past west & north walls
      { id: 'casa_bed', kind: 'box', minX: -7.0, maxX: -3.05, minZ: -6.0, maxZ: -2.25 },
      // NW Bedroom: nightstand with lantern next to bed
      {
        id: 'casa_nightstand',
        kind: 'box',
        minX: -3.05,
        maxX: -2.1,
        minZ: -6.0,
        maxZ: -3.9,
      },
      // North wall: tall bookshelf filled with journals & specimens
      {
        id: 'casa_bookshelf',
        kind: 'box',
        minX: -1.45,
        maxX: 1.15,
        minZ: -6.0,
        maxZ: -4.05,
      },
      // NE Dario's Study: expanded study desk sealed past north wall
      { id: 'casa_desk', kind: 'box', minX: 1.95, maxX: 5.25, minZ: -6.0, maxZ: -3.25 },
      // NE Study stool tucked in front of desk
      { id: 'casa_stool', kind: 'circle', cx: 3.45, cz: -2.95, radius: 0.34 },
      // East wall: Archipelago wall map & chart stand
      {
        id: 'casa_map_table',
        kind: 'box',
        minX: 5.1,
        maxX: 7.0,
        minZ: -2.45,
        maxZ: -0.85,
      },
      // SW Dining & Hearth: stone Low Poly fireplace sealed past west wall
      {
        id: 'casa_fireplace',
        kind: 'box',
        minX: -7.0,
        maxX: -4.75,
        minZ: -0.45,
        maxZ: 1.95,
      },
      // SW Dining table with two chairs
      {
        id: 'casa_dining_table',
        kind: 'box',
        minX: -3.9,
        maxX: -2.1,
        minZ: 0.25,
        maxZ: 1.85,
      },
      // SE Home Workshop: Mito's workbench sealed past east wall
      {
        id: 'casa_workbench',
        kind: 'box',
        minX: 4.55,
        maxX: 7.0,
        minZ: 0.05,
        maxZ: 2.15,
      },
      // SE Expedition supply chest near doorway pier
      { id: 'casa_chest', kind: 'box', minX: 2.55, maxX: 4.25, minZ: 2.05, maxZ: 3.15 },
      // Front interior doorway wall piers flanking the wide 4.4m center passage
      {
        id: 'casa_pier_left',
        kind: 'box',
        minX: -7.0,
        maxX: -2.2,
        minZ: 3.22,
        maxZ: 3.68,
      },
      {
        id: 'casa_pier_right',
        kind: 'box',
        minX: 2.2,
        maxX: 7.0,
        minZ: 3.22,
        maxZ: 3.68,
      },
    ],
    cameraContainment: {
      // Camera passes freely through interior walls in 360° while dynamic wall cutaway keeps Mito visible
      passThroughWalls: true,
      wallBlockers: [],
      interiorMaxZ: 3.6,
      minInteriorY: 0.85,
      maxInteriorY: 6.5,
      cutawayRoofClearY: 4.8,
      minDistanceFromTarget: 1.65,
    },
    triggers: [
      {
        id: 'portal_casa_to_plaza',
        zoneId: 'aldea_brisa_casa',
        kind: 'portal',
        x: 0.0,
        z: 4.55,
        radius: 1.55,
        labelKey: 'interaction.triggers.exitToPlaza.label',
        actionKey: 'interaction.triggers.exitToPlaza.action',
        targetZoneId: 'aldea_brisa_plaza',
        targetSpawnPointId: 'from_casa',
        facingYaw: 0,
        anchorHeight: 1.25,
      },
      {
        id: 'inspect_dario_desk',
        zoneId: 'aldea_brisa_casa',
        kind: 'inspect',
        x: 3.45,
        z: -2.15,
        radius: 1.75,
        labelKey: 'interaction.triggers.darioDesk.label',
        actionKey: 'interaction.triggers.darioDesk.action',
        inspectTitleKey: 'interaction.inspect.darioDesk.title',
        inspectBodyKey: 'interaction.inspect.darioDesk.body',
        anchorHeight: 1.25,
      },
      {
        id: 'inspect_home_map',
        zoneId: 'aldea_brisa_casa',
        kind: 'inspect',
        x: 4.55,
        z: -1.65,
        radius: 1.5,
        labelKey: 'interaction.triggers.homeMap.label',
        actionKey: 'interaction.triggers.homeMap.action',
        inspectTitleKey: 'interaction.inspect.homeMap.title',
        inspectBodyKey: 'interaction.inspect.homeMap.body',
        anchorHeight: 1.45,
      },
      {
        id: 'inspect_home_workbench',
        zoneId: 'aldea_brisa_casa',
        kind: 'inspect',
        x: 4.05,
        z: 0.95,
        radius: 1.5,
        labelKey: 'interaction.triggers.homeWorkbench.label',
        actionKey: 'interaction.triggers.homeWorkbench.action',
        inspectTitleKey: 'interaction.inspect.homeWorkbench.title',
        inspectBodyKey: 'interaction.inspect.homeWorkbench.body',
        anchorHeight: 1.2,
      },
      {
        id: 'inspect_home_bed',
        zoneId: 'aldea_brisa_casa',
        kind: 'inspect',
        x: -2.45,
        z: -2.75,
        radius: 1.55,
        labelKey: 'interaction.triggers.homeBed.label',
        actionKey: 'interaction.triggers.homeBed.action',
        inspectTitleKey: 'interaction.inspect.homeBed.title',
        inspectBodyKey: 'interaction.inspect.homeBed.body',
        anchorHeight: 1.05,
      },
      {
        id: 'inspect_home_chest',
        zoneId: 'aldea_brisa_casa',
        kind: 'inspect',
        x: 2.35,
        z: 2.35,
        radius: 1.4,
        labelKey: 'interaction.triggers.homeChest.label',
        actionKey: 'interaction.triggers.homeChest.action',
        inspectTitleKey: 'interaction.inspect.homeChest.title',
        inspectBodyKey: 'interaction.inspect.homeChest.body',
        anchorHeight: 1.05,
      },
    ],
  },
  aldea_brisa_plaza: {
    zoneId: 'aldea_brisa_plaza',
    boundaryPadding: 0,
    walkableRegions: [
      // Main expanded Aldea Brisa meadow synced directly to the inner face of the stone perimeter wall
      {
        kind: 'island_perimeter',
        cx: 0.0,
        cz: 0.0,
      },
      // Generous walkable arched timber bridge corridor over Río Brisa (x in [-3.52, -0.48], z in [12.9, 18.2])
      {
        kind: 'box',
        minX: -3.52,
        maxX: -0.48,
        minZ: 12.9,
        maxZ: 18.2,
      },
      // South landing beyond the bridge (framed cleanly by the stone perimeter wall behind it)
      {
        kind: 'circle',
        cx: -2.0,
        cz: 20.4,
        radius: 3.1,
      },
    ],
    obstacles: [
      // Walkable Central Plaza hexagonal kiosk (compact crystal plinth + 6 columns + 4 balustraded sides; North & South stairs open!)
      ...buildWalkableKioskColliders(),
      // Casa de Mito (-12.2, -2.0)
      { id: 'plaza_cottage_mito', kind: 'circle', cx: -12.2, cz: -2.0, radius: 2.35 },
      // Capilla blanca (+4.6, -10.4)
      { id: 'plaza_cottage_capilla', kind: 'circle', cx: 4.6, cz: -10.4, radius: 2.55 },
      // Distinct village houses tuned snugly to their real footprints
      { id: 'plaza_cottage_nw', kind: 'circle', cx: -5.8, cz: -8.8, radius: 1.98 },
      { id: 'plaza_cottage_e', kind: 'circle', cx: 8.4, cz: -1.6, radius: 2.08 },
      { id: 'plaza_cottage_ne', kind: 'circle', cx: 13.8, cz: -7.4, radius: 1.96 },
      { id: 'plaza_cottage_se', kind: 'circle', cx: 2.8, cz: 9.6, radius: 2.05 },
      // 3 Modern Wind Turbines (Eólicas) on the NE hill
      { id: 'plaza_turbine_1', kind: 'circle', cx: 12.0, cz: -13.6, radius: 0.9 },
      { id: 'plaza_turbine_2', kind: 'circle', cx: 15.4, cz: -15.6, radius: 0.98 },
      { id: 'plaza_turbine_3', kind: 'circle', cx: 18.2, cz: -12.8, radius: 0.85 },
      // Campo Ganadero hay shelter & cows (-11.2, +8.8)
      {
        id: 'plaza_hay_shelter',
        kind: 'box',
        minX: -15.25,
        maxX: -13.15,
        minZ: 6.55,
        maxZ: 8.65,
      },
      { id: 'plaza_cow_1', kind: 'circle', cx: -11.4, cz: 9.4, radius: 0.8 },
      { id: 'plaza_cow_2', kind: 'circle', cx: -9.2, cz: 8.0, radius: 0.76 },
      { id: 'plaza_cow_3', kind: 'circle', cx: -8.6, cz: 10.6, radius: 0.74 },
      // East pasture cows
      { id: 'plaza_cow_e1', kind: 'circle', cx: 14.8, cz: -0.4, radius: 0.78 },
      { id: 'plaza_cow_e2', kind: 'circle', cx: 17.0, cz: 1.2, radius: 0.75 },
      // Campos de cultivo fenced plot (+8.4..+14.2, +5.2..+10.4)
      {
        id: 'plaza_campos_plot',
        kind: 'box',
        minX: 8.45,
        maxX: 14.15,
        minZ: 5.25,
        maxZ: 10.35,
      },
      // Spaciously set Plaza benches & stylized colonial lamp posts opening a wide promenade ring
      { id: 'plaza_bench_w', kind: 'circle', cx: -2.65, cz: 4.45, radius: 0.58 },
      { id: 'plaza_bench_e', kind: 'circle', cx: 2.65, cz: 4.45, radius: 0.58 },
      { id: 'plaza_lamp_w', kind: 'circle', cx: -4.45, cz: 0.35, radius: 0.28 },
      { id: 'plaza_lamp_e', kind: 'circle', cx: 4.45, cz: 0.35, radius: 0.28 },
      // 4 dressed-stone bridge corner piers flanking the north & south bridge ramps
      {
        id: 'plaza_bridge_pier_nw',
        kind: 'circle',
        cx: -3.72,
        cz: 13.18,
        radius: 0.32,
      },
      {
        id: 'plaza_bridge_pier_ne',
        kind: 'circle',
        cx: -0.28,
        cz: 13.18,
        radius: 0.32,
      },
      {
        id: 'plaza_bridge_pier_sw',
        kind: 'circle',
        cx: -3.72,
        cz: 17.62,
        radius: 0.32,
      },
      {
        id: 'plaza_bridge_pier_se',
        kind: 'circle',
        cx: -0.28,
        cz: 17.62,
        radius: 0.32,
      },
      // Continuous curve-derived Río Brisa & Remanso lagoon water blockers
      // (bridge corridor at x=-2.0 and wooden pier at x=5.4, z<=14.65 stay cleanly walkable)
      ...buildRioBrisaCollisionBlockers(),
    ],
    triggers: [
      {
        id: 'portal_plaza_to_casa',
        zoneId: 'aldea_brisa_plaza',
        kind: 'portal',
        x: -9.3,
        z: -1.6,
        radius: 1.95,
        labelKey: 'interaction.triggers.enterCasa.label',
        actionKey: 'interaction.triggers.enterCasa.action',
        targetZoneId: 'aldea_brisa_casa',
        targetSpawnPointId: 'from_plaza',
        facingYaw: -1.76,
        anchorHeight: 1.5,
      },
      {
        id: 'portal_plaza_to_sendero',
        zoneId: 'aldea_brisa_plaza',
        kind: 'portal',
        x: -9.2,
        z: -13.2,
        radius: 2.1,
        labelKey: 'interaction.triggers.goToSendero.label',
        actionKey: 'interaction.triggers.goToSendero.action',
        targetZoneId: 'sendero_cristales',
        targetSpawnPointId: 'trailhead',
        facingYaw: -2.4,
        anchorHeight: 1.65,
      },
      {
        id: 'inspect_plaza_beacon',
        zoneId: 'aldea_brisa_plaza',
        kind: 'inspect',
        x: 0.0,
        z: 1.55,
        radius: 2.35,
        labelKey: 'interaction.triggers.plazaBeacon.label',
        actionKey: 'interaction.triggers.plazaBeacon.action',
        inspectTitleKey: 'interaction.inspect.plazaBeacon.title',
        inspectBodyKey: 'interaction.inspect.plazaBeacon.body',
        anchorHeight: 1.55,
      },
      {
        id: 'inspect_windmill_terrace',
        zoneId: 'aldea_brisa_plaza',
        kind: 'inspect',
        x: 11.6,
        z: -10.2,
        radius: 2.0,
        labelKey: 'interaction.triggers.windmillTerrace.label',
        actionKey: 'interaction.triggers.windmillTerrace.action',
        inspectTitleKey: 'interaction.inspect.windmillTerrace.title',
        inspectBodyKey: 'interaction.inspect.windmillTerrace.body',
        anchorHeight: 1.45,
      },
      {
        id: 'inspect_islet_lookout',
        zoneId: 'aldea_brisa_plaza',
        kind: 'inspect',
        x: -2.0,
        z: 19.6,
        radius: 2.1,
        labelKey: 'interaction.triggers.isletLookout.label',
        actionKey: 'interaction.triggers.isletLookout.action',
        inspectTitleKey: 'interaction.inspect.isletLookout.title',
        inspectBodyKey: 'interaction.inspect.isletLookout.body',
        anchorHeight: 1.45,
      },
      {
        id: 'portal_plaza_to_ciencia',
        zoneId: 'aldea_brisa_plaza',
        kind: 'portal',
        x: 2.6,
        z: 18.8,
        radius: 2.1,
        labelKey: 'e24.world.goToPlazaCiencia.label',
        actionKey: 'e24.world.goToPlazaCiencia.action',
        targetZoneId: 'plaza_ciencia',
        targetSpawnPointId: 'island_entry',
        facingYaw: 0.35,
        anchorHeight: 1.55,
      },
    ],
  },
  sendero_cristales: {
    zoneId: 'sendero_cristales',
    boundaryPadding: 0,
    walkableRegions: [
      // Wide Bosque de Aldea Brisa jungle island (radius 19.2 m)
      { kind: 'circle', cx: 0.0, cz: 0.0, radius: 19.2 },
    ],
    obstacles: [
      // PERCEPTRON Research Station (NW: -11.0, -7.2)
      { id: 'sendero_station_col', kind: 'circle', cx: -11.0, cz: -7.2, radius: 3.3 },
      // Giant Ceiba Tree trunk (N: 0.0, -14.2)
      { id: 'sendero_ceiba_col', kind: 'circle', cx: 0.0, cz: -14.2, radius: 2.2 },
      // Crystal Cave back & flanking rocks (NE: +10.4, -7.4)
      { id: 'sendero_pillar_l', kind: 'circle', cx: 7.4, cz: -7.2, radius: 1.6 },
      { id: 'sendero_pillar_r', kind: 'circle', cx: 13.4, cz: -7.2, radius: 1.6 },
      { id: 'sendero_cave_back', kind: 'circle', cx: 10.4, cz: -9.8, radius: 2.2 },
      // Wooden PERCEPTRON signpost (-3.2, +2.0)
      { id: 'sendero_sign_trailhead', kind: 'circle', cx: -3.2, cz: 2.0, radius: 0.42 },
      // Crystal stream channel blockers (north & south of the walkable stone bridge at z = 6.0)
      { id: 'sendero_stream_n', kind: 'circle', cx: 7.0, cz: 1.2, radius: 1.45 },
      { id: 'sendero_stream_s1', kind: 'circle', cx: 8.2, cz: 11.4, radius: 1.95 },
      { id: 'sendero_stream_s2', kind: 'circle', cx: 9.8, cz: 15.6, radius: 1.95 },
      // Four panoramic overlook faceted stone benches (miradores)
      {
        id: 'sendero_bench_estacion_nw',
        kind: 'circle',
        cx: -11.4,
        cz: -2.1,
        radius: 0.72,
      },
      { id: 'sendero_bench_ceiba_n', kind: 'circle', cx: -2.4, cz: -11.2, radius: 0.72 },
      { id: 'sendero_bench_cueva_ne', kind: 'circle', cx: 12.2, cz: -3.1, radius: 0.72 },
      { id: 'sendero_bench_puente_se', kind: 'circle', cx: 2.6, cz: 8.6, radius: 0.72 },
    ],
    triggers: [
      {
        id: 'portal_sendero_to_plaza',
        zoneId: 'sendero_cristales',
        kind: 'portal',
        x: -5.0,
        z: 12.6,
        radius: 2.1,
        labelKey: 'interaction.triggers.returnToPlaza.label',
        actionKey: 'interaction.triggers.returnToPlaza.action',
        targetZoneId: 'aldea_brisa_plaza',
        targetSpawnPointId: 'from_sendero',
        facingYaw: 0,
        anchorHeight: 1.65,
      },
      {
        id: 'inspect_relay_arch',
        zoneId: 'sendero_cristales',
        kind: 'inspect',
        x: 10.2,
        z: -5.0,
        radius: 2.2,
        labelKey: 'interaction.triggers.relayArch.label',
        actionKey: 'interaction.triggers.relayArch.action',
        inspectTitleKey: 'interaction.inspect.relayArch.title',
        inspectBodyKey: 'interaction.inspect.relayArch.body',
        anchorHeight: 1.45,
      },
      {
        id: 'inspect_station_console',
        zoneId: 'sendero_cristales',
        kind: 'inspect',
        x: -7.8,
        z: -5.2,
        radius: 2.1,
        labelKey: 'interaction.triggers.stationConsole.label',
        actionKey: 'interaction.triggers.stationConsole.action',
        inspectTitleKey: 'interaction.inspect.stationConsole.title',
        inspectBodyKey: 'interaction.inspect.stationConsole.body',
        anchorHeight: 1.35,
      },
      {
        id: 'portal_sendero_to_bosque',
        zoneId: 'sendero_cristales',
        kind: 'portal',
        x: -11.2,
        z: 4.8,
        radius: 2.1,
        labelKey: 'e22.world.triggers.goToBosqueDatos.label',
        actionKey: 'e22.world.triggers.goToBosqueDatos.action',
        targetZoneId: 'bosque_datos',
        targetSpawnPointId: 'data_trailhead',
        facingYaw: -1.57,
        anchorHeight: 1.65,
      },
    ],
  },
  bosque_datos: {
    zoneId: 'bosque_datos',
    boundaryPadding: 0,
    walkableRegions: [
      // Bosque de Datos emerald-digital jungle island (radius 19.2 m)
      { kind: 'circle', cx: 0.0, cz: 0.0, radius: 19.2 },
    ],
    obstacles: [
      // Pattern Calibration Terminal monolith (NW: -9.8, -6.4)
      { id: 'bosque_terminal_col', kind: 'circle', cx: -9.8, cz: -6.4, radius: 2.4 },
      // Ancient Data Tree trunk (N: 0.0, -13.6)
      { id: 'bosque_tree_col', kind: 'circle', cx: 0.0, cz: -13.6, radius: 2.1 },
      // Perception Ring flanking monoliths (NE: +8.6, -5.8)
      { id: 'bosque_ring_l', kind: 'circle', cx: 5.8, cz: -7.4, radius: 1.2 },
      { id: 'bosque_ring_r', kind: 'circle', cx: 11.4, cz: -7.4, radius: 1.2 },
      { id: 'bosque_ring_back', kind: 'circle', cx: 8.6, cz: -9.2, radius: 1.5 },
      // Trailhead signpost (-2.6, +2.8)
      { id: 'bosque_sign_col', kind: 'circle', cx: -2.6, cz: 2.8, radius: 0.42 },
    ],
    triggers: [
      {
        id: 'portal_bosque_to_sendero',
        zoneId: 'bosque_datos',
        kind: 'portal',
        x: -5.2,
        z: 12.6,
        radius: 2.1,
        labelKey: 'e22.world.triggers.returnToSendero.label',
        actionKey: 'e22.world.triggers.returnToSendero.action',
        targetZoneId: 'sendero_cristales',
        targetSpawnPointId: 'from_bosque_datos',
        facingYaw: 0,
        anchorHeight: 1.65,
      },
      {
        id: 'inspect_perception_ring',
        zoneId: 'bosque_datos',
        kind: 'inspect',
        x: 8.6,
        z: -5.8,
        radius: 2.3,
        labelKey: 'e22.world.triggers.perceptionRing.label',
        actionKey: 'e22.world.triggers.perceptionRing.action',
        inspectTitleKey: 'e22.world.inspect.perceptionRing.title',
        inspectBodyKey: 'e22.world.inspect.perceptionRing.body',
        anchorHeight: 1.5,
      },
      {
        id: 'inspect_pattern_terminal',
        zoneId: 'bosque_datos',
        kind: 'inspect',
        x: -7.4,
        z: -4.6,
        radius: 2.1,
        labelKey: 'e22.world.triggers.patternTerminal.label',
        actionKey: 'e22.world.triggers.patternTerminal.action',
        inspectTitleKey: 'e22.world.inspect.patternTerminal.title',
        inspectBodyKey: 'e22.world.inspect.patternTerminal.body',
        anchorHeight: 1.4,
      },
    ],
  },
};

function mergeNarrativeNpcsIntoLayout(
  layout: ZoneNavigationLayout
): ZoneNavigationLayout {
  const npcs = getNpcsForZone(layout.zoneId);
  if (npcs.length === 0) {
    return layout;
  }
  const npcObstacles: SolidObstacle[] = npcs.map((npc) => ({
    id: `npc_col_${npc.id}`,
    kind: 'circle',
    cx: npc.position[0],
    cz: npc.position[1],
    radius: npc.colliderRadius,
  }));
  const npcTriggers: ZoneTrigger[] = npcs.map((npc) => ({
    id: `npc_talk_${npc.id}`,
    zoneId: npc.zoneId,
    kind: 'npc',
    npcId: npc.id,
    x: npc.position[0],
    z: npc.position[1],
    radius: npc.interactRadius,
    labelKey: npc.triggerLabelKey,
    actionKey: npc.triggerActionKey,
  }));
  return {
    ...layout,
    obstacles: [...layout.obstacles, ...npcObstacles],
    triggers: [...layout.triggers, ...npcTriggers],
  };
}

export function buildGeneratedTerritoryLayout(
  dossier: LocationDossier,
  blueprintOverride?: WorldMapBlueprint
): ZoneNavigationLayout {
  const blueprint = blueprintOverride ?? getDefaultTerritoryBlueprint(dossier.id);
  const solved = solveGeneratedWorldLayout(blueprint, dossier.connectedZones);
  const safeSpawn = computeSafeSpawnForBlueprint(blueprint);
  const hubPt = mapUnitDiskToWorld(blueprint, 0, 0);

  const triggers: ZoneTrigger[] = solved.portals.map((portal) => ({
    id: `portal_${dossier.id}_to_${portal.targetZoneId}`,
    zoneId: dossier.id,
    kind: 'portal',
    x: portal.x,
    z: portal.z,
    radius: 2.35,
    labelKey: 'e24.world.portalGeneric.label',
    actionKey: 'e24.world.portalGeneric.action',
    targetZoneId: portal.targetZoneId,
  }));

  triggers.push({
    id: `inspect_monument_${dossier.id}`,
    zoneId: dossier.id,
    kind: 'inspect',
    x: Number(hubPt.x.toFixed(2)),
    z: Number((hubPt.z + 3.2).toFixed(2)),
    radius: 2.4,
    labelKey: 'e24.world.monumentTrigger.label',
    actionKey: 'e24.world.monumentTrigger.action',
    inspectTitleKey: dossier.nameKey,
    inspectBodyKey: dossier.subtitleKey,
  });

  if (solved.workshop) {
    triggers.push({
      id: `inspect_workshop_${dossier.id}`,
      zoneId: dossier.id,
      kind: 'inspect',
      x: Number((solved.workshop.x + Math.sin(solved.workshop.rotY) * 2.4).toFixed(2)),
      z: Number((solved.workshop.z + Math.cos(solved.workshop.rotY) * 2.4).toFixed(2)),
      radius: 2.3,
      labelKey: 'interaction.triggers.windmill_terrace.label',
      actionKey: 'interaction.triggers.windmill_terrace.action',
      inspectTitleKey: 'interaction.inspections.windmill_terrace.title',
      inspectBodyKey: 'interaction.inspections.windmill_terrace.body',
    });
  }

  const obstacles: SolidObstacle[] = [
    {
      id: `${dossier.id}_monument_col`,
      kind: 'circle',
      cx: Number(hubPt.x.toFixed(2)),
      cz: Number(hubPt.z.toFixed(2)),
      radius: 2.1,
    },
  ];

  if (solved.workshop) {
    obstacles.push({
      id: `${dossier.id}_workshop_col`,
      kind: 'circle',
      cx: solved.workshop.x,
      cz: solved.workshop.z,
      radius: solved.workshop.colliderRadius,
    });
  }

  for (const house of solved.houses) {
    obstacles.push({
      id: `${dossier.id}_${house.id}_col`,
      kind: 'circle',
      cx: house.x,
      cz: house.z,
      radius: house.colliderRadius,
    });
  }

  for (const fence of solved.fences) {
    for (const t of [0.15, 0.5, 0.85]) {
      const fx = fence.x0 + (fence.x1 - fence.x0) * t;
      const fz = fence.z0 + (fence.z1 - fence.z0) * t;
      if (Math.hypot(fx - safeSpawn.x, fz - safeSpawn.z) < 2.2) continue;
      obstacles.push({
        id: `${dossier.id}_${fence.id}_${Math.round(t * 100)}`,
        kind: 'circle',
        cx: Number(fx.toFixed(2)),
        cz: Number(fz.toFixed(2)),
        radius: 0.34,
      });
    }
  }

  for (const river of solved.rivers) {
    river.points.forEach((pt, idx) => {
      if (Math.hypot(pt.x - safeSpawn.x, pt.z - safeSpawn.z) < 2.6) {
        return;
      }
      const onBridge = solved.bridges.some(
        (b) => Math.hypot(pt.x - b.x, pt.z - b.z) <= b.width * 0.85 + pt.width * 0.35
      );
      if (onBridge) {
        return;
      }
      obstacles.push({
        id: `${dossier.id}_${river.id}_water_${idx}`,
        kind: 'circle',
        cx: Number(pt.x.toFixed(2)),
        cz: Number(pt.z.toFixed(2)),
        radius: Math.max(0.55, pt.width * 0.36),
      });
    });
  }

  return {
    zoneId: dossier.id,
    boundaryPadding: 0.45,
    walkableRegions: [{ kind: 'generated_contour', blueprint }],
    obstacles,
    triggers,
  };
}

function buildAllZoneLayouts(): Record<WorldZoneId, ZoneNavigationLayout> {
  const map: Partial<Record<WorldZoneId, ZoneNavigationLayout>> = {
    aldea_brisa_casa: mergeNarrativeNpcsIntoLayout(
      BASE_ZONE_NAVIGATION_LAYOUTS.aldea_brisa_casa
    ),
    aldea_brisa_plaza: mergeNarrativeNpcsIntoLayout(
      BASE_ZONE_NAVIGATION_LAYOUTS.aldea_brisa_plaza
    ),
    sendero_cristales: mergeNarrativeNpcsIntoLayout(
      BASE_ZONE_NAVIGATION_LAYOUTS.sendero_cristales
    ),
    bosque_datos: mergeNarrativeNpcsIntoLayout(BASE_ZONE_NAVIGATION_LAYOUTS.bosque_datos),
  };
  for (const dossier of TERRITORY_LOCATION_DOSSIERS) {
    if (!dossier.handcrafted) {
      map[dossier.id] = mergeNarrativeNpcsIntoLayout(
        buildGeneratedTerritoryLayout(dossier)
      );
    }
  }
  return map as Record<WorldZoneId, ZoneNavigationLayout>;
}

export const ZONE_NAVIGATION_LAYOUTS: Readonly<
  Record<WorldZoneId, ZoneNavigationLayout>
> = buildAllZoneLayouts();

export function getZoneNavigationLayout(zoneId: WorldZoneId): ZoneNavigationLayout {
  const dossier = LOCATION_DOSSIER_BY_ID[zoneId];
  if (dossier && !dossier.handcrafted && hasRuntimeZoneBlueprintOverride(zoneId)) {
    return mergeNarrativeNpcsIntoLayout(
      buildGeneratedTerritoryLayout(dossier, getEffectiveZoneBlueprint(zoneId))
    );
  }
  return ZONE_NAVIGATION_LAYOUTS[zoneId];
}

function isInsideRegion(
  x: number,
  z: number,
  region: WalkableRegion,
  margin: number
): boolean {
  if (region.kind === 'generated_contour') {
    return clampWorldPointToBlueprint(region.blueprint, x, z, margin).inside;
  }
  if (region.kind === 'box') {
    return (
      x >= region.minX + margin &&
      x <= region.maxX - margin &&
      z >= region.minZ + margin &&
      z <= region.maxZ - margin
    );
  }
  const dx = x - region.cx;
  const dz = z - region.cz;
  const baseRadius =
    region.kind === 'island_perimeter'
      ? getAldeaPerimeterWallInnerRadius(Math.atan2(dz, dx))
      : region.radius;
  const maxR = Math.max(0.1, baseRadius - margin);
  return dx * dx + dz * dz <= maxR * maxR;
}

function projectOntoRegion(
  x: number,
  z: number,
  region: WalkableRegion,
  margin: number
): { readonly x: number; readonly z: number; readonly distSq: number } {
  if (region.kind === 'generated_contour') {
    const res = clampWorldPointToBlueprint(region.blueprint, x, z, margin);
    const dx = x - res.x;
    const dz = z - res.z;
    return { x: res.x, z: res.z, distSq: dx * dx + dz * dz };
  }
  if (region.kind === 'box') {
    const minX = region.minX + margin;
    const maxX = Math.max(minX, region.maxX - margin);
    const minZ = region.minZ + margin;
    const maxZ = Math.max(minZ, region.maxZ - margin);
    const px = Math.min(maxX, Math.max(minX, x));
    const pz = Math.min(maxZ, Math.max(minZ, z));
    const dx = x - px;
    const dz = z - pz;
    return { x: px, z: pz, distSq: dx * dx + dz * dz };
  }
  const dx = x - region.cx;
  const dz = z - region.cz;
  const dist = Math.hypot(dx, dz);
  const baseRadius =
    region.kind === 'island_perimeter'
      ? getAldeaPerimeterWallInnerRadius(Math.atan2(dz, dx))
      : region.radius;
  const maxR = Math.max(0.1, baseRadius - margin);
  if (dist <= maxR) {
    return { x, z, distSq: 0 };
  }
  const scale = maxR / (dist || 1);
  const px = region.cx + dx * scale;
  const pz = region.cz + dz * scale;
  const ex = x - px;
  const ez = z - pz;
  return { x: px, z: pz, distSq: ex * ex + ez * ez };
}

function pushOutOfObstacle(
  x: number,
  z: number,
  obstacle: SolidObstacle,
  radius: number
): { readonly x: number; readonly z: number; readonly collided: boolean } {
  if (obstacle.kind === 'circle') {
    const dx = x - obstacle.cx;
    const dz = z - obstacle.cz;
    const minDist = obstacle.radius + radius;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist) {
      return { x, z, collided: false };
    }
    const dist = Math.sqrt(distSq);
    if (dist < 1e-5) {
      return { x: obstacle.cx, z: obstacle.cz + minDist, collided: true };
    }
    const push = minDist / dist;
    return {
      x: obstacle.cx + dx * push,
      z: obstacle.cz + dz * push,
      collided: true,
    };
  }

  // Circle vs AABB minimum translation vector
  const closestX = Math.min(obstacle.maxX, Math.max(obstacle.minX, x));
  const closestZ = Math.min(obstacle.maxZ, Math.max(obstacle.minZ, z));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z, collided: false };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    return {
      x: x + (dx / dist) * overlap,
      z: z + (dz / dist) * overlap,
      collided: true,
    };
  }

  // Center is directly inside the AABB — push out along shallowest axis
  const penLeft = Math.abs(x - obstacle.minX);
  const penRight = Math.abs(obstacle.maxX - x);
  const penTop = Math.abs(z - obstacle.minZ);
  const penBottom = Math.abs(obstacle.maxZ - z);
  const minPen = Math.min(penLeft, penRight, penTop, penBottom);

  if (minPen === penLeft) {
    return { x: obstacle.minX - radius, z, collided: true };
  }
  if (minPen === penRight) {
    return { x: obstacle.maxX + radius, z, collided: true };
  }
  if (minPen === penTop) {
    return { x, z: obstacle.minZ - radius, collided: true };
  }
  return { x, z: obstacle.maxZ + radius, collided: true };
}

export function resolveZoneCollision(
  zoneId: WorldZoneId,
  proposedX: number,
  proposedZ: number,
  colliderRadius: number = CHARACTER_COLLIDER_RADIUS
): {
  readonly x: number;
  readonly z: number;
  readonly collidedObstacle: boolean;
  readonly clampedToBounds: boolean;
} {
  const layout = getZoneNavigationLayout(zoneId);
  const boundaryMargin = colliderRadius + layout.boundaryPadding;
  let x = proposedX;
  let z = proposedZ;
  let collidedObstacle = false;
  let clampedToBounds = false;

  // Four alternating projection passes guarantee corner-sliding convergence without wall or furniture overlap
  for (let pass = 0; pass < 4; pass += 1) {
    let passChanged = false;

    for (const obstacle of layout.obstacles) {
      const res = pushOutOfObstacle(x, z, obstacle, colliderRadius);
      if (res.collided) {
        x = res.x;
        z = res.z;
        collidedObstacle = true;
        passChanged = true;
      }
    }

    const insideAny = layout.walkableRegions.some((region) =>
      isInsideRegion(x, z, region, boundaryMargin)
    );
    if (!insideAny && layout.walkableRegions.length > 0) {
      let best = projectOntoRegion(x, z, layout.walkableRegions[0], boundaryMargin);
      for (let i = 1; i < layout.walkableRegions.length; i += 1) {
        const candidate = projectOntoRegion(
          x,
          z,
          layout.walkableRegions[i],
          boundaryMargin
        );
        if (candidate.distSq < best.distSq) {
          best = candidate;
        }
      }
      x = best.x;
      z = best.z;
      clampedToBounds = true;
      passChanged = true;
    }

    if (!passChanged) {
      break;
    }
  }

  return { x, z, collidedObstacle, clampedToBounds };
}

/**
 * Ray-vs-AABB slab intersection returning earliest entry t in [0, 1], or null if no hit.
 */
function intersectSegmentAabb(
  origin: Vec3Point,
  dest: Vec3Point,
  box: CameraWallBlocker
): number | null {
  const dx = dest.x - origin.x;
  const dy = dest.y - origin.y;
  const dz = dest.z - origin.z;

  let tMin = 0;
  let tMax = 1;

  const clipAxis = (o: number, d: number, minB: number, maxB: number): boolean => {
    if (Math.abs(d) < 1e-8) {
      return o >= minB && o <= maxB;
    }
    let t1 = (minB - o) / d;
    let t2 = (maxB - o) / d;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    return tMin <= tMax;
  };

  if (
    !clipAxis(origin.x, dx, box.minX, box.maxX) ||
    !clipAxis(origin.y, dy, box.minY, box.maxY) ||
    !clipAxis(origin.z, dz, box.minZ, box.maxZ)
  ) {
    return null;
  }

  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

/**
 * Pure deterministic interior camera wall-containment solver:
 * - Clips the ray from lookAt -> desired camera position against solid interior wall slabs,
 *   doorway piers, and lintel beams so the camera never penetrates or sits behind a wall.
 * - In 'orbit' mode, allows elevated cutaway overview positions above the roof plane cleanly.
 */
export function resolveZoneCameraPosition(
  zoneId: WorldZoneId,
  lookAt: Vec3Point,
  desired: Vec3Point,
  mode: 'follow' | 'orbit'
): CameraContainmentResult {
  const containment = ZONE_NAVIGATION_LAYOUTS[zoneId].cameraContainment;
  if (!containment) {
    return { position: desired, clipped: false };
  }

  // Pass-through cutaway interiors allow 360° camera orbit/follow freely through walls,
  // preserving only safe floor clearance so the camera never clips below the floorboards.
  if (containment.passThroughWalls) {
    if (desired.y < containment.minInteriorY) {
      return {
        position: { x: desired.x, y: containment.minInteriorY, z: desired.z },
        clipped: true,
      };
    }
    return { position: desired, clipped: false };
  }

  // Allow elevated cutaway dollhouse vantage in orbit mode once cleanly above the roof plane
  if (mode === 'orbit' && desired.y >= containment.cutawayRoofClearY) {
    return { position: desired, clipped: false };
  }

  let bestT = 1;
  let clipped = false;

  for (const blocker of containment.wallBlockers) {
    const hitT = intersectSegmentAabb(lookAt, desired, blocker);
    if (hitT !== null && hitT < bestT) {
      bestT = hitT;
      clipped = true;
    }
  }

  const dx = desired.x - lookAt.x;
  const dy = desired.y - lookAt.y;
  const dz = desired.z - lookAt.z;
  const totalDist = Math.hypot(dx, dy, dz);

  let effectiveT = bestT;
  if (clipped && totalDist > 1e-4) {
    // Keep camera slightly clear of the hit plane without collapsing inside the protagonist
    const pullbackT = Math.max(0, bestT - 0.02);
    const minT = Math.min(1, containment.minDistanceFromTarget / totalDist);
    effectiveT = Math.max(Math.min(minT, bestT), pullbackT);
  }

  let rx = lookAt.x + dx * effectiveT;
  let ry = lookAt.y + dy * effectiveT;
  let rz = lookAt.z + dz * effectiveT;

  // Clamp ceiling/floor heights when the resolved camera sits inside the enclosed interior volume
  if (rz <= containment.interiorMaxZ) {
    const clampedY = Math.max(
      containment.minInteriorY,
      Math.min(containment.maxInteriorY, ry)
    );
    if (clampedY !== ry) {
      ry = clampedY;
      clipped = true;
    }
    const clampedX = Math.max(-3.92, Math.min(3.92, rx));
    if (clampedX !== rx) {
      rx = clampedX;
      clipped = true;
    }
    const clampedZ = Math.max(-3.22, rz);
    if (clampedZ !== rz) {
      rz = clampedZ;
      clipped = true;
    }
  }

  return {
    position: { x: rx, y: ry, z: rz },
    clipped,
  };
}

export function findNearestActiveTrigger(
  zoneId: WorldZoneId,
  x: number,
  z: number
): ZoneTrigger | null {
  const layout = getZoneNavigationLayout(zoneId);
  let best: ZoneTrigger | null = null;
  let bestDistSq = Number.POSITIVE_INFINITY;

  for (const trigger of layout.triggers) {
    const dx = x - trigger.x;
    const dz = z - trigger.z;
    const distSq = dx * dx + dz * dz;
    if (distSq <= trigger.radius * trigger.radius && distSq < bestDistSq) {
      best = trigger;
      bestDistSq = distSq;
    }
  }
  return best;
}

function shortestAngleDelta(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) {
    diff += Math.PI * 2;
  }
  return diff;
}

/**
 * Pure deterministic third-person locomotion step:
 * - Converts local WASD/Arrow axes into camera-relative world movement.
 * - Solves solid obstacles + walkable bounds with smooth wall sliding.
 * - Turns Mito smoothly toward the movement vector and evaluates nearby triggers.
 */
export function stepCharacterMovement(
  zoneId: WorldZoneId,
  current: CharacterMotionState,
  input: MovementStepInput
): MovementStepResult {
  const dt = Math.min(0.05, Math.max(0, input.dt));
  const rawMag = Math.hypot(input.moveX, input.moveZ);

  if (rawMag < 0.01 || dt <= 0) {
    const resolvedIdle = resolveZoneCollision(zoneId, current.x, current.z);
    return {
      state: {
        x: resolvedIdle.x,
        z: resolvedIdle.z,
        yaw: current.yaw,
        speed: 0,
        isMoving: false,
        isSprinting: false,
      },
      collidedObstacle: resolvedIdle.collidedObstacle,
      clampedToBounds: resolvedIdle.clampedToBounds,
      activeTrigger: findNearestActiveTrigger(zoneId, resolvedIdle.x, resolvedIdle.z),
    };
  }

  const normX = input.moveX / Math.max(1, rawMag);
  const normZ = input.moveZ / Math.max(1, rawMag);

  // Camera-relative basis on XZ plane (cameraYaw = azimuth around Y where forward is -sin, -cos)
  const sinY = Math.sin(input.cameraYaw);
  const cosY = Math.cos(input.cameraYaw);
  const worldDirX = normX * cosY + normZ * sinY;
  const worldDirZ = -normX * sinY + normZ * cosY;

  const targetSpeed = input.sprint ? SPRINT_SPEED_MPS : WALK_SPEED_MPS;
  const stepDist = targetSpeed * Math.min(1, rawMag) * dt;
  const proposedX = current.x + worldDirX * stepDist;
  const proposedZ = current.z + worldDirZ * stepDist;

  const resolved = resolveZoneCollision(zoneId, proposedX, proposedZ);
  const actualDist = Math.hypot(resolved.x - current.x, resolved.z - current.z);
  const actualSpeed = dt > 0 ? actualDist / dt : 0;

  const targetYaw = Math.atan2(worldDirX, worldDirZ);
  const turnAlpha = 1 - Math.exp(-12 * dt);
  const nextYaw = current.yaw + shortestAngleDelta(current.yaw, targetYaw) * turnAlpha;

  return {
    state: {
      x: resolved.x,
      z: resolved.z,
      yaw: nextYaw,
      speed: Number(actualSpeed.toFixed(2)),
      isMoving: actualSpeed > 0.12,
      isSprinting: input.sprint && actualSpeed > WALK_SPEED_MPS * 0.9,
    },
    collidedObstacle: resolved.collidedObstacle,
    clampedToBounds: resolved.clampedToBounds,
    activeTrigger: findNearestActiveTrigger(zoneId, resolved.x, resolved.z),
  };
}

/**
 * Resolves the world-space vertical offset (meters above ground) where the subtle
 * proximity cue and projected floating label should anchor above an active trigger.
 */
export function resolveTriggerAnchorHeight(
  trigger: ZoneTrigger,
  npcEffectiveHeight?: number
): number {
  if (typeof trigger.anchorHeight === 'number' && Number.isFinite(trigger.anchorHeight)) {
    return trigger.anchorHeight;
  }
  if (trigger.kind === 'npc') {
    const baseHeight =
      typeof npcEffectiveHeight === 'number' && Number.isFinite(npcEffectiveHeight)
        ? npcEffectiveHeight
        : 1.62;
    return Number((baseHeight + 0.34).toFixed(3));
  }
  if (trigger.kind === 'portal') {
    return 1.5;
  }
  return 1.2;
}

/**
 * Pure viewport clamping for projected 3D -> 2D world-space interaction tags.
 * Keeps the discreet label within safe screen margins so it never clips off-edge
 * or collides with top HUD / bottom interaction dock.
 */
export function clampProjectedTriggerAnchor(
  triggerId: string,
  ndcX: number,
  ndcY: number,
  ndcZ: number,
  viewportWidth: number,
  viewportHeight: number
): ProjectedTriggerAnchor {
  if (
    viewportWidth <= 0 ||
    viewportHeight <= 0 ||
    !Number.isFinite(ndcX) ||
    !Number.isFinite(ndcY) ||
    !Number.isFinite(ndcZ) ||
    ndcZ > 1 ||
    ndcZ < -1
  ) {
    return {
      triggerId,
      visible: false,
      xPx: 0,
      yPx: 0,
      clamped: false,
    };
  }

  const rawX = (ndcX * 0.5 + 0.5) * viewportWidth;
  const rawY = (-ndcY * 0.5 + 0.5) * viewportHeight;

  const padX = Math.min(110, Math.max(24, viewportWidth * 0.1));
  const minX = padX;
  const maxX = Math.max(minX, viewportWidth - padX);
  const minY = 68;
  const maxY = Math.max(minY, viewportHeight - 148);

  const clampedX = Math.max(minX, Math.min(maxX, rawX));
  const clampedY = Math.max(minY, Math.min(maxY, rawY));
  const clamped = Math.abs(clampedX - rawX) > 0.5 || Math.abs(clampedY - rawY) > 0.5;

  return {
    triggerId,
    visible: true,
    xPx: Math.round(clampedX),
    yPx: Math.round(clampedY),
    clamped,
  };
}
