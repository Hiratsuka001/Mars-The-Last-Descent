import { useCallback, useEffect, useRef } from 'react';

export interface TouchDirectionalState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  interact: boolean;
  boost: boolean;
}

export type CardinalDirection = 'up' | 'down' | 'left' | 'right';

const EMPTY_TOUCH_STATE: TouchDirectionalState = {
  up: false,
  down: false,
  left: false,
  right: false,
  interact: false,
  boost: false,
};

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
 * Computes raw (-1..1) directional axes from held keyboard codes and touch D-pad state.
 */
export function readMovementVector(
  heldKeys: Set<string>,
  touch: TouchDirectionalState,
): { inputX: number; inputY: number } {
  let inputX = 0;
  let inputY = 0;
  if (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft') || touch.left) inputX -= 1;
  if (heldKeys.has('KeyD') || heldKeys.has('ArrowRight') || touch.right) inputX += 1;
  if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp') || touch.up) inputY -= 1;
  if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown') || touch.down) inputY += 1;
  return { inputX, inputY };
}

/**
 * Shared directional input state & lifecycle cleanup hook for top-down exploration scenes.
 */
export function useDirectionalInput(resetDeps: readonly unknown[]) {
  const heldKeysRef = useRef<Set<string>>(new Set());
  const touchStateRef = useRef<TouchDirectionalState>({ ...EMPTY_TOUCH_STATE });

  const clearTouchInputs = useCallback(() => {
    touchStateRef.current = { ...EMPTY_TOUCH_STATE };
  }, []);

  const clearAllInputs = useCallback(() => {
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
    window.addEventListener('pointerup', clearTouchInputs);
    window.addEventListener('pointercancel', clearTouchInputs);
    window.addEventListener('touchend', clearTouchInputs);
    window.addEventListener('touchcancel', clearTouchInputs);
    document.addEventListener('visibilitychange', handleVisChange);

    return () => {
      window.removeEventListener('blur', clearAllInputs);
      window.removeEventListener('focus', clearAllInputs);
      window.removeEventListener('contextmenu', clearAllInputs);
      window.removeEventListener('pointerup', clearTouchInputs);
      window.removeEventListener('pointercancel', clearTouchInputs);
      window.removeEventListener('touchend', clearTouchInputs);
      window.removeEventListener('touchcancel', clearTouchInputs);
      document.removeEventListener('visibilitychange', handleVisChange);
    };
  }, [clearAllInputs, clearTouchInputs]);

  return {
    heldKeysRef,
    touchStateRef,
    handleTouchDir,
    clearAllInputs,
    clearTouchInputs,
  };
}
