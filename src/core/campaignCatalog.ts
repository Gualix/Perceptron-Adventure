/**
 * Canonical 42-Chapter Campaign Catalog — Stage E25 (PLAN_MAESTRO §10 & §11).
 *
 * Covers all 5 territories and all 26 canonical locations across 5 Acts:
 * - Act I   (Ch 01–08): Territorios de Brisa (Aldea Brisa, Nimbo, Pixel, Ivo)
 * - Act II  (Ch 09–17): Tierras Centrales (Vector, Darío's logs, Ivo duel, Lumo)
 * - Act III (Ch 18–25): Cordillera Celeste (Crono, Ivo alliance, Darío's Sanctuary log)
 * - Act IV  (Ch 26–34): Tierras del Umbral (Nodo, Prisma, Aster's coordination conflict)
 * - Act V   (Ch 35–42): Tierras del Silencio (Darío's fate, NEXO Core sync, Choice, Epilogue)
 *
 * Strictly pure & framework-agnostic. Zero 8th Primary; open mysteries preserved.
 */

import type { PrimaryAgentSlug } from './saveMigrations';
import type { TerritoryId } from './territoryAtlas';
import type { WorldZoneId } from './worldManifest';

export type CampaignActNumber = 1 | 2 | 3 | 4 | 5;

export type CampaignChapterKind =
  'exploration' | 'dialogue' | 'sync_encounter' | 'choice' | 'epilogue';

export type CampaignCastMember =
  'mito' | 'alma' | 'elara' | 'ivo' | 'dario_log' | 'aster' | 'nexo' | PrimaryAgentSlug;

export type CampaignEncounterId =
  'encounter_ivo_duel' | 'encounter_aster_threshold' | 'encounter_nexo_core';

export type CampaignEndingId = 'distributed_symphony' | 'equilibrium_pact';

export interface CampaignActDef {
  readonly act: CampaignActNumber;
  readonly territoryId: TerritoryId;
  readonly titleKey: string;
  readonly subtitleKey: string;
  readonly startChapter: number;
  readonly endChapter: number;
  readonly accentHex: string;
}

export interface CampaignChapterDef {
  readonly number: number;
  readonly id: string;
  readonly flagKey: string;
  readonly act: CampaignActNumber;
  readonly territoryId: TerritoryId;
  readonly zoneId: WorldZoneId;
  readonly kind: CampaignChapterKind;
  readonly titleKey: string;
  readonly summaryKey: string;
  readonly cast: readonly CampaignCastMember[];
  readonly encounterId?: CampaignEncounterId;
  readonly primarySlug?: PrimaryAgentSlug;
}

export const CAMPAIGN_ENDING_FLAGS: Readonly<Record<CampaignEndingId, string>> = {
  distributed_symphony: 'campaign_ending_distributed_symphony',
  equilibrium_pact: 'campaign_ending_equilibrium_pact',
};

export const CAMPAIGN_ACTS: readonly CampaignActDef[] = [
  {
    act: 1,
    territoryId: 'territorios_brisa',
    titleKey: 'e25.acts.act1.title',
    subtitleKey: 'e25.acts.act1.subtitle',
    startChapter: 1,
    endChapter: 8,
    accentHex: '#4ea864',
  },
  {
    act: 2,
    territoryId: 'tierras_centrales',
    titleKey: 'e25.acts.act2.title',
    subtitleKey: 'e25.acts.act2.subtitle',
    startChapter: 9,
    endChapter: 17,
    accentHex: '#d97742',
  },
  {
    act: 3,
    territoryId: 'cordillera_celeste',
    titleKey: 'e25.acts.act3.title',
    subtitleKey: 'e25.acts.act3.subtitle',
    startChapter: 18,
    endChapter: 25,
    accentHex: '#5b8ec9',
  },
  {
    act: 4,
    territoryId: 'tierras_umbral',
    titleKey: 'e25.acts.act4.title',
    subtitleKey: 'e25.acts.act4.subtitle',
    startChapter: 26,
    endChapter: 34,
    accentHex: '#7c5cbf',
  },
  {
    act: 5,
    territoryId: 'tierras_silencio',
    titleKey: 'e25.acts.act5.title',
    subtitleKey: 'e25.acts.act5.subtitle',
    startChapter: 35,
    endChapter: 42,
    accentHex: '#475569',
  },
] as const;

interface RawChapterSeed {
  readonly number: number;
  readonly act: CampaignActNumber;
  readonly territoryId: TerritoryId;
  readonly zoneId: WorldZoneId;
  readonly kind: CampaignChapterKind;
  readonly cast: readonly CampaignCastMember[];
  readonly encounterId?: CampaignEncounterId;
  readonly primarySlug?: PrimaryAgentSlug;
}

const RAW_CHAPTER_SEEDS: readonly RawChapterSeed[] = [
  // ACTO I — TERRITORIOS DE BRISA (Caps. 1–8)
  {
    number: 1,
    act: 1,
    territoryId: 'territorios_brisa',
    zoneId: 'aldea_brisa_casa',
    kind: 'exploration',
    cast: ['mito', 'dario_log'],
  },
  {
    number: 2,
    act: 1,
    territoryId: 'territorios_brisa',
    zoneId: 'aldea_brisa_plaza',
    kind: 'dialogue',
    cast: ['mito', 'alma'],
  },
  {
    number: 3,
    act: 1,
    territoryId: 'territorios_brisa',
    zoneId: 'aldea_brisa_plaza',
    kind: 'dialogue',
    cast: ['mito', 'elara'],
  },
  {
    number: 4,
    act: 1,
    territoryId: 'territorios_brisa',
    zoneId: 'sendero_cristales',
    kind: 'exploration',
    cast: ['mito', 'elara', 'nimbo'],
    primarySlug: 'nimbo',
  },
  {
    number: 5,
    act: 1,
    territoryId: 'territorios_brisa',
    zoneId: 'sendero_cristales',
    kind: 'dialogue',
    cast: ['mito', 'nimbo', 'elara'],
  },
  {
    number: 6,
    act: 1,
    territoryId: 'territorios_brisa',
    zoneId: 'bosque_datos',
    kind: 'exploration',
    cast: ['mito', 'nimbo'],
  },
  {
    number: 7,
    act: 1,
    territoryId: 'territorios_brisa',
    zoneId: 'bosque_datos',
    kind: 'dialogue',
    cast: ['mito', 'nimbo', 'pixel'],
    primarySlug: 'pixel',
  },
  {
    number: 8,
    act: 1,
    territoryId: 'territorios_brisa',
    zoneId: 'plaza_ciencia',
    kind: 'dialogue',
    cast: ['mito', 'ivo', 'elara'],
  },

  // ACTO II — TIERRAS CENTRALES (Caps. 9–17)
  {
    number: 9,
    act: 2,
    territoryId: 'tierras_centrales',
    zoneId: 'puerto_nube',
    kind: 'exploration',
    cast: ['mito', 'nimbo', 'pixel'],
  },
  {
    number: 10,
    act: 2,
    territoryId: 'tierras_centrales',
    zoneId: 'puerto_nube',
    kind: 'dialogue',
    cast: ['mito', 'ivo'],
  },
  {
    number: 11,
    act: 2,
    territoryId: 'tierras_centrales',
    zoneId: 'montanas_vectoriales',
    kind: 'exploration',
    cast: ['mito', 'vector'],
    primarySlug: 'vector',
  },
  {
    number: 12,
    act: 2,
    territoryId: 'tierras_centrales',
    zoneId: 'montanas_vectoriales',
    kind: 'dialogue',
    cast: ['mito', 'vector', 'nimbo'],
  },
  {
    number: 13,
    act: 2,
    territoryId: 'tierras_centrales',
    zoneId: 'archivo_vivo',
    kind: 'exploration',
    cast: ['mito', 'dario_log', 'elara'],
  },
  {
    number: 14,
    act: 2,
    territoryId: 'tierras_centrales',
    zoneId: 'puente_vectores',
    kind: 'sync_encounter',
    cast: ['mito', 'ivo', 'vector'],
    encounterId: 'encounter_ivo_duel',
  },
  {
    number: 15,
    act: 2,
    territoryId: 'tierras_centrales',
    zoneId: 'isla_termodinamica',
    kind: 'exploration',
    cast: ['mito', 'lumo'],
    primarySlug: 'lumo',
  },
  {
    number: 16,
    act: 2,
    territoryId: 'tierras_centrales',
    zoneId: 'isla_termodinamica',
    kind: 'dialogue',
    cast: ['mito', 'lumo', 'ivo'],
  },
  {
    number: 17,
    act: 2,
    territoryId: 'tierras_centrales',
    zoneId: 'observatorio_central',
    kind: 'dialogue',
    cast: ['mito', 'elara', 'dario_log'],
  },

  // ACTO III — CORDILLERA CELESTE (Caps. 18–25)
  {
    number: 18,
    act: 3,
    territoryId: 'cordillera_celeste',
    zoneId: 'paso_viento_alto',
    kind: 'exploration',
    cast: ['mito', 'nimbo', 'vector'],
  },
  {
    number: 19,
    act: 3,
    territoryId: 'cordillera_celeste',
    zoneId: 'valle_glacial',
    kind: 'exploration',
    cast: ['mito', 'crono'],
    primarySlug: 'crono',
  },
  {
    number: 20,
    act: 3,
    territoryId: 'cordillera_celeste',
    zoneId: 'valle_glacial',
    kind: 'dialogue',
    cast: ['mito', 'crono', 'dario_log'],
  },
  {
    number: 21,
    act: 3,
    territoryId: 'cordillera_celeste',
    zoneId: 'mirador_estelar',
    kind: 'exploration',
    cast: ['mito', 'pixel', 'crono'],
  },
  {
    number: 22,
    act: 3,
    territoryId: 'cordillera_celeste',
    zoneId: 'cumbre_ecos',
    kind: 'exploration',
    cast: ['mito', 'lumo', 'crono'],
  },
  {
    number: 23,
    act: 3,
    territoryId: 'cordillera_celeste',
    zoneId: 'cumbre_ecos',
    kind: 'dialogue',
    cast: ['mito', 'ivo'],
  },
  {
    number: 24,
    act: 3,
    territoryId: 'cordillera_celeste',
    zoneId: 'santuario_cristal',
    kind: 'dialogue',
    cast: ['mito', 'dario_log', 'elara'],
  },
  {
    number: 25,
    act: 3,
    territoryId: 'cordillera_celeste',
    zoneId: 'santuario_cristal',
    kind: 'exploration',
    cast: ['mito', 'ivo', 'crono'],
  },

  // ACTO IV — TIERRAS DEL UMBRAL (Caps. 26–34)
  {
    number: 26,
    act: 4,
    territoryId: 'tierras_umbral',
    zoneId: 'puerta_umbral',
    kind: 'exploration',
    cast: ['mito', 'ivo', 'nimbo'],
  },
  {
    number: 27,
    act: 4,
    territoryId: 'tierras_umbral',
    zoneId: 'isla_sinaptica',
    kind: 'exploration',
    cast: ['mito', 'nodo'],
    primarySlug: 'nodo',
  },
  {
    number: 28,
    act: 4,
    territoryId: 'tierras_umbral',
    zoneId: 'isla_sinaptica',
    kind: 'dialogue',
    cast: ['mito', 'nodo', 'aster'],
  },
  {
    number: 29,
    act: 4,
    territoryId: 'tierras_umbral',
    zoneId: 'jardin_fractal',
    kind: 'exploration',
    cast: ['mito', 'prisma'],
    primarySlug: 'prisma',
  },
  {
    number: 30,
    act: 4,
    territoryId: 'tierras_umbral',
    zoneId: 'jardin_fractal',
    kind: 'dialogue',
    cast: ['mito', 'prisma', 'nodo'],
  },
  {
    number: 31,
    act: 4,
    territoryId: 'tierras_umbral',
    zoneId: 'laberinto_seniales',
    kind: 'exploration',
    cast: ['mito', 'aster', 'dario_log'],
  },
  {
    number: 32,
    act: 4,
    territoryId: 'tierras_umbral',
    zoneId: 'torre_resonancia',
    kind: 'dialogue',
    cast: ['mito', 'aster', 'ivo'],
  },
  {
    number: 33,
    act: 4,
    territoryId: 'tierras_umbral',
    zoneId: 'torre_resonancia',
    kind: 'sync_encounter',
    cast: ['mito', 'aster', 'nodo', 'prisma'],
    encounterId: 'encounter_aster_threshold',
  },
  {
    number: 34,
    act: 4,
    territoryId: 'tierras_umbral',
    zoneId: 'crucero_nexo',
    kind: 'dialogue',
    cast: ['mito', 'ivo', 'elara'],
  },

  // ACTO V — TIERRAS DEL SILENCIO, NEXO Y EPÍLOGO (Caps. 35–42)
  {
    number: 35,
    act: 5,
    territoryId: 'tierras_silencio',
    zoneId: 'borde_silencio',
    kind: 'exploration',
    cast: ['mito', 'nimbo', 'ivo'],
  },
  {
    number: 36,
    act: 5,
    territoryId: 'tierras_silencio',
    zoneId: 'mar_bruma',
    kind: 'exploration',
    cast: ['mito', 'nimbo', 'pixel', 'vector', 'crono', 'lumo', 'nodo', 'prisma'],
  },
  {
    number: 37,
    act: 5,
    territoryId: 'tierras_silencio',
    zoneId: 'ciudadela_nexo',
    kind: 'exploration',
    cast: ['mito', 'aster', 'nexo'],
  },
  {
    number: 38,
    act: 5,
    territoryId: 'tierras_silencio',
    zoneId: 'ciudadela_nexo',
    kind: 'dialogue',
    cast: ['mito', 'dario_log', 'aster', 'elara'],
  },
  {
    number: 39,
    act: 5,
    territoryId: 'tierras_silencio',
    zoneId: 'nucleo_origen',
    kind: 'dialogue',
    cast: ['mito', 'nexo', 'aster', 'ivo'],
  },
  {
    number: 40,
    act: 5,
    territoryId: 'tierras_silencio',
    zoneId: 'nucleo_origen',
    kind: 'sync_encounter',
    cast: ['mito', 'nexo', 'nimbo', 'prisma'],
    encounterId: 'encounter_nexo_core',
  },
  {
    number: 41,
    act: 5,
    territoryId: 'tierras_silencio',
    zoneId: 'nucleo_origen',
    kind: 'choice',
    cast: ['mito', 'nexo', 'aster', 'ivo', 'elara'],
  },
  {
    number: 42,
    act: 5,
    territoryId: 'territorios_brisa',
    zoneId: 'aldea_brisa_plaza',
    kind: 'epilogue',
    cast: ['mito', 'alma', 'elara', 'ivo', 'nimbo'],
  },
] as const;

export const CAMPAIGN_CHAPTERS: readonly CampaignChapterDef[] = RAW_CHAPTER_SEEDS.map(
  (seed) => {
    const padded = String(seed.number).padStart(2, '0');
    const id = `ch_${padded}`;
    return {
      number: seed.number,
      id,
      flagKey: `campaign_${id}_done`,
      act: seed.act,
      territoryId: seed.territoryId,
      zoneId: seed.zoneId,
      kind: seed.kind,
      titleKey: `e25.chapters.${id}.title`,
      summaryKey: `e25.chapters.${id}.summary`,
      cast: seed.cast,
      encounterId: seed.encounterId,
      primarySlug: seed.primarySlug,
    };
  }
);

export function getCampaignChapter(chapterId: string): CampaignChapterDef | undefined {
  return CAMPAIGN_CHAPTERS.find((c) => c.id === chapterId);
}

export function getCampaignChapterByNumber(
  number: number
): CampaignChapterDef | undefined {
  return CAMPAIGN_CHAPTERS.find((c) => c.number === number);
}
