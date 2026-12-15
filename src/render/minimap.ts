/**
 * Circular Minimap & Compact Fog-of-War System
 * North-up radar view, 128-byte per chunk bitset fog of war, and offscreen canvas caching.
 */

import { WorldChunkManager, TILE_SIZE } from '../world/chunk';
import { PlacedEquipment, PlacedSample, PlacedLandmark, PlacedStorySpot } from '../world/placement';
import { BiomeType } from '../world/biomes';
import type { DronePhase } from '../components/world/drone';

export interface DroneMinimapContext {
  x: number;
  y: number;
  phase: DronePhase;
  revealRadiusTiles: number;
  collectedMinorFindIds: Set<string>;
  storySpots: PlacedStorySpot[];
  discoveredStorySpotIds: string[];
  isNight: boolean;
}

/** Field-site state for map markers (IDs only; positions come from the chunks). */
export interface FieldSitesMinimapContext {
  revealedO2CacheIds: ReadonlySet<string>;
  openedO2CacheIds: ReadonlySet<string>;
  scannedSurveySiteIds: ReadonlySet<string>;
}

/** Weather stations on the map: explored ones amber, repaired ones green. */
export interface WeatherStationsMinimapContext {
  stations: readonly { id: string; tileX: number; tileY: number }[];
  repairedIds: ReadonlySet<string>;
}

/** Player-built cairns (numbered, pinned to the map edge) and vistas (explored or photographed). */
export interface WaypointsMinimapContext {
  cairns: readonly { tileX: number; tileY: number }[];
  vistas: readonly { id: string; tileX: number; tileY: number }[];
  photographedIds: ReadonlySet<string>;
  /** Start/finish gates of the rover courses (shown once explored). */
  trialStarts?: readonly { tileX: number; tileY: number }[];
  /** Lava tube entrances (shown once explored). */
  lavaTubes?: readonly { tileX: number; tileY: number }[];
  /** During a run: the gate to drive through next (always shown, pinned to the edge). */
  nextTrialGate?: { tileX: number; tileY: number } | null;
}

/** A fresh meteorite fragment on the ground (map pip). */
export interface MeteorFragmentMarker {
  item: { tileX: number; tileY: number };
}

export interface MysterySiteMinimapContext {
  tileX: number;
  tileY: number;
  locked: boolean;
  discovered: boolean;
}

export interface RoverMinimapContext {
  unlocked: boolean;
  x: number;
  y: number;
  isDriving: boolean;
  batteryPct: number;
}

export const MINIMAP_VIEW_RADIUS = 36;   // Tiles visible in circular HUD radar
export const OVERLAY_VIEW_RADIUS = 110;  // Tiles visible in full map overlay
export const REVEAL_RADIUS_TILES = 18;   // Tiles revealed around player
export const SIGNAL_RANGE_TILES = 45;    // Max distance for faint unrevealed equipment signal blip
export const ENABLE_SIGNAL_BLIP = true;  // Toggle for proximity signal blip

// Biome map pixel colors (8-bit palette)
export const MINIMAP_BIOME_COLORS: Record<BiomeType, string> = {
  rocky: '#a8432b',      // Mars Regolith ochre
  desert: '#d99d57',     // Golden dune sand
  grassland: '#6c2e12',  // Sedimentary clay basin
  snow: '#dff0f8',       // Polar cryo ice
  water: '#1d4ed8',      // Deep basin water (impassable)
};

export interface SerializedFogOfWar {
  version: number;
  revealedCount: number;
  chunks: Record<string, string>; // base64 encoded 128-byte Uint8Array
}

/**
 * High-performance 128-byte per chunk bitset Fog of War
 * 32x32 tiles = 1024 tiles = 128 bytes per chunk.
 */
export class FogOfWarSystem {
  private chunks: Map<string, Uint8Array> = new Map();
  private dirtyChunks: Set<string> = new Set();
  private exploredCount = 0;

  constructor() {}

  public getChunkKey(cx: number, cy: number): string {
    return `${cx},${cy}`;
  }

  public isExplored(tileX: number, tileY: number): boolean {
    const cx = Math.floor(tileX / 32);
    const cy = Math.floor(tileY / 32);
    const bitset = this.chunks.get(this.getChunkKey(cx, cy));
    if (!bitset) return false;

    const lx = ((tileX % 32) + 32) % 32;
    const ly = ((tileY % 32) + 32) % 32;
    const bitIdx = ly * 32 + lx;
    const byteIdx = bitIdx >> 3;
    const mask = 1 << (bitIdx & 7);

    return (bitset[byteIdx] & mask) !== 0;
  }

  /**
   * Reveals a circle of tiles around player
   * Returns true if any new tiles were revealed
   */
  public revealArea(centerTileX: number, centerTileY: number, radius = REVEAL_RADIUS_TILES): boolean {
    let newlyRevealed = false;
    const r2 = radius * radius;

    for (let dy = -radius; dy <= radius; dy++) {
      const dy2 = dy * dy;
      const ty = centerTileY + dy;
      const cy = Math.floor(ty / 32);
      const ly = ((ty % 32) + 32) % 32;

      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy2 <= r2) {
          const tx = centerTileX + dx;
          const cx = Math.floor(tx / 32);
          const lx = ((tx % 32) + 32) % 32;
          const key = this.getChunkKey(cx, cy);

          let bitset = this.chunks.get(key);
          if (!bitset) {
            bitset = new Uint8Array(128);
            this.chunks.set(key, bitset);
          }

          const bitIdx = ly * 32 + lx;
          const byteIdx = bitIdx >> 3;
          const mask = 1 << (bitIdx & 7);

          if ((bitset[byteIdx] & mask) === 0) {
            bitset[byteIdx] |= mask;
            this.exploredCount++;
            this.dirtyChunks.add(key);
            newlyRevealed = true;
          }
        }
      }
    }

    return newlyRevealed;
  }

  public getExploredTilesCount(): number {
    return this.exploredCount;
  }

  public getExploredChunksCount(): number {
    return this.chunks.size;
  }

  /**
   * Compact serialization for save game storage
   */
  public serialize(): SerializedFogOfWar {
    const serializedChunks: Record<string, string> = {};
    for (const [key, bitset] of this.chunks.entries()) {
      let binary = '';
      for (let i = 0; i < bitset.length; i++) {
        binary += String.fromCharCode(bitset[i]);
      }
      serializedChunks[key] = btoa(binary);
    }

    return {
      version: 1,
      revealedCount: this.exploredCount,
      chunks: serializedChunks,
    };
  }

  /**
   * Restore explored fog of war from saved data
   */
  public deserialize(data: SerializedFogOfWar): void {
    this.chunks.clear();
    this.dirtyChunks.clear();
    if (!data) return;
    this.exploredCount = data.revealedCount || 0;

    if (data.chunks && typeof data.chunks === 'object') {
      for (const [key, base64] of Object.entries(data.chunks)) {
        try {
          const binary = atob(base64);
          const bitset = new Uint8Array(128);
          for (let i = 0; i < binary.length && i < 128; i++) {
            bitset[i] = binary.charCodeAt(i);
          }
          this.chunks.set(key, bitset);
          this.dirtyChunks.add(key);
        } catch (err) {
          console.warn(`[FogOfWar] Failed to deserialize chunk ${key}:`, err);
        }
      }
    }
  }
}

/**
 * Circular Minimap & Map Overlay Renderer
 */
export class MinimapRenderer {
  private hudCanvas: HTMLCanvasElement;
  private hudCtx: CanvasRenderingContext2D | null;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D | null;

  private lastHudPlayerTileX = -999999;
  private lastHudPlayerTileY = -999999;
  private lastHudUpdateTime = 0;

  private lastOverlayPlayerTileX = -999999;
  private lastOverlayPlayerTileY = -999999;
  private lastOverlayUpdateTime = 0;

  constructor() {
    this.hudCanvas = document.createElement('canvas');
    this.hudCanvas.width = 150;
    this.hudCanvas.height = 150;
    this.hudCtx = this.hudCanvas.getContext('2d', { alpha: true });
    if (this.hudCtx) this.hudCtx.imageSmoothingEnabled = false;

    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.width = 440;
    this.overlayCanvas.height = 440;
    this.overlayCtx = this.overlayCanvas.getContext('2d', { alpha: true });
    if (this.overlayCtx) this.overlayCtx.imageSmoothingEnabled = false;
  }

  /**
   * Renders the terrain & fog onto the offscreen HUD canvas (throttled)
   */
  private updateHudOffscreen(
    world: WorldChunkManager,
    fog: FogOfWarSystem,
    playerTileX: number,
    playerTileY: number
  ): void {
    const ctx = this.hudCtx;
    if (!ctx) return;

    const size = 150;
    const center = size / 2; // 75
    const radius = 72;
    const viewRadius = MINIMAP_VIEW_RADIUS;
    const scale = radius / viewRadius; // pixels per tile (~2px)

    ctx.clearRect(0, 0, size, size);

    // Save and apply circular clip
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.clip();

    // Dark void background for unexplored fog
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, size, size);

    // Draw explored tiles within view radius
    for (let dy = -viewRadius; dy <= viewRadius; dy++) {
      const ty = playerTileY + dy;
      const screenY = Math.round(center + dy * scale);

      for (let dx = -viewRadius; dx <= viewRadius; dx++) {
        const tx = playerTileX + dx;
        const screenX = Math.round(center + dx * scale);

        // Distance from center check
        if (dx * dx + dy * dy <= viewRadius * viewRadius) {
          if (fog.isExplored(tx, ty)) {
            const biome = world.getTileBiome(tx, ty);
            const prop = world.getPropAt(tx, ty);

            if (prop && prop.blocksMovement) {
              ctx.fillStyle = '#261208'; // Dark obstacle shade
            } else {
              ctx.fillStyle = MINIMAP_BIOME_COLORS[biome] || '#a8432b';
            }

            // Draw 2x2 px tile block
            const tilePixelSize = Math.max(2, Math.ceil(scale));
            ctx.fillRect(screenX, screenY, tilePixelSize, tilePixelSize);
          }
        }
      }
    }

    // Soft fog edge radial shadow
    const grad = ctx.createRadialGradient(center, center, radius * 0.75, center, center, radius);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(7, 10, 18, 0.65)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.restore();
  }

  /**
   * Render Round Minimap to target canvas (60 FPS safe with cached terrain)
   */
  public renderHudMinimap(
    targetCtx: CanvasRenderingContext2D,
    world: WorldChunkManager,
    fog: FogOfWarSystem,
    playerX: number,
    playerY: number,
    playerFacing: 'up' | 'down' | 'left' | 'right',
    shipX: number,
    shipY: number,
    equipmentList: PlacedEquipment[],
    completedIds: string[],
    time: number,
    samples?: PlacedSample[],
    collectedSampleIds?: string[],
    revealedSampleGlints?: boolean,
    landmarks?: PlacedLandmark[],
    discoveredLandmarkIds?: string[],
    supplyDrop?: { tileX: number; tileY: number } | null,
    stormIntensity?: number,
    reduceMotion?: boolean,
    drone?: DroneMinimapContext | null,
    mysterySite?: MysterySiteMinimapContext | null,
    rover?: RoverMinimapContext | null,
    fieldSites?: FieldSitesMinimapContext | null,
    meteorFragments?: readonly MeteorFragmentMarker[] | null,
    outposts?: readonly { tileX: number; tileY: number }[] | null,
    weatherStations?: WeatherStationsMinimapContext | null,
    waypoints?: WaypointsMinimapContext | null
  ): void {
    const playerTileX = Math.floor(playerX / TILE_SIZE);
    const playerTileY = Math.floor(playerY / TILE_SIZE);
    const now = performance.now();

    // Check if offscreen cache needs redraw (tile crossed OR 100ms elapsed)
    if (
      playerTileX !== this.lastHudPlayerTileX ||
      playerTileY !== this.lastHudPlayerTileY ||
      now - this.lastHudUpdateTime > 100
    ) {
      this.updateHudOffscreen(world, fog, playerTileX, playerTileY);
      this.lastHudPlayerTileX = playerTileX;
      this.lastHudPlayerTileY = playerTileY;
      this.lastHudUpdateTime = now;
    }

    const size = 150;
    const center = size / 2;
    const radius = 72;
    const scale = radius / MINIMAP_VIEW_RADIUS;

    targetCtx.save();
    targetCtx.imageSmoothingEnabled = false;

    // 1. Draw cached terrain & fog
    targetCtx.drawImage(this.hudCanvas, 0, 0);

    // Clip markers to inside radar circle
    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.arc(center, center, radius - 1, 0, Math.PI * 2);
    targetCtx.clip();

    // 2. Equipment Markers & Signal Blips
    for (let i = 0; i < equipmentList.length; i++) {
      const eq = equipmentList[i];
      const isDone = completedIds.includes(eq.def.id);
      const isRevealed = fog.isExplored(eq.tileX, eq.tileY);

      const dx = eq.tileX - playerTileX;
      const dy = eq.tileY - playerTileY;
      const distTiles = Math.hypot(dx, dy);

      if (isRevealed && distTiles <= MINIMAP_VIEW_RADIUS) {
        // Explored Equipment Pin
        const mx = center + dx * scale;
        const my = center + dy * scale;

        if (isDone) {
          // Completed: dim hollow grey/green marker
          targetCtx.fillStyle = '#64748b';
          targetCtx.fillRect(mx - 2, my - 2, 4, 4);
          targetCtx.fillStyle = '#22c55e';
          targetCtx.fillRect(mx - 1, my - 1, 2, 2);
        } else {
          // Available: bright golden diamond with pulsing ping
          const pulse = (Math.sin(time * 0.008 + i) + 1) * 0.5;
          targetCtx.fillStyle = `rgba(245, 158, 11, ${0.4 + pulse * 0.6})`;
          targetCtx.beginPath();
          targetCtx.arc(mx, my, 3 + pulse * 2, 0, Math.PI * 2);
          targetCtx.fill();

          targetCtx.fillStyle = '#fbbf24';
          targetCtx.fillRect(mx - 2, my - 2, 4, 4);
          targetCtx.fillStyle = '#ffffff';
          targetCtx.fillRect(mx - 1, my - 1, 2, 2);
        }
      } else if (!isRevealed && !isDone && ENABLE_SIGNAL_BLIP && distTiles <= SIGNAL_RANGE_TILES) {
        // Faint Proximity Signal Blip for Unexplored Equipment
        const clampedDist = Math.min(distTiles, MINIMAP_VIEW_RADIUS - 6);
        const angle = Math.atan2(dy, dx);
        const bx = center + Math.cos(angle) * clampedDist * scale;
        const by = center + Math.sin(angle) * clampedDist * scale;

        const pulse = (Math.sin(time * 0.006 + i * 2) + 1) * 0.5;
        if (pulse > 0.3) {
          targetCtx.fillStyle = `rgba(249, 115, 22, ${pulse * 0.7})`;
          targetCtx.font = 'bold 9px monospace';
          targetCtx.textAlign = 'center';
          targetCtx.textBaseline = 'middle';
          targetCtx.fillText('?', bx, by);
        }
      }
    }

    // 2b. Science Sample Glint Dots (revealed for ~6s by Sonar Scan)
    if (revealedSampleGlints && samples) {
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        if (collectedSampleIds && collectedSampleIds.includes(s.id)) continue;
        const dx = s.tileX - playerTileX;
        const dy = s.tileY - playerTileY;
        const distTiles = Math.hypot(dx, dy);
        if (distTiles <= MINIMAP_VIEW_RADIUS) {
          const mx = center + dx * scale;
          const my = center + dy * scale;
          const pulse = (Math.sin(time * 0.015 + i * 2) + 1) * 0.5;
          targetCtx.fillStyle = `rgba(34, 211, 238, ${0.7 + pulse * 0.3})`;
          targetCtx.beginPath();
          targetCtx.arc(mx, my, 2.5, 0, Math.PI * 2);
          targetCtx.fill();
        }
      }
    }

    // 2c. Discovered Natural Landmarks
    if (landmarks && discoveredLandmarkIds) {
      for (const lm of landmarks) {
        if (!discoveredLandmarkIds.includes(lm.id)) continue;
        const dx = lm.tileX - playerTileX;
        const dy = lm.tileY - playerTileY;
        const distTiles = Math.hypot(dx, dy);
        if (distTiles <= MINIMAP_VIEW_RADIUS - 2) {
          const mx = center + dx * scale;
          const my = center + dy * scale;
          targetCtx.save();
          targetCtx.fillStyle = lm.def.iconColor || '#fbbf24';
          targetCtx.strokeStyle = '#ffffff';
          targetCtx.lineWidth = 1;
          targetCtx.beginPath();
          targetCtx.moveTo(mx, my - 4.5);
          targetCtx.lineTo(mx + 4, my);
          targetCtx.lineTo(mx, my + 4.5);
          targetCtx.lineTo(mx - 4, my);
          targetCtx.closePath();
          targetCtx.fill();
          targetCtx.stroke();
          targetCtx.restore();
        }
      }
    }

    // 2d. Active Orbital Supply Drop Marker (HUD Minimap)
    if (supplyDrop) {
      const dx = supplyDrop.tileX - playerTileX;
      const dy = supplyDrop.tileY - playerTileY;
      const distTiles = Math.hypot(dx, dy);
      const pulse = (Math.sin(time * 0.012) + 1) * 0.5;
      if (distTiles <= MINIMAP_VIEW_RADIUS - 3) {
        const mx = center + dx * scale;
        const my = center + dy * scale;
        targetCtx.fillStyle = `rgba(16, 185, 129, ${0.35 + pulse * 0.55})`;
        targetCtx.beginPath();
        targetCtx.arc(mx, my, 4 + pulse * 3, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = '#34d399';
        targetCtx.fillRect(mx - 2, my - 2, 4, 4);
        targetCtx.fillStyle = '#ffffff';
        targetCtx.fillRect(mx - 1, my - 1, 2, 2);
      } else {
        const angle = Math.atan2(dy, dx);
        const edgeR = radius - 8;
        const ex = center + Math.cos(angle) * edgeR;
        const ey = center + Math.sin(angle) * edgeR;
        targetCtx.save();
        targetCtx.translate(ex, ey);
        targetCtx.rotate(angle);
        targetCtx.fillStyle = pulse > 0.35 ? '#34d399' : '#6ee7b7';
        targetCtx.beginPath();
        targetCtx.moveTo(5, 0);
        targetCtx.lineTo(-4, -3.5);
        targetCtx.lineTo(-4, 3.5);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.restore();
      }
    }

    // 2d2. Locked Mystery Signal Beacon (unlocked after 6 wrecks)
    if (mysterySite && (mysterySite.locked || mysterySite.discovered)) {
      const dx = mysterySite.tileX - playerTileX;
      const dy = mysterySite.tileY - playerTileY;
      const distTiles = Math.hypot(dx, dy);
      const pulse = (Math.sin(time * 0.01) + 1) * 0.5;
      if (distTiles <= MINIMAP_VIEW_RADIUS - 3) {
        const mx = center + dx * scale;
        const my = center + dy * scale;
        targetCtx.fillStyle = mysterySite.discovered
          ? 'rgba(52, 211, 153, 0.4)'
          : `rgba(217, 70, 239, ${0.35 + pulse * 0.55})`;
        targetCtx.beginPath();
        targetCtx.arc(mx, my, 4 + pulse * 3, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = mysterySite.discovered ? '#34d399' : '#e879f9';
        targetCtx.fillRect(mx - 2, my - 2, 4, 4);
      } else {
        const angle = Math.atan2(dy, dx);
        const edgeR = radius - 8;
        const ex = center + Math.cos(angle) * edgeR;
        const ey = center + Math.sin(angle) * edgeR;
        targetCtx.save();
        targetCtx.translate(ex, ey);
        targetCtx.rotate(angle);
        targetCtx.fillStyle = mysterySite.discovered ? '#34d399' : pulse > 0.35 ? '#f0abfc' : '#c026d3';
        targetCtx.beginPath();
        targetCtx.moveTo(5.5, 0);
        targetCtx.lineTo(-4, -3.5);
        targetCtx.lineTo(-4, 3.5);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.restore();
      }
    }

    // 3. Spaceship Marker
    const shipTileX = Math.floor(shipX / TILE_SIZE);
    const shipTileY = Math.floor(shipY / TILE_SIZE);
    const shipDx = shipTileX - playerTileX;
    const shipDy = shipTileY - playerTileY;
    const shipDist = Math.hypot(shipDx, shipDy);
    const isShipRevealed = fog.isExplored(shipTileX, shipTileY);
    const allPartsFound = completedIds.length >= 8;

    // Show ship if revealed OR if all parts found (so player can always return)
    if (isShipRevealed || allPartsFound) {
      if (shipDist <= MINIMAP_VIEW_RADIUS - 4) {
        // Inside view radius: Blue shuttle icon with celebration pulse when all parts found
        const sx = center + shipDx * scale;
        const sy = center + shipDy * scale;

        if (allPartsFound) {
          const pulse = (Math.sin(time * 0.009) + 1) * 0.5;
          targetCtx.fillStyle = `rgba(56, 189, 248, ${0.3 + pulse * 0.6})`;
          targetCtx.beginPath();
          targetCtx.arc(sx, sy, 6 + pulse * 5, 0, Math.PI * 2);
          targetCtx.fill();

          targetCtx.fillStyle = `rgba(245, 158, 11, ${0.4 + pulse * 0.5})`;
          targetCtx.beginPath();
          targetCtx.arc(sx, sy, 4 + pulse * 2, 0, Math.PI * 2);
          targetCtx.fill();
        }

        targetCtx.fillStyle = allPartsFound ? '#38bdf8' : '#38bdf8';
        targetCtx.beginPath();
        targetCtx.arc(sx, sy, 3.5, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = '#ffffff';
        targetCtx.fillRect(sx - 1, sy - 1, 2, 2);
      } else {
        // Outside view radius: Edge pointer arrow pointing towards ship
        const angle = Math.atan2(shipDy, shipDx);
        const edgeR = radius - 8;
        const ex = center + Math.cos(angle) * edgeR;
        const ey = center + Math.sin(angle) * edgeR;

        targetCtx.save();
        targetCtx.translate(ex, ey);
        targetCtx.rotate(angle);

        if (allPartsFound) {
          const pulse = (Math.sin(time * 0.01) + 1) * 0.5;
          targetCtx.fillStyle = pulse > 0.4 ? '#fbbf24' : '#38bdf8';
        } else {
          targetCtx.fillStyle = '#38bdf8';
        }

        targetCtx.beginPath();
        targetCtx.moveTo(5, 0);
        targetCtx.lineTo(-4, -3.5);
        targetCtx.lineTo(-4, 3.5);
        targetCtx.closePath();
        targetCtx.fill();
        targetCtx.restore();
      }
    }

    // 4. Player Marker (Center Arrow pointing in facing direction)
    targetCtx.save();
    targetCtx.translate(center, center);

    let rot = 0;
    if (playerFacing === 'right') rot = Math.PI / 2;
    else if (playerFacing === 'down') rot = Math.PI;
    else if (playerFacing === 'left') rot = -Math.PI / 2;

    targetCtx.rotate(rot);

    // Directional chevron
    targetCtx.fillStyle = '#06b6d4';
    targetCtx.beginPath();
    targetCtx.moveTo(0, -6);
    targetCtx.lineTo(4, 4);
    targetCtx.lineTo(0, 2);
    targetCtx.lineTo(-4, 4);
    targetCtx.closePath();
    targetCtx.fill();

    // Center white dot
    targetCtx.fillStyle = '#ffffff';
    targetCtx.fillRect(-1, -1, 2, 2);
    targetCtx.restore();

    // 4a. Scout Drone Scanner Ring & Revealed Finds/Story Spots/Samples
    if (drone && drone.phase !== 'docked') {
      this.renderDroneOverlay(
        targetCtx,
        world,
        playerTileX,
        playerTileY,
        center,
        scale,
        MINIMAP_VIEW_RADIUS,
        time,
        drone,
        samples,
        collectedSampleIds,
        false,
      );
    }

    // 4a-field. Revealed O2 caches & unscanned survey beacons
    if (fieldSites) {
      this.renderFieldSiteMarkers(targetCtx, world, fog, playerTileX, playerTileY, center, scale, MINIMAP_VIEW_RADIUS, fieldSites, false);
    }
    if (meteorFragments && meteorFragments.length > 0) {
      this.renderMeteorMarkers(targetCtx, playerTileX, playerTileY, center, scale, MINIMAP_VIEW_RADIUS, meteorFragments, time, false);
    }
    if (outposts && outposts.length > 0) {
      this.renderOutpostMarkers(targetCtx, playerTileX, playerTileY, center, scale, MINIMAP_VIEW_RADIUS, outposts, false);
    }
    if (weatherStations && weatherStations.stations.length > 0) {
      this.renderWeatherStationMarkers(targetCtx, fog, playerTileX, playerTileY, center, scale, MINIMAP_VIEW_RADIUS, weatherStations, false);
    }
    if (waypoints) {
      this.renderWaypointMarkers(targetCtx, fog, playerTileX, playerTileY, center, scale, MINIMAP_VIEW_RADIUS, waypoints, false);
    }

    // 4a-rover. Unlocked Mars LRV Rover Marker & Battery Status
    if (rover?.unlocked) {
      this.renderRoverMarker(targetCtx, playerTileX, playerTileY, center, radius, scale, rover, false);
    }

    // 4b. Martian Dust Storm Radio Interference / Fuzz
    if (stormIntensity && stormIntensity > 0.05) {
      const fuzzAlpha = Math.min(0.68, stormIntensity * 0.65);
      targetCtx.fillStyle = `rgba(180, 83, 9, ${fuzzAlpha * 0.55})`;
      targetCtx.fillRect(0, 0, size, size);
      const stepY = reduceMotion ? 8 : 5;
      const phase = reduceMotion ? 0 : Math.floor(time * 0.04);
      targetCtx.fillStyle = `rgba(253, 186, 116, ${fuzzAlpha * 0.45})`;
      for (let sy = 4; sy < size - 4; sy += stepY) {
        const bandOffset = ((sy * 17 + phase * 13) % 29) - 14;
        if (((sy + phase) % 3) === 0) {
          targetCtx.fillRect(Math.max(4, 16 + bandOffset), sy, size - 32, 1.5);
        }
      }
      if (!reduceMotion) {
        targetCtx.fillStyle = `rgba(254, 215, 170, ${fuzzAlpha * 0.5})`;
        for (let k = 0; k < 28; k++) {
          const sx = ((k * 73 + phase * 37) % (size - 16)) + 8;
          const sy = ((k * 41 + phase * 19) % (size - 16)) + 8;
          targetCtx.fillRect(sx, sy, 2, 2);
        }
      }
    }

    targetCtx.restore(); // Restore clip

    // 5. Decorative Sci-Fi Circular Frame & Bezel
    targetCtx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    targetCtx.lineWidth = 4;
    targetCtx.beginPath();
    targetCtx.arc(center, center, radius + 1, 0, Math.PI * 2);
    targetCtx.stroke();

    targetCtx.strokeStyle = '#06b6d4';
    targetCtx.lineWidth = 1.5;
    targetCtx.beginPath();
    targetCtx.arc(center, center, radius, 0, Math.PI * 2);
    targetCtx.stroke();

    // Cardinal North tick and label
    targetCtx.fillStyle = '#f43f5e';
    targetCtx.font = 'bold 8px monospace';
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'top';
    targetCtx.fillText('N', center, 3);

    // Subtle tick marks at East, South, West
    targetCtx.fillStyle = '#64748b';
    targetCtx.fillRect(size - 6, center - 1, 4, 2); // E
    targetCtx.fillRect(center - 1, size - 6, 2, 4); // S
    targetCtx.fillRect(2, center - 1, 4, 2);        // W

    targetCtx.restore();
  }

  /**
   * Renders the terrain & fog onto the offscreen Full Map Overlay canvas (throttled)
   */
  private updateOverlayOffscreen(
    world: WorldChunkManager,
    fog: FogOfWarSystem,
    playerTileX: number,
    playerTileY: number
  ): void {
    const ctx = this.overlayCtx;
    if (!ctx) return;

    const size = 440;
    const center = size / 2;
    const radius = 210;
    const viewRadius = OVERLAY_VIEW_RADIUS;
    const scale = radius / viewRadius; // pixels per tile (~1.9px)

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, size, size);

    // Draw all explored tiles within 110-tile radius
    for (let dy = -viewRadius; dy <= viewRadius; dy++) {
      const ty = playerTileY + dy;
      const screenY = Math.round(center + dy * scale);

      for (let dx = -viewRadius; dx <= viewRadius; dx++) {
        const tx = playerTileX + dx;
        const screenX = Math.round(center + dx * scale);

        if (dx * dx + dy * dy <= viewRadius * viewRadius) {
          if (fog.isExplored(tx, ty)) {
            const biome = world.getTileBiome(tx, ty);
            const prop = world.getPropAt(tx, ty);

            if (prop && prop.blocksMovement) {
              ctx.fillStyle = '#261208';
            } else {
              ctx.fillStyle = MINIMAP_BIOME_COLORS[biome] || '#a8432b';
            }

            const pSize = Math.max(2, Math.ceil(scale));
            ctx.fillRect(screenX, screenY, pSize, pSize);
          }
        }
      }
    }

    // Outer edge shadow
    const grad = ctx.createRadialGradient(center, center, radius * 0.8, center, center, radius);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(7, 10, 18, 0.7)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.restore();
  }

  /**
   * Render Enlarged Full Map Overlay (440x440)
   */
  public renderOverlayMap(
    targetCtx: CanvasRenderingContext2D,
    world: WorldChunkManager,
    fog: FogOfWarSystem,
    playerX: number,
    playerY: number,
    playerFacing: 'up' | 'down' | 'left' | 'right',
    shipX: number,
    shipY: number,
    equipmentList: PlacedEquipment[],
    completedIds: string[],
    time: number,
    samples?: PlacedSample[],
    collectedSampleIds?: string[],
    revealedSampleGlints?: boolean,
    landmarks?: PlacedLandmark[],
    discoveredLandmarkIds?: string[],
    supplyDrop?: { tileX: number; tileY: number } | null,
    stormIntensity?: number,
    reduceMotion?: boolean,
    drone?: DroneMinimapContext | null,
    mysterySite?: MysterySiteMinimapContext | null,
    rover?: RoverMinimapContext | null,
    fieldSites?: FieldSitesMinimapContext | null,
    meteorFragments?: readonly MeteorFragmentMarker[] | null,
    outposts?: readonly { tileX: number; tileY: number }[] | null,
    weatherStations?: WeatherStationsMinimapContext | null,
    waypoints?: WaypointsMinimapContext | null
  ): void {
    const playerTileX = Math.floor(playerX / TILE_SIZE);
    const playerTileY = Math.floor(playerY / TILE_SIZE);
    const now = performance.now();

    if (
      playerTileX !== this.lastOverlayPlayerTileX ||
      playerTileY !== this.lastOverlayPlayerTileY ||
      now - this.lastOverlayUpdateTime > 200
    ) {
      this.updateOverlayOffscreen(world, fog, playerTileX, playerTileY);
      this.lastOverlayPlayerTileX = playerTileX;
      this.lastOverlayPlayerTileY = playerTileY;
      this.lastOverlayUpdateTime = now;
    }

    const size = 440;
    const center = size / 2;
    const radius = 210;
    const scale = radius / OVERLAY_VIEW_RADIUS;

    targetCtx.save();
    targetCtx.imageSmoothingEnabled = false;

    // 1. Draw cached overlay terrain & fog
    targetCtx.drawImage(this.overlayCanvas, 0, 0);

    targetCtx.save();
    targetCtx.beginPath();
    targetCtx.arc(center, center, radius - 1, 0, Math.PI * 2);
    targetCtx.clip();

    // 2. Equipment Pins
    for (let i = 0; i < equipmentList.length; i++) {
      const eq = equipmentList[i];
      const isDone = completedIds.includes(eq.def.id);
      const isRevealed = fog.isExplored(eq.tileX, eq.tileY);

      const dx = eq.tileX - playerTileX;
      const dy = eq.tileY - playerTileY;
      const distTiles = Math.hypot(dx, dy);

      if (isRevealed && distTiles <= OVERLAY_VIEW_RADIUS) {
        const mx = center + dx * scale;
        const my = center + dy * scale;

        if (isDone) {
          targetCtx.fillStyle = '#64748b';
          targetCtx.fillRect(mx - 3, my - 3, 6, 6);
          targetCtx.fillStyle = '#22c55e';
          targetCtx.fillRect(mx - 1.5, my - 1.5, 3, 3);
        } else {
          const pulse = (Math.sin(time * 0.008 + i) + 1) * 0.5;
          targetCtx.fillStyle = `rgba(245, 158, 11, ${0.4 + pulse * 0.6})`;
          targetCtx.beginPath();
          targetCtx.arc(mx, my, 4 + pulse * 3, 0, Math.PI * 2);
          targetCtx.fill();

          targetCtx.fillStyle = '#fbbf24';
          targetCtx.fillRect(mx - 3, my - 3, 6, 6);
          targetCtx.fillStyle = '#ffffff';
          targetCtx.fillRect(mx - 1.5, my - 1.5, 3, 3);

          // Nametag on enlarged map
          targetCtx.fillStyle = '#e2e8f0';
          targetCtx.font = '9px monospace';
          targetCtx.textAlign = 'center';
          targetCtx.fillText(eq.def.name.split('(')[0].trim(), mx, my - 7);
        }
      } else if (!isRevealed && !isDone && ENABLE_SIGNAL_BLIP && distTiles <= SIGNAL_RANGE_TILES) {
        const angle = Math.atan2(dy, dx);
        const bx = center + Math.cos(angle) * distTiles * scale;
        const by = center + Math.sin(angle) * distTiles * scale;

        const pulse = (Math.sin(time * 0.006 + i * 2) + 1) * 0.5;
        if (pulse > 0.25) {
          targetCtx.fillStyle = `rgba(249, 115, 22, ${pulse * 0.8})`;
          targetCtx.font = 'bold 11px monospace';
          targetCtx.textAlign = 'center';
          targetCtx.textBaseline = 'middle';
          targetCtx.fillText('?', bx, by);
        }
      }
    }

    // 2b. Science Sample Glint Dots (revealed for ~6s by Sonar Scan)
    if (revealedSampleGlints && samples) {
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        if (collectedSampleIds && collectedSampleIds.includes(s.id)) continue;
        const dx = s.tileX - playerTileX;
        const dy = s.tileY - playerTileY;
        const distTiles = Math.hypot(dx, dy);
        if (distTiles <= OVERLAY_VIEW_RADIUS) {
          const mx = center + dx * scale;
          const my = center + dy * scale;
          const pulse = (Math.sin(time * 0.015 + i * 2) + 1) * 0.5;
          targetCtx.fillStyle = `rgba(34, 211, 238, ${0.7 + pulse * 0.3})`;
          targetCtx.beginPath();
          targetCtx.arc(mx, my, 4, 0, Math.PI * 2);
          targetCtx.fill();
        }
      }
    }

    // 2c. Discovered Natural Landmarks (Full Overlay Map)
    if (landmarks && discoveredLandmarkIds) {
      for (const lm of landmarks) {
        if (!discoveredLandmarkIds.includes(lm.id)) continue;
        const dx = lm.tileX - playerTileX;
        const dy = lm.tileY - playerTileY;
        const distTiles = Math.hypot(dx, dy);
        if (distTiles <= OVERLAY_VIEW_RADIUS - 2) {
          const mx = center + dx * scale;
          const my = center + dy * scale;
          targetCtx.save();
          targetCtx.fillStyle = lm.def.iconColor || '#fbbf24';
          targetCtx.strokeStyle = '#ffffff';
          targetCtx.lineWidth = 1.2;
          targetCtx.beginPath();
          targetCtx.moveTo(mx, my - 6);
          targetCtx.lineTo(mx + 5.5, my);
          targetCtx.lineTo(mx, my + 6);
          targetCtx.lineTo(mx - 5.5, my);
          targetCtx.closePath();
          targetCtx.fill();
          targetCtx.stroke();

          targetCtx.font = 'bold 9px monospace';
          targetCtx.fillStyle = '#f8fafc';
          targetCtx.textAlign = 'center';
          targetCtx.fillText(lm.def.name.split(' ')[0], mx, my + 13);
          targetCtx.restore();
        }
      }
    }

    // 2d. Active Orbital Supply Drop Marker (Full Overlay Map)
    if (supplyDrop) {
      const dx = supplyDrop.tileX - playerTileX;
      const dy = supplyDrop.tileY - playerTileY;
      if (Math.hypot(dx, dy) <= OVERLAY_VIEW_RADIUS - 2) {
        const mx = center + dx * scale;
        const my = center + dy * scale;
        const pulse = (Math.sin(time * 0.012) + 1) * 0.5;
        targetCtx.fillStyle = `rgba(16, 185, 129, ${0.35 + pulse * 0.55})`;
        targetCtx.beginPath();
        targetCtx.arc(mx, my, 6 + pulse * 4, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = '#34d399';
        targetCtx.fillRect(mx - 3, my - 3, 6, 6);
        targetCtx.fillStyle = '#ffffff';
        targetCtx.fillRect(mx - 1.5, my - 1.5, 3, 3);
        targetCtx.fillStyle = '#6ee7b7';
        targetCtx.font = 'bold 9px monospace';
        targetCtx.textAlign = 'center';
        targetCtx.fillText('SUPPLY DROP', mx, my - 9);
      }
    }

    // 2d2. Locked Mystery Signal Beacon (Full Overlay Map)
    if (mysterySite && (mysterySite.locked || mysterySite.discovered)) {
      const dx = mysterySite.tileX - playerTileX;
      const dy = mysterySite.tileY - playerTileY;
      const distTiles = Math.hypot(dx, dy);
      const pulse = (Math.sin(time * 0.01) + 1) * 0.5;
      const clampedDist = Math.min(distTiles, OVERLAY_VIEW_RADIUS - 8);
      const ang = Math.atan2(dy, dx);
      const mx = center + Math.cos(ang) * clampedDist * scale;
      const my = center + Math.sin(ang) * clampedDist * scale;
      targetCtx.fillStyle = mysterySite.discovered
        ? 'rgba(52, 211, 153, 0.35)'
        : `rgba(217, 70, 239, ${0.35 + pulse * 0.5})`;
      targetCtx.beginPath();
      targetCtx.arc(mx, my, 6 + pulse * 4, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = mysterySite.discovered ? '#34d399' : '#e879f9';
      targetCtx.fillRect(mx - 3, my - 3, 6, 6);
      targetCtx.fillStyle = mysterySite.discovered ? '#6ee7b7' : '#f5d0fe';
      targetCtx.font = 'bold 9px monospace';
      targetCtx.textAlign = 'center';
      targetCtx.fillText(mysterySite.discovered ? 'PRECURSOR DEPOT' : 'SIGNAL 401.5MHz', mx, my - 9);
    }

    // 3. Spaceship Landmark
    const shipTileX = Math.floor(shipX / TILE_SIZE);
    const shipTileY = Math.floor(shipY / TILE_SIZE);
    const shipDx = shipTileX - playerTileX;
    const shipDy = shipTileY - playerTileY;
    const isShipRevealed = fog.isExplored(shipTileX, shipTileY);
    const allPartsFound = completedIds.length >= 8;

    if ((isShipRevealed || allPartsFound) && Math.hypot(shipDx, shipDy) <= OVERLAY_VIEW_RADIUS) {
      const sx = center + shipDx * scale;
      const sy = center + shipDy * scale;

      if (allPartsFound) {
        const pulse = (Math.sin(time * 0.009) + 1) * 0.5;
        targetCtx.fillStyle = `rgba(56, 189, 248, ${0.3 + pulse * 0.6})`;
        targetCtx.beginPath();
        targetCtx.arc(sx, sy, 8 + pulse * 6, 0, Math.PI * 2);
        targetCtx.fill();
      }

      targetCtx.fillStyle = '#38bdf8';
      targetCtx.beginPath();
      targetCtx.arc(sx, sy, 5, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = '#ffffff';
      targetCtx.fillRect(sx - 2, sy - 2, 4, 4);

      targetCtx.fillStyle = allPartsFound ? '#fbbf24' : '#38bdf8';
      targetCtx.font = 'bold 9px monospace';
      targetCtx.textAlign = 'center';
      targetCtx.fillText(allPartsFound ? 'SHIP (RETURN TO REPAIR)' : 'CRASHED SHIP', sx, sy - 8);
    }

    // 4. Player Marker
    targetCtx.save();
    targetCtx.translate(center, center);
    let rot = 0;
    if (playerFacing === 'right') rot = Math.PI / 2;
    else if (playerFacing === 'down') rot = Math.PI;
    else if (playerFacing === 'left') rot = -Math.PI / 2;

    targetCtx.rotate(rot);
    targetCtx.fillStyle = '#06b6d4';
    targetCtx.beginPath();
    targetCtx.moveTo(0, -8);
    targetCtx.lineTo(5, 5);
    targetCtx.lineTo(0, 3);
    targetCtx.lineTo(-5, 5);
    targetCtx.closePath();
    targetCtx.fill();

    targetCtx.fillStyle = '#ffffff';
    targetCtx.fillRect(-1.5, -1.5, 3, 3);
    targetCtx.restore();

    if (drone && drone.phase !== 'docked') {
      this.renderDroneOverlay(
        targetCtx,
        world,
        playerTileX,
        playerTileY,
        center,
        scale,
        OVERLAY_VIEW_RADIUS,
        time,
        drone,
        samples,
        collectedSampleIds,
        true,
      );
    }

    if (fieldSites) {
      this.renderFieldSiteMarkers(targetCtx, world, fog, playerTileX, playerTileY, center, scale, OVERLAY_VIEW_RADIUS, fieldSites, true);
    }
    if (meteorFragments && meteorFragments.length > 0) {
      this.renderMeteorMarkers(targetCtx, playerTileX, playerTileY, center, scale, OVERLAY_VIEW_RADIUS, meteorFragments, time, true);
    }
    if (outposts && outposts.length > 0) {
      this.renderOutpostMarkers(targetCtx, playerTileX, playerTileY, center, scale, OVERLAY_VIEW_RADIUS, outposts, true);
    }
    if (weatherStations && weatherStations.stations.length > 0) {
      this.renderWeatherStationMarkers(targetCtx, fog, playerTileX, playerTileY, center, scale, OVERLAY_VIEW_RADIUS, weatherStations, true);
    }
    if (waypoints) {
      this.renderWaypointMarkers(targetCtx, fog, playerTileX, playerTileY, center, scale, OVERLAY_VIEW_RADIUS, waypoints, true);
    }

    if (rover?.unlocked) {
      this.renderRoverMarker(targetCtx, playerTileX, playerTileY, center, radius, scale, rover, true);
    }

    if (stormIntensity && stormIntensity > 0.05) {
      const fuzzAlpha = Math.min(0.6, stormIntensity * 0.55);
      targetCtx.fillStyle = `rgba(180, 83, 9, ${fuzzAlpha * 0.5})`;
      targetCtx.fillRect(0, 0, size, size);
      if (!reduceMotion) {
        const phase = Math.floor(time * 0.03);
        targetCtx.fillStyle = `rgba(253, 186, 116, ${fuzzAlpha * 0.35})`;
        for (let sy = 10; sy < size - 10; sy += 10) {
          if ((sy + phase) % 4 === 0) {
            targetCtx.fillRect(16, sy, size - 32, 2);
          }
        }
      }
    }

    targetCtx.restore(); // Restore clip

    // 5. Bezel & Coordinates
    targetCtx.strokeStyle = '#06b6d4';
    targetCtx.lineWidth = 2;
    targetCtx.beginPath();
    targetCtx.arc(center, center, radius, 0, Math.PI * 2);
    targetCtx.stroke();

    targetCtx.fillStyle = '#f43f5e';
    targetCtx.font = 'bold 10px monospace';
    targetCtx.textAlign = 'center';
    targetCtx.fillText('NORTH', center, 8);

    targetCtx.restore();
  }

  /**
   * Renders the active Scout Drone telemetry circle and highlights in-range samples,
   * story spots, and minor finds on either HUD or full overlay radar.
   */
  private renderDroneOverlay(
    targetCtx: CanvasRenderingContext2D,
    world: WorldChunkManager,
    playerTileX: number,
    playerTileY: number,
    center: number,
    scale: number,
    viewRadius: number,
    time: number,
    drone: DroneMinimapContext,
    samples: PlacedSample[] | undefined,
    collectedSampleIds: string[] | undefined,
    isOverlay: boolean,
  ): void {
    const droneTileX = drone.x / TILE_SIZE;
    const droneTileY = drone.y / TILE_SIZE;
    const dxCenter = droneTileX - playerTileX;
    const dyCenter = droneTileY - playerTileY;
    const dmx = center + dxCenter * scale;
    const dmy = center + dyCenter * scale;
    const sweepR = drone.revealRadiusTiles * scale;
    const rSq = drone.revealRadiusTiles * drone.revealRadiusTiles;
    const pulse = (Math.sin(time * 0.01) + 1) * 0.5;

    // Tether line & sensor sweep radius
    targetCtx.save();
    targetCtx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    targetCtx.lineWidth = isOverlay ? 1.2 : 1;
    targetCtx.setLineDash([3, 3]);
    targetCtx.beginPath();
    targetCtx.moveTo(center, center);
    targetCtx.lineTo(dmx, dmy);
    targetCtx.stroke();

    targetCtx.strokeStyle = `rgba(34, 211, 238, ${0.45 + pulse * 0.35})`;
    targetCtx.fillStyle = 'rgba(14, 165, 233, 0.08)';
    targetCtx.beginPath();
    targetCtx.arc(dmx, dmy, sweepR, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.setLineDash([]);

    if (drone.phase === 'flying') {
      // Minor finds inside drone sensor radius (only already-generated/nearby chunks)
      const minCx = Math.floor((droneTileX - drone.revealRadiusTiles) / 32);
      const maxCx = Math.floor((droneTileX + drone.revealRadiusTiles) / 32);
      const minCy = Math.floor((droneTileY - drone.revealRadiusTiles) / 32);
      const maxCy = Math.floor((droneTileY + drone.revealRadiusTiles) / 32);
      const pipSize = isOverlay ? 2.8 : 2;
      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const ch = world.getChunk(cx, cy);
          for (let i = 0; i < ch.minorFinds.length; i++) {
            const mf = ch.minorFinds[i];
            if (drone.collectedMinorFindIds.has(mf.id)) continue;
            if (mf.nightOnly && !drone.isNight) continue;
            const mdx = mf.tileX - droneTileX;
            const mdy = mf.tileY - droneTileY;
            if (mdx * mdx + mdy * mdy > rSq) continue;
            const pdx = mf.tileX - playerTileX;
            const pdy = mf.tileY - playerTileY;
            if (Math.hypot(pdx, pdy) <= viewRadius - 2) {
              targetCtx.fillStyle = mf.nightOnly ? '#93c5fd' : '#fde047';
              targetCtx.fillRect(center + pdx * scale - pipSize / 2, center + pdy * scale - pipSize / 2, pipSize, pipSize);
            }
          }
        }
      }

      // Story spots inside drone sensor radius
      for (let i = 0; i < drone.storySpots.length; i++) {
        const sp = drone.storySpots[i];
        if (drone.discoveredStorySpotIds.includes(sp.id)) continue;
        const sdx = sp.tileX - droneTileX;
        const sdy = sp.tileY - droneTileY;
        if (sdx * sdx + sdy * sdy > rSq) continue;
        const pdx = sp.tileX - playerTileX;
        const pdy = sp.tileY - playerTileY;
        if (Math.hypot(pdx, pdy) <= viewRadius - 2) {
          const sx = center + pdx * scale;
          const sy = center + pdy * scale;
          const r = isOverlay ? 4 : 2.8;
          targetCtx.fillStyle = '#c084fc';
          targetCtx.beginPath();
          targetCtx.moveTo(sx, sy - r);
          targetCtx.lineTo(sx + r, sy);
          targetCtx.lineTo(sx, sy + r);
          targetCtx.lineTo(sx - r, sy);
          targetCtx.closePath();
          targetCtx.fill();
        }
      }

      // Science samples inside drone sensor radius
      if (samples) {
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          if (collectedSampleIds && collectedSampleIds.includes(s.id)) continue;
          const sdx = s.tileX - droneTileX;
          const sdy = s.tileY - droneTileY;
          if (sdx * sdx + sdy * sdy > rSq) continue;
          const pdx = s.tileX - playerTileX;
          const pdy = s.tileY - playerTileY;
          if (Math.hypot(pdx, pdy) <= viewRadius - 2) {
            const sx = center + pdx * scale;
            const sy = center + pdy * scale;
            targetCtx.fillStyle = '#22d3ee';
            targetCtx.beginPath();
            targetCtx.arc(sx, sy, isOverlay ? 4.2 : 3, 0, Math.PI * 2);
            targetCtx.fill();
            targetCtx.fillStyle = '#ffffff';
            targetCtx.fillRect(sx - 1, sy - 1, 2, 2);
          }
        }
      }
    }

    // Drone marker icon
    if (Math.hypot(dxCenter, dyCenter) <= viewRadius - 3) {
      targetCtx.fillStyle = '#fbbf24';
      targetCtx.strokeStyle = '#ecfeff';
      targetCtx.lineWidth = 1;
      const dr = isOverlay ? 4.5 : 3.2;
      targetCtx.beginPath();
      targetCtx.arc(dmx, dmy, dr, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      if (isOverlay) {
        targetCtx.fillStyle = '#bae6fd';
        targetCtx.font = 'bold 9px monospace';
        targetCtx.textAlign = 'center';
        targetCtx.fillText('DRONE', dmx, dmy - 8);
      }
    }
    targetCtx.restore();
  }

  private renderWeatherStationMarkers(
    targetCtx: CanvasRenderingContext2D,
    fog: FogOfWarSystem,
    playerTileX: number,
    playerTileY: number,
    center: number,
    scale: number,
    viewRadius: number,
    ctxStations: WeatherStationsMinimapContext,
    isOverlay: boolean,
  ): void {
    const s = isOverlay ? 4 : 3;
    targetCtx.save();
    for (const st of ctxStations.stations) {
      const repaired = ctxStations.repairedIds.has(st.id);
      if (!repaired && !fog.isExplored(st.tileX, st.tileY)) continue;
      const dx = st.tileX - playerTileX;
      const dy = st.tileY - playerTileY;
      if (Math.abs(dx) > viewRadius || Math.abs(dy) > viewRadius) continue;
      const mx = center + dx * scale;
      const my = center + dy * scale;
      // Small upward triangle (a mast)
      targetCtx.fillStyle = repaired ? '#22c55e' : '#f59e0b';
      targetCtx.beginPath();
      targetCtx.moveTo(mx, my - s);
      targetCtx.lineTo(mx + s, my + s);
      targetCtx.lineTo(mx - s, my + s);
      targetCtx.closePath();
      targetCtx.fill();
    }
    targetCtx.restore();
  }

  private renderWaypointMarkers(
    targetCtx: CanvasRenderingContext2D,
    fog: FogOfWarSystem,
    playerTileX: number,
    playerTileY: number,
    center: number,
    scale: number,
    viewRadius: number,
    lm: WaypointsMinimapContext,
    isOverlay: boolean,
  ): void {
    targetCtx.save();
    // Vistas: hollow pink ring once explored, filled once photographed (cyan is the player)
    const r = isOverlay ? 3.5 : 2.5;
    for (const v of lm.vistas) {
      const done = lm.photographedIds.has(v.id);
      if (!done && !fog.isExplored(v.tileX, v.tileY)) continue;
      const dx = v.tileX - playerTileX;
      const dy = v.tileY - playerTileY;
      if (Math.abs(dx) > viewRadius || Math.abs(dy) > viewRadius) continue;
      const mx = center + dx * scale;
      const my = center + dy * scale;
      targetCtx.beginPath();
      targetCtx.arc(mx, my, r, 0, Math.PI * 2);
      if (done) {
        targetCtx.fillStyle = '#f9a8d4';
        targetCtx.fill();
      } else {
        targetCtx.strokeStyle = '#f9a8d4';
        targetCtx.lineWidth = isOverlay ? 1.5 : 1;
        targetCtx.stroke();
      }
    }
    // Rover course start gates: small checkered squares once explored
    const q = isOverlay ? 3 : 2;
    for (const g of lm.trialStarts ?? []) {
      if (!fog.isExplored(g.tileX, g.tileY)) continue;
      const dx = g.tileX - playerTileX;
      const dy = g.tileY - playerTileY;
      if (Math.abs(dx) > viewRadius || Math.abs(dy) > viewRadius) continue;
      const mx = center + dx * scale;
      const my = center + dy * scale;
      targetCtx.fillStyle = '#f8fafc';
      targetCtx.fillRect(mx - q, my - q, q, q);
      targetCtx.fillRect(mx, my, q, q);
      targetCtx.fillStyle = '#0f172a';
      targetCtx.fillRect(mx, my - q, q, q);
      targetCtx.fillRect(mx - q, my, q, q);
    }
    // Lava tube entrances: dark holes with a sky-blue ring once explored
    for (const t of lm.lavaTubes ?? []) {
      if (!fog.isExplored(t.tileX, t.tileY)) continue;
      const dx = t.tileX - playerTileX;
      const dy = t.tileY - playerTileY;
      if (Math.abs(dx) > viewRadius || Math.abs(dy) > viewRadius) continue;
      const mx = center + dx * scale;
      const my = center + dy * scale;
      const r = isOverlay ? 4 : 3;
      targetCtx.fillStyle = '#0b0706';
      targetCtx.beginPath();
      targetCtx.arc(mx, my, r, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.strokeStyle = '#7dd3fc';
      targetCtx.lineWidth = 1.25;
      targetCtx.stroke();
    }
    // The next gate of a run in progress: a green ring, pinned to the edge
    if (lm.nextTrialGate) {
      const dx = lm.nextTrialGate.tileX - playerTileX;
      const dy = lm.nextTrialGate.tileY - playerTileY;
      const dist = Math.hypot(dx, dy);
      const k = dist > viewRadius - 3 ? (viewRadius - 3) / dist : 1;
      targetCtx.strokeStyle = '#4ade80';
      targetCtx.lineWidth = isOverlay ? 2 : 1.5;
      targetCtx.beginPath();
      targetCtx.arc(center + dx * k * scale, center + dy * k * scale, isOverlay ? 5 : 4, 0, Math.PI * 2);
      targetCtx.stroke();
    }
    // Cairns: stone diamonds, numbered on the big map, pinned to the edge like outposts
    const s = isOverlay ? 5 : 3.5;
    for (let i = 0; i < lm.cairns.length; i++) {
      const c = lm.cairns[i];
      const dx = c.tileX - playerTileX;
      const dy = c.tileY - playerTileY;
      const dist = Math.hypot(dx, dy);
      const k = dist > viewRadius - 3 ? (viewRadius - 3) / dist : 1;
      const mx = center + dx * k * scale;
      const my = center + dy * k * scale;
      targetCtx.fillStyle = '#d6d3d1';
      targetCtx.beginPath();
      targetCtx.moveTo(mx, my - s);
      targetCtx.lineTo(mx + s, my);
      targetCtx.lineTo(mx, my + s);
      targetCtx.lineTo(mx - s, my);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.strokeStyle = '#44403c';
      targetCtx.lineWidth = 1;
      targetCtx.stroke();
      if (isOverlay) {
        targetCtx.fillStyle = '#f5f5f4';
        targetCtx.font = 'bold 9px monospace';
        targetCtx.textAlign = 'center';
        targetCtx.fillText(String(i + 1), mx, my - s - 3);
      }
    }
    targetCtx.restore();
  }

  private renderOutpostMarkers(
    targetCtx: CanvasRenderingContext2D,
    playerTileX: number,
    playerTileY: number,
    center: number,
    scale: number,
    viewRadius: number,
    outposts: readonly { tileX: number; tileY: number }[],
    isOverlay: boolean,
  ): void {
    const s = isOverlay ? 7 : 5;
    targetCtx.save();
    for (const o of outposts) {
      const dx = o.tileX - playerTileX;
      const dy = o.tileY - playerTileY;
      // Outposts stay pinned to the map edge when out of view, like the ship
      const dist = Math.hypot(dx, dy);
      const k = dist > viewRadius - 3 ? (viewRadius - 3) / dist : 1;
      const mx = center + dx * k * scale;
      const my = center + dy * k * scale;
      targetCtx.fillStyle = '#e2e8f0';
      targetCtx.fillRect(mx - s / 2, my - s / 2, s, s);
      targetCtx.strokeStyle = '#22d3ee';
      targetCtx.lineWidth = isOverlay ? 1.5 : 1;
      targetCtx.strokeRect(mx - s / 2, my - s / 2, s, s);
    }
    targetCtx.restore();
  }

  private renderMeteorMarkers(
    targetCtx: CanvasRenderingContext2D,
    playerTileX: number,
    playerTileY: number,
    center: number,
    scale: number,
    viewRadius: number,
    fragments: readonly MeteorFragmentMarker[],
    time: number,
    isOverlay: boolean,
  ): void {
    const pulse = (Math.sin(time * 0.012) + 1) * 0.5;
    targetCtx.save();
    targetCtx.fillStyle = pulse > 0.5 ? '#fb923c' : '#fdba74';
    for (const f of fragments) {
      const dx = f.item.tileX - playerTileX;
      const dy = f.item.tileY - playerTileY;
      if (Math.hypot(dx, dy) > viewRadius - 2) continue;
      targetCtx.beginPath();
      targetCtx.arc(center + dx * scale, center + dy * scale, (isOverlay ? 3.4 : 2.6) + pulse * 0.8, 0, Math.PI * 2);
      targetCtx.fill();
    }
    targetCtx.restore();
  }

  private renderFieldSiteMarkers(
    targetCtx: CanvasRenderingContext2D,
    world: WorldChunkManager,
    fog: FogOfWarSystem,
    playerTileX: number,
    playerTileY: number,
    center: number,
    scale: number,
    viewRadius: number,
    sites: FieldSitesMinimapContext,
    isOverlay: boolean,
  ): void {
    const pip = isOverlay ? 3.2 : 2.4;
    targetCtx.save();
    // Caches come straight from the revealed IDs ("o2c_<tileX>_<tileY>"), so far-away
    // revealed caches show without loading their chunks.
    targetCtx.fillStyle = '#4ade80';
    for (const id of sites.revealedO2CacheIds) {
      if (sites.openedO2CacheIds.has(id)) continue;
      const parts = id.split('_');
      const tx = Number(parts[1]);
      const ty = Number(parts[2]);
      if (!Number.isFinite(tx) || !Number.isFinite(ty)) continue;
      const dx = tx - playerTileX;
      const dy = ty - playerTileY;
      if (Math.hypot(dx, dy) > viewRadius - 2) continue;
      targetCtx.beginPath();
      targetCtx.arc(center + dx * scale, center + dy * scale, pip, 0, Math.PI * 2);
      targetCtx.fill();
    }
    // Beacons only from chunks that are already loaded (never generate chunks to draw a map)
    const minCx = Math.floor((playerTileX - viewRadius) / 32);
    const maxCx = Math.floor((playerTileX + viewRadius) / 32);
    const minCy = Math.floor((playerTileY - viewRadius) / 32);
    const maxCy = Math.floor((playerTileY + viewRadius) / 32);
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const ch = world.getLoadedChunk(cx, cy);
        if (!ch) continue;
        for (const s of ch.surveySites) {
          if (sites.scannedSurveySiteIds.has(s.id) || !fog.isExplored(s.tileX, s.tileY)) continue;
          const dx = s.tileX - playerTileX;
          const dy = s.tileY - playerTileY;
          if (Math.hypot(dx, dy) > viewRadius - 2) continue;
          const mx = center + dx * scale;
          const my = center + dy * scale;
          targetCtx.fillStyle = '#22d3ee';
          targetCtx.beginPath();
          targetCtx.moveTo(mx, my - pip - 0.6);
          targetCtx.lineTo(mx + pip + 0.6, my);
          targetCtx.lineTo(mx, my + pip + 0.6);
          targetCtx.lineTo(mx - pip - 0.6, my);
          targetCtx.closePath();
          targetCtx.fill();
        }
      }
    }
    targetCtx.restore();
  }

  private renderRoverMarker(
    targetCtx: CanvasRenderingContext2D,
    playerTileX: number,
    playerTileY: number,
    center: number,
    radius: number,
    scale: number,
    rover: RoverMinimapContext,
    isOverlay: boolean,
  ): void {
    targetCtx.save();
    if (rover.isDriving) {
      targetCtx.strokeStyle = rover.batteryPct > 20 ? '#fbbf24' : '#f87171';
      targetCtx.lineWidth = isOverlay ? 2 : 1.5;
      targetCtx.beginPath();
      targetCtx.arc(center, center, isOverlay ? 10 : 7.5, 0, Math.PI * 2);
      targetCtx.stroke();
      targetCtx.restore();
      return;
    }

    const rTileX = rover.x / TILE_SIZE;
    const rTileY = rover.y / TILE_SIZE;
    const dx = (rTileX - playerTileX) * scale;
    const dy = (rTileY - playerTileY) * scale;
    const distPx = Math.hypot(dx, dy);

    if (distPx <= radius - 6) {
      const rx = center + dx;
      const ry = center + dy;
      const hw = isOverlay ? 5.5 : 4;
      const hh = isOverlay ? 4 : 3;

      targetCtx.fillStyle = '#f59e0b';
      targetCtx.strokeStyle = '#fef3c7';
      targetCtx.lineWidth = 1.2;
      targetCtx.beginPath();
      targetCtx.roundRect(rx - hw, ry - hh, hw * 2, hh * 2, 1.5);
      targetCtx.fill();
      targetCtx.stroke();

      targetCtx.fillStyle = rover.batteryPct > 15 ? '#38bdf8' : '#ef4444';
      targetCtx.fillRect(rx - hw + 1.5, ry - 1, Math.max(2, (hw * 2 - 3) * (rover.batteryPct / 100)), 2);

      if (isOverlay) {
        targetCtx.fillStyle = '#fde68a';
        targetCtx.font = 'bold 9px monospace';
        targetCtx.textAlign = 'center';
        targetCtx.fillText(`ROVER ${rover.batteryPct}%`, rx, ry - 8);
      }
    } else if (!isOverlay) {
      const ang = Math.atan2(dy, dx);
      const edgeR = radius - 4;
      const ex = center + Math.cos(ang) * edgeR;
      const ey = center + Math.sin(ang) * edgeR;
      targetCtx.translate(ex, ey);
      targetCtx.rotate(ang);
      targetCtx.fillStyle = '#f59e0b';
      targetCtx.beginPath();
      targetCtx.moveTo(4, 0);
      targetCtx.lineTo(-3, -3);
      targetCtx.lineTo(-3, 3);
      targetCtx.closePath();
      targetCtx.fill();
    }
    targetCtx.restore();
  }
}

