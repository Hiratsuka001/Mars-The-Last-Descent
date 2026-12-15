import { describe, expect, it } from 'vitest';
import { GAME_CONSTANTS } from '../../data/gameFacts';
import { SURVEY_FACTS } from '../../data/surveyFacts';
import { CHUNK_SIZE, WorldChunkManager } from '../chunk';
import { CollisionSystem } from '../collision';

/**
 * Minor-find IDs from before field sites existed. Saves store these IDs, so
 * adding new chunk content must never change them.
 */
const MINOR_FIND_SNAPSHOT: Record<string, string[]> = {
  "4242:0,0": [
    "mf_30_22:backshell:1",
    "mf_13_30:backshell:2",
    "mf_24_16:instrument:2",
    "mf_8_7:ventifact:1",
    "mf_28_6:basalt:0",
    "mfn_12_19:night_frost_glint:1",
    "mfn_14_11:night_mineral_glint:0",
    "mfn_12_4:night_frost_glint:1"
  ],
  "4242:1,0": [
    "mf_33_10:ventifact:2",
    "mf_49_26:basalt:2",
    "mf_43_7:instrument:1",
    "mf_34_24:instrument:0",
    "mf_41_23:instrument:1",
    "mf_60_28:instrument:2",
    "mfn_50_8:night_mineral_glint:0",
    "mfn_42_19:night_frost_glint:0",
    "mfn_36_7:night_frost_glint:2"
  ],
  "4242:-1,2": [
    "mf_-2_86:frost:2",
    "mf_-31_73:backshell:0",
    "mf_-13_72:frost:0",
    "mf_-3_80:ventifact:1",
    "mf_-7_85:instrument:0",
    "mfn_-13_92:night_frost_glint:2",
    "mfn_-27_70:night_mineral_glint:1"
  ],
  "4242:3,-2": [
    "mf_116_-63:backshell:2",
    "mf_102_-50:basalt:0",
    "mf_99_-34:basalt:0",
    "mf_124_-45:instrument:2",
    "mf_117_-53:instrument:0",
    "mf_102_-61:meteorite:0",
    "mfn_123_-56:night_frost_glint:0",
    "mfn_106_-37:night_frost_glint:2"
  ],
  "4242:5,5": [
    "mf_187_165:ventifact:0",
    "mf_167_167:frost:1",
    "mf_162_169:frost:0",
    "mf_175_180:instrument:2",
    "mf_182_184:ventifact:0",
    "mf_178_185:instrument:2",
    "mfn_179_179:night_mineral_glint:0",
    "mfn_179_167:night_mineral_glint:0",
    "mfn_170_176:night_frost_glint:2"
  ],
  "19970704:0,0": [
    "mf_22_10:instrument:0",
    "mf_2_23:backshell:2",
    "mf_11_19:frost:2",
    "mf_14_15:frost:0",
    "mfn_19_27:night_frost_glint:2",
    "mfn_25_13:night_mineral_glint:1"
  ],
  "19970704:1,0": [
    "mf_58_11:instrument:1",
    "mf_47_2:basalt:2",
    "mf_38_23:basalt:2",
    "mf_57_27:frost:1",
    "mfn_33_23:night_frost_glint:1",
    "mfn_37_19:night_frost_glint:0",
    "mfn_55_5:night_mineral_glint:2"
  ],
  "19970704:-1,2": [
    "mf_-9_75:ventifact:2",
    "mf_-19_80:frost:0",
    "mf_-9_88:ventifact:1",
    "mf_-6_82:ventifact:1",
    "mf_-4_75:ventifact:2",
    "mfn_-4_71:night_mineral_glint:1",
    "mfn_-28_67:night_mineral_glint:2",
    "mfn_-14_88:night_frost_glint:2"
  ],
  "19970704:3,-2": [],
  "19970704:5,5": [
    "mf_176_168:backshell:1",
    "mf_163_187:ventifact:1",
    "mf_169_187:instrument:1",
    "mf_179_190:backshell:1",
    "mf_176_183:instrument:1",
    "mfn_180_161:night_mineral_glint:0",
    "mfn_170_172:night_frost_glint:1",
    "mfn_173_188:night_frost_glint:2"
  ]
};

const CHUNKS: Array<[number, number]> = [];
for (let cy = -4; cy <= 4; cy++) for (let cx = -4; cx <= 4; cx++) CHUNKS.push([cx, cy]);

describe('field sites in chunk generation', () => {
  it('leaves existing minor-find IDs unchanged', () => {
    for (const [key, expected] of Object.entries(MINOR_FIND_SNAPSHOT)) {
      const [seed, coords] = key.split(':');
      const [cx, cy] = coords.split(',').map(Number);
      const world = new WorldChunkManager(Number(seed));
      const actual = world.getChunk(cx, cy).minorFinds.map((m) => `${m.id}:${m.category}:${m.factIndex}`);
      expect(actual).toEqual(expected);
    }
  });

  it('generates the same caches and survey sites for the same seed', () => {
    const a = new WorldChunkManager(4242);
    const b = new WorldChunkManager(4242);
    for (const [cx, cy] of CHUNKS) {
      expect(a.getChunk(cx, cy).o2Caches).toEqual(b.getChunk(cx, cy).o2Caches);
      expect(a.getChunk(cx, cy).surveySites).toEqual(b.getChunk(cx, cy).surveySites);
    }
  });

  it('places O2 caches on walkable tiles, at most one per chunk, at roughly the configured rate', () => {
    for (const seed of [4242, 19970704, 7]) {
      const world = new WorldChunkManager(seed);
      const collision = new CollisionSystem(world);
      let chunksWithCache = 0;
      for (const [cx, cy] of CHUNKS) {
        const chunk = world.getChunk(cx, cy);
        expect(chunk.o2Caches.length).toBeLessThanOrEqual(1);
        if (chunk.o2Caches.length) chunksWithCache++;
        for (const c of chunk.o2Caches) {
          expect(collision.isTileWalkable(c.tileX, c.tileY)).toBe(true);
          expect(Math.floor(c.tileX / CHUNK_SIZE)).toBe(cx);
          expect(Math.floor(c.tileY / CHUNK_SIZE)).toBe(cy);
          for (const mf of chunk.minorFinds) {
            expect(Math.hypot(mf.tileX - c.tileX, mf.tileY - c.tileY)).toBeGreaterThanOrEqual(4);
          }
        }
      }
      const rate = chunksWithCache / CHUNKS.length;
      expect(rate).toBeGreaterThan(GAME_CONSTANTS.FIELD_SITES.O2_CACHE_CHANCE - 0.25);
      expect(rate).toBeLessThan(GAME_CONSTANTS.FIELD_SITES.O2_CACHE_CHANCE + 0.15);
    }
  });

  it('puts survey beacons on tiles nobody can walk or drive onto, but within drone reach of a walkable tile', () => {
    const reach = GAME_CONSTANTS.FIELD_SITES.SURVEY_MAX_REACH_TILES;
    let total = 0;
    let walledIn = 0;
    for (const seed of [4242, 19970704, 7]) {
      const world = new WorldChunkManager(seed);
      const collision = new CollisionSystem(world);
      for (const [cx, cy] of CHUNKS) {
        for (const s of world.getChunk(cx, cy).surveySites) {
          total++;
          expect(collision.isTileBlocked(s.tileX, s.tileY)).toBe(true);
          let reachable = false;
          for (let dy = -reach; dy <= reach && !reachable; dy++) {
            for (let dx = -reach; dx <= reach; dx++) {
              if (Math.hypot(dx, dy) <= reach && collision.isTileWalkable(s.tileX + dx, s.tileY + dy)) {
                reachable = true;
                break;
              }
            }
          }
          expect(reachable).toBe(true);
          let allNeighboursBlocked = true;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (collision.isTileWalkable(s.tileX + dx, s.tileY + dy)) allNeighboursBlocked = false;
            }
          }
          if (allNeighboursBlocked) walledIn++;
          expect(s.factIndex).toBeGreaterThanOrEqual(0);
          expect(s.factIndex).toBeLessThan(SURVEY_FACTS.length);
        }
      }
    }
    // Some beacons need a real flight (no standing next to them)
    expect(walledIn).toBeGreaterThan(0);
    // Enough beacons exist to be worth looking for
    expect(total).toBeGreaterThan(CHUNKS.length * 3 * 0.15);
  });

  it('keeps field sites out of POI exclusion zones', () => {
    const world = new WorldChunkManager(4242);
    let target: { tileX: number; tileY: number } | undefined;
    for (const [cx, cy] of CHUNKS) {
      target = world.getChunk(cx, cy).o2Caches[0];
      if (target) break;
    }
    expect(target).toBeDefined();
    world.setMinorFindExclusions([{ tileX: target!.tileX, tileY: target!.tileY, radius: 2 }]);
    for (const [cx, cy] of CHUNKS) {
      for (const c of world.getChunk(cx, cy).o2Caches) {
        expect(Math.hypot(c.tileX - target!.tileX, c.tileY - target!.tileY)).toBeGreaterThan(2);
      }
    }
  });
});
