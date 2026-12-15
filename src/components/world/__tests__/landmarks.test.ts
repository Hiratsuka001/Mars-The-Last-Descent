import { describe, expect, it } from 'vitest';
import { GAME_CONSTANTS } from '../../../data/gameFacts';
import { VISTA_FACTS } from '../../../data/vistaFacts';
import {
  canTakeVistaPhoto,
  findVistaNear,
  makeCairn,
  placeVistas,
  resolveCairnAction,
  sanitizeCairnTiles,
} from '../landmarks';

const cairnCfg = GAME_CONSTANTS.CAIRN;
const vistaCfg = GAME_CONSTANTS.VISTA;

/** Explorer standing in the middle of a tile, far from a ship at the origin. */
const at = (tx: number, ty: number) => ({ playerX: tx * 16 + 8, playerY: ty * 16 + 8, shipX: 8, shipY: 8 });

describe('cairns', () => {
  it('builds where the explorer stands, then knocks the same cairn down', () => {
    const build = resolveCairnAction({ ...at(20, 0), cairns: [], busy: false, isTileOk: () => true });
    expect(build).toEqual({ kind: 'build', tileX: 20, tileY: 0 });
    const cairn = makeCairn(20, 0);
    const remove = resolveCairnAction({ ...at(20, 0), cairns: [cairn], busy: false, isTileOk: () => true });
    expect(remove).toEqual({ kind: 'remove', cairn });
  });

  it('refuses near the ship, near another cairn, on bad ground, at the cap and while busy', () => {
    const base = { cairns: [] as ReturnType<typeof makeCairn>[], busy: false, isTileOk: () => true };
    expect(resolveCairnAction({ ...base, ...at(2, 0) })).toEqual({ kind: 'refused', reason: 'too_close_ship' });
    expect(resolveCairnAction({ ...base, ...at(20, 0), cairns: [makeCairn(23, 0)] })).toEqual({
      kind: 'refused',
      reason: 'too_close_cairn',
    });
    expect(resolveCairnAction({ ...base, ...at(20, 0), isTileOk: () => false })).toEqual({ kind: 'refused', reason: 'bad_tile' });
    expect(resolveCairnAction({ ...base, ...at(20, 0), busy: true })).toEqual({ kind: 'refused', reason: 'busy' });
    const full = Array.from({ length: cairnCfg.MAX }, (_, i) => makeCairn(100 + i * 10, 0));
    expect(resolveCairnAction({ ...base, ...at(20, 0), cairns: full })).toEqual({ kind: 'refused', reason: 'cap_reached' });
    // At the cap you can still knock one down
    expect(resolveCairnAction({ ...base, ...at(100, 0), cairns: full }).kind).toBe('remove');
  });

  it('sanitises saved cairns: integers only, spaced out, capped', () => {
    const raw = [
      { tileX: 10, tileY: 10 },
      { tileX: 11, tileY: 10 }, // too close to the first
      { tileX: 1.5, tileY: 3 },
      { tileX: 'x', tileY: 3 },
      null,
      ...Array.from({ length: 20 }, (_, i) => ({ tileX: 50 + i * 10, tileY: 0 })),
    ];
    const out = sanitizeCairnTiles(raw);
    expect(out[0]).toEqual({ tileX: 10, tileY: 10 });
    expect(out).toHaveLength(cairnCfg.MAX);
    expect(out.some((c) => c.tileX === 11)).toBe(false);
    expect(sanitizeCairnTiles('nope')).toEqual([]);
  });
});

describe('vistas', () => {
  it('places one vista per ring slot, deterministically, with distinct facts and names', () => {
    const a = placeVistas({ seed: 'v1', shipTileX: 0, shipTileY: 0, factCount: VISTA_FACTS.length, isTileOk: () => true });
    const b = placeVistas({ seed: 'v1', shipTileX: 0, shipTileY: 0, factCount: VISTA_FACTS.length, isTileOk: () => true });
    expect(a).toEqual(b);
    expect(a).toHaveLength(vistaCfg.DISTANCES_TILES.length);
    expect(new Set(a.map((v) => v.factIndex)).size).toBe(a.length);
    expect(new Set(a.map((v) => v.name)).size).toBe(a.length);
    for (let i = 0; i < a.length; i++) {
      expect(a[i].id).toBe(`vista_${a[i].tileX}_${a[i].tileY}`);
      expect(Math.abs(Math.hypot(a[i].tileX, a[i].tileY) - vistaCfg.DISTANCES_TILES[i])).toBeLessThan(2);
      for (let j = 0; j < i; j++) {
        expect(Math.hypot(a[i].tileX - a[j].tileX, a[i].tileY - a[j].tileY)).toBeGreaterThanOrEqual(vistaCfg.MIN_SPACING_TILES);
      }
    }
  });

  it('only uses accepted tiles and skips photographed vistas when looking for the nearest', () => {
    const ok = (x: number, y: number) => x % 4 === 0 && y % 4 === 0;
    const vs = placeVistas({ seed: 'v2', shipTileX: 3, shipTileY: 3, factCount: 8, isTileOk: ok });
    for (const v of vs) expect(ok(v.tileX, v.tileY)).toBe(true);
    const v0 = vs[0];
    expect(findVistaNear(v0.worldX, v0.worldY, vs, vistaCfg.INTERACT_RADIUS_PX)?.id).toBe(v0.id);
    expect(findVistaNear(v0.worldX, v0.worldY, vs, vistaCfg.INTERACT_RADIUS_PX, new Set([v0.id]))).toBeNull();
  });

  it('needs a clear sky for a photo', () => {
    expect(canTakeVistaPhoto('clear')).toBe(true);
    expect(canTakeVistaPhoto('warning')).toBe(false);
    expect(canTakeVistaPhoto('active')).toBe(false);
  });
});
