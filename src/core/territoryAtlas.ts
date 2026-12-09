/**
 * Canonical 5-Territory, 26-Location Archipelago Atlas — Stage E24 (PLAN_MAESTRO §10 & §11).
 *
 * Distribution (exact canon):
 * - Territorios de Brisa (5)
 * - Tierras Centrales (6)
 * - Cordillera Celeste (5)
 * - Tierras del Umbral (6)
 * - Tierras del Silencio (4)
 * Total = 26 locations, 100% symmetric & BFS-connected from `aldea_brisa_plaza`.
 */

import type { E23MinigameId } from './primaryMinigames';
import type { PrimaryAgentSlug } from './saveMigrations';

export type TerritoryId =
  | 'territorios_brisa'
  | 'tierras_centrales'
  | 'cordillera_celeste'
  | 'tierras_umbral'
  | 'tierras_silencio';

export type TerritoryBiomeKind =
  | 'breeze_plaza'
  | 'vector_peaks'
  | 'glacial_valley'
  | 'thermo_forge'
  | 'synaptic_isle'
  | 'fractal_garden'
  | 'silence_citadel';

export type ExtendedWorldZoneId =
  // 1. Territorios de Brisa (5)
  | 'aldea_brisa_casa'
  | 'aldea_brisa_plaza'
  | 'sendero_cristales'
  | 'bosque_datos'
  | 'plaza_ciencia'
  // 2. Tierras Centrales (6)
  | 'puerto_nube'
  | 'montanas_vectoriales'
  | 'archivo_vivo'
  | 'puente_vectores'
  | 'isla_termodinamica'
  | 'observatorio_central'
  // 3. Cordillera Celeste (5)
  | 'paso_viento_alto'
  | 'valle_glacial'
  | 'mirador_estelar'
  | 'cumbre_ecos'
  | 'santuario_cristal'
  // 4. Tierras del Umbral (6)
  | 'puerta_umbral'
  | 'isla_sinaptica'
  | 'jardin_fractal'
  | 'laberinto_seniales'
  | 'torre_resonancia'
  | 'crucero_nexo'
  // 5. Tierras del Silencio (4)
  | 'borde_silencio'
  | 'mar_bruma'
  | 'ciudadela_nexo'
  | 'nucleo_origen';

export interface TerritoryDef {
  readonly id: TerritoryId;
  readonly nameKey: string;
  readonly expectedCount: number;
  readonly accentHex: string;
}

export const TERRITORIES_CATALOG: readonly TerritoryDef[] = [
  {
    id: 'territorios_brisa',
    nameKey: 'e24.territories.territorios_brisa',
    expectedCount: 5,
    accentHex: '#4ea864',
  },
  {
    id: 'tierras_centrales',
    nameKey: 'e24.territories.tierras_centrales',
    expectedCount: 6,
    accentHex: '#d97742',
  },
  {
    id: 'cordillera_celeste',
    nameKey: 'e24.territories.cordillera_celeste',
    expectedCount: 5,
    accentHex: '#5b8ec9',
  },
  {
    id: 'tierras_umbral',
    nameKey: 'e24.territories.tierras_umbral',
    expectedCount: 6,
    accentHex: '#7c5cbf',
  },
  {
    id: 'tierras_silencio',
    nameKey: 'e24.territories.tierras_silencio',
    expectedCount: 4,
    accentHex: '#4b5563',
  },
] as const;

export interface LocationDossier {
  readonly id: ExtendedWorldZoneId;
  readonly territoryId: TerritoryId;
  readonly biome: TerritoryBiomeKind;
  readonly handcrafted: boolean;
  readonly nameKey: string;
  readonly subtitleKey: string;
  readonly connectedZones: readonly ExtendedWorldZoneId[];
  readonly seed: number;
  readonly primaryEncounterId?: PrimaryAgentSlug;
  readonly minigameId?: E23MinigameId;
}

export const TERRITORY_LOCATION_DOSSIERS: readonly LocationDossier[] = [
  // --- 1. TERRITORIOS DE BRISA (5) ---
  {
    id: 'aldea_brisa_casa',
    territoryId: 'territorios_brisa',
    biome: 'breeze_plaza',
    handcrafted: true,
    nameKey: 'sceneManager.zones.aldea_brisa_casa.name',
    subtitleKey: 'sceneManager.zones.aldea_brisa_casa.subtitle',
    connectedZones: ['aldea_brisa_plaza'],
    seed: 101,
  },
  {
    id: 'aldea_brisa_plaza',
    territoryId: 'territorios_brisa',
    biome: 'breeze_plaza',
    handcrafted: true,
    nameKey: 'sceneManager.zones.aldea_brisa_plaza.name',
    subtitleKey: 'sceneManager.zones.aldea_brisa_plaza.subtitle',
    connectedZones: ['aldea_brisa_casa', 'sendero_cristales', 'plaza_ciencia'],
    seed: 102,
  },
  {
    id: 'sendero_cristales',
    territoryId: 'territorios_brisa',
    biome: 'breeze_plaza',
    handcrafted: true,
    nameKey: 'sceneManager.zones.sendero_cristales.name',
    subtitleKey: 'sceneManager.zones.sendero_cristales.subtitle',
    connectedZones: ['aldea_brisa_plaza', 'bosque_datos'],
    seed: 103,
    primaryEncounterId: 'nimbo',
  },
  {
    id: 'bosque_datos',
    territoryId: 'territorios_brisa',
    biome: 'breeze_plaza',
    handcrafted: true,
    nameKey: 'e22.world.bosqueDatos.name',
    subtitleKey: 'e22.world.bosqueDatos.subtitle',
    connectedZones: ['sendero_cristales'],
    seed: 104,
    primaryEncounterId: 'pixel',
  },
  {
    id: 'plaza_ciencia',
    territoryId: 'territorios_brisa',
    biome: 'breeze_plaza',
    handcrafted: false,
    nameKey: 'e24.locations.plaza_ciencia.name',
    subtitleKey: 'e24.locations.plaza_ciencia.subtitle',
    connectedZones: ['aldea_brisa_plaza', 'puerto_nube'],
    seed: 105,
  },

  // --- 2. TIERRAS CENTRALES (6) ---
  {
    id: 'puerto_nube',
    territoryId: 'tierras_centrales',
    biome: 'vector_peaks',
    handcrafted: false,
    nameKey: 'e24.locations.puerto_nube.name',
    subtitleKey: 'e24.locations.puerto_nube.subtitle',
    connectedZones: ['plaza_ciencia', 'montanas_vectoriales', 'archivo_vivo'],
    seed: 201,
  },
  {
    id: 'montanas_vectoriales',
    territoryId: 'tierras_centrales',
    biome: 'vector_peaks',
    handcrafted: false,
    nameKey: 'e24.locations.montanas_vectoriales.name',
    subtitleKey: 'e24.locations.montanas_vectoriales.subtitle',
    connectedZones: ['puerto_nube', 'puente_vectores'],
    seed: 202,
    primaryEncounterId: 'vector',
    minigameId: 'laboratorio_trayectorias',
  },
  {
    id: 'archivo_vivo',
    territoryId: 'tierras_centrales',
    biome: 'breeze_plaza',
    handcrafted: false,
    nameKey: 'e24.locations.archivo_vivo.name',
    subtitleKey: 'e24.locations.archivo_vivo.subtitle',
    connectedZones: ['puerto_nube', 'observatorio_central'],
    seed: 203,
  },
  {
    id: 'puente_vectores',
    territoryId: 'tierras_centrales',
    biome: 'vector_peaks',
    handcrafted: false,
    nameKey: 'e24.locations.puente_vectores.name',
    subtitleKey: 'e24.locations.puente_vectores.subtitle',
    connectedZones: ['montanas_vectoriales', 'isla_termodinamica'],
    seed: 204,
  },
  {
    id: 'isla_termodinamica',
    territoryId: 'tierras_centrales',
    biome: 'thermo_forge',
    handcrafted: false,
    nameKey: 'e24.locations.isla_termodinamica.name',
    subtitleKey: 'e24.locations.isla_termodinamica.subtitle',
    connectedZones: ['puente_vectores', 'observatorio_central'],
    seed: 205,
    primaryEncounterId: 'lumo',
    minigameId: 'equilibrio_recursos',
  },
  {
    id: 'observatorio_central',
    territoryId: 'tierras_centrales',
    biome: 'thermo_forge',
    handcrafted: false,
    nameKey: 'e24.locations.observatorio_central.name',
    subtitleKey: 'e24.locations.observatorio_central.subtitle',
    connectedZones: ['archivo_vivo', 'isla_termodinamica', 'paso_viento_alto'],
    seed: 206,
  },

  // --- 3. CORDILLERA CELESTE (5) ---
  {
    id: 'paso_viento_alto',
    territoryId: 'cordillera_celeste',
    biome: 'glacial_valley',
    handcrafted: false,
    nameKey: 'e24.locations.paso_viento_alto.name',
    subtitleKey: 'e24.locations.paso_viento_alto.subtitle',
    connectedZones: ['observatorio_central', 'valle_glacial'],
    seed: 301,
  },
  {
    id: 'valle_glacial',
    territoryId: 'cordillera_celeste',
    biome: 'glacial_valley',
    handcrafted: false,
    nameKey: 'e24.locations.valle_glacial.name',
    subtitleKey: 'e24.locations.valle_glacial.subtitle',
    connectedZones: ['paso_viento_alto', 'mirador_estelar'],
    seed: 302,
    primaryEncounterId: 'crono',
    minigameId: 'siguiente_instante',
  },
  {
    id: 'mirador_estelar',
    territoryId: 'cordillera_celeste',
    biome: 'glacial_valley',
    handcrafted: false,
    nameKey: 'e24.locations.mirador_estelar.name',
    subtitleKey: 'e24.locations.mirador_estelar.subtitle',
    connectedZones: ['valle_glacial', 'cumbre_ecos'],
    seed: 303,
  },
  {
    id: 'cumbre_ecos',
    territoryId: 'cordillera_celeste',
    biome: 'glacial_valley',
    handcrafted: false,
    nameKey: 'e24.locations.cumbre_ecos.name',
    subtitleKey: 'e24.locations.cumbre_ecos.subtitle',
    connectedZones: ['mirador_estelar', 'santuario_cristal'],
    seed: 304,
  },
  {
    id: 'santuario_cristal',
    territoryId: 'cordillera_celeste',
    biome: 'glacial_valley',
    handcrafted: false,
    nameKey: 'e24.locations.santuario_cristal.name',
    subtitleKey: 'e24.locations.santuario_cristal.subtitle',
    connectedZones: ['cumbre_ecos', 'puerta_umbral'],
    seed: 305,
  },

  // --- 4. TIERRAS DEL UMBRAL (6) ---
  {
    id: 'puerta_umbral',
    territoryId: 'tierras_umbral',
    biome: 'synaptic_isle',
    handcrafted: false,
    nameKey: 'e24.locations.puerta_umbral.name',
    subtitleKey: 'e24.locations.puerta_umbral.subtitle',
    connectedZones: ['santuario_cristal', 'isla_sinaptica', 'laberinto_seniales'],
    seed: 401,
  },
  {
    id: 'isla_sinaptica',
    territoryId: 'tierras_umbral',
    biome: 'synaptic_isle',
    handcrafted: false,
    nameKey: 'e24.locations.isla_sinaptica.name',
    subtitleKey: 'e24.locations.isla_sinaptica.subtitle',
    connectedZones: ['puerta_umbral', 'jardin_fractal'],
    seed: 402,
    primaryEncounterId: 'nodo',
    minigameId: 'red_logica',
  },
  {
    id: 'jardin_fractal',
    territoryId: 'tierras_umbral',
    biome: 'fractal_garden',
    handcrafted: false,
    nameKey: 'e24.locations.jardin_fractal.name',
    subtitleKey: 'e24.locations.jardin_fractal.subtitle',
    connectedZones: ['isla_sinaptica', 'torre_resonancia'],
    seed: 403,
    primaryEncounterId: 'prisma',
    minigameId: 'descenso_error',
  },
  {
    id: 'laberinto_seniales',
    territoryId: 'tierras_umbral',
    biome: 'synaptic_isle',
    handcrafted: false,
    nameKey: 'e24.locations.laberinto_seniales.name',
    subtitleKey: 'e24.locations.laberinto_seniales.subtitle',
    connectedZones: ['puerta_umbral', 'torre_resonancia'],
    seed: 404,
  },
  {
    id: 'torre_resonancia',
    territoryId: 'tierras_umbral',
    biome: 'fractal_garden',
    handcrafted: false,
    nameKey: 'e24.locations.torre_resonancia.name',
    subtitleKey: 'e24.locations.torre_resonancia.subtitle',
    connectedZones: ['jardin_fractal', 'laberinto_seniales', 'crucero_nexo'],
    seed: 405,
  },
  {
    id: 'crucero_nexo',
    territoryId: 'tierras_umbral',
    biome: 'fractal_garden',
    handcrafted: false,
    nameKey: 'e24.locations.crucero_nexo.name',
    subtitleKey: 'e24.locations.crucero_nexo.subtitle',
    connectedZones: ['torre_resonancia', 'borde_silencio'],
    seed: 406,
  },

  // --- 5. TIERRAS DEL SILENCIO (4) ---
  {
    id: 'borde_silencio',
    territoryId: 'tierras_silencio',
    biome: 'silence_citadel',
    handcrafted: false,
    nameKey: 'e24.locations.borde_silencio.name',
    subtitleKey: 'e24.locations.borde_silencio.subtitle',
    connectedZones: ['crucero_nexo', 'mar_bruma'],
    seed: 501,
  },
  {
    id: 'mar_bruma',
    territoryId: 'tierras_silencio',
    biome: 'silence_citadel',
    handcrafted: false,
    nameKey: 'e24.locations.mar_bruma.name',
    subtitleKey: 'e24.locations.mar_bruma.subtitle',
    connectedZones: ['borde_silencio', 'ciudadela_nexo'],
    seed: 502,
  },
  {
    id: 'ciudadela_nexo',
    territoryId: 'tierras_silencio',
    biome: 'silence_citadel',
    handcrafted: false,
    nameKey: 'e24.locations.ciudadela_nexo.name',
    subtitleKey: 'e24.locations.ciudadela_nexo.subtitle',
    connectedZones: ['mar_bruma', 'nucleo_origen'],
    seed: 503,
  },
  {
    id: 'nucleo_origen',
    territoryId: 'tierras_silencio',
    biome: 'silence_citadel',
    handcrafted: false,
    nameKey: 'e24.locations.nucleo_origen.name',
    subtitleKey: 'e24.locations.nucleo_origen.subtitle',
    connectedZones: ['ciudadela_nexo'],
    seed: 504,
  },
] as const;

export const ALL_WORLD_ZONE_IDS: readonly ExtendedWorldZoneId[] =
  TERRITORY_LOCATION_DOSSIERS.map((d) => d.id);

export const LOCATION_DOSSIER_BY_ID: Readonly<
  Record<ExtendedWorldZoneId, LocationDossier>
> = Object.fromEntries(
  TERRITORY_LOCATION_DOSSIERS.map((d) => [d.id, d] as const)
) as Readonly<Record<ExtendedWorldZoneId, LocationDossier>>;

export function getLocationDossier(id: ExtendedWorldZoneId): LocationDossier {
  return LOCATION_DOSSIER_BY_ID[id];
}

export function getLocationsByTerritory(
  territoryId: TerritoryId
): readonly LocationDossier[] {
  return TERRITORY_LOCATION_DOSSIERS.filter((d) => d.territoryId === territoryId);
}

export function validateTerritoryAtlas(): {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly totalLocations: number;
} {
  const errors: string[] = [];
  if (TERRITORY_LOCATION_DOSSIERS.length !== 26) {
    errors.push(
      `Expected 26 canonical locations, got ${TERRITORY_LOCATION_DOSSIERS.length}`
    );
  }

  for (const territory of TERRITORIES_CATALOG) {
    const count = getLocationsByTerritory(territory.id).length;
    if (count !== territory.expectedCount) {
      errors.push(
        `Territory ${territory.id} expected ${territory.expectedCount} locations, got ${count}`
      );
    }
  }

  // Symmetric edges
  for (const loc of TERRITORY_LOCATION_DOSSIERS) {
    for (const target of loc.connectedZones) {
      const peer = LOCATION_DOSSIER_BY_ID[target];
      if (!peer) {
        errors.push(`Zone ${loc.id} connects to unknown zone ${target}`);
      } else if (!peer.connectedZones.includes(loc.id)) {
        errors.push(`Asymmetric connection: ${loc.id} -> ${target}`);
      }
    }
  }

  // BFS reachability from aldea_brisa_plaza
  const visited = new Set<ExtendedWorldZoneId>();
  const queue: ExtendedWorldZoneId[] = ['aldea_brisa_plaza'];
  visited.add('aldea_brisa_plaza');
  while (queue.length > 0) {
    const cur = queue.shift();
    if (!cur) break;
    const dossier = LOCATION_DOSSIER_BY_ID[cur];
    for (const nxt of dossier.connectedZones) {
      if (!visited.has(nxt)) {
        visited.add(nxt);
        queue.push(nxt);
      }
    }
  }
  if (visited.size !== TERRITORY_LOCATION_DOSSIERS.length) {
    errors.push(
      `Disconnected archipelago: reached ${visited.size}/${TERRITORY_LOCATION_DOSSIERS.length} zones`
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    totalLocations: TERRITORY_LOCATION_DOSSIERS.length,
  };
}
