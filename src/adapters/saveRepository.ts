import type {
  CreateSaveRequest,
  SaveGameContract,
  SaveRevisionRecord,
  UpdateSaveRequest,
} from '../../packages/contracts/src/index';
import {
  createSeedDemoSaveSlots,
  sanitizeDemoSaveSlots,
  type DemoSaveSlot,
} from '../core/saves';

export type SaveStorageEngine = 'indexeddb' | 'localstorage-fallback' | 'memory-fallback';

export interface SaveRepositoryResult {
  readonly slots: readonly DemoSaveSlot[];
  readonly engine: SaveStorageEngine;
  readonly recoveredFromBackup?: boolean;
}

export interface SaveRepository {
  loadAll(): Promise<SaveRepositoryResult>;
  saveAll(slots: readonly DemoSaveSlot[]): Promise<SaveStorageEngine>;
  resetToSeeds(): Promise<SaveRepositoryResult>;
}

const DB_NAME = 'perceptron_e05_demo_saves';
const DB_VERSION = 1;
const STORE_NAME = 'save_slots';
const FALLBACK_KEY = 'perceptron.e05.demoSaves';
const BACKUP_KEY = 'perceptron.e11.lastValidSaveBackup';

let memoryCache: readonly DemoSaveSlot[] | null = null;

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open error'));
  });
}

async function readFromIndexedDb(): Promise<readonly DemoSaveSlot[] | null> {
  const db = await openIndexedDb();
  try {
    return await new Promise<readonly DemoSaveSlot[] | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const result = req.result;
        if (!Array.isArray(result) || result.length === 0) {
          resolve(null);
          return;
        }
        resolve(sanitizeDemoSaveSlots(result));
      };
      req.onerror = () => reject(req.error ?? new Error('IndexedDB read error'));
    });
  } finally {
    db.close();
  }
}

async function writeToIndexedDb(slots: readonly DemoSaveSlot[]): Promise<void> {
  const db = await openIndexedDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const slot of slots) {
        store.put(slot);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write error'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write aborted'));
    });
  } finally {
    db.close();
  }
}

function readFromLocalStorageKey(key: string): readonly DemoSaveSlot[] | null {
  try {
    if (typeof window === 'undefined') {
      return null;
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return null;
    }
    return sanitizeDemoSaveSlots(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeToLocalStorageKey(key: string, slots: readonly DemoSaveSlot[]): boolean {
  try {
    if (typeof window === 'undefined') {
      return false;
    }
    window.localStorage.setItem(key, JSON.stringify(slots));
    return true;
  } catch {
    return false;
  }
}

/**
 * Clears cached save snapshots on account logout so private progress from one
 * account is never exposed when switching accounts on a shared browser (PLAN_MAESTRO §8).
 */
export async function clearPrivateLocalCache(): Promise<void> {
  memoryCache = null;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(FALLBACK_KEY);
      window.localStorage.removeItem(BACKUP_KEY);
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
  try {
    const db = await openIndexedDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB clear error'));
      });
    } finally {
      db.close();
    }
  } catch {
    // IndexedDB unavailable
  }
}

export const demoSaveRepository: SaveRepository = {
  async loadAll(): Promise<SaveRepositoryResult> {
    try {
      const existing = await readFromIndexedDb();
      if (existing) {
        memoryCache = existing;
        writeToLocalStorageKey(BACKUP_KEY, existing);
        return { slots: existing, engine: 'indexeddb' };
      }
      const backup = readFromLocalStorageKey(BACKUP_KEY);
      if (backup) {
        await writeToIndexedDb(backup);
        memoryCache = backup;
        return { slots: backup, engine: 'indexeddb', recoveredFromBackup: true };
      }
      const seeded = createSeedDemoSaveSlots();
      await writeToIndexedDb(seeded);
      writeToLocalStorageKey(BACKUP_KEY, seeded);
      memoryCache = seeded;
      return { slots: seeded, engine: 'indexeddb' };
    } catch {
      const fromLocal =
        readFromLocalStorageKey(FALLBACK_KEY) ?? readFromLocalStorageKey(BACKUP_KEY);
      if (fromLocal) {
        memoryCache = fromLocal;
        return {
          slots: fromLocal,
          engine: 'localstorage-fallback',
          recoveredFromBackup: true,
        };
      }
      const seeded = memoryCache ?? createSeedDemoSaveSlots();
      const persistedLocal = writeToLocalStorageKey(FALLBACK_KEY, seeded);
      writeToLocalStorageKey(BACKUP_KEY, seeded);
      memoryCache = seeded;
      return {
        slots: seeded,
        engine: persistedLocal ? 'localstorage-fallback' : 'memory-fallback',
      };
    }
  },

  async saveAll(slots: readonly DemoSaveSlot[]): Promise<SaveStorageEngine> {
    const clean = sanitizeDemoSaveSlots(slots);
    memoryCache = clean;
    writeToLocalStorageKey(BACKUP_KEY, clean);
    try {
      await writeToIndexedDb(clean);
      return 'indexeddb';
    } catch {
      const persistedLocal = writeToLocalStorageKey(FALLBACK_KEY, clean);
      return persistedLocal ? 'localstorage-fallback' : 'memory-fallback';
    }
  },

  async resetToSeeds(): Promise<SaveRepositoryResult> {
    const seeded = createSeedDemoSaveSlots();
    const engine = await this.saveAll(seeded);
    return { slots: seeded, engine };
  },
};

// --- E11 Real API Save Sync Client (used ONLY when VITE_API_BASE_URL is configured) ---

export interface ApiSaveResult<T> {
  readonly ok: boolean;
  readonly status: number;
  readonly data?: T;
  readonly conflict?: boolean;
  readonly serverSave?: SaveGameContract;
  readonly errorCode?: string;
  readonly errorMessage?: string;
}

export interface ApiSaveClient {
  list(): Promise<ApiSaveResult<readonly SaveGameContract[]>>;
  create(input: CreateSaveRequest): Promise<ApiSaveResult<SaveGameContract>>;
  update(
    saveId: string,
    input: UpdateSaveRequest
  ): Promise<ApiSaveResult<SaveGameContract>>;
  remove(saveId: string): Promise<ApiSaveResult<{ readonly ok: true }>>;
  listRevisions(saveId: string): Promise<ApiSaveResult<readonly SaveRevisionRecord[]>>;
}

export function createApiSaveClient(baseUrl: string): ApiSaveClient {
  // Strictly in-memory CSRF token fetched from /api/v1/me; never stored in localStorage.
  let csrfToken: string | null = null;

  async function ensureCsrfToken(): Promise<string | null> {
    if (csrfToken) {
      return csrfToken;
    }
    try {
      const res = await fetch(`${baseUrl}/api/v1/me`, {
        method: 'GET',
        credentials: 'include',
      });
      if (!res.ok) {
        return null;
      }
      const data = (await res.json()) as { csrfToken?: unknown };
      if (typeof data.csrfToken === 'string' && data.csrfToken.length >= 32) {
        csrfToken = data.csrfToken;
        return csrfToken;
      }
      return null;
    } catch {
      return null;
    }
  }

  async function request<T>(
    path: string,
    init: {
      readonly method: 'GET' | 'POST' | 'PUT' | 'DELETE';
      readonly body?: Record<string, unknown>;
      readonly requireCsrf?: boolean;
      readonly extraHeaders?: Readonly<Record<string, string>>;
    }
  ): Promise<ApiSaveResult<T>> {
    const headers: Record<string, string> = {
      ...(init.extraHeaders ?? {}),
    };
    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (init.requireCsrf) {
      const token = await ensureCsrfToken();
      if (token) {
        headers['X-CSRF-Token'] = token;
      }
    }

    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method: init.method,
        credentials: 'include',
        headers,
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      });

      const parsed = (await response.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;

      if (
        response.status === 409 &&
        parsed?.code === 'SAVE_CONFLICT' &&
        parsed.serverSave
      ) {
        return {
          ok: false,
          status: 409,
          conflict: true,
          serverSave: parsed.serverSave as SaveGameContract,
          errorCode: 'SAVE_CONFLICT',
          errorMessage:
            typeof parsed.message === 'string'
              ? parsed.message
              : 'Save revision conflict detected.',
        };
      }

      if (response.status === 401 || response.status === 403) {
        csrfToken = null;
      }

      if (!response.ok) {
        return {
          ok: false,
          status: response.status,
          errorCode:
            typeof parsed?.code === 'string' ? parsed.code : `HTTP_${response.status}`,
          errorMessage:
            typeof parsed?.message === 'string'
              ? parsed.message
              : 'Save synchronization request failed.',
        };
      }

      return {
        ok: true,
        status: response.status,
        data: parsed as T,
      };
    } catch {
      return {
        ok: false,
        status: 0,
        errorCode: 'NETWORK_UNAVAILABLE',
        errorMessage: 'API server is unreachable.',
      };
    }
  }

  return {
    async list() {
      const res = await request<{ readonly saves: readonly SaveGameContract[] }>(
        '/api/v1/saves',
        { method: 'GET' }
      );
      if (!res.ok || !res.data) {
        return {
          ok: false,
          status: res.status,
          errorCode: res.errorCode,
          errorMessage: res.errorMessage,
        };
      }
      return { ok: true, status: res.status, data: res.data.saves };
    },

    async create(input) {
      return request<SaveGameContract>('/api/v1/saves', {
        method: 'POST',
        requireCsrf: true,
        body: input as unknown as Record<string, unknown>,
      });
    },

    async update(saveId, input) {
      return request<SaveGameContract>(`/api/v1/saves/${encodeURIComponent(saveId)}`, {
        method: 'PUT',
        requireCsrf: true,
        body: input as unknown as Record<string, unknown>,
      });
    },

    async remove(saveId) {
      return request<{ readonly ok: true }>(
        `/api/v1/saves/${encodeURIComponent(saveId)}`,
        {
          method: 'DELETE',
          requireCsrf: true,
          extraHeaders: { 'X-Confirm-Delete': 'true' },
        }
      );
    },

    async listRevisions(saveId) {
      const res = await request<{
        readonly saveId: string;
        readonly revisions: readonly SaveRevisionRecord[];
      }>(`/api/v1/saves/${encodeURIComponent(saveId)}/revisions`, { method: 'GET' });
      if (!res.ok || !res.data) {
        return {
          ok: false,
          status: res.status,
          errorCode: res.errorCode,
          errorMessage: res.errorMessage,
        };
      }
      return { ok: true, status: res.status, data: res.data.revisions };
    },
  };
}
