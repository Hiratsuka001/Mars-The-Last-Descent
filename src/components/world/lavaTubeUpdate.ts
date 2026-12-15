import { GAME_CONSTANTS } from '../../data/gameFacts';
import { readMovementVector, scaleAnalogMovement } from '../../systems/useDirectionalInput';
import {
  buildTubeHud,
  findTubeTarget,
  getTubeLayout,
  moveInTube,
  tubeHudKey,
  type LavaTube,
  type TubeHudState,
  type TubeRuntime,
  type TubeTarget,
} from './lavaTubes';
import { advanceSolClock, stepSuitOxygen, type WorldUpdateParams } from './worldUpdate';

/** Walking on rubble in the dark is a little slower than on the surface. */
const TUBE_WALK_MULT = 0.85;

export type TubeFrameParams = Pick<
  WorldUpdateParams,
  | 'isPaused'
  | 'isLaunching'
  | 'showEnding'
  | 'heldKeysRef'
  | 'touchStateRef'
  | 'oxygenRef'
  | 'upgradesRef'
  | 'relaxedModeRef'
  | 'setNovaBubble'
  | 'novaBubbleTimerRef'
  | 'generalBubbleCooldownRef'
  | 'novaDialogueRef'
  | 'playTimeRef'
  | 'onOxygenDepleted'
  | 'lastOxygenHudKeyRef'
  | 'setOxygenHud'
  | 'solTimeRef'
  | 'setSolTimeDisplay'
  | 'wasNightRef'
> & {
  dt: number;
  tube: LavaTube;
  runtime: TubeRuntime;
  lootedIds: ReadonlySet<string>;
  lastTubeHudKeyRef: React.MutableRefObject<string>;
  setTubeHud: (v: TubeHudState) => void;
  onTubeInteract: (target: TubeTarget) => void;
};

/**
 * One frame inside a lava tube. The surface world is frozen meanwhile (storms, meteors,
 * supply drops, NOVA's walk); only the clocks, suit O2 and this small interior run.
 */
export function updateTubeFrame(p: TubeFrameParams): void {
  const { dt, runtime: rt, tube } = p;
  const layout = getTubeLayout(tube.layoutIndex);
  const respawning = p.oxygenRef.current.isRespawning;

  let inputX = 0;
  let inputY = 0;
  if (!p.isPaused && !respawning) {
    ({ inputX, inputY } = readMovementVector(p.heldKeysRef.current, p.touchStateRef.current));
  }
  rt.isMoving = inputX !== 0 || inputY !== 0;
  if (inputY > 0) rt.facing = 'down';
  else if (inputY < 0) rt.facing = 'up';
  else if (inputX < 0) rt.facing = 'left';
  else if (inputX > 0) rt.facing = 'right';
  if (rt.isMoving) {
    const scaled = scaleAnalogMovement(inputX, inputY);
    const speed = GAME_CONSTANTS.WALK_SPEED * TUBE_WALK_MULT * dt;
    const next = moveInTube(layout, rt.x, rt.y, scaled.x * speed, scaled.y * speed);
    rt.x = next.x;
    rt.y = next.y;
    rt.walkFrame += dt * 8;
  } else {
    rt.walkFrame = 0;
  }

  // Suit O2 keeps draining: no shelter, no storm, steady cave temperature
  stepSuitOxygen(p, {
    dt,
    inShipShelter: false,
    inWreckShelter: false,
    inOutpostShelter: false,
    isDrivingRover: false,
    isSprinting: false,
    inActiveStormExposed: false,
    isNight: false,
    isSheltered: false,
    lowWarningText: 'Suit oxygen at 30%! Head for the ladder and back up to the surface.',
  });
  advanceSolClock(p, dt, false);

  // NOVA's radio messages still time out while we are underground
  if (p.novaBubbleTimerRef.current > 0 && !p.novaDialogueRef.current) {
    p.novaBubbleTimerRef.current -= dt;
    if (p.novaBubbleTimerRef.current <= 0) p.setNovaBubble(null);
  }
  if (p.generalBubbleCooldownRef.current > 0 && !p.novaDialogueRef.current) p.generalBubbleCooldownRef.current -= dt;

  const target = respawning ? null : findTubeTarget(tube, rt.x, rt.y, p.lootedIds);
  const hud = buildTubeHud('inside', tube, p.lootedIds, target);
  const key = tubeHudKey(hud);
  if (key !== p.lastTubeHudKeyRef.current) {
    p.lastTubeHudKeyRef.current = key;
    p.setTubeHud(hud);
  }

  // [E] / Enter / Space / tap: reach for the target (no sonar underground)
  const keys = p.heldKeysRef.current;
  const pressed = keys.has('KeyE') || keys.has('Enter') || keys.has('Space') || p.touchStateRef.current.interact;
  if (pressed) {
    keys.delete('KeyE');
    keys.delete('Enter');
    keys.delete('Space');
    p.touchStateRef.current.interact = false;
    if (target && !p.isPaused && !respawning && !p.isLaunching && !p.showEnding) p.onTubeInteract(target);
  }
}
