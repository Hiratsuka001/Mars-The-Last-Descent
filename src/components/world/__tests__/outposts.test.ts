import { describe, expect, it } from 'vitest';
import { GAME_CONSTANTS } from '../../../data/gameFacts';
import {
  confirmOutpostAction,
  describeOutpostRefusal,
  getNextOutpostCost,
  getPackUpRefund,
  makeOutpost,
  resolveOutpostAction,
  sanitizeOutpostTiles,
  type OutpostAction,
} from '../outposts';

const cfg = GAME_CONSTANTS.OUTPOST;
const far = (cfg.MIN_SHIP_DIST_TILES + 5) * 16;

function resolve(over: Partial<Parameters<typeof resolveOutpostAction>[0]> = {}) {
  return resolveOutpostAction({
    playerX: far + 8,
    playerY: 8,
    shipX: 8,
    shipY: 8,
    outposts: [],
    researchPoints: 20,
    busy: false,
    isTileOk: () => true,
    ...over,
  });
}

describe('outpost placement', () => {
  it('deploys on good ground far enough out, for the first deposit', () => {
    const a = resolve();
    expect(a).toEqual({ kind: 'deploy', tileX: Math.floor((far + 8) / 16), tileY: 0, cost: cfg.COSTS[0] });
  });

  it('refuses near the ship, near another outpost, on bad ground, when busy, or without RP', () => {
    expect(resolve({ playerX: 40 })).toMatchObject({ kind: 'refused', reason: 'too_close_ship' });
    const other = makeOutpost(Math.floor(far / 16) + 6, 0);
    expect(resolve({ outposts: [other] })).toMatchObject({ kind: 'refused', reason: 'too_close_outpost' });
    expect(resolve({ isTileOk: () => false })).toMatchObject({ kind: 'refused', reason: 'bad_tile' });
    expect(resolve({ busy: true })).toMatchObject({ kind: 'refused', reason: 'busy' });
    expect(resolve({ researchPoints: cfg.COSTS[0] - 1 })).toMatchObject({ kind: 'refused', reason: 'not_enough_rp' });
  });

  it('caps the number of outposts and escalates the deposit', () => {
    expect(getNextOutpostCost(0)).toBe(cfg.COSTS[0]);
    expect(getNextOutpostCost(1)).toBe(cfg.COSTS[1]);
    expect(getNextOutpostCost(cfg.MAX)).toBeNull();
    const many = Array.from({ length: cfg.MAX }, (_, i) => makeOutpost(1000 + i * 100, 0));
    expect(resolve({ outposts: many })).toMatchObject({ kind: 'refused', reason: 'cap_reached' });
  });

  it('packs up an outpost you stand beside and refunds part of the latest deposit', () => {
    const op = makeOutpost(Math.floor(far / 16), 0);
    const a = resolve({ playerX: op.worldX + 10, playerY: op.worldY, outposts: [op], researchPoints: 0 });
    expect(a).toEqual({ kind: 'pack_up', outpost: op, refund: Math.floor(cfg.COSTS[0] * cfg.REFUND_RATIO) });
    expect(getPackUpRefund(2)).toBe(Math.floor(cfg.COSTS[1] * cfg.REFUND_RATIO));
    expect(getPackUpRefund(0)).toBe(0);
  });

  it('never makes a deploy and pack-up cycle free', () => {
    for (let n = 0; n < cfg.MAX; n++) {
      const cost = getNextOutpostCost(n)!;
      expect(getPackUpRefund(n + 1)).toBeLessThan(cost);
    }
  });

  it('explains every refusal', () => {
    for (const r of ['busy', 'cap_reached', 'not_enough_rp', 'too_close_ship', 'too_close_outpost', 'bad_tile'] as const) {
      expect(describeOutpostRefusal(r, 3, 1).length).toBeGreaterThan(10);
    }
  });
});

describe('outpost confirm', () => {
  const deploy: OutpostAction = { kind: 'deploy', tileX: 40, tileY: 2, cost: 3 };

  it('needs a second press for the same action inside the window', () => {
    const first = confirmOutpostAction(null, deploy, 10);
    expect(first.execute).toBe(false);
    expect(first.pending).not.toBeNull();
    const second = confirmOutpostAction(first.pending, deploy, 10 + cfg.CONFIRM_WINDOW_S - 0.1);
    expect(second.execute).toBe(true);
    expect(second.pending).toBeNull();
  });

  it('re-arms after the window or for a different spot, and never arms refusals', () => {
    const first = confirmOutpostAction(null, deploy, 10);
    expect(confirmOutpostAction(first.pending, deploy, 10 + cfg.CONFIRM_WINDOW_S + 0.5).execute).toBe(false);
    const moved: OutpostAction = { kind: 'deploy', tileX: 41, tileY: 2, cost: 3 };
    expect(confirmOutpostAction(first.pending, moved, 11).execute).toBe(false);
    const refused = confirmOutpostAction(first.pending, { kind: 'refused', reason: 'bad_tile', cost: 3 }, 11);
    expect(refused).toEqual({ execute: false, pending: null });
  });
});

describe('outpost save sanitising', () => {
  it('keeps integer tiles, drops junk and duplicates, and caps the count', () => {
    const out = sanitizeOutpostTiles([
      { tileX: 40, tileY: 2 },
      { tileX: 40, tileY: 2 },
      { tileX: 1.5, tileY: 2 },
      { tileX: 'a', tileY: 2 },
      null,
      { tileX: 100, tileY: 2 },
      { tileX: 200, tileY: 2 },
      { tileX: 300, tileY: 2 },
    ]);
    expect(out).toEqual([
      { tileX: 40, tileY: 2 },
      { tileX: 100, tileY: 2 },
      { tileX: 200, tileY: 2 },
    ]);
    expect(sanitizeOutpostTiles('nope')).toEqual([]);
  });
});
