/**
 * Save Manager & Persistence System
 * Handles versioned local storage saves for campaign and open-world Mars exploration runs.
 * Backward compatible with v1/v2 saves with runtime shape validation.
 */

import { SerializedFogOfWar } from '../render/minimap';
import { deriveLogIdsFromParts } from '../data/logs';
import { QUEST_DEFINITIONS, type ActiveQuestState } from '../data/quests';
import {
  ALL_MINOR_ANALYSIS_CATEGORIES,
  ALL_SAMPLE_ANALYSIS_IDS,
} from '../data/rockAnalysis';
import { normalizePlayerUpgrades, type PlayerUpgradesState } from '../data/upgrades';
import { sanitizeOutpostTiles } from '../components/world/outposts';
import { sanitizeCairnTiles } from '../components/world/landmarks';
import { sanitizeTrialBestTimes } from '../components/world/timeTrials';
import { sanitizeTubeLootIds } from '../components/world/lavaTubes';
import { sanitizePhobosPhotoSols } from '../components/world/skyEvents';
import { sanitizeBountyState, type BountyState } from '../components/world/bounties';

export type PlayerUpgrades = PlayerUpgradesState;

export interface SavedRoverState {
  x: number;
  y: number;
  angle: number;
  battery: number;
  isDriving?: boolean;
}

export interface WorldSaveData {
  version: 3;
  seed: number | string;
  playerTileX: number;
  playerTileY: number;
  playerFacing: 'up' | 'down' | 'left' | 'right';
  collectedPartIds: string[];
  completedEquipmentIds: string[];
  exploredFog: SerializedFogOfWar | null;
  shipRepaired: boolean;
  playTimeSeconds: number;
  lastSavedAt: number;
  collectedSampleIds?: string[];
  discoveredLandmarkIds?: string[];
  soundedLandmarkIds?: string[];
  recoveredLogIds?: string[];
  solTime?: number;
  researchPoints?: number;
  upgrades?: PlayerUpgrades;
  bonusRpWreckIds?: string[];
  collectedMinorFindIds?: string[];
  /** Minor finds lost in an oxygen blackout: off the map, not in the tally. */
  lostMinorFindIds?: string[];
  /** Buried O2 caches a sonar ping has revealed (stay on the map until opened). */
  revealedO2CacheIds?: string[];
  openedO2CacheIds?: string[];
  /** Drone survey beacons already scanned. */
  scannedSurveySiteIds?: string[];
  /** Deployed field outposts (tile positions). */
  outposts?: { tileX: number; tileY: number }[];
  /** Weather stations repaired (positions are derived from the seed). */
  repairedWeatherStationIds?: string[];
  /** Waypoint cairns the explorer stacked (tile positions). */
  cairns?: { tileX: number; tileY: number }[];
  /** Vistas photographed (positions are derived from the seed). */
  photographedVistaIds?: string[];
  /** Best rover time-trial times by course id (courses are derived from the seed). */
  trialBestTimes?: Record<string, number>;
  /** Ice samples and rare finds already collected inside lava tubes. */
  lavaTubeLoot?: string[];
  /** Sols on which the Phobos transit was photographed. */
  phobosPhotoSols?: number[];
  /** Ship Terminal bounty board state. */
  bounties?: BountyState;
  collectedMinorFindCategories?: string[];
  minorFindProgress?: number;
  analysedSampleIds?: string[];
  analysedMinorFindCategories?: string[];
  mysterySiteDiscovered?: boolean;
  discoveredStorySpotIds?: string[];
  discoveredStorySpotKinds?: string[];
  supplyDropsClaimed?: number;
  activeQuests?: ActiveQuestState[];
  completedQuestIds?: string[];
  novaBond?: number;
  rover?: SavedRoverState;
  oxygenLevel?: number;
}

export interface MoonChapterData {
  relicIds: string[];
  secretIds?: string[];
  iceScannedIds?: string[];
  monumentIds?: string[];
  lunarRockIds?: string[];
  thumperFired?: boolean;
  completed: boolean;
  rpApplied: boolean;
}

export interface GameProgress {
  version?: number;
  currentChapter: number; // 0: Main Menu, 1: Prologue, 2: Moon (Legacy), 3: Mars Crash, 4: Mars Explore, 5: Storm Challenge, 6: Spacecraft Repair, 7: Final Launch, 8: Moon (Prequel)
  unlockedMissions: string[];
  solvedMiniGames: string[];
  quizzesCompleted: string[];
  badges: string[];
  diagnosticsCompleted: string[];
  repairedSubsystems: string[];
  stormDecisionMade: string | null;
  isMuted?: boolean;
  worldSave?: WorldSaveData;
  moonChapter?: MoonChapterData;
}

const STORAGE_KEY_V3 = 'beyond_depth_save_v3';
const STORAGE_KEY_V2 = 'beyond_depth_save_v2';
const STORAGE_KEY_V1 = 'beyond_depth_save_v1';

const VALID_FACINGS = new Set(['up', 'down', 'left', 'right']);
const VALID_SAMPLE_IDS = new Set<string>(ALL_SAMPLE_ANALYSIS_IDS);
const VALID_MINOR_CATEGORIES = new Set<string>(ALL_MINOR_ANALYSIS_CATEGORIES);

function toKnownUniqueIds(value: unknown, valid: ReadonlySet<string>): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && valid.has(item) && !out.includes(item)) {
      out.push(item);
    }
  }
  return out;
}

function createDefaultMoonChapter(completed = false): MoonChapterData {
  return {
    relicIds: [],
    secretIds: [],
    iceScannedIds: [],
    monumentIds: [],
    lunarRockIds: [],
    thumperFired: completed,
    completed,
    rpApplied: completed,
  };
}

export function createDefaultProgress(): GameProgress {
  return {
    version: 3,
    currentChapter: 0,
    unlockedMissions: [],
    solvedMiniGames: [],
    quizzesCompleted: [],
    badges: [],
    diagnosticsCompleted: [],
    repairedSubsystems: [],
    stormDecisionMade: null,
    isMuted: false,
    moonChapter: createDefaultMoonChapter(false),
  };
}

let lastSaveTimestamp = 0;
const SAVE_THROTTLE_MS = 800; // Throttle frequent auto-saves

/**
 * Format play time in seconds into human-readable string (e.g. "12m 34s")
 */
export function formatPlayTime(seconds: number): string {
  if (!seconds || seconds <= 0) return '0s';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}m ${secs}s`;
  }
  return `${secs}s`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

/** Unique IDs with a known prefix (e.g. "o2c_12_-4"), capped so a bad save can't grow without bound. */
function toPrefixedIds(value: unknown, prefix: string, max = 4000): string[] {
  const out = new Set<string>();
  for (const item of toStringArray(value)) {
    if (item.startsWith(prefix) && item.length <= 40) out.add(item);
    if (out.size >= max) break;
  }
  return [...out];
}

function toFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function sanitizeExploredFog(raw: unknown): SerializedFogOfWar | null {
  if (!isPlainObject(raw)) return null;
  if (!isPlainObject(raw.chunks)) return null;

  const chunks: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw.chunks)) {
    if (typeof v === 'string') {
      chunks[k] = v;
    }
  }

  return {
    version: toFiniteNumber(raw.version, 1),
    revealedCount: Math.max(0, Math.floor(toFiniteNumber(raw.revealedCount, 0))),
    chunks,
  };
}

function sanitizeActiveQuests(raw: unknown): ActiveQuestState[] {
  if (!Array.isArray(raw)) return [];
  const out: ActiveQuestState[] = [];
  for (const item of raw) {
    if (!isPlainObject(item) || typeof item.id !== 'string') continue;
    const def = QUEST_DEFINITIONS[item.id];
    if (!def) continue;
    const progress = Math.max(0, Math.min(def.target, Math.floor(toFiniteNumber(item.progress, 0))));
    out.push({ id: item.id, progress });
    if (out.length >= 2) break;
  }
  return out;
}

function sanitizeRoverState(raw: unknown): SavedRoverState | undefined {
  if (!isPlainObject(raw)) return undefined;
  const x = toFiniteNumber(raw.x, Number.NaN);
  const y = toFiniteNumber(raw.y, Number.NaN);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  const angle = toFiniteNumber(raw.angle, 0);
  const battery = Math.max(0, Math.min(100, toFiniteNumber(raw.battery, 100)));
  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    angle: Number.isFinite(angle) ? Math.round(angle * 1000) / 1000 : 0,
    battery: Math.round(battery * 10) / 10,
    isDriving: Boolean(raw.isDriving),
  };
}

/**
 * Migrate and validate WorldSaveData (v1/v2/v3) into a safe v3 shape.
 */
function sanitizeWorldSave(raw: unknown): WorldSaveData | undefined {
  if (!isPlainObject(raw)) return undefined;

  const seed =
    typeof raw.seed === 'number' && Number.isFinite(raw.seed)
      ? raw.seed
      : typeof raw.seed === 'string' && raw.seed.trim().length > 0
        ? raw.seed
        : 19970704;

  const playerFacing =
    typeof raw.playerFacing === 'string' && VALID_FACINGS.has(raw.playerFacing)
      ? (raw.playerFacing as WorldSaveData['playerFacing'])
      : 'down';

  const collectedPartIds = toStringArray(raw.collectedPartIds);
  const completedEquipmentIds = toStringArray(raw.completedEquipmentIds);
  const derivedLogs = deriveLogIdsFromParts(collectedPartIds, completedEquipmentIds);
  const recoveredLogIds = Array.isArray(raw.recoveredLogIds)
    ? toStringArray(raw.recoveredLogIds)
    : derivedLogs;

  const upgradesRaw = isPlainObject(raw.upgrades) ? raw.upgrades : {};

  return {
    version: 3,
    seed,
    playerTileX: Math.round(toFiniteNumber(raw.playerTileX, 0)),
    playerTileY: Math.round(toFiniteNumber(raw.playerTileY, 0)),
    playerFacing,
    collectedPartIds,
    completedEquipmentIds,
    exploredFog: sanitizeExploredFog(raw.exploredFog),
    shipRepaired: Boolean(raw.shipRepaired),
    playTimeSeconds: Math.max(0, toFiniteNumber(raw.playTimeSeconds, 0)),
    lastSavedAt: Math.max(0, toFiniteNumber(raw.lastSavedAt, 0)),
    collectedSampleIds: toStringArray(raw.collectedSampleIds),
    discoveredLandmarkIds: toStringArray(raw.discoveredLandmarkIds),
    soundedLandmarkIds: Array.isArray(raw.soundedLandmarkIds)
      ? toStringArray(raw.soundedLandmarkIds)
      : undefined,
    recoveredLogIds,
    solTime: toFiniteNumber(raw.solTime, 0.35),
    researchPoints: Math.max(0, toFiniteNumber(raw.researchPoints, 0)),
    upgrades: normalizePlayerUpgrades(upgradesRaw),
    bonusRpWreckIds: toStringArray(raw.bonusRpWreckIds),
    collectedMinorFindIds: toStringArray(raw.collectedMinorFindIds),
    lostMinorFindIds: toStringArray(raw.lostMinorFindIds),
    revealedO2CacheIds: toPrefixedIds(raw.revealedO2CacheIds, 'o2c_'),
    openedO2CacheIds: toPrefixedIds(raw.openedO2CacheIds, 'o2c_'),
    scannedSurveySiteIds: toPrefixedIds(raw.scannedSurveySiteIds, 'svy_'),
    outposts: sanitizeOutpostTiles(raw.outposts),
    repairedWeatherStationIds: toPrefixedIds(raw.repairedWeatherStationIds, 'wx_', 64),
    cairns: sanitizeCairnTiles(raw.cairns),
    photographedVistaIds: toPrefixedIds(raw.photographedVistaIds, 'vista_', 64),
    trialBestTimes: sanitizeTrialBestTimes(raw.trialBestTimes),
    lavaTubeLoot: sanitizeTubeLootIds(raw.lavaTubeLoot),
    phobosPhotoSols: sanitizePhobosPhotoSols(raw.phobosPhotoSols),
    bounties: sanitizeBountyState(raw.bounties),
    collectedMinorFindCategories: toKnownUniqueIds(raw.collectedMinorFindCategories, VALID_MINOR_CATEGORIES),
    minorFindProgress: Math.max(0, Math.floor(toFiniteNumber(raw.minorFindProgress, 0))),
    analysedSampleIds: toKnownUniqueIds(raw.analysedSampleIds, VALID_SAMPLE_IDS),
    analysedMinorFindCategories: toKnownUniqueIds(raw.analysedMinorFindCategories, VALID_MINOR_CATEGORIES),
    mysterySiteDiscovered: Boolean(raw.mysterySiteDiscovered),
    discoveredStorySpotIds: toStringArray(raw.discoveredStorySpotIds),
    discoveredStorySpotKinds: toStringArray(raw.discoveredStorySpotKinds),
    supplyDropsClaimed: Math.max(0, Math.floor(toFiniteNumber(raw.supplyDropsClaimed, 0))),
    activeQuests: sanitizeActiveQuests(raw.activeQuests),
    completedQuestIds: toStringArray(raw.completedQuestIds),
    novaBond: Math.max(0, Math.min(100, toFiniteNumber(raw.novaBond, 0))),
    ...(sanitizeRoverState(raw.rover) ? { rover: sanitizeRoverState(raw.rover) } : {}),
    ...(typeof raw.oxygenLevel === 'number' && Number.isFinite(raw.oxygenLevel) && raw.oxygenLevel > 0
      ? { oxygenLevel: Math.round(Math.min(200, raw.oxygenLevel) * 10) / 10 }
      : {}),
  };
}

function parseMoonChapter(raw: unknown, hasWorldSave: boolean): MoonChapterData {
  if (!isPlainObject(raw)) {
    return createDefaultMoonChapter(hasWorldSave);
  }
  return {
    relicIds: toStringArray(raw.relicIds),
    secretIds: toStringArray(raw.secretIds),
    iceScannedIds: toStringArray(raw.iceScannedIds),
    monumentIds: toStringArray(raw.monumentIds),
    lunarRockIds: toStringArray(raw.lunarRockIds),
    thumperFired: Boolean(raw.thumperFired),
    completed: Boolean(raw.completed),
    rpApplied: Boolean(raw.rpApplied),
  };
}

/**
 * Parse and validate a raw JSON save payload (v1/v2/v3), migrating it to v3.
 * Returns null if the payload is corrupt or not a JSON object.
 */
export function parseSavedProgressPayload(rawJson: string): GameProgress | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isPlainObject(parsed)) {
      return null;
    }

    const rawChapter = toFiniteNumber(parsed.currentChapter, 0);
    const currentChapter =
      Number.isInteger(rawChapter) && rawChapter >= 0 && rawChapter <= 8 ? rawChapter : 0;

    const worldSave =
      parsed.worldSave !== undefined && parsed.worldSave !== null
        ? sanitizeWorldSave(parsed.worldSave)
        : undefined;

    const stormDecisionMade =
      typeof parsed.stormDecisionMade === 'string' || parsed.stormDecisionMade === null
        ? parsed.stormDecisionMade
        : null;

    return {
      version: 3,
      currentChapter,
      unlockedMissions: toStringArray(parsed.unlockedMissions),
      solvedMiniGames: toStringArray(parsed.solvedMiniGames),
      quizzesCompleted: toStringArray(parsed.quizzesCompleted),
      badges: toStringArray(parsed.badges),
      diagnosticsCompleted: toStringArray(parsed.diagnosticsCompleted),
      repairedSubsystems: toStringArray(parsed.repairedSubsystems),
      stormDecisionMade,
      isMuted: typeof parsed.isMuted === 'boolean' ? parsed.isMuted : false,
      ...(worldSave ? { worldSave } : {}),
      moonChapter: parseMoonChapter(parsed.moonChapter, Boolean(worldSave)),
    };
  } catch {
    return null;
  }
}

/**
 * Retrieve saved progress with v1 & v2 backward compatibility, validation, and migration to v3
 */
export const getSavedProgress = (): GameProgress => {
  try {
    for (const storageKey of [STORAGE_KEY_V3, STORAGE_KEY_V2, STORAGE_KEY_V1]) {
      const raw = localStorage.getItem(storageKey);
      if (!raw) continue;
      const migrated = parseSavedProgressPayload(raw);
      if (migrated) {
        return migrated;
      }
    }
    return createDefaultProgress();
  } catch (err) {
    console.warn('[SaveManager] Failed to read save from localStorage:', err);
    return createDefaultProgress();
  }
};

/**
 * Save progress with optional throttling and storage error handling
 */
export const saveProgress = (progress: GameProgress, force = false): boolean => {
  if (typeof window !== 'undefined' && (window as unknown as { __disableAutoSave?: boolean }).__disableAutoSave) {
    return false;
  }
  const now = Date.now();
  if (!force && now - lastSaveTimestamp < SAVE_THROTTLE_MS) {
    return false;
  }

  try {
    const payload = JSON.stringify({ ...progress, version: 3 });
    localStorage.setItem(STORAGE_KEY_V3, payload);
    lastSaveTimestamp = now;
    return true;
  } catch (err) {
    console.error('[SaveManager] Failed to write save to localStorage (storage full?):', err);
    return false;
  }
};

/**
 * Convenience helper to save or update open-world Mars exploration progress
 */
export const saveWorldProgress = (worldData: Partial<WorldSaveData>, force = false): boolean => {
  const current = getSavedProgress();
  const existingWorld = current.worldSave || {
    version: 3 as const,
    seed: 19970704,
    playerTileX: 0,
    playerTileY: 0,
    playerFacing: 'down' as const,
    collectedPartIds: [],
    completedEquipmentIds: [],
    exploredFog: null,
    shipRepaired: false,
    playTimeSeconds: 0,
    lastSavedAt: Date.now(),
    collectedSampleIds: [],
    discoveredLandmarkIds: [],
    recoveredLogIds: [],
    solTime: 0.35,
    researchPoints: 0,
    upgrades: { jetpack: 0, scan: 0, minimap: 0 },
    bonusRpWreckIds: [],
    collectedMinorFindIds: [],
    minorFindProgress: 0,
    discoveredStorySpotIds: [],
    discoveredStorySpotKinds: [],
    supplyDropsClaimed: 0,
    activeQuests: [],
    completedQuestIds: [],
  };

  const updatedWorld: WorldSaveData = {
    ...existingWorld,
    ...worldData,
    version: 3,
    lastSavedAt: Date.now(),
  };

  const updatedProgress: GameProgress = {
    ...current,
    currentChapter: 4,
    worldSave: updatedWorld,
  };

  return saveProgress(updatedProgress, force);
};

/**
 * Check if a playable saved open-world run exists
 */
export const hasSavedWorldRun = (): boolean => {
  const progress = getSavedProgress();
  return (
    !!progress.worldSave &&
    (progress.worldSave.collectedPartIds.length > 0 ||
      progress.worldSave.playTimeSeconds > 5 ||
      (progress.worldSave.exploredFog?.revealedCount ?? 0) > 20)
  );
};

/**
 * Accessibility: Reduce Motion Preference
 */
const REDUCE_MOTION_STORAGE_KEY = 'mars_reduce_motion';

export const isReduceMotionEnabled = (): boolean => {
  try {
    const stored = localStorage.getItem(REDUCE_MOTION_STORAGE_KEY);
    if (stored !== null) {
      return stored === 'true';
    }
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    // fallback
  }
  return false;
};

export const setReduceMotionEnabled = (enabled: boolean): void => {
  try {
    localStorage.setItem(REDUCE_MOTION_STORAGE_KEY, String(enabled));
  } catch (err) {
    console.warn('[SaveManager] Failed to save reduce-motion setting:', err);
  }
};

/**
 * Relaxed Exploration Mode: disables suit oxygen drain and hides O₂ meter.
 */
const RELAXED_MODE_STORAGE_KEY = 'mars_relaxed_mode';

export const isRelaxedModeEnabled = (): boolean => {
  try {
    return localStorage.getItem(RELAXED_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

export const setRelaxedModeEnabled = (enabled: boolean): void => {
  try {
    localStorage.setItem(RELAXED_MODE_STORAGE_KEY, String(enabled));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('mars-settings-changed'));
    }
  } catch (err) {
    console.warn('[SaveManager] Failed to save relaxed-mode setting:', err);
  }
};

/**
 * Reset all progress (New Game)
 */
export const resetProgress = (): GameProgress => {
  try {
    localStorage.removeItem(STORAGE_KEY_V3);
    localStorage.removeItem(STORAGE_KEY_V2);
    localStorage.removeItem(STORAGE_KEY_V1);
  } catch (err) {
    console.warn('[SaveManager] Failed to remove save from localStorage:', err);
  }
  return createDefaultProgress();
};
