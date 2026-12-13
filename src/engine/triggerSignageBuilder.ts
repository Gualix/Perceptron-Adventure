import * as THREE from 'three';
import {
  getZoneNavigationLayout,
  resolveTriggerAnchorHeight,
  type ZoneTrigger,
} from '../core/worldCollision';
import type { WorldZoneId } from '../core/worldManifest';
import { mergeStaticGeometries } from './dioramaProps';

const THEMED_3D_PORTAL_TRIGGER_IDS = new Set([
  'portal_plaza_to_sendero',
  'portal_sendero_to_plaza',
  'portal_sendero_to_bosque',
  'portal_bosque_to_sendero',
  'inspect_islet_lookout',
]);

export interface ZoneTriggerSignage {
  readonly group: THREE.Group;
  readonly thresholdCount: number;
  update(
    activeTrigger: ZoneTrigger | null,
    elapsedSeconds: number,
    dt: number,
    reducedMotion: boolean,
    suppressCue?: boolean
  ): void;
  dispose(): void;
}

/**
 * Builds a clean chamfered Low Poly chevron (directional arrow) lying flat on XZ
 * and pointing toward +Z in local space.
 */
function createFlatChevronGeometry(
  halfWidth: number,
  length: number,
  stroke: number,
  thickness: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Shape in XY where +Y maps to +Z after rotateX(Math.PI / 2)
  shape.moveTo(0, length * 0.55);
  shape.lineTo(halfWidth, -length * 0.25);
  shape.lineTo(halfWidth - stroke * 0.78, -length * 0.25 - stroke * 0.62);
  shape.lineTo(0, length * 0.55 - stroke * 1.12);
  shape.lineTo(-(halfWidth - stroke * 0.78), -length * 0.25 - stroke * 0.62);
  shape.lineTo(-halfWidth, -length * 0.25);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: Math.min(0.008, thickness * 0.35),
    bevelSize: Math.min(0.008, stroke * 0.14),
    bevelSegments: 1,
    curveSegments: 1,
  });
  extrude.center();
  // Rotate so shape +Y points along +Z and extruded thickness sits on Y
  extrude.rotateX(Math.PI / 2);
  const nonIndexed = extrude.index ? extrude.toNonIndexed() : extrude;
  if (nonIndexed !== extrude) {
    extrude.dispose();
  }
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

/**
 * Builds a compact vertical downward-pointing matte Low Poly V-chevron
 * (pointing down toward an active interactable object) centered at origin.
 */
function createDownwardFocusChevronGeometry(
  halfWidth: number,
  height: number,
  stroke: number,
  depth: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -height * 0.5);
  shape.lineTo(halfWidth, height * 0.38);
  shape.lineTo(halfWidth - stroke * 0.72, height * 0.5);
  shape.lineTo(0, -height * 0.5 + stroke * 1.18);
  shape.lineTo(-(halfWidth - stroke * 0.72), height * 0.5);
  shape.lineTo(-halfWidth, height * 0.38);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 1,
    curveSegments: 1,
  });
  extrude.center();
  const nonIndexed = extrude.index ? extrude.toNonIndexed() : extrude;
  if (nonIndexed !== extrude) {
    extrude.dispose();
  }
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

/**
 * Builds subtle, architectural Low Poly doorway/passage thresholds and a single pooled
 * proximity focus cue for a zone:
 *
 * - Zero thick yellow/turquoise TorusGeometry rings and zero twin chunky portal posts.
 * - Zero permanent floating cyan diamonds cluttering rooms or intersecting furniture.
 * - Indoor entrances receive a slim flush brass threshold strip & subtle inlaid chevron;
 *   outdoor non-themed entrances receive a chamfered stone slate threshold pad & inlay.
 * - A single pooled proximity cue smoothly eases in ONLY for the active nearest trigger:
 *   a gentle directional chevron over doorways/passages or a compact overhead focus chevron
 *   over the active interactable object.
 */
export function buildZoneTriggerSignage(
  zoneId: WorldZoneId,
  groundHeightAt: (x: number, z: number) => number
): ZoneTriggerSignage {
  const group = new THREE.Group();
  group.name = `TriggerSignage:${zoneId}`;
  const layout = getZoneNavigationLayout(zoneId);
  const isIndoorZone = zoneId === 'aldea_brisa_casa';

  const slateMat = new THREE.MeshStandardMaterial({
    color: '#8e99a2',
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: '#c9a65b',
    roughness: 0.84,
    metalness: 0.08,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const portalArrowMat = new THREE.MeshStandardMaterial({
    color: '#dcb968',
    roughness: 0.82,
    metalness: 0.08,
    flatShading: true,
  });

  const inspectCueMat = new THREE.MeshStandardMaterial({
    color: '#5fb6ad',
    roughness: 0.82,
    metalness: 0.06,
    flatShading: true,
  });

  const slateGeos: THREE.BufferGeometry[] = [];
  const trimGeos: THREE.BufferGeometry[] = [];
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3(1, 1, 1);
  const yAxis = new THREE.Vector3(0, 1, 0);

  let thresholdCount = 0;

  for (const trigger of layout.triggers) {
    // Only build ground thresholds for non-themed doorways/passages.
    // Interactables get ZERO ground geometry and ZERO static markers!
    if (
      trigger.kind !== 'portal' ||
      THEMED_3D_PORTAL_TRIGGER_IDS.has(trigger.id) ||
      (zoneId !== 'aldea_brisa_casa' &&
        zoneId !== 'aldea_brisa_plaza' &&
        zoneId !== 'sendero_cristales' &&
        zoneId !== 'bosque_datos')
    ) {
      continue;
    }

    thresholdCount += 1;
    const baseGroundY = groundHeightAt(trigger.x, trigger.z);
    const yaw = trigger.facingYaw ?? 0;
    quat.setFromAxisAngle(yAxis, yaw);

    if (isIndoorZone) {
      // Indoor doorway: Casa de Mito already includes a red & brass welcome mat at z=4.55.
      // Add a sleek flush timber-brass threshold rail along the exit sill + delicate inlaid chevron.
      const sillRail = new THREE.BoxGeometry(1.66, 0.018, 0.12);
      const fwdX = Math.sin(yaw) * 0.48;
      const fwdZ = Math.cos(yaw) * 0.48;
      pos.set(trigger.x + fwdX, baseGroundY + 0.015, trigger.z + fwdZ);
      mat4.compose(pos, quat, scl);
      sillRail.applyMatrix4(mat4);
      trimGeos.push(sillRail);

      const inlayChevron = createFlatChevronGeometry(0.24, 0.22, 0.065, 0.012);
      pos.set(
        trigger.x + Math.sin(yaw) * 0.14,
        baseGroundY + 0.018,
        trigger.z + Math.cos(yaw) * 0.14
      );
      mat4.compose(pos, quat, scl);
      inlayChevron.applyMatrix4(mat4);
      trimGeos.push(inlayChevron);
    } else {
      // Outdoor doorway/passage: chamfered low-profile slate threshold pad + warm brass directional inlay
      const outerPad = new THREE.BoxGeometry(1.36, 0.036, 0.72);
      pos.set(trigger.x, baseGroundY + 0.014, trigger.z);
      mat4.compose(pos, quat, scl);
      outerPad.applyMatrix4(mat4);
      slateGeos.push(outerPad);

      const stepLip = new THREE.BoxGeometry(1.22, 0.022, 0.11);
      pos.set(
        trigger.x + Math.sin(yaw) * 0.28,
        baseGroundY + 0.03,
        trigger.z + Math.cos(yaw) * 0.28
      );
      mat4.compose(pos, quat, scl);
      stepLip.applyMatrix4(mat4);
      trimGeos.push(stepLip);

      const inlayChevron = createFlatChevronGeometry(0.23, 0.22, 0.062, 0.014);
      pos.set(
        trigger.x - Math.sin(yaw) * 0.05,
        baseGroundY + 0.036,
        trigger.z - Math.cos(yaw) * 0.05
      );
      mat4.compose(pos, quat, scl);
      inlayChevron.applyMatrix4(mat4);
      trimGeos.push(inlayChevron);
    }
  }

  if (slateGeos.length > 0) {
    const slateMesh = new THREE.Mesh(mergeStaticGeometries(slateGeos), slateMat);
    slateMesh.name = `PortalThresholdsSlate:${zoneId}`;
    slateMesh.receiveShadow = true;
    slateMesh.castShadow = false;
    slateMesh.matrixAutoUpdate = false;
    slateMesh.updateMatrix();
    group.add(slateMesh);
  }
  if (trimGeos.length > 0) {
    const trimMesh = new THREE.Mesh(mergeStaticGeometries(trimGeos), trimMat);
    trimMesh.name = `PortalThresholdsTrim:${zoneId}`;
    trimMesh.receiveShadow = true;
    trimMesh.castShadow = false;
    trimMesh.matrixAutoUpdate = false;
    trimMesh.updateMatrix();
    group.add(trimMesh);
  }

  // Single pooled proximity cue group (0 draw calls when hidden; 1 draw call when approaching a target)
  const focusCueRoot = new THREE.Group();
  focusCueRoot.name = `ActiveTriggerFocusCue:${zoneId}`;
  focusCueRoot.visible = false;

  // 1) Portal approach directional chevron (glides subtly toward doorway when nearby)
  const portalArrowGeo = createFlatChevronGeometry(0.22, 0.24, 0.064, 0.036);
  const portalArrowMesh = new THREE.Mesh(portalArrowGeo, portalArrowMat);
  portalArrowMesh.name = `PortalApproachArrow:${zoneId}`;
  portalArrowMesh.castShadow = false;
  portalArrowMesh.receiveShadow = false;
  portalArrowMesh.visible = false;
  focusCueRoot.add(portalArrowMesh);

  // 2) Interactable object overhead subtle focus chevron (compact V-pointer only on nearest target)
  const inspectCueGeo = createDownwardFocusChevronGeometry(0.11, 0.125, 0.036, 0.032);
  const inspectCueMesh = new THREE.Mesh(inspectCueGeo, inspectCueMat);
  inspectCueMesh.name = `InspectFocusCue:${zoneId}`;
  inspectCueMesh.castShadow = false;
  inspectCueMesh.receiveShadow = false;
  inspectCueMesh.visible = false;
  focusCueRoot.add(inspectCueMesh);

  group.add(focusCueRoot);

  let currentScale = 0;
  let lastTargetTriggerId: string | null = null;
  let currentMode: 'portal' | 'inspect' | null = null;
  let targetX = 0;
  let targetBaseY = 0;
  let targetZ = 0;
  let targetYaw = 0;

  const update = (
    activeTrigger: ZoneTrigger | null,
    elapsedSeconds: number,
    dt: number,
    reducedMotion: boolean,
    suppressCue = false
  ): void => {
    const showCue =
      !suppressCue &&
      activeTrigger !== null &&
      (activeTrigger.kind === 'portal' || activeTrigger.kind === 'inspect');

    if (showCue && activeTrigger) {
      const changed = activeTrigger.id !== lastTargetTriggerId;
      if (changed) {
        lastTargetTriggerId = activeTrigger.id;
        currentMode = activeTrigger.kind === 'portal' ? 'portal' : 'inspect';
        const groundY = groundHeightAt(activeTrigger.x, activeTrigger.z);
        targetX = activeTrigger.x;
        targetZ = activeTrigger.z;
        targetYaw = activeTrigger.facingYaw ?? 0;
        targetBaseY =
          currentMode === 'portal'
            ? groundY + 0.24
            : groundY + Math.max(0.75, resolveTriggerAnchorHeight(activeTrigger) - 0.18);
        // Reset scale softly on switch so transitioning between nearby furniture feels intentional
        if (currentScale > 0.25 && !reducedMotion) {
          currentScale = 0.25;
        }
      }
      currentScale = reducedMotion
        ? 1
        : THREE.MathUtils.damp(currentScale, 1, 14, Math.max(0.001, dt));
    } else {
      currentScale = reducedMotion
        ? 0
        : THREE.MathUtils.damp(currentScale, 0, 16, Math.max(0.001, dt));
      if (currentScale < 0.02) {
        currentScale = 0;
        lastTargetTriggerId = null;
      }
    }

    if (currentScale <= 0.01 || currentMode === null) {
      focusCueRoot.visible = false;
      portalArrowMesh.visible = false;
      inspectCueMesh.visible = false;
      return;
    }

    focusCueRoot.visible = true;

    if (currentMode === 'portal') {
      portalArrowMesh.visible = true;
      inspectCueMesh.visible = false;
      const slide = reducedMotion ? 0 : Math.sin(elapsedSeconds * 3.1) * 0.055;
      const hoverY = reducedMotion ? 0 : Math.cos(elapsedSeconds * 3.1) * 0.018;
      focusCueRoot.position.set(
        targetX + Math.sin(targetYaw) * slide,
        targetBaseY + hoverY,
        targetZ + Math.cos(targetYaw) * slide
      );
      focusCueRoot.rotation.set(0, targetYaw, 0);
      focusCueRoot.scale.setScalar(currentScale);
    } else {
      portalArrowMesh.visible = false;
      inspectCueMesh.visible = true;
      const bobY = reducedMotion ? 0 : Math.sin(elapsedSeconds * 2.6) * 0.034;
      focusCueRoot.position.set(targetX, targetBaseY + bobY, targetZ);
      focusCueRoot.rotation.set(0, reducedMotion ? 0 : elapsedSeconds * 0.9, 0);
      focusCueRoot.scale.setScalar(currentScale);
    }
  };

  const dispose = (): void => {
    slateMat.dispose();
    trimMat.dispose();
    portalArrowMat.dispose();
    inspectCueMat.dispose();
    portalArrowGeo.dispose();
    inspectCueGeo.dispose();
  };

  return {
    group,
    thresholdCount,
    update,
    dispose,
  };
}
