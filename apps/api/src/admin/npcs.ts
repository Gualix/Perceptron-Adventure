import {
  AdminNpcRecordSchema,
  CustomNpcDefinitionSchema,
  type AdminNpcRecord,
  type AdminStaffRole,
  type CustomNpcDefinition,
} from '../../../../packages/contracts/src/index';
import type { DatabaseClient } from '../db/client';
import { writeAdminAuditLog } from './service';

interface NpcDefinitionRow extends Record<string, unknown> {
  npc_id: string;
  zone_id: string;
  story_chapter: string;
  definition_json: unknown;
  revision: number;
  updated_by: string | null;
  updated_at: string | Date;
}

function mapRowToRecord(row: NpcDefinitionRow): AdminNpcRecord {
  const rawDef =
    typeof row.definition_json === 'string'
      ? (JSON.parse(row.definition_json) as unknown)
      : row.definition_json;
  const definition = CustomNpcDefinitionSchema.parse(rawDef);
  const updatedAtIso =
    row.updated_at instanceof Date
      ? row.updated_at.toISOString()
      : new Date(String(row.updated_at)).toISOString();

  return AdminNpcRecordSchema.parse({
    npcId: row.npc_id,
    zoneId: row.zone_id,
    storyChapter: row.story_chapter,
    definition,
    revision: Number(row.revision),
    updatedByUserId: row.updated_by ?? null,
    updatedAt: updatedAtIso,
  });
}

export async function listNpcDefinitions(db: DatabaseClient): Promise<AdminNpcRecord[]> {
  const result = await db.query<NpcDefinitionRow>(
    `SELECT npc_id, zone_id, story_chapter, definition_json, revision, updated_by, updated_at
     FROM npc_definitions
     ORDER BY updated_at DESC, npc_id ASC`
  );
  return result.rows.map(mapRowToRecord);
}

export async function upsertNpcDefinition(
  db: DatabaseClient,
  input: {
    readonly npcId: string;
    readonly definition: CustomNpcDefinition;
    readonly actorUserId: string;
    readonly actorRole: AdminStaffRole;
    readonly reason: string;
  }
): Promise<AdminNpcRecord> {
  const normalized = CustomNpcDefinitionSchema.parse({
    ...input.definition,
    id: input.npcId,
  });

  const result = await db.query<NpcDefinitionRow>(
    `INSERT INTO npc_definitions (
       npc_id,
       zone_id,
       story_chapter,
       definition_json,
       revision,
       updated_by,
       updated_at
     )
     VALUES ($1, $2, $3, $4::jsonb, 1, $5, NOW())
     ON CONFLICT (npc_id) DO UPDATE
       SET zone_id = EXCLUDED.zone_id,
           story_chapter = EXCLUDED.story_chapter,
           definition_json = EXCLUDED.definition_json,
           revision = npc_definitions.revision + 1,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
     RETURNING npc_id, zone_id, story_chapter, definition_json, revision, updated_by, updated_at`,
    [
      input.npcId,
      normalized.zoneId,
      normalized.storyChapter,
      JSON.stringify(normalized),
      input.actorUserId,
    ]
  );

  const record = mapRowToRecord(result.rows[0]!);

  await writeAdminAuditLog(db, {
    actorUserId: input.actorUserId,
    actorRole: input.actorRole,
    action: 'admin_npc_upsert',
    targetResource: `npc_definitions:${input.npcId}`,
    metadata: {
      npcId: input.npcId,
      name: normalized.name,
      zoneId: normalized.zoneId,
      storyChapter: normalized.storyChapter,
      personality: normalized.personality,
      revision: record.revision,
      reason: input.reason,
    },
  });

  return record;
}

export async function deleteNpcDefinition(
  db: DatabaseClient,
  input: {
    readonly npcId: string;
    readonly actorUserId: string;
    readonly actorRole: AdminStaffRole;
  }
): Promise<boolean> {
  const result = await db.query<{ npc_id: string }>(
    `DELETE FROM npc_definitions
     WHERE npc_id = $1
     RETURNING npc_id`,
    [input.npcId]
  );
  const deleted = result.rows.length > 0;
  if (deleted) {
    await writeAdminAuditLog(db, {
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: 'admin_npc_delete',
      targetResource: `npc_definitions:${input.npcId}`,
      metadata: {
        npcId: input.npcId,
      },
    });
  }
  return deleted;
}
