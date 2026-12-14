/**
 * Distinct Cozy Low Poly Village House Archetypes for Aldea Brisa (Stage 2).
 *
 * Maps Aldea Brisa's 5 distinct village house plots onto the new Stage 2
 * `cozyHouseArchetypes.ts` catalog ("Aldea Brisa · Casas") with 9-point adaptive
 * terrain grounding — all batched into ONE vertex-colored matte mesh (+0 extra DC).
 */

import {
  appendCozyHouseArchetype,
  type CozyHouseArchetypeId,
} from './cozyHouseArchetypes';
import { type VillageArchitectureBuckets } from './dioramaProps';

export type AldeaHouseArchetype =
  | 'mito_cottage'
  | 'two_story_mirador'
  | 'artisan_workshop'
  | 'garden_pergola'
  | 'l_shaped_courtyard';

export interface AldeaHousePalette {
  readonly wall: string;
  readonly wallUpper?: string;
  readonly roof: string;
  readonly roofTrim: string;
  readonly shutter: string;
  readonly accentA?: string;
  readonly accentB?: string;
}

export interface AldeaDistinctHouseSpec {
  readonly id: string;
  readonly archetype: AldeaHouseArchetype;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly palette: AldeaHousePalette;
  readonly groundHeightAt?: (wx: number, wz: number) => number;
}

export const ALDEA_HOUSE_PALETTES: Readonly<
  Record<AldeaHouseArchetype, AldeaHousePalette>
> = {
  mito_cottage: {
    wall: '#f6ebd4',
    roof: '#cf6440',
    roofTrim: '#a6452a',
    shutter: '#4b7a3d',
  },
  two_story_mirador: {
    wall: '#f3ead2',
    wallUpper: '#f6ebd4',
    roof: '#7ea437',
    roofTrim: '#587824',
    shutter: '#4b7a3d',
    accentA: '#e66c8e',
  },
  artisan_workshop: {
    wall: '#f5ebd6',
    roof: '#469087',
    roofTrim: '#2d6862',
    shutter: '#3d7470',
    accentA: '#f6ebd4',
    accentB: '#d9b152',
  },
  garden_pergola: {
    wall: '#f7eedb',
    wallUpper: '#f6ebd4',
    roof: '#dfb159',
    roofTrim: '#b88a3a',
    shutter: '#4b7a3d',
    accentA: '#9b73d6',
  },
  l_shaped_courtyard: {
    wall: '#efe0c2',
    roof: '#4e6791',
    roofTrim: '#36496b',
    shutter: '#4b7a3d',
    accentA: '#4f7f44',
    accentB: '#f2c844',
  },
};

const ALDEA_TO_COZY_HOUSE_ARCHETYPE: Readonly<
  Record<AldeaHouseArchetype, CozyHouseArchetypeId>
> = {
  mito_cottage: 'casa_protagonista',
  two_story_mirador: 'casa_balcon',
  artisan_workshop: 'casa_esquina',
  garden_pergola: 'casa_jardin',
  l_shaped_courtyard: 'casa_familiar',
};

/**
 * Dispatcher appending any of the 5 distinct Aldea Brisa house archetypes into shared
 * village architecture buckets using the Stage 2 Cozy Low Poly house catalog and
 * 9-point adaptive terrain grounding (zero floating plinths or stairs).
 */
export function appendDistinctAldeaHouse(
  buckets: VillageArchitectureBuckets,
  spec: AldeaDistinctHouseSpec
): void {
  const cozyArchetype = ALDEA_TO_COZY_HOUSE_ARCHETYPE[spec.archetype];
  const targetBucket = buckets.coloredArch ?? buckets.wall;
  appendCozyHouseArchetype(targetBucket, {
    archetype: cozyArchetype,
    x: spec.x,
    z: spec.z,
    rotY: spec.rotY,
    groundHeightAt: spec.groundHeightAt ?? (() => spec.y),
  });
}
