import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCALE_CATALOGS } from '../content/locales';
import { ALDEA_BRISA_NARRATIVE_CATALOG } from '../content/narrativeCatalog';
import { SUPPORTED_LOCALES, translateKey } from './i18n';
import {
  advanceDialogueSession,
  computeNpcIndicatorState,
  createInitialNarrativeState,
  dispatchNarrativeEvent,
  evaluateQuests,
  findNpcDef,
  reduceNarrativeState,
  resolveTrackedQuest,
  selectNarrativeSnapshot,
  selectNpcDialogueTree,
  startDialogueSession,
  validateNarrativeCatalog,
  type NarrativeCatalog,
  type StoryFlagMap,
} from './narrativeEngine';

test('E17 ALDEA_BRISA_NARRATIVE_CATALOG passes structural validation and has 100% 5-locale translation coverage', () => {
  const validation = validateNarrativeCatalog(ALDEA_BRISA_NARRATIVE_CATALOG);
  assert.equal(
    validation.ok,
    true,
    `Expected valid narrative catalog, got: ${validation.errors.join('; ')}`
  );

  const referencedKeys = new Set<string>();
  for (const npc of ALDEA_BRISA_NARRATIVE_CATALOG.npcs) {
    referencedKeys.add(npc.nameKey);
    referencedKeys.add(npc.roleKey);
    referencedKeys.add(npc.triggerLabelKey);
    referencedKeys.add(npc.triggerActionKey);
  }
  for (const tree of ALDEA_BRISA_NARRATIVE_CATALOG.dialogues) {
    for (const node of Object.values(tree.nodes)) {
      referencedKeys.add(node.speakerKey);
      referencedKeys.add(node.roleKey);
      referencedKeys.add(node.textKey);
      for (const choice of node.choices ?? []) {
        referencedKeys.add(choice.labelKey);
      }
    }
  }
  for (const quest of ALDEA_BRISA_NARRATIVE_CATALOG.quests) {
    referencedKeys.add(quest.titleKey);
    referencedKeys.add(quest.summaryKey);
    referencedKeys.add(quest.rewardKey);
    for (const obj of quest.objectives) {
      referencedKeys.add(obj.labelKey);
      referencedKeys.add(obj.hintKey);
    }
  }

  for (const localeDesc of SUPPORTED_LOCALES) {
    for (const key of referencedKeys) {
      const value = translateKey(LOCALE_CATALOGS, localeDesc.code, key, {
        playerName: 'Mito',
      });
      assert.notEqual(
        value,
        key,
        `Missing translation for narrative key "${key}" in locale "${localeDesc.code}"`
      );
      assert.ok(
        value.trim().length > 0,
        `Empty translation for narrative key "${key}" in locale "${localeDesc.code}"`
      );
    }
  }
});

test('E17 full Aldea Brisa main quest + side quest playthrough is deterministic and idempotent', () => {
  let flags: StoryFlagMap = {};

  // Initial state: main quest active, side quest locked
  const initialQuests = evaluateQuests(ALDEA_BRISA_NARRATIVE_CATALOG, flags);
  const main0 = initialQuests.find((q) => q.def.id === 'quest_aldea_signal');
  const side0 = initialQuests.find((q) => q.def.id === 'quest_wind_survey');
  assert.equal(main0?.status, 'active');
  assert.equal(main0?.completedCount, 0);
  assert.equal(side0?.status, 'locked');
  assert.equal(resolveTrackedQuest(initialQuests, null)?.def.id, 'quest_aldea_signal');

  // Before inspecting desk, Alma uses dlg_alma_before_desk
  assert.equal(
    selectNpcDialogueTree(ALDEA_BRISA_NARRATIVE_CATALOG, 'npc_alma', flags)?.id,
    'dlg_alma_before_desk'
  );
  assert.equal(
    computeNpcIndicatorState(ALDEA_BRISA_NARRATIVE_CATALOG, 'npc_alma', flags),
    'dialogue'
  );

  // Step 1: Inspect Dario's desk -> completes obj_inspect_desk and highlights Alma
  const afterDesk = dispatchNarrativeEvent(ALDEA_BRISA_NARRATIVE_CATALOG, flags, {
    kind: 'inspect',
    triggerId: 'inspect_dario_desk',
  });
  assert.equal(afterDesk.changed, true);
  assert.deepEqual(afterDesk.newlyCompletedObjectiveIds, ['obj_inspect_desk']);
  flags = afterDesk.flags;

  // Idempotency check: re-inspecting Dario's desk does not re-emit or mutate state
  const repeatDesk = dispatchNarrativeEvent(ALDEA_BRISA_NARRATIVE_CATALOG, flags, {
    kind: 'inspect',
    triggerId: 'inspect_dario_desk',
  });
  assert.equal(repeatDesk.changed, false);
  assert.deepEqual(repeatDesk.newlyCompletedObjectiveIds, []);

  // Now Alma has quest_objective indicator and switches to dlg_alma_after_desk
  assert.equal(
    computeNpcIndicatorState(ALDEA_BRISA_NARRATIVE_CATALOG, 'npc_alma', flags),
    'quest_objective'
  );
  const almaSession = startDialogueSession(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    'npc_alma',
    flags
  );
  assert.ok(almaSession?.session);
  assert.equal(almaSession.session.treeId, 'dlg_alma_after_desk');
  assert.equal(almaSession.visibleChoices.length, 2);

  // Branch through choice 'ask_signal' -> 'explain_network' -> 'send_to_elara' -> close
  const almaStep1 = advanceDialogueSession(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    almaSession.session,
    almaSession.flags,
    'ask_signal'
  );
  assert.ok(almaStep1.session);
  assert.equal(almaStep1.node?.id, 'explain_network');
  assert.equal(almaStep1.flags.flag_talked_alma_casa, true);
  assert.equal(almaStep1.flags.flag_obj_talked_alma, true);
  flags = almaStep1.flags;

  const almaStep2 = advanceDialogueSession(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    almaStep1.session,
    flags
  );
  assert.ok(almaStep2.session);
  assert.equal(almaStep2.node?.id, 'send_to_elara');
  const almaEnd = advanceDialogueSession(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    almaStep2.session,
    almaStep2.flags
  );
  assert.equal(almaEnd.session, null);
  flags = almaEnd.flags;

  // Elara now shows quest_objective indicator
  assert.equal(
    computeNpcIndicatorState(ALDEA_BRISA_NARRATIVE_CATALOG, 'npc_elara', flags),
    'quest_objective'
  );

  // Step 3: Talk to Elara in Plaza and accept side quest 'quest_wind_survey'
  const elaraStart = startDialogueSession(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    'npc_elara',
    flags
  );
  assert.ok(elaraStart?.session);
  assert.equal(elaraStart.session.treeId, 'dlg_elara_intro');
  assert.equal(elaraStart.flags.flag_talked_elara_plaza, true);
  assert.equal(elaraStart.flags.flag_obj_talked_elara, true);
  flags = elaraStart.flags;

  const elaraBrief = advanceDialogueSession(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    elaraStart.session,
    flags
  );
  assert.ok(elaraBrief.session);
  assert.equal(elaraBrief.node?.id, 'trail_brief');
  assert.equal(elaraBrief.visibleChoices.length, 2);

  const acceptSurvey = advanceDialogueSession(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    elaraBrief.session,
    elaraBrief.flags,
    'accept_survey'
  );
  assert.equal(acceptSurvey.node?.id, 'survey_accepted');
  assert.deepEqual(acceptSurvey.newlyStartedQuestIds, ['quest_wind_survey']);
  flags = acceptSurvey.flags;

  // Side quest parallel objectives: inspect islet first, then plaza beacon
  const afterIslet = dispatchNarrativeEvent(ALDEA_BRISA_NARRATIVE_CATALOG, flags, {
    kind: 'inspect',
    triggerId: 'inspect_islet_lookout',
  });
  assert.deepEqual(afterIslet.newlyCompletedObjectiveIds, ['obj_survey_islet']);
  flags = afterIslet.flags;

  const afterBeacon = dispatchNarrativeEvent(ALDEA_BRISA_NARRATIVE_CATALOG, flags, {
    kind: 'inspect',
    triggerId: 'inspect_plaza_beacon',
  });
  assert.deepEqual(afterBeacon.newlyCompletedObjectiveIds, ['obj_survey_beacon']);
  flags = afterBeacon.flags;

  // Elara now switches to turn-in tree and quest_objective indicator
  assert.equal(
    selectNpcDialogueTree(ALDEA_BRISA_NARRATIVE_CATALOG, 'npc_elara', flags)?.id,
    'dlg_elara_survey_turnin'
  );
  const elaraTurnIn = startDialogueSession(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    'npc_elara',
    flags
  );
  assert.ok(elaraTurnIn?.session);
  assert.deepEqual(elaraTurnIn.newlyCompletedQuestIds, ['quest_wind_survey']);
  flags = elaraTurnIn.flags;

  // Step 4: Inspect Sendero Relay Arch -> completes E17 main quest and unlocks E19 Nimbo Awakening
  const afterRelay = dispatchNarrativeEvent(ALDEA_BRISA_NARRATIVE_CATALOG, flags, {
    kind: 'inspect',
    triggerId: 'inspect_relay_arch',
  });
  assert.deepEqual(afterRelay.newlyCompletedQuestIds, ['quest_aldea_signal']);
  flags = afterRelay.flags;

  const afterE17Quests = evaluateQuests(ALDEA_BRISA_NARRATIVE_CATALOG, flags);
  assert.equal(
    afterE17Quests.find((q) => q.def.id === 'quest_aldea_signal')?.status,
    'completed'
  );
  assert.equal(
    afterE17Quests.find((q) => q.def.id === 'quest_wind_survey')?.status,
    'completed'
  );
  assert.equal(
    afterE17Quests.find((q) => q.def.id === 'quest_nimbo_awakening')?.status,
    'active'
  );

  // Step 5 (E19): Bind Nimbo -> Purify First Eco -> Calibrate Lluvia de datos
  const afterBind = dispatchNarrativeEvent(ALDEA_BRISA_NARRATIVE_CATALOG, flags, {
    kind: 'dialogue_flag',
    flag: 'flag_nimbo_joined',
  });
  const afterEco = dispatchNarrativeEvent(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    afterBind.flags,
    {
      kind: 'dialogue_flag',
      flag: 'flag_first_eco_cleared',
    }
  );
  const afterLluvia = dispatchNarrativeEvent(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    afterEco.flags,
    {
      kind: 'dialogue_flag',
      flag: 'flag_lluvia_datos_done',
    }
  );
  assert.deepEqual(afterLluvia.newlyCompletedQuestIds, ['quest_nimbo_awakening']);
  flags = afterLluvia.flags;

  // Step 6 (E22): Visit Bosque de Datos -> Bind Pixel -> Purify Eco de Espejismo -> Calibrate Patrón perdido
  const afterVisitBosque = dispatchNarrativeEvent(ALDEA_BRISA_NARRATIVE_CATALOG, flags, {
    kind: 'visit_zone',
    zoneId: 'bosque_datos',
  });
  const afterPixelJoin = dispatchNarrativeEvent(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    afterVisitBosque.flags,
    { kind: 'dialogue_flag', flag: 'flag_pixel_joined' }
  );
  const afterEspejismo = dispatchNarrativeEvent(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    afterPixelJoin.flags,
    { kind: 'dialogue_flag', flag: 'flag_bosque_datos_eco_cleared' }
  );
  const afterPatron = dispatchNarrativeEvent(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    afterEspejismo.flags,
    { kind: 'dialogue_flag', flag: 'flag_patron_perdido_done' }
  );
  assert.deepEqual(afterPatron.newlyCompletedQuestIds, ['quest_pixel_bosque_datos']);
  flags = afterPatron.flags;

  const finalQuests = evaluateQuests(ALDEA_BRISA_NARRATIVE_CATALOG, flags);
  assert.equal(
    finalQuests.every((q) => q.status === 'completed'),
    true
  );
  assert.equal(
    selectNpcDialogueTree(ALDEA_BRISA_NARRATIVE_CATALOG, 'npc_alma', flags)?.id,
    'dlg_alma_completed_main'
  );
});

test('E17 Gate: adding a brand-new quest purely via declarative data updates objectives, flags, journal, and NPC indicators with zero engine/UI edits', () => {
  const extendedCatalog: NarrativeCatalog = {
    ...ALDEA_BRISA_NARRATIVE_CATALOG,
    quests: [
      ...ALDEA_BRISA_NARRATIVE_CATALOG.quests,
      {
        id: 'quest_custom_data_only',
        kind: 'side',
        titleKey: 'narrative.quests.windSurvey.title',
        summaryKey: 'narrative.quests.windSurvey.summary',
        rewardKey: 'narrative.quests.windSurvey.reward',
        giverNpcId: 'npc_alma',
        unlockWhen: [{ flag: 'flag_inspected_dario_desk', equals: true }],
        completionFlag: 'flag_custom_data_quest_done',
        objectives: [
          {
            id: 'obj_custom_visit_sendero',
            labelKey: 'narrative.quests.aldeaSignal.objectives.inspectRelay.label',
            hintKey: 'narrative.quests.aldeaSignal.objectives.inspectRelay.hint',
            zoneId: 'sendero_cristales',
            event: { kind: 'visit_zone', zoneId: 'sendero_cristales' },
            completionFlag: 'flag_custom_visited_sendero',
          },
          {
            id: 'obj_custom_report_alma',
            labelKey: 'narrative.quests.aldeaSignal.objectives.talkAlma.label',
            hintKey: 'narrative.quests.aldeaSignal.objectives.talkAlma.hint',
            zoneId: 'aldea_brisa_casa',
            targetNpcId: 'npc_alma',
            event: { kind: 'talk_npc', npcId: 'npc_alma' },
            completionFlag: 'flag_custom_reported_alma',
            requiresFlags: [{ flag: 'flag_custom_visited_sendero', equals: true }],
          },
        ],
      },
    ],
  };

  assert.equal(validateNarrativeCatalog(extendedCatalog).ok, true);

  let flags: StoryFlagMap = {};
  const beforeUnlock = evaluateQuests(extendedCatalog, flags);
  assert.equal(
    beforeUnlock.find((q) => q.def.id === 'quest_custom_data_only')?.status,
    'locked'
  );

  // Triggering the unlock condition activates the new data-driven quest immediately
  const unlocked = dispatchNarrativeEvent(extendedCatalog, flags, {
    kind: 'inspect',
    triggerId: 'inspect_dario_desk',
  });
  assert.ok(unlocked.newlyStartedQuestIds.includes('quest_custom_data_only'));
  flags = unlocked.flags;

  // Visiting sendero_cristales completes objective 1 and unlocks objective 2 targeting Alma
  const visited = dispatchNarrativeEvent(extendedCatalog, flags, {
    kind: 'visit_zone',
    zoneId: 'sendero_cristales',
  });
  assert.ok(visited.newlyCompletedObjectiveIds.includes('obj_custom_visit_sendero'));
  flags = visited.flags;

  assert.equal(
    computeNpcIndicatorState(extendedCatalog, 'npc_alma', flags),
    'quest_objective'
  );

  // Talking to Alma finishes the custom quest automatically
  const finished = dispatchNarrativeEvent(extendedCatalog, flags, {
    kind: 'talk_npc',
    npcId: 'npc_alma',
  });
  assert.ok(finished.newlyCompletedQuestIds.includes('quest_custom_data_only'));
  assert.equal(finished.flags.flag_custom_data_quest_done, true);
});

test('E17 centralized reducer and selectors manage Aldea Brisa quests, active objectives, dialogue, hydration, and reset', () => {
  // NPC lookup covers Alma, Elara, and missing IDs
  assert.equal(findNpcDef(ALDEA_BRISA_NARRATIVE_CATALOG, 'npc_alma')?.id, 'npc_alma');
  assert.equal(findNpcDef(ALDEA_BRISA_NARRATIVE_CATALOG, 'npc_elara')?.id, 'npc_elara');
  assert.equal(findNpcDef(ALDEA_BRISA_NARRATIVE_CATALOG, 'npc_missing'), null);

  let state = createInitialNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG);
  assert.equal(state.trackedQuestId, 'quest_aldea_signal');
  assert.equal(state.activeDialogue, null);
  assert.equal(state.notification, null);

  const snap0 = selectNarrativeSnapshot(ALDEA_BRISA_NARRATIVE_CATALOG, state);
  assert.equal(snap0.activeQuestCount, 1);
  assert.equal(snap0.completedQuestCount, 0);
  assert.equal(snap0.trackedQuest?.def.id, 'quest_aldea_signal');
  assert.equal(snap0.activeObjectives.length, 1);
  assert.equal(snap0.activeObjectives[0].objective.def.id, 'obj_inspect_desk');
  assert.equal(snap0.npcIndicators.npc_alma, 'dialogue');

  // Inspecting Dario's desk updates active objectives, highlights Alma, and emits objective notification
  state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'DISPATCH_EVENT',
    event: { kind: 'inspect', triggerId: 'inspect_dario_desk' },
  });
  assert.equal(state.notification?.kind, 'objective_completed');
  assert.equal(state.notification?.objectiveId, 'obj_inspect_desk');

  // Idempotent no-op returns exact same state reference
  const repeated = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'DISPATCH_EVENT',
    event: { kind: 'inspect', triggerId: 'inspect_dario_desk' },
  });
  assert.equal(repeated, state);

  const snapAfterDesk = selectNarrativeSnapshot(ALDEA_BRISA_NARRATIVE_CATALOG, state);
  assert.equal(snapAfterDesk.npcIndicators.npc_alma, 'quest_objective');
  assert.equal(snapAfterDesk.activeObjectives[0].objective.def.id, 'obj_talk_alma');

  // Dismiss notification cleanly
  state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'DISMISS_NOTIFICATION',
  });
  assert.equal(state.notification, null);

  // Start & complete Alma dialogue via centralized reducer
  state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'START_DIALOGUE',
    npcId: 'npc_alma',
  });
  assert.equal(state.activeDialogue?.session?.treeId, 'dlg_alma_after_desk');

  state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'ADVANCE_DIALOGUE',
    choiceId: 'ready_plaza',
  });
  assert.equal(state.flags.flag_obj_talked_alma, true);

  state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'CLOSE_DIALOGUE',
  });
  assert.equal(state.activeDialogue, null);

  // Talk to Elara and accept the side quest 'quest_wind_survey'
  state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'START_DIALOGUE',
    npcId: 'npc_elara',
  });
  state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'ADVANCE_DIALOGUE',
  });
  state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'ADVANCE_DIALOGUE',
    choiceId: 'accept_survey',
  });
  assert.equal(state.notification?.kind, 'quest_started');
  assert.equal(state.notification?.questId, 'quest_wind_survey');

  // Pin side quest -> activeObjectives orders tracked side quest objectives first
  state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'SET_TRACKED_QUEST',
    questId: 'quest_wind_survey',
  });
  const snapWithSide = selectNarrativeSnapshot(ALDEA_BRISA_NARRATIVE_CATALOG, state);
  assert.equal(snapWithSide.activeQuestCount, 2);
  assert.equal(snapWithSide.trackedQuest?.def.id, 'quest_wind_survey');
  assert.equal(snapWithSide.activeObjectives[0].questId, 'quest_wind_survey');

  // Hydrate from saved snapshot and reset back to initial Aldea Brisa state
  const hydrated = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'HYDRATE',
    flags: state.flags,
    trackedQuestId: 'quest_aldea_signal',
  });
  assert.equal(hydrated.trackedQuestId, 'quest_aldea_signal');
  assert.equal(hydrated.activeDialogue, null);

  const reset = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, hydrated, {
    type: 'RESET',
  });
  assert.deepEqual(reset.flags, {});
  assert.equal(reset.trackedQuestId, 'quest_aldea_signal');
  assert.equal(reset.activeDialogue, null);
});

test('E17 NPCInstance indicator and 3D portrait i18n keys exist across all 5 locales', () => {
  const uiKeys = [
    'narrative.ui.indicatorQuestObjective',
    'narrative.ui.indicatorQuestAvailable',
    'narrative.ui.indicatorDialogue',
    'narrative.ui.portraitLoading',
    'narrative.ui.portraitAria',
  ] as const;

  for (const localeDesc of SUPPORTED_LOCALES) {
    for (const key of uiKeys) {
      const value = translateKey(LOCALE_CATALOGS, localeDesc.code, key, { name: 'Alma' });
      assert.notEqual(
        value,
        key,
        `Missing NPCInstance key "${key}" in locale "${localeDesc.code}"`
      );
      assert.ok(value.trim().length > 0);
    }
  }
});
