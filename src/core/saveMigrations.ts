/**
 * Pure SaveGame snapshot migrations and conflict resolution logic (E11, PLAN_MAESTRO §8 & §10).
 * Framework-agnostic (zero React/DOM/Node imports) so it can be deterministically unit-tested
 * and shared across local IndexedDB recovery and server sync adapters.
 */

import { DEFAULT_PROTAGONIST } from '../content/prototypeData';
import { sanitizeAppearance } from './avatar';

export const CURRENT_SAVE_SCHEMA_VERSION = 2;

const ALLOWED_PRIMARY_IDS = new Set([
  'nimbo',
  'pixel',
  'vector',
  'crono',
  'lumo',
  'nodo',
  'prisma',
]);

export type PrimaryAgentSlug =
  'nimbo' | 'pixel' | 'vector' | 'crono' | 'lumo' | 'nodo' | 'prisma';

export interface MigratedSaveSnapshotV2 {
  readonly schemaVersion: 2;
  readonly protagonistName: string;
  readonly regionId: string;
  readonly safePointId: string;
  readonly introCompleted: boolean;
  readonly activeAgentIds: readonly PrimaryAgentSlug[];
  readonly storyFlags: Readonly<Record<string, boolean>>;
  readonly chapterKey: string;
  readonly playMinutes: number;
  readonly appearance: Readonly<Record<string, string>>;
}

export interface SnapshotMigrationResult {
  readonly ok: boolean;
  readonly migratedFromVersion: number;
  readonly snapshot: MigratedSaveSnapshotV2 | null;
  readonly errorCode?: 'UNSUPPORTED_FUTURE_SCHEMA' | 'CORRUPT_SNAPSHOT';
}

function sanitizeAgentList(raw: unknown): readonly PrimaryAgentSlug[] {
  if (!Array.isArray(raw)) {
    return ['nimbo'];
  }
  const unique: PrimaryAgentSlug[] = [];
  for (const entry of raw) {
    if (
      typeof entry === 'string' &&
      ALLOWED_PRIMARY_IDS.has(entry) &&
      !unique.includes(entry as PrimaryAgentSlug)
    ) {
      unique.push(entry as PrimaryAgentSlug);
      if (unique.length >= 3) {
        break;
      }
    }
  }
  return unique;
}

function sanitizeStoryFlags(raw: unknown): Readonly<Record<string, boolean>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const result: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (key.length > 0 && key.length <= 64 && typeof value === 'boolean') {
      result[key] = value;
    }
  }
  return result;
}

function sanitizeString(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') {
    return fallback;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return fallback;
  }
  return trimmed.slice(0, maxLen);
}

/**
 * Purely migrates legacy v1 snapshots (E05/E09 format using `companionIds` or missing
 * `safePointId`/`storyFlags`/`playMinutes`) into canonical v2 snapshots while stripping
 * any disallowed engine/mesh properties. Rejects future schema versions to prevent silent data loss.
 */
export function migrateSaveSnapshot(
  rawPayload: unknown,
  fromSchemaVersion: number
): SnapshotMigrationResult {
  if (
    !Number.isInteger(fromSchemaVersion) ||
    fromSchemaVersion < 1 ||
    !rawPayload ||
    typeof rawPayload !== 'object' ||
    Array.isArray(rawPayload)
  ) {
    return {
      ok: false,
      migratedFromVersion: fromSchemaVersion,
      snapshot: null,
      errorCode: 'CORRUPT_SNAPSHOT',
    };
  }

  if (fromSchemaVersion > CURRENT_SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      migratedFromVersion: fromSchemaVersion,
      snapshot: null,
      errorCode: 'UNSUPPORTED_FUTURE_SCHEMA',
    };
  }

  const r = rawPayload as Record<string, unknown>;
  const protagonistName = sanitizeString(r.protagonistName, DEFAULT_PROTAGONIST.name, 60);
  const rawAgents = r.activeAgentIds ?? r.companionIds;
  const activeAgentIds = sanitizeAgentList(rawAgents);
  const playMinutes =
    typeof r.playMinutes === 'number' && Number.isFinite(r.playMinutes)
      ? Math.max(0, Math.min(99999, Math.round(r.playMinutes)))
      : 0;

  const safeAppearance = sanitizeAppearance(r.appearance);
  const appearanceRecord: Record<string, string> = {
    hairstyle: safeAppearance.hairstyle,
    hairColor: safeAppearance.hairColor,
    faceShape: safeAppearance.faceShape ?? 'oval',
    eyebrowStyle: safeAppearance.eyebrowStyle,
    facialFeature: safeAppearance.facialFeature,
    eyeColor: safeAppearance.eyeColor,
    skinTone: safeAppearance.skinTone,
    outfit: safeAppearance.outfit,
    outfitColor: safeAppearance.outfitColor,
    outfitPattern: safeAppearance.outfitPattern,
    pantsColor: safeAppearance.pantsColor,
    backGear: safeAppearance.backGear,
    footwear: safeAppearance.footwear,
    accessory: safeAppearance.accessory,
    accessoryColor: safeAppearance.accessoryColor,
    materialFinish: safeAppearance.materialFinish,
    bodyHeight: String(safeAppearance.bodyHeight ?? 1),
    bodyBuild: String(safeAppearance.bodyBuild ?? 1),
    bodySilhouette: safeAppearance.bodySilhouette ?? 'standard',
  };

  return {
    ok: true,
    migratedFromVersion: fromSchemaVersion,
    snapshot: {
      schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      protagonistName:
        protagonistName.length >= 2 ? protagonistName : DEFAULT_PROTAGONIST.name,
      regionId: sanitizeString(r.regionId ?? r.locationKey, 'aldea_brisa', 64),
      safePointId: sanitizeString(r.safePointId, 'aldea_brisa_faro', 64),
      introCompleted: Boolean(r.introCompleted),
      activeAgentIds,
      storyFlags: sanitizeStoryFlags(r.storyFlags),
      chapterKey: sanitizeString(r.chapterKey, 'continueScreen.demoChapter', 80),
      playMinutes,
      appearance: appearanceRecord,
    },
  };
}

export type SyncComparisonDecision =
  'in-sync' | 'push-local' | 'pull-remote' | 'conflict';

export interface SyncVersionVector {
  readonly hasLocalChanges: boolean;
  readonly localBaseRevision: number;
  readonly remoteRevision: number | null;
}

/**
 * Deterministic device-sync decision rule (PLAN_MAESTRO §8):
 * - If remote is ahead of our last known synced base revision AND we also have unpushed local edits,
 *   always flag `'conflict'` so neither device overwrites the other silently.
 */
export function evaluateSyncDecision(vector: SyncVersionVector): SyncComparisonDecision {
  const { hasLocalChanges, localBaseRevision, remoteRevision } = vector;
  if (remoteRevision === null) {
    return hasLocalChanges ? 'push-local' : 'in-sync';
  }
  if (remoteRevision > localBaseRevision) {
    return hasLocalChanges ? 'conflict' : 'pull-remote';
  }
  if (remoteRevision === localBaseRevision) {
    return hasLocalChanges ? 'push-local' : 'in-sync';
  }
  // Local base somehow exceeds remote (e.g., server restored older backup): require explicit choice
  return 'conflict';
}
