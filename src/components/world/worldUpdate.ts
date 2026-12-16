import type React from 'react';
import { GAME_CONSTANTS } from '../../data/gameFacts';
import { pushNovaEvent } from '../../data/novaContext';
import { sound } from '../../systems/audio';
import { isReduceMotionEnabled } from '../../systems/saveManager';
import { readMovementVector, scaleAnalogMovement, type TouchDirectionalState } from '../../systems/useDirectionalInput';
import { computeSmoothedCamera, frameLerpFactor, isCoarseOrMobileDevice } from '../../render/sceneRenderHelpers';
import { novaFollowSpeed } from '../../render/companionFollow';
import type { MinorFindItem, WorldChunkManager } from '../../world/chunk';
import type { CollisionSystem } from '../../world/collision';
import { PLAY_RADIUS_TILES, type PlacedEquipment, type PlacedLandmark, type PlacedMysterySite, type PlacedSample, type PlacedStorySpot } from '../../world/placement';
import type { BiomeType } from '../../world/biomes';
import type { QuestProgressEvent } from '../../data/quests';
import { computeSignalStatus, type SignalStatusSnapshot } from './signal';
import {
  getColdResistanceProfile,
  getStormSlowMultiplier,
  getUpgradeLevel,
} from '../../data/upgrades';
import type { PlayerUpgrades } from '../../systems/saveManager';
import {
  buildDroneHudState,
  stepScoutDrone,
  type DroneHudState,
  type ScoutDroneState,
} from './drone';
import {
  MARS_ROVER_CONSTANTS,
  buildRoverHudState,
  findSafeDismountSpot,
  getRoverTileBlockReason,
  stepMarsRover,
  type MarsRoverState,
  type RoverHudState,
} from './rover';
import {
  findEligibleDigTarget,
  findEligibleFetchTarget,
  getNovaTier,
  stepNovaBrain,
  type FetchCandidate,
  type NovaBrainState,
  type NovaHudSnapshot,
  type NovaTierUnlock,
} from './novaBrain';
import {
  buildOxygenHudState,
  stepOxygen,
  type OxygenHudState,
  type OxygenState,
} from './oxygen';
import {
  createWeatherRepair,
  findStationNear,
  getStormForecastS,
  isNearStationTile,
  lockWeatherRepair,
  placeWeatherStations,
  stepWeatherRepair,
  type WeatherRepairState,
  type WeatherStation,
} from './weatherStations';
import { WEATHER_FACTS } from '../../data/weatherFacts';
import { VISTA_FACTS } from '../../data/vistaFacts';
import {
  isNearTrialGateTile,
  placeTrialTracks,
  stepTrial,
  type TrialRuntime,
  type TrialStepEvent,
  type TrialTrack,
} from './timeTrials';
import {
  getRoverRechargeMult,
  getSolPlan,
  getTransitProgress,
  isBlueHour,
  shouldHoldStorm,
  skyHudKey,
  type SkyHudState,
  type SolPlan,
} from './skyEvents';
import { findDustDevilHit, stepDustDevils, type DustDevilState } from './dustDevils';
import {
  buildTubeHud,
  findLavaTubeNear,
  isNearLavaTubeTile,
  placeLavaTubes,
  tubeHudKey,
  type LavaTube,
  type TubeHudState,
} from './lavaTubes';
import { LAVA_TUBE_RARE_FINDS } from '../../data/lavaTubeFacts';
import {
  findVistaNear,
  isNearCairnTile,
  isNearVistaTile,
  placeVistas,
  resolveCairnAction,
  type Cairn,
  type Vista,
} from './landmarks';
import {
  findOutpostNear,
  isNearOutpostTile,
  outpostActionKey,
  resolveOutpostAction,
  type Outpost,
  type OutpostConfirmState,
} from './outposts';
import {
  removeMeteorFragment,
  stepMeteorShower,
  type MeteorShowerState,
  type MeteorStepResult,
} from './meteorShower';
import {
  findNearestOpenableCache,
  findSurveyFootHint,
  gatherNearbyChunkItems,
  stepSurveyScan,
  type FieldSitesRuntime,
} from './fieldSites';
import { CHUNK_PIXEL_SIZE, type O2CacheItem, type SurveySiteItem } from '../../world/chunk';
import {
  isIlluminatedByBeam,
  type ActiveSupplyDrop,
  type DustStormHudState,
  type DustStormPhase,
  type FootprintDecal,
  type SolTimeDisplay,
  type SupplyDropHudState,
  type WorldNovaDialogue,
  type WorldNovaState,
  type WorldParticle,
  type WorldPlayerState,
  type WorldShipPosition,
} from './worldTypes';

const _scratchDigPool: MinorFindItem[] = [];
const _scratchFetchPool: Array<{
  kind: 'sample' | 'minorFind';
  id: string;
  x: number;
  y: number;
  label: string;
  collected?: boolean;
  nightOnly?: boolean;
  isVisible?: boolean;
}> = [];

/** Fragments keep this far from other finds so [E] picks the one you walked to. */
const METEOR_FIND_CLEARANCE_TILES = 3;

function hasMinorFindNear(world: WorldChunkManager, tx: number, ty: number, radius: number): boolean {
  const cx0 = Math.floor((tx - radius) / 32);
  const cx1 = Math.floor((tx + radius) / 32);
  const cy0 = Math.floor((ty - radius) / 32);
  const cy1 = Math.floor((ty + radius) / 32);
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const chunk = world.getChunk(cx, cy);
      for (const mf of chunk.minorFinds) {
        if (Math.hypot(mf.tileX - tx, mf.tileY - ty) < radius) return true;
      }
      for (const c of chunk.o2Caches) {
        if (Math.hypot(c.tileX - tx, c.tileY - ty) < radius) return true;
      }
    }
  }
  return false;
}

/** What the player-placed structures (outposts, cairns) need to keep clear of. */
export interface FieldBuildContext {
  collision: Pick<CollisionSystem, 'isTileWalkable'>;
  world: Pick<WorldChunkManager, 'isExcludedForMinorFind'>;
  shipTileX: number;
  shipTileY: number;
  stations: readonly WeatherStation[];
  vistas: readonly Vista[];
  outposts: readonly Outpost[];
  cairns: readonly Cairn[];
  trialTracks: readonly TrialTrack[];
  lavaTubes: readonly LavaTube[];
}

function isOpenFieldTile(c: FieldBuildContext, tx: number, ty: number): boolean {
  return (
    c.collision.isTileWalkable(tx, ty) &&
    !c.world.isExcludedForMinorFind(tx, ty) &&
    Math.hypot(tx - c.shipTileX, ty - c.shipTileY) <= PLAY_RADIUS_TILES &&
    !isNearStationTile(tx, ty, c.stations, GAME_CONSTANTS.WEATHER_STATION.CLEARANCE_TILES) &&
    !isNearVistaTile(tx, ty, c.vistas, GAME_CONSTANTS.VISTA.CLEARANCE_TILES) &&
    !isNearTrialGateTile(tx, ty, c.trialTracks, GAME_CONSTANTS.TIME_TRIAL.CLEARANCE_TILES) &&
    !isNearLavaTubeTile(tx, ty, c.lavaTubes, GAME_CONSTANTS.LAVA_TUBE.CLEARANCE_TILES)
  );
}

/** Ground an outpost may go on (shared by the HUD and the [B] handler so they always agree). */
export function isOutpostTileOk(c: FieldBuildContext, tx: number, ty: number): boolean {
  return isOpenFieldTile(c, tx, ty) && !isNearCairnTile(tx, ty, c.cairns, 2);
}

/** Ground a cairn may go on (shared by the HUD and the [C] handler). */
export function isCairnTileOk(c: FieldBuildContext, tx: number, ty: number): boolean {
  return isOpenFieldTile(c, tx, ty) && !isNearOutpostTile(tx, ty, c.outposts, 2);
}

/** Nearby weather station and repair progress (for the interact prompt). */
export interface WeatherHudState {
  station: WeatherStation | null;
  repairing: boolean;
  hits: number;
  /** Stations repaired so far (the forecast reach depends on it). */
  repairedCount: number;
}

export type WeatherRepairEvent = 'start' | 'hit' | 'miss' | 'done' | 'cancel';

/** What the cairn button shows: hidden, build here, or knock down the one beside you. */
export interface CairnHudState {
  mode: 'hidden' | 'build' | 'remove';
  count: number;
}

/** Nearby unphotographed vista and overall photo progress. */
export interface VistaHudState {
  vista: Vista | null;
  photographedCount: number;
  total: number;
}

/** Time-trial pill: hidden, a course start gate nearby (driving), or a run in progress. */
export interface TrialHudState {
  mode: 'hidden' | 'ready' | 'running';
  trackName: string;
  elapsedS: number;
  passed: number;
  total: number;
  parS: number;
  bestS: number | null;
}

/** What the outpost button shows: hidden, a deploy offer, or pack-up beside one. */
export interface OutpostHudState {
  mode: 'hidden' | 'deploy' | 'pack_up';
  /** RP deposit to deploy, or the refund for packing up. */
  rp: number;
  /** A first press is waiting for confirmation. */
  armed: boolean;
  /** Beside an outpost (O2 refilling, storm shelter, finds banked). */
  inShelter: boolean;
}

export interface WorldUpdateParams {
  dt: number;
  time: number;
  player: WorldPlayerState;
  nova: WorldNovaState;
  camera: { x: number; y: number };
  /** Screen pixels per world pixel, used to snap the camera to whole screen pixels. */
  cameraScale?: number;
  ship: WorldShipPosition;
  world: WorldChunkManager;
  collision: CollisionSystem;
  /** World seed (meteor impact placement). */
  worldSeed: number | string;
  equipmentList: PlacedEquipment[];
  isPaused: boolean;
  isLaunching: boolean;
  showEnding: boolean;
  heldKeysRef: React.MutableRefObject<Set<string>>;
  touchStateRef: React.MutableRefObject<TouchDirectionalState>;
  upgradesRef: React.MutableRefObject<PlayerUpgrades>;
  droneRef: React.MutableRefObject<ScoutDroneState>;
  lastDroneHudRef: React.MutableRefObject<string>;
  setDroneHud: (v: DroneHudState) => void;
  roverRef: React.MutableRefObject<MarsRoverState>;
  lastRoverHudRef: React.MutableRefObject<string>;
  setRoverHud: (v: RoverHudState) => void;
  roverSnowHintShownRef: React.MutableRefObject<boolean>;
  novaBrainRef: React.MutableRefObject<NovaBrainState>;
  novaFetchCandidateRef: React.MutableRefObject<FetchCandidate | null>;
  lastNovaHudRef: React.MutableRefObject<string>;
  setNovaHud: (v: NovaHudSnapshot) => void;
  onNovaTierUnlock: (unlocks: NovaTierUnlock[]) => void;
  sprintEnergyRef: React.MutableRefObject<number>;
  isSprintingRef: React.MutableRefObject<boolean>;
  boostSoundCooldownRef: React.MutableRefObject<number>;
  moraleBoostTimerRef: React.MutableRefObject<number>;
  supplyBoostTimerRef: React.MutableRefObject<number>;
  nextSupplyDropTimerRef: React.MutableRefObject<number>;
  activeSupplyDropRef: React.MutableRefObject<ActiveSupplyDrop | null>;
  isNearSupplyDropRef: React.MutableRefObject<boolean>;
  lastSupplyHudSecRef: React.MutableRefObject<number>;
  lastSupplyBoostSecRef: React.MutableRefObject<number>;
  mysterySiteRef: React.MutableRefObject<PlacedMysterySite | null>;
  mysterySiteDiscoveredRef: React.MutableRefObject<boolean>;
  isNearMysterySiteRef: React.MutableRefObject<boolean>;
  lastSignalHudKeyRef: React.MutableRefObject<string>;
  setIsNearMysterySite: (v: boolean) => void;
  setSignalHud: (v: SignalStatusSnapshot) => void;
  triggerMysterySiteInteract: () => void;
  stormPhaseRef: React.MutableRefObject<DustStormPhase>;
  stormTimerRef: React.MutableRefObject<number>;
  stormIntensityRef: React.MutableRefObject<number>;
  isShelteredRef: React.MutableRefObject<boolean>;
  lastStormHudSecRef: React.MutableRefObject<number>;
  stormQuestTriggeredRef: React.MutableRefObject<boolean>;
  oxygenRef: React.MutableRefObject<OxygenState>;
  relaxedModeRef: React.MutableRefObject<boolean>;
  lastOxygenHudKeyRef: React.MutableRefObject<string>;
  setOxygenHud: (v: OxygenHudState) => void;
  onOxygenDepleted: () => void;
  onShipVisit: () => void;
  wasNightRef: React.MutableRefObject<boolean>;
  footprintsRef: React.MutableRefObject<FootprintDecal[]>;
  particlesRef: React.MutableRefObject<WorldParticle[]>;
  novaTrotTargetRef: React.MutableRefObject<{ x: number; y: number; timer: number } | null>;
  novaBubbleTimerRef: React.MutableRefObject<number>;
  sampleBubbleCooldownRef: React.MutableRefObject<number>;
  generalBubbleCooldownRef: React.MutableRefObject<number>;
  sampleGlintTimerRef: React.MutableRefObject<number>;
  lastPlayerTileRef: React.MutableRefObject<{ x: number; y: number } | null>;
  visitedBiomesRef: React.MutableRefObject<Set<string>>;
  approachedWrecksRef: React.MutableRefObject<Set<string>>;
  novaDialogueRef: React.MutableRefObject<WorldNovaDialogue | null>;
  samplesListRef: React.MutableRefObject<PlacedSample[]>;
  collectedSamplesRef: React.MutableRefObject<string[]>;
  landmarksListRef: React.MutableRefObject<PlacedLandmark[]>;
  discoveredLandmarksRef: React.MutableRefObject<string[]>;
  storySpotsListRef: React.MutableRefObject<PlacedStorySpot[]>;
  discoveredStorySpotIdsRef: React.MutableRefObject<string[]>;
  soundedLandmarksRef: React.MutableRefObject<string[]>;
  completedRef: React.MutableRefObject<string[]>;
  researchPointsRef: React.MutableRefObject<number>;
  playTimeRef: React.MutableRefObject<number>;
  nearbyEquipmentRef: React.MutableRefObject<PlacedEquipment | null>;
  isNearShipRef: React.MutableRefObject<boolean>;
  nearbySampleRef: React.MutableRefObject<PlacedSample | null>;
  nearbyMinorFindRef: React.MutableRefObject<MinorFindItem | null>;
  collectedMinorFindIdsRef: React.MutableRefObject<Set<string>>;
  fieldSitesRef: React.MutableRefObject<FieldSitesRuntime>;
  meteorRef: React.MutableRefObject<MeteorShowerState>;
  weatherStationsRef: React.MutableRefObject<WeatherStation[]>;
  weatherStationsKeyRef: React.MutableRefObject<string>;
  repairedWeatherStationIdsRef: React.MutableRefObject<Set<string>>;
  weatherRepairRef: React.MutableRefObject<WeatherRepairState | null>;
  lastWeatherHudKeyRef: React.MutableRefObject<string>;
  setWeatherHud: (v: WeatherHudState) => void;
  onWeatherRepairEvent: (kind: WeatherRepairEvent, station: WeatherStation) => void;
  lastForecastSRef: React.MutableRefObject<number | null>;
  setStormForecastS: (v: number | null) => void;
  outpostsRef: React.MutableRefObject<Outpost[]>;
  outpostConfirmRef: React.MutableRefObject<OutpostConfirmState | null>;
  lastOutpostHudKeyRef: React.MutableRefObject<string>;
  setOutpostHud: (v: OutpostHudState) => void;
  cairnsRef: React.MutableRefObject<Cairn[]>;
  lastCairnHudKeyRef: React.MutableRefObject<string>;
  setCairnHud: (v: CairnHudState) => void;
  vistasRef: React.MutableRefObject<Vista[]>;
  vistasKeyRef: React.MutableRefObject<string>;
  photographedVistaIdsRef: React.MutableRefObject<Set<string>>;
  lastVistaHudKeyRef: React.MutableRefObject<string>;
  setVistaHud: (v: VistaHudState) => void;
  onVistaPhoto: (vista: Vista) => void;
  trialTracksRef: React.MutableRefObject<TrialTrack[]>;
  trialTracksKeyRef: React.MutableRefObject<string>;
  trialRuntimeRef: React.MutableRefObject<TrialRuntime>;
  trialBestTimesRef: React.MutableRefObject<Record<string, number>>;
  lastTrialHudKeyRef: React.MutableRefObject<string>;
  setTrialHud: (v: TrialHudState) => void;
  onTrialEvent: (ev: NonNullable<TrialStepEvent>) => void;
  lavaTubesRef: React.MutableRefObject<LavaTube[]>;
  lavaTubesKeyRef: React.MutableRefObject<string>;
  tubeLootedIdsRef: React.MutableRefObject<Set<string>>;
  lastTubeHudKeyRef: React.MutableRefObject<string>;
  setTubeHud: (v: TubeHudState) => void;
  onEnterLavaTube: (tube: LavaTube) => void;
  /** Today's sky: twist and Phobos transit (re-rolled from the seed when the sol number changes). */
  solPlanRef: React.MutableRefObject<SolPlan>;
  /** isNewSol is false for the first roll after a load (nothing to announce). */
  onSolPlanChange: (plan: SolPlan, isNewSol: boolean) => void;
  phobosPhotoSolsRef: React.MutableRefObject<Set<number>>;
  lastSkyHudKeyRef: React.MutableRefObject<string>;
  setSkyHud: (v: SkyHudState) => void;
  onSkyMoment: (kind: 'transit_start' | 'blue_hour') => void;
  onPhobosPhoto: () => void;
  dustDevilsRef: React.MutableRefObject<DustDevilState>;
  /** A dust devil blew the rover's panels clean; charged is the battery % it gave back. */
  onDustDevilSweep: (charged: number) => void;
  canProbeCanyonRef: React.MutableRefObject<boolean>;
  solTimeRef: React.MutableRefObject<number>;
  sonarCooldownRef: React.MutableRefObject<number>;
  compassTimerRef: React.MutableRefObject<number>;
  sonarWaveRef: React.MutableRefObject<{
    active: boolean;
    x: number;
    y: number;
    radius: number;
    maxRadius: number;
  } | null>;
  cameraShakeRef: React.MutableRefObject<{ time: number; duration: number; intensity: number }>;
  setSprintEnergy: (v: number) => void;
  setNovaBubble: (v: { text: string; mood?: string } | null) => void;
  setDiscoveredLandmarkIds: (v: string[]) => void;
  setResearchPoints: (v: number) => void;
  setLandmarkToast: (v: { name: string; fact: string } | null) => void;
  setNearbyEquipment: (v: PlacedEquipment | null) => void;
  setIsNearShip: (v: boolean) => void;
  setIsNearSupplyDrop: (v: boolean) => void;
  setSupplyDropHud: (v: SupplyDropHudState | null) => void;
  setSupplyBoostHudSec: (v: number) => void;
  setStormHud: (v: DustStormHudState) => void;
  onStartStormWarning: () => void;
  onStartStormActive: () => void;
  onClearStorm: () => void;
  setNearbySample: (v: PlacedSample | null) => void;
  setNearbyMinorFind: (v: MinorFindItem | null) => void;
  setNearbyO2Cache: (v: O2CacheItem | null) => void;
  setCanProbeCanyon: (v: boolean) => void;
  setSolTimeDisplay: (v: SolTimeDisplay) => void;
  setSonarCooldown: (v: number) => void;
  triggerCameraShake: (intensity?: number, duration?: number) => void;
  triggerAutoSave: (force?: boolean) => void;
  triggerEquipmentInteract: (eq: PlacedEquipment) => void;
  triggerShipInteract: () => void;
  triggerSupplyDropCollect: () => void;
  triggerSpawnSupplyDrop: () => void;
  triggerExpireSupplyDrop: () => void;
  triggerSampleCollect: (s: PlacedSample) => void;
  triggerMinorFindCollect: (mf: MinorFindItem) => void;
  triggerO2CacheOpen: (cache: O2CacheItem) => void;
  onSurveyScanComplete: (site: SurveySiteItem) => void;
  onSurveyFootHint: (site: SurveySiteItem) => void;
  /** Called when a meteor shower warns, lands fragments, buries them or ends. */
  onMeteorStep: (res: MeteorStepResult) => void;
  triggerStorySpotDiscover: (spot: PlacedStorySpot) => void;
  triggerCanyonProbe: () => void;
  triggerSonarScan: () => void;
  onQuestEvent: (ev: QuestProgressEvent) => void;
}

export interface WorldUpdateResult {
  currentTileX: number;
  currentTileY: number;
  biomeType: string;
  camRenderX: number;
  camRenderY: number;
  /** Unrounded camera position (with shake). Moving sprites snap against this. */
  camRawX: number;
  camRawY: number;
  nearestActive: PlacedEquipment | null;
  droneRevealRadiusTiles: number;
}

type SuitOxygenParams = Pick<
  WorldUpdateParams,
  | 'oxygenRef'
  | 'upgradesRef'
  | 'relaxedModeRef'
  | 'isPaused'
  | 'isLaunching'
  | 'showEnding'
  | 'setNovaBubble'
  | 'novaBubbleTimerRef'
  | 'generalBubbleCooldownRef'
  | 'playTimeRef'
  | 'onOxygenDepleted'
  | 'lastOxygenHudKeyRef'
  | 'setOxygenHud'
>;

/** Suit O2 drain/refill, the 30% warning, critical beeps, soft-fail respawn and the O2 HUD (surface and lava tubes). */
export function stepSuitOxygen(
  p: SuitOxygenParams,
  s: {
    dt: number;
    inShipShelter: boolean;
    inWreckShelter: boolean;
    inOutpostShelter: boolean;
    isDrivingRover: boolean;
    isSprinting: boolean;
    inActiveStormExposed: boolean;
    isNight: boolean;
    isSheltered: boolean;
    lowWarningText: string;
  },
): void {
  const oxState = p.oxygenRef.current;
  const oxStep = stepOxygen(oxState, {
    dt: s.dt,
    isPaused: p.isPaused,
    isLaunching: p.isLaunching,
    showEnding: p.showEnding,
    relaxedMode: p.relaxedModeRef.current,
    o2TankLevel: getUpgradeLevel(p.upgradesRef.current, 'o2Tank'),
    inShipShelter: s.inShipShelter,
    inWreckShelter: s.inWreckShelter,
    inOutpostShelter: s.inOutpostShelter,
    isDrivingRover: s.isDrivingRover,
    isSprinting: s.isSprinting,
    inActiveStormExposed: s.inActiveStormExposed,
    isNight: s.isNight,
  });
  if (oxStep.justTriggeredLowWarning) {
    p.setNovaBubble({ text: s.lowWarningText, mood: 'warning' });
    p.novaBubbleTimerRef.current = 5.0;
    p.generalBubbleCooldownRef.current = 12.0;
    pushNovaEvent({
      atPlaySeconds: p.playTimeRef.current,
      type: 'oxygen_low',
      detail: `${oxStep.pct}% O2`,
    });
    sound.playLowOxygenChime();
  }
  if (oxStep.shouldPlayCriticalBeep) {
    sound.playLowOxygenChime();
  }
  if (oxStep.justRespawned) {
    p.onOxygenDepleted();
  }
  const nextOxygenHud = buildOxygenHudState(oxState, oxStep, p.relaxedModeRef.current, s.isSheltered);
  const alphaStep = oxState.isRespawning ? Math.round(nextOxygenHud.respawnAlpha * 20) : 0;
  const oxygenHudKey = `${nextOxygenHud.visible}|${nextOxygenHud.pct}|${nextOxygenHud.maxCapacity}|${nextOxygenHud.isLow}|${nextOxygenHud.isCritical}|${nextOxygenHud.isRefilling}|${nextOxygenHud.isSheltered}|${nextOxygenHud.isRespawning}|${alphaStep}`;
  if (oxygenHudKey !== p.lastOxygenHudKeyRef.current) {
    p.lastOxygenHudKeyRef.current = oxygenHudKey;
    p.setOxygenHud(nextOxygenHud);
  }
}

/** Advances the sol clock and the HUD time; announces nightfall only on the surface. */
export function advanceSolClock(
  p: Pick<
    WorldUpdateParams,
    | 'isPaused'
    | 'solTimeRef'
    | 'playTimeRef'
    | 'setSolTimeDisplay'
    | 'wasNightRef'
    | 'novaDialogueRef'
    | 'setNovaBubble'
    | 'novaBubbleTimerRef'
    | 'generalBubbleCooldownRef'
  >,
  dt: number,
  announceNightfall: boolean,
): void {
  if (p.isPaused) return;
  p.solTimeRef.current = (p.solTimeRef.current + dt / GAME_CONSTANTS.SOL.REAL_SECONDS) % 1.0;
  const solHour = p.solTimeRef.current * 24;
  const hours = Math.floor(solHour);
  const mins = Math.floor((solHour % 1) * 60);
  const timeStr = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const isNight =
    p.solTimeRef.current > GAME_CONSTANTS.SOL.NIGHT_AFTER || p.solTimeRef.current < GAME_CONSTANTS.SOL.NIGHT_BEFORE;
  const currentSolNumber = 1 + Math.floor(p.playTimeRef.current / GAME_CONSTANTS.SOL.REAL_SECONDS);
  p.setSolTimeDisplay({ sol: currentSolNumber, timeStr, isNight });
  if (announceNightfall && isNight && !p.wasNightRef.current && !p.novaDialogueRef.current) {
    p.setNovaBubble({
      text: 'Nightfall! Sweep your headlamp—frost & mineral glints shimmer in the beam (×2 finds!).',
      mood: 'curious',
    });
    p.novaBubbleTimerRef.current = 5.0;
    p.generalBubbleCooldownRef.current = 14.0;
  }
  p.wasNightRef.current = isNight;
}

export function updateWorldFrame(params: WorldUpdateParams): WorldUpdateResult {
  const {
    dt,
    time,
    player,
    nova,
    camera,
    cameraScale = 1,
    ship,
    world,
    collision,
    worldSeed,
    equipmentList,
    isPaused,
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
    onNovaTierUnlock,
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
    onShipVisit,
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
    meteorRef,
    weatherStationsRef,
    weatherStationsKeyRef,
    repairedWeatherStationIdsRef,
    weatherRepairRef,
    lastWeatherHudKeyRef,
    setWeatherHud,
    onWeatherRepairEvent,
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
    onVistaPhoto,
    trialTracksRef,
    trialTracksKeyRef,
    trialRuntimeRef,
    trialBestTimesRef,
    lastTrialHudKeyRef,
    setTrialHud,
    onTrialEvent,
    lavaTubesRef,
    lavaTubesKeyRef,
    tubeLootedIdsRef,
    lastTubeHudKeyRef,
    setTubeHud,
    onEnterLavaTube,
    solPlanRef,
    onSolPlanChange,
    phobosPhotoSolsRef,
    lastSkyHudKeyRef,
    setSkyHud,
    onSkyMoment,
    onPhobosPhoto,
    dustDevilsRef,
    onDustDevilSweep,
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
    onStartStormWarning,
    onStartStormActive,
    onClearStorm,
    setNearbySample,
    setNearbyMinorFind,
    setNearbyO2Cache,
    setCanProbeCanyon,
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
    onSurveyScanComplete,
    onSurveyFootHint,
    onMeteorStep,
    triggerStorySpotDiscover,
    triggerCanyonProbe,
    triggerSonarScan,
    onQuestEvent,
  } = params;

  const isMobileDevice = isCoarseOrMobileDevice();

  // ==========================================
  // 1. INPUT & PLAYER / SCOUT DRONE MOVEMENT
  // ==========================================
  let rawInputX = 0;
  let rawInputY = 0;
  if (!isPaused) {
    ({ inputX: rawInputX, inputY: rawInputY } = readMovementVector(heldKeysRef.current, touchStateRef.current));
  }

  const droneState = droneRef.current;
  const droneStep = stepScoutDrone(droneState, {
    dt,
    playerX: player.x,
    playerY: player.y,
    inputX: rawInputX,
    inputY: rawInputY,
    isPaused,
    upgrades: upgradesRef.current,
  });
  if (droneStep.justStartedReturn && !novaDialogueRef.current) {
    setNovaBubble({
      text: 'Scout drone battery low — returning automatically to suit dock.',
      mood: 'curious',
    });
    novaBubbleTimerRef.current = 4.0;
    generalBubbleCooldownRef.current = 10.0;
  }
  const isDroneFlying = droneState.phase === 'flying';
  const nextDroneHud = buildDroneHudState(droneState, upgradesRef.current, player.x, player.y);
  const hudKey = `${nextDroneHud.visible}|${nextDroneHud.phase}|${nextDroneHud.battery}|${nextDroneHud.timeLeftS}|${nextDroneHud.tetherDistTiles}`;
  if (hudKey !== lastDroneHudRef.current) {
    lastDroneHudRef.current = hudKey;
    setDroneHud(nextDroneHud);
  }

  const roverState = roverRef.current;
  const isDrivingRover = roverState.unlocked && roverState.isDriving && !isDroneFlying;
  const inputX = isDroneFlying || isDrivingRover ? 0 : rawInputX;
  const inputY = isDroneFlying || isDrivingRover ? 0 : rawInputY;

  const isMoving = inputX !== 0 || inputY !== 0;
  player.isMoving = isMoving;

  if (inputY > 0) player.facing = 'down';
  else if (inputY < 0) player.facing = 'up';
  else if (inputX < 0) player.facing = 'left';
  else if (inputX > 0) player.facing = 'right';

  const currentTileX = Math.floor(player.x / 16);
  const currentTileY = Math.floor(player.y / 16);
  const biomeType = world.getTileBiome(currentTileX, currentTileY);

  // Check Sprint / Thruster Boost
  const keys = heldKeysRef.current;
  const touch = touchStateRef.current;
  const wantsSprint = (keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.boost) && isMoving;
  let isSprinting = false;

  const isNightNowForSprint =
    solTimeRef.current > GAME_CONSTANTS.SOL.NIGHT_AFTER ||
    solTimeRef.current < GAME_CONSTANTS.SOL.NIGHT_BEFORE;
  const coldProfile = getColdResistanceProfile(getUpgradeLevel(upgradesRef.current, 'coldResist'));
  const stormResistLvl = getUpgradeLevel(upgradesRef.current, 'stormResist');
  const headlampLvl = getUpgradeLevel(upgradesRef.current, 'headlamp');
  const stormSlowWhenExposed = getStormSlowMultiplier(stormResistLvl);
  const stormPenaltyPct = Math.round((1 - stormSlowWhenExposed) * 100);

  if (wantsSprint && sprintEnergyRef.current > GAME_CONSTANTS.SPRINT.MIN_TO_START) {
    isSprinting = true;
    const jetpackLvl = getUpgradeLevel(upgradesRef.current, 'jetpack');
    const rawDrainRate = GAME_CONSTANTS.SPRINT.DRAIN_PER_S[jetpackLvl] ?? GAME_CONSTANTS.SPRINT.DRAIN_PER_S[0];
    const nightColdMult = isNightNowForSprint ? coldProfile.nightSprintDrainMult : 1.0;
    const drainRate = (supplyBoostTimerRef.current > 0 ? rawDrainRate * 0.45 : rawDrainRate) * nightColdMult;
    sprintEnergyRef.current = Math.max(0, sprintEnergyRef.current - dt * drainRate);
  } else {
    const regenRate = supplyBoostTimerRef.current > 0 ? 45 : GAME_CONSTANTS.SPRINT.REGEN_PER_S;
    sprintEnergyRef.current = Math.min(
      GAME_CONSTANTS.SPRINT.MAX,
      sprintEnergyRef.current + dt * regenRate,
    );
  }
  isSprintingRef.current = isSprinting;
  setSprintEnergy(Math.round(sprintEnergyRef.current));

  // Morale boost from Petting NOVA & Orbital Supply Boost
  if (moraleBoostTimerRef.current > 0) {
    moraleBoostTimerRef.current = Math.max(0, moraleBoostTimerRef.current - dt);
  }
  if (!isPaused && !isLaunching && !showEnding && supplyBoostTimerRef.current > 0) {
    supplyBoostTimerRef.current = Math.max(0, supplyBoostTimerRef.current - dt);
    const boostSec = Math.ceil(supplyBoostTimerRef.current);
    if (boostSec !== lastSupplyBoostSecRef.current) {
      lastSupplyBoostSecRef.current = boostSec;
      setSupplyBoostHudSec(boostSec);
    }
  }
  const moraleMult = moraleBoostTimerRef.current > 0 ? GAME_CONSTANTS.PET.SPEED_MULT : 1.0;
  const supplyMult = supplyBoostTimerRef.current > 0 ? GAME_CONSTANTS.SUPPLY_DROP.BOOST_SPEED_MULT : 1.0;
  const sprintMult = isSprinting ? GAME_CONSTANTS.SPRINT_MULT : 1.0;
  const biomeMult =
    biomeType === 'snow'
      ? coldProfile.snowSpeedMult
      : GAME_CONSTANTS.BIOME_SPEED[biomeType as keyof typeof GAME_CONSTANTS.BIOME_SPEED] ?? 1.0;

  // Dust storm lifecycle & shelter detection
  const inShipShelter = Math.hypot(player.x - ship.x, player.y - ship.y) <= GAME_CONSTANTS.DUST_STORM.SHIP_SHELTER_PX;
  let inWreckShelter = false;
  if (!inShipShelter) {
    for (let i = 0; i < equipmentList.length; i++) {
      const eq = equipmentList[i];
      if (Math.hypot(player.x - eq.worldX, player.y - eq.worldY) <= GAME_CONSTANTS.DUST_STORM.WRECK_SHELTER_PX) {
        inWreckShelter = true;
        break;
      }
    }
  }
  // Field outposts shelter, refill O2 and bank finds (not while driving: the rover has its own supply)
  const outposts = outpostsRef.current;
  const inOutpostShelter =
    !inShipShelter &&
    !isDrivingRover &&
    findOutpostNear(player.x, player.y, outposts, GAME_CONSTANTS.OUTPOST.SHELTER_PX) !== null;
  const isSheltered = inShipShelter || inWreckShelter || inOutpostShelter;
  const prevSheltered = isShelteredRef.current;
  isShelteredRef.current = isSheltered;

  if ((inShipShelter || inOutpostShelter) && !oxygenRef.current.isRespawning && !isPaused && !isLaunching && !showEnding) {
    onShipVisit();
  }

  // Outpost button state ([B] / OUTPOST): only shown when pressing it would do something
  const buildCtx: FieldBuildContext = {
    collision,
    world,
    shipTileX: Math.floor(ship.x / 16),
    shipTileY: Math.floor(ship.y / 16),
    stations: weatherStationsRef.current,
    vistas: vistasRef.current,
    outposts,
    cairns: cairnsRef.current,
    trialTracks: trialTracksRef.current,
    lavaTubes: lavaTubesRef.current,
  };
  const outpostAction = resolveOutpostAction({
    playerX: player.x,
    playerY: player.y,
    shipX: ship.x,
    shipY: ship.y,
    outposts,
    researchPoints: researchPointsRef.current,
    busy: isPaused || isDroneFlying || isDrivingRover || oxygenRef.current.isRespawning || isLaunching || showEnding,
    isTileOk: (tx, ty) => isOutpostTileOk(buildCtx, tx, ty),
  });
  const outpostPending = outpostConfirmRef.current;
  // Armed only while the pending confirm is for this exact action (stepping away re-arms on the next press)
  const outpostArmed =
    outpostPending !== null &&
    playTimeRef.current <= outpostPending.expiresAtS &&
    outpostPending.key === outpostActionKey(outpostAction);
  if (outpostPending && !outpostArmed) outpostConfirmRef.current = null;
  const outpostHud: OutpostHudState =
    outpostAction.kind === 'deploy'
      ? { mode: 'deploy', rp: outpostAction.cost, armed: outpostArmed, inShelter: inOutpostShelter }
      : outpostAction.kind === 'pack_up'
        ? { mode: 'pack_up', rp: outpostAction.refund, armed: outpostArmed, inShelter: inOutpostShelter }
        : { mode: 'hidden', rp: 0, armed: false, inShelter: inOutpostShelter };
  const outpostHudKey = `${outpostHud.mode}|${outpostHud.rp}|${outpostHud.armed}|${outpostHud.inShelter}`;
  if (outpostHudKey !== lastOutpostHudKeyRef.current) {
    lastOutpostHudKeyRef.current = outpostHudKey;
    setOutpostHud(outpostHud);
  }

  // Cairn button state ([C] / CAIRN): only shown when pressing it would do something
  const cairns = cairnsRef.current;
  const cairnAction = resolveCairnAction({
    playerX: player.x,
    playerY: player.y,
    shipX: ship.x,
    shipY: ship.y,
    cairns,
    busy: isPaused || isDroneFlying || isDrivingRover || oxygenRef.current.isRespawning || isLaunching || showEnding,
    isTileOk: (tx, ty) => isCairnTileOk(buildCtx, tx, ty),
  });
  const cairnHud: CairnHudState = {
    mode: cairnAction.kind === 'build' ? 'build' : cairnAction.kind === 'remove' ? 'remove' : 'hidden',
    count: cairns.length,
  };
  const cairnHudKey = `${cairnHud.mode}|${cairnHud.count}`;
  if (cairnHudKey !== lastCairnHudKeyRef.current) {
    lastCairnHudKeyRef.current = cairnHudKey;
    setCairnHud(cairnHud);
  }

  // Today's sky plan (sol twist, Phobos transit): same seed and sol, same sky
  const solNumber = 1 + Math.floor(playTimeRef.current / GAME_CONSTANTS.SOL.REAL_SECONDS);
  if (solPlanRef.current.sol !== solNumber) {
    const isNewSol = solPlanRef.current.sol > 0;
    solPlanRef.current = getSolPlan(String(worldSeed), solNumber);
    onSolPlanChange(solPlanRef.current, isNewSol);
  }
  const solPlan = solPlanRef.current;

  if (!isPaused && !isLaunching && !showEnding) {
    stormTimerRef.current = Math.max(0, stormTimerRef.current - dt);
    if (stormPhaseRef.current === 'clear') {
      stormIntensityRef.current = Math.max(0, stormIntensityRef.current - dt * 0.6);
      if (stormTimerRef.current <= 0) {
        // Calm sol: the storm waits (re-checked every few seconds until the sol changes)
        if (shouldHoldStorm(solPlan)) stormTimerRef.current = GAME_CONSTANTS.SKY.CALM_STORM_DELAY_S;
        else onStartStormWarning();
      }
    } else if (stormPhaseRef.current === 'warning') {
      stormIntensityRef.current = Math.min(0.22, stormIntensityRef.current + dt * 0.05);
      const sec = Math.ceil(stormTimerRef.current);
      if (sec !== lastStormHudSecRef.current) {
        lastStormHudSecRef.current = sec;
        setStormHud({ phase: 'warning', timeLeftS: sec, isSheltered });
      }
      if (stormTimerRef.current <= 0) {
        onStartStormActive();
      }
    } else if (stormPhaseRef.current === 'active') {
      stormIntensityRef.current = Math.min(1, stormIntensityRef.current + dt * 0.5);
      if (isSheltered && !stormQuestTriggeredRef.current) {
        stormQuestTriggeredRef.current = true;
        onQuestEvent({ trigger: 'storm_shelter' });
      }
      const sec = Math.ceil(stormTimerRef.current);
      if (sec !== lastStormHudSecRef.current || prevSheltered !== isSheltered) {
        lastStormHudSecRef.current = sec;
        setStormHud({ phase: 'active', timeLeftS: sec, isSheltered, penaltyPct: stormPenaltyPct });
      }
      // Spawn wind-blown Martian dust streaks (capped cleanly & respects Reduce Motion)
      const reduceM = isReduceMotionEnabled();
      const maxStormMotes = reduceM ? 3 : isMobileDevice ? 10 : 24;
      const spawnChance = reduceM ? 0.08 : isMobileDevice ? 0.35 : 0.65;
      if (Math.random() < spawnChance) {
        let stormMoteCount = 0;
        for (let i = 0; i < particlesRef.current.length; i++) {
          if (particlesRef.current[i].shape === 'circle') stormMoteCount++;
        }
        if (stormMoteCount < maxStormMotes) {
          particlesRef.current.push({
            x: player.x + 150 + (Math.random() - 0.5) * 60,
            y: player.y + (Math.random() - 0.5) * 180,
            vx: reduceM ? -35 : -130 - Math.random() * 60,
            vy: reduceM ? 6 : 22 + Math.random() * 18,
            alpha: reduceM ? 0.3 : 0.55,
            size: reduceM ? 2 : 1.6 + Math.random() * 1.6,
            color: 'rgba(251, 146, 60, 0.7)',
            life: 0,
            maxLife: reduceM ? 1.2 : 0.9,
            shape: 'circle',
          });
        }
      }
      if (stormTimerRef.current <= 0) {
        onClearStorm();
      }
    }
  }

  const stormSlowMult =
    stormPhaseRef.current === 'active' && !isSheltered ? stormSlowWhenExposed : 1.0;

  if (roverState.unlocked) {
    const roverStep = stepMarsRover(roverState, {
      dt,
      time,
      isPaused,
      isLaunching,
      showEnding,
      isNight: isNightNowForSprint,
      stormSlowMult,
      rechargeMult: getRoverRechargeMult(solPlan),
      inputX: isDroneFlying ? 0 : rawInputX,
      inputY: isDroneFlying ? 0 : rawInputY,
      collision,
      world,
    });

    if (roverState.isDriving && !isDroneFlying) {
      player.x = roverState.x;
      player.y = roverState.y;
      player.isMoving = false;
      nova.x = roverState.x;
      nova.y = roverState.y;
      nova.isMoving = false;
      nova.trail = [{ x: roverState.x, y: roverState.y, facing: player.facing }];
      if (Math.abs(roverStep.headingX) > Math.abs(roverStep.headingY)) {
        player.facing = roverStep.headingX >= 0 ? 'right' : 'left';
      } else {
        player.facing = roverStep.headingY >= 0 ? 'down' : 'up';
      }
      nova.facing = player.facing;

      if (roverStep.emitTrack && biomeType !== 'water') {
        footprintsRef.current.push({
          x: roverState.x,
          y: roverState.y,
          angle: roverState.angle,
          alpha: 0.52,
          type: 'rover_track',
          color: biomeType === 'desert' ? 'rgba(180, 83, 9, 0.36)' : 'rgba(124, 45, 18, 0.42)',
          lifetime: 4.5,
          maxLifetime: 4.5,
        });
      }

      if (roverStep.emitDust) {
        const rearX = roverState.x - roverStep.headingX * 8;
        const rearY = roverState.y - roverStep.headingY * 8;
        particlesRef.current.push({
          x: rearX + (Math.random() - 0.5) * 6,
          y: rearY + (Math.random() - 0.5) * 4,
          vx: -roverStep.headingX * 18 + (Math.random() - 0.5) * 14,
          vy: -roverStep.headingY * 18 + (Math.random() - 0.5) * 14 - 4,
          alpha: 0.6,
          size: 2.2 + Math.random() * 1.4,
          color: biomeType === 'desert' ? 'rgba(217, 119, 6, 0.6)' : 'rgba(194, 65, 12, 0.6)',
          life: 0,
          maxLife: 0.35 + Math.random() * 0.2,
          shape: 'circle',
        });
      }

      if (roverStep.hitSnowEdge && !roverSnowHintShownRef.current) {
        roverSnowHintShownRef.current = true;
        setNovaBubble({
          text: MARS_ROVER_CONSTANTS.SNOW_EXPLANATION,
          mood: 'warning',
        });
        novaBubbleTimerRef.current = 5.5;
        generalBubbleCooldownRef.current = 12.0;
      }
    } else if (roverStep.justDepleted) {
      const safeExit = findSafeDismountSpot(roverState, collision);
      player.x = safeExit.x;
      player.y = safeExit.y;
      player.isMoving = false;
      nova.x = safeExit.x - 16;
      nova.y = safeExit.y;
      nova.trail = [{ x: nova.x, y: nova.y, facing: player.facing }];
      sound.playMistake();
      pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'rover_depleted' });
      setNovaBubble({
        text: 'Rover battery depleted! Walking on foot — leave the buggy parked in daylight to recharge.',
        mood: 'warning',
      });
      novaBubbleTimerRef.current = 5.5;
      generalBubbleCooldownRef.current = 12.0;
    }
  }

  const nextRoverHud = buildRoverHudState(roverState, player.x, player.y, isNightNowForSprint);
  const roverHudKey = `${nextRoverHud.unlocked}|${nextRoverHud.isDriving}|${nextRoverHud.isNearRover}|${nextRoverHud.batteryPct}|${nextRoverHud.isRecharging}|${nextRoverHud.isDepleted}|${nextRoverHud.speedKmh}|${nextRoverHud.blockedBySnow}`;
  if (roverHudKey !== lastRoverHudRef.current) {
    lastRoverHudRef.current = roverHudKey;
    setRoverHud(nextRoverHud);
  }

  // Dust devils wander the hot daytime ground; driving through one blows the rover's panels clean
  const devilState = dustDevilsRef.current;
  stepDustDevils(devilState, {
    dt,
    blocked: isPaused || isLaunching || showEnding,
    twist: solPlan.twist,
    solTime: solTimeRef.current,
    stormClear: stormPhaseRef.current === 'clear',
    playerX: player.x,
    playerY: player.y,
  });
  if (roverState.unlocked && roverState.isDriving && !isPaused) {
    const devil = findDustDevilHit(devilState, roverState.x, roverState.y);
    if (devil) {
      devil.spent = true;
      const before = roverState.battery;
      roverState.battery = Math.min(MARS_ROVER_CONSTANTS.MAX_BATTERY, before + GAME_CONSTANTS.DUST_DEVIL.ROVER_CHARGE);
      onDustDevilSweep(Math.round(roverState.battery - before));
    }
  }

  // Phobos transit and blue sunset (outdoors only: the lava tube frame never gets here)
  const transitP = getTransitProgress(solPlan, solTimeRef.current);
  const transitPhotoTaken = phobosPhotoSolsRef.current.has(solPlan.sol);
  const blueHourNow = isBlueHour(solTimeRef.current);
  const canPhotographTransit =
    transitP !== null &&
    !transitPhotoTaken &&
    stormPhaseRef.current === 'clear' &&
    !isDroneFlying &&
    !oxygenRef.current.isRespawning;
  const skyHud: SkyHudState = {
    twist: solPlan.twist,
    transit:
      transitP === null ? 'none' : transitPhotoTaken ? 'done' : canPhotographTransit ? 'available' : 'blocked',
    transitProgress: transitP === null ? 0 : Math.round(transitP * 20) / 20,
    blueHour: blueHourNow,
  };
  const prevSkyKey = lastSkyHudKeyRef.current;
  const nextSkyKey = skyHudKey(skyHud);
  if (nextSkyKey !== prevSkyKey) {
    lastSkyHudKeyRef.current = nextSkyKey;
    setSkyHud(skyHud);
    const [, prevTransit, , prevBlue] = prevSkyKey.split('|');
    if (!isPaused && prevSkyKey !== '' && skyHud.transit !== 'none' && skyHud.transit !== 'done' && prevTransit === 'none') {
      onSkyMoment('transit_start');
    }
    if (!isPaused && prevSkyKey !== '' && blueHourNow && prevBlue === 'false') onSkyMoment('blue_hour');
  }

  // Suit Oxygen (O2) drain, shelters, rover/ship refills, alerts & soft-fail respawn
  const oxState = oxygenRef.current;
  stepSuitOxygen(params, {
    dt,
    inShipShelter,
    inWreckShelter,
    inOutpostShelter,
    isDrivingRover: Boolean(roverState.unlocked && roverState.isDriving),
    isSprinting,
    inActiveStormExposed: stormPhaseRef.current === 'active' && !isSheltered,
    isNight: isNightNowForSprint,
    isSheltered,
    lowWarningText:
      outposts.length > 0
        ? 'Suit oxygen at 30%! Head back to the ship, one of our outposts, or your rover soon.'
        : 'Suit oxygen at 30%! Head back to the ship, a wreck shelter, or your rover soon.',
  });

  const baseSpeed = GAME_CONSTANTS.WALK_SPEED * biomeMult * sprintMult * moraleMult * supplyMult * stormSlowMult;

  if (isMoving && !isPaused && !oxState.isRespawning) {
    const scaled = scaleAnalogMovement(inputX, inputY);
    const vx = scaled.x * baseSpeed * dt;
    const vy = scaled.y * baseSpeed * dt;

    const moveResult = collision.resolveMovement(player.x, player.y, vx, vy, 6, 4);
    player.x = moveResult.x;
    player.y = moveResult.y;

    if (isSprinting) {
      const reduceMotion = isReduceMotionEnabled();
      boostSoundCooldownRef.current -= dt;
      if (boostSoundCooldownRef.current <= 0) {
        sound.playJetpackBoost();
        boostSoundCooldownRef.current = 0.28;
      }

      const fx = player.facing === 'left' ? player.x + 8 : player.facing === 'right' ? player.x - 8 : player.x;
      const fy = player.facing === 'up' ? player.y + 2 : player.y - 14;
      if (!reduceMotion || Math.random() < 0.25) {
        particlesRef.current.push({
          x: fx + (Math.random() - 0.5) * 6,
          y: fy + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * 20,
          vy: Math.random() * 20 + 10,
          alpha: 0.9,
          size: 2.5,
          color: Math.random() > 0.4 ? '#38bdf8' : '#f97316',
          life: 0,
          maxLife: 0.25,
          shape: 'spark',
        });
      }

      const dustChance = reduceMotion ? 0.15 : 0.65;
      const dustLimit = reduceMotion ? 2 : isMobileDevice ? 8 : Infinity;
      if (Math.random() < dustChance) {
        const currentDustPuffs = Number.isFinite(dustLimit)
          ? particlesRef.current.filter((p) => p.shape === 'circle').length
          : 0;
        if (currentDustPuffs < dustLimit) {
          const dustColor =
            biomeType === 'snow'
              ? 'rgba(226, 232, 240, 0.65)'
              : biomeType === 'desert'
                ? 'rgba(217, 119, 6, 0.65)'
                : biomeType === 'grassland'
                  ? 'rgba(180, 83, 9, 0.55)'
                  : 'rgba(194, 65, 12, 0.65)';
          const puffAngle = Math.random() * Math.PI * 2;
          const puffSpeed = 10 + Math.random() * 22;
          particlesRef.current.push({
            x: player.x + (Math.random() - 0.5) * 8,
            y: player.y + 2 + (Math.random() - 0.5) * 4,
            vx: Math.cos(puffAngle) * puffSpeed,
            vy: Math.sin(puffAngle) * puffSpeed * 0.4 - 3,
            alpha: 0.65,
            size: 2.2 + Math.random() * 1.8,
            color: dustColor,
            life: 0,
            maxLife: 0.35 + Math.random() * 0.25,
            shape: 'circle',
          });
        }
      }
    }

    player.walkFrame += dt * (isSprinting ? 12 : 8);
    player.stepTimer += dt;
    const stepInterval = isSprinting ? 0.22 : 0.35;

    if (player.stepTimer >= stepInterval) {
      player.stepTimer = 0;
      const distToShip = Math.hypot(player.x - ship.x, player.y - ship.y);
      if (distToShip < 36) {
        sound.playFootstep('metal');
      } else if (biomeType === 'desert') {
        sound.playFootstep('sand');
      } else if (biomeType === 'snow') {
        sound.playFootstep('snow');
      } else if (biomeType === 'grassland') {
        sound.playFootstep('grass');
      } else {
        sound.playFootstep('regolith');
      }

      if (biomeType !== 'water') {
        const fpColor =
          biomeType === 'snow'
            ? 'rgba(148, 163, 184, 0.45)'
            : biomeType === 'desert'
              ? 'rgba(180, 83, 9, 0.35)'
              : biomeType === 'grassland'
                ? 'rgba(113, 41, 13, 0.42)'
                : 'rgba(124, 45, 18, 0.4)';
        footprintsRef.current.push({
          x: player.x,
          y: player.y,
          angle:
            player.facing === 'right'
              ? 0
              : player.facing === 'down'
                ? Math.PI / 2
                : player.facing === 'left'
                  ? Math.PI
                  : -Math.PI / 2,
          alpha: 0.6,
          type: 'boot',
          color: fpColor,
          lifetime: 4.0,
          maxLifetime: 4.0,
        });
        const maxFp = isMobileDevice ? 12 : 200;
        while (footprintsRef.current.length > maxFp) {
          footprintsRef.current.shift();
        }
      }
    }

    const lastTrail = nova.trail[nova.trail.length - 1];
    if (!lastTrail || Math.hypot(player.x - lastTrail.x, player.y - lastTrail.y) > 4) {
      nova.trail.push({ x: player.x, y: player.y, facing: player.facing });
      if (nova.trail.length > 30) {
        nova.trail.shift();
      }
    }
  }

  if (!isPaused && !isLaunching && !showEnding) {
    sound.startBiomeWind(biomeType);
  }

  const currentCx = Math.floor(currentTileX / 32);
  const currentCy = Math.floor(currentTileY / 32);
  world.cleanupDistantChunks(currentCx, currentCy, 4);

  // ==========================================
  // 2. NOVA COMPANION AI BRAIN & FOLLOWING LOGIC
  // ==========================================
  const isNightForNova =
    solTimeRef.current > GAME_CONSTANTS.SOL.NIGHT_AFTER ||
    solTimeRef.current < GAME_CONSTANTS.SOL.NIGHT_BEFORE;
  const reduceMotionForNova = isReduceMotionEnabled();
  const brain = novaBrainRef.current;
  const novaTier = getNovaTier(brain.bond);
  const headlampLvlForNova = getUpgradeLevel(upgradesRef.current, 'headlamp');

  let digCandidate = null;
  if (
    novaTier >= 1 &&
    brain.digCooldownS <= 0 &&
    (brain.behaviour === 'follow' || brain.behaviour === 'sitting') &&
    !isDroneFlying &&
    !roverState.isDriving
  ) {
    _scratchDigPool.length = 0;
    for (let cy = currentCy - 1; cy <= currentCy + 1; cy++) {
      for (let cx = currentCx - 1; cx <= currentCx + 1; cx++) {
        const chunkList = world.getChunk(cx, cy).minorFinds;
        for (let k = 0; k < chunkList.length; k++) {
          _scratchDigPool.push(chunkList[k]);
        }
      }
    }
    digCandidate = findEligibleDigTarget(
      player.x,
      player.y,
      _scratchDigPool,
      collectedMinorFindIdsRef.current,
      isNightForNova,
      (fx, fy) => isIlluminatedByBeam(fx, fy, player, nova, headlampLvlForNova),
    );
  }

  let fetchCandidate: FetchCandidate | null = null;
  if (
    novaTier >= 3 &&
    brain.fetchCooldownS <= 0 &&
    brain.behaviour !== 'fetching_out' &&
    brain.behaviour !== 'fetching_back' &&
    !isDroneFlying &&
    !roverState.isDriving
  ) {
    _scratchFetchPool.length = 0;
    const samples = samplesListRef.current;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (collectedSamplesRef.current.includes(s.id)) continue;
      if (Math.hypot(s.worldX - player.x, s.worldY - player.y) <= GAME_CONSTANTS.NOVA.FETCH_MAX_DIST_PX) {
        _scratchFetchPool.push({
          kind: 'sample',
          id: s.id,
          x: s.worldX,
          y: s.worldY,
          label: s.def.name,
          isVisible: true,
        });
      }
    }
    for (let cy = currentCy - 1; cy <= currentCy + 1; cy++) {
      for (let cx = currentCx - 1; cx <= currentCx + 1; cx++) {
        const mfList = world.getChunk(cx, cy).minorFinds;
        for (let i = 0; i < mfList.length; i++) {
          const mf = mfList[i];
          if (collectedMinorFindIdsRef.current.has(mf.id)) continue;
          if (Math.hypot(mf.worldX - player.x, mf.worldY - player.y) <= GAME_CONSTANTS.NOVA.FETCH_MAX_DIST_PX) {
            _scratchFetchPool.push({
              kind: 'minorFind',
              id: mf.id,
              x: mf.worldX,
              y: mf.worldY,
              label: 'Field Find',
              nightOnly: mf.nightOnly,
              isVisible: !mf.nightOnly || isNightForNova,
            });
          }
        }
      }
    }
    fetchCandidate = findEligibleFetchTarget(player.x, player.y, _scratchFetchPool, isNightForNova);
  }
  novaFetchCandidateRef.current = fetchCandidate;

  const dustDevilLm = landmarksListRef.current.find((lm) => lm.id === 'dust_devil');
  const { intents: novaIntents } = stepNovaBrain(
    brain,
    {
      playerX: player.x,
      playerY: player.y,
      playerIsMoving: isMoving,
      novaX: nova.x,
      novaY: nova.y,
      shipX: ship.x,
      shipY: ship.y,
      isNight: isNightForNova,
      isPaused,
      isLaunching,
      showEnding,
      isDroneFlying,
      isDrivingRover: roverState.isDriving,
      reduceMotion: reduceMotionForNova,
      stormPhase: stormPhaseRef.current,
      stormTimerS: stormTimerRef.current,
      dustDevilPos: dustDevilLm ? { x: dustDevilLm.worldX, y: dustDevilLm.worldY } : null,
      digCandidate,
      fetchCandidate,
    },
    dt,
  );

  nova.behaviour = brain.behaviour;
  nova.earPerk = novaIntents.earPerk;
  nova.earFlick = novaIntents.earFlick;
  nova.carryingItem = novaIntents.carryingItem;

  if (novaIntents.tierUnlocks.length > 0) {
    onNovaTierUnlock(novaIntents.tierUnlocks);
  }
  if (novaIntents.playHazardChirp) {
    sound.playNovaAlertChirp();
    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'nova_hazard_warn',
      detail: stormPhaseRef.current === 'warning' ? 'dust storm inbound' : 'dust devil nearby',
    });
  }
  if (novaIntents.bubble && !novaDialogueRef.current) {
    setNovaBubble({ text: novaIntents.bubble.text, mood: novaIntents.bubble.mood });
    novaBubbleTimerRef.current = novaIntents.bubble.durationS;
    generalBubbleCooldownRef.current = 10.0;
  }
  if (novaIntents.faceTarget) {
    const fdx = novaIntents.faceTarget.x - nova.x;
    const fdy = novaIntents.faceTarget.y - nova.y;
    if (Math.abs(fdx) > Math.abs(fdy)) {
      nova.facing = fdx >= 0 ? 'right' : 'left';
    } else {
      nova.facing = fdy >= 0 ? 'down' : 'up';
    }
  }
  if (novaIntents.spawnDigParticles) {
    const dxBase = novaIntents.spawnDigParticles.x;
    const dyBase = novaIntents.spawnDigParticles.y;
    for (let i = 0; i < 4; i++) {
      particlesRef.current.push({
        x: dxBase + (Math.random() - 0.5) * 10,
        y: dyBase + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 28,
        vy: -16 - Math.random() * 18,
        alpha: 0.78,
        size: 2.0,
        color: 'rgba(180, 83, 9, 0.85)',
        life: 0,
        maxLife: 0.38,
        shape: 'circle',
      });
    }
  }
  if (novaIntents.collectFetchTarget) {
    const targetInfo = novaIntents.collectFetchTarget;
    if (targetInfo.kind === 'sample') {
      const sample = samplesListRef.current.find((s) => s.id === targetInfo.id);
      if (sample && !collectedSamplesRef.current.includes(sample.id)) {
        triggerSampleCollect(sample);
        pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'nova_fetch', detail: sample.def.name });
      }
    } else {
      const tx = Math.floor(targetInfo.x / 16);
      const ty = Math.floor(targetInfo.y / 16);
      const cx = Math.floor(tx / 32);
      const cy = Math.floor(ty / 32);
      const mf = world.getChunk(cx, cy).minorFinds.find((m) => m.id === targetInfo.id);
      if (mf && !collectedMinorFindIdsRef.current.has(mf.id)) {
        triggerMinorFindCollect(mf);
        pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'nova_fetch', detail: targetInfo.label });
      }
    }
  }

  const nextNovaHud = novaIntents.hudSnapshot;
  const novaHudKey = `${nextNovaHud.bond}|${nextNovaHud.tier}|${nextNovaHud.behaviour}|${nextNovaHud.fetchUnlocked}|${nextNovaHud.fetchAvailable}|${nextNovaHud.fetchCooldownS}|${nextNovaHud.fetchTargetLabel}|${nextNovaHud.isNervousAtNight}`;
  if (novaHudKey !== lastNovaHudRef.current) {
    lastNovaHudRef.current = novaHudKey;
    setNovaHud(nextNovaHud);
  }

  const distToPlayer = Math.hypot(player.x - nova.x, player.y - nova.y);
  const isFetchingNow = brain.behaviour === 'fetching_out' || brain.behaviour === 'fetching_back';

  if (player.isMoving && !isFetchingNow) {
    const lastPoint = nova.trail[nova.trail.length - 1];
    if (!lastPoint || Math.hypot(player.x - lastPoint.x, player.y - lastPoint.y) >= 6) {
      nova.trail.push({ x: player.x, y: player.y, facing: player.facing });
      if (nova.trail.length > 25) {
        nova.trail.shift();
      }
    }
  }

  const tightFollow = novaIntents.followRestGapPx < 20;
  const FOLLOW_START_DIST = tightFollow ? 18 : 28;
  const FOLLOW_STOP_DIST = tightFollow ? 12 : 18;

  if (!isPaused && !roverState.isDriving) {
    if (novaIntents.trotTo) {
      const trot = novaIntents.trotTo;
      const tdx = trot.x - nova.x;
      const tdy = trot.y - nova.y;
      const tDist = Math.hypot(tdx, tdy);
      if (tDist > trot.arriveDist * 0.4) {
        nova.isMoving = true;
        const step = Math.min(tDist, trot.speed * dt);
        nova.x += (tdx / tDist) * step;
        nova.y += (tdy / tDist) * step;
        nova.walkFrame += (step / 78) * 6.5;
        const absX = Math.abs(tdx);
        const absY = Math.abs(tdy);
        if (absX > absY * 1.3) {
          nova.facing = tdx >= 0 ? 'right' : 'left';
        } else if (absY > absX * 1.3) {
          nova.facing = tdy >= 0 ? 'down' : 'up';
        }
        // Empty, not NOVA's own position: when the trot ends, following falls back
        // to the player instead of a target NOVA is already standing on.
        nova.trail = [];
      } else {
        nova.isMoving = false;
        nova.walkFrame = 0;
      }
    } else if (!isFetchingNow && distToPlayer > 120) {
      nova.x = player.x - 20;
      nova.y = player.y;
      nova.trail = [{ x: nova.x, y: nova.y, facing: player.facing }];
      nova.isMoving = false;
    } else if (
      brain.behaviour !== 'sitting' &&
      brain.behaviour !== 'digging_sit' &&
      brain.behaviour !== 'digging_action' &&
      (nova.isMoving ? distToPlayer > FOLLOW_STOP_DIST : distToPlayer > FOLLOW_START_DIST)
    ) {
      nova.isMoving = true;

      while (nova.trail.length > 1 && Math.hypot(nova.trail[0].x - nova.x, nova.trail[0].y - nova.y) < 6) {
        nova.trail.shift();
      }

      const target = nova.trail.length > 0 ? nova.trail[0] : player;
      const tdx = target.x - nova.x;
      const tdy = target.y - nova.y;
      const tDist = Math.hypot(tdx, tdy);

      if (tDist > 0.5) {
        const playerSpeed = isMoving && !isPaused ? baseSpeed : 0;
        const followSpeed = novaFollowSpeed(distToPlayer, playerSpeed, novaIntents.followRestGapPx);
        const step = Math.min(tDist, followSpeed * dt);
        nova.x += (tdx / tDist) * step;
        nova.y += (tdy / tDist) * step;

        const absX = Math.abs(tdx);
        const absY = Math.abs(tdy);
        const isHoriz = nova.facing === 'left' || nova.facing === 'right';

        if (isHoriz) {
          if (absY > absX * 1.35 && absY > 1.5) {
            nova.facing = tdy > 0 ? 'down' : 'up';
          } else if (absX > 0.5) {
            nova.facing = tdx > 0 ? 'right' : 'left';
          }
        } else {
          if (absX > absY * 1.35 && absX > 1.5) {
            nova.facing = tdx > 0 ? 'right' : 'left';
          } else if (absY > 0.5) {
            nova.facing = tdy > 0 ? 'down' : 'up';
          }
        }

        // Leg cycle keeps pace with how far the cat actually moved this frame.
        nova.walkFrame += (step / 78) * 6.5;

        if (Math.random() < 0.22 && biomeType !== 'water') {
          const fpColor =
            biomeType === 'snow'
              ? 'rgba(148, 163, 184, 0.35)'
              : biomeType === 'desert'
                ? 'rgba(180, 83, 9, 0.28)'
                : biomeType === 'grassland'
                  ? 'rgba(113, 41, 13, 0.32)'
                  : 'rgba(124, 45, 18, 0.3)';
          footprintsRef.current.push({
            x: nova.x,
            y: nova.y,
            angle: 0,
            alpha: 0.45,
            type: 'paw',
            color: fpColor,
            lifetime: 4.0,
            maxLifetime: 4.0,
          });
          const maxFp = isMobileDevice ? 12 : 200;
          while (footprintsRef.current.length > maxFp) {
            footprintsRef.current.shift();
          }
        }
      }
    } else {
      nova.isMoving = false;
      nova.walkFrame = 0;
      if (nova.trail.length > 2) {
        nova.trail = nova.trail.slice(-2);
      }

      if (
        brain.behaviour === 'follow' &&
        novaTrotTargetRef.current &&
        novaTrotTargetRef.current.timer > 0
      ) {
        const trot = novaTrotTargetRef.current;
        trot.timer -= dt;
        const tdx = trot.x - nova.x;
        const tdy = trot.y - nova.y;
        const tDist = Math.hypot(tdx, tdy);
        if (tDist > 2) {
          nova.isMoving = true;
          nova.walkFrame += dt * 6.0;
          nova.x += (tdx / tDist) * Math.min(tDist, 35 * dt);
          nova.y += (tdy / tDist) * Math.min(tDist, 35 * dt);
          const absX = Math.abs(tdx);
          const absY = Math.abs(tdy);
          if (absX > absY * 1.3) {
            nova.facing = tdx > 0 ? 'right' : 'left';
          } else if (absY > absX * 1.3) {
            nova.facing = tdy > 0 ? 'down' : 'up';
          }
        } else {
          novaTrotTargetRef.current = null;
        }
      }
    }
  }

  // Decrement bubble and cooldown timers
  if (novaBubbleTimerRef.current > 0 && !novaDialogueRef.current) {
    novaBubbleTimerRef.current -= dt;
    if (novaBubbleTimerRef.current <= 0) {
      setNovaBubble(null);
    }
  }
  if (sampleBubbleCooldownRef.current > 0 && !novaDialogueRef.current) sampleBubbleCooldownRef.current -= dt;
  if (generalBubbleCooldownRef.current > 0 && !novaDialogueRef.current) generalBubbleCooldownRef.current -= dt;
  if (sampleGlintTimerRef.current > 0) sampleGlintTimerRef.current -= dt;

  // Clear pending biome-comment bubble on large teleport / jump
  if (lastPlayerTileRef.current) {
    const dTilesX = Math.abs(currentTileX - lastPlayerTileRef.current.x);
    const dTilesY = Math.abs(currentTileY - lastPlayerTileRef.current.y);
    if (dTilesX > 10 || dTilesY > 10) {
      setNovaBubble(null);
      novaBubbleTimerRef.current = 0;
    }
  }
  lastPlayerTileRef.current = { x: currentTileX, y: currentTileY };

  // Nova trot toward nearby uncollected sample
  if (sampleBubbleCooldownRef.current <= 0 && !isPaused && !novaDialogueRef.current) {
    const samples = samplesListRef.current;
    let nearSample: PlacedSample | null = null;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (collectedSamplesRef.current.includes(s.id)) continue;
      if (Math.hypot(player.x - s.worldX, player.y - s.worldY) <= 320) {
        nearSample = s;
        break;
      }
    }
    if (nearSample) {
      const angle = Math.atan2(nearSample.worldY - nova.y, nearSample.worldX - nova.x);
      novaTrotTargetRef.current = {
        x: nova.x + Math.cos(angle) * 36,
        y: nova.y + Math.sin(angle) * 36,
        timer: 1.5,
      };
      setNovaBubble({
        text: '? Chirp! Mineral glint detected nearby...',
        mood: 'curious',
      });
      novaBubbleTimerRef.current = 4.0;
      sampleBubbleCooldownRef.current = 25.0;
      generalBubbleCooldownRef.current = 15.0;
      sound.playHover();
    }
  }

  // One-line comment on entering a new biome
  if (!visitedBiomesRef.current.has(biomeType)) {
    visitedBiomesRef.current.add(biomeType);
    if (biomeType !== 'water') {
      const distinctLand = Array.from(visitedBiomesRef.current).filter((b) => b !== 'water').length;
      onQuestEvent({
        trigger: 'biome_visit',
        biome: biomeType as BiomeType,
        distinctBiomesCount: distinctLand,
      });
    }
    if (visitedBiomesRef.current.size > 1 && generalBubbleCooldownRef.current <= 0) {
      const biomeMsgs: Record<string, string> = {
        desert: 'Vast dunes detected. Sand might slow our stride.',
        snow: 'Subsurface polar frost detected. Extreme cold ahead!',
        grassland: "Grass? Real Mars has none! Our game's a bit pretend.",
        rocky: 'Regolith plains detected. High concentration of minerals.',
      };
      const msg = biomeMsgs[biomeType];
      if (msg) {
        setNovaBubble({ text: msg, mood: 'curious' });
        novaBubbleTimerRef.current = 4.0;
        generalBubbleCooldownRef.current = 15.0;
      }
    }
  }

  // One-line comment on approaching an undiscovered wreck
  if (generalBubbleCooldownRef.current <= 0 && !isPaused) {
    for (let i = 0; i < equipmentList.length; i++) {
      const eq = equipmentList[i];
      if (completedRef.current.includes(eq.def.id)) continue;
      if (approachedWrecksRef.current.has(eq.def.id)) continue;
      if (Math.hypot(player.x - eq.worldX, player.y - eq.worldY) <= 96) {
        approachedWrecksRef.current.add(eq.def.id);
        setNovaBubble({
          text: "Historical telemetry locked! Let's inspect the rover.",
          mood: 'curious',
        });
        novaBubbleTimerRef.current = 4.0;
        generalBubbleCooldownRef.current = 15.0;
        break;
      }
    }
  }

  // Slow-moving dust devil animation drift
  const dustDevil = landmarksListRef.current.find((lm) => lm.id === 'dust_devil') as
    | (PlacedLandmark & { baseWorldX?: number; baseWorldY?: number })
    | undefined;
  if (dustDevil) {
    if (dustDevil.baseWorldX === undefined || dustDevil.baseWorldY === undefined) {
      dustDevil.baseWorldX = dustDevil.worldX;
      dustDevil.baseWorldY = dustDevil.worldY;
    }
    dustDevil.worldX = dustDevil.baseWorldX + Math.sin(time * 0.0006) * 36;
    dustDevil.worldY = dustDevil.baseWorldY + Math.cos(time * 0.0004) * 28;
  }

  // Landmark Discovery Check
  if (!isPaused) {
    const landmarks = landmarksListRef.current;
    for (let lIdx = 0; lIdx < landmarks.length; lIdx++) {
      const lm = landmarks[lIdx];
      if (discoveredLandmarksRef.current.includes(lm.id)) continue;
      if (Math.hypot(player.x - lm.worldX, player.y - lm.worldY) <= 80) {
        const nextDiscovered = [...discoveredLandmarksRef.current, lm.id];
        discoveredLandmarksRef.current = nextDiscovered;
        setDiscoveredLandmarkIds(nextDiscovered);

        const nextRP = researchPointsRef.current + GAME_CONSTANTS.RP.LANDMARK;
        researchPointsRef.current = nextRP;
        setResearchPoints(nextRP);

        pushNovaEvent({
          atPlaySeconds: playTimeRef.current,
          type: 'landmark_discovered',
          detail: `${lm.def.name} (+${GAME_CONSTANTS.RP.LANDMARK} RP)`,
        });

        setLandmarkToast({
          name: lm.def.name,
          fact: lm.def.scienceFact,
        });
        setTimeout(() => {
          setLandmarkToast(null);
        }, 5000);

        const novaLines: Record<string, string> = {
          canyon_rim: 'Dizzying abyss... watch your step near the chasm edge!',
          shield_volcano: 'Ancient basalt caldera ahead. Low slopes, colossal scale.',
          river_delta: 'Branching channels! Ancient river systems once flowed here.',
          ice_cave: 'Subzero glacial cavern archway. Watch for falling icicles!',
          dust_devil: 'Spinning thermal dust vortex! Keep your visor seal tight.',
        };
        setNovaBubble({
          text: novaLines[lm.id] || `Fascinating Martian geology: ${lm.def.name}!`,
          mood: 'celebrate',
        });
        novaBubbleTimerRef.current = 4.5;
        generalBubbleCooldownRef.current = 15.0;

        sound.playLandmarkDiscovery();
        triggerCameraShake(3.5, 0.28);
        const isNightNow =
          solTimeRef.current > GAME_CONSTANTS.SOL.NIGHT_AFTER ||
          solTimeRef.current < GAME_CONSTANTS.SOL.NIGHT_BEFORE;
        onQuestEvent({ trigger: 'landmark', isNight: isNightNow });
        triggerAutoSave(true);
        break;
      }
    }
  }

  // Story Spot Discovery Check (auto-discover within 42px)
  if (!isPaused) {
    const spots = storySpotsListRef.current;
    for (let sIdx = 0; sIdx < spots.length; sIdx++) {
      const spot = spots[sIdx];
      if (discoveredStorySpotIdsRef.current.includes(spot.id)) continue;
      if (Math.hypot(player.x - spot.worldX, player.y - (spot.worldY - 6)) <= 42) {
        triggerStorySpotDiscover(spot);
        break;
      }
    }
  }

  // ==========================================
  // 3. PROXIMITY CHECK TO EQUIPMENT, SHIP & SAMPLES
  // ==========================================
  let nearestActive: PlacedEquipment | null = null;
  let minDistance = 34;
  for (let i = 0; i < equipmentList.length; i++) {
    const eq = equipmentList[i];
    if (completedRef.current.includes(eq.def.id)) continue;
    const dist = Math.hypot(player.x - eq.worldX, player.y - eq.worldY);
    if (dist < minDistance) {
      minDistance = dist;
      nearestActive = eq;
    }
  }
  setNearbyEquipment(nearestActive);
  nearbyEquipmentRef.current = nearestActive;

  const distToShip = Math.hypot(player.x - ship.x, player.y - ship.y);
  const nearShip = distToShip < 55;
  setIsNearShip(nearShip);
  isNearShipRef.current = nearShip;

  const samplesList = samplesListRef.current;
  let nearestSample: PlacedSample | null = null;
  let minSampleDist = 28;
  for (let i = 0; i < samplesList.length; i++) {
    const s = samplesList[i];
    if (collectedSamplesRef.current.includes(s.id)) continue;
    const dist = Math.hypot(player.x - s.worldX, player.y - s.worldY);
    if (dist < minSampleDist) {
      minSampleDist = dist;
      nearestSample = s;
    }
  }
  setNearbySample(nearestSample);
  nearbySampleRef.current = nearestSample;

  // Weather stations: placed once per world/ship position, kept clear of finds, caches and samples
  const wxCfg = GAME_CONSTANTS.WEATHER_STATION;
  const wxShipTileX = Math.floor(ship.x / 16);
  const wxShipTileY = Math.floor(ship.y / 16);
  const wxKey = `${worldSeed}_${wxShipTileX}_${wxShipTileY}`;
  if (weatherStationsKeyRef.current !== wxKey && (ship.x !== 0 || ship.y !== 0)) {
    weatherStationsKeyRef.current = wxKey;
    weatherStationsRef.current = placeWeatherStations({
      seed: String(worldSeed),
      shipTileX: wxShipTileX,
      shipTileY: wxShipTileY,
      factCount: WEATHER_FACTS.length,
      isTileOk: (tx, ty) =>
        collision.isTileWalkable(tx, ty) &&
        !world.isExcludedForMinorFind(tx, ty) &&
        Math.hypot(tx - wxShipTileX, ty - wxShipTileY) <= PLAY_RADIUS_TILES &&
        !hasMinorFindNear(world, tx, ty, wxCfg.CLEARANCE_TILES) &&
        !samplesList.some((s) => Math.hypot(s.worldX / 16 - (tx + 0.5), s.worldY / 16 - (ty + 0.5)) < wxCfg.CLEARANCE_TILES + 1),
    });
  }
  const wxStations = weatherStationsRef.current;
  const wxRepaired = repairedWeatherStationIdsRef.current;

  // Vistas (photo spots): placed once per world/ship position, after the stations so they keep clear of them
  const vistaCfg = GAME_CONSTANTS.VISTA;
  if (vistasKeyRef.current !== wxKey && (ship.x !== 0 || ship.y !== 0)) {
    vistasKeyRef.current = wxKey;
    vistasRef.current = placeVistas({
      seed: String(worldSeed),
      shipTileX: wxShipTileX,
      shipTileY: wxShipTileY,
      factCount: VISTA_FACTS.length,
      isTileOk: (tx, ty) =>
        collision.isTileWalkable(tx, ty) &&
        !world.isExcludedForMinorFind(tx, ty) &&
        Math.hypot(tx - wxShipTileX, ty - wxShipTileY) <= PLAY_RADIUS_TILES &&
        !hasMinorFindNear(world, tx, ty, vistaCfg.CLEARANCE_TILES) &&
        !isNearStationTile(tx, ty, wxStations, wxCfg.MIN_SPACING_TILES / 2) &&
        !samplesList.some((s) => Math.hypot(s.worldX / 16 - (tx + 0.5), s.worldY / 16 - (ty + 0.5)) < vistaCfg.CLEARANCE_TILES + 1),
    });
  }
  const vistas = vistasRef.current;
  const photographedVistas = photographedVistaIdsRef.current;
  const nearestVista =
    isDroneFlying || isDrivingRover
      ? null
      : findVistaNear(player.x, player.y, vistas, vistaCfg.INTERACT_RADIUS_PX, photographedVistas);
  const vistaHudKey = `${nearestVista?.id ?? ''}|${photographedVistas.size}|${vistas.length}`;
  if (vistaHudKey !== lastVistaHudKeyRef.current) {
    lastVistaHudKeyRef.current = vistaHudKey;
    setVistaHud({ vista: nearestVista, photographedCount: photographedVistas.size, total: vistas.length });
  }

  // Rover time-trial courses: placed after stations and vistas, on ground the LRV can drive
  const trialCfg = GAME_CONSTANTS.TIME_TRIAL;
  if (trialTracksKeyRef.current !== wxKey && (ship.x !== 0 || ship.y !== 0)) {
    trialTracksKeyRef.current = wxKey;
    trialTracksRef.current = placeTrialTracks({
      seed: String(worldSeed),
      shipTileX: wxShipTileX,
      shipTileY: wxShipTileY,
      isDrivable: (tx, ty) =>
        Math.hypot(tx - wxShipTileX, ty - wxShipTileY) <= PLAY_RADIUS_TILES &&
        getRoverTileBlockReason(collision, world, tx, ty) === null,
      isGateTileOk: (tx, ty) =>
        !world.isExcludedForMinorFind(tx, ty) &&
        Math.hypot(tx - wxShipTileX, ty - wxShipTileY) >= 8 &&
        !hasMinorFindNear(world, tx, ty, trialCfg.CLEARANCE_TILES) &&
        !isNearStationTile(tx, ty, wxStations, wxCfg.CLEARANCE_TILES + 1) &&
        !isNearVistaTile(tx, ty, vistas, vistaCfg.CLEARANCE_TILES + 1) &&
        !samplesList.some((s) => Math.hypot(s.worldX / 16 - (tx + 0.5), s.worldY / 16 - (ty + 0.5)) < trialCfg.CLEARANCE_TILES + 1),
    });
  }
  const trialTracks = trialTracksRef.current;

  // Lava tube entrances: placed last so earlier sites (and saved trial course ids) never move
  const tubeCfg = GAME_CONSTANTS.LAVA_TUBE;
  if (lavaTubesKeyRef.current !== wxKey && (ship.x !== 0 || ship.y !== 0)) {
    lavaTubesKeyRef.current = wxKey;
    lavaTubesRef.current = placeLavaTubes({
      seed: String(worldSeed),
      shipTileX: wxShipTileX,
      shipTileY: wxShipTileY,
      rareCount: LAVA_TUBE_RARE_FINDS.length,
      isTileOk: (tx, ty) =>
        collision.isTileWalkable(tx, ty) &&
        !world.isExcludedForMinorFind(tx, ty) &&
        Math.hypot(tx - wxShipTileX, ty - wxShipTileY) <= PLAY_RADIUS_TILES &&
        Math.hypot(tx - wxShipTileX, ty - wxShipTileY) >= 12 &&
        !hasMinorFindNear(world, tx, ty, tubeCfg.CLEARANCE_TILES) &&
        !isNearStationTile(tx, ty, wxStations, wxCfg.CLEARANCE_TILES + 1) &&
        !isNearVistaTile(tx, ty, vistas, vistaCfg.CLEARANCE_TILES + 1) &&
        !isNearTrialGateTile(tx, ty, trialTracks, trialCfg.CLEARANCE_TILES + 2) &&
        !samplesList.some((s) => Math.hypot(s.worldX / 16 - (tx + 0.5), s.worldY / 16 - (ty + 0.5)) < tubeCfg.CLEARANCE_TILES + 1),
    });
  }
  const lavaTubes = lavaTubesRef.current;
  const nearestTube =
    isDroneFlying || isDrivingRover || oxygenRef.current.isRespawning
      ? null
      : findLavaTubeNear(player.x, player.y, lavaTubes, tubeCfg.ENTER_RADIUS_PX);
  const tubeHud = buildTubeHud(nearestTube ? 'entrance' : 'hidden', nearestTube, tubeLootedIdsRef.current, null);
  const tubeKey = tubeHudKey(tubeHud);
  if (tubeKey !== lastTubeHudKeyRef.current) {
    lastTubeHudKeyRef.current = tubeKey;
    setTubeHud(tubeHud);
  }

  const trialRt = trialRuntimeRef.current;
  const trialEvent = stepTrial(trialRt, {
    tracks: trialTracks,
    dt,
    isPaused,
    isDriving: isDrivingRover,
    roverX: roverState.x,
    roverY: roverState.y,
    batteryEmpty: roverState.battery <= 0,
    blocked: oxygenRef.current.isRespawning || isLaunching || showEnding,
  });
  if (trialEvent) onTrialEvent(trialEvent);
  let trialHud: TrialHudState = { mode: 'hidden', trackName: '', elapsedS: 0, passed: 0, total: 0, parS: 0, bestS: null };
  const runTrack = trialRt.run ? trialTracks.find((t) => t.id === trialRt.run?.trackId) : undefined;
  if (trialRt.run && runTrack) {
    trialHud = {
      mode: 'running',
      trackName: runTrack.name,
      elapsedS: Math.floor(trialRt.run.elapsedS * 10) / 10,
      passed: trialRt.run.passed,
      total: runTrack.gates.length - 1,
      parS: runTrack.parS,
      bestS: trialBestTimesRef.current[runTrack.id] ?? null,
    };
  } else if (isDrivingRover) {
    const readyTrack = trialTracks.find(
      (t) =>
        t.id !== trialRt.disarmedTrackId &&
        Math.hypot(t.gates[0].worldX - roverState.x, t.gates[0].worldY - roverState.y) <= trialCfg.GATE_RADIUS_PX * 4,
    );
    if (readyTrack) {
      trialHud = {
        mode: 'ready',
        trackName: readyTrack.name,
        elapsedS: 0,
        passed: 0,
        total: readyTrack.gates.length - 1,
        parS: readyTrack.parS,
        bestS: trialBestTimesRef.current[readyTrack.id] ?? null,
      };
    }
  }
  const trialHudKey = `${trialHud.mode}|${trialHud.trackName}|${trialHud.elapsedS}|${trialHud.passed}|${trialHud.bestS}`;
  if (trialHudKey !== lastTrialHudKeyRef.current) {
    lastTrialHudKeyRef.current = trialHudKey;
    setTrialHud(trialHud);
  }
  const wxRepair = weatherRepairRef.current;
  let wxRepairStation: WeatherStation | null = null;
  if (wxRepair) {
    wxRepairStation = wxStations.find((s) => s.id === wxRepair.stationId) ?? null;
    const tooFar =
      !wxRepairStation ||
      Math.hypot(player.x - wxRepairStation.worldX, player.y - wxRepairStation.worldY) > wxCfg.INTERACT_RADIUS_PX * 1.8;
    if (tooFar || isDroneFlying || isDrivingRover || oxygenRef.current.isRespawning || isLaunching || showEnding) {
      weatherRepairRef.current = null;
      if (wxRepairStation) onWeatherRepairEvent('cancel', wxRepairStation);
      wxRepairStation = null;
    } else if (!isPaused) {
      stepWeatherRepair(wxRepair, dt);
    }
  }
  const nearestStation =
    isDroneFlying || isDrivingRover
      ? null
      : (wxRepairStation ?? findStationNear(player.x, player.y, wxStations, wxCfg.INTERACT_RADIUS_PX, wxRepaired));
  const activeRepair = weatherRepairRef.current;
  const wxHudKey = `${nearestStation?.id ?? ''}|${activeRepair ? 1 : 0}|${activeRepair?.hits ?? 0}|${wxRepaired.size}`;
  if (wxHudKey !== lastWeatherHudKeyRef.current) {
    lastWeatherHudKeyRef.current = wxHudKey;
    setWeatherHud({
      station: nearestStation,
      repairing: activeRepair !== null,
      hits: activeRepair?.hits ?? 0,
      repairedCount: wxRepaired.size,
    });
  }
  /** [E]/Space/tap beside a station: start the repair, or lock the needle while repairing. */
  const handleWeatherInteract = (): boolean => {
    const repair = weatherRepairRef.current;
    if (repair && wxRepairStation) {
      const done = lockWeatherRepair(repair, Math.random);
      if (done) {
        weatherRepairRef.current = null;
        onWeatherRepairEvent('done', wxRepairStation);
      } else if (repair.flashS > 0) {
        onWeatherRepairEvent(repair.lastResult === 'hit' ? 'hit' : 'miss', wxRepairStation);
      }
      return true;
    }
    return false;
  };

  // Storm forecast from the repaired weather network (clear skies only; nothing is coming on a calm sol)
  const forecastS = shouldHoldStorm(solPlan) ? null : getStormForecastS({
    repairedCount: wxRepaired.size,
    stormPhase: stormPhaseRef.current,
    stormTimerS: stormTimerRef.current,
  });
  if (forecastS !== lastForecastSRef.current) {
    lastForecastSRef.current = forecastS;
    setStormForecastS(forecastS);
  }

  // Check nearby minor finds in the player's current and adjacent chunks (max 3x3 chunks, zero allocation)
  const isNightForFinds =
    solTimeRef.current > GAME_CONSTANTS.SOL.NIGHT_AFTER ||
    solTimeRef.current < GAME_CONSTANTS.SOL.NIGHT_BEFORE;
  // Meteor showers (night only; never during storms, launch or an O2 blackout)
  const meteor = meteorRef.current;
  const shipTileX = Math.floor(ship.x / 16);
  const shipTileY = Math.floor(ship.y / 16);
  const meteorStep = stepMeteorShower(meteor, {
    dt,
    isPaused,
    isBlocked:
      stormPhaseRef.current !== 'clear' || oxygenRef.current.isRespawning || isLaunching || showEnding,
    isNight: isNightForFinds,
    playerX: player.x,
    playerY: player.y,
    shipX: ship.x,
    shipY: ship.y,
    seed: worldSeed,
    playTimeS: playTimeRef.current,
    isTileOk: (tx, ty) =>
      collision.isTileWalkable(tx, ty) &&
      !world.isExcludedForMinorFind(tx, ty) &&
      Math.hypot(tx - shipTileX, ty - shipTileY) <= PLAY_RADIUS_TILES &&
      !hasMinorFindNear(world, tx, ty, METEOR_FIND_CLEARANCE_TILES) &&
      !isNearStationTile(tx, ty, wxStations, METEOR_FIND_CLEARANCE_TILES) &&
      // Geology samples win the [E] chain over finds, so keep fragments clear of them too
      !samplesList.some(
        (s) =>
          !collectedSamplesRef.current.includes(s.id) &&
          Math.hypot(s.worldX / 16 - (tx + 0.5), s.worldY / 16 - (ty + 0.5)) < METEOR_FIND_CLEARANCE_TILES,
      ) &&
      !isNearOutpostTile(tx, ty, outpostsRef.current, METEOR_FIND_CLEARANCE_TILES) &&
      !isNearVistaTile(tx, ty, vistas, METEOR_FIND_CLEARANCE_TILES) &&
      !isNearCairnTile(tx, ty, cairnsRef.current, 2) &&
      !isNearTrialGateTile(tx, ty, trialTracks, METEOR_FIND_CLEARANCE_TILES) &&
      !isNearLavaTubeTile(tx, ty, lavaTubes, METEOR_FIND_CLEARANCE_TILES),
    visualRandom: Math.random,
    reduceMotion: isReduceMotionEnabled(),
  });
  if (
    meteorStep.warningStarted ||
    meteorStep.fallingStarted ||
    meteorStep.landed.length > 0 ||
    meteorStep.buried.length > 0 ||
    meteorStep.showerEnded
  ) {
    onMeteorStep(meteorStep);
  }

  let nearestMinorFind: MinorFindItem | null = null;
  let minMinorDist: number = GAME_CONSTANTS.MINOR_FINDS.INTERACT_RADIUS_PX;
  const collectedMinorSet = collectedMinorFindIdsRef.current;
  // Fresh meteorite fragments are ordinary minor finds that live outside the chunks
  for (let i = meteor.fragments.length - 1; i >= 0; i--) {
    const frag = meteor.fragments[i].item;
    if (collectedMinorSet.has(frag.id)) {
      removeMeteorFragment(meteor, frag.id);
      continue;
    }
    const dist = Math.hypot(player.x - frag.worldX, player.y - frag.worldY);
    if (dist < minMinorDist) {
      minMinorDist = dist;
      nearestMinorFind = frag;
    }
  }
  for (let cy = currentCy - 1; cy <= currentCy + 1; cy++) {
    for (let cx = currentCx - 1; cx <= currentCx + 1; cx++) {
      const chunk = world.getChunk(cx, cy);
      const list = chunk.minorFinds;
      for (let i = 0; i < list.length; i++) {
        const mf = list[i];
        if (collectedMinorSet.has(mf.id)) continue;
        if (mf.nightOnly && (!isNightForFinds || !isIlluminatedByBeam(mf.worldX, mf.worldY, player, nova, headlampLvl))) {
          continue;
        }
        const dist = Math.hypot(player.x - mf.worldX, player.y - mf.worldY);
        if (dist < minMinorDist) {
          minMinorDist = dist;
          nearestMinorFind = mf;
        }
      }
    }
  }
  if (nearbyMinorFindRef.current?.id !== nearestMinorFind?.id) {
    setNearbyMinorFind(nearestMinorFind);
  }
  nearbyMinorFindRef.current = nearestMinorFind;

  // Field sites: revealed O2 caches the player can open, and drone survey scans
  const fieldSites = fieldSitesRef.current;
  const nearbyCaches = gatherNearbyChunkItems(
    (cx, cy) => world.getChunk(cx, cy).o2Caches,
    currentCx,
    currentCy,
    fieldSites.scratchCaches,
  );
  const nearestCache = isDroneFlying
    ? null
    : findNearestOpenableCache(
        player.x,
        player.y,
        nearbyCaches,
        fieldSites.revealedO2CacheIds,
        fieldSites.openedO2CacheIds,
      );
  if (fieldSites.nearbyO2Cache?.id !== nearestCache?.id) {
    setNearbyO2Cache(nearestCache);
  }
  fieldSites.nearbyO2Cache = nearestCache;

  // Sites are gathered around the drone while it flies (it can be 2 chunks from the player)
  const siteCenterX = isDroneFlying ? droneState.x : player.x;
  const siteCenterY = isDroneFlying ? droneState.y : player.y;
  const nearbySites = gatherNearbyChunkItems(
    (cx, cy) => world.getChunk(cx, cy).surveySites,
    Math.floor(siteCenterX / CHUNK_PIXEL_SIZE),
    Math.floor(siteCenterY / CHUNK_PIXEL_SIZE),
    fieldSites.scratchSites,
  );
  const surveyStep = stepSurveyScan(fieldSites.surveyScan, {
    droneFlying: isDroneFlying,
    droneX: droneState.x,
    droneY: droneState.y,
    isPaused,
    sites: nearbySites,
    scanned: fieldSites.scannedSurveySiteIds,
    dt,
  });
  fieldSites.surveyScanView.siteId = surveyStep.scanning?.id ?? null;
  fieldSites.surveyScanView.progress = surveyStep.progress;
  if (surveyStep.completed) {
    onSurveyScanComplete(surveyStep.completed);
  }
  if (!isDroneFlying && !isPaused && !novaDialogueRef.current) {
    const hintSite = findSurveyFootHint(player.x, player.y, nearbySites, fieldSites.scannedSurveySiteIds);
    if (hintSite && !fieldSites.surveyFootHintShown.has(hintSite.id)) {
      fieldSites.surveyFootHintShown.add(hintSite.id);
      onSurveyFootHint(hintSite);
    }
  }

  const canyon = landmarksListRef.current.find((lm) => lm.id === 'canyon_rim');
  let nearCanyonProbe = false;
  if (canyon && !soundedLandmarksRef.current.includes('canyon_rim')) {
    const distToCanyon = Math.hypot(player.x - canyon.worldX, player.y - (canyon.worldY - 26));
    if (distToCanyon < 64) {
      nearCanyonProbe = true;
    }
  }
  setCanProbeCanyon(nearCanyonProbe);
  canProbeCanyonRef.current = nearCanyonProbe;

  // Orbital Supply Drop lifecycle (paused during modals, mini-games, or cinematics)
  if (!isPaused && !isLaunching && !showEnding) {
    const activeDrop = activeSupplyDropRef.current;
    if (activeDrop) {
      if (activeDrop.descendProgress < 1) {
        activeDrop.descendProgress = Math.min(1, activeDrop.descendProgress + dt / 1.2);
      }
      activeDrop.timeLeftS = Math.max(0, activeDrop.timeLeftS - dt);
      const ceilSec = Math.ceil(activeDrop.timeLeftS);
      const curDist = Math.round(Math.hypot(player.x - activeDrop.worldX, player.y - activeDrop.worldY) / 16);
      if (ceilSec !== lastSupplyHudSecRef.current || Math.abs(curDist - activeDrop.distTiles) >= 1) {
        activeDrop.distTiles = curDist;
        lastSupplyHudSecRef.current = ceilSec;
        setSupplyDropHud({
          directionLabel: activeDrop.directionLabel,
          distTiles: curDist,
          timeLeftS: ceilSec,
        });
      }
      if (activeDrop.timeLeftS <= 0) {
        triggerExpireSupplyDrop();
      }
    } else {
      nextSupplyDropTimerRef.current -= dt;
      if (nextSupplyDropTimerRef.current <= 0) {
        triggerSpawnSupplyDrop();
      }
    }
  }

  let nearSupplyDrop = false;
  if (activeSupplyDropRef.current && activeSupplyDropRef.current.descendProgress >= 0.85) {
    const dDrop = Math.hypot(
      player.x - activeSupplyDropRef.current.worldX,
      player.y - activeSupplyDropRef.current.worldY,
    );
    nearSupplyDrop = dDrop <= GAME_CONSTANTS.SUPPLY_DROP.INTERACT_RADIUS_PX;
  }
  if (isNearSupplyDropRef.current !== nearSupplyDrop) {
    setIsNearSupplyDrop(nearSupplyDrop);
  }
  isNearSupplyDropRef.current = nearSupplyDrop;

  // Mystery Signal Receiver Status & Proximity Check
  const mysterySite = mysterySiteRef.current;
  let nearMysterySite = false;
  if (mysterySite) {
    const dSite = Math.hypot(player.x - mysterySite.worldX, player.y - (mysterySite.worldY - 10));
    nearMysterySite = !mysterySiteDiscoveredRef.current && dSite <= 42;
    const nextSig = computeSignalStatus(
      completedRef.current.length,
      mysterySiteDiscoveredRef.current,
      currentTileX,
      currentTileY,
      mysterySite.tileX,
      mysterySite.tileY,
    );
    const sigKey = `${nextSig.tier}|${nextSig.strengthPct}|${nextSig.hudLabel}|${nextSig.discovered}`;
    if (sigKey !== lastSignalHudKeyRef.current) {
      lastSignalHudKeyRef.current = sigKey;
      setSignalHud(nextSig);
    }
  }
  if (isNearMysterySiteRef.current !== nearMysterySite) {
    setIsNearMysterySite(nearMysterySite);
  }
  isNearMysterySiteRef.current = nearMysterySite;

  // [E] / Enter interaction trigger (disabled while piloting scout drone so drone cannot collect items)
  const isInteract =
    heldKeysRef.current.has('KeyE') ||
    heldKeysRef.current.has('Enter') ||
    touchStateRef.current.interact;
  if (isInteract) {
    heldKeysRef.current.delete('KeyE');
    heldKeysRef.current.delete('Enter');
    touchStateRef.current.interact = false;

    if (!isPaused && !isDroneFlying) {
      if (handleWeatherInteract()) {
        // Needle locked on the weather station repair
      } else if (nearestActive) {
        triggerEquipmentInteract(nearestActive);
      } else if (nearShip) {
        triggerShipInteract();
      } else if (nearSupplyDrop) {
        triggerSupplyDropCollect();
      } else if (nearMysterySite) {
        triggerMysterySiteInteract();
      } else if (nearestSample) {
        triggerSampleCollect(nearestSample);
      } else if (canProbeCanyonRef.current) {
        triggerCanyonProbe();
      } else if (nearestMinorFind) {
        triggerMinorFindCollect(nearestMinorFind);
      } else if (nearestCache) {
        triggerO2CacheOpen(nearestCache);
      } else if (nearestVista) {
        onVistaPhoto(nearestVista);
      } else if (nearestStation) {
        weatherRepairRef.current = createWeatherRepair(nearestStation.id, Math.random);
        onWeatherRepairEvent('start', nearestStation);
      } else if (canPhotographTransit) {
        onPhobosPhoto();
      } else if (nearestTube) {
        onEnterLavaTube(nearestTube);
      }
    }
  }

  // Space: interact if near object, otherwise sonar scan
  if (heldKeysRef.current.has('Space')) {
    heldKeysRef.current.delete('Space');
    if (!isPaused && !isDroneFlying) {
      if (handleWeatherInteract()) {
        // Needle locked on the weather station repair
      } else if (nearestActive) {
        triggerEquipmentInteract(nearestActive);
      } else if (nearShip) {
        triggerShipInteract();
      } else if (nearSupplyDrop) {
        triggerSupplyDropCollect();
      } else if (nearMysterySite) {
        triggerMysterySiteInteract();
      } else if (nearestSample) {
        triggerSampleCollect(nearestSample);
      } else if (canProbeCanyonRef.current) {
        triggerCanyonProbe();
      } else if (nearestMinorFind) {
        triggerMinorFindCollect(nearestMinorFind);
      } else if (nearestCache) {
        triggerO2CacheOpen(nearestCache);
      } else if (nearestVista) {
        onVistaPhoto(nearestVista);
      } else if (nearestStation) {
        weatherRepairRef.current = createWeatherRepair(nearestStation.id, Math.random);
        onWeatherRepairEvent('start', nearestStation);
      } else if (nearestTube) {
        onEnterLavaTube(nearestTube);
      } else {
        triggerSonarScan();
      }
    }
  }

  // Sol Day/Night progression
  advanceSolClock(params, dt, true);

  // Sonar & Compass Cooldowns
  if (sonarCooldownRef.current > 0) {
    const sonarCoolMult = supplyBoostTimerRef.current > 0 ? 2.0 : 1.0;
    sonarCooldownRef.current = Math.max(0, sonarCooldownRef.current - dt * sonarCoolMult);
    setSonarCooldown(Math.round(sonarCooldownRef.current * 10) / 10);
  }
  if (compassTimerRef.current > 0) {
    compassTimerRef.current = Math.max(0, compassTimerRef.current - dt);
  }
  if (sonarWaveRef.current && sonarWaveRef.current.active) {
    sonarWaveRef.current.radius += dt * 300;
    if (sonarWaveRef.current.radius >= sonarWaveRef.current.maxRadius) {
      sonarWaveRef.current.active = false;
    }
  }

  // Update Footprints
  for (let fIdx = footprintsRef.current.length - 1; fIdx >= 0; fIdx--) {
    const fp = footprintsRef.current[fIdx];
    fp.lifetime -= dt;
    if (fp.lifetime <= 0) {
      footprintsRef.current.splice(fIdx, 1);
    }
  }
  const maxFpCap = isMobileDevice ? 12 : 200;
  while (footprintsRef.current.length > maxFpCap) {
    footprintsRef.current.shift();
  }

  // Update Particles
  for (let pIdx = particlesRef.current.length - 1; pIdx >= 0; pIdx--) {
    const p = particlesRef.current[pIdx];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.shape === 'circle') {
      p.size += dt * 3.5;
    }
    p.alpha = Math.max(0, 1 - p.life / p.maxLife);
    if (p.life >= p.maxLife) {
      particlesRef.current.splice(pIdx, 1);
    }
  }

  const reduceMotion = isReduceMotionEnabled();
  if (reduceMotion || isMobileDevice) {
    const dustCap = reduceMotion ? 3 : 8;
    let liveDustCount = 0;
    for (let pIdx = particlesRef.current.length - 1; pIdx >= 0; pIdx--) {
      if (particlesRef.current[pIdx].shape === 'circle') {
        liveDustCount++;
        if (liveDustCount > dustCap) {
          particlesRef.current.splice(pIdx, 1);
        }
      }
    }
  }

  // ==========================================
  // 4. CAMERA (Nudge / Shake / Drone Follow)
  // ==========================================
  let targetCamX = isDroneFlying ? droneState.x : player.x;
  let targetCamY = isDroneFlying ? droneState.y : player.y;

  const nearbyLandmark = reduceMotion || isDroneFlying
    ? undefined
    : landmarksListRef.current.find((lm) => {
        const lmCenterY = lm.worldY - (lm.def.heightTiles * 16) / 2;
        return Math.hypot(player.x - lm.worldX, player.y - lmCenterY) <= 12 * 16;
      });
  if (nearbyLandmark) {
    const lmMinY = nearbyLandmark.worldY - nearbyLandmark.def.heightTiles * 16;
    targetCamX = nearbyLandmark.worldX;
    targetCamY = Math.round(lmMinY + 80);
  }

  if (cameraShakeRef.current.time > 0) {
    cameraShakeRef.current.time -= dt;
    if (cameraShakeRef.current.time < 0) cameraShakeRef.current.time = 0;
  }

  let shakeOffsetX = 0;
  let shakeOffsetY = 0;
  if (cameraShakeRef.current.time > 0 && !reduceMotion) {
    const progress = cameraShakeRef.current.time / cameraShakeRef.current.duration;
    const currentMag = cameraShakeRef.current.intensity * progress;
    shakeOffsetX = (Math.random() - 0.5) * 2 * currentMag;
    shakeOffsetY = (Math.random() - 0.5) * 2 * currentMag;
  }

  const { camRenderX, camRenderY, camRawX, camRawY } = computeSmoothedCamera(
    camera,
    targetCamX,
    targetCamY,
    reduceMotion ? 1 : frameLerpFactor(0.15, dt),
    shakeOffsetX,
    shakeOffsetY,
    cameraScale,
  );

  return {
    currentTileX: Math.floor(player.x / 16),
    currentTileY: Math.floor(player.y / 16),
    biomeType: world.getTileBiome(Math.floor(player.x / 16), Math.floor(player.y / 16)),
    camRenderX,
    camRenderY,
    camRawX,
    camRawY,
    nearestActive,
    droneRevealRadiusTiles: droneStep.profile.revealRadiusTiles,
  };
}
