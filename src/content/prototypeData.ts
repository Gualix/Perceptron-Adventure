export interface FictionalSaveSlot {
  readonly id: string;
  readonly slotNumber: 1 | 2 | 3;
  readonly isOccupied: boolean;
  readonly isProvisionalDemo: true;
  readonly protagonistName: string;
  readonly chapterKey?: string;
  readonly locationKey?: string;
  readonly companionCount?: number;
  readonly playMinutes?: number;
  readonly fakeTimestampLabel?: string;
}

export interface PendingModuleItem {
  readonly id: string;
  readonly stageCode: string;
  readonly titleKey: string;
  readonly detailKey: string;
}

export interface PrimaryDomainMarker {
  readonly id: string;
  readonly numeral: string;
  readonly agentName: string;
  readonly colorHex: string;
}

export const DEFAULT_PROTAGONIST = {
  name: 'Mito',
  age: 18,
  originKey: 'prototype.originVillage',
  isCustomizationPending: false,
  customizationStage: 'E04',
} as const;

export const SEVEN_DOMAINS_EMBLEM: readonly PrimaryDomainMarker[] = [
  { id: 'information', numeral: 'I', agentName: 'Nimbo', colorHex: '#E09242' },
  { id: 'perception', numeral: 'II', agentName: 'Pixel', colorHex: '#DF74A5' },
  { id: 'reasoning', numeral: 'III', agentName: 'Nodo', colorHex: '#8CC454' },
  { id: 'learning', numeral: 'IV', agentName: 'Prisma', colorHex: '#9C7AE0' },
  { id: 'memory', numeral: 'V', agentName: 'Crono', colorHex: '#DF7D69' },
  { id: 'action', numeral: 'VI', agentName: 'Vector', colorHex: '#59A1DB' },
  { id: 'compute', numeral: 'VII', agentName: 'Lumo', colorHex: '#E2BE48' },
] as const;

export const FICTIONAL_SAVE_SLOTS: readonly FictionalSaveSlot[] = [
  {
    id: 'demo-slot-1',
    slotNumber: 1,
    isOccupied: true,
    isProvisionalDemo: true,
    protagonistName: DEFAULT_PROTAGONIST.name,
    chapterKey: 'continueScreen.demoChapter',
    locationKey: 'prototype.originVillage',
    companionCount: 1,
    playMinutes: 18,
    fakeTimestampLabel: '2026-12-05',
  },
  {
    id: 'demo-slot-2',
    slotNumber: 2,
    isOccupied: false,
    isProvisionalDemo: true,
    protagonistName: DEFAULT_PROTAGONIST.name,
  },
  {
    id: 'demo-slot-3',
    slotNumber: 3,
    isOccupied: false,
    isProvisionalDemo: true,
    protagonistName: DEFAULT_PROTAGONIST.name,
  },
] as const;

export const PENDING_NEW_ADVENTURE_MODULES: readonly PendingModuleItem[] = [
  {
    id: 'account-auth',
    stageCode: 'E10',
    titleKey: 'pending.authTitle',
    detailKey: 'pending.authDetail',
  },
  {
    id: 'cloud-sync',
    stageCode: 'E11',
    titleKey: 'pending.syncTitle',
    detailKey: 'pending.syncDetail',
  },
  {
    id: 'world-3d',
    stageCode: 'E08 / E18',
    titleKey: 'pending.world3dTitle',
    detailKey: 'pending.world3dDetail',
  },
] as const;
