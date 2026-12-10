import type { ZoneTrigger } from './worldCollision';
import type { WorldZoneId } from './worldManifest';

export type PortalAudioProfile = 'abandoned_bridge' | 'forest_crystal' | 'village_breeze';

export type ZoneAtmosphereProfile =
  'village_breeze' | 'interior_warm' | 'forest_magic' | 'island_heights';

export type PortalSoundEventKind =
  | 'inspect_abandoned_portal'
  | 'travel_forest_portal'
  | 'travel_standard_portal'
  | 'inspect_generic';

export interface SpatialAudioEmitter {
  readonly id: string;
  readonly zoneId: WorldZoneId;
  readonly profile: PortalAudioProfile;
  readonly x: number;
  readonly z: number;
  readonly innerRadius: number;
  readonly outerRadius: number;
  readonly baseWeight: number;
}

export interface AudioListenerState {
  readonly zoneId: WorldZoneId;
  readonly x: number;
  readonly z: number;
  readonly cameraYaw: number;
  /** Optional 0..1 dynamic procedural rain intensity from weather system. */
  readonly rainIntensity?: number;
}

export interface AudioVolumePreferences {
  readonly masterVolume: number;
  readonly musicVolume: number;
  readonly sfxVolume: number;
  readonly muted: boolean;
}

export interface AudioBusGains {
  readonly master: number;
  readonly ambience: number;
  readonly sfx: number;
}

export interface SpatialChannelState {
  readonly activeEmitterId: string | null;
  readonly proximity: number;
  readonly pan: number;
  readonly distance: number;
}

export interface ZoneAtmosphereWeights {
  readonly villageBreeze: number;
  readonly interiorWarm: number;
  readonly forestMagic: number;
  readonly islandHeights: number;
}

export interface WeatherAudioWeights {
  readonly rainOutdoor: number;
  readonly rainIndoorMuffled: number;
  readonly dropletChance: number;
}

export interface SpatialAudioMixSnapshot {
  readonly zoneId: WorldZoneId;
  readonly atmosphereProfile: ZoneAtmosphereProfile;
  readonly atmosphereWeights: ZoneAtmosphereWeights;
  readonly weatherAudio: WeatherAudioWeights;
  readonly abandonedPortal: SpatialChannelState;
  readonly forestPortal: SpatialChannelState;
  readonly villagePortal: SpatialChannelState;
  readonly busGains: AudioBusGains;
}

/**
 * Spatial audio emitters anchored to the exact 3D world coordinates of the
 * abandoned bridge ruin, magical forest portals, and resonant crystal landmarks.
 */
export const SPATIAL_AUDIO_EMITTERS: readonly SpatialAudioEmitter[] = [
  // Aldea Brisa Plaza
  {
    id: 'bridge_abandoned_science',
    zoneId: 'aldea_brisa_plaza',
    profile: 'abandoned_bridge',
    x: -2.0,
    z: 21.0,
    innerRadius: 2.8,
    outerRadius: 12.5,
    baseWeight: 1.0,
  },
  {
    id: 'forest_to_sendero',
    zoneId: 'aldea_brisa_plaza',
    profile: 'forest_crystal',
    x: -9.6,
    z: -13.8,
    innerRadius: 2.8,
    outerRadius: 13.0,
    baseWeight: 1.0,
  },
  {
    id: 'portal_plaza_to_ciencia',
    zoneId: 'aldea_brisa_plaza',
    profile: 'village_breeze',
    x: 2.6,
    z: 18.8,
    innerRadius: 2.0,
    outerRadius: 8.0,
    baseWeight: 0.45,
  },

  // Sendero de los Cristales (Bosque de Aldea Brisa)
  {
    id: 'portal_sendero_to_bosque',
    zoneId: 'sendero_cristales',
    profile: 'forest_crystal',
    x: -11.2,
    z: 4.8,
    innerRadius: 2.8,
    outerRadius: 13.0,
    baseWeight: 1.0,
  },
  {
    id: 'portal_sendero_to_plaza',
    zoneId: 'sendero_cristales',
    profile: 'village_breeze',
    x: -5.0,
    z: 12.6,
    innerRadius: 2.4,
    outerRadius: 10.5,
    baseWeight: 0.72,
  },
  {
    id: 'sendero_crystal_cave',
    zoneId: 'sendero_cristales',
    profile: 'forest_crystal',
    x: 10.2,
    z: -5.0,
    innerRadius: 2.6,
    outerRadius: 10.5,
    baseWeight: 0.78,
  },

  // Bosque de Datos
  {
    id: 'portal_bosque_to_sendero',
    zoneId: 'bosque_datos',
    profile: 'forest_crystal',
    x: -5.2,
    z: 12.6,
    innerRadius: 2.8,
    outerRadius: 13.5,
    baseWeight: 1.0,
  },
  {
    id: 'bosque_perception_ring',
    zoneId: 'bosque_datos',
    profile: 'forest_crystal',
    x: 8.6,
    z: -5.8,
    innerRadius: 2.6,
    outerRadius: 11.5,
    baseWeight: 0.85,
  },
] as const;

const EMPTY_CHANNEL: SpatialChannelState = {
  activeEmitterId: null,
  proximity: 0,
  pan: 0,
  distance: Number.POSITIVE_INFINITY,
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function clampPan(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

/**
 * Perceptual volume curve (0..100 -> 0..1) so mid-range slider positions sound natural.
 */
export function normalizeAudioSlider(percent: number): number {
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  const clamped = Math.min(100, percent) / 100;
  return Math.pow(clamped, 1.55);
}

export function computeAudioBusGains(prefs: AudioVolumePreferences): AudioBusGains {
  if (prefs.muted || prefs.masterVolume <= 0) {
    return { master: 0, ambience: 0, sfx: 0 };
  }
  return {
    master: normalizeAudioSlider(prefs.masterVolume),
    ambience: normalizeAudioSlider(prefs.musicVolume),
    sfx: normalizeAudioSlider(prefs.sfxVolume),
  };
}

export function resolveZoneAtmosphereProfile(zoneId: WorldZoneId): ZoneAtmosphereProfile {
  if (zoneId === 'aldea_brisa_casa') {
    return 'interior_warm';
  }
  if (zoneId === 'aldea_brisa_plaza') {
    return 'village_breeze';
  }
  if (zoneId === 'sendero_cristales' || zoneId === 'bosque_datos') {
    return 'forest_magic';
  }
  return 'island_heights';
}

export function getEmittersForZone(zoneId: WorldZoneId): readonly SpatialAudioEmitter[] {
  return SPATIAL_AUDIO_EMITTERS.filter((emitter) => emitter.zoneId === zoneId);
}

/**
 * Smooth cubic distance attenuation: 1 inside innerRadius, 0 beyond outerRadius.
 */
export function computeProximityFalloff(
  distance: number,
  innerRadius: number,
  outerRadius: number
): number {
  if (!Number.isFinite(distance) || outerRadius <= innerRadius) {
    return 0;
  }
  if (distance <= innerRadius) return 1;
  if (distance >= outerRadius) return 0;
  const t = 1 - (distance - innerRadius) / (outerRadius - innerRadius);
  // Smoothstep squared for gentle, natural spatial fade
  return clamp01(t * t * (3 - 2 * t));
}

/**
 * Computes stereo pan [-1..+1] relative to the scene camera's XZ orientation.
 * Matches sceneManager camera convention: camera looks along (-sin(yaw), -cos(yaw)),
 * so listener right axis in XZ is (cos(yaw), -sin(yaw)).
 */
export function computeStereoPan(
  listenerX: number,
  listenerZ: number,
  cameraYaw: number,
  emitterX: number,
  emitterZ: number
): number {
  const dx = emitterX - listenerX;
  const dz = emitterZ - listenerZ;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.15) {
    return 0;
  }
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);
  const lateralDot = (dx * rightX + dz * rightZ) / dist;
  // Slightly soften stereo width when almost on top of the emitter to avoid jarring jumps
  const nearBlend = clamp01((dist - 0.15) / 1.35);
  return clampPan(lateralDot * nearBlend * 0.85);
}

function evaluateProfileChannel(
  emitters: readonly SpatialAudioEmitter[],
  profile: PortalAudioProfile,
  listener: AudioListenerState
): SpatialChannelState {
  let best: SpatialChannelState = EMPTY_CHANNEL;

  for (const emitter of emitters) {
    if (emitter.profile !== profile) continue;
    const distance = Math.hypot(emitter.x - listener.x, emitter.z - listener.z);
    const falloff = computeProximityFalloff(
      distance,
      emitter.innerRadius,
      emitter.outerRadius
    );
    const proximity = clamp01(falloff * emitter.baseWeight);
    if (proximity > best.proximity) {
      best = {
        activeEmitterId: emitter.id,
        proximity,
        pan: computeStereoPan(
          listener.x,
          listener.z,
          listener.cameraYaw,
          emitter.x,
          emitter.z
        ),
        distance,
      };
    }
  }

  return best;
}

/**
 * Pure per-frame spatial audio mix solver combining active zone atmosphere,
 * portal proximity & stereo panning, and user volume preferences.
 */
export function computeSpatialAudioMix(
  listener: AudioListenerState,
  prefs: AudioVolumePreferences
): SpatialAudioMixSnapshot {
  const atmosphereProfile = resolveZoneAtmosphereProfile(listener.zoneId);
  const zoneEmitters = getEmittersForZone(listener.zoneId);

  const abandonedPortal = evaluateProfileChannel(
    zoneEmitters,
    'abandoned_bridge',
    listener
  );
  const forestPortal = evaluateProfileChannel(zoneEmitters, 'forest_crystal', listener);
  const villagePortal = evaluateProfileChannel(zoneEmitters, 'village_breeze', listener);

  // When standing right beside the abandoned bridge ruin, subtly duck the lively village breeze
  // so the eerie hollow wind and stone creaks take focus cleanly.
  const ruinDuck = 1 - abandonedPortal.proximity * 0.45;
  // When approaching the NW forest portal inside Aldea Brisa, gently bloom forest magic air.
  const plazaForestBleed =
    atmosphereProfile === 'village_breeze' ? forestPortal.proximity * 0.55 : 0;

  const atmosphereWeights: ZoneAtmosphereWeights = {
    villageBreeze: atmosphereProfile === 'village_breeze' ? ruinDuck : 0,
    interiorWarm: atmosphereProfile === 'interior_warm' ? 1 : 0,
    forestMagic: atmosphereProfile === 'forest_magic' ? 1 : clamp01(plazaForestBleed),
    islandHeights: atmosphereProfile === 'island_heights' ? 1 : 0,
  };

  const rawRain = clamp01(listener.rainIntensity ?? 0);
  const isIndoor = atmosphereProfile === 'interior_warm';
  const weatherAudio: WeatherAudioWeights = {
    rainOutdoor: isIndoor ? 0 : rawRain,
    rainIndoorMuffled: isIndoor ? rawRain * 0.58 : 0,
    dropletChance: isIndoor ? 0 : clamp01((rawRain - 0.12) / 0.88),
  };

  return {
    zoneId: listener.zoneId,
    atmosphereProfile,
    atmosphereWeights,
    weatherAudio,
    abandonedPortal,
    forestPortal,
    villagePortal,
    busGains: computeAudioBusGains(prefs),
  };
}

/**
 * Classifies a world trigger interaction into its differentiated procedural sound event.
 */
export function classifyTriggerSoundEvent(
  trigger: Pick<ZoneTrigger, 'id' | 'kind' | 'zoneId' | 'targetZoneId'>
): PortalSoundEventKind {
  if (trigger.id === 'inspect_islet_lookout') {
    return 'inspect_abandoned_portal';
  }
  if (trigger.kind === 'portal') {
    const involvesForest =
      trigger.zoneId === 'sendero_cristales' ||
      trigger.zoneId === 'bosque_datos' ||
      trigger.targetZoneId === 'sendero_cristales' ||
      trigger.targetZoneId === 'bosque_datos';
    return involvesForest ? 'travel_forest_portal' : 'travel_standard_portal';
  }
  return 'inspect_generic';
}
