import { describe, expect, it } from 'vitest';
import { computeSmoothedCamera, frameLerpFactor, snapToCamera } from '../sceneRenderHelpers';
import { novaFollowSpeed } from '../companionFollow';

const SCALE = 3;

/** On-screen x of a player walking right at `speed` px/s, as seen each frame after the camera settles. */
function playerScreenOffsets(speed: number, hz: number, frames: number): number[] {
  const camera = { x: 0, y: 0 };
  const dt = 1 / hz;
  let playerX = 0;
  const offsets: number[] = [];
  for (let i = 0; i < frames; i++) {
    playerX += speed * dt;
    const cam = computeSmoothedCamera(camera, playerX, 0, frameLerpFactor(0.15, dt), 0, 0, SCALE);
    const drawX = snapToCamera(playerX, cam.camRawX, cam.camRenderX, SCALE);
    // The camera transform maps world x to screen x as (x - camRenderX) * SCALE.
    if (i > hz) offsets.push(Math.round((drawX - cam.camRenderX) * SCALE));
  }
  return offsets;
}

function maxFrameJump(values: number[]): number {
  let max = 0;
  for (let i = 1; i < values.length; i++) max = Math.max(max, Math.abs(values[i] - values[i - 1]));
  return max;
}

describe('camera follow', () => {
  it('keeps a walking or sprinting player steady on screen at 60 and 120 Hz', () => {
    for (const hz of [60, 120]) {
      for (const speed of [75, 120, 170]) {
        expect(maxFrameJump(playerScreenOffsets(speed, hz, hz * 4))).toBeLessThanOrEqual(1);
      }
    }
  });

  it('snaps the camera to whole screen pixels', () => {
    const cam = computeSmoothedCamera({ x: 10.1234, y: 5.4321 }, 10.1234, 5.4321, 1, 0, 0, SCALE);
    expect(Number.isInteger(Math.round(cam.camRenderX * SCALE * 1e9) / 1e9)).toBe(true);
    expect(Number.isInteger(Math.round(cam.camRenderY * SCALE * 1e9) / 1e9)).toBe(true);
  });

  it('eases at the same rate regardless of frame rate', () => {
    const at60 = 1 - frameLerpFactor(0.15, 1 / 60);
    const at120 = 1 - frameLerpFactor(0.15, 1 / 120);
    expect(at120 * at120).toBeCloseTo(at60, 10);
  });
});

describe('NOVA follow speed', () => {
  /** Straight-line chase using the Mars start/stop rule (start at 28 px, stop at 18 px). */
  function chase(speedAt: (t: number) => number, seconds: number) {
    const dt = 1 / 60;
    let playerX = 40;
    let catX = 0;
    let moving: boolean = false;
    let toggles = 0;
    let maxGap = 0;
    for (let t = 0; t < seconds; t += dt) {
      const playerSpeed = speedAt(t);
      playerX += playerSpeed * dt;
      const gap = playerX - catX;
      maxGap = Math.max(maxGap, gap);
      const shouldMove: boolean = moving ? gap > 18 : gap > 28;
      if (t > 1 && shouldMove !== moving) toggles++;
      moving = shouldMove;
      if (moving) catX += Math.min(gap, novaFollowSpeed(gap, playerSpeed) * dt);
    }
    return { toggles, maxGap };
  }

  it('walks without stop-start stutter and never falls far behind', () => {
    for (const speed of [75, 120, 170]) {
      const { toggles, maxGap } = chase(() => speed, 10);
      expect(toggles).toBe(0);
      // The Mars scene teleports the cat when the gap passes 120 px.
      expect(maxGap).toBeLessThan(60);
    }
  });

  it('keeps up when the player switches from walking to sprinting', () => {
    const { toggles, maxGap } = chase((t) => (t < 4 ? 75 : 120), 10);
    expect(toggles).toBe(0);
    expect(maxGap).toBeLessThan(60);
  });

  it('slows to a gentle stop when the player stops', () => {
    expect(novaFollowSpeed(20, 0)).toBeLessThan(30);
  });
});
