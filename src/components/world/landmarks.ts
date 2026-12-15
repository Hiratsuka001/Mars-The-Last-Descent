/**
 * Landmarks: cairns the explorer stacks as personal waypoints, and scenic
 * photo spots (vistas) placed around the landing site.
 *
 * - Cairns are free. [C] stacks one where you stand (up to a cap) or knocks
 *   down the one you are beside. They show on the minimap as numbered markers.
 * - Vistas are fixed per world. Taking a photo at one gives a little RP and an
 *   imaging fact; dust storms spoil the shot.
 *
 * Pure rules with no React or DOM.
 */
import { GAME_CONSTANTS } from '../../data/gameFacts';
import { SeededRNG } from '../../world/noise';
import { findNearbyTile } from './weatherStations';

// ---------------------------------------------------------------------------
// Cairns
// ---------------------------------------------------------------------------

export interface Cairn {
  id: string;
  tileX: number;
  tileY: number;
  worldX: number;
  worldY: number;
}

export type CairnRefusal = 'busy' | 'cap_reached' | 'too_close_ship' | 'too_close_cairn' | 'bad_tile';

export type CairnAction =
  | { kind: 'build'; tileX: number; tileY: number }
  | { kind: 'remove'; cairn: Cairn }
  | { kind: 'refused'; reason: CairnRefusal };

export function makeCairn(tileX: number, tileY: number): Cairn {
  return {
    id: `cairn_${tileX}_${tileY}`,
    tileX,
    tileY,
    worldX: tileX * 16 + 8,
    worldY: tileY * 16 + 12,
  };
}

export function findCairnNear(x: number, y: number, cairns: readonly Cairn[], radiusPx: number): Cairn | null {
  let best: Cairn | null = null;
  let bestD = radiusPx;
  for (const c of cairns) {
    const d = Math.hypot(c.worldX - x, c.worldY - y);
    if (d <= bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

/** What [C] would do where the explorer stands. */
export function resolveCairnAction(p: {
  playerX: number;
  playerY: number;
  shipX: number;
  shipY: number;
  cairns: readonly Cairn[];
  busy: boolean;
  isTileOk: (tileX: number, tileY: number) => boolean;
}): CairnAction {
  const cfg = GAME_CONSTANTS.CAIRN;
  if (p.busy) return { kind: 'refused', reason: 'busy' };
  const beside = findCairnNear(p.playerX, p.playerY, p.cairns, cfg.REMOVE_RADIUS_PX);
  if (beside) return { kind: 'remove', cairn: beside };
  if (p.cairns.length >= cfg.MAX) return { kind: 'refused', reason: 'cap_reached' };
  const tileX = Math.floor(p.playerX / 16);
  const tileY = Math.floor(p.playerY / 16);
  if (Math.hypot(tileX - Math.floor(p.shipX / 16), tileY - Math.floor(p.shipY / 16)) < cfg.MIN_SHIP_DIST_TILES) {
    return { kind: 'refused', reason: 'too_close_ship' };
  }
  if (p.cairns.some((c) => Math.hypot(c.tileX - tileX, c.tileY - tileY) < cfg.MIN_SPACING_TILES)) {
    return { kind: 'refused', reason: 'too_close_cairn' };
  }
  if (!p.isTileOk(tileX, tileY)) return { kind: 'refused', reason: 'bad_tile' };
  return { kind: 'build', tileX, tileY };
}

export function describeCairnRefusal(reason: CairnRefusal): string {
  const cfg = GAME_CONSTANTS.CAIRN;
  switch (reason) {
    case 'busy':
      return 'Not while we are driving, flying the drone or recovering. Stop somewhere first.';
    case 'cap_reached':
      return `All ${cfg.MAX} cairns are up. Knock one down ([C] beside it) to build here.`;
    case 'too_close_ship':
      return 'The ship is landmark enough. Build cairns further out.';
    case 'too_close_cairn':
      return `There is already a cairn within ${cfg.MIN_SPACING_TILES} m. Spread them out.`;
    case 'bad_tile':
      return 'Nothing to stack stones on here. Try open regolith.';
  }
}

/** Cleans saved cairn tiles: finite integers, spaced out, at most the cap. */
export function sanitizeCairnTiles(raw: unknown): { tileX: number; tileY: number }[] {
  if (!Array.isArray(raw)) return [];
  const cfg = GAME_CONSTANTS.CAIRN;
  const out: { tileX: number; tileY: number }[] = [];
  for (const item of raw) {
    if (out.length >= cfg.MAX) break;
    if (!item || typeof item !== 'object') continue;
    const { tileX, tileY } = item as { tileX?: unknown; tileY?: unknown };
    if (typeof tileX !== 'number' || typeof tileY !== 'number') continue;
    if (!Number.isInteger(tileX) || !Number.isInteger(tileY)) continue;
    if (Math.abs(tileX) > 100000 || Math.abs(tileY) > 100000) continue;
    if (out.some((c) => Math.hypot(c.tileX - tileX, c.tileY - tileY) < cfg.MIN_SPACING_TILES)) continue;
    out.push({ tileX, tileY });
  }
  return out;
}

export function isNearCairnTile(tileX: number, tileY: number, cairns: readonly Cairn[], radiusTiles: number): boolean {
  return cairns.some((c) => Math.hypot(c.tileX - tileX, c.tileY - tileY) < radiusTiles);
}

// ---------------------------------------------------------------------------
// Vistas (photo spots)
// ---------------------------------------------------------------------------

export const VISTA_NAMES: readonly string[] = [
  'Dune Overlook',
  'Crater Rim View',
  'Layered Bluff',
  'Dust Devil Flats',
  'Far Horizon',
  'Boulder Garden',
];

export interface Vista {
  id: string;
  tileX: number;
  tileY: number;
  worldX: number;
  worldY: number;
  name: string;
  /** Index into VISTA_FACTS. */
  factIndex: number;
}

export function makeVista(tileX: number, tileY: number, name: string, factIndex: number): Vista {
  return {
    id: `vista_${tileX}_${tileY}`,
    tileX,
    tileY,
    worldX: tileX * 16 + 8,
    worldY: tileY * 16 + 12,
    name,
    factIndex,
  };
}

/** Same loose-ring layout as weather stations, on its own seed and distances. */
export function placeVistas(p: {
  seed: string;
  shipTileX: number;
  shipTileY: number;
  factCount: number;
  isTileOk: (tileX: number, tileY: number) => boolean;
}): Vista[] {
  const cfg = GAME_CONSTANTS.VISTA;
  const rng = new SeededRNG(`${p.seed}_vista`);
  const out: Vista[] = [];
  const count = cfg.DISTANCES_TILES.length;
  const baseAngle = rng.next() * Math.PI * 2;
  const facts = Math.max(1, p.factCount);
  const factOffset = Math.floor(rng.next() * facts);
  const nameOffset = Math.floor(rng.next() * VISTA_NAMES.length);
  for (let i = 0; i < count; i++) {
    const angle = baseAngle + (i * Math.PI * 2) / count + (rng.next() - 0.5) * 0.6;
    const dist = cfg.DISTANCES_TILES[i];
    const cx = Math.round(p.shipTileX + Math.cos(angle) * dist);
    const cy = Math.round(p.shipTileY + Math.sin(angle) * dist);
    const spot = findNearbyTile(cx, cy, cfg.SEARCH_RADIUS_TILES, (tx, ty) =>
      p.isTileOk(tx, ty) && !out.some((v) => Math.hypot(v.tileX - tx, v.tileY - ty) < cfg.MIN_SPACING_TILES),
    );
    if (spot) {
      // Distinct names and facts per vista (offset walk, so no repeats within a world)
      out.push(
        makeVista(spot.tx, spot.ty, VISTA_NAMES[(nameOffset + i) % VISTA_NAMES.length], (factOffset + i) % facts),
      );
    }
  }
  return out;
}

export function findVistaNear(
  x: number,
  y: number,
  vistas: readonly Vista[],
  radiusPx: number,
  skipIds?: ReadonlySet<string>,
): Vista | null {
  let best: Vista | null = null;
  let bestD = radiusPx;
  for (const v of vistas) {
    if (skipIds?.has(v.id)) continue;
    const d = Math.hypot(v.worldX - x, v.worldY - y);
    if (d <= bestD) {
      bestD = d;
      best = v;
    }
  }
  return best;
}

export function isNearVistaTile(tileX: number, tileY: number, vistas: readonly Vista[], radiusTiles: number): boolean {
  return vistas.some((v) => Math.hypot(v.tileX - tileX, v.tileY - tileY) < radiusTiles);
}

/** A photo needs a clear sky: storm warnings and storms fill the frame with dust. */
export function canTakeVistaPhoto(stormPhase: 'clear' | 'warning' | 'active'): boolean {
  return stormPhase === 'clear';
}
