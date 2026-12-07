/**
 * Pure E16 World Collision, Character Locomotion & Interactive Trigger Rules
 * (Stage E16 — Movimiento e interacción, PLAN_MAESTRO_PERCEPTRON.md §10).
 *
 * Strictly framework-agnostic: zero Three.js, React, or DOM imports so
 * walkable bounds, obstacle sliding, third-person movement, and zone portals
 * are 100% deterministic and unit-testable.
 */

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

export type WalkableRegion = WalkableBoxRegion | WalkableCircleRegion;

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
  readonly kind: 'portal' | 'inspect';
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly labelKey: string;
  readonly actionKey: string;
  readonly targetZoneId?: WorldZoneId;
  readonly targetSpawnPointId?: string;
  readonly inspectTitleKey?: string;
  readonly inspectBodyKey?: string;
}

export interface ZoneNavigationLayout {
  readonly zoneId: WorldZoneId;
  readonly walkableRegions: readonly WalkableRegion[];
  readonly obstacles: readonly SolidObstacle[];
  readonly triggers: readonly ZoneTrigger[];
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

export const CHARACTER_COLLIDER_RADIUS = 0.42;
export const WALK_SPEED_MPS = 4.6;
export const SPRINT_SPEED_MPS = 7.4;

export const ZONE_NAVIGATION_LAYOUTS: Readonly<
  Record<WorldZoneId, ZoneNavigationLayout>
> = {
  aldea_brisa_casa: {
    zoneId: 'aldea_brisa_casa',
    walkableRegions: [
      {
        kind: 'box',
        minX: -4.11,
        maxX: 4.11,
        minZ: -3.41,
        maxZ: 3.92,
      },
    ],
    obstacles: [
      // Study desk (center 1.5, -2.5; size 2.5 x 1.15)
      { id: 'casa_desk', kind: 'box', minX: 0.25, maxX: 2.75, minZ: -3.08, maxZ: -1.92 },
      // Desk stool neatly tucked in front of desk (1.35, -1.78)
      { id: 'casa_stool', kind: 'circle', cx: 1.35, cz: -1.78, radius: 0.3 },
      // Bed (center -3.1, -1.6; size 1.85 x 2.75)
      { id: 'casa_bed', kind: 'box', minX: -4.03, maxX: -2.17, minZ: -2.98, maxZ: -0.22 },
      // Bookshelf (center -1.35, -3.32; size 1.5 x 0.54)
      {
        id: 'casa_bookshelf',
        kind: 'box',
        minX: -2.1,
        maxX: -0.6,
        minZ: -3.59,
        maxZ: -3.05,
      },
      // Explorer supply chest against right wall (center 3.82, 0.35; size 0.86 x 1.32)
      { id: 'casa_chest', kind: 'box', minX: 3.39, maxX: 4.28, minZ: -0.32, maxZ: 1.02 },
      // Front interior doorway wall piers flanking the 4.0m center veranda passage
      {
        id: 'casa_pier_left',
        kind: 'box',
        minX: -4.46,
        maxX: -2.02,
        minZ: 2.16,
        maxZ: 2.48,
      },
      {
        id: 'casa_pier_right',
        kind: 'box',
        minX: 2.02,
        maxX: 4.46,
        minZ: 2.16,
        maxZ: 2.48,
      },
    ],
    triggers: [
      {
        id: 'portal_casa_to_plaza',
        zoneId: 'aldea_brisa_casa',
        kind: 'portal',
        x: 0.0,
        z: 3.35,
        radius: 1.45,
        labelKey: 'interaction.triggers.exitToPlaza.label',
        actionKey: 'interaction.triggers.exitToPlaza.action',
        targetZoneId: 'aldea_brisa_plaza',
        targetSpawnPointId: 'from_casa',
      },
      {
        id: 'inspect_dario_desk',
        zoneId: 'aldea_brisa_casa',
        kind: 'inspect',
        x: 1.5,
        z: -0.95,
        radius: 1.65,
        labelKey: 'interaction.triggers.darioDesk.label',
        actionKey: 'interaction.triggers.darioDesk.action',
        inspectTitleKey: 'interaction.inspect.darioDesk.title',
        inspectBodyKey: 'interaction.inspect.darioDesk.body',
      },
    ],
  },
  aldea_brisa_plaza: {
    zoneId: 'aldea_brisa_plaza',
    walkableRegions: [
      // Main Aldea Brisa island meadow & upper windmill terrace
      {
        kind: 'circle',
        cx: 0.0,
        cz: 0.0,
        radius: 14.5,
      },
      // Arched wooden footbridge spanning East-West along z = -1.6
      {
        kind: 'box',
        minX: 13.0,
        maxX: 20.6,
        minZ: -2.45,
        maxZ: -0.75,
      },
      // East Satellite Islet lookout
      {
        kind: 'circle',
        cx: 22.2,
        cz: -1.6,
        radius: 4.15,
      },
    ],
    obstacles: [
      // Central Root Network Beacon (0, 0.4)
      { id: 'plaza_beacon_col', kind: 'circle', cx: 0.0, cz: 0.4, radius: 1.45 },
      // Windmill seated on its elevated NW terrace hill (-7.5, -5.4)
      { id: 'plaza_windmill_col', kind: 'circle', cx: -7.5, cz: -5.4, radius: 2.0 },
      // Mito's House cottage (-6.2, 4.5)
      { id: 'plaza_cottage_mito', kind: 'circle', cx: -6.2, cz: 4.5, radius: 2.05 },
      // North-east workshop cottage (6.4, -4.2)
      { id: 'plaza_cottage_ne', kind: 'circle', cx: 6.4, cz: -4.2, radius: 1.95 },
      // South terrace cottage (-1.0, 9.6 — moved cleanly out of the pond!)
      { id: 'plaza_cottage_s', kind: 'circle', cx: -1.0, cz: 9.6, radius: 1.95 },
      // South-east koi reflection pond (5.4, 4.9)
      { id: 'plaza_pond_se', kind: 'circle', cx: 5.4, cz: 4.9, radius: 3.15 },
      // East Satellite Islet wind cairn landmark (23.4, -1.6)
      { id: 'plaza_islet_cairn', kind: 'circle', cx: 23.4, cz: -1.6, radius: 0.72 },
    ],
    triggers: [
      {
        id: 'portal_plaza_to_casa',
        zoneId: 'aldea_brisa_plaza',
        kind: 'portal',
        x: -3.6,
        z: 6.1,
        radius: 1.85,
        labelKey: 'interaction.triggers.enterCasa.label',
        actionKey: 'interaction.triggers.enterCasa.action',
        targetZoneId: 'aldea_brisa_casa',
        targetSpawnPointId: 'from_plaza',
      },
      {
        id: 'portal_plaza_to_sendero',
        zoneId: 'aldea_brisa_plaza',
        kind: 'portal',
        x: 6.4,
        z: -8.4,
        radius: 2.0,
        labelKey: 'interaction.triggers.goToSendero.label',
        actionKey: 'interaction.triggers.goToSendero.action',
        targetZoneId: 'sendero_cristales',
        targetSpawnPointId: 'trailhead',
      },
      {
        id: 'inspect_plaza_beacon',
        zoneId: 'aldea_brisa_plaza',
        kind: 'inspect',
        x: 0.0,
        z: 2.5,
        radius: 1.9,
        labelKey: 'interaction.triggers.plazaBeacon.label',
        actionKey: 'interaction.triggers.plazaBeacon.action',
        inspectTitleKey: 'interaction.inspect.plazaBeacon.title',
        inspectBodyKey: 'interaction.inspect.plazaBeacon.body',
      },
      {
        id: 'inspect_islet_lookout',
        zoneId: 'aldea_brisa_plaza',
        kind: 'inspect',
        x: 22.0,
        z: -1.6,
        radius: 1.85,
        labelKey: 'interaction.triggers.isletLookout.label',
        actionKey: 'interaction.triggers.isletLookout.action',
        inspectTitleKey: 'interaction.inspect.isletLookout.title',
        inspectBodyKey: 'interaction.inspect.isletLookout.body',
      },
    ],
  },
  sendero_cristales: {
    zoneId: 'sendero_cristales',
    walkableRegions: [
      // South basalt plateau (center 0, 10.0; radius 7.1 -> inner walkable 6.55)
      { kind: 'circle', cx: 0.0, cz: 10.0, radius: 6.55 },
      // Suspension bridge corridor overlapping both plateaus smoothly (z=-3.85 to +4.55)
      { kind: 'box', minX: -1.16, maxX: 1.16, minZ: -3.85, maxZ: 4.55 },
      // North basalt plateau (center 0, -10.8; radius 8.4 -> inner walkable 7.85)
      { kind: 'circle', cx: 0.0, cz: -10.8, radius: 7.85 },
    ],
    obstacles: [
      // Relay archway pillars (-2.5, -11.4) and (2.5, -11.4)
      { id: 'sendero_pillar_l', kind: 'circle', cx: -2.5, cz: -11.4, radius: 0.72 },
      { id: 'sendero_pillar_r', kind: 'circle', cx: 2.5, cz: -11.4, radius: 0.72 },
      // 4 resonance crystal clusters
      { id: 'sendero_crystal_nw', kind: 'circle', cx: -4.8, cz: -8.2, radius: 1.15 },
      { id: 'sendero_crystal_ne', kind: 'circle', cx: 4.9, cz: -7.6, radius: 1.15 },
      { id: 'sendero_crystal_sw', kind: 'circle', cx: -4.2, cz: 7.6, radius: 1.1 },
      { id: 'sendero_crystal_se', kind: 'circle', cx: 4.5, cz: 8.8, radius: 1.1 },
    ],
    triggers: [
      {
        id: 'portal_sendero_to_plaza',
        zoneId: 'sendero_cristales',
        kind: 'portal',
        x: 0.0,
        z: 13.4,
        radius: 1.95,
        labelKey: 'interaction.triggers.returnToPlaza.label',
        actionKey: 'interaction.triggers.returnToPlaza.action',
        targetZoneId: 'aldea_brisa_plaza',
        targetSpawnPointId: 'from_sendero',
      },
      {
        id: 'inspect_relay_arch',
        zoneId: 'sendero_cristales',
        kind: 'inspect',
        x: 0.0,
        z: -10.2,
        radius: 2.1,
        labelKey: 'interaction.triggers.relayArch.label',
        actionKey: 'interaction.triggers.relayArch.action',
        inspectTitleKey: 'interaction.inspect.relayArch.title',
        inspectBodyKey: 'interaction.inspect.relayArch.body',
      },
    ],
  },
};

export function getZoneNavigationLayout(zoneId: WorldZoneId): ZoneNavigationLayout {
  return ZONE_NAVIGATION_LAYOUTS[zoneId];
}

function isInsideRegion(
  x: number,
  z: number,
  region: WalkableRegion,
  margin: number
): boolean {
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
  const maxR = Math.max(0.1, region.radius - margin);
  return dx * dx + dz * dz <= maxR * maxR;
}

function projectOntoRegion(
  x: number,
  z: number,
  region: WalkableRegion,
  margin: number
): { readonly x: number; readonly z: number; readonly distSq: number } {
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
  const maxR = Math.max(0.1, region.radius - margin);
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

  if (distSq > radius * radius) {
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
  const layout = ZONE_NAVIGATION_LAYOUTS[zoneId];
  let x = proposedX;
  let z = proposedZ;
  let collidedObstacle = false;
  let clampedToBounds = false;

  // Two relaxation passes keep corner sliding smooth and jitter-free
  for (let pass = 0; pass < 2; pass += 1) {
    for (const obstacle of layout.obstacles) {
      const res = pushOutOfObstacle(x, z, obstacle, colliderRadius);
      if (res.collided) {
        x = res.x;
        z = res.z;
        collidedObstacle = true;
      }
    }

    const insideAny = layout.walkableRegions.some((region) =>
      isInsideRegion(x, z, region, colliderRadius * 0.5)
    );
    if (!insideAny && layout.walkableRegions.length > 0) {
      let best = projectOntoRegion(x, z, layout.walkableRegions[0], colliderRadius * 0.5);
      for (let i = 1; i < layout.walkableRegions.length; i += 1) {
        const candidate = projectOntoRegion(
          x,
          z,
          layout.walkableRegions[i],
          colliderRadius * 0.5
        );
        if (candidate.distSq < best.distSq) {
          best = candidate;
        }
      }
      x = best.x;
      z = best.z;
      clampedToBounds = true;
    }
  }

  return { x, z, collidedObstacle, clampedToBounds };
}

export function findNearestActiveTrigger(
  zoneId: WorldZoneId,
  x: number,
  z: number
): ZoneTrigger | null {
  const layout = ZONE_NAVIGATION_LAYOUTS[zoneId];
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
