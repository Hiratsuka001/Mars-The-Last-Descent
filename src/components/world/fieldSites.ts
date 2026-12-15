/**
 * Field sites: buried O2 caches (revealed by sonar, opened on foot) and drone
 * survey beacons (scanned by hovering the scout drone over them).
 *
 * Pure rules with no React or DOM, so they can be unit-tested. Which sites are
 * revealed, opened or scanned is kept by ID in WorldScene refs and the save,
 * never on the chunk items, because chunks are evicted and regenerated.
 */
import { GAME_CONSTANTS } from '../../data/gameFacts';
import type { O2CacheItem, SurveySiteItem } from '../../world/chunk';

/**
 * Marks unopened caches within `radiusPx` of (x, y) as revealed.
 * Returns the IDs revealed by this call (already-revealed ones are skipped).
 */
export function revealO2CachesInRadius(
  caches: readonly O2CacheItem[],
  x: number,
  y: number,
  radiusPx: number,
  revealed: Set<string>,
  opened: ReadonlySet<string>,
): string[] {
  const newly: string[] = [];
  for (const c of caches) {
    if (opened.has(c.id) || revealed.has(c.id)) continue;
    if (Math.hypot(c.worldX - x, c.worldY - y) <= radiusPx) {
      revealed.add(c.id);
      newly.push(c.id);
    }
  }
  return newly;
}

/** The nearest revealed, unopened cache the player can open from (x, y), if any. */
export function findNearestOpenableCache(
  x: number,
  y: number,
  caches: readonly O2CacheItem[],
  revealed: ReadonlySet<string>,
  opened: ReadonlySet<string>,
): O2CacheItem | null {
  let best: O2CacheItem | null = null;
  let bestDist: number = GAME_CONSTANTS.FIELD_SITES.O2_CACHE_INTERACT_RADIUS_PX;
  for (const c of caches) {
    if (!revealed.has(c.id) || opened.has(c.id)) continue;
    const d = Math.hypot(c.worldX - x, c.worldY - y);
    if (d <= bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

export interface SurveyScanState {
  siteId: string | null;
  progressS: number;
}

export function createSurveyScanState(): SurveyScanState {
  return { siteId: null, progressS: 0 };
}

export interface SurveyScanStepResult {
  /** The site being scanned this frame, if any. */
  scanning: SurveySiteItem | null;
  /** 0..1 progress of the current scan. */
  progress: number;
  /** Set on the frame a scan finishes. */
  completed: SurveySiteItem | null;
}

/**
 * Advances a drone survey scan. The drone must stay within the scan radius of
 * the same unscanned beacon for SURVEY_SCAN_TIME_S; moving away, switching
 * beacon, landing the drone or pausing resets or holds progress.
 */
export function stepSurveyScan(
  scan: SurveyScanState,
  params: {
    droneFlying: boolean;
    droneX: number;
    droneY: number;
    isPaused: boolean;
    sites: readonly SurveySiteItem[];
    scanned: ReadonlySet<string>;
    dt: number;
  },
): SurveyScanStepResult {
  const cfg = GAME_CONSTANTS.FIELD_SITES;
  if (!params.droneFlying) {
    scan.siteId = null;
    scan.progressS = 0;
    return { scanning: null, progress: 0, completed: null };
  }

  let target: SurveySiteItem | null = null;
  let bestDist: number = cfg.SURVEY_SCAN_RADIUS_PX;
  for (const s of params.sites) {
    if (params.scanned.has(s.id)) continue;
    const d = Math.hypot(s.worldX - params.droneX, s.worldY - params.droneY);
    if (d <= bestDist) {
      bestDist = d;
      target = s;
    }
  }

  if (!target) {
    scan.siteId = null;
    scan.progressS = 0;
    return { scanning: null, progress: 0, completed: null };
  }
  if (scan.siteId !== target.id) {
    scan.siteId = target.id;
    scan.progressS = 0;
  }
  if (!params.isPaused) {
    scan.progressS += params.dt;
  }
  if (scan.progressS >= cfg.SURVEY_SCAN_TIME_S) {
    scan.siteId = null;
    scan.progressS = 0;
    return { scanning: null, progress: 1, completed: target };
  }
  return { scanning: target, progress: scan.progressS / cfg.SURVEY_SCAN_TIME_S, completed: null };
}

/** The nearest unscanned beacon close enough to show the on-foot "use the drone" hint. */
export function findSurveyFootHint(
  x: number,
  y: number,
  sites: readonly SurveySiteItem[],
  scanned: ReadonlySet<string>,
): SurveySiteItem | null {
  let best: SurveySiteItem | null = null;
  let bestDist: number = GAME_CONSTANTS.FIELD_SITES.SURVEY_FOOT_HINT_RADIUS_PX;
  for (const s of sites) {
    if (scanned.has(s.id)) continue;
    const d = Math.hypot(s.worldX - x, s.worldY - y);
    if (d <= bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

/** Collects one chunk-list field from the 3x3 chunks around a tile position. */
export function gatherNearbyChunkItems<T>(
  getChunkItems: (cx: number, cy: number) => readonly T[],
  centerCx: number,
  centerCy: number,
  out: T[],
): T[] {
  out.length = 0;
  for (let cy = centerCy - 1; cy <= centerCy + 1; cy++) {
    for (let cx = centerCx - 1; cx <= centerCx + 1; cx++) {
      const items = getChunkItems(cx, cy);
      for (let i = 0; i < items.length; i++) out.push(items[i]);
    }
  }
  return out;
}

/** All field-site state the game loop needs, held in one WorldScene ref. */
export interface FieldSitesRuntime {
  revealedO2CacheIds: Set<string>;
  openedO2CacheIds: Set<string>;
  scannedSurveySiteIds: Set<string>;
  surveyScan: SurveyScanState;
  /** Latest scan result, read by the renderer for the progress ring. */
  surveyScanView: { siteId: string | null; progress: number };
  /** Beacons that already showed the on-foot "launch the drone" hint this session. */
  surveyFootHintShown: Set<string>;
  nearbyO2Cache: O2CacheItem | null;
  scratchCaches: O2CacheItem[];
  scratchSites: SurveySiteItem[];
}

export function createFieldSitesRuntime(
  revealed: readonly string[] = [],
  opened: readonly string[] = [],
  scanned: readonly string[] = [],
): FieldSitesRuntime {
  return {
    revealedO2CacheIds: new Set(revealed),
    openedO2CacheIds: new Set(opened),
    scannedSurveySiteIds: new Set(scanned),
    surveyScan: createSurveyScanState(),
    surveyScanView: { siteId: null, progress: 0 },
    surveyFootHintShown: new Set(),
    nearbyO2Cache: null,
    scratchCaches: [],
    scratchSites: [],
  };
}
