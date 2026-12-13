import {
  AdminSystemSettingsPayloadSchema,
  AdminSystemSettingsRecordSchema,
  type AdminStaffRole,
  type AdminSystemSettingsPayload,
  type AdminSystemSettingsRecord,
} from '../../../../packages/contracts/src/index';
import type { DatabaseClient } from '../db/client';
import { writeAdminAuditLog } from './service';

const GLOBAL_SETTINGS_KEY = 'global_world_config' as const;

interface AdminSystemSettingRow extends Record<string, unknown> {
  setting_key: string;
  value_json: unknown;
  revision: number;
  updated_by_user_id: string | null;
  updated_at: Date | string;
}

export const DEFAULT_ADMIN_SYSTEM_SETTINGS: AdminSystemSettingsPayload =
  AdminSystemSettingsPayloadSchema.parse({});

export async function getGlobalWorldSettings(
  db: DatabaseClient
): Promise<AdminSystemSettingsRecord> {
  const result = await db.query<AdminSystemSettingRow>(
    `SELECT setting_key, value_json, revision, updated_by_user_id, updated_at
     FROM admin_system_settings
     WHERE setting_key = $1`,
    [GLOBAL_SETTINGS_KEY]
  );

  const row = result.rows[0];
  if (!row) {
    return AdminSystemSettingsRecordSchema.parse({
      settingKey: GLOBAL_SETTINGS_KEY,
      value: DEFAULT_ADMIN_SYSTEM_SETTINGS,
      revision: 1,
      updatedByUserId: null,
      updatedAt: new Date(0).toISOString(),
    });
  }

  return AdminSystemSettingsRecordSchema.parse({
    settingKey: GLOBAL_SETTINGS_KEY,
    value: AdminSystemSettingsPayloadSchema.parse(row.value_json ?? {}),
    revision: Number(row.revision),
    updatedByUserId: row.updated_by_user_id,
    updatedAt: new Date(row.updated_at).toISOString(),
  });
}

export async function upsertGlobalWorldSettings(
  db: DatabaseClient,
  input: {
    readonly settings: AdminSystemSettingsPayload;
    readonly actorUserId: string;
    readonly actorRole: AdminStaffRole;
    readonly reason: string;
  }
): Promise<AdminSystemSettingsRecord> {
  const validated = AdminSystemSettingsPayloadSchema.parse(input.settings);

  const record = await db.transaction(async (tx) => {
    const upsertRes = await tx.query<AdminSystemSettingRow>(
      `INSERT INTO admin_system_settings (setting_key, value_json, revision, updated_by_user_id, updated_at)
       VALUES ($1, $2::jsonb, 1, $3, NOW())
       ON CONFLICT (setting_key) DO UPDATE SET
         value_json = EXCLUDED.value_json,
         revision = admin_system_settings.revision + 1,
         updated_by_user_id = EXCLUDED.updated_by_user_id,
         updated_at = NOW()
       RETURNING setting_key, value_json, revision, updated_by_user_id, updated_at`,
      [GLOBAL_SETTINGS_KEY, JSON.stringify(validated), input.actorUserId]
    );

    const row = upsertRes.rows[0]!;
    await writeAdminAuditLog(tx, {
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: 'admin_system_settings_updated',
      targetResource: `admin_system_settings:${GLOBAL_SETTINGS_KEY}`,
      metadata: {
        revision: Number(row.revision),
        reason: input.reason,
        defaultDioramaPalette: validated.defaultDioramaPalette,
        allowNewRegistrations: validated.allowNewRegistrations,
        defaultWorldWeather: validated.defaultWorldWeather,
      },
    });

    return AdminSystemSettingsRecordSchema.parse({
      settingKey: GLOBAL_SETTINGS_KEY,
      value: AdminSystemSettingsPayloadSchema.parse(row.value_json ?? {}),
      revision: Number(row.revision),
      updatedByUserId: row.updated_by_user_id,
      updatedAt: new Date(row.updated_at).toISOString(),
    });
  });

  return record;
}
