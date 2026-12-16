import { GAME_CONSTANTS } from '../../data/gameFacts';
import type { SolTwist } from './skyEvents';

/**
 * Dust devils: whirlwinds that wander across the hot daytime ground. Driving the rover
 * through one blows the dust off its solar panels and gives back battery. Runtime only,
 * never saved. Pure logic: no React, no canvas.
 */

export interface DustDevil {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ageS: number;
  lifeS: number;
  /** Already cleaned the rover's panels (one charge per devil). */
  spent: boolean;
}

export interface DustDevilState {
  devils: DustDevil[];
  spawnInS: number;
  nextId: number;
}

export function createDustDevilState(): DustDevilState {
  return { devils: [], spawnInS: 12, nextId: 1 };
}

export function maxDustDevils(twist: SolTwist): number {
  const cfg = GAME_CONSTANTS.DUST_DEVIL;
  if (twist === 'calm') return 0;
  return twist === 'bright' ? cfg.MAX_BRIGHT : cfg.MAX_NORMAL;
}

export function isDustDevilWeather(solTime: number, stormClear: boolean): boolean {
  const cfg = GAME_CONSTANTS.DUST_DEVIL;
  return stormClear && solTime >= cfg.DAY_START && solTime < cfg.DAY_END;
}

/** Fade in over 2 s, out over the last 3 s. */
export function dustDevilAlpha(d: DustDevil): number {
  return Math.max(0, Math.min(1, d.ageS / 2, (d.lifeS - d.ageS) / 3));
}

export function makeDustDevil(
  id: number,
  playerX: number,
  playerY: number,
  rng: () => number,
): DustDevil {
  const cfg = GAME_CONSTANTS.DUST_DEVIL;
  const ang = rng() * Math.PI * 2;
  const dist = (cfg.SPAWN_DIST_MIN_TILES + rng() * (cfg.SPAWN_DIST_MAX_TILES - cfg.SPAWN_DIST_MIN_TILES)) * 16;
  const x = playerX + Math.cos(ang) * dist;
  const y = playerY + Math.sin(ang) * dist;
  // Drift roughly across the player's area rather than straight away from it
  const heading = Math.atan2(playerY - y, playerX - x) + (rng() - 0.5) * 1.6;
  const speed = cfg.SPEED_MIN_PX_S + rng() * (cfg.SPEED_MAX_PX_S - cfg.SPEED_MIN_PX_S);
  return {
    id,
    x,
    y,
    vx: Math.cos(heading) * speed,
    vy: Math.sin(heading) * speed,
    ageS: 0,
    lifeS: cfg.LIFE_MIN_S + rng() * cfg.LIFE_RANGE_S,
    spent: false,
  };
}

export function stepDustDevils(
  state: DustDevilState,
  p: {
    dt: number;
    blocked: boolean;
    twist: SolTwist;
    solTime: number;
    stormClear: boolean;
    playerX: number;
    playerY: number;
    rng?: () => number;
  },
): DustDevil | null {
  if (p.blocked) return null;
  const cfg = GAME_CONSTANTS.DUST_DEVIL;
  const rng = p.rng ?? Math.random;
  const weather = isDustDevilWeather(p.solTime, p.stormClear);

  for (const d of state.devils) {
    d.ageS += p.dt;
    // Wander: the heading drifts a little each frame
    const turn = (rng() - 0.5) * 0.9 * p.dt;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const vx = d.vx * c - d.vy * s;
    d.vy = d.vx * s + d.vy * c;
    d.vx = vx;
    d.x += d.vx * p.dt;
    d.y += d.vy * p.dt;
    // When the afternoon cools or a storm rolls in, devils die away within a few seconds
    if (!weather) d.lifeS = Math.min(d.lifeS, d.ageS + 3);
  }
  const farPx = 40 * 16;
  state.devils = state.devils.filter(
    (d) => d.ageS < d.lifeS && Math.hypot(d.x - p.playerX, d.y - p.playerY) < farPx,
  );

  if (!weather) return null;
  state.spawnInS -= p.dt;
  if (state.spawnInS > 0) return null;
  state.spawnInS = (cfg.SPAWN_MIN_S + rng() * cfg.SPAWN_RANGE_S) * (p.twist === 'bright' ? 0.6 : 1);
  if (state.devils.length >= maxDustDevils(p.twist)) return null;
  const devil = makeDustDevil(state.nextId++, p.playerX, p.playerY, rng);
  state.devils.push(devil);
  return devil;
}

/** A devil (not yet used) close enough to sweep over the given point. */
export function findDustDevilHit(state: DustDevilState, x: number, y: number): DustDevil | null {
  const r = GAME_CONSTANTS.DUST_DEVIL.HIT_RADIUS_PX;
  for (const d of state.devils) {
    if (!d.spent && dustDevilAlpha(d) > 0.3 && Math.hypot(d.x - x, d.y - y) <= r) return d;
  }
  return null;
}
