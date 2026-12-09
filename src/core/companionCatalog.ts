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
export const TOTAL_CANONICAL_FORMS = 21;

export const ALL_PRIMARY_AGENT_IDS: readonly PrimaryAgentSlug[] = [
  'nimbo',
  'pixel',
  'vector',
  'crono',
  'lumo',
  'nodo',
  'prisma',
] as const;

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

function makeSixFunctions(
  slug: string,
  spec: readonly [
    readonly [
      string,
      string,
      CompanionFunctionKind,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      CompanionForm,
    ],
    readonly [
      string,
      string,
      CompanionFunctionKind,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      CompanionForm,
    ],
    readonly [
      string,
      string,
      CompanionFunctionKind,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      CompanionForm,
    ],
    readonly [
      string,
      string,
      CompanionFunctionKind,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      CompanionForm,
    ],
    readonly [
      string,
      string,
      CompanionFunctionKind,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      CompanionForm,
    ],
    readonly [
      string,
      string,
      CompanionFunctionKind,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      CompanionForm,
    ],
  ]
): readonly CompanionFunctionDef[] {
  return spec.map(
    ([
      id,
      key,
      kind,
      tokenCost,
      cooldownTurns,
      baseDamage,
      healAmount,
      tokenGain,
      shieldRatio,
      unlockLevel,
      requiredForm,
    ]) => ({
      id,
      nameKey: `e23.primaries.${slug}.functions.${key}.name`,
      descriptionKey: `e23.primaries.${slug}.functions.${key}.description`,
      kind,
      tokenCost,
      cooldownTurns,
      baseDamage,
      healAmount,
      tokenGain,
      shieldRatio,
      unlockLevel,
      requiredForm,
    })
  );
}

export const VECTOR_FUNCTIONS_ALL = makeSixFunctions('vector', [
  ['impulso_lineal', 'f1', 'attack_charge', 0, 0, 19, 0, 2, 0, 1, 1],
  ['corte_vectorial', 'f2', 'attack_pierce', 2, 1, 37, 0, 0, 0, 1, 1],
  ['guardia_inercial', 'f3', 'defense_heal', 2, 2, 0, 22, 0, 0.45, 1, 1],
  ['giro_cinematica', 'f4', 'attack_charge', 1, 1, 26, 0, 1, 0, 5, 1],
  ['salto_trayectoria', 'f5', 'attack_pierce', 3, 2, 50, 0, 1, 0, 11, 2],
  ['catapulta_absoluta', 'f6', 'defense_heal', 4, 3, 48, 26, 0, 0.5, 21, 3],
]);

export const VECTOR_SPECIES: CompanionSpeciesDef = {
  id: 'vector',
  nameKey: 'e23.primaries.vector.name',
  domain: 'action',
  domainKey: 'e23.domains.action',
  titleKey: 'e23.primaries.vector.title',
  descriptionKey: 'e23.primaries.vector.description',
  minigameId: 'laboratorio_trayectorias',
  minigameNameKey: 'e23.minigames.laboratorio_trayectorias.title',
  baseIntegrity: 88,
  integrityPerLevel: 5,
  maxTokens: 6,
  initialTokens: 3,
  functions: VECTOR_FUNCTIONS_ALL,
  form1Functions: VECTOR_FUNCTIONS_ALL.slice(0, 3),
};

export const CRONO_FUNCTIONS_ALL = makeSixFunctions('crono', [
  ['eco_temporal', 'f1', 'attack_charge', 0, 0, 17, 0, 2, 0, 1, 1],
  ['prevision_exacta', 'f2', 'attack_pierce', 2, 1, 35, 0, 0, 0, 1, 1],
  ['bucle_calma', 'f3', 'defense_heal', 2, 2, 0, 26, 0, 0.45, 1, 1],
  ['marca_instante', 'f4', 'attack_charge', 1, 1, 24, 0, 1, 0, 5, 1],
  ['ventana_futura', 'f5', 'attack_pierce', 3, 2, 46, 0, 1, 0, 11, 2],
  ['sintesis_crono', 'f6', 'defense_heal', 4, 3, 44, 32, 0, 0.5, 21, 3],
]);

export const CRONO_SPECIES: CompanionSpeciesDef = {
  id: 'crono',
  nameKey: 'e23.primaries.crono.name',
  domain: 'memory',
  domainKey: 'e23.domains.memory',
  titleKey: 'e23.primaries.crono.title',
  descriptionKey: 'e23.primaries.crono.description',
  minigameId: 'siguiente_instante',
  minigameNameKey: 'e23.minigames.siguiente_instante.title',
  baseIntegrity: 84,
  integrityPerLevel: 5,
  maxTokens: 6,
  initialTokens: 3,
  functions: CRONO_FUNCTIONS_ALL,
  form1Functions: CRONO_FUNCTIONS_ALL.slice(0, 3),
};

export const LUMO_FUNCTIONS_ALL = makeSixFunctions('lumo', [
  ['chispa_termica', 'f1', 'attack_charge', 0, 0, 18, 0, 2, 0, 1, 1],
  ['descarga_flujo', 'f2', 'attack_pierce', 2, 1, 36, 0, 0, 0, 1, 1],
  ['celda_equilibrio', 'f3', 'defense_heal', 2, 2, 0, 25, 0, 0.45, 1, 1],
  ['pulso_dinamo', 'f4', 'attack_charge', 1, 1, 25, 0, 1, 0, 5, 1],
  ['sobrecarga_estable', 'f5', 'attack_pierce', 3, 2, 49, 0, 1, 0, 11, 2],
  ['reactor_armonico', 'f6', 'defense_heal', 4, 3, 46, 30, 0, 0.5, 21, 3],
]);

export const LUMO_SPECIES: CompanionSpeciesDef = {
  id: 'lumo',
  nameKey: 'e23.primaries.lumo.name',
  domain: 'energy',
  domainKey: 'e23.domains.energy',
  titleKey: 'e23.primaries.lumo.title',
  descriptionKey: 'e23.primaries.lumo.description',
  minigameId: 'equilibrio_recursos',
  minigameNameKey: 'e23.minigames.equilibrio_recursos.title',
  baseIntegrity: 86,
  integrityPerLevel: 5,
  maxTokens: 6,
  initialTokens: 3,
  functions: LUMO_FUNCTIONS_ALL,
  form1Functions: LUMO_FUNCTIONS_ALL.slice(0, 3),
};

export const NODO_FUNCTIONS_ALL = makeSixFunctions('nodo', [
  ['enlace_claro', 'f1', 'attack_charge', 0, 0, 17, 0, 2, 0, 1, 1],
  ['deduccion_pura', 'f2', 'attack_pierce', 2, 1, 36, 0, 0, 0, 1, 1],
  ['malla_defensiva', 'f3', 'defense_heal', 2, 2, 0, 22, 0, 0.5, 1, 1],
  ['puente_logico', 'f4', 'attack_charge', 1, 1, 24, 0, 1, 0, 5, 1],
  ['inferencia_critica', 'f5', 'attack_pierce', 3, 2, 48, 0, 1, 0, 11, 2],
  ['grafo_maestro', 'f6', 'defense_heal', 4, 3, 45, 28, 0, 0.5, 21, 3],
]);

export const NODO_SPECIES: CompanionSpeciesDef = {
  id: 'nodo',
  nameKey: 'e23.primaries.nodo.name',
  domain: 'reasoning',
  domainKey: 'e23.domains.reasoning',
  titleKey: 'e23.primaries.nodo.title',
  descriptionKey: 'e23.primaries.nodo.description',
  minigameId: 'red_logica',
  minigameNameKey: 'e23.minigames.red_logica.title',
  baseIntegrity: 84,
  integrityPerLevel: 5,
  maxTokens: 6,
  initialTokens: 3,
  functions: NODO_FUNCTIONS_ALL,
  form1Functions: NODO_FUNCTIONS_ALL.slice(0, 3),
};

export const PRISMA_FUNCTIONS_ALL = makeSixFunctions('prisma', [
  ['ajuste_fino', 'f1', 'attack_charge', 0, 0, 18, 0, 2, 0, 1, 1],
  ['gradiente_focal', 'f2', 'attack_pierce', 2, 1, 35, 0, 0, 0, 1, 1],
  ['reflejo_adaptativo', 'f3', 'defense_heal', 2, 2, 0, 25, 0, 0.5, 1, 1],
  ['iteracion_rapida', 'f4', 'attack_charge', 1, 1, 25, 0, 1, 0, 5, 1],
  ['convergencia_luz', 'f5', 'attack_pierce', 3, 2, 47, 0, 1, 0, 11, 2],
  ['espectro_optimo', 'f6', 'defense_heal', 4, 3, 47, 30, 0, 0.55, 21, 3],
]);

export const PRISMA_SPECIES: CompanionSpeciesDef = {
  id: 'prisma',
  nameKey: 'e23.primaries.prisma.name',
  domain: 'learning',
  domainKey: 'e23.domains.learning',
  titleKey: 'e23.primaries.prisma.title',
  descriptionKey: 'e23.primaries.prisma.description',
  minigameId: 'descenso_error',
  minigameNameKey: 'e23.minigames.descenso_error.title',
  baseIntegrity: 86,
  integrityPerLevel: 5,
  maxTokens: 6,
  initialTokens: 3,
  functions: PRISMA_FUNCTIONS_ALL,
  form1Functions: PRISMA_FUNCTIONS_ALL.slice(0, 3),
};

export const COMPANION_CATALOG: Readonly<Record<PrimaryAgentSlug, CompanionSpeciesDef>> =
  {
    nimbo: NIMBO_SPECIES,
    pixel: PIXEL_SPECIES,
    vector: VECTOR_SPECIES,
    crono: CRONO_SPECIES,
    lumo: LUMO_SPECIES,
    nodo: NODO_SPECIES,
    prisma: PRISMA_SPECIES,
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
