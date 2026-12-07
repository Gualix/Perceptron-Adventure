import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { detectSoftwareRendererString } from '../core/engineBenchmark';

export interface ManagedWebGLContext {
  readonly renderer: THREE.WebGLRenderer;
  readonly environmentTexture: THREE.Texture;
  readonly isSoftwareWebGL: boolean;
  readonly rendererLabel: string;
  readonly webglVersion: string;
  scheduleNextFrame(callback: () => void): () => void;
  dispose(): void;
}

export function probeWebGLRendererInfo(): {
  readonly rendererLabel: string;
  readonly isSoftwareWebGL: boolean;
  readonly webglVersion: string;
} {
  const probeCanvas = document.createElement('canvas');
  const gl =
    probeCanvas.getContext('webgl2') ??
    (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
  if (!gl) {
    return {
      rendererLabel: 'WebGL Unavailable',
      isSoftwareWebGL: true,
      webglVersion: 'Unavailable',
    };
  }
  const isWebGL2 =
    typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
  const rawLabel = debugExt
    ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL))
    : String(gl.getParameter(gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return {
    rendererLabel: rawLabel,
    isSoftwareWebGL: detectSoftwareRendererString(rawLabel),
    webglVersion: isWebGL2 ? 'Three.js WebGL2' : 'Three.js WebGL1',
  };
}

/**
 * Creates a standardized PERCEPTRON Three.js WebGLRenderer with ACES Filmic tone mapping,
 * sRGB color space, RoomEnvironment reflections via PMREMGenerator, and software-WebGL
 * pacing (`afterDraw` with WebGL2 fenceSync) so CPU renderers never starve the main thread.
 */
export function createManagedWebGLContext(
  canvas: HTMLCanvasElement,
  options?: { readonly alpha?: boolean }
): ManagedWebGLContext {
  const probe = probeWebGLRendererInfo();

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !probe.isSoftwareWebGL,
    alpha: options?.alpha ?? false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.setPixelRatio(
    probe.isSoftwareWebGL ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.shadowMap.enabled = !probe.isSoftwareWebGL;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  pmremGenerator.dispose();

  const scheduleNextFrame = (callback: () => void): (() => void) => {
    if (!probe.isSoftwareWebGL) {
      const rafId = window.requestAnimationFrame(callback);
      return () => window.cancelAnimationFrame(rafId);
    }

    // Software WebGL (SwiftShader/llvmpipe): wait for GPU command completion via fenceSync
    // before pausing 80ms so the browser compositor & input loop stay responsive.
    let timeoutId = 0;
    let cancelled = false;
    const gl = renderer.getContext();
    const isWebGL2 =
      typeof WebGL2RenderingContext !== 'undefined' &&
      gl instanceof WebGL2RenderingContext;

    if (isWebGL2) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (cancelled) {
          if (sync) {
            gl.deleteSync(sync);
          }
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 5);
        } else {
          if (sync) {
            gl.deleteSync(sync);
          }
          timeoutId = window.setTimeout(() => {
            if (!cancelled) {
              callback();
            }
          }, 80);
        }
      };
      timeoutId = window.setTimeout(poll, 5);
    } else {
      timeoutId = window.setTimeout(() => {
        if (!cancelled) {
          callback();
        }
      }, 90);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  };

  return {
    renderer,
    environmentTexture: envTarget.texture,
    isSoftwareWebGL: probe.isSoftwareWebGL,
    rendererLabel: probe.rendererLabel,
    webglVersion: probe.webglVersion,
    scheduleNextFrame,
    dispose() {
      envTarget.dispose();
      renderer.dispose();
    },
  };
}

/**
 * Recursively disposes every geometry, material, and material texture map inside an Object3D
 * except resources explicitly tagged `userData.sharedResource = true`.
 */
export function disposeObject3DTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData?.sharedResource) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        for (const mat of mesh.material) {
          if (mat && !mat.userData?.sharedResource) {
            materials.add(mat);
          }
        }
      } else if (!mesh.material.userData?.sharedResource) {
        materials.add(mesh.material);
      }
    }
  });

  for (const geo of geometries) {
    geo.dispose();
  }

  for (const mat of materials) {
    const std = mat as THREE.MeshStandardMaterial;
    const maps = [
      std.map,
      std.normalMap,
      std.roughnessMap,
      std.metalnessMap,
      std.emissiveMap,
      std.aoMap,
      std.bumpMap,
      std.alphaMap,
    ];
    for (const tex of maps) {
      if (tex && !tex.userData?.sharedResource) {
        tex.dispose();
      }
    }
    mat.dispose();
  }
}

export function countObjectTriangles(root: THREE.Object3D): number {
  let triangles = 0;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) {
      return;
    }
    const index = mesh.geometry.getIndex();
    const pos = mesh.geometry.getAttribute('position');
    if (index) {
      triangles += Math.floor(index.count / 3);
    } else if (pos) {
      triangles += Math.floor(pos.count / 3);
    }
  });
  return triangles;
}
