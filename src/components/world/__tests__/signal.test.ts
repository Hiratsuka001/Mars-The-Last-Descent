import { describe, expect, it } from 'vitest';
import { computeSignalStatus, getCompassDirection, getSignalTier } from '../signal';
import { SIGNAL_LOCK_WRECKS_REQUIRED } from '../../../data/mysterySignal';

describe('mystery signal state & progression', () => {
  it('computes 8-wind compass direction accurately', () => {
    expect(getCompassDirection(10, 0)).toBe('E');
    expect(getCompassDirection(0, -10)).toBe('N');
    expect(getCompassDirection(10, -10)).toBe('NE');
    expect(getCompassDirection(-10, 10)).toBe('SW');
  });

  it('progresses monotonically from faint static to full lock at 6 wrecks', () => {
    const s0 = computeSignalStatus(0, false, 0, 0, 130, -20);
    const s1 = computeSignalStatus(1, false, 0, 0, 130, -20);
    const s3 = computeSignalStatus(3, false, 0, 0, 130, -20);
    const s5 = computeSignalStatus(5, false, 0, 0, 130, -20);
    const s6 = computeSignalStatus(SIGNAL_LOCK_WRECKS_REQUIRED, false, 0, 0, 130, -20);
    const sDone = computeSignalStatus(8, true, 0, 0, 130, -20);

    expect(s0.locked).toBe(false);
    expect(s0.strengthPct).toBeLessThan(s1.strengthPct);
    expect(s1.strengthPct).toBeLessThan(s3.strengthPct);
    expect(s3.strengthPct).toBeLessThan(s5.strengthPct);
    expect(s5.strengthPct).toBeLessThan(s6.strengthPct);

    expect(s6.locked).toBe(true);
    expect(s6.strengthPct).toBe(100);
    expect(s6.distTiles).toBeGreaterThan(120);
    expect(s6.direction).toBe('E');
    expect(sDone.discovered).toBe(true);
    expect(sDone.hudLabel).toBe('DECODED');

    expect(getSignalTier(0)).toBe(0);
    expect(getSignalTier(1)).toBe(1);
    expect(getSignalTier(3)).toBe(2);
    expect(getSignalTier(5)).toBe(3);
    expect(getSignalTier(6)).toBe(4);
  });
});
