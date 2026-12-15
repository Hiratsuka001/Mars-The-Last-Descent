import { describe, expect, it } from 'vitest';
import {
  countTubeLoot,
  createTubeRuntime,
  findTubeTarget,
  getReachableTubeTiles,
  getTubeLayout,
  isTubeTileSolid,
  makeLavaTube,
  moveInTube,
  placeLavaTubes,
  sanitizeTubeLootIds,
  tubeIceId,
  tubeRareId,
  TUBE_LAYOUT_COUNT,
  TUBE_TILE,
} from '../lavaTubes';
import { GAME_CONSTANTS } from '../../../data/gameFacts';

describe('lava tube layouts', () => {
  it('every layout has one entrance, one rare find, at least 3 ice deposits and walls all round', () => {
    for (let i = 0; i < TUBE_LAYOUT_COUNT; i++) {
      const l = getTubeLayout(i);
      expect(l.cells.filter((c) => c === 'E')).toHaveLength(1);
      expect(l.cells.filter((c) => c === 'R')).toHaveLength(1);
      expect(l.ice.length).toBeGreaterThanOrEqual(3);
      for (let tx = 0; tx < l.width; tx++) {
        expect(isTubeTileSolid(l, tx, 0)).toBe(true);
        expect(isTubeTileSolid(l, tx, l.height - 1)).toBe(true);
      }
      for (let ty = 0; ty < l.height; ty++) {
        expect(isTubeTileSolid(l, 0, ty)).toBe(true);
        expect(isTubeTileSolid(l, l.width - 1, ty)).toBe(true);
      }
    }
  });

  it('every ice deposit and the rare find can be reached on foot from the ladder', () => {
    for (let i = 0; i < TUBE_LAYOUT_COUNT; i++) {
      const l = getTubeLayout(i);
      const reach = getReachableTubeTiles(l);
      const touchable = (t: { tx: number; ty: number }) =>
        [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach.has(`${t.tx + dx},${t.ty + dy}`));
      for (const ice of l.ice) expect(touchable(ice), `layout ${i} ice ${ice.tx},${ice.ty}`).toBe(true);
      expect(touchable(l.rare), `layout ${i} rare`).toBe(true);
      for (const s of l.skylights) expect(reach.has(`${s.tx},${s.ty}`), `layout ${i} skylight`).toBe(true);
    }
  });
});

describe('moving and reaching inside a tube', () => {
  const tube = makeLavaTube(10, -4, 'Test Tube', 0, 0);

  it('starts beside the ladder with the exit in reach, and walls stop movement', () => {
    const rt = createTubeRuntime(tube);
    const l = getTubeLayout(0);
    expect(isTubeTileSolid(l, Math.floor(rt.x / TUBE_TILE), Math.floor(rt.y / TUBE_TILE))).toBe(false);
    expect(findTubeTarget(tube, rt.x, rt.y, new Set())).toEqual({ kind: 'exit' });
    let pos = { x: rt.x, y: rt.y };
    for (let k = 0; k < 200; k++) pos = moveInTube(l, pos.x, pos.y, -1, 0);
    expect(isTubeTileSolid(l, Math.floor((pos.x - 6) / TUBE_TILE), Math.floor(pos.y / TUBE_TILE))).toBe(false);
    expect(pos.x).toBeGreaterThan(TUBE_TILE);
  });

  it('finds ice beside the player, skips looted ice and counts loot', () => {
    const l = getTubeLayout(0);
    const ice = l.ice[0];
    const reach = getReachableTubeTiles(l);
    const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => reach.has(`${ice.tx + dx},${ice.ty + dy}`))!;
    const x = (ice.tx + side[0]) * TUBE_TILE + 8;
    const y = (ice.ty + side[1]) * TUBE_TILE + 8;
    const t = findTubeTarget(tube, x, y, new Set());
    expect(t).toMatchObject({ kind: 'ice', id: tubeIceId(tube, 0) });
    const looted = new Set([tubeIceId(tube, 0), tubeRareId(tube)]);
    expect(findTubeTarget(tube, x, y, looted)?.kind).not.toBe('ice');
    expect(countTubeLoot(tube, looted)).toEqual({ ice: 1, iceTotal: l.ice.length, rare: true });
  });
});

describe('placing entrances and saving loot', () => {
  it('places up to three spaced entrances deterministically', () => {
    const args = { seed: 'mars', shipTileX: 0, shipTileY: 0, rareCount: 3, isTileOk: () => true };
    const a = placeLavaTubes(args);
    expect(a).toHaveLength(GAME_CONSTANTS.LAVA_TUBE.DISTANCES_TILES.length);
    expect(placeLavaTubes(args)).toEqual(a);
    for (let i = 0; i < a.length; i++) {
      for (let j = i + 1; j < a.length; j++) {
        expect(Math.hypot(a[i].tileX - a[j].tileX, a[i].tileY - a[j].tileY)).toBeGreaterThanOrEqual(
          GAME_CONSTANTS.LAVA_TUBE.MIN_SPACING_TILES,
        );
      }
    }
    expect(new Set(a.map((t) => t.name)).size).toBe(a.length);
    expect(new Set(a.map((t) => t.layoutIndex)).size).toBe(a.length);
  });

  it('sanitises saved loot ids', () => {
    expect(sanitizeTubeLootIds(['tube_3_-4_ice0', 'tube_3_-4_rare', 'tube_x_rare', 5, 'vista_1_2', 'tube_3_-4_ice0'])).toEqual([
      'tube_3_-4_ice0',
      'tube_3_-4_rare',
    ]);
    expect(sanitizeTubeLootIds('nope')).toEqual([]);
  });
});
