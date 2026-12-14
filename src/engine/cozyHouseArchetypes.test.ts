import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  COZY_HOUSE_ARCHETYPE_IDS,
  appendCozyHouseArchetype,
} from './cozyHouseArchetypes';
import { mergeVertexColoredGeometries } from './dioramaProps';

test('Etapa 2: All 6 Cozy Low Poly house archetypes build cleanly on sloped terrain with deep grounding and 1 draw call', () => {
  assert.equal(COZY_HOUSE_ARCHETYPE_IDS.length, 6);

  const slopedTerrain = (wx: number, wz: number) => 1.2 - wx * 0.14 + wz * 0.09;

  for (let i = 0; i < COZY_HOUSE_ARCHETYPE_IDS.length; i += 1) {
    const archetype = COZY_HOUSE_ARCHETYPE_IDS[i]!;
    const bucket: THREE.BufferGeometry[] = [];
    const result = appendCozyHouseArchetype(bucket, {
      archetype,
      x: (i - 2.5) * 4.2,
      z: (i % 2 === 0 ? -1 : 1) * 3.5,
      rotY: i * 0.55,
      groundHeightAt: slopedTerrain,
    });

    assert.ok(bucket.length > 30, `${archetype} should produce rich Low Poly parts`);
    assert.ok(
      result.footprintRadius >= 2.0 && result.footprintRadius <= 2.6,
      `${archetype} footprintRadius should match village plot scale`
    );

    const merged = mergeVertexColoredGeometries(bucket);
    const pos = merged.getAttribute('position') as THREE.BufferAttribute;
    const col = merged.getAttribute('color') as THREE.BufferAttribute;
    assert.ok(pos && col && pos.count === col.count && pos.count > 300);

    let minY = Infinity;
    let maxY = -Infinity;
    for (let v = 0; v < pos.count; v += 1) {
      const x = pos.getX(v);
      const y = pos.getY(v);
      const z = pos.getZ(v);
      assert.ok(
        Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z),
        `${archetype} must have zero NaN vertices`
      );
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    assert.ok(
      minY <= result.grounding.minGroundY - 0.55,
      `${archetype} foundation skirt (${minY.toFixed(2)}) must sink below lowest slope point (${result.grounding.minGroundY.toFixed(2)})`
    );
    assert.ok(
      maxY >= result.grounding.floorY + 3.4,
      `${archetype} roofline (${maxY.toFixed(2)}) must rise cleanly above floor (${result.grounding.floorY.toFixed(2)})`
    );

    merged.dispose();
  }
});
