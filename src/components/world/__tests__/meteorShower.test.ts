import { describe, expect, it } from 'vitest';
import { GAME_CONSTANTS } from '../../../data/gameFacts';
import {
  createMeteorShowerState,
  directionLabel,
  forceMeteorWarning,
  planMeteorImpacts,
  removeMeteorFragment,
  stepMeteorShower,
  type MeteorStepParams,
} from '../meteorShower';

const cfg = GAME_CONSTANTS.METEOR_SHOWER;

function params(over: Partial<MeteorStepParams> = {}): MeteorStepParams {
  return {
    dt: 0.5,
    isPaused: false,
    isBlocked: false,
    isNight: true,
    playerX: 1600,
    playerY: 1600,
    shipX: 0,
    shipY: 0,
    seed: 4242,
    playTimeS: 400,
    isTileOk: () => true,
    ...over,
  };
}

/** Runs the shower through warning and fall; returns all fragments that landed. */
function runShower(state = createMeteorShowerState(), over: Partial<MeteorStepParams> = {}) {
  forceMeteorWarning(state);
  const landed = [];
  for (let i = 0; i < 200 && !(state.phase === 'idle' && landed.length > 0); i++) {
    landed.push(...stepMeteorShower(state, params(over)).landed);
  }
  return { state, landed };
}

describe('meteor shower schedule', () => {
  it('counts down, then waits for night before warning', () => {
    const state = createMeteorShowerState();
    expect(state.phase).toBe('idle');
    const day = params({ isNight: false, dt: cfg.FIRST_DELAY_S + 5 });
    expect(stepMeteorShower(state, day).warningStarted).toBe(false);
    expect(state.timerS).toBe(0);
    expect(stepMeteorShower(state, day).warningStarted).toBe(false);
    expect(stepMeteorShower(state, params({ dt: 0.1 })).warningStarted).toBe(true);
    expect(state.phase).toBe('warning');
  });

  it('holds while paused or blocked (storm, launch, blackout)', () => {
    const state = createMeteorShowerState();
    stepMeteorShower(state, params({ isPaused: true, dt: 1000 }));
    stepMeteorShower(state, params({ isBlocked: true, dt: 1000 }));
    expect(state.timerS).toBe(cfg.FIRST_DELAY_S);
    expect(state.phase).toBe('idle');
  });

  it('a forced shower still goes through the warning step, day or blocked', () => {
    const state = createMeteorShowerState();
    forceMeteorWarning(state, 2);
    const res = stepMeteorShower(state, params({ isNight: false, isBlocked: true }));
    expect(res.warningStarted).toBe(true);
    expect(state.phase).toBe('warning');
    expect(state.timerS).toBe(2);
    // A second force during a shower is ignored
    forceMeteorWarning(state, 9);
    expect(state.forcedWarningS).toBeNull();
  });

  it('lands every planned fragment, then schedules the next shower', () => {
    const { state, landed } = runShower();
    expect(landed).toHaveLength(cfg.IMPACTS);
    expect(state.phase).toBe('idle');
    expect(state.timerS).toBe(cfg.INTERVAL_S);
    expect(state.showerCount).toBe(1);
    expect(state.fragments).toHaveLength(cfg.IMPACTS);
    for (const f of landed) {
      expect(f.category).toBe('meteorite');
      expect(f.id.startsWith('mfm_')).toBe(true);
    }
  });

  it('buries fragments after their lifetime, and picked-up ones leave', () => {
    const { state, landed } = runShower();
    removeMeteorFragment(state, landed[0].id);
    expect(state.fragments).toHaveLength(cfg.IMPACTS - 1);
    const buried: string[] = [];
    for (let t = 0; t < cfg.FRAGMENT_LIFETIME_S + 2; t += 0.5) {
      buried.push(...stepMeteorShower(state, params({ isNight: false })).buried);
    }
    expect(state.fragments).toHaveLength(0);
    expect(buried.sort()).toEqual(landed.slice(1).map((f) => f.id).sort());
  });
});

describe('meteor impact placement', () => {
  const base = { seed: 4242, serial: 400, playerX: 1600, playerY: 1600, shipX: 0, shipY: 0 };

  it('is deterministic, spaced, at the right range, and clear of the ship', () => {
    const a = planMeteorImpacts({ ...base, isTileOk: () => true });
    const b = planMeteorImpacts({ ...base, isTileOk: () => true });
    expect(a).toEqual(b);
    expect(a).toHaveLength(cfg.IMPACTS);
    const pTile = 100;
    for (const im of a) {
      const d = Math.hypot(im.fragment.tileX - pTile, im.fragment.tileY - pTile);
      expect(d).toBeGreaterThanOrEqual(cfg.MIN_DIST_TILES - 1);
      expect(d).toBeLessThanOrEqual(cfg.MAX_DIST_TILES + cfg.WIDEN_DIST_TILES + 1);
    }
    for (let i = 0; i < a.length; i++) {
      for (let j = i + 1; j < a.length; j++) {
        expect(
          Math.hypot(a[i].fragment.tileX - a[j].fragment.tileX, a[i].fragment.tileY - a[j].fragment.tileY),
        ).toBeGreaterThanOrEqual(cfg.MIN_SPACING_TILES);
      }
    }
    const nearShip = planMeteorImpacts({ ...base, playerX: 40, playerY: 40, isTileOk: () => true });
    for (const im of nearShip) {
      expect(Math.hypot(im.fragment.tileX, im.fragment.tileY)).toBeGreaterThanOrEqual(cfg.SHIP_CLEARANCE_TILES);
    }
  });

  it('only uses tiles the world allows, and gives unique IDs per shower', () => {
    const okTiles = (tx: number) => tx % 2 === 0;
    for (const im of planMeteorImpacts({ ...base, isTileOk: okTiles })) {
      expect(im.fragment.tileX % 2).toBe(0);
    }
    expect(planMeteorImpacts({ ...base, isTileOk: () => false })).toHaveLength(0);
    const first = planMeteorImpacts({ ...base, isTileOk: () => true }).map((im) => im.fragment.id);
    const later = planMeteorImpacts({ ...base, serial: 900, isTileOk: () => true }).map((im) => im.fragment.id);
    expect(first.some((id) => later.includes(id))).toBe(false);
  });

  it('labels directions', () => {
    expect(directionLabel(0, 0, 10, 0)).toBe('E');
    expect(directionLabel(0, 0, 0, -10)).toBe('N');
    expect(directionLabel(0, 0, -10, 10)).toBe('SW');
  });
});
