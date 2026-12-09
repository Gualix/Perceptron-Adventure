/**
 * Pure 42-Chapter Campaign Progression Engine — Stage E25 (PLAN_MAESTRO §10 & §11).
 *
 * Strictly framework-agnostic: zero Three.js, React, DOM, or network imports.
 * Stores all progression in `StoryFlagMap` for 100% backward compatibility with
 * local IndexedDB and PostgreSQL saves.
 */

import {
  CAMPAIGN_ACTS,
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_ENDING_FLAGS,
  getCampaignChapter,
  type CampaignActNumber,
  type CampaignChapterDef,
  type CampaignEncounterId,
  type CampaignEndingId,
} from './campaignCatalog';
import type { StoryFlagMap } from './narrativeEngine';
import { TERRITORIES_CATALOG, TERRITORY_LOCATION_DOSSIERS } from './territoryAtlas';
import type { WorldZoneId } from './worldManifest';

export interface OpenMysteriesState {
  readonly agentOriginRemainsOpen: true;
  readonly asterFateRemainsOpen: true;
  readonly canonicalPrimaryCount: 7;
}

export interface CampaignProgressSnapshot {
  readonly totalChapters: number;
  readonly completedCount: number;
  readonly percentComplete: number;
  readonly currentChapter: CampaignChapterDef | null;
  readonly activeAct: CampaignActNumber;
  readonly isCampaignComplete: boolean;
  readonly chosenEnding: CampaignEndingId | null;
  readonly openMysteries: OpenMysteriesState;
}

export function getChosenCampaignEnding(
  storyFlags: StoryFlagMap
): CampaignEndingId | null {
  if (storyFlags[CAMPAIGN_ENDING_FLAGS.distributed_symphony]) {
    return 'distributed_symphony';
  }
  if (storyFlags[CAMPAIGN_ENDING_FLAGS.equilibrium_pact]) {
    return 'equilibrium_pact';
  }
  return null;
}

export function isCampaignChapterCompleted(
  chapterId: string,
  storyFlags: StoryFlagMap
): boolean {
  const chapter = getCampaignChapter(chapterId);
  return chapter ? Boolean(storyFlags[chapter.flagKey]) : false;
}

export function evaluateCampaignState(
  storyFlags: StoryFlagMap
): CampaignProgressSnapshot {
  const totalChapters = CAMPAIGN_CHAPTERS.length;
  let completedCount = 0;
  let currentChapter: CampaignChapterDef | null = null;

  for (const chapter of CAMPAIGN_CHAPTERS) {
    if (storyFlags[chapter.flagKey]) {
      completedCount += 1;
    } else if (!currentChapter) {
      currentChapter = chapter;
    }
  }

  const activeAct: CampaignActNumber = currentChapter ? currentChapter.act : 5;
  const isCampaignComplete = completedCount === totalChapters;
  const percentComplete = Math.round((completedCount / totalChapters) * 100);

  return {
    totalChapters,
    completedCount,
    percentComplete,
    currentChapter,
    activeAct,
    isCampaignComplete,
    chosenEnding: getChosenCampaignEnding(storyFlags),
    openMysteries: {
      agentOriginRemainsOpen: true,
      asterFateRemainsOpen: true,
      canonicalPrimaryCount: 7,
    },
  };
}

export function canCompleteCampaignChapter(
  chapterId: string,
  storyFlags: StoryFlagMap
): boolean {
  const chapter = getCampaignChapter(chapterId);
  if (!chapter) return false;
  if (storyFlags[chapter.flagKey]) return false;
  if (chapter.number === 1) return true;
  const prev = CAMPAIGN_CHAPTERS[chapter.number - 2];
  return Boolean(prev && storyFlags[prev.flagKey]);
}

export function completeCampaignChapter(
  storyFlags: StoryFlagMap,
  chapterId: string,
  endingChoice?: CampaignEndingId
): StoryFlagMap {
  const chapter = getCampaignChapter(chapterId);
  if (!chapter) return storyFlags;
  if (!canCompleteCampaignChapter(chapterId, storyFlags)) return storyFlags;

  if (chapter.kind === 'choice' && !endingChoice) {
    return storyFlags;
  }

  const nextFlags: Record<string, boolean> = {
    ...storyFlags,
    [chapter.flagKey]: true,
  };

  if (chapter.kind === 'choice' && endingChoice) {
    nextFlags[CAMPAIGN_ENDING_FLAGS.distributed_symphony] =
      endingChoice === 'distributed_symphony';
    nextFlags[CAMPAIGN_ENDING_FLAGS.equilibrium_pact] =
      endingChoice === 'equilibrium_pact';
  }

  return nextFlags;
}

export function getActiveChapterForEncounter(
  encounterId: CampaignEncounterId,
  storyFlags: StoryFlagMap
): CampaignChapterDef | null {
  const snapshot = evaluateCampaignState(storyFlags);
  if (
    snapshot.currentChapter &&
    snapshot.currentChapter.kind === 'sync_encounter' &&
    snapshot.currentChapter.encounterId === encounterId
  ) {
    return snapshot.currentChapter;
  }
  return null;
}

export function getActiveChapterForZone(
  zoneId: WorldZoneId,
  storyFlags: StoryFlagMap
): CampaignChapterDef | null {
  const snapshot = evaluateCampaignState(storyFlags);
  if (snapshot.currentChapter && snapshot.currentChapter.zoneId === zoneId) {
    return snapshot.currentChapter;
  }
  return null;
}

export function validateCampaignIntegrity(): readonly string[] {
  const errors: string[] = [];

  if (CAMPAIGN_CHAPTERS.length !== 42) {
    errors.push(
      `Expected exactly 42 campaign chapters, got ${CAMPAIGN_CHAPTERS.length}.`
    );
  }

  if (CAMPAIGN_ACTS.length !== 5) {
    errors.push(`Expected 5 campaign acts, got ${CAMPAIGN_ACTS.length}.`);
  }

  const seenNumbers = new Set<number>();
  const seenIds = new Set<string>();
  const coveredTerritories = new Set<string>();
  const coveredZones = new Set<string>();

  for (let i = 0; i < CAMPAIGN_CHAPTERS.length; i += 1) {
    const ch = CAMPAIGN_CHAPTERS[i];
    if (ch.number !== i + 1) {
      errors.push(`Chapter index ${i} has non-sequential number ${ch.number}.`);
    }
    if (seenNumbers.has(ch.number)) {
      errors.push(`Duplicate chapter number: ${ch.number}.`);
    }
    seenNumbers.add(ch.number);

    if (seenIds.has(ch.id)) {
      errors.push(`Duplicate chapter id: ${ch.id}.`);
    }
    seenIds.add(ch.id);

    coveredTerritories.add(ch.territoryId);
    coveredZones.add(ch.zoneId);
  }

  for (const t of TERRITORIES_CATALOG) {
    if (!coveredTerritories.has(t.id)) {
      errors.push(`Territory "${t.id}" is not covered by any campaign chapter.`);
    }
  }

  for (const loc of TERRITORY_LOCATION_DOSSIERS) {
    if (!coveredZones.has(loc.id)) {
      errors.push(`Location "${loc.id}" is not covered by any campaign chapter.`);
    }
  }

  const ch41 = CAMPAIGN_CHAPTERS[40];
  if (!ch41 || ch41.kind !== 'choice') {
    errors.push('Chapter 41 must be the canonical coordination choice.');
  }

  const ch42 = CAMPAIGN_CHAPTERS[41];
  if (!ch42 || ch42.kind !== 'epilogue') {
    errors.push('Chapter 42 must be the canonical epilogue.');
  }

  return errors;
}
