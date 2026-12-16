import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useDirectionalInput } from '../systems/useDirectionalInput';
import { atlas } from '../render/atlas';
import { updateWorldFrame } from './world/worldUpdate';
import { renderWorldFrame } from './world/worldRenderer';
import type {
  WorldSceneConfig,
  WorldSceneProps,
  FootprintDecal,
  WorldParticle,
  CompassPointerSnapshot,
  WorldDebugInfo,
  WorldActiveMiniGame,
  WorldNovaDialogue,
  SolTimeDisplay,
  MinorFindToastData,
  StorySpotToastData,
  ActiveSupplyDrop,
  SupplyDropHudState,
  QuestToastData,
  DustStormHudState,
  DustStormPhase,
} from './world/worldTypes';
export type { WorldSceneConfig };
import { WorldChunkManager, type MinorFindItem, type O2CacheItem, type SurveySiteItem } from '../world/chunk';
import { SURVEY_FACTS } from '../data/surveyFacts';
import {
  confirmOutpostAction,
  describeOutpostRefusal,
  makeOutpost,
  resolveOutpostAction,
  type Outpost,
  type OutpostConfirmState,
} from './world/outposts';
import {
  isCairnTileOk,
  isOutpostTileOk,
  type CairnHudState,
  type FieldBuildContext,
  type TrialHudState,
  type OutpostHudState,
  type VistaHudState,
  type WeatherHudState,
  type WeatherRepairEvent,
} from './world/worldUpdate';
import { getForecastHorizonS, type WeatherRepairState, type WeatherStation } from './world/weatherStations';
import { WEATHER_FACTS } from '../data/weatherFacts';
import { VISTA_FACTS } from '../data/vistaFacts';
import {
  createTubeRuntime,
  getReachableTubeTiles,
  getTubeLayout,
  HIDDEN_TUBE_HUD,
  TUBE_TILE,
  type LavaTube,
  type TubeHudState,
  type TubeRuntime,
  type TubeTarget,
} from './world/lavaTubes';
import { updateTubeFrame } from './world/lavaTubeUpdate';
import { renderTubeFrame } from './world/lavaTubeRenderer';
import { getVistaPhotoBonus, INITIAL_SKY_HUD, SOL_TWIST_INFO, type SkyHudState, type SolPlan } from './world/skyEvents';
import { createDustDevilState, type DustDevilState } from './world/dustDevils';
import { BLUE_SUNSET_FACT, DUST_DEVIL_FACTS, PHOBOS_TRANSIT_FACT } from '../data/skyFacts';
import { LAVA_TUBE_FACTS, LAVA_TUBE_RARE_FINDS } from '../data/lavaTubeFacts';
import {
  createTrialRuntime,
  formatTrialTime,
  resolveTrialReward,
  type TrialRuntime,
  type TrialStepEvent,
  type TrialTrack,
} from './world/timeTrials';
import {
  acceptBounty,
  applyBountyEvent,
  BOUNTY_DEFS_BY_ID,
  createBountyState,
  dropBounty,
  getBountyOffers,
  refreshBountyBoard,
  sanitizeBountyState,
  type BountyDef,
  type BountyKind,
  type BountyState,
  type BountySupply,
} from './world/bounties';
import {
  canTakeVistaPhoto,
  describeCairnRefusal,
  makeCairn,
  resolveCairnAction,
  type Cairn,
  type Vista,
} from './world/landmarks';
import {
  createMeteorShowerState,
  directionLabel,
  forceMeteorWarning,
  type MeteorShowerState,
  type MeteorStepResult,
} from './world/meteorShower';
import {
  createFieldSitesRuntime,
  gatherNearbyChunkItems,
  revealO2CachesInRadius,
  type FieldSitesRuntime,
} from './world/fieldSites';
import { SeededRNG } from '../world/noise';
import { MINOR_FIND_DEFS, type MinorFindCategory } from '../data/minorFinds';
import {
  canAnalyseMinorCategory,
  canAnalyseSample,
  MINOR_CATEGORY_ANALYSES,
  SAMPLE_ANALYSES,
} from '../data/rockAnalysis';
import {
  applyQuestEvent,
  fillActiveQuests,
  type ActiveQuestState,
  type QuestEligibilityContext,
  type QuestProgressEvent,
} from '../data/quests';
import { PLAY_RADIUS_TILES, type PlacedMysterySite, type PlacedStorySpot } from '../world/placement';
import { CollisionSystem } from '../world/collision';
import { EquipmentPlacementSystem, PlacedEquipment, PlacedSample, PlacedLandmark } from '../world/placement';
import { MYSTERY_SITE_DEFINITION, MYSTERY_SITE_RP_REWARD } from '../data/mysterySignal';
import { computeSignalStatus, getSignalTier, SIGNAL_TIER_NOVA_LINES, type SignalStatusSnapshot } from './world/signal';
import { SHIP_PARTS, EquipmentDefinition, EQUIPMENT_DEFINITIONS } from '../data/equipment';
import { SCIENCE_SAMPLES } from '../data/samples';
import { LANDMARK_DEFINITIONS } from '../data/landmarks';
import { ORDERED_LOGS, getLogForPart, getLogForWreck, deriveLogIdsFromParts } from '../data/logs';
import { useWorldInput } from './world/useWorldInput';
import {
  buildDroneHudState,
  createInitialDroneState,
  DRONE_MIN_LAUNCH_BATTERY,
  toggleScoutDrone,
  type DroneHudState,
  type ScoutDroneState,
} from './world/drone';
import {
  MARS_ROVER_CONSTANTS,
  buildRoverHudState,
  canBoardMarsRover,
  createInitialRoverState,
  findSafeDismountSpot,
  findSafeRoverSpot,
  type MarsRoverState,
  type RoverHudState,
} from './world/rover';
import {
  applyPetBond,
  applyQuestBond,
  buildNovaHudSnapshot,
  createInitialNovaBrainState,
  resetNovaBehaviour,
  setNovaBond,
  startNovaFetch,
  triggerCollectionReaction,
  type FetchCandidate,
  type NovaBrainState,
  type NovaHudSnapshot,
  type NovaTierUnlock,
} from './world/novaBrain';
import {
  createInitialOxygenState,
  computeOxygenBlackoutLoss,
  refillOxygen,
  syncOxygenCapacity,
  type OxygenHudState,
  type OxygenState,
} from './world/oxygen';
import { WorldHud } from './world/WorldHud';
import { WorldModals } from './world/WorldModals';
import { GAME_CONSTANTS } from '../data/gameFacts';
import { pushNovaEvent, clearNovaEvents, MarsGameContext } from '../data/novaContext';
import { fetchMarsLiveTelemetry, getMarsTelemetrySync, MARS_SCIENTIFIC_CONSTANTS } from '../services/nasaService';
import { FogOfWarSystem, MinimapRenderer, MINIMAP_VIEW_RADIUS, REVEAL_RADIUS_TILES } from '../render/minimap';
import { saveWorldProgress, getSavedProgress, saveProgress, resetProgress, formatPlayTime, PlayerUpgrades, GameProgress, isReduceMotionEnabled, setReduceMotionEnabled, isRelaxedModeEnabled } from '../systems/saveManager';
import {
  canPurchaseUpgrade,
  getNextUpgradeCost,
  getUpgradeLevel,
  normalizePlayerUpgrades,
  UPGRADE_SPECS_BY_KEY,
  type UpgradeKey,
} from '../data/upgrades';
import { getSampleResearchPoints } from '../data/samples';
import { sound } from '../systems/audio';

export const CAMERA_SCALE = 3;

import { isDebugMode } from '../systems/debug';
export { isDebugMode };

export const WorldScene: React.FC<WorldSceneProps> = ({
  config = { seed: 19970704 },
  onExitToMenu,
  onOpenArchive,
  onRestartWithSeed,
  isMuted,
  onToggleSound,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Debug HUD overlay (Toggle with F3) & Tile Debugger (Toggle with F4)
  const [showDebug, setShowDebug] = useState<boolean>(false);
  const [showTileDebug, setShowTileDebug] = useState<boolean>(false);
  const [debugInfo, setDebugInfo] = useState<WorldDebugInfo>({
    fps: 60,
    seed: config.seed,
    tileX: 0,
    tileY: 0,
    biome: 'rocky',
    chunksLoaded: 0,
    playerFacing: 'down',
    playerSprite: 'player_idle_down',
    novaFacing: 'down',
    novaSprite: 'nova_idle_down',
    heldKeysList: '',
    exploredTiles: 0,
    exploredChunks: 0,
    viewRadius: MINIMAP_VIEW_RADIUS,
    revealRadius: REVEAL_RADIUS_TILES,
  });

  // World, Collision, and Placement managers
  const worldRef = useRef<WorldChunkManager>(new WorldChunkManager(config.seed));
  const collisionRef = useRef<CollisionSystem>(new CollisionSystem(worldRef.current));
  const placementRef = useRef<EquipmentPlacementSystem | null>(null);
  const equipmentListRef = useRef<PlacedEquipment[]>([]);
  const samplesListRef = useRef<PlacedSample[]>([]);

  // Minimap & Fog-of-War Systems
  const fogRef = useRef<FogOfWarSystem>(new FogOfWarSystem());
  const minimapRendererRef = useRef<MinimapRenderer>(new MinimapRenderer());
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Enlarged Full Map Overlay state (Toggle with M or Minimap tap)
  const [isMapOpen, setIsMapOpen] = useState<boolean>(false);
  const isMapOpenRef = useRef<boolean>(false);
  isMapOpenRef.current = isMapOpen;

  // NOVA Interactive AI Companion Chatbot Modal state (Toggle with N or HUD button)
  const [isNovaChatOpen, setIsNovaChatOpen] = useState<boolean>(false);
  const isNovaChatOpenRef = useRef<boolean>(false);
  isNovaChatOpenRef.current = isNovaChatOpen;

  // Nova Hint on first full map open
  const hasSeenMapHintRef = useRef<boolean>(false);
  const hasSeenAllPartsHintRef = useRef<boolean>(false);

  // Gameplay State: Completed Equipment & Collected Ship Parts
  const [completedEquipmentIds, setCompletedEquipmentIds] = useState<string[]>([]);
  const [collectedPartIds, setCollectedPartIds] = useState<string[]>([]);
  const completedRef = useRef<string[]>([]);
  completedRef.current = completedEquipmentIds;
  const collectedPartIdsRef = useRef<string[]>([]);
  collectedPartIdsRef.current = collectedPartIds;

  // Field Science Samples State
  const [collectedSampleIds, setCollectedSampleIds] = useState<string[]>([]);
  const collectedSamplesRef = useRef<string[]>([]);
  collectedSamplesRef.current = collectedSampleIds;
  const [nearbySample, setNearbySample] = useState<PlacedSample | null>(null);
  const nearbySampleRef = useRef<PlacedSample | null>(null);
  const [sampleToast, setSampleToast] = useState<{ name: string; fact: string } | null>(null);

  // Minor Field Finds State (chunk-generated frequent collectibles)
  const [collectedMinorFindIds, setCollectedMinorFindIds] = useState<string[]>([]);
  const collectedMinorFindIdsRef = useRef<Set<string>>(new Set());
  const collectedMinorFindArrayRef = useRef<string[]>([]);
  const [collectedMinorFindCategories, setCollectedMinorFindCategories] = useState<string[]>([]);
  const collectedMinorFindCategoriesRef = useRef<string[]>([]);
  const minorFindProgressRef = useRef<number>(0);
  const shipSafeMinorFindIdsRef = useRef<string[]>([]);
  const lostMinorFindIdsRef = useRef<string[]>([]);

  // Field sites: buried O2 caches & drone survey beacons (state by ID; chunks regenerate)
  const fieldSitesRef = useRef<FieldSitesRuntime>(createFieldSitesRuntime());
  const [nearbyO2Cache, setNearbyO2Cache] = useState<O2CacheItem | null>(null);

  // Night-time meteor showers (not saved; a reload restarts the countdown)
  const meteorRef = useRef<MeteorShowerState>(createMeteorShowerState());
  const meteorAnnouncedShowerRef = useRef<number>(-1);

  // Field outposts (saved; RP deposit refunded on pack-up)
  const outpostsRef = useRef<Outpost[]>([]);
  const outpostConfirmRef = useRef<OutpostConfirmState | null>(null);
  const lastOutpostHudKeyRef = useRef<string>('');
  const triggerOutpostActionRef = useRef<() => void>(() => {});
  // Cairns (saved tile list) and vistas (positions from the seed; only photographed IDs are saved)
  const cairnsRef = useRef<Cairn[]>([]);
  const lastCairnHudKeyRef = useRef<string>('');
  const triggerCairnActionRef = useRef<() => void>(() => {});
  const vistasRef = useRef<Vista[]>([]);
  const vistasKeyRef = useRef<string>('');
  const photographedVistaIdsRef = useRef<Set<string>>(new Set());
  const lastVistaHudKeyRef = useRef<string>('');
  const [cairnHud, setCairnHud] = useState<CairnHudState>({ mode: 'hidden', count: 0 });
  const [vistaHud, setVistaHud] = useState<VistaHudState>({ vista: null, photographedCount: 0, total: 0 });
  const [photoFlashKey, setPhotoFlashKey] = useState(0);
  // Rover time trials (courses from the seed; only best times are saved) and terminal bounties
  const trialTracksRef = useRef<TrialTrack[]>([]);
  const trialTracksKeyRef = useRef<string>('');
  const trialRuntimeRef = useRef<TrialRuntime>(createTrialRuntime());
  const trialBestTimesRef = useRef<Record<string, number>>({});
  const lastTrialHudKeyRef = useRef<string>('');
  const [trialHud, setTrialHud] = useState<TrialHudState>({
    mode: 'hidden',
    trackName: '',
    elapsedS: 0,
    passed: 0,
    total: 0,
    parS: 0,
    bestS: null,
  });
  // Lava tubes: entrances come from the seed; only what was collected inside is saved
  const lavaTubesRef = useRef<LavaTube[]>([]);
  const lavaTubesKeyRef = useRef<string>('');
  const tubeLootedIdsRef = useRef<Set<string>>(new Set());
  const lastTubeHudKeyRef = useRef<string>('');
  /** Set while exploring a tube; the surface player stays parked at the entrance meanwhile. */
  const tubeRuntimeRef = useRef<TubeRuntime | null>(null);
  const insideTubeRef = useRef<boolean>(false);
  const tubeFactIndexRef = useRef<number>(0);
  const [tubeHud, setTubeHud] = useState<TubeHudState>(HIDDEN_TUBE_HUD);
  /** Today's sky (sol 0 = not rolled yet, so the first roll after a load is not announced). */
  const solPlanRef = useRef<SolPlan>({ sol: 0, twist: 'normal', transitAt: null });
  const phobosPhotoSolsRef = useRef<Set<number>>(new Set());
  const lastSkyHudKeyRef = useRef<string>('');
  const [skyHud, setSkyHud] = useState<SkyHudState>(INITIAL_SKY_HUD);
  const dustDevilsRef = useRef<DustDevilState>(createDustDevilState());
  const dustDevilFactIndexRef = useRef<number>(0);
  const bountyRef = useRef<BountyState>(createBountyState());
  const bountyViewDirtyRef = useRef<boolean>(true);
  const bountyEventRef = useRef<(kind: BountyKind) => void>(() => {});
  const [bountyBoard, setBountyBoard] = useState<{
    sol: number;
    offers: BountyDef[];
    active: { def: BountyDef; progress: number }[];
  }>({ sol: 1, offers: [], active: [] });
  // Weather stations (positions derived from the seed; only repaired IDs are saved)
  const weatherStationsRef = useRef<WeatherStation[]>([]);
  const weatherStationsKeyRef = useRef<string>('');
  const repairedWeatherStationIdsRef = useRef<Set<string>>(new Set());
  const weatherRepairRef = useRef<WeatherRepairState | null>(null);
  const lastWeatherHudKeyRef = useRef<string>('');
  const lastForecastSRef = useRef<number | null>(null);
  const forecastAnnouncedRef = useRef<boolean>(false);
  const [weatherHud, setWeatherHud] = useState<WeatherHudState>({ station: null, repairing: false, hits: 0, repairedCount: 0 });
  const [stormForecastS, setStormForecastS] = useState<number | null>(null);

  const [outpostHud, setOutpostHud] = useState<OutpostHudState>({
    mode: 'hidden',
    rp: 0,
    armed: false,
    inShelter: false,
  });

  // Suit Oxygen (O2) & Relaxed Exploration Mode
  const relaxedModeRef = useRef<boolean>(isRelaxedModeEnabled());
  const oxygenRef = useRef<OxygenState>(createInitialOxygenState(0));
  const lastOxygenHudKeyRef = useRef<string>('');
  const [oxygenHud, setOxygenHud] = useState<OxygenHudState>(() => ({
    visible: !isRelaxedModeEnabled(),
    current: GAME_CONSTANTS.OXYGEN.BASE_MAX,
    maxCapacity: GAME_CONSTANTS.OXYGEN.BASE_MAX,
    pct: 100,
    isLow: false,
    isCritical: false,
    isRefilling: false,
    isSheltered: true,
    isRespawning: false,
    respawnAlpha: 0,
  }));

  // Rock Analyser (Codex specimen & minor-find category deep science assays)
  const [analysedSampleIds, setAnalysedSampleIds] = useState<string[]>([]);
  const analysedSampleIdsRef = useRef<string[]>([]);
  const [analysedMinorFindCategories, setAnalysedMinorFindCategories] = useState<string[]>([]);
  const analysedMinorFindCategoriesRef = useRef<string[]>([]);
  const [nearbyMinorFind, setNearbyMinorFind] = useState<MinorFindItem | null>(null);
  const nearbyMinorFindRef = useRef<MinorFindItem | null>(null);
  const [minorFindToast, setMinorFindToast] = useState<MinorFindToastData | null>(null);
  const minorFindToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Story Spots State (16 biome-appropriate geological micro-scenes across 8 kinds)
  const storySpotsListRef = useRef<PlacedStorySpot[]>([]);
  // Mystery Signal Final Site State (deterministic beacon beyond outer wreck ring)
  const mysterySiteRef = useRef<PlacedMysterySite | null>(null);
  const [mysterySiteDiscovered, setMysterySiteDiscovered] = useState<boolean>(false);
  const mysterySiteDiscoveredRef = useRef<boolean>(false);
  const [isNearMysterySite, setIsNearMysterySite] = useState<boolean>(false);
  const isNearMysterySiteRef = useRef<boolean>(false);
  const [showMysterySiteModal, setShowMysterySiteModal] = useState<boolean>(false);
  const lastSignalHudKeyRef = useRef<string>('');
  const [signalHud, setSignalHud] = useState<SignalStatusSnapshot>(() =>
    computeSignalStatus(0, false, 0, 0, 130, 0),
  );
  const [discoveredStorySpotIds, setDiscoveredStorySpotIds] = useState<string[]>([]);
  const discoveredStorySpotIdsRef = useRef<string[]>([]);
  discoveredStorySpotIdsRef.current = discoveredStorySpotIds;
  const [discoveredStorySpotKinds, setDiscoveredStorySpotKinds] = useState<string[]>([]);
  const discoveredStorySpotKindsRef = useRef<string[]>([]);
  discoveredStorySpotKindsRef.current = discoveredStorySpotKinds;
  const [storySpotToast, setStorySpotToast] = useState<StorySpotToastData | null>(null);
  const storySpotToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Procedural Natural Landmarks State (5 per world)
  const landmarksListRef = useRef<PlacedLandmark[]>([]);
  const [discoveredLandmarkIds, setDiscoveredLandmarkIds] = useState<string[]>([]);
  const discoveredLandmarksRef = useRef<string[]>([]);
  discoveredLandmarksRef.current = discoveredLandmarkIds;
  const [soundedLandmarkIds, setSoundedLandmarkIds] = useState<string[]>([]);
  const soundedLandmarksRef = useRef<string[]>([]);
  soundedLandmarksRef.current = soundedLandmarkIds;
  const [canProbeCanyon, setCanProbeCanyon] = useState<boolean>(false);
  const canProbeCanyonRef = useRef<boolean>(false);
  const [landmarkToast, setLandmarkToast] = useState<{ name: string; fact: string } | null>(null);
  const lastPlayerTileRef = useRef<{ x: number; y: number } | null>(null);

  // Story Memory Logs State (8 logs tied to historical wreck relics)
  const [recoveredLogIds, setRecoveredLogIds] = useState<string[]>([]);
  const recoveredLogIdsRef = useRef<string[]>([]);
  recoveredLogIdsRef.current = recoveredLogIds;
  const [logToast, setLogToast] = useState<{ number: number; reaction: string; probeName: string; text?: string } | null>(null);

  // Astronaut Sprint & Jetpack Thruster State
  const [sprintEnergy, setSprintEnergy] = useState<number>(100);
  const sprintEnergyRef = useRef<number>(100);
  const isSprintingRef = useRef<boolean>(false);
  const boostSoundCooldownRef = useRef<number>(0);
  const moraleBoostTimerRef = useRef<number>(0);

  // Orbital Supply Drops State
  const supplyBoostTimerRef = useRef<number>(0);
  const [supplyBoostHudSec, setSupplyBoostHudSec] = useState<number>(0);
  const lastSupplyBoostSecRef = useRef<number>(0);
  const nextSupplyDropTimerRef = useRef<number>(GAME_CONSTANTS.SUPPLY_DROP.FIRST_DELAY_S);
  const activeSupplyDropRef = useRef<ActiveSupplyDrop | null>(null);
  const [supplyDropHud, setSupplyDropHud] = useState<SupplyDropHudState | null>(null);
  const lastSupplyHudSecRef = useRef<number>(0);
  const [isNearSupplyDrop, setIsNearSupplyDrop] = useState<boolean>(false);
  const isNearSupplyDropRef = useRef<boolean>(false);
  const supplyDropCounterRef = useRef<number>(0);
  const supplyDropsClaimedRef = useRef<number>(0);
  const triggerSpawnSupplyDropRef = useRef<() => void>(() => {});

  // NOVA Side-Quests State (1-2 active quests at a time)
  const [activeQuests, setActiveQuests] = useState<ActiveQuestState[]>([]);
  const activeQuestsRef = useRef<ActiveQuestState[]>([]);
  const [completedQuestIds, setCompletedQuestIds] = useState<string[]>([]);
  const completedQuestIdsRef = useRef<string[]>([]);
  const [questToast, setQuestToast] = useState<QuestToastData | null>(null);
  const questToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Martian Dust Storms State
  const stormPhaseRef = useRef<DustStormPhase>('clear');
  const stormTimerRef = useRef<number>(GAME_CONSTANTS.DUST_STORM.FIRST_DELAY_S);
  const stormIntensityRef = useRef<number>(0);
  const isShelteredRef = useRef<boolean>(false);
  const lastStormHudSecRef = useRef<number>(0);
  const stormQuestTriggeredRef = useRef<boolean>(false);
  const stormCountRef = useRef<number>(0);
  const [stormHud, setStormHud] = useState<DustStormHudState>({
    phase: 'clear',
    timeLeftS: 0,
    isSheltered: false,
  });
  const triggerDustStormDebugRef = useRef<(phase?: 'warning' | 'active' | 'clear') => void>(() => {});

  // Coaxial Scout Drone State
  const droneRef = useRef<ScoutDroneState>(createInitialDroneState());
  const lastDroneHudRef = useRef<string>('');
  const [droneHud, setDroneHud] = useState<DroneHudState>(() =>
    buildDroneHudState(droneRef.current, {}, 0, 0),
  );

  // Drivable Mars LRV Rover State (unlocked after completing eq_lrv_buggy)
  const roverRef = useRef<MarsRoverState>(createInitialRoverState());
  const lastRoverHudRef = useRef<string>('');
  const roverSnowHintShownRef = useRef<boolean>(false);
  const [roverHud, setRoverHud] = useState<RoverHudState>(() =>
    buildRoverHudState(roverRef.current, 0, 0, false),
  );

  // NOVA Partner AI Brain & Bond Level
  const novaBrainRef = useRef<NovaBrainState>(createInitialNovaBrainState(0));
  const novaFetchCandidateRef = useRef<FetchCandidate | null>(null);
  const lastNovaHudRef = useRef<string>('');
  const [novaHud, setNovaHud] = useState<NovaHudSnapshot>(() =>
    buildNovaHudSnapshot(novaBrainRef.current, null),
  );
  const [novaBondToast, setNovaBondToast] = useState<{ tier: 25 | 50 | 80; label: string } | null>(null);
  const novaBondToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // NOVA Sonar Ping & Compass Navigation State
  const [sonarCooldown, setSonarCooldown] = useState<number>(0);
  const sonarCooldownRef = useRef<number>(0);
  const sonarWaveRef = useRef<{ active: boolean; x: number; y: number; radius: number; maxRadius: number } | null>(null);
  const compassTimerRef = useRef<number>(0);
  const sampleGlintTimerRef = useRef<number>(0); // Glint reveal timer ~6s on Sonar
  const lastCompassPointersRef = useRef<CompassPointerSnapshot[]>([]);

  // Research Points & Upgrades Progression Loop (2 levels each)
  const [researchPoints, setResearchPoints] = useState<number>(0);
  const researchPointsRef = useRef<number>(0);
  const [bonusRpWreckIds, setBonusRpWreckIds] = useState<string[]>([]);
  const bonusRpWreckIdsRef = useRef<string[]>([]);
  const [upgrades, setUpgrades] = useState<PlayerUpgrades>(() => normalizePlayerUpgrades({}));
  const upgradesRef = useRef<PlayerUpgrades>(normalizePlayerUpgrades({}));
  const [isShipTerminalOpen, setIsShipTerminalOpen] = useState<boolean>(false);
  const isShipTerminalOpenRef = useRef<boolean>(false);
  isShipTerminalOpenRef.current = isShipTerminalOpen;

  // Nova Floating Speech Bubble (Non-Modal, No movement block)
  const [novaBubble, setNovaBubble] = useState<{ text: string; mood?: string } | null>(null);
  const novaBubbleTimerRef = useRef<number>(0);
  const sampleBubbleCooldownRef = useRef<number>(0);
  const generalBubbleCooldownRef = useRef<number>(0);
  const visitedBiomesRef = useRef<Set<string>>(new Set());
  const approachedWrecksRef = useRef<Set<string>>(new Set());
  const novaTrotTargetRef = useRef<{ x: number; y: number; timer: number } | null>(null);
  const novaBubbleElementRef = useRef<HTMLDivElement | null>(null);

  // Dynamic Martian Sol Day/Night Cycle State
  const solTimeRef = useRef<number>(GAME_CONSTANTS.SOL.START); // 0.0 to 1.0 (start at 0.35 = mid morning)
  const wasNightRef = useRef<boolean>(false);
  const [solTimeDisplay, setSolTimeDisplay] = useState<SolTimeDisplay>({
    sol: 1,
    timeStr: '08:24',
    isNight: false,
  });

  // Reusable Lighting & Darkness Canvas
  const lightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tubeLightCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Footprints & Particle Engine
  const footprintsRef = useRef<FootprintDecal[]>([]);
  const particlesRef = useRef<WorldParticle[]>([]);

  // Camera Shake & Juice System (Respects Reduce Motion)
  const cameraShakeRef = useRef<{ time: number; duration: number; intensity: number }>({
    time: 0,
    duration: 0,
    intensity: 0,
  });

  const triggerCameraShake = useCallback((intensity: number = 3.0, duration: number = 0.2) => {
    if (isReduceMotionEnabled()) return;
    cameraShakeRef.current = { time: duration, duration, intensity };
  }, []);

  // Spacecraft Repair, Launch Cinematic & Ending Screen States
  const [isRepairing, setIsRepairing] = useState<boolean>(false);
  const [isShipRepaired, setIsShipRepaired] = useState<boolean>(false);
  const isShipRepairedRef = useRef<boolean>(false);
  isShipRepairedRef.current = isShipRepaired;
  const [isLaunching, setIsLaunching] = useState<boolean>(false);
  const [showEnding, setShowEnding] = useState<boolean>(false);
  const [showCredits, setShowCredits] = useState<boolean>(false);
  const showCreditsRef = useRef<boolean>(false);
  showCreditsRef.current = showCredits;
  const [showCodex, setShowCodex] = useState<boolean>(false);
  const showCodexRef = useRef<boolean>(false);
  showCodexRef.current = showCodex;

  // Play Time & Autosave State
  const [playTimeSeconds, setPlayTimeSeconds] = useState<number>(0);
  const playTimeRef = useRef<number>(0);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Active Interactive Proximity State
  const [nearbyEquipment, setNearbyEquipment] = useState<PlacedEquipment | null>(null);
  const nearbyEquipmentRef = useRef<PlacedEquipment | null>(null);
  const [isNearShip, setIsNearShip] = useState<boolean>(false);
  const isNearShipRef = useRef<boolean>(false);
  isNearShipRef.current = isNearShip;

  // Active Modals & Dialogues
  const [novaDialogue, setNovaDialogue] = useState<{
    text: string;
    mood?: 'idle' | 'happy' | 'curious' | 'warning' | 'scanning' | 'celebrate';
    actionLabel?: string;
    onAction?: () => void;
  } | null>(() => {
    const saved = getSavedProgress();
    if (!saved.worldSave && saved.moonChapter?.completed) {
      return {
        text: "I forgot everything. Please stay close, Explorer!",
        mood: 'curious',
        actionLabel: 'Explore Mars',
        onAction: () => setNovaDialogue(null),
      };
    }
    return null;
  });
  const novaDialogueRef = useRef<{
    text: string;
    mood?: 'idle' | 'happy' | 'curious' | 'warning' | 'scanning' | 'celebrate';
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);
  novaDialogueRef.current = novaDialogue;

  const [activeMiniGame, setActiveMiniGame] = useState<{
    equipId: string;
    type: EquipmentDefinition['miniGameType'];
    def: EquipmentDefinition;
  } | null>(null);

  // Part Pickup Toast Notification
  const [partToast, setPartToast] = useState<{
    partName: string;
    iconKey: string;
    headerLabel?: string;
  } | null>(null);

  // Player state (world pixels)
  const playerRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 'down' as 'down' | 'up' | 'left' | 'right',
    isMoving: false,
    walkFrame: 0,
    stepTimer: 0,
  });

  // Active rendered sprite keys for F3 debug inspection
  const debugSpritesRef = useRef({
    playerSprite: 'player_idle_down',
    novaSprite: 'nova_idle_down',
  });

  // Pause movement when dialogue, mini-game, tile debugger, map overlay, repair, launch, ship terminal, ending, or NOVA chat is open
  const isPaused =
    !!activeMiniGame ||
    !!novaDialogue ||
    showTileDebug ||
    isMapOpen ||
    isRepairing ||
    isLaunching ||
    showEnding ||
    showCredits ||
    showCodex ||
    showMysterySiteModal ||
    isShipTerminalOpen ||
    isNovaChatOpen;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;

  // Switch Mars exploration BGM to Intro overture during launch/ending reprise
  useEffect(() => {
    sound.startBgm(isLaunching || showEnding ? 'intro' : 'mars');
  }, [isLaunching, showEnding]);

  // NOVA companion state
  const novaRef = useRef({
    x: 0,
    y: 0,
    facing: 'down' as 'down' | 'up' | 'left' | 'right',
    isMoving: false,
    walkFrame: 0,
    trail: [] as { x: number; y: number; facing: 'down' | 'up' | 'left' | 'right' }[],
  });

  // Crashed Spaceship landmark
  const shipPosRef = useRef({
    x: 0,
    y: 0,
    tileX: 0,
    tileY: 0,
  });

  // Camera state (world pixels)
  const cameraRef = useRef({
    x: 0,
    y: 0,
  });

  const { heldKeysRef, touchStateRef, handleTouchStick, clearAllInputs } = useDirectionalInput([
    isPaused,
    activeMiniGame,
    novaDialogue,
    showTileDebug,
    isMapOpen,
    isShipTerminalOpen,
    showCodex,
    showCredits,
    isRepairing,
    isLaunching,
    showEnding,
  ]);

  // Stable refs for keyboard event listeners (avoids listener churn on re-renders)
  const showDebugRef = useRef(false);
  showDebugRef.current = showDebug;
  const teleportNearestRef = useRef<() => void>(() => {});

  // Initialize World, Spawn Point, and Deterministic Equipment Scatter
  useEffect(() => {
    clearNovaEvents();
    // Synchronize Mars Telemetry with NASA Open APIs (with automatic offline fallback)
    fetchMarsLiveTelemetry().catch(() => {});

    worldRef.current = new WorldChunkManager(config.seed);
    collisionRef.current = new CollisionSystem(worldRef.current);

    // Find safe spawn point
    const safeSpawn = collisionRef.current.findSafeSpawnPoint();
    playerRef.current.x = safeSpawn.x;
    playerRef.current.y = safeSpawn.y;
    cameraRef.current.x = safeSpawn.x;
    cameraRef.current.y = safeSpawn.y;

    // Place crashed ship near spawn
    const shipTx = safeSpawn.tileX + 3;
    const shipTy = safeSpawn.tileY + 2;
    shipPosRef.current = {
      tileX: shipTx,
      tileY: shipTy,
      x: shipTx * 16 + 8,
      y: shipTy * 16 + 16,
    };

    // Initialize Equipment & Sample Placement System
    placementRef.current = new EquipmentPlacementSystem(
      config.seed,
      worldRef.current,
      safeSpawn.tileX,
      safeSpawn.tileY
    );
    equipmentListRef.current = placementRef.current.generate();
    samplesListRef.current = placementRef.current.generateSamples();
    landmarksListRef.current = placementRef.current.generateLandmarks();
    storySpotsListRef.current = placementRef.current.generateStorySpots();
    mysterySiteRef.current = placementRef.current.generateMysterySite();

    // Exclude spawn, ship, equipment, samples, landmarks, and story spots from minor find spawns
    worldRef.current.setMinorFindExclusions([
      { tileX: safeSpawn.tileX, tileY: safeSpawn.tileY, radius: 7 },
      { tileX: shipTx, tileY: shipTy, radius: 5 },
      ...equipmentListRef.current.map((e) => ({ tileX: e.tileX, tileY: e.tileY, radius: 2.5 })),
      ...samplesListRef.current.map((s) => ({ tileX: s.tileX, tileY: s.tileY, radius: 2 })),
      ...landmarksListRef.current.map((lm) => ({
        tileX: lm.tileX,
        tileY: lm.tileY,
        radius: Math.ceil(lm.widthTiles / 2) + 1,
      })),
      ...storySpotsListRef.current.map((ss) => ({ tileX: ss.tileX, tileY: ss.tileY, radius: 2.5 })),
      { tileX: mysterySiteRef.current.tileX, tileY: mysterySiteRef.current.tileY, radius: 3 },
    ]);

    // Register obstacle box for canyon rim chasm (walkable around, not over)
    const canyonObstacleBoxes = landmarksListRef.current
      .filter((lm) => lm.id === 'canyon_rim')
      .map((lm) => ({
        x: lm.worldX,
        y: lm.worldY - 26,
        width: 104,
        height: 24,
      }));
    collisionRef.current.setObstacleBoxes(canyonObstacleBoxes);

    // Restore saved open-world progress if available
    const saved = getSavedProgress();
    const worldSave = saved.worldSave;

    if (worldSave && String(worldSave.seed) === String(config.seed)) {
      setCollectedPartIds(worldSave.collectedPartIds || []);
      collectedPartIdsRef.current = worldSave.collectedPartIds || [];
      setCompletedEquipmentIds(worldSave.completedEquipmentIds || []);
      completedRef.current = worldSave.completedEquipmentIds || [];
      setCollectedSampleIds(worldSave.collectedSampleIds || []);
      collectedSamplesRef.current = worldSave.collectedSampleIds || [];
      const loadedMinorIds = Array.isArray(worldSave.collectedMinorFindIds) ? worldSave.collectedMinorFindIds : [];
      const loadedLostMinorIds = Array.isArray(worldSave.lostMinorFindIds) ? worldSave.lostMinorFindIds : [];
      meteorRef.current = createMeteorShowerState();
      meteorAnnouncedShowerRef.current = -1;
      outpostsRef.current = (worldSave.outposts ?? []).map((o) => makeOutpost(o.tileX, o.tileY));
      cairnsRef.current = (worldSave.cairns ?? []).map((c) => makeCairn(c.tileX, c.tileY));
      photographedVistaIdsRef.current = new Set(worldSave.photographedVistaIds ?? []);
      trialBestTimesRef.current = { ...(worldSave.trialBestTimes ?? {}) };
      tubeLootedIdsRef.current = new Set(worldSave.lavaTubeLoot ?? []);
      phobosPhotoSolsRef.current = new Set(worldSave.phobosPhotoSols ?? []);
      solPlanRef.current = { sol: 0, twist: 'normal', transitAt: null };
      dustDevilsRef.current = createDustDevilState();
      lastSkyHudKeyRef.current = '';
      tubeRuntimeRef.current = null;
      insideTubeRef.current = false;
      lavaTubesKeyRef.current = '';
      lastTubeHudKeyRef.current = '';
      trialRuntimeRef.current = createTrialRuntime();
      trialTracksKeyRef.current = '';
      lastTrialHudKeyRef.current = '';
      bountyRef.current = worldSave.bounties ? sanitizeBountyState(worldSave.bounties) : createBountyState();
      bountyViewDirtyRef.current = true;
      lastCairnHudKeyRef.current = '';
      vistasKeyRef.current = '';
      lastVistaHudKeyRef.current = '';
      repairedWeatherStationIdsRef.current = new Set(worldSave.repairedWeatherStationIds ?? []);
      weatherStationsKeyRef.current = '';
      weatherRepairRef.current = null;
      lastWeatherHudKeyRef.current = '';
      lastForecastSRef.current = null;
      forecastAnnouncedRef.current = false;
      outpostConfirmRef.current = null;
      lastOutpostHudKeyRef.current = '';
      fieldSitesRef.current = createFieldSitesRuntime(
        worldSave.revealedO2CacheIds ?? [],
        worldSave.openedO2CacheIds ?? [],
        worldSave.scannedSurveySiteIds ?? [],
      );
      setNearbyO2Cache(null);
      setCollectedMinorFindIds(loadedMinorIds);
      collectedMinorFindArrayRef.current = loadedMinorIds;
      lostMinorFindIdsRef.current = loadedLostMinorIds;
      // Off the map: everything collected plus anything lost in a blackout.
      collectedMinorFindIdsRef.current = new Set([...loadedMinorIds, ...loadedLostMinorIds]);
      shipSafeMinorFindIdsRef.current = [...loadedMinorIds];
      const loadedMinorCats = Array.isArray(worldSave.collectedMinorFindCategories) ? worldSave.collectedMinorFindCategories : [];
      setCollectedMinorFindCategories(loadedMinorCats);
      collectedMinorFindCategoriesRef.current = loadedMinorCats;
      const loadedAnalysedSamples = Array.isArray(worldSave.analysedSampleIds) ? worldSave.analysedSampleIds : [];
      setAnalysedSampleIds(loadedAnalysedSamples);
      analysedSampleIdsRef.current = loadedAnalysedSamples;
      const loadedAnalysedMinor = Array.isArray(worldSave.analysedMinorFindCategories) ? worldSave.analysedMinorFindCategories : [];
      setAnalysedMinorFindCategories(loadedAnalysedMinor);
      analysedMinorFindCategoriesRef.current = loadedAnalysedMinor;
      const loadedMysteryDone = Boolean(worldSave.mysterySiteDiscovered);
      setMysterySiteDiscovered(loadedMysteryDone);
      mysterySiteDiscoveredRef.current = loadedMysteryDone;
      minorFindProgressRef.current = typeof worldSave.minorFindProgress === 'number' ? worldSave.minorFindProgress : 0;
      setDiscoveredLandmarkIds(worldSave.discoveredLandmarkIds || []);
      discoveredLandmarksRef.current = worldSave.discoveredLandmarkIds || [];
      const loadedSpotIds = Array.isArray(worldSave.discoveredStorySpotIds) ? worldSave.discoveredStorySpotIds : [];
      const loadedSpotKinds = Array.isArray(worldSave.discoveredStorySpotKinds) ? worldSave.discoveredStorySpotKinds : [];
      setDiscoveredStorySpotIds(loadedSpotIds);
      discoveredStorySpotIdsRef.current = loadedSpotIds;
      setDiscoveredStorySpotKinds(loadedSpotKinds);
      discoveredStorySpotKindsRef.current = loadedSpotKinds;
      supplyDropsClaimedRef.current = typeof worldSave.supplyDropsClaimed === 'number' ? worldSave.supplyDropsClaimed : 0;
      const loadedActiveQuests = Array.isArray(worldSave.activeQuests) ? worldSave.activeQuests : [];
      const loadedCompletedQuests = Array.isArray(worldSave.completedQuestIds) ? worldSave.completedQuestIds : [];
      const eligCtx: QuestEligibilityContext = {
        completedQuestIds: loadedCompletedQuests,
        activeQuestIds: loadedActiveQuests.map((q) => q.id),
        remainingLandmarksCount: Math.max(0, landmarksListRef.current.length - (worldSave.discoveredLandmarkIds || []).length),
        remainingStorySpotsCount: Math.max(0, storySpotsListRef.current.length - loadedSpotIds.length),
        remainingSnowSamplesCount: samplesListRef.current.filter(
          (s) => !(worldSave.collectedSampleIds || []).includes(s.id) && worldRef.current.getTileBiome(s.tileX, s.tileY) === 'snow',
        ).length,
        remainingDesertSamplesCount: samplesListRef.current.filter(
          (s) => !(worldSave.collectedSampleIds || []).includes(s.id) && worldRef.current.getTileBiome(s.tileX, s.tileY) === 'desert',
        ).length,
        visitedBiomesCount: 1,
      };
      const filledQuests = fillActiveQuests(loadedActiveQuests, eligCtx).active;
      setActiveQuests(filledQuests);
      activeQuestsRef.current = filledQuests;
      setCompletedQuestIds(loadedCompletedQuests);
      completedQuestIdsRef.current = loadedCompletedQuests;
      const loadedSounded = Array.isArray(worldSave.soundedLandmarkIds) ? worldSave.soundedLandmarkIds : [];
      setSoundedLandmarkIds(loadedSounded);
      soundedLandmarksRef.current = loadedSounded;
      landmarksListRef.current.forEach((lm) => {
        if (loadedSounded.includes(lm.id)) lm.isSounded = true;
      });
      const loadedLogs = Array.isArray(worldSave.recoveredLogIds)
        ? worldSave.recoveredLogIds
        : deriveLogIdsFromParts(worldSave.collectedPartIds || [], worldSave.completedEquipmentIds || []);
      setRecoveredLogIds(loadedLogs);
      recoveredLogIdsRef.current = loadedLogs;
      setResearchPoints(worldSave.researchPoints || 0);
      researchPointsRef.current = worldSave.researchPoints || 0;
      setBonusRpWreckIds(worldSave.bonusRpWreckIds || []);
      bonusRpWreckIdsRef.current = worldSave.bonusRpWreckIds || [];
      const loadedUpgrades = normalizePlayerUpgrades(worldSave.upgrades);
      setUpgrades(loadedUpgrades);
      upgradesRef.current = loadedUpgrades;
      oxygenRef.current = createInitialOxygenState(loadedUpgrades.o2Tank, worldSave.oxygenLevel);
      lastOxygenHudKeyRef.current = '';
      if (typeof worldSave.solTime === 'number') {
        solTimeRef.current = worldSave.solTime;
      }
      setIsShipRepaired(!!worldSave.shipRepaired);
      isShipRepairedRef.current = !!worldSave.shipRepaired;
      playTimeRef.current = worldSave.playTimeSeconds || 0;
      setPlayTimeSeconds(worldSave.playTimeSeconds || 0);

      if (worldSave.exploredFog) {
        fogRef.current.deserialize(worldSave.exploredFog);
      } else {
        fogRef.current.revealArea(safeSpawn.tileX, safeSpawn.tileY, REVEAL_RADIUS_TILES);
      }

      // Verify walkable tile before restoring position
      const hasValidPos =
        typeof worldSave.playerTileX === 'number' &&
        typeof worldSave.playerTileY === 'number' &&
        !isNaN(worldSave.playerTileX) &&
        !isNaN(worldSave.playerTileY);
      const isWalkable = hasValidPos && collisionRef.current.isTileWalkable(worldSave.playerTileX, worldSave.playerTileY);
      if (isWalkable) {
        playerRef.current.x = worldSave.playerTileX * 16 + 8;
        playerRef.current.y = worldSave.playerTileY * 16 + 12;
        playerRef.current.facing = worldSave.playerFacing || 'down';
      } else {
        playerRef.current.x = safeSpawn.x;
        playerRef.current.y = safeSpawn.y;
      }

      if (worldSave.rover) {
        roverRef.current = {
          ...createInitialRoverState(),
          unlocked: true,
          x: worldSave.rover.x,
          y: worldSave.rover.y,
          angle: worldSave.rover.angle,
          battery: worldSave.rover.battery,
          isDriving: Boolean(worldSave.rover.isDriving) && worldSave.rover.battery >= MARS_ROVER_CONSTANTS.MIN_BATTERY_TO_BOARD,
        };
        if (roverRef.current.isDriving) {
          playerRef.current.x = roverRef.current.x;
          playerRef.current.y = roverRef.current.y;
        }
      } else if ((worldSave.completedEquipmentIds || []).includes('eq_lrv_buggy')) {
        const lrvWreck = equipmentListRef.current.find((e) => e.def.id === 'eq_lrv_buggy');
        const spot = findSafeRoverSpot(
          lrvWreck ? lrvWreck.worldX : safeSpawn.x,
          lrvWreck ? lrvWreck.worldY : safeSpawn.y,
          collisionRef.current,
          worldRef.current,
        );
        roverRef.current = { ...createInitialRoverState(), unlocked: true, x: spot.x, y: spot.y };
      }
      setRoverHud(buildRoverHudState(roverRef.current, playerRef.current.x, playerRef.current.y, false));
      novaBrainRef.current = createInitialNovaBrainState(worldSave.novaBond);
      lastNovaHudRef.current = '';
      setNovaHud(buildNovaHudSnapshot(novaBrainRef.current, null));
    } else {
      let initialRp = 0;
      if (saved.moonChapter?.completed && !saved.moonChapter?.rpApplied) {
        const relicCount = saved.moonChapter.relicIds?.length ?? 0;
        const hasOrangeGlass = saved.moonChapter.secretIds?.includes('secret_orange_glass');
        const bonusSecretRp = hasOrangeGlass ? 1 : 0;
        initialRp = Math.min(GAME_CONSTANTS.RP.MOON_CARRYOVER_CAP, Math.max(0, relicCount + bonusSecretRp));

        const updatedSaved: GameProgress = {
          ...saved,
          moonChapter: {
            ...saved.moonChapter,
            rpApplied: true,
          },
        };
        saveProgress(updatedSaved, true);
      }
      setResearchPoints(initialRp);
      researchPointsRef.current = initialRp;
      novaBrainRef.current = createInitialNovaBrainState(0);
      lastNovaHudRef.current = '';
      setNovaHud(buildNovaHudSnapshot(novaBrainRef.current, null));
      shipSafeMinorFindIdsRef.current = [];
      lostMinorFindIdsRef.current = [];
      meteorRef.current = createMeteorShowerState();
      meteorAnnouncedShowerRef.current = -1;
      outpostsRef.current = [];
      cairnsRef.current = [];
      photographedVistaIdsRef.current = new Set();
      trialBestTimesRef.current = {};
      tubeLootedIdsRef.current = new Set();
      phobosPhotoSolsRef.current = new Set();
      solPlanRef.current = { sol: 0, twist: 'normal', transitAt: null };
      dustDevilsRef.current = createDustDevilState();
      lastSkyHudKeyRef.current = '';
      tubeRuntimeRef.current = null;
      insideTubeRef.current = false;
      lavaTubesKeyRef.current = '';
      lastTubeHudKeyRef.current = '';
      trialRuntimeRef.current = createTrialRuntime();
      trialTracksKeyRef.current = '';
      lastTrialHudKeyRef.current = '';
      bountyRef.current = createBountyState();
      bountyViewDirtyRef.current = true;
      lastCairnHudKeyRef.current = '';
      vistasKeyRef.current = '';
      lastVistaHudKeyRef.current = '';
      repairedWeatherStationIdsRef.current = new Set();
      weatherStationsKeyRef.current = '';
      weatherRepairRef.current = null;
      lastWeatherHudKeyRef.current = '';
      lastForecastSRef.current = null;
      forecastAnnouncedRef.current = false;
      outpostConfirmRef.current = null;
      lastOutpostHudKeyRef.current = '';
      fieldSitesRef.current = createFieldSitesRuntime();
      setNearbyO2Cache(null);
      oxygenRef.current = createInitialOxygenState(0);
      lastOxygenHudKeyRef.current = '';

      if (saved.moonChapter?.completed) {
        setNovaDialogue({
          text: "I forgot everything. Please stay close, Explorer!",
          mood: 'curious',
          actionLabel: 'Explore Mars',
          onAction: () => setNovaDialogue(null),
        });
      }

      playerRef.current.x = safeSpawn.x;
      playerRef.current.y = safeSpawn.y;
      fogRef.current.revealArea(safeSpawn.tileX, safeSpawn.tileY, REVEAL_RADIUS_TILES);
      const freshQuests = fillActiveQuests([], {
        completedQuestIds: [],
        activeQuestIds: [],
        remainingLandmarksCount: landmarksListRef.current.length,
        remainingStorySpotsCount: storySpotsListRef.current.length,
        remainingSnowSamplesCount: samplesListRef.current.filter(
          (s) => worldRef.current.getTileBiome(s.tileX, s.tileY) === 'snow',
        ).length,
        remainingDesertSamplesCount: samplesListRef.current.filter(
          (s) => worldRef.current.getTileBiome(s.tileX, s.tileY) === 'desert',
        ).length,
        visitedBiomesCount: 1,
      }).active;
      setActiveQuests(freshQuests);
      activeQuestsRef.current = freshQuests;
      setCompletedQuestIds([]);
      completedQuestIdsRef.current = [];
      saveWorldProgress(
        {
          seed: config.seed,
          playerTileX: safeSpawn.tileX,
          playerTileY: safeSpawn.tileY,
          researchPoints: initialRp,
          activeQuests: freshQuests,
          completedQuestIds: [],
        },
        true
      );
    }

    cameraRef.current.x = playerRef.current.x;
    cameraRef.current.y = playerRef.current.y;

    // Nova starts next to player
    novaRef.current.x = playerRef.current.x - 16;
    novaRef.current.y = playerRef.current.y + 4;
    novaRef.current.trail = [
      { x: playerRef.current.x - 16, y: playerRef.current.y + 4, facing: playerRef.current.facing },
    ];

    // Preload image atlas and re-render chunks on load
    atlas.preloadAll().then(() => {
      worldRef.current.invalidateAllCanvases();
    });
  }, [config.seed]);

  // Teleport Debug Helper (for F3 overlay)
  const teleportToShip = useCallback(() => {
    const ship = shipPosRef.current;
    playerRef.current.x = ship.x - 16;
    playerRef.current.y = ship.y;
    novaRef.current.x = ship.x - 32;
    novaRef.current.y = ship.y;
    novaRef.current.isMoving = false;
    novaRef.current.trail = [
      { x: ship.x - 32, y: ship.y, facing: playerRef.current.facing }
    ];
    cameraRef.current.x = playerRef.current.x;
    cameraRef.current.y = playerRef.current.y;
    setNovaBubble(null);
    novaBubbleTimerRef.current = 0;
    fogRef.current.revealArea(ship.tileX, ship.tileY, REVEAL_RADIUS_TILES);
    sound.playHover();
  }, []);

  const teleportToEquipment = useCallback((targetTileX: number, targetTileY: number) => {
    playerRef.current.x = targetTileX * 16 + 28; // stand to the right of equipment
    playerRef.current.y = targetTileY * 16 + 20;
    playerRef.current.facing = 'left';
    novaRef.current.x = playerRef.current.x + 18;
    novaRef.current.y = playerRef.current.y;
    novaRef.current.facing = 'left';
    novaRef.current.isMoving = false;
    novaRef.current.trail = [
      { x: playerRef.current.x + 18, y: playerRef.current.y, facing: 'left' }
    ];
    cameraRef.current.x = playerRef.current.x;
    cameraRef.current.y = playerRef.current.y;
    setNovaBubble(null);
    novaBubbleTimerRef.current = 0;
    fogRef.current.revealArea(targetTileX, targetTileY, REVEAL_RADIUS_TILES);
    sound.playHover();
  }, []);

  useEffect(() => {
    if (!isDebugMode) return;
    window.__teleportPlayer = (targetTileX: number, targetTileY: number) => {
      teleportToEquipment(targetTileX, targetTileY);
    };
    window.__getWorld = () => worldRef.current;
    window.__getEquipmentList = () => equipmentListRef.current;
    window.__setPlayerFacing = (facing: 'down' | 'up' | 'left' | 'right') => {
      playerRef.current.facing = facing;
      playerRef.current.isMoving = false;
      playerRef.current.walkFrame = 0;
    };
    window.__setPlayerMoving = (moving: boolean, frame: number = 1.5) => {
      playerRef.current.isMoving = moving;
      playerRef.current.walkFrame = frame;
    };
    window.__setNovaFacing = (facing: 'down' | 'up' | 'left' | 'right', relX: number = -20, relY: number = 0) => {
      novaRef.current.facing = facing;
      novaRef.current.isMoving = false;
      novaRef.current.walkFrame = 0;
      novaRef.current.x = playerRef.current.x + relX;
      novaRef.current.y = playerRef.current.y + relY;
      novaRef.current.trail = [
        { x: novaRef.current.x, y: novaRef.current.y, facing }
      ];
    };
    window.__setNovaMoving = (moving: boolean, frame: number = 1) => {
      novaRef.current.isMoving = moving;
      novaRef.current.walkFrame = frame;
    };
    window.__getPlayer = () => playerRef.current;
    window.__getNova = () => novaRef.current;
    window.__getSamplesList = () => samplesListRef.current;
    window.__getLandmarksList = () => landmarksListRef.current;
    window.__getStorySpotsList = () => storySpotsListRef.current;
    window.__spawnSupplyDrop = () => triggerSpawnSupplyDropRef.current();
    window.__getActiveQuests = () => activeQuestsRef.current;
    window.__triggerDustStorm = (phase = 'active') => triggerDustStormDebugRef.current(phase);
    window.__setSolTime = (solTime: number) => {
      solTimeRef.current = ((solTime % 1) + 1) % 1;
    };
    window.__teleportToNearestNightGlint = () => {
      const list = window.__getMinorFindsNearby?.() || [];
      const nightList = list.filter((mf) => mf.nightOnly);
      if (nightList.length === 0) return { success: false };
      let best = nightList[0];
      let bestD = Infinity;
      for (const mf of nightList) {
        const d = Math.hypot(playerRef.current.x - mf.worldX, playerRef.current.y - mf.worldY);
        if (d < bestD) {
          bestD = d;
          best = mf;
        }
      }
      playerRef.current.x = best.worldX + 20;
      playerRef.current.y = best.worldY;
      playerRef.current.facing = 'left';
      novaRef.current.x = playerRef.current.x + 14;
      novaRef.current.y = playerRef.current.y;
      cameraRef.current.x = playerRef.current.x;
      cameraRef.current.y = playerRef.current.y;
      fogRef.current.revealArea(best.tileX, best.tileY, 18);
      return { success: true, id: best.id, category: best.category };
    };
    window.__teleportToSupplyDrop = () => {
      const drop = activeSupplyDropRef.current;
      if (!drop) return { success: false };
      drop.descendProgress = 1;
      playerRef.current.x = drop.worldX + 14;
      playerRef.current.y = drop.worldY;
      playerRef.current.facing = 'left';
      novaRef.current.x = playerRef.current.x + 16;
      novaRef.current.y = playerRef.current.y;
      cameraRef.current.x = playerRef.current.x;
      cameraRef.current.y = playerRef.current.y;
      fogRef.current.revealArea(drop.tileX, drop.tileY, 18);
      return { success: true, id: drop.id, directionLabel: drop.directionLabel, distTiles: drop.distTiles };
    };
    window.__teleportToStorySpot = (indexOrKind: number | string = 0) => {
      const spots = storySpotsListRef.current;
      const target = typeof indexOrKind === 'number'
        ? spots[indexOrKind]
        : spots.find((s) => s.kind === indexOrKind || s.id === indexOrKind);
      if (!target) return { success: false };
      playerRef.current.x = target.worldX;
      playerRef.current.y = target.worldY + 20;
      playerRef.current.facing = 'up';
      novaRef.current.x = playerRef.current.x - 16;
      novaRef.current.y = playerRef.current.y;
      cameraRef.current.x = playerRef.current.x;
      cameraRef.current.y = playerRef.current.y;
      fogRef.current.revealArea(target.tileX, target.tileY, 18);
      return { success: true, id: target.id, kind: target.kind, name: target.def.name };
    };
    window.__getMinorFindsNearby = () => {
      const pTileX = Math.floor(playerRef.current.x / 16);
      const pTileY = Math.floor(playerRef.current.y / 16);
      const cx = Math.floor(pTileX / 32);
      const cy = Math.floor(pTileY / 32);
      const out: MinorFindItem[] = [];
      for (let dcy = -1; dcy <= 1; dcy++) {
        for (let dcx = -1; dcx <= 1; dcx++) {
          const ch = worldRef.current.getChunk(cx + dcx, cy + dcy);
          for (const mf of ch.minorFinds) {
            if (!collectedMinorFindIdsRef.current.has(mf.id)) out.push(mf);
          }
        }
      }
      return out;
    };
    window.__teleportToNearestMinorFind = () => {
      const list = (window.__getMinorFindsNearby?.() || []).filter((mf) => !mf.nightOnly);
      if (list.length === 0) return { success: false };
      let best = list[0];
      let bestD = Infinity;
      for (const mf of list) {
        const d = Math.hypot(playerRef.current.x - mf.worldX, playerRef.current.y - mf.worldY);
        if (d < bestD) {
          bestD = d;
          best = mf;
        }
      }
      playerRef.current.x = best.worldX + 10;
      playerRef.current.y = best.worldY;
      playerRef.current.facing = 'left';
      novaRef.current.x = playerRef.current.x + 14;
      novaRef.current.y = playerRef.current.y;
      cameraRef.current.x = playerRef.current.x;
      cameraRef.current.y = playerRef.current.y;
      fogRef.current.revealArea(best.tileX, best.tileY, 18);
      return { success: true, id: best.id, category: best.category };
    };
    window.__getMinorFindState = () => ({
      collected: [...collectedMinorFindArrayRef.current],
      lost: [...lostMinorFindIdsRef.current],
      shipSafe: [...shipSafeMinorFindIdsRef.current],
    });
    window.__getDiscoveredLandmarks = () => discoveredLandmarksRef.current;
    window.__getResearchPoints = () => researchPointsRef.current;
    window.__getUpgrades = () => upgradesRef.current;
    window.__teleportToRover = () => {
      const rv = roverRef.current;
      if (!rv.unlocked) return { success: false };
      if (!rv.isDriving) {
        const spot = findSafeDismountSpot(rv, collisionRef.current);
        playerRef.current.x = spot.x;
        playerRef.current.y = spot.y;
        novaRef.current.x = spot.x - 14;
        novaRef.current.y = spot.y;
        cameraRef.current.x = spot.x;
        cameraRef.current.y = spot.y;
      }
      fogRef.current.revealArea(Math.floor(rv.x / 16), Math.floor(rv.y / 16), 18);
      return { success: true, x: rv.x, y: rv.y, battery: rv.battery };
    };
    window.__getRoverState = () => {
      const rv = roverRef.current;
      return {
        unlocked: rv.unlocked,
        isDriving: rv.isDriving,
        x: rv.x,
        y: rv.y,
        battery: rv.battery,
        speed: rv.speed,
      };
    };
    window.__getDroneState = () => ({ ...droneRef.current });
    window.__getFieldSitesNearby = () => {
      const fieldSites = fieldSitesRef.current;
      const cx = Math.floor(playerRef.current.x / 16 / 32);
      const cy = Math.floor(playerRef.current.y / 16 / 32);
      const caches: Array<O2CacheItem & { revealed: boolean; opened: boolean }> = [];
      const sites: Array<SurveySiteItem & { scanned: boolean }> = [];
      for (let dcy = -1; dcy <= 1; dcy++) {
        for (let dcx = -1; dcx <= 1; dcx++) {
          const ch = worldRef.current.getChunk(cx + dcx, cy + dcy);
          for (const c of ch.o2Caches) {
            caches.push({
              ...c,
              revealed: fieldSites.revealedO2CacheIds.has(c.id),
              opened: fieldSites.openedO2CacheIds.has(c.id),
            });
          }
          for (const s of ch.surveySites) {
            sites.push({ ...s, scanned: fieldSites.scannedSurveySiteIds.has(s.id) });
          }
        }
      }
      return { caches, sites };
    };
    window.__getFieldSiteState = () => ({
      revealed: [...fieldSitesRef.current.revealedO2CacheIds],
      opened: [...fieldSitesRef.current.openedO2CacheIds],
      scanned: [...fieldSitesRef.current.scannedSurveySiteIds],
      scanSiteId: fieldSitesRef.current.surveyScanView.siteId,
      scanProgress: fieldSitesRef.current.surveyScanView.progress,
      nearbyCacheId: fieldSitesRef.current.nearbyO2Cache?.id ?? null,
    });
    const placePlayerAt = (x: number, y: number) => {
      playerRef.current.x = x;
      playerRef.current.y = y;
      novaRef.current.x = x + 14;
      novaRef.current.y = y;
      novaRef.current.trail = [];
      cameraRef.current.x = x;
      cameraRef.current.y = y;
      fogRef.current.revealArea(Math.floor(x / 16), Math.floor(y / 16), 18);
    };
    /** Searches outward from the player, chunk ring by ring, for an unopened (and optionally unrevealed) cache. */
    window.__teleportToO2Cache = (opts?: { unrevealedOnly?: boolean }) => {
      const fieldSites = fieldSitesRef.current;
      const pcx = Math.floor(playerRef.current.x / 16 / 32);
      const pcy = Math.floor(playerRef.current.y / 16 / 32);
      for (let ring = 0; ring <= 6; ring++) {
        let best: O2CacheItem | null = null;
        let bestD = Infinity;
        for (let dcy = -ring; dcy <= ring; dcy++) {
          for (let dcx = -ring; dcx <= ring; dcx++) {
            if (Math.max(Math.abs(dcx), Math.abs(dcy)) !== ring) continue;
            for (const c of worldRef.current.getChunk(pcx + dcx, pcy + dcy).o2Caches) {
              if (fieldSites.openedO2CacheIds.has(c.id)) continue;
              if (opts?.unrevealedOnly && fieldSites.revealedO2CacheIds.has(c.id)) continue;
              const d = Math.hypot(c.worldX - playerRef.current.x, c.worldY - playerRef.current.y);
              if (d < bestD) {
                bestD = d;
                best = c;
              }
            }
          }
        }
        if (best) {
          placePlayerAt(best.worldX, best.worldY);
          return { success: true, id: best.id };
        }
      }
      return { success: false };
    };
    /** Puts the player on the nearest walkable tile beside an unscanned survey beacon. */
    window.__teleportNearSurveySite = () => {
      const fieldSites = fieldSitesRef.current;
      const pcx = Math.floor(playerRef.current.x / 16 / 32);
      const pcy = Math.floor(playerRef.current.y / 16 / 32);
      const reach = GAME_CONSTANTS.FIELD_SITES.SURVEY_MAX_REACH_TILES;
      for (let ring = 0; ring <= 6; ring++) {
        for (let dcy = -ring; dcy <= ring; dcy++) {
          for (let dcx = -ring; dcx <= ring; dcx++) {
            if (Math.max(Math.abs(dcx), Math.abs(dcy)) !== ring) continue;
            for (const s of worldRef.current.getChunk(pcx + dcx, pcy + dcy).surveySites) {
              if (fieldSites.scannedSurveySiteIds.has(s.id)) continue;
              for (let r = 1; r <= reach; r++) {
                for (let dy = -r; dy <= r; dy++) {
                  for (let dx = -r; dx <= r; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                    if (!collisionRef.current.isTileWalkable(s.tileX + dx, s.tileY + dy)) continue;
                    placePlayerAt((s.tileX + dx) * 16 + 8, (s.tileY + dy) * 16 + 8);
                    return { success: true, id: s.id, worldX: s.worldX, worldY: s.worldY, host: s.host };
                  }
                }
              }
            }
          }
        }
      }
      return { success: false };
    };
    window.__setUpgradeLevel = (key: string, level: number) => {
      const next = normalizePlayerUpgrades({ ...upgradesRef.current, [key]: level });
      upgradesRef.current = next;
      setUpgrades(next);
      return next;
    };
    window.__getWeatherStations = () => ({
      stations: weatherStationsRef.current.map((s) => ({ ...s, repaired: repairedWeatherStationIdsRef.current.has(s.id) })),
      repair: weatherRepairRef.current ? { ...weatherRepairRef.current } : null,
      forecastS: lastForecastSRef.current,
    });
    window.__teleportToWeatherStation = (index?: number) => {
      const list = weatherStationsRef.current;
      const st =
        typeof index === 'number'
          ? list[index]
          : list.find((s) => !repairedWeatherStationIdsRef.current.has(s.id));
      if (!st) return { success: false };
      placePlayerAt(st.worldX, st.worldY);
      return { success: true, id: st.id };
    };
    window.__getSky = () => ({
      plan: { ...solPlanRef.current },
      solTime: solTimeRef.current,
      phobosPhotoSols: [...phobosPhotoSolsRef.current],
      devils: dustDevilsRef.current.devils.map((d) => ({ id: d.id, x: d.x, y: d.y, spent: d.spent })),
      roverBattery: roverRef.current.battery,
    });
    /** Force today's sky (QA): the next sol re-rolls from the seed as usual. */
    window.__setSkyPlan = (patch) => {
      solPlanRef.current = { ...solPlanRef.current, ...patch };
    };
    window.__setRoverBattery = (pct: number) => {
      roverRef.current.battery = Math.max(0, Math.min(100, pct));
    };
    /** A still dust devil at an offset from the player (QA). */
    window.__spawnDustDevil = (dx: number, dy: number) => {
      const st = dustDevilsRef.current;
      const p = playerRef.current;
      const id = st.nextId++;
      st.devils.push({ id, x: p.x + dx, y: p.y + dy, vx: 0, vy: 0, ageS: 5, lifeS: 120, spent: false });
      return id;
    };
    window.__setStormTimer = (seconds: number) => {
      stormTimerRef.current = Math.max(0, seconds);
    };
    window.__setResearchPoints = (rp: number) => {
      const next = Math.max(0, Math.floor(rp));
      researchPointsRef.current = next;
      setResearchPoints(next);
    };
    window.__getOutposts = () => outpostsRef.current.map((o) => ({ ...o }));
    window.__getLandmarks = () => ({
      cairns: cairnsRef.current.map((c) => ({ ...c })),
      vistas: vistasRef.current.map((v) => ({ ...v, photographed: photographedVistaIdsRef.current.has(v.id) })),
    });
    window.__triggerCairnAction = () => triggerCairnActionRef.current();
    window.__getTrials = () => ({
      tracks: trialTracksRef.current.map((t) => ({ ...t, gates: t.gates.map((g) => ({ ...g })) })),
      run: trialRuntimeRef.current.run ? { ...trialRuntimeRef.current.run } : null,
      best: { ...trialBestTimesRef.current },
    });
    window.__driveRoverTo = (x: number, y: number) => {
      const rv = roverRef.current;
      if (!rv.unlocked) return false;
      rv.x = x;
      rv.y = y;
      rv.speed = 0;
      if (rv.isDriving) {
        playerRef.current.x = x;
        playerRef.current.y = y;
        cameraRef.current.x = x;
        cameraRef.current.y = y;
      }
      return true;
    };
    window.__getLavaTubes = () => {
      const rt = tubeRuntimeRef.current;
      return {
        tubes: lavaTubesRef.current.map((t) => ({ ...t })),
        inside: rt ? { tubeId: rt.tubeId, x: rt.x, y: rt.y } : null,
        looted: [...tubeLootedIdsRef.current],
      };
    };
    window.__teleportToLavaTube = (index = 0) => {
      const t = lavaTubesRef.current[index];
      if (!t) return { success: false };
      playerRef.current.x = t.worldX;
      playerRef.current.y = t.worldY + 12;
      playerRef.current.facing = 'up';
      novaRef.current.x = playerRef.current.x + 16;
      novaRef.current.y = playerRef.current.y;
      cameraRef.current.x = playerRef.current.x;
      cameraRef.current.y = playerRef.current.y;
      return { success: true, id: t.id };
    };
    /** Inside a tube: stand beside an ice deposit, the rare find or the ladder. */
    window.__tubeReach = (kind: 'ice' | 'rare' | 'exit', index = 0) => {
      const rt = tubeRuntimeRef.current;
      const tube = rt ? lavaTubesRef.current.find((t) => t.id === rt.tubeId) : undefined;
      if (!rt || !tube) return false;
      const layout = getTubeLayout(tube.layoutIndex);
      const t = kind === 'ice' ? layout.ice[index] : kind === 'rare' ? layout.rare : layout.entrance;
      if (!t) return false;
      if (kind === 'exit') {
        rt.x = t.tx * TUBE_TILE + 8;
        rt.y = t.ty * TUBE_TILE + 8 + 14;
        return true;
      }
      const reach = getReachableTubeTiles(layout);
      for (const [dx, dy, facing] of [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']] as const) {
        if (reach.has(`${t.tx + dx},${t.ty + dy}`)) {
          rt.x = (t.tx + dx) * TUBE_TILE + 8;
          rt.y = (t.ty + dy) * TUBE_TILE + 8;
          rt.facing = facing;
          return true;
        }
      }
      return false;
    };
    window.__getBounties = () => ({
      active: bountyRef.current.active.map((a) => ({ ...a })),
      boardSol: bountyRef.current.boardSol,
      taken: [...bountyRef.current.taken],
      completedCount: bountyRef.current.completedCount,
    });
    window.__teleportToVista = (index?: number) => {
      const list = vistasRef.current;
      const v =
        typeof index === 'number' ? list[index] : list.find((x) => !photographedVistaIdsRef.current.has(x.id));
      if (!v) return { success: false };
      placePlayerAt(v.worldX, v.worldY);
      return { success: true, id: v.id };
    };
    window.__triggerOutpostAction = () => triggerOutpostActionRef.current();
    window.__triggerMeteorShower = (warningS?: number) => {
      forceMeteorWarning(meteorRef.current, typeof warningS === 'number' ? warningS : 0.5);
    };
    window.__getMeteorState = () => ({
      phase: meteorRef.current.phase,
      timerS: meteorRef.current.timerS,
      showerCount: meteorRef.current.showerCount,
      fragments: meteorRef.current.fragments.map((f) => ({
        id: f.item.id,
        worldX: f.item.worldX,
        worldY: f.item.worldY,
        buriedInS: f.buriedInS,
      })),
    });
    window.__teleportToMeteorFragment = () => {
      const frags = meteorRef.current.fragments;
      if (frags.length === 0) return { success: false };
      const p = playerRef.current;
      let best = frags[0].item;
      for (const f of frags) {
        if (Math.hypot(f.item.worldX - p.x, f.item.worldY - p.y) < Math.hypot(best.worldX - p.x, best.worldY - p.y)) {
          best = f.item;
        }
      }
      // The fragment tile itself is always walkable; a spot beside it may not be
      placePlayerAt(best.worldX, best.worldY);
      return { success: true, id: best.id };
    };
    window.__setDronePosition = (x: number, y: number) => {
      if (droneRef.current.phase !== 'flying') return false;
      droneRef.current.x = x;
      droneRef.current.y = y;
      return true;
    };
    window.__teleportToMysterySite = () => {
      const site = mysterySiteRef.current;
      if (!site) return { success: false };
      playerRef.current.x = site.worldX;
      playerRef.current.y = site.worldY + 20;
      playerRef.current.facing = 'up';
      novaRef.current.x = playerRef.current.x - 16;
      novaRef.current.y = playerRef.current.y;
      cameraRef.current.x = playerRef.current.x;
      cameraRef.current.y = playerRef.current.y;
      fogRef.current.revealArea(site.tileX, site.tileY, 18);
      return { success: true, tileX: site.tileX, tileY: site.tileY, distanceFromSpawn: site.distanceFromSpawn };
    };
    window.__getSignalState = () => {
      const site = mysterySiteRef.current;
      const sig = site
        ? computeSignalStatus(
            completedRef.current.length,
            mysterySiteDiscoveredRef.current,
            Math.floor(playerRef.current.x / 16),
            Math.floor(playerRef.current.y / 16),
            site.tileX,
            site.tileY,
          )
        : signalHud;
      return { strengthPct: sig.strengthPct, locked: sig.locked, discovered: sig.discovered };
    };
    window.__getNovaBondState = () => buildNovaHudSnapshot(novaBrainRef.current, novaFetchCandidateRef.current);
    window.__setNovaBond = (bond: number) => {
      setNovaBond(novaBrainRef.current, bond);
      lastNovaHudRef.current = '';
      setNovaHud(buildNovaHudSnapshot(novaBrainRef.current, novaFetchCandidateRef.current));
    };
    window.__getOxygenState = () => {
      const ox = oxygenRef.current;
      const maxCap = ox.maxCapacity > 0 ? ox.maxCapacity : GAME_CONSTANTS.OXYGEN.BASE_MAX;
      const ratio = Math.max(0, Math.min(1, ox.current / maxCap));
      const pct = ox.isRespawning ? 0 : Math.round(ratio * 100);
      return {
        visible: !relaxedModeRef.current,
        current: Math.round(ox.current * 10) / 10,
        maxCapacity: ox.maxCapacity,
        pct,
        isLow: !ox.isRespawning && ratio <= GAME_CONSTANTS.OXYGEN.WARN_THRESHOLD_RATIO,
        isCritical: !ox.isRespawning && ratio <= GAME_CONSTANTS.OXYGEN.CRITICAL_THRESHOLD_RATIO,
        isRefilling: false,
        isSheltered: isShelteredRef.current,
        isRespawning: ox.isRespawning,
        respawnAlpha: ox.isRespawning ? 1 : 0,
      };
    };
    window.__setOxygen = (level = 'full') => {
      const ox = oxygenRef.current;
      if (level === 'full') {
        ox.current = ox.maxCapacity;
        ox.warnedLow = false;
        ox.isRespawning = false;
        ox.respawnTimerS = 0;
        ox.alarmCooldownS = 0;
      } else if (typeof level === 'number' && Number.isFinite(level)) {
        const clamped = Math.max(0, Math.min(ox.maxCapacity, level));
        ox.current = clamped;
        ox.isRespawning = false;
        ox.respawnTimerS = 0;
      }
      lastOxygenHudKeyRef.current = '';
    };
    window.__getCollectedPartIds = () => collectedPartIdsRef.current;
    window.__getRecoveredLogIds = () => recoveredLogIdsRef.current;
    window.__getBonusRpWreckIds = () => bonusRpWreckIdsRef.current;
    window.__teleportToWreck = (wreckIdOrIndex: string | number) => {
      const list = equipmentListRef.current;
      const target = typeof wreckIdOrIndex === 'number'
        ? list[wreckIdOrIndex]
        : list.find((e) => e.def.id === wreckIdOrIndex);
      if (target) {
        teleportToEquipment(target.tileX, target.tileY);
        fogRef.current.revealArea(target.tileX, target.tileY, 18);
        sound.playHover();
        return { success: true, id: target.def.id, name: target.def.name };
      }
      return { success: false };
    };
    window.__teleportToSample = (index: number = 0) => {
      const uncollected = samplesListRef.current.filter((s) => !collectedSamplesRef.current.includes(s.id));
      const target = uncollected[index] || samplesListRef.current[index];
      if (target) {
        playerRef.current.x = target.worldX + 14;
        playerRef.current.y = target.worldY;
        playerRef.current.facing = 'left';
        novaRef.current.x = playerRef.current.x + 16;
        novaRef.current.y = playerRef.current.y;
        cameraRef.current.x = playerRef.current.x;
        cameraRef.current.y = playerRef.current.y;
        fogRef.current.revealArea(target.tileX, target.tileY, 18);
        sound.playHover();
      }
    };
    window.__collectSampleId = (id: string) => {
      setCollectedSampleIds((prev) => Array.from(new Set([...prev, id])));
      if (!collectedSamplesRef.current.includes(id)) {
        collectedSamplesRef.current.push(id);
      }
    };
    window.__teleportToLandmark = (indexOrId: number | string = 0) => {
      const landmarks = landmarksListRef.current;
      const target = typeof indexOrId === 'number'
        ? landmarks[indexOrId]
        : landmarks.find((l) => l.id === indexOrId);
      if (target) {
        playerRef.current.x = target.worldX;
        playerRef.current.y = target.worldY;
        playerRef.current.facing = 'down';
        novaRef.current.x = playerRef.current.x - 16;
        novaRef.current.y = playerRef.current.y;
        cameraRef.current.x = playerRef.current.x;
        cameraRef.current.y = playerRef.current.y;
        setNovaBubble(null);
        novaBubbleTimerRef.current = 0;
        fogRef.current.revealArea(target.tileX, target.tileY, 20);
        sound.playHover();
        return { success: true, name: target.def.name, id: target.id };
      }
      return { success: false };
    };
    window.__teleportNearLandmark = (indexOrId: number | string = 0, offsetTilesBelow: number = 6) => {
      const landmarks = landmarksListRef.current;
      const target = typeof indexOrId === 'number'
        ? landmarks[indexOrId]
        : landmarks.find((l) => l.id === indexOrId);
      if (target) {
        const wPx = target.def.widthTiles * 16;
        const hPx = target.def.heightTiles * 16;
        const centerWorldX = target.worldX;
        const centerWorldY = target.worldY - hPx / 2;

        const minY = target.worldY - hPx;

        // Player placed exactly 6 tiles BELOW the landmark
        playerRef.current.x = centerWorldX;
        playerRef.current.y = target.worldY + offsetTilesBelow * 16;
        playerRef.current.facing = 'up';
        novaRef.current.x = playerRef.current.x - 16;
        novaRef.current.y = playerRef.current.y;

        // Frame camera so landmark top is safely below HUD bar and player is inside viewport
        cameraRef.current.x = centerWorldX;
        cameraRef.current.y = Math.round(minY + 80);

        // Clear any pending bubbles
        setNovaBubble(null);
        novaBubbleTimerRef.current = 0;

        // Reveal fog of war and set sol daylight
        const tileCX = Math.floor(centerWorldX / 16);
        const tileCY = Math.floor(centerWorldY / 16);
        fogRef.current.revealArea(tileCX, tileCY, 24);
        solTimeRef.current = GAME_CONSTANTS.SOL.START;

        sound.playHover();
        return {
          success: true,
          name: target.def.name,
          id: target.id,
          bounds: {
            minX: target.worldX - wPx / 2,
            maxX: target.worldX + wPx / 2,
            minY: target.worldY - hPx,
            maxY: target.worldY,
            centerX: centerWorldX,
            centerY: centerWorldY,
            wPx,
            hPx,
          },
          playerPos: { x: playerRef.current.x, y: playerRef.current.y },
          distTilesBelow: (playerRef.current.y - target.worldY) / 16,
          distTilesX: Math.abs(playerRef.current.x - centerWorldX) / 16,
          distTilesY: Math.abs(playerRef.current.y - centerWorldY) / 16,
        };
      }
      return { success: false };
    };
    window.__dismissLandmarkToast = () => {
      setLandmarkToast(null);
    };
    window.__getRecoveredLogs = () => recoveredLogIdsRef.current;
    window.__grantPart = () => handleGrantOnePart();
    window.__grantAllParts = () => handleGrantAllParts();
    window.__getCameraTransform = () => {
      const canvas = canvasRef.current;
      const width = canvas ? canvas.width : 1366;
      const height = canvas ? canvas.height : 768;
      return {
        cameraX: cameraRef.current.x,
        cameraY: cameraRef.current.y,
        scale: CAMERA_SCALE,
        viewportWidth: width,
        viewportHeight: height,
        viewCenterW: width / 2,
        viewCenterH: height / 2,
      };
    };
    window.__testChasmCollision = () => {
      const collision = collisionRef.current;
      const lm = landmarksListRef.current.find((l) => l.id === 'canyon_rim');
      if (!lm) return { success: false, reason: 'canyon_rim not found' };

      const box = {
        x: lm.worldX,
        y: lm.worldY - 26,
        width: 104,
        height: 24,
      };
      const voidMinX = box.x - box.width / 2;
      const voidMaxX = box.x + box.width / 2;
      const voidMinY = box.y - box.height / 2;
      const voidMaxY = box.y + box.height / 2;

      const results: Array<{
        side: string;
        speed: string;
        insideVoid: boolean;
        stuck: boolean;
        passed: boolean;
      }> = [];
      const speeds = [
        { name: 'normal', step: 95 * 0.016 },
        { name: 'jetpack_boost', step: 95 * 1.6 * 0.016 },
      ];

      for (const sp of speeds) {
        // 1. North: Approach from above (y < voidMinY), walking South (+Y)
        {
          let px = box.x;
          let py = voidMinY - 20;
          for (let i = 0; i < 40; i++) {
            const res = collision.resolveMovement(px, py, 0, sp.step, 6, 4);
            px = res.x;
            py = res.y;
          }
          const insideVoid = px > voidMinX && px < voidMaxX && py > voidMinY && py < voidMaxY;
          const hitY = py;
          for (let i = 0; i < 20; i++) {
            const res = collision.resolveMovement(px, py, 0, -sp.step, 6, 4);
            px = res.x;
            py = res.y;
          }
          const movedAway = (hitY - py) >= 12;
          results.push({
            side: 'North',
            speed: sp.name,
            insideVoid,
            stuck: !movedAway,
            passed: !insideVoid && movedAway,
          });
        }

        // 2. South: Approach from below (y > voidMaxY), walking North (-Y)
        {
          let px = box.x;
          let py = voidMaxY + 20;
          for (let i = 0; i < 40; i++) {
            const res = collision.resolveMovement(px, py, 0, -sp.step, 6, 4);
            px = res.x;
            py = res.y;
          }
          const insideVoid = px > voidMinX && px < voidMaxX && py > voidMinY && py < voidMaxY;
          const hitY = py;
          for (let i = 0; i < 20; i++) {
            const res = collision.resolveMovement(px, py, 0, sp.step, 6, 4);
            px = res.x;
            py = res.y;
          }
          const movedAway = (py - hitY) >= 12;
          results.push({
            side: 'South',
            speed: sp.name,
            insideVoid,
            stuck: !movedAway,
            passed: !insideVoid && movedAway,
          });
        }

        // 3. West: Approach from left (x < voidMinX), walking East (+X)
        {
          let px = voidMinX - 20;
          let py = box.y;
          for (let i = 0; i < 40; i++) {
            const res = collision.resolveMovement(px, py, sp.step, 0, 6, 4);
            px = res.x;
            py = res.y;
          }
          const insideVoid = px > voidMinX && px < voidMaxX && py > voidMinY && py < voidMaxY;
          const hitX = px;
          for (let i = 0; i < 20; i++) {
            const res = collision.resolveMovement(px, py, -sp.step, 0, 6, 4);
            px = res.x;
            py = res.y;
          }
          const movedAway = (hitX - px) >= 12;
          results.push({
            side: 'West',
            speed: sp.name,
            insideVoid,
            stuck: !movedAway,
            passed: !insideVoid && movedAway,
          });
        }

        // 4. East: Approach from right (x > voidMaxX), walking West (-X)
        {
          let px = voidMaxX + 20;
          let py = box.y;
          for (let i = 0; i < 40; i++) {
            const res = collision.resolveMovement(px, py, -sp.step, 0, 6, 4);
            px = res.x;
            py = res.y;
          }
          const insideVoid = px > voidMinX && px < voidMaxX && py > voidMinY && py < voidMaxY;
          const hitX = px;
          for (let i = 0; i < 20; i++) {
            const res = collision.resolveMovement(px, py, sp.step, 0, 6, 4);
            px = res.x;
            py = res.y;
          }
          const movedAway = (px - hitX) >= 12;
          results.push({
            side: 'East',
            speed: sp.name,
            insideVoid,
            stuck: !movedAway,
            passed: !insideVoid && movedAway,
          });
        }
      }

      const allPassed = results.every((r) => r.passed);
      return { success: true, allPassed, results };
    };
    window.__testBFSReachability = (seeds?: (string | number)[]) => {
      const targetSeeds = seeds || [19970704, 42, 2026];
      const seedResults: Array<{
        seed: number | string;
        shipReachable: boolean;
        totalWrecks: number;
        unreachedWrecksCount: number;
        totalSamples: number;
        unreachedSamplesCount: number;
        totalLandmarks: number;
        unreachedLandmarksCount: number;
        allReachable: boolean;
      }> = [];

      for (const s of targetSeeds) {
        const testWorld = new WorldChunkManager(s);
        const testCollision = new CollisionSystem(testWorld);
        const safeSpawn = testCollision.findSafeSpawnPoint();
        const testPlacement = new EquipmentPlacementSystem(s, testWorld, safeSpawn.tileX, safeSpawn.tileY);
        const wrecks = testPlacement.generate();
        const samples = testPlacement.generateSamples();
        const landmarks = testPlacement.generateLandmarks();

        const canyonBoxes = landmarks
          .filter((lm) => lm.id === 'canyon_rim')
          .map((lm) => ({ x: lm.worldX, y: lm.worldY - 26, width: 104, height: 24 }));
        testCollision.setObstacleBoxes(canyonBoxes);

        const visited = new Set<string>();
        const queue: [number, number][] = [[safeSpawn.tileX, safeSpawn.tileY]];
        visited.add(`${safeSpawn.tileX},${safeSpawn.tileY}`);

        const dirs = [
          [1, 0], [-1, 0], [0, 1], [0, -1],
          [1, 1], [-1, 1], [1, -1], [-1, -1]
        ];

        while (queue.length > 0) {
          const [cx, cy] = queue.shift()!;
          const d = Math.hypot(cx - safeSpawn.tileX, cy - safeSpawn.tileY);
          if (d >= 320) continue;

          for (const [dx, dy] of dirs) {
            const nx = cx + dx;
            const ny = cy + dy;
            const key = `${nx},${ny}`;
            if (!visited.has(key)) {
              if (testCollision.isTileWalkable(nx, ny)) {
                visited.add(key);
                queue.push([nx, ny]);
              }
            }
          }
        }

        const unreachedWrecks = wrecks.filter((w) => {
          if (visited.has(`${w.tileX},${w.tileY}`)) return false;
          return !dirs.some(([dx, dy]) => visited.has(`${w.tileX + dx},${w.tileY + dy}`));
        });
        const unreachedSamples = samples.filter((sp) => {
          if (visited.has(`${sp.tileX},${sp.tileY}`)) return false;
          return !dirs.some(([dx, dy]) => visited.has(`${sp.tileX + dx},${sp.tileY + dy}`));
        });
        const unreachedLandmarks = landmarks.filter((lm) => {
          if (visited.has(`${lm.tileX},${lm.tileY}`)) return false;
          return !dirs.some(([dx, dy]) => visited.has(`${lm.tileX + dx},${lm.tileY + dy}`));
        });
        const shipReachable = visited.has(`${safeSpawn.tileX},${safeSpawn.tileY}`);

        seedResults.push({
          seed: s,
          shipReachable,
          totalWrecks: wrecks.length,
          unreachedWrecksCount: unreachedWrecks.length,
          totalSamples: samples.length,
          unreachedSamplesCount: unreachedSamples.length,
          totalLandmarks: landmarks.length,
          unreachedLandmarksCount: unreachedLandmarks.length,
          allReachable: shipReachable && unreachedWrecks.length === 0 && unreachedSamples.length === 0 && unreachedLandmarks.length === 0,
        });
      }

      const allSeedsPassed = seedResults.every((sr) => sr.allReachable);
      return { allSeedsPassed, seedResults };
    };
    window.__getParticleStats = () => {
      const liveFootprints = footprintsRef.current.length;
      const liveDustPuffs = particlesRef.current.filter((p) => p.shape === 'circle').length;
      return { liveFootprints, liveDustPuffs };
    };
    window.__teleportToBiome = (biomeName: string) => {
      const world = worldRef.current;
      const centerTx = Math.floor(playerRef.current.x / 16);
      const centerTy = Math.floor(playerRef.current.y / 16);
      for (let r = 1; r <= 80; r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dy = -r; dy <= r; dy++) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            const tx = centerTx + dx;
            const ty = centerTy + dy;
            if (world.getTileBiome(tx, ty) === biomeName && collisionRef.current.isTileWalkable(tx, ty)) {
              playerRef.current.x = tx * 16 + 8;
              playerRef.current.y = ty * 16 + 8;
              cameraRef.current.x = playerRef.current.x;
              cameraRef.current.y = playerRef.current.y;
              setNovaBubble(null);
              novaBubbleTimerRef.current = 0;
              fogRef.current.revealArea(tx, ty, 20);
              return { success: true, tileX: tx, tileY: ty };
            }
          }
        }
      }
      return { success: false };
    };
    window.__getCompassPointerLabels = () => lastCompassPointersRef.current;
    window.__setReduceMotion = (enabled: boolean) => {
      setReduceMotionEnabled(enabled);
    };
    window.__isReduceMotion = () => {
      return isReduceMotionEnabled();
    };
    window.__getCameraShake = () => {
      return cameraShakeRef.current;
    };
    window.__triggerCameraShake = (intensity = 3, duration = 0.2) => {
      triggerCameraShake(intensity, duration);
    };
    window.__checkSampleBiomes = (targetSeed?: number | string) => {
      const s = targetSeed !== undefined ? targetSeed : config.seed;
      const testWorld = new WorldChunkManager(s);
      const testCollision = new CollisionSystem(testWorld);
      const safeSpawn = testCollision.findSafeSpawnPoint();
      const testPlacement = new EquipmentPlacementSystem(s, testWorld, safeSpawn.tileX, safeSpawn.tileY);
      testPlacement.generate();
      const samples = testPlacement.generateSamples();
      const results = samples.map((sample) => {
        const biome = testWorld.getTileBiome(sample.tileX, sample.tileY);
        const matches = sample.def.preferredBiomes.includes(biome);
        return {
          id: sample.id,
          name: sample.def.name,
          rarity: sample.def.rarity,
          biome,
          preferredBiomes: sample.def.preferredBiomes,
          matches,
        };
      });
      const allMatch = results.every((r) => r.matches);
      return { seed: s, allMatch, total: results.length, samples: results };
    };
    return () => {
      delete window.__teleportPlayer;
      delete window.__getWorld;
      delete window.__getEquipmentList;
      delete window.__setPlayerFacing;
      delete window.__setPlayerMoving;
      delete window.__setNovaFacing;
      delete window.__setNovaMoving;
      delete window.__getPlayer;
      delete window.__getNova;
      delete window.__getSamplesList;
      delete window.__getLandmarksList;
      delete window.__getStorySpotsList;
      delete window.__spawnSupplyDrop;
      delete window.__getActiveQuests;
      delete window.__triggerDustStorm;
      delete window.__setSolTime;
      delete window.__teleportToNearestNightGlint;
      delete window.__teleportToSupplyDrop;
      delete window.__teleportToStorySpot;
      delete window.__getMinorFindsNearby;
      delete window.__getMinorFindState;
      delete window.__teleportToNearestMinorFind;
      delete window.__getDiscoveredLandmarks;
      delete window.__getRecoveredLogs;
      delete window.__grantPart;
      delete window.__grantAllParts;
      delete window.__getResearchPoints;
      delete window.__getUpgrades;
      delete window.__getDroneState;
      delete window.__getFieldSitesNearby;
      delete window.__getFieldSiteState;
      delete window.__teleportToO2Cache;
      delete window.__teleportNearSurveySite;
      delete window.__setDronePosition;
      delete window.__setUpgradeLevel;
      delete window.__triggerMeteorShower;
      delete window.__setResearchPoints;
      delete window.__getWeatherStations;
      delete window.__teleportToWeatherStation;
      delete window.__setStormTimer;
      delete window.__getOutposts;
      delete window.__getLandmarks;
      delete window.__triggerCairnAction;
      delete window.__teleportToVista;
      delete window.__getTrials;
      delete window.__driveRoverTo;
      delete window.__getBounties;
      delete window.__getLavaTubes;
      delete window.__teleportToLavaTube;
      delete window.__tubeReach;
      delete window.__getSky;
      delete window.__setSkyPlan;
      delete window.__spawnDustDevil;
      delete window.__setRoverBattery;
      delete window.__triggerOutpostAction;
      delete window.__getMeteorState;
      delete window.__teleportToMeteorFragment;
      delete window.__teleportToMysterySite;
      delete window.__getSignalState;
      delete window.__getNovaBondState;
      delete window.__setNovaBond;
      delete window.__getOxygenState;
      delete window.__setOxygen;
      delete window.__getCollectedPartIds;
      delete window.__getRecoveredLogIds;
      delete window.__getBonusRpWreckIds;
      delete window.__teleportToWreck;
      delete window.__teleportToSample;
      delete window.__collectSampleId;
      delete window.__teleportToLandmark;
      delete window.__teleportNearLandmark;
      delete window.__dismissLandmarkToast;
      delete window.__teleportToBiome;
      delete window.__getCompassPointerLabels;
      delete window.__setReduceMotion;
      delete window.__isReduceMotion;
      delete window.__getCameraShake;
      delete window.__triggerCameraShake;
      delete window.__checkSampleBiomes;
      delete window.__getCameraTransform;
      delete window.__testChasmCollision;
      delete window.__testBFSReachability;
      delete window.__getParticleStats;
    };
  }, [teleportToEquipment]);

  const teleportToNearestUncompleted = useCallback(() => {
    const player = playerRef.current;
    const uncompleted = equipmentListRef.current.filter(
      (e) => !completedRef.current.includes(e.def.id)
    );
    if (uncompleted.length === 0) return;

    // Find nearest
    let nearest = uncompleted[0];
    let minDist = Infinity;
    for (const e of uncompleted) {
      const dist = Math.hypot(player.x - e.worldX, player.y - e.worldY);
      if (dist < minDist) {
        minDist = dist;
        nearest = e;
      }
    }
    teleportToEquipment(nearest.tileX, nearest.tileY);
  }, [teleportToEquipment]);
  teleportNearestRef.current = teleportToNearestUncompleted;

  const teleportToNearestSample = useCallback(() => {
    const player = playerRef.current;
    const uncollected = samplesListRef.current.filter((s) => !collectedSamplesRef.current.includes(s.id));
    if (uncollected.length === 0) return;
    let nearest = uncollected[0];
    let minDist = Infinity;
    for (const s of uncollected) {
      const dist = Math.hypot(player.x - s.worldX, player.y - s.worldY);
      if (dist < minDist) {
        minDist = dist;
        nearest = s;
      }
    }
    playerRef.current.x = nearest.worldX + 14;
    playerRef.current.y = nearest.worldY;
    playerRef.current.facing = 'left';
    novaRef.current.x = playerRef.current.x + 16;
    novaRef.current.y = playerRef.current.y;
    cameraRef.current.x = playerRef.current.x;
    cameraRef.current.y = playerRef.current.y;
    setNovaBubble(null);
    novaBubbleTimerRef.current = 0;
    fogRef.current.revealArea(nearest.tileX, nearest.tileY, 18);
    sound.playHover();
  }, []);

  // Autosave Helper
  const triggerAutoSave = useCallback((force = false): boolean => {
    if (typeof window !== 'undefined' && window.__disableAutoSave) return false;
    const player = playerRef.current;
    const tileX = Math.floor(player.x / 16);
    const tileY = Math.floor(player.y / 16);

    const ok = saveWorldProgress(
      {
        seed: config.seed,
        playerTileX: tileX,
        playerTileY: tileY,
        playerFacing: player.facing,
        collectedPartIds: collectedPartIdsRef.current,
        completedEquipmentIds: completedRef.current,
        exploredFog: fogRef.current.serialize(),
        shipRepaired: isShipRepairedRef.current,
        playTimeSeconds: playTimeRef.current,
        collectedSampleIds: collectedSamplesRef.current,
        collectedMinorFindIds: collectedMinorFindArrayRef.current,
        lostMinorFindIds: lostMinorFindIdsRef.current,
        outposts: outpostsRef.current.map((o) => ({ tileX: o.tileX, tileY: o.tileY })),
        cairns: cairnsRef.current.map((c) => ({ tileX: c.tileX, tileY: c.tileY })),
        photographedVistaIds: [...photographedVistaIdsRef.current],
        trialBestTimes: { ...trialBestTimesRef.current },
        lavaTubeLoot: [...tubeLootedIdsRef.current],
        phobosPhotoSols: [...phobosPhotoSolsRef.current],
        bounties: {
          active: bountyRef.current.active.map((a) => ({ ...a })),
          boardSol: bountyRef.current.boardSol,
          taken: [...bountyRef.current.taken],
          completedCount: bountyRef.current.completedCount,
        },
        repairedWeatherStationIds: [...repairedWeatherStationIdsRef.current],
        revealedO2CacheIds: [...fieldSitesRef.current.revealedO2CacheIds],
        openedO2CacheIds: [...fieldSitesRef.current.openedO2CacheIds],
        scannedSurveySiteIds: [...fieldSitesRef.current.scannedSurveySiteIds],
        collectedMinorFindCategories: collectedMinorFindCategoriesRef.current,
        minorFindProgress: minorFindProgressRef.current,
        analysedSampleIds: analysedSampleIdsRef.current,
        analysedMinorFindCategories: analysedMinorFindCategoriesRef.current,
        mysterySiteDiscovered: mysterySiteDiscoveredRef.current,
        discoveredLandmarkIds: discoveredLandmarksRef.current,
        discoveredStorySpotIds: discoveredStorySpotIdsRef.current,
        discoveredStorySpotKinds: discoveredStorySpotKindsRef.current,
        supplyDropsClaimed: supplyDropsClaimedRef.current,
        activeQuests: activeQuestsRef.current,
        completedQuestIds: completedQuestIdsRef.current,
        novaBond: Math.round(novaBrainRef.current.bond * 10) / 10,
        soundedLandmarkIds: soundedLandmarksRef.current,
        recoveredLogIds: recoveredLogIdsRef.current,
        solTime: solTimeRef.current,
        oxygenLevel:
          oxygenRef.current.isRespawning || oxygenRef.current.current <= 0
            ? oxygenRef.current.maxCapacity
            : Math.round(oxygenRef.current.current * 10) / 10,
        researchPoints: researchPointsRef.current,
        upgrades: upgradesRef.current,
        bonusRpWreckIds: bonusRpWreckIdsRef.current,
        ...(roverRef.current.unlocked
          ? {
              rover: {
                x: Math.round(roverRef.current.x * 10) / 10,
                y: Math.round(roverRef.current.y * 10) / 10,
                angle: Math.round(roverRef.current.angle * 1000) / 1000,
                battery: Math.round(roverRef.current.battery * 10) / 10,
                isDriving: roverRef.current.isDriving,
              },
            }
          : {}),
      },
      force
    );

    if (force && ok) {
      setSaveToast('Progress Saved');
      setTimeout(() => setSaveToast(null), 2000);
    }
    return ok;
  }, [config.seed]);

  // Play Time Clock & 30-Second Periodic Autosave
  useEffect(() => {
    const timer = setInterval(() => {
      if (!isPausedRef.current) {
        playTimeRef.current += 1;
        setPlayTimeSeconds(playTimeRef.current);

        if (playTimeRef.current % 30 === 0) {
          triggerAutoSave(false);
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [triggerAutoSave]);

  // Window beforeunload autosave
  useEffect(() => {
    if (isDebugMode) {
      window.__saveCurrentWorldState = () => triggerAutoSave(true);
    }
    const handleBeforeUnload = () => {
      triggerAutoSave(true);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      delete window.__saveCurrentWorldState;
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [triggerAutoSave]);

  // Debug Helpers for F3 Panel
  const handleManualSave = useCallback(() => {
    sound.playClick();
    triggerAutoSave(true);
  }, [triggerAutoSave]);

  const handleManualLoad = useCallback(() => {
    sound.playClick();
    const saved = getSavedProgress().worldSave;
    if (saved && String(saved.seed) === String(config.seed)) {
      setCollectedPartIds(saved.collectedPartIds || []);
      collectedPartIdsRef.current = saved.collectedPartIds || [];
      setCompletedEquipmentIds(saved.completedEquipmentIds || []);
      completedRef.current = saved.completedEquipmentIds || [];
      setCollectedSampleIds(saved.collectedSampleIds || []);
      collectedSamplesRef.current = saved.collectedSampleIds || [];
      const loadedMinorIds = Array.isArray(saved.collectedMinorFindIds) ? saved.collectedMinorFindIds : [];
      const loadedLostMinorIds = Array.isArray(saved.lostMinorFindIds) ? saved.lostMinorFindIds : [];
      meteorRef.current = createMeteorShowerState();
      meteorAnnouncedShowerRef.current = -1;
      outpostsRef.current = (saved.outposts ?? []).map((o) => makeOutpost(o.tileX, o.tileY));
      cairnsRef.current = (saved.cairns ?? []).map((c) => makeCairn(c.tileX, c.tileY));
      photographedVistaIdsRef.current = new Set(saved.photographedVistaIds ?? []);
      trialBestTimesRef.current = { ...(saved.trialBestTimes ?? {}) };
      tubeLootedIdsRef.current = new Set(saved.lavaTubeLoot ?? []);
      phobosPhotoSolsRef.current = new Set(saved.phobosPhotoSols ?? []);
      solPlanRef.current = { sol: 0, twist: 'normal', transitAt: null };
      dustDevilsRef.current = createDustDevilState();
      lastSkyHudKeyRef.current = '';
      tubeRuntimeRef.current = null;
      insideTubeRef.current = false;
      lavaTubesKeyRef.current = '';
      lastTubeHudKeyRef.current = '';
      trialRuntimeRef.current = createTrialRuntime();
      trialTracksKeyRef.current = '';
      lastTrialHudKeyRef.current = '';
      bountyRef.current = saved.bounties ? sanitizeBountyState(saved.bounties) : createBountyState();
      bountyViewDirtyRef.current = true;
      lastCairnHudKeyRef.current = '';
      vistasKeyRef.current = '';
      lastVistaHudKeyRef.current = '';
      repairedWeatherStationIdsRef.current = new Set(saved.repairedWeatherStationIds ?? []);
      weatherStationsKeyRef.current = '';
      weatherRepairRef.current = null;
      lastWeatherHudKeyRef.current = '';
      lastForecastSRef.current = null;
      forecastAnnouncedRef.current = false;
      outpostConfirmRef.current = null;
      lastOutpostHudKeyRef.current = '';
      fieldSitesRef.current = createFieldSitesRuntime(
        saved.revealedO2CacheIds ?? [],
        saved.openedO2CacheIds ?? [],
        saved.scannedSurveySiteIds ?? [],
      );
      setNearbyO2Cache(null);
      setCollectedMinorFindIds(loadedMinorIds);
      collectedMinorFindArrayRef.current = loadedMinorIds;
      lostMinorFindIdsRef.current = loadedLostMinorIds;
      // Off the map: everything collected plus anything lost in a blackout.
      collectedMinorFindIdsRef.current = new Set([...loadedMinorIds, ...loadedLostMinorIds]);
      shipSafeMinorFindIdsRef.current = [...loadedMinorIds];
      const loadedMinorCats = Array.isArray(saved.collectedMinorFindCategories) ? saved.collectedMinorFindCategories : [];
      setCollectedMinorFindCategories(loadedMinorCats);
      collectedMinorFindCategoriesRef.current = loadedMinorCats;
      const loadedAnalysedSamples = Array.isArray(saved.analysedSampleIds) ? saved.analysedSampleIds : [];
      setAnalysedSampleIds(loadedAnalysedSamples);
      analysedSampleIdsRef.current = loadedAnalysedSamples;
      const loadedAnalysedMinor = Array.isArray(saved.analysedMinorFindCategories) ? saved.analysedMinorFindCategories : [];
      setAnalysedMinorFindCategories(loadedAnalysedMinor);
      analysedMinorFindCategoriesRef.current = loadedAnalysedMinor;
      const loadedMysteryDone = Boolean(saved.mysterySiteDiscovered);
      setMysterySiteDiscovered(loadedMysteryDone);
      mysterySiteDiscoveredRef.current = loadedMysteryDone;
      minorFindProgressRef.current = typeof saved.minorFindProgress === 'number' ? saved.minorFindProgress : 0;
      setDiscoveredLandmarkIds(saved.discoveredLandmarkIds || []);
      discoveredLandmarksRef.current = saved.discoveredLandmarkIds || [];
      const loadedSpotIds = Array.isArray(saved.discoveredStorySpotIds) ? saved.discoveredStorySpotIds : [];
      const loadedSpotKinds = Array.isArray(saved.discoveredStorySpotKinds) ? saved.discoveredStorySpotKinds : [];
      setDiscoveredStorySpotIds(loadedSpotIds);
      discoveredStorySpotIdsRef.current = loadedSpotIds;
      setDiscoveredStorySpotKinds(loadedSpotKinds);
      discoveredStorySpotKindsRef.current = loadedSpotKinds;
      supplyDropsClaimedRef.current = typeof saved.supplyDropsClaimed === 'number' ? saved.supplyDropsClaimed : 0;
      const loadedActiveQuests = Array.isArray(saved.activeQuests) ? saved.activeQuests : [];
      const loadedCompletedQuests = Array.isArray(saved.completedQuestIds) ? saved.completedQuestIds : [];
      setActiveQuests(loadedActiveQuests);
      activeQuestsRef.current = loadedActiveQuests;
      setCompletedQuestIds(loadedCompletedQuests);
      completedQuestIdsRef.current = loadedCompletedQuests;
      const loadedLogs = Array.isArray(saved.recoveredLogIds)
        ? saved.recoveredLogIds
        : deriveLogIdsFromParts(saved.collectedPartIds || [], saved.completedEquipmentIds || []);
      setRecoveredLogIds(loadedLogs);
      recoveredLogIdsRef.current = loadedLogs;
      setResearchPoints(saved.researchPoints || 0);
      researchPointsRef.current = saved.researchPoints || 0;
      setBonusRpWreckIds(saved.bonusRpWreckIds || []);
      bonusRpWreckIdsRef.current = saved.bonusRpWreckIds || [];
      const loadedUpgrades = normalizePlayerUpgrades(saved.upgrades);
      setUpgrades(loadedUpgrades);
      upgradesRef.current = loadedUpgrades;
      oxygenRef.current = createInitialOxygenState(loadedUpgrades.o2Tank, saved.oxygenLevel);
      lastOxygenHudKeyRef.current = '';
      if (typeof saved.solTime === 'number') {
        solTimeRef.current = saved.solTime;
      }
      setIsShipRepaired(!!saved.shipRepaired);
      isShipRepairedRef.current = !!saved.shipRepaired;
      playTimeRef.current = saved.playTimeSeconds || 0;
      setPlayTimeSeconds(saved.playTimeSeconds || 0);

      if (saved.exploredFog) {
        fogRef.current.deserialize(saved.exploredFog);
      }

      playerRef.current.x = saved.playerTileX * 16 + 8;
      playerRef.current.y = saved.playerTileY * 16 + 12;
      playerRef.current.facing = saved.playerFacing || 'down';
      if (saved.rover) {
        roverRef.current = {
          ...createInitialRoverState(),
          unlocked: true,
          x: saved.rover.x,
          y: saved.rover.y,
          angle: saved.rover.angle,
          battery: saved.rover.battery,
          isDriving: Boolean(saved.rover.isDriving) && saved.rover.battery >= MARS_ROVER_CONSTANTS.MIN_BATTERY_TO_BOARD,
        };
      }
      novaBrainRef.current = createInitialNovaBrainState(saved.novaBond);
      lastNovaHudRef.current = '';
      setNovaHud(buildNovaHudSnapshot(novaBrainRef.current, null));
      cameraRef.current.x = playerRef.current.x;
      cameraRef.current.y = playerRef.current.y;

      setSaveToast('Save Loaded');
      setTimeout(() => setSaveToast(null), 2000);
    }
  }, [config.seed]);

  const handleManualReset = useCallback(() => {
    sound.playClick();
    resetProgress();
    setCollectedPartIds([]);
    collectedPartIdsRef.current = [];
    setCompletedEquipmentIds([]);
    completedRef.current = [];
    setCollectedSampleIds([]);
    collectedSamplesRef.current = [];
    setCollectedMinorFindIds([]);
    collectedMinorFindArrayRef.current = [];
    collectedMinorFindIdsRef.current = new Set();
    shipSafeMinorFindIdsRef.current = [];
    lostMinorFindIdsRef.current = [];
    meteorRef.current = createMeteorShowerState();
    meteorAnnouncedShowerRef.current = -1;
    outpostsRef.current = [];
    cairnsRef.current = [];
    photographedVistaIdsRef.current = new Set();
    trialBestTimesRef.current = {};
    tubeLootedIdsRef.current = new Set();
    phobosPhotoSolsRef.current = new Set();
    solPlanRef.current = { sol: 0, twist: 'normal', transitAt: null };
    dustDevilsRef.current = createDustDevilState();
    lastSkyHudKeyRef.current = '';
    tubeRuntimeRef.current = null;
    insideTubeRef.current = false;
    lavaTubesKeyRef.current = '';
    lastTubeHudKeyRef.current = '';
    trialRuntimeRef.current = createTrialRuntime();
    trialTracksKeyRef.current = '';
    lastTrialHudKeyRef.current = '';
    bountyRef.current = createBountyState();
    bountyViewDirtyRef.current = true;
    lastCairnHudKeyRef.current = '';
    vistasKeyRef.current = '';
    lastVistaHudKeyRef.current = '';
    repairedWeatherStationIdsRef.current = new Set();
    weatherStationsKeyRef.current = '';
    weatherRepairRef.current = null;
    lastWeatherHudKeyRef.current = '';
    lastForecastSRef.current = null;
    forecastAnnouncedRef.current = false;
    outpostConfirmRef.current = null;
    lastOutpostHudKeyRef.current = '';
    fieldSitesRef.current = createFieldSitesRuntime();
    setNearbyO2Cache(null);
    oxygenRef.current = createInitialOxygenState(0);
    lastOxygenHudKeyRef.current = '';
    setCollectedMinorFindCategories([]);
    collectedMinorFindCategoriesRef.current = [];
    setAnalysedSampleIds([]);
    analysedSampleIdsRef.current = [];
    setAnalysedMinorFindCategories([]);
    analysedMinorFindCategoriesRef.current = [];
    setMysterySiteDiscovered(false);
    mysterySiteDiscoveredRef.current = false;
    setShowMysterySiteModal(false);
    lastSignalHudKeyRef.current = '';
    minorFindProgressRef.current = 0;
    setDiscoveredLandmarkIds([]);
    discoveredLandmarksRef.current = [];
    setDiscoveredStorySpotIds([]);
    discoveredStorySpotIdsRef.current = [];
    setDiscoveredStorySpotKinds([]);
    discoveredStorySpotKindsRef.current = [];
    activeSupplyDropRef.current = null;
    setSupplyDropHud(null);
    setIsNearSupplyDrop(false);
    isNearSupplyDropRef.current = false;
    supplyBoostTimerRef.current = 0;
    setSupplyBoostHudSec(0);
    lastSupplyBoostSecRef.current = 0;
    nextSupplyDropTimerRef.current = GAME_CONSTANTS.SUPPLY_DROP.FIRST_DELAY_S;
    supplyDropCounterRef.current = 0;
    supplyDropsClaimedRef.current = 0;
    const resetQuests = fillActiveQuests([], {
      completedQuestIds: [],
      activeQuestIds: [],
      remainingLandmarksCount: landmarksListRef.current.length,
      remainingStorySpotsCount: storySpotsListRef.current.length,
      remainingSnowSamplesCount: samplesListRef.current.filter(
        (s) => worldRef.current.getTileBiome(s.tileX, s.tileY) === 'snow',
      ).length,
      remainingDesertSamplesCount: samplesListRef.current.filter(
        (s) => worldRef.current.getTileBiome(s.tileX, s.tileY) === 'desert',
      ).length,
      visitedBiomesCount: 1,
    }).active;
    setActiveQuests(resetQuests);
    activeQuestsRef.current = resetQuests;
    setCompletedQuestIds([]);
    completedQuestIdsRef.current = [];
    stormPhaseRef.current = 'clear';
    stormTimerRef.current = GAME_CONSTANTS.DUST_STORM.FIRST_DELAY_S;
    stormIntensityRef.current = 0;
    lastStormHudSecRef.current = 0;
    stormQuestTriggeredRef.current = false;
    roverRef.current = createInitialRoverState();
    lastRoverHudRef.current = '';
    setRoverHud(buildRoverHudState(roverRef.current, 0, 0, false));
    novaBrainRef.current = createInitialNovaBrainState(0);
    lastNovaHudRef.current = '';
    setNovaHud(buildNovaHudSnapshot(novaBrainRef.current, null));
    setStormHud({ phase: 'clear', timeLeftS: 0, isSheltered: false });
    setRecoveredLogIds([]);
    recoveredLogIdsRef.current = [];
    setResearchPoints(0);
    researchPointsRef.current = 0;
    setBonusRpWreckIds([]);
    bonusRpWreckIdsRef.current = [];
    const emptyUpgrades = normalizePlayerUpgrades({});
    setUpgrades(emptyUpgrades);
    upgradesRef.current = emptyUpgrades;
    droneRef.current = createInitialDroneState(playerRef.current.x, playerRef.current.y);
    lastDroneHudRef.current = '';
    setDroneHud(buildDroneHudState(droneRef.current, emptyUpgrades, playerRef.current.x, playerRef.current.y));
    solTimeRef.current = GAME_CONSTANTS.SOL.START;
    sprintEnergyRef.current = GAME_CONSTANTS.SPRINT.MAX;
    setSprintEnergy(GAME_CONSTANTS.SPRINT.MAX);
    setIsShipRepaired(false);
    isShipRepairedRef.current = false;
    playTimeRef.current = 0;
    setPlayTimeSeconds(0);
    clearNovaEvents();
    setSaveToast('Save Reset');
    setTimeout(() => setSaveToast(null), 2000);
  }, []);

  const handleNovaTierUnlock = useCallback((unlocks: NovaTierUnlock[]) => {
    if (unlocks.length === 0) return;
    const latest = unlocks[unlocks.length - 1];
    sound.playSuccess();
    for (const u of unlocks) {
      pushNovaEvent({
        atPlaySeconds: playTimeRef.current,
        type: 'nova_bond_tier',
        detail: `Tier ${u.tier} (${u.label})`,
      });
    }
    if (novaBondToastTimeoutRef.current) {
      clearTimeout(novaBondToastTimeoutRef.current);
    }
    setNovaBondToast({ tier: latest.tier, label: latest.label });
    novaBondToastTimeoutRef.current = setTimeout(() => setNovaBondToast(null), 4000);
    setNovaBubble({ text: latest.bubbleText, mood: 'celebrate' });
    novaBubbleTimerRef.current = 5.0;
    generalBubbleCooldownRef.current = 12.0;
  }, []);

  // Process NOVA Side-Quest progress & auto-completion
  const processQuestEvent = useCallback((ev: QuestProgressEvent) => {
    const res = applyQuestEvent(activeQuestsRef.current, completedQuestIdsRef.current, ev);
    let nextActive = res.active;
    const nextCompleted = res.completedQuestIds;

    const didChange =
      res.justCompleted.length > 0 ||
      nextActive.some((q, i) => activeQuestsRef.current[i]?.progress !== q.progress);

    if (res.justCompleted.length > 0) {
      const filled = fillActiveQuests(nextActive, {
        completedQuestIds: nextCompleted,
        activeQuestIds: nextActive.map((q) => q.id),
        remainingLandmarksCount: Math.max(0, landmarksListRef.current.length - discoveredLandmarksRef.current.length),
        remainingStorySpotsCount: Math.max(0, storySpotsListRef.current.length - discoveredStorySpotIdsRef.current.length),
        remainingSnowSamplesCount: samplesListRef.current.filter(
          (s) => !collectedSamplesRef.current.includes(s.id) && worldRef.current.getTileBiome(s.tileX, s.tileY) === 'snow',
        ).length,
        remainingDesertSamplesCount: samplesListRef.current.filter(
          (s) => !collectedSamplesRef.current.includes(s.id) && worldRef.current.getTileBiome(s.tileX, s.tileY) === 'desert',
        ).length,
        visitedBiomesCount: Array.from(visitedBiomesRef.current).filter((b) => b !== 'water').length,
      });
      nextActive = filled.active;

      if (res.rpAwarded > 0) {
        const nextRP = researchPointsRef.current + res.rpAwarded;
        researchPointsRef.current = nextRP;
        setResearchPoints(nextRP);
      }

      sound.playSuccess();
      const firstDone = res.justCompleted[0];
      for (const doneQ of res.justCompleted) {
        pushNovaEvent({
          atPlaySeconds: playTimeRef.current,
          type: 'quest_completed',
          detail: `${doneQ.title} (+${doneQ.rewardRp} RP)`,
        });
      }

      if (questToastTimeoutRef.current) {
        clearTimeout(questToastTimeoutRef.current);
      }
      setQuestToast({ title: firstDone.title, rewardRp: res.rpAwarded });
      questToastTimeoutRef.current = setTimeout(() => setQuestToast(null), 4000);

      setNovaBubble({
        text: firstDone.novaCompleteLine,
        mood: 'celebrate',
      });
      novaBubbleTimerRef.current = 4.5;
      generalBubbleCooldownRef.current = 12.0;

      const questUnlocks = applyQuestBond(novaBrainRef.current);
      if (questUnlocks.length > 0) {
        handleNovaTierUnlock(questUnlocks);
      }
      lastNovaHudRef.current = '';
      setNovaHud(buildNovaHudSnapshot(novaBrainRef.current, novaFetchCandidateRef.current));
    }

    if (didChange) {
      activeQuestsRef.current = nextActive;
      setActiveQuests(nextActive);
      completedQuestIdsRef.current = nextCompleted;
      setCompletedQuestIds(nextCompleted);
      if (res.justCompleted.length > 0) {
        triggerAutoSave(true);
      }
    }
  }, [triggerAutoSave]);

  // NOVA Sonar Radar Scan
  const triggerSonarScan = useCallback(() => {
    if (sonarCooldownRef.current > 0) return;
    sound.playSonarPing();
    pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'sonar_ping' });
    processQuestEvent({ trigger: 'sonar' });
    sonarCooldownRef.current = GAME_CONSTANTS.SONAR.COOLDOWN_S;
    setSonarCooldown(GAME_CONSTANTS.SONAR.COOLDOWN_S);
    compassTimerRef.current = 5.5;
    sampleGlintTimerRef.current = 6.0; // Sonar scan reveals sample glints for ~6s

    const player = playerRef.current;
    const scanLvl = typeof upgradesRef.current.scan === 'number' ? upgradesRef.current.scan : (upgradesRef.current.scan ? 1 : 0);
    const maxRadius = GAME_CONSTANTS.SONAR.RADIUS_PX[scanLvl] ?? GAME_CONSTANTS.SONAR.RADIUS_PX[0]; // +25% Scan Radius per level
    sonarWaveRef.current = {
      active: true,
      x: player.x,
      y: player.y,
      radius: 8,
      maxRadius,
    };

    // Temporarily reveal wide area in fog of war
    const currentTileX = Math.floor(player.x / GAME_CONSTANTS.TILE_PX);
    const currentTileY = Math.floor(player.y / GAME_CONSTANTS.TILE_PX);
    const minimapLvl = typeof upgradesRef.current.minimap === 'number' ? upgradesRef.current.minimap : (upgradesRef.current.minimap ? 1 : 0);
    const currentRevealRadius = GAME_CONSTANTS.SONAR.MINIMAP_REVEAL_TILES[minimapLvl] ?? GAME_CONSTANTS.SONAR.MINIMAP_REVEAL_TILES[0];
    fogRef.current.revealArea(currentTileX, currentTileY, currentRevealRadius + GAME_CONSTANTS.SONAR.PING_REVEAL_BONUS_TILES);

    // The ping also finds buried O2 caches at short range (scales with the Scan upgrade)
    const fieldSites = fieldSitesRef.current;
    const cacheDetectRadius =
      GAME_CONSTANTS.FIELD_SITES.O2_CACHE_DETECT_RADIUS_PX * (maxRadius / GAME_CONSTANTS.SONAR.RADIUS_PX[0]);
    const caches = gatherNearbyChunkItems(
      (cx, cy) => worldRef.current.getChunk(cx, cy).o2Caches,
      Math.floor(currentTileX / 32),
      Math.floor(currentTileY / 32),
      fieldSites.scratchCaches,
    );
    const newlyRevealed = revealO2CachesInRadius(
      caches,
      player.x,
      player.y,
      cacheDetectRadius,
      fieldSites.revealedO2CacheIds,
      fieldSites.openedO2CacheIds,
    );
    if (newlyRevealed.length > 0 && !novaDialogueRef.current) {
      setNovaBubble({
        text: relaxedModeRef.current
          ? 'Sonar echo: a buried supply canister! Green dot on the minimap. Dig it up with [E] for the field tally.'
          : 'Sonar echo: a buried O₂ canister! Green dot on the minimap. Dig it up with [E] to top up your suit.',
        mood: 'curious',
      });
      novaBubbleTimerRef.current = 4.5;
      generalBubbleCooldownRef.current = 10.0;
    }
  }, []);

  const triggerDroneToggle = useCallback(() => {
    const res = toggleScoutDrone(droneRef.current, upgradesRef.current, playerRef.current.x, playerRef.current.y);
    if (res === 'blocked_locked') return;
    if (res === 'blocked_battery') {
      setNovaBubble({
        text: `Scout drone needs at least ${DRONE_MIN_LAUNCH_BATTERY}% battery to launch.`,
        mood: 'curious',
      });
      novaBubbleTimerRef.current = 3.0;
      return;
    }
    sound.playHover();
    if (res === 'launched') {
      pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'drone_launched' });
      setNovaBubble({
        text: 'Scout drone airborne! Steer [WASD] to scout fog, samples & story spots ([X] recalls).',
        mood: 'curious',
      });
      novaBubbleTimerRef.current = 4.0;
    } else if (res === 'recalled') {
      setNovaBubble({ text: 'Recalling scout drone to suit dock.', mood: 'idle' });
      novaBubbleTimerRef.current = 2.5;
    }
    setDroneHud(buildDroneHudState(droneRef.current, upgradesRef.current, playerRef.current.x, playerRef.current.y));
  }, []);

  const ensureRoverUnlocked = useCallback((showAnnounce = false) => {
    if (roverRef.current.unlocked) return;
    const lrvWreck = equipmentListRef.current.find((e) => e.def.id === 'eq_lrv_buggy');
    const spot = findSafeRoverSpot(
      lrvWreck ? lrvWreck.worldX : playerRef.current.x,
      lrvWreck ? lrvWreck.worldY : playerRef.current.y,
      collisionRef.current,
      worldRef.current,
    );
    roverRef.current = {
      ...createInitialRoverState(),
      unlocked: true,
      x: spot.x,
      y: spot.y,
    };
    const isNight =
      solTimeRef.current > GAME_CONSTANTS.SOL.NIGHT_AFTER ||
      solTimeRef.current < GAME_CONSTANTS.SOL.NIGHT_BEFORE;
    setRoverHud(buildRoverHudState(roverRef.current, playerRef.current.x, playerRef.current.y, isNight));
    if (showAnnounce) {
      setNovaBubble({
        text: 'Apollo LRV rebuilt! Press [R] beside the buggy to drive across rocky & sand plains.',
        mood: 'celebrate',
      });
      novaBubbleTimerRef.current = 5.5;
      generalBubbleCooldownRef.current = 12.0;
    }
  }, []);

  const triggerRoverToggle = useCallback(() => {
    const rv = roverRef.current;
    if (!rv.unlocked) return;
    const isNight =
      solTimeRef.current > GAME_CONSTANTS.SOL.NIGHT_AFTER ||
      solTimeRef.current < GAME_CONSTANTS.SOL.NIGHT_BEFORE;

    if (rv.isDriving) {
      rv.isDriving = false;
      rv.speed = 0;
      rv.bounceOffset = 0;
      const spot = findSafeDismountSpot(rv, collisionRef.current);
      playerRef.current.x = spot.x;
      playerRef.current.y = spot.y;
      novaRef.current.x = spot.x - 16;
      novaRef.current.y = spot.y;
      novaRef.current.trail = [{ x: novaRef.current.x, y: novaRef.current.y, facing: playerRef.current.facing }];
      sound.playClick();
      setNovaBubble({
        text: isNight
          ? 'LRV parked. Wait for morning light so the solar cell recharges the battery.'
          : 'LRV parked — solar deck recharging in Martian daylight.',
        mood: 'idle',
      });
      novaBubbleTimerRef.current = 3.5;
      setRoverHud(buildRoverHudState(rv, playerRef.current.x, playerRef.current.y, isNight));
      triggerAutoSave(false);
      return;
    }

    if (Math.hypot(playerRef.current.x - rv.x, playerRef.current.y - rv.y) > MARS_ROVER_CONSTANTS.BOARD_RADIUS_PX) {
      return;
    }

    if (!canBoardMarsRover(rv, playerRef.current.x, playerRef.current.y)) {
      sound.playMistake();
      setNovaBubble({
        text: 'Rover battery too low! Park in daylight until solar charge exceeds 2%.',
        mood: 'warning',
      });
      novaBubbleTimerRef.current = 4.0;
      return;
    }

    rv.isDriving = true;
    rv.speed = 0;
    playerRef.current.x = rv.x;
    playerRef.current.y = rv.y;
    novaRef.current.x = rv.x;
    novaRef.current.y = rv.y;
    sound.playClick();
    pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'rover_boarded' });
    setNovaBubble({
      text: 'Mars LRV online! [W/S] drive, [A/D] steer — wire-mesh tires skip snow plains. [R] exits.',
      mood: 'happy',
    });
    novaBubbleTimerRef.current = 4.5;
    generalBubbleCooldownRef.current = 12.0;
    setRoverHud(buildRoverHudState(rv, playerRef.current.x, playerRef.current.y, isNight));
  }, [triggerAutoSave]);

  // Pet NOVA Companion & Activate Morale Boost
  const triggerPetNova = useCallback(() => {
    const player = playerRef.current;
    const nova = novaRef.current;
    const dist = Math.hypot(player.x - nova.x, player.y - nova.y);

    if (dist > GAME_CONSTANTS.PET.RANGE_PX) {
      setNovaBubble({
        text: 'NOVA is too far away to pet! Move closer.',
        mood: 'curious',
      });
      novaBubbleTimerRef.current = 3.5;
      return;
    }

    sound.playNovaPurr();
    moraleBoostTimerRef.current = GAME_CONSTANTS.PET.DURATION_S;
    pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'pet_nova' });
    processQuestEvent({ trigger: 'pet_nova' });

    // Spawn floating heart particles over NOVA
    for (let i = 0; i < 6; i++) {
      particlesRef.current.push({
        x: nova.x + (Math.random() - 0.5) * 14,
        y: nova.y - 12 - Math.random() * 8,
        vx: (Math.random() - 0.5) * 15,
        vy: -15 - Math.random() * 20,
        alpha: 1.0,
        size: 8,
        color: '#f43f5e',
        life: 0,
        maxLife: 0.8 + Math.random() * 0.4,
        shape: 'heart',
      });
    }

    const petRes = applyPetBond(novaBrainRef.current);
    lastNovaHudRef.current = '';
    setNovaHud(buildNovaHudSnapshot(novaBrainRef.current, novaFetchCandidateRef.current));

    if (petRes.tierUnlocks.length > 0) {
      handleNovaTierUnlock(petRes.tierUnlocks);
    } else {
      setNovaBubble({
        text: petRes.bubbleText,
        mood: 'happy',
      });
      novaBubbleTimerRef.current = 4.0;
    }
  }, [handleNovaTierUnlock]);

  // Send NOVA to Fetch a visible distant sample or minor find (Tier 80)
  const triggerNovaFetch = useCallback(() => {
    const candidate = novaFetchCandidateRef.current;
    const res = startNovaFetch(novaBrainRef.current, candidate);
    if (!res.started) return;
    sound.playNovaChirp();
    lastNovaHudRef.current = '';
    setNovaHud(buildNovaHudSnapshot(novaBrainRef.current, null));
    if (res.bubbleText) {
      setNovaBubble({ text: res.bubbleText, mood: 'happy' });
      novaBubbleTimerRef.current = 3.5;
      generalBubbleCooldownRef.current = 8.0;
    }
  }, []);

  // Collect Martian Field Science Sample
  const triggerSampleCollect = useCallback((sample: PlacedSample) => {
    if (collectedSamplesRef.current.includes(sample.id)) return;
    sound.playCollectSample();
    triggerCameraShake(2.5, 0.18);

    const nextSamples = Array.from(new Set([...collectedSamplesRef.current, sample.id]));
    setCollectedSampleIds(nextSamples);
    collectedSamplesRef.current = nextSamples;

    // Award Research Points: common 1, rare 2, exotic 3
    const earnedPoints = getSampleResearchPoints(sample.def.rarity);
    const nextPoints = researchPointsRef.current + earnedPoints;
    setResearchPoints(nextPoints);
    researchPointsRef.current = nextPoints;

    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'sample_collected',
      detail: `${sample.def.name} (+${earnedPoints} RP)`,
    });

    const sampleBiome = worldRef.current.getTileBiome(sample.tileX, sample.tileY);
    const isNightSample =
      solTimeRef.current > GAME_CONSTANTS.SOL.NIGHT_AFTER ||
      solTimeRef.current < GAME_CONSTANTS.SOL.NIGHT_BEFORE;
    processQuestEvent({ trigger: 'sample', biome: sampleBiome, isNight: isNightSample });
    bountyEventRef.current('sample');
    if (isNightSample) {
      processQuestEvent({ trigger: 'night_collect', isNight: true });
    }

    triggerAutoSave(true);

    setSampleToast({
      name: sample.def.name,
      fact: sample.def.scienceFact,
    });
    setTimeout(() => {
      setSampleToast(null);
    }, 4500);

    // Nova Reaction Bubble (C.2 - max 12 words) & ear-perk reaction trot
    triggerCollectionReaction(novaBrainRef.current, sample.worldX, sample.worldY);
    setNovaBubble({
      text: `${sample.def.name} secured! +${earnedPoints} RP recorded.`,
      mood: 'happy',
    });
    novaBubbleTimerRef.current = 4.0;
    generalBubbleCooldownRef.current = 15.0;
  }, [triggerAutoSave]);

  // Collect Minor Field Find (frequent per-chunk Mars discoveries)
  const triggerMinorFindCollect = useCallback((mf: MinorFindItem) => {
    if (collectedMinorFindIdsRef.current.has(mf.id)) return;
    sound.playCollectSample();

    collectedMinorFindIdsRef.current.add(mf.id);
    const nextArray = [...collectedMinorFindArrayRef.current, mf.id];
    collectedMinorFindArrayRef.current = nextArray;
    setCollectedMinorFindIds(nextArray);
    if (!collectedMinorFindCategoriesRef.current.includes(mf.category)) {
      const nextCats = [...collectedMinorFindCategoriesRef.current, mf.category];
      collectedMinorFindCategoriesRef.current = nextCats;
      setCollectedMinorFindCategories(nextCats);
    }
    setNearbyMinorFind(null);
    nearbyMinorFindRef.current = null;

    const perRp = GAME_CONSTANTS.MINOR_FINDS.PER_RP;
    const isNight =
      solTimeRef.current > GAME_CONSTANTS.SOL.NIGHT_AFTER ||
      solTimeRef.current < GAME_CONSTANTS.SOL.NIGHT_BEFORE;
    const ticks = isNight ? GAME_CONSTANTS.MINOR_FINDS.NIGHT_BONUS_TICKS : 1;
    let nextProgress = minorFindProgressRef.current + ticks;
    let awardedRp = false;
    if (nextProgress >= perRp) {
      const rpGain = Math.floor(nextProgress / perRp);
      nextProgress = nextProgress % perRp;
      const nextPoints = researchPointsRef.current + rpGain;
      researchPointsRef.current = nextPoints;
      setResearchPoints(nextPoints);
      awardedRp = true;
    }
    minorFindProgressRef.current = nextProgress;

    const def = MINOR_FIND_DEFS[mf.category];
    const fact = def.facts[mf.factIndex % def.facts.length];

    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'minor_find_collected',
      detail: `${def.shortLabel} (${nextArray.length} total${awardedRp ? ', +1 RP' : ''})`,
    });

    processQuestEvent({ trigger: 'minor_find', minorCategory: mf.category, isNight });
    bountyEventRef.current('minor_find');
    if (mf.category === 'backshell' || mf.category === 'instrument') {
      processQuestEvent({ trigger: 'edl_find', minorCategory: mf.category, isNight });
    }
    if (isNight) {
      processQuestEvent({ trigger: 'night_collect', isNight: true });
    }

    triggerAutoSave(awardedRp);

    if (minorFindToastTimeoutRef.current) {
      clearTimeout(minorFindToastTimeoutRef.current);
    }
    setMinorFindToast({
      name: def.name,
      fact,
      progress: awardedRp ? perRp : nextProgress,
      perRp,
      awardedRp,
      nightBonus: isNight,
    });
    minorFindToastTimeoutRef.current = setTimeout(() => {
      setMinorFindToast(null);
    }, 4500);

    if (awardedRp) {
      setNovaBubble({
        text: `${def.shortLabel} logged—field tally reached +1 RP!`,
        mood: 'happy',
      });
      novaBubbleTimerRef.current = 3.5;
      generalBubbleCooldownRef.current = 12.0;
    }
    triggerCollectionReaction(novaBrainRef.current, mf.worldX, mf.worldY);
  }, [triggerAutoSave]);

  /** Adds field-tally ticks (shared with minor finds); returns true if it paid out RP. */
  const addFieldTallyTicks = useCallback((ticks: number): boolean => {
    const perRp = GAME_CONSTANTS.MINOR_FINDS.PER_RP;
    let nextProgress = minorFindProgressRef.current + ticks;
    let awardedRp = false;
    if (nextProgress >= perRp) {
      const rpGain = Math.floor(nextProgress / perRp);
      nextProgress = nextProgress % perRp;
      const nextPoints = researchPointsRef.current + rpGain;
      researchPointsRef.current = nextPoints;
      setResearchPoints(nextPoints);
      awardedRp = true;
    }
    minorFindProgressRef.current = nextProgress;
    return awardedRp;
  }, []);

  const triggerO2CacheOpen = useCallback((cache: O2CacheItem) => {
    const fieldSites = fieldSitesRef.current;
    if (fieldSites.openedO2CacheIds.has(cache.id) || !fieldSites.revealedO2CacheIds.has(cache.id)) return;
    const cfg = GAME_CONSTANTS.FIELD_SITES;
    fieldSites.openedO2CacheIds.add(cache.id);
    fieldSites.nearbyO2Cache = null;
    setNearbyO2Cache(null);
    sound.playCollectSample();

    const relaxed = relaxedModeRef.current;
    if (!relaxed) {
      refillOxygen(oxygenRef.current, cfg.O2_CACHE_REFILL);
      lastOxygenHudKeyRef.current = '';
    }
    const awardedRp = addFieldTallyTicks(cfg.O2_CACHE_PROGRESS_TICKS);

    bountyEventRef.current('o2_cache');
    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'o2_cache_opened',
      detail: `(${fieldSites.openedO2CacheIds.size} total${awardedRp ? ', +1 RP' : ''})`,
    });

    if (!isReduceMotionEnabled()) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        particlesRef.current.push({
          x: cache.worldX,
          y: cache.worldY - 4,
          vx: Math.cos(a) * 30,
          vy: Math.sin(a) * 20 - 14,
          alpha: 1,
          size: 2,
          color: i % 2 === 0 ? '#86efac' : '#e2e8f0',
          life: 0,
          maxLife: 0.7,
        });
      }
    }

    setNovaBubble({
      text: relaxed
        ? `Supply canister logged for the field tally${awardedRp ? '. +1 RP!' : '.'}`
        : `Canister cracked: +${cfg.O2_CACHE_REFILL} suit O₂${awardedRp ? ' and +1 RP' : ''}!`,
      mood: 'happy',
    });
    novaBubbleTimerRef.current = 3.5;
    generalBubbleCooldownRef.current = 10.0;
    triggerAutoSave(awardedRp);
  }, [addFieldTallyTicks, triggerAutoSave]);

  const handleSurveyScanComplete = useCallback((site: SurveySiteItem) => {
    const fieldSites = fieldSitesRef.current;
    if (fieldSites.scannedSurveySiteIds.has(site.id)) return;
    const cfg = GAME_CONSTANTS.FIELD_SITES;
    fieldSites.scannedSurveySiteIds.add(site.id);
    sound.playSurveyorPing();

    const nextPoints = researchPointsRef.current + cfg.SURVEY_RP;
    researchPointsRef.current = nextPoints;
    setResearchPoints(nextPoints);

    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'survey_scanned',
      detail: `(${site.host === 'brine' ? 'brine pool' : 'rock outcrop'}, ${fieldSites.scannedSurveySiteIds.size} total, +${cfg.SURVEY_RP} RP)`,
    });

    if (minorFindToastTimeoutRef.current) {
      clearTimeout(minorFindToastTimeoutRef.current);
    }
    const perRp = GAME_CONSTANTS.MINOR_FINDS.PER_RP;
    setMinorFindToast({
      name: 'Drone Survey Beacon',
      fact: SURVEY_FACTS[site.factIndex % SURVEY_FACTS.length],
      progress: perRp,
      perRp,
      awardedRp: true,
      nightBonus: false,
    });
    minorFindToastTimeoutRef.current = setTimeout(() => {
      setMinorFindToast(null);
    }, 4500);
    triggerAutoSave(true);
  }, [triggerAutoSave]);

  const handleMeteorStep = useCallback((res: MeteorStepResult) => {
    const player = playerRef.current;
    const cfg = GAME_CONSTANTS.METEOR_SHOWER;
    if (res.warningStarted) {
      sound.playCosmicStatic();
      pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'meteor_shower', detail: 'shower overhead' });
      if (!novaDialogueRef.current) {
        setNovaBubble({
          text: 'Meteor shower overhead! A few will reach the ground near us in a moment. Watch for the flashes.',
          mood: 'curious',
        });
        novaBubbleTimerRef.current = 5.0;
        generalBubbleCooldownRef.current = 12.0;
      }
    }
    if (res.fallingStarted && meteorRef.current.impacts.length === 0 && !novaDialogueRef.current) {
      setNovaBubble({
        text: 'All of them burned up high in the atmosphere. Nothing reached the ground this time.',
        mood: 'idle',
      });
      novaBubbleTimerRef.current = 4.0;
    }
    if (res.landed.length > 0) {
      const reduceMotion = isReduceMotionEnabled();
      let nearest = res.landed[0];
      let nearestD = Infinity;
      for (const frag of res.landed) {
        const d = Math.hypot(frag.worldX - player.x, frag.worldY - player.y);
        if (d < nearestD) {
          nearestD = d;
          nearest = frag;
        }
        if (d <= cfg.FELT_RADIUS_PX) {
          triggerCameraShake(3.5, 0.3);
          sound.playRumble();
        }
        if (!reduceMotion) {
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            particlesRef.current.push({
              x: frag.worldX,
              y: frag.worldY - 4,
              vx: Math.cos(a) * 46,
              vy: Math.sin(a) * 30 - 18,
              alpha: 1,
              size: 2,
              color: i % 2 === 0 ? '#fb923c' : '#fde68a',
              life: 0,
              maxLife: 0.6,
              shape: 'spark',
            });
          }
        }
      }
      // One NOVA call-out per shower, on its first landing
      if (meteorAnnouncedShowerRef.current !== meteorRef.current.showerCount && !novaDialogueRef.current) {
        meteorAnnouncedShowerRef.current = meteorRef.current.showerCount;
        const dist = Math.round(nearestD / 16);
        const dir = directionLabel(player.x, player.y, nearest.worldX, nearest.worldY);
        setNovaBubble({
          text: `Impact ${dist}m ${dir}! Meteorite fragments are down. Grab them before blowing dust buries them (~${cfg.FRAGMENT_LIFETIME_S}s).`,
          mood: 'happy',
        });
        novaBubbleTimerRef.current = 5.0;
        generalBubbleCooldownRef.current = 12.0;
      }
    }
    if (res.buried.length > 0 && !novaDialogueRef.current) {
      setNovaBubble({
        text:
          res.buried.length === 1
            ? 'Blowing dust has buried a meteorite fragment.'
            : `Blowing dust has buried ${res.buried.length} meteorite fragments.`,
        mood: 'idle',
      });
      novaBubbleTimerRef.current = 3.0;
    }
  }, [triggerCameraShake]);

  /** Weather station repair: start, needle locks, completion and cancel. */
  const handleWeatherRepairEvent = useCallback(
    (kind: WeatherRepairEvent, station: WeatherStation) => {
      const cfg = GAME_CONSTANTS.WEATHER_STATION;
      if (kind === 'hit') {
        sound.playRepairRatchet();
        return;
      }
      if (kind === 'miss') {
        sound.playMistake();
        return;
      }
      if (kind === 'start') {
        sound.playClick();
        setNovaBubble({
          text: `This weather mast is down. Lock the needle inside the green band ${cfg.HITS_REQUIRED} times: press [E] or tap when it lines up.`,
          mood: 'curious',
        });
        novaBubbleTimerRef.current = 5.0;
        generalBubbleCooldownRef.current = 8.0;
        return;
      }
      if (kind === 'cancel') {
        setNovaBubble({ text: 'Repair paused. The mast will wait for us.', mood: 'curious' });
        novaBubbleTimerRef.current = 3.0;
        generalBubbleCooldownRef.current = 6.0;
        return;
      }
      // done
      const repaired = repairedWeatherStationIdsRef.current;
      if (repaired.has(station.id)) return;
      repaired.add(station.id);
      lastWeatherHudKeyRef.current = '';
      const nextPoints = researchPointsRef.current + cfg.REPAIR_RP;
      researchPointsRef.current = nextPoints;
      setResearchPoints(nextPoints);
      sound.playSuccess();
      const total = weatherStationsRef.current.length;
      const horizon = getForecastHorizonS(repaired.size);
      const forecastLine =
        horizon === Infinity
          ? 'The network now tracks every dust storm before it forms.'
          : `The network can now see dust storms ${horizon} s ahead.`;
      const fact = WEATHER_FACTS[station.factIndex % WEATHER_FACTS.length];
      setNovaBubble({
        text: `Weather station online (${repaired.size}/${total}, +${cfg.REPAIR_RP} RP)! ${forecastLine} ${fact}`,
        mood: 'happy',
      });
      novaBubbleTimerRef.current = 8.0;
      generalBubbleCooldownRef.current = 12.0;
      bountyEventRef.current('weather_repair');
      pushNovaEvent({
        atPlaySeconds: playTimeRef.current,
        type: 'weather_station_repaired',
        detail: `(${repaired.size} of ${total} online, +${cfg.REPAIR_RP} RP)`,
      });
      triggerAutoSave(true);
    },
    [triggerAutoSave],
  );

  /** The same ground rules the world loop uses for outposts and cairns. */
  const getFieldBuildContext = useCallback(
    (): FieldBuildContext => ({
      collision: collisionRef.current,
      world: worldRef.current,
      shipTileX: Math.floor(shipPosRef.current.x / 16),
      shipTileY: Math.floor(shipPosRef.current.y / 16),
      stations: weatherStationsRef.current,
      vistas: vistasRef.current,
      outposts: outpostsRef.current,
      cairns: cairnsRef.current,
      trialTracks: trialTracksRef.current,
      lavaTubes: lavaTubesRef.current,
    }),
    [],
  );

  /** [E] at a vista: take the photo (clear skies only) for RP and an imaging fact. */
  const handleVistaPhoto = useCallback(
    (vista: Vista) => {
      const cfg = GAME_CONSTANTS.VISTA;
      const taken = photographedVistaIdsRef.current;
      if (taken.has(vista.id)) return;
      if (!canTakeVistaPhoto(stormPhaseRef.current)) {
        sound.playMistake();
        setNovaBubble({ text: 'Too much dust in the air for a clear shot. Come back when the sky clears.', mood: 'curious' });
        novaBubbleTimerRef.current = 4.0;
        generalBubbleCooldownRef.current = 8.0;
        return;
      }
      taken.add(vista.id);
      lastVistaHudKeyRef.current = '';
      const bonus = getVistaPhotoBonus(solPlanRef.current, solTimeRef.current);
      const gained = cfg.PHOTO_RP + bonus.rp;
      const bonusNote = bonus.reasons.length
        ? `, ${bonus.reasons.map((r) => (r === 'blue_hour' ? 'blue sunset' : 'clear sky')).join(' + ')} bonus`
        : '';
      const nextPoints = researchPointsRef.current + gained;
      researchPointsRef.current = nextPoints;
      setResearchPoints(nextPoints);
      sound.playCameraShutter();
      if (!isReduceMotionEnabled()) setPhotoFlashKey((k) => k + 1);
      const total = vistasRef.current.length;
      const fact = VISTA_FACTS[vista.factIndex % VISTA_FACTS.length];
      setNovaBubble({
        text: `Photo of ${vista.name} saved (${taken.size}/${total}, +${gained} RP${bonusNote})! ${fact}`,
        mood: 'happy',
      });
      novaBubbleTimerRef.current = 8.0;
      generalBubbleCooldownRef.current = 12.0;
      pushNovaEvent({
        atPlaySeconds: playTimeRef.current,
        type: 'vista_photographed',
        detail: `(${vista.name}, ${taken.size} of ${total}, +${gained} RP${bonusNote})`,
      });
      bountyEventRef.current('vista_photo');
      triggerAutoSave(true);
    },
    [triggerAutoSave],
  );

  /** A new sol rolled its sky: tell the player about a twist (not on the first roll after a load). */
  const handleSolPlanChange = useCallback((plan: SolPlan, isNewSol: boolean) => {
    if (!isNewSol || plan.twist === 'normal') return;
    setNovaBubble({ text: SOL_TWIST_INFO[plan.twist].announce, mood: 'happy' });
    novaBubbleTimerRef.current = 7.0;
    generalBubbleCooldownRef.current = 12.0;
    pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'sol_twist', detail: `(sol ${plan.sol}: ${plan.twist})` });
  }, []);

  /** Phobos starts crossing the Sun, or the blue sunset begins. */
  const handleSkyMoment = useCallback((kind: 'transit_start' | 'blue_hour') => {
    if (novaDialogueRef.current) return;
    if (kind === 'transit_start') {
      sound.playNovaAlertChirp();
      setNovaBubble({
        text: `Look up! Phobos is crossing the Sun right now. Snap a photo of the transit (+${GAME_CONSTANTS.SKY.TRANSIT_PHOTO_RP} RP) before it passes!`,
        mood: 'curious',
      });
    } else {
      setNovaBubble({
        text: `Blue sunset! ${BLUE_SUNSET_FACT} Vista photos earn +${GAME_CONSTANTS.SKY.BLUE_HOUR_BONUS_RP} RP while it lasts.`,
        mood: 'happy',
      });
    }
    novaBubbleTimerRef.current = 7.0;
    generalBubbleCooldownRef.current = 12.0;
  }, []);

  /** [E] during a Phobos transit: one photo per transit. */
  const handlePhobosPhoto = useCallback(() => {
    const sol = solPlanRef.current.sol;
    if (phobosPhotoSolsRef.current.has(sol)) return;
    phobosPhotoSolsRef.current = new Set([...phobosPhotoSolsRef.current, sol]);
    lastSkyHudKeyRef.current = '';
    const rp = GAME_CONSTANTS.SKY.TRANSIT_PHOTO_RP;
    const nextPoints = researchPointsRef.current + rp;
    researchPointsRef.current = nextPoints;
    setResearchPoints(nextPoints);
    sound.playCameraShutter();
    if (!isReduceMotionEnabled()) setPhotoFlashKey((k) => k + 1);
    setNovaBubble({ text: `Transit photo saved (+${rp} RP)! ${PHOBOS_TRANSIT_FACT}`, mood: 'happy' });
    novaBubbleTimerRef.current = 8.0;
    generalBubbleCooldownRef.current = 12.0;
    pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'phobos_transit_photo', detail: `(sol ${sol}, +${rp} RP)` });
    triggerAutoSave(true);
  }, [triggerAutoSave]);

  /** The rover drove through a dust devil, which blew its solar panels clean. */
  const handleDustDevilSweep = useCallback((charged: number) => {
    sound.playSuccess();
    const fact = DUST_DEVIL_FACTS[dustDevilFactIndexRef.current++ % DUST_DEVIL_FACTS.length];
    setNovaBubble({
      text:
        charged > 0
          ? `Whoosh! That dust devil blew the rover's solar panels clean: +${charged}% battery. ${fact}`
          : `Whoosh! A dust devil swept the rover's panels (battery already full). ${fact}`,
      mood: 'happy',
    });
    novaBubbleTimerRef.current = 6.0;
    generalBubbleCooldownRef.current = 10.0;
    pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'dust_devil', detail: `(+${charged}% rover battery)` });
  }, []);

  /** Climb down into a lava tube. The surface player stays parked at the entrance. */
  const handleEnterLavaTube = useCallback(
    (tube: LavaTube) => {
      if (isLaunching || showEnding || roverRef.current.isDriving) return;
      tubeRuntimeRef.current = createTubeRuntime(tube);
      insideTubeRef.current = true;
      lastTubeHudKeyRef.current = '';
      heldKeysRef.current.clear();
      sound.playClick();
      const fact = LAVA_TUBE_FACTS[tubeFactIndexRef.current % LAVA_TUBE_FACTS.length];
      tubeFactIndexRef.current += 1;
      setNovaBubble({
        text: `I'll stay up top and talk you through on the radio. ${fact} Your oxygen keeps draining down there, so watch the gauge.`,
        mood: 'curious',
      });
      novaBubbleTimerRef.current = 7.0;
      generalBubbleCooldownRef.current = 10.0;
      pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'lava_tube_entered', detail: `(${tube.name})` });
    },
    [isLaunching, showEnding, heldKeysRef],
  );

  /** Inside a tube: climb out, chip an ice sample or collect the rare find. */
  const handleTubeInteract = useCallback(
    (target: TubeTarget) => {
      const rt = tubeRuntimeRef.current;
      const tube = rt ? lavaTubesRef.current.find((t) => t.id === rt.tubeId) : undefined;
      if (!rt || !tube) return;
      const cfg = GAME_CONSTANTS.LAVA_TUBE;
      if (target.kind === 'exit') {
        tubeRuntimeRef.current = null;
        insideTubeRef.current = false;
        lastTubeHudKeyRef.current = '';
        heldKeysRef.current.clear();
        const player = playerRef.current;
        player.x = tube.worldX;
        player.y = tube.worldY + 14;
        player.facing = 'down';
        cameraRef.current.x = player.x;
        cameraRef.current.y = player.y;
        sound.playClick();
        triggerAutoSave(true);
        return;
      }
      if (tubeLootedIdsRef.current.has(target.id)) return;
      tubeLootedIdsRef.current = new Set([...tubeLootedIdsRef.current, target.id]);
      const rp = target.kind === 'ice' ? cfg.ICE_RP : cfg.RARE_RP;
      const next = researchPointsRef.current + rp;
      researchPointsRef.current = next;
      setResearchPoints(next);
      if (target.kind === 'ice') {
        sound.playGeologicalHammer();
        setNovaBubble({
          text: `Ice sample bagged (+${rp} RP). Ice that survives in caves could one day be water for crews.`,
          mood: 'happy',
        });
        novaBubbleTimerRef.current = 4.0;
      } else {
        sound.playSuccess();
        const rare = LAVA_TUBE_RARE_FINDS[tube.rareIndex % LAVA_TUBE_RARE_FINDS.length];
        setNovaBubble({ text: `${rare.name}! (+${rp} RP) ${rare.fact}`, mood: 'celebrate' });
        novaBubbleTimerRef.current = 7.0;
      }
      generalBubbleCooldownRef.current = 8.0;
      pushNovaEvent({
        atPlaySeconds: playTimeRef.current,
        type: 'lava_tube_find',
        detail: `(${target.kind === 'ice' ? 'ice sample' : LAVA_TUBE_RARE_FINDS[tube.rareIndex % LAVA_TUBE_RARE_FINDS.length].name} in ${tube.name}, +${rp} RP)`,
      });
      triggerAutoSave(true);
    },
    [triggerAutoSave, heldKeysRef],
  );

  /** Time-trial start, gates, finish (best time, once-per-course RP) and cancels. */
  const handleTrialEvent = useCallback(
    (ev: NonNullable<TrialStepEvent>) => {
      const track = ev.track;
      if (ev.kind === 'start') {
        sound.playCountdownBeep(true);
        const best = trialBestTimesRef.current[track.id];
        setNovaBubble({
          text: `${track.name}: clock's running! Drive through the ${track.gates.length - 1} gates in order and back here. Par ${formatTrialTime(track.parS)}${best !== undefined ? `, your best ${formatTrialTime(best)}` : ''}.`,
          mood: 'happy',
        });
        novaBubbleTimerRef.current = 4.0;
        generalBubbleCooldownRef.current = 8.0;
        return;
      }
      if (ev.kind === 'gate') {
        sound.playCountdownBeep(ev.passed === ev.total);
        return;
      }
      if (ev.kind === 'cancel') {
        sound.playMistake();
        const why =
          ev.reason === 'battery'
            ? 'The battery ran flat'
            : ev.reason === 'timeout'
              ? 'We ran out of time'
              : ev.reason === 'dismount'
                ? 'We left the rover'
                : 'Something came up';
        if (ev.reason !== 'blocked') {
          setNovaBubble({ text: `${why}, so the ${track.name} run is off. Drive through its start gate to try again.`, mood: 'curious' });
          novaBubbleTimerRef.current = 4.0;
          generalBubbleCooldownRef.current = 8.0;
        }
        return;
      }
      // finish
      const prev = trialBestTimesRef.current[track.id];
      const reward = resolveTrialReward(prev, ev.timeS, track.parS);
      if (reward.newBest) trialBestTimesRef.current = { ...trialBestTimesRef.current, [track.id]: ev.timeS };
      if (reward.rp > 0) {
        const next = researchPointsRef.current + reward.rp;
        researchPointsRef.current = next;
        setResearchPoints(next);
      }
      sound.playSuccess();
      const parts = [`${track.name} in ${formatTrialTime(ev.timeS)}`];
      if (reward.newBest && prev !== undefined) parts.push(`a new best (was ${formatTrialTime(prev)})`);
      if (reward.beatPar) parts.push('under par');
      setNovaBubble({
        text: `Finished! ${parts.join(', ')}${reward.rp > 0 ? ` (+${reward.rp} RP)` : ''}. Par is ${formatTrialTime(track.parS)}.`,
        mood: 'celebrate',
      });
      novaBubbleTimerRef.current = 6.0;
      generalBubbleCooldownRef.current = 10.0;
      pushNovaEvent({
        atPlaySeconds: playTimeRef.current,
        type: 'trial_finished',
        detail: `(${track.name}, ${formatTrialTime(ev.timeS)}, par ${formatTrialTime(track.parS)}${reward.rp ? `, +${reward.rp} RP` : ''})`,
      });
      bountyEventRef.current('trial_finish');
      if (ev.timeS <= track.parS) bountyEventRef.current('trial_par');
      triggerAutoSave(true);
    },
    [triggerAutoSave],
  );

  /** What the world still has enough of for bounties (finite masts, vistas, samples). */
  const getBountySupply = useCallback(
    (): BountySupply => ({
      remainingSamples: Math.max(0, samplesListRef.current.length - collectedSamplesRef.current.length),
      remainingVistas: Math.max(0, vistasRef.current.length - photographedVistaIdsRef.current.size),
      remainingMasts: Math.max(0, weatherStationsRef.current.length - repairedWeatherStationIdsRef.current.size),
      roverUnlocked: roverRef.current.unlocked,
      trialTracks: trialTracksRef.current.length,
    }),
    [],
  );

  /** Rebuilds the board shown in the terminal and the active list in the quests panel. */
  const refreshBountyView = useCallback(() => {
    const state = bountyRef.current;
    refreshBountyBoard(state, 1 + Math.floor(playTimeRef.current / GAME_CONSTANTS.SOL.REAL_SECONDS));
    setBountyBoard({
      sol: state.boardSol,
      offers: getBountyOffers(state, String(config.seed), getBountySupply()),
      active: state.active
        .filter((a) => BOUNTY_DEFS_BY_ID[a.id])
        .map((a) => ({ def: BOUNTY_DEFS_BY_ID[a.id], progress: a.progress })),
    });
    bountyViewDirtyRef.current = false;
  }, [config.seed, getBountySupply]);

  const processBountyEvent = useCallback(
    (kind: BountyKind) => {
      const state = bountyRef.current;
      if (!state.active.some((a) => BOUNTY_DEFS_BY_ID[a.id]?.kind === kind)) return;
      const done = applyBountyEvent(state, kind);
      for (const def of done) {
        const next = researchPointsRef.current + def.rewardRp;
        researchPointsRef.current = next;
        setResearchPoints(next);
        pushNovaEvent({
          atPlaySeconds: playTimeRef.current,
          type: 'bounty_completed',
          detail: `(${def.title}, +${def.rewardRp} RP)`,
        });
      }
      if (done.length > 0) {
        sound.playSuccess();
        if (questToastTimeoutRef.current) clearTimeout(questToastTimeoutRef.current);
        const rp = done.reduce((sum, d) => sum + d.rewardRp, 0);
        setQuestToast({ title: `Bounty: ${done[0].title}`, rewardRp: rp });
        questToastTimeoutRef.current = setTimeout(() => setQuestToast(null), 4000);
        triggerAutoSave(true);
      }
      refreshBountyView();
    },
    [refreshBountyView, triggerAutoSave],
  );
  useEffect(() => {
    bountyEventRef.current = processBountyEvent;
  }, [processBountyEvent]);

  const handleAcceptBounty = useCallback(
    (id: string) => {
      const state = bountyRef.current;
      refreshBountyBoard(state, 1 + Math.floor(playTimeRef.current / GAME_CONSTANTS.SOL.REAL_SECONDS));
      const result = acceptBounty(state, id, getBountyOffers(state, String(config.seed), getBountySupply()));
      if (result === 'accepted') {
        sound.playClick();
        triggerAutoSave(true);
      } else {
        sound.playMistake();
      }
      refreshBountyView();
    },
    [config.seed, getBountySupply, refreshBountyView, triggerAutoSave],
  );

  const handleDropBounty = useCallback(
    (id: string) => {
      if (dropBounty(bountyRef.current, id)) {
        sound.playClick();
        triggerAutoSave(true);
      }
      refreshBountyView();
    },
    [refreshBountyView, triggerAutoSave],
  );

  // Refresh the board when the terminal opens (new sol, new supply); after a load (dirty) on the next clock tick
  useEffect(() => {
    if (isShipTerminalOpen || bountyViewDirtyRef.current) refreshBountyView();
  }, [isShipTerminalOpen, refreshBountyView, solTimeDisplay]);

  /** [C] / CAIRN: stack a waypoint cairn where the explorer stands, or knock down the one beside them. */
  const triggerCairnAction = useCallback(() => {
    const player = playerRef.current;
    const ship = shipPosRef.current;
    const action = resolveCairnAction({
      playerX: player.x,
      playerY: player.y,
      shipX: ship.x,
      shipY: ship.y,
      cairns: cairnsRef.current,
      busy:
        isLaunching ||
        showEnding ||
        droneRef.current.phase === 'flying' ||
        (roverRef.current.unlocked && roverRef.current.isDriving) ||
        oxygenRef.current.isRespawning,
      isTileOk: (tx, ty) => isCairnTileOk(getFieldBuildContext(), tx, ty),
    });
    lastCairnHudKeyRef.current = '';
    if (action.kind === 'refused') {
      sound.playMistake();
      setNovaBubble({ text: describeCairnRefusal(action.reason), mood: 'curious' });
      novaBubbleTimerRef.current = 4.0;
      generalBubbleCooldownRef.current = 8.0;
      return;
    }
    const max = GAME_CONSTANTS.CAIRN.MAX;
    if (action.kind === 'build') {
      cairnsRef.current = [...cairnsRef.current, makeCairn(action.tileX, action.tileY)];
      sound.playGeologicalHammer();
      const n = cairnsRef.current.length;
      setNovaBubble({
        text:
          n === 1
            ? `Cairn 1 of ${max} stacked. It shows on the map as a numbered marker, so we can always find our way back here.`
            : `Cairn ${n} of ${max} stacked and marked on the map.`,
        mood: 'happy',
      });
      pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'cairn_built', detail: `(${n} of ${max})` });
    } else {
      cairnsRef.current = cairnsRef.current.filter((c) => c.id !== action.cairn.id);
      sound.playClick();
      setNovaBubble({
        text: `Cairn knocked down (${cairnsRef.current.length} of ${max} standing). Press [C] somewhere new to build it again.`,
        mood: 'curious',
      });
    }
    novaBubbleTimerRef.current = 4.0;
    generalBubbleCooldownRef.current = 8.0;
    triggerAutoSave(true);
  }, [triggerAutoSave, isLaunching, showEnding, getFieldBuildContext]);
  useEffect(() => {
    triggerCairnActionRef.current = triggerCairnAction;
  }, [triggerCairnAction]);

  // Heads-up from the weather network shortly before a forecast storm (once per clear spell)
  useEffect(() => {
    if (stormForecastS === null) {
      forecastAnnouncedRef.current = false;
      return;
    }
    if (!forecastAnnouncedRef.current && stormForecastS <= 30 && stormForecastS > 0) {
      forecastAnnouncedRef.current = true;
      setNovaBubble({
        text: `Weather network: dust storm forming, about ${stormForecastS} s out. Time to head for shelter.`,
        mood: 'warning',
      });
      novaBubbleTimerRef.current = 5.0;
      generalBubbleCooldownRef.current = 8.0;
    }
  }, [stormForecastS]);

  /** [B] / OUTPOST: arm, then confirm, a deploy or pack-up where the explorer stands. */
  const triggerOutpostAction = useCallback(() => {
    const player = playerRef.current;
    const ship = shipPosRef.current;
    const action = resolveOutpostAction({
      playerX: player.x,
      playerY: player.y,
      shipX: ship.x,
      shipY: ship.y,
      outposts: outpostsRef.current,
      researchPoints: researchPointsRef.current,
      busy:
        isLaunching ||
        showEnding ||
        droneRef.current.phase === 'flying' ||
        (roverRef.current.unlocked && roverRef.current.isDriving) ||
        oxygenRef.current.isRespawning,
      isTileOk: (tx, ty) => isOutpostTileOk(getFieldBuildContext(), tx, ty),
    });
    lastOutpostHudKeyRef.current = '';

    if (action.kind === 'refused') {
      outpostConfirmRef.current = null;
      sound.playMistake();
      setNovaBubble({
        text: describeOutpostRefusal(action.reason, action.cost, researchPointsRef.current),
        mood: 'curious',
      });
      novaBubbleTimerRef.current = 4.0;
      generalBubbleCooldownRef.current = 8.0;
      return;
    }

    const confirm = confirmOutpostAction(outpostConfirmRef.current, action, playTimeRef.current);
    outpostConfirmRef.current = confirm.pending;
    if (!confirm.execute) {
      sound.playHover();
      setNovaBubble({
        text:
          action.kind === 'deploy'
            ? `Set up a field outpost here for ${action.cost} RP (packing it up later returns about half)? Press [B] or OUTPOST again to confirm.`
            : `Pack up this outpost and get ${action.refund} RP back? Press [B] or PACK UP again to confirm.`,
        mood: 'curious',
      });
      novaBubbleTimerRef.current = GAME_CONSTANTS.OUTPOST.CONFIRM_WINDOW_S;
      generalBubbleCooldownRef.current = 8.0;
      return;
    }

    if (action.kind === 'deploy') {
      const nextPoints = researchPointsRef.current - action.cost;
      researchPointsRef.current = nextPoints;
      setResearchPoints(nextPoints);
      outpostsRef.current = [...outpostsRef.current, makeOutpost(action.tileX, action.tileY)];
      sound.playRepairRatchet();
      pushNovaEvent({
        atPlaySeconds: playTimeRef.current,
        type: 'outpost_deployed',
        detail: `(${outpostsRef.current.length} of ${GAME_CONSTANTS.OUTPOST.MAX}, -${action.cost} RP)`,
      });
      setNovaBubble({
        text: relaxedModeRef.current
          ? 'Outpost is up! Stand beside it to wait out dust storms and bank your finds.'
          : 'Outpost is up! Stand beside it to refill O₂, wait out dust storms and bank your finds.',
        mood: 'happy',
      });
    } else {
      const nextPoints = researchPointsRef.current + action.refund;
      researchPointsRef.current = nextPoints;
      setResearchPoints(nextPoints);
      outpostsRef.current = outpostsRef.current.filter((o) => o.id !== action.outpost.id);
      sound.playClick();
      pushNovaEvent({
        atPlaySeconds: playTimeRef.current,
        type: 'outpost_packed',
        detail: `(+${action.refund} RP back)`,
      });
      setNovaBubble({
        text: `Outpost packed away and ${action.refund} RP recovered; set it up somewhere new with [B].`,
        mood: 'happy',
      });
    }
    novaBubbleTimerRef.current = 4.0;
    generalBubbleCooldownRef.current = 10.0;
    triggerAutoSave(true);
  }, [triggerAutoSave, isLaunching, showEnding, getFieldBuildContext]);
  useEffect(() => {
    triggerOutpostActionRef.current = triggerOutpostAction;
  }, [triggerOutpostAction]);

  const handleSurveyFootHint = useCallback((site: SurveySiteItem) => {
    const where = site.host === 'brine' ? 'out on that brine pool' : 'up on that rock';
    const droneUnlocked = getUpgradeLevel(upgradesRef.current, 'drone') >= 1;
    setNovaBubble({
      text: droneUnlocked
        ? `Survey beacon ${where}. No way up on foot! Launch the scout drone [X] and hover over it.`
        : `Survey beacon ${where}. We can't reach it, but a scout drone could (Ship Terminal upgrade).`,
      mood: 'curious',
    });
    novaBubbleTimerRef.current = 4.5;
    generalBubbleCooldownRef.current = 10.0;
  }, []);

  // Discover Story Spot micro-scene on approach
  const triggerStorySpotDiscover = useCallback((spot: PlacedStorySpot) => {
    if (discoveredStorySpotIdsRef.current.includes(spot.id)) return;

    const nextSpotIds = [...discoveredStorySpotIdsRef.current, spot.id];
    discoveredStorySpotIdsRef.current = nextSpotIds;
    setDiscoveredStorySpotIds(nextSpotIds);

    const isNewKind = !discoveredStorySpotKindsRef.current.includes(spot.kind);
    if (isNewKind) {
      const nextKinds = [...discoveredStorySpotKindsRef.current, spot.kind];
      discoveredStorySpotKindsRef.current = nextKinds;
      setDiscoveredStorySpotKinds(nextKinds);

      const nextRP = researchPointsRef.current + 1;
      researchPointsRef.current = nextRP;
      setResearchPoints(nextRP);
    }

    sound.playLandmarkDiscovery();

    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'story_spot_found',
      detail: `${spot.def.name}${isNewKind ? ' (+1 RP)' : ''}`,
    });

    const isNightSpot =
      solTimeRef.current > GAME_CONSTANTS.SOL.NIGHT_AFTER ||
      solTimeRef.current < GAME_CONSTANTS.SOL.NIGHT_BEFORE;
    processQuestEvent({ trigger: 'story_spot', isNight: isNightSpot });

    if (storySpotToastTimeoutRef.current) {
      clearTimeout(storySpotToastTimeoutRef.current);
    }
    setStorySpotToast({
      name: spot.def.name,
      category: spot.def.category,
      fact: spot.def.scienceFact,
      isNewKind,
    });
    storySpotToastTimeoutRef.current = setTimeout(() => {
      setStorySpotToast(null);
    }, 5000);

    setNovaBubble({
      text: spot.def.novaReaction,
      mood: 'curious',
    });
    novaBubbleTimerRef.current = 4.5;
    generalBubbleCooldownRef.current = 14.0;

    triggerAutoSave(isNewKind);
  }, [triggerAutoSave]);

  // Spawn an Orbital Supply Drop 25-50 tiles away (skippable, never fires during modals/cinematics)
  const triggerSpawnSupplyDrop = useCallback(() => {
    if (activeSupplyDropRef.current) return;
    const player = playerRef.current;
    const pTileX = Math.floor(player.x / 16);
    const pTileY = Math.floor(player.y / 16);
    const shipTx = shipPosRef.current.tileX;
    const shipTy = shipPosRef.current.tileY;

    const dropIdx = supplyDropCounterRef.current++;
    const rng = new SeededRNG(`${config.seed}_supply_drop_${dropIdx}`);
    const minDist = GAME_CONSTANTS.SUPPLY_DROP.MIN_DIST_TILES;
    const maxDist = GAME_CONSTANTS.SUPPLY_DROP.MAX_DIST_TILES;

    let chosenTile: { x: number; y: number } | null = null;
    for (let attempt = 0; attempt < 64; attempt++) {
      const angle = rng.next() * Math.PI * 2;
      const dist = minDist + rng.next() * (maxDist - minDist);
      const tx = Math.round(pTileX + Math.cos(angle) * dist);
      const ty = Math.round(pTileY + Math.sin(angle) * dist);
      if (Math.hypot(tx - shipTx, ty - shipTy) > PLAY_RADIUS_TILES) continue;
      if (worldRef.current.getTileBiome(tx, ty) === 'water') continue;
      if (!collisionRef.current.isTileWalkable(tx, ty)) continue;
      chosenTile = { x: tx, y: ty };
      break;
    }

    if (!chosenTile) {
      nextSupplyDropTimerRef.current = 30;
      return;
    }

    const worldX = chosenTile.x * 16 + 8;
    const worldY = chosenTile.y * 16 + 14;
    const dx = chosenTile.x - pTileX;
    const dy = chosenTile.y - pTileY;
    const distTiles = Math.round(Math.hypot(dx, dy));
    const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
    const directionLabel = dirs[Math.round(deg / 45) % 8];

    const drop: ActiveSupplyDrop = {
      id: `drop_${dropIdx}`,
      tileX: chosenTile.x,
      tileY: chosenTile.y,
      worldX,
      worldY,
      directionLabel,
      distTiles,
      timeLeftS: GAME_CONSTANTS.SUPPLY_DROP.DURATION_S,
      totalS: GAME_CONSTANTS.SUPPLY_DROP.DURATION_S,
      descendProgress: 0,
    };
    activeSupplyDropRef.current = drop;
    lastSupplyHudSecRef.current = Math.ceil(drop.timeLeftS);
    setSupplyDropHud({
      directionLabel,
      distTiles,
      timeLeftS: Math.ceil(drop.timeLeftS),
    });

    sound.playSonarPing();
    setNovaBubble({
      text: `Orbital supply drop ${distTiles}m ${directionLabel}! ${GAME_CONSTANTS.SUPPLY_DROP.DURATION_S}s window.`,
      mood: 'curious',
    });
    novaBubbleTimerRef.current = 5.0;
    generalBubbleCooldownRef.current = 12.0;
  }, [config.seed]);
  triggerSpawnSupplyDropRef.current = triggerSpawnSupplyDrop;

  const triggerExpireSupplyDrop = useCallback(() => {
    if (!activeSupplyDropRef.current) return;
    activeSupplyDropRef.current = null;
    setSupplyDropHud(null);
    setIsNearSupplyDrop(false);
    isNearSupplyDropRef.current = false;
    nextSupplyDropTimerRef.current = GAME_CONSTANTS.SUPPLY_DROP.INTERVAL_S;
    setNovaBubble({
      text: 'Supply capsule beacon timed out—no penalty, orbiter logged it.',
      mood: 'idle',
    });
    novaBubbleTimerRef.current = 3.5;
  }, []);

  const triggerSupplyDropCollect = useCallback(() => {
    const drop = activeSupplyDropRef.current;
    if (!drop) return;

    activeSupplyDropRef.current = null;
    setSupplyDropHud(null);
    setIsNearSupplyDrop(false);
    isNearSupplyDropRef.current = false;
    nextSupplyDropTimerRef.current = GAME_CONSTANTS.SUPPLY_DROP.INTERVAL_S;

    sound.playSuccess();
    triggerCameraShake(3.0, 0.22);

    const rpGain = GAME_CONSTANTS.SUPPLY_DROP.RP_REWARD;
    const nextPoints = researchPointsRef.current + rpGain;
    researchPointsRef.current = nextPoints;
    setResearchPoints(nextPoints);

    supplyDropsClaimedRef.current += 1;
    supplyBoostTimerRef.current = GAME_CONSTANTS.SUPPLY_DROP.BOOST_DURATION_S;
    lastSupplyBoostSecRef.current = GAME_CONSTANTS.SUPPLY_DROP.BOOST_DURATION_S;
    setSupplyBoostHudSec(GAME_CONSTANTS.SUPPLY_DROP.BOOST_DURATION_S);
    sprintEnergyRef.current = GAME_CONSTANTS.SPRINT.MAX;
    setSprintEnergy(GAME_CONSTANTS.SPRINT.MAX);
    sonarCooldownRef.current = 0;
    setSonarCooldown(0);
    refillOxygen(oxygenRef.current, GAME_CONSTANTS.OXYGEN.SUPPLY_DROP_REFILL);
    lastOxygenHudKeyRef.current = '';

    if (!isReduceMotionEnabled()) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        particlesRef.current.push({
          x: drop.worldX,
          y: drop.worldY - 8,
          vx: Math.cos(a) * 38,
          vy: Math.sin(a) * 28 - 10,
          alpha: 1,
          size: 3,
          color: i % 2 === 0 ? '#34d399' : '#38bdf8',
          life: 0,
          maxLife: 0.5,
          shape: 'spark',
        });
      }
    }

    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'supply_drop_reached',
      detail: `+${rpGain} RP & ${GAME_CONSTANTS.SUPPLY_DROP.BOOST_DURATION_S}s Overcharge`,
    });
    processQuestEvent({ trigger: 'supply_drop' });

    setPartToast({
      partName: `Supply Drop (+${rpGain} RP & Overcharge!)`,
      iconKey: 'supply_capsule',
      headerLabel: 'ORBITAL SUPPLY DROP SECURED',
    });
    setTimeout(() => setPartToast(null), 3000);

    setNovaBubble({
      text: relaxedModeRef.current
        ? `Supply drop secured! +${rpGain} RP and ${GAME_CONSTANTS.SUPPLY_DROP.BOOST_DURATION_S}s Thruster/Sonar Overcharge!`
        : `Supply drop secured! +${rpGain} RP, +${GAME_CONSTANTS.OXYGEN.SUPPLY_DROP_REFILL} O₂ & ${GAME_CONSTANTS.SUPPLY_DROP.BOOST_DURATION_S}s Overcharge!`,
      mood: 'celebrate',
    });
    novaBubbleTimerRef.current = 4.5;
    generalBubbleCooldownRef.current = 12.0;

    triggerAutoSave(true);
  }, [triggerAutoSave, triggerCameraShake]);

  // Dust Storm lifecycle callbacks
  const handleStartStormWarning = useCallback(() => {
    stormPhaseRef.current = 'warning';
    stormTimerRef.current = GAME_CONSTANTS.DUST_STORM.WARNING_DURATION_S;
    lastStormHudSecRef.current = GAME_CONSTANTS.DUST_STORM.WARNING_DURATION_S;
    setStormHud({
      phase: 'warning',
      timeLeftS: GAME_CONSTANTS.DUST_STORM.WARNING_DURATION_S,
      isSheltered: isShelteredRef.current,
    });
    sound.playHover();

    const stormMessages = [
      "Dust storm front inbound (12s)! In 2018 a global dust storm ended Opportunity's 14-year mission. Shelter by ship or wrecks!",
      'Martian dust squall approaching (12s)! Fine iron-oxide dust dims skies and radar—shelter beside the ship or a wreck.',
      'Dust storm warning (12s)! Curiosity & Perseverance survived the 2018 global storm on nuclear power while solar rovers went dark.',
    ];
    const msg = stormMessages[stormCountRef.current % stormMessages.length];
    stormCountRef.current += 1;
    setNovaBubble({ text: msg, mood: 'warning' });
    novaBubbleTimerRef.current = 6.0;
    generalBubbleCooldownRef.current = 12.0;
  }, []);

  const handleStartStormActive = useCallback(() => {
    stormPhaseRef.current = 'active';
    stormTimerRef.current = GAME_CONSTANTS.DUST_STORM.ACTIVE_DURATION_S;
    stormQuestTriggeredRef.current = false;
    roverRef.current = createInitialRoverState();
    lastRoverHudRef.current = '';
    setRoverHud(buildRoverHudState(roverRef.current, 0, 0, false));
    novaBrainRef.current = createInitialNovaBrainState(0);
    lastNovaHudRef.current = '';
    setNovaHud(buildNovaHudSnapshot(novaBrainRef.current, null));
    lastStormHudSecRef.current = GAME_CONSTANTS.DUST_STORM.ACTIVE_DURATION_S;
    setStormHud({
      phase: 'active',
      timeLeftS: GAME_CONSTANTS.DUST_STORM.ACTIVE_DURATION_S,
      isSheltered: isShelteredRef.current,
    });
    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'storm_started',
      detail: 'Martian dust storm sweeping sector',
    });
    setNovaBubble({
      text: isShelteredRef.current
        ? 'Dust storm hitting! Good call sheltering here—no slowdown.'
        : 'Dust storm active! Visibility & minimap degraded—shelter by ship or any wreck!',
      mood: 'warning',
    });
    novaBubbleTimerRef.current = 4.5;
    generalBubbleCooldownRef.current = 10.0;
  }, []);

  const handleClearStorm = useCallback(() => {
    stormPhaseRef.current = 'clear';
    stormTimerRef.current = GAME_CONSTANTS.DUST_STORM.INTERVAL_S;
    lastStormHudSecRef.current = 0;
    stormQuestTriggeredRef.current = false;
    roverRef.current = createInitialRoverState();
    lastRoverHudRef.current = '';
    setRoverHud(buildRoverHudState(roverRef.current, 0, 0, false));
    novaBrainRef.current = createInitialNovaBrainState(0);
    lastNovaHudRef.current = '';
    setNovaHud(buildNovaHudSnapshot(novaBrainRef.current, null));
    setStormHud({ phase: 'clear', timeLeftS: 0, isSheltered: isShelteredRef.current });
    setNovaBubble({
      text: 'Dust front clearing—visibility and radar telemetry nominal.',
      mood: 'idle',
    });
    novaBubbleTimerRef.current = 3.5;
  }, []);

  triggerDustStormDebugRef.current = (phase = 'active') => {
    if (phase === 'warning') {
      handleStartStormWarning();
    } else if (phase === 'active') {
      stormIntensityRef.current = 0.85;
      handleStartStormActive();
    } else {
      stormIntensityRef.current = 0;
      handleClearStorm();
    }
  };

  // Deploy Depth Sounder Probe into Valles Marineris Abyss (+3 RP)
  const triggerCanyonProbe = useCallback(() => {
    if (soundedLandmarksRef.current.includes('canyon_rim')) return;
    const canyon = landmarksListRef.current.find((lm) => lm.id === 'canyon_rim');
    if (!canyon) return;

    const nextSounded = [...soundedLandmarksRef.current, 'canyon_rim'];
    soundedLandmarksRef.current = nextSounded;
    setSoundedLandmarkIds(nextSounded);
    canyon.isSounded = true;

    sound.playCanyonEcho();
    triggerCameraShake(4.5, 0.45);

    const nextPoints = researchPointsRef.current + GAME_CONSTANTS.RP.DEPTH_SOUNDER;
    setResearchPoints(nextPoints);
    researchPointsRef.current = nextPoints;

    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'depth_sounder',
      detail: `Valles Marineris Depth Sounder (+${GAME_CONSTANTS.RP.DEPTH_SOUNDER} RP)`,
    });

    triggerAutoSave(true);

    setLandmarkToast({
      name: 'Valles Marineris Depth Sounder',
      fact: 'Descent probe verified 7,420 m depth. Ancient crustal basalt strata & echo profile recorded! (+3 RP)',
    });
    setTimeout(() => {
      setLandmarkToast(null);
    }, 5500);

    setNovaBubble({
      text: 'Acoustic telemetry return confirmed! Canyon floor is 7.4 km down. Deep core data secured!',
      mood: 'celebrate',
    });
    novaBubbleTimerRef.current = 5.0;
    generalBubbleCooldownRef.current = 15.0;
  }, [triggerAutoSave, triggerCameraShake]);

  // Buy Subsystem / Suit / Drone / Lab Upgrade at Crashed Spaceship
  const handleBuyUpgrade = useCallback((key: UpgradeKey) => {
    const currentUpgrades = upgradesRef.current;
    if (!canPurchaseUpgrade(key, currentUpgrades, researchPointsRef.current)) return;

    const currentLvl = getUpgradeLevel(currentUpgrades, key);
    const cost = getNextUpgradeCost(key, currentLvl);
    if (cost === null) return;

    sound.playSuccess();
    const nextPoints = researchPointsRef.current - cost;
    const nextLvl = currentLvl + 1;
    const nextUpgrades: PlayerUpgrades = normalizePlayerUpgrades({
      ...currentUpgrades,
      [key]: nextLvl,
    });

    setResearchPoints(nextPoints);
    researchPointsRef.current = nextPoints;
    setUpgrades(nextUpgrades);
    upgradesRef.current = nextUpgrades;
    if (key === 'o2Tank') {
      syncOxygenCapacity(oxygenRef.current, nextLvl, true);
      lastOxygenHudKeyRef.current = '';
    }

    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'upgrade_bought',
      detail: `${UPGRADE_SPECS_BY_KEY[key].shortLabel} Lv.${nextLvl}`,
    });

    triggerAutoSave(true);
  }, [triggerAutoSave]);

  const handleAnalyseSample = useCallback((sampleId: string) => {
    if (
      !canAnalyseSample(
        sampleId,
        upgradesRef.current,
        researchPointsRef.current,
        collectedSamplesRef.current,
        analysedSampleIdsRef.current,
      )
    ) {
      return;
    }
    const entry = SAMPLE_ANALYSES[sampleId];
    if (!entry) return;
    sound.playSuccess();
    const nextRp = researchPointsRef.current - entry.costRp;
    researchPointsRef.current = nextRp;
    setResearchPoints(nextRp);
    const nextAnalysed = [...analysedSampleIdsRef.current, sampleId];
    analysedSampleIdsRef.current = nextAnalysed;
    setAnalysedSampleIds(nextAnalysed);
    const sampleName = SCIENCE_SAMPLES[sampleId]?.name || sampleId;
    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'rock_analysed',
      detail: sampleName,
    });
    setNovaBubble({
      text: `Lab assay complete on ${sampleName}! Deeper Mars spectroscopy notes added to your Codex.`,
      mood: 'curious',
    });
    novaBubbleTimerRef.current = 4.5;
    generalBubbleCooldownRef.current = 10.0;
    triggerAutoSave(true);
  }, [triggerAutoSave]);

  const handleAnalyseMinorCategory = useCallback((category: MinorFindCategory) => {
    if (
      !canAnalyseMinorCategory(
        category,
        upgradesRef.current,
        researchPointsRef.current,
        collectedMinorFindCategoriesRef.current,
        collectedMinorFindArrayRef.current.length,
        analysedMinorFindCategoriesRef.current,
      )
    ) {
      return;
    }
    const entry = MINOR_CATEGORY_ANALYSES[category];
    if (!entry) return;
    sound.playSuccess();
    const nextRp = researchPointsRef.current - entry.costRp;
    researchPointsRef.current = nextRp;
    setResearchPoints(nextRp);
    const nextAnalysed = [...analysedMinorFindCategoriesRef.current, category];
    analysedMinorFindCategoriesRef.current = nextAnalysed;
    setAnalysedMinorFindCategories(nextAnalysed);
    const minorLabel = MINOR_FIND_DEFS[category]?.shortLabel || category;
    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'rock_analysed',
      detail: minorLabel,
    });
    setNovaBubble({
      text: `Spectroscopy logged for ${minorLabel}! Check the Codex entry for the deeper mineral breakdown.`,
      mood: 'curious',
    });
    novaBubbleTimerRef.current = 4.5;
    generalBubbleCooldownRef.current = 10.0;
    triggerAutoSave(true);
  }, [triggerAutoSave]);

  // Debug Shortcut: Grant 1 Part to test incremental unlocks & story log toasts
  const handleGrantOnePart = useCallback(() => {
    sound.playSuccess();
    for (const log of ORDERED_LOGS) {
      if (!recoveredLogIdsRef.current.includes(log.id) || !collectedPartIdsRef.current.includes(log.partId)) {
        const nextParts = Array.from(new Set([...collectedPartIdsRef.current, log.partId]));
        const nextCompleted = Array.from(new Set([...completedRef.current, log.wreckId]));
        const nextLogs = Array.from(new Set([...recoveredLogIdsRef.current, log.id]));

        setCollectedPartIds(nextParts);
        collectedPartIdsRef.current = nextParts;
        setCompletedEquipmentIds(nextCompleted);
        completedRef.current = nextCompleted;
        setRecoveredLogIds(nextLogs);
        recoveredLogIdsRef.current = nextLogs;
        if (log.wreckId === 'eq_lrv_buggy') {
          ensureRoverUnlocked(false);
        }

        sound.playNovaChirp();
        setLogToast({
          number: nextLogs.length,
          reaction: log.reaction,
          probeName: log.probeName,
          text: log.text,
        });
        setTimeout(() => {
          setLogToast(null);
        }, 4000);

        triggerAutoSave(true);
        return;
      }
    }
  }, [triggerAutoSave]);

  // Debug Shortcut: Instantly Grant All 8 Parts to test Ship Repair & Launch
  const handleGrantAllParts = useCallback(() => {
    sound.playSuccess();
    const allPartIds = Object.keys(SHIP_PARTS);
    const allEquipIds = equipmentListRef.current.map((e) => e.def.id);
    const allLogIds = ORDERED_LOGS.map((l) => l.id);

    setCollectedPartIds(allPartIds);
    collectedPartIdsRef.current = allPartIds;
    setCompletedEquipmentIds(allEquipIds);
    completedRef.current = allEquipIds;
    setRecoveredLogIds(allLogIds);
    recoveredLogIdsRef.current = allLogIds;
    ensureRoverUnlocked(false);
    setResearchPoints(10);
    researchPointsRef.current = 10;

    sound.playNovaChirp();
    const lastLog = ORDERED_LOGS[ORDERED_LOGS.length - 1];
    setLogToast({
      number: allLogIds.length,
      reaction: lastLog.reaction,
      probeName: lastLog.probeName,
      text: lastLog.text,
    });
    setTimeout(() => {
      setLogToast(null);
    }, 4000);

    triggerAutoSave(true);
    setNovaDialogue({
      text: 'DEBUG: All 8 parts unlocked! Return to our ship to commence the repair sequence.',
      mood: 'celebrate',
      actionLabel: 'Return to Ship',
      onAction: () => setNovaDialogue(null),
    });
  }, [triggerAutoSave]);

  useWorldInput({
    heldKeysRef,
    clearAllInputs,
    isPausedRef,
    isNovaChatOpenRef,
    isMapOpenRef,
    isShipTerminalOpenRef,
    showCodexRef,
    showCreditsRef,
    showDebugRef,
    novaDialogueRef,
    hasSeenMapHintRef,
    teleportNearestRef,
    setIsNovaChatOpen,
    setShowDebug,
    setShowTileDebug,
    setIsMapOpen,
    setNovaDialogue,
    setIsShipTerminalOpen,
    setShowCodex,
    setShowCredits,
    triggerPetNova,
    triggerNovaFetch,
    triggerSonarScan,
    triggerDroneToggle,
    triggerOutpostAction,
    triggerCairnAction,
    triggerRoverToggle,
    insideTubeRef,
  });
  // Launch interaction sequence with equipment
  const triggerEquipmentInteract = useCallback((eq: PlacedEquipment) => {
    if (completedRef.current.includes(eq.def.id)) return;

    sound.playClick();
    clearAllInputs();

    // Show brief 1-line Nova dialogue hint, then launch mini-game
    setNovaDialogue({
      text: eq.def.oneLineHint,
      actionLabel: 'Deploy Engineering Simulator →',
      onAction: () => {
        setNovaDialogue(null);
        setActiveMiniGame({
          equipId: eq.def.id,
          type: eq.def.miniGameType,
          def: eq.def,
        });
      },
    });
  }, []);

  // Launch interaction sequence with crashed spaceship terminal
  const triggerShipInteract = useCallback(() => {
    sound.playClick();
    clearAllInputs();
    setIsShipTerminalOpen(true);
  }, []);

  // Close crashed spaceship terminal & dismiss modal
  const closeShipTerminal = useCallback(() => {
    sound.playClick();
    clearAllInputs();
    setIsShipTerminalOpen(false);
  }, []);

  // Mini-Game Success Callback
  const handleMiniGameSuccess = useCallback(() => {
    if (!activeMiniGame) return;
    const { equipId, def } = activeMiniGame;

    sound.playSuccess();
    const part = SHIP_PARTS[def.rewardPartId];

    // Mark equipment completed and award part
    const prevTier = getSignalTier(completedRef.current.length);
    const nextCompleted = Array.from(new Set([...completedRef.current, equipId]));
    const nextParts = Array.from(new Set([...collectedPartIdsRef.current, def.rewardPartId]));
    const nextTier = getSignalTier(nextCompleted.length);

    setCompletedEquipmentIds(nextCompleted);
    completedRef.current = nextCompleted;
    setCollectedPartIds(nextParts);
    collectedPartIdsRef.current = nextParts;
    if (equipId === 'eq_lrv_buggy') {
      ensureRoverUnlocked(true);
    }

    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'part_salvaged',
      detail: `${part?.name || def.rewardPartId} (${nextParts.length}/${GAME_CONSTANTS.PARTS_REQUIRED}) from ${def.name}`,
    });

    // Check if a story memory log unlocks with this part/wreck
    const log = getLogForPart(def.rewardPartId) || getLogForWreck(equipId);
    let logUnlocked = false;
    if (log && !recoveredLogIdsRef.current.includes(log.id)) {
      const nextLogs = Array.from(new Set([...recoveredLogIdsRef.current, log.id]));
      setRecoveredLogIds(nextLogs);
      recoveredLogIdsRef.current = nextLogs;
      logUnlocked = true;

      sound.playNovaChirp();
      setLogToast({
        number: nextLogs.length,
        reaction: log.reaction,
        probeName: log.probeName,
        text: log.text,
      });
      setTimeout(() => {
        setLogToast(null);
      }, 4000);
    }

    if (nextTier > prevTier && !mysterySiteDiscoveredRef.current) {
      pushNovaEvent({
        atPlaySeconds: playTimeRef.current,
        type: 'signal_level_changed',
        detail: `Receiver tier ${nextTier}/4`,
      });
      const tierLine = nextTier !== 0 ? SIGNAL_TIER_NOVA_LINES[nextTier] : undefined;
      if (tierLine && nextParts.length < GAME_CONSTANTS.PARTS_REQUIRED) {
        setNovaBubble({ text: tierLine, mood: nextTier === 4 ? 'celebrate' : 'curious' });
        novaBubbleTimerRef.current = 5.0;
        generalBubbleCooldownRef.current = 12.0;
      }
    }

    // Trigger immediate autosave on part collected
    triggerAutoSave(true);

    // Show Part Pickup Toast only if no story log toast is shown
    if (part && !logUnlocked) {
      setPartToast({
        partName: part.name,
        iconKey: part.iconKey,
      });
      setTimeout(() => {
        setPartToast(null);
      }, 2000);
    }

    setActiveMiniGame(null);

    if (nextParts.length < GAME_CONSTANTS.PARTS_REQUIRED && generalBubbleCooldownRef.current <= 0 && nextTier === prevTier) {
      const remaining = GAME_CONSTANTS.PARTS_REQUIRED - nextParts.length;
      setNovaBubble({
        text: `${part?.name || 'Component'} salvaged (${nextParts.length}/${GAME_CONSTANTS.PARTS_REQUIRED})! ${remaining} left.`,
        mood: 'happy',
      });
      novaBubbleTimerRef.current = 4.0;
      generalBubbleCooldownRef.current = 15.0;
    }

    // If all 8 parts now collected, trigger Nova celebratory dialogue
    if (nextParts.length >= GAME_CONSTANTS.PARTS_REQUIRED && !hasSeenAllPartsHintRef.current) {
      hasSeenAllPartsHintRef.current = true;
      setTimeout(() => {
        setNovaDialogue({
          text: "All parts found! Let's return to our ship and fix the ascent module.",
          mood: 'celebrate',
          actionLabel: 'Return to Ship',
          onAction: () => setNovaDialogue(null),
        });
      }, 1000);
    }
  }, [activeMiniGame, triggerAutoSave]);

  // Discover Mystery Signal Precursor Beacon Site
  const triggerMysterySiteInteract = useCallback(() => {
    if (mysterySiteDiscoveredRef.current) return;
    sound.playLandmarkDiscovery();
    clearAllInputs();
    mysterySiteDiscoveredRef.current = true;
    setMysterySiteDiscovered(true);
    setIsNearMysterySite(false);
    isNearMysterySiteRef.current = false;

    const nextRp = researchPointsRef.current + MYSTERY_SITE_RP_REWARD;
    researchPointsRef.current = nextRp;
    setResearchPoints(nextRp);

    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'final_site_found',
      detail: `${MYSTERY_SITE_DEFINITION.name} (+${MYSTERY_SITE_RP_REWARD} RP)`,
    });
    setNovaBubble({
      text: MYSTERY_SITE_DEFINITION.novaReaction,
      mood: 'celebrate',
    });
    novaBubbleTimerRef.current = 5.5;
    generalBubbleCooldownRef.current = 14.0;
    setShowMysterySiteModal(true);
    triggerAutoSave(true);
  }, [clearAllInputs, triggerAutoSave]);

  // Mini-Game Close Callback (Failure / Exit without penalty)
  const handleMiniGameClose = useCallback(() => {
    setActiveMiniGame(null);
  }, []);

  // Award Bonus RP for 3-star mini-game performance (once per wreck)
  const handleAwardBonusRp = useCallback((wreckId: string): boolean => {
    if (bonusRpWreckIdsRef.current.includes(wreckId)) {
      return false;
    }
    const nextList = [...bonusRpWreckIdsRef.current, wreckId];
    bonusRpWreckIdsRef.current = nextList;
    setBonusRpWreckIds(nextList);

    const nextPoints = researchPointsRef.current + GAME_CONSTANTS.RP.BONUS_3_STAR;
    researchPointsRef.current = nextPoints;
    setResearchPoints(nextPoints);

    const eqName = EQUIPMENT_DEFINITIONS[wreckId]?.name || wreckId;
    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'bonus_rp',
      detail: `${eqName} 3-star (+${GAME_CONSTANTS.RP.BONUS_3_STAR} RP)`,
    });

    sound.playSuccess();
    triggerAutoSave(true);
    return true;
  }, [triggerAutoSave]);

  const buildMarsContext = useCallback((): MarsGameContext => {
    const solTime = solTimeRef.current;
    const solHour = solTime * 24;
    const hours = Math.floor(solHour);
    const mins = Math.floor((solHour % 1) * 60);
    const clock = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    const isNight =
      solTime > GAME_CONSTANTS.SOL.NIGHT_AFTER ||
      solTime < GAME_CONSTANTS.SOL.NIGHT_BEFORE;
    const solNumber = 1 + Math.floor(playTimeRef.current / GAME_CONSTANTS.SOL.REAL_SECONDS);

    const tileX = Math.floor(playerRef.current.x / GAME_CONSTANTS.TILE_PX);
    const tileY = Math.floor(playerRef.current.y / GAME_CONSTANTS.TILE_PX);
    const biome = worldRef.current.getTileBiome(tileX, tileY) as MarsGameContext['biome'];

    const up = normalizePlayerUpgrades(upgradesRef.current);

    const nearObjectName = nearbyEquipmentRef.current
      ? nearbyEquipmentRef.current.def.name
      : isNearShipRef.current
      ? 'Ascendant-IV Crashed Ship'
      : nearbySampleRef.current
      ? nearbySampleRef.current.def.name
      : canProbeCanyonRef.current
      ? 'Valles Marineris Rim'
      : undefined;

    return {
      location: 'mars',
      solNumber,
      clock,
      isNight,
      biome,
      collectedPartIds: [...collectedPartIdsRef.current],
      completedEquipmentIds: [...completedRef.current],
      collectedSampleIds: [...collectedSamplesRef.current],
      discoveredLandmarkIds: [...discoveredLandmarksRef.current],
      canyonSounded: soundedLandmarksRef.current.includes('canyon_rim'),
      researchPoints: researchPointsRef.current,
      upgrades: {
        jetpack: up.jetpack,
        scan: up.scan,
        minimap: up.minimap,
        stormResist: up.stormResist,
        headlamp: up.headlamp,
        coldResist: up.coldResist,
        o2Tank: up.o2Tank,
        drone: up.drone,
        droneRange: up.droneRange,
        droneBattery: up.droneBattery,
        rockAnalyser: up.rockAnalyser,
      },
      sprintEnergy: Math.round(sprintEnergyRef.current),
      sonarCooldownS: Math.round(sonarCooldownRef.current * 10) / 10,
      moraleBoostS: Math.round(moraleBoostTimerRef.current * 10) / 10,
      isShipRepaired: isShipRepairedRef.current,
      nearObjectName,
      minorFindsCount: collectedMinorFindArrayRef.current.length,
      discoveredStorySpotKinds: [...discoveredStorySpotKindsRef.current],
      supplyDropsClaimed: supplyDropsClaimedRef.current,
      activeDropDirection: activeSupplyDropRef.current
        ? `${activeSupplyDropRef.current.distTiles}m ${activeSupplyDropRef.current.directionLabel}`
        : undefined,
      activeQuestIds: activeQuestsRef.current.map((q) => q.id),
      completedQuestIds: [...completedQuestIdsRef.current],
      stormState: stormPhaseRef.current,
      isSheltered: isShelteredRef.current,
      analysedSampleIds: [...analysedSampleIdsRef.current],
      analysedMinorCategories: [...analysedMinorFindCategoriesRef.current],
      ...(() => {
        const liveSig = computeSignalStatus(
          completedRef.current.length,
          mysterySiteDiscoveredRef.current,
          tileX,
          tileY,
          mysterySiteRef.current?.tileX ?? tileX,
          mysterySiteRef.current?.tileY ?? tileY,
        );
        return {
          signalStrengthPct: liveSig.strengthPct,
          signalDirection: liveSig.direction,
          signalDistanceTiles: liveSig.locked ? liveSig.distTiles : undefined,
        };
      })(),
      mysterySiteDiscovered: mysterySiteDiscoveredRef.current,
      roverUnlocked: roverRef.current.unlocked,
      isDrivingRover: roverRef.current.isDriving,
      roverBatteryPct: Math.round(roverRef.current.battery),
      novaBond: Math.round(novaBrainRef.current.bond),
      novaBehaviour: novaBrainRef.current.behaviour,
      oxygenPct:
        oxygenRef.current.maxCapacity > 0
          ? Math.round((oxygenRef.current.current / oxygenRef.current.maxCapacity) * 100)
          : 100,
      relaxedMode: relaxedModeRef.current,
    };
  }, []);

  const handleShipVisit = useCallback(() => {
    if (shipSafeMinorFindIdsRef.current.length !== collectedMinorFindArrayRef.current.length) {
      shipSafeMinorFindIdsRef.current = [...collectedMinorFindArrayRef.current];
    }
  }, []);

  const handleOxygenDepleted = useCallback(() => {
    // Blacking out in a lava tube: the rescue brings us back to the ship like anywhere else
    tubeRuntimeRef.current = null;
    insideTubeRef.current = false;
    lastTubeHudKeyRef.current = '';
    const loss = computeOxygenBlackoutLoss(
      collectedMinorFindArrayRef.current,
      shipSafeMinorFindIdsRef.current,
      lostMinorFindIdsRef.current,
    );
    setCollectedMinorFindIds(loss.keptIds);
    collectedMinorFindArrayRef.current = loss.keptIds;
    lostMinorFindIdsRef.current = loss.lostIds;
    // collectedMinorFindIdsRef (the off-the-map set) is left alone on purpose:
    // lost finds must not reappear, or their RP and quest credit could be earned twice.

    // NOVA was moved too: drop any dig or fetch it was in the middle of.
    resetNovaBehaviour(novaBrainRef.current);
    novaFetchCandidateRef.current = null;
    novaTrotTargetRef.current = null;
    lastNovaHudRef.current = '';
    setNovaHud(buildNovaHudSnapshot(novaBrainRef.current, null));

    const ship = shipPosRef.current;
    const spawnX = ship.x - 16;
    const spawnY = ship.y;

    droneRef.current = createInitialDroneState(spawnX, spawnY);
    lastDroneHudRef.current = '';
    setDroneHud(buildDroneHudState(droneRef.current, upgradesRef.current, spawnX, spawnY));

    if (roverRef.current.isDriving) {
      roverRef.current.isDriving = false;
      roverRef.current.speed = 0;
    }
    lastRoverHudRef.current = '';
    setRoverHud(buildRoverHudState(roverRef.current, spawnX, spawnY, false));

    setActiveMiniGame(null);
    setIsShipTerminalOpen(false);
    setShowCodex(false);
    setIsMapOpen(false);
    setIsNovaChatOpen(false);
    setShowMysterySiteModal(false);
    setShowTileDebug(false);

    playerRef.current.x = spawnX;
    playerRef.current.y = spawnY;
    playerRef.current.isMoving = false;
    playerRef.current.facing = 'down';
    novaRef.current.x = ship.x - 32;
    novaRef.current.y = spawnY;
    novaRef.current.isMoving = false;
    novaRef.current.trail = [{ x: ship.x - 32, y: spawnY, facing: 'down' }];
    cameraRef.current.x = spawnX;
    cameraRef.current.y = spawnY;
    fogRef.current.revealArea(ship.tileX, ship.tileY, REVEAL_RADIUS_TILES);

    sound.playNovaChirp();
    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'oxygen_depleted',
    });
    setNovaBubble({
      text: 'NOVA drags you back to the ship! Minor finds since your last ship visit were lost — samples, parts, quests and RP are safe.',
      mood: 'warning',
    });
    novaBubbleTimerRef.current = 6.0;
    generalBubbleCooldownRef.current = 12.0;
    lastOxygenHudKeyRef.current = '';
    triggerAutoSave(true);
  }, [triggerAutoSave]);

  useEffect(() => {
    const onSettingsChanged = () => {
      const relaxed = isRelaxedModeEnabled();
      relaxedModeRef.current = relaxed;
      if (relaxed) {
        oxygenRef.current.current = oxygenRef.current.maxCapacity;
        oxygenRef.current.isRespawning = false;
        oxygenRef.current.respawnTimerS = 0;
        oxygenRef.current.warnedLow = false;
      }
      lastOxygenHudKeyRef.current = '';
    };
    window.addEventListener('mars-settings-changed', onSettingsChanged);
    return () => window.removeEventListener('mars-settings-changed', onSettingsChanged);
  }, []);

  // Main 60 FPS Game Loop
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();
    let frameCount = 0;
    let fpsTimer = 0;
    let currentFps = 60;

    const render = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;

      frameCount++;
      fpsTimer += dt;
      if (fpsTimer >= 0.5) {
        currentFps = Math.round(frameCount / fpsTimer);
        frameCount = 0;
        fpsTimer = 0;
      }

      const canvas = canvasRef.current;
      if (!canvas) {
        animId = requestAnimationFrame(render);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        animId = requestAnimationFrame(render);
        return;
      }
      if (document.hidden) {
        lastTime = performance.now();
        animId = requestAnimationFrame(render);
        return;
      }
      if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
      }
      ctx.imageSmoothingEnabled = false;

      // Inside a lava tube the surface is frozen; only the interior, clocks and suit O2 run
      const tubeRt = tubeRuntimeRef.current;
      if (tubeRt && (isLaunching || showEnding)) {
        tubeRuntimeRef.current = null;
        insideTubeRef.current = false;
      } else if (tubeRt) {
        const tube = lavaTubesRef.current.find((t) => t.id === tubeRt.tubeId);
        if (tube) {
          updateTubeFrame({
            dt,
            tube,
            runtime: tubeRt,
            lootedIds: tubeLootedIdsRef.current,
            isPaused: isPausedRef.current,
            isLaunching,
            showEnding,
            heldKeysRef,
            touchStateRef,
            oxygenRef,
            upgradesRef,
            relaxedModeRef,
            setNovaBubble,
            novaBubbleTimerRef,
            generalBubbleCooldownRef,
            novaDialogueRef,
            playTimeRef,
            onOxygenDepleted: handleOxygenDepleted,
            lastOxygenHudKeyRef,
            setOxygenHud,
            solTimeRef,
            setSolTimeDisplay,
            wasNightRef,
            lastTubeHudKeyRef,
            setTubeHud,
            onTubeInteract: handleTubeInteract,
          });
          // The update may have climbed us out or blacked us out: draw the surface next frame
          if (tubeRuntimeRef.current) {
            renderTubeFrame({
              ctx,
              canvas,
              time,
              cameraScale: CAMERA_SCALE,
              tube,
              runtime: tubeRt,
              looted: tubeLootedIdsRef.current,
              headlampLevel: getUpgradeLevel(upgradesRef.current, 'headlamp'),
              lightCanvasRef: tubeLightCanvasRef,
              novaBubbleElementRef,
            });
          }
          animId = requestAnimationFrame(render);
          return;
        }
        tubeRuntimeRef.current = null;
        insideTubeRef.current = false;
      }

      const update = updateWorldFrame({
        dt,
        time,
        player: playerRef.current,
        nova: novaRef.current,
        camera: cameraRef.current,
        cameraScale: CAMERA_SCALE,
        ship: shipPosRef.current,
        world: worldRef.current,
        collision: collisionRef.current,
        equipmentList: equipmentListRef.current,
        isPaused: isPausedRef.current,
        isLaunching,
        showEnding,
        heldKeysRef,
        touchStateRef,
        upgradesRef,
        droneRef,
        lastDroneHudRef,
        setDroneHud,
        roverRef,
        lastRoverHudRef,
        setRoverHud,
        roverSnowHintShownRef,
        novaBrainRef,
        novaFetchCandidateRef,
        lastNovaHudRef,
        setNovaHud,
        onNovaTierUnlock: handleNovaTierUnlock,
        sprintEnergyRef,
        isSprintingRef,
        boostSoundCooldownRef,
        moraleBoostTimerRef,
        supplyBoostTimerRef,
        nextSupplyDropTimerRef,
        activeSupplyDropRef,
        isNearSupplyDropRef,
        lastSupplyHudSecRef,
        lastSupplyBoostSecRef,
        mysterySiteRef,
        mysterySiteDiscoveredRef,
        isNearMysterySiteRef,
        lastSignalHudKeyRef,
        setIsNearMysterySite,
        setSignalHud,
        triggerMysterySiteInteract,
        stormPhaseRef,
        stormTimerRef,
        stormIntensityRef,
        isShelteredRef,
        lastStormHudSecRef,
        stormQuestTriggeredRef,
        oxygenRef,
        relaxedModeRef,
        lastOxygenHudKeyRef,
        setOxygenHud,
        onOxygenDepleted: handleOxygenDepleted,
        onShipVisit: handleShipVisit,
        wasNightRef,
        footprintsRef,
        particlesRef,
        novaTrotTargetRef,
        novaBubbleTimerRef,
        sampleBubbleCooldownRef,
        generalBubbleCooldownRef,
        sampleGlintTimerRef,
        lastPlayerTileRef,
        visitedBiomesRef,
        approachedWrecksRef,
        novaDialogueRef,
        samplesListRef,
        collectedSamplesRef,
        landmarksListRef,
        discoveredLandmarksRef,
        storySpotsListRef,
        discoveredStorySpotIdsRef,
        soundedLandmarksRef,
        completedRef,
        researchPointsRef,
        playTimeRef,
        nearbyEquipmentRef,
        isNearShipRef,
        nearbySampleRef,
        nearbyMinorFindRef,
        collectedMinorFindIdsRef,
        fieldSitesRef,
        canProbeCanyonRef,
        solTimeRef,
        sonarCooldownRef,
        compassTimerRef,
        sonarWaveRef,
        cameraShakeRef,
        setSprintEnergy,
        setNovaBubble,
        setDiscoveredLandmarkIds,
        setResearchPoints,
        setLandmarkToast,
        setNearbyEquipment,
        setIsNearShip,
        setIsNearSupplyDrop,
        setSupplyDropHud,
        setSupplyBoostHudSec,
        setStormHud,
        onStartStormWarning: handleStartStormWarning,
        onStartStormActive: handleStartStormActive,
        onClearStorm: handleClearStorm,
        setNearbySample,
        setNearbyMinorFind,
        setNearbyO2Cache,
        setCanProbeCanyon,
        setSolTimeDisplay,
        setSonarCooldown,
        triggerCameraShake,
        triggerAutoSave,
        triggerEquipmentInteract,
        triggerShipInteract,
        triggerSupplyDropCollect,
        triggerSpawnSupplyDrop,
        triggerExpireSupplyDrop,
        triggerSampleCollect,
        triggerMinorFindCollect,
        triggerO2CacheOpen,
        onSurveyScanComplete: handleSurveyScanComplete,
        onSurveyFootHint: handleSurveyFootHint,
        onMeteorStep: handleMeteorStep,
        weatherStationsRef,
        weatherStationsKeyRef,
        repairedWeatherStationIdsRef,
        weatherRepairRef,
        lastWeatherHudKeyRef,
        setWeatherHud,
        onWeatherRepairEvent: handleWeatherRepairEvent,
        lastForecastSRef,
        setStormForecastS,
        outpostsRef,
        outpostConfirmRef,
        lastOutpostHudKeyRef,
        setOutpostHud,
        cairnsRef,
        lastCairnHudKeyRef,
        setCairnHud,
        vistasRef,
        vistasKeyRef,
        photographedVistaIdsRef,
        lastVistaHudKeyRef,
        setVistaHud,
        onVistaPhoto: handleVistaPhoto,
        trialTracksRef,
        trialTracksKeyRef,
        trialRuntimeRef,
        trialBestTimesRef,
        lastTrialHudKeyRef,
        setTrialHud,
        onTrialEvent: handleTrialEvent,
        lavaTubesRef,
        lavaTubesKeyRef,
        tubeLootedIdsRef,
        lastTubeHudKeyRef,
        setTubeHud,
        onEnterLavaTube: handleEnterLavaTube,
        solPlanRef,
        onSolPlanChange: handleSolPlanChange,
        phobosPhotoSolsRef,
        lastSkyHudKeyRef,
        setSkyHud,
        onSkyMoment: handleSkyMoment,
        onPhobosPhoto: handlePhobosPhoto,
        dustDevilsRef,
        onDustDevilSweep: handleDustDevilSweep,
        worldSeed: config.seed,
        meteorRef,
        triggerStorySpotDiscover,
        triggerCanyonProbe,
        triggerSonarScan,
        onQuestEvent: processQuestEvent,
      });

      renderWorldFrame({
        ctx,
        canvas,
        time,
        cameraScale: CAMERA_SCALE,
        seed: config.seed,
        currentFps,
        showDebug,
        update,
        player: playerRef.current,
        nova: novaRef.current,
        ship: shipPosRef.current,
        world: worldRef.current,
        equipmentList: equipmentListRef.current,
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
      });

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      sound.stopBiomeWind();
    };
  }, [config.seed, showDebug, isLaunching, showEnding, handleEnterLavaTube, handleTubeInteract, handleOxygenDepleted, handleSolPlanChange, handleSkyMoment, handlePhobosPhoto, handleDustDevilSweep, triggerEquipmentInteract, triggerShipInteract, triggerSupplyDropCollect, triggerSpawnSupplyDrop, triggerExpireSupplyDrop, triggerSampleCollect, triggerMinorFindCollect, triggerO2CacheOpen, handleSurveyScanComplete, handleSurveyFootHint, handleMeteorStep, triggerStorySpotDiscover, triggerCanyonProbe, triggerSonarScan, triggerCameraShake, triggerAutoSave, processQuestEvent, handleStartStormWarning, handleStartStormActive, handleClearStorm]);

  const handleTouchInteract = useCallback(() => {
    // Weather repair, vistas and lava tubes run inside the world loop, so hand the tap over
    if (tubeRuntimeRef.current || weatherRepairRef.current || ((weatherHud.station || vistaHud.vista || skyHud.transit === 'available' || tubeHud.mode === 'entrance') && !nearbyEquipment && !isNearShip && !isNearSupplyDrop && !isNearMysterySite && !nearbySample && !canProbeCanyon && !nearbyMinorFind && !nearbyO2Cache)) {
      const touch = touchStateRef.current;
      touch.interact = true;
      return;
    }
    if (nearbyEquipment) {
      triggerEquipmentInteract(nearbyEquipment);
    } else if (isNearShip) {
      triggerShipInteract();
    } else if (isNearSupplyDrop) {
      triggerSupplyDropCollect();
    } else if (isNearMysterySite) {
      triggerMysterySiteInteract();
    } else if (nearbySample) {
      triggerSampleCollect(nearbySample);
    } else if (canProbeCanyon) {
      triggerCanyonProbe();
    } else if (nearbyMinorFind) {
      triggerMinorFindCollect(nearbyMinorFind);
    } else if (nearbyO2Cache) {
      triggerO2CacheOpen(nearbyO2Cache);
    }
  }, [weatherHud.station, vistaHud.vista, skyHud.transit, tubeHud.mode, touchStateRef, nearbyEquipment, isNearShip, isNearSupplyDrop, isNearMysterySite, nearbySample, canProbeCanyon, nearbyMinorFind, nearbyO2Cache, triggerEquipmentInteract, triggerShipInteract, triggerSupplyDropCollect, triggerMysterySiteInteract, triggerSampleCollect, triggerCanyonProbe, triggerMinorFindCollect, triggerO2CacheOpen]);

  return (
    <div data-testid="world-scene" data-inside-tube={tubeHud.mode === 'inside' ? 'true' : undefined} className="relative w-full h-full select-none overflow-hidden bg-black flex flex-col items-center justify-center font-sans">
      <canvas
        ref={canvasRef}
        data-testid="world-canvas"
        className="w-full h-full object-cover cursor-default block"
      />

      <WorldHud
        isLaunching={isLaunching}
        showEnding={showEnding}
        isShipTerminalOpen={isShipTerminalOpen}
        isMuted={isMuted}
        onExitToMenu={onExitToMenu}
        onToggleSound={onToggleSound}
        onOpenCodex={() => setShowCodex(true)}
        solTimeDisplay={solTimeDisplay}
        collectedSampleIds={collectedSampleIds}
        totalSamplesCount={samplesListRef.current.length || 18}
        collectedMinorFindsCount={collectedMinorFindIds.length}
        researchPoints={researchPoints}
        collectedPartIds={collectedPartIds}
        completedEquipmentIds={completedEquipmentIds}
        logToast={logToast}
        partToast={partToast}
        sampleToast={sampleToast}
        minorFindToast={minorFindToast}
        storySpotToast={storySpotToast}
        supplyDropHud={supplyDropHud}
        supplyBoostHudSec={supplyBoostHudSec}
        stormHud={stormHud}
        signalHud={signalHud}
        activeQuests={activeQuests}
        completedQuestsCount={completedQuestIds.length}
        questToast={questToast}
        landmarkToast={landmarkToast}
        saveToast={saveToast}
        novaBubble={novaBubble}
        novaDialogue={novaDialogue}
        novaBubbleElementRef={novaBubbleElementRef}
        showDebug={showDebug}
        debugInfo={debugInfo}
        equipmentList={equipmentListRef.current}
        playerPos={{ x: playerRef.current.x, y: playerRef.current.y }}
        onTeleportToShip={teleportToShip}
        onTeleportToNearestUncompleted={teleportToNearestUncompleted}
        onTeleportToNearestSample={teleportToNearestSample}
        onOpenTileDebug={() => setShowTileDebug(true)}
        onManualSave={handleManualSave}
        onManualLoad={handleManualLoad}
        onManualReset={handleManualReset}
        onGrantOnePart={handleGrantOnePart}
        onGrantAllParts={handleGrantAllParts}
        onTeleportToEquipment={teleportToEquipment}
        sprintEnergy={sprintEnergy}
        sonarCooldown={sonarCooldown}
        novaHud={novaHud}
        novaBondToast={novaBondToast}
        onTriggerNovaFetch={triggerNovaFetch}
        oxygenHud={oxygenHud}
        droneHud={droneHud}
        onTriggerDroneToggle={triggerDroneToggle}
        roverHud={roverHud}
        onTriggerRoverToggle={triggerRoverToggle}
        onTriggerSonarScan={triggerSonarScan}
        onTriggerPetNova={triggerPetNova}
        onOpenNovaChat={() => setIsNovaChatOpen(true)}
        onToggleNovaChat={() => setIsNovaChatOpen((prev) => !prev)}
        nearbyEquipment={nearbyEquipment}
        isNearShip={isNearShip}
        isNearSupplyDrop={isNearSupplyDrop}
        isNearMysterySite={isNearMysterySite}
        isShipRepaired={isShipRepaired}
        nearbySample={nearbySample}
        nearbyMinorFind={nearbyMinorFind}
        nearbyO2Cache={nearbyO2Cache}
        outpostHud={outpostHud}
        cairnHud={cairnHud}
        vistaHud={vistaHud}
        photoFlashKey={photoFlashKey}
        trialHud={trialHud}
        activeBounties={bountyBoard.active}
        tubeHud={tubeHud}
        skyHud={skyHud}
        onTriggerCairnAction={triggerCairnAction}
        weatherHud={weatherHud}
        stormForecastS={stormForecastS}
        onTriggerOutpostAction={triggerOutpostAction}
        canProbeCanyon={canProbeCanyon}
        onTouchInteract={handleTouchInteract}
        onTouchStick={handleTouchStick}
        touchStateRef={touchStateRef}
      />

      <WorldModals
        novaDialogue={novaDialogue}
        onDismissDialogue={() => setNovaDialogue(null)}
        activeMiniGame={activeMiniGame}
        bonusRpWreckIds={bonusRpWreckIds}
        onMiniGameSuccess={handleMiniGameSuccess}
        onMiniGameClose={handleMiniGameClose}
        onAwardBonusRp={handleAwardBonusRp}
        showTileDebug={showTileDebug}
        onCloseTileDebug={() => setShowTileDebug(false)}
        isLaunching={isLaunching}
        showEnding={showEnding}
        minimapCanvasRef={minimapCanvasRef}
        overlayCanvasRef={overlayCanvasRef}
        isMapOpen={isMapOpen}
        debugInfo={debugInfo}
        onToggleMap={() => {
          setIsMapOpen((prev) => {
            const next = !prev;
            if (next && !hasSeenMapHintRef.current) {
              hasSeenMapHintRef.current = true;
              setNovaDialogue({
                text: 'Orange blips are signals from wrecks nearby, explorer.',
                actionLabel: 'Understood',
                onAction: () => setNovaDialogue(null),
              });
            }
            return next;
          });
        }}
        onCloseMap={() => setIsMapOpen(false)}
        isNovaChatOpen={isNovaChatOpen}
        onCloseNovaChat={() => setIsNovaChatOpen(false)}
        buildMarsContext={buildMarsContext}
        showCodex={showCodex}
        onCloseCodex={() => setShowCodex(false)}
        completedEquipmentIds={completedEquipmentIds}
        collectedSampleIds={collectedSampleIds}
        collectedMinorFindsCount={collectedMinorFindIds.length}
        collectedMinorFindCategories={collectedMinorFindCategories}
        analysedSampleIds={analysedSampleIds}
        analysedMinorFindCategories={analysedMinorFindCategories}
        discoveredStorySpotKinds={discoveredStorySpotKinds}
        mysterySiteDiscovered={mysterySiteDiscovered}
        showMysterySiteModal={showMysterySiteModal}
        onCloseMysterySiteModal={() => setShowMysterySiteModal(false)}
        discoveredLandmarkIds={discoveredLandmarkIds}
        recoveredLogIds={recoveredLogIds}
        researchPoints={researchPoints}
        novaBond={novaHud.bond}
        onAnalyseSample={handleAnalyseSample}
        onAnalyseMinorCategory={handleAnalyseMinorCategory}
        isShipTerminalOpen={isShipTerminalOpen}
        onCloseShipTerminal={closeShipTerminal}
        collectedPartIds={collectedPartIds}
        isShipRepaired={isShipRepaired}
        upgrades={upgrades}
        onBuyUpgrade={handleBuyUpgrade}
        bountyBoard={bountyBoard}
        onAcceptBounty={handleAcceptBounty}
        onDropBounty={handleDropBounty}
        onTerminalStartLaunch={() => {
          setIsShipTerminalOpen(false);
          setIsLaunching(true);
        }}
        onTerminalStartRepair={() => {
          setIsShipTerminalOpen(false);
          setIsRepairing(true);
        }}
        isRepairing={isRepairing}
        onRepairComplete={() => {
          setIsRepairing(false);
          setIsShipRepaired(true);
          isShipRepairedRef.current = true;
          pushNovaEvent({
            atPlaySeconds: playTimeRef.current,
            type: 'ship_repaired',
            detail: 'Ascendant-IV calibrated and launch-ready',
          });
          triggerAutoSave(true);
          sound.playSuccess();
          setIsLaunching(true);
        }}
        onCloseRepair={() => setIsRepairing(false)}
        onLaunchCinematicComplete={() => {
          setIsLaunching(false);
          setShowEnding(true);
        }}
        playTimeSeconds={playTimeRef.current}
        exploredTilesCount={fogRef.current.getExploredTilesCount()}
        seed={config.seed}
        onPlayAgain={(newSeed) => {
          clearNovaEvents();
          resetProgress();
          if (newSeed) {
            const freshSeed = Math.floor(Math.random() * 900000) + 100000;
            if (onRestartWithSeed) {
              onRestartWithSeed(freshSeed);
            } else {
              window.location.reload();
            }
          } else if (onRestartWithSeed) {
            onRestartWithSeed(config.seed);
          } else {
            window.location.reload();
          }
        }}
        onReturnToMenu={() => {
          if (onExitToMenu) onExitToMenu();
        }}
        showCredits={showCredits}
        onOpenCredits={() => setShowCredits(true)}
        onCloseCredits={() => setShowCredits(false)}
      />
    </div>
  );
};