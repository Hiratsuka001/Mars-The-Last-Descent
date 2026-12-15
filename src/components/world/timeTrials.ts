/**
 * Rover time trials: looped courses of numbered gates around the landing site.
 * Drive the LRV through a course's start gate to start the clock, pass the
 * checkpoint gates in order, then come back through the start gate.
 *
 * Rewards are paid once per course (first finish, first time under par), so
 * repeat runs are only for beating your own best time.
 *
 * Pure rules with no React or DOM.
 */
import { GAME_CONSTANTS } from '../../data/gameFacts';
import { SeededRNG } from '../../world/noise';
import { findNearbyTile } from './weatherStations';

export const TRIAL_TRACK_NAMES: readonly string[] = ['Regolith Ring', 'Crater Loop', 'Dust Devil Dash', 'Mesa Circuit'];

export interface TrialGate {
  tileX: number;
  tileY: number;
  worldX: number;
  worldY: number;
}

export interface TrialTrack {
  id: string;
  name: string;
  /** gates[0] is the start/finish gate; the rest are checkpoints in driving order. */
  gates: TrialGate[];
  lengthPx: number;
  parS: number;
}

export function makeTrialGate(tileX: number, tileY: number): TrialGate {
  return { tileX, tileY, worldX: tileX * 16 + 8, worldY: tileY * 16 + 8 };
}

/**
 * Bounded 8-way flood fill over drivable tiles: can the rover get from a to b
 * without leaving a box around them? (Keeps placement cheap and courses tight.)
 */
export function canDriveBetween(
  a: { tileX: number; tileY: number },
  b: { tileX: number; tileY: number },
  isDrivable: (tx: number, ty: number) => boolean,
  marginTiles = 6,
  maxVisits = 5000,
): boolean {
  const minX = Math.min(a.tileX, b.tileX) - marginTiles;
  const maxX = Math.max(a.tileX, b.tileX) + marginTiles;
  const minY = Math.min(a.tileY, b.tileY) - marginTiles;
  const maxY = Math.max(a.tileY, b.tileY) + marginTiles;
  const w = maxX - minX + 1;
  const seen = new Uint8Array(w * (maxY - minY + 1));
  const queue: number[] = [a.tileX, a.tileY];
  seen[(a.tileY - minY) * w + (a.tileX - minX)] = 1;
  let head = 0;
  let visits = 0;
  while (head < queue.length) {
    const x = queue[head++];
    const y = queue[head++];
    if (x === b.tileX && y === b.tileY) return true;
    if (++visits > maxVisits) return false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
        const k = (ny - minY) * w + (nx - minX);
        if (seen[k]) continue;
        seen[k] = 1;
        // Diagonal steps need both side tiles open (the rover is wider than a point)
        if (dx !== 0 && dy !== 0 && (!isDrivable(x + dx, y) || !isDrivable(x, y + dy))) continue;
        if (!isDrivable(nx, ny)) continue;
        queue.push(nx, ny);
      }
    }
  }
  return false;
}

/** A gate needs open ground around it, not just on its own tile. */
function isGateSpotOk(tx: number, ty: number, isDrivable: (tx: number, ty: number) => boolean): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!isDrivable(tx + dx, ty + dy)) return false;
    }
  }
  return true;
}

export function getTrackParS(lengthPx: number): number {
  return Math.ceil((lengthPx / GAME_CONSTANTS.TIME_TRIAL.PAR_SPEED_PX_S) * 2) / 2;
}

/**
 * Places one looped course per configured slot, evenly around the ship.
 * A slot whose gates cannot be placed or linked by drivable ground is tried
 * a few times with a different rotation, then skipped.
 */
export function placeTrialTracks(p: {
  seed: string;
  shipTileX: number;
  shipTileY: number;
  /** Tile is open for the rover (no obstacle, no snow) and inside the play area. */
  isDrivable: (tileX: number, tileY: number) => boolean;
  /** Extra exclusions for gate tiles (finds, stations, vistas...). */
  isGateTileOk?: (tileX: number, tileY: number) => boolean;
}): TrialTrack[] {
  const cfg = GAME_CONSTANTS.TIME_TRIAL;
  const rng = new SeededRNG(`${p.seed}_trial`);
  const tracks: TrialTrack[] = [];
  const slots = cfg.CENTER_DIST_TILES.length;
  const baseAngle = rng.next() * Math.PI * 2;
  const nameOffset = Math.floor(rng.next() * TRIAL_TRACK_NAMES.length);
  const gateOk = (tx: number, ty: number) => isGateSpotOk(tx, ty, p.isDrivable) && (p.isGateTileOk?.(tx, ty) ?? true);
  for (let i = 0; i < slots; i++) {
    const dist = cfg.CENTER_DIST_TILES[i];
    const radius = cfg.LOOP_RADIUS_TILES[i];
    const centreAngle = baseAngle + (i * Math.PI * 2) / slots + (rng.next() - 0.5) * 0.5;
    const cx = Math.round(p.shipTileX + Math.cos(centreAngle) * dist);
    const cy = Math.round(p.shipTileY + Math.sin(centreAngle) * dist);
    const spin = rng.next() < 0.5 ? 1 : -1;
    let placed: TrialGate[] | null = null;
    for (let attempt = 0; attempt < 4 && !placed; attempt++) {
      const rot = rng.next() * Math.PI * 2;
      const count = cfg.CHECKPOINTS + 1;
      const gates: TrialGate[] = [];
      for (let g = 0; g < count; g++) {
        const a = rot + spin * ((g * Math.PI * 2) / count);
        const tx = Math.round(cx + Math.cos(a) * radius);
        const ty = Math.round(cy + Math.sin(a) * radius);
        const spot = findNearbyTile(tx, ty, 3, (x, y) =>
          gateOk(x, y) &&
          !gates.some((q) => Math.hypot(q.tileX - x, q.tileY - y) < 4) &&
          !tracks.some((t) => t.gates.some((q) => Math.hypot(q.tileX - x, q.tileY - y) < 6)),
        );
        if (!spot) break;
        gates.push(makeTrialGate(spot.tx, spot.ty));
      }
      if (gates.length !== count) continue;
      let linked = true;
      for (let g = 0; g < count && linked; g++) {
        linked = canDriveBetween(gates[g], gates[(g + 1) % count], p.isDrivable);
      }
      if (linked) placed = gates;
    }
    if (!placed) continue;
    let lengthPx = 0;
    for (let g = 0; g < placed.length; g++) {
      const a = placed[g];
      const b = placed[(g + 1) % placed.length];
      lengthPx += Math.hypot(b.worldX - a.worldX, b.worldY - a.worldY);
    }
    // Gates are rarely in a straight line from each other: allow a little for the curves
    lengthPx = Math.round(lengthPx * 1.1);
    tracks.push({
      id: `trial_${placed[0].tileX}_${placed[0].tileY}`,
      name: TRIAL_TRACK_NAMES[(nameOffset + i) % TRIAL_TRACK_NAMES.length],
      gates: placed,
      lengthPx,
      parS: getTrackParS(lengthPx),
    });
  }
  return tracks;
}

export function isNearTrialGateTile(tileX: number, tileY: number, tracks: readonly TrialTrack[], radiusTiles: number): boolean {
  return tracks.some((t) => t.gates.some((g) => Math.hypot(g.tileX - tileX, g.tileY - tileY) < radiusTiles));
}

// ---------------------------------------------------------------------------
// Running a course
// ---------------------------------------------------------------------------

export interface TrialRun {
  trackId: string;
  /** Index into gates of the next gate to pass; 0 again means "back to the finish". */
  nextGate: number;
  /** Checkpoints passed so far. */
  passed: number;
  elapsedS: number;
}

export interface TrialRuntime {
  run: TrialRun | null;
  /** After a finish or cancel, a start gate stays disarmed until the rover leaves it. */
  disarmedTrackId: string | null;
}

export function createTrialRuntime(): TrialRuntime {
  return { run: null, disarmedTrackId: null };
}

export type TrialCancelReason = 'dismount' | 'battery' | 'timeout' | 'blocked';

export type TrialStepEvent =
  | { kind: 'start'; track: TrialTrack }
  | { kind: 'gate'; track: TrialTrack; passed: number; total: number }
  | { kind: 'finish'; track: TrialTrack; timeS: number }
  | { kind: 'cancel'; track: TrialTrack; reason: TrialCancelReason }
  | null;

/**
 * Advances the trial for one frame. Timing uses the frame's dt (game time),
 * so pausing the game pauses the clock.
 */
export function stepTrial(
  rt: TrialRuntime,
  p: {
    tracks: readonly TrialTrack[];
    dt: number;
    isPaused: boolean;
    isDriving: boolean;
    roverX: number;
    roverY: number;
    batteryEmpty: boolean;
    /** Respawning, launching, ending: abandon quietly. */
    blocked: boolean;
  },
): TrialStepEvent {
  const cfg = GAME_CONSTANTS.TIME_TRIAL;
  const near = (g: TrialGate) => Math.hypot(g.worldX - p.roverX, g.worldY - p.roverY) <= cfg.GATE_RADIUS_PX;

  if (rt.disarmedTrackId) {
    const t = p.tracks.find((x) => x.id === rt.disarmedTrackId);
    if (!t || !p.isDriving || Math.hypot(t.gates[0].worldX - p.roverX, t.gates[0].worldY - p.roverY) > cfg.GATE_RADIUS_PX * 2) {
      rt.disarmedTrackId = null;
    }
  }

  const run = rt.run;
  if (!run) {
    if (!p.isDriving || p.isPaused || p.blocked || p.batteryEmpty) return null;
    for (const t of p.tracks) {
      if (t.id === rt.disarmedTrackId) continue;
      if (near(t.gates[0])) {
        rt.run = { trackId: t.id, nextGate: 1, passed: 0, elapsedS: 0 };
        rt.disarmedTrackId = t.id;
        return { kind: 'start', track: t };
      }
    }
    return null;
  }

  const track = p.tracks.find((x) => x.id === run.trackId);
  if (!track) {
    rt.run = null;
    return null;
  }
  const cancel = (reason: TrialCancelReason): TrialStepEvent => {
    rt.run = null;
    rt.disarmedTrackId = track.id;
    return { kind: 'cancel', track, reason };
  };
  if (p.blocked) return cancel('blocked');
  if (!p.isDriving) return cancel(p.batteryEmpty ? 'battery' : 'dismount');
  if (p.batteryEmpty) return cancel('battery');
  if (p.isPaused) return null;

  run.elapsedS += Math.max(0, p.dt);
  if (run.elapsedS > cfg.MAX_RUN_S) return cancel('timeout');

  const gate = track.gates[run.nextGate];
  if (!near(gate)) return null;
  if (run.nextGate === 0) {
    const timeS = Math.round(run.elapsedS * 10) / 10;
    rt.run = null;
    rt.disarmedTrackId = track.id;
    return { kind: 'finish', track, timeS };
  }
  run.passed++;
  run.nextGate = (run.nextGate + 1) % track.gates.length;
  return { kind: 'gate', track, passed: run.passed, total: track.gates.length - 1 };
}

/** RP for a finished run: once for the first finish, once for the first time under par. */
export function resolveTrialReward(
  prevBestS: number | undefined,
  timeS: number,
  parS: number,
): { rp: number; firstFinish: boolean; beatPar: boolean; newBest: boolean } {
  const cfg = GAME_CONSTANTS.TIME_TRIAL;
  const firstFinish = prevBestS === undefined;
  const beatPar = timeS <= parS && (prevBestS === undefined || prevBestS > parS);
  const newBest = prevBestS === undefined || timeS < prevBestS;
  return {
    rp: (firstFinish ? cfg.FINISH_RP : 0) + (beatPar ? cfg.PAR_RP : 0),
    firstFinish,
    beatPar,
    newBest,
  };
}

/** m:ss.s */
export function formatTrialTime(s: number): string {
  const t = Math.max(0, s);
  const m = Math.floor(t / 60);
  const rest = t - m * 60;
  return `${m}:${rest < 10 ? '0' : ''}${rest.toFixed(1)}`;
}

/** Cleans saved best times: trial_ keys, positive finite times, a sane count. */
export function sanitizeTrialBestTimes(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let n = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (n >= 16) break;
    if (!/^trial_-?\d+_-?\d+$/.test(k)) continue;
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0 || v > 3600) continue;
    out[k] = Math.round(v * 10) / 10;
    n++;
  }
  return out;
}
