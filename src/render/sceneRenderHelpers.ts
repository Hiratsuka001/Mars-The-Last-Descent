/**
 * Shared Canvas 2D rendering and camera helpers used by both Mars WorldScene and MoonScene.
 */

export function isCoarseOrMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth <= 768 ||
    (Boolean(window.matchMedia) && window.matchMedia('(pointer: coarse)').matches)
  );
}

export function drawEllipseShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  alpha: number,
): void {
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Converts a per-frame lerp factor tuned for 60 FPS into the equivalent factor
 * for a frame of length `dt` seconds, so camera easing feels the same at 30, 60
 * or 120 Hz.
 */
export function frameLerpFactor(perFrameAt60: number, dt: number): number {
  if (perFrameAt60 >= 1) return 1;
  if (dt <= 0) return 0;
  return 1 - Math.pow(1 - perFrameAt60, dt * 60);
}

/** Rounds a world coordinate to the nearest whole screen pixel at `scale`. */
export function snapToScreenPixel(value: number, scale: number): number {
  return Math.round(value * scale) / scale;
}

/**
 * Places a moving object (the player, NOVA) so that its on-screen offset from
 * the camera is rounded once, from the unrounded camera position. Rounding the
 * object and the camera separately makes their difference flip between two
 * values every few frames, which reads as jitter while the camera follows.
 */
export function snapToCamera(value: number, camRaw: number, camRender: number, scale: number): number {
  return camRender + Math.round((value - camRaw) * scale) / scale;
}

export function computeSmoothedCamera(
  camera: { x: number; y: number },
  targetX: number,
  targetY: number,
  lerpFactor: number,
  shakeX = 0,
  shakeY = 0,
  scale = 1,
): { camRenderX: number; camRenderY: number; camRawX: number; camRawY: number } {
  camera.x += (targetX - camera.x) * lerpFactor;
  camera.y += (targetY - camera.y) * lerpFactor;
  const camRawX = camera.x + shakeX;
  const camRawY = camera.y + shakeY;
  return {
    camRenderX: snapToScreenPixel(camRawX, scale),
    camRenderY: snapToScreenPixel(camRawY, scale),
    camRawX,
    camRawY,
  };
}

export function drawLabelBox(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  label: string,
  strokeColor: string,
  textColor: string,
  paddingX = 12,
  boxHeight = 14,
  font = '8px monospace',
): void {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1;
  ctx.font = font;
  ctx.textAlign = 'center';
  const textWidth = ctx.measureText(label).width;
  const boxW = textWidth + paddingX;
  ctx.fillRect(centerX - boxW / 2, topY, boxW, boxHeight);
  ctx.strokeRect(centerX - boxW / 2, topY, boxW, boxHeight);
  ctx.fillStyle = textColor;
  ctx.fillText(label, centerX, topY + 10);
}
