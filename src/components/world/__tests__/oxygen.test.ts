import { describe, expect, it } from 'vitest';
import { GAME_CONSTANTS } from '../../../data/gameFacts';
import {
  createInitialOxygenState,
  getMaxOxygenCapacity,
  getOxygenDrainPerSecond,
  refillOxygen,
  stepOxygen,
  type OxygenStepInputs,
} from '../oxygen';
import { computeOxygenBlackoutLoss } from '../oxygen';

function baseInputs(overrides: Partial<OxygenStepInputs> = {}): OxygenStepInputs {
  return {
    dt: 1,
    isPaused: false,
    isLaunching: false,
    showEnding: false,
    relaxedMode: false,
    o2TankLevel: 0,
    inShipShelter: false,
    inWreckShelter: false,
    isDrivingRover: false,
    isSprinting: false,
    inActiveStormExposed: false,
    isNight: false,
    ...overrides,
  };
}

describe('Suit Oxygen system', () => {
  it('drains full tank in ~4 real minutes during normal walking and stacks sprint, storm, and night multipliers', () => {
    const baseRate = getOxygenDrainPerSecond({
      isSprinting: false,
      inActiveStormExposed: false,
      isNight: false,
    });
    expect(100 / baseRate).toBeCloseTo(240, 4);

    const sprintRate = getOxygenDrainPerSecond({
      isSprinting: true,
      inActiveStormExposed: false,
      isNight: false,
    });
    expect(sprintRate).toBeCloseTo(baseRate * GAME_CONSTANTS.OXYGEN.SPRINT_MULT, 5);

    const stormRate = getOxygenDrainPerSecond({
      isSprinting: false,
      inActiveStormExposed: true,
      isNight: false,
    });
    expect(stormRate).toBeCloseTo(baseRate * GAME_CONSTANTS.OXYGEN.STORM_MULT, 5);

    const nightRate = getOxygenDrainPerSecond({
      isSprinting: false,
      inActiveStormExposed: false,
      isNight: true,
    });
    expect(nightRate).toBeCloseTo(baseRate * GAME_CONSTANTS.OXYGEN.NIGHT_MULT, 5);

    const stackedRate = getOxygenDrainPerSecond({
      isSprinting: true,
      inActiveStormExposed: true,
      isNight: true,
    });
    expect(stackedRate).toBeCloseTo(
      baseRate *
        GAME_CONSTANTS.OXYGEN.SPRINT_MULT *
        GAME_CONSTANTS.OXYGEN.STORM_MULT *
        GAME_CONSTANTS.OXYGEN.NIGHT_MULT,
      5,
    );

    const state = createInitialOxygenState(0);
    stepOxygen(state, baseInputs({ dt: 10, isSprinting: true, inActiveStormExposed: true, isNight: true }));
    expect(state.current).toBeCloseTo(100 - stackedRate * 10, 4);
  });

  it('refills quickly in ship shelter (~2s), slowly in rover, adds +50 on supply drop, and halts drain at wrecks', () => {
    // Ship refills empty tank to full in ~2s
    const shipState = createInitialOxygenState(0, 10);
    shipState.current = 0;
    const shipRes1 = stepOxygen(shipState, baseInputs({ dt: 1, inShipShelter: true }));
    expect(shipRes1.isRefilling).toBe(true);
    expect(shipState.current).toBeCloseTo(50, 4);
    stepOxygen(shipState, baseInputs({ dt: 1, inShipShelter: true }));
    expect(shipState.current).toBe(100);

    // Rover stops drain and refills slowly
    const roverState = createInitialOxygenState(0, 50);
    const roverRes = stepOxygen(
      roverState,
      baseInputs({ dt: 2, isDrivingRover: true, inActiveStormExposed: true, isNight: true }),
    );
    expect(roverRes.drainRatePerS).toBe(0);
    expect(roverRes.isRefilling).toBe(true);
    expect(roverState.current).toBeCloseTo(50 + GAME_CONSTANTS.OXYGEN.ROVER_REFILL_PER_S * 2, 4);

    // Wreck shelter stops drain without refilling
    const wreckState = createInitialOxygenState(0, 42);
    const wreckRes = stepOxygen(
      wreckState,
      baseInputs({ dt: 5, inWreckShelter: true, isSprinting: true, inActiveStormExposed: true }),
    );
    expect(wreckRes.drainRatePerS).toBe(0);
    expect(wreckRes.isRefilling).toBe(false);
    expect(wreckState.current).toBe(42);

    // Supply drop adds +50 clamped to maxCapacity
    const dropState = createInitialOxygenState(0, 20);
    refillOxygen(dropState, GAME_CONSTANTS.OXYGEN.SUPPLY_DROP_REFILL);
    expect(dropState.current).toBe(70);
    refillOxygen(dropState, GAME_CONSTANTS.OXYGEN.SUPPLY_DROP_REFILL);
    expect(dropState.current).toBe(100);
  });

  it('fires the 30% low warning once per dip below threshold and triggers critical alarm at <= 15%', () => {
    const state = createInitialOxygenState(0, 32);
    // Walk down below 30%
    const r1 = stepOxygen(state, baseInputs({ dt: 8 }));
    expect(state.current).toBeLessThan(30);
    expect(r1.isLow).toBe(true);
    expect(r1.justTriggeredLowWarning).toBe(true);

    // Still below 30% on next tick: warning does not repeat
    const r2 = stepOxygen(state, baseInputs({ dt: 2 }));
    expect(r2.isLow).toBe(true);
    expect(r2.justTriggeredLowWarning).toBe(false);

    // Refill back above 30% resets the latch so another dip fires once again
    refillOxygen(state, 25);
    expect(state.warnedLow).toBe(false);
    stepOxygen(state, baseInputs({ dt: 0.1 })); // ~53%
    state.current = 30.5;
    const r3 = stepOxygen(state, baseInputs({ dt: 4 }));
    expect(r3.justTriggeredLowWarning).toBe(true);

    // At <= 15% critical alarm triggers repeatedly on ALARM_INTERVAL_S
    state.current = 14;
    const crit1 = stepOxygen(state, baseInputs({ dt: 0.1 }));
    expect(crit1.isCritical).toBe(true);
    expect(crit1.shouldPlayCriticalBeep).toBe(true);
    const critWait = stepOxygen(state, baseInputs({ dt: 0.5 }));
    expect(critWait.shouldPlayCriticalBeep).toBe(false);
    const crit2 = stepOxygen(state, baseInputs({ dt: 1.5 }));
    expect(crit2.shouldPlayCriticalBeep).toBe(true);
  });

  it('triggers soft-fail respawn fade when reaching 0 and restores full tank on completion', () => {
    const state = createInitialOxygenState(1, 0.5); // Lv.1 maxCapacity 135
    const hitZero = stepOxygen(state, baseInputs({ dt: 5, o2TankLevel: 1, isSprinting: true }));
    expect(hitZero.justDepleted).toBe(true);
    expect(state.current).toBe(0);
    expect(state.isRespawning).toBe(true);

    // Mid-fade still respawning
    const mid = stepOxygen(state, baseInputs({ dt: 0.5, o2TankLevel: 1 }));
    expect(mid.justRespawned).toBe(false);
    expect(mid.respawnAlpha).toBeGreaterThan(0);

    // Finish fade -> respawns with full upgraded tank
    const done = stepOxygen(
      state,
      baseInputs({ dt: GAME_CONSTANTS.OXYGEN.RESPAWN_FADE_DURATION_S, o2TankLevel: 1 }),
    );
    expect(done.justRespawned).toBe(true);
    expect(state.isRespawning).toBe(false);
    expect(state.current).toBe(135);
    expect(state.warnedLow).toBe(false);
  });

  it('scales max capacity by +35% per O2 tank upgrade level', () => {
    expect(getMaxOxygenCapacity(0)).toBe(100);
    expect(getMaxOxygenCapacity(1)).toBe(135);
    expect(getMaxOxygenCapacity(2)).toBe(170);

    const state = createInitialOxygenState(0, 80);
    stepOxygen(state, baseInputs({ dt: 0, o2TankLevel: 2 }));
    expect(state.maxCapacity).toBe(170);
    expect(state.current).toBe(150); // gained the +70 extra tank capacity delta cleanly
  });

  it('never drains in relaxed mode and initializes old saves safely to full tank', () => {
    const legacy = createInitialOxygenState(0, undefined);
    expect(legacy.current).toBe(100);

    const zeroSaved = createInitialOxygenState(0, 0);
    expect(zeroSaved.current).toBe(100);

    const relaxedState = createInitialOxygenState(0, 60);
    const res = stepOxygen(
      relaxedState,
      baseInputs({ dt: 60, relaxedMode: true, isSprinting: true, inActiveStormExposed: true, isNight: true }),
    );
    expect(res.drainRatePerS).toBe(0);
    expect(relaxedState.current).toBe(100);
  });
});

describe('outpost refill', () => {
  it('refills beside an outpost, slower than the ship', () => {
    const atOutpost = createInitialOxygenState(0, 10);
    const atShip = createInitialOxygenState(0, 10);
    stepOxygen(atOutpost, baseInputs({ inOutpostShelter: true }));
    stepOxygen(atShip, baseInputs({ inShipShelter: true }));
    expect(atOutpost.current).toBeCloseTo(10 + 100 / GAME_CONSTANTS.OUTPOST.REFILL_TIME_S);
    expect(atShip.current).toBeGreaterThan(atOutpost.current);
    const res = stepOxygen(atOutpost, baseInputs({ inOutpostShelter: true, isSprinting: true }));
    expect(res.isRefilling).toBe(true);
    expect(res.drainRatePerS).toBe(0);
  });
});

describe('oxygen blackout loss', () => {
  it('drops finds collected since the ship visit from the tally but keeps them off the map', () => {
    const loss = computeOxygenBlackoutLoss(['a', 'b', 'c', 'd'], ['a', 'b'], []);
    expect(loss.keptIds).toEqual(['a', 'b']);
    expect(loss.lostIds).toEqual(['c', 'd']);
    expect(loss.newlyLostCount).toBe(2);
    // Every find that was off the map is still off the map (kept or lost), so none
    // can be picked up again for a second round of RP and quest credit.
    expect(new Set([...loss.keptIds, ...loss.lostIds])).toEqual(new Set(['a', 'b', 'c', 'd']));
  });

  it('adds to finds lost in earlier blackouts without duplicates', () => {
    const loss = computeOxygenBlackoutLoss(['a', 'e'], ['a'], ['c', 'd']);
    expect(loss.keptIds).toEqual(['a']);
    expect(loss.lostIds).toEqual(['c', 'd', 'e']);
    expect(computeOxygenBlackoutLoss(['a'], ['a'], ['c']).lostIds).toEqual(['c']);
  });

  it('loses nothing when every find was already safe at the ship', () => {
    const loss = computeOxygenBlackoutLoss(['a', 'b'], ['a', 'b'], []);
    expect(loss.keptIds).toEqual(['a', 'b']);
    expect(loss.lostIds).toEqual([]);
    expect(loss.newlyLostCount).toBe(0);
  });
});
