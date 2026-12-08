import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCALE_CATALOGS } from '../content/locales';
import {
  ALDEA_KIOSK_LAYOUT,
  computeAldeaBrisaGroundHeight,
  getAldeaIslandRimRadius,
  getAldeaPerimeterWallInnerRadius,
  getAldeaPerimeterWallRadius,
  getRioBrisaCenterZ,
  getRioBrisaProfile,
  RIO_BRISA_PIER,
  RIO_BRISA_WATER_Y,
  sampleAldeaBrisaBedHeight,
} from './aldeaTerrainMath';
import { SUPPORTED_LOCALES, translateKey } from './i18n';
import {
  CHARACTER_COLLIDER_RADIUS,
  findNearestActiveTrigger,
  getZoneNavigationLayout,
  resolveZoneCameraPosition,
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
  for (let i = 0; i < 28; i += 1) {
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

  // Plaza Aldea Brisa: trying to walk through the central Root Network crystal pedestal inside the walkable kiosk
  const beaconHit = resolveZoneCollision('aldea_brisa_plaza', 0, 0.4);
  assert.equal(beaconHit.collidedObstacle, true);
  assert.ok(
    Math.hypot(beaconHit.x, beaconHit.z) >=
      ALDEA_KIOSK_LAYOUT.crystalPedestalRadius + CHARACTER_COLLIDER_RADIUS - 0.02,
    `Central crystal pedestal must push Mito outside pedestal clearance (got r=${Math.hypot(beaconHit.x, beaconHit.z).toFixed(2)})`
  );

  // Plaza Aldea Brisa: trying to walk off the south island rim clamps cleanly inside expanded radius
  const rimClamp = resolveZoneCollision('aldea_brisa_plaza', 0, 26);
  assert.equal(rimClamp.clampedToBounds, true);
  assert.ok(rimClamp.z <= 23.2);

  // Plaza Aldea Brisa: Mito can walk continuously South across the Río Brisa wooden bridge to the future Plaza de la Ciencia landing
  let plazaState: CharacterMotionState = {
    x: -2.0,
    z: 12.2,
    yaw: 0,
    speed: 0,
    isMoving: false,
    isSprinting: false,
  };
  for (let i = 0; i < 28; i += 1) {
    const res = stepCharacterMovement('aldea_brisa_plaza', plazaState, {
      moveX: 0,
      moveZ: 1,
      cameraYaw: 0,
      sprint: true,
      dt: 0.035,
    });
    plazaState = res.state;
  }
  assert.ok(
    plazaState.z > 18.5,
    `Mito must cross the Río Brisa wooden bridge to the south landing (got z=${plazaState.z.toFixed(2)})`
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
      } else if (trigger.kind === 'npc') {
        assert.ok(trigger.npcId, `NPC trigger ${trigger.id} must specify npcId`);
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

test('E16 Casa de Mito bounding boxes keep full silhouette clearance from walls, seal narrow furniture pockets, and keep doorway clear', () => {
  // 1. Sprinting straight into all 4 perimeter walls must keep >= 0.50m center clearance from inner baseboards/railings
  const wallProbes: readonly [number, number][] = [
    [-10, 0.8], // left wall (inner face -4.25 -> max center -3.75)
    [10, 1.5], // right wall (inner face +4.25 -> max center +3.75)
    [0.0, -10], // back wall (inner face -3.55 -> min center -3.05)
    [0.0, 10], // veranda railing/posts (inner face +4.04 -> max center +3.54)
  ];
  for (const [px, pz] of wallProbes) {
    const res = resolveZoneCollision('aldea_brisa_casa', px, pz);
    assert.ok(
      res.x >= -3.75 - 1e-6 && res.x <= 3.75 + 1e-6,
      `Casa X must stay within [-3.75, 3.75] (got x=${res.x.toFixed(3)})`
    );
    assert.ok(
      res.z >= -3.05 - 1e-6 && res.z <= 3.54 + 1e-6,
      `Casa Z must stay within [-3.05, 3.54] (got z=${res.z.toFixed(3)})`
    );
  }

  // 2. Sealed narrow pockets behind bed, bookshelf, desk, and chest must reject penetration
  const behindBed = resolveZoneCollision('aldea_brisa_casa', -3.1, -3.25);
  assert.equal(behindBed.collidedObstacle, true);
  assert.ok(
    behindBed.x >= -2.1 + CHARACTER_COLLIDER_RADIUS - 1e-3 ||
      behindBed.z >= -0.17 + CHARACTER_COLLIDER_RADIUS - 1e-3,
    `Must be pushed out of sealed bed block (got ${behindBed.x.toFixed(2)}, ${behindBed.z.toFixed(2)})`
  );

  const behindDesk = resolveZoneCollision('aldea_brisa_casa', 1.5, -3.3);
  assert.equal(behindDesk.collidedObstacle, true);
  assert.ok(
    behindDesk.z >= -1.88 + CHARACTER_COLLIDER_RADIUS - 1e-3 ||
      behindDesk.x >= 2.8 + CHARACTER_COLLIDER_RADIUS - 1e-3 ||
      behindDesk.x <= 0.2 - CHARACTER_COLLIDER_RADIUS + 1e-3,
    `Must be pushed out of sealed desk block (got ${behindDesk.x.toFixed(2)}, ${behindDesk.z.toFixed(2)})`
  );

  const chestClasp = resolveZoneCollision('aldea_brisa_casa', 3.4, 0.35);
  assert.equal(chestClasp.collidedObstacle, true);
  assert.ok(
    chestClasp.x <= 3.32 - CHARACTER_COLLIDER_RADIUS + 1e-3,
    `Chest clasp collider must stop Mito at x <= 2.90 (got x=${chestClasp.x.toFixed(2)})`
  );

  // 3. Driving diagonally into the narrow slit between bookshelf (-0.55) and desk (+0.20) must never penetrate either box
  let nookState: CharacterMotionState = {
    x: -0.18,
    z: -1.1,
    yaw: Math.PI,
    speed: 0,
    isMoving: false,
    isSprinting: false,
  };
  for (let i = 0; i < 60; i += 1) {
    const step = stepCharacterMovement('aldea_brisa_casa', nookState, {
      moveX: 0,
      moveZ: -1,
      cameraYaw: 0,
      sprint: true,
      dt: 0.035,
    });
    nookState = step.state;
  }
  assert.ok(
    nookState.z >= -2.98 + CHARACTER_COLLIDER_RADIUS - 1e-3,
    `Mito must never enter the narrow bookshelf/desk slit (got z=${nookState.z.toFixed(3)})`
  );

  // 4. Walking straight south from interior spawn through center doorway reaches veranda exit portal cleanly
  let walkOut: CharacterMotionState = {
    x: 0.2,
    z: 0.8,
    yaw: 0,
    speed: 0,
    isMoving: false,
    isSprinting: false,
  };
  for (let i = 0; i < 45; i += 1) {
    const step = stepCharacterMovement('aldea_brisa_casa', walkOut, {
      moveX: 0,
      moveZ: 1,
      cameraYaw: 0,
      sprint: false,
      dt: 0.035,
    });
    walkOut = step.state;
  }
  assert.ok(
    walkOut.z >= 3.2,
    `Center doorway must allow unobstructed passage to veranda (got z=${walkOut.z.toFixed(2)})`
  );
  assert.equal(
    findNearestActiveTrigger('aldea_brisa_casa', walkOut.x, walkOut.z)?.id,
    'portal_casa_to_plaza'
  );
});

test('E16 interior camera containment prevents wall/pier clipping in Casa de Mito while preserving open views', () => {
  // Default follow camera at spawn looks cleanly through open veranda without clipping
  const defaultFollow = resolveZoneCameraPosition(
    'aldea_brisa_casa',
    { x: 0.2, y: 1.29, z: 0.8 },
    { x: 0.66, y: 3.09, z: 6.48 },
    'follow'
  );
  assert.equal(defaultFollow.clipped, false);

  // Follow camera pushing past left plaster wall gets pulled safely inside room bounds
  const leftWallClip = resolveZoneCameraPosition(
    'aldea_brisa_casa',
    { x: -3.2, y: 1.29, z: 0.6 },
    { x: -6.4, y: 3.09, z: 4.5 },
    'follow'
  );
  assert.equal(leftWallClip.clipped, true);
  assert.ok(
    leftWallClip.position.x >= -3.96,
    `Follow camera must stay clear of left plaster wall (got x=${leftWallClip.position.x.toFixed(2)})`
  );

  // Elevated cutaway Orbit preset stays unobstructed above the roof
  const elevatedOrbit = resolveZoneCameraPosition(
    'aldea_brisa_casa',
    { x: 0, y: 1.35, z: 0.2 },
    { x: 8.8, y: 7.2, z: 10.6 },
    'orbit'
  );
  assert.equal(elevatedOrbit.clipped, false);

  // Room-height Orbit camera swinging behind back plaster wall gets clipped safely inside
  const backWallOrbit = resolveZoneCameraPosition(
    'aldea_brisa_casa',
    { x: 0, y: 1.35, z: 0.2 },
    { x: 0, y: 2.2, z: -6.5 },
    'orbit'
  );
  assert.equal(backWallOrbit.clipped, true);
  assert.ok(
    backWallOrbit.position.z >= -3.25,
    `Room-height orbit camera must not pass behind back wall (got z=${backWallOrbit.position.z.toFixed(2)})`
  );

  // Exterior zones impose no interior wall clipping
  const plazaCam = resolveZoneCameraPosition(
    'aldea_brisa_plaza',
    { x: 0, y: 1.5, z: 0 },
    { x: -12, y: 5, z: -14 },
    'follow'
  );
  assert.equal(plazaCam.clipped, false);
});

test('E18 Aldea Brisa walkthrough validates Eólicas overlook, park benches/signposts colliders, and Sendero signposts', () => {
  // 1. Eólicas hill inspect point (11.6, -10.2) is cleanly walkable and triggers inspect_windmill_terrace
  const terracePos = resolveZoneCollision('aldea_brisa_plaza', 11.6, -10.2);
  assert.equal(terracePos.collidedObstacle, false);
  assert.equal(terracePos.clampedToBounds, false);
  assert.equal(
    findNearestActiveTrigger('aldea_brisa_plaza', terracePos.x, terracePos.z)?.id,
    'inspect_windmill_terrace'
  );

  // 2. Plaza benches, lamp posts, and structures block penetration cleanly
  const plazaSolidProbes: readonly [string, number, number][] = [
    ['west plaza bench', -2.65, 4.45],
    ['east plaza bench', 2.65, 4.45],
    ['west colonial lamp post', -4.45, 0.35],
    ['Capilla', 4.6, -10.4],
    ['Casa de Mito', -12.2, -2.0],
  ];
  for (const [label, px, pz] of plazaSolidProbes) {
    const hit = resolveZoneCollision('aldea_brisa_plaza', px, pz);
    assert.equal(
      hit.collidedObstacle,
      true,
      `E18 ${label} at (${px}, ${pz}) must act as a solid collider`
    );
  }

  // 3. Sendero trailhead & clearing signposts are solid while keeping trailhead spawn & bridge unobstructed
  const senderoSignHit = resolveZoneCollision('sendero_cristales', 2.4, 12.1);
  assert.equal(senderoSignHit.collidedObstacle, true);
  const trailheadSpawn = resolveZoneCollision('sendero_cristales', 0.0, 11.4);
  assert.equal(trailheadSpawn.collidedObstacle, false);
  assert.equal(trailheadSpawn.clampedToBounds, false);
});

test('Río Brisa sinuous channel blocks water continuously while keeping arched bridge and Remanso wooden pier walkable', () => {
  // 1. Sinuous curve & Remanso widening must sculpt a deep basin below water level
  const remansoProfile = getRioBrisaProfile(5.5);
  const bridgeProfile = getRioBrisaProfile(-2.0);
  assert.ok(
    remansoProfile.waterHalfWidth > bridgeProfile.waterHalfWidth + 1.0,
    `Remanso lagoon must widen significantly vs bridge channel (${remansoProfile.waterHalfWidth.toFixed(2)} vs ${bridgeProfile.waterHalfWidth.toFixed(2)})`
  );
  assert.ok(
    sampleAldeaBrisaBedHeight(5.5, remansoProfile.centerZ) < RIO_BRISA_WATER_Y - 0.55,
    'Remanso lagoon bed must be deeply carved beneath water surface'
  );
  assert.ok(
    computeAldeaBrisaGroundHeight(RIO_BRISA_PIER.centerX, 13.8) >
      RIO_BRISA_WATER_Y + 0.18,
    'Walkable wooden pier deck must sit cleanly above Remanso water level'
  );
  assert.ok(
    sampleAldeaBrisaBedHeight(RIO_BRISA_PIER.centerX, 13.8) < RIO_BRISA_WATER_Y - 0.25,
    'Lagoon bed beneath wooden pier must stay submerged so pilings anchor in water'
  );

  // 2. Continuous water collision along the entire sinuous channel (outside bridge & pier)
  for (let x = -15.5; x <= 19.0; x += 0.85) {
    if (x >= -4.2 && x <= 0.2) continue; // Arched bridge span
    const cz = getRioBrisaCenterZ(x);
    const probeZ = x >= 4.0 && x <= 6.8 ? cz + 0.85 : cz; // South of pier tip in pier column
    const hit = resolveZoneCollision('aldea_brisa_plaza', x, probeZ);
    assert.equal(
      hit.collidedObstacle,
      true,
      `Río Brisa water at (${x.toFixed(2)}, ${probeZ.toFixed(2)}) must block Mito without gaps`
    );
  }

  // 3. Mito can walk smoothly from the north shore onto the wooden pier over the Remanso and stops before falling off the tip
  let pierState: CharacterMotionState = {
    x: RIO_BRISA_PIER.centerX,
    z: 11.4,
    yaw: 0,
    speed: 0,
    isMoving: false,
    isSprinting: false,
  };
  for (let i = 0; i < 45; i += 1) {
    const res = stepCharacterMovement('aldea_brisa_plaza', pierState, {
      moveX: 0,
      moveZ: 1,
      cameraYaw: 0,
      sprint: false,
      dt: 0.035,
    });
    pierState = res.state;
  }
  assert.ok(
    pierState.z >= 13.6 && pierState.z <= RIO_BRISA_PIER.maxZ + 0.05,
    `Mito must walk out onto the wooden pier and stop cleanly at its tip (got z=${pierState.z.toFixed(2)})`
  );
});

test('E29 walkable Plaza Kiosk dual stairs, central crystal ring, bridge corner piers, and island stone perimeter wall collision', () => {
  // 1. Mito walks smoothly from South plaza up the South grand staircase into the kiosk interior
  const basePlazaY = sampleAldeaBrisaBedHeight(0, 4.0);
  const midStairY = computeAldeaBrisaGroundHeight(0, 2.75);
  const deckY = computeAldeaBrisaGroundHeight(1.35, 0);
  assert.ok(
    midStairY > basePlazaY + 0.08 && midStairY < deckY - 0.05,
    `South kiosk staircase must rise smoothly between plaza (${basePlazaY.toFixed(2)}) and kiosk deck (${deckY.toFixed(2)}), got ${midStairY.toFixed(2)}`
  );
  assert.ok(
    Math.abs(deckY - (basePlazaY + ALDEA_KIOSK_LAYOUT.deckHeightOffset)) < 0.03,
    `Kiosk deck height must elevate cleanly by ${ALDEA_KIOSK_LAYOUT.deckHeightOffset} m`
  );

  let state: CharacterMotionState = {
    x: 0,
    z: 4.2,
    yaw: Math.PI,
    speed: 0,
    isMoving: false,
    isSprinting: false,
  };
  for (let i = 0; i < 34; i += 1) {
    const res = stepCharacterMovement('aldea_brisa_plaza', state, {
      moveX: 0,
      moveZ: -1,
      cameraYaw: 0,
      sprint: false,
      dt: 0.035,
    });
    state = res.state;
  }
  // Stops cleanly at the South face of the central crystal pedestal inside the kiosk (z ≈ 1.00)
  assert.ok(
    state.z < 1.35 && state.z >= 0.95,
    `Mito must enter the kiosk via South stairs and reach the central crystal ring (got z=${state.z.toFixed(2)})`
  );

  // 2. Generous interior ring around the central crystal is collision-free on East, West, North, and South
  for (const [rx, rz] of [
    [1.35, 0],
    [-1.35, 0],
    [0, 1.35],
    [0, -1.35],
    [1.05, 0.95],
    [-1.05, -0.95],
  ] as const) {
    const probe = resolveZoneCollision('aldea_brisa_plaza', rx, rz);
    assert.equal(
      probe.collidedObstacle,
      false,
      `Kiosk interior ring at (${rx}, ${rz}) must remain freely walkable around the crystal`
    );
  }

  // 3. Mito can exit straight out the North grand staircase back to the north plaza
  let exitState: CharacterMotionState = {
    x: 0,
    z: -1.35,
    yaw: Math.PI,
    speed: 0,
    isMoving: false,
    isSprinting: false,
  };
  for (let i = 0; i < 32; i += 1) {
    const res = stepCharacterMovement('aldea_brisa_plaza', exitState, {
      moveX: 0,
      moveZ: -1,
      cameraYaw: 0,
      sprint: false,
      dt: 0.035,
    });
    exitState = res.state;
  }
  assert.ok(
    exitState.z < -3.6,
    `Mito must walk straight out of the kiosk via the North staircase (got z=${exitState.z.toFixed(2)})`
  );

  // 4. Closed diagonal balustrades block sideways clipping out of the kiosk
  const eastRailHit = resolveZoneCollision('aldea_brisa_plaza', 2.25, 0.15);
  assert.equal(
    eastRailHit.collidedObstacle,
    true,
    'East diagonal kiosk balustrade must block sideways clipping'
  );
  const westRailHit = resolveZoneCollision('aldea_brisa_plaza', -2.25, -0.15);
  assert.equal(
    westRailHit.collidedObstacle,
    true,
    'West diagonal kiosk balustrade must block sideways clipping'
  );

  // 5. All 4 dressed-stone bridge corner piers act as solid colliders while bridge center stays clear
  for (const [px, pz] of [
    [-3.72, 13.18],
    [-0.28, 13.18],
    [-3.72, 17.62],
    [-0.28, 17.62],
  ] as const) {
    const pierHit = resolveZoneCollision('aldea_brisa_plaza', px, pz);
    assert.equal(
      pierHit.collidedObstacle,
      true,
      `Bridge corner stone pier at (${px}, ${pz}) must block Mito cleanly`
    );
  }
  const bridgeCenterClear = resolveZoneCollision('aldea_brisa_plaza', -2.0, 15.4);
  assert.equal(bridgeCenterClear.collidedObstacle, false);
  assert.equal(bridgeCenterClear.clampedToBounds, false);

  // 6. 360-degree island perimeter wall math & collision match the inner masonry stone face cleanly
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 - Math.PI;
    const rimR = getAldeaIslandRimRadius(angle);
    const wallR = getAldeaPerimeterWallRadius(angle);
    const innerR = getAldeaPerimeterWallInnerRadius(angle);
    assert.ok(
      wallR < rimR - 0.85,
      `Stone perimeter wall (r=${wallR.toFixed(2)}) must sit solidly inside cliff rim (r=${rimR.toFixed(2)}) at angle ${angle.toFixed(2)}`
    );
    const probeDist = 28.0;
    const clamped = resolveZoneCollision(
      'aldea_brisa_plaza',
      Math.cos(angle) * probeDist,
      Math.sin(angle) * probeDist
    );
    assert.equal(clamped.clampedToBounds, true);
    const clampedR = Math.hypot(clamped.x, clamped.z);
    const maxExpectedR = innerR - CHARACTER_COLLIDER_RADIUS + 0.08;
    assert.ok(
      clampedR <= maxExpectedR,
      `Mito at angle ${angle.toFixed(2)} must clamp cleanly inside stone wall inner face (${clampedR.toFixed(2)} <= ${maxExpectedR.toFixed(2)})`
    );
  }
});
