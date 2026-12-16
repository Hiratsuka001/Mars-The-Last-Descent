import { isReduceMotionEnabled } from '../../systems/saveManager';
import { sound } from '../../systems/audio';
import { TILE_SIZE, type WorldChunkManager } from '../../world/chunk';
import type { CollisionSystem } from '../../world/collision';

export const MARS_ROVER_CONSTANTS = {
  MAX_BATTERY: 100,
  MIN_BATTERY_TO_BOARD: 2,
  MAX_SPEED: 158,
  MAX_REVERSE_SPEED: -64,
  ACCEL: 215,
  BRAKE_DECEL: 300,
  COAST_DECEL: 195,
  STEER_SPEED: 3.25,
  BATTERY_DRAIN_PER_SEC: 2.6,
  BATTERY_RECHARGE_PER_SEC_DAY: 6.5,
  BOARD_RADIUS_PX: 34,
  HALF_W: 8,
  HALF_H: 6,
  SNOW_EXPLANATION:
    'Apollo wire-mesh LRV tires spin out on frosted cryo-ice — dismount to explore snow plains on foot.',
} as const;

export type RoverBlockedReason = 'snow' | 'obstacle' | null;

export interface MarsRoverState {
  unlocked: boolean;
  x: number;
  y: number;
  angle: number;
  speed: number;
  steerAngle: number;
  battery: number;
  isDriving: boolean;
  bounceOffset: number;
  motorSoundTimer: number;
  dustTimer: number;
  trackTimer: number;
  lastBlockedReason: RoverBlockedReason;
}

export interface RoverHudState {
  unlocked: boolean;
  isDriving: boolean;
  isNearRover: boolean;
  batteryPct: number;
  isRecharging: boolean;
  isDepleted: boolean;
  speedKmh: number;
  blockedBySnow: boolean;
}

export interface RoverStepInput {
  dt: number;
  time: number;
  isPaused: boolean;
  isLaunching: boolean;
  showEnding: boolean;
  isNight: boolean;
  stormSlowMult: number;
  /** Parked solar charging multiplier (bright sols charge faster). */
  rechargeMult?: number;
  inputX: number;
  inputY: number;
  collision: Pick<CollisionSystem, 'isTileBlocked'> & {
    getTileBiome?: (tx: number, ty: number) => string;
  };
  world: Pick<WorldChunkManager, 'getTileBiome'>;
}

export interface RoverStepResult {
  justDepleted: boolean;
  justExitedSnowHit: boolean;
  hitSnowEdge: boolean;
  moved: boolean;
  headingX: number;
  headingY: number;
  emitDust: boolean;
  emitTrack: boolean;
}

export function createInitialRoverState(): MarsRoverState {
  return {
    unlocked: false,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    steerAngle: 0,
    battery: MARS_ROVER_CONSTANTS.MAX_BATTERY,
    isDriving: false,
    bounceOffset: 0,
    motorSoundTimer: 0,
    dustTimer: 0,
    trackTimer: 0,
    lastBlockedReason: null,
  };
}

/**
 * Checks whether a tile blocks the Mars LRV rover.
 * Blocking props/water/chasms always block movement; snow/ice plains also block
 * because Apollo open wire-mesh tires lose traction on cryo-frosted regolith.
 */
export function getRoverTileBlockReason(
  collision: Pick<CollisionSystem, 'isTileBlocked'>,
  world: Pick<WorldChunkManager, 'getTileBiome'>,
  tileX: number,
  tileY: number,
): RoverBlockedReason {
  if (world.getTileBiome(tileX, tileY) === 'snow') {
    return 'snow';
  }
  if (collision.isTileBlocked(tileX, tileY)) {
    return 'obstacle';
  }
  return null;
}

export function checkRoverBoxCollision(
  collision: Pick<CollisionSystem, 'isTileBlocked'>,
  world: Pick<WorldChunkManager, 'getTileBiome'>,
  x: number,
  y: number,
  halfW = MARS_ROVER_CONSTANTS.HALF_W,
  halfH = MARS_ROVER_CONSTANTS.HALF_H,
): RoverBlockedReason {
  const minTx = Math.floor((x - halfW) / TILE_SIZE);
  const maxTx = Math.floor((x + halfW) / TILE_SIZE);
  const minTy = Math.floor((y - halfH) / TILE_SIZE);
  const maxTy = Math.floor((y + halfH) / TILE_SIZE);

  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const reason = getRoverTileBlockReason(collision, world, tx, ty);
      if (reason) return reason;
    }
  }
  return null;
}

export function resolveRoverMovement(
  collision: Pick<CollisionSystem, 'isTileBlocked'>,
  world: Pick<WorldChunkManager, 'getTileBiome'>,
  currentX: number,
  currentY: number,
  vx: number,
  vy: number,
): { x: number; y: number; movedX: boolean; movedY: boolean; blockedReason: RoverBlockedReason } {
  let nextX = currentX;
  let nextY = currentY;
  let movedX = false;
  let movedY = false;
  let blockedReason: RoverBlockedReason = null;

  if (vx !== 0) {
    const candidateX = currentX + vx;
    const reasonX = checkRoverBoxCollision(collision, world, candidateX, currentY);
    if (!reasonX) {
      nextX = candidateX;
      movedX = true;
    } else {
      blockedReason = reasonX;
    }
  }

  if (vy !== 0) {
    const candidateY = currentY + vy;
    const reasonY = checkRoverBoxCollision(collision, world, nextX, candidateY);
    if (!reasonY) {
      nextY = candidateY;
      movedY = true;
    } else if (blockedReason !== 'snow') {
      blockedReason = reasonY;
    }
  }

  return { x: nextX, y: nextY, movedX, movedY, blockedReason };
}

/**
 * Finds a walkable, non-snow parking spot near a reference point (e.g. salvaged LRV wreck).
 */
export function findSafeRoverSpot(
  centerX: number,
  centerY: number,
  collision: Pick<CollisionSystem, 'isTileBlocked'>,
  world: Pick<WorldChunkManager, 'getTileBiome'>,
): { x: number; y: number } {
  const originTx = Math.floor(centerX / TILE_SIZE);
  const originTy = Math.floor(centerY / TILE_SIZE);

  for (const radius of [2, 3, 1, 4, 5, 6]) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
        const wx = (originTx + dx) * TILE_SIZE + TILE_SIZE / 2;
        const wy = (originTy + dy) * TILE_SIZE + TILE_SIZE / 2;
        if (!checkRoverBoxCollision(collision, world, wx, wy)) {
          return { x: wx, y: wy };
        }
      }
    }
  }

  return { x: centerX + 24, y: centerY + 12 };
}

/**
 * Finds a safe astronaut dismount coordinate beside the parked rover.
 */
export function findSafeDismountSpot(
  rover: Pick<MarsRoverState, 'x' | 'y' | 'angle'>,
  collision: Pick<CollisionSystem, 'checkBoxCollision'>,
): { x: number; y: number } {
  const sinA = Math.sin(rover.angle);
  const cosA = Math.cos(rover.angle);
  const candidates = [
    { x: rover.x - sinA * 18, y: rover.y + cosA * 18 },
    { x: rover.x + sinA * 18, y: rover.y - cosA * 18 },
    { x: rover.x - cosA * 18, y: rover.y - sinA * 18 },
    { x: rover.x, y: rover.y + 18 },
    { x: rover.x, y: rover.y - 18 },
    { x: rover.x + 18, y: rover.y },
    { x: rover.x - 18, y: rover.y },
  ];

  for (const pt of candidates) {
    if (!collision.checkBoxCollision(pt.x, pt.y, 6, 4)) {
      return pt;
    }
  }
  return { x: rover.x, y: rover.y };
}

export function canBoardMarsRover(rover: MarsRoverState, playerX: number, playerY: number): boolean {
  if (!rover.unlocked || rover.isDriving) return false;
  if (rover.battery < MARS_ROVER_CONSTANTS.MIN_BATTERY_TO_BOARD) return false;
  return Math.hypot(playerX - rover.x, playerY - rover.y) <= MARS_ROVER_CONSTANTS.BOARD_RADIUS_PX;
}

export function stepMarsRover(rover: MarsRoverState, step: RoverStepInput): RoverStepResult {
  const { dt, time, isPaused, isLaunching, showEnding, isNight, stormSlowMult, inputX, inputY, collision, world } = step;

  const headingX = Math.cos(rover.angle);
  const headingY = Math.sin(rover.angle);
  const emptyResult: RoverStepResult = {
    justDepleted: false,
    justExitedSnowHit: false,
    hitSnowEdge: false,
    moved: false,
    headingX,
    headingY,
    emitDust: false,
    emitTrack: false,
  };

  if (!rover.unlocked || isPaused || isLaunching || showEnding) {
    return emptyResult;
  }

  if (!rover.isDriving) {
    rover.speed = 0;
    rover.steerAngle *= Math.max(0, 1 - 6.0 * dt);
    rover.bounceOffset = 0;
    rover.lastBlockedReason = null;
    if (!isNight && rover.battery < MARS_ROVER_CONSTANTS.MAX_BATTERY) {
      rover.battery = Math.min(
        MARS_ROVER_CONSTANTS.MAX_BATTERY,
        rover.battery + MARS_ROVER_CONSTANTS.BATTERY_RECHARGE_PER_SEC_DAY * (step.rechargeMult ?? 1) * dt,
      );
    }
    return emptyResult;
  }

  // Steer and throttle adapted directly from the Moon chapter's LRV kinematics
  const steerInput = inputX;
  const throttleInput = -inputY; // Up (-Y) = forward throttle (+1), Down (+Y) = brake/reverse (-1)

  if (steerInput !== 0) {
    rover.steerAngle = Math.max(-0.6, Math.min(0.6, rover.steerAngle + steerInput * 4.2 * dt));
  } else {
    rover.steerAngle *= Math.max(0, 1 - 6.0 * dt);
  }

  if (Math.abs(rover.speed) > 2) {
    const turnDir = rover.speed > 0 ? 1 : -1;
    rover.angle += rover.steerAngle * (rover.speed / 130) * MARS_ROVER_CONSTANTS.STEER_SPEED * turnDir * dt;
  }

  const maxSpeed = MARS_ROVER_CONSTANTS.MAX_SPEED * stormSlowMult;
  const maxRev = MARS_ROVER_CONSTANTS.MAX_REVERSE_SPEED * stormSlowMult;

  if (throttleInput > 0) {
    rover.speed =
      rover.speed < 0
        ? Math.min(0, rover.speed + MARS_ROVER_CONSTANTS.BRAKE_DECEL * dt)
        : Math.min(maxSpeed, rover.speed + MARS_ROVER_CONSTANTS.ACCEL * Math.min(1, Math.abs(throttleInput)) * dt);
  } else if (throttleInput < 0) {
    rover.speed =
      rover.speed > 0
        ? Math.max(0, rover.speed - MARS_ROVER_CONSTANTS.BRAKE_DECEL * dt)
        : Math.max(maxRev, rover.speed - MARS_ROVER_CONSTANTS.ACCEL * 0.72 * Math.min(1, Math.abs(throttleInput)) * dt);
  } else if (rover.speed > 0) {
    rover.speed = Math.max(0, rover.speed - MARS_ROVER_CONSTANTS.COAST_DECEL * dt);
  } else if (rover.speed < 0) {
    rover.speed = Math.min(0, rover.speed + MARS_ROVER_CONSTANTS.COAST_DECEL * dt);
  }

  const clampedSpeed =
    rover.speed > 0 ? Math.min(rover.speed, maxSpeed) : Math.max(rover.speed, maxRev);
  rover.speed = clampedSpeed;

  const hX = Math.cos(rover.angle);
  const hY = Math.sin(rover.angle);
  const vx = hX * clampedSpeed * dt;
  const vy = hY * clampedSpeed * dt;

  const moveRes = resolveRoverMovement(collision, world, rover.x, rover.y, vx, vy);
  rover.x = moveRes.x;
  rover.y = moveRes.y;

  const moved = moveRes.movedX || moveRes.movedY;
  const blockedBoth = (vx !== 0 || vy !== 0) && !moved;
  if (blockedBoth) {
    rover.speed = 0;
  }

  const prevBlocked = rover.lastBlockedReason;
  rover.lastBlockedReason = moveRes.blockedReason;
  const hitSnowEdge = moveRes.blockedReason === 'snow' && prevBlocked !== 'snow';

  const reduceMotion = isReduceMotionEnabled();
  rover.bounceOffset =
    !reduceMotion && Math.abs(rover.speed) > 15 && moved ? Math.sin(time * 24) * 0.8 : 0;

  let emitDust = false;
  let emitTrack = false;
  if (moved && Math.abs(rover.speed) > 10) {
    rover.motorSoundTimer += dt;
    if (rover.motorSoundTimer >= 0.16) {
      rover.motorSoundTimer = 0;
      sound.playRoverMotor(Math.abs(rover.speed) / MARS_ROVER_CONSTANTS.MAX_SPEED);
    }
    rover.trackTimer += dt;
    if (rover.trackTimer >= 0.1) {
      rover.trackTimer = 0;
      emitTrack = true;
    }
  } else {
    rover.motorSoundTimer = 0;
  }

  if (moved && Math.abs(rover.speed) > 25) {
    rover.dustTimer += dt;
    if (rover.dustTimer >= (reduceMotion ? 0.2 : 0.06)) {
      rover.dustTimer = 0;
      emitDust = true;
    }
  }

  // Drain battery only while driving and actively moving
  let justDepleted = false;
  if (moved && Math.abs(rover.speed) > 4) {
    rover.battery = Math.max(0, rover.battery - MARS_ROVER_CONSTANTS.BATTERY_DRAIN_PER_SEC * dt);
    if (rover.battery <= 0) {
      rover.battery = 0;
      rover.speed = 0;
      rover.isDriving = false;
      rover.bounceOffset = 0;
      justDepleted = true;
    }
  }

  return {
    justDepleted,
    justExitedSnowHit: prevBlocked === 'snow' && moveRes.blockedReason !== 'snow',
    hitSnowEdge,
    moved,
    headingX: hX,
    headingY: hY,
    emitDust,
    emitTrack,
  };
}

export function buildRoverHudState(
  rover: MarsRoverState,
  playerX: number,
  playerY: number,
  isNight: boolean,
): RoverHudState {
  const batteryPct = Math.round(Math.max(0, Math.min(100, rover.battery)));
  const isNearRover =
    rover.unlocked &&
    !rover.isDriving &&
    Math.hypot(playerX - rover.x, playerY - rover.y) <= MARS_ROVER_CONSTANTS.BOARD_RADIUS_PX;

  return {
    unlocked: rover.unlocked,
    isDriving: rover.isDriving,
    isNearRover,
    batteryPct,
    isRecharging:
      rover.unlocked &&
      !rover.isDriving &&
      !isNight &&
      rover.battery < MARS_ROVER_CONSTANTS.MAX_BATTERY,
    isDepleted: rover.unlocked && rover.battery < MARS_ROVER_CONSTANTS.MIN_BATTERY_TO_BOARD,
    speedKmh: rover.isDriving ? Math.round((Math.abs(rover.speed) / MARS_ROVER_CONSTANTS.MAX_SPEED) * 18) : 0,
    blockedBySnow: rover.lastBlockedReason === 'snow',
  };
}
