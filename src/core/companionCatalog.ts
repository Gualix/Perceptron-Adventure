/**
 * Pure Canonical Companion Catalog — Stages E19 & E21 (PLAN_MAESTRO §10–§11).
 * Framework-agnostic (zero Three.js/React/DOM imports).
 *
 * Three canonical forms:
 * - Form 1: Núcleo (levels 1–10, 3 equipped functions)
 * - Form 2: Especialista (levels 11–20, 4 equipped functions, requires Cert 1)
 * - Form 3: Maestro (levels 21–30, 5 equipped functions, requires Cert 2)
 */

import type { PrimaryAgentSlug } from './saveMigrations';

export const MAX_ACTIVE_COMPANIONS = 3;
export const MAX_COMPANION_LEVEL = 30;

export type CompanionForm = 1 | 2 | 3;
export type CertificationTier = 1 | 2;

export const EQUIPPED_FUNCTIONS_BY_FORM: Readonly<Record<CompanionForm, number>> = {
  1: 3,
  2: 4,
  3: 5,
};

export interface CompanionFormMeta {
  readonly form: CompanionForm;
  readonly nameKey: string;
  readonly maxLevelCap: number;
  readonly equippedSlots: number;
  readonly requiredCertification: CertificationTier | null;
}

export const COMPANION_FORM_META: Readonly<Record<CompanionForm, CompanionFormMeta>> = {
  1: {
    form: 1,
    nameKey: 'progression.forms.nucleo',
    maxLevelCap: 10,
    equippedSlots: 3,
    requiredCertification: null,
  },
  2: {
    form: 2,
    nameKey: 'progression.forms.especialista',
    maxLevelCap: 20,
    equippedSlots: 4,
    requiredCertification: 1,
  },
  3: {
    form: 3,
    nameKey: 'progression.forms.maestro',
    maxLevelCap: 30,
    equippedSlots: 5,
    requiredCertification: 2,
  },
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
  readonly unlockLevel: number;
  readonly requiredForm: CompanionForm;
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
  readonly functions: readonly CompanionFunctionDef[];
  /** @deprecated Backwards-compatible alias for Form 1 functions */
  readonly form1Functions: readonly CompanionFunctionDef[];
}

export const NIMBO_FUNCTIONS_ALL: readonly CompanionFunctionDef[] = [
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
    unlockLevel: 1,
    requiredForm: 1,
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
    unlockLevel: 1,
    requiredForm: 1,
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
    unlockLevel: 1,
    requiredForm: 1,
  },
  {
    id: 'eco_resonante',
    nameKey: 'progression.nimboFunctions.ecoResonante.name',
    descriptionKey: 'progression.nimboFunctions.ecoResonante.description',
    kind: 'attack_charge',
    tokenCost: 1,
    cooldownTurns: 1,
    baseDamage: 24,
    healAmount: 0,
    tokenGain: 1,
    shieldRatio: 0,
    unlockLevel: 5,
    requiredForm: 1,
  },
  {
    id: 'cascada_datos',
    nameKey: 'progression.nimboFunctions.cascadaDatos.name',
    descriptionKey: 'progression.nimboFunctions.cascadaDatos.description',
    kind: 'attack_pierce',
    tokenCost: 3,
    cooldownTurns: 2,
    baseDamage: 46,
    healAmount: 0,
    tokenGain: 1,
    shieldRatio: 0,
    unlockLevel: 11,
    requiredForm: 2,
  },
  {
    id: 'horizonte_cristal',
    nameKey: 'progression.nimboFunctions.horizonteCristal.name',
    descriptionKey: 'progression.nimboFunctions.horizonteCristal.description',
    kind: 'defense_heal',
    tokenCost: 4,
    cooldownTurns: 3,
    baseDamage: 42,
    healAmount: 30,
    tokenGain: 0,
    shieldRatio: 0.5,
    unlockLevel: 21,
    requiredForm: 3,
  },
] as const;

export const NIMBO_FUNCTIONS_FORM_1: readonly CompanionFunctionDef[] =
  NIMBO_FUNCTIONS_ALL.filter((fn) => fn.unlockLevel === 1 && fn.requiredForm === 1);

export const PIXEL_FUNCTIONS_ALL: readonly CompanionFunctionDef[] = [
  {
    id: 'destello_optico',
    nameKey: 'e22.pixel.functions.destelloOptico.name',
    descriptionKey: 'e22.pixel.functions.destelloOptico.description',
    kind: 'attack_charge',
    tokenCost: 0,
    cooldownTurns: 0,
    baseDamage: 17,
    healAmount: 0,
    tokenGain: 2,
    shieldRatio: 0,
    unlockLevel: 1,
    requiredForm: 1,
  },
  {
    id: 'enfoque_patron',
    nameKey: 'e22.pixel.functions.enfoquePatron.name',
    descriptionKey: 'e22.pixel.functions.enfoquePatron.description',
    kind: 'attack_pierce',
    tokenCost: 2,
    cooldownTurns: 1,
    baseDamage: 36,
    healAmount: 0,
    tokenGain: 0,
    shieldRatio: 0,
    unlockLevel: 1,
    requiredForm: 1,
  },
  {
    id: 'velo_prisma',
    nameKey: 'e22.pixel.functions.veloPrisma.name',
    descriptionKey: 'e22.pixel.functions.veloPrisma.description',
    kind: 'defense_heal',
    tokenCost: 2,
    cooldownTurns: 2,
    baseDamage: 0,
    healAmount: 20,
    tokenGain: 0,
    shieldRatio: 0.5,
    unlockLevel: 1,
    requiredForm: 1,
  },
  {
    id: 'barrido_matriz',
    nameKey: 'e22.pixel.functions.barridoMatriz.name',
    descriptionKey: 'e22.pixel.functions.barridoMatriz.description',
    kind: 'attack_charge',
    tokenCost: 1,
    cooldownTurns: 1,
    baseDamage: 25,
    healAmount: 0,
    tokenGain: 1,
    shieldRatio: 0,
    unlockLevel: 5,
    requiredForm: 1,
  },
  {
    id: 'lente_espectral',
    nameKey: 'e22.pixel.functions.lenteEspectral.name',
    descriptionKey: 'e22.pixel.functions.lenteEspectral.description',
    kind: 'attack_pierce',
    tokenCost: 3,
    cooldownTurns: 2,
    baseDamage: 48,
    healAmount: 0,
    tokenGain: 1,
    shieldRatio: 0,
    unlockLevel: 11,
    requiredForm: 2,
  },
  {
    id: 'mosaico_total',
    nameKey: 'e22.pixel.functions.mosaicoTotal.name',
    descriptionKey: 'e22.pixel.functions.mosaicoTotal.description',
    kind: 'defense_heal',
    tokenCost: 4,
    cooldownTurns: 3,
    baseDamage: 46,
    healAmount: 26,
    tokenGain: 0,
    shieldRatio: 0.5,
    unlockLevel: 21,
    requiredForm: 3,
  },
] as const;

export const PIXEL_FUNCTIONS_FORM_1: readonly CompanionFunctionDef[] =
  PIXEL_FUNCTIONS_ALL.filter((fn) => fn.unlockLevel === 1 && fn.requiredForm === 1);

export const PIXEL_SPECIES: CompanionSpeciesDef = {
  id: 'pixel',
  nameKey: 'e22.pixel.name',
  domain: 'perception',
  domainKey: 'e22.domains.perception',
  titleKey: 'e22.pixel.title',
  descriptionKey: 'e22.pixel.description',
  minigameId: 'patron_perdido',
  minigameNameKey: 'e22.minigame.patron.title',
  baseIntegrity: 82,
  integrityPerLevel: 5,
  maxTokens: 6,
  initialTokens: 3,
  functions: PIXEL_FUNCTIONS_ALL,
  form1Functions: PIXEL_FUNCTIONS_FORM_1,
};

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
  functions: NIMBO_FUNCTIONS_ALL,
  form1Functions: NIMBO_FUNCTIONS_FORM_1,
};

export const COMPANION_CATALOG: Readonly<
  Partial<Record<PrimaryAgentSlug, CompanionSpeciesDef>>
> = {
  nimbo: NIMBO_SPECIES,
  pixel: PIXEL_SPECIES,
};

export function getCompanionSpecies(id: PrimaryAgentSlug): CompanionSpeciesDef {
  return COMPANION_CATALOG[id] ?? NIMBO_SPECIES;
}

export function getUnlockedFunctionsForCompanion(
  id: PrimaryAgentSlug,
  level: number,
  form: CompanionForm
): readonly CompanionFunctionDef[] {
  const species = getCompanionSpecies(id);
  return species.functions.filter(
    (fn) => level >= fn.unlockLevel && form >= fn.requiredForm
  );
}

export function getDefaultEquippedFunctionIds(
  id: PrimaryAgentSlug,
  level: number,
  form: CompanionForm
): readonly string[] {
  const limit = EQUIPPED_FUNCTIONS_BY_FORM[form];
  const unlocked = getUnlockedFunctionsForCompanion(id, level, form);
  return unlocked.slice(0, limit).map((fn) => fn.id);
}

export function resolveEquippedFunctions(
  id: PrimaryAgentSlug,
  level: number,
  form: CompanionForm,
  equippedIds?: readonly string[]
): readonly CompanionFunctionDef[] {
  const limit = EQUIPPED_FUNCTIONS_BY_FORM[form];
  const unlocked = getUnlockedFunctionsForCompanion(id, level, form);
  if (!equippedIds || equippedIds.length === 0) {
    return unlocked.slice(0, limit);
  }
  const unlockedMap = new Map(unlocked.map((fn) => [fn.id, fn] as const));
  const resolved: CompanionFunctionDef[] = [];
  for (const fnId of equippedIds) {
    const def = unlockedMap.get(fnId);
    if (def && !resolved.some((r) => r.id === def.id)) {
      resolved.push(def);
      if (resolved.length >= limit) {
        break;
      }
    }
  }
  if (resolved.length === 0) {
    return unlocked.slice(0, limit);
  }
  return resolved;
}

export function getEquippedFunctionsForCompanion(
  id: PrimaryAgentSlug,
  form: CompanionForm = 1
): readonly CompanionFunctionDef[] {
  const limit = EQUIPPED_FUNCTIONS_BY_FORM[form];
  const species = getCompanionSpecies(id);
  return species.functions.filter((fn) => fn.requiredForm <= form).slice(0, limit);
}
