import type { MinorFindItem, O2CacheItem, SurveySiteItem, WorldChunkManager } from './world/chunk';
import type { PlacedEquipment, PlacedLandmark, PlacedSample, PlacedStorySpot } from './world/placement';
import type { GameProgress, PlayerUpgrades } from './systems/saveManager';
import type {
  CompassPointerSnapshot,
  WorldNovaState,
  WorldPlayerState,
} from './components/world/worldTypes';
import type { NovaHudSnapshot } from './components/world/novaBrain';
import type { OxygenHudState } from './components/world/oxygen';

export interface ChasmCollisionCheckResult {
  side: string;
  speed: string;
  insideVoid: boolean;
  stuck: boolean;
  passed: boolean;
}

export interface BfsSeedReachabilityResult {
  seed: number | string;
  shipReachable: boolean;
  totalWrecks: number;
  unreachedWrecksCount: number;
  totalSamples: number;
  unreachedSamplesCount: number;
  totalLandmarks: number;
  unreachedLandmarksCount: number;
  allReachable: boolean;
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
    __disableAutoSave?: boolean;
    __getSavedProgress?: () => GameProgress;
    __saveCurrentWorldState?: () => boolean;

    // WorldScene QA debug hooks
    __teleportPlayer?: (targetTileX: number, targetTileY: number) => void;
    __getWorld?: () => WorldChunkManager;
    __getEquipmentList?: () => PlacedEquipment[];
    __setPlayerFacing?: (facing: 'down' | 'up' | 'left' | 'right') => void;
    __setPlayerMoving?: (moving: boolean, frame?: number) => void;
    __setNovaFacing?: (facing: 'down' | 'up' | 'left' | 'right', relX?: number, relY?: number) => void;
    __setNovaMoving?: (moving: boolean, frame?: number) => void;
    __getPlayer?: () => WorldPlayerState;
    __getNova?: () => WorldNovaState;
    __getSamplesList?: () => PlacedSample[];
    __getLandmarksList?: () => PlacedLandmark[];
    __getStorySpotsList?: () => PlacedStorySpot[];
    __teleportToStorySpot?: (indexOrKind?: number | string) => { success: boolean; id?: string; kind?: string; name?: string };
    __spawnSupplyDrop?: () => void;
    __teleportToSupplyDrop?: () => { success: boolean; id?: string; directionLabel?: string; distTiles?: number };
    __getActiveQuests?: () => Array<{ id: string; progress: number }>;
    __triggerDustStorm?: (phase?: 'warning' | 'active' | 'clear') => void;
    __setSolTime?: (solTime: number) => void;
    __teleportToNearestNightGlint?: () => { success: boolean; id?: string; category?: string };
    __getMinorFindsNearby?: () => MinorFindItem[];
    __getMinorFindState?: () => { collected: string[]; lost: string[]; shipSafe: string[] };
    __getFieldSitesNearby?: () => {
      caches: Array<O2CacheItem & { revealed: boolean; opened: boolean }>;
      sites: Array<SurveySiteItem & { scanned: boolean }>;
    };
    __getFieldSiteState?: () => {
      revealed: string[];
      opened: string[];
      scanned: string[];
      scanSiteId: string | null;
      scanProgress: number;
      nearbyCacheId: string | null;
    };
    __teleportToO2Cache?: (opts?: { unrevealedOnly?: boolean }) => { success: boolean; id?: string };
    __teleportNearSurveySite?: () => {
      success: boolean;
      id?: string;
      worldX?: number;
      worldY?: number;
      host?: 'outcrop' | 'brine';
    };
    __setDronePosition?: (x: number, y: number) => boolean;
    __setUpgradeLevel?: (key: string, level: number) => PlayerUpgrades;
    __triggerMeteorShower?: (warningS?: number) => void;
    __getMeteorState?: () => {
      phase: 'idle' | 'warning' | 'falling';
      timerS: number;
      showerCount: number;
      fragments: Array<{ id: string; worldX: number; worldY: number; buriedInS: number }>;
    };
    __teleportToMeteorFragment?: () => { success: boolean; id?: string };
    __setResearchPoints?: (rp: number) => void;
    __getWeatherStations?: () => {
      stations: Array<{ id: string; tileX: number; tileY: number; worldX: number; worldY: number; factIndex: number; repaired: boolean }>;
      repair: { stationId: string; needle: number; dir: 1 | -1; zoneStart: number; zoneWidth: number; hits: number; misses: number; flashS: number } | null;
      forecastS: number | null;
    };
    __teleportToWeatherStation?: (index?: number) => { success: boolean; id?: string };
    __setStormTimer?: (seconds: number) => void;
    __getOutposts?: () => Array<{ id: string; tileX: number; tileY: number; worldX: number; worldY: number }>;
    __triggerOutpostAction?: () => void;
    __getLandmarks?: () => {
      cairns: Array<{ id: string; tileX: number; tileY: number; worldX: number; worldY: number }>;
      vistas: Array<{ id: string; tileX: number; tileY: number; worldX: number; worldY: number; name: string; factIndex: number; photographed: boolean }>;
    };
    __triggerCairnAction?: () => void;
    __teleportToVista?: (index?: number) => { success: boolean; id?: string };
    __getTrials?: () => {
      tracks: Array<{ id: string; name: string; parS: number; lengthPx: number; gates: Array<{ tileX: number; tileY: number; worldX: number; worldY: number }> }>;
      run: { trackId: string; nextGate: number; passed: number; elapsedS: number } | null;
      best: Record<string, number>;
    };
    __driveRoverTo?: (x: number, y: number) => boolean;
    __getLavaTubes?: () => {
      tubes: Array<{ id: string; name: string; tileX: number; tileY: number; worldX: number; worldY: number; layoutIndex: number; rareIndex: number }>;
      inside: { tubeId: string; x: number; y: number } | null;
      looted: string[];
    };
    __teleportToLavaTube?: (index?: number) => { success: boolean; id?: string };
    __tubeReach?: (kind: 'ice' | 'rare' | 'exit', index?: number) => boolean;
    __getSky?: () => {
      plan: { sol: number; twist: 'normal' | 'calm' | 'bright' | 'clear'; transitAt: number | null };
      solTime: number;
      phobosPhotoSols: number[];
      devils: Array<{ id: number; x: number; y: number; spent: boolean }>;
      roverBattery: number;
    };
    __setSkyPlan?: (patch: { twist?: 'normal' | 'calm' | 'bright' | 'clear'; transitAt?: number | null }) => void;
    __spawnDustDevil?: (dx: number, dy: number) => number;
    __setRoverBattery?: (pct: number) => void;
    __getBounties?: () => { active: Array<{ id: string; progress: number }>; boardSol: number; taken: string[]; completedCount: number };
    __teleportToNearestMinorFind?: () => { success: boolean; id?: string; category?: string };
    __getDiscoveredLandmarks?: () => string[];
    __getRecoveredLogs?: () => string[];
    __getResearchPoints?: () => number;
    __getUpgrades?: () => PlayerUpgrades;
    __getDroneState?: () => {
      phase: 'docked' | 'flying' | 'returning';
      x: number;
      y: number;
      battery: number;
    };
    __teleportToMysterySite?: () => { success: boolean; tileX?: number; tileY?: number; distanceFromSpawn?: number };
    __getSignalState?: () => { strengthPct: number; locked: boolean; discovered: boolean };
    __getNovaBondState?: () => NovaHudSnapshot;
    __setNovaBond?: (bond: number) => void;
    __getOxygenState?: () => OxygenHudState;
    __setOxygen?: (level?: number | 'full') => void;
    __teleportToRover?: () => { success: boolean; x?: number; y?: number; battery?: number };
    __getRoverState?: () => { unlocked: boolean; isDriving: boolean; x: number; y: number; battery: number; speed: number };
    __getCollectedPartIds?: () => string[];
    __getRecoveredLogIds?: () => string[];
    __getBonusRpWreckIds?: () => string[];
    __teleportToWreck?: (wreckIdOrIndex: string | number) => { success: boolean; id?: string; name?: string };
    __teleportToSample?: (index?: number) => void;
    __collectSampleId?: (id: string) => void;
    __teleportToLandmark?: (
      indexOrId?: number | string,
    ) => { success: boolean; name?: string; id?: string };
    __teleportNearLandmark?: (
      indexOrId?: number | string,
      offsetTilesBelow?: number,
    ) => {
      success: boolean;
      name?: string;
      id?: string;
      bounds?: {
        minX: number;
        maxX: number;
        minY: number;
        maxY: number;
        centerX: number;
        centerY: number;
        wPx: number;
        hPx: number;
      };
      playerPos?: { x: number; y: number };
      distTilesBelow?: number;
      distTilesX?: number;
      distTilesY?: number;
    };
    __dismissLandmarkToast?: () => void;
    __grantPart?: () => void;
    __grantAllParts?: () => void;
    __getCameraTransform?: () => {
      cameraX: number;
      cameraY: number;
      scale: number;
      viewportWidth: number;
      viewportHeight: number;
      viewCenterW: number;
      viewCenterH: number;
    };
    __testChasmCollision?: () => {
      success: boolean;
      reason?: string;
      allPassed?: boolean;
      results?: ChasmCollisionCheckResult[];
    };
    __testBFSReachability?: (seeds?: (string | number)[]) => {
      allSeedsPassed: boolean;
      seedResults: BfsSeedReachabilityResult[];
    };
    __getParticleStats?: () => { liveFootprints: number; liveDustPuffs: number };
    __teleportToBiome?: (biomeName: string) => { success: boolean; tileX?: number; tileY?: number };
    __getCompassPointerLabels?: () => CompassPointerSnapshot[];
    __setReduceMotion?: (enabled: boolean) => void;
    __isReduceMotion?: () => boolean;
    __getCameraShake?: () => { time: number; intensity: number; duration: number };
    __triggerCameraShake?: (intensity?: number, duration?: number) => void;
    __checkSampleBiomes?: (targetSeed?: number | string) => {
      seed: number | string;
      allMatch: boolean;
      total: number;
      samples: Array<{
        id: string;
        name: string;
        rarity: string;
        biome: string;
        preferredBiomes: string[];
        matches: boolean;
      }>;
    };

    // MoonScene QA debug hooks
    __moonTeleport?: (tx: number, ty: number) => { success: boolean; tx: number; ty: number };
    __moonDebug?: { getPlayerSpriteHeight: () => number; getZoom: () => number };

    // MiniGameShell & Mini-game QA debug hooks
    __triggerMiniGameAssist?: () => boolean;
    __triggerMiniGameWin?: (winStars?: 1 | 2 | 3) => boolean;
    __pingGame?: {
      getState: () => unknown;
      setAutopilot: (mode: 'perfect' | 'miss') => void;
      fire: () => void;
    };
    __lunaGame?: {
      getState: () => unknown;
      getEarthRect: () => unknown;
      getLanderMetrics: () => unknown;
      setAutopilot: (mode: 'perfect' | 'none' | 'hold') => void;
    };
    __lostGame?: {
      getState: () => unknown;
      scanSquare: (x: number, y: number) => void;
      setAutopilot: (mode: 'perfect' | 'smart' | 'random') => void;
    };
    __lrvAutoplay?: () => void;
    __deepSpaceAutoplay?: () => void;
    __insightAutoplay?: () => Promise<void>;
    __blueberryAutoplay?: () => void;
    __craterAutoplay?: () => void;
    __marathonAutoplay?: () => void;
    __phoenixAutoplay?: () => void;
    __phoenixTriggerStage2?: () => void;
    __sojournerAutoplay?: () => Promise<void>;
    __spiritAutoplay?: () => void;
    __surveyorAutoplay?: () => void;
  }
}

export {};
