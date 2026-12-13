import type * as THREE from 'three';
import type {
  WorldBiomeKind,
  WorldInteriorModuleOverrides,
} from '../../../packages/contracts/src/index';
import type { InteriorArchetypeId } from '../../core/cozyInteriorThemes';
import type { RenderQualityPreset } from '../../core/engineBenchmark';
import type { WorldZoneId } from '../../core/worldManifest';
import type { WorldStudioLayerVisibility } from '../../core/worldStudioState';
import type { ProceduralAssetManager } from '../assetManager';
import type { DioramaPaletteTheme } from '../dioramaProps';

export interface ZoneBuildContext {
  readonly assetManager: ProceduralAssetManager;
  readonly scopeId: string;
  readonly theme: DioramaPaletteTheme;
  readonly quality: RenderQualityPreset;
  readonly isSoftwareWebGL: boolean;
  readonly interiorArchetype?: InteriorArchetypeId;
  readonly interiorVariantSeed?: number;
  readonly interiorBiome?: WorldBiomeKind | null;
  readonly interiorModuleOverrides?: Partial<WorldInteriorModuleOverrides> | null;
}

export interface WorldZoneInstance {
  readonly zoneId: WorldZoneId;
  readonly root: THREE.Group;
  groundHeightAt(x: number, z: number): number;
  update(dt: number, elapsed: number, reducedMotion: boolean): void;
  updateCameraView?(cameraPosition: THREE.Vector3, targetPosition: THREE.Vector3): void;
  updateSolarLighting?(
    sunDirection: THREE.Vector3,
    sunColor: THREE.Color,
    skyBottomColor: THREE.Color,
    fogColor: THREE.Color,
    goldenFactor: number,
    overcastFactor?: number
  ): void;
  setInteriorArchetype?(archetype: InteriorArchetypeId): void;
  getInteriorArchetype?(): InteriorArchetypeId;
  setInteriorBiome?(biome: WorldBiomeKind | null): void;
  getInteriorBiome?(): WorldBiomeKind | null;
  getInteriorVariantSeed?(): number;
  getInteriorStructuralKey?(): string;
  getLocalPointLightCount?(): number;
  getInteriorLightingBias?(): {
    readonly sunTint: string;
    readonly bounceGround: string;
  } | null;
  setLayerVisibility?(layers: WorldStudioLayerVisibility): void;
  applyPalette(theme: DioramaPaletteTheme): void;
  applyQuality(quality: RenderQualityPreset): void;
  getInstanceCount(): number;
  dispose(): void;
}
