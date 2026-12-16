import { describe, expect, it } from 'vitest';
import {
  getBlueHourStrength,
  getRoverRechargeMult,
  getSolPlan,
  getTransitDimming,
  getTransitProgress,
  getVistaPhotoBonus,
  isBlueHour,
  sanitizePhobosPhotoSols,
  shouldHoldStorm,
  type SolPlan,
} from '../skyEvents';
import {
  createDustDevilState,
  dustDevilAlpha,
  findDustDevilHit,
  makeDustDevil,
  maxDustDevils,
  stepDustDevils,
} from '../dustDevils';
import { GAME_CONSTANTS } from '../../../data/gameFacts';

describe('sol plans', () => {
  it('sol 1 is always ordinary; later sols are deterministic and use every twist', () => {
    expect(getSolPlan('mars', 1)).toEqual({ sol: 1, twist: 'normal', transitAt: null });
    expect(getSolPlan('mars', 7)).toEqual(getSolPlan('mars', 7));
    const twists = new Set<string>();
    let transits = 0;
    for (let sol = 2; sol < 200; sol++) {
      const plan = getSolPlan('mars', sol);
      twists.add(plan.twist);
      if (plan.twist === 'clear') expect(plan.transitAt).not.toBeNull();
      if (plan.transitAt !== null) {
        transits++;
        expect(plan.transitAt).toBeGreaterThanOrEqual(0.4);
        expect(plan.transitAt).toBeLessThan(0.6);
      }
    }
    expect([...twists].sort()).toEqual(['bright', 'calm', 'clear', 'normal']);
    expect(transits).toBeGreaterThan(30);
  });

  it('a transit lasts its set duration and dims the day most in the middle', () => {
    const plan: SolPlan = { sol: 3, twist: 'clear', transitAt: 0.45 };
    const len = GAME_CONSTANTS.SKY.TRANSIT_DURATION_S / GAME_CONSTANTS.SOL.REAL_SECONDS;
    expect(getTransitProgress(plan, 0.449)).toBeNull();
    expect(getTransitProgress(plan, 0.45)).toBe(0);
    expect(getTransitProgress(plan, 0.45 + len)).toBeNull();
    expect(getTransitDimming(plan, 0.45 + len / 2)).toBeCloseTo(0.22, 2);
    expect(getTransitDimming({ ...plan, transitAt: null }, 0.45)).toBe(0);
  });

  it('blue hour and clear sols add to vista photos; calm holds storms; bright doubles charging', () => {
    const normal: SolPlan = { sol: 2, twist: 'normal', transitAt: null };
    const clear: SolPlan = { sol: 2, twist: 'clear', transitAt: 0.4 };
    expect(isBlueHour(0.7)).toBe(true);
    expect(isBlueHour(0.5)).toBe(false);
    expect(getBlueHourStrength(0.7)).toBeCloseTo(1, 1);
    expect(getVistaPhotoBonus(normal, 0.5)).toEqual({ rp: 0, reasons: [] });
    expect(getVistaPhotoBonus(normal, 0.7)).toEqual({ rp: 1, reasons: ['blue_hour'] });
    expect(getVistaPhotoBonus(clear, 0.7)).toEqual({ rp: 2, reasons: ['blue_hour', 'clear_sol'] });
    expect(shouldHoldStorm({ ...normal, twist: 'calm' })).toBe(true);
    expect(shouldHoldStorm(normal)).toBe(false);
    expect(getRoverRechargeMult({ ...normal, twist: 'bright' })).toBe(2);
    expect(getRoverRechargeMult(normal)).toBe(1);
  });

  it('sanitises saved transit photo sols', () => {
    expect(sanitizePhobosPhotoSols([3, 3, 1.5, -2, 'x', 7])).toEqual([3, 7]);
    expect(sanitizePhobosPhotoSols(null)).toEqual([]);
  });
});

describe('dust devils', () => {
  const seq = (values: number[]) => {
    let i = 0;
    return () => values[i++ % values.length];
  };

  it('spawn only in daytime clear weather, up to the cap for the sol', () => {
    const st = createDustDevilState();
    const base = { dt: 1, blocked: false, solTime: 0.45, stormClear: true, playerX: 0, playerY: 0, rng: seq([0.5]) };
    for (let i = 0; i < 400; i++) stepDustDevils(st, { ...base, twist: 'bright' });
    expect(st.devils.length).toBeGreaterThan(0);
    expect(st.devils.length).toBeLessThanOrEqual(maxDustDevils('bright'));

    const calm = createDustDevilState();
    for (let i = 0; i < 400; i++) stepDustDevils(calm, { ...base, twist: 'calm' });
    expect(calm.devils).toHaveLength(0);

    const night = createDustDevilState();
    for (let i = 0; i < 400; i++) stepDustDevils(night, { ...base, twist: 'bright', solTime: 0.9 });
    expect(night.devils).toHaveLength(0);
  });

  it('a storm or evening makes existing devils die away', () => {
    const st = createDustDevilState();
    st.devils.push(makeDustDevil(1, 0, 0, seq([0.5])));
    stepDustDevils(st, { dt: 1, blocked: false, twist: 'normal', solTime: 0.45, stormClear: false, playerX: 0, playerY: 0 });
    expect(st.devils).toHaveLength(1);
    for (let i = 0; i < 5; i++) {
      stepDustDevils(st, { dt: 1, blocked: false, twist: 'normal', solTime: 0.45, stormClear: false, playerX: 0, playerY: 0 });
    }
    expect(st.devils).toHaveLength(0);
  });

  it('only a visible, unused devil can sweep the rover', () => {
    const st = createDustDevilState();
    const d = makeDustDevil(1, 0, 0, seq([0.5]));
    st.devils.push(d);
    expect(findDustDevilHit(st, d.x, d.y)).toBeNull(); // still fading in
    d.ageS = 5;
    expect(dustDevilAlpha(d)).toBe(1);
    expect(findDustDevilHit(st, d.x + 5, d.y)).toBe(d);
    d.spent = true;
    expect(findDustDevilHit(st, d.x, d.y)).toBeNull();
  });
});
