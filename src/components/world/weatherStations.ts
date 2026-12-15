/**
 * Weather stations: broken instrument masts placed around the landing site.
 * Repair one with a short timing puzzle (lock the sweeping needle inside the
 * green band a few times). Every repaired station extends the dust-storm
 * forecast: with enough of them the HUD always shows when the next storm hits.
 *
 * Pure rules with no React or DOM.
 */
import { GAME_CONSTANTS } from '../../data/gameFacts';
import { SeededRNG } from '../../world/noise';

export interface WeatherStation {
  id: string;
  tileX: number;
  tileY: number;
  worldX: number;
  worldY: number;
  /** Index into WEATHER_STATION_FACTS. */
  factIndex: number;
}

export function makeWeatherStation(tileX: number, tileY: number, factIndex: number): WeatherStation {
  return {
    id: `wx_${tileX}_${tileY}`,
    tileX,
    tileY,
    worldX: tileX * 16 + 8,
    worldY: tileY * 16 + 14,
    factIndex,
  };
}

/**
 * Places a fixed number of stations in a loose ring around the ship, so every
 * world gets the same count. Each one searches outward from its target spot
 * for a tile `isTileOk` accepts; a spot with no good tile nearby is skipped.
 */
export function placeWeatherStations(p: {
  seed: string;
  shipTileX: number;
  shipTileY: number;
  factCount: number;
  isTileOk: (tileX: number, tileY: number) => boolean;
}): WeatherStation[] {
  const cfg = GAME_CONSTANTS.WEATHER_STATION;
  const rng = new SeededRNG(`${p.seed}_wxstation`);
  const out: WeatherStation[] = [];
  const count = cfg.DISTANCES_TILES.length;
  const baseAngle = rng.next() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const angle = baseAngle + (i * Math.PI * 2) / count + (rng.next() - 0.5) * 0.6;
    const dist = cfg.DISTANCES_TILES[i];
    const cx = Math.round(p.shipTileX + Math.cos(angle) * dist);
    const cy = Math.round(p.shipTileY + Math.sin(angle) * dist);
    const factIndex = Math.floor(rng.next() * Math.max(1, p.factCount)) % Math.max(1, p.factCount);
    const spot = findNearbyTile(cx, cy, cfg.SEARCH_RADIUS_TILES, (tx, ty) =>
      p.isTileOk(tx, ty) &&
      !out.some((s) => Math.hypot(s.tileX - tx, s.tileY - ty) < cfg.MIN_SPACING_TILES),
    );
    if (spot) out.push(makeWeatherStation(spot.tx, spot.ty, factIndex));
  }
  return out;
}

/** Nearest accepted tile to (cx, cy), searched ring by ring. */
export function findNearbyTile(
  cx: number,
  cy: number,
  maxR: number,
  ok: (tx: number, ty: number) => boolean,
): { tx: number; ty: number } | null {
  if (ok(cx, cy)) return { tx: cx, ty: cy };
  for (let r = 1; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (ok(cx + dx, cy + dy)) return { tx: cx + dx, ty: cy + dy };
      }
    }
  }
  return null;
}

export function findStationNear(
  x: number,
  y: number,
  stations: readonly WeatherStation[],
  radiusPx: number,
  skipIds?: ReadonlySet<string>,
): WeatherStation | null {
  let best: WeatherStation | null = null;
  let bestD = radiusPx;
  for (const s of stations) {
    if (skipIds?.has(s.id)) continue;
    const d = Math.hypot(s.worldX - x, s.worldY - y);
    if (d <= bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function isNearStationTile(tileX: number, tileY: number, stations: readonly WeatherStation[], radiusTiles: number): boolean {
  return stations.some((s) => Math.hypot(s.tileX - tileX, s.tileY - tileY) < radiusTiles);
}

// ---------------------------------------------------------------------------
// Repair puzzle: a needle sweeps back and forth; lock it inside the band.
// ---------------------------------------------------------------------------

export interface WeatherRepairState {
  stationId: string;
  /** Needle position 0..1. */
  needle: number;
  /** +1 moving right, -1 moving left. */
  dir: 1 | -1;
  zoneStart: number;
  zoneWidth: number;
  hits: number;
  misses: number;
  /** Seconds left of the brief flash after a lock (needle frozen). */
  flashS: number;
  lastResult: 'hit' | 'miss' | null;
  serial: number;
}

function placeZone(state: WeatherRepairState, random: () => number): void {
  const w = state.zoneWidth;
  state.zoneStart = 0.08 + random() * Math.max(0, 0.84 - w);
}

export function createWeatherRepair(stationId: string, random: () => number): WeatherRepairState {
  const state: WeatherRepairState = {
    stationId,
    needle: 0,
    dir: 1,
    zoneStart: 0.4,
    zoneWidth: GAME_CONSTANTS.WEATHER_STATION.ZONE_WIDTH,
    hits: 0,
    misses: 0,
    flashS: 0,
    lastResult: null,
    serial: 0,
  };
  placeZone(state, random);
  return state;
}

/** Moves the needle (bouncing between 0 and 1). */
export function stepWeatherRepair(state: WeatherRepairState, dt: number): void {
  if (dt <= 0) return;
  if (state.flashS > 0) {
    state.flashS = Math.max(0, state.flashS - dt);
    return;
  }
  const speed = 1 / GAME_CONSTANTS.WEATHER_STATION.SWEEP_TIME_S;
  let n = state.needle + state.dir * speed * dt;
  // Bounce (a long frame may cross both ends, so loop)
  for (let i = 0; i < 4 && (n < 0 || n > 1); i++) {
    if (n > 1) {
      n = 2 - n;
      state.dir = -1;
    } else if (n < 0) {
      n = -n;
      state.dir = 1;
    }
  }
  state.needle = Math.max(0, Math.min(1, n));
}

/**
 * Locks the needle. Inside the band counts a hit and moves the band; outside
 * widens it a little (never locks the station out). Returns true when the
 * repair is complete.
 */
export function lockWeatherRepair(state: WeatherRepairState, random: () => number): boolean {
  const cfg = GAME_CONSTANTS.WEATHER_STATION;
  if (state.flashS > 0) return false;
  const inZone = state.needle >= state.zoneStart && state.needle <= state.zoneStart + state.zoneWidth;
  state.serial++;
  state.flashS = cfg.LOCK_FLASH_S;
  if (inZone) {
    state.hits++;
    state.lastResult = 'hit';
    if (state.hits >= cfg.HITS_REQUIRED) return true;
  } else {
    state.misses++;
    state.lastResult = 'miss';
    state.zoneWidth = Math.min(cfg.ZONE_MAX_WIDTH, state.zoneWidth + cfg.ZONE_WIDEN_ON_MISS);
  }
  placeZone(state, random);
  return false;
}

// ---------------------------------------------------------------------------
// Forecast: more repaired stations see the next storm further ahead.
// ---------------------------------------------------------------------------

/** How many seconds ahead the network can see the next dust storm (Infinity = always). */
export function getForecastHorizonS(repairedCount: number): number {
  const h = GAME_CONSTANTS.WEATHER_STATION.FORECAST_HORIZON_S;
  if (repairedCount <= 0) return 0;
  return h[Math.min(h.length - 1, repairedCount - 1)];
}

/**
 * Seconds until the next storm warning if the network can see it, else null.
 * Only meaningful while the sky is clear (warnings already have their own HUD).
 */
export function getStormForecastS(p: {
  repairedCount: number;
  stormPhase: 'clear' | 'warning' | 'active';
  stormTimerS: number;
}): number | null {
  if (p.stormPhase !== 'clear') return null;
  const horizon = getForecastHorizonS(p.repairedCount);
  if (horizon <= 0) return null;
  return p.stormTimerS <= horizon ? Math.max(0, Math.ceil(p.stormTimerS)) : null;
}
