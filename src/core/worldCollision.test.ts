import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCALE_CATALOGS } from '../content/locales';
import { SUPPORTED_LOCALES, translateKey } from './i18n';
import {
  findNearestActiveTrigger,
  getZoneNavigationLayout,
  resolveZoneCollision,
  SPRINT_SPEED_MPS,
  stepCharacterMovement,
  WALK_SPEED_MPS,
  type CharacterMotionState,
} from './worldCollision';
import { ALPHA_ZONE_IDS, WORLD_ZONE_MANIFEST } from './worldManifest';

test('E16 every spawn point in every Alpha zone is inside walkable bounds and clear of solid obstacles', () => {
  for (const zoneId of ALPHA_ZONE_IDS) {
    const manifest = WORLD_ZONE_MANIFEST[zoneId];
    for (const spawn of manifest.spawnPoints) {
      const [sx, , sz] = spawn.position;
      const resolved = resolveZoneCollision(zoneId, sx, sz);
      assert.equal(
        resolved.collidedObstacle,
        false,
        `Spawn ${zoneId}:${spawn.id} must not collide with any obstacle`
      );
      assert.equal(
        resolved.clampedToBounds,
        false,
        `Spawn ${zoneId}:${spawn.id} must sit inside walkable region`
      );
      assert.ok(
        Math.hypot(resolved.x - sx, resolved.z - sz) < 0.01,
        `Spawn ${zoneId}:${spawn.id} shifted unexpectedly by collision resolver`
      );
    }
  }
});

test('E16 obstacle collisions block penetration and allow smooth sliding in all three zones', () => {
  // Casa de Mito: trying to walk straight through Darío's study desk
  const casaStart: CharacterMotionState = {
    x: 1.5,
    z: -1.1,
    yaw: Math.PI,
    speed: 0,
    isMoving: false,
    isSprinting: false,
  };
  let state = casaStart;
  let hitObstacle = false;
  for (let i = 0; i < 40; i += 1) {
    const res = stepCharacterMovement('aldea_brisa_casa', state, {
      moveX: 0,
      moveZ: -1,
      cameraYaw: 0,
      sprint: false,
      dt: 0.04,
    });
    state = res.state;
    if (res.collidedObstacle) {
      hitObstacle = true;
    }
  }
  assert.equal(hitObstacle, true, 'Walking into Casa desk/stool must collide');
  assert.ok(
    state.z > -1.85,
    `Mito must stay outside desk bounds (got z=${state.z.toFixed(2)})`
  );

  // Plaza Aldea Brisa: trying to walk through the central Root Network beacon
  const beaconHit = resolveZoneCollision('aldea_brisa_plaza', 0, 0.4);
  assert.equal(beaconHit.collidedObstacle, true);
  assert.ok(Math.hypot(beaconHit.x, beaconHit.z - 0.4) >= 1.85);

  // Plaza Aldea Brisa: trying to walk off the south island rim clamps cleanly inside main radius
  const rimClamp = resolveZoneCollision('aldea_brisa_plaza', 0, 25);
  assert.equal(rimClamp.clampedToBounds, true);
  assert.ok(rimClamp.z <= 14.5);

  // Plaza Aldea Brisa: Mito can walk continuously East across the arched wooden bridge onto the East Satellite Islet
  let plazaState: CharacterMotionState = {
    x: 11.5,
    z: -1.6,
    yaw: Math.PI / 2,
    speed: 0,
    isMoving: false,
    isSprinting: false,
  };
  for (let i = 0; i < 65; i += 1) {
    const res = stepCharacterMovement('aldea_brisa_plaza', plazaState, {
      moveX: 1,
      moveZ: 0,
      cameraYaw: 0,
      sprint: true,
      dt: 0.035,
    });
    plazaState = res.state;
  }
  assert.ok(
    plazaState.x > 21.0,
    `Mito must cross the arched wooden bridge onto the East Satellite Islet (got x=${plazaState.x.toFixed(2)})`
  );
  const isletTrigger = findNearestActiveTrigger(
    'aldea_brisa_plaza',
    plazaState.x,
    plazaState.z
  );
  assert.equal(isletTrigger?.id, 'inspect_islet_lookout');
});

test('E16 Mito can walk continuously across the Sendero suspension bridge without falling off sides', () => {
  // Walk north from south plateau (z=10.5) across suspension bridge to north plateau (z=-9.5)
  let state: CharacterMotionState = {
    x: 0,
    z: 10.5,
    yaw: Math.PI,
    speed: 0,
    isMoving: false,
    isSprinting: false,
  };
  for (let i = 0; i < 120; i += 1) {
    const res = stepCharacterMovement('sendero_cristales', state, {
      moveX: 0,
      moveZ: -1,
      cameraYaw: 0,
      sprint: true,
      dt: 0.035,
    });
    state = res.state;
  }
  assert.ok(
    state.z < -8.5,
    `Mito should traverse the Sendero bridge to the north plateau (got z=${state.z.toFixed(2)})`
  );

  // Verify mid-bridge sideways guardrails clamp X within [-1.12, +1.12]
  const bridgeSide = resolveZoneCollision('sendero_cristales', 3.5, 0.2);
  assert.equal(bridgeSide.clampedToBounds, true);
  assert.ok(
    Math.abs(bridgeSide.x) <= 1.0,
    `Bridge guardrails must prevent falling off sides (got x=${bridgeSide.x.toFixed(2)})`
  );
});

test('E16 sprint speed exceeds walk speed and triggers resolve cleanly with localized copy in all 5 locales', () => {
  const start: CharacterMotionState = {
    x: 0,
    z: 5.5,
    yaw: 0,
    speed: 0,
    isMoving: false,
    isSprinting: false,
  };
  const walkStep = stepCharacterMovement('aldea_brisa_plaza', start, {
    moveX: 1,
    moveZ: 0,
    cameraYaw: 0,
    sprint: false,
    dt: 0.04,
  });
  const sprintStep = stepCharacterMovement('aldea_brisa_plaza', start, {
    moveX: 1,
    moveZ: 0,
    cameraYaw: 0,
    sprint: true,
    dt: 0.04,
  });
  assert.ok(walkStep.state.speed >= WALK_SPEED_MPS * 0.9);
  assert.ok(sprintStep.state.speed >= SPRINT_SPEED_MPS * 0.9);
  assert.ok(sprintStep.state.speed > walkStep.state.speed);

  for (const zoneId of ALPHA_ZONE_IDS) {
    const layout = getZoneNavigationLayout(zoneId);
    assert.ok(layout.triggers.length >= 2, `${zoneId} must expose at least 2 triggers`);

    for (const trigger of layout.triggers) {
      const detected = findNearestActiveTrigger(zoneId, trigger.x, trigger.z);
      assert.equal(detected?.id, trigger.id);

      if (trigger.kind === 'portal') {
        assert.ok(trigger.targetZoneId, `Portal ${trigger.id} must specify targetZoneId`);
        assert.ok(
          WORLD_ZONE_MANIFEST[trigger.targetZoneId],
          `Portal ${trigger.id} target zone must exist`
        );
      } else {
        assert.ok(trigger.inspectTitleKey);
        assert.ok(trigger.inspectBodyKey);
      }

      for (const locale of SUPPORTED_LOCALES) {
        const label = translateKey(LOCALE_CATALOGS, locale.code, trigger.labelKey);
        const action = translateKey(LOCALE_CATALOGS, locale.code, trigger.actionKey);
        assert.notEqual(label, trigger.labelKey);
        assert.notEqual(action, trigger.actionKey);
        if (trigger.inspectTitleKey && trigger.inspectBodyKey) {
          assert.notEqual(
            translateKey(LOCALE_CATALOGS, locale.code, trigger.inspectTitleKey),
            trigger.inspectTitleKey
          );
          assert.notEqual(
            translateKey(LOCALE_CATALOGS, locale.code, trigger.inspectBodyKey),
            trigger.inspectBodyKey
          );
        }
      }
    }
  }
});
