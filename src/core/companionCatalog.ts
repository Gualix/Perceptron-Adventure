/**
 * Pure Canonical Companion Catalog — Stage E19 (PLAN_MAESTRO §10–§11).
 * Framework-agnostic (zero Three.js/React/DOM imports).
 */

import type { PrimaryAgentSlug } from './saveMigrations';

export const MAX_ACTIVE_COMPANIONS = 3;
export const MAX_COMPANION_LEVEL = 30;

export type CompanionForm = 1 | 2 | 3;

export const EQUIPPED_FUNCTIONS_BY_FORM: Readonly<Record<CompanionForm, number>> = {
  1: 3,
  2: 4,
  3: 5,
};

export type CompanionDomain =
  | 'information'
  | 'perception'
  | 'action'
  | 'memory'
  | 'energy'
  | 'reasoning'
  | 'learning';

export type CompanionFunctionKind = 'attack_charge' | 'attack_pierce' | 'defense_heal';

export interface CompanionFunctionDef {
  readonly id: string;
  readonly nameKey: string;
  readonly descriptionKey: string;
  readonly kind: CompanionFunctionKind;
  readonly tokenCost: number;
  readonly cooldownTurns: number;
  readonly baseDamage: number;
  readonly healAmount: number;
  readonly tokenGain: number;
  readonly shieldRatio: number;
}

export interface CompanionSpeciesDef {
  readonly id: PrimaryAgentSlug;
  readonly nameKey: string;
  readonly domain: CompanionDomain;
  readonly domainKey: string;
  readonly titleKey: string;
  readonly descriptionKey: string;
  readonly minigameId: string;
  readonly minigameNameKey: string;
  readonly baseIntegrity: number;
  readonly integrityPerLevel: number;
  readonly maxTokens: number;
  readonly initialTokens: number;
  readonly form1Functions: readonly CompanionFunctionDef[];
}

export const NIMBO_FUNCTIONS_FORM_1: readonly CompanionFunctionDef[] = [
  {
    id: 'pulso_claridad',
    nameKey: 'companion.nimbo.functions.pulsoClaridad.name',
    descriptionKey: 'companion.nimbo.functions.pulsoClaridad.description',
    kind: 'attack_charge',
    tokenCost: 0,
    cooldownTurns: 0,
    baseDamage: 18,
    healAmount: 0,
    tokenGain: 2,
    shieldRatio: 0,
  },
  {
    id: 'filtro_senial',
    nameKey: 'companion.nimbo.functions.filtroSenial.name',
    descriptionKey: 'companion.nimbo.functions.filtroSenial.description',
    kind: 'attack_pierce',
    tokenCost: 2,
    cooldownTurns: 1,
    baseDamage: 34,
    healAmount: 0,
    tokenGain: 0,
    shieldRatio: 0,
  },
  {
    id: 'escudo_contexto',
    nameKey: 'companion.nimbo.functions.escudoContexto.name',
    descriptionKey: 'companion.nimbo.functions.escudoContexto.description',
    kind: 'defense_heal',
    tokenCost: 2,
    cooldownTurns: 2,
    baseDamage: 0,
    healAmount: 24,
    tokenGain: 0,
    shieldRatio: 0.45,
  },
] as const;

export const NIMBO_SPECIES: CompanionSpeciesDef = {
  id: 'nimbo',
  nameKey: 'companion.nimbo.name',
  domain: 'information',
  domainKey: 'companion.domains.information',
  titleKey: 'companion.nimbo.title',
  descriptionKey: 'companion.nimbo.description',
  minigameId: 'lluvia_de_datos',
  minigameNameKey: 'minigame.lluvia.title',
  baseIntegrity: 85,
  integrityPerLevel: 5,
  maxTokens: 6,
  initialTokens: 3,
  form1Functions: NIMBO_FUNCTIONS_FORM_1,
};

export const COMPANION_CATALOG: Readonly<
  Partial<Record<PrimaryAgentSlug, CompanionSpeciesDef>>
> = {
  nimbo: NIMBO_SPECIES,
};

export function getCompanionSpecies(id: PrimaryAgentSlug): CompanionSpeciesDef {
  return COMPANION_CATALOG[id] ?? NIMBO_SPECIES;
}

export function getEquippedFunctionsForCompanion(
  id: PrimaryAgentSlug,
  form: CompanionForm = 1
): readonly CompanionFunctionDef[] {
  const species = getCompanionSpecies(id);
  const limit = EQUIPPED_FUNCTIONS_BY_FORM[form];
  return species.form1Functions.slice(0, limit);
}
