import { describe, expect, it } from 'vitest';
import {
  canLaunchDrone,
  createInitialDroneState,
  DRONE_MIN_LAUNCH_BATTERY,
  getDroneProfile,
  stepScoutDrone,
  toggleScoutDrone,
} from '../drone';

describe('scout drone pure simulation', () => {
  it('blocks launch when locked or below minimum battery', () => {
    const state = createInitialDroneState(100, 100);
    expect(canLaunchDrone({ drone: 0 }, state)).toBe(false);
    expect(toggleScoutDrone(state, { drone: 0 }, 100, 100)).toBe('blocked_locked');

    state.battery = DRONE_MIN_LAUNCH_BATTERY - 1;
    expect(canLaunchDrone({ drone: 1 }, state)).toBe(false);
    expect(toggleScoutDrone(state, { drone: 1 }, 100, 100)).toBe('blocked_battery');
  });

  it('scales tether range, sensor radius, and battery duration with upgrades', () => {
    const base = getDroneProfile(0, 0);
    const max = getDroneProfile(3, 3);
    expect(max.maxTetherTiles).toBeGreaterThan(base.maxTetherTiles);
    expect(max.revealRadiusTiles).toBeGreaterThan(base.revealRadiusTiles);
    expect(max.flightDurationS).toBeGreaterThan(base.flightDurationS);
    expect(max.rechargePerSec).toBeGreaterThan(base.rechargePerSec);
  });

  it('clamps drone within tether, drains battery, auto-returns at 0, and recharges when docked', () => {
    const upgrades = { drone: 1, droneRange: 0, droneBattery: 0 };
    const state = createInitialDroneState(0, 0);
    expect(toggleScoutDrone(state, upgrades, 0, 0)).toBe('launched');
    expect(state.phase).toBe('flying');

    const profile = getDroneProfile(0, 0);
    // Fly far east for several seconds -> clamped to tether
    for (let i = 0; i < 60; i++) {
      stepScoutDrone(state, {
        dt: 0.1,
        playerX: 0,
        playerY: 0,
        inputX: 1,
        inputY: 0,
        isPaused: false,
        upgrades,
      });
    }
    expect(Math.hypot(state.x, state.y)).toBeLessThanOrEqual(profile.maxTetherPx + 0.01);
    expect(state.battery).toBeLessThan(100);

    // Exhaust remaining battery
    let sawReturn = false;
    for (let i = 0; i < 120; i++) {
      const res = stepScoutDrone(state, {
        dt: 0.1,
        playerX: 0,
        playerY: 0,
        inputX: 0,
        inputY: 0,
        isPaused: false,
        upgrades,
      });
      if (res.justStartedReturn) sawReturn = true;
    }
    expect(sawReturn).toBe(true);
    expect(state.phase).toBe('docked');

    // Recharge when docked
    const afterDockBatt = state.battery;
    stepScoutDrone(state, {
      dt: 2.0,
      playerX: 0,
      playerY: 0,
      inputX: 0,
      inputY: 0,
      isPaused: false,
      upgrades,
    });
    expect(state.battery).toBeGreaterThan(afterDockBatt);
  });
});
