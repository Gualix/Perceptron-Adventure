import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { LOCALE_CATALOGS } from './content/locales';
import {
  DEFAULT_LOCALE,
  resolveLocale,
  translateKey,
  type LocaleCode,
} from './core/i18n';
import {
  createInitialNavigation,
  navigateBack,
  navigateToHome,
  navigateToScreen,
  type NavigationState,
  type ScreenId,
} from './core/navigation';
import {
  getAtmosphericVeilGradient,
  resolveScreenTransition,
  TRANSITION_CURVES,
  WORLD_VEIL_COVER_MS,
  WORLD_VEIL_REVEAL_MS,
  type ScreenTransitionDirection,
  type ScreenTransitionPhase,
} from './core/screenTransitions';
import { createDefaultSettings, type AppSettings } from './core/settings';
import { createDefaultProtagonistProfile, type ProtagonistProfile } from './core/avatar';
import {
  createInitialCompanionState,
  sanitizeCompanionState,
  type CompanionProgressState,
} from './core/companionState';
import {
  createInitialTeamRoster,
  getCompanionFromRoster,
  sanitizeTeamRoster,
  type TeamRosterState,
} from './core/teamEngine';
import {
  createInitialWorkshopState,
  sanitizeWorkshopState,
  type WorkshopState,
} from './core/workshopEngine';
import type { StoryFlagMap } from './core/narrativeEngine';
import { NarrativeProvider, useNarrative } from './components/world/NarrativeContext';
import {
  SAVE_CONTENT_VERSION,
  SAVE_SCHEMA_VERSION,
  applyServerSaveToSlot,
  createEmptySaveSlot,
  extractProfileFromSaveSlot,
  resolveWorldResumePoint,
  saveProfileToDemoSlot,
  toServerSavePayload,
  type DemoSaveSlot,
  type SaveSlotNumber,
} from './core/saves';
import type { WorldZoneId } from './core/worldManifest';
import {
  createApiTelemetryClient,
  type ApiTelemetryClient,
} from './adapters/analyticsService';
import {
  createApiAuthService,
  resolveConfiguredApiBaseUrl,
  type ApiAuthService,
  type RealAuthUser,
} from './adapters/authService';
import { fetchPublicWorldSettings } from './adapters/adminService';
import { prototypeAssetLoader } from './adapters/assetLoader';
import {
  clearPrivateLocalCache,
  createApiSaveClient,
  demoSaveRepository,
  type ApiSaveClient,
} from './adapters/saveRepository';
import {
  detectSystemReducedMotion,
  loadIntroCompleted,
  loadStoredLocale,
  loadStoredProtagonistProfile,
  loadStoredSettings,
  saveIntroCompleted,
  saveStoredLocale,
  saveStoredProtagonistProfile,
  saveStoredSettings,
} from './adapters/storage';
import { createMenuAudioEngine, type MenuAudioEngine } from './adapters/menuAudioEngine';
import { ProceduralArchipelagoCanvas } from './components/diorama/ProceduralArchipelagoCanvas';
import { SplashScreen } from './screens/SplashScreen';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { loadAllPublishedWorldMaps } from './adapters/worldMapRepository';
import { loadAllCustomNpcs } from './adapters/npcRepository';

const NewAdventureScreen = lazy(() =>
  import('./screens/NewAdventureScreen').then((m) => ({ default: m.NewAdventureScreen }))
);
const IntroScreen = lazy(() =>
  import('./screens/IntroScreen').then((m) => ({ default: m.IntroScreen }))
);
const CharacterCreatorScreen = lazy(() =>
  import('./screens/CharacterCreatorScreen').then((m) => ({
    default: m.CharacterCreatorScreen,
  }))
);
const ContinueScreen = lazy(() =>
  import('./screens/ContinueScreen').then((m) => ({ default: m.ContinueScreen }))
);
const SettingsScreen = lazy(() =>
  import('./screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen }))
);
const CreditsScreen = lazy(() =>
  import('./screens/CreditsScreen').then((m) => ({ default: m.CreditsScreen }))
);
const AccountMockScreen = lazy(() =>
  import('./screens/AccountMockScreen').then((m) => ({ default: m.AccountMockScreen }))
);
const AdminMockScreen = lazy(() =>
  import('./screens/AdminMockScreen').then((m) => ({ default: m.AdminMockScreen }))
);
const BabylonTechTestScreen = lazy(() =>
  import('./screens/BabylonTechTestScreen').then((m) => ({
    default: m.BabylonTechTestScreen,
  }))
);

function ScreenChunkFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none flex min-h-[100dvh] w-full items-center justify-center"
    >
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/25 border-t-sky-300" />
    </div>
  );
}

function resolveInitialLocale(): LocaleCode {
  const stored = loadStoredLocale();
  if (stored) {
    return stored;
  }
  const configuredDefault = import.meta.env.VITE_DEFAULT_LOCALE;
  if (typeof configuredDefault === 'string' && configuredDefault.trim().length > 0) {
    return resolveLocale(configuredDefault.trim());
  }
  return DEFAULT_LOCALE;
}

export default function App() {
  return (
    <NarrativeProvider>
      <AppContent />
    </NarrativeProvider>
  );
}

function AppContent() {
  const {
    storyFlags,
    trackedQuestId,
    hydrate: hydrateNarrative,
    reset: resetNarrative,
  } = useNarrative();
  const [locale, setLocale] = useState<LocaleCode>(() => resolveInitialLocale());
  const [settings, setSettings] = useState<AppSettings>(() => loadStoredSettings());
  const [profile, setProfile] = useState<ProtagonistProfile>(() =>
    loadStoredProtagonistProfile()
  );
  const [introCompleted, setIntroCompleted] = useState<boolean>(() =>
    loadIntroCompleted()
  );
  const [activeSlotNumber, setActiveSlotNumber] = useState<SaveSlotNumber | null>(null);
  const [activeWorldTarget, setActiveWorldTarget] = useState<{
    readonly zoneId: WorldZoneId;
    readonly spawnPointId?: string;
  }>({ zoneId: 'aldea_brisa_plaza' });
  const [teamRoster, setTeamRoster] = useState<TeamRosterState>(() =>
    createInitialTeamRoster(createInitialCompanionState('nimbo'))
  );
  const [workshopState, setWorkshopState] = useState<WorkshopState>(() =>
    createInitialWorkshopState()
  );
  const [initialUrlAuthTokens] = useState<{
    readonly resetToken: string | null;
    readonly verifyEmailToken: string | null;
  }>(() => {
    if (typeof window === 'undefined') {
      return { resetToken: null, verifyEmailToken: null };
    }
    const params = new URLSearchParams(window.location.search);
    const resetToken = params.get('resetToken')?.trim() || null;
    const verifyEmailToken = params.get('verifyEmailToken')?.trim() || null;
    return { resetToken, verifyEmailToken };
  });

  const [nav, setNav] = useState<NavigationState>(() => {
    const initial = createInitialNavigation(
      typeof window !== 'undefined' ? window.location.search : ''
    );
    if (
      typeof window !== 'undefined' &&
      (new URLSearchParams(window.location.search).has('resetToken') ||
        new URLSearchParams(window.location.search).has('verifyEmailToken'))
    ) {
      return navigateToScreen(initial, 'account-mock');
    }
    return initial;
  });
  const navRef = useRef<NavigationState>(nav);
  const [authUser, setAuthUser] = useState<RealAuthUser | null>(null);
  const authUserRef = useRef<RealAuthUser | null>(null);

  const [apiClients] = useState<{
    readonly auth: ApiAuthService | null;
    readonly save: ApiSaveClient | null;
  }>(() => {
    const apiBaseUrl = resolveConfiguredApiBaseUrl();
    if (!apiBaseUrl) {
      return { auth: null, save: null };
    }
    return {
      auth: createApiAuthService(apiBaseUrl),
      save: createApiSaveClient(apiBaseUrl),
    };
  });
  const authApiRef = useRef<ApiAuthService | null>(apiClients.auth);
  const saveApiRef = useRef<ApiSaveClient | null>(apiClients.save);
  const settingsSyncTimerRef = useRef<number | null>(null);

  const [worldVeil, setWorldVeil] = useState<{
    readonly phase: ScreenTransitionPhase;
    readonly direction: ScreenTransitionDirection;
    readonly coverMs: number;
    readonly revealMs: number;
    readonly coverEasing: string;
    readonly revealEasing: string;
  }>({
    phase: 'idle',
    direction: 'to-world',
    coverMs: WORLD_VEIL_COVER_MS,
    revealMs: WORLD_VEIL_REVEAL_MS,
    coverEasing: TRANSITION_CURVES.veilCover,
    revealEasing: TRANSITION_CURVES.veilReveal,
  });
  const coverTimerRef = useRef<number | null>(null);
  const revealTimerRef = useRef<number | null>(null);
  const revealRafRef = useRef<number | null>(null);

  useEffect(() => {
    navRef.current = nav;
  }, [nav]);

  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);

  // Strip one-time recovery/verification tokens from the address bar after capturing them
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      (initialUrlAuthTokens.resetToken || initialUrlAuthTokens.verifyEmailToken)
    ) {
      const url = new URL(window.location.href);
      url.searchParams.delete('resetToken');
      url.searchParams.delete('verifyEmailToken');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, [initialUrlAuthTokens.resetToken, initialUrlAuthTokens.verifyEmailToken]);

  const hydrateAuthenticatedUser = useCallback(
    async (user: RealAuthUser | null) => {
      setAuthUser(user);
      if (!user) {
        // Strict per-user isolation: wipe cached slots, character customization, and progress on logout
        await clearPrivateLocalCache();
        const freshProfile = createDefaultProtagonistProfile();
        setProfile(freshProfile);
        saveStoredProtagonistProfile(freshProfile);
        setIntroCompleted(false);
        saveIntroCompleted(false);
        setActiveSlotNumber(null);
        setWorkshopState(createInitialWorkshopState());
        setTeamRoster(createInitialTeamRoster());
        resetNarrative();
        return;
      }

      if (user.profile.locale) {
        setLocale(user.profile.locale);
        saveStoredLocale(user.profile.locale);
      }
      const nextIntroCompleted = Boolean(user.profile.introCompleted);
      setIntroCompleted(nextIntroCompleted);
      saveIntroCompleted(nextIntroCompleted);

      const authApi = authApiRef.current;
      if (authApi) {
        const settingsRes = await authApi.getSettings();
        if (settingsRes.ok && settingsRes.data?.settings) {
          const remote = settingsRes.data.settings;
          setSettings((prev) => {
            const merged: AppSettings = {
              ...prev,
              dioramaPalette: remote.dioramaPalette ?? prev.dioramaPalette,
              reducedMotion: remote.reducedMotion ?? prev.reducedMotion,
              highContrast: remote.highContrast ?? prev.highContrast,
              textScale: remote.textScale ?? prev.textScale,
              masterVolume: remote.masterVolume ?? prev.masterVolume,
              musicVolume: remote.musicVolume ?? prev.musicVolume,
              sfxVolume: remote.sfxVolume ?? prev.sfxVolume,
            };
            saveStoredSettings(merged);
            return merged;
          });
        }
      }

      // Strictly bind cached save slots and protagonist customization to the authenticated user
      let resolvedAppearance = createDefaultProtagonistProfile().appearance;
      const saveApi = saveApiRef.current;
      if (saveApi) {
        const remoteSaves = await saveApi.list();
        if (remoteSaves.ok && remoteSaves.data) {
          const remoteBySlot = new Map(
            remoteSaves.data.map((s) => [s.slotNumber, s] as const)
          );
          const isolatedSlots: DemoSaveSlot[] = ([1, 2, 3] as const).map((slotNum) => {
            const remote = remoteBySlot.get(slotNum);
            return remote ? applyServerSaveToSlot(remote) : createEmptySaveSlot(slotNum);
          });
          await demoSaveRepository.saveAll(isolatedSlots);

          const latestOccupied = isolatedSlots
            .filter((slot) => slot.isOccupied && slot.payload)
            .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))[0];
          const extracted = latestOccupied
            ? extractProfileFromSaveSlot(latestOccupied)
            : null;
          if (extracted) {
            resolvedAppearance = extracted.appearance;
          }
        }
      }

      const nextName =
        user.profile.protagonistName && user.profile.protagonistName.trim().length > 0
          ? user.profile.protagonistName
          : createDefaultProtagonistProfile().name;
      const isolatedProfile: ProtagonistProfile = {
        ...createDefaultProtagonistProfile(),
        name: nextName,
        appearance: resolvedAppearance,
      };
      setProfile(isolatedProfile);
      saveStoredProtagonistProfile(isolatedProfile);
    },
    [resetNarrative]
  );

  const scheduleServerSettingsSync = useCallback((nextSettings: AppSettings) => {
    if (!authUserRef.current || !authApiRef.current) {
      return;
    }
    if (settingsSyncTimerRef.current !== null) {
      window.clearTimeout(settingsSyncTimerRef.current);
    }
    settingsSyncTimerRef.current = window.setTimeout(() => {
      settingsSyncTimerRef.current = null;
      void authApiRef.current?.updateSettings({
        dioramaPalette: nextSettings.dioramaPalette,
        reducedMotion: nextSettings.reducedMotion,
        highContrast: nextSettings.highContrast,
        textScale: nextSettings.textScale,
        masterVolume: nextSettings.masterVolume,
        musicVolume: nextSettings.musicVolume,
        sfxVolume: nextSettings.sfxVolume,
      });
    }, 350);
  }, []);

  useEffect(() => {
    return () => {
      if (settingsSyncTimerRef.current !== null) {
        window.clearTimeout(settingsSyncTimerRef.current);
      }
    };
  }, []);

  const clearVeilTimers = useCallback(() => {
    if (coverTimerRef.current !== null) {
      window.clearTimeout(coverTimerRef.current);
      coverTimerRef.current = null;
    }
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (revealRafRef.current !== null) {
      window.cancelAnimationFrame(revealRafRef.current);
      revealRafRef.current = null;
    }
  }, []);

  useEffect(() => clearVeilTimers, [clearVeilTimers]);

  const t = useCallback(
    (key: string, params?: Readonly<Record<string, string | number>>) =>
      translateKey(LOCALE_CATALOGS, locale, key, params),
    [locale]
  );

  const handleChangeLocale = useCallback((nextLocale: LocaleCode) => {
    setLocale(nextLocale);
    saveStoredLocale(nextLocale);
    if (authUserRef.current && authApiRef.current) {
      void authApiRef.current.updateProfile({ locale: nextLocale });
    }
  }, []);

  useEffect(() => {
    // Keep session restoration immediate so authenticated users see their state right away
    if (authApiRef.current) {
      void authApiRef.current.getSession().then((res) => {
        if (res.ok && res.data) {
          void hydrateAuthenticatedUser(res.data);
        }
      });
    }

    // Defer non-critical catalog & world-settings fetches until the browser is idle
    // so Splash backdrop and first-paint assets get full network priority.
    const runDeferredWarmup = () => {
      void loadAllPublishedWorldMaps();
      void loadAllCustomNpcs();

      const apiBaseUrl = resolveConfiguredApiBaseUrl();
      if (apiBaseUrl) {
        void fetchPublicWorldSettings(apiBaseUrl).then((worldCfg) => {
          if (!worldCfg?.settings?.value) return;
          const hasLocalCustom =
            typeof window !== 'undefined' &&
            window.localStorage.getItem('perceptron.settings.v1') !== null;
          if (!hasLocalCustom) {
            const serverVal = worldCfg.settings.value;
            const mappedWeather =
              serverVal.defaultWorldWeather === 'sunny'
                ? 'clear'
                : serverVal.defaultWorldWeather === 'rainy'
                  ? 'light_rain'
                  : serverVal.defaultWorldWeather === 'misty'
                    ? 'mist'
                    : 'auto';
            setSettings((prev) => ({
              ...prev,
              dioramaPalette: serverVal.defaultDioramaPalette,
              weatherMode: mappedWeather,
            }));
          }
        });
      }
    };

    if (
      typeof window !== 'undefined' &&
      typeof window.requestIdleCallback === 'function'
    ) {
      const idleId = window.requestIdleCallback(runDeferredWarmup, { timeout: 1400 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timerId = globalThis.setTimeout(runDeferredWarmup, 900);
    return () => globalThis.clearTimeout(timerId);
  }, [hydrateAuthenticatedUser]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const updated: AppSettings = { ...prev, ...patch };
        saveStoredSettings(updated);
        scheduleServerSettingsSync(updated);
        return updated;
      });
    },
    [scheduleServerSettingsSync]
  );

  const handleResetSettings = useCallback(() => {
    const reset = createDefaultSettings(detectSystemReducedMotion());
    setSettings(reset);
    saveStoredSettings(reset);
    scheduleServerSettingsSync(reset);
  }, [scheduleServerSettingsSync]);

  const menuAudioRef = useRef<MenuAudioEngine | null>(null);

  useEffect(() => {
    const engine = createMenuAudioEngine({
      initialScreen: nav.current,
      initialPalette: settings.dioramaPalette,
      initialPreferences: {
        masterVolume: settings.masterVolume,
        musicVolume: settings.musicVolume,
        sfxVolume: settings.sfxVolume,
        muted: settings.audioMuted,
      },
      reducedMotion: settings.reducedMotion,
    });
    menuAudioRef.current = engine;

    const handleFirstGesture = () => {
      engine.unlock();
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };

    const handleVisibilityChange = () => {
      engine.setTabHidden(document.visibilityState === 'hidden');
    };

    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      engine.dispose();
      menuAudioRef.current = null;
    };
    // Initialize procedural menu audio manager once for the app lifetime
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeMenuScreen = nav.current;

  useEffect(() => {
    menuAudioRef.current?.setSceneState(activeMenuScreen, settings.dioramaPalette);
  }, [activeMenuScreen, settings.dioramaPalette]);

  useEffect(() => {
    menuAudioRef.current?.setPreferences({
      masterVolume: settings.masterVolume,
      musicVolume: settings.musicVolume,
      sfxVolume: settings.sfxVolume,
      muted: settings.audioMuted,
    });
  }, [
    settings.masterVolume,
    settings.musicVolume,
    settings.sfxVolume,
    settings.audioMuted,
  ]);

  useEffect(() => {
    menuAudioRef.current?.setReducedMotion(settings.reducedMotion);
  }, [settings.reducedMotion]);

  const handleToggleAudioMuted = useCallback(() => {
    const nextMuted = !settings.audioMuted;
    handleUpdateSettings({ audioMuted: nextMuted });
    const engine = menuAudioRef.current;
    if (engine) {
      engine.setPreferences({
        masterVolume: settings.masterVolume,
        musicVolume: settings.musicVolume,
        sfxVolume: settings.sfxVolume,
        muted: nextMuted,
      });
      if (!nextMuted) {
        engine.unlock();
        engine.playUiSound('toggle');
      }
    }
  }, [
    handleUpdateSettings,
    settings.audioMuted,
    settings.masterVolume,
    settings.musicVolume,
    settings.sfxVolume,
  ]);

  const telemetryClientRef = useRef<ApiTelemetryClient | null>(null);
  if (telemetryClientRef.current === null) {
    const apiBaseUrl = resolveConfiguredApiBaseUrl();
    if (apiBaseUrl) {
      telemetryClientRef.current = createApiTelemetryClient(apiBaseUrl);
    }
  }

  useEffect(() => {
    telemetryClientRef.current?.setConsent(settings.telemetryConsent);
  }, [settings.telemetryConsent]);

  const handleSaveProfile = useCallback(
    (nextProfile: ProtagonistProfile) => {
      setProfile(nextProfile);
      saveStoredProtagonistProfile(nextProfile);
      if (authUserRef.current && authApiRef.current) {
        void authApiRef.current.updateProfile({
          protagonistName: nextProfile.name,
        });
      }
      const client = telemetryClientRef.current;
      if (client && settings.telemetryConsent) {
        // Strictly non-PII payload: never include protagonist name
        client.track({
          eventType: 'character_created',
          locale,
          payload: {
            hairstyle: nextProfile.appearance.hairstyle,
            outfit: nextProfile.appearance.outfit,
            materialFinish: nextProfile.appearance.materialFinish,
          },
        });
        void client.flush();
      }
    },
    [locale, settings.telemetryConsent]
  );

  const handleLoadDemoSlot = useCallback(
    (slot: DemoSaveSlot) => {
      const extracted = extractProfileFromSaveSlot(slot);
      if (!extracted || !slot.payload) {
        return;
      }
      const resume = resolveWorldResumePoint(slot);
      setProfile(extracted);
      saveStoredProtagonistProfile(extracted);
      setIntroCompleted(slot.payload.introCompleted);
      saveIntroCompleted(slot.payload.introCompleted);
      setActiveSlotNumber(slot.slotNumber);
      hydrateNarrative(
        slot.payload.storyFlags ?? {},
        slot.payload.trackedQuestId ?? null
      );
      const loadedWorkshop = slot.payload.workshopState
        ? sanitizeWorkshopState(slot.payload.workshopState)
        : createInitialWorkshopState();
      const loadedNimbo = slot.payload.nimboState
        ? sanitizeCompanionState(slot.payload.nimboState, 'nimbo')
        : createInitialCompanionState('nimbo');
      setWorkshopState(loadedWorkshop);
      setTeamRoster(
        sanitizeTeamRoster(slot.payload.teamRoster, loadedNimbo, loadedWorkshop)
      );
      setActiveWorldTarget({
        zoneId: resume.zoneId,
        spawnPointId: resume.safePointId,
      });
    },
    [hydrateNarrative]
  );

  const handleSaveSafePoint = useCallback(
    async (
      zoneId: WorldZoneId,
      safePointId: string,
      nextStoryFlags?: StoryFlagMap,
      nextTrackedQuestId?: string | null,
      nextNimboState?: CompanionProgressState,
      nextWorkshopState?: WorkshopState,
      nextTeamRoster?: TeamRosterState
    ): Promise<{ readonly slotNumber: SaveSlotNumber; readonly revision: number }> => {
      const targetSlot: SaveSlotNumber = activeSlotNumber ?? 1;
      const flagsToSave = nextStoryFlags ?? storyFlags;
      const trackedToSave =
        nextTrackedQuestId !== undefined ? nextTrackedQuestId : trackedQuestId;
      const rosterToSave = nextTeamRoster ?? teamRoster;
      const companionToSave =
        nextNimboState ?? getCompanionFromRoster(rosterToSave, 'nimbo');
      const workshopToSave = nextWorkshopState ?? workshopState;
      const loaded = await demoSaveRepository.loadAll();
      const updatedSlots = saveProfileToDemoSlot(
        loaded.slots,
        targetSlot,
        profile,
        introCompleted,
        new Date().toISOString(),
        Boolean(saveApiRef.current && authUserRef.current),
        {
          zoneId,
          safePointId,
          storyFlags: flagsToSave,
          trackedQuestId: trackedToSave,
          nimboState: companionToSave,
          teamRoster: rosterToSave,
          workshopState: workshopToSave,
        }
      );
      await demoSaveRepository.saveAll(updatedSlots);
      let savedSlot = updatedSlots.find((s) => s.slotNumber === targetSlot);

      // Push directly to PostgreSQL server when signed in
      if (saveApiRef.current && authUserRef.current && savedSlot) {
        const serverPayload = toServerSavePayload(savedSlot);
        if (serverPayload) {
          const idempotencyKey = `sp-slot${targetSlot}-rev${savedSlot.revision}-${Date.now()}`;
          const res = savedSlot.remoteId
            ? await saveApiRef.current.update(savedSlot.remoteId, {
                expectedRevision: savedSlot.syncedRevision ?? 0,
                schemaVersion: SAVE_SCHEMA_VERSION,
                contentVersion: SAVE_CONTENT_VERSION,
                payload: serverPayload,
                idempotencyKey,
              })
            : await saveApiRef.current.create({
                slotNumber: targetSlot,
                schemaVersion: SAVE_SCHEMA_VERSION,
                contentVersion: SAVE_CONTENT_VERSION,
                payload: serverPayload,
                idempotencyKey,
              });
          if (res.ok && res.data) {
            const synced = applyServerSaveToSlot(res.data);
            const syncedList = updatedSlots.map((s) =>
              s.slotNumber === targetSlot ? synced : s
            );
            await demoSaveRepository.saveAll(syncedList);
            savedSlot = synced;
          }
        }
      }

      setActiveSlotNumber(targetSlot);
      setActiveWorldTarget({ zoneId, spawnPointId: safePointId });
      return {
        slotNumber: targetSlot,
        revision: savedSlot?.revision ?? 1,
      };
    },
    [
      activeSlotNumber,
      introCompleted,
      profile,
      storyFlags,
      teamRoster,
      trackedQuestId,
      workshopState,
    ]
  );

  const commitNavigationWithTransition = useCallback(
    (computeNext: (prev: NavigationState) => NavigationState) => {
      const currentNav = navRef.current;
      const nextNav = computeNext(currentNav);
      if (nextNav.current === currentNav.current) {
        navRef.current = nextNav;
        setNav(nextNav);
        return;
      }

      const plan = resolveScreenTransition(
        currentNav.current,
        nextNav.current,
        settings.reducedMotion
      );

      clearVeilTimers();

      if (plan.kind !== 'world-veil') {
        setWorldVeil((prev) =>
          prev.phase === 'idle' ? prev : { ...prev, phase: 'idle' }
        );
        navRef.current = nextNav;
        setNav(nextNav);
        return;
      }

      // Start harmonic audio crossfade together with the cinematic veil
      menuAudioRef.current?.setSceneState(nextNav.current, settings.dioramaPalette);

      setWorldVeil({
        phase: 'covering',
        direction: plan.direction,
        coverMs: plan.coverMs,
        revealMs: plan.revealMs,
        coverEasing: plan.coverEasing,
        revealEasing: plan.revealEasing,
      });

      coverTimerRef.current = window.setTimeout(() => {
        coverTimerRef.current = null;
        navRef.current = nextNav;
        setNav(nextNav);

        revealRafRef.current = window.requestAnimationFrame(() => {
          revealRafRef.current = window.requestAnimationFrame(() => {
            revealRafRef.current = null;
            setWorldVeil((prev) => ({ ...prev, phase: 'revealing' }));
            revealTimerRef.current = window.setTimeout(() => {
              revealTimerRef.current = null;
              setWorldVeil((prev) => ({ ...prev, phase: 'idle' }));
            }, plan.revealMs);
          });
        });
      }, plan.coverMs);
    },
    [clearVeilTimers, settings.dioramaPalette, settings.reducedMotion]
  );

  const handleNavigate = useCallback(
    (target: ScreenId) => {
      menuAudioRef.current?.playUiSound(
        target === 'menu' || target === 'character-creator' ? 'confirm' : 'navigate'
      );
      commitNavigationWithTransition((prev) => navigateToScreen(prev, target));
    },
    [commitNavigationWithTransition]
  );

  const handleBack = useCallback(() => {
    menuAudioRef.current?.playUiSound('back');
    commitNavigationWithTransition((prev) => navigateBack(prev));
  }, [commitNavigationWithTransition]);

  const handleGoHome = useCallback(() => {
    menuAudioRef.current?.playUiSound('back');
    commitNavigationWithTransition((prev) => navigateToHome(prev));
  }, [commitNavigationWithTransition]);

  const handleFinishIntro = useCallback(() => {
    setIntroCompleted(true);
    saveIntroCompleted(true);
    if (authUserRef.current && authApiRef.current) {
      void authApiRef.current.updateProfile({ introCompleted: true });
    }
    const client = telemetryClientRef.current;
    if (client && settings.telemetryConsent) {
      client.track({
        eventType: 'intro_completed',
        locale,
        payload: { completed: true },
      });
      void client.flush();
    }
    commitNavigationWithTransition((prev) => navigateToScreen(prev, 'character-creator'));
  }, [commitNavigationWithTransition, locale, settings.telemetryConsent]);

  // Sync document language, accessibility attributes, and lazy CJK/Devanagari fonts
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = `${t('brand.title')} — ${t('brand.subtitle')}`;
    prototypeAssetLoader.ensureLocaleFonts(locale);
  }, [locale, t]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.reducedMotion = settings.reducedMotion ? 'true' : 'false';
    root.dataset.highContrast = settings.highContrast ? 'true' : 'false';
    root.dataset.textScale = settings.textScale;
    root.dataset.uiTheme = settings.uiTheme;
    root.dataset.palette = settings.dioramaPalette;
    root.classList.toggle('dark', settings.uiTheme === 'dark');
  }, [settings]);

  const currentScreen = nav.current;

  // Mirror screen state onto document.body.dataset.state for predictable testing & keyboard hygiene
  useEffect(() => {
    document.body.dataset.state = currentScreen;
  }, [currentScreen]);

  // Global Escape key navigates back cleanly from any sub-screen
  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && currentScreen !== 'splash') {
        event.preventDefault();
        commitNavigationWithTransition((prev) => navigateBack(prev));
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [commitNavigationWithTransition, currentScreen]);

  const handleStartPlay = useCallback(() => {
    setActiveSlotNumber(null);
    resetNarrative();
    setActiveWorldTarget({
      zoneId: 'aldea_brisa_casa',
      spawnPointId: 'mito_desk',
    });
    handleNavigate(introCompleted ? 'character-creator' : 'intro');
  }, [handleNavigate, introCompleted, resetNarrative]);

  const handleOpenSplashDemo3d = useCallback(() => {
    setActiveWorldTarget({
      zoneId: 'aldea_brisa_plaza',
    });
    handleNavigate('tech-demo-3d');
  }, [handleNavigate]);

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden">
      {nav.current !== 'admin-mock' && nav.current !== 'tech-demo-3d' ? (
        <ProceduralArchipelagoCanvas
          palette={settings.dioramaPalette}
          uiTheme={settings.uiTheme}
          reducedMotion={settings.reducedMotion}
          ambientParticlesEnabled={settings.ambientParticlesEnabled}
          layoutMode={
            nav.current === 'splash'
              ? 'splash'
              : nav.current === 'menu'
                ? 'menu'
                : nav.current === 'character-creator'
                  ? 'creator'
                  : 'subscreen'
          }
          ariaLabel={t('diorama.ariaLabel')}
        />
      ) : null}

      {nav.current !== 'admin-mock' && nav.current !== 'tech-demo-3d' ? (
        <div key={nav.current} className="screen-transition-stage relative z-10">
          {nav.current === 'splash' ? (
            <SplashScreen
              audioMuted={settings.audioMuted}
              onToggleAudioMuted={handleToggleAudioMuted}
              onEnterMenu={() => handleNavigate('menu')}
              onOpenSettings={() => handleNavigate('settings')}
              onOpenAdmin={() => handleNavigate('admin-mock')}
              onOpenTechDemo={handleOpenSplashDemo3d}
              onOpenAccount={() => handleNavigate('account-mock')}
              t={t}
            />
          ) : null}

          {nav.current === 'menu' ? (
            <MainMenuScreen
              protagonistName={profile.name}
              audioMuted={settings.audioMuted}
              onToggleAudioMuted={handleToggleAudioMuted}
              onStartPlay={handleStartPlay}
              onGoHome={handleGoHome}
              onNavigate={handleNavigate}
              t={t}
            />
          ) : null}

          <Suspense fallback={<ScreenChunkFallback />}>
            {nav.current === 'new-adventure' ? (
              <NewAdventureScreen
                profile={profile}
                introCompleted={introCompleted}
                onStartIntro={() => handleNavigate('intro')}
                onOpenCreator={() => handleNavigate('character-creator')}
                onOpenDemoSaves={() => handleNavigate('continue')}
                onEnterWorld={() => {
                  setActiveSlotNumber(null);
                  resetNarrative();
                  setActiveWorldTarget({
                    zoneId: 'aldea_brisa_casa',
                    spawnPointId: 'mito_desk',
                  });
                  handleNavigate('tech-demo-3d');
                }}
                onBack={handleBack}
                onGoHome={handleGoHome}
                t={t}
              />
            ) : null}

            {nav.current === 'intro' ? (
              <IntroScreen
                reducedMotion={settings.reducedMotion}
                onComplete={handleFinishIntro}
                onSkip={handleFinishIntro}
                onBack={handleBack}
                onGoHome={handleGoHome}
                t={t}
              />
            ) : null}

            {nav.current === 'character-creator' ? (
              <CharacterCreatorScreen
                profile={profile}
                reducedMotion={settings.reducedMotion}
                onSaveProfile={handleSaveProfile}
                onEnterWorld={() => {
                  setActiveWorldTarget({
                    zoneId: 'aldea_brisa_casa',
                    spawnPointId: 'mito_desk',
                  });
                  handleNavigate('tech-demo-3d');
                }}
                onReplayIntro={() => handleNavigate('intro')}
                onBack={handleBack}
                onGoHome={handleGoHome}
                t={t}
              />
            ) : null}

            {nav.current === 'continue' ? (
              <ContinueScreen
                profile={profile}
                introCompleted={introCompleted}
                activeSlotNumber={activeSlotNumber}
                onLoadSlot={handleLoadDemoSlot}
                onOpenNewAdventure={() => handleNavigate('new-adventure')}
                onEnterWorld={() => handleNavigate('tech-demo-3d')}
                onBack={handleBack}
                onGoHome={handleGoHome}
                t={t}
              />
            ) : null}

            {nav.current === 'settings' ? (
              <SettingsScreen
                locale={locale}
                settings={settings}
                onChangeLocale={handleChangeLocale}
                onUpdateSettings={handleUpdateSettings}
                onResetSettings={handleResetSettings}
                onBack={handleBack}
                onGoHome={handleGoHome}
                t={t}
              />
            ) : null}

            {nav.current === 'credits' ? (
              <CreditsScreen onBack={handleBack} onGoHome={handleGoHome} t={t} />
            ) : null}

            {nav.current === 'account-mock' ? (
              <AccountMockScreen
                locale={locale}
                initialRecoveryToken={initialUrlAuthTokens.resetToken}
                initialVerifyEmailToken={initialUrlAuthTokens.verifyEmailToken}
                onSessionChanged={(nextUser) => void hydrateAuthenticatedUser(nextUser)}
                onOpenCreator={() => handleNavigate('character-creator')}
                onStartAdventure={handleStartPlay}
                onOpenContinue={() => handleNavigate('continue')}
                onOpenAdmin={() => handleNavigate('admin-mock')}
                onBack={handleBack}
                onGoHome={handleGoHome}
                t={t}
              />
            ) : null}
          </Suspense>
        </div>
      ) : null}

      {nav.current === 'admin-mock' ? (
        <Suspense fallback={<ScreenChunkFallback />}>
          <AdminMockScreen
            locale={locale}
            atmosphere={{
              timeCycleMode: settings.timeCycleMode,
              fixedTimeHour: settings.fixedTimeHour,
              weatherMode: settings.weatherMode,
              ambientParticlesEnabled: settings.ambientParticlesEnabled,
            }}
            reducedMotion={settings.reducedMotion}
            onUpdateAtmosphere={handleUpdateSettings}
            onBack={handleBack}
            onGoHome={handleGoHome}
            onOpenAccount={() => handleNavigate('account-mock')}
            onWalkTestZone={(zoneId) => {
              setActiveWorldTarget({ zoneId });
              handleNavigate('tech-demo-3d');
            }}
            t={t}
          />
        </Suspense>
      ) : null}

      {nav.current === 'tech-demo-3d' ? (
        <div className="world-transition-stage relative z-10">
          <Suspense fallback={<ScreenChunkFallback />}>
            <BabylonTechTestScreen
              locale={locale}
              profile={profile}
              initialZoneId={activeWorldTarget.zoneId}
              initialSpawnPointId={activeWorldTarget.spawnPointId}
              activeSlotNumber={activeSlotNumber}
              teamRoster={teamRoster}
              onUpdateTeamRoster={setTeamRoster}
              workshopState={workshopState}
              onUpdateWorkshopState={setWorkshopState}
              palette={settings.dioramaPalette}
              reducedMotion={settings.reducedMotion}
              masterVolume={settings.masterVolume}
              musicVolume={settings.musicVolume}
              sfxVolume={settings.sfxVolume}
              audioMuted={settings.audioMuted}
              timeCycleMode={settings.timeCycleMode}
              fixedTimeHour={settings.fixedTimeHour}
              weatherMode={settings.weatherMode}
              ambientParticlesEnabled={settings.ambientParticlesEnabled}
              developerMode={settings.developerMode}
              onToggleDeveloperMode={() =>
                handleUpdateSettings({ developerMode: !settings.developerMode })
              }
              onUpdateAtmosphere={handleUpdateSettings}
              onToggleAudioMuted={() =>
                handleUpdateSettings({ audioMuted: !settings.audioMuted })
              }
              onChangePalette={(dioramaPalette) =>
                handleUpdateSettings({ dioramaPalette })
              }
              onSaveSafePoint={handleSaveSafePoint}
              onBack={handleBack}
              onGoHome={handleGoHome}
              t={t}
            />
          </Suspense>
        </div>
      ) : null}

      {/* Cinematic atmospheric veil for Menu <-> 3D World transitions (~450 ms) */}
      <div
        aria-hidden="true"
        data-testid="world-transition-veil"
        data-phase={worldVeil.phase}
        className={`world-transition-veil ${
          worldVeil.phase === 'covering' ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        style={{
          background: getAtmosphericVeilGradient(
            settings.dioramaPalette,
            worldVeil.direction
          ),
          opacity: worldVeil.phase === 'covering' ? 1 : 0,
          transform: worldVeil.phase === 'covering' ? 'scale(1)' : 'scale(1.018)',
          transition:
            settings.reducedMotion || worldVeil.phase === 'idle'
              ? 'none'
              : worldVeil.phase === 'covering'
                ? `opacity ${worldVeil.coverMs}ms ${worldVeil.coverEasing}, transform ${worldVeil.coverMs}ms ${worldVeil.coverEasing}`
                : `opacity ${worldVeil.revealMs}ms ${worldVeil.revealEasing}, transform ${worldVeil.revealMs}ms ${worldVeil.revealEasing}`,
        }}
      />
    </div>
  );
}
