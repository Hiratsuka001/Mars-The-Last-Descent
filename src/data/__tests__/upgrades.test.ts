import { describe, expect, it } from 'vitest';
import {
  canPurchaseUpgrade,
  getColdResistanceProfile,
  getHeadlampProfile,
  getNextUpgradeCost,
  getStormSlowMultiplier,
  getTotalTerminalUpgradeCost,
  normalizePlayerUpgrades,
  UPGRADE_SPECS,
  UPGRADE_SPECS_BY_KEY,
} from '../upgrades';
import { GAME_CONSTANTS } from '../gameFacts';

describe('upgrades data & pure logic', () => {
  it('keeps existing jetpack, scan, and minimap upgrade costs unchanged', () => {
    expect(UPGRADE_SPECS_BY_KEY.jetpack.costs).toEqual(GAME_CONSTANTS.UPGRADE_COST.jetpack);
    expect(UPGRADE_SPECS_BY_KEY.scan.costs).toEqual(GAME_CONSTANTS.UPGRADE_COST.scan);
    expect(UPGRADE_SPECS_BY_KEY.minimap.costs).toEqual(GAME_CONSTANTS.UPGRADE_COST.minimap);
    expect(UPGRADE_SPECS_BY_KEY.o2Tank.costs).toEqual(GAME_CONSTANTS.UPGRADE_COST.o2Tank);
    expect(getTotalTerminalUpgradeCost()).toBe(228);
  });

  it('normalizes legacy and out-of-range upgrade levels safely', () => {
    const norm = normalizePlayerUpgrades({
      jetpack: true,
      scan: 99,
      minimap: -2,
      drone: 5,
      stormResist: 3,
      rockAnalyser: true,
    });
    expect(norm).toEqual({
      jetpack: 1,
      scan: 2,
      minimap: 0,
      stormResist: 3,
      headlamp: 0,
      coldResist: 0,
      o2Tank: 0,
      drone: 1,
      droneRange: 0,
      droneBattery: 0,
      rockAnalyser: 1,
    });
  });

  it('enforces drone prerequisite on droneRange and droneBattery', () => {
    expect(canPurchaseUpgrade('droneRange', { drone: 0 }, 50)).toBe(false);
    expect(canPurchaseUpgrade('droneBattery', { drone: 0 }, 50)).toBe(false);
    expect(canPurchaseUpgrade('drone', { drone: 0 }, 5)).toBe(false);
    expect(canPurchaseUpgrade('drone', { drone: 0 }, 6)).toBe(true);
    expect(canPurchaseUpgrade('droneRange', { drone: 1 }, 5)).toBe(true);
    expect(getNextUpgradeCost('drone', 1)).toBeNull();
  });

  it('scales storm, headlamp, and cold resistance curves monotonically', () => {
    expect(getStormSlowMultiplier(0)).toBe(GAME_CONSTANTS.DUST_STORM.SLOW_MULT);
    expect(getStormSlowMultiplier(3)).toBe(1.0);
    expect(getHeadlampProfile(0).rangePx).toBe(54);
    expect(getHeadlampProfile(3).rangePx).toBeGreaterThan(100);
    expect(getHeadlampProfile(3).minDot).toBeLessThan(getHeadlampProfile(0).minDot);
    expect(getColdResistanceProfile(0).snowSpeedMult).toBe(GAME_CONSTANTS.BIOME_SPEED.snow);
    expect(getColdResistanceProfile(3).nightSprintDrainMult).toBeLessThan(1.0);
    expect(UPGRADE_SPECS.length).toBe(11);
  });
});
