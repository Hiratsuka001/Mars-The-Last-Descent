import { GAME_CONSTANTS } from '../../data/gameFacts';

export interface OxygenState {
  current: number;
  maxCapacity: number;
  warnedLow: boolean;
  isRespawning: boolean;
  respawnTimerS: number;
  alarmCooldownS: number;
}

export interface OxygenHudState {
  visible: boolean;
  current: number;
  maxCapacity: number;
  pct: number;
  isLow: boolean;
  isCritical: boolean;
  isRefilling: boolean;
  isSheltered: boolean;
  isRespawning: boolean;
  respawnAlpha: number;
}

export interface OxygenStepInputs {
  dt: number;
  isPaused: boolean;
  isLaunching: boolean;
  showEnding: boolean;
  relaxedMode: boolean;
  o2TankLevel: number;
  inShipShelter: boolean;
  inWreckShelter: boolean;
  /** Beside a deployed field outpost: refills, slower than the ship. */
  inOutpostShelter?: boolean;
  isDrivingRover: boolean;
  isSprinting: boolean;
  inActiveStormExposed: boolean;
  isNight: boolean;
}

export interface OxygenStepResult {
  ratio: number;
  pct: number;
  isLow: boolean;
  isCritical: boolean;
  isRefilling: boolean;
  justTriggeredLowWarning: boolean;
  shouldPlayCriticalBeep: boolean;
  justDepleted: boolean;
  justRespawned: boolean;
  drainRatePerS: number;
  respawnAlpha: number;
}

export function getMaxOxygenCapacity(o2TankLevel: number): number {
  const levels = GAME_CONSTANTS.OXYGEN.CAPACITY_MULT_BY_LEVEL;
  const idx = Math.max(0, Math.min(levels.length - 1, Math.floor(Number.isFinite(o2TankLevel) ? o2TankLevel : 0)));
  return Math.round(GAME_CONSTANTS.OXYGEN.BASE_MAX * levels[idx]);
}

export function getOxygenDrainPerSecond(flags: {
  isSprinting: boolean;
  inActiveStormExposed: boolean;
  isNight: boolean;
}): number {
  let mult = 1;
  if (flags.isSprinting) mult *= GAME_CONSTANTS.OXYGEN.SPRINT_MULT;
  if (flags.inActiveStormExposed) mult *= GAME_CONSTANTS.OXYGEN.STORM_MULT;
  if (flags.isNight) mult *= GAME_CONSTANTS.OXYGEN.NIGHT_MULT;
  return GAME_CONSTANTS.OXYGEN.BASE_DRAIN_PER_S * mult;
}

/**
 * Creates an initial OxygenState from an optional saved value.
 * Legacy/corrupt/zero values safely initialize to a full tank.
 */
export function createInitialOxygenState(o2TankLevel = 0, savedLevel?: number): OxygenState {
  const maxCapacity = getMaxOxygenCapacity(o2TankLevel);
  const current =
    typeof savedLevel === 'number' && Number.isFinite(savedLevel) && savedLevel > 0
      ? Math.min(maxCapacity, savedLevel)
      : maxCapacity;
  return {
    current,
    maxCapacity,
    warnedLow: current / maxCapacity <= GAME_CONSTANTS.OXYGEN.WARN_THRESHOLD_RATIO,
    isRespawning: false,
    respawnTimerS: 0,
    alarmCooldownS: 0,
  };
}

export function syncOxygenCapacity(state: OxygenState, o2TankLevel: number, grantDelta = true): void {
  const nextMax = getMaxOxygenCapacity(o2TankLevel);
  if (nextMax !== state.maxCapacity) {
    const delta = nextMax - state.maxCapacity;
    state.maxCapacity = nextMax;
    if (grantDelta && delta > 0) {
      state.current = Math.min(nextMax, state.current + delta);
    } else {
      state.current = Math.min(nextMax, state.current);
    }
    if (state.current / nextMax > GAME_CONSTANTS.OXYGEN.WARN_THRESHOLD_RATIO) {
      state.warnedLow = false;
    }
  }
}

export function refillOxygen(state: OxygenState, amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  state.current = Math.min(state.maxCapacity, state.current + amount);
  if (state.current / state.maxCapacity > GAME_CONSTANTS.OXYGEN.WARN_THRESHOLD_RATIO) {
    state.warnedLow = false;
  }
}

/**
 * Pure simulation step for suit oxygen drain, shelters, rover/ship refills,
 * threshold warnings, critical alarm cadence, and depletion respawn countdown.
 */
export function stepOxygen(state: OxygenState, inputs: OxygenStepInputs): OxygenStepResult {
  const {
    dt,
    isPaused,
    isLaunching,
    showEnding,
    relaxedMode,
    o2TankLevel,
    inShipShelter,
    inWreckShelter,
    inOutpostShelter = false,
    isDrivingRover,
    isSprinting,
    inActiveStormExposed,
    isNight,
  } = inputs;

  syncOxygenCapacity(state, o2TankLevel, true);

  if (state.isRespawning) {
    state.respawnTimerS = Math.max(0, state.respawnTimerS - dt);
    const total = GAME_CONSTANTS.OXYGEN.RESPAWN_FADE_DURATION_S;
    const elapsedRatio = total > 0 ? Math.min(1, (total - state.respawnTimerS) / total) : 1;
    if (state.respawnTimerS <= 0) {
      state.isRespawning = false;
      state.respawnTimerS = 0;
      state.current = state.maxCapacity;
      state.warnedLow = false;
      state.alarmCooldownS = 0;
      return {
        ratio: 1,
        pct: 100,
        isLow: false,
        isCritical: false,
        isRefilling: false,
        justTriggeredLowWarning: false,
        shouldPlayCriticalBeep: false,
        justDepleted: false,
        justRespawned: true,
        drainRatePerS: 0,
        respawnAlpha: 0,
      };
    }
    return {
      ratio: 0,
      pct: 0,
      isLow: false,
      isCritical: false,
      isRefilling: false,
      justTriggeredLowWarning: false,
      shouldPlayCriticalBeep: false,
      justDepleted: false,
      justRespawned: false,
      drainRatePerS: 0,
      respawnAlpha: Math.min(1, elapsedRatio * 1.45),
    };
  }

  if (relaxedMode) {
    state.current = state.maxCapacity;
    state.warnedLow = false;
    state.alarmCooldownS = 0;
    return {
      ratio: 1,
      pct: 100,
      isLow: false,
      isCritical: false,
      isRefilling: false,
      justTriggeredLowWarning: false,
      shouldPlayCriticalBeep: false,
      justDepleted: false,
      justRespawned: false,
      drainRatePerS: 0,
      respawnAlpha: 0,
    };
  }

  let isRefilling = false;
  let drainRatePerS = 0;
  let justDepleted = false;
  let justTriggeredLowWarning = false;
  let shouldPlayCriticalBeep = false;

  if (!isPaused && !isLaunching && !showEnding && dt > 0) {
    if (inShipShelter) {
      const refillRate = state.maxCapacity / GAME_CONSTANTS.OXYGEN.SHIP_REFILL_TIME_S;
      if (state.current < state.maxCapacity) {
        isRefilling = true;
        refillOxygen(state, refillRate * dt);
      }
      state.alarmCooldownS = 0;
    } else if (inOutpostShelter) {
      const refillRate = state.maxCapacity / GAME_CONSTANTS.OUTPOST.REFILL_TIME_S;
      if (state.current < state.maxCapacity) {
        isRefilling = true;
        refillOxygen(state, refillRate * dt);
      }
      state.alarmCooldownS = 0;
    } else if (isDrivingRover) {
      if (state.current < state.maxCapacity) {
        isRefilling = true;
        refillOxygen(state, GAME_CONSTANTS.OXYGEN.ROVER_REFILL_PER_S * dt);
      }
      state.alarmCooldownS = 0;
    } else if (inWreckShelter) {
      drainRatePerS = 0;
      state.alarmCooldownS = 0;
    } else {
      drainRatePerS = getOxygenDrainPerSecond({ isSprinting, inActiveStormExposed, isNight });
      state.current = Math.max(0, state.current - drainRatePerS * dt);
    }

    if (state.current <= 0) {
      state.current = 0;
      state.isRespawning = true;
      state.respawnTimerS = GAME_CONSTANTS.OXYGEN.RESPAWN_FADE_DURATION_S;
      state.alarmCooldownS = 0;
      justDepleted = true;
    }
  }

  const ratio = state.maxCapacity > 0 ? Math.max(0, Math.min(1, state.current / state.maxCapacity)) : 1;
  const pct = Math.round(ratio * 100);
  const isLow = !state.isRespawning && ratio <= GAME_CONSTANTS.OXYGEN.WARN_THRESHOLD_RATIO;
  const isCritical = !state.isRespawning && ratio <= GAME_CONSTANTS.OXYGEN.CRITICAL_THRESHOLD_RATIO;

  if (!isPaused && !isLaunching && !showEnding && !state.isRespawning) {
    if (ratio > GAME_CONSTANTS.OXYGEN.WARN_THRESHOLD_RATIO) {
      state.warnedLow = false;
    } else if (!state.warnedLow) {
      state.warnedLow = true;
      justTriggeredLowWarning = true;
    }

    if (isCritical && !inShipShelter && !inWreckShelter && !isDrivingRover) {
      state.alarmCooldownS -= dt;
      if (state.alarmCooldownS <= 0) {
        state.alarmCooldownS = GAME_CONSTANTS.OXYGEN.ALARM_INTERVAL_S;
        shouldPlayCriticalBeep = true;
      }
    } else if (!isCritical) {
      state.alarmCooldownS = 0;
    }
  }

  return {
    ratio,
    pct,
    isLow,
    isCritical,
    isRefilling,
    justTriggeredLowWarning,
    shouldPlayCriticalBeep,
    justDepleted,
    justRespawned: false,
    drainRatePerS,
    respawnAlpha: state.isRespawning ? 0.1 : 0,
  };
}

export function buildOxygenHudState(
  state: OxygenState,
  result: OxygenStepResult,
  relaxedMode: boolean,
  isSheltered: boolean,
): OxygenHudState {
  return {
    visible: !relaxedMode,
    current: Math.round(state.current * 10) / 10,
    maxCapacity: state.maxCapacity,
    pct: result.pct,
    isLow: result.isLow,
    isCritical: result.isCritical,
    isRefilling: result.isRefilling,
    isSheltered,
    isRespawning: state.isRespawning,
    respawnAlpha: result.respawnAlpha,
  };
}

/**
 * Works out which minor finds an oxygen blackout costs the player.
 *
 * Finds collected since the last ship visit leave the player's tally, but they
 * stay off the map (they're marked lost, not uncollected). Their RP progress and
 * quest credit were already given and are kept, so making them collectable again
 * would hand out that credit a second time.
 */
export function computeOxygenBlackoutLoss(
  collectedIds: readonly string[],
  shipSafeIds: readonly string[],
  alreadyLostIds: readonly string[],
): { keptIds: string[]; lostIds: string[]; newlyLostCount: number } {
  const safe = new Set(shipSafeIds);
  const keptIds = collectedIds.filter((id) => safe.has(id));
  const newlyLost = collectedIds.filter((id) => !safe.has(id));
  const lostIds = [...new Set([...alreadyLostIds, ...newlyLost])];
  return { keptIds, lostIds, newlyLostCount: newlyLost.length };
}
