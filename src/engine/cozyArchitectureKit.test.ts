import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  COZY_ROOF_PALETTES,
  appendCozyArchedDoor,
  appendCozyBarrel,
  appendCozyClimbingVines,
  appendCozyConicalTurretRoof,
  appendCozyDormer,
  appendCozyHalfTimberWall,
  appendCozyHangingLantern,
  appendCozyHangingSign,
  appendCozyPerimeterGarden,
  appendCozyShingledRoof,
  appendCozyStoneChimney,
  appendCozyStoneFoundationAndStairs,
  appendCozyThatchedRoof,
  appendCozyWindowWithFlowerbox,
  appendCozyWoodenCrate,
  computeBuildingSiteGrounding,
  createCozyBuildingBuilder,
  type CozyRoofMaterialStyle,
} from './cozyArchitectureKit';
import { mergeVertexColoredGeometries } from './dioramaProps';

test('Etapa 1: computeBuildingSiteGrounding anchors deep masonry skirt and adaptive steps on steep slopes', () => {
  // Steep diagonal hillside terrain: drops ~1.2m across a 4.5m x 4.0m building footprint
  const steepSlopeAt = (wx: number, wz: number) => 1.5 - wx * 0.16 - wz * 0.12;

  const grounding = computeBuildingSiteGrounding({
    x: 4.6,
    z: -10.4,
    rotY: 0.35,
    width: 4.4,
    depth: 4.8,
    stairProjection: 1.1,
    plinthHeight: 0.42,
    groundHeightAt: steepSlopeAt,
  });

  assert.ok(grounding.slopeDelta > 0.6, 'Test terrain must have significant slope');
  assert.ok(
    grounding.skirtBottomY <= grounding.minGroundY - 0.55,
    `Foundation skirt must extend >= 0.55m below lowest corner (skirt=${grounding.skirtBottomY.toFixed(2)}, minGround=${grounding.minGroundY.toFixed(2)})`
  );
  assert.ok(
    grounding.floorY >= grounding.centerGroundY + 0.4,
    'Finished floor must sit cleanly above center terrain'
  );
  assert.ok(
    grounding.stepCount >= 2 && grounding.stepCount <= 5,
    `Adaptive step count must scale with rise (got ${grounding.stepCount})`
  );
});

test('Etapa 1: Cozy Architecture Kit builds watertight grounded cottage with zero NaN vertices and merges into 1 draw call', () => {
  const slopedTerrain = (wx: number, wz: number) =>
    0.8 + Math.sin(wx * 0.25) * 0.35 - wz * 0.1;
  const bucket: THREE.BufferGeometry[] = [];
  const grounding = computeBuildingSiteGrounding({
    x: -6.0,
    z: 4.2,
    rotY: 0.6,
    width: 4.2,
    depth: 3.8,
    groundHeightAt: slopedTerrain,
  });

  const builder = createCozyBuildingBuilder({
    x: -6.0,
    z: 4.2,
    rotY: 0.6,
    grounding,
    groundHeightAt: slopedTerrain,
    bucket,
  });

  appendCozyStoneFoundationAndStairs(builder, {
    width: 4.2,
    depth: 3.8,
    stairWidth: 1.5,
  });
  appendCozyHalfTimberWall(builder, {
    width: 4.2,
    height: 2.5,
    depth: 3.8,
    gableHeight: 1.55,
    includeMidBand: true,
  });
  appendCozyShingledRoof(builder, {
    width: 4.2,
    depth: 3.8,
    eaveY: 2.5,
    peakHeight: 1.55,
    style: 'terracotta',
  });
  appendCozyDormer(builder, {
    lx: -0.9,
    baseY: 2.75,
    lz: 1.3,
    style: 'terracotta',
  });
  appendCozyArchedDoor(builder, {
    lx: 0,
    lz: 1.92,
    doubleDoor: false,
  });
  appendCozyWindowWithFlowerbox(builder, {
    lx: -1.35,
    ly: 1.25,
    lz: 1.92,
  });
  appendCozyStoneChimney(builder, {
    lx: 1.35,
    baseY: 2.6,
    lz: -0.6,
    height: 1.9,
  });
  appendCozyHangingLantern(builder, 0.85, 1.85, 1.95);
  appendCozyClimbingVines(builder, {
    lx: -1.9,
    startY: 2.4,
    lz: 1.96,
    length: 1.8,
    kind: 'roses',
  });
  appendCozyPerimeterGarden(builder, {
    halfWidth: 2.1,
    halfDepth: 1.9,
    includeFence: true,
  });
  appendCozyBarrel(builder, 2.35, 1.65);
  appendCozyWoodenCrate(builder, -2.4, 1.45);
  appendCozyHangingSign(builder, 2.1, 2.0, 1.75);

  assert.ok(bucket.length > 40, 'Kit should emit detailed faceted architectural parts');

  const merged = mergeVertexColoredGeometries(bucket);
  const pos = merged.getAttribute('position') as THREE.BufferAttribute;
  const col = merged.getAttribute('color') as THREE.BufferAttribute;
  const norm = merged.getAttribute('normal') as THREE.BufferAttribute;

  assert.ok(
    pos && col && norm,
    'Merged Cozy architecture must have position, color, and normal'
  );
  assert.equal(
    pos.count,
    col.count,
    'Vertex color count must match vertex position count'
  );

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    assert.ok(
      Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z),
      'No NaN vertices'
    );
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  assert.ok(
    minY <= grounding.minGroundY - 0.55,
    `Lowest foundation vertex (${minY.toFixed(2)}) must sink cleanly below lowest terrain point (${grounding.minGroundY.toFixed(2)})`
  );
  assert.ok(maxY > grounding.floorY + 3.8, 'Roof and chimney must rise above floorY');

  merged.dispose();
});

test('Etapa 1: All 7 roof styles, thatched roof, and conical turret roof build cleanly', () => {
  const flatGround = () => 0;
  const styles = Object.keys(COZY_ROOF_PALETTES) as CozyRoofMaterialStyle[];
  assert.equal(styles.length, 7);

  for (const style of styles) {
    const bucket: THREE.BufferGeometry[] = [];
    const grounding = computeBuildingSiteGrounding({
      x: 0,
      z: 0,
      rotY: 0,
      width: 4,
      depth: 4,
      groundHeightAt: flatGround,
    });
    const b = createCozyBuildingBuilder({
      x: 0,
      z: 0,
      rotY: 0,
      grounding,
      groundHeightAt: flatGround,
      bucket,
    });
    if (style === 'thatch') {
      appendCozyThatchedRoof(b, { width: 4, depth: 4, eaveY: 2.4, peakHeight: 1.5 });
    } else {
      appendCozyShingledRoof(b, {
        width: 4,
        depth: 4,
        eaveY: 2.4,
        peakHeight: 1.5,
        style,
      });
    }
    appendCozyConicalTurretRoof(b, {
      lx: 2.1,
      baseY: 2.8,
      lz: 1.8,
      radius: 0.9,
      height: 1.8,
      style,
      withFlag: true,
    });
    const merged = mergeVertexColoredGeometries(bucket);
    assert.ok(
      merged.getAttribute('position').count > 100,
      `Roof style ${style} must have geometry`
    );
    merged.dispose();
  }
});
