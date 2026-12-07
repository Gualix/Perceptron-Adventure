import { randomUUID } from 'node:crypto';
import {
  SaveGameContractSchema,
  SaveGamePayloadSchema,
  SaveRevisionRecordSchema,
  type CreateSaveRequest,
  type SaveGameContract,
  type SaveRevisionRecord,
  type UpdateSaveRequest,
} from '../../../../packages/contracts/src/index';
import type { DatabaseClient } from '../db/client';

export class SaveNotFoundError extends Error {
  constructor(message = 'Save game not found.') {
    super(message);
    this.name = 'SaveNotFoundError';
  }
}

export class SaveConflictError extends Error {
  readonly serverSave: SaveGameContract;

  constructor(message: string, serverSave: SaveGameContract) {
    super(message);
    this.name = 'SaveConflictError';
    this.serverSave = serverSave;
  }
}

interface SaveGameRow extends Record<string, unknown> {
  id: string;
  owner_id: string;
  slot_number: number;
  schema_version: number;
  content_version: string;
  revision: number;
  payload: unknown;
  last_idempotency_key: string | null;
  updated_at: Date | string;
}

interface SaveRevisionRow extends Record<string, unknown> {
  id: string;
  save_game_id: string;
  owner_id: string;
  revision: number;
  schema_version: number;
  content_version: string;
  payload: unknown;
  created_at: Date | string;
}

function toIsoString(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return new Date(value).toISOString();
}

function parseJsonPayload(raw: unknown): unknown {
  if (typeof raw === 'string') {
    return JSON.parse(raw);
  }
  return raw;
}

function mapSaveRow(row: SaveGameRow): SaveGameContract {
  const payload = SaveGamePayloadSchema.parse(parseJsonPayload(row.payload));
  return SaveGameContractSchema.parse({
    id: row.id,
    ownerId: row.owner_id,
    slotNumber: Number(row.slot_number),
    schemaVersion: Number(row.schema_version),
    contentVersion: row.content_version,
    revision: Number(row.revision),
    updatedAt: toIsoString(row.updated_at),
    payload,
  });
}

function mapRevisionRow(row: SaveRevisionRow): SaveRevisionRecord {
  const payload = SaveGamePayloadSchema.parse(parseJsonPayload(row.payload));
  return SaveRevisionRecordSchema.parse({
    id: row.id,
    saveGameId: row.save_game_id,
    revision: Number(row.revision),
    schemaVersion: Number(row.schema_version),
    contentVersion: row.content_version,
    payload,
    createdAt: toIsoString(row.created_at),
  });
}

export async function listUserSaves(
  db: DatabaseClient,
  ownerId: string
): Promise<readonly SaveGameContract[]> {
  const result = await db.query<SaveGameRow>(
    `SELECT id, owner_id, slot_number, schema_version, content_version, revision,
            payload, last_idempotency_key, updated_at
     FROM save_games
     WHERE owner_id = $1
     ORDER BY slot_number ASC`,
    [ownerId]
  );
  return result.rows.map(mapSaveRow);
}

export async function getUserSaveById(
  db: DatabaseClient,
  ownerId: string,
  saveId: string
): Promise<SaveGameContract | null> {
  const result = await db.query<SaveGameRow>(
    `SELECT id, owner_id, slot_number, schema_version, content_version, revision,
            payload, last_idempotency_key, updated_at
     FROM save_games
     WHERE id = $1 AND owner_id = $2
     LIMIT 1`,
    [saveId, ownerId]
  );
  const row = result.rows[0];
  return row ? mapSaveRow(row) : null;
}

export async function createUserSave(
  db: DatabaseClient,
  ownerId: string,
  input: CreateSaveRequest
): Promise<{ readonly save: SaveGameContract; readonly created: boolean }> {
  const payloadJson = JSON.stringify(input.payload);
  const idempotencyKey = input.idempotencyKey ?? null;

  return db.transaction(async (tx) => {
    const existingResult = await tx.query<SaveGameRow>(
      `SELECT id, owner_id, slot_number, schema_version, content_version, revision,
              payload, last_idempotency_key, updated_at
       FROM save_games
       WHERE owner_id = $1 AND slot_number = $2
       FOR UPDATE`,
      [ownerId, input.slotNumber]
    );
    const existing = existingResult.rows[0];
    if (existing) {
      const mappedExisting = mapSaveRow(existing);
      if (idempotencyKey && existing.last_idempotency_key === idempotencyKey) {
        return { save: mappedExisting, created: false };
      }
      throw new SaveConflictError(
        'A save already exists in this slot. Use PUT with expectedRevision to update or resolve the conflict.',
        mappedExisting
      );
    }

    const saveId = randomUUID();
    const revisionId = randomUUID();
    const initialRevision = 1;

    const inserted = await tx.query<SaveGameRow>(
      `INSERT INTO save_games
        (id, owner_id, slot_number, schema_version, content_version, revision, payload, last_idempotency_key, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, NOW())
       RETURNING id, owner_id, slot_number, schema_version, content_version, revision,
                 payload, last_idempotency_key, updated_at`,
      [
        saveId,
        ownerId,
        input.slotNumber,
        input.schemaVersion,
        input.contentVersion,
        initialRevision,
        payloadJson,
        idempotencyKey,
      ]
    );

    await tx.query(
      `INSERT INTO save_revisions
        (id, save_game_id, owner_id, revision, schema_version, content_version, payload, idempotency_key, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, NOW())`,
      [
        revisionId,
        saveId,
        ownerId,
        initialRevision,
        input.schemaVersion,
        input.contentVersion,
        payloadJson,
        idempotencyKey,
      ]
    );

    const createdRow = inserted.rows[0];
    if (!createdRow) {
      throw new Error('Failed to insert save_games row.');
    }
    return { save: mapSaveRow(createdRow), created: true };
  });
}

export async function updateUserSave(
  db: DatabaseClient,
  ownerId: string,
  saveId: string,
  input: UpdateSaveRequest
): Promise<{ readonly save: SaveGameContract; readonly idempotentReplay: boolean }> {
  const payloadJson = JSON.stringify(input.payload);
  const idempotencyKey = input.idempotencyKey ?? null;

  return db.transaction(async (tx) => {
    const existingResult = await tx.query<SaveGameRow>(
      `SELECT id, owner_id, slot_number, schema_version, content_version, revision,
              payload, last_idempotency_key, updated_at
       FROM save_games
       WHERE id = $1 AND owner_id = $2
       FOR UPDATE`,
      [saveId, ownerId]
    );

    const existing = existingResult.rows[0];
    if (!existing) {
      throw new SaveNotFoundError();
    }

    if (idempotencyKey && existing.last_idempotency_key === idempotencyKey) {
      return { save: mapSaveRow(existing), idempotentReplay: true };
    }

    const currentRevision = Number(existing.revision);
    if (currentRevision !== input.expectedRevision) {
      const serverSave = mapSaveRow(existing);
      throw new SaveConflictError(
        `Revision mismatch: expected ${input.expectedRevision}, server is at ${currentRevision}.`,
        serverSave
      );
    }

    const nextRevision = currentRevision + 1;
    const updated = await tx.query<SaveGameRow>(
      `UPDATE save_games
       SET schema_version = $1,
           content_version = $2,
           revision = $3,
           payload = $4::jsonb,
           last_idempotency_key = $5,
           updated_at = NOW()
       WHERE id = $6 AND owner_id = $7
       RETURNING id, owner_id, slot_number, schema_version, content_version, revision,
                 payload, last_idempotency_key, updated_at`,
      [
        input.schemaVersion,
        input.contentVersion,
        nextRevision,
        payloadJson,
        idempotencyKey,
        saveId,
        ownerId,
      ]
    );

    await tx.query(
      `INSERT INTO save_revisions
        (id, save_game_id, owner_id, revision, schema_version, content_version, payload, idempotency_key, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, NOW())`,
      [
        randomUUID(),
        saveId,
        ownerId,
        nextRevision,
        input.schemaVersion,
        input.contentVersion,
        payloadJson,
        idempotencyKey,
      ]
    );

    const updatedRow = updated.rows[0];
    if (!updatedRow) {
      throw new Error('Failed to update save_games row.');
    }
    return { save: mapSaveRow(updatedRow), idempotentReplay: false };
  });
}

export async function deleteUserSave(
  db: DatabaseClient,
  ownerId: string,
  saveId: string
): Promise<boolean> {
  const result = await db.query<{ id: string }>(
    `DELETE FROM save_games
     WHERE id = $1 AND owner_id = $2
     RETURNING id`,
    [saveId, ownerId]
  );
  return result.rows.length > 0;
}

export async function listSaveRevisions(
  db: DatabaseClient,
  ownerId: string,
  saveId: string
): Promise<readonly SaveRevisionRecord[] | null> {
  const exists = await getUserSaveById(db, ownerId, saveId);
  if (!exists) {
    return null;
  }

  const result = await db.query<SaveRevisionRow>(
    `SELECT id, save_game_id, owner_id, revision, schema_version, content_version,
            payload, created_at
     FROM save_revisions
     WHERE save_game_id = $1 AND owner_id = $2
     ORDER BY revision DESC`,
    [saveId, ownerId]
  );
  return result.rows.map(mapRevisionRow);
}
