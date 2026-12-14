import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { COZY_CIVIC_BUILDING_IDS, appendCozyCivicBuilding } from './cozyCivicBuildings';
import { mergeVertexColoredGeometries } from './dioramaProps';

test('Etapa 3: All 6 Cozy Low Poly civic buildings ground deeply on slopes and merge into 1 draw call', () => {
  assert.equal(COZY_CIVIC_BUILDING_IDS.length, 6);

  const slopedTerrain = (wx: number, wz: number) => 1.0 - wx * 0.12 - wz * 0.11;

  for (let i = 0; i < COZY_CIVIC_BUILDING_IDS.length; i += 1) {
    const archetype = COZY_CIVIC_BUILDING_IDS[i]!;
    const bucket: THREE.BufferGeometry[] = [];
    const result = appendCozyCivicBuilding(bucket, {
      archetype,
      x: (i - 2.5) * 5.0,
      z: (i % 2 === 0 ? -1 : 1) * 4.5,
      rotY: i * 0.4,
      groundHeightAt: slopedTerrain,
    });

    assert.ok(
      bucket.length > 25,
      `${archetype} should produce detailed civic Low Poly parts`
    );
    assert.ok(
      result.footprintRadius >= 2.4 && result.footprintRadius <= 3.0,
      `${archetype} footprintRadius should fit civic plot`
    );

    if (archetype === 'iglesia_aldea') {
      assert.ok(result.rosetteAnchor, 'iglesia_aldea must expose rosetteAnchor');
      assert.ok(
        result.rosetteAnchor.y > result.grounding.floorY + 2.8,
        'Church rosette must sit high on the front gable'
      );
    }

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
      `${archetype} foundation skirt (${minY.toFixed(2)}) must extend cleanly below lowest terrain point (${result.grounding.minGroundY.toFixed(2)})`
    );
    assert.ok(
      maxY >= result.grounding.floorY + 3.6,
      `${archetype} roofline (${maxY.toFixed(2)}) must rise clearly above floor`
    );

    merged.dispose();
  }
});
