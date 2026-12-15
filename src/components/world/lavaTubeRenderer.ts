import { atlas } from '../../render/atlas';
import { drawEllipseShadow } from '../../render/sceneRenderHelpers';
import { getHeadlampProfile } from '../../data/upgrades';
import {
  getTubeCell,
  getTubeLayout,
  tubeIceId,
  tubeRareId,
  TUBE_TILE,
  type LavaTube,
  type TubeRuntime,
} from './lavaTubes';

export interface TubeRenderParams {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  time: number;
  cameraScale: number;
  tube: LavaTube;
  runtime: TubeRuntime;
  looted: ReadonlySet<string>;
  headlampLevel: number;
  lightCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  novaBubbleElementRef: React.MutableRefObject<HTMLDivElement | null>;
}

/** Small deterministic hash so rock speckles stay put frame to frame. */
function tileHash(tx: number, ty: number): number {
  let h = (tx * 374761393 + ty * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function headlampAngle(facing: TubeRuntime['facing']): number {
  if (facing === 'up') return -Math.PI / 2;
  if (facing === 'left') return Math.PI;
  if (facing === 'right') return 0;
  return Math.PI / 2;
}

/** Draws the inside of a lava tube: rock, skylights, ladder, ice, the rare find, the astronaut and the darkness. */
export function renderTubeFrame(p: TubeRenderParams): void {
  const { ctx, canvas, time, cameraScale: scale, tube, runtime: rt, looted } = p;
  const layout = getTubeLayout(tube.layoutIndex);
  const viewCenterW = Math.floor(canvas.width / 2);
  const viewCenterH = Math.floor(canvas.height / 2);
  const camX = Math.round(rt.x * scale) / scale;
  const camY = Math.round((rt.y - 8) * scale) / scale;
  const toScreenX = (wx: number) => viewCenterW + (wx - camX) * scale;
  const toScreenY = (wy: number) => viewCenterH + (wy - camY) * scale;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1a1210';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, viewCenterW - camX * scale, viewCenterH - camY * scale);

  const halfW = canvas.width / scale / 2 + TUBE_TILE;
  const halfH = canvas.height / scale / 2 + TUBE_TILE;
  const tx0 = Math.max(0, Math.floor((camX - halfW) / TUBE_TILE));
  const tx1 = Math.min(layout.width - 1, Math.floor((camX + halfW) / TUBE_TILE));
  const ty0 = Math.max(0, Math.floor((camY - halfH) / TUBE_TILE));
  const ty1 = Math.min(layout.height - 1, Math.floor((camY + halfH) / TUBE_TILE));

  // Floor and walls
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const cell = getTubeCell(layout, tx, ty);
      const x = tx * TUBE_TILE;
      const y = ty * TUBE_TILE;
      const h = tileHash(tx, ty);
      if (cell === '#') {
        const floorBelow = getTubeCell(layout, tx, ty + 1) !== '#';
        ctx.fillStyle = '#1a1210';
        ctx.fillRect(x, y, TUBE_TILE, TUBE_TILE);
        if (floorBelow) {
          // Wall face seen from above: layered basalt with a lighter lip
          ctx.fillStyle = '#5a3a2d';
          ctx.fillRect(x, y + 6, TUBE_TILE, 10);
          ctx.fillStyle = '#7a5040';
          ctx.fillRect(x, y + 6, TUBE_TILE, 2);
          ctx.fillStyle = '#3f281f';
          ctx.fillRect(x + Math.floor(h * 10), y + 11, 4, 1);
        }
        continue;
      }
      const lit = cell === 'L';
      ctx.fillStyle = lit ? '#8a5a3e' : '#4a3128';
      ctx.fillRect(x, y, TUBE_TILE, TUBE_TILE);
      ctx.fillStyle = lit ? '#a46d4b' : '#5c3e32';
      ctx.fillRect(x + Math.floor(h * 12), y + Math.floor(((h * 7) % 1) * 12), 2, 2);
      ctx.fillRect(x + Math.floor(((h * 13) % 1) * 12), y + Math.floor(((h * 29) % 1) * 12), 1, 1);
      if (getTubeCell(layout, tx, ty - 1) === '#') {
        // Shadow under the overhanging wall
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(x, y, TUBE_TILE, 3);
      }
    }
  }

  // Ladder up to the surface at the entrance, with daylight falling down the shaft
  const ex = layout.entrance.tx * TUBE_TILE;
  const ey = layout.entrance.ty * TUBE_TILE;
  ctx.fillStyle = 'rgba(253, 230, 190, 0.18)';
  ctx.fillRect(ex - 2, ey - 6, TUBE_TILE + 4, TUBE_TILE + 6);
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(ex + 4, ey - 10, 1, 22);
  ctx.fillRect(ex + 11, ey - 10, 1, 22);
  for (let r = 0; r < 6; r++) ctx.fillRect(ex + 4, ey - 8 + r * 4, 8, 1);

  // Ice deposits (chipped stubs once sampled)
  layout.ice.forEach((t, i) => {
    const x = t.tx * TUBE_TILE;
    const y = t.ty * TUBE_TILE;
    ctx.fillStyle = '#4a3128';
    ctx.fillRect(x, y, TUBE_TILE, TUBE_TILE);
    if (looted.has(tubeIceId(tube, i))) {
      ctx.fillStyle = '#5b7a8c';
      ctx.fillRect(x + 5, y + 10, 6, 3);
      return;
    }
    drawEllipseShadow(ctx, x + 8, y + 13, 7, 2.5, 0.3);
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 13);
    ctx.lineTo(x + 5, y + 4);
    ctx.lineTo(x + 8, y + 11);
    ctx.lineTo(x + 10, y + 2);
    ctx.lineTo(x + 13, y + 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(x + 5, y + 6, 1, 4);
    ctx.fillRect(x + 10, y + 4, 1, 5);
  });

  // The rare find
  {
    const x = layout.rare.tx * TUBE_TILE;
    const y = layout.rare.ty * TUBE_TILE;
    ctx.fillStyle = '#4a3128';
    ctx.fillRect(x, y, TUBE_TILE, TUBE_TILE);
    if (!looted.has(tubeRareId(tube))) {
      drawEllipseShadow(ctx, x + 8, y + 13, 7, 2.5, 0.3);
      if (tube.rareIndex === 0) {
        // Lavacicle: dark drips hanging from a ledge
        ctx.fillStyle = '#44403c';
        ctx.fillRect(x + 2, y + 2, 12, 3);
        for (const [dx, len] of [[3, 8], [6, 11], [9, 7], [12, 9]] as const) ctx.fillRect(x + dx, y + 4, 1, len);
        ctx.fillStyle = '#a8a29e';
        ctx.fillRect(x + 6, y + 4, 1, 2);
      } else if (tube.rareIndex === 1) {
        // Gypsum: pale bladed crystals
        ctx.fillStyle = '#f5f5f4';
        ctx.fillRect(x + 4, y + 5, 2, 8);
        ctx.fillRect(x + 7, y + 3, 2, 10);
        ctx.fillRect(x + 10, y + 6, 2, 7);
        ctx.fillStyle = '#d6d3d1';
        ctx.fillRect(x + 8, y + 3, 1, 10);
      } else {
        // Opal vein: a rock with a shimmering seam
        ctx.fillStyle = '#57534e';
        ctx.fillRect(x + 3, y + 6, 10, 7);
        const shimmer = Math.floor(time / 300) % 3;
        ctx.fillStyle = ['#a5f3fc', '#f0abfc', '#bef264'][shimmer];
        ctx.fillRect(x + 4, y + 9, 8, 1);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(x + 7, y + 8, 2, 1);
      }
    } else {
      ctx.fillStyle = '#3f2c26';
      ctx.fillRect(x + 4, y + 10, 8, 3);
    }
  }

  // Astronaut
  {
    const frameIdx = rt.isMoving ? Math.floor(rt.walkFrame) % 4 : 0;
    const key = rt.isMoving ? `player_walk_${rt.facing}_${frameIdx}` : `player_idle_${rt.facing}`;
    const px = Math.round(rt.x);
    const py = Math.round(rt.y);
    drawEllipseShadow(ctx, px, py, 8, 3.5, 0.35);
    atlas.drawSprite(ctx, key, px - 10, py - 27, 20, 28);
  }
  ctx.restore();

  // Darkness: headlamp, suit glow, skylights and the ladder shaft are the only light
  if (!p.lightCanvasRef.current) p.lightCanvasRef.current = document.createElement('canvas');
  const lc = p.lightCanvasRef.current;
  if (lc.width !== canvas.width || lc.height !== canvas.height) {
    lc.width = canvas.width;
    lc.height = canvas.height;
  }
  const l = lc.getContext('2d');
  if (l) {
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, lc.width, lc.height);
    l.fillStyle = 'rgba(3, 2, 6, 0.84)';
    l.fillRect(0, 0, lc.width, lc.height);
    l.globalCompositeOperation = 'destination-out';

    const cut = (sx: number, sy: number, r: number, inner = 0.9) => {
      const g = l.createRadialGradient(sx, sy, Math.max(1, r * 0.08), sx, sy, r);
      g.addColorStop(0, `rgba(0, 0, 0, ${inner})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      l.fillStyle = g;
      l.beginPath();
      l.arc(sx, sy, r, 0, Math.PI * 2);
      l.fill();
    };

    const profile = getHeadlampProfile(p.headlampLevel);
    const hx = toScreenX(rt.x);
    const hy = toScreenY(rt.y - 14);
    const coneR = profile.coneRadiusPx * (scale / 3) * 1.25;
    const ang = headlampAngle(rt.facing);
    const cone = l.createRadialGradient(hx, hy, 6, hx, hy, coneR);
    cone.addColorStop(0, 'rgba(0, 0, 0, 0.97)');
    cone.addColorStop(0.7, 'rgba(0, 0, 0, 0.85)');
    cone.addColorStop(1, 'rgba(0, 0, 0, 0)');
    l.fillStyle = cone;
    l.beginPath();
    l.moveTo(hx, hy);
    l.arc(hx, hy, coneR, ang - profile.coneHalfAngle, ang + profile.coneHalfAngle);
    l.closePath();
    l.fill();
    cut(hx, hy + 6 * (scale / 3), 95 * (scale / 3), 0.75);

    for (const s of layout.skylights) {
      cut(toScreenX(s.tx * TUBE_TILE + 8), toScreenY(s.ty * TUBE_TILE + 8), 30 * (scale / 3) * 3 * 0.55, 0.8);
    }
    cut(toScreenX(ex + 8), toScreenY(ey + 4), 34 * (scale / 3) * 1.4, 0.75);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(lc, 0, 0);
  }

  // Ice glints in the beam (drawn over the darkness so they read as reflections)
  const beamReach = getHeadlampProfile(p.headlampLevel).coneRadiusPx * 0.9;
  layout.ice.forEach((t, i) => {
    if (looted.has(tubeIceId(tube, i))) return;
    const wx = t.tx * TUBE_TILE + 8;
    const wy = t.ty * TUBE_TILE + 6;
    if (Math.hypot(wx - rt.x, wy - rt.y) > beamReach / 3 + 24) return;
    const tw = 0.5 + 0.5 * Math.sin(time * 0.006 + i * 1.7);
    ctx.fillStyle = `rgba(224, 242, 254, ${0.35 + tw * 0.5})`;
    const sx = toScreenX(wx);
    const sy = toScreenY(wy);
    const r = (1 + tw) * (scale / 3) * 1.5;
    ctx.fillRect(sx - r, sy - 0.5 * (scale / 3), r * 2, 1 * (scale / 3));
    ctx.fillRect(sx - 0.5 * (scale / 3), sy - r, 1 * (scale / 3), r * 2);
  });

  // NOVA talks over the radio: keep her bubble above the astronaut
  // (below the astronaut instead when it would reach the top HUD, so the O2 gauge stays readable)
  const bubbleEl = p.novaBubbleElementRef.current;
  if (bubbleEl) {
    const nx = toScreenX(rt.x);
    let ny = toScreenY(rt.y - 32);
    const h = bubbleEl.offsetHeight;
    const topHudBottom = canvas.height < 500 ? 100 : 96;
    if (ny - h < topHudBottom) ny = toScreenY(rt.y + 10) + h;
    bubbleEl.style.transform = `translate3d(${Math.round(nx)}px, ${Math.round(ny)}px, 0)`;
  }
}
