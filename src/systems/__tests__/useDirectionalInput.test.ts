import { describe, expect, it } from 'vitest';
import {
  JOYSTICK_DEADZONE_RATIO,
  applyStickState,
  computeJoystickAxes,
  readMovementVector,
  resetTouchStateOnRelease,
  scaleAnalogMovement,
  type TouchDirectionalState,
} from '../useDirectionalInput';

function makeTouch(overrides: Partial<TouchDirectionalState> = {}): TouchDirectionalState {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    stickX: 0,
    stickY: 0,
    interact: false,
    boost: false,
    ...overrides,
  };
}

describe('computeJoystickAxes', () => {
  it('returns zero inside the dead zone (~15% of max radius)', () => {
    expect(JOYSTICK_DEADZONE_RATIO).toBeCloseTo(0.15, 5);
    expect(computeJoystickAxes(0, 0, 40)).toEqual({ x: 0, y: 0 });
    // 15% of 40px is 6px; anything at or below 6px yields 0,0
    expect(computeJoystickAxes(4, 4, 40)).toEqual({ x: 0, y: 0 }); // hypot ~ 5.66 <= 6
    expect(computeJoystickAxes(6, 0, 40)).toEqual({ x: 0, y: 0 });
  });

  it('ramps smoothly from 0 at the dead-zone edge to 1 at full radius', () => {
    const half = computeJoystickAxes(23, 0, 40); // deadZone=6, range=34, (23-6)/34 = 0.5
    expect(half.x).toBeCloseTo(0.5, 5);
    expect(half.y).toBe(0);

    const full = computeJoystickAxes(40, 0, 40);
    expect(full.x).toBeCloseTo(1, 5);
    expect(full.y).toBe(0);
  });

  it('clamps diagonal and overshoot drags to a unit circle (magnitude <= 1)', () => {
    const diagOver = computeJoystickAxes(100, -100, 40);
    expect(diagOver.x).toBeCloseTo(Math.SQRT1_2, 5);
    expect(diagOver.y).toBeCloseTo(-Math.SQRT1_2, 5);
    expect(Math.hypot(diagOver.x, diagOver.y)).toBeCloseTo(1, 5);
  });

  it('handles degenerate or non-finite inputs safely', () => {
    expect(computeJoystickAxes(Number.NaN, 10, 40)).toEqual({ x: 0, y: 0 });
    expect(computeJoystickAxes(10, 10, 0)).toEqual({ x: 0, y: 0 });
  });
});

describe('readMovementVector and scaleAnalogMovement', () => {
  it('returns analog stick values when no keyboard or D-pad buttons are active', () => {
    const vec = readMovementVector(new Set(), makeTouch({ stickX: 0.45, stickY: -0.3 }));
    expect(vec.inputX).toBeCloseTo(0.45, 5);
    expect(vec.inputY).toBeCloseTo(-0.3, 5);
  });

  it('gives keyboard precedence over stick values when both are pressed', () => {
    const keys = new Set(['KeyA', 'KeyW']);
    const vec = readMovementVector(keys, makeTouch({ stickX: 0.8, stickY: 0.6 }));
    expect(vec).toEqual({ inputX: -1, inputY: -1 });

    // Normalized diagonal speed for full stick matches normalized diagonal keyboard speed (both magnitude 1.0)
    const kbScaled = scaleAnalogMovement(vec.inputX, vec.inputY);
    const fullDiagStick = computeJoystickAxes(60, -60, 40);
    const stickScaled = scaleAnalogMovement(fullDiagStick.x, fullDiagStick.y);
    expect(Math.hypot(kbScaled.x, kbScaled.y)).toBeCloseTo(1, 5);
    expect(Math.hypot(stickScaled.x, stickScaled.y)).toBeCloseTo(1, 5);
  });

  it('preserves digital touch direction fallback and returns 0 when released', () => {
    expect(readMovementVector(new Set(), makeTouch({ right: true }))).toEqual({ inputX: 1, inputY: 0 });
    expect(readMovementVector(new Set(), makeTouch({ stickX: 0, stickY: 0 }))).toEqual({
      inputX: 0,
      inputY: 0,
    });
  });

  it('caps raw stick values exceeding unit radius inside readMovementVector', () => {
    const vec = readMovementVector(new Set(), makeTouch({ stickX: 1, stickY: 1 }));
    expect(Math.hypot(vec.inputX, vec.inputY)).toBeCloseTo(1, 5);
  });

  it('clears stick axes on release when no active captured pointer holds it, and preserves held stick during secondary button release', () => {
    const touch = makeTouch({ boost: true });
    applyStickState(touch, 0.7, -0.5);

    // Secondary touch (e.g. releasing boost button while still dragging stick) clears boost but keeps stick
    resetTouchStateOnRelease(touch, true);
    expect(touch.boost).toBe(false);
    expect(touch.stickX).toBeCloseTo(0.7, 5);
    expect(touch.stickY).toBeCloseTo(-0.5, 5);

    // Releasing stick / global reset without active stick pointer clears stick axes back to 0
    resetTouchStateOnRelease(touch, false);
    expect(touch.stickX).toBe(0);
    expect(touch.stickY).toBe(0);
  });
});
