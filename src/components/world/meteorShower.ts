/**
 * Night-time meteor showers on Mars.
 *
 * Phases: idle (countdown to the next shower) -> warning (NOVA calls it) ->
 * falling (a few meteors land near the explorer). Each landing leaves an
 * ordinary `meteorite` minor find that wind-blown dust buries again after a
 * while, so the existing pickup, toast, facts and quest code all apply.
 *
 * Pure logic with no React or DOM: placement uses an injected tile check and a
 * seeded RNG, and visuals use an injected random source.
 */
import { GAME_CONSTANTS } from '../../data/gameFacts';
import { MINOR_FIND_DEFS } from '../../data/minorFinds';
import { SeededRNG } from '../../world/noise';
import type { MinorFindItem } from '../../world/chunk';

export type MeteorPhase = 'idle' | 'warning' | 'falling';

export interface MeteorImpact {
  fragment: MinorFindItem;
  /** Seconds into the falling phase when this meteor lands. */
  impactAtS: number;
  landed: boolean;
}

export interface LiveMeteorFragment {
  item: MinorFindItem;
  /** Seconds until dust buries it. */
  buriedInS: number;
  /** Seconds since it landed (drives the impact flash). */
  ageS: number;
}

export interface MeteorStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ageS: number;
  lifeS: number;
}

export interface MeteorShowerState {
  phase: MeteorPhase;
  /** idle: seconds to the next shower; warning: seconds to first fall. */
  timerS: number;
  /** Seconds since the falling phase began. */
  fallElapsedS: number;
  showerCount: number;
  impacts: MeteorImpact[];
  fragments: LiveMeteorFragment[];
  streaks: MeteorStreak[];
  /** Set by forceMeteorWarning: the next step starts a warning of this length. */
  forcedWarningS: number | null;
}

export function createMeteorShowerState(): MeteorShowerState {
  return {
    phase: 'idle',
    timerS: GAME_CONSTANTS.METEOR_SHOWER.FIRST_DELAY_S,
    fallElapsedS: 0,
    showerCount: 0,
    impacts: [],
    fragments: [],
    streaks: [],
    forcedWarningS: null,
  };
}

export interface MeteorStepParams {
  dt: number;
  isPaused: boolean;
  /** Storm warning/active, launch, blackout: no new shower may start. */
  isBlocked: boolean;
  isNight: boolean;
  playerX: number;
  playerY: number;
  shipX: number;
  shipY: number;
  seed: number | string;
  /** Saved play time; makes fragment IDs unique across reloads. */
  playTimeS: number;
  /** True if a fragment may land on this tile (walkable, in bounds, not excluded). */
  isTileOk: (tileX: number, tileY: number) => boolean;
  /** Visual-only randomness for sky streaks. */
  visualRandom?: () => number;
  reduceMotion?: boolean;
}

export interface MeteorStepResult {
  warningStarted: boolean;
  fallingStarted: boolean;
  /** Fragments that landed this frame. */
  landed: MinorFindItem[];
  /** Fragment IDs buried by dust this frame. */
  buried: string[];
  showerEnded: boolean;
}

/**
 * Picks impact sites for one shower: walkable tiles at a walkable distance
 * from the player, clear of the ship and spaced apart.
 */
export function planMeteorImpacts(params: {
  seed: number | string;
  serial: number;
  playerX: number;
  playerY: number;
  shipX: number;
  shipY: number;
  isTileOk: (tileX: number, tileY: number) => boolean;
}): MeteorImpact[] {
  const cfg = GAME_CONSTANTS.METEOR_SHOWER;
  const rng = new SeededRNG(`${params.seed}_meteor_${params.serial}`);
  const pTileX = Math.floor(params.playerX / 16);
  const pTileY = Math.floor(params.playerY / 16);
  const shipTileX = Math.floor(params.shipX / 16);
  const shipTileY = Math.floor(params.shipY / 16);
  const meteoriteFacts = MINOR_FIND_DEFS.meteorite.facts.length;

  const impacts: MeteorImpact[] = [];
  for (let attempt = 0; attempt < 160 && impacts.length < cfg.IMPACTS; attempt++) {
    // After 80 tries, widen the ring once so awkward terrain still gets impacts
    const widen = attempt >= 80 ? cfg.WIDEN_DIST_TILES : 0;
    const angle = rng.next() * Math.PI * 2;
    const dist = cfg.MIN_DIST_TILES + rng.next() * (cfg.MAX_DIST_TILES + widen - cfg.MIN_DIST_TILES);
    const tx = Math.round(pTileX + Math.cos(angle) * dist);
    const ty = Math.round(pTileY + Math.sin(angle) * dist);
    if (Math.hypot(tx - shipTileX, ty - shipTileY) < cfg.SHIP_CLEARANCE_TILES) continue;
    if (impacts.some((im) => Math.hypot(im.fragment.tileX - tx, im.fragment.tileY - ty) < cfg.MIN_SPACING_TILES)) continue;
    if (!params.isTileOk(tx, ty)) continue;
    const index = impacts.length;
    impacts.push({
      fragment: {
        id: `mfm_${tx}_${ty}_${params.serial}`,
        category: 'meteorite',
        factIndex: Math.floor(rng.next() * meteoriteFacts) % meteoriteFacts,
        tileX: tx,
        tileY: ty,
        worldX: tx * 16 + 8,
        worldY: ty * 16 + 14,
      },
      // Spread landings across the fall, first one soon after it starts
      impactAtS: 1.5 + (index * (cfg.FALL_S - 2.5)) / Math.max(1, cfg.IMPACTS - 1),
      landed: false,
    });
  }
  return impacts;
}

/**
 * Starts a shower on the next step, day or night (debug and QA use). It goes
 * through the normal warning path, so NOVA's call-out still happens.
 */
export function forceMeteorWarning(
  state: MeteorShowerState,
  warningS: number = GAME_CONSTANTS.METEOR_SHOWER.WARNING_S,
): void {
  if (state.phase !== 'idle') return;
  state.forcedWarningS = warningS;
}

/** Removes a fragment the explorer picked up. */
export function removeMeteorFragment(state: MeteorShowerState, id: string): void {
  state.fragments = state.fragments.filter((f) => f.item.id !== id);
}

export function stepMeteorShower(state: MeteorShowerState, p: MeteorStepParams): MeteorStepResult {
  const cfg = GAME_CONSTANTS.METEOR_SHOWER;
  const result: MeteorStepResult = {
    warningStarted: false,
    fallingStarted: false,
    landed: [],
    buried: [],
    showerEnded: false,
  };
  if (p.isPaused) return result;
  const dt = p.dt;

  // Fragments get buried by dust over time
  for (let i = state.fragments.length - 1; i >= 0; i--) {
    const f = state.fragments[i];
    f.ageS += dt;
    f.buriedInS -= dt;
    if (f.buriedInS <= 0) {
      result.buried.push(f.item.id);
      state.fragments.splice(i, 1);
    }
  }

  // Sky streaks (visual only)
  for (let i = state.streaks.length - 1; i >= 0; i--) {
    const s = state.streaks[i];
    s.ageS += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.ageS >= s.lifeS) state.streaks.splice(i, 1);
  }

  if (state.phase === 'idle') {
    if (state.forcedWarningS !== null) {
      state.phase = 'warning';
      state.timerS = state.forcedWarningS;
      state.forcedWarningS = null;
      result.warningStarted = true;
      return result;
    }
    if (p.isBlocked) return result;
    state.timerS = Math.max(0, state.timerS - dt);
    // Showers only start at night; at 0 the countdown waits for nightfall
    if (state.timerS <= 0 && p.isNight) {
      state.phase = 'warning';
      state.timerS = cfg.WARNING_S;
      result.warningStarted = true;
    }
    return result;
  }

  if (state.phase === 'warning') {
    state.timerS -= dt;
    if (state.timerS <= 0) {
      state.impacts = planMeteorImpacts({
        seed: p.seed,
        serial: Math.floor(p.playTimeS),
        playerX: p.playerX,
        playerY: p.playerY,
        shipX: p.shipX,
        shipY: p.shipY,
        isTileOk: p.isTileOk,
      });
      state.phase = 'falling';
      state.fallElapsedS = 0;
      result.fallingStarted = true;
    }
    return result;
  }

  // falling
  state.fallElapsedS += dt;
  for (const im of state.impacts) {
    if (!im.landed && state.fallElapsedS >= im.impactAtS) {
      im.landed = true;
      state.fragments.push({ item: im.fragment, buriedInS: cfg.FRAGMENT_LIFETIME_S, ageS: 0 });
      result.landed.push(im.fragment);
    }
  }

  const rand = p.visualRandom;
  const maxStreaks = p.reduceMotion ? 2 : cfg.MAX_SKY_STREAKS;
  if (rand && state.streaks.length < maxStreaks && rand() < (p.reduceMotion ? 0.03 : 0.12)) {
    state.streaks.push({
      x: p.playerX + (rand() - 0.2) * 360,
      y: p.playerY - 120 - rand() * 100,
      vx: -220 - rand() * 120,
      vy: 140 + rand() * 80,
      ageS: 0,
      lifeS: 0.5 + rand() * 0.4,
    });
  }

  if (state.fallElapsedS >= cfg.FALL_S && state.impacts.every((im) => im.landed)) {
    state.phase = 'idle';
    state.timerS = cfg.INTERVAL_S;
    state.showerCount += 1;
    state.impacts = [];
    result.showerEnded = true;
  }
  return result;
}

/** Compass label (E, NE, ...) from the explorer to a point. */
export function directionLabel(fromX: number, fromY: number, toX: number, toY: number): string {
  const deg = ((Math.atan2(toY - fromY, toX - fromX) * 180) / Math.PI + 360) % 360;
  const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  return dirs[Math.round(deg / 45) % 8];
}
