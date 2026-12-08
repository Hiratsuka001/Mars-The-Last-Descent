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
} from './world/worldTypes';
export type { WorldSceneConfig };
import { WorldChunkManager } from '../world/chunk';
import { CollisionSystem } from '../world/collision';
import { EquipmentPlacementSystem, PlacedEquipment, PlacedSample, PlacedLandmark } from '../world/placement';
import { SHIP_PARTS, EquipmentDefinition, EQUIPMENT_DEFINITIONS } from '../data/equipment';
import { SCIENCE_SAMPLES } from '../data/samples';
import { LANDMARK_DEFINITIONS } from '../data/landmarks';
import { ORDERED_LOGS, getLogForPart, getLogForWreck, deriveLogIdsFromParts } from '../data/logs';
import { PartsHUD } from './PartsHUD';
import { NovaDialogue } from './NovaDialogue';
import { SojournerRoverGame } from './MiniGames/SojournerRoverGame';
import { OpportunityBlueberryGame } from './MiniGames/OpportunityBlueberryGame';
import { InSightSeismicGame } from './MiniGames/InSightSeismicGame';
import { PhoenixIceDigGame } from './MiniGames/PhoenixIceDigGame';
import { SpiritWheelGame } from './MiniGames/SpiritWheelGame';
import { DeepSpaceDishGame } from './MiniGames/DeepSpaceDishGame';
import { ApolloLrvGame } from './MiniGames/ApolloLrvGame';
import { SurveyorSalvageGame } from './MiniGames/SurveyorSalvageGame';
import { FieldQuizModal } from './FieldQuizModal';
import { TileDebugModal } from './TileDebugModal';
import { MinimapHUD } from './MinimapHUD';
import { SpacecraftRepairScene } from './SpacecraftRepairScene';
import { LaunchCinematic } from './LaunchCinematic';
import { EndingScreen } from './EndingScreen';
import { CreditsModal } from './CreditsModal';
import { MissionArchiveModal } from './MissionArchiveModal';
import { NovaChatModal } from './NovaChatModal';
import { GAME_CONSTANTS } from '../data/gameFacts';
import { pushNovaEvent, clearNovaEvents, MarsGameContext } from '../data/novaContext';
import { fetchMarsLiveTelemetry, getMarsTelemetrySync, MARS_SCIENTIFIC_CONSTANTS } from '../services/nasaService';
import { FogOfWarSystem, MinimapRenderer, MINIMAP_VIEW_RADIUS, REVEAL_RADIUS_TILES } from '../render/minimap';
import { saveWorldProgress, getSavedProgress, saveProgress, resetProgress, formatPlayTime, PlayerUpgrades, GameProgress, isReduceMotionEnabled, setReduceMotionEnabled } from '../systems/saveManager';
import { getSampleResearchPoints } from '../data/samples';
import { sound } from '../systems/audio';
import { Sparkles, CheckCircle2, Wrench, RotateCcw, Save, ShieldCheck, Zap, Radio, Sun, Moon, Heart, Flame, Microscope, Compass, X } from 'lucide-react';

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
  const [logToast, setLogToast] = useState<{ number: number; reaction: string; probeName: string } | null>(null);

  // Astronaut Sprint & Jetpack Thruster State
  const [sprintEnergy, setSprintEnergy] = useState<number>(100);
  const sprintEnergyRef = useRef<number>(100);
  const isSprintingRef = useRef<boolean>(false);
  const boostSoundCooldownRef = useRef<number>(0);
  const moraleBoostTimerRef = useRef<number>(0);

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
  const [upgrades, setUpgrades] = useState<PlayerUpgrades>({
    jetpack: 0,
    scan: 0,
    minimap: 0,
  });
  const upgradesRef = useRef<PlayerUpgrades>({
    jetpack: 0,
    scan: 0,
    minimap: 0,
  });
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
  const [solTimeDisplay, setSolTimeDisplay] = useState<SolTimeDisplay>({
    sol: 1,
    timeStr: '08:24',
    isNight: false,
  });

  // Reusable Lighting & Darkness Canvas
  const lightCanvasRef = useRef<HTMLCanvasElement | null>(null);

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

  const { heldKeysRef, touchStateRef, handleTouchDir } = useDirectionalInput([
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
      setDiscoveredLandmarkIds(worldSave.discoveredLandmarkIds || []);
      discoveredLandmarksRef.current = worldSave.discoveredLandmarkIds || [];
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
      const parseUpgradeLvl = (v: any): number => {
        if (typeof v === 'number') return Math.min(2, Math.max(0, Math.floor(v)));
        return v ? 1 : 0;
      };
      const loadedUpgrades: PlayerUpgrades = {
        jetpack: parseUpgradeLvl(worldSave.upgrades?.jetpack),
        scan: parseUpgradeLvl(worldSave.upgrades?.scan),
        minimap: parseUpgradeLvl(worldSave.upgrades?.minimap),
      };
      setUpgrades(loadedUpgrades);
      upgradesRef.current = loadedUpgrades;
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
      saveWorldProgress(
        {
          seed: config.seed,
          playerTileX: safeSpawn.tileX,
          playerTileY: safeSpawn.tileY,
          researchPoints: initialRp,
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
    (window as any).__teleportPlayer = (targetTileX: number, targetTileY: number) => {
      teleportToEquipment(targetTileX, targetTileY);
    };
    (window as any).__getWorld = () => worldRef.current;
    (window as any).__getEquipmentList = () => equipmentListRef.current;
    (window as any).__setPlayerFacing = (facing: 'down' | 'up' | 'left' | 'right') => {
      playerRef.current.facing = facing;
      playerRef.current.isMoving = false;
      playerRef.current.walkFrame = 0;
    };
    (window as any).__setPlayerMoving = (moving: boolean, frame: number = 1.5) => {
      playerRef.current.isMoving = moving;
      playerRef.current.walkFrame = frame;
    };
    (window as any).__setNovaFacing = (facing: 'down' | 'up' | 'left' | 'right', relX: number = -20, relY: number = 0) => {
      novaRef.current.facing = facing;
      novaRef.current.isMoving = false;
      novaRef.current.walkFrame = 0;
      novaRef.current.x = playerRef.current.x + relX;
      novaRef.current.y = playerRef.current.y + relY;
      novaRef.current.trail = [
        { x: novaRef.current.x, y: novaRef.current.y, facing }
      ];
    };
    (window as any).__setNovaMoving = (moving: boolean, frame: number = 1) => {
      novaRef.current.isMoving = moving;
      novaRef.current.walkFrame = frame;
    };
    (window as any).__getPlayer = () => playerRef.current;
    (window as any).__getNova = () => novaRef.current;
    (window as any).__getSamplesList = () => samplesListRef.current;
    (window as any).__getLandmarksList = () => landmarksListRef.current;
    (window as any).__getDiscoveredLandmarks = () => discoveredLandmarksRef.current;
    (window as any).__getResearchPoints = () => researchPointsRef.current;
    (window as any).__getUpgrades = () => upgradesRef.current;
    (window as any).__getCollectedPartIds = () => collectedPartIdsRef.current;
    (window as any).__getRecoveredLogIds = () => recoveredLogIdsRef.current;
    (window as any).__getBonusRpWreckIds = () => bonusRpWreckIdsRef.current;
    (window as any).__teleportToWreck = (wreckIdOrIndex: string | number) => {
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
    (window as any).__teleportToSample = (index: number = 0) => {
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
    (window as any).__collectSampleId = (id: string) => {
      setCollectedSampleIds((prev) => Array.from(new Set([...prev, id])));
      if (!collectedSamplesRef.current.includes(id)) {
        collectedSamplesRef.current.push(id);
      }
    };
    (window as any).__teleportToLandmark = (indexOrId: number | string = 0) => {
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
    (window as any).__teleportNearLandmark = (indexOrId: number | string = 0, offsetTilesBelow: number = 6) => {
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
    (window as any).__dismissLandmarkToast = () => {
      setLandmarkToast(null);
    };
    (window as any).__getRecoveredLogs = () => recoveredLogIdsRef.current;
    (window as any).__grantPart = () => handleGrantOnePart();
    (window as any).__grantAllParts = () => handleGrantAllParts();
    (window as any).__getCameraTransform = () => {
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
    (window as any).__testChasmCollision = () => {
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

      const results: any[] = [];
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
    (window as any).__testBFSReachability = (seeds?: (string | number)[]) => {
      const targetSeeds = seeds || [19970704, 42, 2026];
      const seedResults: any[] = [];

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
    (window as any).__getParticleStats = () => {
      const liveFootprints = footprintsRef.current.length;
      const liveDustPuffs = particlesRef.current.filter((p) => p.shape === 'circle').length;
      return { liveFootprints, liveDustPuffs };
    };
    (window as any).__teleportToBiome = (biomeName: string) => {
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
    (window as any).__getCompassPointerLabels = () => lastCompassPointersRef.current;
    (window as any).__setReduceMotion = (enabled: boolean) => {
      setReduceMotionEnabled(enabled);
    };
    (window as any).__isReduceMotion = () => {
      return isReduceMotionEnabled();
    };
    (window as any).__getCameraShake = () => {
      return cameraShakeRef.current;
    };
    (window as any).__triggerCameraShake = (intensity = 3, duration = 0.2) => {
      triggerCameraShake(intensity, duration);
    };
    (window as any).__checkSampleBiomes = (targetSeed?: number | string) => {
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
      delete (window as any).__teleportPlayer;
      delete (window as any).__getWorld;
      delete (window as any).__getEquipmentList;
      delete (window as any).__setPlayerFacing;
      delete (window as any).__setPlayerMoving;
      delete (window as any).__setNovaFacing;
      delete (window as any).__setNovaMoving;
      delete (window as any).__getPlayer;
      delete (window as any).__getNova;
      delete (window as any).__getSamplesList;
      delete (window as any).__getLandmarksList;
      delete (window as any).__getDiscoveredLandmarks;
      delete (window as any).__getRecoveredLogs;
      delete (window as any).__grantPart;
      delete (window as any).__grantAllParts;
      delete (window as any).__getResearchPoints;
      delete (window as any).__getUpgrades;
      delete (window as any).__getCollectedPartIds;
      delete (window as any).__getRecoveredLogIds;
      delete (window as any).__getBonusRpWreckIds;
      delete (window as any).__teleportToWreck;
      delete (window as any).__teleportToSample;
      delete (window as any).__collectSampleId;
      delete (window as any).__teleportToLandmark;
      delete (window as any).__teleportNearLandmark;
      delete (window as any).__dismissLandmarkToast;
      delete (window as any).__teleportToBiome;
      delete (window as any).__getCompassPointerLabels;
      delete (window as any).__setReduceMotion;
      delete (window as any).__isReduceMotion;
      delete (window as any).__getCameraShake;
      delete (window as any).__triggerCameraShake;
      delete (window as any).__checkSampleBiomes;
      delete (window as any).__getCameraTransform;
      delete (window as any).__testChasmCollision;
      delete (window as any).__testBFSReachability;
      delete (window as any).__getParticleStats;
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
    if (typeof window !== 'undefined' && (window as any).__disableAutoSave) return false;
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
        discoveredLandmarkIds: discoveredLandmarksRef.current,
        soundedLandmarkIds: soundedLandmarksRef.current,
        recoveredLogIds: recoveredLogIdsRef.current,
        solTime: solTimeRef.current,
        researchPoints: researchPointsRef.current,
        upgrades: upgradesRef.current,
        bonusRpWreckIds: bonusRpWreckIdsRef.current,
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
      (window as any).__saveCurrentWorldState = () => triggerAutoSave(true);
    }
    const handleBeforeUnload = () => {
      triggerAutoSave(true);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      delete (window as any).__saveCurrentWorldState;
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
      setDiscoveredLandmarkIds(saved.discoveredLandmarkIds || []);
      discoveredLandmarksRef.current = saved.discoveredLandmarkIds || [];
      const loadedLogs = Array.isArray(saved.recoveredLogIds)
        ? saved.recoveredLogIds
        : deriveLogIdsFromParts(saved.collectedPartIds || [], saved.completedEquipmentIds || []);
      setRecoveredLogIds(loadedLogs);
      recoveredLogIdsRef.current = loadedLogs;
      setResearchPoints(saved.researchPoints || 0);
      researchPointsRef.current = saved.researchPoints || 0;
      setBonusRpWreckIds(saved.bonusRpWreckIds || []);
      bonusRpWreckIdsRef.current = saved.bonusRpWreckIds || [];
      const parseUpgradeLvl = (v: any): number => {
        if (typeof v === 'number') return Math.min(2, Math.max(0, Math.floor(v)));
        return v ? 1 : 0;
      };
      const loadedUpgrades: PlayerUpgrades = {
        jetpack: parseUpgradeLvl(saved.upgrades?.jetpack),
        scan: parseUpgradeLvl(saved.upgrades?.scan),
        minimap: parseUpgradeLvl(saved.upgrades?.minimap),
      };
      setUpgrades(loadedUpgrades);
      upgradesRef.current = loadedUpgrades;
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
    setDiscoveredLandmarkIds([]);
    discoveredLandmarksRef.current = [];
    setRecoveredLogIds([]);
    recoveredLogIdsRef.current = [];
    setResearchPoints(0);
    researchPointsRef.current = 0;
    setBonusRpWreckIds([]);
    bonusRpWreckIdsRef.current = [];
    setUpgrades({ jetpack: 0, scan: 0, minimap: 0 });
    upgradesRef.current = { jetpack: 0, scan: 0, minimap: 0 };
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

  // NOVA Sonar Radar Scan
  const triggerSonarScan = useCallback(() => {
    if (sonarCooldownRef.current > 0) return;
    sound.playSonarPing();
    pushNovaEvent({ atPlaySeconds: playTimeRef.current, type: 'sonar_ping' });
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
  }, []);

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

    setNovaBubble({
      text: 'Purrrrr... *meow*! Morale Overdrive engaged (+15% Speed)!',
      mood: 'happy',
    });
    novaBubbleTimerRef.current = 4.0;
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

    triggerAutoSave(true);

    setSampleToast({
      name: sample.def.name,
      fact: sample.def.scienceFact,
    });
    setTimeout(() => {
      setSampleToast(null);
    }, 4500);

    // Nova Reaction Bubble (C.2 - max 12 words)
    setNovaBubble({
      text: `${sample.def.name} secured! +${earnedPoints} RP recorded.`,
      mood: 'happy',
    });
    novaBubbleTimerRef.current = 4.0;
    generalBubbleCooldownRef.current = 15.0;
  }, [triggerAutoSave]);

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

  // Buy Subsystem Upgrade at Crashed Spaceship (2 levels each: costs 3/6, 4/8, 5/10 RP)
  const handleBuyUpgrade = useCallback((key: 'jetpack' | 'scan' | 'minimap') => {
    const costs = GAME_CONSTANTS.UPGRADE_COST;
    const currentVal = upgradesRef.current[key];
    const currentLvl = typeof currentVal === 'number' ? currentVal : (currentVal ? 1 : 0);
    if (currentLvl >= 2) return;

    const cost = costs[key][currentLvl];
    if (researchPointsRef.current < cost) return;

    sound.playSuccess();
    const nextPoints = researchPointsRef.current - cost;
    const nextLvl = currentLvl + 1;
    const nextUpgrades: PlayerUpgrades = { ...upgradesRef.current, [key]: nextLvl };

    setResearchPoints(nextPoints);
    researchPointsRef.current = nextPoints;
    setUpgrades(nextUpgrades);
    upgradesRef.current = nextUpgrades;

    pushNovaEvent({
      atPlaySeconds: playTimeRef.current,
      type: 'upgrade_bought',
      detail: `${key} Lv.${nextLvl}`,
    });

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

        setLogToast({
          number: nextLogs.length,
          reaction: log.reaction,
          probeName: log.probeName,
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
    setResearchPoints(10);
    researchPointsRef.current = 10;

    const lastLog = ORDERED_LOGS[ORDERED_LOGS.length - 1];
    setLogToast({
      number: allLogIds.length,
      reaction: lastLog.reaction,
      probeName: lastLog.probeName,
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

  // Game control key codes (KeyW, KeyA, KeyS, KeyD, Arrow keys, KeyE, KeyT, KeyM, Escape, Shift, KeyQ, KeyP, KeyN, etc.)
  const GAME_KEY_CODES = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyE', 'KeyT', 'KeyM', 'KeyN', 'Escape', 'Space', 'Enter',
    'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyP',
  ]);

  // Robust Keyboard Event Listeners with single heldKeys Set and window blur/focus/touch cleanup
  useEffect(() => {
    const clearAllInputs = () => {
      heldKeysRef.current.clear();
      touchStateRef.current = {
        up: false,
        down: false,
        left: false,
        right: false,
        boost: false,
        interact: false,
      };
    };

    const clearTouchInputs = () => {
      touchStateRef.current = {
        up: false,
        down: false,
        left: false,
        right: false,
        boost: false,
        interact: false,
      };
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Event Isolation: If user is typing into an input/textarea (such as NOVA Chat), do not intercept game keys!
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') {
        return;
      }

      // Close NOVA AI Chat Modal with Escape or N if open
      if (isNovaChatOpenRef.current) {
        if (e.code === 'Escape' || e.code === 'KeyN' || e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          sound.playClick();
          clearAllInputs();
          setIsNovaChatOpen(false);
          return;
        }
        return;
      }

      // System / Modifier keys: clear all inputs to prevent browser swallowing keyup when Alt-Tab / Windows key / Tab is pressed
      if (
        e.key === 'Alt' ||
        e.key === 'Meta' ||
        e.key === 'Tab' ||
        e.code === 'AltLeft' ||
        e.code === 'AltRight' ||
        e.code === 'MetaLeft' ||
        e.code === 'MetaRight' ||
        e.code === 'Tab'
      ) {
        clearAllInputs();
        return;
      }

      // Cancel opposite directions so player never gets locked or stuck moving opposite
      if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        heldKeysRef.current.delete('KeyS');
        heldKeysRef.current.delete('ArrowDown');
      }
      if (e.code === 'KeyS' || e.code === 'ArrowDown' || e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        heldKeysRef.current.delete('KeyW');
        heldKeysRef.current.delete('ArrowUp');
      }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        heldKeysRef.current.delete('KeyD');
        heldKeysRef.current.delete('ArrowRight');
      }
      if (e.code === 'KeyD' || e.code === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        heldKeysRef.current.delete('KeyA');
        heldKeysRef.current.delete('ArrowLeft');
      }

      // Toggle Debug Overlay with F3 (Dev or ?debug=1 only)
      if (e.code === 'F3') {
        e.preventDefault();
        if (isDebugMode) {
          setShowDebug((prev) => !prev);
        }
        return;
      }

      // Toggle Tile Debugger Modal with F4 (Dev or ?debug=1 only)
      if (e.code === 'F4') {
        e.preventDefault();
        if (isDebugMode) {
          setShowTileDebug((prev) => !prev);
        }
        return;
      }

      // Toggle Enlarged Map Overlay with M
      if (e.code === 'KeyM') {
        e.preventDefault();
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
        return;
      }

      // Dismiss Nova Dialogue with Space, Enter, KeyE, or Escape
      if (novaDialogueRef.current && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Escape')) {
        e.preventDefault();
        const currentDialogue = novaDialogueRef.current;
        if (currentDialogue.onAction) {
          currentDialogue.onAction();
        } else {
          setNovaDialogue(null);
        }
        return;
      }

      // Close Enlarged Map Overlay with Escape
      if (e.code === 'Escape' && isMapOpenRef.current) {
        e.preventDefault();
        setIsMapOpen(false);
        return;
      }

      // Close Ship Terminal Modal with Escape
      if (e.code === 'Escape' && isShipTerminalOpenRef.current) {
        e.preventDefault();
        sound.playClick();
        clearAllInputs();
        setIsShipTerminalOpen(false);
        return;
      }

      // Close Codex Modal with Escape
      if (e.code === 'Escape' && showCodexRef.current) {
        e.preventDefault();
        sound.playClick();
        clearAllInputs();
        setShowCodex(false);
        return;
      }

      // Close Credits Modal with Escape
      if (e.code === 'Escape' && showCreditsRef.current) {
        e.preventDefault();
        sound.playClick();
        clearAllInputs();
        setShowCredits(false);
        return;
      }

      // Quick teleport shortcut with T when F3 debug is active
      if (isDebugMode && showDebugRef.current && (e.code === 'KeyT' || e.key === 't' || e.key === 'T')) {
        e.preventDefault();
        teleportNearestRef.current();
        return;
      }

      // Pet NOVA Companion Shortcut with P
      if (e.code === 'KeyP' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        if (!isPausedRef.current) {
          triggerPetNova();
        }
        return;
      }

      // Sonar Radar Scan Shortcut with Q
      if (e.code === 'KeyQ' || e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        if (!isPausedRef.current) {
          triggerSonarScan();
        }
        return;
      }

      // NOVA Interactive AI Companion Chatbot Shortcut with N
      if (e.code === 'KeyN' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        sound.playClick();
        sound.playNovaChirp();
        clearAllInputs();
        setIsNovaChatOpen(true);
        return;
      }

      // Control keys: call preventDefault to avoid scrolling or hotkey collisions
      if (GAME_KEY_CODES.has(e.code)) {
        e.preventDefault();
        heldKeysRef.current.add(e.code);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (GAME_KEY_CODES.has(e.code)) {
        e.preventDefault();
      }
      // Always delete released key if not momentary action key
      if (e.code && e.code !== 'KeyE' && e.code !== 'Enter' && e.code !== 'Space') {
        heldKeysRef.current.delete(e.code);
      }
      // Also clear by e.key / lowercase fallbacks for directional and sprint keys
      if (e.key) {
        const k = e.key.toLowerCase();
        if (k === 'w' || k === 'arrowup') {
          heldKeysRef.current.delete('KeyW');
          heldKeysRef.current.delete('ArrowUp');
        } else if (k === 's' || k === 'arrowdown') {
          heldKeysRef.current.delete('KeyS');
          heldKeysRef.current.delete('ArrowDown');
        } else if (k === 'a' || k === 'arrowleft') {
          heldKeysRef.current.delete('KeyA');
          heldKeysRef.current.delete('ArrowLeft');
        } else if (k === 'd' || k === 'arrowright') {
          heldKeysRef.current.delete('KeyD');
          heldKeysRef.current.delete('ArrowRight');
        } else if (k === 'shift') {
          heldKeysRef.current.delete('ShiftLeft');
          heldKeysRef.current.delete('ShiftRight');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearAllInputs);
    window.addEventListener('focus', clearAllInputs);
    window.addEventListener('contextmenu', clearAllInputs);
    window.addEventListener('pointerup', clearTouchInputs);
    window.addEventListener('pointercancel', clearTouchInputs);
    window.addEventListener('touchend', clearTouchInputs);
    window.addEventListener('touchcancel', clearTouchInputs);
    const handleVisChange = () => {
      if (document.hidden) clearAllInputs();
    };
    document.addEventListener('visibilitychange', handleVisChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', clearAllInputs);
      window.removeEventListener('focus', clearAllInputs);
      window.removeEventListener('contextmenu', clearAllInputs);
      window.removeEventListener('pointerup', clearTouchInputs);
      window.removeEventListener('pointercancel', clearTouchInputs);
      window.removeEventListener('touchend', clearTouchInputs);
      window.removeEventListener('touchcancel', clearTouchInputs);
      document.removeEventListener('visibilitychange', handleVisChange);
    };
  }, [triggerPetNova, triggerSonarScan]);

  // Launch interaction sequence with equipment
  const triggerEquipmentInteract = useCallback((eq: PlacedEquipment) => {
    if (completedRef.current.includes(eq.def.id)) return;

    sound.playClick();
    heldKeysRef.current.clear();
    touchStateRef.current = {
      up: false,
      down: false,
      left: false,
      right: false,
      boost: false,
      interact: false,
    };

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
    heldKeysRef.current.clear();
    touchStateRef.current = {
      up: false,
      down: false,
      left: false,
      right: false,
      boost: false,
      interact: false,
    };
    setIsShipTerminalOpen(true);
  }, []);

  // Close crashed spaceship terminal & dismiss modal
  const closeShipTerminal = useCallback(() => {
    sound.playClick();
    heldKeysRef.current.clear();
    touchStateRef.current = {
      up: false,
      down: false,
      left: false,
      right: false,
      boost: false,
      interact: false,
    };
    setIsShipTerminalOpen(false);
  }, []);

  // Mini-Game Success Callback
  const handleMiniGameSuccess = useCallback(() => {
    if (!activeMiniGame) return;
    const { equipId, def } = activeMiniGame;

    sound.playSuccess();
    const part = SHIP_PARTS[def.rewardPartId];

    // Mark equipment completed and award part
    const nextCompleted = Array.from(new Set([...completedRef.current, equipId]));
    const nextParts = Array.from(new Set([...collectedPartIdsRef.current, def.rewardPartId]));

    setCompletedEquipmentIds(nextCompleted);
    completedRef.current = nextCompleted;
    setCollectedPartIds(nextParts);
    collectedPartIdsRef.current = nextParts;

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

      setLogToast({
        number: nextLogs.length,
        reaction: log.reaction,
        probeName: log.probeName,
      });
      setTimeout(() => {
        setLogToast(null);
      }, 4000);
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

    if (nextParts.length < GAME_CONSTANTS.PARTS_REQUIRED && generalBubbleCooldownRef.current <= 0) {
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

    const up = upgradesRef.current;
    const normalizeLvl = (v: number | boolean | undefined) =>
      typeof v === 'number' ? v : v ? 1 : 0;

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
        jetpack: normalizeLvl(up.jetpack),
        scan: normalizeLvl(up.scan),
        minimap: normalizeLvl(up.minimap),
      },
      sprintEnergy: Math.round(sprintEnergyRef.current),
      sonarCooldownS: Math.round(sonarCooldownRef.current * 10) / 10,
      moraleBoostS: Math.round(moraleBoostTimerRef.current * 10) / 10,
      isShipRepaired: isShipRepairedRef.current,
      nearObjectName,
    };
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

      const update = updateWorldFrame({
        dt,
        time,
        player: playerRef.current,
        nova: novaRef.current,
        camera: cameraRef.current,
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
        sprintEnergyRef,
        isSprintingRef,
        boostSoundCooldownRef,
        moraleBoostTimerRef,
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
        soundedLandmarksRef,
        completedRef,
        researchPointsRef,
        playTimeRef,
        nearbyEquipmentRef,
        isNearShipRef,
        nearbySampleRef,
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
        setNearbySample,
        setCanProbeCanyon,
        setSolTimeDisplay,
        setSonarCooldown,
        triggerCameraShake,
        triggerAutoSave,
        triggerEquipmentInteract,
        triggerShipInteract,
        triggerSampleCollect,
        triggerCanyonProbe,
        triggerSonarScan,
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
        landmarksListRef,
        discoveredLandmarksRef,
        completedRef,
        collectedPartIdsRef,
        isShipRepairedRef,
        debugSpritesRef,
        solTimeRef,
        lightCanvasRef,
        sonarWaveRef,
        compassTimerRef,
        lastCompassPointersRef,
        upgradesRef,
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
  }, [config.seed, showDebug, isLaunching, showEnding, triggerEquipmentInteract, triggerShipInteract, triggerSampleCollect, triggerCanyonProbe, triggerSonarScan, triggerCameraShake, triggerAutoSave]);

  const handleTouchInteract = useCallback(() => {
    if (nearbyEquipment) {
      triggerEquipmentInteract(nearbyEquipment);
    } else if (isNearShip) {
      triggerShipInteract();
    } else if (nearbySample) {
      triggerSampleCollect(nearbySample);
    } else if (canProbeCanyon) {
      triggerCanyonProbe();
    }
  }, [nearbyEquipment, isNearShip, nearbySample, canProbeCanyon, triggerEquipmentInteract, triggerShipInteract, triggerSampleCollect, triggerCanyonProbe]);

  return (
    <div data-testid="world-scene" className="relative w-full h-full select-none overflow-hidden bg-black flex flex-col items-center justify-center font-sans">
      
      {/* Top HUD Strip */}
      {!isLaunching && !showEnding && (
        <div className="absolute top-4 left-4 right-4 z-30 flex items-center justify-between pointer-events-none">
          
          {/* Left: Menu & Chapter info */}
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 pointer-events-auto shadow-lg">
            <button
              onClick={onExitToMenu}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer text-xs font-mono"
              title="Main Menu"
            >
              ← Menu
            </button>
            <div className="text-xs font-mono hidden md:block">
              <span className="text-orange-400 font-bold">CHAPTER 4: MARS EXPLORATION</span>
              <span className="text-slate-500 mx-2">·</span>
              <span className="text-cyan-300">Open-World Salvage</span>
            </div>

            {/* Sol Day/Night Cycle Clock */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/80 text-xs font-mono">
              {solTimeDisplay.isNight ? (
                <Moon className="w-3.5 h-3.5 text-indigo-400" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-400 animate-spin-slow" />
              )}
              <span className="text-slate-200 font-bold">SOL {solTimeDisplay.sol}</span>
              <span className="text-slate-600">·</span>
              <span className="text-amber-300 font-bold">{solTimeDisplay.timeStr}</span>
            </div>

            {/* Field Science Samples Counter */}
            <div
              data-testid="samples-counter"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/80 text-xs font-mono text-cyan-300"
            >
              <Microscope className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-400">Samples:</span>
              <span className="text-white font-bold">{collectedSampleIds.length}</span>
              <span className="text-slate-500">/{samplesListRef.current.length || 18}</span>
            </div>

            {/* Research Points Counter */}
            <div
              data-testid="research-points-display"
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-amber-500/40 text-xs font-mono text-amber-300 font-bold"
            >
              <span className="text-amber-400">RP:</span>
              <span className="text-white">{researchPoints}</span>
            </div>
          </div>

          {/* Center: Parts HUD */}
          <div className="hidden sm:block pointer-events-auto">
            <PartsHUD collectedPartIds={collectedPartIds} />
          </div>

          {/* Right: Audio & Codex */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              data-testid="codex-btn"
              onClick={() => {
                sound.playClick();
                setShowCodex(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 hover:border-cyan-500/50 text-xs font-mono text-cyan-300 cursor-pointer"
            >
              Codex
            </button>
            {onToggleSound && (
              <button
                onClick={onToggleSound}
                className="p-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 text-slate-300 cursor-pointer text-xs font-mono"
              >
                {isMuted ? 'Muted' : 'Sound On'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mobile Parts Counter (Below top bar) */}
      {!isLaunching && !showEnding && (
        <div className="sm:hidden absolute top-18 left-4 pointer-events-auto z-20 flex items-center gap-2">
          <PartsHUD collectedPartIds={collectedPartIds} />
          <div
            data-testid="mobile-samples-counter"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-950/85 border border-slate-800 text-[10px] font-mono text-cyan-300"
          >
            <Microscope className="w-3 h-3 text-cyan-400" />
            <span>{collectedSampleIds.length}/{samplesListRef.current.length || 18}</span>
          </div>
        </div>
      )}

      {/* Memory Log Recovered Toast Notification */}
      {logToast && (
        <div
          data-testid="log-toast"
          className="absolute top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-cyan-400 text-slate-100 shadow-[0_0_35px_rgba(6,182,212,0.5)] flex items-center gap-3 animate-in fade-in zoom-in-95 duration-200 max-w-md pointer-events-none select-none"
        >
          <div className="p-2 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 shrink-0">
            <Radio className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span data-testid="log-toast-title" className="text-xs font-bold text-white font-mono uppercase tracking-wider">
                LOG {logToast.number}/8 recovered
              </span>
              <span data-testid="fiction-tag" className="px-1.5 py-0.5 rounded text-[8px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase">
                FICTION
              </span>
            </div>
            <div data-testid="log-toast-reaction" className="text-[11px] text-cyan-200 font-mono italic mt-0.5 leading-snug">
              Nova: "{logToast.reaction}"
            </div>
          </div>
        </div>
      )}

      {/* Part Pickup Toast Notification */}
      {partToast && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-slate-950/95 border border-cyan-400 text-slate-100 shadow-[0_0_40px_rgba(6,182,212,0.6)] flex items-center gap-3.5 animate-in fade-in zoom-in-90 duration-200">
          <div className="p-2 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-300">
            <Sparkles className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <div className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest font-semibold">
              SHIP PART SALVAGED · CODEX UPDATED (+1)
            </div>
            <div className="text-sm font-bold text-white">
              {partToast.partName}
            </div>
          </div>
        </div>
      )}

      {/* Science Sample Pickup Toast Notification */}
      {sampleToast && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-slate-950/95 border border-emerald-400 text-slate-100 shadow-[0_0_40px_rgba(16,185,129,0.5)] flex items-center gap-3.5 animate-in fade-in zoom-in-90 duration-200">
          <div className="p-2 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-300">
            <Microscope className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest font-semibold">
              MARTIAN FIELD SPECIMEN ANALYZED (+1)
            </div>
            <div className="text-sm font-bold text-white">
              {sampleToast.name}
            </div>
          </div>
        </div>
      )}

      {/* Natural Landmark Discovered Toast Notification (Lower center above control hint bar) */}
      {landmarkToast && (
        <div
          data-testid="landmark-toast"
          className="absolute bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-indigo-400 text-slate-100 shadow-[0_0_35px_rgba(99,102,241,0.45)] flex items-center gap-3 animate-in fade-in zoom-in-95 duration-200 max-w-md pointer-events-none select-none"
        >
          <div className="p-2 rounded-xl bg-indigo-950/80 border border-indigo-500/50 text-indigo-300 shrink-0">
            <Compass className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div data-testid="landmark-toast-name" className="text-sm font-bold text-white leading-tight">
              {landmarkToast.name}
            </div>
            <div data-testid="landmark-toast-fact" className="text-[11px] text-slate-300 font-mono mt-0.5 leading-snug">
              {landmarkToast.fact}
            </div>
          </div>
        </div>
      )}

      {/* Main Game Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="world-canvas"
        className="w-full h-full object-cover cursor-default block"
      />

      {/* NOVA Floating Speech Bubble (Non-Modal, No movement block) */}
      {novaBubble && !novaDialogue && (
        <div
          ref={novaBubbleElementRef}
          data-testid="nova-speech-bubble"
          className="absolute top-0 left-0 z-30 pointer-events-none -translate-x-1/2 -translate-y-full px-3 py-1.5 rounded-xl bg-slate-900/95 border border-cyan-400 text-cyan-200 text-xs font-mono shadow-[0_0_20px_rgba(6,182,212,0.45)] flex items-center gap-1.5 whitespace-nowrap animate-in fade-in zoom-in-95 duration-150"
          style={{ willChange: 'transform' }}
        >
          <span className="font-bold text-cyan-300">🐱 NOVA:</span>
          <span data-testid="nova-bubble-text">{novaBubble.text}</span>
          <div className="absolute left-1/2 -bottom-1 -translate-x-1/2 w-2 h-2 bg-slate-900 border-r border-b border-cyan-400 rotate-45" />
        </div>
      )}

      {/* NOVA One-Line Dialogue Overlay */}
      {novaDialogue && (
        <div className="absolute bottom-20 left-4 right-4 max-w-xl mx-auto z-40">
          <NovaDialogue
            text={novaDialogue.text}
            mood="curious"
            actionLabel={novaDialogue.actionLabel}
            onAction={novaDialogue.onAction}
            onDismiss={() => setNovaDialogue(null)}
          />
        </div>
      )}

      {/* MINI-GAMES MODAL CONTAINER */}
      {activeMiniGame?.type === 'sojourner' && (
        <SojournerRoverGame
          wreckId={activeMiniGame.equipId}
          onSuccess={handleMiniGameSuccess}
          onClose={handleMiniGameClose}
          onAwardBonusRp={() => handleAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {(activeMiniGame?.type === 'phoenix' || activeMiniGame?.equipId === 'eq_phoenix') && (
        <PhoenixIceDigGame
          wreckId={activeMiniGame.equipId}
          onSuccess={handleMiniGameSuccess}
          onClose={handleMiniGameClose}
          onAwardBonusRp={() => handleAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {(activeMiniGame?.type === 'spirit' || activeMiniGame?.equipId === 'eq_spirit') && (
        <SpiritWheelGame
          wreckId={activeMiniGame.equipId}
          onSuccess={handleMiniGameSuccess}
          onClose={handleMiniGameClose}
          onAwardBonusRp={() => handleAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {(activeMiniGame?.type === 'deep_space' || activeMiniGame?.equipId === 'eq_deep_space_dish') && (
        <DeepSpaceDishGame
          wreckId={activeMiniGame.equipId}
          onSuccess={handleMiniGameSuccess}
          onClose={handleMiniGameClose}
          onAwardBonusRp={() => handleAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {(activeMiniGame?.type === 'lrv_buggy' || activeMiniGame?.equipId === 'eq_lrv_buggy') && (
        <ApolloLrvGame
          wreckId={activeMiniGame.equipId}
          onSuccess={handleMiniGameSuccess}
          onClose={handleMiniGameClose}
          onAwardBonusRp={() => handleAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {(activeMiniGame?.type === 'surveyor' || activeMiniGame?.equipId === 'eq_surveyor') && (
        <SurveyorSalvageGame
          wreckId={activeMiniGame.equipId}
          onSuccess={handleMiniGameSuccess}
          onClose={handleMiniGameClose}
          onAwardBonusRp={() => handleAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {activeMiniGame?.type === 'marathon' && (
        <OpportunityBlueberryGame
          wreckId={activeMiniGame.equipId}
          onSuccess={handleMiniGameSuccess}
          onClose={handleMiniGameClose}
          onAwardBonusRp={() => handleAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {activeMiniGame?.type === 'insight' && activeMiniGame.equipId !== 'eq_deep_space_dish' && (
        <InSightSeismicGame
          wreckId={activeMiniGame.equipId}
          onSuccess={handleMiniGameSuccess}
          onClose={handleMiniGameClose}
          onAwardBonusRp={() => handleAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {activeMiniGame?.type === 'quiz' && activeMiniGame.def.miniGameParams?.quiz && (
        <FieldQuizModal
          title={activeMiniGame.def.name}
          quiz={activeMiniGame.def.miniGameParams.quiz}
          onSuccess={handleMiniGameSuccess}
          onClose={handleMiniGameClose}
        />
      )}

      {/* F3 Debug Overlay & Teleportation Panel (Only in Dev or ?debug=1) */}
      {showDebug && isDebugMode && !isLaunching && !showEnding && (
        <div data-testid="debug-panel" className="absolute top-16 left-4 z-40 p-4 rounded-xl bg-black/90 backdrop-blur-md border border-cyan-500/40 text-[11px] font-mono text-cyan-300 space-y-2 pointer-events-auto shadow-2xl max-w-sm max-h-[75vh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-cyan-500/30 pb-1">
            <span className="font-bold text-white">WORLD DEBUG (F3)</span>
            <span className="text-[10px] text-slate-400">T: Teleport · F4: Atlas</span>
          </div>

          <div className="grid grid-cols-2 gap-1 text-[10px]">
            <div>FPS: <span className="text-emerald-400 font-bold">{debugInfo.fps}</span></div>
            <div>Seed: <span className="text-slate-200">{debugInfo.seed}</span></div>
            <div>Tile: <span className="text-slate-200">({debugInfo.tileX}, {debugInfo.tileY})</span></div>
            <div>Biome: <span className="text-amber-300 uppercase">{debugInfo.biome}</span></div>
            <div>Player: <span className="text-amber-400 font-bold uppercase">{debugInfo.playerFacing}</span></div>
            <div>Nova: <span className="text-cyan-300 font-bold uppercase">{debugInfo.novaFacing}</span></div>
            <div>Parts: <span className="text-cyan-300">{completedEquipmentIds.length}/8</span></div>
            <div>Chunks: <span className="text-slate-200">{debugInfo.chunksLoaded}</span></div>
            <div>Explored: <span className="text-emerald-400 font-bold">{debugInfo.exploredTiles}</span> t</div>
            <div>Radar: <span className="text-cyan-300">{debugInfo.viewRadius}t</span> (rev {debugInfo.revealRadius}t)</div>
            <div className="col-span-2 text-[9px] text-slate-400 truncate">
              Spr: <span className="text-slate-200">{debugInfo.playerSprite}</span>
            </div>
            <div className="col-span-2 text-[9px] text-slate-400 truncate">
              Keys: <span className="text-emerald-400 font-bold">{debugInfo.heldKeysList}</span>
            </div>
          </div>

          {/* Action Buttons: Teleport & Tile Debugger */}
          <div className="grid grid-cols-4 gap-1.5 pt-1">
            <button
              data-testid="tp-ship-btn"
              onClick={teleportToShip}
              className="py-1 px-1 rounded bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-400/50 text-indigo-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              🚀 TP Ship
            </button>
            <button
              data-testid="tp-wreck-btn"
              onClick={teleportToNearestUncompleted}
              className="py-1 px-1 rounded bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-400/50 text-cyan-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              ⚡ TP Wreck
            </button>
            <button
              data-testid="tp-sample-btn"
              onClick={teleportToNearestSample}
              className="py-1 px-1 rounded bg-purple-600/30 hover:bg-purple-600/50 border border-purple-400/50 text-purple-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              💎 TP Sample
            </button>
            <button
              onClick={() => setShowTileDebug(true)}
              className="py-1 px-1 rounded bg-amber-600/30 hover:bg-amber-600/50 border border-amber-400/50 text-amber-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              🔍 Atlas
            </button>
          </div>

          {/* Save / Load / Reset / Grant Parts Debug Buttons */}
          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-800">
            <button
              onClick={handleManualSave}
              className="py-1 px-1.5 rounded bg-emerald-700/30 hover:bg-emerald-700/50 border border-emerald-500/50 text-emerald-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              💾 Save Now
            </button>
            <button
              onClick={handleManualLoad}
              className="py-1 px-1.5 rounded bg-blue-700/30 hover:bg-blue-700/50 border border-blue-500/50 text-blue-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              📂 Load Save
            </button>
            <button
              onClick={handleManualReset}
              className="py-1 px-1.5 rounded bg-rose-700/30 hover:bg-rose-700/50 border border-rose-500/50 text-rose-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              🔄 Reset Save
            </button>
            <button
              data-testid="grant-one-part-btn"
              onClick={handleGrantOnePart}
              className="py-1 px-1.5 rounded bg-cyan-600/40 hover:bg-cyan-600/60 border border-cyan-400 text-cyan-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              ⚡ Grant 1 Part
            </button>
            <button
              data-testid="grant-parts-btn"
              onClick={handleGrantAllParts}
              className="col-span-2 py-1 px-1.5 rounded bg-amber-500/40 hover:bg-amber-500/60 border border-amber-400 text-amber-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors shadow-[0_0_10px_rgba(245,158,11,0.3)]"
            >
              ⚡ Grant 8 Parts
            </button>
          </div>

          {/* List of Equipment Locations */}
          <div className="space-y-1 pt-1 border-t border-slate-800">
            <div className="text-[10px] uppercase text-slate-400 font-bold">Equipment List (8 items):</div>
            {equipmentListRef.current.map((eq) => {
              const isDone = completedEquipmentIds.includes(eq.def.id);
              const player = playerRef.current;
              const dist = Math.round(Math.hypot(player.x - eq.worldX, player.y - eq.worldY) / 16);

              return (
                <div
                  key={eq.def.id}
                  data-eq-id={eq.def.id}
                  className="flex items-center justify-between p-1 rounded bg-slate-900/60 border border-slate-800/80 text-[10px]"
                >
                  <div className="truncate mr-2">
                    <span className={isDone ? 'text-slate-500 line-through' : 'text-slate-200'}>
                      {eq.def.name.split('(')[0].trim()}
                    </span>
                    <span className="text-slate-500 ml-1">({dist}t)</span>
                  </div>

                  <button
                    onClick={() => teleportToEquipment(eq.tileX, eq.tileY)}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono cursor-pointer shrink-0 ${
                      isDone
                        ? 'bg-slate-800 text-slate-500'
                        : 'bg-cyan-500/20 hover:bg-cyan-500/40 text-cyan-300 border border-cyan-500/40'
                    }`}
                  >
                    {isDone ? 'DONE' : 'GOTO'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tile Debugger Modal */}
      {showTileDebug && (
        <TileDebugModal onClose={() => setShowTileDebug(false)} />
      )}

      {/* Circular Minimap & Enlarged Full Map Overlay */}
      {!isLaunching && !showEnding && (
        <MinimapHUD
          canvasRef={minimapCanvasRef}
          overlayCanvasRef={overlayCanvasRef}
          isOpen={isMapOpen}
          exploredCount={debugInfo.exploredTiles}
          totalChunks={debugInfo.exploredChunks}
          onToggle={() => {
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
          onClose={() => setIsMapOpen(false)}
        />
      )}

      {/* NOVA Interactive AI Companion Chatbot Modal */}
      <NovaChatModal
        isOpen={isNovaChatOpen}
        onClose={() => {
          sound.playClick();
          setIsNovaChatOpen(false);
        }}
        getGameContext={buildMarsContext}
      />

      {/* Planetary Exploration Codex Modal */}
      {showCodex && (
        <MissionArchiveModal
          completedEquipmentIds={completedEquipmentIds}
          collectedSampleIds={collectedSampleIds}
          discoveredLandmarkIds={discoveredLandmarkIds}
          recoveredLogIds={recoveredLogIds}
          researchPoints={researchPoints}
          moonRelicIds={getSavedProgress().moonChapter?.relicIds || []}
          onClose={() => setShowCodex(false)}
        />
      )}

      {/* Crashed Spaceship & Subsystems Upgrades Terminal Modal */}
      {isShipTerminalOpen && (
        <div
          data-testid="ship-terminal-modal"
          onClick={closeShipTerminal}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-150 select-none cursor-pointer overflow-y-auto"
        >
          <div
            className="relative w-full max-w-4xl my-auto bg-slate-950 border border-cyan-500/50 rounded-2xl shadow-[0_0_50px_rgba(6,182,212,0.3)] overflow-hidden text-slate-100 flex flex-col max-h-[92vh] cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-3 border-b border-slate-800 bg-slate-900/70 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Wrench className="w-5 h-5 text-cyan-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-bold font-display tracking-wider text-white">
                  ASCENT VEHICLE & UPGRADES TERMINAL
                </h3>
              </div>
              <button
                data-testid="close-ship-terminal-btn"
                onClick={closeShipTerminal}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 font-mono text-xs overflow-y-auto flex-1 min-h-0 custom-scrollbar">
              {/* Top 2-Column Row: Ascent Vehicle Status & Research Points Balance */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Ascent Vehicle Status */}
                <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800 flex items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider">Ascent Vehicle Subsystems</div>
                    <div className="text-xs sm:text-sm font-bold text-white mt-0.5">
                      {collectedPartIds.length >= 8
                        ? isShipRepaired
                          ? 'Ready for Orbital Return Flight'
                          : 'All 8 Parts Found · Ready for Calibration'
                        : `Missing ${8 - collectedPartIds.length} Parts (${collectedPartIds.length}/8 Found)`}
                    </div>
                  </div>
                  {collectedPartIds.length >= 8 ? (
                    isShipRepaired ? (
                      <button
                        data-testid="terminal-launch-btn"
                        onClick={() => {
                          setIsShipTerminalOpen(false);
                          setIsLaunching(true);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer transition-colors shadow-md text-xs shrink-0 whitespace-nowrap"
                      >
                        Launch Ascent →
                      </button>
                    ) : (
                      <button
                        data-testid="terminal-repair-btn"
                        onClick={() => {
                          setIsShipTerminalOpen(false);
                          setIsRepairing(true);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold cursor-pointer transition-colors shadow-md text-xs shrink-0 whitespace-nowrap"
                      >
                        Calibrate & Repair →
                      </button>
                    )
                  ) : (
                    <span className="text-[10px] text-amber-400 font-bold px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30 shrink-0 whitespace-nowrap">
                      {8 - collectedPartIds.length} Wrecks Left
                    </span>
                  )}
                </div>

                {/* Research Points Balance Banner */}
                <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
                    <div>
                      <div className="text-[10px] text-amber-300/80 uppercase font-bold tracking-wider">Field Research Points</div>
                      <div className="text-sm sm:text-base font-bold text-white leading-tight">
                        <span data-testid="research-points-count">{researchPoints}</span> RP
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400 text-right leading-tight max-w-[130px] shrink-0">
                    Earned from Samples & Landmarks
                  </span>
                </div>
              </div>

              {/* 3 Upgrades in Responsive Grid (3 columns on desktop / tablet) */}
              <div className="space-y-2 pt-0.5">
                <div className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Subsystem Upgrades:</div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Upgrade 1: Jetpack Boost */}
                  {(() => {
                    const lvl = typeof upgrades.jetpack === 'number' ? upgrades.jetpack : (upgrades.jetpack ? 1 : 0);
                    const isMax = lvl >= 2;
                    const cost = isMax ? 0 : GAME_CONSTANTS.UPGRADE_COST.jetpack[lvl];
                    const canAfford = !isMax && researchPoints >= cost;
                    const needed = isMax ? 0 : Math.max(0, cost - researchPoints);
                    const effectText = lvl === 2 ? 'Sprint Drain: -50% (Lv.2 Max)' : lvl === 1 ? 'Sprint Drain: -30% (Lv.1)' : 'Sprint Drain: Standard (100%)';
                    return (
                      <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col justify-between gap-2.5">
                        <div className="space-y-1">
                          <div className="font-bold text-white flex items-center justify-between gap-1.5">
                            <span className="text-xs font-sans tracking-tight">Jetpack Thruster Capacitor</span>
                            {isMax && <span className="text-emerald-400 text-[10px] font-bold shrink-0">✓ MAX</span>}
                          </div>
                          <div className="flex items-center gap-1.5 py-0.5">
                            <div className="flex items-center gap-1">
                              <span className={`w-2 h-2 rounded-full ${lvl >= 1 ? 'bg-cyan-400 shadow-[0_0_6px_rgba(6,182,212,0.8)]' : 'bg-slate-800 border border-slate-700'}`} />
                              <span className={`w-2 h-2 rounded-full ${lvl >= 2 ? 'bg-cyan-400 shadow-[0_0_6px_rgba(6,182,212,0.8)]' : 'bg-slate-800 border border-slate-700'}`} />
                            </div>
                            <span className="text-[10px] font-mono text-slate-400">Level {lvl}/2</span>
                          </div>
                          <div className="text-[11px] text-slate-400 leading-snug">Extended thruster sprint duration with reduced battery drain rate.</div>
                          <div data-testid="effect-value-jetpack" className="text-[10px] text-cyan-300 font-bold pt-0.5">
                            {effectText}
                          </div>
                        </div>
                        <button
                          data-testid="buy-upgrade-jetpack"
                          onClick={() => handleBuyUpgrade('jetpack')}
                          disabled={isMax || !canAfford}
                          className={`w-full py-1.5 rounded-lg text-xs font-bold font-mono transition-colors ${
                            isMax
                              ? 'bg-slate-800 text-emerald-400 cursor-default border border-slate-700'
                              : canAfford
                              ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-md cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50'
                          }`}
                        >
                          {isMax ? 'Owned' : canAfford ? `Buy (${cost} RP)` : `Need ${needed} more RP`}
                        </button>
                      </div>
                    );
                  })()}

                  {/* Upgrade 2: Scan Radius */}
                  {(() => {
                    const lvl = typeof upgrades.scan === 'number' ? upgrades.scan : (upgrades.scan ? 1 : 0);
                    const isMax = lvl >= 2;
                    const cost = isMax ? 0 : GAME_CONSTANTS.UPGRADE_COST.scan[lvl];
                    const canAfford = !isMax && researchPoints >= cost;
                    const needed = isMax ? 0 : Math.max(0, cost - researchPoints);
                    const effectText = lvl === 2 ? 'Scan Radius: 420m (+50% Lv.2 Max)' : lvl === 1 ? 'Scan Radius: 350m (+25% Lv.1)' : 'Scan Radius: 280m (Standard)';
                    return (
                      <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col justify-between gap-2.5">
                        <div className="space-y-1">
                          <div className="font-bold text-white flex items-center justify-between gap-1.5">
                            <span className="text-xs font-sans tracking-tight">Deep Resonance Sonar Antenna</span>
                            {isMax && <span className="text-emerald-400 text-[10px] font-bold shrink-0">✓ MAX</span>}
                          </div>
                          <div className="flex items-center gap-1.5 py-0.5">
                            <div className="flex items-center gap-1">
                              <span className={`w-2 h-2 rounded-full ${lvl >= 1 ? 'bg-cyan-400 shadow-[0_0_6px_rgba(6,182,212,0.8)]' : 'bg-slate-800 border border-slate-700'}`} />
                              <span className={`w-2 h-2 rounded-full ${lvl >= 2 ? 'bg-cyan-400 shadow-[0_0_6px_rgba(6,182,212,0.8)]' : 'bg-slate-800 border border-slate-700'}`} />
                            </div>
                            <span className="text-[10px] font-mono text-slate-400">Level {lvl}/2</span>
                          </div>
                          <div className="text-[11px] text-slate-400 leading-snug">Expands NOVA's acoustic radar ping wave radius.</div>
                          <div data-testid="effect-value-scan" className="text-[10px] text-cyan-300 font-bold pt-0.5">
                            {effectText}
                          </div>
                        </div>
                        <button
                          data-testid="buy-upgrade-scan"
                          onClick={() => handleBuyUpgrade('scan')}
                          disabled={isMax || !canAfford}
                          className={`w-full py-1.5 rounded-lg text-xs font-bold font-mono transition-colors ${
                            isMax
                              ? 'bg-slate-800 text-emerald-400 cursor-default border border-slate-700'
                              : canAfford
                              ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-md cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50'
                          }`}
                        >
                          {isMax ? 'Owned' : canAfford ? `Buy (${cost} RP)` : `Need ${needed} more RP`}
                        </button>
                      </div>
                    );
                  })()}

                  {/* Upgrade 3: Minimap Reveal */}
                  {(() => {
                    const lvl = typeof upgrades.minimap === 'number' ? upgrades.minimap : (upgrades.minimap ? 1 : 0);
                    const isMax = lvl >= 2;
                    const cost = isMax ? 0 : GAME_CONSTANTS.UPGRADE_COST.minimap[lvl];
                    const canAfford = !isMax && researchPoints >= cost;
                    const needed = isMax ? 0 : Math.max(0, cost - researchPoints);
                    const effectText = lvl === 2 ? 'Reveal Radius: 26 tiles (+8 Lv.2 Max)' : lvl === 1 ? 'Reveal Radius: 22 tiles (+4 Lv.1)' : 'Reveal Radius: 18 tiles (Standard)';
                    return (
                      <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col justify-between gap-2.5">
                        <div className="space-y-1">
                          <div className="font-bold text-white flex items-center justify-between gap-1.5">
                            <span className="text-xs font-sans tracking-tight">Orbital Cartography Uplink</span>
                            {isMax && <span className="text-emerald-400 text-[10px] font-bold shrink-0">✓ MAX</span>}
                          </div>
                          <div className="flex items-center gap-1.5 py-0.5">
                            <div className="flex items-center gap-1">
                              <span className={`w-2 h-2 rounded-full ${lvl >= 1 ? 'bg-cyan-400 shadow-[0_0_6px_rgba(6,182,212,0.8)]' : 'bg-slate-800 border border-slate-700'}`} />
                              <span className={`w-2 h-2 rounded-full ${lvl >= 2 ? 'bg-cyan-400 shadow-[0_0_6px_rgba(6,182,212,0.8)]' : 'bg-slate-800 border border-slate-700'}`} />
                            </div>
                            <span className="text-[10px] font-mono text-slate-400">Level {lvl}/2</span>
                          </div>
                          <div className="text-[11px] text-slate-400 leading-snug">Expands the fog-of-war exploration reveal radius.</div>
                          <div data-testid="effect-value-minimap" className="text-[10px] text-cyan-300 font-bold pt-0.5">
                            {effectText}
                          </div>
                        </div>
                        <button
                          data-testid="buy-upgrade-minimap"
                          onClick={() => handleBuyUpgrade('minimap')}
                          disabled={isMax || !canAfford}
                          className={`w-full py-1.5 rounded-lg text-xs font-bold font-mono transition-colors ${
                            isMax
                              ? 'bg-slate-800 text-emerald-400 cursor-default border border-slate-700'
                              : canAfford
                              ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-md cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50'
                          }`}
                        >
                          {isMax ? 'Owned' : canAfford ? `Buy (${cost} RP)` : `Need ${needed} more RP`}
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-2.5 border-t border-slate-800 bg-slate-900/40 flex items-center justify-between shrink-0">
              <span className="text-[10px] font-mono text-slate-500 hidden sm:inline">
                Click outside or press [Esc] to exit
              </span>
              <button
                data-testid="exit-ship-terminal-btn"
                onClick={closeShipTerminal}
                className="ml-auto px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold font-mono text-xs cursor-pointer transition-colors"
              >
                Exit Terminal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Autosave Notification Toast */}
      {saveToast && (
        <div className="absolute top-20 right-4 z-50 px-3.5 py-2 rounded-xl bg-slate-950/95 border border-emerald-500/60 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.4)] flex items-center gap-2 text-xs font-mono animate-in fade-in duration-200 pointer-events-none">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{saveToast}</span>
        </div>
      )}

      {/* SPACECRAFT REPAIR SCENE */}
      {isRepairing && (
        <SpacecraftRepairScene
          collectedPartIds={collectedPartIds}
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
          onClose={() => setIsRepairing(false)}
        />
      )}

      {/* LAUNCH CINEMATIC */}
      {isLaunching && (
        <LaunchCinematic
          onCinematicComplete={() => {
            setIsLaunching(false);
            setShowEnding(true);
          }}
        />
      )}

      {/* ENDING VICTORY SCREEN */}
      {showEnding && (
        <EndingScreen
          playTimeSeconds={playTimeRef.current}
          partsCount={collectedPartIdsRef.current.length}
          totalParts={8}
          exploredTiles={fogRef.current.getExploredTilesCount()}
          seed={config.seed}
          recoveredLogIds={recoveredLogIds}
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
            } else {
              if (onRestartWithSeed) {
                onRestartWithSeed(config.seed);
              } else {
                window.location.reload();
              }
            }
          }}
          onReturnToMenu={() => {
            if (onExitToMenu) onExitToMenu();
          }}
          onOpenCredits={() => setShowCredits(true)}
        />
      )}

      {/* CREDITS MODAL */}
      {showCredits && (
        <CreditsModal onClose={() => setShowCredits(false)} />
      )}

      {/* Desktop Ability Deck (Bottom Left) */}
      {!isLaunching && !showEnding && (
        <div className="hidden sm:flex absolute bottom-4 left-4 z-20 flex-col gap-2 pointer-events-none">
          
          {/* Thruster Jetpack Battery Gauge */}
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 shadow-xl pointer-events-auto">
            <Flame className={`w-4 h-4 ${sprintEnergy > 20 ? 'text-amber-400 animate-pulse' : 'text-slate-500'}`} />
            <div className="flex flex-col gap-1 w-32">
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-slate-300 font-bold">JETPACK BOOST</span>
                <span className={`font-bold ${sprintEnergy > 20 ? 'text-cyan-400' : 'text-red-400'}`}>{sprintEnergy}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    sprintEnergy > 20 ? 'bg-gradient-to-r from-amber-500 to-cyan-400' : 'bg-red-500'
                  }`}
                  style={{ width: `${sprintEnergy}%` }}
                />
              </div>
            </div>
            <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] font-mono text-slate-300 font-semibold">
              SHIFT
            </span>
          </div>

          {/* Sonar Radar Scan Ability */}
          <button
            onClick={triggerSonarScan}
            disabled={sonarCooldown > 0}
            className={`flex items-center gap-2.5 p-2 rounded-xl backdrop-blur-md border shadow-xl pointer-events-auto transition-all cursor-pointer ${
              sonarCooldown <= 0
                ? 'bg-cyan-950/80 border-cyan-400/80 hover:bg-cyan-900 text-cyan-200 shadow-[0_0_15px_rgba(6,182,212,0.3)] active:scale-95'
                : 'bg-slate-950/80 border-slate-800 text-slate-500 cursor-not-allowed'
            }`}
            title="Sonar Radar Scan [Space or Q]"
          >
            <Radio className={`w-4 h-4 ${sonarCooldown <= 0 ? 'text-cyan-400 animate-pulse' : 'text-slate-600'}`} />
            <div className="text-left font-mono text-[10px]">
              <div className="font-bold uppercase tracking-wider">
                {sonarCooldown <= 0 ? 'SONAR PING READY' : `RECHARGING (${sonarCooldown}s)`}
              </div>
              <div className="text-[9px] text-slate-400">Sweeps & vectors nearby wrecks</div>
            </div>
            <span className="ml-auto px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] font-mono text-slate-300 font-semibold">
              SPACE / Q
            </span>
          </button>

          {/* Controls Legend */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950/80 backdrop-blur-sm border border-slate-800/80 text-[10px] font-mono text-slate-400">
            <span className="text-cyan-400 font-bold">WASD:</span> Move
            <span className="text-slate-600 mx-1">·</span>
            <span className="text-cyan-400 font-bold">[E]:</span> Interact
            <span className="text-slate-600 mx-1">·</span>
            <button
              onClick={triggerPetNova}
              className="text-pink-400 hover:text-pink-300 font-bold cursor-pointer underline pointer-events-auto"
              title="Pet NOVA Companion"
            >
              [P] Pet NOVA
            </button>
            <span className="text-slate-600 mx-1">·</span>
            <button
              onClick={() => {
                sound.playClick();
                sound.playNovaChirp();
                setIsNovaChatOpen(true);
              }}
              className="text-cyan-300 hover:text-cyan-100 font-bold cursor-pointer underline pointer-events-auto"
              title="Chat with NOVA AI Companion"
            >
              [N] Chat NOVA
            </button>
            <span className="text-slate-600 mx-1">·</span>
            <span className="text-cyan-400 font-bold">[M]:</span> Map
            {isDebugMode && (
              <>
                <span className="text-slate-600 mx-1">·</span>
                <span className="text-cyan-400 font-bold">F3:</span> Debug
              </>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* NOVA AI Companion Quick Trigger (Bottom-Right HUD Prompt) */}
      {/* ======================================================== */}
      {!isLaunching && !showEnding && (
        <div
          data-testid="nova-chat-trigger"
          className="absolute sm:bottom-48 sm:right-4 bottom-56 right-4 z-20 pointer-events-auto select-none"
        >
          <button
            onClick={() => {
              sound.playClick();
              sound.playNovaChirp();
              setIsNovaChatOpen((prev) => !prev);
            }}
            className="group px-3.5 py-2 rounded-2xl bg-slate-950/90 hover:bg-slate-900 border border-cyan-500/50 hover:border-cyan-400 text-cyan-300 hover:text-cyan-100 shadow-[0_0_20px_rgba(6,182,212,0.3)] hover:shadow-[0_0_30px_rgba(6,182,212,0.5)] transition-all cursor-pointer flex items-center gap-2 backdrop-blur-md active:scale-95"
            title="Press [N] or tap to chat with NOVA AI Companion"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500" />
            </span>
            <span className="text-xs font-mono font-bold tracking-wide">
              🤖 [N] Tap to Chat with NOVA
            </span>
          </button>
        </div>
      )}

      {/* Desktop Proximity Interaction Prompt Banner */}
      {!isShipTerminalOpen && !isLaunching && !showEnding && (nearbyEquipment || isNearShip || nearbySample || canProbeCanyon) && (
        <div
          data-testid="interact-prompt"
          onClick={handleTouchInteract}
          className="hidden sm:flex absolute bottom-14 left-1/2 -translate-x-1/2 z-30 px-5 py-2.5 rounded-2xl bg-slate-950/90 backdrop-blur-md border border-cyan-400 text-xs font-mono items-center gap-3 animate-pulse cursor-pointer pointer-events-auto shadow-[0_0_30px_rgba(6,182,212,0.4)]"
        >
          <span className="p-1 px-2 rounded-lg bg-cyan-400 text-slate-950 font-bold font-mono">
            [E]
          </span>
          <span className="text-white font-bold">
            {nearbyEquipment
              ? `SALVAGE ${nearbyEquipment.def.name.toUpperCase()}`
              : isShipRepaired
              ? 'COMMENCE ORBITAL RETURN LAUNCH'
              : isNearShip
              ? collectedPartIds.length >= 8
                ? 'COMMENCE SPACECRAFT REPAIR'
                : 'INSPECT CRASHED SPACECRAFT'
              : nearbySample
              ? `COLLECT ${nearbySample.def.name.toUpperCase()}`
              : canProbeCanyon
              ? 'DEPLOY DEPTH SOUNDER PROBE (+3 RP)'
              : 'INTERACT'}
          </span>
        </div>
      )}

      {/* Touch Interaction & D-Pad Controls (Mobile) */}
      {!isShipTerminalOpen && !isLaunching && !showEnding && (
        <div className="sm:hidden absolute bottom-4 left-4 right-4 z-20 flex items-end justify-between pointer-events-none">
          
          {/* Virtual D-Pad */}
          <div data-testid="virtual-dpad" className="flex flex-col items-center pointer-events-auto">
            <button
              onPointerDown={(e) => {
                try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
                handleTouchDir('up', true);
              }}
              onPointerUp={(e) => {
                try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                handleTouchDir('up', false);
              }}
              onPointerCancel={(e) => {
                try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                handleTouchDir('up', false);
              }}
              onPointerLeave={() => handleTouchDir('up', false)}
              className="w-11 h-11 rounded-lg bg-slate-900/80 border border-slate-700 active:bg-cyan-900 text-slate-200 flex items-center justify-center font-bold"
            >
              ▲
            </button>
            <div className="flex gap-2 my-1">
              <button
                onPointerDown={(e) => {
                  try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
                  handleTouchDir('left', true);
                }}
                onPointerUp={(e) => {
                  try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                  handleTouchDir('left', false);
                }}
                onPointerCancel={(e) => {
                  try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                  handleTouchDir('left', false);
                }}
                onPointerLeave={() => handleTouchDir('left', false)}
                className="w-11 h-11 rounded-lg bg-slate-900/80 border border-slate-700 active:bg-cyan-900 text-slate-200 flex items-center justify-center font-bold"
              >
                ◀
              </button>
              <button
                onPointerDown={(e) => {
                  try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
                  handleTouchDir('down', true);
                }}
                onPointerUp={(e) => {
                  try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                  handleTouchDir('down', false);
                }}
                onPointerCancel={(e) => {
                  try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                  handleTouchDir('down', false);
                }}
                onPointerLeave={() => handleTouchDir('down', false)}
                className="w-11 h-11 rounded-lg bg-slate-900/80 border border-slate-700 active:bg-cyan-900 text-slate-200 flex items-center justify-center font-bold"
              >
                ▼
              </button>
              <button
                onPointerDown={(e) => {
                  try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
                  handleTouchDir('right', true);
                }}
                onPointerUp={(e) => {
                  try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                  handleTouchDir('right', false);
                }}
                onPointerCancel={(e) => {
                  try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                  handleTouchDir('right', false);
                }}
                onPointerLeave={() => handleTouchDir('right', false)}
                className="w-11 h-11 rounded-lg bg-slate-900/80 border border-slate-700 active:bg-cyan-900 text-slate-200 flex items-center justify-center font-bold"
              >
                ▶
              </button>
            </div>
          </div>

          {/* Mobile Ability & Action Buttons */}
          <div className="flex flex-col items-end gap-2 pointer-events-auto">
            
            {/* Boost & Scan Mini Buttons */}
            <div className="flex items-center gap-2">
              <button
                onPointerDown={(e) => {
                  try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
                  touchStateRef.current.boost = true;
                }}
                onPointerUp={(e) => {
                  try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                  touchStateRef.current.boost = false;
                }}
                onPointerCancel={(e) => {
                  try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                  touchStateRef.current.boost = false;
                }}
                onPointerLeave={() => {
                  touchStateRef.current.boost = false;
                }}
                className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center border font-mono text-[9px] font-bold shadow-lg transition-transform active:scale-95 ${
                  sprintEnergy > 15
                    ? 'bg-amber-600/90 active:bg-amber-500 border-amber-400 text-amber-100 shadow-[0_0_15px_rgba(245,158,11,0.4)]'
                    : 'bg-slate-900/80 border-slate-800 text-slate-500'
                }`}
              >
                <Flame className="w-4 h-4 text-white" />
                <span>BOOST</span>
              </button>

              <button
                onClick={triggerSonarScan}
                disabled={sonarCooldown > 0}
                className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center border font-mono text-[9px] font-bold shadow-lg transition-transform active:scale-95 ${
                  sonarCooldown <= 0
                    ? 'bg-cyan-600/90 active:bg-cyan-500 border-cyan-400 text-cyan-100 shadow-[0_0_15px_rgba(6,182,212,0.4)]'
                    : 'bg-slate-900/80 border-slate-800 text-slate-500'
                }`}
              >
                <Radio className="w-4 h-4 text-white" />
                <span>{sonarCooldown > 0 ? `${sonarCooldown}s` : 'SCAN'}</span>
              </button>
            </div>

            {/* Mobile Touch Interact Button */}
            {(nearbyEquipment || isNearShip || nearbySample || canProbeCanyon) && (
              <button
                data-testid="touch-interact-btn"
                onClick={handleTouchInteract}
                className={`px-5 py-3 rounded-2xl font-bold font-mono text-xs shadow-lg animate-pulse flex items-center gap-2 cursor-pointer ${
                  nearbyEquipment
                    ? 'bg-cyan-400 active:bg-cyan-300 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.6)]'
                    : isShipRepaired
                    ? 'bg-sky-400 active:bg-sky-300 text-slate-950 shadow-[0_0_20px_rgba(56,189,248,0.6)]'
                    : isNearShip
                    ? collectedPartIds.length >= 8
                      ? 'bg-emerald-400 active:bg-emerald-300 text-slate-950 shadow-[0_0_20px_rgba(34,197,94,0.6)]'
                      : 'bg-amber-400 active:bg-amber-300 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.6)]'
                    : nearbySample
                    ? 'bg-emerald-400 active:bg-emerald-300 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.6)]'
                    : canProbeCanyon
                    ? 'bg-indigo-400 active:bg-indigo-300 text-slate-950 shadow-[0_0_20px_rgba(129,140,248,0.6)]'
                    : 'bg-cyan-400 active:bg-cyan-300 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.6)]'
                }`}
              >
                <span>
                  {nearbyEquipment
                    ? '[E] SALVAGE'
                    : isShipRepaired
                    ? '[E] LAUNCH'
                    : isNearShip
                    ? collectedPartIds.length >= 8
                      ? '[E] REPAIR SHIP'
                      : '[E] INSPECT SHIP'
                    : nearbySample
                    ? '[E] SAMPLE'
                    : canProbeCanyon
                    ? '[E] PROBE'
                    : '[E] INTERACT'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
