/**
 * Hybrid Repository for E28 Admin Procedural World Map Blueprints.
 *
 * - Loads published maps from `GET /api/v1/world-maps` when API is configured
 * - Falls back to & merges with local storage drafts (`perceptron.worldMaps.v1`)
 *   so Administrators can design, test with Mito, and export/import JSON both
 *   online (PostgreSQL + RBAC/MFA) and offline (local dev).
 */

import {
  AdminUpsertWorldMapResponseSchema,
  PublicWorldMapsResponseSchema,
  WorldMapBlueprintSchema,
  type AdminWorldMapRecord,
  type WorldMapBlueprint,
} from '../../packages/contracts/src/index';
import { ensureSharedCsrfToken, resolveConfiguredApiBaseUrl } from './authService';
import { isWorldZoneId } from '../core/worldManifest';
import {
  clearRuntimeZoneBlueprintOverrides,
  setRuntimeZoneBlueprintOverride,
} from '../core/worldGenerator';

const LOCAL_STORAGE_KEY = 'perceptron.worldMaps.v1';
const LOCAL_DRAFTS_KEY = 'perceptron.worldMapDrafts.v1';

export interface WorldMapDraftRecord {
  readonly zoneId: string;
  readonly blueprint: WorldMapBlueprint;
  readonly savedAt: string;
}

export interface SaveWorldBlueprintResult {
  readonly ok: boolean;
  readonly persistedToServer: boolean;
  readonly record: AdminWorldMapRecord;
  readonly errorMessage?: string;
}

function readLocalDrafts(): Record<string, WorldMapDraftRecord> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_DRAFTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const valid: Record<string, WorldMapDraftRecord> = {};
    for (const [k, val] of Object.entries(parsed)) {
      if (val && typeof val === 'object' && 'blueprint' in val) {
        const obj = val as Record<string, unknown>;
        const bp = WorldMapBlueprintSchema.safeParse(obj.blueprint);
        if (bp.success) {
          valid[k] = {
            zoneId: k,
            blueprint: bp.data,
            savedAt:
              typeof obj.savedAt === 'string' ? obj.savedAt : new Date().toISOString(),
          };
        }
      }
    }
    return valid;
  } catch {
    return {};
  }
}

function writeLocalDrafts(drafts: Record<string, WorldMapDraftRecord>): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(drafts));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function loadWorldMapDraft(zoneId: string): WorldMapDraftRecord | null {
  const drafts = readLocalDrafts();
  return drafts[zoneId] ?? null;
}

export function listWorldMapDraftIds(): string[] {
  return Object.keys(readLocalDrafts());
}

export function saveWorldMapDraft(
  blueprintInput: WorldMapBlueprint
): WorldMapDraftRecord {
  const blueprint = WorldMapBlueprintSchema.parse(blueprintInput);
  const key = blueprint.targetZoneId ?? blueprint.id;
  const drafts = readLocalDrafts();
  const record: WorldMapDraftRecord = {
    zoneId: key,
    blueprint,
    savedAt: new Date().toISOString(),
  };
  drafts[key] = record;
  writeLocalDrafts(drafts);
  return record;
}

export function clearWorldMapDraft(zoneId: string): void {
  const drafts = readLocalDrafts();
  if (zoneId in drafts) {
    delete drafts[zoneId];
    writeLocalDrafts(drafts);
  }
}

function readLocalRecords(): Record<string, AdminWorldMapRecord> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const valid: Record<string, AdminWorldMapRecord> = {};
    for (const [k, val] of Object.entries(parsed)) {
      if (val && typeof val === 'object' && 'blueprint' in val) {
        const obj = val as Record<string, unknown>;
        const bp = WorldMapBlueprintSchema.safeParse(obj.blueprint);
        if (bp.success) {
          valid[k] = {
            mapId: bp.data.id,
            targetZoneId: bp.data.targetZoneId,
            blueprint: bp.data,
            revision: typeof obj.revision === 'number' ? obj.revision || 1 : 1,
            updatedByUserId: null,
            updatedAt:
              typeof obj.updatedAt === 'string'
                ? obj.updatedAt
                : new Date().toISOString(),
          };
        }
      }
    }
    return valid;
  } catch {
    return {};
  }
}

function writeLocalRecords(records: Record<string, AdminWorldMapRecord>): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function applyRecordsToRuntimeWorld(
  records: readonly AdminWorldMapRecord[]
): void {
  clearRuntimeZoneBlueprintOverrides();
  for (const rec of records) {
    const zoneCandidate = rec.targetZoneId ?? rec.mapId;
    if (zoneCandidate && isWorldZoneId(zoneCandidate)) {
      setRuntimeZoneBlueprintOverride(zoneCandidate, rec.blueprint);
    }
  }
}

export async function loadAllPublishedWorldMaps(
  explicitApiBaseUrl?: string
): Promise<AdminWorldMapRecord[]> {
  const localMap = readLocalRecords();
  const apiBase = (explicitApiBaseUrl ?? resolveConfiguredApiBaseUrl())?.replace(
    /\/+$/,
    ''
  );

  if (apiBase && typeof fetch !== 'undefined') {
    try {
      const res = await fetch(`${apiBase}/api/v1/world-maps`, {
        method: 'GET',
        credentials: 'include',
      });
      if (res.ok) {
        const parsed = PublicWorldMapsResponseSchema.safeParse(await res.json());
        if (parsed.success) {
          for (const serverRec of parsed.data.maps) {
            localMap[serverRec.mapId] = serverRec;
          }
          writeLocalRecords(localMap);
        }
      }
    } catch {
      // Fallback to local records seamlessly
    }
  }

  const list = Object.values(localMap).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
  applyRecordsToRuntimeWorld(list);
  return list;
}

export async function saveWorldMapBlueprint(
  blueprintInput: WorldMapBlueprint,
  options?: {
    readonly apiBaseUrl?: string;
    readonly reason?: string;
  }
): Promise<SaveWorldBlueprintResult> {
  const blueprint = WorldMapBlueprintSchema.parse(blueprintInput);
  const localMap = readLocalRecords();
  const prev = localMap[blueprint.id];
  const localRecord: AdminWorldMapRecord = {
    mapId: blueprint.id,
    targetZoneId: blueprint.targetZoneId,
    blueprint,
    revision: (prev?.revision ?? 0) + 1,
    updatedByUserId: null,
    updatedAt: new Date().toISOString(),
  };

  const apiBase = (options?.apiBaseUrl ?? resolveConfiguredApiBaseUrl())?.replace(
    /\/+$/,
    ''
  );
  if (!apiBase || typeof fetch === 'undefined') {
    localMap[blueprint.id] = localRecord;
    writeLocalRecords(localMap);
    clearWorldMapDraft(blueprint.targetZoneId ?? blueprint.id);
    applyRecordsToRuntimeWorld(Object.values(localMap));
    return {
      ok: true,
      persistedToServer: false,
      record: localRecord,
    };
  }

  try {
    const csrfToken = await ensureSharedCsrfToken(apiBase);
    if (!csrfToken) {
      return {
        ok: false,
        persistedToServer: false,
        record: localRecord,
        errorMessage: 'UNAUTHENTICATED',
      };
    }
    const res = await fetch(
      `${apiBase}/api/v1/admin/world-maps/${encodeURIComponent(blueprint.id)}`,
      {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          blueprint,
          reason: options?.reason ?? 'Updated from Admin World Generator Studio',
        }),
      }
    );
    if (res.ok) {
      const parsed = AdminUpsertWorldMapResponseSchema.safeParse(await res.json());
      if (parsed.success) {
        localMap[blueprint.id] = parsed.data.record;
        writeLocalRecords(localMap);
        clearWorldMapDraft(blueprint.targetZoneId ?? blueprint.id);
        applyRecordsToRuntimeWorld(Object.values(localMap));
        return {
          ok: true,
          persistedToServer: true,
          record: parsed.data.record,
        };
      }
    }
    const errPayload = (await res.json().catch(() => null)) as {
      code?: string;
      message?: string;
    } | null;
    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        persistedToServer: false,
        record: localRecord,
        errorMessage: errPayload?.message ?? errPayload?.code ?? `HTTP ${res.status}`,
      };
    }
    return {
      ok: false,
      persistedToServer: false,
      record: localRecord,
      errorMessage: errPayload?.message ?? errPayload?.code ?? `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      persistedToServer: false,
      record: localRecord,
      errorMessage: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export async function removeWorldMapBlueprint(
  mapId: string,
  options?: { readonly apiBaseUrl?: string }
): Promise<void> {
  const apiBase = (options?.apiBaseUrl ?? resolveConfiguredApiBaseUrl())?.replace(
    /\/+$/,
    ''
  );
  if (apiBase && typeof fetch !== 'undefined') {
    const csrfToken = await ensureSharedCsrfToken(apiBase);
    if (!csrfToken) {
      return;
    }
    const res = await fetch(
      `${apiBase}/api/v1/admin/world-maps/${encodeURIComponent(mapId)}`,
      {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'X-CSRF-Token': csrfToken,
        },
      }
    );
    if (!res.ok) {
      return;
    }
  }

  const localMap = readLocalRecords();
  delete localMap[mapId];
  writeLocalRecords(localMap);
  clearWorldMapDraft(mapId);
  applyRecordsToRuntimeWorld(Object.values(localMap));
}
