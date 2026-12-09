import {
  AdminWorldMapRecordSchema,
  WorldMapBlueprintSchema,
  type AdminStaffRole,
  type AdminWorldMapRecord,
  type WorldMapBlueprint,
} from '../../../../packages/contracts/src/index';
import type { DatabaseClient } from '../db/client';
import { writeAdminAuditLog } from './service';

interface WorldMapRow extends Record<string, unknown> {
  map_id: string;
  target_zone_id: string | null;
  blueprint_json: unknown;
  revision: number;
  updated_by: string | null;
  updated_at: string | Date;
}

function mapRowToRecord(row: WorldMapRow): AdminWorldMapRecord {
  const rawBlueprint =
    typeof row.blueprint_json === 'string'
      ? (JSON.parse(row.blueprint_json) as unknown)
      : row.blueprint_json;
  const blueprint = WorldMapBlueprintSchema.parse(rawBlueprint);
  const updatedAtIso =
    row.updated_at instanceof Date
      ? row.updated_at.toISOString()
      : new Date(String(row.updated_at)).toISOString();

  return AdminWorldMapRecordSchema.parse({
    mapId: row.map_id,
    targetZoneId: row.target_zone_id,
    blueprint,
    revision: Number(row.revision),
    updatedByUserId: row.updated_by ?? null,
    updatedAt: updatedAtIso,
  });
}

export async function listWorldMapBlueprints(
  db: DatabaseClient
): Promise<AdminWorldMapRecord[]> {
  const result = await db.query<WorldMapRow>(
    `SELECT map_id, target_zone_id, blueprint_json, revision, updated_by, updated_at
     FROM world_map_blueprints
     ORDER BY updated_at DESC, map_id ASC`
  );
  return result.rows.map(mapRowToRecord);
}

export async function upsertWorldMapBlueprint(
  db: DatabaseClient,
  input: {
    readonly mapId: string;
    readonly blueprint: WorldMapBlueprint;
    readonly actorUserId: string;
    readonly actorRole: AdminStaffRole;
    readonly reason: string;
  }
): Promise<AdminWorldMapRecord> {
  const normalizedBlueprint = WorldMapBlueprintSchema.parse({
    ...input.blueprint,
    id: input.mapId,
  });

  const result = await db.query<WorldMapRow>(
    `INSERT INTO world_map_blueprints (
       map_id,
       target_zone_id,
       blueprint_json,
       revision,
       updated_by,
       updated_at
     )
     VALUES ($1, $2, $3::jsonb, 1, $4, NOW())
     ON CONFLICT (map_id) DO UPDATE
       SET target_zone_id = EXCLUDED.target_zone_id,
           blueprint_json = EXCLUDED.blueprint_json,
           revision = world_map_blueprints.revision + 1,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
     RETURNING map_id, target_zone_id, blueprint_json, revision, updated_by, updated_at`,
    [
      input.mapId,
      normalizedBlueprint.targetZoneId,
      JSON.stringify(normalizedBlueprint),
      input.actorUserId,
    ]
  );

  const record = mapRowToRecord(result.rows[0]!);

  await writeAdminAuditLog(db, {
    actorUserId: input.actorUserId,
    actorRole: input.actorRole,
    action: 'admin_world_map_upsert',
    targetResource: `world_map_blueprints:${input.mapId}`,
    metadata: {
      mapId: input.mapId,
      targetZoneId: normalizedBlueprint.targetZoneId,
      topology: normalizedBlueprint.topology,
      sizeTier: normalizedBlueprint.sizeTier,
      biome: normalizedBlueprint.biome,
      revision: record.revision,
      reason: input.reason,
    },
  });

  return record;
}

export async function deleteWorldMapBlueprint(
  db: DatabaseClient,
  input: {
    readonly mapId: string;
    readonly actorUserId: string;
    readonly actorRole: AdminStaffRole;
  }
): Promise<boolean> {
  const result = await db.query<{ map_id: string }>(
    `DELETE FROM world_map_blueprints
     WHERE map_id = $1
     RETURNING map_id`,
    [input.mapId]
  );
  const deleted = result.rows.length > 0;
  if (deleted) {
    await writeAdminAuditLog(db, {
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: 'admin_world_map_delete',
      targetResource: `world_map_blueprints:${input.mapId}`,
      metadata: {
        mapId: input.mapId,
      },
    });
  }
  return deleted;
}
