import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE, TILE_SIZE, WorldChunkManager } from '../chunk';
import { CollisionSystem } from '../collision';
import { EquipmentPlacementSystem } from '../placement';
import { isIlluminatedByBeam } from '../../components/world/worldTypes';

describe('WorldChunkManager', () => {
  it('deterministically generates identical chunks for the same seed', () => {
    const worldA = new WorldChunkManager(19970704);
    const worldB = new WorldChunkManager(19970704);

    const chunkA = worldA.getChunk(0, 0);
    const chunkB = worldB.getChunk(0, 0);

    expect(chunkA.tiles).toHaveLength(CHUNK_SIZE);
    expect(chunkA.biomes).toHaveLength(CHUNK_SIZE);
    expect(chunkA.tiles).toEqual(chunkB.tiles);
    expect(chunkA.biomes).toEqual(chunkB.biomes);
    expect(chunkA.decorations).toEqual(chunkB.decorations);
    expect(chunkA.props).toEqual(chunkB.props);
    expect(chunkA.minorFinds).toEqual(chunkB.minorFinds);
    expect(chunkA.minorFinds.length).toBeGreaterThan(0);
    expect(chunkA.minorFinds.some((mf) => !mf.nightOnly)).toBe(true);
    expect(chunkA.minorFinds.some((mf) => mf.nightOnly === true)).toBe(true);
    for (const mf of chunkA.minorFinds) {
      expect(chunkA.biomes[((mf.tileY % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE][((mf.tileX % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE]).not.toBe('water');
    }
  });

  it('filters minor finds against POI exclusion zones even after chunk eviction', () => {
    const world = new WorldChunkManager(19970704);
    const c0 = world.getChunk(2, 2);
    expect(c0.minorFinds.length).toBeGreaterThan(0);
    const target = c0.minorFinds[0];
    world.setMinorFindExclusions([{ tileX: target.tileX, tileY: target.tileY, radius: 2 }]);
    expect(c0.minorFinds.some((mf) => mf.id === target.id)).toBe(false);

    // Fill cache beyond 36 chunks and prune so (2, 2) is regenerated
    for (let cy = -4; cy <= 4; cy++) {
      for (let cx = -4; cx <= 4; cx++) {
        world.getChunk(cx, cy);
      }
    }
    world.cleanupDistantChunks(-4, -4, 1);
    const regenerated = world.getChunk(2, 2);
    expect(regenerated.minorFinds.some((mf) => mf.id === target.id)).toBe(false);
  });

  it('handles negative tile coordinates and NaN inputs safely', () => {
    const world = new WorldChunkManager('mars-test');
    const biome = world.getTileBiome(-5, -17);
    expect(['rocky', 'desert', 'grassland', 'snow', 'water']).toContain(biome);
    expect(world.getTileBiome(Number.NaN, 0)).toBe('rocky');
    expect(world.getTileKey(0, Number.NaN)).toBe('tile_dirt_0');
    expect(world.getPropAt(Number.NaN, 1)).toBeUndefined();
  });

  it('prunes distant chunks when more than 36 chunks are cached', () => {
    const world = new WorldChunkManager(777);
    for (let cy = -3; cy <= 3; cy++) {
      for (let cx = -3; cx <= 3; cx++) {
        world.getChunk(cx, cy); // 49 chunks > 36
      }
    }
    world.cleanupDistantChunks(0, 0, 1);
    // Distant chunk (-3, -3) should be evicted; regenerating it yields deterministic data
    const c = world.getChunk(-3, -3);
    expect(c.cx).toBe(-3);
    expect(c.cy).toBe(-3);
  });
});

describe('CollisionSystem', () => {
  it('blocks water tiles, blocking props, and obstacle boxes', () => {
    const world = new WorldChunkManager(19970704);
    const collision = new CollisionSystem(world);

    // NaN coordinates are safely treated as blocked
    expect(collision.isTileBlocked(Number.NaN, 0)).toBe(true);
    expect(collision.isTileWalkable(Number.NaN, 0)).toBe(false);

    // Dynamic obstacle box blocks tile, point, and AABB overlap
    collision.setObstacleBoxes([{ x: 5 * TILE_SIZE + 8, y: 5 * TILE_SIZE + 8, width: 32, height: 32 }]);
    expect(collision.isTileBlocked(5, 5)).toBe(true);
    expect(collision.isPointBlocked(5 * TILE_SIZE + 8, 5 * TILE_SIZE + 8)).toBe(true);
    expect(collision.checkBoxCollision(5 * TILE_SIZE + 8, 5 * TILE_SIZE + 8, 4, 4)).toBe(true);
  });

  it('slides along the unblocked axis when the other axis hits an obstacle', () => {
    const world = new WorldChunkManager(19970704);
    const collision = new CollisionSystem(world);
    const spawn = collision.findSafeSpawnPoint();

    // Place a wall just to the right (+X) of spawn, leaving Y clear
    collision.setObstacleBoxes([
      { x: spawn.x + TILE_SIZE, y: spawn.y, width: TILE_SIZE, height: TILE_SIZE },
    ]);

    const res = collision.resolveMovement(spawn.x, spawn.y, 12, 4, 5, 4);
    expect(res.movedX).toBe(false);
    expect(res.x).toBe(spawn.x);
    expect(res.movedY).toBe(true);
    expect(res.y).toBe(spawn.y + 4);
  });

  it('finds a safe walkable 3x3 spawn area near origin', () => {
    const world = new WorldChunkManager(19970704);
    const collision = new CollisionSystem(world);
    const spawn = collision.findSafeSpawnPoint();

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        expect(collision.isTileWalkable(spawn.tileX + dx, spawn.tileY + dy)).toBe(true);
      }
    }
  });

  it('deterministically places biome-appropriate story spots on walkable tiles', () => {
    const worldA = new WorldChunkManager(19970704);
    const colA = new CollisionSystem(worldA);
    const spawnA = colA.findSafeSpawnPoint();
    const placeA = new EquipmentPlacementSystem(19970704, worldA, spawnA.tileX, spawnA.tileY);
    const spotsA = placeA.generateStorySpots();

    const worldB = new WorldChunkManager(19970704);
    const colB = new CollisionSystem(worldB);
    const spawnB = colB.findSafeSpawnPoint();
    const placeB = new EquipmentPlacementSystem(19970704, worldB, spawnB.tileX, spawnB.tileY);
    const spotsB = placeB.generateStorySpots();

    expect(spotsA.length).toBeGreaterThanOrEqual(8);
    expect(spotsA.map((s) => [s.id, s.tileX, s.tileY])).toEqual(spotsB.map((s) => [s.id, s.tileX, s.tileY]));
    for (const s of spotsA) {
      const biome = worldA.getTileBiome(s.tileX, s.tileY);
      expect(biome).not.toBe('water');
      expect(s.def.preferredBiomes).toContain(biome);
    }
  });

  it('reveals nocturnal finds only inside headlamp cone or NOVA companion light', () => {
    const player = { x: 100, y: 100, facing: 'right' as const };
    const nova = { x: 80, y: 100 };

    // Directly ahead in headlamp cone (within 54px, facing right)
    expect(isIlluminatedByBeam(140, 96, player, nova)).toBe(true);
    // Behind player and away from NOVA (outside cone and aura)
    expect(isIlluminatedByBeam(40, 100, player, nova)).toBe(false);
    // Right beside NOVA's aura
    expect(isIlluminatedByBeam(64, 96, player, nova)).toBe(true);
    // Too far ahead (outside 54px headlamp cone)
    expect(isIlluminatedByBeam(170, 96, player, nova)).toBe(false);
    // Illuminated with upgraded UV headlamp
    expect(isIlluminatedByBeam(170, 96, player, nova, 2)).toBe(true);
  });

  it('deterministically places the hidden mystery site beyond the outer wreck ring', () => {
    const worldA = new WorldChunkManager(19970704);
    const colA = new CollisionSystem(worldA);
    const spawnA = colA.findSafeSpawnPoint();
    const placeA = new EquipmentPlacementSystem(19970704, worldA, spawnA.tileX, spawnA.tileY);
    const wrecks = placeA.generate();
    const siteA = placeA.generateMysterySite();

    const worldB = new WorldChunkManager(19970704);
    const colB = new CollisionSystem(worldB);
    const spawnB = colB.findSafeSpawnPoint();
    const placeB = new EquipmentPlacementSystem(19970704, worldB, spawnB.tileX, spawnB.tileY);
    const siteB = placeB.generateMysterySite();

    const maxWreckDist = wrecks.reduce((m, w) => Math.max(m, w.distanceFromSpawn), 0);
    expect(siteA.distanceFromSpawn).toBeGreaterThan(maxWreckDist);
    expect(siteA).toEqual(siteB);
    expect(colA.isTileWalkable(siteA.tileX, siteA.tileY)).toBe(true);
  });
});
