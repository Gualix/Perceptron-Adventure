import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Cloud,
  Compass,
  FolderOpen,
  Home,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { SaveGameContract } from '../../packages/contracts/src/index';
import type { ProtagonistProfile } from '../core/avatar';
import { evaluateSyncDecision } from '../core/saveMigrations';
import {
  SAVE_CONTENT_VERSION,
  SAVE_SCHEMA_VERSION,
  applyServerSaveToSlot,
  deleteDemoSaveSlot,
  saveProfileToDemoSlot,
  toServerSavePayload,
  type DemoSaveSlot,
  type SaveSlotNumber,
  type SaveSyncState,
} from '../core/saves';
import { resolveConfiguredApiBaseUrl } from '../adapters/authService';
import {
  createApiSaveClient,
  demoSaveRepository,
  type SaveStorageEngine,
} from '../adapters/saveRepository';
import { ProtagonistPortrait } from '../components/ui/ProtagonistPortrait';
import {
  ParchmentPanel,
  StoneHeader,
  TactileButton,
} from '../components/ui/TactileFrame';

interface ContinueScreenProps {
  readonly profile: ProtagonistProfile;
  readonly introCompleted: boolean;
  readonly activeSlotNumber: SaveSlotNumber | null;
  readonly onLoadSlot: (slot: DemoSaveSlot) => void;
  readonly onOpenNewAdventure: () => void;
  readonly onEnterWorld: () => void;
  readonly onBack: () => void;
  readonly onGoHome?: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

type PendingConfirm =
  | { readonly type: 'delete'; readonly slot: SaveSlotNumber }
  | { readonly type: 'overwrite'; readonly slot: SaveSlotNumber }
  | { readonly type: 'reset-seeds' }
  | null;

interface ConflictRecord {
  readonly slotNumber: SaveSlotNumber;
  readonly localSlot: DemoSaveSlot;
  readonly serverSave: SaveGameContract;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) {
    return '—';
  }
  return iso.slice(0, 16).replace('T', ' ');
}

function makeIdempotencyKey(slotNumber: SaveSlotNumber, revision: number): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : String(Date.now());
  return `slot${slotNumber}-rev${revision}-${randomPart}`;
}

function renderSyncBadge(
  syncState: SaveSyncState,
  t: (key: string) => string
): { readonly label: string; readonly toneClass: string } {
  switch (syncState) {
    case 'saving':
      return {
        label: t('continueScreen.syncStates.saving'),
        toneClass: 'text-[var(--accent-sky)]',
      };
    case 'local-pending':
      return {
        label: t('continueScreen.syncStates.localPending'),
        toneClass: 'text-[var(--accent-gold)]',
      };
    case 'synced':
      return {
        label: t('continueScreen.syncStates.synced'),
        toneClass: 'text-[var(--accent-emerald-deep)]',
      };
    case 'conflict':
      return {
        label: t('continueScreen.syncStates.conflict'),
        toneClass: 'text-[var(--accent-terracotta)]',
      };
    case 'error':
      return {
        label: t('continueScreen.syncStates.error'),
        toneClass: 'text-[var(--accent-terracotta)]',
      };
    case 'local-only':
    default:
      return {
        label: t('continueScreen.syncLocalOnly'),
        toneClass: 'text-[var(--ink-muted)]',
      };
  }
}

export function ContinueScreen({
  profile,
  introCompleted,
  activeSlotNumber,
  onLoadSlot,
  onOpenNewAdventure,
  onEnterWorld,
  onBack,
  onGoHome,
  t,
}: ContinueScreenProps) {
  const apiBaseUrl = useMemo(() => resolveConfiguredApiBaseUrl(), []);
  const saveApi = useMemo(
    () => (apiBaseUrl ? createApiSaveClient(apiBaseUrl) : null),
    [apiBaseUrl]
  );

  const [slots, setSlots] = useState<readonly DemoSaveSlot[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [storageEngine, setStorageEngine] = useState<SaveStorageEngine>('indexeddb');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const [conflicts, setConflicts] = useState<Readonly<Record<number, ConflictRecord>>>(
    {}
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loadedSlot, setLoadedSlot] = useState<SaveSlotNumber | null>(activeSlotNumber);

  useEffect(() => {
    let active = true;
    void (async () => {
      const result = await demoSaveRepository.loadAll();
      if (!active) return;
      let mergedSlots = result.slots;
      setSlots(mergedSlots);
      setStorageEngine(result.engine);
      setIsLoading(false);

      if (saveApi) {
        const remoteList = await saveApi.list();
        if (!active || !remoteList.ok || !remoteList.data) {
          return;
        }
        const remoteBySlot = new Map<SaveSlotNumber, SaveGameContract>();
        for (const remote of remoteList.data) {
          remoteBySlot.set(remote.slotNumber, remote);
        }
        let changed = false;
        mergedSlots = mergedSlots.map((slot) => {
          const remote = remoteBySlot.get(slot.slotNumber);
          if (!remote) {
            return slot;
          }
          if (!slot.isOccupied || remote.revision >= (slot.syncedRevision ?? 0)) {
            changed = true;
            return applyServerSaveToSlot(remote);
          }
          return slot;
        });
        if (changed && active) {
          setSlots(mergedSlots);
          await demoSaveRepository.saveAll(mergedSlots);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [saveApi]);

  const persistSlots = async (next: readonly DemoSaveSlot[]) => {
    setSlots(next);
    const engine = await demoSaveRepository.saveAll(next);
    setStorageEngine(engine);
  };

  const syncSingleSlotToServer = async (
    slot: DemoSaveSlot,
    currentSlots: readonly DemoSaveSlot[],
    overrideExpectedRevision?: number
  ): Promise<readonly DemoSaveSlot[]> => {
    if (!saveApi || !slot.isOccupied) {
      return currentSlots;
    }
    const payload = toServerSavePayload(slot);
    if (!payload) {
      return currentSlots;
    }

    const savingSlots = currentSlots.map((s) =>
      s.slotNumber === slot.slotNumber ? { ...s, syncState: 'saving' as const } : s
    );
    setSlots(savingSlots);

    const idempotencyKey = makeIdempotencyKey(slot.slotNumber, slot.revision);
    const res = slot.remoteId
      ? await saveApi.update(slot.remoteId, {
          expectedRevision: overrideExpectedRevision ?? slot.syncedRevision ?? 0,
          schemaVersion: SAVE_SCHEMA_VERSION,
          contentVersion: SAVE_CONTENT_VERSION,
          payload,
          idempotencyKey,
        })
      : await saveApi.create({
          slotNumber: slot.slotNumber,
          schemaVersion: SAVE_SCHEMA_VERSION,
          contentVersion: SAVE_CONTENT_VERSION,
          payload,
          idempotencyKey,
        });

    if (res.ok && res.data) {
      const syncedSlot = applyServerSaveToSlot(res.data);
      const updated = savingSlots.map((s) =>
        s.slotNumber === slot.slotNumber ? syncedSlot : s
      );
      setConflicts((prev) => {
        const copy = { ...prev };
        delete copy[slot.slotNumber];
        return copy;
      });
      await persistSlots(updated);
      return updated;
    }

    if (res.conflict && res.serverSave) {
      const conflictSlot: DemoSaveSlot = { ...slot, syncState: 'conflict' };
      const updated = savingSlots.map((s) =>
        s.slotNumber === slot.slotNumber ? conflictSlot : s
      );
      setConflicts((prev) => ({
        ...prev,
        [slot.slotNumber]: {
          slotNumber: slot.slotNumber,
          localSlot: conflictSlot,
          serverSave: res.serverSave!,
        },
      }));
      await persistSlots(updated);
      setFeedback(
        `Conflicto detectado en la ranura ${slot.slotNumber}: elige si conservar la versión del servidor o subir tu versión local.`
      );
      return updated;
    }

    const fallbackState: SaveSyncState =
      res.status === 0 || res.status === 401 ? 'local-pending' : 'error';
    const updated = savingSlots.map((s) =>
      s.slotNumber === slot.slotNumber ? { ...s, syncState: fallbackState } : s
    );
    await persistSlots(updated);
    setFeedback(
      res.status === 401
        ? t('continueScreen.signInToSync')
        : (res.errorMessage ?? t('continueScreen.signInToSync'))
    );
    return updated;
  };

  const handleSyncAllWithServer = async () => {
    if (!saveApi) {
      return;
    }
    setIsSyncing(true);
    try {
      const remoteList = await saveApi.list();
      if (!remoteList.ok || !remoteList.data) {
        setFeedback(
          remoteList.status === 401
            ? 'Inicia sesión en Cuenta para sincronizar tus ranuras con el servidor.'
            : (remoteList.errorMessage ?? 'No se pudo consultar el servidor.')
        );
        return;
      }

      const remoteBySlot = new Map<SaveSlotNumber, SaveGameContract>();
      for (const remote of remoteList.data) {
        remoteBySlot.set(remote.slotNumber, remote);
      }

      let workingSlots = [...slots];
      const nextConflicts: Record<number, ConflictRecord> = { ...conflicts };

      for (const local of workingSlots) {
        const remote = remoteBySlot.get(local.slotNumber) ?? null;
        const hasLocalChanges =
          local.isOccupied &&
          (local.syncState === 'local-pending' ||
            local.syncState === 'local-only' ||
            local.syncState === 'error' ||
            local.revision > (local.syncedRevision ?? 0));

        const decision = evaluateSyncDecision({
          hasLocalChanges,
          localBaseRevision: local.syncedRevision ?? 0,
          remoteRevision: remote ? remote.revision : null,
        });

        if (decision === 'pull-remote' && remote) {
          workingSlots = workingSlots.map((s) =>
            s.slotNumber === local.slotNumber ? applyServerSaveToSlot(remote) : s
          );
          delete nextConflicts[local.slotNumber];
        } else if (decision === 'conflict' && remote) {
          const flagged: DemoSaveSlot = {
            ...local,
            remoteId: remote.id,
            syncState: 'conflict',
          };
          workingSlots = workingSlots.map((s) =>
            s.slotNumber === local.slotNumber ? flagged : s
          );
          nextConflicts[local.slotNumber] = {
            slotNumber: local.slotNumber,
            localSlot: flagged,
            serverSave: remote,
          };
        } else if (decision === 'push-local' && local.isOccupied) {
          const pushed = await syncSingleSlotToServer(local, workingSlots);
          workingSlots = [...pushed];
        }
      }

      setConflicts(nextConflicts);
      await persistSlots(workingSlots);
      setFeedback(
        Object.keys(nextConflicts).length > 0
          ? 'Sincronización detenida por conflictos: resuelve cada ranura sin pérdida de datos.'
          : 'Ranuras sincronizadas con el servidor.'
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleResolveKeepServer = async (conflict: ConflictRecord) => {
    const resolved = applyServerSaveToSlot(conflict.serverSave);
    const updated = slots.map((s) =>
      s.slotNumber === conflict.slotNumber ? resolved : s
    );
    setConflicts((prev) => {
      const copy = { ...prev };
      delete copy[conflict.slotNumber];
      return copy;
    });
    await persistSlots(updated);
    setFeedback(
      `Ranura ${conflict.slotNumber} actualizada con la versión del servidor (rev. ${conflict.serverSave.revision}).`
    );
  };

  const handleResolveUploadLocal = async (conflict: ConflictRecord) => {
    const localWithRemote: DemoSaveSlot = {
      ...conflict.localSlot,
      remoteId: conflict.serverSave.id,
    };
    const next = await syncSingleSlotToServer(
      localWithRemote,
      slots,
      conflict.serverSave.revision
    );
    const resolvedSlot = next.find((s) => s.slotNumber === conflict.slotNumber);
    if (resolvedSlot?.syncState === 'synced') {
      setFeedback(
        `Versión local subida como nueva revisión (rev. ${resolvedSlot.revision}) preservando el historial anterior en servidor.`
      );
    }
  };

  const handleSaveToSlot = async (slotNumber: SaveSlotNumber) => {
    const updated = saveProfileToDemoSlot(
      slots,
      slotNumber,
      profile,
      introCompleted,
      new Date().toISOString(),
      Boolean(saveApi)
    );
    await persistSlots(updated);
    setPendingConfirm(null);
    setFeedback(
      t('continueScreen.savedFeedback', {
        slot: slotNumber,
        playerName: profile.name,
      })
    );

    if (saveApi) {
      const target = updated.find((s) => s.slotNumber === slotNumber);
      if (target) {
        await syncSingleSlotToServer(target, updated);
      }
    }
  };

  const handleConfirmDelete = async (slotNumber: SaveSlotNumber) => {
    const target = slots.find((s) => s.slotNumber === slotNumber);
    if (saveApi && target?.remoteId) {
      await saveApi.remove(target.remoteId);
    }
    const updated = deleteDemoSaveSlot(slots, slotNumber);
    await persistSlots(updated);
    setConflicts((prev) => {
      const copy = { ...prev };
      delete copy[slotNumber];
      return copy;
    });
    if (loadedSlot === slotNumber) {
      setLoadedSlot(null);
    }
    setPendingConfirm(null);
    setFeedback(t('continueScreen.deletedFeedback', { slot: slotNumber }));
  };

  const handleLoadSlot = (slot: DemoSaveSlot) => {
    if (!slot.isOccupied || !slot.payload) {
      return;
    }
    onLoadSlot(slot);
    setLoadedSlot(slot.slotNumber);
    setPendingConfirm(null);
    setFeedback(
      t('continueScreen.loadedFeedback', {
        slot: slot.slotNumber,
        playerName: slot.payload.protagonistName,
      })
    );
  };

  const handleResetSeeds = async () => {
    const result = await demoSaveRepository.resetToSeeds();
    setSlots(result.slots);
    setStorageEngine(result.engine);
    setConflicts({});
    setLoadedSlot(null);
    setPendingConfirm(null);
    setFeedback(t('continueScreen.resetFeedback'));
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-center p-4 sm:p-8 lg:p-10">
      <main className="mx-auto w-full max-w-4xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <TactileButton variant="stone" onClick={onBack}>
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('common.backToMenu')}</span>
            </TactileButton>
            {onGoHome ? (
              <TactileButton
                variant="stone"
                onClick={onGoHome}
                aria-label={t('common.backToHomeAria')}
                data-testid="continue-home-btn"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('common.backToHome')}</span>
              </TactileButton>
            ) : null}
          </div>
          <span className="glass-badge px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)]">
            {saveApi
              ? t('continueScreen.serverSyncEnabled')
              : t('continueScreen.syncLocalOnly')}
          </span>
        </div>

        <StoneHeader
          kicker={t('brand.archipelago')}
          title={t('continueScreen.heading')}
          subtitle={t('continueScreen.subheading')}
        />

        <ParchmentPanel frame="gold" className="mt-3">
          <div className="p-5 sm:p-7 space-y-5">
            <div className="glass-subcard p-4 flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5 flex-1 min-w-[240px]">
                <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {t('continueScreen.pendingNotice')}
                </p>
                <p className="text-xs font-semibold text-[var(--accent-sky)]">
                  {storageEngine === 'indexeddb'
                    ? t('continueScreen.storageIndexedDb')
                    : t('continueScreen.storageFallback')}
                </p>
              </div>

              {saveApi ? (
                <TactileButton
                  variant="primary"
                  onClick={handleSyncAllWithServer}
                  disabled={isSyncing}
                  className="text-xs sm:text-sm px-4 py-2 shrink-0 whitespace-nowrap"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {isSyncing
                      ? t('continueScreen.syncingCta')
                      : t('continueScreen.syncNowCta')}
                  </span>
                </TactileButton>
              ) : null}
            </div>

            {isLoading ? (
              <p className="py-8 text-sm font-medium text-[var(--ink-muted)]">
                {t('continueScreen.loadingNotice')}
              </p>
            ) : (
              <div className="space-y-3">
                {slots.map((slot) => {
                  const isLoaded = loadedSlot === slot.slotNumber && slot.isOccupied;
                  const isConfirmingDelete =
                    pendingConfirm?.type === 'delete' &&
                    pendingConfirm.slot === slot.slotNumber;
                  const isConfirmingOverwrite =
                    pendingConfirm?.type === 'overwrite' &&
                    pendingConfirm.slot === slot.slotNumber;
                  const slotConflict = conflicts[slot.slotNumber];
                  const syncBadge = renderSyncBadge(slot.syncState, t);

                  return (
                    <section
                      key={slot.id}
                      aria-label={t('continueScreen.slotTitle', {
                        slot: slot.slotNumber,
                      })}
                      className={`p-4 sm:p-5 space-y-3 transition-colors ${
                        isLoaded ? 'glass-status-ok' : 'glass-subcard'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-4 min-w-0">
                          {slot.isOccupied && slot.payload ? (
                            <div className="shrink-0">
                              <ProtagonistPortrait
                                name={slot.payload.protagonistName}
                                appearance={slot.payload.appearance}
                              />
                            </div>
                          ) : null}

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                                {t('continueScreen.slotTitle', {
                                  slot: slot.slotNumber,
                                })}
                              </h2>
                              <span
                                className={`text-xs font-bold ${
                                  slot.isOccupied
                                    ? 'text-[var(--accent-gold)]'
                                    : 'text-[var(--ink-muted)]'
                                }`}
                              >
                                {slot.isOccupied
                                  ? t('continueScreen.occupiedStatus')
                                  : t('continueScreen.emptyStatus')}
                              </span>
                              {slot.isOccupied ? (
                                <span className="text-xs tabular-nums flex items-center gap-1.5">
                                  <span className="text-[var(--ink-muted)]">
                                    ·{' '}
                                    {t('continueScreen.revisionLabel', {
                                      rev: slot.revision,
                                    })}{' '}
                                    ·
                                  </span>
                                  <span className={`font-bold ${syncBadge.toneClass}`}>
                                    {syncBadge.label}
                                  </span>
                                </span>
                              ) : null}
                            </div>

                            {slot.isOccupied && slot.payload ? (
                              <div className="mt-1.5 space-y-1 text-sm text-[var(--ink-secondary)]">
                                <p className="font-semibold text-[var(--ink-primary)]">
                                  {slot.payload.protagonistName} ·{' '}
                                  <span className="text-[var(--accent-sky)]">
                                    {t(slot.payload.chapterKey)}
                                  </span>
                                </p>
                                <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                                  {t('continueScreen.companionsLabel', {
                                    count: slot.payload.companionIds.length,
                                  })}{' '}
                                  ·{' '}
                                  {t('continueScreen.playtimeLabel', {
                                    minutes: slot.payload.playMinutes,
                                  })}{' '}
                                  · {formatTimestamp(slot.updatedAt)}
                                </p>
                                {isLoaded ? (
                                  <p className="text-xs font-bold text-[var(--accent-emerald-deep)]">
                                    ✓ {t('continueScreen.activeSlotTag')}
                                  </p>
                                ) : null}
                              </div>
                            ) : (
                              <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
                                {t('continueScreen.emptyDetail', {
                                  playerName: profile.name,
                                })}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Slot Controls */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {slot.isOccupied ? (
                            <>
                              <TactileButton
                                variant="primary"
                                data-testid={`load-slot-${slot.slotNumber}`}
                                onClick={() => handleLoadSlot(slot)}
                                className="text-xs sm:text-sm px-4 py-2"
                              >
                                <FolderOpen
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{t('continueScreen.loadCta')}</span>
                              </TactileButton>
                              <TactileButton
                                variant="wood"
                                onClick={() =>
                                  setPendingConfirm({
                                    type: 'overwrite',
                                    slot: slot.slotNumber,
                                  })
                                }
                                className="text-xs sm:text-sm px-3.5 py-2"
                              >
                                <Save
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{t('continueScreen.overwriteCta')}</span>
                              </TactileButton>
                              <TactileButton
                                variant="parchment"
                                onClick={() =>
                                  setPendingConfirm({
                                    type: 'delete',
                                    slot: slot.slotNumber,
                                  })
                                }
                                className="text-xs sm:text-sm px-3.5 py-2"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{t('continueScreen.deleteCta')}</span>
                              </TactileButton>
                            </>
                          ) : (
                            <TactileButton
                              variant="wood"
                              onClick={() => handleSaveToSlot(slot.slotNumber)}
                              className="text-xs sm:text-sm px-4 py-2"
                            >
                              <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{t('continueScreen.saveHereCta')}</span>
                            </TactileButton>
                          )}
                        </div>
                      </div>

                      {/* E11 Non-Destructive Conflict Resolution Banner */}
                      {slotConflict ? (
                        <div
                          role="alertdialog"
                          aria-label={`Resolver conflicto en ranura ${slot.slotNumber}`}
                          className="glass-status-danger p-3.5 space-y-2.5"
                        >
                          <div className="flex items-start gap-2">
                            <AlertTriangle
                              className="h-4 w-4 shrink-0 text-[var(--accent-terracotta)] mt-0.5"
                              aria-hidden="true"
                            />
                            <div className="text-xs sm:text-sm space-y-1">
                              <p className="font-bold text-[var(--ink-primary)]">
                                {t('continueScreen.conflictBannerTitle')}
                              </p>
                              <p className="text-[var(--ink-secondary)] tabular-nums">
                                Local: rev. {slotConflict.localSlot.revision} (
                                {slotConflict.localSlot.payload?.protagonistName ?? '—'},{' '}
                                {formatTimestamp(slotConflict.localSlot.updatedAt)}) ·
                                Server: rev. {slotConflict.serverSave.revision} (
                                {slotConflict.serverSave.payload.protagonistName},{' '}
                                {formatTimestamp(slotConflict.serverSave.updatedAt)})
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <TactileButton
                              variant="primary"
                              onClick={() => handleResolveKeepServer(slotConflict)}
                              className="text-xs px-3.5 py-2"
                            >
                              <Cloud
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{t('continueScreen.keepServerCta')}</span>
                            </TactileButton>
                            <TactileButton
                              variant="wood"
                              onClick={() => handleResolveUploadLocal(slotConflict)}
                              className="text-xs px-3.5 py-2"
                            >
                              <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{t('continueScreen.uploadLocalCta')}</span>
                            </TactileButton>
                          </div>
                        </div>
                      ) : null}

                      {/* Inline Confirmation Prompt (Delete or Overwrite) */}
                      {isConfirmingDelete ? (
                        <div
                          role="alertdialog"
                          aria-label={t('continueScreen.confirmDeleteCta')}
                          className="glass-status-danger p-3.5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <p className="text-xs sm:text-sm font-semibold text-[var(--ink-primary)]">
                            {t('continueScreen.confirmDeletePrompt', {
                              slot: slot.slotNumber,
                            })}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <TactileButton
                              variant="wood"
                              onClick={() => handleConfirmDelete(slot.slotNumber)}
                              className="text-xs px-3.5 py-2"
                            >
                              <Trash2
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{t('continueScreen.confirmDeleteCta')}</span>
                            </TactileButton>
                            <TactileButton
                              variant="parchment"
                              onClick={() => setPendingConfirm(null)}
                              className="text-xs px-3.5 py-2"
                            >
                              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{t('continueScreen.cancelCta')}</span>
                            </TactileButton>
                          </div>
                        </div>
                      ) : null}

                      {isConfirmingOverwrite ? (
                        <div
                          role="alertdialog"
                          aria-label={t('continueScreen.confirmOverwriteCta')}
                          className="glass-status-warn p-3.5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <p className="text-xs sm:text-sm font-semibold text-[var(--ink-primary)]">
                            {t('continueScreen.confirmOverwritePrompt', {
                              slot: slot.slotNumber,
                              playerName: profile.name,
                            })}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <TactileButton
                              variant="primary"
                              onClick={() => handleSaveToSlot(slot.slotNumber)}
                              className="text-xs px-3.5 py-2"
                            >
                              <Check
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{t('continueScreen.confirmOverwriteCta')}</span>
                            </TactileButton>
                            <TactileButton
                              variant="parchment"
                              onClick={() => setPendingConfirm(null)}
                              className="text-xs px-3.5 py-2"
                            >
                              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{t('continueScreen.cancelCta')}</span>
                            </TactileButton>
                          </div>
                        </div>
                      ) : null}
                    </section>
                  );
                })}
              </div>
            )}

            {/* Reset confirmation bar */}
            {pendingConfirm?.type === 'reset-seeds' ? (
              <div
                role="alertdialog"
                aria-label={t('continueScreen.confirmResetCta')}
                className="glass-status-warn p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <p className="text-xs sm:text-sm font-semibold text-[var(--ink-primary)]">
                  {t('continueScreen.confirmResetPrompt')}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <TactileButton
                    variant="wood"
                    onClick={handleResetSeeds}
                    className="text-xs px-3.5 py-2"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('continueScreen.confirmResetCta')}</span>
                  </TactileButton>
                  <TactileButton
                    variant="parchment"
                    onClick={() => setPendingConfirm(null)}
                    className="text-xs px-3.5 py-2"
                  >
                    <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('continueScreen.cancelCta')}</span>
                  </TactileButton>
                </div>
              </div>
            ) : null}

            {/* Footer actions & live feedback */}
            <div className="pt-4 border-t glass-divider flex flex-wrap items-center justify-between gap-3">
              <div
                role="status"
                aria-live="polite"
                className="min-h-[24px] text-xs sm:text-sm font-semibold text-[var(--accent-emerald-deep)]"
              >
                {feedback ?? t('common.provisionalMarker')}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {loadedSlot !== null ? (
                  <>
                    <TactileButton
                      variant="primary"
                      data-testid="resume-world-3d"
                      onClick={onEnterWorld}
                      className="text-xs px-4 py-2"
                    >
                      <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('interaction.enterWorldCta')}</span>
                    </TactileButton>
                    <TactileButton
                      variant="wood"
                      onClick={onOpenNewAdventure}
                      className="text-xs px-4 py-2"
                    >
                      <FolderOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('continueScreen.openAdventureCta')}</span>
                    </TactileButton>
                  </>
                ) : null}

                <TactileButton
                  variant="parchment"
                  onClick={() => setPendingConfirm({ type: 'reset-seeds' })}
                  className="text-xs px-4 py-2"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('continueScreen.resetSeedsCta')}</span>
                </TactileButton>
              </div>
            </div>
          </div>
        </ParchmentPanel>
      </main>
    </div>
  );
}
