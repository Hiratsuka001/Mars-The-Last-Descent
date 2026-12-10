import { useCallback, useEffect, useRef } from 'react';

export const JOYSTICK_DEADZONE_RATIO = 0.15;

export interface TouchDirectionalState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  stickX: number;
  stickY: number;
  interact: boolean;
  boost: boolean;
}

export type CardinalDirection = 'up' | 'down' | 'left' | 'right';

const EMPTY_TOUCH_STATE: TouchDirectionalState = {
  up: false,
  down: false,
  left: false,
  right: false,
  stickX: 0,
  stickY: 0,
  interact: false,
  boost: false,
};

function clampAxis(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-1, Math.min(1, v));
}

/**
 * Converts a drag offset (dxPx, dyPx) relative to the joystick center into
 * normalized (-1..1) x/y axes with a radial dead zone and circular clamping.
 * Output vector magnitude never exceeds 1.0.
 */
export function computeJoystickAxes(
  dxPx: number,
  dyPx: number,
  maxRadiusPx: number,
  deadZoneRatio: number = JOYSTICK_DEADZONE_RATIO,
): { x: number; y: number } {
  if (!Number.isFinite(dxPx) || !Number.isFinite(dyPx) || !Number.isFinite(maxRadiusPx) || maxRadiusPx <= 0) {
    return { x: 0, y: 0 };
  }
  const dist = Math.hypot(dxPx, dyPx);
  const deadZonePx = Math.max(0, Math.min(0.95, deadZoneRatio)) * maxRadiusPx;
  if (dist <= deadZonePx || dist === 0) {
    return { x: 0, y: 0 };
  }
  const clampedDist = Math.min(dist, maxRadiusPx);
  const normMag = Math.min(1, (clampedDist - deadZonePx) / (maxRadiusPx - deadZonePx));
  return {
    x: (dxPx / dist) * normMag,
    y: (dyPx / dist) * normMag,
  };
}

/**
 * Normalizes movement axes only when magnitude > 1 (e.g. diagonal keyboard W+D),
 * preserving fractional analog stick speeds while capping diagonal max speed at 1.0.
 */
export function scaleAnalogMovement(inputX: number, inputY: number): { x: number; y: number } {
  const mag = Math.hypot(inputX, inputY);
  if (mag > 1) {
    return { x: inputX / mag, y: inputY / mag };
  }
  return { x: inputX, y: inputY };
}

/**
 * Cancels the opposite cardinal key in `heldKeys` so a newly pressed direction
 * never stalls against an already-held opposite key.
 */
export function cancelOppositeDirection(heldKeys: Set<string>, code: string, key: string): void {
  if (code === 'KeyW' || code === 'ArrowUp' || key === 'w' || key === 'W' || key === 'ArrowUp') {
    heldKeys.delete('KeyS');
    heldKeys.delete('ArrowDown');
  }
  if (code === 'KeyS' || code === 'ArrowDown' || key === 's' || key === 'S' || key === 'ArrowDown') {
    heldKeys.delete('KeyW');
    heldKeys.delete('ArrowUp');
  }
  if (code === 'KeyA' || code === 'ArrowLeft' || key === 'a' || key === 'A' || key === 'ArrowLeft') {
    heldKeys.delete('KeyD');
    heldKeys.delete('ArrowRight');
  }
  if (code === 'KeyD' || code === 'ArrowRight' || key === 'd' || key === 'D' || key === 'ArrowRight') {
    heldKeys.delete('KeyA');
    heldKeys.delete('ArrowLeft');
  }
}

/**
 * Releases directional and shift keys by both `e.code` and `e.key` fallback
 * to prevent stuck movement when modifiers or layout changes occur.
 */
export function releaseDirectionalKey(
  heldKeys: Set<string>,
  code: string,
  key: string,
  preserveActionKeys = false,
): void {
  if (code && (!preserveActionKeys || (code !== 'KeyE' && code !== 'Enter' && code !== 'Space'))) {
    heldKeys.delete(code);
  }
  if (!key) return;
  const k = key.toLowerCase();
  if (k === 'w' || k === 'arrowup') {
    heldKeys.delete('KeyW');
    heldKeys.delete('ArrowUp');
  } else if (k === 's' || k === 'arrowdown') {
    heldKeys.delete('KeyS');
    heldKeys.delete('ArrowDown');
  } else if (k === 'a' || k === 'arrowleft') {
    heldKeys.delete('KeyA');
    heldKeys.delete('ArrowLeft');
  } else if (k === 'd' || k === 'arrowright') {
    heldKeys.delete('KeyD');
    heldKeys.delete('ArrowRight');
  } else if (k === 'shift') {
    heldKeys.delete('ShiftLeft');
    heldKeys.delete('ShiftRight');
  }
}

/**
 * Computes (-1..1) directional axes from held keyboard codes, digital touch state,
 * or analog virtual joystick state. Keyboard/digital input takes precedence when active.
 */
export function readMovementVector(
  heldKeys: Set<string>,
  touch: TouchDirectionalState,
): { inputX: number; inputY: number } {
  let kbOrDirX = 0;
  let kbOrDirY = 0;
  if (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft') || touch.left) kbOrDirX -= 1;
  if (heldKeys.has('KeyD') || heldKeys.has('ArrowRight') || touch.right) kbOrDirX += 1;
  if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp') || touch.up) kbOrDirY -= 1;
  if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown') || touch.down) kbOrDirY += 1;

  if (kbOrDirX !== 0 || kbOrDirY !== 0) {
    return { inputX: kbOrDirX, inputY: kbOrDirY };
  }

  const sx = clampAxis(touch.stickX);
  const sy = clampAxis(touch.stickY);
  if (sx !== 0 || sy !== 0) {
    const capped = scaleAnalogMovement(sx, sy);
    return { inputX: capped.x, inputY: capped.y };
  }

  return { inputX: 0, inputY: 0 };
}

/**
 * Pure helper to update stick axes on TouchDirectionalState (clamped to unit circle).
 */
export function applyStickState(touch: TouchDirectionalState, x: number, y: number): void {
  const capped = scaleAnalogMovement(clampAxis(x), clampAxis(y));
  touch.stickX = capped.x;
  touch.stickY = capped.y;
}

/**
 * Clears digital/action touch flags on global pointer/touch release, only resetting
 * stick axes if the stick itself does not currently own an active captured pointer.
 */
export function resetTouchStateOnRelease(touch: TouchDirectionalState, hasActiveStickPointer: boolean): void {
  touch.up = false;
  touch.down = false;
  touch.left = false;
  touch.right = false;
  touch.boost = false;
  touch.interact = false;
  if (!hasActiveStickPointer) {
    touch.stickX = 0;
    touch.stickY = 0;
  }
}

/**
 * Shared directional input state & lifecycle cleanup hook for top-down exploration scenes.
 */
export function useDirectionalInput(resetDeps: readonly unknown[]) {
  const heldKeysRef = useRef<Set<string>>(new Set());
  const touchStateRef = useRef<TouchDirectionalState>({ ...EMPTY_TOUCH_STATE });
  const stickPointerActiveRef = useRef<boolean>(false);

  const clearTouchInputs = useCallback(() => {
    stickPointerActiveRef.current = false;
    touchStateRef.current = { ...EMPTY_TOUCH_STATE };
  }, []);

  const clearNonStickTouchOnGlobalRelease = useCallback(() => {
    resetTouchStateOnRelease(touchStateRef.current, stickPointerActiveRef.current);
  }, []);

  const clearAllInputs = useCallback(() => {
    stickPointerActiveRef.current = false;
    heldKeysRef.current.clear();
    touchStateRef.current = { ...EMPTY_TOUCH_STATE };
  }, []);

  const handleTouchDir = useCallback((dir: CardinalDirection, active: boolean) => {
    touchStateRef.current[dir] = active;
    if (active) {
      if (dir === 'up') touchStateRef.current.down = false;
      if (dir === 'down') touchStateRef.current.up = false;
      if (dir === 'left') touchStateRef.current.right = false;
      if (dir === 'right') touchStateRef.current.left = false;
    }
  }, []);

  const handleTouchStick = useCallback((x: number, y: number, isPointerActive = x !== 0 || y !== 0) => {
    stickPointerActiveRef.current = isPointerActive;
    applyStickState(touchStateRef.current, x, y);
  }, []);

  // Clear inputs whenever modals/dialogues/pause states toggle
  useEffect(() => {
    clearAllInputs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, resetDeps);

  // Clear stuck inputs on blur/focus/visibility/pointer release
  useEffect(() => {
    const handleVisChange = () => {
      if (document.hidden) clearAllInputs();
    };
    window.addEventListener('blur', clearAllInputs);
    window.addEventListener('focus', clearAllInputs);
    window.addEventListener('contextmenu', clearAllInputs);
    window.addEventListener('pointerup', clearNonStickTouchOnGlobalRelease);
    window.addEventListener('pointercancel', clearNonStickTouchOnGlobalRelease);
    window.addEventListener('touchend', clearNonStickTouchOnGlobalRelease);
    window.addEventListener('touchcancel', clearNonStickTouchOnGlobalRelease);
    document.addEventListener('visibilitychange', handleVisChange);

    return () => {
      window.removeEventListener('blur', clearAllInputs);
      window.removeEventListener('focus', clearAllInputs);
      window.removeEventListener('contextmenu', clearAllInputs);
      window.removeEventListener('pointerup', clearNonStickTouchOnGlobalRelease);
      window.removeEventListener('pointercancel', clearNonStickTouchOnGlobalRelease);
      window.removeEventListener('touchend', clearNonStickTouchOnGlobalRelease);
      window.removeEventListener('touchcancel', clearNonStickTouchOnGlobalRelease);
      document.removeEventListener('visibilitychange', handleVisChange);
    };
  }, [clearAllInputs, clearNonStickTouchOnGlobalRelease]);

  return {
    heldKeysRef,
    touchStateRef,
    handleTouchDir,
    handleTouchStick,
    clearAllInputs,
    clearTouchInputs,
  };
}
