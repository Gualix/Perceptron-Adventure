/**
 * Pure Procedural World Generator Engine — Stage E28.
 *
 * Framework-agnostic (0 Three.js, 0 React, 0 DOM):
 * - Bijective non-circular domain diffeomorphisms Φ(u, v) <-> (x, z) across 6 topologies
 * - 4 variable map size tiers (compact -> expansive) with adaptive hex ring counts
 * - Multi-level elevation profiles (terraces with walkable ramps, ridges, amphitheaters)
 * - Carved river splines, bridges, and rim waterfall anchors
 * - Deterministic non-overlapping spatial layout solver for houses, workshop,
 *   fences (with open gates), animals (cows, sheep, chickens), trees, rocks, and portals.
 */

import {
  WorldMapBlueprintSchema,
  type WorldBiomeKind,
  type WorldCustomPalette,
  type WorldElevationProfile,
  type WorldFenceStyle,
  type WorldHouseVariety,
  type WorldMapBlueprint,
  type WorldPathStyle,
  type WorldReliefStamp,
  type WorldReliefStampMode,
  type WorldRiverMode,
  type WorldRockDensity,
  type WorldSizeTier,
  type WorldTopologyKind,
  type WorldTreeDensity,
  type WorldVillagePropsDensity,
} from '../../packages/contracts/src/index';
import { TERRITORY_LOCATION_DOSSIERS, type ExtendedWorldZoneId } from './territoryAtlas';

export type {
  WorldBiomeKind,
  WorldCustomPalette,
  WorldElevationProfile,
  WorldFenceStyle,
  WorldHouseVariety,
  WorldMapBlueprint,
  WorldPathStyle,
  WorldReliefStamp,
  WorldReliefStampMode,
  WorldRiverMode,
  WorldRockDensity,
  WorldSizeTier,
  WorldTopologyKind,
  WorldTreeDensity,
  WorldVillagePropsDensity,
};

export interface WorldSizeSpec {
  readonly baseRadius: number;
  readonly hexRings: number;
  readonly treeMultiplier: number;
}

export const WORLD_SIZE_SPECS: Readonly<Record<WorldSizeTier, WorldSizeSpec>> = {
  compact: { baseRadius: 20, hexRings: 14, treeMultiplier: 0.75 },
  standard: { baseRadius: 27, hexRings: 18, treeMultiplier: 1.0 },
  large: { baseRadius: 36, hexRings: 22, treeMultiplier: 1.35 },
  expansive: { baseRadius: 46, hexRings: 26, treeMultiplier: 1.75 },
};

export interface WorldPoint2D {
  readonly x: number;
  readonly z: number;
}

export interface RiverSamplePoint {
  readonly x: number;
  readonly z: number;
  readonly bankY: number;
  readonly waterY: number;
  readonly bedY: number;
  readonly width: number;
  readonly tangentX: number;
  readonly tangentZ: number;
}

export interface RiverBranchLayout {
  readonly id: string;
  readonly points: readonly RiverSamplePoint[];
  readonly hasWaterfall: boolean;
}

export interface BridgePlacement {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly deckY: number;
  readonly rotY: number;
  readonly spanLength: number;
  readonly width: number;
}

export type HouseArchitectureStyle = 'cottage' | 'two_story' | 'l_wing';

export interface HousePlacement {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly width: number;
  readonly depth: number;
  readonly wallHeight: number;
  readonly architecture: HouseArchitectureStyle;
  readonly accentStyle: 'bench' | 'firewood' | 'planter';
  readonly colliderRadius: number;
}

export interface VillagePropPlacement {
  readonly id: string;
  readonly kind: 'well' | 'lantern' | 'bench' | 'barrel_cluster' | 'signpost';
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
}

export interface WorkshopPlacement {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly colliderRadius: number;
}

export interface FenceSegmentPlacement {
  readonly id: string;
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
  readonly material: 'wood' | 'stone';
}

export interface AnimalPlacement {
  readonly id: string;
  readonly species: 'cow' | 'sheep' | 'chicken';
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly scale: number;
  readonly variantIndex: number;
}

export interface TreePlacement {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly scale: number;
  readonly kind: 'broadleaf' | 'conifer_or_palm' | 'landmark' | 'bush' | 'fallen_log';
}

export interface RockPlacement {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotX: number;
  readonly rotY: number;
  readonly rotZ: number;
  readonly scale: number;
}

export interface PortalPlacement {
  readonly targetZoneId: ExtendedWorldZoneId;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
}

export interface PathPolyline {
  readonly points: readonly WorldPoint2D[];
  readonly halfWidth: number;
}

export interface SolvedGeneratedWorldLayout {
  readonly blueprint: WorldMapBlueprint;
  readonly approxSpanX: number;
  readonly approxSpanZ: number;
  readonly portals: readonly PortalPlacement[];
  readonly paths: readonly PathPolyline[];
  readonly rivers: readonly RiverBranchLayout[];
  readonly bridges: readonly BridgePlacement[];
  readonly workshop: WorkshopPlacement | null;
  readonly houses: readonly HousePlacement[];
  readonly villageProps: readonly VillagePropPlacement[];
  readonly fences: readonly FenceSegmentPlacement[];
  readonly animals: readonly AnimalPlacement[];
  readonly trees: readonly TreePlacement[];
  readonly rocks: readonly RockPlacement[];
}

export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1)));
  return t * t * (3 - 2 * t);
}

interface TopologyTransformParams {
  readonly baseRadius: number;
  readonly alphaX: number;
  readonly alphaZ: number;
  readonly phase1: number;
  readonly phase2: number;
  readonly phase3: number;
}

function getTopologyParams(blueprint: WorldMapBlueprint): TopologyTransformParams {
  const baseRadius = WORLD_SIZE_SPECS[blueprint.sizeTier].baseRadius;
  const seed = blueprint.seed;
  const phase1 = ((seed % 37) / 37) * Math.PI * 2;
  const phase2 = (((seed * 7) % 53) / 53) * Math.PI * 2;
  const phase3 = (((seed * 13) % 71) / 71) * Math.PI * 2;

  switch (blueprint.topology) {
    case 'elongated_valley':
      return { baseRadius, alphaX: 1.56, alphaZ: 0.74, phase1, phase2, phase3 };
    case 'crescent_bay':
      return { baseRadius, alphaX: 1.34, alphaZ: 0.88, phase1, phase2, phase3 };
    case 'twin_peninsula':
      return { baseRadius, alphaX: 1.46, alphaZ: 0.88, phase1, phase2, phase3 };
    case 'terraced_highlands':
      return { baseRadius, alphaX: 1.2, alphaZ: 1.06, phase1, phase2, phase3 };
    case 'canyon_corridor':
      return { baseRadius, alphaX: 1.64, alphaZ: 0.68, phase1, phase2, phase3 };
    case 'organic_archipelago':
    default:
      return { baseRadius, alphaX: 1.12, alphaZ: 0.96, phase1, phase2, phase3 };
  }
}

/**
 * Strictly positive angular radial factor s(theta) >= 0.54 > 0.
 * Because (u1, v1) = s(theta) * (u, v) preserves atan2(v1, u1) === atan2(v, u),
 * its inverse is 100% analytical with zero iteration error.
 */
function radialShapeScale(
  topology: WorldTopologyKind,
  theta: number,
  p: TopologyTransformParams
): number {
  switch (topology) {
    case 'organic_archipelago':
      return (
        1 +
        0.15 * Math.cos(2 * theta + p.phase1) +
        0.11 * Math.sin(3 * theta + p.phase2) +
        0.06 * Math.cos(5 * theta + p.phase3)
      );
    case 'elongated_valley':
      return (
        1 + 0.08 * Math.cos(3 * theta + p.phase1) + 0.05 * Math.sin(4 * theta + p.phase2)
      );
    case 'crescent_bay': {
      const bayIndent = Math.max(0, Math.sin(theta));
      return 1 - 0.24 * bayIndent * bayIndent + 0.07 * Math.cos(3 * theta + p.phase1);
    }
    case 'twin_peninsula': {
      const c = Math.cos(theta);
      return 0.58 + 0.48 * c * c + 0.05 * Math.sin(3 * theta + p.phase1);
    }
    case 'terraced_highlands': {
      const ac = Math.pow(Math.abs(Math.cos(theta)), 3.6);
      const as = Math.pow(Math.abs(Math.sin(theta)), 3.6);
      const superEllipse = Math.pow(ac + as, -1 / 3.6);
      return superEllipse * (0.94 + 0.04 * Math.cos(6 * theta + p.phase1));
    }
    case 'canyon_corridor':
      return (
        0.82 + 0.22 * Math.abs(Math.cos(theta)) + 0.06 * Math.cos(4 * theta + p.phase2)
      );
  }
}

function spineBendOffset(
  topology: WorldTopologyKind,
  u1: number,
  p: TopologyTransformParams
): number {
  switch (topology) {
    case 'organic_archipelago':
      return 0.08 * Math.sin(1.7 * u1 + p.phase1 * 0.3);
    case 'elongated_valley':
      return 0.28 * Math.sin(2.05 * u1 + p.phase2 * 0.25);
    case 'crescent_bay':
      return 0.42 * (u1 * u1 - 0.36);
    case 'twin_peninsula':
      return 0.14 * Math.sin(2.3 * u1);
    case 'terraced_highlands':
      return 0.05 * u1;
    case 'canyon_corridor':
      return 0.32 * Math.sin(2.45 * u1) + 0.1 * Math.cos(1.3 * u1);
  }
}

/**
 * Forward diffeomorphism Φ(u, v) -> (x, z) mapping unit disk (u^2 + v^2 <= 1)
 * onto the non-circular world landmass.
 */
export function mapUnitDiskToWorld(
  blueprint: WorldMapBlueprint,
  u: number,
  v: number
): WorldPoint2D {
  const p = getTopologyParams(blueprint);
  if (Math.abs(u) < 1e-12 && Math.abs(v) < 1e-12) {
    return {
      x: 0,
      z: p.baseRadius * spineBendOffset(blueprint.topology, 0, p),
    };
  }
  const theta = Math.atan2(v, u);
  const s = radialShapeScale(blueprint.topology, theta, p);
  const u1 = s * u;
  const v1 = s * v;
  const x = p.baseRadius * p.alphaX * u1;
  const z = p.baseRadius * (p.alphaZ * v1 + spineBendOffset(blueprint.topology, u1, p));
  return { x, z };
}

/**
 * Exact closed-form analytical inverse Φ^-1(x, z) -> (u, v).
 * Point (x, z) is inside the island iff hypot(u, v) <= 1.
 */
export function inverseWorldToUnitDisk(
  blueprint: WorldMapBlueprint,
  x: number,
  z: number
): { readonly u: number; readonly v: number; readonly r: number } {
  const p = getTopologyParams(blueprint);
  const u1 = x / (p.baseRadius * p.alphaX);
  const v1 = (z / p.baseRadius - spineBendOffset(blueprint.topology, u1, p)) / p.alphaZ;
  if (Math.abs(u1) < 1e-12 && Math.abs(v1) < 1e-12) {
    return { u: 0, v: 0, r: 0 };
  }
  const theta = Math.atan2(v1, u1);
  const s = radialShapeScale(blueprint.topology, theta, p);
  const u = u1 / s;
  const v = v1 / s;
  return { u, v, r: Math.hypot(u, v) };
}

/**
 * Clamps an arbitrary world point (x, z) onto the non-circular walkable interior
 * leaving `marginMeters` clearance from the cliff rim.
 */
export function clampWorldPointToBlueprint(
  blueprint: WorldMapBlueprint,
  x: number,
  z: number,
  marginMeters: number
): { readonly x: number; readonly z: number; readonly inside: boolean } {
  const baseR = WORLD_SIZE_SPECS[blueprint.sizeTier].baseRadius;
  const normalizedMargin = Math.min(0.45, Math.max(0.01, marginMeters / baseR));
  const maxR = 1 - normalizedMargin;
  const inv = inverseWorldToUnitDisk(blueprint, x, z);
  if (inv.r <= maxR) {
    return { x, z, inside: true };
  }
  const scale = maxR / (inv.r || 1);
  const projected = mapUnitDiskToWorld(blueprint, inv.u * scale, inv.v * scale);
  return { x: projected.x, z: projected.z, inside: false };
}

function quantizeTerraceWithWalkableRamp(value01: number, levels: number): number {
  if (levels <= 1) {
    return value01;
  }
  const clamped = Math.max(0, Math.min(0.9999, value01));
  const scaled = clamped * levels;
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  // Wide smoothstep ramp (0.28..0.76) ensures Mito walks effortlessly between terraces
  const ramped = idx + smoothstep(0.28, 0.76, frac);
  return ramped / levels;
}

/**
 * Base terrain height BEFORE river carving (used both for river bank reference and terrain).
 */
export function computeBaseTerrainHeight(
  blueprint: WorldMapBlueprint,
  x: number,
  z: number
): number {
  const { u, v, r } = inverseWorldToUnitDisk(blueprint, x, z);
  const phase = (blueprint.seed % 29) * 0.27;
  const amp = blueprint.elevation.amplitude;
  const levels = blueprint.elevation.terraceLevels;

  const organicWave =
    Math.sin(x * 0.14 + phase) * Math.cos(z * 0.13 - phase * 0.6) * 0.16 +
    Math.cos((x - z) * 0.09 + phase) * 0.09;

  let field01 = 0.35;
  switch (blueprint.elevation.profile) {
    case 'gentle_rolling': {
      const dome = Math.max(0, 1 - r * r * 0.75) * 0.55;
      field01 = Math.max(0, Math.min(1, dome + 0.25 + organicWave));
      if (levels > 1) {
        field01 =
          field01 * 0.45 + quantizeTerraceWithWalkableRamp(field01, levels) * 0.55;
      }
      break;
    }
    case 'stepped_plateaus': {
      const raw =
        0.5 -
        u * 0.48 +
        v * 0.32 +
        Math.sin(u * 2.4 + phase) * 0.14 +
        Math.max(0, 0.22 - r * 0.2);
      const norm = Math.max(0, Math.min(1, raw));
      field01 = quantizeTerraceWithWalkableRamp(norm, Math.max(2, levels));
      break;
    }
    case 'ridge_and_basin': {
      const ridge =
        0.48 + 0.38 * Math.sin(v * 2.1 + 0.4) + 0.16 * Math.cos(u * 2.2 - phase * 0.4);
      const norm = Math.max(0, Math.min(1, ridge));
      field01 = levels > 1 ? quantizeTerraceWithWalkableRamp(norm, levels) : norm;
      break;
    }
    case 'highland_amphitheater': {
      const bowl = Math.min(1, Math.max(0, 0.18 + r * r * 0.76 + (v < 0 ? 0.12 : -0.06)));
      field01 = levels > 1 ? quantizeTerraceWithWalkableRamp(bowl, levels) : bowl;
      break;
    }
  }

  // Soft rim taper on outermost 8% so lip meets cliff cleanly
  const rimTaper = 1 - smoothstep(0.9, 1.04, r) * 0.35;
  let height =
    0.42 + (field01 * amp + organicWave * Math.min(1.2, amp * 0.35)) * rimTaper;

  // Apply interactive 3D sculpted radial relief stamps deterministically
  const stamps = blueprint.reliefStamps;
  if (stamps && stamps.length > 0) {
    const edgeGuard = 1 - smoothstep(0.84, 1.02, r);
    for (let i = 0; i < stamps.length; i += 1) {
      const s = stamps[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const distSq = dx * dx + dz * dz;
      const radSq = s.radius * s.radius;
      if (distSq >= radSq) continue;
      const dist = Math.sqrt(distSq);
      // Smooth C1 cosine falloff from 1 at center to 0 at radius
      const falloff = 0.5 * (1 + Math.cos((Math.PI * dist) / s.radius)) * edgeGuard;
      if (falloff <= 0) continue;

      if (s.mode === 'raise') {
        height += Math.abs(s.delta) * falloff;
      } else if (s.mode === 'lower') {
        height -= Math.abs(s.delta) * falloff;
      } else if (s.mode === 'flatten') {
        const target = s.targetHeight ?? height;
        const blend = Math.min(1, Math.max(0.25, Math.abs(s.delta) * 0.72)) * falloff;
        height = height + (target - height) * blend;
      } else if (s.mode === 'smooth') {
        const target = s.targetHeight ?? 0.42 + amp * 0.45 * rimTaper;
        const blend = Math.min(0.85, Math.max(0.2, Math.abs(s.delta) * 0.55)) * falloff;
        height = height + (target - height) * blend;
      }
    }
    height = Math.max(0.18, Math.min(11.5, height));
  }

  return height;
}

function buildRiverControlPolylinesUnit(
  blueprint: WorldMapBlueprint
): readonly (readonly [number, number][])[] {
  if (blueprint.river.mode === 'none') {
    return [];
  }
  const seedShift = ((blueprint.seed % 19) / 19 - 0.5) * 0.16;

  if (blueprint.river.mode === 'central_pond_outlet') {
    const pts: [number, number][] = [];
    const steps = 18;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const u = 0.16 + t * 0.84;
      const v = -0.14 + Math.sin(t * Math.PI * 1.3 + seedShift) * 0.18;
      pts.push([u, v]);
    }
    return [pts];
  }

  const main: [number, number][] = [];
  const steps = 24;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const u = -0.78 + t * 1.78;
    const v = 0.22 * Math.sin(t * Math.PI * 1.85 + seedShift * 3) - 0.16 + t * 0.12;
    main.push([u, v]);
  }

  if (blueprint.river.mode === 'twin_forks') {
    const fork: [number, number][] = [];
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      const u = -0.55 + t * 0.72;
      const v = 0.56 - t * 0.68 + Math.sin(t * Math.PI) * 0.08;
      fork.push([u, v]);
    }
    return [main, fork];
  }

  return [main];
}

function distToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): { readonly dist: number; readonly t: number } {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-9) {
    return { dist: Math.hypot(px - ax, pz - az), t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  return { dist: Math.hypot(px - cx, pz - cz), t };
}

interface CachedRiverWorldPolyline {
  readonly worldPts: readonly WorldPoint2D[];
  readonly hasWaterfall: boolean;
}

const riverCache = new WeakMap<WorldMapBlueprint, readonly CachedRiverWorldPolyline[]>();

function getRiverWorldPolylines(
  blueprint: WorldMapBlueprint
): readonly CachedRiverWorldPolyline[] {
  const hit = riverCache.get(blueprint);
  if (hit) {
    return hit;
  }
  const unitPolys = buildRiverControlPolylinesUnit(blueprint);
  const built: CachedRiverWorldPolyline[] = unitPolys.map((poly, idx) => ({
    worldPts: poly.map(([u, v]) => mapUnitDiskToWorld(blueprint, u, v)),
    hasWaterfall: idx === 0 && blueprint.river.waterfall,
  }));
  riverCache.set(blueprint, built);
  return built;
}

export function getRiverProximity(
  blueprint: WorldMapBlueprint,
  x: number,
  z: number
): { readonly minDist: number; readonly inChannel: boolean; readonly inWater: boolean } {
  if (blueprint.river.mode === 'none') {
    return { minDist: Infinity, inChannel: false, inWater: false };
  }
  const polys = getRiverWorldPolylines(blueprint);
  let minDist = Infinity;
  for (const poly of polys) {
    const pts = poly.worldPts;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const d = distToSegment2D(
        x,
        z,
        pts[i].x,
        pts[i].z,
        pts[i + 1].x,
        pts[i + 1].z
      ).dist;
      if (d < minDist) {
        minDist = d;
      }
    }
  }
  if (blueprint.river.mode === 'central_pond_outlet' && polys.length > 0) {
    const origin = polys[0].worldPts[0];
    const pondDist = Math.max(0, Math.hypot(x - origin.x, z - origin.z) - 2.4);
    if (pondDist < minDist) {
      minDist = pondDist;
    }
  }
  const halfW = blueprint.river.width * 0.5;
  return {
    minDist,
    inChannel: minDist <= halfW + 1.15,
    inWater: minDist <= halfW,
  };
}

/**
 * Shared deterministic ground height `groundHeightAt(x, z)` including multi-tier
 * terraces, walkable ramps, and smooth U-shaped river channel excavation.
 */
export function computeGeneratedGroundHeight(
  blueprint: WorldMapBlueprint,
  x: number,
  z: number
): number {
  const baseY = computeBaseTerrainHeight(blueprint, x, z);
  if (blueprint.river.mode === 'none') {
    return Number(baseY.toFixed(3));
  }
  const prox = getRiverProximity(blueprint, x, z);
  const outerHalf = blueprint.river.width * 0.5 + 1.15;
  if (prox.minDist >= outerHalf) {
    return Number(baseY.toFixed(3));
  }
  const carveFactor =
    1 - smoothstep(blueprint.river.width * 0.24, outerHalf, prox.minDist);
  const carvedY = baseY - 0.94 * carveFactor;
  return Number(carvedY.toFixed(3));
}

export function computeGeneratedGroundSlope(
  blueprint: WorldMapBlueprint,
  x: number,
  z: number
): number {
  const eps = 0.55;
  const hx =
    (computeGeneratedGroundHeight(blueprint, x + eps, z) -
      computeGeneratedGroundHeight(blueprint, x - eps, z)) /
    (2 * eps);
  const hz =
    (computeGeneratedGroundHeight(blueprint, x, z + eps) -
      computeGeneratedGroundHeight(blueprint, x, z - eps)) /
    (2 * eps);
  return Math.hypot(hx, hz);
}

export function isPointNearAnyPath(
  paths: readonly PathPolyline[],
  x: number,
  z: number,
  extraMargin = 0
): boolean {
  for (const path of paths) {
    const limit = path.halfWidth + extraMargin;
    for (let i = 0; i < path.points.length - 1; i += 1) {
      const a = path.points[i];
      const b = path.points[i + 1];
      if (distToSegment2D(x, z, a.x, a.z, b.x, b.z).dist <= limit) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Computes a guaranteed-safe entry spawn point inside ANY non-circular topology
 * and outside river water channels.
 */
export function computeSafeSpawnForBlueprint(blueprint: WorldMapBlueprint): {
  readonly x: number;
  readonly y: number;
  readonly z: number;
} {
  const candidates: readonly [number, number][] = [
    [0, 0.42],
    [0, -0.42],
    [-0.38, 0.24],
    [0.38, 0.24],
    [-0.42, -0.2],
    [0.42, -0.2],
  ];
  for (const [u, v] of candidates) {
    const pt = mapUnitDiskToWorld(blueprint, u, v);
    if (!getRiverProximity(blueprint, pt.x, pt.z).inChannel) {
      return {
        x: Number(pt.x.toFixed(2)),
        y: computeGeneratedGroundHeight(blueprint, pt.x, pt.z),
        z: Number(pt.z.toFixed(2)),
      };
    }
  }
  const fallback = mapUnitDiskToWorld(blueprint, 0, 0.36);
  return {
    x: Number(fallback.x.toFixed(2)),
    y: computeGeneratedGroundHeight(blueprint, fallback.x, fallback.z),
    z: Number(fallback.z.toFixed(2)),
  };
}

/**
 * Solves non-overlapping placements for portals, paths, rivers, bridges,
 * workshop, houses, fences, animals, trees, and rocks on ANY topology and scale.
 */
export function solveGeneratedWorldLayout(
  blueprint: WorldMapBlueprint,
  connectedZones: readonly ExtendedWorldZoneId[] = []
): SolvedGeneratedWorldLayout {
  const rand = createSeededRng(blueprint.seed * 131 + 17);
  const sizeSpec = WORLD_SIZE_SPECS[blueprint.sizeTier];
  const groundAt = (x: number, z: number) =>
    computeGeneratedGroundHeight(blueprint, x, z);

  // Measure real bounding span of the non-circular contour
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < 48; i += 1) {
    const a = (i / 48) * Math.PI * 2;
    const pt = mapUnitDiskToWorld(blueprint, Math.cos(a), Math.sin(a));
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.z < minZ) minZ = pt.z;
    if (pt.z > maxZ) maxZ = pt.z;
  }

  // 1. Rivers & Bridges
  const riverPolys = getRiverWorldPolylines(blueprint);
  const rivers: RiverBranchLayout[] = riverPolys.map((poly, branchIdx) => {
    let runningBankY = Infinity;
    const samples: RiverSamplePoint[] = poly.worldPts.map((pt, idx) => {
      const next = poly.worldPts[Math.min(poly.worldPts.length - 1, idx + 1)];
      const prev = poly.worldPts[Math.max(0, idx - 1)];
      const dx = next.x - prev.x;
      const dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;
      const rawBankY = computeBaseTerrainHeight(blueprint, pt.x, pt.z);
      // Enforce monotonically non-increasing water height downstream so water never flows uphill
      runningBankY = Math.min(runningBankY, rawBankY + 0.08);
      return {
        x: pt.x,
        z: pt.z,
        bankY: runningBankY,
        waterY: runningBankY - 0.34,
        bedY: runningBankY - 0.92,
        width:
          blueprint.river.mode === 'central_pond_outlet' && idx < 3
            ? blueprint.river.width * 1.9
            : blueprint.river.width,
        tangentX: dx / len,
        tangentZ: dz / len,
      };
    });
    return {
      id: `river_${branchIdx}`,
      points: samples,
      hasWaterfall: poly.hasWaterfall,
    };
  });

  const bridges: BridgePlacement[] = [];
  if (rivers.length > 0 && rivers[0].points.length >= 6) {
    const mainPts = rivers[0].points;
    const indices =
      blueprint.river.bridges >= 2
        ? [Math.floor(mainPts.length * 0.36), Math.floor(mainPts.length * 0.68)]
        : [Math.floor(mainPts.length * 0.5)];
    indices.forEach((ptIdx, bIdx) => {
      const s = mainPts[ptIdx];
      // Bridge crosses perpendicular to river tangent
      const crossYaw = Math.atan2(-s.tangentX, s.tangentZ);
      bridges.push({
        id: `bridge_${bIdx}`,
        x: s.x,
        z: s.z,
        deckY: s.bankY + 0.18,
        rotY: crossYaw,
        spanLength: blueprint.river.width + 2.6,
        width: 2.3,
      });
    });
  }

  // 2. Portals placed along safe outer disk anchors away from river channel
  const anchorAngles = [Math.PI * 0.5, -Math.PI * 0.5, 0, Math.PI];
  const portals: PortalPlacement[] = connectedZones.map((targetZoneId, idx) => {
    let baseAngle = anchorAngles[idx % anchorAngles.length];
    let chosen = mapUnitDiskToWorld(
      blueprint,
      Math.cos(baseAngle) * 0.74,
      Math.sin(baseAngle) * 0.74
    );
    for (let attempt = 0; attempt < 8; attempt += 1) {
      if (!getRiverProximity(blueprint, chosen.x, chosen.z).inChannel) {
        break;
      }
      baseAngle += 0.26;
      chosen = mapUnitDiskToWorld(
        blueprint,
        Math.cos(baseAngle) * 0.74,
        Math.sin(baseAngle) * 0.74
      );
    }
    const rotToCenter = Math.atan2(-chosen.x, -chosen.z);
    return {
      targetZoneId,
      x: Number(chosen.x.toFixed(2)),
      y: groundAt(chosen.x, chosen.z),
      z: Number(chosen.z.toFixed(2)),
      rotY: rotToCenter,
    };
  });

  // 3. Organic Path Network connecting Center Hub -> Bridges -> Portals
  const hubPt = mapUnitDiskToWorld(blueprint, 0, 0);
  const pathHalfW = blueprint.paths?.width ?? 1.45;
  const paths: PathPolyline[] = [];
  for (const portal of portals) {
    const midBridge = bridges[0];
    if (
      midBridge &&
      Math.sign(portal.z - hubPt.z) !== 0 &&
      getRiverProximity(blueprint, (hubPt.x + portal.x) * 0.5, (hubPt.z + portal.z) * 0.5)
        .minDist <
        blueprint.river.width * 2.2
    ) {
      paths.push({
        halfWidth: pathHalfW,
        points: [hubPt, { x: midBridge.x, z: midBridge.z }, { x: portal.x, z: portal.z }],
      });
    } else {
      const mid = {
        x: (hubPt.x + portal.x) * 0.5 + (rand() - 0.5) * 2.2,
        z: (hubPt.z + portal.z) * 0.5 + (rand() - 0.5) * 2.2,
      };
      paths.push({
        halfWidth: pathHalfW,
        points: [hubPt, mid, { x: portal.x, z: portal.z }],
      });
    }
  }
  if (paths.length === 0) {
    const west = mapUnitDiskToWorld(blueprint, -0.68, 0);
    const east = mapUnitDiskToWorld(blueprint, 0.68, 0);
    paths.push({ halfWidth: pathHalfW, points: [west, hubPt, east] });
  }

  const safeSpawn = computeSafeSpawnForBlueprint(blueprint);
  const occupiedCircles: { x: number; z: number; r: number }[] = [
    { x: hubPt.x, z: hubPt.z, r: 3.4 },
    { x: safeSpawn.x, z: safeSpawn.z, r: 2.8 },
    ...portals.map((p) => ({ x: p.x, z: p.z, r: 3.6 })),
    ...bridges.map((b) => ({ x: b.x, z: b.z, r: b.spanLength * 0.6 })),
  ];

  const isClearSpot = (
    x: number,
    z: number,
    radius: number,
    maxSlope = 0.62,
    avoidPaths = true
  ): boolean => {
    const inv = inverseWorldToUnitDisk(blueprint, x, z);
    if (inv.r > 0.8) {
      return false;
    }
    if (
      getRiverProximity(blueprint, x, z).minDist <
      blueprint.river.width * 0.5 + radius
    ) {
      return false;
    }
    if (computeGeneratedGroundSlope(blueprint, x, z) > maxSlope) {
      return false;
    }
    if (avoidPaths && isPointNearAnyPath(paths, x, z, radius * 0.75)) {
      return false;
    }
    for (const occ of occupiedCircles) {
      if (Math.hypot(x - occ.x, z - occ.z) < occ.r + radius) {
        return false;
      }
    }
    return true;
  };

  // 4. Procedural 3D Workshop Building
  let workshop: WorkshopPlacement | null = null;
  if (blueprint.assets.includeWorkshop) {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const ang = attempt * 0.68 + 0.4;
      const rad = 0.26 + (attempt / 60) * 0.42;
      const pt = mapUnitDiskToWorld(blueprint, Math.cos(ang) * rad, Math.sin(ang) * rad);
      if (isClearSpot(pt.x, pt.z, 3.3, 0.58, true)) {
        const rotY = Math.atan2(hubPt.x - pt.x, hubPt.z - pt.z);
        workshop = {
          x: Number(pt.x.toFixed(2)),
          y: groundAt(pt.x, pt.z),
          z: Number(pt.z.toFixed(2)),
          rotY,
          colliderRadius: 2.55,
        };
        occupiedCircles.push({ x: pt.x, z: pt.z, r: 4.1 });
        paths.push({
          halfWidth: 1.15,
          points: [hubPt, { x: pt.x, z: pt.z }],
        });
        break;
      }
    }
  }

  // 5. Village Houses (0..12) with varied Low Poly architectural typologies
  const houses: HousePlacement[] = [];
  const accents: readonly ('bench' | 'firewood' | 'planter')[] = [
    'bench',
    'firewood',
    'planter',
  ];
  const houseVariety = blueprint.assets.houseVariety ?? 'mixed';
  const pickHouseArchitecture = (idx: number): HouseArchitectureStyle => {
    if (houseVariety === 'classic') {
      return idx % 4 === 3 ? 'l_wing' : 'cottage';
    }
    if (houseVariety === 'highland') {
      return idx % 2 === 0 ? 'two_story' : 'l_wing';
    }
    const cycle: readonly HouseArchitectureStyle[] = ['cottage', 'two_story', 'l_wing'];
    return cycle[idx % cycle.length];
  };

  for (
    let attempt = 0;
    attempt < 180 && houses.length < blueprint.assets.housesCount;
    attempt += 1
  ) {
    const ang = rand() * Math.PI * 2;
    const rad = 0.24 + rand() * 0.54;
    const pt = mapUnitDiskToWorld(blueprint, Math.cos(ang) * rad, Math.sin(ang) * rad);
    if (!isClearSpot(pt.x, pt.z, 2.9, 0.56, true)) {
      continue;
    }
    const architecture = pickHouseArchitecture(houses.length);
    const width = Number((3.3 + (houses.length % 3) * 0.35).toFixed(2));
    const depth = Number((2.8 + ((houses.length + 1) % 2) * 0.35).toFixed(2));
    const wallHeight = Number(
      ((architecture === 'two_story' ? 2.45 : 2.15) + (houses.length % 2) * 0.2).toFixed(
        2
      )
    );
    const rotY = Math.atan2(hubPt.x - pt.x, hubPt.z - pt.z) + (rand() - 0.5) * 0.35;
    houses.push({
      id: `house_${houses.length}`,
      x: Number(pt.x.toFixed(2)),
      y: groundAt(pt.x, pt.z),
      z: Number(pt.z.toFixed(2)),
      rotY,
      width,
      depth,
      wallHeight,
      architecture,
      accentStyle: accents[houses.length % accents.length],
      colliderRadius: Math.max(width, depth) * 0.54,
    });
    occupiedCircles.push({ x: pt.x, z: pt.z, r: 3.45 });

    // Subtle feeder path connecting front door toward hub if clear of river
    const frontX = pt.x + Math.sin(rotY) * (depth * 0.65);
    const frontZ = pt.z + Math.cos(rotY) * (depth * 0.65);
    const midX = (frontX + hubPt.x) * 0.5;
    const midZ = (frontZ + hubPt.z) * 0.5;
    if (
      houses.length <= 5 &&
      !getRiverProximity(blueprint, midX, midZ).inChannel &&
      Math.hypot(frontX - hubPt.x, frontZ - hubPt.z) < sizeSpec.baseRadius * 0.9
    ) {
      paths.push({
        halfWidth: Math.max(0.95, pathHalfW * 0.72),
        points: [{ x: frontX, z: frontZ }, hubPt],
      });
    }
  }

  // 5b. Village Life Props (well, lanterns, benches, barrels, signposts)
  const villageProps: VillagePropPlacement[] = [];
  const propsDensity = blueprint.assets.villageProps ?? 'cozy';
  const maxLanterns = propsDensity === 'minimal' ? 2 : propsDensity === 'cozy' ? 6 : 11;
  const maxBenches = propsDensity === 'minimal' ? 1 : propsDensity === 'cozy' ? 3 : 5;

  // Village well near central hub plaza (when cozy or bustling and clear of river)
  if (propsDensity !== 'minimal' && (houses.length > 0 || workshop !== null)) {
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const ang = attempt * 0.78 + 0.35;
      const wx = hubPt.x + Math.cos(ang) * 4.4;
      const wz = hubPt.z + Math.sin(ang) * 4.4;
      if (
        !getRiverProximity(blueprint, wx, wz).inChannel &&
        !isPointNearAnyPath(paths, wx, wz, 0.75) &&
        computeGeneratedGroundSlope(blueprint, wx, wz) < 0.45
      ) {
        villageProps.push({
          id: 'prop_well_0',
          kind: 'well',
          x: Number(wx.toFixed(2)),
          y: groundAt(wx, wz),
          z: Number(wz.toFixed(2)),
          rotY: Math.atan2(hubPt.x - wx, hubPt.z - wz),
        });
        occupiedCircles.push({ x: wx, z: wz, r: 1.45 });
        break;
      }
    }
  }

  // Directional signpost at plaza edge
  if (portals.length > 0) {
    const sx = hubPt.x - 2.6;
    const sz = hubPt.z + 2.3;
    if (!getRiverProximity(blueprint, sx, sz).inChannel) {
      villageProps.push({
        id: 'prop_signpost_0',
        kind: 'signpost',
        x: Number(sx.toFixed(2)),
        y: groundAt(sx, sz),
        z: Number(sz.toFixed(2)),
        rotY: 0.45,
      });
    }
  }

  // Lanterns along bridge approaches and path midpoints
  let lanternsPlaced = 0;
  for (const br of bridges) {
    if (lanternsPlaced >= maxLanterns) break;
    const lx =
      br.x +
      Math.cos(br.rotY) * (br.width * 0.68) +
      Math.sin(br.rotY) * (br.spanLength * 0.55);
    const lz =
      br.z -
      Math.sin(br.rotY) * (br.width * 0.68) +
      Math.cos(br.rotY) * (br.spanLength * 0.55);
    if (!getRiverProximity(blueprint, lx, lz).inWater) {
      villageProps.push({
        id: `prop_lantern_${lanternsPlaced}`,
        kind: 'lantern',
        x: Number(lx.toFixed(2)),
        y: groundAt(lx, lz),
        z: Number(lz.toFixed(2)),
        rotY: br.rotY,
      });
      lanternsPlaced += 1;
    }
  }
  for (let pIdx = 0; pIdx < paths.length && lanternsPlaced < maxLanterns; pIdx += 1) {
    const path = paths[pIdx];
    if (path.points.length < 2) continue;
    const a = path.points[0];
    const b = path.points[1];
    const mx = (a.x + b.x) * 0.5;
    const mz = (a.z + b.z) * 0.5;
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const side = pIdx % 2 === 0 ? 1 : -1;
    const lx = mx + Math.cos(yaw) * (path.halfWidth + 0.55) * side;
    const lz = mz - Math.sin(yaw) * (path.halfWidth + 0.55) * side;
    const inv = inverseWorldToUnitDisk(blueprint, lx, lz);
    if (
      inv.r < 0.84 &&
      !getRiverProximity(blueprint, lx, lz).inChannel &&
      computeGeneratedGroundSlope(blueprint, lx, lz) < 0.55
    ) {
      villageProps.push({
        id: `prop_lantern_${lanternsPlaced}`,
        kind: 'lantern',
        x: Number(lx.toFixed(2)),
        y: groundAt(lx, lz),
        z: Number(lz.toFixed(2)),
        rotY: yaw,
      });
      lanternsPlaced += 1;
    }
  }

  // Benches & barrel clusters near houses and plaza
  let benchesPlaced = 0;
  for (let hIdx = 0; hIdx < houses.length && benchesPlaced < maxBenches; hIdx += 1) {
    const h = houses[hIdx];
    const bx = h.x + Math.cos(h.rotY) * (h.width * 0.65 + 0.55);
    const bz = h.z - Math.sin(h.rotY) * (h.width * 0.65 + 0.55);
    if (
      inverseWorldToUnitDisk(blueprint, bx, bz).r < 0.82 &&
      !getRiverProximity(blueprint, bx, bz).inChannel
    ) {
      villageProps.push({
        id: `prop_bench_${benchesPlaced}`,
        kind: benchesPlaced % 2 === 0 ? 'bench' : 'barrel_cluster',
        x: Number(bx.toFixed(2)),
        y: groundAt(bx, bz),
        z: Number(bz.toFixed(2)),
        rotY: h.rotY + Math.PI * 0.5,
      });
      benchesPlaced += 1;
    }
  }

  // 6. Pasture Fence Enclosures (with open walkable gate facing center!)
  const fences: FenceSegmentPlacement[] = [];
  const pastureCenters: { x: number; z: number; r: number }[] = [];
  if (blueprint.assets.fenceStyle !== 'none' && blueprint.assets.fenceEnclosures > 0) {
    for (
      let attempt = 0;
      attempt < 100 && pastureCenters.length < blueprint.assets.fenceEnclosures;
      attempt += 1
    ) {
      const ang = rand() * Math.PI * 2;
      const rad = 0.32 + rand() * 0.44;
      const pt = mapUnitDiskToWorld(blueprint, Math.cos(ang) * rad, Math.sin(ang) * rad);
      const corralR = 3.8 + rand() * 1.4;
      if (!isClearSpot(pt.x, pt.z, corralR * 0.92, 0.65, true)) {
        continue;
      }
      const sides = 7;
      const gateSide = 0; // Side 0 faces toward hub -> left open as walkable gateway!
      const baseYaw = Math.atan2(hubPt.z - pt.z, hubPt.x - pt.x);
      const enclosureIdx = pastureCenters.length;
      const useStone =
        blueprint.assets.fenceStyle === 'stone_low_wall' ||
        (blueprint.assets.fenceStyle === 'mixed' && enclosureIdx % 2 === 1);

      for (let s = 0; s < sides; s += 1) {
        if (s === gateSide) {
          continue;
        }
        const a0 = baseYaw + (s / sides) * Math.PI * 2 - Math.PI / sides;
        const a1 = baseYaw + ((s + 1) / sides) * Math.PI * 2 - Math.PI / sides;
        const p0 = clampWorldPointToBlueprint(
          blueprint,
          pt.x + Math.cos(a0) * corralR,
          pt.z + Math.sin(a0) * corralR,
          1.6
        );
        const p1 = clampWorldPointToBlueprint(
          blueprint,
          pt.x + Math.cos(a1) * corralR,
          pt.z + Math.sin(a1) * corralR,
          1.6
        );
        fences.push({
          id: `fence_${enclosureIdx}_${s}`,
          x0: Number(p0.x.toFixed(2)),
          z0: Number(p0.z.toFixed(2)),
          x1: Number(p1.x.toFixed(2)),
          z1: Number(p1.z.toFixed(2)),
          material: useStone ? 'stone' : 'wood',
        });
      }
      pastureCenters.push({ x: pt.x, z: pt.z, r: corralR });
      occupiedCircles.push({ x: pt.x, z: pt.z, r: corralR + 0.8 });
    }
  }

  // 7. Animals (cows, sheep, chickens) inside pastures or open meadows
  const animals: AnimalPlacement[] = [];
  const placeAnimalBatch = (
    species: 'cow' | 'sheep' | 'chicken',
    targetCount: number,
    preferPastures: boolean
  ) => {
    let placed = 0;
    for (
      let attempt = 0;
      attempt < targetCount * 16 && placed < targetCount;
      attempt += 1
    ) {
      let ax: number;
      let az: number;
      if (preferPastures && pastureCenters.length > 0) {
        const corral = pastureCenters[placed % pastureCenters.length];
        const a = rand() * Math.PI * 2;
        const rr = rand() * (corral.r * 0.66);
        ax = corral.x + Math.cos(a) * rr;
        az = corral.z + Math.sin(a) * rr;
      } else if (species === 'chicken' && houses.length > 0) {
        const h = houses[placed % houses.length];
        const a = rand() * Math.PI * 2;
        const rr = h.colliderRadius + 0.9 + rand() * 1.8;
        ax = h.x + Math.cos(a) * rr;
        az = h.z + Math.sin(a) * rr;
      } else {
        const a = rand() * Math.PI * 2;
        const rr = 0.22 + rand() * 0.58;
        const pt = mapUnitDiskToWorld(blueprint, Math.cos(a) * rr, Math.sin(a) * rr);
        ax = pt.x;
        az = pt.z;
      }

      const inv = inverseWorldToUnitDisk(blueprint, ax, az);
      if (inv.r > 0.84) continue;
      if (getRiverProximity(blueprint, ax, az).inChannel) continue;
      if (isPointNearAnyPath(paths, ax, az, 0.5)) continue;

      const scale =
        species === 'cow'
          ? 0.88 + rand() * 0.2
          : species === 'sheep'
            ? 0.86 + rand() * 0.22
            : 0.85 + rand() * 0.25;
      animals.push({
        id: `${species}_${placed}`,
        species,
        x: Number(ax.toFixed(2)),
        y: groundAt(ax, az),
        z: Number(az.toFixed(2)),
        rotY: rand() * Math.PI * 2,
        scale: Number(scale.toFixed(2)),
        variantIndex: placed,
      });
      placed += 1;
    }
  };

  placeAnimalBatch('cow', blueprint.assets.animals.cows, true);
  placeAnimalBatch('sheep', blueprint.assets.animals.sheep, true);
  placeAnimalBatch('chicken', blueprint.assets.animals.chickens, false);

  // 8. Multi-species Trees, Bushes, Fallen Logs & Rocks
  const baseTreeCount =
    blueprint.assets.treeDensity === 'sparse'
      ? 16
      : blueprint.assets.treeDensity === 'balanced'
        ? 38
        : 64;
  const targetTrees = Math.round(baseTreeCount * sizeSpec.treeMultiplier);
  const trees: TreePlacement[] = [];

  for (
    let attempt = 0;
    attempt < targetTrees * 8 && trees.length < targetTrees;
    attempt += 1
  ) {
    const a = rand() * Math.PI * 2;
    const rr = 0.2 + Math.sqrt(rand()) * 0.72;
    const pt = mapUnitDiskToWorld(blueprint, Math.cos(a) * rr, Math.sin(a) * rr);
    if (getRiverProximity(blueprint, pt.x, pt.z).inChannel) continue;
    if (isPointNearAnyPath(paths, pt.x, pt.z, 1.15)) continue;

    let insideBuildingOrCorral = false;
    for (const occ of occupiedCircles) {
      if (Math.hypot(pt.x - occ.x, pt.z - occ.z) < occ.r * 0.88) {
        insideBuildingOrCorral = true;
        break;
      }
    }
    if (insideBuildingOrCorral) continue;

    const roll = rand();
    const kind: TreePlacement['kind'] =
      trees.length === 0 && blueprint.assets.treeDensity !== 'sparse'
        ? 'landmark'
        : roll < 0.44
          ? 'broadleaf'
          : roll < 0.74
            ? 'conifer_or_palm'
            : roll < 0.91
              ? 'bush'
              : 'fallen_log';

    trees.push({
      x: Number(pt.x.toFixed(2)),
      y: groundAt(pt.x, pt.z),
      z: Number(pt.z.toFixed(2)),
      rotY: rand() * Math.PI * 2,
      scale: Number((0.78 + rand() * 0.52).toFixed(2)),
      kind,
    });
  }

  const rockDensity = blueprint.assets.rockDensity ?? 'balanced';
  const baseRockCount =
    rockDensity === 'sparse' ? 10 : rockDensity === 'balanced' ? 18 : 30;
  const targetRocks = Math.round(baseRockCount * sizeSpec.treeMultiplier);
  const rocks: RockPlacement[] = [];
  for (
    let attempt = 0;
    attempt < targetRocks * 6 && rocks.length < targetRocks;
    attempt += 1
  ) {
    const a = rand() * Math.PI * 2;
    const rr = 0.18 + rand() * 0.76;
    const pt = mapUnitDiskToWorld(blueprint, Math.cos(a) * rr, Math.sin(a) * rr);
    if (isPointNearAnyPath(paths, pt.x, pt.z, 0.9)) continue;
    if (getRiverProximity(blueprint, pt.x, pt.z).inWater) continue;
    rocks.push({
      x: Number(pt.x.toFixed(2)),
      y: groundAt(pt.x, pt.z),
      z: Number(pt.z.toFixed(2)),
      rotX: (rand() - 0.5) * 0.35,
      rotY: rand() * Math.PI * 2,
      rotZ: (rand() - 0.5) * 0.35,
      scale: Number((0.42 + rand() * 0.58).toFixed(2)),
    });
  }

  return {
    blueprint,
    approxSpanX: Number((maxX - minX).toFixed(1)),
    approxSpanZ: Number((maxZ - minZ).toFixed(1)),
    portals,
    paths,
    rivers,
    bridges,
    workshop,
    houses,
    villageProps,
    fences,
    animals,
    trees,
    rocks,
  };
}

const TOPOLOGY_ROTATION: readonly WorldTopologyKind[] = [
  'organic_archipelago',
  'elongated_valley',
  'crescent_bay',
  'twin_peninsula',
  'terraced_highlands',
  'canyon_corridor',
];

const SIZE_ROTATION: readonly WorldSizeTier[] = [
  'standard',
  'large',
  'compact',
  'expansive',
];

const ELEVATION_ROTATION: readonly WorldElevationProfile[] = [
  'stepped_plateaus',
  'gentle_rolling',
  'ridge_and_basin',
  'highland_amphitheater',
];

/**
 * Builds rich, non-circular default blueprints for all 22 non-handcrafted
 * territory islands so every destination in the Atlas feels unique out of the box.
 */
export function buildDefaultBlueprintForTerritoryZone(
  zoneId: ExtendedWorldZoneId
): WorldMapBlueprint {
  const dossier =
    TERRITORY_LOCATION_DOSSIERS.find((d) => d.id === zoneId) ??
    TERRITORY_LOCATION_DOSSIERS[4];
  const idx = Math.max(
    0,
    TERRITORY_LOCATION_DOSSIERS.findIndex((d) => d.id === dossier.id)
  );
  const topology = TOPOLOGY_ROTATION[idx % TOPOLOGY_ROTATION.length];
  const sizeTier = SIZE_ROTATION[idx % SIZE_ROTATION.length];
  const elevationProfile = ELEVATION_ROTATION[idx % ELEVATION_ROTATION.length];

  const isSettledBiome =
    dossier.biome === 'breeze_plaza' ||
    dossier.biome === 'fractal_garden' ||
    dossier.biome === 'synaptic_isle';
  const isPastoral =
    dossier.biome === 'breeze_plaza' ||
    dossier.biome === 'fractal_garden' ||
    dossier.biome === 'vector_peaks';

  const riverModes: readonly WorldRiverMode[] = [
    'meandering_stream',
    'central_pond_outlet',
    'none',
    'twin_forks',
  ];
  const riverMode =
    dossier.biome === 'thermo_forge' || dossier.biome === 'silence_citadel'
      ? idx % 2 === 0
        ? 'none'
        : 'meandering_stream'
      : riverModes[idx % riverModes.length];

  return WorldMapBlueprintSchema.parse({
    id: dossier.id,
    targetZoneId: dossier.id,
    name: dossier.id.replace(/_/g, ' '),
    seed: dossier.seed,
    biome: dossier.biome,
    topology,
    sizeTier,
    elevation: {
      profile: elevationProfile,
      amplitude: Number((1.6 + (idx % 4) * 0.85).toFixed(2)),
      terraceLevels: 2 + (idx % 3),
    },
    river: {
      mode: riverMode,
      width: Number((2.2 + (idx % 3) * 0.5).toFixed(1)),
      bridges: riverMode === 'twin_forks' ? 2 : 1,
      waterfall: riverMode !== 'none',
    },
    assets: {
      housesCount: isSettledBiome ? 3 + (idx % 4) : idx % 3 === 0 ? 2 : 0,
      includeWorkshop: idx % 3 === 0 || dossier.id === 'plaza_ciencia',
      treeDensity:
        dossier.biome === 'silence_citadel'
          ? 'sparse'
          : isSettledBiome
            ? 'lush'
            : 'balanced',
      fenceStyle: isPastoral
        ? idx % 2 === 0
          ? 'wood_pasture'
          : 'mixed'
        : dossier.biome === 'glacial_valley'
          ? 'stone_low_wall'
          : 'none',
      fenceEnclosures: isPastoral
        ? 1 + (idx % 2)
        : dossier.biome === 'glacial_valley'
          ? 1
          : 0,
      animals: {
        cows: dossier.biome === 'breeze_plaza' ? 4 : isPastoral ? 2 : 0,
        sheep:
          dossier.biome === 'vector_peaks' || dossier.biome === 'glacial_valley'
            ? 5
            : isPastoral
              ? 3
              : 0,
        chickens: isSettledBiome ? 5 : 0,
      },
    },
  });
}

export interface WorldGeneratorQuickPreset {
  readonly id: string;
  readonly labelKey: string;
  readonly apply: (base: WorldMapBlueprint) => WorldMapBlueprint;
}

const defaultTerritoryBlueprintsCache = new Map<ExtendedWorldZoneId, WorldMapBlueprint>();
const runtimeZoneBlueprintOverrides = new Map<ExtendedWorldZoneId, WorldMapBlueprint>();

export function getDefaultTerritoryBlueprint(
  zoneId: ExtendedWorldZoneId
): WorldMapBlueprint {
  const cached = defaultTerritoryBlueprintsCache.get(zoneId);
  if (cached) {
    return cached;
  }
  const built = buildDefaultBlueprintForTerritoryZone(zoneId);
  defaultTerritoryBlueprintsCache.set(zoneId, built);
  return built;
}

export function getEffectiveZoneBlueprint(
  zoneId: ExtendedWorldZoneId
): WorldMapBlueprint {
  return (
    runtimeZoneBlueprintOverrides.get(zoneId) ?? getDefaultTerritoryBlueprint(zoneId)
  );
}

export function hasRuntimeZoneBlueprintOverride(zoneId: ExtendedWorldZoneId): boolean {
  return runtimeZoneBlueprintOverrides.has(zoneId);
}

export function setRuntimeZoneBlueprintOverride(
  zoneId: ExtendedWorldZoneId,
  blueprint: WorldMapBlueprint | null
): void {
  if (!blueprint) {
    runtimeZoneBlueprintOverrides.delete(zoneId);
    return;
  }
  runtimeZoneBlueprintOverrides.set(zoneId, WorldMapBlueprintSchema.parse(blueprint));
}

export function clearRuntimeZoneBlueprintOverrides(): void {
  runtimeZoneBlueprintOverrides.clear();
}

export const WORLD_GENERATOR_PRESETS: readonly WorldGeneratorQuickPreset[] = [
  {
    id: 'pastoral_valley',
    labelKey: 'e28.presets.pastoral_valley',
    apply: (base) => ({
      ...base,
      biome: 'breeze_plaza',
      topology: 'elongated_valley',
      sizeTier: 'large',
      elevation: { profile: 'stepped_plateaus', amplitude: 2.8, terraceLevels: 3 },
      river: { mode: 'meandering_stream', width: 2.8, bridges: 2, waterfall: true },
      paths: { style: 'curbed', width: 1.55 },
      assets: {
        housesCount: 6,
        houseVariety: 'mixed',
        includeWorkshop: true,
        villageProps: 'cozy',
        treeDensity: 'lush',
        rockDensity: 'balanced',
        fenceStyle: 'wood_pasture',
        fenceEnclosures: 3,
        animals: { cows: 5, sheep: 6, chickens: 8 },
      },
    }),
  },
  {
    id: 'crescent_harbor',
    labelKey: 'e28.presets.crescent_harbor',
    apply: (base) => ({
      ...base,
      biome: 'fractal_garden',
      topology: 'crescent_bay',
      sizeTier: 'standard',
      elevation: { profile: 'highland_amphitheater', amplitude: 3.2, terraceLevels: 3 },
      river: { mode: 'central_pond_outlet', width: 3.0, bridges: 1, waterfall: true },
      paths: { style: 'cobble', width: 1.45 },
      assets: {
        housesCount: 5,
        houseVariety: 'classic',
        includeWorkshop: true,
        villageProps: 'bustling',
        treeDensity: 'balanced',
        rockDensity: 'balanced',
        fenceStyle: 'mixed',
        fenceEnclosures: 2,
        animals: { cows: 2, sheep: 4, chickens: 6 },
      },
    }),
  },
  {
    id: 'highland_terraces',
    labelKey: 'e28.presets.highland_terraces',
    apply: (base) => ({
      ...base,
      biome: 'vector_peaks',
      topology: 'terraced_highlands',
      sizeTier: 'expansive',
      elevation: { profile: 'stepped_plateaus', amplitude: 4.6, terraceLevels: 4 },
      river: { mode: 'twin_forks', width: 2.6, bridges: 2, waterfall: true },
      paths: { style: 'curbed', width: 1.6 },
      assets: {
        housesCount: 4,
        houseVariety: 'highland',
        includeWorkshop: true,
        villageProps: 'cozy',
        treeDensity: 'balanced',
        rockDensity: 'abundant',
        fenceStyle: 'stone_low_wall',
        fenceEnclosures: 3,
        animals: { cows: 3, sheep: 9, chickens: 4 },
      },
    }),
  },
  {
    id: 'twin_isthmus_citadel',
    labelKey: 'e28.presets.twin_isthmus_citadel',
    apply: (base) => ({
      ...base,
      biome: 'glacial_valley',
      topology: 'twin_peninsula',
      sizeTier: 'large',
      elevation: { profile: 'ridge_and_basin', amplitude: 3.8, terraceLevels: 3 },
      river: { mode: 'none', width: 2.2, bridges: 1, waterfall: false },
      paths: { style: 'cobble', width: 1.4 },
      assets: {
        housesCount: 3,
        houseVariety: 'highland',
        includeWorkshop: true,
        villageProps: 'minimal',
        treeDensity: 'sparse',
        rockDensity: 'abundant',
        fenceStyle: 'stone_low_wall',
        fenceEnclosures: 2,
        animals: { cows: 0, sheep: 6, chickens: 0 },
      },
    }),
  },
];
