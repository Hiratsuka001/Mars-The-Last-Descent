import { beforeEach, describe, expect, it } from 'vitest';
import {
  getSavedProgress,
  hasSavedWorldRun,
  parseSavedProgressPayload,
  resetProgress,
  saveProgress,
} from '../saveManager';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return store;
}

describe('saveManager migration and corrupt-save handling', () => {
  let store: Map<string, string>;

  beforeEach(() => {
    store = installMemoryLocalStorage();
  });

  it('returns default v3 progress when no save exists', () => {
    const progress = getSavedProgress();
    expect(progress.version).toBe(3);
    expect(progress.currentChapter).toBe(0);
    expect(progress.unlockedMissions).toEqual([]);
    expect(progress.moonChapter?.completed).toBe(false);
    expect(hasSavedWorldRun()).toBe(false);
  });

  it('migrates legacy v1 and v2 saves to v3 with derived logs and upgrades', () => {
    const v1Save = {
      currentChapter: 4,
      unlockedMissions: ['sojourner'],
      worldSave: {
        seed: 19970704,
        playerTileX: 12,
        playerTileY: -8,
        playerFacing: 'left',
        collectedPartIds: ['part_drive_motor', 'part_solar_bus'],
        completedEquipmentIds: ['eq_sojourner', 'eq_opportunity'],
        exploredFog: null,
        shipRepaired: false,
        playTimeSeconds: 120,
        lastSavedAt: 1700000000000,
        upgrades: { jetpack: true, scan: 2, minimap: 99 },
      },
    };

    store.set('beyond_depth_save_v1', JSON.stringify(v1Save));
    const migrated = getSavedProgress();

    expect(migrated.version).toBe(3);
    expect(migrated.currentChapter).toBe(4);
    expect(migrated.worldSave?.version).toBe(3);
    expect(migrated.worldSave?.recoveredLogIds).toEqual(['log_sojourner', 'log_opportunity']);
    expect(migrated.worldSave?.upgrades).toEqual({
      jetpack: 1,
      scan: 2,
      minimap: 2,
      stormResist: 0,
      headlamp: 0,
      coldResist: 0,
      o2Tank: 0,
      drone: 0,
      droneRange: 0,
      droneBattery: 0,
      rockAnalyser: 0,
    });
    expect(migrated.worldSave?.solTime).toBe(0.35);
    expect(migrated.worldSave?.collectedMinorFindIds).toEqual([]);
    expect(migrated.worldSave?.collectedMinorFindCategories).toEqual([]);
    expect(migrated.worldSave?.minorFindProgress).toBe(0);
    expect(migrated.worldSave?.analysedSampleIds).toEqual([]);
    expect(migrated.worldSave?.analysedMinorFindCategories).toEqual([]);
    expect(migrated.worldSave?.mysterySiteDiscovered).toBe(false);
    expect(migrated.worldSave?.discoveredStorySpotIds).toEqual([]);
    expect(migrated.worldSave?.discoveredStorySpotKinds).toEqual([]);
    expect(migrated.worldSave?.supplyDropsClaimed).toBe(0);
    expect(migrated.worldSave?.activeQuests).toEqual([]);
    expect(migrated.worldSave?.completedQuestIds).toEqual([]);
    expect(migrated.worldSave?.novaBond).toBe(0);
    // Legacy worldSave without moonChapter marks moonChapter completed so existing Mars players aren't sent back
    expect(migrated.moonChapter?.completed).toBe(true);
    expect(hasSavedWorldRun()).toBe(true);
  });

  it('persists and sanitizes active quests and completed quest IDs', () => {
    const payload = JSON.stringify({
      version: 3,
      currentChapter: 4,
      worldSave: {
        seed: 42,
        activeQuests: [
          { id: 'q_minor_5', progress: 3 },
          { id: 'unknown_quest', progress: 99 },
          { id: 'q_meteorite_5', progress: 99 },
        ],
        completedQuestIds: ['q_pet_nova', 123],
      },
    });
    const parsed = parseSavedProgressPayload(payload);
    expect(parsed?.worldSave?.activeQuests).toEqual([
      { id: 'q_minor_5', progress: 3 },
      { id: 'q_meteorite_5', progress: 5 },
    ]);
    expect(parsed?.worldSave?.completedQuestIds).toEqual(['q_pet_nova']);
  });

  it('persists and sanitizes minor find fields cleanly', () => {
    const payload = JSON.stringify({
      version: 3,
      currentChapter: 4,
      worldSave: {
        seed: 42,
        collectedMinorFindIds: ['mf_10_12', 99, 'mf_-4_8'],
        minorFindProgress: 3,
      },
    });
    const parsed = parseSavedProgressPayload(payload);
    expect(parsed?.worldSave?.collectedMinorFindIds).toEqual(['mf_10_12', 'mf_-4_8']);
    expect(parsed?.worldSave?.minorFindProgress).toBe(3);

    const negPayload = JSON.stringify({
      version: 3,
      currentChapter: 4,
      worldSave: {
        seed: 42,
        minorFindProgress: -5,
      },
    });
    expect(parseSavedProgressPayload(negPayload)?.worldSave?.minorFindProgress).toBe(0);
  });

  it('sanitizes field-site IDs and keeps old saves without them loading', () => {
    const payload = JSON.stringify({
      version: 3,
      currentChapter: 4,
      worldSave: {
        seed: 42,
        revealedO2CacheIds: ['o2c_10_12', 'o2c_10_12', 'mf_1_1', 7, 'o2c_-40_8'],
        openedO2CacheIds: ['o2c_10_12', 'svy_3_3'],
        scannedSurveySiteIds: ['svy_3_3', 'o2c_1_1', null],
      },
    });
    const ws = parseSavedProgressPayload(payload)?.worldSave;
    expect(ws?.revealedO2CacheIds).toEqual(['o2c_10_12', 'o2c_-40_8']);
    expect(ws?.openedO2CacheIds).toEqual(['o2c_10_12']);
    expect(ws?.scannedSurveySiteIds).toEqual(['svy_3_3']);

    const oldSave = JSON.stringify({ version: 3, currentChapter: 4, worldSave: { seed: 42 } });
    const oldWs = parseSavedProgressPayload(oldSave)?.worldSave;
    expect(oldWs?.revealedO2CacheIds).toEqual([]);
    expect(oldWs?.openedO2CacheIds).toEqual([]);
    expect(oldWs?.scannedSurveySiteIds).toEqual([]);
  });

  it('prefers v3 over v2 and v1 when present', () => {
    store.set('beyond_depth_save_v1', JSON.stringify({ currentChapter: 2 }));
    store.set('beyond_depth_save_v2', JSON.stringify({ currentChapter: 3 }));
    store.set('beyond_depth_save_v3', JSON.stringify({ version: 3, currentChapter: 8 }));

    const progress = getSavedProgress();
    expect(progress.currentChapter).toBe(8);
  });

  it('safely falls back to defaults for malformed JSON or non-object saves', () => {
    for (const corrupt of ['{not valid json', 'null', '[]', '"hello"', '42', 'true']) {
      expect(parseSavedProgressPayload(corrupt)).toBeNull();
    }

    store.set('beyond_depth_save_v3', '{corrupt-json');
    const progress = getSavedProgress();
    expect(progress.version).toBe(3);
    expect(progress.currentChapter).toBe(0);
    expect(hasSavedWorldRun()).toBe(false);
  });

  it('sanitizes partial or wrongly-typed fields inside an object save without crashing', () => {
    const partialCorrupt = {
      currentChapter: 999,
      unlockedMissions: ['ok_id', 123, null],
      stormDecisionMade: { bad: true },
      isMuted: 'yes',
      worldSave: {
        seed: '',
        playerTileX: 'not-a-number',
        playerTileY: Number.NaN,
        playerFacing: 'diagonal',
        collectedPartIds: ['part_drive_motor', 42],
        completedEquipmentIds: 'not-an-array',
        exploredFog: { version: 1, revealedCount: 5, chunks: { '0,0': 'abc', bad: 999 } },
        playTimeSeconds: -50,
        researchPoints: 'lots',
        upgrades: null,
      },
      moonChapter: {
        relicIds: ['moon_luna9', 7],
        completed: 1,
      },
    };

    store.set('beyond_depth_save_v3', JSON.stringify(partialCorrupt));
    const progress = getSavedProgress();

    expect(progress.currentChapter).toBe(0);
    expect(progress.unlockedMissions).toEqual(['ok_id']);
    expect(progress.stormDecisionMade).toBeNull();
    expect(progress.isMuted).toBe(false);
    expect(progress.worldSave?.seed).toBe(19970704);
    expect(progress.worldSave?.playerTileX).toBe(0);
    expect(progress.worldSave?.playerFacing).toBe('down');
    expect(progress.worldSave?.collectedPartIds).toEqual(['part_drive_motor']);
    expect(progress.worldSave?.completedEquipmentIds).toEqual([]);
    expect(progress.worldSave?.exploredFog?.chunks).toEqual({ '0,0': 'abc' });
    expect(progress.worldSave?.playTimeSeconds).toBe(0);
    expect(progress.worldSave?.researchPoints).toBe(0);
    expect(progress.moonChapter?.relicIds).toEqual(['moon_luna9']);
    expect(progress.moonChapter?.completed).toBe(true);
    expect(hasSavedWorldRun()).toBe(true);
  });

  it('clamps new suit, drone, and rockAnalyser upgrades to their per-line max levels', () => {
    const payload = JSON.stringify({
      version: 3,
      currentChapter: 4,
      worldSave: {
        seed: 77,
        upgrades: {
          stormResist: 99,
          headlamp: 2,
          coldResist: -3,
          drone: 4,
          droneRange: 3,
          droneBattery: 1,
          rockAnalyser: true,
        },
      },
    });
    const parsed = parseSavedProgressPayload(payload);
    expect(parsed?.worldSave?.upgrades).toEqual({
      jetpack: 0,
      scan: 0,
      minimap: 0,
      stormResist: 3,
      headlamp: 2,
      coldResist: 0,
      o2Tank: 0,
      drone: 1,
      droneRange: 3,
      droneBattery: 1,
      rockAnalyser: 1,
    });
  });

  it('sanitizes rock analyser fields cleanly and rejects unknown IDs', () => {
    const payload = JSON.stringify({
      version: 3,
      currentChapter: 4,
      worldSave: {
        seed: 77,
        collectedMinorFindCategories: ['meteorite', 'invalid_rock', 'meteorite', 'frost'],
        analysedSampleIds: ['sample_hematite_blueberry', 'fake_sample', 'sample_hematite_blueberry'],
        analysedMinorFindCategories: ['meteorite', 'fake_cat', 42],
        mysterySiteDiscovered: true,
      },
    });
    const parsed = parseSavedProgressPayload(payload);
    expect(parsed?.worldSave?.collectedMinorFindCategories).toEqual(['meteorite', 'frost']);
    expect(parsed?.worldSave?.analysedSampleIds).toEqual(['sample_hematite_blueberry']);
    expect(parsed?.worldSave?.analysedMinorFindCategories).toEqual(['meteorite']);
    expect(parsed?.worldSave?.mysterySiteDiscovered).toBe(true);
  });

  it('persists and clamps Mars rover position and battery while preserving legacy saves without rover', () => {
    const legacy = parseSavedProgressPayload(
      JSON.stringify({ version: 3, currentChapter: 4, worldSave: { seed: 42 } }),
    );
    expect(legacy?.worldSave?.rover).toBeUndefined();

    const valid = parseSavedProgressPayload(
      JSON.stringify({
        version: 3,
        currentChapter: 4,
        worldSave: {
          seed: 42,
          rover: { x: 412.46, y: -128.33, angle: 1.5708, battery: 145, isDriving: 1 },
        },
      }),
    );
    expect(valid?.worldSave?.rover).toEqual({
      x: 412.5,
      y: -128.3,
      angle: 1.571,
      battery: 100,
      isDriving: true,
    });

    const invalid = parseSavedProgressPayload(
      JSON.stringify({
        version: 3,
        currentChapter: 4,
        worldSave: {
          seed: 42,
          rover: { x: 'bad', y: 10, battery: 50 },
        },
      }),
    );
    expect(invalid?.worldSave?.rover).toBeUndefined();
  });

  it('persists and clamps novaBond in 0..100 while loading legacy saves with bond 0', () => {
    const legacy = parseSavedProgressPayload(
      JSON.stringify({ version: 3, currentChapter: 4, worldSave: { seed: 42 } }),
    );
    expect(legacy?.worldSave?.novaBond).toBe(0);

    const clamped = parseSavedProgressPayload(
      JSON.stringify({
        version: 3,
        currentChapter: 4,
        worldSave: { seed: 42, novaBond: 145 },
      }),
    );
    expect(clamped?.worldSave?.novaBond).toBe(100);

    const valid = parseSavedProgressPayload(
      JSON.stringify({
        version: 3,
        currentChapter: 4,
        worldSave: { seed: 42, novaBond: 56 },
      }),
    );
    expect(valid?.worldSave?.novaBond).toBe(56);
  });

  it('persists positive oxygenLevel and omits 0 / missing values so old saves load full', () => {
    const legacy = parseSavedProgressPayload(
      JSON.stringify({ version: 3, currentChapter: 4, worldSave: { seed: 42 } }),
    );
    expect(legacy?.worldSave?.oxygenLevel).toBeUndefined();

    const zeroO2 = parseSavedProgressPayload(
      JSON.stringify({ version: 3, currentChapter: 4, worldSave: { seed: 42, oxygenLevel: 0 } }),
    );
    expect(zeroO2?.worldSave?.oxygenLevel).toBeUndefined();

    const positiveO2 = parseSavedProgressPayload(
      JSON.stringify({ version: 3, currentChapter: 4, worldSave: { seed: 42, oxygenLevel: 64.38 } }),
    );
    expect(positiveO2?.worldSave?.oxygenLevel).toBe(64.4);
  });

  it('saves and resets all storage keys cleanly', () => {
    const progress = getSavedProgress();
    progress.currentChapter = 4;
    expect(saveProgress(progress, true)).toBe(true);
    expect(getSavedProgress().currentChapter).toBe(4);

    store.set('beyond_depth_save_v1', '{}');
    store.set('beyond_depth_save_v2', '{}');
    resetProgress();
    expect(store.size).toBe(0);
  });
});
