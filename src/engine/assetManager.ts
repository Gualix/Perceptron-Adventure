import * as THREE from 'three';
import {
  isWithinSlotTriangleBudget,
  type AssetSlotId,
  type AssetSlotRuntimeState,
} from '../core/assetRegistry';
import { countObjectTriangles, disposeObject3DTree } from './webglRuntime';

export interface ResolvedProceduralAsset<T extends THREE.Object3D = THREE.Group> {
  readonly object: T;
  readonly state: AssetSlotRuntimeState;
}

interface CachedProceduralTemplate {
  readonly template: THREE.Group;
  readonly triangles: number;
  readonly buildMs: number;
}

/**
 * Centralized 100% Procedural AssetManager (ADR-003 / E11.2).
 *
 * Responsibilities:
 * - Zero external `.glb`/`.gltf` files or `GLTFLoader` dependencies.
 * - Resolves and caches procedural Low Poly geometry slots (`diorama.island`,
 *   `diorama.water`, `diorama.beacon`, `diorama.windmill`, `diorama.cottage`,
 *   `diorama.tree`, `mito.*`) with triangle budget verification.
 * - Provides a shared PBR material registry (`sharedResource: true`) so static
 *   low-poly materials are reused cleanly across structures and scopes.
 * - Tracks scoped runtime objects and performs deterministic GPU/CPU disposal
 *   via `disposeScope()` and `disposeAll()`.
 */
export class ProceduralAssetManager {
  private readonly templateCache = new Map<string, CachedProceduralTemplate>();
  private readonly sharedMaterials = new Map<string, THREE.Material>();
  private readonly slotStates = new Map<AssetSlotId, AssetSlotRuntimeState>();
  private readonly scopedObjects = new Map<string, Set<THREE.Object3D>>();

  /**
   * Returns a cached shared material (flagged `sharedResource: true` so
   * `disposeObject3DTree` never disposes it while still shared across slots).
   */
  getOrCreateSharedMaterial<T extends THREE.Material>(key: string, factory: () => T): T {
    const existing = this.sharedMaterials.get(key);
    if (existing) {
      return existing as T;
    }
    const mat = factory();
    mat.userData = { ...mat.userData, sharedResource: true };
    this.sharedMaterials.set(key, mat);
    return mat;
  }

  private cloneTemplate(template: THREE.Group): THREE.Group {
    const clone = template.clone(true);
    clone.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) {
        if (mesh.geometry && !mesh.geometry.userData?.sharedResource) {
          mesh.geometry = mesh.geometry.clone();
          mesh.geometry.userData = { ...mesh.geometry.userData, sharedResource: false };
        }
        if (mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => {
              if (m.userData?.sharedResource) {
                return m;
              }
              const copy = m.clone();
              copy.userData = { ...copy.userData, sharedResource: false };
              return copy;
            });
          } else if (!mesh.material.userData?.sharedResource) {
            const copy = mesh.material.clone();
            copy.userData = { ...copy.userData, sharedResource: false };
            mesh.material = copy;
          }
        }
      }
    });
    return clone;
  }

  trackInScope(scopeId: string, object: THREE.Object3D): void {
    let bucket = this.scopedObjects.get(scopeId);
    if (!bucket) {
      bucket = new Set<THREE.Object3D>();
      this.scopedObjects.set(scopeId, bucket);
    }
    bucket.add(object);
  }

  /**
   * Resolves a procedural slot synchronously, measuring triangle count against
   * the pure catalog budget and optionally caching a reusable template.
   */
  resolveSlot<T extends THREE.Object3D = THREE.Group>(
    slotId: AssetSlotId,
    proceduralFactory: () => T,
    options?: {
      readonly scopeId?: string;
      readonly cacheKey?: string;
    }
  ): ResolvedProceduralAsset<T> {
    const scopeId = options?.scopeId ?? 'default';

    if (options?.cacheKey) {
      const cached = this.templateCache.get(options.cacheKey);
      if (cached) {
        const clone = this.cloneTemplate(cached.template) as unknown as T;
        this.trackInScope(scopeId, clone);
        const state: AssetSlotRuntimeState = {
          slotId,
          source: 'procedural',
          assetLabel: `${slotId}:procedural`,
          triangles: cached.triangles,
          buildMs: cached.buildMs,
          withinTriangleBudget: isWithinSlotTriangleBudget(slotId, cached.triangles),
        };
        this.slotStates.set(slotId, state);
        return { object: clone, state };
      }
    }

    const started = performance.now();
    const built = proceduralFactory();
    const buildMs = Number((performance.now() - started).toFixed(2));
    const triangles = countObjectTriangles(built);

    let outputObject = built;
    if (options?.cacheKey && built instanceof THREE.Group) {
      this.templateCache.set(options.cacheKey, {
        template: built,
        triangles,
        buildMs,
      });
      outputObject = this.cloneTemplate(built) as unknown as T;
    }

    this.trackInScope(scopeId, outputObject);
    const state: AssetSlotRuntimeState = {
      slotId,
      source: 'procedural',
      assetLabel: `${slotId}:procedural`,
      triangles,
      buildMs,
      withinTriangleBudget: isWithinSlotTriangleBudget(slotId, triangles),
    };
    this.slotStates.set(slotId, state);
    return { object: outputObject, state };
  }

  getSlotState(slotId: AssetSlotId): AssetSlotRuntimeState | null {
    return this.slotStates.get(slotId) ?? null;
  }

  getAllSlotStates(): readonly AssetSlotRuntimeState[] {
    return Array.from(this.slotStates.values());
  }

  getScopeStats(): {
    readonly activeScopeIds: readonly string[];
    readonly activeScopeCount: number;
    readonly trackedObjectCount: number;
    readonly cachedTemplateCount: number;
    readonly sharedMaterialCount: number;
  } {
    let trackedObjectCount = 0;
    for (const bucket of this.scopedObjects.values()) {
      trackedObjectCount += bucket.size;
    }
    const activeScopeIds = Array.from(this.scopedObjects.keys());
    return {
      activeScopeIds,
      activeScopeCount: activeScopeIds.length,
      trackedObjectCount,
      cachedTemplateCount: this.templateCache.size,
      sharedMaterialCount: this.sharedMaterials.size,
    };
  }

  purgeTemplateCache(): void {
    for (const entry of this.templateCache.values()) {
      disposeObject3DTree(entry.template);
    }
    this.templateCache.clear();
  }

  disposeScope(scopeId: string): void {
    const bucket = this.scopedObjects.get(scopeId);
    if (!bucket) {
      return;
    }
    for (const obj of bucket) {
      disposeObject3DTree(obj);
    }
    bucket.clear();
    this.scopedObjects.delete(scopeId);
  }

  disposeAll(): void {
    for (const scopeId of Array.from(this.scopedObjects.keys())) {
      this.disposeScope(scopeId);
    }
    this.purgeTemplateCache();
    for (const mat of this.sharedMaterials.values()) {
      mat.dispose();
    }
    this.sharedMaterials.clear();
    this.slotStates.clear();
  }
}

export const sharedAssetManager = new ProceduralAssetManager();
