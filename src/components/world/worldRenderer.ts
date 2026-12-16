import type React from 'react';
import { SHIP_PARTS } from '../../data/equipment';
import { GAME_CONSTANTS } from '../../data/gameFacts';
import { atlas } from '../../render/atlas';
import { drawLandmark } from '../../render/landmarkRender';
import { drawMysteryBeaconScene, drawStorySpot } from '../../render/storySpotRender';
import { SIGNAL_LOCK_WRECKS_REQUIRED } from '../../data/mysterySignal';
import {
  FogOfWarSystem,
  MINIMAP_VIEW_RADIUS,
  MinimapRenderer,
  REVEAL_RADIUS_TILES,
} from '../../render/minimap';
import { drawEllipseShadow, drawLabelBox, snapToCamera } from '../../render/sceneRenderHelpers';
import { drawMarsRover } from '../../render/roverRender';
import { MINOR_FIND_DEFS } from '../../data/minorFinds';
import { getHeadlampProfile, getUpgradeLevel } from '../../data/upgrades';
import type { DroneMinimapContext, RoverMinimapContext } from '../../render/minimap';
import type { ScoutDroneState } from './drone';
import type { FieldSitesRuntime } from './fieldSites';
import type { MeteorShowerState } from './meteorShower';
import type { Outpost } from './outposts';
import type { WeatherRepairState, WeatherStation } from './weatherStations';
import type { Cairn, Vista } from './landmarks';
import type { TrialRuntime, TrialTrack } from './timeTrials';
import type { LavaTube } from './lavaTubes';
import { getBlueHourStrength, getTransitDimming, type SolPlan } from './skyEvents';
import { dustDevilAlpha, type DustDevilState } from './dustDevils';
import type { MarsRoverState } from './rover';
import { isReduceMotionEnabled, type PlayerUpgrades } from '../../systems/saveManager';
import {
  CHUNK_PIXEL_SIZE,
  type MinorFindItem,
  type O2CacheItem,
  type SurveySiteItem,
  type WorldChunkManager,
  type WorldProp,
} from '../../world/chunk';
import type { PlacedEquipment, PlacedLandmark, PlacedMysterySite, PlacedSample, PlacedStorySpot } from '../../world/placement';
import {
  isIlluminatedByBeam,
  type ActiveSupplyDrop,
  type CompassPointerSnapshot,
  type FootprintDecal,
  type RenderEntity,
  type WorldDebugInfo,
  type WorldNovaState,
  type WorldParticle,
  type WorldPlayerState,
  type WorldShipPosition,
} from './worldTypes';
import type { WorldUpdateResult } from './worldUpdate';

export interface WorldRenderParams {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  time: number;
  cameraScale: number;
  seed: number | string;
  currentFps: number;
  showDebug: boolean;
  update: WorldUpdateResult;
  player: WorldPlayerState;
  nova: WorldNovaState;
  ship: WorldShipPosition;
  world: WorldChunkManager;
  equipmentList: PlacedEquipment[];
  footprintsRef: React.MutableRefObject<FootprintDecal[]>;
  particlesRef: React.MutableRefObject<WorldParticle[]>;
  samplesListRef: React.MutableRefObject<PlacedSample[]>;
  collectedSamplesRef: React.MutableRefObject<string[]>;
  nearbySampleRef: React.MutableRefObject<PlacedSample | null>;
  collectedMinorFindIdsRef: React.MutableRefObject<Set<string>>;
  nearbyMinorFindRef: React.MutableRefObject<MinorFindItem | null>;
  fieldSitesRef: React.MutableRefObject<FieldSitesRuntime>;
  meteorRef: React.MutableRefObject<MeteorShowerState>;
  outpostsRef: React.MutableRefObject<Outpost[]>;
  weatherStationsRef: React.MutableRefObject<WeatherStation[]>;
  repairedWeatherStationIdsRef: React.MutableRefObject<Set<string>>;
  weatherRepairRef: React.MutableRefObject<WeatherRepairState | null>;
  cairnsRef: React.MutableRefObject<Cairn[]>;
  vistasRef: React.MutableRefObject<Vista[]>;
  photographedVistaIdsRef: React.MutableRefObject<Set<string>>;
  trialTracksRef: React.MutableRefObject<TrialTrack[]>;
  trialRuntimeRef: React.MutableRefObject<TrialRuntime>;
  lavaTubesRef: React.MutableRefObject<LavaTube[]>;
  solPlanRef: React.MutableRefObject<SolPlan>;
  dustDevilsRef: React.MutableRefObject<DustDevilState>;
  landmarksListRef: React.MutableRefObject<PlacedLandmark[]>;
  discoveredLandmarksRef: React.MutableRefObject<string[]>;
  storySpotsListRef: React.MutableRefObject<PlacedStorySpot[]>;
  discoveredStorySpotIdsRef: React.MutableRefObject<string[]>;
  completedRef: React.MutableRefObject<string[]>;
  collectedPartIdsRef: React.MutableRefObject<string[]>;
  isShipRepairedRef: React.MutableRefObject<boolean>;
  activeSupplyDropRef: React.MutableRefObject<ActiveSupplyDrop | null>;
  isNearSupplyDropRef: React.MutableRefObject<boolean>;
  mysterySiteRef: React.MutableRefObject<PlacedMysterySite | null>;
  mysterySiteDiscoveredRef: React.MutableRefObject<boolean>;
  isNearMysterySiteRef: React.MutableRefObject<boolean>;
  stormIntensityRef: React.MutableRefObject<number>;
  isShelteredRef: React.MutableRefObject<boolean>;
  debugSpritesRef: React.MutableRefObject<{ playerSprite: string; novaSprite: string }>;
  solTimeRef: React.MutableRefObject<number>;
  lightCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  sonarWaveRef: React.MutableRefObject<{
    active: boolean;
    x: number;
    y: number;
    radius: number;
    maxRadius: number;
  } | null>;
  compassTimerRef: React.MutableRefObject<number>;
  lastCompassPointersRef: React.MutableRefObject<CompassPointerSnapshot[]>;
  upgradesRef: React.MutableRefObject<PlayerUpgrades>;
  droneRef: React.MutableRefObject<ScoutDroneState>;
  roverRef: React.MutableRefObject<MarsRoverState>;
  fogRef: React.MutableRefObject<FogOfWarSystem>;
  sampleGlintTimerRef: React.MutableRefObject<number>;
  minimapCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  overlayCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  isMapOpenRef: React.MutableRefObject<boolean>;
  minimapRendererRef: React.MutableRefObject<MinimapRenderer>;
  novaBubbleElementRef: React.MutableRefObject<HTMLDivElement | null>;
  heldKeysRef: React.MutableRefObject<Set<string>>;
  setDebugInfo: (info: WorldDebugInfo) => void;
}

export function renderWorldFrame(params: WorldRenderParams): void {
  const {
    ctx,
    canvas,
    time,
    cameraScale,
    seed,
    currentFps,
    showDebug,
    update,
    player,
    nova,
    ship,
    world,
    equipmentList,
    footprintsRef,
    particlesRef,
    samplesListRef,
    collectedSamplesRef,
    nearbySampleRef,
    collectedMinorFindIdsRef,
    nearbyMinorFindRef,
    fieldSitesRef,
    meteorRef,
    outpostsRef,
    weatherStationsRef,
    repairedWeatherStationIdsRef,
    weatherRepairRef,
    cairnsRef,
    vistasRef,
    photographedVistaIdsRef,
    trialTracksRef,
    trialRuntimeRef,
    lavaTubesRef,
    solPlanRef,
    dustDevilsRef,
    landmarksListRef,
    discoveredLandmarksRef,
    storySpotsListRef,
    discoveredStorySpotIdsRef,
    completedRef,
    collectedPartIdsRef,
    isShipRepairedRef,
    activeSupplyDropRef,
    isNearSupplyDropRef,
    mysterySiteRef,
    mysterySiteDiscoveredRef,
    isNearMysterySiteRef,
    stormIntensityRef,
    isShelteredRef,
    debugSpritesRef,
    solTimeRef,
    lightCanvasRef,
    sonarWaveRef,
    compassTimerRef,
    lastCompassPointersRef,
    upgradesRef,
    droneRef,
    roverRef,
    fogRef,
    sampleGlintTimerRef,
    minimapCanvasRef,
    overlayCanvasRef,
    isMapOpenRef,
    minimapRendererRef,
    novaBubbleElementRef,
    heldKeysRef,
    setDebugInfo,
  } = params;

  const { currentTileX, currentTileY, biomeType, camRenderX, camRenderY, camRawX, camRawY, nearestActive } = update;
  // Moving characters are placed relative to the unrounded camera, so their
  // on-screen offset from the camera is rounded once and doesn't flicker.
  const snapX = (x: number) => snapToCamera(x, camRawX, camRenderX, cameraScale);
  const snapY = (y: number) => snapToCamera(y, camRawY, camRenderY, cameraScale);

  ctx.save();
  ctx.fillStyle = '#060a12';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Whole pixels, so an odd canvas size doesn't put every tile on a half pixel.
  const viewCenterW = Math.floor(canvas.width / 2);
  const viewCenterH = Math.floor(canvas.height / 2);

  ctx.translate(viewCenterW, viewCenterH);
  ctx.scale(cameraScale, cameraScale);
  ctx.translate(-camRenderX, -camRenderY);

  const halfViewW = viewCenterW / cameraScale;
  const halfViewH = viewCenterH / cameraScale;
  const minWorldX = camRenderX - halfViewW - 48;
  const maxWorldX = camRenderX + halfViewW + 48;
  const minWorldY = camRenderY - halfViewH - 48;
  const maxWorldY = camRenderY + halfViewH + 48;

  const minCx = Math.floor(minWorldX / CHUNK_PIXEL_SIZE);
  const maxCx = Math.floor(maxWorldX / CHUNK_PIXEL_SIZE);
  const minCy = Math.floor(minWorldY / CHUNK_PIXEL_SIZE);
  const maxCy = Math.floor(maxWorldY / CHUNK_PIXEL_SIZE);

  const visibleProps: WorldProp[] = [];
  const visibleMinorFinds: MinorFindItem[] = [];
  const visibleNightGlints: MinorFindItem[] = [];
  const visibleCaches: O2CacheItem[] = [];
  const visibleSurveySites: SurveySiteItem[] = [];
  const fieldSites = fieldSitesRef.current;
  const meteor = meteorRef.current;
  const collectedMinorSet = collectedMinorFindIdsRef.current;
  const isNightRender =
    solTimeRef.current > GAME_CONSTANTS.SOL.NIGHT_AFTER ||
    solTimeRef.current < GAME_CONSTANTS.SOL.NIGHT_BEFORE;
  const headlampLvl = getUpgradeLevel(upgradesRef.current, 'headlamp');
  const headlampProfile = getHeadlampProfile(headlampLvl);

  // Pass 1: Chunk Terrains
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const chunk = world.getChunk(cx, cy);
      const chunkCanvas = world.prerenderChunk(chunk);
      ctx.drawImage(chunkCanvas, cx * CHUNK_PIXEL_SIZE, cy * CHUNK_PIXEL_SIZE);

      for (let i = 0; i < chunk.props.length; i++) {
        const p = chunk.props[i];
        if (p.x >= minWorldX && p.x <= maxWorldX && p.y >= minWorldY && p.y <= maxWorldY) {
          visibleProps.push(p);
        }
      }

      for (let i = 0; i < chunk.minorFinds.length; i++) {
        const mf = chunk.minorFinds[i];
        if (collectedMinorSet.has(mf.id)) continue;
        if (mf.worldX >= minWorldX && mf.worldX <= maxWorldX && mf.worldY >= minWorldY && mf.worldY <= maxWorldY) {
          if (mf.nightOnly) {
            if (isNightRender && isIlluminatedByBeam(mf.worldX, mf.worldY, player, nova, headlampLvl)) {
              visibleNightGlints.push(mf);
            }
          } else {
            visibleMinorFinds.push(mf);
          }
        }
      }

      for (let i = 0; i < chunk.o2Caches.length; i++) {
        const c = chunk.o2Caches[i];
        if (!fieldSites.revealedO2CacheIds.has(c.id) || fieldSites.openedO2CacheIds.has(c.id)) continue;
        if (c.worldX >= minWorldX && c.worldX <= maxWorldX && c.worldY >= minWorldY && c.worldY <= maxWorldY) {
          visibleCaches.push(c);
        }
      }
      for (let i = 0; i < chunk.surveySites.length; i++) {
        const s = chunk.surveySites[i];
        if (s.worldX >= minWorldX - 16 && s.worldX <= maxWorldX + 16 && s.worldY >= minWorldY - 16 && s.worldY <= maxWorldY + 16) {
          visibleSurveySites.push(s);
        }
      }
    }
  }

  // Pass 1b: Subtle Water Shimmer Effect on visible water tiles
  const startTileX = Math.floor(minWorldX / 16);
  const endTileX = Math.ceil(maxWorldX / 16);
  const startTileY = Math.floor(minWorldY / 16);
  const endTileY = Math.ceil(maxWorldY / 16);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  for (let ty = startTileY; ty <= endTileY; ty++) {
    for (let tx = startTileX; tx <= endTileX; tx++) {
      if (world.getTileBiome(tx, ty) === 'water') {
        const shimmer = Math.sin(time * 0.003 + tx * 1.5 + ty * 2.3);
        if (shimmer > 0.72) {
          const sx = tx * 16 + 4 + Math.floor((shimmer - 0.72) * 12);
          const sy = ty * 16 + 7;
          ctx.fillRect(sx, sy, 3, 1);
        }
      }
    }
  }

  // Pass 1c: Footprints
  for (let fIdx = 0; fIdx < footprintsRef.current.length; fIdx++) {
    const fp = footprintsRef.current[fIdx];
    if (fp.x >= minWorldX && fp.x <= maxWorldX && fp.y >= minWorldY && fp.y <= maxWorldY) {
      ctx.save();
      ctx.translate(fp.x, fp.y);
      ctx.rotate(fp.angle);
      ctx.globalAlpha = Math.max(0, fp.alpha * (fp.lifetime / fp.maxLifetime));
      ctx.fillStyle = fp.color;
      if (fp.type === 'boot') {
        ctx.fillRect(-2, -3, 4, 2);
        ctx.fillRect(-1.5, 0, 3, 3);
      } else if (fp.type === 'rover_track') {
        ctx.fillRect(-2, -6, 4, 2.5);
        ctx.fillRect(-2, 3.5, 4, 2.5);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Pass 1d: Flat ground-level Story Spots (bedrock, craters, frost, dust-devil tracks, veins, polygons)
  const storySpots = storySpotsListRef.current;
  const discoveredSpotIds = discoveredStorySpotIdsRef.current;
  for (let i = 0; i < storySpots.length; i++) {
    const spot = storySpots[i];
    if (!spot.def.isGroundDecal) continue;
    if (
      spot.worldX + 32 >= minWorldX &&
      spot.worldX - 32 <= maxWorldX &&
      spot.worldY + 32 >= minWorldY &&
      spot.worldY - 32 <= maxWorldY
    ) {
      drawStorySpot(ctx, spot, time, discoveredSpotIds.includes(spot.id));
    }
  }

  // Pass 2: Y-Sorted Entities
  const renderList: RenderEntity[] = [];

  for (let i = 0; i < visibleProps.length; i++) {
    const prop = visibleProps[i];
    renderList.push({
      type: 'prop',
      sortY: prop.y,
      render: (c) => {
        const drawX = Math.round(prop.x - prop.width / 2);
        const drawY = Math.round(prop.y - prop.height);
        atlas.drawSprite(c, prop.spriteKey, drawX, drawY, prop.width, prop.height);
      },
    });
  }

  // Minor Field Finds (visible chunks only)
  const activeNearbyMinor = nearbyMinorFindRef.current;
  for (let i = 0; i < visibleMinorFinds.length; i++) {
    const mf = visibleMinorFinds[i];
    const def = MINOR_FIND_DEFS[mf.category];
    renderList.push({
      type: 'minorFind',
      sortY: mf.worldY,
      render: (c) => {
        atlas.drawSprite(c, def.spriteKey, Math.round(mf.worldX - 8), Math.round(mf.worldY - 13), 16, 16);
        const glint = (Math.sin(time * 0.006 + mf.tileX * 1.7 + mf.tileY) + 1) * 0.5;
        if (glint > 0.65) {
          c.fillStyle = `rgba(253, 224, 71, ${(glint - 0.65) * 2.2})`;
          c.fillRect(Math.round(mf.worldX - 1), Math.round(mf.worldY - 8), 2, 2);
        }
      },
    });
  }

  // Buried O2 caches revealed by sonar
  for (let i = 0; i < visibleCaches.length; i++) {
    const cache = visibleCaches[i];
    renderList.push({
      type: 'fieldSite',
      sortY: cache.worldY,
      render: (c) => {
        const x = Math.round(cache.worldX);
        const y = Math.round(cache.worldY);
        // Disturbed soil mound
        c.fillStyle = 'rgba(60, 24, 12, 0.55)';
        c.beginPath();
        c.ellipse(x, y, 7, 3, 0, 0, Math.PI * 2);
        c.fill();
        // Canister poking out of the regolith
        c.fillStyle = '#cbd5e1';
        c.fillRect(x - 3, y - 7, 6, 7);
        c.fillStyle = '#94a3b8';
        c.fillRect(x - 3, y - 8, 6, 1);
        c.fillStyle = '#22c55e';
        c.fillRect(x - 3, y - 5, 6, 2);
        const blink = (Math.sin(time * 0.008 + cache.tileX) + 1) * 0.5;
        c.fillStyle = `rgba(134, 239, 172, ${0.35 + blink * 0.65})`;
        c.fillRect(x - 1, y - 10, 2, 2);
      },
    });
  }

  // Drone survey beacons on rocks and brine (scan ring while the drone hovers)
  for (let i = 0; i < visibleSurveySites.length; i++) {
    const site = visibleSurveySites[i];
    const scanned = fieldSites.scannedSurveySiteIds.has(site.id);
    const scanProgress = fieldSites.surveyScanView.siteId === site.id ? fieldSites.surveyScanView.progress : 0;
    renderList.push({
      type: 'fieldSite',
      sortY: site.worldY + 14, // after the host rock prop
      render: (c) => {
        const x = Math.round(site.worldX);
        const baseY = Math.round(site.host === 'brine' ? site.worldY + 3 : site.worldY - 4);
        if (site.host === 'brine') {
          // Float collar
          c.fillStyle = '#f97316';
          c.fillRect(x - 4, baseY - 1, 8, 2);
        } else {
          // Tripod legs on the rock top
          c.fillStyle = '#334155';
          c.fillRect(x - 3, baseY - 3, 1, 3);
          c.fillRect(x + 2, baseY - 3, 1, 3);
        }
        c.fillStyle = '#e2e8f0';
        c.fillRect(x - 1, baseY - 9, 3, 7);
        c.fillStyle = '#475569';
        c.fillRect(x - 2, baseY - 10, 5, 1);
        const pulse = (Math.sin(time * 0.01 + site.tileY) + 1) * 0.5;
        c.fillStyle = scanned ? '#4ade80' : `rgba(34, 211, 238, ${0.4 + pulse * 0.6})`;
        c.fillRect(x, baseY - 12, 2, 2);
        if (scanProgress > 0) {
          c.save();
          c.strokeStyle = 'rgba(34, 211, 238, 0.9)';
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(x + 0.5, baseY - 6, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * scanProgress);
          c.stroke();
          c.restore();
        }
      },
    });
  }

  // Weather stations: broken (leaning, sparking) or repaired (upright, spinning cups)
  const wxStations = weatherStationsRef.current;
  const wxRepaired = repairedWeatherStationIdsRef.current;
  for (let i = 0; i < wxStations.length; i++) {
    const st = wxStations[i];
    if (st.worldX < minWorldX - 24 || st.worldX > maxWorldX + 24 || st.worldY < minWorldY - 24 || st.worldY > maxWorldY + 40) continue;
    const fixed = wxRepaired.has(st.id);
    renderList.push({
      type: 'fieldSite',
      sortY: st.worldY,
      render: (c) => {
        const x = Math.round(st.worldX);
        const y = Math.round(st.worldY);
        c.fillStyle = 'rgba(20, 8, 4, 0.4)';
        c.beginPath();
        c.ellipse(x, y, 7, 2.5, 0, 0, Math.PI * 2);
        c.fill();
        // Tripod feet
        c.fillStyle = '#64748b';
        c.fillRect(x - 6, y - 1, 3, 2);
        c.fillRect(x + 3, y - 1, 3, 2);
        c.fillRect(x - 1, y - 3, 2, 3);
        // Instrument box
        c.fillStyle = fixed ? '#e2e8f0' : '#94a3b8';
        c.fillRect(x - 4, y - 8, 8, 5);
        c.fillStyle = fixed ? '#22c55e' : '#7f1d1d';
        c.fillRect(x + 1, y - 7, 2, 2);
        c.save();
        c.translate(x, y - 8);
        if (!fixed) c.rotate(0.45);
        // Mast
        c.fillStyle = '#cbd5e1';
        c.fillRect(-1, -18, 2, 18);
        // Solar panel
        c.fillStyle = '#1e3a8a';
        c.fillRect(-7, -10, 5, 3);
        c.fillStyle = '#60a5fa';
        c.fillRect(-6, -10, 1, 3);
        // Crossarm + anemometer cups
        c.fillStyle = '#cbd5e1';
        if (fixed) {
          c.fillRect(-5, -19, 10, 1);
          const spin = Math.floor(time / 90) % 2 === 0;
          c.fillStyle = '#f8fafc';
          c.fillRect(spin ? -6 : -5, spin ? -21 : -20, 2, 2);
          c.fillRect(spin ? 4 : 3, spin ? -19 : -20, 2, 2);
        } else {
          // Crossarm hanging off one bolt
          c.save();
          c.translate(1, -18);
          c.rotate(1.1);
          c.fillRect(0, 0, 9, 1);
          c.restore();
        }
        c.restore();
        if (!fixed) {
          // Dangling cable and a sputtering spark
          c.strokeStyle = '#f59e0b';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(x + 4, y - 6);
          c.quadraticCurveTo(x + 9, y - 2, x + 8, y + 1);
          c.stroke();
          if (Math.floor(time / 140 + i) % 5 === 0) {
            c.fillStyle = '#fde047';
            c.fillRect(x + 7, y, 2, 2);
            c.fillRect(x + 9, y - 2, 1, 1);
          }
        }
      },
    });
  }

  // Waypoint cairns: a small stack of stones with a numbered tag on the big map
  const cairns = cairnsRef.current;
  for (let i = 0; i < cairns.length; i++) {
    const cn = cairns[i];
    if (cn.worldX < minWorldX - 16 || cn.worldX > maxWorldX + 16 || cn.worldY < minWorldY - 16 || cn.worldY > maxWorldY + 24) continue;
    renderList.push({
      type: 'fieldSite',
      sortY: cn.worldY,
      render: (c) => {
        const x = Math.round(cn.worldX);
        const y = Math.round(cn.worldY);
        c.fillStyle = 'rgba(20, 8, 4, 0.4)';
        c.beginPath();
        c.ellipse(x, y, 7, 2.5, 0, 0, Math.PI * 2);
        c.fill();
        // Stones, largest at the bottom
        c.fillStyle = '#78716c';
        c.fillRect(x - 6, y - 4, 12, 4);
        c.fillStyle = '#a8a29e';
        c.fillRect(x - 5, y - 4, 10, 1);
        c.fillStyle = '#8b5e3c';
        c.fillRect(x - 4, y - 8, 8, 4);
        c.fillStyle = '#b07a52';
        c.fillRect(x - 3, y - 8, 6, 1);
        c.fillStyle = '#78716c';
        c.fillRect(x - 3, y - 11, 6, 3);
        c.fillStyle = '#d6d3d1';
        c.fillRect(x - 1, y - 13, 3, 2);
      },
    });
  }

  // Vistas: a survey tripod with a camera, until the photo is taken (then a small marker flag)
  const vistas = vistasRef.current;
  const photographedVistas = photographedVistaIdsRef.current;
  for (let i = 0; i < vistas.length; i++) {
    const v = vistas[i];
    if (v.worldX < minWorldX - 16 || v.worldX > maxWorldX + 16 || v.worldY < minWorldY - 16 || v.worldY > maxWorldY + 32) continue;
    const done = photographedVistas.has(v.id);
    renderList.push({
      type: 'fieldSite',
      sortY: v.worldY,
      render: (c) => {
        const x = Math.round(v.worldX);
        const y = Math.round(v.worldY);
        c.fillStyle = 'rgba(20, 8, 4, 0.35)';
        c.beginPath();
        c.ellipse(x, y, 6, 2, 0, 0, Math.PI * 2);
        c.fill();
        // Tripod legs
        c.strokeStyle = '#cbd5e1';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x, y - 9);
        c.lineTo(x - 5, y);
        c.moveTo(x, y - 9);
        c.lineTo(x + 5, y);
        c.moveTo(x, y - 9);
        c.lineTo(x, y);
        c.stroke();
        if (done) {
          // Small cyan pennant: "photographed"
          c.fillStyle = '#67e8f9';
          c.fillRect(x, y - 15, 1, 6);
          c.fillRect(x + 1, y - 15, 4, 2);
        } else {
          // Camera body with a glinting lens
          c.fillStyle = '#1e293b';
          c.fillRect(x - 4, y - 14, 8, 5);
          c.fillStyle = '#334155';
          c.fillRect(x - 3, y - 15, 3, 1);
          const glint = Math.floor(time / 500 + i) % 4 === 0;
          c.fillStyle = glint ? '#e0f2fe' : '#38bdf8';
          c.fillRect(x + 1, y - 13, 2, 2);
        }
      },
    });
  }

  // Time-trial gates: two marker posts per gate; the start/finish gate has a checkered banner.
  // During a run the next gate's posts light up green.
  const trialTracks = trialTracksRef.current;
  const trialRun = trialRuntimeRef.current.run;
  for (let ti = 0; ti < trialTracks.length; ti++) {
    const track = trialTracks[ti];
    const running = trialRun?.trackId === track.id;
    for (let gi = 0; gi < track.gates.length; gi++) {
      const g = track.gates[gi];
      if (g.worldX < minWorldX - 24 || g.worldX > maxWorldX + 24 || g.worldY < minWorldY - 24 || g.worldY > maxWorldY + 24) continue;
      const isNext = running && trialRun?.nextGate === gi;
      renderList.push({
        type: 'fieldSite',
        sortY: g.worldY + 2,
        render: (c) => {
          const x = Math.round(g.worldX);
          const y = Math.round(g.worldY) + 2;
          const pulse = isNext && Math.floor(time / 250) % 2 === 0;
          for (const side of [-11, 10]) {
            c.fillStyle = 'rgba(20, 8, 4, 0.35)';
            c.fillRect(x + side - 1, y, 4, 2);
            c.fillStyle = isNext ? (pulse ? '#4ade80' : '#22c55e') : '#f97316';
            c.fillRect(x + side, y - 12, 2, 12);
            c.fillStyle = '#f8fafc';
            c.fillRect(x + side, y - 8, 2, 2);
          }
          if (gi === 0) {
            // Checkered start/finish banner
            for (let k = 0; k < 10; k++) {
              c.fillStyle = k % 2 === 0 ? '#f8fafc' : '#0f172a';
              c.fillRect(x - 10 + k * 2, y - 14, 2, 2);
              c.fillStyle = k % 2 === 0 ? '#0f172a' : '#f8fafc';
              c.fillRect(x - 10 + k * 2, y - 12, 2, 2);
            }
          } else {
            // Small numbered pennant on the left post
            c.fillStyle = isNext ? '#4ade80' : '#fdba74';
            c.fillRect(x - 9, y - 12, 5, 4);
            c.fillStyle = '#0f172a';
            c.font = 'bold 4px monospace';
            c.textAlign = 'center';
            c.fillText(String(gi), x - 6.5, y - 8.6);
          }
        },
      });
    }
  }

  // Dust devils: a swaying, see-through funnel of dust with a skirt where it touches the ground
  const reduceMotionDevils = isReduceMotionEnabled();
  for (const devil of dustDevilsRef.current.devils) {
    if (devil.x < minWorldX - 40 || devil.x > maxWorldX + 40 || devil.y < minWorldY - 60 || devil.y > maxWorldY + 40) continue;
    renderList.push({
      type: 'fieldSite',
      sortY: devil.y,
      render: (c) => {
        const a = dustDevilAlpha(devil);
        if (a <= 0) return;
        const x = Math.round(devil.x);
        const y = Math.round(devil.y);
        c.fillStyle = `rgba(120, 58, 28, ${0.32 * a})`;
        c.beginPath();
        c.ellipse(x, y, 13, 4, 0, 0, Math.PI * 2);
        c.fill();
        for (let i = 0; i < 9; i++) {
          const sway = reduceMotionDevils ? i * 0.4 : Math.sin(time * 3 + i * 0.7) * (1 + i * 0.45);
          c.fillStyle = `rgba(222, 160, 108, ${Math.max(0.1, 0.46 - i * 0.035) * a})`;
          c.beginPath();
          c.ellipse(x + sway, y - 4 - i * 6, 3 + i * 1.9, 1.6 + i * 0.3, 0, 0, Math.PI * 2);
          c.fill();
        }
        if (!reduceMotionDevils) {
          c.fillStyle = `rgba(245, 208, 170, ${0.5 * a})`;
          for (let k = 0; k < 4; k++) {
            const ang = time * 7 + k * 1.7;
            const ring = 4 + k * 3.2;
            c.fillRect(Math.round(x + Math.cos(ang) * ring), Math.round(y - 8 - k * 11 + Math.sin(ang) * 1.5), 2, 1);
          }
        }
      },
    });
  }

  // Lava tube entrances: a collapsed-roof pit with a rocky rim and the top of a ladder
  const lavaTubes = lavaTubesRef.current;
  for (const tube of lavaTubes) {
    if (tube.worldX < minWorldX - 24 || tube.worldX > maxWorldX + 24 || tube.worldY < minWorldY - 24 || tube.worldY > maxWorldY + 24) continue;
    renderList.push({
      type: 'fieldSite',
      // Flat on the ground: drawn under everything standing on it
      sortY: tube.worldY - 12,
      render: (c) => {
        const x = Math.round(tube.worldX);
        const y = Math.round(tube.worldY);
        c.fillStyle = '#5b3a2a';
        c.beginPath();
        c.ellipse(x, y, 13, 8, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#2a1a14';
        c.beginPath();
        c.ellipse(x, y + 0.5, 10, 6, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#090605';
        c.beginPath();
        c.ellipse(x, y + 1.5, 8, 4.5, 0, 0, Math.PI * 2);
        c.fill();
        // Rim boulders
        c.fillStyle = '#7c4a32';
        for (const [dx, dy] of [[-11, -2], [10, -3], [-6, -7], [5, -7], [11, 3], [-10, 4]] as const) c.fillRect(x + dx, y + dy, 3, 2);
        // Ladder rails poking out of the hole
        c.fillStyle = '#9ca3af';
        c.fillRect(x - 3, y - 5, 1, 7);
        c.fillRect(x + 2, y - 5, 1, 7);
        c.fillRect(x - 3, y - 3, 6, 1);
        c.fillRect(x - 3, y, 6, 1);
      },
    });
  }

  // Field outposts: small habitat dome with a beacon mast (light drawn after the darkness mask)
  const outposts = outpostsRef.current;
  for (let i = 0; i < outposts.length; i++) {
    const op = outposts[i];
    if (op.worldX < minWorldX - 24 || op.worldX > maxWorldX + 24 || op.worldY < minWorldY - 24 || op.worldY > maxWorldY + 32) continue;
    renderList.push({
      type: 'fieldSite',
      sortY: op.worldY,
      render: (c) => {
        const x = Math.round(op.worldX);
        const y = Math.round(op.worldY);
        c.fillStyle = 'rgba(20, 8, 4, 0.45)';
        c.beginPath();
        c.ellipse(x, y, 13, 4, 0, 0, Math.PI * 2);
        c.fill();
        // Base ring
        c.fillStyle = '#94a3b8';
        c.fillRect(x - 11, y - 5, 22, 4);
        // Dome
        c.fillStyle = '#e2e8f0';
        c.beginPath();
        c.arc(x, y - 5, 10, Math.PI, 0);
        c.closePath();
        c.fill();
        c.fillStyle = '#cbd5e1';
        c.beginPath();
        c.arc(x + 2, y - 5, 7, Math.PI, Math.PI * 1.5);
        c.lineTo(x + 2, y - 5);
        c.closePath();
        c.fill();
        // Orange hazard band and airlock
        c.fillStyle = '#f97316';
        c.fillRect(x - 10, y - 7, 20, 2);
        c.fillStyle = '#334155';
        c.fillRect(x - 3, y - 9, 6, 6);
        c.fillStyle = '#38bdf8';
        c.fillRect(x - 2, y - 8, 4, 2);
        // Beacon mast
        c.fillStyle = '#475569';
        c.fillRect(x + 6, y - 22, 1, 10);
        const blink = Math.floor(time / 600 + i) % 2 === 0;
        c.fillStyle = blink ? '#22d3ee' : '#0e7490';
        c.fillRect(x + 5, y - 24, 3, 2);
      },
    });
  }

  // Fresh meteorite fragments: scorch mark + rock (glow is drawn after the darkness mask)
  for (let i = 0; i < meteor.fragments.length; i++) {
    const frag = meteor.fragments[i].item;
    if (collectedMinorSet.has(frag.id)) continue;
    if (frag.worldX < minWorldX || frag.worldX > maxWorldX || frag.worldY < minWorldY || frag.worldY > maxWorldY) continue;
    const def = MINOR_FIND_DEFS[frag.category];
    renderList.push({
      type: 'minorFind',
      sortY: frag.worldY,
      render: (c) => {
        c.fillStyle = 'rgba(28, 10, 4, 0.55)';
        c.beginPath();
        c.ellipse(Math.round(frag.worldX), Math.round(frag.worldY - 2), 9, 4, 0, 0, Math.PI * 2);
        c.fill();
        atlas.drawSprite(c, def.spriteKey, Math.round(frag.worldX - 8), Math.round(frag.worldY - 13), 16, 16);
      },
    });
  }

  // Nocturnal Headlamp-Revealed Glints (also highlighted after darkness mask)
  for (let i = 0; i < visibleNightGlints.length; i++) {
    const mf = visibleNightGlints[i];
    const def = MINOR_FIND_DEFS[mf.category];
    renderList.push({
      type: 'minorFind',
      sortY: mf.worldY,
      render: (c) => {
        atlas.drawSprite(c, def.spriteKey, Math.round(mf.worldX - 8), Math.round(mf.worldY - 13), 16, 16);
      },
    });
  }

  // Grounded Ares-IV Precursor Homing Beacon Scene
  const mysterySite = mysterySiteRef.current;
  const isMysteryDiscovered = mysterySiteDiscoveredRef.current;
  const reduceMotionForBeacon = isReduceMotionEnabled();
  if (
    mysterySite &&
    mysterySite.worldX + 48 >= minWorldX &&
    mysterySite.worldX - 48 <= maxWorldX &&
    mysterySite.worldY + 48 >= minWorldY &&
    mysterySite.worldY - 48 <= maxWorldY
  ) {
    renderList.push({
      type: 'mysterySite',
      sortY: mysterySite.worldY,
      render: (c) => drawMysteryBeaconScene(c, mysterySite.worldX, mysterySite.worldY, time, isMysteryDiscovered, reduceMotionForBeacon),
    });
  }

  // Relief Story Spots (Y-sorted outcrops & scarps)
  for (let i = 0; i < storySpots.length; i++) {
    const spot = storySpots[i];
    if (spot.def.isGroundDecal) continue;
    if (
      spot.worldX + 32 >= minWorldX &&
      spot.worldX - 32 <= maxWorldX &&
      spot.worldY + 32 >= minWorldY &&
      spot.worldY - 32 <= maxWorldY
    ) {
      const isDiscovered = discoveredSpotIds.includes(spot.id);
      renderList.push({
        type: 'storySpot',
        sortY: spot.worldY,
        render: (c) => drawStorySpot(c, spot, time, isDiscovered),
      });
    }
  }

  // Placed Science Samples
  const visibleSamples = samplesListRef.current;
  const activeNearbySample = nearbySampleRef.current;
  const droneStateForTags = droneRef.current;
  for (let sIdx = 0; sIdx < visibleSamples.length; sIdx++) {
    const s = visibleSamples[sIdx];
    if (collectedSamplesRef.current.includes(s.id)) continue;
    if (s.worldX >= minWorldX && s.worldX <= maxWorldX && s.worldY >= minWorldY && s.worldY <= maxWorldY) {
      renderList.push({
        type: 'sample',
        sortY: s.worldY,
        render: (c) => {
          drawEllipseShadow(c, s.worldX, s.worldY - 2, 7, 3, 0.45);
          const pulse = (Math.sin(time * 0.007 + sIdx * 1.5) + 1) * 0.5;
          atlas.drawSprite(c, s.def.spriteKey, Math.round(s.worldX - 8), Math.round(s.worldY - 14), 16, 16);

          c.fillStyle = `rgba(56, 189, 248, ${0.4 + pulse * 0.5})`;
          c.beginPath();
          c.arc(s.worldX, s.worldY - 7, 1.5 + pulse * 1.2, 0, Math.PI * 2);
          c.fill();

          if (droneStateForTags.phase !== 'flying' && activeNearbySample?.id === s.id) {
            const tagY = s.worldY - 22;
            drawLabelBox(c, s.worldX, tagY, `${s.def.name} [E]`, '#38bdf8', '#38bdf8', 12, 14, '8px monospace');
            atlas.drawSprite(c, 'key_e', s.worldX - 6, tagY - 15, 12, 12);
          }
        },
      });
    }
  }

  // Procedural Natural Landmarks
  const visibleLandmarks = landmarksListRef.current;
  for (let lIdx = 0; lIdx < visibleLandmarks.length; lIdx++) {
    const lm = visibleLandmarks[lIdx];
    const halfW = (lm.def.widthTiles * 16) / 2;
    const h = lm.def.heightTiles * 16;
    if (
      lm.worldX + halfW >= minWorldX - 100 &&
      lm.worldX - halfW <= maxWorldX + 100 &&
      lm.worldY >= minWorldY - 100 &&
      lm.worldY - h <= maxWorldY + 100
    ) {
      renderList.push({
        type: 'landmark',
        sortY: lm.worldY,
        render: (c) => {
          drawLandmark(c, lm, time);

          const isDiscovered = discoveredLandmarksRef.current.includes(lm.id);
          const distToPlayer = Math.hypot(player.x - lm.worldX, player.y - lm.worldY);
          const maxDist = 8 * 16;
          const fadeStartDist = 6 * 16;
          if (isDiscovered && distToPlayer <= maxDist) {
            const tagAlpha =
              distToPlayer <= fadeStartDist
                ? 1.0
                : Math.max(0, 1.0 - (distToPlayer - fadeStartDist) / (maxDist - fadeStartDist));
            c.save();
            c.globalAlpha = tagAlpha;
            c.font = 'bold 8px monospace';
            c.textAlign = 'center';

            const tagText = lm.def.name;
            const tagW = c.measureText(tagText).width + 12;

            const naturalTagY = Math.round(lm.worldY - h - 14);
            const minTagY = camRenderY + (62 - viewCenterH) / cameraScale + 8;
            const maxTagY = camRenderY + (canvas.height - 24 - viewCenterH) / cameraScale - 5;
            const tagY = Math.max(minTagY, Math.min(maxTagY, naturalTagY));

            const minTagX = camRenderX + (16 - viewCenterW) / cameraScale + tagW / 2;
            const maxTagX = camRenderX + (canvas.width - 16 - viewCenterW) / cameraScale - tagW / 2;
            const tagX = Math.max(minTagX, Math.min(maxTagX, lm.worldX));

            c.fillStyle = 'rgba(2, 6, 23, 0.85)';
            c.strokeStyle = lm.def.iconColor || '#38bdf8';
            c.lineWidth = 1;
            c.fillRect(tagX - tagW / 2, tagY - 8, tagW, 13);
            c.strokeRect(tagX - tagW / 2, tagY - 8, tagW, 13);
            c.fillStyle = '#f8fafc';
            c.fillText(tagText, tagX, tagY + 2);
            c.restore();
          }
        },
      });
    }
  }

  // Crashed Ship Landmark
  renderList.push({
    type: 'ship',
    sortY: ship.y,
    render: (c) => {
      c.fillStyle = 'rgba(24, 7, 3, 0.7)';
      c.beginPath();
      c.ellipse(ship.x, ship.y - 4, 38, 16, 0, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = 'rgba(10, 3, 1, 0.8)';
      c.beginPath();
      c.ellipse(ship.x, ship.y - 3, 26, 10, 0, 0, Math.PI * 2);
      c.fill();

      drawEllipseShadow(c, ship.x, ship.y - 1, 30, 8, 0.7);

      const drawX = Math.round(ship.x - 32);
      const drawY = Math.round(ship.y - 58);
      const isRepaired = isShipRepairedRef.current;
      const parts = collectedPartIdsRef.current;

      if (isRepaired) {
        atlas.drawSprite(c, 'ship_repaired', drawX, drawY, 64, 64);

        const plumeH = 8 + Math.sin(time * 0.015) * 3;
        c.fillStyle = 'rgba(56, 189, 248, 0.9)';
        c.beginPath();
        c.moveTo(drawX + 18, drawY + 56);
        c.lineTo(drawX + 24, drawY + 56);
        c.lineTo(drawX + 21, drawY + 56 + plumeH);
        c.closePath();
        c.fill();

        c.beginPath();
        c.moveTo(drawX + 40, drawY + 56);
        c.lineTo(drawX + 46, drawY + 56);
        c.lineTo(drawX + 43, drawY + 56 + plumeH);
        c.closePath();
        c.fill();

        const shieldAlpha = 0.25 + Math.sin(time * 0.005) * 0.15;
        c.strokeStyle = `rgba(56, 189, 248, ${shieldAlpha})`;
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(ship.x, ship.y - 26, 36, 26, 0, 0, Math.PI * 2);
        c.stroke();
      } else {
        atlas.drawSprite(c, 'ship_broken', drawX, drawY, 64, 64);

        const smokeAlpha = 0.35 + Math.sin(time * 0.004) * 0.2;
        c.fillStyle = `rgba(249, 115, 22, ${smokeAlpha})`;
        c.beginPath();
        c.arc(drawX + 46, drawY + 36 + Math.sin(time * 0.006) * 3, 4, 0, Math.PI * 2);
        c.fill();

        const partOffsets: Record<string, { x: number; y: number }> = {
          part_solar_cell: { x: drawX + 46, y: drawY + 12 },
          part_antenna: { x: drawX + 27, y: drawY - 2 },
          part_battery_pack: { x: drawX + 6, y: drawY + 36 },
          part_drive_motor: { x: drawX + 42, y: drawY + 38 },
          part_gyroscope: { x: drawX + 27, y: drawY + 10 },
          part_thermal_core: { x: drawX + 8, y: drawY + 16 },
          part_drill_bit: { x: drawX + 44, y: drawY + 24 },
          part_camera: { x: drawX + 16, y: drawY + 4 },
        };

        for (let pIdx = 0; pIdx < parts.length; pIdx++) {
          const pid = parts[pIdx];
          const offset = partOffsets[pid];
          if (offset) {
            const defPart = SHIP_PARTS[pid];
            if (defPart) {
              atlas.drawSprite(c, defPart.iconKey, offset.x, offset.y, 10, 10);
            }
          }
        }

        if (parts.length >= 8) {
          const ringPulse = (Math.sin(time * 0.008) + 1) * 0.5;
          c.strokeStyle = `rgba(34, 197, 94, ${0.4 + ringPulse * 0.5})`;
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(ship.x, ship.y - 24, 30 + ringPulse * 2, 0, Math.PI * 2);
          c.stroke();
        }
      }

      const distToPlayer = Math.hypot(player.x - ship.x, player.y - ship.y);
      if (distToPlayer < 75 && droneStateForTags.phase !== 'flying') {
        const tagY = drawY - 14;
        const isReadyToRepair = parts.length >= 8 && !isRepaired;

        c.fillStyle = 'rgba(2, 6, 23, 0.92)';
        c.strokeStyle = isRepaired ? '#38bdf8' : isReadyToRepair ? '#22c55e' : '#f97316';
        c.lineWidth = 1;
        c.font = 'bold 8px monospace';
        c.textAlign = 'center';

        const label = isRepaired
          ? 'READY FOR LAUNCH! [E]'
          : isReadyToRepair
            ? 'READY TO REPAIR! [E]'
            : `CRASHED ESCAPE MODULE (${parts.length}/8 PARTS)`;

        const boxW = c.measureText(label).width + 16;
        c.fillRect(ship.x - boxW / 2, tagY, boxW, 14);
        c.strokeRect(ship.x - boxW / 2, tagY, boxW, 14);

        c.fillStyle = isRepaired ? '#38bdf8' : isReadyToRepair ? '#4ade80' : '#fdba74';
        c.fillText(label, ship.x, tagY + 10);

        atlas.drawSprite(c, 'key_e', ship.x - 6, tagY - 15, 12, 12);
      }
    },
  });

  // Placed Equipment Wrecks
  for (let i = 0; i < equipmentList.length; i++) {
    const eq = equipmentList[i];
    if (eq.worldX >= minWorldX && eq.worldX <= maxWorldX && eq.worldY >= minWorldY && eq.worldY <= maxWorldY) {
      const isCompleted = completedRef.current.includes(eq.def.id);
      const spriteKey = isCompleted ? eq.def.strippedSpriteKey : eq.def.spriteKey;

      renderList.push({
        type: 'equipment',
        sortY: eq.worldY,
        render: (c) => {
          const def = eq.def;
          const w = 36;
          const h = 36;
          const drawX = Math.round(eq.worldX - w / 2);
          const drawY = Math.round(eq.worldY - h);

          if (eq.debris) {
            for (const d of eq.debris) {
              atlas.drawSprite(c, d.spriteKey, Math.round(eq.worldX + d.relX), Math.round(eq.worldY + d.relY), 16, 16);
            }
          }

          c.fillStyle = 'rgba(28, 8, 4, 0.55)';
          c.beginPath();
          c.ellipse(eq.worldX, eq.worldY - 3, 18, 7, 0, 0, Math.PI * 2);
          c.fill();

          drawEllipseShadow(c, eq.worldX, eq.worldY - 1, 15, 4.5, 0.65);
          atlas.drawSprite(c, spriteKey, drawX, drawY, w, h);

          if (!isCompleted) {
            const pulse = (Math.sin(time * 0.007 + i) + 1) * 0.5;
            c.fillStyle = `rgba(56, 189, 248, ${0.4 + pulse * 0.6})`;
            c.beginPath();
            c.arc(drawX + w - 8, drawY + 6, 2 + pulse * 1.5, 0, Math.PI * 2);
            c.fill();
          } else {
            const smokeAlpha = 0.2 + Math.sin(time * 0.005 + i) * 0.15;
            c.fillStyle = `rgba(148, 163, 184, ${smokeAlpha})`;
            c.beginPath();
            c.arc(drawX + 10, drawY + 8 + Math.sin(time * 0.004) * 2, 2.5, 0, Math.PI * 2);
            c.fill();
          }

          if (nearestActive?.def.id === def.id && droneStateForTags.phase !== 'flying') {
            const tagY = drawY - 14;
            const labelText = isCompleted ? `${def.name} [SALVAGED]` : def.name;
            drawLabelBox(
              c,
              eq.worldX,
              tagY,
              labelText,
              isCompleted ? '#64748b' : '#06b6d4',
              isCompleted ? '#94a3b8' : '#38bdf8',
              14,
              14,
              '8px monospace',
            );
            if (!isCompleted) {
              atlas.drawSprite(c, 'key_e', eq.worldX - 6, tagY - 15, 12, 12);
            }
          }
        },
      });
    }
  }

  // Active Orbital Supply Drop Capsule
  const activeDrop = activeSupplyDropRef.current;
  if (
    activeDrop &&
    activeDrop.worldX >= minWorldX - 40 &&
    activeDrop.worldX <= maxWorldX + 40 &&
    activeDrop.worldY >= minWorldY - 160 &&
    activeDrop.worldY <= maxWorldY + 40
  ) {
    renderList.push({
      type: 'supplyDrop',
      sortY: activeDrop.worldY,
      render: (c) => {
        const p = activeDrop.descendProgress;
        const dropOffset = (1 - p) * (1 - p) * 140;
        drawEllipseShadow(c, activeDrop.worldX, activeDrop.worldY - 2, 7 + p * 4, 3 + p * 1.5, 0.25 + p * 0.3);
        atlas.drawSprite(
          c,
          'supply_capsule',
          Math.round(activeDrop.worldX - 10),
          Math.round(activeDrop.worldY - 21 - dropOffset),
          20,
          24,
        );
        if (p >= 0.85) {
          const pulse = (Math.sin(time * 0.01) + 1) * 0.5;
          c.strokeStyle = `rgba(52, 211, 153, ${0.35 + pulse * 0.5})`;
          c.lineWidth = 1.2;
          c.beginPath();
          c.ellipse(activeDrop.worldX, activeDrop.worldY - 3, 14 + pulse * 3, 6 + pulse * 1.5, 0, 0, Math.PI * 2);
          c.stroke();

          c.fillStyle = `rgba(52, 211, 153, ${0.5 + pulse * 0.5})`;
          c.beginPath();
          c.arc(activeDrop.worldX, activeDrop.worldY - 19, 2 + pulse * 1.5, 0, Math.PI * 2);
          c.fill();
        }
      },
    });
  }

  const roverState = roverRef.current;

  // Unlocked Mars LRV Rover (renders seated astronaut + NOVA when driving)
  if (roverState.unlocked) {
    renderList.push({
      type: 'rover',
      sortY: roverState.y + 2,
      render: (c) => drawMarsRover(c, roverState, isNightRender, time),
    });
  }

  // Nova Companion & Astronaut Player (drawn standalone when not driving rover)
  if (!roverState.isDriving) {
    renderList.push({
      type: 'nova',
      sortY: nova.y,
      render: (c) => {
        const frameIdx = nova.isMoving ? Math.floor(nova.walkFrame) % 4 : 0;
        const spriteKey = nova.isMoving ? `nova_walk_${nova.facing}_${frameIdx}` : `nova_idle_${nova.facing}`;
        debugSpritesRef.current.novaSprite = spriteKey;

        const reduceM = isReduceMotionEnabled();
        const isSitting = nova.behaviour === 'sitting' || nova.behaviour === 'digging_sit';
        const digBob =
          nova.behaviour === 'digging_action' && !reduceM ? Math.round(Math.sin(time * 0.04)) : 0;
        const nx = snapX(nova.x);
        const ny = snapY(nova.y) + (isSitting ? 1 : 0) + digBob;
        drawEllipseShadow(c, nx, snapY(nova.y), 7, 3, 0.32);
        atlas.drawSprite(c, spriteKey, nx - 13, ny - 24, 26, 26);

        if ((nova.earPerk || nova.earFlick) && !reduceM) {
          const offset = nova.earFlick ? Math.round(Math.sin(time * 0.05)) : 0;
          c.fillStyle = nova.earFlick ? '#f59e0b' : '#38bdf8';
          c.fillRect(nx - 5 + offset, ny - 23, 2, 2);
          c.fillRect(nx + 3 - offset, ny - 23, 2, 2);
        }

        if (nova.carryingItem) {
          const carryOffX = nova.facing === 'left' ? -7 : nova.facing === 'right' ? 5 : -1;
          const carryOffY = nova.facing === 'up' ? -15 : -8;
          c.fillStyle = '#38bdf8';
          c.fillRect(nx + carryOffX - 1, ny + carryOffY - 1, 4, 4);
          c.fillStyle = '#fbbf24';
          c.fillRect(nx + carryOffX, ny + carryOffY, 2, 2);
        }
      },
    });

    renderList.push({
      type: 'player',
      sortY: player.y,
      render: (c) => {
        const frameIdx = player.isMoving ? Math.floor(player.walkFrame) % 4 : 0;
        const spriteKey = player.isMoving ? `player_walk_${player.facing}_${frameIdx}` : `player_idle_${player.facing}`;
        debugSpritesRef.current.playerSprite = spriteKey;

        const px = snapX(player.x);
        const py = snapY(player.y);
        drawEllipseShadow(c, px, py, 8, 3.5, 0.35);
        atlas.drawSprite(c, spriteKey, px - 10, py - 27, 20, 28);
      },
    });
  } else {
    debugSpritesRef.current.playerSprite = 'mars_rover_driving';
    debugSpritesRef.current.novaSprite = 'mars_rover_copilot';
  }

  // Coaxial Scout Drone (hovering when deployed / returning)
  const droneState = droneRef.current;
  const reduceMotionForDrone = isReduceMotionEnabled();
  if (droneState.phase !== 'docked') {
    const hoverOffset = reduceMotionForDrone ? 10 : 10 + Math.sin(time * 0.009) * 2;
    renderList.push({
      type: 'drone',
      sortY: droneState.y + 4,
      render: (c) => {
        drawEllipseShadow(c, Math.round(droneState.x), Math.round(droneState.y + 4), 5, 2.2, 0.35);
        if (droneState.phase === 'flying') {
          c.save();
          c.strokeStyle = 'rgba(34, 211, 238, 0.22)';
          c.lineWidth = 1;
          c.beginPath();
          c.ellipse(droneState.x, droneState.y + 3, 14, 7, 0, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        }
        atlas.drawSprite(
          c,
          'scout_drone',
          Math.round(droneState.x - 8),
          Math.round(droneState.y - hoverOffset - 6),
          16,
          16,
        );
      },
    });
  }

  renderList.sort((a, b) => a.sortY - b.sortY);
  for (let i = 0; i < renderList.length; i++) {
    renderList[i].render(ctx);
  }

  // Pass 2b: World Particles
  for (let pIdx = 0; pIdx < particlesRef.current.length; pIdx++) {
    const p = particlesRef.current[pIdx];
    if (p.x >= minWorldX && p.x <= maxWorldX && p.y >= minWorldY && p.y <= maxWorldY) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (p.shape === 'heart') {
        ctx.font = '10px sans-serif';
        ctx.fillStyle = p.color;
        ctx.fillText('❤️', p.x - 5, p.y);
      } else if (p.shape === 'spark') {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Pass 2c: Foreground [E] prompt tags above actors (hidden while piloting scout drone)
  if (droneState.phase !== 'flying') {
    if (activeNearbyMinor && (!activeNearbyMinor.nightOnly || isNightRender)) {
      const def = MINOR_FIND_DEFS[activeNearbyMinor.category];
      const tagY = activeNearbyMinor.worldY - 26;
      const textCol = activeNearbyMinor.nightOnly ? '#bae6fd' : '#fde68a';
      drawLabelBox(ctx, activeNearbyMinor.worldX, tagY, `${def.shortLabel} [E]`, def.accentColor, textCol, 12, 13, '8px monospace');
      atlas.drawSprite(ctx, 'key_e', activeNearbyMinor.worldX - 6, tagY - 14, 12, 12);
    }
    if (activeDrop && activeDrop.descendProgress >= 0.85 && isNearSupplyDropRef.current) {
      const tagY = activeDrop.worldY - 34;
      drawLabelBox(ctx, activeDrop.worldX, tagY, 'SUPPLY DROP [E]', '#10b981', '#6ee7b7', 12, 14, '8px monospace');
      atlas.drawSprite(ctx, 'key_e', activeDrop.worldX - 6, tagY - 15, 12, 12);
    }
    if (mysterySite && isNearMysterySiteRef.current && !isMysteryDiscovered) {
      const tagY = mysterySite.worldY - 38;
      drawLabelBox(ctx, mysterySite.worldX, tagY, 'PRECURSOR BEACON [E]', '#c084fc', '#f5d0fe', 14, 14, '8px monospace');
      atlas.drawSprite(ctx, 'key_e', mysterySite.worldX - 6, tagY - 15, 12, 12);
    }
  }

  ctx.restore();

  // ==========================================
  // PASS 3: DYNAMIC MARTIAN SOL DAY/NIGHT & LIGHTING OVERLAY
  // ==========================================
  const sol = solTimeRef.current;
  let darkness = 0;
  let ambR = 6;
  let ambG = 8;
  let ambB = 20;

  if (sol >= 0.22 && sol <= 0.65) {
    darkness = 0;
  } else if (sol > 0.65 && sol <= 0.78) {
    const t = (sol - 0.65) / 0.13;
    darkness = t * 0.76;
    ambR = Math.round(28 * (1 - t) + 4 * t);
    ambG = Math.round(12 * (1 - t) + 6 * t);
    ambB = Math.round(24 * (1 - t) + 24 * t);
  } else if (sol > 0.78 && sol <= 0.95) {
    darkness = 0.8;
    ambR = 4;
    ambG = 6;
    ambB = 22;
  } else {
    const t = sol > 0.95 ? (sol - 0.95) / 0.27 : (sol + 0.05) / 0.27;
    darkness = (1 - t) * 0.76;
    ambR = Math.round(32 * t + 6 * (1 - t));
    ambG = Math.round(18 * t + 8 * (1 - t));
    ambB = Math.round(8 * t + 22 * (1 - t));
  }

  if (darkness > 0.04) {
    if (!lightCanvasRef.current) {
      lightCanvasRef.current = document.createElement('canvas');
    }
    const lc = lightCanvasRef.current;
    if (lc.width !== canvas.width || lc.height !== canvas.height) {
      lc.width = canvas.width;
      lc.height = canvas.height;
    }
    const lCtx = lc.getContext('2d');
    if (lCtx) {
      lCtx.globalCompositeOperation = 'source-over';
      lCtx.clearRect(0, 0, lc.width, lc.height);
      lCtx.fillStyle = `rgba(${ambR}, ${ambG}, ${ambB}, ${darkness})`;
      lCtx.fillRect(0, 0, lc.width, lc.height);

      lCtx.globalCompositeOperation = 'destination-out';

      const playerScreenX = viewCenterW + (player.x - camRenderX) * cameraScale;
      const playerScreenY = viewCenterH + (player.y - (roverState.isDriving ? 6 : 14) - camRenderY) * cameraScale;
      const coneRadius = headlampProfile.coneRadiusPx * (cameraScale / 3) * (roverState.isDriving ? 1.2 : 1.0);
      let coneAngle = Math.PI / 2;
      if (roverState.isDriving) {
        coneAngle = roverState.angle;
      } else if (player.facing === 'up') {
        coneAngle = -Math.PI / 2;
      } else if (player.facing === 'left') {
        coneAngle = Math.PI;
      } else if (player.facing === 'right') {
        coneAngle = 0;
      }

      const pGrad = lCtx.createRadialGradient(playerScreenX, playerScreenY, 6, playerScreenX, playerScreenY, coneRadius);
      pGrad.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      pGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0.85)');
      pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      lCtx.fillStyle = pGrad;
      lCtx.beginPath();
      lCtx.moveTo(playerScreenX, playerScreenY);
      lCtx.arc(
        playerScreenX,
        playerScreenY,
        coneRadius,
        coneAngle - headlampProfile.coneHalfAngle,
        coneAngle + headlampProfile.coneHalfAngle,
      );
      lCtx.closePath();
      lCtx.fill();

      const bodyGrad = lCtx.createRadialGradient(playerScreenX, playerScreenY, 2, playerScreenX, playerScreenY, 46);
      bodyGrad.addColorStop(0, 'rgba(0, 0, 0, 0.9)');
      bodyGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lCtx.fillStyle = bodyGrad;
      lCtx.beginPath();
      lCtx.arc(playerScreenX, playerScreenY, 46, 0, Math.PI * 2);
      lCtx.fill();

      const novaScreenX = viewCenterW + (nova.x - camRenderX) * cameraScale;
      const novaScreenY = viewCenterH + (nova.y - 10 - camRenderY) * cameraScale;
      const novaGrad = lCtx.createRadialGradient(novaScreenX, novaScreenY, 4, novaScreenX, novaScreenY, 70);
      novaGrad.addColorStop(0, 'rgba(0, 0, 0, 0.9)');
      novaGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lCtx.fillStyle = novaGrad;
      lCtx.beginPath();
      lCtx.arc(novaScreenX, novaScreenY, 70, 0, Math.PI * 2);
      lCtx.fill();

      const shipScreenX = viewCenterW + (ship.x - camRenderX) * cameraScale;
      const shipScreenY = viewCenterH + (ship.y - 20 - camRenderY) * cameraScale;
      const shipGrad = lCtx.createRadialGradient(shipScreenX, shipScreenY, 15, shipScreenX, shipScreenY, 125);
      shipGrad.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      shipGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0.7)');
      shipGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lCtx.fillStyle = shipGrad;
      lCtx.beginPath();
      lCtx.arc(shipScreenX, shipScreenY, 125, 0, Math.PI * 2);
      lCtx.fill();

      for (let i = 0; i < equipmentList.length; i++) {
        const eq = equipmentList[i];
        const eqScreenX = viewCenterW + (eq.worldX - camRenderX) * cameraScale;
        const eqScreenY = viewCenterH + (eq.worldY - 18 - camRenderY) * cameraScale;
        if (eqScreenX >= -70 && eqScreenX <= canvas.width + 70 && eqScreenY >= -70 && eqScreenY <= canvas.height + 70) {
          const eqGrad = lCtx.createRadialGradient(eqScreenX, eqScreenY, 6, eqScreenX, eqScreenY, 70);
          eqGrad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
          eqGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          lCtx.fillStyle = eqGrad;
          lCtx.beginPath();
          lCtx.arc(eqScreenX, eqScreenY, 70, 0, Math.PI * 2);
          lCtx.fill();
        }
      }

      const samples = samplesListRef.current;
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        if (collectedSamplesRef.current.includes(s.id)) continue;
        const sScreenX = viewCenterW + (s.worldX - camRenderX) * cameraScale;
        const sScreenY = viewCenterH + (s.worldY - 8 - camRenderY) * cameraScale;
        if (sScreenX >= -40 && sScreenX <= canvas.width + 40 && sScreenY >= -40 && sScreenY <= canvas.height + 40) {
          const sGrad = lCtx.createRadialGradient(sScreenX, sScreenY, 4, sScreenX, sScreenY, 40);
          sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
          sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          lCtx.fillStyle = sGrad;
          lCtx.beginPath();
          lCtx.arc(sScreenX, sScreenY, 40, 0, Math.PI * 2);
          lCtx.fill();
        }
      }

      if (activeDrop) {
        const dScreenX = viewCenterW + (activeDrop.worldX - camRenderX) * cameraScale;
        const dScreenY = viewCenterH + (activeDrop.worldY - 10 - camRenderY) * cameraScale;
        const dGrad = lCtx.createRadialGradient(dScreenX, dScreenY, 6, dScreenX, dScreenY, 65);
        dGrad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
        dGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        lCtx.fillStyle = dGrad;
        lCtx.beginPath();
        lCtx.arc(dScreenX, dScreenY, 65, 0, Math.PI * 2);
        lCtx.fill();
      }

      if (droneState.phase !== 'docked') {
        const drScrX = viewCenterW + (droneState.x - camRenderX) * cameraScale;
        const drScrY = viewCenterH + (droneState.y - 8 - camRenderY) * cameraScale;
        const drGrad = lCtx.createRadialGradient(drScrX, drScrY, 8, drScrX, drScrY, 95);
        drGrad.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
        drGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.65)');
        drGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        lCtx.fillStyle = drGrad;
        lCtx.beginPath();
        lCtx.arc(drScrX, drScrY, 95, 0, Math.PI * 2);
        lCtx.fill();
      }

      if (roverState.unlocked && !roverState.isDriving) {
        const rvScrX = viewCenterW + (roverState.x - camRenderX) * cameraScale;
        const rvScrY = viewCenterH + (roverState.y - 6 - camRenderY) * cameraScale;
        if (rvScrX >= -60 && rvScrX <= canvas.width + 60 && rvScrY >= -60 && rvScrY <= canvas.height + 60) {
          const rvGrad = lCtx.createRadialGradient(rvScrX, rvScrY, 5, rvScrX, rvScrY, 44);
          rvGrad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
          rvGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          lCtx.fillStyle = rvGrad;
          lCtx.beginPath();
          lCtx.arc(rvScrX, rvScrY, 44, 0, Math.PI * 2);
          lCtx.fill();
        }
      }

      if (mysterySite) {
        const msScrX = viewCenterW + (mysterySite.worldX - camRenderX) * cameraScale;
        const msScrY = viewCenterH + (mysterySite.worldY - 18 - camRenderY) * cameraScale;
        if (msScrX >= -90 && msScrX <= canvas.width + 90 && msScrY >= -90 && msScrY <= canvas.height + 90) {
          const msGrad = lCtx.createRadialGradient(msScrX, msScrY, 8, msScrX, msScrY, 80);
          msGrad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
          msGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          lCtx.fillStyle = msGrad;
          lCtx.beginPath();
          lCtx.arc(msScrX, msScrY, 80, 0, Math.PI * 2);
          lCtx.fill();
        }
      }

      ctx.drawImage(lc, 0, 0);
    }
  }

  // ==========================================
  // PASS 3-sky: PHOBOS TRANSIT DIMMING & BLUE MARTIAN SUNSET
  // ==========================================
  const transitDim = getTransitDimming(solPlanRef.current, sol);
  if (transitDim > 0.005) {
    ctx.fillStyle = `rgba(12, 10, 24, ${transitDim})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const blueStrength = getBlueHourStrength(sol);
  if (blueStrength > 0.01) {
    const blueSky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    blueSky.addColorStop(0, `rgba(96, 165, 250, ${0.24 * blueStrength})`);
    blueSky.addColorStop(0.55, `rgba(59, 130, 246, ${0.08 * blueStrength})`);
    blueSky.addColorStop(1, 'rgba(59, 130, 246, 0)');
    ctx.fillStyle = blueSky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // ==========================================
  // PASS 3a: MARTIAN DUST STORM VISIBILITY OVERLAY
  // ==========================================
  const stormInt = stormIntensityRef.current;
  const reduceMotionActive = isReduceMotionEnabled();
  if (stormInt > 0.02) {
    const sheltered = isShelteredRef.current;
    const baseAlpha = stormInt * (sheltered ? 0.24 : 0.42);
    ctx.save();
    ctx.fillStyle = `rgba(154, 52, 18, ${baseAlpha})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const pScrX = viewCenterW + (player.x - camRenderX) * cameraScale;
    const pScrY = viewCenterH + (player.y - 12 - camRenderY) * cameraScale;
    const clearR = (sheltered ? 180 : 120) * (cameraScale / 3);
    const outerR = Math.max(canvas.width, canvas.height) * 0.65;
    const dustVig = ctx.createRadialGradient(pScrX, pScrY, clearR * 0.4, pScrX, pScrY, outerR);
    dustVig.addColorStop(0, 'rgba(124, 45, 18, 0)');
    dustVig.addColorStop(0.55, `rgba(124, 45, 18, ${stormInt * (sheltered ? 0.14 : 0.34)})`);
    dustVig.addColorStop(1, `rgba(67, 20, 7, ${stormInt * (sheltered ? 0.28 : 0.62)})`);
    ctx.fillStyle = dustVig;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!reduceMotionActive && stormInt > 0.35) {
      ctx.fillStyle = `rgba(253, 186, 116, ${stormInt * 0.14})`;
      const bandShift = (time * 0.25) % canvas.width;
      for (let b = 0; b < 5; b++) {
        const bx = ((b * 280 - bandShift) % (canvas.width + 260)) - 130;
        const by = (b * 157 + 60) % canvas.height;
        ctx.fillRect(bx, by, 140, 2);
      }
    }
    ctx.restore();
  }

  // ==========================================
  // PASS 3a2: NOCTURNAL HEADLAMP-BEAM GLINT SPARKLES
  // ==========================================
  if (visibleNightGlints.length > 0) {
    for (let i = 0; i < visibleNightGlints.length; i++) {
      const mf = visibleNightGlints[i];
      const gx = viewCenterW + (mf.worldX - camRenderX) * cameraScale;
      const gy = viewCenterH + (mf.worldY - 6 - camRenderY) * cameraScale;
      const shimmer = (Math.sin(time * 0.012 + i * 1.9) + 1) * 0.5;
      ctx.save();
      const grad = ctx.createRadialGradient(gx, gy, 1, gx, gy, 16 * (cameraScale / 3));
      grad.addColorStop(0, `rgba(125, 211, 252, ${0.75 * (0.5 + shimmer * 0.5)})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, 16 * (cameraScale / 3), 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.2;
      const arm = (5 + shimmer * 3) * (cameraScale / 3);
      ctx.beginPath();
      ctx.moveTo(gx - arm, gy);
      ctx.lineTo(gx + arm, gy);
      ctx.moveTo(gx, gy - arm);
      ctx.lineTo(gx, gy + arm);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ==========================================
  // PASS 3a3: METEOR SHOWER (sky streaks, incoming meteors, flashes, fragment glow)
  // ==========================================
  if (meteor.streaks.length > 0 || meteor.impacts.length > 0 || meteor.fragments.length > 0) {
    const toSx = (wx: number) => viewCenterW + (wx - camRenderX) * cameraScale;
    const toSy = (wy: number) => viewCenterH + (wy - camRenderY) * cameraScale;
    ctx.save();
    ctx.lineCap = 'round';
    for (const s of meteor.streaks) {
      const a = Math.max(0, 1 - s.ageS / s.lifeS);
      ctx.strokeStyle = `rgba(254, 243, 199, ${0.75 * a})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(toSx(s.x), toSy(s.y));
      ctx.lineTo(toSx(s.x - s.vx * 0.14), toSy(s.y - s.vy * 0.14));
      ctx.stroke();
    }
    // Meteors on their way down to a planned impact (last 0.9 s)
    for (const im of meteor.impacts) {
      if (im.landed) continue;
      const until = im.impactAtS - meteor.fallElapsedS;
      if (until <= 0 || until > 0.9) continue;
      const hx = im.fragment.worldX + 260 * until;
      const hy = im.fragment.worldY - 8 - 320 * until;
      const grad = ctx.createLinearGradient(toSx(hx), toSy(hy), toSx(hx + 40), toSy(hy - 50));
      grad.addColorStop(0, 'rgba(255, 237, 213, 0.95)');
      grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(toSx(hx), toSy(hy));
      ctx.lineTo(toSx(hx + 40), toSy(hy - 50));
      ctx.stroke();
    }
    for (let i = 0; i < meteor.fragments.length; i++) {
      const f = meteor.fragments[i];
      if (collectedMinorFindIdsRef.current.has(f.item.id)) continue;
      const gx = toSx(f.item.worldX);
      const gy = toSy(f.item.worldY - 6);
      if (f.ageS < 0.45) {
        const k = 1 - f.ageS / 0.45;
        const flash = ctx.createRadialGradient(gx, gy, 1, gx, gy, (reduceMotionActive ? 18 : 46) * k * (cameraScale / 3) + 1);
        flash.addColorStop(0, `rgba(255, 251, 235, ${0.9 * k})`);
        flash.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = flash;
        ctx.beginPath();
        ctx.arc(gx, gy, (reduceMotionActive ? 18 : 46) * k * (cameraScale / 3) + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      // Warm marker glow (readable at night); flickers in the last 10 s before dust buries it
      const ending = f.buriedInS < 10;
      const pulse = (Math.sin(time * (ending ? 0.02 : 0.006) + i * 2.1) + 1) * 0.5;
      const strength = (ending ? 0.6 : 1) * (0.65 + pulse * 0.35);
      const r = 30 * (cameraScale / 3);
      const glow = ctx.createRadialGradient(gx, gy, 1, gx, gy, r);
      glow.addColorStop(0, `rgba(253, 186, 116, ${0.8 * strength})`);
      glow.addColorStop(0.35, `rgba(249, 115, 22, ${0.45 * strength})`);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 247, 237, ${0.85 * strength})`;
      ctx.fillRect(gx - 1.5, gy - 1.5, 3, 3);
    }
    ctx.restore();
  }

  // ==========================================
  // PASS 3a4: OUTPOST LIGHTS (window and beacon stay visible at night)
  // ==========================================
  if (outposts.length > 0 && isNightRender) {
    ctx.save();
    for (let i = 0; i < outposts.length; i++) {
      const op = outposts[i];
      const lx = viewCenterW + (op.worldX - camRenderX) * cameraScale;
      const ly = viewCenterH + (op.worldY - 8 - camRenderY) * cameraScale;
      if (lx < -80 || ly < -80 || lx > canvas.width + 80 || ly > canvas.height + 80) continue;
      const r = 34 * (cameraScale / 3);
      const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, r);
      glow.addColorStop(0, 'rgba(186, 230, 253, 0.45)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();
      if (Math.floor(time / 600 + i) % 2 === 0) {
        const bx = viewCenterW + (op.worldX + 6.5 - camRenderX) * cameraScale;
        const by = viewCenterH + (op.worldY - 23 - camRenderY) * cameraScale;
        ctx.fillStyle = 'rgba(34, 211, 238, 0.9)';
        ctx.beginPath();
        ctx.arc(bx, by, 2.5 * (cameraScale / 3) + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ==========================================
  // PASS 3a5: WEATHER STATION STATUS LIGHTS + REPAIR GAUGE
  // ==========================================
  if (isNightRender && wxStations.length > 0) {
    for (let i = 0; i < wxStations.length; i++) {
      const st = wxStations[i];
      if (!wxRepaired.has(st.id)) continue;
      const lx = viewCenterW + (st.worldX + 2 - camRenderX) * cameraScale;
      const ly = viewCenterH + (st.worldY - 6 - camRenderY) * cameraScale;
      if (lx < -40 || ly < -40 || lx > canvas.width + 40 || ly > canvas.height + 40) continue;
      ctx.fillStyle = 'rgba(34, 197, 94, 0.85)';
      ctx.beginPath();
      ctx.arc(lx, ly, 1.5 * (cameraScale / 3) + 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // PASS 3a6: vista camera lenses and cairn reflectors glint at night so they can be found
  if (isNightRender) {
    for (let i = 0; i < vistas.length; i++) {
      const v = vistas[i];
      if (photographedVistas.has(v.id) || Math.floor(time / 500 + i) % 4 !== 0) continue;
      const lx = viewCenterW + (v.worldX + 2 - camRenderX) * cameraScale;
      const ly = viewCenterH + (v.worldY - 12 - camRenderY) * cameraScale;
      if (lx < -40 || ly < -40 || lx > canvas.width + 40 || ly > canvas.height + 40) continue;
      ctx.fillStyle = 'rgba(125, 211, 252, 0.9)';
      ctx.beginPath();
      ctx.arc(lx, ly, 1.5 * (cameraScale / 3) + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < cairns.length; i++) {
      const cn = cairns[i];
      const lx = viewCenterW + (cn.worldX + 0.5 - camRenderX) * cameraScale;
      const ly = viewCenterH + (cn.worldY - 12 - camRenderY) * cameraScale;
      if (lx < -40 || ly < -40 || lx > canvas.width + 40 || ly > canvas.height + 40) continue;
      ctx.fillStyle = 'rgba(253, 230, 138, 0.75)';
      ctx.beginPath();
      ctx.arc(lx, ly, 1.2 * (cameraScale / 3) + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // PASS 3a7: time-trial gates glow at night (start gates amber, the next gate of a run green)
  if (isNightRender && trialTracks.length > 0) {
    for (const track of trialTracks) {
      const running = trialRun?.trackId === track.id;
      for (let gi = 0; gi < track.gates.length; gi++) {
        const isNext = running && trialRun?.nextGate === gi;
        if (gi !== 0 && !isNext) continue;
        const g = track.gates[gi];
        for (const side of [-10, 11]) {
          const lx = viewCenterW + (g.worldX + side - camRenderX) * cameraScale;
          const ly = viewCenterH + (g.worldY - 10 - camRenderY) * cameraScale;
          if (lx < -40 || ly < -40 || lx > canvas.width + 40 || ly > canvas.height + 40) continue;
          ctx.fillStyle = isNext ? 'rgba(74, 222, 128, 0.9)' : 'rgba(251, 146, 60, 0.85)';
          ctx.beginPath();
          ctx.arc(lx, ly, 1.5 * (cameraScale / 3) + 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const wxRepairState = weatherRepairRef.current;
  if (wxRepairState) {
    const gw = Math.min(220, canvas.width * 0.5);
    const gh = 16;
    const gx = viewCenterW - gw / 2;
    // Below the explorer: NOVA's speech bubble uses the space above
    const gy = viewCenterH + (player.y - camRenderY) * cameraScale + 22 * (cameraScale / 3) + 30;
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(gx - 6, gy - 22, gw + 12, gh + 30);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(gx - 6, gy - 22, gw + 12, gh + 30);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CALIBRATE WIND SENSOR', gx, gy - 9);
    ctx.textAlign = 'right';
    const hitsReq = GAME_CONSTANTS.WEATHER_STATION.HITS_REQUIRED;
    ctx.fillText(`${wxRepairState.hits}/${hitsReq}`, gx + gw, gy - 9);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(gx, gy, gw, gh);
    const flashing = wxRepairState.flashS > 0;
    ctx.fillStyle = flashing && wxRepairState.lastResult === 'miss' ? 'rgba(239, 68, 68, 0.75)' : 'rgba(34, 197, 94, 0.8)';
    ctx.fillRect(gx + wxRepairState.zoneStart * gw, gy, wxRepairState.zoneWidth * gw, gh);
    ctx.fillStyle = flashing ? (wxRepairState.lastResult === 'hit' ? '#bbf7d0' : '#fecaca') : '#f8fafc';
    ctx.fillRect(gx + wxRepairState.needle * gw - 1.5, gy - 3, 3, gh + 6);
    ctx.restore();
  }

  // ==========================================
  // PASS 3b: SONAR RADAR EXPANDING WAVE
  // ==========================================
  if (sonarWaveRef.current && sonarWaveRef.current.active) {
    const sw = sonarWaveRef.current;
    const swScreenX = viewCenterW + (sw.x - camRenderX) * cameraScale;
    const swScreenY = viewCenterH + (sw.y - camRenderY) * cameraScale;
    const progress = sw.radius / sw.maxRadius;
    const waveAlpha = Math.max(0, 1 - progress);

    ctx.save();
    ctx.strokeStyle = `rgba(34, 211, 238, ${waveAlpha * 0.85})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(swScreenX, swScreenY, sw.radius * cameraScale, 0, Math.PI * 2);
    ctx.stroke();

    if (sw.radius > 35) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${waveAlpha * 0.45})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(swScreenX, swScreenY, (sw.radius - 25) * cameraScale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ==========================================
  // PASS 4: HOLOGRAPHIC DIRECTIONAL COMPASS VECTORS
  // ==========================================
  if (activeDrop) {
    const dx = (activeDrop.worldX - camRenderX) * cameraScale;
    const dy = (activeDrop.worldY - camRenderY) * cameraScale;
    const screenX = viewCenterW + dx;
    const screenY = viewCenterH + dy;
    const margin = 46;
    const isOffscreen =
      screenX < margin || screenX > canvas.width - margin || screenY < margin || screenY > canvas.height - margin;
    if (isOffscreen) {
      const angle = Math.atan2(dy, dx);
      const bx = Math.max(margin, Math.min(canvas.width - margin, viewCenterW + Math.cos(angle) * (viewCenterW - margin)));
      const by = Math.max(margin, Math.min(canvas.height - margin, viewCenterH + Math.sin(angle) * (viewCenterH - margin)));
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(angle);
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#ecfdf5';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-5, -6);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const label = `DROP ${activeDrop.distTiles}m`;
      ctx.save();
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      const lw = ctx.measureText(label).width + 8;
      const lx = Math.max(lw / 2 + 8, Math.min(canvas.width - lw / 2 - 8, bx - Math.cos(angle) * 20));
      const ly = Math.max(24, Math.min(canvas.height - 14, by - Math.sin(angle) * 20));
      ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.6)';
      ctx.fillRect(lx - lw / 2, ly - 8, lw, 12);
      ctx.strokeRect(lx - lw / 2, ly - 8, lw, 12);
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText(label, lx, ly + 1);
      ctx.restore();
    }
  }

  const isSignalLocked = completedRef.current.length >= SIGNAL_LOCK_WRECKS_REQUIRED;
  if (mysterySite && isSignalLocked && !isMysteryDiscovered) {
    const dx = (mysterySite.worldX - camRenderX) * cameraScale;
    const dy = (mysterySite.worldY - camRenderY) * cameraScale;
    const screenX = viewCenterW + dx;
    const screenY = viewCenterH + dy;
    const margin = 48;
    const isOffscreen =
      screenX < margin || screenX > canvas.width - margin || screenY < margin || screenY > canvas.height - margin;
    if (isOffscreen) {
      const distTiles = Math.round(Math.hypot(player.x - mysterySite.worldX, player.y - mysterySite.worldY) / 16);
      const angle = Math.atan2(dy, dx);
      const bx = Math.max(margin, Math.min(canvas.width - margin, viewCenterW + Math.cos(angle) * (viewCenterW - margin)));
      const by = Math.max(margin, Math.min(canvas.height - margin, viewCenterH + Math.sin(angle) * (viewCenterH - margin)));
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(angle);
      ctx.fillStyle = '#e879f9';
      ctx.strokeStyle = '#fdf4ff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-5, -6);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const label = `SIGNAL ${distTiles}m`;
      ctx.save();
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      const lw = ctx.measureText(label).width + 8;
      const lx = Math.max(lw / 2 + 8, Math.min(canvas.width - lw / 2 - 8, bx - Math.cos(angle) * 20));
      const ly = Math.max(24, Math.min(canvas.height - 14, by - Math.sin(angle) * 20));
      ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
      ctx.strokeStyle = 'rgba(217, 70, 239, 0.65)';
      ctx.fillRect(lx - lw / 2, ly - 8, lw, 12);
      ctx.strokeRect(lx - lw / 2, ly - 8, lw, 12);
      ctx.fillStyle = '#f5d0fe';
      ctx.fillText(label, lx, ly + 1);
      ctx.restore();
    }
  }

  if (compassTimerRef.current > 0) {
    const uncompleted = equipmentList.filter((e) => !completedRef.current.includes(e.def.id));
    const margin = 55;

    interface EdgePointerItem {
      borderX: number;
      borderY: number;
      angle: number;
      distTiles: number;
      labelText?: string;
      labelW?: number;
      labelH?: number;
      labelX?: number;
      labelY?: number;
    }

    const offscreenPointers: EdgePointerItem[] = [];
    ctx.font = 'bold 9px monospace';

    for (let i = 0; i < uncompleted.length; i++) {
      const eq = uncompleted[i];
      const dx = (eq.worldX - camRenderX) * cameraScale;
      const dy = (eq.worldY - camRenderY) * cameraScale;
      const distTiles = Math.round(Math.hypot(player.x - eq.worldX, player.y - eq.worldY) / 16);

      const screenTargetX = viewCenterW + dx;
      const screenTargetY = viewCenterH + dy;
      const isOffscreen =
        screenTargetX < margin ||
        screenTargetX > canvas.width - margin ||
        screenTargetY < margin ||
        screenTargetY > canvas.height - margin;

      if (isOffscreen) {
        const angle = Math.atan2(dy, dx);
        const borderX = Math.max(margin, Math.min(canvas.width - margin, viewCenterW + Math.cos(angle) * (viewCenterW - margin)));
        const borderY = Math.max(margin, Math.min(canvas.height - margin, viewCenterH + Math.sin(angle) * (viewCenterH - margin)));

        const item: EdgePointerItem = { borderX, borderY, angle, distTiles };

        if (distTiles <= 150) {
          const shortName = eq.def.name.split('(')[0].trim();
          const labelText = `${shortName} [${distTiles}m]`;
          const labelW = ctx.measureText(labelText).width;
          const labelH = 12;

          const inwardDist = 20;
          const inwardX = borderX - Math.cos(angle) * inwardDist;
          const inwardY = borderY - Math.sin(angle) * inwardDist;
          item.labelText = labelText;
          item.labelW = labelW;
          item.labelH = labelH;
          item.labelX = Math.max(labelW / 2 + 10, Math.min(canvas.width - labelW / 2 - 10, inwardX));
          item.labelY = Math.max(22, Math.min(canvas.height - 16, inwardY));
        }

        offscreenPointers.push(item);
      } else {
        ctx.save();
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.5;
        const bPulse = (Math.sin(time * 0.01) + 1) * 3;
        ctx.strokeRect(screenTargetX - 22 - bPulse, screenTargetY - 26 - bPulse, 44 + bPulse * 2, 44 + bPulse * 2);
        ctx.restore();
      }
    }

    const labeledItems = offscreenPointers.filter(
      (p) => p.labelText && p.labelX !== undefined && p.labelY !== undefined,
    );
    for (let pass = 0; pass < 3; pass++) {
      for (let a = 0; a < labeledItems.length; a++) {
        for (let b = a + 1; b < labeledItems.length; b++) {
          const pA = labeledItems[a];
          const pB = labeledItems[b];
          const overlapX = Math.abs(pA.labelX! - pB.labelX!) < (pA.labelW! + pB.labelW!) / 2 + 6;
          const overlapY = Math.abs(pA.labelY! - pB.labelY!) < (pA.labelH! + pB.labelH!) / 2 + 2;

          if (overlapX && overlapY) {
            const reqSeparation = (pA.labelH! + pB.labelH!) / 2 + 2;
            if (pA.labelY! <= pB.labelY!) {
              pA.labelY = Math.max(20, pA.labelY! - reqSeparation / 2);
              pB.labelY = Math.min(canvas.height - 12, pB.labelY! + reqSeparation / 2);
            } else {
              pB.labelY = Math.max(20, pB.labelY! - reqSeparation / 2);
              pA.labelY = Math.min(canvas.height - 12, pA.labelY! + reqSeparation / 2);
            }
          }
        }
      }
    }

    lastCompassPointersRef.current = labeledItems.map((item) => ({
      labelText: item.labelText,
      x: item.labelX,
      y: item.labelY,
      w: item.labelW,
      h: item.labelH,
      distTiles: item.distTiles,
    }));

    for (const p of offscreenPointers) {
      ctx.save();
      ctx.translate(p.borderX, p.borderY);
      ctx.rotate(p.angle);
      ctx.fillStyle = '#06b6d4';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-6, -7);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const p of labeledItems) {
      if (p.labelText && p.labelX !== undefined && p.labelY !== undefined && p.labelW !== undefined) {
        ctx.save();
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.4)';
        ctx.lineWidth = 1;
        const bgW = p.labelW + 8;
        const bgH = 13;
        ctx.fillRect(p.labelX - bgW / 2, p.labelY - 9, bgW, bgH);
        ctx.strokeRect(p.labelX - bgW / 2, p.labelY - 9, bgW, bgH);
        ctx.fillStyle = '#22d3ee';
        ctx.fillText(p.labelText, p.labelX, p.labelY + 1);
        ctx.restore();
      }
    }
  }

  // Reveal fog of war around player
  const minimapLvl =
    typeof upgradesRef.current.minimap === 'number'
      ? upgradesRef.current.minimap
      : upgradesRef.current.minimap
        ? 1
        : 0;
  const currentReveal =
    minimapLvl === 0
      ? REVEAL_RADIUS_TILES
      : GAME_CONSTANTS.SONAR.MINIMAP_REVEAL_TILES[minimapLvl] ?? REVEAL_RADIUS_TILES;
  fogRef.current.revealArea(currentTileX, currentTileY, currentReveal);
  if (droneState.phase !== 'docked') {
    fogRef.current.revealArea(
      Math.floor(droneState.x / 16),
      Math.floor(droneState.y / 16),
      update.droneRevealRadiusTiles,
    );
  }

  // Render Sonar Sample Glints
  if (sampleGlintTimerRef.current > 0) {
    const samples = samplesListRef.current;
    const scanLvl =
      typeof upgradesRef.current.scan === 'number'
        ? upgradesRef.current.scan
        : upgradesRef.current.scan
          ? 1
          : 0;
    const currentScanRadius = GAME_CONSTANTS.SONAR.RADIUS_PX[scanLvl] ?? GAME_CONSTANTS.SONAR.RADIUS_PX[0];
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (collectedSamplesRef.current.includes(s.id)) continue;
      if (Math.hypot(player.x - s.worldX, player.y - s.worldY) <= currentScanRadius) {
        const sx = viewCenterW + (s.worldX - camRenderX) * cameraScale;
        const sy = viewCenterH + (s.worldY - 8 - camRenderY) * cameraScale;
        const shimmer = (Math.sin(time * 0.015 + i * 2) + 1) * 0.5;

        ctx.save();
        const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 22 * (cameraScale / 3));
        grad.addColorStop(0, `rgba(34, 211, 238, ${0.9 * shimmer})`);
        grad.addColorStop(0.5, `rgba(56, 189, 248, ${0.4 * shimmer})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, 22 * (cameraScale / 3), 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        const arm = (8 + shimmer * 4) * (cameraScale / 3);
        ctx.beginPath();
        ctx.moveTo(sx - arm, sy);
        ctx.lineTo(sx + arm, sy);
        ctx.moveTo(sx, sy - arm);
        ctx.lineTo(sx, sy + arm);
        ctx.stroke();

        ctx.font = 'bold 9px monospace';
        ctx.fillStyle = '#22d3ee';
        ctx.textAlign = 'center';
        const catLabel = (s.def.category === 'fossil' ? 'Mineral' : s.def.category).toUpperCase();
        ctx.fillText(`★ ${catLabel}`, sx, sy - 14);
        ctx.restore();
      }
    }
  }

  const droneRadarCtx: DroneMinimapContext | null =
    droneState.phase !== 'docked'
      ? {
          x: droneState.x,
          y: droneState.y,
          phase: droneState.phase,
          revealRadiusTiles: update.droneRevealRadiusTiles,
          collectedMinorFindIds: collectedMinorFindIdsRef.current,
          storySpots: storySpotsListRef.current,
          discoveredStorySpotIds: discoveredStorySpotIdsRef.current,
          isNight: isNightRender,
        }
      : null;

  const mysterySiteCtx = mysterySite
    ? {
        tileX: mysterySite.tileX,
        tileY: mysterySite.tileY,
        locked: isSignalLocked,
        discovered: isMysteryDiscovered,
      }
    : null;

  const roverRadarCtx: RoverMinimapContext | null = roverState.unlocked
    ? {
        unlocked: true,
        x: roverState.x,
        y: roverState.y,
        isDriving: roverState.isDriving,
        batteryPct: Math.round(Math.max(0, Math.min(100, roverState.battery))),
      }
    : null;

  // Render HUD Circular Minimap
  if (minimapCanvasRef.current) {
    const mCtx = minimapCanvasRef.current.getContext('2d');
    if (mCtx) {
      minimapRendererRef.current.renderHudMinimap(
        mCtx,
        world,
        fogRef.current,
        player.x,
        player.y,
        player.facing,
        ship.x,
        ship.y,
        equipmentList,
        completedRef.current,
        time,
        samplesListRef.current,
        collectedSamplesRef.current,
        sampleGlintTimerRef.current > 0,
        landmarksListRef.current,
        discoveredLandmarksRef.current,
        activeDrop,
        stormIntensityRef.current,
        reduceMotionActive,
        droneRadarCtx,
        mysterySiteCtx,
        roverRadarCtx,
        fieldSites,
        meteor.fragments,
        outposts,
        { stations: wxStations, repairedIds: wxRepaired },
        {
          cairns,
          vistas,
          photographedIds: photographedVistas,
          trialStarts: trialTracks.map((t) => t.gates[0]),
          lavaTubes,
          nextTrialGate: trialRun ? trialTracks.find((t) => t.id === trialRun.trackId)?.gates[trialRun.nextGate] ?? null : null,
        },
      );
    }
  }

  // Render Enlarged Full Map Overlay if open
  if (isMapOpenRef.current && overlayCanvasRef.current) {
    const oCtx = overlayCanvasRef.current.getContext('2d');
    if (oCtx) {
      minimapRendererRef.current.renderOverlayMap(
        oCtx,
        world,
        fogRef.current,
        player.x,
        player.y,
        player.facing,
        ship.x,
        ship.y,
        equipmentList,
        completedRef.current,
        time,
        samplesListRef.current,
        collectedSamplesRef.current,
        sampleGlintTimerRef.current > 0,
        landmarksListRef.current,
        discoveredLandmarksRef.current,
        activeDrop,
        stormIntensityRef.current,
        reduceMotionActive,
        droneRadarCtx,
        mysterySiteCtx,
        roverRadarCtx,
        fieldSites,
        meteor.fragments,
        outposts,
        { stations: wxStations, repairedIds: wxRepaired },
        {
          cairns,
          vistas,
          photographedIds: photographedVistas,
          trialStarts: trialTracks.map((t) => t.gates[0]),
          lavaTubes,
          nextTrialGate: trialRun ? trialTracks.find((t) => t.id === trialRun.trackId)?.gates[trialRun.nextGate] ?? null : null,
        },
      );
    }
  }

  // Update Nova speech bubble position smoothly
  if (novaBubbleElementRef.current) {
    const nx = viewCenterW + (snapX(nova.x) - camRenderX) * cameraScale;
    const ny = viewCenterH + (nova.y - 24 - camRenderY) * cameraScale;
    novaBubbleElementRef.current.style.transform = `translate3d(${Math.round(nx)}px, ${Math.round(ny)}px, 0)`;
  }

  if (showDebug) {
    setDebugInfo({
      fps: currentFps,
      seed,
      tileX: currentTileX,
      tileY: currentTileY,
      biome: biomeType,
      chunksLoaded: (maxCx - minCx + 1) * (maxCy - minCy + 1),
      playerFacing: player.facing,
      playerSprite: debugSpritesRef.current.playerSprite,
      novaFacing: nova.facing,
      novaSprite: debugSpritesRef.current.novaSprite,
      heldKeysList: Array.from(heldKeysRef.current).join(', ') || 'none',
      exploredTiles: fogRef.current.getExploredTilesCount(),
      exploredChunks: fogRef.current.getExploredChunksCount(),
      viewRadius: MINIMAP_VIEW_RADIUS,
      revealRadius: REVEAL_RADIUS_TILES,
    });
  }
}
