import { GAME_CONSTANTS } from '../../data/gameFacts';
import { SeededRNG } from '../../world/noise';
import { findNearbyTile } from './weatherStations';

/**
 * Lava tubes: cave entrances on the surface that lead to a short hand-built interior.
 * Inside it is dark (headlamp only), oxygen keeps draining, and there are ice deposits
 * and one rare find to collect. Pure logic only: no React, no canvas.
 */

export const TUBE_TILE = 16;

export const LAVA_TUBE_NAMES = ['Arsia Hollow', 'Basalt Gallery', 'Pavonis Run', 'Cinder Vault', 'Tharsis Burrow'] as const;

/**
 * Interior layouts. Legend:
 *   #  rock wall          .  floor
 *   E  entrance (ladder)  I  ice deposit
 *   R  rare find          L  skylight floor (lit from a hole in the roof)
 * Rows may differ in length; short rows are padded with rock.
 */
const RAW_LAYOUTS: readonly (readonly string[])[] = [
  [
    '##############################',
    '###.....######################',
    '##..E....#####################',
    '##.......####......LLL....####',
    '###......##.....LLLLLLL..R####',
    '####............I.LLL.....####',
    '#####...###.........##########',
    '######.#####..I......#########',
    '######.#######.....I.#########',
    '######..I#######...###########',
    '##############################',
  ],
  [
    '################################',
    '#####....#######################',
    '####..E...######......I.########',
    '####......#####..........#######',
    '#####.....###.....##.......#####',
    '######..........####...LL....R##',
    '#######...LL...#####...LL...####',
    '########..LL..I######.....######',
    '#########....#########..I.######',
    '##########.I.###################',
    '################################',
  ],
  [
    '################################',
    '##.....#########################',
    '##..E...########################',
    '##......#######.......##########',
    '###....LL.....................##',
    '####...LL.......#####...I...I.##',
    '######.....##..######.........##',
    '#######...####..I####...R...####',
    '###############..#####.....#####',
    '################......I.########',
    '################################',
  ],
];

export interface TubeLayout {
  width: number;
  height: number;
  /** One character per tile, row-major (see legend above). */
  cells: string[];
  entrance: { tx: number; ty: number };
  ice: { tx: number; ty: number }[];
  rare: { tx: number; ty: number };
  skylights: { tx: number; ty: number }[];
}

function parseLayout(rows: readonly string[]): TubeLayout {
  const width = Math.max(...rows.map((r) => r.length));
  const height = rows.length;
  const cells: string[] = [];
  let entrance = { tx: 1, ty: 1 };
  let rare = { tx: 1, ty: 1 };
  const ice: { tx: number; ty: number }[] = [];
  const skylights: { tx: number; ty: number }[] = [];
  for (let ty = 0; ty < height; ty++) {
    const row = rows[ty].padEnd(width, '#');
    for (let tx = 0; tx < width; tx++) {
      const ch = row[tx];
      cells.push(ch);
      if (ch === 'E') entrance = { tx, ty };
      else if (ch === 'R') rare = { tx, ty };
      else if (ch === 'I') ice.push({ tx, ty });
      else if (ch === 'L') skylights.push({ tx, ty });
    }
  }
  return { width, height, cells, entrance, ice, rare, skylights };
}

const LAYOUTS: TubeLayout[] = RAW_LAYOUTS.map(parseLayout);
export const TUBE_LAYOUT_COUNT = LAYOUTS.length;

export function getTubeLayout(index: number): TubeLayout {
  return LAYOUTS[((Math.floor(index) % LAYOUTS.length) + LAYOUTS.length) % LAYOUTS.length];
}

export function getTubeCell(layout: TubeLayout, tx: number, ty: number): string {
  if (tx < 0 || ty < 0 || tx >= layout.width || ty >= layout.height) return '#';
  return layout.cells[ty * layout.width + tx];
}

/** Ice deposits and the rare find are solid (you reach for them), like the rock walls. */
export function isTubeTileSolid(layout: TubeLayout, tx: number, ty: number): boolean {
  const c = getTubeCell(layout, tx, ty);
  return c === '#' || c === 'I' || c === 'R';
}

/** Tiles reachable on foot from the entrance (for tests and sanity checks). */
export function getReachableTubeTiles(layout: TubeLayout): Set<string> {
  const seen = new Set<string>();
  const queue = [layout.entrance];
  seen.add(`${layout.entrance.tx},${layout.entrance.ty}`);
  while (queue.length > 0) {
    const { tx, ty } = queue.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = tx + dx;
      const ny = ty + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key) || isTubeTileSolid(layout, nx, ny)) continue;
      seen.add(key);
      queue.push({ tx: nx, ty: ny });
    }
  }
  return seen;
}

// ---------------------------------------------------------------------------
// Surface entrances
// ---------------------------------------------------------------------------

export interface LavaTube {
  id: string;
  name: string;
  tileX: number;
  tileY: number;
  worldX: number;
  worldY: number;
  layoutIndex: number;
  /** Which rare find this tube holds (index into the rare-find list). */
  rareIndex: number;
}

export function makeLavaTube(tx: number, ty: number, name: string, layoutIndex: number, rareIndex: number): LavaTube {
  return {
    id: `tube_${tx}_${ty}`,
    name,
    tileX: tx,
    tileY: ty,
    worldX: tx * TUBE_TILE + 8,
    worldY: ty * TUBE_TILE + 8,
    layoutIndex,
    rareIndex,
  };
}

export function placeLavaTubes(p: {
  seed: string;
  shipTileX: number;
  shipTileY: number;
  rareCount: number;
  isTileOk: (tileX: number, tileY: number) => boolean;
}): LavaTube[] {
  const cfg = GAME_CONSTANTS.LAVA_TUBE;
  const rng = new SeededRNG(`${p.seed}_lavatube`);
  const out: LavaTube[] = [];
  const count = cfg.DISTANCES_TILES.length;
  const baseAngle = rng.next() * Math.PI * 2;
  const nameOffset = Math.floor(rng.next() * LAVA_TUBE_NAMES.length);
  const layoutOffset = Math.floor(rng.next() * LAYOUTS.length);
  const rares = Math.max(1, p.rareCount);
  const rareOffset = Math.floor(rng.next() * rares);
  for (let i = 0; i < count; i++) {
    const angle = baseAngle + (i * Math.PI * 2) / count + (rng.next() - 0.5) * 0.7;
    const dist = cfg.DISTANCES_TILES[i];
    const cx = Math.round(p.shipTileX + Math.cos(angle) * dist);
    const cy = Math.round(p.shipTileY + Math.sin(angle) * dist);
    const spot = findNearbyTile(cx, cy, cfg.SEARCH_RADIUS_TILES, (tx, ty) =>
      p.isTileOk(tx, ty) && !out.some((t) => Math.hypot(t.tileX - tx, t.tileY - ty) < cfg.MIN_SPACING_TILES),
    );
    if (spot) {
      out.push(
        makeLavaTube(
          spot.tx,
          spot.ty,
          LAVA_TUBE_NAMES[(nameOffset + i) % LAVA_TUBE_NAMES.length],
          (layoutOffset + i) % LAYOUTS.length,
          (rareOffset + i) % rares,
        ),
      );
    }
  }
  return out;
}

export function findLavaTubeNear(x: number, y: number, tubes: readonly LavaTube[], radiusPx: number): LavaTube | null {
  let best: LavaTube | null = null;
  let bestD = radiusPx;
  for (const t of tubes) {
    const d = Math.hypot(t.worldX - x, t.worldY - y);
    if (d <= bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

export function isNearLavaTubeTile(tx: number, ty: number, tubes: readonly LavaTube[], radiusTiles: number): boolean {
  return tubes.some((t) => Math.hypot(t.tileX - tx, t.tileY - ty) < radiusTiles);
}

// ---------------------------------------------------------------------------
// Inside a tube
// ---------------------------------------------------------------------------

export type TubeFacing = 'up' | 'down' | 'left' | 'right';

export interface TubeRuntime {
  tubeId: string;
  x: number;
  y: number;
  facing: TubeFacing;
  isMoving: boolean;
  walkFrame: number;
}

export function createTubeRuntime(tube: LavaTube): TubeRuntime {
  const layout = getTubeLayout(tube.layoutIndex);
  return {
    tubeId: tube.id,
    x: layout.entrance.tx * TUBE_TILE + 8,
    // Start just below the ladder so the exit is in reach but you can see it
    y: layout.entrance.ty * TUBE_TILE + 8 + 14,
    facing: 'down',
    isMoving: false,
    walkFrame: 0,
  };
}

function isBoxBlocked(layout: TubeLayout, x: number, y: number, hw: number, hh: number): boolean {
  const x0 = Math.floor((x - hw) / TUBE_TILE);
  const x1 = Math.floor((x + hw) / TUBE_TILE);
  const y0 = Math.floor((y - hh) / TUBE_TILE);
  const y1 = Math.floor((y + hh) / TUBE_TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (isTubeTileSolid(layout, tx, ty)) return true;
    }
  }
  return false;
}

/** Moves one axis at a time so the astronaut slides along walls. */
export function moveInTube(
  layout: TubeLayout,
  x: number,
  y: number,
  vx: number,
  vy: number,
  hw = 6,
  hh = 4,
): { x: number; y: number } {
  let nx = x;
  let ny = y;
  if (vx !== 0 && !isBoxBlocked(layout, x + vx, y, hw, hh)) nx = x + vx;
  if (vy !== 0 && !isBoxBlocked(layout, nx, y + vy, hw, hh)) ny = y + vy;
  return { x: nx, y: ny };
}

export const tubeIceId = (tube: LavaTube, index: number): string => `${tube.id}_ice${index}`;
export const tubeRareId = (tube: LavaTube): string => `${tube.id}_rare`;

export type TubeTarget =
  | { kind: 'exit' }
  | { kind: 'ice'; id: string; tx: number; ty: number }
  | { kind: 'rare'; id: string; tx: number; ty: number };

/** The closest thing within reach: the ladder, an ice deposit or the rare find. */
export function findTubeTarget(
  tube: LavaTube,
  x: number,
  y: number,
  looted: ReadonlySet<string>,
  radiusPx: number = GAME_CONSTANTS.LAVA_TUBE.INTERACT_RADIUS_PX,
): TubeTarget | null {
  const layout = getTubeLayout(tube.layoutIndex);
  const center = (t: { tx: number; ty: number }) => ({ cx: t.tx * TUBE_TILE + 8, cy: t.ty * TUBE_TILE + 8 });
  let best: TubeTarget | null = null;
  // Solid tiles are reached from beside them, so measure to the tile edge rather than its centre
  let bestD = radiusPx;
  const consider = (target: TubeTarget, t: { tx: number; ty: number }, solid: boolean) => {
    const { cx, cy } = center(t);
    const raw = Math.hypot(cx - x, cy - y);
    const d = solid ? Math.max(0, raw - 8) : raw;
    if (d <= bestD) {
      best = target;
      bestD = d;
    }
  };
  layout.ice.forEach((t, i) => {
    const id = tubeIceId(tube, i);
    if (!looted.has(id)) consider({ kind: 'ice', id, tx: t.tx, ty: t.ty }, t, true);
  });
  const rareId = tubeRareId(tube);
  if (!looted.has(rareId)) consider({ kind: 'rare', id: rareId, tx: layout.rare.tx, ty: layout.rare.ty }, layout.rare, true);
  consider({ kind: 'exit' }, layout.entrance, false);
  return best;
}

export function countTubeLoot(tube: LavaTube, looted: ReadonlySet<string>): { ice: number; iceTotal: number; rare: boolean } {
  const layout = getTubeLayout(tube.layoutIndex);
  let ice = 0;
  layout.ice.forEach((_, i) => {
    if (looted.has(tubeIceId(tube, i))) ice++;
  });
  return { ice, iceTotal: layout.ice.length, rare: looted.has(tubeRareId(tube)) };
}

const LOOT_ID_RE = /^tube_-?\d+_-?\d+_(ice\d{1,2}|rare)$/;

export function sanitizeTubeLootIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<string>();
  for (const v of raw) {
    if (typeof v === 'string' && LOOT_ID_RE.test(v)) out.add(v);
    if (out.size >= 96) break;
  }
  return [...out];
}

/** HUD for lava tubes: the surface entrance prompt, or the inside panel and [E] target. */
export interface TubeHudState {
  mode: 'hidden' | 'entrance' | 'inside';
  tubeId: string;
  tubeName: string;
  target: TubeTarget['kind'] | null;
  ice: number;
  iceTotal: number;
  rare: boolean;
}

export const HIDDEN_TUBE_HUD: TubeHudState = {
  mode: 'hidden',
  tubeId: '',
  tubeName: '',
  target: null,
  ice: 0,
  iceTotal: 0,
  rare: false,
};

export function buildTubeHud(mode: TubeHudState['mode'], tube: LavaTube | null, looted: ReadonlySet<string>, target: TubeTarget | null): TubeHudState {
  if (!tube || mode === 'hidden') return HIDDEN_TUBE_HUD;
  const c = countTubeLoot(tube, looted);
  return { mode, tubeId: tube.id, tubeName: tube.name, target: target?.kind ?? null, ice: c.ice, iceTotal: c.iceTotal, rare: c.rare };
}

export const tubeHudKey = (h: TubeHudState): string => `${h.mode}|${h.tubeId}|${h.target}|${h.ice}|${h.iceTotal}|${h.rare}`;
