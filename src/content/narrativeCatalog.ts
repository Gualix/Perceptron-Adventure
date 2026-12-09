/**
 * Versioned Declarative Narrative Catalog — Aldea Brisa Alpha Arc (Stage E17).
 *
 * All NPCs, branching dialogue trees, and quests are defined purely as data
 * referencing stable IDs and i18n keys across es / en / pt-BR / ja / hi.
 */

import type { NarrativeCatalog, NpcDef } from '../core/narrativeEngine';
import type { WorldZoneId } from '../core/worldManifest';

export const ALDEA_BRISA_NARRATIVE_CATALOG: NarrativeCatalog = {
  version: '0.17.0-e17',
  npcs: [
    {
      id: 'npc_alma',
      nameKey: 'narrative.npcs.alma.name',
      roleKey: 'narrative.npcs.alma.role',
      zoneId: 'aldea_brisa_casa',
      position: [-1.15, 0.35],
      yawRadians: 0.45,
      colliderRadius: 0.44,
      interactRadius: 1.9,
      triggerLabelKey: 'narrative.npcs.alma.triggerLabel',
      triggerActionKey: 'narrative.npcs.alma.triggerAction',
      palette: {
        skinHex: '#e2b694',
        hairHex: '#3f2e28',
        tunicHex: '#326c68',
        accentHex: '#b86246',
        trimHex: '#d4b262',
        bootHex: '#593b27',
        hairStyle: 'bun',
        outfitStyle: 'artisan_tunic',
        eyewear: 'none',
        earrings: 'studs',
        bodyScale: { height: 1.02, width: 0.96 },
        personality: 'warm_artisan',
        propKind: 'lantern_charm',
      },
    },
    {
      id: 'npc_elara',
      nameKey: 'narrative.npcs.elara.name',
      roleKey: 'narrative.npcs.elara.role',
      zoneId: 'aldea_brisa_plaza',
      position: [3.2, 2.4],
      yawRadians: -0.75,
      colliderRadius: 0.44,
      interactRadius: 2.05,
      triggerLabelKey: 'narrative.npcs.elara.triggerLabel',
      triggerActionKey: 'narrative.npcs.elara.triggerAction',
      palette: {
        skinHex: '#d9a57c',
        hairHex: '#2f3136',
        hairHighlightHex: '#a4abb3',
        tunicHex: '#23272e',
        accentHex: '#c3c7cc',
        trimHex: '#d4a64a',
        bootHex: '#353840',
        hairStyle: 'short_silver_crop',
        outfitStyle: 'cardigan_blouse',
        eyewear: 'half_rim_glasses',
        earrings: 'gold_hoops',
        bodyScale: { height: 0.97, width: 1.02 },
        personality: 'wise_scholar',
        propKind: 'archivist_tablet',
      },
    },
  ],
  dialogues: [
    // --- ALMA (Casa de Mito) ---
    {
      id: 'dlg_alma_before_desk',
      npcId: 'npc_alma',
      priority: 10,
      conditions: [{ flag: 'flag_inspected_dario_desk', equals: false }],
      startNodeId: 'greet',
      nodes: {
        greet: {
          id: 'greet',
          speakerKey: 'narrative.npcs.alma.name',
          roleKey: 'narrative.npcs.alma.role',
          textKey: 'narrative.dialogues.almaBeforeDesk.greet',
          choices: [
            {
              id: 'ask_desk',
              labelKey: 'narrative.dialogues.almaBeforeDesk.choiceDesk',
              nextNodeId: 'desk_hint',
            },
            {
              id: 'ask_dario',
              labelKey: 'narrative.dialogues.almaBeforeDesk.choiceDario',
              nextNodeId: 'dario_memory',
            },
          ],
        },
        desk_hint: {
          id: 'desk_hint',
          speakerKey: 'narrative.npcs.alma.name',
          roleKey: 'narrative.npcs.alma.role',
          textKey: 'narrative.dialogues.almaBeforeDesk.deskHint',
          nextNodeId: null,
        },
        dario_memory: {
          id: 'dario_memory',
          speakerKey: 'narrative.npcs.alma.name',
          roleKey: 'narrative.npcs.alma.role',
          textKey: 'narrative.dialogues.almaBeforeDesk.darioMemory',
          nextNodeId: 'desk_hint',
        },
      },
    },
    {
      id: 'dlg_alma_after_desk',
      npcId: 'npc_alma',
      priority: 25,
      conditions: [
        { flag: 'flag_inspected_dario_desk', equals: true },
        { flag: 'flag_talked_alma_casa', equals: false },
      ],
      startNodeId: 'notice',
      nodes: {
        notice: {
          id: 'notice',
          speakerKey: 'narrative.npcs.alma.name',
          roleKey: 'narrative.npcs.alma.role',
          textKey: 'narrative.dialogues.almaAfterDesk.notice',
          choices: [
            {
              id: 'ready_plaza',
              labelKey: 'narrative.dialogues.almaAfterDesk.choiceReady',
              nextNodeId: 'send_to_elara',
              setFlags: ['flag_talked_alma_casa'],
            },
            {
              id: 'ask_signal',
              labelKey: 'narrative.dialogues.almaAfterDesk.choiceSignal',
              nextNodeId: 'explain_network',
            },
          ],
        },
        explain_network: {
          id: 'explain_network',
          speakerKey: 'narrative.npcs.alma.name',
          roleKey: 'narrative.npcs.alma.role',
          textKey: 'narrative.dialogues.almaAfterDesk.explainNetwork',
          nextNodeId: 'send_to_elara',
          setFlags: ['flag_talked_alma_casa'],
        },
        send_to_elara: {
          id: 'send_to_elara',
          speakerKey: 'narrative.npcs.alma.name',
          roleKey: 'narrative.npcs.alma.role',
          textKey: 'narrative.dialogues.almaAfterDesk.sendToElara',
          setFlags: ['flag_talked_alma_casa'],
          nextNodeId: null,
        },
      },
    },
    {
      id: 'dlg_alma_completed_main',
      npcId: 'npc_alma',
      priority: 40,
      conditions: [{ flag: 'flag_quest_aldea_signal_done', equals: true }],
      startNodeId: 'proud',
      nodes: {
        proud: {
          id: 'proud',
          speakerKey: 'narrative.npcs.alma.name',
          roleKey: 'narrative.npcs.alma.role',
          textKey: 'narrative.dialogues.almaFollowup.afterRelay',
          nextNodeId: null,
        },
      },
    },
    {
      id: 'dlg_alma_followup',
      npcId: 'npc_alma',
      priority: 30,
      conditions: [{ flag: 'flag_talked_alma_casa', equals: true }],
      startNodeId: 'encourage',
      nodes: {
        encourage: {
          id: 'encourage',
          speakerKey: 'narrative.npcs.alma.name',
          roleKey: 'narrative.npcs.alma.role',
          textKey: 'narrative.dialogues.almaFollowup.encourage',
          nextNodeId: null,
        },
      },
    },

    // --- ELARA (Plaza Aldea Brisa) ---
    {
      id: 'dlg_elara_intro',
      npcId: 'npc_elara',
      priority: 20,
      conditions: [{ flag: 'flag_talked_elara_plaza', equals: false }],
      startNodeId: 'beacon_reading',
      nodes: {
        beacon_reading: {
          id: 'beacon_reading',
          speakerKey: 'narrative.npcs.elara.name',
          roleKey: 'narrative.npcs.elara.role',
          textKey: 'narrative.dialogues.elaraIntro.beaconReading',
          setFlags: ['flag_talked_elara_plaza'],
          nextNodeId: 'trail_brief',
        },
        trail_brief: {
          id: 'trail_brief',
          speakerKey: 'narrative.npcs.elara.name',
          roleKey: 'narrative.npcs.elara.role',
          textKey: 'narrative.dialogues.elaraIntro.trailBrief',
          choices: [
            {
              id: 'accept_survey',
              labelKey: 'narrative.dialogues.elaraIntro.choiceAcceptSurvey',
              nextNodeId: 'survey_accepted',
              setFlags: ['flag_accepted_wind_survey'],
            },
            {
              id: 'focus_trail',
              labelKey: 'narrative.dialogues.elaraIntro.choiceFocusTrail',
              nextNodeId: 'trail_farewell',
            },
          ],
        },
        survey_accepted: {
          id: 'survey_accepted',
          speakerKey: 'narrative.npcs.elara.name',
          roleKey: 'narrative.npcs.elara.role',
          textKey: 'narrative.dialogues.elaraIntro.surveyAccepted',
          nextNodeId: null,
        },
        trail_farewell: {
          id: 'trail_farewell',
          speakerKey: 'narrative.npcs.elara.name',
          roleKey: 'narrative.npcs.elara.role',
          textKey: 'narrative.dialogues.elaraIntro.trailFarewell',
          nextNodeId: null,
        },
      },
    },
    {
      id: 'dlg_elara_survey_turnin',
      npcId: 'npc_elara',
      priority: 50,
      conditions: [
        { flag: 'flag_accepted_wind_survey', equals: true },
        { flag: 'flag_checked_plaza_beacon', equals: true },
        { flag: 'flag_checked_islet_cairn', equals: true },
        { flag: 'flag_reported_wind_survey', equals: false },
      ],
      startNodeId: 'receive_readings',
      nodes: {
        receive_readings: {
          id: 'receive_readings',
          speakerKey: 'narrative.npcs.elara.name',
          roleKey: 'narrative.npcs.elara.role',
          textKey: 'narrative.dialogues.elaraSurveyTurnIn.receiveReadings',
          setFlags: ['flag_reported_wind_survey'],
          nextNodeId: 'confirm_nimbo',
        },
        confirm_nimbo: {
          id: 'confirm_nimbo',
          speakerKey: 'narrative.npcs.elara.name',
          roleKey: 'narrative.npcs.elara.role',
          textKey: 'narrative.dialogues.elaraSurveyTurnIn.confirmNimbo',
          nextNodeId: null,
        },
      },
    },
    {
      id: 'dlg_elara_offer_survey_later',
      npcId: 'npc_elara',
      priority: 35,
      conditions: [
        { flag: 'flag_talked_elara_plaza', equals: true },
        { flag: 'flag_accepted_wind_survey', equals: false },
      ],
      startNodeId: 'reoffer',
      nodes: {
        reoffer: {
          id: 'reoffer',
          speakerKey: 'narrative.npcs.elara.name',
          roleKey: 'narrative.npcs.elara.role',
          textKey: 'narrative.dialogues.elaraFollowup.offerSurveyAgain',
          choices: [
            {
              id: 'accept_survey_later',
              labelKey: 'narrative.dialogues.elaraIntro.choiceAcceptSurvey',
              nextNodeId: 'accepted',
              setFlags: ['flag_accepted_wind_survey'],
            },
            {
              id: 'later',
              labelKey: 'narrative.dialogues.elaraFollowup.choiceLater',
              nextNodeId: null,
            },
          ],
        },
        accepted: {
          id: 'accepted',
          speakerKey: 'narrative.npcs.elara.name',
          roleKey: 'narrative.npcs.elara.role',
          textKey: 'narrative.dialogues.elaraIntro.surveyAccepted',
          nextNodeId: null,
        },
      },
    },
    {
      id: 'dlg_elara_followup',
      npcId: 'npc_elara',
      priority: 30,
      conditions: [{ flag: 'flag_talked_elara_plaza', equals: true }],
      startNodeId: 'status',
      nodes: {
        status: {
          id: 'status',
          speakerKey: 'narrative.npcs.elara.name',
          roleKey: 'narrative.npcs.elara.role',
          textKey: 'narrative.dialogues.elaraFollowup.statusCheck',
          nextNodeId: null,
        },
      },
    },
  ],
  quests: [
    {
      id: 'quest_aldea_signal',
      kind: 'main',
      titleKey: 'narrative.quests.aldeaSignal.title',
      summaryKey: 'narrative.quests.aldeaSignal.summary',
      rewardKey: 'narrative.quests.aldeaSignal.reward',
      giverNpcId: 'npc_alma',
      unlockWhen: [],
      completionFlag: 'flag_quest_aldea_signal_done',
      objectives: [
        {
          id: 'obj_inspect_desk',
          labelKey: 'narrative.quests.aldeaSignal.objectives.inspectDesk.label',
          hintKey: 'narrative.quests.aldeaSignal.objectives.inspectDesk.hint',
          zoneId: 'aldea_brisa_casa',
          event: { kind: 'inspect', triggerId: 'inspect_dario_desk' },
          completionFlag: 'flag_inspected_dario_desk',
        },
        {
          id: 'obj_talk_alma',
          labelKey: 'narrative.quests.aldeaSignal.objectives.talkAlma.label',
          hintKey: 'narrative.quests.aldeaSignal.objectives.talkAlma.hint',
          zoneId: 'aldea_brisa_casa',
          targetNpcId: 'npc_alma',
          event: { kind: 'dialogue_flag', flag: 'flag_talked_alma_casa' },
          completionFlag: 'flag_obj_talked_alma',
          requiresFlags: [{ flag: 'flag_inspected_dario_desk', equals: true }],
        },
        {
          id: 'obj_talk_elara',
          labelKey: 'narrative.quests.aldeaSignal.objectives.talkElara.label',
          hintKey: 'narrative.quests.aldeaSignal.objectives.talkElara.hint',
          zoneId: 'aldea_brisa_plaza',
          targetNpcId: 'npc_elara',
          event: { kind: 'dialogue_flag', flag: 'flag_talked_elara_plaza' },
          completionFlag: 'flag_obj_talked_elara',
          requiresFlags: [{ flag: 'flag_obj_talked_alma', equals: true }],
        },
        {
          id: 'obj_reach_sendero_arch',
          labelKey: 'narrative.quests.aldeaSignal.objectives.inspectRelay.label',
          hintKey: 'narrative.quests.aldeaSignal.objectives.inspectRelay.hint',
          zoneId: 'sendero_cristales',
          event: { kind: 'inspect', triggerId: 'inspect_relay_arch' },
          completionFlag: 'flag_reached_nimbo_trace',
          requiresFlags: [{ flag: 'flag_obj_talked_elara', equals: true }],
        },
      ],
    },
    {
      id: 'quest_wind_survey',
      kind: 'side',
      titleKey: 'narrative.quests.windSurvey.title',
      summaryKey: 'narrative.quests.windSurvey.summary',
      rewardKey: 'narrative.quests.windSurvey.reward',
      giverNpcId: 'npc_elara',
      unlockWhen: [{ flag: 'flag_accepted_wind_survey', equals: true }],
      completionFlag: 'flag_quest_wind_survey_done',
      objectives: [
        {
          id: 'obj_survey_beacon',
          labelKey: 'narrative.quests.windSurvey.objectives.inspectBeacon.label',
          hintKey: 'narrative.quests.windSurvey.objectives.inspectBeacon.hint',
          zoneId: 'aldea_brisa_plaza',
          event: { kind: 'inspect', triggerId: 'inspect_plaza_beacon' },
          completionFlag: 'flag_checked_plaza_beacon',
        },
        {
          id: 'obj_survey_islet',
          labelKey: 'narrative.quests.windSurvey.objectives.inspectIslet.label',
          hintKey: 'narrative.quests.windSurvey.objectives.inspectIslet.hint',
          zoneId: 'aldea_brisa_plaza',
          event: { kind: 'inspect', triggerId: 'inspect_islet_lookout' },
          completionFlag: 'flag_checked_islet_cairn',
        },
        {
          id: 'obj_survey_report',
          labelKey: 'narrative.quests.windSurvey.objectives.reportElara.label',
          hintKey: 'narrative.quests.windSurvey.objectives.reportElara.hint',
          zoneId: 'aldea_brisa_plaza',
          targetNpcId: 'npc_elara',
          event: { kind: 'dialogue_flag', flag: 'flag_reported_wind_survey' },
          completionFlag: 'flag_obj_survey_reported',
          requiresFlags: [
            { flag: 'flag_checked_plaza_beacon', equals: true },
            { flag: 'flag_checked_islet_cairn', equals: true },
          ],
        },
      ],
    },
    {
      id: 'quest_nimbo_awakening',
      kind: 'main',
      titleKey: 'narrative.quests.nimboAwakening.title',
      summaryKey: 'narrative.quests.nimboAwakening.summary',
      rewardKey: 'narrative.quests.nimboAwakening.reward',
      giverNpcId: 'npc_elara',
      unlockWhen: [{ flag: 'flag_reached_nimbo_trace', equals: true }],
      completionFlag: 'flag_quest_nimbo_awakening_done',
      objectives: [
        {
          id: 'obj_bind_nimbo',
          labelKey: 'narrative.quests.nimboAwakening.objectives.bindNimbo.label',
          hintKey: 'narrative.quests.nimboAwakening.objectives.bindNimbo.hint',
          zoneId: 'sendero_cristales',
          event: { kind: 'dialogue_flag', flag: 'flag_nimbo_joined' },
          completionFlag: 'flag_nimbo_joined',
        },
        {
          id: 'obj_purify_first_eco',
          labelKey: 'narrative.quests.nimboAwakening.objectives.purifyEco.label',
          hintKey: 'narrative.quests.nimboAwakening.objectives.purifyEco.hint',
          zoneId: 'sendero_cristales',
          event: { kind: 'dialogue_flag', flag: 'flag_first_eco_cleared' },
          completionFlag: 'flag_first_eco_cleared',
          requiresFlags: [{ flag: 'flag_nimbo_joined', equals: true }],
        },
        {
          id: 'obj_calibrate_lluvia',
          labelKey: 'narrative.quests.nimboAwakening.objectives.calibrateLluvia.label',
          hintKey: 'narrative.quests.nimboAwakening.objectives.calibrateLluvia.hint',
          zoneId: 'sendero_cristales',
          event: { kind: 'dialogue_flag', flag: 'flag_lluvia_datos_done' },
          completionFlag: 'flag_lluvia_datos_done',
          requiresFlags: [{ flag: 'flag_first_eco_cleared', equals: true }],
        },
      ],
    },
  ],
};

export function getNpcsForZone(
  zoneId: WorldZoneId,
  catalog: NarrativeCatalog = ALDEA_BRISA_NARRATIVE_CATALOG
): readonly NpcDef[] {
  return catalog.npcs.filter((npc) => npc.zoneId === zoneId);
}
