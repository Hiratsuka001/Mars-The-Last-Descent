/**
 * Field outposts: small habitat pods the explorer sets up with an RP deposit.
 * Standing beside one refills suit O2 (slower than the ship), shelters from
 * dust storms, and banks collected finds like a ship visit. Packing one up
 * returns only part of its deposit, so moving outposts always costs RP.
 *
 * Pure rules with no React or DOM.
 */
import { GAME_CONSTANTS } from '../../data/gameFacts';

export interface Outpost {
  id: string;
  tileX: number;
  tileY: number;
  worldX: number;
  worldY: number;
}

export type OutpostRefusal =
  | 'busy' // driving, flying the drone, paused, respawning
  | 'cap_reached'
  | 'not_enough_rp'
  | 'too_close_ship'
  | 'too_close_outpost'
  | 'bad_tile';

export type OutpostAction =
  | { kind: 'deploy'; tileX: number; tileY: number; cost: number }
  | { kind: 'pack_up'; outpost: Outpost; refund: number }
  | { kind: 'refused'; reason: OutpostRefusal; cost: number | null };

export function makeOutpost(tileX: number, tileY: number): Outpost {
  return {
    id: `outpost_${tileX}_${tileY}`,
    tileX,
    tileY,
    worldX: tileX * 16 + 8,
    worldY: tileY * 16 + 12,
  };
}

/** Deposit for the next outpost, or null at the cap. */
export function getNextOutpostCost(deployedCount: number): number | null {
  const costs = GAME_CONSTANTS.OUTPOST.COSTS;
  if (deployedCount >= GAME_CONSTANTS.OUTPOST.MAX || deployedCount >= costs.length) return null;
  return costs[Math.max(0, deployedCount)];
}

/**
 * Packing up returns part of the most recent slot's deposit (that slot is what
 * the next deploy costs again), so every relocation costs RP.
 */
export function getPackUpRefund(deployedCount: number): number {
  const costs = GAME_CONSTANTS.OUTPOST.COSTS;
  if (deployedCount <= 0) return 0;
  return Math.floor(costs[Math.min(costs.length, deployedCount) - 1] * GAME_CONSTANTS.OUTPOST.REFUND_RATIO);
}

/** The nearest outpost within `radiusPx` of (x, y). */
export function findOutpostNear(
  x: number,
  y: number,
  outposts: readonly Outpost[],
  radiusPx: number,
): Outpost | null {
  let best: Outpost | null = null;
  let bestD = radiusPx;
  for (const o of outposts) {
    const d = Math.hypot(o.worldX - x, o.worldY - y);
    if (d <= bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

/** True if a tile is within `radiusTiles` of any outpost (keeps meteors and such off them). */
export function isNearOutpostTile(tileX: number, tileY: number, outposts: readonly Outpost[], radiusTiles: number): boolean {
  return outposts.some((o) => Math.hypot(o.tileX - tileX, o.tileY - tileY) < radiusTiles);
}

/**
 * What [B] would do where the explorer stands: pack up an outpost they are
 * beside, deploy a new one, or refuse with a reason.
 */
export function resolveOutpostAction(p: {
  playerX: number;
  playerY: number;
  shipX: number;
  shipY: number;
  outposts: readonly Outpost[];
  researchPoints: number;
  busy: boolean;
  isTileOk: (tileX: number, tileY: number) => boolean;
}): OutpostAction {
  const cfg = GAME_CONSTANTS.OUTPOST;
  const nextCost = getNextOutpostCost(p.outposts.length);
  if (p.busy) return { kind: 'refused', reason: 'busy', cost: nextCost };

  const beside = findOutpostNear(p.playerX, p.playerY, p.outposts, cfg.PACK_RADIUS_PX);
  if (beside) return { kind: 'pack_up', outpost: beside, refund: getPackUpRefund(p.outposts.length) };

  if (nextCost === null) return { kind: 'refused', reason: 'cap_reached', cost: null };

  const tileX = Math.floor(p.playerX / 16);
  const tileY = Math.floor(p.playerY / 16);
  const shipTileX = Math.floor(p.shipX / 16);
  const shipTileY = Math.floor(p.shipY / 16);
  if (Math.hypot(tileX - shipTileX, tileY - shipTileY) < cfg.MIN_SHIP_DIST_TILES) {
    return { kind: 'refused', reason: 'too_close_ship', cost: nextCost };
  }
  if (isNearOutpostTile(tileX, tileY, p.outposts, cfg.MIN_OUTPOST_DIST_TILES)) {
    return { kind: 'refused', reason: 'too_close_outpost', cost: nextCost };
  }
  if (!p.isTileOk(tileX, tileY)) return { kind: 'refused', reason: 'bad_tile', cost: nextCost };
  if (p.researchPoints < nextCost) return { kind: 'refused', reason: 'not_enough_rp', cost: nextCost };
  return { kind: 'deploy', tileX, tileY, cost: nextCost };
}

/** NOVA's explanation for a refused deploy. */
export function describeOutpostRefusal(reason: OutpostRefusal, cost: number | null, rp: number): string {
  const cfg = GAME_CONSTANTS.OUTPOST;
  switch (reason) {
    case 'busy':
      return 'Not while we are driving, flying the drone or recovering. Stop somewhere first.';
    case 'cap_reached':
      return `We only have ${cfg.MAX} outpost kits. Pack one up ([B] beside it) to move it here.`;
    case 'not_enough_rp':
      return `An outpost needs a ${cost} RP deposit (we have ${rp}). Packing it up later returns about half.`;
    case 'too_close_ship':
      return `Too close to the ship to be useful. Set outposts up at least ${cfg.MIN_SHIP_DIST_TILES} m out.`;
    case 'too_close_outpost':
      return `Another outpost is within ${cfg.MIN_OUTPOST_DIST_TILES} m. Spread them out to cover more ground.`;
    case 'bad_tile':
      return 'The ground here is no good for a habitat pod. Try open, flat regolith.';
  }
}

/**
 * Cleans saved outpost tiles: finite integers, no duplicates, no two closer
 * than the minimum spacing, at most the cap.
 */
export function sanitizeOutpostTiles(raw: unknown): { tileX: number; tileY: number }[] {
  if (!Array.isArray(raw)) return [];
  const out: { tileX: number; tileY: number }[] = [];
  for (const item of raw) {
    if (out.length >= GAME_CONSTANTS.OUTPOST.MAX) break;
    if (!item || typeof item !== 'object') continue;
    const { tileX, tileY } = item as { tileX?: unknown; tileY?: unknown };
    if (typeof tileX !== 'number' || typeof tileY !== 'number') continue;
    if (!Number.isInteger(tileX) || !Number.isInteger(tileY)) continue;
    if (Math.abs(tileX) > 100000 || Math.abs(tileY) > 100000) continue;
    if (out.some((o) => Math.hypot(o.tileX - tileX, o.tileY - tileY) < GAME_CONSTANTS.OUTPOST.MIN_OUTPOST_DIST_TILES)) {
      continue;
    }
    out.push({ tileX, tileY });
  }
  return out;
}

export interface OutpostConfirmState {
  key: string;
  expiresAtS: number;
}

export function outpostActionKey(action: OutpostAction): string | null {
  if (action.kind === 'deploy') return `deploy_${action.tileX}_${action.tileY}`;
  if (action.kind === 'pack_up') return `pack_${action.outpost.id}`;
  return null;
}

/**
 * Two-press confirm: the first [B] arms the action, a second one for the same
 * action within the window carries it out. Refusals never arm anything.
 */
export function confirmOutpostAction(
  pending: OutpostConfirmState | null,
  action: OutpostAction,
  nowS: number,
): { execute: boolean; pending: OutpostConfirmState | null } {
  const key = outpostActionKey(action);
  if (key === null) return { execute: false, pending: null };
  if (pending && pending.key === key && nowS <= pending.expiresAtS) {
    return { execute: true, pending: null };
  }
  return { execute: false, pending: { key, expiresAtS: nowS + GAME_CONSTANTS.OUTPOST.CONFIRM_WINDOW_S } };
}
