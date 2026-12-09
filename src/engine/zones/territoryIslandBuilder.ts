/**
 * Parametric 3D Low Poly Territory Island Builder — Stages E24 & E28.
 *
 * Delegates to `buildGeneratedWorldZone` using the effective `WorldMapBlueprint`
 * (either Admin-published override or the varied non-circular default blueprint
 * for that location across the 5 Territories).
 */

import { getLocationDossier } from '../../core/territoryAtlas';
import {
  computeGeneratedGroundHeight,
  getEffectiveZoneBlueprint,
} from '../../core/worldGenerator';
import type { WorldZoneId } from '../../core/worldManifest';
import { buildGeneratedWorldZone } from './generatedWorldZone';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

export function computeTerritoryGroundHeight(
  zoneId: WorldZoneId,
  x: number,
  z: number
): number {
  const bp = getEffectiveZoneBlueprint(zoneId);
  return computeGeneratedGroundHeight(bp, x, z);
}

export function buildTerritoryIslandZone(
  zoneId: WorldZoneId,
  ctx: ZoneBuildContext
): WorldZoneInstance {
  const dossier = getLocationDossier(zoneId);
  const blueprint = getEffectiveZoneBlueprint(zoneId);
  return buildGeneratedWorldZone({
    zoneId,
    blueprint,
    connectedZones: dossier.connectedZones,
    primaryEncounterId: dossier.primaryEncounterId,
    ctx,
  });
}
