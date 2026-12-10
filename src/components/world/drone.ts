import { getUpgradeLevel, type PlayerUpgradesState } from '../../data/upgrades';
import { scaleAnalogMovement, type CardinalDirection } from '../../systems/useDirectionalInput';

export type DronePhase = 'docked' | 'flying' | 'returning';

export interface ScoutDroneState {
  phase: DronePhase;
  x: number;
  y: number;
  vx: number;
  vy: number;
  battery: number; // 0..100
  facing: CardinalDirection;
}

export interface DroneProfile {
  maxTetherTiles: number;
  maxTetherPx: number;
  revealRadiusTiles: number;
  speedPxPerSec: number;
  flightDurationS: number;
  drainPerSec: number;
  rechargePerSec: number;
}

export interface DroneHudState {
  visible: boolean;
  phase: DronePhase;
  battery: number;
  timeLeftS: number;
  tetherDistTiles: number;
  maxTetherTiles: number;
}

export const DRONE_MIN_LAUNCH_BATTERY = 20;
export const DRONE_RETURN_SPEED_PX = 280;

const TETHER_TILES_BY_LEVEL = [20, 30, 42, 56] as const;
const REVEAL_TILES_BY_LEVEL = [10, 13, 16, 20] as const;
const SPEED_PX_BY_LEVEL = [135, 155, 175, 200] as const;
const FLIGHT_DURATION_S_BY_LEVEL = [12, 18, 25, 34] as const;
const RECHARGE_PER_S_BY_LEVEL = [8, 10.4, 13.2, 16] as const;

export function getDroneProfile(rangeLvl: number, batteryLvl: number): DroneProfile {
  const rIdx = Math.min(TETHER_TILES_BY_LEVEL.length - 1, Math.max(0, Math.floor(rangeLvl)));
  const bIdx = Math.min(FLIGHT_DURATION_S_BY_LEVEL.length - 1, Math.max(0, Math.floor(batteryLvl)));
  const maxTetherTiles = TETHER_TILES_BY_LEVEL[rIdx];
  const flightDurationS = FLIGHT_DURATION_S_BY_LEVEL[bIdx];
  return {
    maxTetherTiles,
    maxTetherPx: maxTetherTiles * 16,
    revealRadiusTiles: REVEAL_TILES_BY_LEVEL[rIdx],
    speedPxPerSec: SPEED_PX_BY_LEVEL[rIdx],
    flightDurationS,
    drainPerSec: 100 / flightDurationS,
    rechargePerSec: RECHARGE_PER_S_BY_LEVEL[bIdx],
  };
}

export function createInitialDroneState(playerX = 0, playerY = 0): ScoutDroneState {
  return {
    phase: 'docked',
    x: playerX,
    y: playerY,
    vx: 0,
    vy: 0,
    battery: 100,
    facing: 'down',
  };
}

export function canLaunchDrone(upgrades: PlayerUpgradesState, state: ScoutDroneState): boolean {
  return getUpgradeLevel(upgrades, 'drone') >= 1 && state.phase === 'docked' && state.battery >= DRONE_MIN_LAUNCH_BATTERY;
}

export function toggleScoutDrone(
  state: ScoutDroneState,
  upgrades: PlayerUpgradesState,
  playerX: number,
  playerY: number,
): 'launched' | 'recalled' | 'blocked_locked' | 'blocked_battery' | 'noop' {
  if (getUpgradeLevel(upgrades, 'drone') < 1) {
    return 'blocked_locked';
  }
  if (state.phase === 'flying') {
    state.phase = 'returning';
    return 'recalled';
  }
  if (state.phase === 'returning') {
    return 'noop';
  }
  if (state.battery < DRONE_MIN_LAUNCH_BATTERY) {
    return 'blocked_battery';
  }
  state.phase = 'flying';
  state.x = playerX;
  state.y = playerY - 8;
  state.vx = 0;
  state.vy = 0;
  return 'launched';
}

export interface StepDroneParams {
  dt: number;
  playerX: number;
  playerY: number;
  inputX: number;
  inputY: number;
  isPaused: boolean;
  upgrades: PlayerUpgradesState;
}

export interface StepDroneResult {
  justStartedReturn: boolean;
  justDocked: boolean;
  profile: DroneProfile;
}

/**
 * Advances the scout drone simulation in-place (zero allocation for 60 FPS world loop).
 */
export function stepScoutDrone(state: ScoutDroneState, params: StepDroneParams): StepDroneResult {
  const { dt, playerX, playerY, inputX, inputY, isPaused, upgrades } = params;
  const profile = getDroneProfile(
    getUpgradeLevel(upgrades, 'droneRange'),
    getUpgradeLevel(upgrades, 'droneBattery'),
  );

  let justStartedReturn = false;
  let justDocked = false;

  if (state.phase === 'docked') {
    state.x = playerX;
    state.y = playerY;
    state.vx = 0;
    state.vy = 0;
    if (!isPaused && state.battery < 100) {
      state.battery = Math.min(100, state.battery + profile.rechargePerSec * dt);
    }
    return { justStartedReturn, justDocked, profile };
  }

  if (isPaused) {
    return { justStartedReturn, justDocked, profile };
  }

  if (state.phase === 'flying') {
    if (inputY > 0) state.facing = 'down';
    else if (inputY < 0) state.facing = 'up';
    else if (inputX < 0) state.facing = 'left';
    else if (inputX > 0) state.facing = 'right';

    if (inputX !== 0 || inputY !== 0) {
      const scaled = scaleAnalogMovement(inputX, inputY);
      state.vx = scaled.x * profile.speedPxPerSec;
      state.vy = scaled.y * profile.speedPxPerSec;
      state.x += state.vx * dt;
      state.y += state.vy * dt;

      // Clamp to maximum tether distance from waiting astronaut
      const dx = state.x - playerX;
      const dy = state.y - playerY;
      const dist = Math.hypot(dx, dy);
      if (dist > profile.maxTetherPx && dist > 0) {
        state.x = playerX + (dx / dist) * profile.maxTetherPx;
        state.y = playerY + (dy / dist) * profile.maxTetherPx;
      }
    } else {
      state.vx = 0;
      state.vy = 0;
    }

    state.battery = Math.max(0, state.battery - profile.drainPerSec * dt);
    if (state.battery <= 0) {
      state.phase = 'returning';
      state.vx = 0;
      state.vy = 0;
      justStartedReturn = true;
    }
    return { justStartedReturn, justDocked, profile };
  }

  // phase === 'returning'
  const rdx = playerX - state.x;
  const rdy = playerY - state.y;
  const rDist = Math.hypot(rdx, rdy);
  const stepDist = DRONE_RETURN_SPEED_PX * dt;
  if (rDist <= Math.max(10, stepDist)) {
    state.phase = 'docked';
    state.x = playerX;
    state.y = playerY;
    state.vx = 0;
    state.vy = 0;
    justDocked = true;
  } else {
    state.vx = (rdx / rDist) * DRONE_RETURN_SPEED_PX;
    state.vy = (rdy / rDist) * DRONE_RETURN_SPEED_PX;
    state.x += state.vx * dt;
    state.y += state.vy * dt;
  }

  return { justStartedReturn, justDocked, profile };
}

export function buildDroneHudState(
  state: ScoutDroneState,
  upgrades: PlayerUpgradesState,
  playerX: number,
  playerY: number,
): DroneHudState {
  const unlocked = getUpgradeLevel(upgrades, 'drone') >= 1;
  const profile = getDroneProfile(
    getUpgradeLevel(upgrades, 'droneRange'),
    getUpgradeLevel(upgrades, 'droneBattery'),
  );
  const battery = Math.round(state.battery);
  const timeLeftS = Math.ceil(state.battery / profile.drainPerSec);
  const tetherDistTiles = Math.round(Math.hypot(state.x - playerX, state.y - playerY) / 16);
  return {
    visible: unlocked,
    phase: state.phase,
    battery,
    timeLeftS,
    tetherDistTiles,
    maxTetherTiles: profile.maxTetherTiles,
  };
}
