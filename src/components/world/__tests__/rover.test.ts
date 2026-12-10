import { describe, it, expect } from 'vitest';
import {
  MARS_ROVER_CONSTANTS,
  buildRoverHudState,
  canBoardMarsRover,
  createInitialRoverState,
  findSafeDismountSpot,
  resolveRoverMovement,
  stepMarsRover,
} from '../rover';

function makeMockWorld(biomeMap: Record<string, 'rocky' | 'snow' | 'desert' | 'grassland' | 'water'> = {}) {
  return {
    getTileBiome: (tx: number, ty: number) => biomeMap[`${tx},${ty}`] ?? 'rocky',
  };
}

function makeMockCollision(blockedTiles: Set<string> = new Set()) {
  return {
    isTileBlocked: (tx: number, ty: number) => blockedTiles.has(`${tx},${ty}`),
    checkBoxCollision: (x: number, y: number) => {
      const tx = Math.floor(x / 16);
      const ty = Math.floor(y / 16);
      return blockedTiles.has(`${tx},${ty}`);
    },
  };
}

describe('Mars LRV Rover module', () => {
  it('moves faster than walking when driving and blocks props & snow/ice tiles', () => {
    const rover = createInitialRoverState();
    rover.unlocked = true;
    rover.isDriving = true;
    rover.x = 8;
    rover.y = 8;

    const world = makeMockWorld({ '2,0': 'snow' });
    const collision = makeMockCollision();

    expect(MARS_ROVER_CONSTANTS.MAX_SPEED).toBeGreaterThan(75 * 2);

    // Accelerate east on clear rocky regolith
    let res = stepMarsRover(rover, {
      dt: 0.5,
      time: 1,
      isPaused: false,
      isLaunching: false,
      showEnding: false,
      isNight: false,
      stormSlowMult: 1,
      inputX: 0,
      inputY: -1,
      collision,
      world,
    });
    expect(res.moved).toBe(true);
    expect(rover.x).toBeGreaterThan(8);
    expect(rover.battery).toBeLessThan(100);

    // Hitting snow boundary (tile x=2 => x >= 32) flags hitSnowEdge and prevents crossing onto snow
    rover.x = 24;
    rover.y = 8;
    rover.speed = 120;
    const hitRes = resolveRoverMovement(collision, world, rover.x, rover.y, 12, 0);
    expect(hitRes.blockedReason).toBe('snow');
    expect(hitRes.movedX).toBe(false);

    res = stepMarsRover(rover, {
      dt: 0.1,
      time: 2,
      isPaused: false,
      isLaunching: false,
      showEnding: false,
      isNight: false,
      stormSlowMult: 1,
      inputX: 0,
      inputY: -1,
      collision,
      world,
    });
    expect(res.hitSnowEdge).toBe(true);
    expect(rover.x).toBe(24);
  });

  it('applies dust storm slow multiplier and blocks movement on blocking props', () => {
    const roverClear = { ...createInitialRoverState(), unlocked: true, isDriving: true, speed: 158 };
    const roverStorm = { ...createInitialRoverState(), unlocked: true, isDriving: true, speed: 158 };
    const world = makeMockWorld();
    const collision = makeMockCollision(new Set(['1,0']));

    stepMarsRover(roverClear, {
      dt: 0.1,
      time: 1,
      isPaused: false,
      isLaunching: false,
      showEnding: false,
      isNight: false,
      stormSlowMult: 1,
      inputX: 0,
      inputY: -1,
      collision: makeMockCollision(),
      world,
    });

    stepMarsRover(roverStorm, {
      dt: 0.1,
      time: 1,
      isPaused: false,
      isLaunching: false,
      showEnding: false,
      isNight: false,
      stormSlowMult: 0.78,
      inputX: 0,
      inputY: -1,
      collision: makeMockCollision(),
      world,
    });

    expect(roverStorm.x).toBeLessThan(roverClear.x);

    const blockedProp = resolveRoverMovement(collision, world, 8, 8, 12, 0);
    expect(blockedProp.blockedReason).toBe('obstacle');
    expect(blockedProp.movedX).toBe(false);
  });

  it('depletes battery while moving, auto-dismounts at 0, and recharges parked only in daylight', () => {
    const rover = createInitialRoverState();
    rover.unlocked = true;
    rover.isDriving = true;
    rover.battery = 1;
    rover.speed = 120;

    const world = makeMockWorld();
    const collision = makeMockCollision();

    const step1 = stepMarsRover(rover, {
      dt: 0.5,
      time: 3,
      isPaused: false,
      isLaunching: false,
      showEnding: false,
      isNight: false,
      stormSlowMult: 1,
      inputX: 0,
      inputY: -1,
      collision,
      world,
    });
    expect(step1.justDepleted).toBe(true);
    expect(rover.battery).toBe(0);
    expect(rover.isDriving).toBe(false);
    expect(canBoardMarsRover(rover, rover.x, rover.y)).toBe(false);

    // Night parked: zero solar recharge
    stepMarsRover(rover, {
      dt: 2.0,
      time: 5,
      isPaused: false,
      isLaunching: false,
      showEnding: false,
      isNight: true,
      stormSlowMult: 1,
      inputX: 0,
      inputY: 0,
      collision,
      world,
    });
    expect(rover.battery).toBe(0);

    // Daylight parked: recharges battery so rover becomes boardable again
    stepMarsRover(rover, {
      dt: 2.0,
      time: 7,
      isPaused: false,
      isLaunching: false,
      showEnding: false,
      isNight: false,
      stormSlowMult: 1,
      inputX: 0,
      inputY: 0,
      collision,
      world,
    });
    expect(rover.battery).toBeGreaterThan(MARS_ROVER_CONSTANTS.MIN_BATTERY_TO_BOARD);
    expect(canBoardMarsRover(rover, rover.x, rover.y)).toBe(true);

    const hud = buildRoverHudState(rover, rover.x, rover.y, false);
    expect(hud.isRecharging).toBe(true);
    expect(hud.isDepleted).toBe(false);

    const dismount = findSafeDismountSpot(rover, makeMockCollision());
    expect(Math.hypot(dismount.x - rover.x, dismount.y - rover.y)).toBeGreaterThan(10);
  });
});
