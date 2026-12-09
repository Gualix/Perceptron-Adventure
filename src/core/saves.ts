import type {
  SaveGameContract,
  SaveGamePayload,
} from '../../packages/contracts/src/index';
import {
  CANONICAL_MITO_APPEARANCE,
  type AvatarAppearance,
} from '../content/avatarCatalog';
import { DEFAULT_PROTAGONIST } from '../content/prototypeData';
import {
  sanitizeAppearance,
  validateProtagonistName,
  type ProtagonistProfile,
} from './avatar';
import { sanitizeCompanionState, type CompanionProgressState } from './companionState';
import { sanitizeTeamRoster, type TeamRosterState } from './teamEngine';
import { sanitizeWorkshopState, type WorkshopState } from './workshopEngine';
import { sanitizeStoryFlagsMap, type StoryFlagMap } from './narrativeEngine';
import { CURRENT_SAVE_SCHEMA_VERSION, migrateSaveSnapshot } from './saveMigrations';
import {
  getZoneManifest,
  isWorldZoneId,
  resolveZoneSpawnPoint,
  type WorldZoneId,
} from './worldManifest';

export const SAVE_SCHEMA_VERSION = CURRENT_SAVE_SCHEMA_VERSION;
export const SAVE_CONTENT_VERSION = '0.17.0-e17';

export type SaveSlotNumber = 1 | 2 | 3;
export type SaveSyncState =
  'local-only' | 'saving' | 'local-pending' | 'synced' | 'conflict' | 'error';

const VALID_SYNC_STATES = new Set<SaveSyncState>([
  'local-only',
  'saving',
  'local-pending',
  'synced',
  'conflict',
  'error',
]);

export interface WorldCheckpoint {
  readonly zoneId: WorldZoneId;
  readonly safePointId: string;
  readonly storyFlags?: StoryFlagMap;
  readonly trackedQuestId?: string | null;
  readonly nimboState?: CompanionProgressState;
  readonly teamRoster?: TeamRosterState;
  readonly workshopState?: WorkshopState;
}

export interface DemoSavePayload {
  readonly protagonistName: string;
  readonly appearance: AvatarAppearance;
  readonly chapterKey: string;
  readonly locationKey: string;
  readonly zoneId?: WorldZoneId;
  readonly safePointId?: string;
  readonly companionIds: readonly string[];
  readonly playMinutes: number;
  readonly introCompleted: boolean;
  readonly storyFlags?: StoryFlagMap;
  readonly trackedQuestId?: string | null;
  readonly nimboState?: CompanionProgressState;
  readonly teamRoster?: TeamRosterState;
  readonly workshopState?: WorkshopState;
}

export interface DemoSaveSlot {
  readonly id: string;
  readonly slotNumber: SaveSlotNumber;
  readonly schemaVersion: number;
  readonly contentVersion: string;
  readonly revision: number;
  readonly updatedAt: string | null;
  readonly syncState: SaveSyncState;
  readonly remoteId?: string | null;
  readonly syncedRevision?: number;
  readonly isDemo: true;
  readonly isOccupied: boolean;
  readonly payload: DemoSavePayload | null;
}

const VALID_SLOT_NUMBERS: readonly SaveSlotNumber[] = [1, 2, 3] as const;

export function createEmptySaveSlot(slotNumber: SaveSlotNumber): DemoSaveSlot {
  return {
    id: `demo-slot-${slotNumber}`,
    slotNumber,
    schemaVersion: SAVE_SCHEMA_VERSION,
    contentVersion: SAVE_CONTENT_VERSION,
    revision: 0,
    updatedAt: null,
    syncState: 'local-only',
    remoteId: null,
    syncedRevision: 0,
    isDemo: true,
    isOccupied: false,
    payload: null,
  };
}

export function createSeedDemoSaveSlots(): readonly DemoSaveSlot[] {
  return [
    {
      id: 'demo-slot-1',
      slotNumber: 1,
      schemaVersion: SAVE_SCHEMA_VERSION,
      contentVersion: SAVE_CONTENT_VERSION,
      revision: 1,
      updatedAt: '2026-12-05T14:30:00.000Z',
      syncState: 'local-only',
      remoteId: null,
      syncedRevision: 0,
      isDemo: true,
      isOccupied: true,
      payload: {
        protagonistName: DEFAULT_PROTAGONIST.name,
        appearance: { ...CANONICAL_MITO_APPEARANCE },
        chapterKey: 'continueScreen.demoChapter',
        locationKey: 'prototype.originVillage',
        zoneId: 'aldea_brisa_plaza',
        safePointId: 'faro_red_raiz',
        companionIds: ['nimbo'],
        playMinutes: 18,
        introCompleted: true,
        storyFlags: {},
        trackedQuestId: null,
      },
    },
    createEmptySaveSlot(2),
    createEmptySaveSlot(3),
  ];
}

export function saveProfileToDemoSlot(
  slots: readonly DemoSaveSlot[],
  slotNumber: SaveSlotNumber,
  profile: ProtagonistProfile,
  introCompleted: boolean,
  nowIso: string,
  cloudEnabled = false,
  worldCheckpoint?: WorldCheckpoint
): readonly DemoSaveSlot[] {
  const nameValidation = validateProtagonistName(profile.name);
  const safeName = nameValidation.isValid
    ? nameValidation.normalized
    : DEFAULT_PROTAGONIST.name;

  return slots.map((slot) => {
    if (slot.slotNumber !== slotNumber) {
      return slot;
    }
    const previousMinutes = slot.payload?.playMinutes ?? 0;
    const resolvedZoneId: WorldZoneId =
      worldCheckpoint?.zoneId ??
      (slot.payload?.zoneId && isWorldZoneId(slot.payload.zoneId)
        ? slot.payload.zoneId
        : 'aldea_brisa_plaza');
    const resolvedSpawn = resolveZoneSpawnPoint(
      resolvedZoneId,
      worldCheckpoint?.safePointId ?? slot.payload?.safePointId
    );
    const locationKey = worldCheckpoint
      ? getZoneManifest(resolvedZoneId).nameKey
      : (slot.payload?.locationKey ?? 'prototype.originVillage');

    return {
      id: slot.id,
      slotNumber: slot.slotNumber,
      schemaVersion: SAVE_SCHEMA_VERSION,
      contentVersion: SAVE_CONTENT_VERSION,
      revision: slot.revision + 1,
      updatedAt: nowIso,
      syncState: cloudEnabled ? 'local-pending' : 'local-only',
      remoteId: slot.remoteId ?? null,
      syncedRevision: slot.syncedRevision ?? 0,
      isDemo: true,
      isOccupied: true,
      payload: {
        protagonistName: safeName,
        appearance: sanitizeAppearance(profile.appearance),
        chapterKey: 'continueScreen.demoChapter',
        locationKey,
        zoneId: resolvedZoneId,
        safePointId: resolvedSpawn.safePointId,
        companionIds: slot.payload?.companionIds ?? ['nimbo'],
        playMinutes: Math.max(1, previousMinutes + 5),
        introCompleted,
        storyFlags: sanitizeStoryFlagsMap(
          worldCheckpoint?.storyFlags ?? slot.payload?.storyFlags ?? {}
        ),
        trackedQuestId:
          worldCheckpoint?.trackedQuestId !== undefined
            ? worldCheckpoint.trackedQuestId
            : (slot.payload?.trackedQuestId ?? null),
        ...(worldCheckpoint?.nimboState || slot.payload?.nimboState
          ? {
              nimboState: sanitizeCompanionState(
                worldCheckpoint?.nimboState ?? slot.payload?.nimboState,
                'nimbo'
              ),
            }
          : {}),
        ...(worldCheckpoint?.teamRoster || slot.payload?.teamRoster
          ? {
              teamRoster: sanitizeTeamRoster(
                worldCheckpoint?.teamRoster ?? slot.payload?.teamRoster,
                worldCheckpoint?.nimboState ?? slot.payload?.nimboState
              ),
            }
          : {}),
        ...(worldCheckpoint?.workshopState || slot.payload?.workshopState
          ? {
              workshopState: sanitizeWorkshopState(
                worldCheckpoint?.workshopState ?? slot.payload?.workshopState
              ),
            }
          : {}),
      },
    };
  });
}

export function deleteDemoSaveSlot(
  slots: readonly DemoSaveSlot[],
  slotNumber: SaveSlotNumber
): readonly DemoSaveSlot[] {
  return slots.map((slot) =>
    slot.slotNumber === slotNumber ? createEmptySaveSlot(slotNumber) : slot
  );
}

export function extractProfileFromSaveSlot(
  slot: DemoSaveSlot
): ProtagonistProfile | null {
  if (!slot.isOccupied || !slot.payload) {
    return null;
  }
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    name: slot.payload.protagonistName,
    appearance: sanitizeAppearance(slot.payload.appearance),
    isConfirmed: true,
    updatedAt: slot.updatedAt,
  };
}

export function resolveWorldResumePoint(slot: DemoSaveSlot | null): {
  readonly zoneId: WorldZoneId;
  readonly safePointId: string;
  readonly spawnPointId: string;
} {
  const rawZone = slot?.payload?.zoneId;
  const rawLoc = slot?.payload?.locationKey;
  const zoneId: WorldZoneId =
    rawZone && isWorldZoneId(rawZone)
      ? rawZone
      : rawLoc && isWorldZoneId(rawLoc)
        ? rawLoc
        : 'aldea_brisa_plaza';
  const spawn = resolveZoneSpawnPoint(zoneId, slot?.payload?.safePointId);
  return {
    zoneId,
    safePointId: spawn.safePointId,
    spawnPointId: spawn.id,
  };
}

export function toServerSavePayload(slot: DemoSaveSlot): SaveGamePayload | null {
  if (!slot.isOccupied || !slot.payload) {
    return null;
  }
  const migrated = migrateSaveSnapshot(
    {
      protagonistName: slot.payload.protagonistName,
      regionId: slot.payload.zoneId ?? slot.payload.locationKey,
      locationKey: slot.payload.locationKey,
      safePointId: slot.payload.safePointId,
      companionIds: slot.payload.companionIds,
      introCompleted: slot.payload.introCompleted,
      storyFlags: slot.payload.storyFlags ?? {},
      chapterKey: slot.payload.chapterKey,
      playMinutes: slot.payload.playMinutes,
      appearance: slot.payload.appearance,
    },
    SAVE_SCHEMA_VERSION
  );
  if (!migrated.ok || !migrated.snapshot) {
    return null;
  }
  return {
    protagonistName: migrated.snapshot.protagonistName,
    regionId: migrated.snapshot.regionId,
    safePointId: migrated.snapshot.safePointId,
    introCompleted: migrated.snapshot.introCompleted,
    activeAgentIds: [...migrated.snapshot.activeAgentIds],
    storyFlags: { ...migrated.snapshot.storyFlags },
    chapterKey: migrated.snapshot.chapterKey,
    playMinutes: migrated.snapshot.playMinutes,
    appearance: { ...migrated.snapshot.appearance },
  };
}

export function applyServerSaveToSlot(serverSave: SaveGameContract): DemoSaveSlot {
  const migrated = migrateSaveSnapshot(serverSave.payload, serverSave.schemaVersion);
  const snap = migrated.snapshot;
  const protagonistName = snap?.protagonistName ?? serverSave.payload.protagonistName;
  const appearance = sanitizeAppearance(
    snap?.appearance ?? serverSave.payload.appearance
  );
  const rawRegion = snap?.regionId ?? serverSave.payload.regionId;
  const zoneId: WorldZoneId = isWorldZoneId(rawRegion) ? rawRegion : 'aldea_brisa_plaza';
  const safePointId = resolveZoneSpawnPoint(
    zoneId,
    snap?.safePointId ?? serverSave.payload.safePointId
  ).safePointId;

  return {
    id: `demo-slot-${serverSave.slotNumber}`,
    slotNumber: serverSave.slotNumber,
    schemaVersion: SAVE_SCHEMA_VERSION,
    contentVersion: serverSave.contentVersion,
    revision: serverSave.revision,
    updatedAt: serverSave.updatedAt,
    syncState: 'synced',
    remoteId: serverSave.id,
    syncedRevision: serverSave.revision,
    isDemo: true,
    isOccupied: true,
    payload: {
      protagonistName,
      appearance,
      chapterKey:
        snap?.chapterKey ?? serverSave.payload.chapterKey ?? 'continueScreen.demoChapter',
      locationKey: isWorldZoneId(rawRegion)
        ? getZoneManifest(rawRegion).nameKey
        : rawRegion,
      zoneId,
      safePointId,
      companionIds: snap ? [...snap.activeAgentIds] : serverSave.payload.activeAgentIds,
      playMinutes: snap?.playMinutes ?? serverSave.payload.playMinutes ?? 0,
      introCompleted: snap?.introCompleted ?? serverSave.payload.introCompleted,
      storyFlags: sanitizeStoryFlagsMap(
        snap?.storyFlags ?? serverSave.payload.storyFlags ?? {}
      ),
      trackedQuestId: null,
    },
  };
}

function sanitizePayload(raw: unknown, rawSchemaVersion: number): DemoSavePayload | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const r = raw as Record<string, unknown>;
  const nameCheck =
    typeof r.protagonistName === 'string'
      ? validateProtagonistName(r.protagonistName)
      : null;

  const migrated = migrateSaveSnapshot(raw, rawSchemaVersion);
  if (migrated.ok && migrated.snapshot) {
    const safeName = nameCheck?.isValid ? nameCheck.normalized : DEFAULT_PROTAGONIST.name;
    const zoneId: WorldZoneId =
      typeof r.zoneId === 'string' && isWorldZoneId(r.zoneId)
        ? r.zoneId
        : isWorldZoneId(migrated.snapshot.regionId)
          ? migrated.snapshot.regionId
          : 'aldea_brisa_plaza';
    const safePointId = resolveZoneSpawnPoint(
      zoneId,
      typeof r.safePointId === 'string' ? r.safePointId : migrated.snapshot.safePointId
    ).safePointId;

    return {
      protagonistName: safeName,
      appearance: sanitizeAppearance(migrated.snapshot.appearance),
      chapterKey: migrated.snapshot.chapterKey,
      locationKey:
        typeof r.locationKey === 'string' && r.locationKey.length > 0
          ? r.locationKey
          : migrated.snapshot.regionId,
      zoneId,
      safePointId,
      companionIds: [...migrated.snapshot.activeAgentIds],
      playMinutes: migrated.snapshot.playMinutes,
      introCompleted: migrated.snapshot.introCompleted,
      storyFlags: sanitizeStoryFlagsMap(migrated.snapshot.storyFlags),
      trackedQuestId:
        typeof r.trackedQuestId === 'string' &&
        r.trackedQuestId.trim().length > 0 &&
        r.trackedQuestId.length <= 64
          ? r.trackedQuestId.trim()
          : null,
      ...(r.nimboState
        ? { nimboState: sanitizeCompanionState(r.nimboState, 'nimbo') }
        : {}),
      ...(r.teamRoster
        ? {
            teamRoster: sanitizeTeamRoster(
              r.teamRoster,
              r.nimboState ? sanitizeCompanionState(r.nimboState, 'nimbo') : undefined
            ),
          }
        : {}),
      ...(r.workshopState
        ? { workshopState: sanitizeWorkshopState(r.workshopState) }
        : {}),
    };
  }

  return null;
}

export function sanitizeDemoSaveSlots(raw: unknown): readonly DemoSaveSlot[] {
  if (!Array.isArray(raw)) {
    return createSeedDemoSaveSlots();
  }

  const bySlot = new Map<SaveSlotNumber, DemoSaveSlot>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const r = item as Record<string, unknown>;
    const num = r.slotNumber;
    if (num !== 1 && num !== 2 && num !== 3) {
      continue;
    }
    const isOccupied = Boolean(r.isOccupied);
    const rawVersion =
      typeof r.schemaVersion === 'number' && Number.isInteger(r.schemaVersion)
        ? Math.min(r.schemaVersion, SAVE_SCHEMA_VERSION)
        : 1;
    const payload = isOccupied ? sanitizePayload(r.payload, rawVersion) : null;
    const revision =
      typeof r.revision === 'number' && Number.isFinite(r.revision)
        ? Math.max(0, Math.floor(r.revision))
        : isOccupied
          ? 1
          : 0;
    const syncState: SaveSyncState =
      typeof r.syncState === 'string' &&
      VALID_SYNC_STATES.has(r.syncState as SaveSyncState)
        ? (r.syncState as SaveSyncState)
        : 'local-only';
    const remoteId =
      typeof r.remoteId === 'string' && r.remoteId.length > 0 ? r.remoteId : null;
    const syncedRevision =
      typeof r.syncedRevision === 'number' && Number.isFinite(r.syncedRevision)
        ? Math.max(0, Math.floor(r.syncedRevision))
        : 0;

    bySlot.set(num, {
      id: `demo-slot-${num}`,
      slotNumber: num,
      schemaVersion: SAVE_SCHEMA_VERSION,
      contentVersion:
        typeof r.contentVersion === 'string' && r.contentVersion.length > 0
          ? r.contentVersion
          : SAVE_CONTENT_VERSION,
      revision,
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : null,
      syncState: payload ? syncState : 'local-only',
      remoteId: payload ? remoteId : null,
      syncedRevision: payload ? syncedRevision : 0,
      isDemo: true,
      isOccupied: Boolean(payload),
      payload,
    });
  }

  return VALID_SLOT_NUMBERS.map(
    (slotNum) => bySlot.get(slotNum) ?? createEmptySaveSlot(slotNum)
  );
}
