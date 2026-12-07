import type { LocaleCode } from '../core/i18n';
import {
  PROCEDURAL_ASSET_CATALOG,
  type AssetSlotDescriptor,
} from '../core/assetRegistry';
import { ensureLocaleFontLoaded } from './fontLoader';

/**
 * AssetLoader boundary (PLAN_MAESTRO_PERCEPTRON.md §13, ADR-003 / E11.2).
 * Keeps UI decoupled from 3D engine loading: Three.js and ProceduralAssetManager are
 * strictly lazy-loaded on demand inside 3D Diorama and Mito 3D Studio, never imported here.
 */
export interface AssetLoader {
  readonly engine: 'three-procedural-lazy-webgl2';
  readonly supports3DRuntime: true;
  ensureLocaleFonts(locale: LocaleCode): void;
  getProceduralCatalog(): readonly AssetSlotDescriptor[];
  getBudgetManifest(): {
    readonly coldTransferMaxBytes: number;
    readonly sceneEngineLoaded: boolean;
  };
}

const PROCEDURAL_SLOT_LIST: readonly AssetSlotDescriptor[] = Object.values(
  PROCEDURAL_ASSET_CATALOG
);

export const prototypeAssetLoader: AssetLoader = {
  engine: 'three-procedural-lazy-webgl2',
  supports3DRuntime: true,

  ensureLocaleFonts(locale: LocaleCode): void {
    ensureLocaleFontLoaded(locale);
  },

  getProceduralCatalog() {
    return PROCEDURAL_SLOT_LIST;
  },

  getBudgetManifest() {
    return {
      coldTransferMaxBytes: 2 * 1024 * 1024,
      sceneEngineLoaded: false,
    };
  },
};
