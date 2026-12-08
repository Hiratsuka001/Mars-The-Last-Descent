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

export function computeSmoothedCamera(
  camera: { x: number; y: number },
  targetX: number,
  targetY: number,
  lerpFactor: number,
  shakeX = 0,
  shakeY = 0,
): { camRenderX: number; camRenderY: number } {
  camera.x += (targetX - camera.x) * lerpFactor;
  camera.y += (targetY - camera.y) * lerpFactor;
  return {
    camRenderX: Math.round(camera.x + shakeX),
    camRenderY: Math.round(camera.y + shakeY),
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
