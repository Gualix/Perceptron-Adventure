import type * as THREE from 'three';
import type { RenderQualityPreset } from '../../core/engineBenchmark';
import type { WorldZoneId } from '../../core/worldManifest';
import type { ProceduralAssetManager } from '../assetManager';
import type { DioramaPaletteTheme } from '../dioramaProps';

export interface ZoneBuildContext {
  readonly assetManager: ProceduralAssetManager;
  readonly scopeId: string;
  readonly theme: DioramaPaletteTheme;
  readonly quality: RenderQualityPreset;
  readonly isSoftwareWebGL: boolean;
}

export interface WorldZoneInstance {
  readonly zoneId: WorldZoneId;
  readonly root: THREE.Group;
  groundHeightAt(x: number, z: number): number;
  update(dt: number, elapsed: number, reducedMotion: boolean): void;
  applyPalette(theme: DioramaPaletteTheme): void;
  applyQuality(quality: RenderQualityPreset): void;
  getInstanceCount(): number;
  dispose(): void;
}
