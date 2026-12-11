import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Copy,
  Dices,
  Download,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
  Users,
} from 'lucide-react';
import type {
  AdminNpcRecord,
  CustomNpcDefinition,
  CustomNpcStoryChapter,
} from '../../../packages/contracts/src/index';
import { ALDEA_BRISA_NARRATIVE_CATALOG } from '../../content/narrativeCatalog';
import {
  canonicalNpcToCustomDefinition,
  createBlankCustomNpc,
  NPC_CLOTH_SWATCHES,
  NPC_EARRING_STYLES,
  NPC_EYEWEAR_STYLES,
  NPC_HAIR_STYLES,
  NPC_HAIR_SWATCHES,
  NPC_OUTFIT_STYLES,
  NPC_PERSONALITIES,
  NPC_PRESET_TRAITS,
  NPC_PROP_KINDS,
  NPC_SKIN_SWATCHES,
  NPC_STORY_CHAPTERS,
  randomizeCustomNpcAppearance,
  sanitizeNpcIdSlug,
} from '../../core/npcStudio';
import { ALL_WORLD_ZONE_IDS, type ExtendedWorldZoneId } from '../../core/territoryAtlas';
import { getZoneManifest, type WorldZoneId } from '../../core/worldManifest';
import {
  deleteCustomNpc,
  exportCustomNpcsJson,
  importCustomNpcsJson,
  loadAllCustomNpcs,
  saveCustomNpc,
} from '../../adapters/npcRepository';
import { NpcStudioViewport3D } from '../world/NpcStudioViewport3D';

export interface NpcStudioProps {
  readonly apiBaseUrl?: string | null;
  readonly reducedMotion?: boolean;
  readonly onWalkTestZone?: (zoneId: ExtendedWorldZoneId) => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

type EditorTabId = 'identity' | 'appearance' | 'story';

interface StudioListEntry {
  readonly id: string;
  readonly definition: CustomNpcDefinition;
  readonly isCanonical: boolean;
  readonly persisted: boolean;
  readonly revision: number;
}

export function NpcStudio({
  apiBaseUrl,
  reducedMotion = false,
  onWalkTestZone,
  t,
}: NpcStudioProps) {
  const [savedRecords, setSavedRecords] = useState<readonly AdminNpcRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>(
    ALDEA_BRISA_NARRATIVE_CATALOG.npcs[0]?.id ?? 'npc_alma'
  );
  const [draft, setDraft] = useState<CustomNpcDefinition>(() => {
    const first = ALDEA_BRISA_NARRATIVE_CATALOG.npcs[0]!;
    return canonicalNpcToCustomDefinition(
      first,
      t(first.nameKey),
      t(first.roleKey),
      '¡Hola, {{playerName}}!'
    );
  });
  const [activeTab, setActiveTab] = useState<EditorTabId>('identity');
  const [searchQuery, setSearchQuery] = useState('');
  const [newTraitInput, setNewTraitInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canonicalIds = useMemo(
    () => new Set(ALDEA_BRISA_NARRATIVE_CATALOG.npcs.map((n) => n.id)),
    []
  );

  const allZoneIds = ALL_WORLD_ZONE_IDS;

  useEffect(() => {
    let active = true;
    void loadAllCustomNpcs(apiBaseUrl).then((records) => {
      if (!active) return;
      setSavedRecords(records);
      const match = records.find((r) => r.npcId === selectedId);
      if (match) {
        setDraft(match.definition);
      }
    });
    return () => {
      active = false;
    };
  }, [apiBaseUrl, selectedId]);

  const entries = useMemo<readonly StudioListEntry[]>(() => {
    const savedById = new Map(savedRecords.map((r) => [r.npcId, r]));
    const list: StudioListEntry[] = [];

    for (const canonical of ALDEA_BRISA_NARRATIVE_CATALOG.npcs) {
      const override = savedById.get(canonical.id);
      const def = override
        ? override.definition
        : canonicalNpcToCustomDefinition(
            canonical,
            t(canonical.nameKey),
            t(canonical.roleKey),
            '¡Hola, {{playerName}}!'
          );
      list.push({
        id: canonical.id,
        definition: def,
        isCanonical: true,
        persisted: Boolean(override),
        revision: override?.revision ?? 1,
      });
    }

    for (const rec of savedRecords) {
      if (canonicalIds.has(rec.npcId)) continue;
      list.push({
        id: rec.npcId,
        definition: rec.definition,
        isCanonical: false,
        persisted: true,
        revision: rec.revision,
      });
    }

    return list;
  }, [canonicalIds, savedRecords, t]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (entry) =>
        entry.definition.name.toLowerCase().includes(q) ||
        entry.definition.role.toLowerCase().includes(q) ||
        entry.definition.zoneId.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q)
    );
  }, [entries, searchQuery]);

  const handleSelectEntry = (entry: StudioListEntry) => {
    setSelectedId(entry.id);
    setDraft(entry.definition);
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleCreateNew = () => {
    const fresh = createBlankCustomNpc(Date.now(), 'aldea_brisa_plaza');
    setSelectedId(fresh.id);
    setDraft(fresh);
    setActiveTab('identity');
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleDuplicate = () => {
    const suffix = Math.floor(1000 + Math.random() * 8999);
    const copyId = `${sanitizeNpcIdSlug(draft.name).slice(0, 40)}_${suffix}`;
    const copy: CustomNpcDefinition = {
      ...draft,
      id: copyId,
      name: `${draft.name} II`,
      isCanonicalOverride: false,
      position: [
        Math.max(-35, Math.min(35, Number((draft.position[0] + 1.4).toFixed(2)))),
        draft.position[1],
      ],
    };
    setSelectedId(copy.id);
    setDraft(copy);
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleRandomize = () => {
    setDraft((prev) => randomizeCustomNpcAppearance(prev, Date.now()));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const normalizedId = canonicalIds.has(draft.id)
        ? draft.id
        : sanitizeNpcIdSlug(draft.id || draft.name);
      const toSave: CustomNpcDefinition = {
        ...draft,
        id: normalizedId,
        isCanonicalOverride: canonicalIds.has(normalizedId),
      };
      const result = await saveCustomNpc(toSave, {
        apiBaseUrl,
        reason: `Admin NPC studio update: ${toSave.name}`,
      });
      const updated = await loadAllCustomNpcs(apiBaseUrl);
      setSavedRecords(updated);
      setSelectedId(result.record.npcId);
      setDraft(result.record.definition);
      setStatusMessage(
        result.persistedToServer
          ? `${t('e29.savedServerBadge')} (rev ${result.record.revision})`
          : `${t('e29.savedLocalBadge')} (rev ${result.record.revision})`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteOrRestore = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const isCanon = canonicalIds.has(draft.id);
    await deleteCustomNpc(draft.id, { apiBaseUrl });
    const updated = await loadAllCustomNpcs(apiBaseUrl);
    setSavedRecords(updated);

    if (isCanon) {
      const base = ALDEA_BRISA_NARRATIVE_CATALOG.npcs.find((n) => n.id === draft.id)!;
      setDraft(
        canonicalNpcToCustomDefinition(
          base,
          t(base.nameKey),
          t(base.roleKey),
          '¡Hola, {{playerName}}!'
        )
      );
      setStatusMessage(t('e29.restoredNotice'));
    } else {
      const fallback = ALDEA_BRISA_NARRATIVE_CATALOG.npcs[0]!;
      setSelectedId(fallback.id);
      setDraft(
        canonicalNpcToCustomDefinition(
          fallback,
          t(fallback.nameKey),
          t(fallback.roleKey),
          '¡Hola, {{playerName}}!'
        )
      );
      setStatusMessage(t('e29.deletedNotice'));
    }
  };

  const handleExportJson = () => {
    const json = exportCustomNpcsJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `perceptron-npcs-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await importCustomNpcsJson(text, apiBaseUrl);
    if (res.error) {
      setErrorMessage(t('e29.importError'));
    } else {
      const updated = await loadAllCustomNpcs(apiBaseUrl);
      setSavedRecords(updated);
      setStatusMessage(t('e29.importedNotice', { count: res.importedCount }));
    }
    event.target.value = '';
  };

  const toggleTrait = (trait: string) => {
    setDraft((prev) => {
      const exists = prev.traits.includes(trait);
      if (exists) {
        return { ...prev, traits: prev.traits.filter((tr) => tr !== trait) };
      }
      if (prev.traits.length >= 6) return prev;
      return { ...prev, traits: [...prev.traits, trait] };
    });
  };

  const addCustomTrait = () => {
    const cleaned = newTraitInput.trim().slice(0, 32);
    if (!cleaned || draft.traits.includes(cleaned) || draft.traits.length >= 6) return;
    setDraft((prev) => ({ ...prev, traits: [...prev.traits, cleaned] }));
    setNewTraitInput('');
  };

  const updateChoice = (
    idx: number,
    patch: Partial<{ label: string; reply: string; setFlag?: string }>
  ) => {
    setDraft((prev) => {
      const nextChoices = prev.dialogue.choices.map((c, i) =>
        i === idx ? { ...c, ...patch } : c
      );
      return {
        ...prev,
        dialogue: { ...prev.dialogue, choices: nextChoices },
      };
    });
  };

  const addDialogueChoice = () => {
    if (draft.dialogue.choices.length >= 3) return;
    setDraft((prev) => ({
      ...prev,
      dialogue: {
        ...prev.dialogue,
        choices: [
          ...prev.dialogue.choices,
          {
            id: `choice_${prev.dialogue.choices.length + 1}`,
            label: '¿Qué sabes de esta zona?',
            reply: 'Cada rincón guarda pistas sobre la Tormenta de Ruido.',
          },
        ],
      },
    }));
  };

  const removeDialogueChoice = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      dialogue: {
        ...prev.dialogue,
        choices: prev.dialogue.choices.filter((_, i) => i !== idx),
      },
    }));
  };

  const isSelectedCanonical = canonicalIds.has(draft.id);
  const selectedSavedRecord = savedRecords.find((r) => r.npcId === draft.id);

  const getZoneLabel = (zoneId: string): string => {
    try {
      const manifest = getZoneManifest(zoneId as WorldZoneId);
      return `${t(manifest.nameKey)} (${zoneId})`;
    } catch {
      return zoneId;
    }
  };

  return (
    <div
      data-testid="npc-studio-root"
      className="mx-auto max-w-7xl px-4 sm:px-6 py-5 space-y-5"
    >
      {/* Header */}
      <div className="glass-panel p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--accent-sky)]">
            <Users className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)]">
              {t('e29.title')}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[var(--ink-muted)] max-w-2xl">
            {t('e29.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="npc-studio-new-btn"
            onClick={handleCreateNew}
            className="btn-tactile btn-lime-cta inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('e29.newNpcBtn')}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="btn-tactile pill-option inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('e29.exportJsonBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-tactile pill-option inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('e29.importJsonBtn')}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => void handleImportFile(e)}
          />
        </div>
      </div>

      {statusMessage ? (
        <div
          role="status"
          data-testid="npc-studio-status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-300"
        >
          {statusMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/45 bg-rose-500/12 px-4 py-2.5 text-xs sm:text-sm font-semibold text-rose-300"
        >
          {errorMessage}
        </div>
      ) : null}

      {/* Main 3-Column Studio Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_300px_minmax(0,1fr)]">
        {/* Column 1: Saved NPC Library */}
        <aside className="glass-panel p-3.5 space-y-3 flex flex-col">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('e29.searchPlaceholder')}
              className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] pl-9 pr-3 py-2 text-xs text-[var(--ink-primary)]"
            />
          </div>

          <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
            {filteredEntries.map((entry) => {
              const active = entry.id === selectedId;
              return (
                <button
                  key={entry.id}
                  type="button"
                  data-testid={`npc-list-item-${entry.id}`}
                  onClick={() => handleSelectEntry(entry)}
                  className={`w-full rounded-xl p-2.5 text-left transition-colors cursor-pointer border ${
                    active
                      ? 'border-[var(--accent-sky)] bg-[var(--accent-sky)]/15'
                      : 'border-[var(--panel-border-strong)] bg-[var(--panel-inset)]/60 hover:bg-[var(--panel-inset)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-[var(--ink-primary)] truncate">
                      {entry.definition.name}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        entry.isCanonical
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {entry.isCanonical ? t('e29.canonicalBadge') : t('e29.customBadge')}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--ink-muted)] truncate">
                    {entry.definition.role}
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-[var(--accent-sky)] truncate">
                    {entry.definition.zoneId} ·{' '}
                    {t(`e29.chapters.${entry.definition.storyChapter}`)}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Column 2: Live 3D Preview + Primary Actions */}
        <section className="glass-panel p-4 space-y-3.5 flex flex-col justify-between">
          <div className="space-y-3">
            <NpcStudioViewport3D
              npc={draft}
              reducedMotion={reducedMotion}
              ariaLabel={draft.name}
            />

            <div className="rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[var(--ink-primary)] truncate">
                  {draft.name}
                </h3>
                <span className="text-[10px] font-mono text-[var(--ink-muted)]">
                  {draft.id}
                </span>
              </div>
              <p className="text-xs font-semibold text-[var(--accent-gold)]">
                {draft.role}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                {t(`e29.personalities.${draft.personality}`)} ·{' '}
                {t(`e29.chapters.${draft.storyChapter}`)}
              </p>
              {draft.traits.length > 0 ? (
                <div className="flex flex-wrap gap-1 pt-1">
                  {draft.traits.map((tr) => (
                    <span
                      key={tr}
                      className="rounded-full bg-[var(--accent-sky)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-sky)]"
                    >
                      #{tr}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t glass-divider">
            <button
              type="button"
              data-testid="npc-studio-save-btn"
              disabled={isSaving}
              onClick={() => void handleSave()}
              className="btn-tactile btn-lime-cta w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer"
            >
              <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isSaving ? t('e29.savingBtn') : t('e29.saveBtn')}</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="npc-studio-randomize-btn"
                onClick={handleRandomize}
                className="btn-tactile pill-option inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Dices className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('e29.randomizeBtn')}</span>
              </button>

              <button
                type="button"
                onClick={handleDuplicate}
                className="btn-tactile pill-option inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('e29.duplicateBtn')}</span>
              </button>
            </div>

            {onWalkTestZone ? (
              <button
                type="button"
                data-testid="npc-studio-walktest-btn"
                onClick={() => {
                  void handleSave().then(() => {
                    onWalkTestZone(draft.zoneId as ExtendedWorldZoneId);
                  });
                }}
                className="btn-tactile pill-option w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 text-xs font-bold text-[var(--accent-sky)] cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('e29.walkTestBtn')}</span>
              </button>
            ) : null}

            {!isSelectedCanonical || selectedSavedRecord ? (
              <button
                type="button"
                data-testid="npc-studio-delete-btn"
                onClick={() => void handleDeleteOrRestore()}
                className="btn-tactile pill-option w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-rose-400 cursor-pointer"
              >
                {isSelectedCanonical ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('e29.restoreCanonicalBtn')}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('e29.deleteBtn')}</span>
                  </>
                )}
              </button>
            ) : null}
          </div>
        </section>

        {/* Column 3: 3-Tab Property Editor */}
        <section className="glass-panel p-4 space-y-4">
          <div className="flex flex-wrap gap-2 border-b glass-divider pb-3">
            {(
              [
                { id: 'identity', icon: UserRound, label: t('e29.tabs.identity') },
                { id: 'appearance', icon: Palette, label: t('e29.tabs.appearance') },
                { id: 'story', icon: BookOpen, label: t('e29.tabs.story') },
              ] as const
            ).map(({ id, icon: Icon, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`npc-editor-tab-${id}`}
                  aria-pressed={active}
                  onClick={() => setActiveTab(id)}
                  className={`btn-tactile inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-bold cursor-pointer ${
                    active ? 'pill-option pill-option-active' : 'pill-option'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: IDENTITY & PERSONALITY */}
          {activeTab === 'identity' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.name')}
                  </span>
                  <input
                    type="text"
                    maxLength={60}
                    data-testid="npc-input-name"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.role')}
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    data-testid="npc-input-role"
                    value={draft.role}
                    onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-bold text-[var(--ink-secondary)] block">
                  {t('e29.fields.personality')}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {NPC_PERSONALITIES.map((pId) => {
                    const active = draft.personality === pId;
                    return (
                      <button
                        key={pId}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDraft({ ...draft, personality: pId })}
                        className={`btn-tactile min-h-[40px] px-3 py-2 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
                          active ? 'pill-option pill-option-active' : 'pill-option'
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t(`e29.personalities.${pId}`)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold text-[var(--ink-secondary)] block">
                  {t('e29.fields.traits')}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {NPC_PRESET_TRAITS.map((trait) => {
                    const selected = draft.traits.includes(trait);
                    return (
                      <button
                        key={trait}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleTrait(trait)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer border transition-colors ${
                          selected
                            ? 'border-[var(--accent-sky)] bg-[var(--accent-sky)]/20 text-[var(--accent-sky)]'
                            : 'border-[var(--panel-border-strong)] bg-[var(--panel-inset)] text-[var(--ink-muted)]'
                        }`}
                      >
                        #{trait}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={32}
                    value={newTraitInput}
                    onChange={(e) => setNewTraitInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomTrait();
                      }
                    }}
                    placeholder={t('e29.fields.addTraitPlaceholder')}
                    className="flex-1 rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                  />
                  <button
                    type="button"
                    onClick={addCustomTrait}
                    className="btn-tactile pill-option px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-bold text-[var(--ink-secondary)]">
                  {t('e29.fields.bio')}
                </span>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={draft.bio}
                  onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                  className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)]"
                />
              </label>
            </div>
          ) : null}

          {/* TAB 2: 3D APPEARANCE */}
          {activeTab === 'appearance' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.hairStyle')}
                  </span>
                  <select
                    value={draft.palette.hairStyle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        palette: {
                          ...draft.palette,
                          hairStyle: e.target
                            .value as CustomNpcDefinition['palette']['hairStyle'],
                        },
                      })
                    }
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                  >
                    {NPC_HAIR_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {t(`e29.hairStyles.${s}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.outfitStyle')}
                  </span>
                  <select
                    value={draft.palette.outfitStyle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        palette: {
                          ...draft.palette,
                          outfitStyle: e.target
                            .value as CustomNpcDefinition['palette']['outfitStyle'],
                        },
                      })
                    }
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                  >
                    {NPC_OUTFIT_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {t(`e29.outfitStyles.${s}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.eyewear')}
                  </span>
                  <select
                    value={draft.palette.eyewear}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        palette: {
                          ...draft.palette,
                          eyewear: e.target
                            .value as CustomNpcDefinition['palette']['eyewear'],
                        },
                      })
                    }
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                  >
                    {NPC_EYEWEAR_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {t(`e29.eyewearStyles.${s}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.earrings')}
                  </span>
                  <select
                    value={draft.palette.earrings}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        palette: {
                          ...draft.palette,
                          earrings: e.target
                            .value as CustomNpcDefinition['palette']['earrings'],
                        },
                      })
                    }
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                  >
                    {NPC_EARRING_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {t(`e29.earringStyles.${s}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block sm:col-span-2">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.propKind')}
                  </span>
                  <select
                    value={draft.palette.propKind}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        palette: {
                          ...draft.palette,
                          propKind: e.target
                            .value as CustomNpcDefinition['palette']['propKind'],
                        },
                      })
                    }
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                  >
                    {NPC_PROP_KINDS.map((s) => (
                      <option key={s} value={s}>
                        {t(`e29.propKinds.${s}`)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Proportions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t glass-divider">
                <label className="space-y-1 block">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{t('e29.fields.heightScale')}</span>
                    <span className="tabular-nums text-[var(--accent-sky)]">
                      {Math.round(draft.palette.bodyScale.height * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.82}
                    max={1.18}
                    step={0.01}
                    value={draft.palette.bodyScale.height}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        palette: {
                          ...draft.palette,
                          bodyScale: {
                            ...draft.palette.bodyScale,
                            height: Number(e.target.value),
                          },
                        },
                      })
                    }
                    className="tactile-range w-full"
                  />
                </label>

                <label className="space-y-1 block">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{t('e29.fields.widthScale')}</span>
                    <span className="tabular-nums text-[var(--accent-sky)]">
                      {Math.round(draft.palette.bodyScale.width * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={1.16}
                    step={0.01}
                    value={draft.palette.bodyScale.width}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        palette: {
                          ...draft.palette,
                          bodyScale: {
                            ...draft.palette.bodyScale,
                            width: Number(e.target.value),
                          },
                        },
                      })
                    }
                    className="tactile-range w-full"
                  />
                </label>
              </div>

              {/* Colors */}
              <div className="space-y-2.5 pt-2 border-t glass-divider">
                <span className="text-xs font-bold text-[var(--ink-secondary)] block">
                  {t('e29.fields.colorsHeading')}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      { key: 'skinHex', swatches: NPC_SKIN_SWATCHES },
                      { key: 'hairHex', swatches: NPC_HAIR_SWATCHES },
                      { key: 'tunicHex', swatches: NPC_CLOTH_SWATCHES },
                      { key: 'accentHex', swatches: NPC_CLOTH_SWATCHES },
                      { key: 'trimHex', swatches: NPC_CLOTH_SWATCHES },
                      { key: 'bootHex', swatches: NPC_HAIR_SWATCHES },
                    ] as const
                  ).map(({ key, swatches }) => (
                    <div
                      key={key}
                      className="rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] p-2 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                          {t(`e29.fields.${key}`)}
                        </span>
                        <input
                          type="color"
                          value={draft.palette[key]}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              palette: { ...draft.palette, [key]: e.target.value },
                            })
                          }
                          className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {swatches.slice(0, 6).map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            aria-label={hex}
                            onClick={() =>
                              setDraft({
                                ...draft,
                                palette: { ...draft.palette, [key]: hex },
                              })
                            }
                            className="h-4 w-4 rounded-full border border-white/30 cursor-pointer"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* TAB 3: STORY & DIALOGUES */}
          {activeTab === 'story' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.zoneId')}
                  </span>
                  <select
                    data-testid="npc-select-zone"
                    value={draft.zoneId}
                    onChange={(e) => setDraft({ ...draft, zoneId: e.target.value })}
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                  >
                    {allZoneIds.map((zId) => (
                      <option key={zId} value={zId}>
                        {getZoneLabel(zId)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.storyChapter')}
                  </span>
                  <select
                    data-testid="npc-select-chapter"
                    value={draft.storyChapter}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        storyChapter: e.target.value as CustomNpcStoryChapter,
                      })
                    }
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                  >
                    {NPC_STORY_CHAPTERS.map((ch) => (
                      <option key={ch} value={ch}>
                        {t(`e29.chapters.${ch}`)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.posX')}
                  </span>
                  <input
                    type="number"
                    step={0.25}
                    min={-40}
                    max={40}
                    value={draft.position[0]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        position: [Number(e.target.value) || 0, draft.position[1]],
                      })
                    }
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-1.5 text-xs text-[var(--ink-primary)] tabular-nums"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.posZ')}
                  </span>
                  <input
                    type="number"
                    step={0.25}
                    min={-40}
                    max={40}
                    value={draft.position[1]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        position: [draft.position[0], Number(e.target.value) || 0],
                      })
                    }
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-1.5 text-xs text-[var(--ink-primary)] tabular-nums"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.yawDegrees')}
                  </span>
                  <input
                    type="number"
                    step={5}
                    min={-180}
                    max={180}
                    value={draft.yawDegrees}
                    onChange={(e) =>
                      setDraft({ ...draft, yawDegrees: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-1.5 text-xs text-[var(--ink-primary)] tabular-nums"
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-bold text-[var(--ink-secondary)]">
                  {t('e29.fields.greeting')}
                </span>
                <textarea
                  rows={2}
                  maxLength={420}
                  data-testid="npc-input-greeting"
                  value={draft.dialogue.greeting}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      dialogue: { ...draft.dialogue, greeting: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)]"
                />
              </label>

              <div className="space-y-2.5 pt-2 border-t glass-divider">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--ink-secondary)]">
                    {t('e29.fields.dialogueChoices')}
                  </span>
                  {draft.dialogue.choices.length < 3 ? (
                    <button
                      type="button"
                      onClick={addDialogueChoice}
                      className="btn-tactile pill-option inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      <span>{t('e29.fields.addChoiceBtn')}</span>
                    </button>
                  ) : null}
                </div>

                {draft.dialogue.choices.map((choice, idx) => (
                  <div
                    key={choice.id}
                    className="rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={120}
                        value={choice.label}
                        placeholder={t('e29.fields.choiceQuestion')}
                        onChange={(e) => updateChoice(idx, { label: e.target.value })}
                        className="flex-1 rounded-lg border border-[var(--panel-border-strong)] bg-[var(--panel-bg)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                      />
                      <button
                        type="button"
                        onClick={() => removeDialogueChoice(idx)}
                        className="p-1.5 text-rose-400 hover:text-rose-300 cursor-pointer"
                        aria-label={t('e29.deleteBtn')}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      maxLength={420}
                      value={choice.reply}
                      placeholder={t('e29.fields.choiceReply')}
                      onChange={(e) => updateChoice(idx, { reply: e.target.value })}
                      className="w-full rounded-lg border border-[var(--panel-border-strong)] bg-[var(--panel-bg)] px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                    />
                  </div>
                ))}
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-bold text-[var(--ink-secondary)]">
                  {t('e29.fields.setFlagOnTalk')}
                </span>
                <input
                  type="text"
                  maxLength={64}
                  value={draft.dialogue.setFlagOnTalk ?? ''}
                  onChange={(e) => {
                    const cleaned = e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9_]/g, '');
                    setDraft({
                      ...draft,
                      dialogue: {
                        ...draft.dialogue,
                        setFlagOnTalk: cleaned.length >= 3 ? cleaned : undefined,
                      },
                    });
                  }}
                  placeholder="flag_conocio_npc"
                  className="w-full rounded-xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] px-3 py-1.5 text-xs font-mono text-[var(--ink-primary)]"
                />
              </label>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
