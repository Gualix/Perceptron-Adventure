/**
 * Hybrid Repository for Admin Custom & Modified NPCs.
 *
 * - Loads persisted NPCs from `GET /api/v1/npcs` when API is configured
 * - Always mirrors & falls back to `localStorage` (`perceptron.customNpcs.v1`)
 *   so created/edited NPCs stay persisted permanently until modified or deleted,
 *   both online (PostgreSQL + RBAC/MFA/CSRF) and offline/local dev.
 */

import {
  AdminUpsertNpcResponseSchema,
  CustomNpcDefinitionSchema,
  PublicNpcsResponseSchema,
  type AdminNpcRecord,
  type CustomNpcDefinition,
} from '../../packages/contracts/src/index';
import { ensureSharedCsrfToken, resolveConfiguredApiBaseUrl } from './authService';
import {
  getRuntimeCustomNpcs,
  removeRuntimeCustomNpc,
  setRuntimeCustomNpcs,
  upsertRuntimeCustomNpc,
} from '../core/npcStudio';

const LOCAL_NPCS_KEY = 'perceptron.customNpcs.v1';

export interface SaveCustomNpcResult {
  readonly ok: boolean;
  readonly persistedToServer: boolean;
  readonly record: AdminNpcRecord;
  readonly errorMessage?: string;
}

export interface DeleteCustomNpcResult {
  readonly ok: boolean;
  readonly deletedFromServer: boolean;
  readonly errorMessage?: string;
}

function readLocalRecords(): Record<string, AdminNpcRecord> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_NPCS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const valid: Record<string, AdminNpcRecord> = {};
    for (const [id, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const def = CustomNpcDefinitionSchema.safeParse(obj.definition);
      if (def.success) {
        valid[id] = {
          npcId: def.data.id,
          zoneId: def.data.zoneId,
          storyChapter: def.data.storyChapter,
          definition: def.data,
          revision:
            typeof obj.revision === 'number' && obj.revision >= 1
              ? Math.floor(obj.revision)
              : 1,
          updatedByUserId:
            typeof obj.updatedByUserId === 'string' ? obj.updatedByUserId : null,
          updatedAt:
            typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
        };
      }
    }
    return valid;
  } catch {
    return {};
  }
}

function writeLocalRecords(records: Record<string, AdminNpcRecord>): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(LOCAL_NPCS_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export async function loadAllCustomNpcs(
  explicitApiBaseUrl?: string | null
): Promise<readonly AdminNpcRecord[]> {
  const localMap = readLocalRecords();
  const merged = new Map<string, AdminNpcRecord>(Object.entries(localMap));

  const apiBaseUrl =
    explicitApiBaseUrl !== undefined ? explicitApiBaseUrl : resolveConfiguredApiBaseUrl();

  if (apiBaseUrl) {
    try {
      const response = await fetch(`${apiBaseUrl}/api/v1/npcs`, {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        const json = (await response.json()) as unknown;
        const parsed = PublicNpcsResponseSchema.safeParse(json);
        if (parsed.success) {
          for (const rec of parsed.data.npcs) {
            merged.set(rec.npcId, rec);
          }
          // Mirror server records locally for instant offline continuity
          writeLocalRecords(Object.fromEntries(merged.entries()));
        }
      }
    } catch {
      // Fallback cleanly to local records
    }
  }

  const allRecords = [...merged.values()];
  setRuntimeCustomNpcs(allRecords.map((r) => r.definition));
  return allRecords;
}

export async function saveCustomNpc(
  definitionInput: CustomNpcDefinition,
  options?: {
    readonly apiBaseUrl?: string | null;
    readonly reason?: string;
  }
): Promise<SaveCustomNpcResult> {
  const definition = CustomNpcDefinitionSchema.parse(definitionInput);
  const apiBaseUrl =
    options?.apiBaseUrl !== undefined
      ? options.apiBaseUrl
      : resolveConfiguredApiBaseUrl();

  const localMap = readLocalRecords();
  const prevRev = localMap[definition.id]?.revision ?? 0;

  let persistedToServer = false;
  let finalRecord: AdminNpcRecord = {
    npcId: definition.id,
    zoneId: definition.zoneId,
    storyChapter: definition.storyChapter,
    definition,
    revision: prevRev + 1,
    updatedByUserId: null,
    updatedAt: new Date().toISOString(),
  };

  if (apiBaseUrl) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      const csrf = await ensureSharedCsrfToken(apiBaseUrl);
      if (!csrf) {
        return {
          ok: false,
          persistedToServer: false,
          record: finalRecord,
          errorMessage: 'UNAUTHENTICATED',
        };
      }
      headers['X-CSRF-Token'] = csrf;
      const response = await fetch(
        `${apiBaseUrl}/api/v1/admin/npcs/${encodeURIComponent(definition.id)}`,
        {
          method: 'PUT',
          credentials: 'include',
          headers,
          body: JSON.stringify({
            definition,
            reason: options?.reason ?? `Admin NPC studio save: ${definition.name}`,
          }),
        }
      );
      if (response.ok) {
        const json = (await response.json()) as unknown;
        const parsed = AdminUpsertNpcResponseSchema.safeParse(json);
        if (parsed.success) {
          finalRecord = parsed.data.record;
          persistedToServer = true;
        }
      } else {
        const errPayload = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        return {
          ok: false,
          persistedToServer: false,
          record: finalRecord,
          errorMessage: errPayload?.message ?? `HTTP ${response.status}`,
        };
      }
    } catch (err) {
      return {
        ok: false,
        persistedToServer: false,
        record: finalRecord,
        errorMessage: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  localMap[finalRecord.npcId] = finalRecord;
  writeLocalRecords(localMap);
  upsertRuntimeCustomNpc(finalRecord.definition);

  return {
    ok: true,
    persistedToServer,
    record: finalRecord,
  };
}

export async function deleteCustomNpc(
  npcId: string,
  options?: { readonly apiBaseUrl?: string | null }
): Promise<DeleteCustomNpcResult> {
  const apiBaseUrl =
    options?.apiBaseUrl !== undefined
      ? options.apiBaseUrl
      : resolveConfiguredApiBaseUrl();

  let deletedFromServer = false;

  if (apiBaseUrl) {
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      const csrf = await ensureSharedCsrfToken(apiBaseUrl);
      if (!csrf) {
        return {
          ok: false,
          deletedFromServer: false,
          errorMessage: 'UNAUTHENTICATED',
        };
      }
      headers['X-CSRF-Token'] = csrf;
      const response = await fetch(
        `${apiBaseUrl}/api/v1/admin/npcs/${encodeURIComponent(npcId)}`,
        {
          method: 'DELETE',
          credentials: 'include',
          headers,
        }
      );
      if (response.ok) {
        deletedFromServer = true;
      } else {
        const errPayload = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        return {
          ok: false,
          deletedFromServer: false,
          errorMessage: errPayload?.message ?? `HTTP ${response.status}`,
        };
      }
    } catch (err) {
      return {
        ok: false,
        deletedFromServer: false,
        errorMessage: err instanceof Error ? err.message : 'Network error',
      };
    }
  }

  const localMap = readLocalRecords();
  if (npcId in localMap) {
    delete localMap[npcId];
    writeLocalRecords(localMap);
  }
  removeRuntimeCustomNpc(npcId);

  return {
    ok: true,
    deletedFromServer,
  };
}

export function exportCustomNpcsJson(): string {
  const list = getRuntimeCustomNpcs();
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      npcs: list,
    },
    null,
    2
  );
}

export async function importCustomNpcsJson(
  rawJson: string,
  apiBaseUrl?: string | null
): Promise<{ readonly importedCount: number; readonly error?: string }> {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    const rawArray = Array.isArray(parsed)
      ? parsed
      : parsed &&
          typeof parsed === 'object' &&
          'npcs' in parsed &&
          Array.isArray((parsed as { npcs: unknown }).npcs)
        ? (parsed as { npcs: unknown[] }).npcs
        : null;

    if (!rawArray) {
      return { importedCount: 0, error: 'Invalid NPC JSON format' };
    }

    let importedCount = 0;
    let firstError: string | undefined;
    for (const item of rawArray) {
      const validated = CustomNpcDefinitionSchema.safeParse(item);
      if (validated.success) {
        const res = await saveCustomNpc(validated.data, {
          apiBaseUrl,
          reason: `Imported NPC ${validated.data.name}`,
        });
        if (res.ok) {
          importedCount += 1;
        } else if (!firstError) {
          firstError = res.errorMessage ?? 'Unauthorized';
        }
      }
    }
    return firstError && importedCount === 0
      ? { importedCount: 0, error: firstError }
      : { importedCount };
  } catch (err) {
    return {
      importedCount: 0,
      error: err instanceof Error ? err.message : 'Invalid JSON',
    };
  }
}
