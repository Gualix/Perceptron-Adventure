import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setSharedCsrfToken } from './authService';
import { deleteCustomNpc, saveCustomNpc } from './npcRepository';
import { removeWorldMapBlueprint, saveWorldMapBlueprint } from './worldMapRepository';
import type {
  CustomNpcDefinition,
  WorldMapBlueprint,
} from '../../packages/contracts/src/index';

const SAMPLE_BLUEPRINT: WorldMapBlueprint = {
  id: 'aldea_brisa_plaza',
  targetZoneId: 'aldea_brisa_plaza',
  name: 'Intento No Autorizado',
  seed: 12345,
  biome: 'breeze_plaza',
  topology: 'organic_archipelago',
  sizeTier: 'standard',
  elevation: { profile: 'gentle_rolling', amplitude: 1.5, terraceLevels: 2 },
  river: { mode: 'meandering_stream', width: 2.4, bridges: 1, waterfall: false },
  paths: { style: 'cobble', width: 1.5 },
  assets: {
    housesCount: 4,
    houseVariety: 'mixed',
    includeWorkshop: true,
    villageProps: 'cozy',
    treeDensity: 'balanced',
    rockDensity: 'balanced',
    fenceStyle: 'wood_pasture',
    fenceEnclosures: 1,
    animals: { cows: 1, sheep: 2, chickens: 2 },
  },
  reliefStamps: [],
  customPalette: null,
  interiorKit: null,
};

const SAMPLE_NPC: CustomNpcDefinition = {
  schemaVersion: 1,
  id: 'npc_unauthorized_test',
  name: 'Intruso',
  role: 'Bloqueado',
  bio: 'No debe persistir ante 403.',
  personality: 'wise_scholar',
  traits: ['Prueba'],
  storyChapter: 'prologo',
  zoneId: 'aldea_brisa_plaza',
  position: [1, 1],
  yawDegrees: 0,
  palette: {
    skinHex: '#F1C6A5',
    hairHex: '#3E2B22',
    tunicHex: '#3D7A68',
    accentHex: '#E7B95A',
    trimHex: '#77C9D4',
    bootHex: '#4A3528',
    hairStyle: 'bun',
    outfitStyle: 'artisan_tunic',
    eyewear: 'none',
    earrings: 'none',
    propKind: 'none',
    bodyScale: { height: 1, width: 1 },
  },
  dialogue: {
    greeting: 'Hola',
    choices: [{ id: 'c1', label: 'Salir', reply: 'Adiós' }],
  },
  isCanonicalOverride: false,
};

describe('Admin repository client mutation guards', () => {
  it('refuses local shadowing when server rejects world-map and NPC mutations with 403', async () => {
    const originalFetch = globalThis.fetch;
    const originalWindow = (globalThis as { window?: unknown }).window;
    const storageMap = new Map<string, string>();
    const fakeLocalStorage = {
      getItem: (key: string) => storageMap.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storageMap.set(key, value);
      },
      removeItem: (key: string) => {
        storageMap.delete(key);
      },
    };
    (globalThis as { window?: unknown }).window = { localStorage: fakeLocalStorage };
    setSharedCsrfToken('test-csrf-token-player');
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({ code: 'FORBIDDEN', message: 'Admin privileges required.' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    try {
      const mapResult = await saveWorldMapBlueprint(SAMPLE_BLUEPRINT, {
        apiBaseUrl: 'http://localhost:3000',
      });
      assert.equal(mapResult.ok, false);
      assert.equal(mapResult.persistedToServer, false);
      assert.equal(storageMap.has('perceptron.worldMaps.v1'), false);

      const npcResult = await saveCustomNpc(SAMPLE_NPC, {
        apiBaseUrl: 'http://localhost:3000',
      });
      assert.equal(npcResult.ok, false);
      assert.equal(npcResult.persistedToServer, false);
      assert.equal(storageMap.has('perceptron.customNpcs.v1'), false);

      storageMap.set('perceptron.customNpcs.v1', JSON.stringify({ keep: true }));
      const delNpc = await deleteCustomNpc('npc_unauthorized_test', {
        apiBaseUrl: 'http://localhost:3000',
      });
      assert.equal(delNpc.ok, false);
      assert.equal(delNpc.deletedFromServer, false);

      storageMap.set('perceptron.worldMaps.v1', JSON.stringify({ keep: true }));
      await removeWorldMapBlueprint('aldea_brisa_plaza', {
        apiBaseUrl: 'http://localhost:3000',
      });
      assert.equal(
        storageMap.get('perceptron.worldMaps.v1'),
        JSON.stringify({ keep: true })
      );
    } finally {
      globalThis.fetch = originalFetch;
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
      setSharedCsrfToken(null);
    }
  });
});
