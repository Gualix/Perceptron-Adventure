import { useCallback, useEffect, useRef, useState } from 'react';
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
  navigateToScreen,
  type NavigationState,
  type ScreenId,
} from './core/navigation';
import { createDefaultSettings, type AppSettings } from './core/settings';
import type { ProtagonistProfile } from './core/avatar';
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
  extractProfileFromSaveSlot,
  resolveWorldResumePoint,
  saveProfileToDemoSlot,
  type DemoSaveSlot,
  type SaveSlotNumber,
} from './core/saves';
import type { WorldZoneId } from './core/worldManifest';
import {
  createApiTelemetryClient,
  type ApiTelemetryClient,
} from './adapters/analyticsService';
import { resolveConfiguredApiBaseUrl } from './adapters/authService';
import { prototypeAssetLoader } from './adapters/assetLoader';
import { demoSaveRepository } from './adapters/saveRepository';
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
import { ProceduralArchipelagoCanvas } from './components/diorama/ProceduralArchipelagoCanvas';
import { SplashScreen } from './screens/SplashScreen';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { NewAdventureScreen } from './screens/NewAdventureScreen';
import { IntroScreen } from './screens/IntroScreen';
import { CharacterCreatorScreen } from './screens/CharacterCreatorScreen';
import { ContinueScreen } from './screens/ContinueScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { CreditsScreen } from './screens/CreditsScreen';
import { loadAllPublishedWorldMaps } from './adapters/worldMapRepository';
import { AccountMockScreen } from './screens/AccountMockScreen';
import { AdminMockScreen } from './screens/AdminMockScreen';
import { BabylonTechTestScreen } from './screens/BabylonTechTestScreen';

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
  const [nav, setNav] = useState<NavigationState>(() =>
    createInitialNavigation(typeof window !== 'undefined' ? window.location.search : '')
  );

  const t = useCallback(
    (key: string, params?: Readonly<Record<string, string | number>>) =>
      translateKey(LOCALE_CATALOGS, locale, key, params),
    [locale]
  );

  const handleChangeLocale = useCallback((nextLocale: LocaleCode) => {
    setLocale(nextLocale);
    saveStoredLocale(nextLocale);
  }, []);

  useEffect(() => {
    void loadAllPublishedWorldMaps();
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const updated: AppSettings = { ...prev, ...patch };
      saveStoredSettings(updated);
      return updated;
    });
  }, []);

  const handleResetSettings = useCallback(() => {
    const reset = createDefaultSettings(detectSystemReducedMotion());
    setSettings(reset);
    saveStoredSettings(reset);
  }, []);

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
        false,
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
      const savedSlot = updatedSlots.find((s) => s.slotNumber === targetSlot);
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

  const handleNavigate = useCallback((target: ScreenId) => {
    setNav((prev) => navigateToScreen(prev, target));
  }, []);

  const handleBack = useCallback(() => {
    setNav((prev) => navigateBack(prev));
  }, []);

  const handleFinishIntro = useCallback(() => {
    setIntroCompleted(true);
    saveIntroCompleted(true);
    const client = telemetryClientRef.current;
    if (client && settings.telemetryConsent) {
      client.track({
        eventType: 'intro_completed',
        locale,
        payload: { completed: true },
      });
      void client.flush();
    }
    setNav((prev) => navigateToScreen(prev, 'character-creator'));
  }, [locale, settings.telemetryConsent]);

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
        setNav((prev) => navigateBack(prev));
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [currentScreen]);

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden">
      {nav.current !== 'admin-mock' && nav.current !== 'tech-demo-3d' ? (
        <ProceduralArchipelagoCanvas
          palette={settings.dioramaPalette}
          uiTheme={settings.uiTheme}
          reducedMotion={settings.reducedMotion}
          ariaLabel={t('diorama.ariaLabel')}
        />
      ) : null}

      {nav.current === 'splash' ? (
        <SplashScreen onEnterMenu={() => handleNavigate('menu')} t={t} />
      ) : null}

      {nav.current === 'menu' ? (
        <MainMenuScreen
          protagonistName={profile.name}
          onNavigate={handleNavigate}
          t={t}
        />
      ) : null}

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
          t={t}
        />
      ) : null}

      {nav.current === 'intro' ? (
        <IntroScreen
          reducedMotion={settings.reducedMotion}
          onComplete={handleFinishIntro}
          onSkip={handleFinishIntro}
          onBack={handleBack}
          t={t}
        />
      ) : null}

      {nav.current === 'character-creator' ? (
        <CharacterCreatorScreen
          profile={profile}
          reducedMotion={settings.reducedMotion}
          onSaveProfile={handleSaveProfile}
          onEnterWorld={() => handleNavigate('tech-demo-3d')}
          onReplayIntro={() => handleNavigate('intro')}
          onBack={handleBack}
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
          t={t}
        />
      ) : null}

      {nav.current === 'credits' ? <CreditsScreen onBack={handleBack} t={t} /> : null}

      {nav.current === 'account-mock' ? (
        <AccountMockScreen locale={locale} onBack={handleBack} t={t} />
      ) : null}

      {nav.current === 'admin-mock' ? (
        <AdminMockScreen
          locale={locale}
          onBack={handleBack}
          onOpenAccount={() => handleNavigate('account-mock')}
          onWalkTestZone={(zoneId) => {
            setActiveWorldTarget({ zoneId });
            handleNavigate('tech-demo-3d');
          }}
          t={t}
        />
      ) : null}

      {nav.current === 'tech-demo-3d' ? (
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
          onToggleAudioMuted={() =>
            handleUpdateSettings({ audioMuted: !settings.audioMuted })
          }
          onChangePalette={(dioramaPalette) => handleUpdateSettings({ dioramaPalette })}
          onSaveSafePoint={handleSaveSafePoint}
          onBack={handleBack}
          t={t}
        />
      ) : null}
    </div>
  );
}
