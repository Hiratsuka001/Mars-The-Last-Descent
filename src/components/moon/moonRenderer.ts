import type React from 'react';
import { GAME_CONSTANTS } from '../../data/gameFacts';
import type { MoonMapData } from '../../data/moonMap';
import { atlas } from '../../render/atlas';
import { drawEllipseShadow, snapToCamera, snapToScreenPixel } from '../../render/sceneRenderHelpers';
import type {
  DustParticle,
  FlyingGolfBallState,
  Footprint,
  KineticImpactFlash,
  LunarRoverState,
  Micrometeorite,
  MoonNovaState,
  MoonPlayerState,
  SeismicWave,
} from './moonTypes';

const TILE_SIZE = GAME_CONSTANTS.TILE_PX;
const HOP_AIRTIME = GAME_CONSTANTS.MOON.HOP_AIRTIME_S;
export const MOON_CAMERA_ZOOM = 2;

const SEEDED_STARS = Array.from({ length: 240 }, (_, i) => {
  const s1 = Math.sin(i * 997.13 + 42.7) * 10000;
  const r1 = s1 - Math.floor(s1);
  const s2 = Math.cos(i * 613.87 + 19.3) * 10000;
  const r2 = s2 - Math.floor(s2);
  const s3 = Math.sin(i * 331.41 + 81.9) * 10000;
  const r3 = s3 - Math.floor(s3);
  return {
    x: -400 + r1 * (1024 + 800),
    y: -300 + r2 * (640 + 600),
    size: r3 < 0.2 ? 2 : 1,
    alpha: 0.35 + r3 * 0.65,
  };
});

const LADEE_DUST_MOTES = Array.from({ length: 48 }, (_, i) => {
  const s1 = Math.sin(i * 439.17 + 12.3) * 10000;
  const r1 = s1 - Math.floor(s1);
  const s2 = Math.cos(i * 881.29 + 49.7) * 10000;
  const r2 = s2 - Math.floor(s2);
  const s3 = Math.sin(i * 193.41 + 83.1) * 10000;
  const r3 = s3 - Math.floor(s3);
  return {
    x: r1 * 1024,
    baseY: -35 + r2 * 75,
    speed: 1.5 + r3 * 3,
    phase: r2 * Math.PI * 2,
    size: r3 < 0.25 ? 1.5 : 1,
    alpha: 0.25 + r3 * 0.45,
  };
});

export interface MoonRenderParams {
  canvas: HTMLCanvasElement;
  time: number;
  mapData: MoonMapData;
  reduceMotion: boolean;
  cameraRef: React.MutableRefObject<{ x: number; y: number }>;
  cameraShakeRef: React.MutableRefObject<number>;
  micrometeoritesRef: React.MutableRefObject<Micrometeorite[]>;
  footprintsRef: React.MutableRefObject<Footprint[]>;
  dustParticlesRef: React.MutableRefObject<DustParticle[]>;
  impactFlashesRef: React.MutableRefObject<KineticImpactFlash[]>;
  relicIdsRef: React.MutableRefObject<string[]>;
  secretIdsRef: React.MutableRefObject<string[]>;
  flyingGolfBallRef: React.MutableRefObject<FlyingGolfBallState | null>;
  monumentIdsRef: React.MutableRefObject<string[]>;
  lunarRockIdsRef: React.MutableRefObject<string[]>;
  thumperFiredRef: React.MutableRefObject<boolean>;
  seismicWavesRef: React.MutableRefObject<SeismicWave[]>;
  playerRef: React.MutableRefObject<MoonPlayerState>;
  roverRef: React.MutableRefObject<LunarRoverState>;
  isHoppingRef: React.MutableRefObject<boolean>;
  hopTimerRef: React.MutableRefObject<number>;
  flashlightAngleRef: React.MutableRefObject<number>;
  iceScannedIdsRef: React.MutableRefObject<string[]>;
  nearbyRoverRef: React.MutableRefObject<boolean>;
  novaRef: React.MutableRefObject<MoonNovaState>;
  canPetNovaRef: React.MutableRefObject<boolean>;
}

export function renderMoonFrame(params: MoonRenderParams): void {
  const {
    canvas,
    time,
    mapData,
    reduceMotion,
    cameraRef,
    cameraShakeRef,
    micrometeoritesRef,
    footprintsRef,
    dustParticlesRef,
    impactFlashesRef,
    relicIdsRef,
    secretIdsRef,
    flyingGolfBallRef,
    monumentIdsRef,
    lunarRockIdsRef,
    thumperFiredRef,
    seismicWavesRef,
    playerRef,
    roverRef,
    isHoppingRef,
    hopTimerRef,
    flashlightAngleRef,
    iceScannedIdsRef,
    nearbyRoverRef,
    novaRef,
    canPetNovaRef,
  } = params;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  const viewW = canvas.width;
  const viewH = canvas.height;
  const mapWorldW = mapData.width * TILE_SIZE;
  const mapWorldH = mapData.height * TILE_SIZE;

  const viewWorldW = viewW / MOON_CAMERA_ZOOM;
  const viewWorldH = viewH / MOON_CAMERA_ZOOM;

  let camX = cameraRef.current.x;
  let camY = cameraRef.current.y;

  if (mapWorldW >= viewWorldW) {
    camX = Math.max(viewWorldW / 2, Math.min(mapWorldW - viewWorldW / 2, camX));
  } else {
    camX = mapWorldW / 2;
  }

  if (mapWorldH >= viewWorldH) {
    camY = Math.max(viewWorldH / 2 - 80, Math.min(mapWorldH - viewWorldH / 2, camY));
  } else {
    camY = mapWorldH / 2;
  }

  const viewLeft = camX - viewWorldW / 2;
  const viewTop = camY - viewWorldH / 2;

  ctx.save();
  ctx.fillStyle = '#03060d';
  ctx.fillRect(0, 0, viewW, viewH);

  let shakeOffsetX = 0;
  let shakeOffsetY = 0;
  if (cameraShakeRef.current > 0.05 && !reduceMotion) {
    shakeOffsetX = (Math.random() - 0.5) * cameraShakeRef.current;
    shakeOffsetY = (Math.random() - 0.5) * cameraShakeRef.current;
  }
  ctx.scale(MOON_CAMERA_ZOOM, MOON_CAMERA_ZOOM);
  // Snap the view to whole screen pixels (not whole world pixels) and place the
  // player and NOVA against the unrounded view, so their offset from the camera
  // is rounded once and doesn't flicker while the camera follows.
  const rawLeft = viewLeft + shakeOffsetX;
  const rawTop = viewTop + shakeOffsetY;
  const renderLeft = snapToScreenPixel(rawLeft, MOON_CAMERA_ZOOM);
  const renderTop = snapToScreenPixel(rawTop, MOON_CAMERA_ZOOM);
  const snapX = (x: number) => snapToCamera(x, rawLeft, renderLeft, MOON_CAMERA_ZOOM);
  const snapY = (y: number) => snapToCamera(y, rawTop, renderTop, MOON_CAMERA_ZOOM);
  ctx.translate(-renderLeft, -renderTop);

  // Seeded starfield
  for (const star of SEEDED_STARS) {
    ctx.fillStyle = `rgba(226, 232, 240, ${star.alpha})`;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }

  // Celestial Earth in Deep Space Horizon
  const earthX = 512 + (camX - 512) * 0.12;
  const earthY = -42 + (camY - 200) * 0.08;
  const earthRadius = 32;

  ctx.save();
  const glowGrad = ctx.createRadialGradient(earthX, earthY, earthRadius * 0.85, earthX, earthY, earthRadius * 2.3);
  glowGrad.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
  glowGrad.addColorStop(0.35, 'rgba(14, 165, 233, 0.22)');
  glowGrad.addColorStop(0.7, 'rgba(2, 132, 199, 0.08)');
  glowGrad.addColorStop(1, 'rgba(3, 6, 13, 0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(earthX, earthY, earthRadius * 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(earthX, earthY, earthRadius, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();

  const oceanGrad = ctx.createLinearGradient(
    earthX - earthRadius,
    earthY - earthRadius,
    earthX + earthRadius,
    earthY + earthRadius,
  );
  oceanGrad.addColorStop(0, '#0284c7');
  oceanGrad.addColorStop(0.5, '#0369a1');
  oceanGrad.addColorStop(1, '#082f49');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(earthX - earthRadius, earthY - earthRadius, earthRadius * 2, earthRadius * 2);

  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.ellipse(earthX - 7, earthY - 6, 13, 9, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.ellipse(earthX - 5, earthY + 5, 9, 13, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.ellipse(earthX + 10, earthY - 8, 12, 7, 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  ctx.beginPath();
  ctx.ellipse(earthX, earthY - earthRadius + 3.5, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(earthX, earthY + earthRadius - 3.5, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const cloudShift = (time * 0.0006) % 20;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.ellipse(earthX - 10 + cloudShift, earthY - 2, 15, 4, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(earthX + 8 - cloudShift * 0.7, earthY + 8, 11, 3.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(earthX + 5, earthY - 14, 8, 3, 0.25, 0, Math.PI * 2);
  ctx.fill();

  const termGrad = ctx.createLinearGradient(earthX - earthRadius * 0.3, earthY, earthX + earthRadius, earthY);
  termGrad.addColorStop(0, 'rgba(3, 6, 13, 0)');
  termGrad.addColorStop(0.35, 'rgba(3, 6, 13, 0.4)');
  termGrad.addColorStop(0.7, 'rgba(2, 6, 23, 0.85)');
  termGrad.addColorStop(1, 'rgba(2, 6, 23, 0.98)');
  ctx.fillStyle = termGrad;
  ctx.fillRect(earthX - earthRadius, earthY - earthRadius, earthRadius * 2, earthRadius * 2);

  ctx.restore();

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(earthX, earthY, earthRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // LADEE Electrostatic Horizon Glow
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let layer = 0; layer < 3; layer++) {
    const yBase = -14 + layer * 22;
    const grad = ctx.createLinearGradient(0, yBase - 16, 0, yBase + 28);
    grad.addColorStop(0, 'rgba(186, 230, 253, 0)');
    grad.addColorStop(0.5, `rgba(186, 230, 253, ${0.07 + Math.sin(time * 0.0012 + layer * 1.6) * 0.025})`);
    grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(viewLeft - 60, yBase);
    for (let wx = viewLeft - 60; wx <= viewLeft + viewWorldW + 60; wx += 35) {
      const wy = yBase + Math.sin(wx * 0.012 + time * 0.001 + layer) * 5 + Math.cos(wx * 0.022 - time * 0.0007) * 3;
      ctx.lineTo(wx, wy);
    }
    ctx.lineTo(viewLeft + viewWorldW + 60, yBase + 35);
    ctx.lineTo(viewLeft - 60, yBase + 35);
    ctx.closePath();
    ctx.fill();
  }

  for (const mote of LADEE_DUST_MOTES) {
    const mx = ((mote.x + time * 0.001 * mote.speed) % (mapData.width * TILE_SIZE + 200)) - 100;
    const my = mote.baseY + Math.sin(time * 0.002 + mote.phase) * 6;
    ctx.fillStyle = `rgba(224, 242, 254, ${mote.alpha * (0.6 + Math.sin(time * 0.003 + mote.phase) * 0.4)})`;
    ctx.fillRect(Math.round(mx), Math.round(my), mote.size, mote.size);
  }
  ctx.restore();

  // Micrometeorite Streaks
  for (const m of micrometeoritesRef.current) {
    if (!m.active) continue;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(m.x - (m.vx / 600) * m.length, m.y - (m.vy / 600) * m.length);
    ctx.lineTo(m.x, m.y);
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(m.x, m.y, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Visible Moon Tiles
  const startTileCol = Math.max(0, Math.floor(viewLeft / TILE_SIZE));
  const endTileCol = Math.min(mapData.width - 1, Math.ceil((viewLeft + viewWorldW) / TILE_SIZE));
  const startTileRow = Math.max(0, Math.floor(viewTop / TILE_SIZE));
  const endTileRow = Math.min(mapData.height - 1, Math.ceil((viewTop + viewWorldH) / TILE_SIZE));

  for (let ty = startTileRow; ty <= endTileRow; ty++) {
    for (let tx = startTileCol; tx <= endTileCol; tx++) {
      const ch = mapData.tiles[ty]?.[tx];
      const px = tx * TILE_SIZE;
      const py = ty * TILE_SIZE;

      if (ch === '#') {
        atlas.drawSprite(ctx, 'tile_moon_crater_rim', px, py, TILE_SIZE, TILE_SIZE);
        ctx.save();
        const touchesGroundNorth = ty > 0 && (mapData.tiles[ty - 1]?.[tx] === '.' || mapData.tiles[ty - 1]?.[tx] === '~');
        const touchesGroundWest = tx > 0 && (mapData.tiles[ty]?.[tx - 1] === '.' || mapData.tiles[ty]?.[tx - 1] === '~');
        const touchesGroundSouth = ty < mapData.height - 1 && (mapData.tiles[ty + 1]?.[tx] === '.' || mapData.tiles[ty + 1]?.[tx] === '~');
        const touchesGroundEast = tx < mapData.width - 1 && (mapData.tiles[ty]?.[tx + 1] === '.' || mapData.tiles[ty]?.[tx + 1] === '~');

        if (touchesGroundNorth) {
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(px, py, TILE_SIZE, 1.5);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(px, py + 1.5, TILE_SIZE, 1);
        }
        if (touchesGroundWest) {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(px, py, 1.5, TILE_SIZE);
        }
        if (touchesGroundSouth) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px, py + TILE_SIZE - 2, TILE_SIZE, 2);
        }
        if (touchesGroundEast) {
          ctx.fillStyle = '#334155';
          ctx.fillRect(px + TILE_SIZE - 1.5, py, 1.5, TILE_SIZE);
        }
        ctx.restore();
      } else if (ch === '~') {
        atlas.drawSprite(ctx, 'tile_moon_pit', px, py, TILE_SIZE, TILE_SIZE);
        ctx.save();
        ctx.fillStyle = '#010309';
        ctx.beginPath();
        ctx.ellipse(px + 8, py + 8, 6.5, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();

        const pitNorthGround = ty > 0 && mapData.tiles[ty - 1]?.[tx] === '.';
        const pitSouthGround = ty < mapData.height - 1 && mapData.tiles[ty + 1]?.[tx] === '.';
        const pitWestGround = tx > 0 && mapData.tiles[ty]?.[tx - 1] === '.';
        const pitEastGround = tx < mapData.width - 1 && mapData.tiles[ty]?.[tx + 1] === '.';

        if (pitWestGround) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(px, py, 2.5, TILE_SIZE);
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(px + 2.5, py, 1.5, TILE_SIZE);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px, py + TILE_SIZE);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (pitNorthGround) {
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(px, py, TILE_SIZE, 2);
        }
        if (pitSouthGround) {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(px, py + TILE_SIZE - 2, TILE_SIZE, 2);
        }
        if (pitEastGround) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(px + TILE_SIZE - 2, py, 2, TILE_SIZE);
        }
        if (pitNorthGround && pitWestGround) {
          ctx.fillStyle = '#0369a1';
          ctx.fillRect(px, py, 3, 3);
        }
        if (pitNorthGround && pitEastGround) {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(px + TILE_SIZE - 3, py, 3, 3);
        }
        ctx.restore();
      } else {
        const isVariant = (tx * 7 + ty * 13) % 5 === 0;
        atlas.drawSprite(
          ctx,
          isVariant ? 'tile_moon_regolith_variant' : 'tile_moon_regolith',
          px,
          py,
          TILE_SIZE,
          TILE_SIZE,
        );
      }
    }
  }

  ctx.fillStyle = 'rgba(56, 189, 248, 0.022)';
  ctx.fillRect(viewLeft, viewTop, viewWorldW, viewWorldH);

  // Footprints & Pawprints
  for (const fp of footprintsRef.current) {
    if (fp.alpha <= 0.04) continue;
    ctx.save();
    ctx.translate(Math.round(fp.x), Math.round(fp.y));
    ctx.rotate(fp.angle);

    if (fp.type === 'boot') {
      ctx.fillStyle = `rgba(15, 23, 42, ${fp.alpha * 0.65})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.5, 2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(30, 41, 59, ${fp.alpha * 0.85})`;
      ctx.fillRect(-2, -1.2, 0.7, 2.4);
      ctx.fillRect(0, -1.5, 0.7, 3);
      ctx.fillRect(2, -1.2, 0.7, 2.4);

      ctx.fillStyle = `rgba(241, 245, 249, ${fp.alpha * 0.22})`;
      ctx.fillRect(-2.5, -2, 5, 0.6);
    } else {
      ctx.fillStyle = `rgba(15, 23, 42, ${fp.alpha * 0.6})`;
      ctx.beginPath();
      ctx.arc(0, 0, 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(30, 41, 59, ${fp.alpha * 0.75})`;
      ctx.fillRect(-1.4, -2.4, 0.9, 0.9);
      ctx.fillRect(0, -2.8, 0.9, 0.9);
      ctx.fillRect(1.4, -2.4, 0.9, 0.9);
    }
    ctx.restore();
  }

  // Ballistic Vacuum Dust Particles
  for (const p of dustParticlesRef.current) {
    if (p.alpha <= 0.02) continue;
    if (p.z > 0.5) {
      ctx.fillStyle = `rgba(15, 23, 42, ${p.alpha * 0.35})`;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, Math.max(1, p.size * 0.6));
    }
    if (p.shape === 'heart') {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      const hx = Math.round(p.x);
      const hy = Math.round(p.y - p.z);
      ctx.fillRect(hx - 2, hy - 2, 2, 2);
      ctx.fillRect(hx + 1, hy - 2, 2, 2);
      ctx.fillRect(hx - 2, hy, 5, 2);
      ctx.fillRect(hx - 1, hy + 2, 3, 1);
      ctx.fillRect(hx, hy + 3, 1, 1);
      ctx.restore();
    } else {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.fillRect(Math.round(p.x), Math.round(p.y - p.z), p.size, p.size);
      ctx.globalAlpha = 1.0;
    }
  }

  // Kinetic Impact Flashes
  for (const f of impactFlashesRef.current) {
    if (f.alpha <= 0.02) continue;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.strokeStyle = `rgba(255, 255, 255, ${f.alpha * 0.85})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
    ctx.stroke();

    const coreGrad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius * 0.75);
    coreGrad.addColorStop(0, `rgba(255, 255, 255, ${f.alpha})`);
    coreGrad.addColorStop(0.4, `rgba(254, 240, 138, ${f.alpha * 0.7})`);
    coreGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Lunar Lander
  atlas.drawSprite(
    ctx,
    'wreck_phoenix',
    mapData.startTile.x * TILE_SIZE - 8,
    mapData.startTile.y * TILE_SIZE - 12,
    32,
    32,
  );

  // 3 Relic Sites
  for (const relic of mapData.relics) {
    const rx = relic.tileX * TILE_SIZE - 10;
    const ry = relic.tileY * TILE_SIZE - 10;
    const isClaimed = relicIdsRef.current.includes(relic.id);

    if (relic.id === 'moon_lunokhod1') {
      const lx = rx + 18;
      const ly = ry + 20;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.ellipse(lx, ly + 2, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#334155';
      for (let i = 0; i < 4; i++) {
        const wx = lx - 12 + i * 8;
        ctx.fillRect(wx - 2, ly - 7, 4, 3);
        ctx.fillRect(wx - 2, ly + 4, 4, 3);
      }

      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(lx - 12, ly - 5, 24, 10, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(lx, ly - 8, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx - 6, ly - 5);
      ctx.lineTo(lx - 10, ly - 14);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(lx - 11, ly - 15, 2, 2);

      ctx.fillStyle = '#0284c7';
      ctx.fillRect(lx + 10, ly - 3, 2, 2);
      ctx.fillRect(lx + 10, ly + 1, 2, 2);

      ctx.fillStyle = '#10b981';
      ctx.fillRect(lx + 9, ly - 1, 3, 3);

      const laserCycle = (time * 0.003) % 4;
      if (laserCycle < 1.2) {
        const laserAlpha = Math.sin((laserCycle / 1.2) * Math.PI);
        ctx.strokeStyle = `rgba(52, 211, 153, ${laserAlpha * 0.85})`;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(lx + 10, ly);
        ctx.lineTo(lx - 45, ly - 90);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lx + 9, ly - 1, 2, 2);
      }
      ctx.restore();
    } else {
      atlas.drawSprite(ctx, relic.placeholderSprite, rx, ry, 36, 36);
    }

    if (!isClaimed) {
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.5;
      const pulse = (Math.sin(time * 0.006) + 1) * 2;
      ctx.strokeRect(rx - pulse, ry - pulse, 36 + pulse * 2, 36 + pulse * 2);
      ctx.restore();
    }
  }

  // 3 Secret Lunar Discoveries
  for (const secret of mapData.secrets) {
    const sx = secret.tileX * TILE_SIZE + 8;
    const sy = secret.tileY * TILE_SIZE + 8;
    const isFound = secretIdsRef.current.includes(secret.id);

    if (secret.type === 'golf_ball') {
      if (!isFound) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.beginPath();
        ctx.ellipse(sx + 0.5, sy + 1, 2.5, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy - 1, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(sx + 0.6, sy - 0.4, 1.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1;
        const pulse = (Math.sin(time * 0.007) + 1) * 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, 5 + pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const flyingBall = flyingGolfBallRef.current;
      if (flyingBall && flyingBall.active) {
        if (flyingBall.trail.length > 1) {
          ctx.save();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.6)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(flyingBall.trail[0].x, flyingBall.trail[0].y);
          for (let i = 1; i < flyingBall.trail.length; i++) {
            ctx.lineTo(flyingBall.trail[i].x, flyingBall.trail[i].y);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        ctx.fillStyle = 'rgba(15, 23, 42, 0.3)';
        ctx.beginPath();
        ctx.ellipse(flyingBall.x, flyingBall.y, 2, 1, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(flyingBall.x, flyingBall.y - flyingBall.z, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (secret.type === 'apollo_flag') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
      ctx.beginPath();
      ctx.ellipse(sx + 2, sy + 3, 5, 2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(sx - 1, sy - 18, 1.5, 20);
      ctx.fillRect(sx - 1, sy - 18, 14, 1.2);

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(sx - 0.25, sy - 18.5, 1.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(sx, sy - 17, 13, 9);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(sx + 4, sy - 17, 1.2, 9);
      ctx.fillRect(sx + 8, sy - 17, 1.2, 9);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(sx + 12, sy - 17, 1, 9);

      if (!isFound) {
        ctx.save();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        const pulse = (Math.sin(time * 0.005) + 1) * 2;
        ctx.strokeRect(sx - 4 - pulse, sy - 21 - pulse, 19 + pulse * 2, 24 + pulse * 2);
        ctx.restore();
      }
    } else if (secret.type === 'orange_glass') {
      ctx.save();
      const oGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 14);
      oGrad.addColorStop(0, '#ea580c');
      oGrad.addColorStop(0.4, '#f59e0b');
      oGrad.addColorStop(0.8, '#78350f');
      oGrad.addColorStop(1, 'rgba(30, 41, 59, 0)');
      ctx.fillStyle = oGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx - 4, sy - 3, 1.5, 1.5);
      ctx.fillRect(sx + 3, sy - 4, 1.5, 1.5);
      ctx.fillRect(sx + 1, sy + 3, 1.5, 1.5);
      ctx.fillRect(sx - 5, sy + 2, 1.2, 1.2);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(sx + 5, sy + 1, 1.5, 1.5);

      if (!isFound) {
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.2;
        const pulse = (Math.sin(time * 0.008) + 1) * 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 12 + pulse, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#451a03';
        ctx.fillRect(sx - 3, sy - 1, 6, 2);
      }
      ctx.restore();
    }
  }

  // Historical Lunar Monuments
  for (const monument of mapData.monuments) {
    const mx = monument.tileX * TILE_SIZE + 8;
    const my = monument.tileY * TILE_SIZE + 8;
    const isVisited = monumentIdsRef.current.includes(monument.id);

    if (monument.type === 'fallen_astronaut') {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.6)';
      ctx.beginPath();
      ctx.ellipse(mx, my + 2, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#64748b';
      ctx.fillRect(mx + 3, my - 8, 1.2, 8);
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(mx + 1, my - 14, 6, 6);
      ctx.fillRect(mx + 1, my - 14, 6, 6);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(mx + 2, my - 13, 4, 0.7);
      ctx.fillRect(mx + 2, my - 11.5, 4, 0.7);
      ctx.fillRect(mx + 2, my - 10, 4, 0.7);

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(mx - 6, my - 1, 7, 2);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(mx - 6, my, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(mx - 2, my - 1.5, 1, 3);
      ctx.fillRect(mx - 5, my - 1.5, 1, 3);

      const starlightPulse = 0.5 + 0.5 * Math.sin(time * 0.003);
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.4 + starlightPulse * 0.5})`;
      ctx.lineWidth = 1;
      const glintX = mx + 4;
      const glintY = my - 16;
      ctx.beginPath();
      ctx.moveTo(glintX - 3, glintY);
      ctx.lineTo(glintX + 3, glintY);
      ctx.moveTo(glintX, glintY - 3);
      ctx.lineTo(glintX, glintY + 3);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(glintX - 0.5, glintY - 0.5, 1, 1);

      if (!isVisited) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
        ctx.lineWidth = 1.2;
        const pulse = (Math.sin(time * 0.005) + 1) * 2;
        ctx.beginPath();
        ctx.arc(mx, my, 10 + pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (monument.type === 'surveyor3') {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.ellipse(mx, my + 3, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(mx - 10, my + 3, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(mx + 10, my + 3, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(mx, my + 6, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mx, my - 2);
      ctx.lineTo(mx - 10, my + 3);
      ctx.moveTo(mx, my - 2);
      ctx.lineTo(mx + 10, my + 3);
      ctx.moveTo(mx, my - 2);
      ctx.lineTo(mx, my + 6);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(mx, my - 6);
      ctx.lineTo(mx + 6, my);
      ctx.lineTo(mx - 6, my);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(mx, my - 6);
      ctx.lineTo(mx, my - 16);
      ctx.stroke();

      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 0.8;
      ctx.fillRect(mx - 4, my - 20, 8, 4);
      ctx.strokeRect(mx - 4, my - 20, 8, 4);

      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(mx + 2, my - 21, 3, 1.2, 0.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(mx - 5, my - 5, 3, 5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(mx - 5, my - 5, 1, 2);

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(mx + 3, my - 1);
      ctx.lineTo(mx + 7, my + 1);
      ctx.lineTo(mx + 9, my + 4);
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.fillRect(mx + 8, my + 4, 3, 2);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(mx + 8, my + 5, 4, 1.5);

      if (!isVisited) {
        const pingPhase = (time * 0.002) % 1;
        const pingR = 8 + pingPhase * 16;
        ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - pingPhase) * 0.7})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(mx, my - 2, pingR, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(52, 211, 153, ${Math.sin(time * 0.004) > 0 ? 1 : 0.2})`;
        ctx.fillRect(mx, my - 4, 1.5, 1.5);
      }
      ctx.restore();
    }
  }

  // Lunar Mineral Return Specimens
  for (const rock of mapData.rocks) {
    const rx = rock.tileX * TILE_SIZE + 8;
    const ry = rock.tileY * TILE_SIZE + 8;
    const isCollected = lunarRockIdsRef.current.includes(rock.id);

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.ellipse(rx, ry + 2.5, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    if (rock.id === 'rock_breccia') {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(rx - 5, ry + 2);
      ctx.lineTo(rx - 6, ry - 2);
      ctx.lineTo(rx - 2, ry - 6);
      ctx.lineTo(rx + 3, ry - 5);
      ctx.lineTo(rx + 6, ry - 1);
      ctx.lineTo(rx + 4, ry + 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(rx - 3, ry - 4, 2.5, 1.8);
      ctx.fillRect(rx + 1, ry - 3, 2, 2.2);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(rx - 1, ry + 0.5, 1.8, 1.5);
    } else if (rock.id === 'rock_basalt') {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(rx - 6, ry + 2);
      ctx.lineTo(rx - 4, ry - 4);
      ctx.lineTo(rx + 1, ry - 6);
      ctx.lineTo(rx + 6, ry - 3);
      ctx.lineTo(rx + 5, ry + 2.5);
      ctx.lineTo(rx - 1, ry + 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(rx - 2, ry - 2, 1, 0, Math.PI * 2);
      ctx.arc(rx + 2, ry - 1, 1.2, 0, Math.PI * 2);
      ctx.arc(rx, ry + 1, 0.8, 0, Math.PI * 2);
      ctx.fill();

      const fleckShine = 0.6 + 0.4 * Math.sin(time * 0.006 + rx);
      ctx.fillStyle = `rgba(251, 191, 36, ${fleckShine})`;
      ctx.fillRect(rx - 3.5, ry - 3, 1.2, 1.2);
      ctx.fillRect(rx + 3, ry - 4, 1, 1);
      ctx.fillRect(rx + 1.5, ry + 1, 1.2, 1);
    } else {
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(rx - 5, ry + 2);
      ctx.lineTo(rx - 4, ry - 3);
      ctx.lineTo(rx, ry - 7);
      ctx.lineTo(rx + 5, ry - 4);
      ctx.lineTo(rx + 4, ry + 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(rx, ry - 7);
      ctx.lineTo(rx, ry + 1);
      ctx.lineTo(rx - 5, ry + 2);
      ctx.moveTo(rx, ry + 1);
      ctx.lineTo(rx + 4, ry + 2.5);
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(rx - 3, ry - 2);
      ctx.lineTo(rx, ry - 6);
      ctx.lineTo(rx, ry);
      ctx.closePath();
      ctx.fill();
    }

    if (isCollected) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(rx + 4, ry - 8, 3, 2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(rx + 4.5, ry - 7.5, 2, 1);
    } else {
      const pulse = (Math.sin(time * 0.005 + rx) + 1) * 2;
      ctx.strokeStyle =
        rock.id === 'rock_genesis'
          ? `rgba(56, 189, 248, ${0.5 + pulse * 0.1})`
          : rock.id === 'rock_basalt'
            ? `rgba(245, 158, 11, ${0.5 + pulse * 0.1})`
            : `rgba(203, 213, 225, ${0.5 + pulse * 0.1})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(rx, ry - 1, 9 + pulse, 0, Math.PI * 2);
      ctx.stroke();

      const glintX = rx + (rock.id === 'rock_genesis' ? 0 : 2);
      const glintY = ry - 6;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(glintX - 2.5, glintY);
      ctx.lineTo(glintX + 2.5, glintY);
      ctx.moveTo(glintX, glintY - 2.5);
      ctx.lineTo(glintX, glintY + 2.5);
      ctx.stroke();
    }

    ctx.restore();
  }

  // ALSEP Active Seismic Thumper Station
  {
    const thumper = mapData.seismicThumper;
    const tx = thumper.tileX * TILE_SIZE + 8;
    const ty = thumper.tileY * TILE_SIZE + 8;
    const hasDetonated = thumperFiredRef.current;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 3, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 1;
    ctx.strokeStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(tx - 2, ty + 1);
    ctx.quadraticCurveTo(tx - 8, ty + 4, tx - 14, ty - 6);
    ctx.stroke();

    ctx.strokeStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(tx + 2, ty + 1);
    ctx.quadraticCurveTo(tx + 10, ty + 3, tx + 16, ty - 4);
    ctx.stroke();

    ctx.strokeStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(tx, ty + 3);
    ctx.quadraticCurveTo(tx - 2, ty + 10, tx + 2, ty + 16);
    ctx.stroke();

    const geophones = [
      { gx: tx - 14, gy: ty - 6 },
      { gx: tx + 16, gy: ty - 4 },
      { gx: tx + 2, gy: ty + 16 },
    ];
    for (const gp of geophones) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
      ctx.beginPath();
      ctx.ellipse(gp.gx, gp.gy + 1.5, 3, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#64748b';
      ctx.fillRect(gp.gx - 0.5, gp.gy - 3, 1, 4);

      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 0.6;
      ctx.fillRect(gp.gx - 2, gp.gy - 6, 4, 3);
      ctx.strokeRect(gp.gx - 2, gp.gy - 6, 4, 3);

      ctx.fillStyle = hasDetonated
        ? Math.sin(time * 0.005 + gp.gx) > 0
          ? '#22c55e'
          : '#15803d'
        : '#38bdf8';
      ctx.fillRect(gp.gx - 0.8, gp.gy - 5, 1.6, 1.2);
    }

    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(tx, ty + 1, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.8;
    ctx.fillRect(tx - 3, ty - 9, 6, 9);
    ctx.strokeRect(tx - 3, ty - 9, 6, 9);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(tx - 4, ty - 12, 8, 3);
    ctx.strokeStyle = '#94a3b8';
    ctx.strokeRect(tx - 4, ty - 12, 8, 3);

    ctx.fillStyle = hasDetonated ? '#22c55e' : Math.sin(time * 0.008) > 0 ? '#ef4444' : '#7f1d1d';
    ctx.beginPath();
    ctx.arc(tx, ty - 5, 1.2, 0, Math.PI * 2);
    ctx.fill();

    if (!hasDetonated) {
      const pulse = (Math.sin(time * 0.006) + 1) * 2;
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.6 + pulse * 0.1})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(tx, ty, 11 + pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Seismic Acoustic Wavefront Rings
  if (seismicWavesRef.current.length > 0) {
    ctx.save();
    for (const wave of seismicWavesRef.current) {
      ctx.strokeStyle = `rgba(251, 191, 36, ${wave.alpha * 0.85})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(56, 189, 248, ${wave.alpha * 0.5})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, Math.max(1, wave.radius * 0.8), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // PSR Cryogenic Darkness Pass
  for (const area of mapData.psrAreas) {
    const ax = area.minX * TILE_SIZE;
    const ay = area.minY * TILE_SIZE;
    const aw = (area.maxX - area.minX + 1) * TILE_SIZE;
    const ah = (area.maxY - area.minY + 1) * TILE_SIZE;

    if (ax + aw < viewLeft || ax > viewLeft + viewWorldW || ay + ah < viewTop || ay > viewTop + viewWorldH) {
      continue;
    }

    ctx.save();
    const psrGrad = ctx.createLinearGradient(ax, ay, ax, ay + ah);
    psrGrad.addColorStop(0, 'rgba(3, 7, 18, 0.20)');
    psrGrad.addColorStop(0.25, 'rgba(2, 6, 23, 0.72)');
    psrGrad.addColorStop(0.7, 'rgba(1, 3, 9, 0.88)');
    psrGrad.addColorStop(1, 'rgba(2, 6, 23, 0.65)');
    ctx.fillStyle = psrGrad;
    ctx.fillRect(ax, ay, aw, ah);
    ctx.restore();
  }

  // Water-Ice Crystal Deposits
  const player = playerRef.current;
  const rover = roverRef.current;
  const isDriving = rover.isDriving;

  let hopLift = 0;
  if (isHoppingRef.current) {
    const hopProgress = Math.max(0, Math.min(1, 1 - hopTimerRef.current / HOP_AIRTIME));
    hopLift = Math.sin(hopProgress * Math.PI) * 20;
  }
  const headX = isDriving ? rover.x + Math.cos(rover.angle) * 3 : snapX(player.x);
  const headY = isDriving ? rover.y + Math.sin(rover.angle) * 3 - 4 : snapY(player.y) - 18 - hopLift;
  const currentFlashlightAngle = isDriving ? rover.angle : flashlightAngleRef.current;
  const beamAngle = Math.PI * 0.35;
  const beamRange = 135;

  for (const ice of mapData.iceDeposits) {
    const ix = ice.tileX * TILE_SIZE + 8;
    const iy = ice.tileY * TILE_SIZE + 8;
    const isScanned = iceScannedIdsRef.current.includes(ice.id);

    const dToIce = Math.hypot(ix - headX, iy - headY);
    const aToIce = Math.atan2(iy - headY, ix - headX);
    let aDiff = aToIce - currentFlashlightAngle;
    while (aDiff < -Math.PI) aDiff += Math.PI * 2;
    while (aDiff > Math.PI) aDiff -= Math.PI * 2;
    const isIlluminated = (dToIce <= beamRange && Math.abs(aDiff) <= beamAngle / 2) || dToIce <= 28;

    ctx.save();
    ctx.fillStyle = isScanned ? 'rgba(56, 189, 248, 0.45)' : 'rgba(147, 197, 253, 0.65)';
    ctx.fillRect(ix - 3, iy - 2, 2.5, 2.5);
    ctx.fillRect(ix + 1, iy - 3, 2, 2);
    ctx.fillRect(ix - 1, iy + 1, 2.5, 2);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.arc(ix, iy, 4, 0, Math.PI * 2);
    ctx.fill();

    if (isIlluminated) {
      const twinkle = 0.75 + 0.25 * Math.sin(time * 0.008 + ice.tileX * 5);
      const starSize = (isScanned ? 3.5 : 5.5) * twinkle;

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ix - starSize, iy);
      ctx.lineTo(ix + starSize, iy);
      ctx.moveTo(ix, iy - starSize);
      ctx.lineTo(ix, iy + starSize);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(ix - starSize * 0.5, iy - starSize * 0.5);
      ctx.lineTo(ix + starSize * 0.5, iy + starSize * 0.5);
      ctx.moveTo(ix - starSize * 0.5, iy + starSize * 0.5);
      ctx.lineTo(ix + starSize * 0.5, iy - starSize * 0.5);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix - 1, iy - 1, 2, 2);
    }
    ctx.restore();
  }

  // Helmet Floodlight Beam
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const ambGrad = ctx.createRadialGradient(headX, headY, 2, headX, headY, 30);
  ambGrad.addColorStop(0, 'rgba(240, 249, 255, 0.32)');
  ambGrad.addColorStop(0.5, 'rgba(186, 230, 253, 0.12)');
  ambGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = ambGrad;
  ctx.beginPath();
  ctx.arc(headX, headY, 30, 0, Math.PI * 2);
  ctx.fill();

  const coneGrad = ctx.createRadialGradient(headX, headY, 4, headX, headY, beamRange);
  coneGrad.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
  coneGrad.addColorStop(0.2, 'rgba(224, 242, 254, 0.42)');
  coneGrad.addColorStop(0.6, 'rgba(56, 189, 248, 0.16)');
  coneGrad.addColorStop(0.9, 'rgba(14, 165, 233, 0.05)');
  coneGrad.addColorStop(1, 'rgba(3, 6, 13, 0)');

  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.arc(headX, headY, beamRange, currentFlashlightAngle - beamAngle / 2, currentFlashlightAngle + beamAngle / 2);
  ctx.closePath();
  ctx.fill();

  const coreAngle = beamAngle * 0.45;
  const coreGrad = ctx.createRadialGradient(headX, headY, 2, headX, headY, beamRange * 0.7);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
  coreGrad.addColorStop(0.35, 'rgba(224, 242, 254, 0.35)');
  coreGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.08)');
  coreGrad.addColorStop(1, 'rgba(2, 132, 199, 0)');

  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.arc(headX, headY, beamRange * 0.7, currentFlashlightAngle - coreAngle / 2, currentFlashlightAngle + coreAngle / 2);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 5; i++) {
    const moteDist = 20 + ((time * 0.02 + i * 26) % (beamRange - 25));
    const moteSpread = Math.sin(time * 0.001 + i * 1.7) * 0.5 * (beamAngle * 0.35);
    const moteAngle = currentFlashlightAngle + moteSpread;
    const mx = headX + Math.cos(moteAngle) * moteDist;
    const my = headY + Math.sin(moteAngle) * moteDist;
    const moteAlpha = Math.sin((moteDist / beamRange) * Math.PI) * 0.55;
    ctx.fillStyle = `rgba(224, 242, 254, ${moteAlpha})`;
    ctx.fillRect(Math.round(mx), Math.round(my), 1, 1);
  }
  ctx.restore();

  // Apollo LRV
  ctx.save();
  const bounceY = isDriving ? rover.bounceOffset : 0;
  ctx.translate(Math.round(rover.x), Math.round(rover.y - bounceY));
  ctx.rotate(rover.angle);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const wheelPositions = [
    { x: 10, y: -9, isFront: true },
    { x: 10, y: 9, isFront: true },
    { x: -10, y: -9, isFront: false },
    { x: -10, y: 9, isFront: false },
  ];

  for (const w of wheelPositions) {
    ctx.save();
    ctx.translate(w.x, w.y);
    if (w.isFront && isDriving) {
      ctx.rotate(rover.steerAngle);
    }
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(-4.5, -2, 9, 4, 1.5);
    ctx.fill();

    ctx.fillStyle = '#64748b';
    ctx.fillRect(-3, -1.5, 6, 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-1, -1, 2, 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-3.5, -2, 1, 4);
    ctx.fillRect(0, -2, 1, 4);
    ctx.fillRect(3.5, -2, 1, 4);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-5, w.y < 0 ? -3 : 2, 10, 1.2);
    ctx.restore();
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-11, -7, 22, 14, 2.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(4, -5, 6, 10);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(5, -4, 4, 8);

  ctx.fillStyle = '#64748b';
  ctx.fillRect(10, -5, 2, 10);
  ctx.fillStyle = '#475569';
  ctx.fillRect(11, -2, 2.5, 4);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(13, -1, 1, 2);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(6, 4);
  ctx.lineTo(8, 9);
  ctx.stroke();
  ctx.fillStyle = 'rgba(203, 213, 225, 0.75)';
  ctx.beginPath();
  ctx.ellipse(8, 10, 3.5, 2, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.fillRect(-13, -5, 2.5, 10);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-12.5, -4, 1.5, 3);
  ctx.fillRect(-12.5, 1, 1.5, 3);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-4, -6, 7, 5);
  ctx.fillRect(-4, 1, 7, 5);

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, -0.6, 2.5, 1.2);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(2, -1.2, 1, 2.4);

  if (isDriving) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-3, -6, 5.5, 4.5, 1);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-5, -5.5, 2, 3.5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -3.8, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(1, -3.8, 1.8, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(1.5, -2.5, 1.5, 1);

    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.roundRect(-2.5, 1.5, 4.5, 3.5, 1);
    ctx.fill();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 3.2, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-1, 1.2);
    ctx.lineTo(0, 0.4);
    ctx.lineTo(1, 1.2);
    ctx.fill();
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-1.5, 2.8, 3, 0.8);
  } else {
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-3, -5.5);
    ctx.lineTo(2, -1.5);
    ctx.moveTo(-3, 1.5);
    ctx.lineTo(2, 5.5);
    ctx.stroke();
  }

  if (!isDriving && nearbyRoverRef.current) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    const pulse = (Math.sin(time * 0.007) + 1) * 2;
    ctx.strokeRect(-13 - pulse, -9 - pulse, 26 + pulse * 2, 18 + pulse * 2);
    ctx.restore();
  }
  ctx.restore();

  // Nova Companion & Astronaut Player (on foot)
  if (!isDriving) {
    const nova = novaRef.current;
    const novaFrame = nova.isMoving ? Math.floor(nova.walkFrame) % 4 : 0;
    const novaSprite = nova.isMoving ? `nova_walk_${nova.facing}_${novaFrame}` : `nova_idle_${nova.facing}`;
    const novaLift = nova.isHopping ? nova.hopLift : nova.floatOffset || 0;
    const novaShadowScale = Math.max(0.4, 1 - Math.abs(novaLift) / 18);

    const nx = snapX(nova.x);
    const ny = snapY(nova.y);
    drawEllipseShadow(ctx, nx, ny, 7 * novaShadowScale, 3 * novaShadowScale, 0.35);

    if (nova.isPetting) {
      ctx.save();
      ctx.translate(nx, ny - Math.round(12 + (nova.floatOffset || 0)));
      const rollAngle = Math.sin((2.2 - nova.petTimer) * 4.5) * 0.38;
      ctx.rotate(rollAngle);
      atlas.drawSprite(ctx, `nova_idle_${nova.facing}`, -13, -12, 26, 26);
      ctx.fillStyle = 'rgba(251, 113, 133, 0.65)';
      ctx.fillRect(-2, -8, 4, 2);
      ctx.restore();
    } else {
      const liftY = Math.round(novaLift);
      atlas.drawSprite(ctx, novaSprite, nx - 13, ny - 24 - liftY, 26, 26);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.fillRect(nx - 2, ny - 20 - liftY, 4, 2);

      if (canPetNovaRef.current) {
        const heartFloat = Math.sin(time * 0.006) * 2;
        const bubbleX = nx;
        const bubbleY = ny + Math.round(-28 - novaLift + heartFloat);
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.beginPath();
        ctx.roundRect(bubbleX - 7, bubbleY - 6, 14, 12, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.font = '8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fb7185';
        ctx.fillText('♥', bubbleX, bubbleY);
        ctx.restore();
      }
    }

    const pFrame = player.isMoving ? Math.floor(player.walkFrame) % 4 : 0;
    const pSprite = player.isMoving ? `player_walk_${player.facing}_${pFrame}` : `player_idle_${player.facing}`;
    const shadowScale = isHoppingRef.current ? Math.max(0.4, 1 - hopLift / 30) : 1;
    const px = snapX(player.x);
    const py = snapY(player.y);
    drawEllipseShadow(ctx, px, py, 8 * shadowScale, 3.5 * shadowScale, 0.4);
    atlas.drawSprite(ctx, pSprite, px - 10, py - 27 - Math.round(hopLift), 20, 28);

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(headX, Math.round(headY * MOON_CAMERA_ZOOM) / MOON_CAMERA_ZOOM, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}
