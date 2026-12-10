import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { sound } from '../systems/audio';
import { isReduceMotionEnabled, saveProgress, getSavedProgress, GameProgress } from '../systems/saveManager';
import { isDebugMode } from '../systems/debug';
import { getMoonMapData, RelicDef, SecretDef, IceDepositDef, MonumentDef, LunarRockDef } from '../data/moonMap';
import { GAME_CONSTANTS } from '../data/gameFacts';
import { pushNovaEvent, clearNovaEvents, MoonGameContext } from '../data/novaContext';
import { useDirectionalInput } from '../systems/useDirectionalInput';
import { useMoonInput } from './moon/useMoonInput';
import { updateMoonFrame } from './moon/moonUpdate';
import { renderMoonFrame, MOON_CAMERA_ZOOM } from './moon/moonRenderer';
import { MoonHud } from './moon/MoonHud';
import { MoonModals } from './moon/MoonModals';
import type {
  DustParticle,
  FlyingGolfBallState,
  Footprint,
  KineticImpactFlash,
  LunarRoverState,
  Micrometeorite,
  MoonDialogueState,
  MoonNovaState,
  MoonPlayerState,
  MoonSceneProps,
  SeismicWave,
} from './moon/moonTypes';

const TILE_SIZE = GAME_CONSTANTS.TILE_PX;
const HOP_AIRTIME = GAME_CONSTANTS.MOON.HOP_AIRTIME_S; // 0.7-0.9s

export const MoonScene: React.FC<MoonSceneProps> = ({
  onComplete,
  onSkip,
  isMuted,
  onToggleSound,
}) => {
  const mapData = useMemo(() => getMoonMapData(), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Saved progress & collected relics
  const [relicIds, setRelicIds] = useState<string[]>(() => {
    const saved = getSavedProgress();
    return saved.moonChapter?.relicIds || [];
  });
  const relicIdsRef = useRef<string[]>(relicIds);
  relicIdsRef.current = relicIds;

  const moonStartMsRef = useRef<number>(Date.now());
  const moonCompletedRef = useRef<boolean>(Boolean(getSavedProgress().moonChapter?.completed));
  useEffect(() => {
    clearNovaEvents();
  }, []);

  // Saved secrets & anomalies
  const [secretIds, setSecretIds] = useState<string[]>(() => {
    const saved = getSavedProgress();
    return saved.moonChapter?.secretIds || [];
  });
  const secretIdsRef = useRef<string[]>(secretIds);
  secretIdsRef.current = secretIds;

  // Active Toast & Notification
  const [toast, setToast] = useState<string | null>(null);

  // Dialogue & MiniGame state
  const [novaDialogue, setNovaDialogue] = useState<{
    text: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);
  const novaDialogueRef = useRef(novaDialogue);
  novaDialogueRef.current = novaDialogue;

  const showDialogue = useCallback((dialogue: { text: string; actionLabel?: string; onAction?: () => void } | null) => {
    if (dialogue) {
      sound.playQuindarTone(false);
    } else if (novaDialogueRef.current) {
      sound.playQuindarTone(true);
    }
    setNovaDialogue(dialogue);
  }, []);

  const [activeRelic, setActiveRelic] = useState<RelicDef | null>(null);
  const activeRelicRef = useRef(activeRelic);
  activeRelicRef.current = activeRelic;

  const [showEarthrise, setShowEarthrise] = useState(false);
  const showEarthriseRef = useRef(showEarthrise);
  showEarthriseRef.current = showEarthrise;

  // Nearby Relic & Secret for UI prompts
  const [nearbyRelic, setNearbyRelic] = useState<RelicDef | null>(null);
  const nearbyRelicRef = useRef(nearbyRelic);
  nearbyRelicRef.current = nearbyRelic;

  const [nearbySecret, setNearbySecret] = useState<SecretDef | null>(null);
  const nearbySecretRef = useRef(nearbySecret);
  nearbySecretRef.current = nearbySecret;

  // Saved Water Ice Deposits & PSR State
  const [iceScannedIds, setIceScannedIds] = useState<string[]>(() => {
    const saved = getSavedProgress();
    return saved.moonChapter?.iceScannedIds || [];
  });
  const iceScannedIdsRef = useRef<string[]>(iceScannedIds);
  iceScannedIdsRef.current = iceScannedIds;

  const [nearbyIce, setNearbyIce] = useState<IceDepositDef | null>(null);
  const nearbyIceRef = useRef(nearbyIce);
  nearbyIceRef.current = nearbyIce;

  // Saved historical monuments
  const [monumentIds, setMonumentIds] = useState<string[]>(() => {
    const saved = getSavedProgress();
    return saved.moonChapter?.monumentIds || [];
  });
  const monumentIdsRef = useRef<string[]>(monumentIds);
  monumentIdsRef.current = monumentIds;

  const [nearbyMonument, setNearbyMonument] = useState<MonumentDef | null>(null);
  const nearbyMonumentRef = useRef<MonumentDef | null>(null);
  nearbyMonumentRef.current = nearbyMonument;

  // Phase 10: Saved Lunar Geological Rock Samples
  const [lunarRockIds, setLunarRockIds] = useState<string[]>(() => {
    const saved = getSavedProgress();
    return saved.moonChapter?.lunarRockIds || [];
  });
  const lunarRockIdsRef = useRef<string[]>(lunarRockIds);
  lunarRockIdsRef.current = lunarRockIds;

  const [nearbyRock, setNearbyRock] = useState<LunarRockDef | null>(null);
  const nearbyRockRef = useRef<LunarRockDef | null>(null);
  nearbyRockRef.current = nearbyRock;

  // Phase 10: ALSEP Active Seismic Thumper
  const [thumperFired, setThumperFired] = useState<boolean>(() => {
    const saved = getSavedProgress();
    return saved.moonChapter?.thumperFired || false;
  });
  const thumperFiredRef = useRef<boolean>(thumperFired);
  thumperFiredRef.current = thumperFired;

  const [nearbyThumper, setNearbyThumper] = useState(false);
  const nearbyThumperRef = useRef(false);

  const seismicWavesRef = useRef<SeismicWave[]>([]);

  // Nova Petting State
  const [canPetNova, setCanPetNova] = useState(false);
  const canPetNovaRef = useRef(false);

  const hasTriggeredIceTransmissionRef = useRef(false);

  // Dynamic Helmet Floodlight Angle
  const flashlightAngleRef = useRef(0);

  // Flying Golf Ball State for Apollo 14 Easter Egg
  const flyingGolfBallRef = useRef<{
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    trail: { x: number; y: number }[];
    active: boolean;
  } | null>(null);

  // Phase 7: Dynamic Cosmic Environment Refs
  const micrometeoritesRef = useRef<Micrometeorite[]>([]);
  const impactFlashesRef = useRef<KineticImpactFlash[]>([]);
  const nextMeteorTimerRef = useRef(14 + Math.random() * 10);
  const cameraShakeRef = useRef(0);
  const hasTriggeredHorizonTransRef = useRef(false);
  const hasWitnessedMeteorRef = useRef(false);

  // Phase 8: Apollo Lunar Roving Vehicle (LRV "Moon Buggy")
  const roverRef = useRef<LunarRoverState>({
    x: 13 * TILE_SIZE + 8,
    y: 16 * TILE_SIZE + 8,
    angle: 0,
    speed: 0,
    steerAngle: 0,
    isDriving: false,
    bounceOffset: 0,
    roosterTimer: 0,
    dustTimer: 0,
    motorSoundTimer: 0,
  });
  const [nearbyRover, setNearbyRover] = useState(false);
  const nearbyRoverRef = useRef(false);
  const [isDrivingRover, setIsDrivingRover] = useState(false);
  const isDrivingRoverRef = useRef(false);
  const hasBoardedRoverRef = useRef(false);

  const playerRef = useRef({
    x: mapData.startTile.x * TILE_SIZE + 8,
    y: mapData.startTile.y * TILE_SIZE + 12,
    facing: 'right' as 'up' | 'down' | 'left' | 'right',
    isMoving: false,
    walkFrame: 0,
  });

  const lastSafeGroundRef = useRef({
    x: mapData.startTile.x * TILE_SIZE + 8,
    y: mapData.startTile.y * TILE_SIZE + 12,
  });

  // Hop state
  const [isHopping, setIsHopping] = useState(false);
  const isHoppingRef = useRef(false);
  const hopTimerRef = useRef(0);
  const hopCooldownRef = useRef(0);
  const hopDirRef = useRef({ x: 0, y: 0 });

  // Camera & view
  const cameraRef = useRef({
    x: mapData.startTile.x * TILE_SIZE + 8,
    y: mapData.startTile.y * TILE_SIZE + 12,
  });

  // Nova Companion state (with 1/6th gravity cat physics & playful companionship)
  const novaRef = useRef({
    x: mapData.startTile.x * TILE_SIZE - 8,
    y: mapData.startTile.y * TILE_SIZE + 12,
    facing: 'right' as 'up' | 'down' | 'left' | 'right',
    isMoving: false,
    walkFrame: 0,
    trail: [] as { x: number; y: number; facing: 'up' | 'down' | 'left' | 'right' }[],
    idleTimer: 0,
    hopTimer: 0,
    isHopping: false,
    hopLift: 0,
    floatOffset: 0,
    isPetting: false,
    petTimer: 0,
    pounceCooldown: 2.0,
    pounceTarget: null as { x: number; y: number } | null,
    ballChaseTimer: 0,
  });

  // NOVA Interactive AI Companion Chatbot Modal state
  const [isNovaChatOpen, setIsNovaChatOpen] = useState(false);
  const isNovaChatOpenRef = useRef(false);
  isNovaChatOpenRef.current = isNovaChatOpen;

  const { heldKeysRef, touchStateRef, handleTouchStick, clearAllInputs } = useDirectionalInput([
    activeRelic,
    novaDialogue,
    showEarthrise,
    isDrivingRover,
  ]);

  // Current Tile Coordinates for data attribute
  const [currentTile, setCurrentTile] = useState(`${mapData.startTile.x},${mapData.startTile.y}`);

  // Beacon overlay refs (updated directly at 60fps without React re-render churn)
  const beaconRef = useRef<HTMLDivElement | null>(null);
  const beaconArrowRef = useRef<HTMLDivElement | null>(null);

  // Persistent Footprints & Ballistic Vacuum Dust Particles
  const footprintsRef = useRef<Footprint[]>([]);
  const dustParticlesRef = useRef<DustParticle[]>([]);
  const playerDistSinceStepRef = useRef(0);
  const isLeftFootRef = useRef(false);
  const novaDistSinceStepRef = useRef(0);

  const spawnDust = useCallback((x: number, y: number, baseVx: number, baseVy: number, count = 2) => {
    const spawnCount = isReduceMotionEnabled() ? Math.max(1, Math.round(count * 0.25)) : count;
    for (let i = 0; i < spawnCount; i++) {
      const spread = (Math.random() - 0.5) * 16;
      const spreadVy = (Math.random() - 0.5) * 16;
      dustParticlesRef.current.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        z: Math.random() * 2 + 1,
        vx: baseVx + spread,
        vy: baseVy + spreadVy,
        vz: 14 + Math.random() * 18,
        size: Math.random() < 0.4 ? 2 : 1.2,
        alpha: 0.75 + Math.random() * 0.25,
        maxLife: 0.6 + Math.random() * 0.4,
        life: 0,
        color: Math.random() < 0.5 ? '#cbd5e1' : '#94a3b8',
      });
    }
  }, []);

  const spawnHopLaunchDust = useCallback((x: number, y: number) => {
    const total = isReduceMotionEnabled() ? 2 : 7;
    for (let i = 0; i < total; i++) {
      const angle = (i / total) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = 18 + Math.random() * 24;
      dustParticlesRef.current.push({
        x: x + Math.cos(angle) * 3,
        y: y + Math.sin(angle) * 2,
        z: 1 + Math.random() * 2,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd * 0.6,
        vz: 28 + Math.random() * 25,
        size: Math.random() < 0.5 ? 2 : 1.5,
        alpha: 0.85,
        maxLife: 0.8 + Math.random() * 0.4,
        life: 0,
        color: '#e2e8f0',
      });
    }
  }, []);

  const spawnHopLandDust = useCallback((x: number, y: number) => {
    const total = isReduceMotionEnabled() ? 4 : 16;
    for (let i = 0; i < total; i++) {
      const angle = (i / total) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const spd = 25 + Math.random() * 35;
      dustParticlesRef.current.push({
        x: x + Math.cos(angle) * 4,
        y: y + Math.sin(angle) * 3,
        z: 1 + Math.random() * 2,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd * 0.7,
        vz: 35 + Math.random() * 35,
        size: Math.random() < 0.35 ? 2.5 : 1.5,
        alpha: 0.9,
        maxLife: 0.9 + Math.random() * 0.5,
        life: 0,
        color: Math.random() < 0.6 ? '#cbd5e1' : '#f1f5f9',
      });
    }
  }, []);

  // Canvas resize listener ensuring canvas rect matches viewport immediately (<200ms)
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Reduce motion preference
  const reduceMotion = useMemo(() => isReduceMotionEnabled(), []);

  // Ambient sound setup: Vacuum / Moon
  useEffect(() => {
    sound.startAmbience('moon');
    sound.stopBiomeWind();
    return () => {
      sound.stopAmbience();
    };
  }, []);

  // QA Debug Hook: window.__moonTeleport & window.__moonDebug (gated behind isDebugMode)
  useEffect(() => {
    if (isDebugMode && typeof window !== 'undefined') {
      window.__moonTeleport = (tx: number, ty: number) => {
        showDialogue(null);
        playerRef.current.x = tx * TILE_SIZE + 8;
        playerRef.current.y = ty * TILE_SIZE + 12;
        cameraRef.current.x = playerRef.current.x;
        cameraRef.current.y = playerRef.current.y;
        const ch = mapData.tiles[ty]?.[tx];
        if (ch === '.') {
          lastSafeGroundRef.current = { x: playerRef.current.x, y: playerRef.current.y };
        }
        setCurrentTile(`${tx},${ty}`);
        return { success: true, tx, ty };
      };
      window.__moonDebug = {
        getPlayerSpriteHeight: () => 28 * MOON_CAMERA_ZOOM,
        getZoom: () => MOON_CAMERA_ZOOM,
      };
    }
    return () => {
      if (typeof window !== 'undefined') {
        delete window.__moonTeleport;
        delete window.__moonDebug;
      }
    };
  }, [mapData, showDialogue]);

  // When all 3 relics are logged, prompt for Earthrise whenever not in minigame or other dialogue
  useEffect(() => {
    if (relicIds.length >= 3 && !showEarthrise && !activeRelic && !novaDialogue) {
      const timer = setTimeout(() => {
        showDialogue({
          text: 'All three lunar relics logged! Look, Earth is rising ahead!',
          actionLabel: 'Observe Earthrise →',
          onAction: () => {
            showDialogue(null);
            setShowEarthrise(true);
          },
        });
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [relicIds.length, showEarthrise, activeRelic, novaDialogue, showDialogue]);

  // Start Hop Action
  const startHop = useCallback(() => {
    if (isHoppingRef.current || hopCooldownRef.current > 0) return;

    let dirX = 0;
    let dirY = 0;
    const keys = heldKeysRef.current;
    const touch = touchStateRef.current;

    if (keys.has('KeyA') || keys.has('ArrowLeft') || touch.left) dirX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight') || touch.right) dirX += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp') || touch.up) dirY -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown') || touch.down) dirY += 1;

    // If standing still when pressing hop, hop forward in facing direction
    if (dirX === 0 && dirY === 0) {
      const facing = playerRef.current.facing;
      if (facing === 'left') dirX = -1;
      else if (facing === 'right') dirX = 1;
      else if (facing === 'up') dirY = -1;
      else if (facing === 'down') dirY = 1;
    }

    const len = Math.hypot(dirX, dirY) || 1;
    hopDirRef.current = { x: dirX / len, y: dirY / len };

    isHoppingRef.current = true;
    setIsHopping(true);
    hopTimerRef.current = HOP_AIRTIME;
    spawnHopLaunchDust(playerRef.current.x, playerRef.current.y);
    sound.playClick();
  }, [spawnHopLaunchDust]);

  // Interact with Relic
  const triggerRelicInteract = useCallback((relic: RelicDef) => {
    sound.playClick();
    const alreadyFound = relicIdsRef.current.includes(relic.id);

    if (alreadyFound) {
      showDialogue({
        text: relic.replayLine,
      });
      return;
    }

    showDialogue({
      text: relic.oneLineHint,
      actionLabel: 'Log Relic →',
      onAction: () => {
        showDialogue(null);
        setActiveRelic(relic);
      },
    });
  }, [showDialogue]);

  // Interact with Secret Lunar Discovery
  const triggerSecretInteract = useCallback((secret: SecretDef) => {
    sound.playClick();
    const alreadyFound = secretIdsRef.current.includes(secret.id);

    if (alreadyFound) {
      if (secret.type === 'golf_ball') {
        flyingGolfBallRef.current = {
          x: secret.tileX * TILE_SIZE + 8,
          y: secret.tileY * TILE_SIZE + 8,
          z: 2,
          vx: 135,
          vy: -60,
          vz: 95,
          trail: [],
          active: true,
        };
        sound.playLaunchIgnition();
        novaRef.current.ballChaseTimer = 3.0;
        sound.playNovaChirp();
        spawnHopLaunchDust(novaRef.current.x, novaRef.current.y);
        showDialogue({
          text: `Alan Shepard's makeshift 6-iron strikes another golf ball into lunar orbit! Nova gives chase across the regolith!`,
        });
        return;
      }
      showDialogue({
        text: `${secret.name} is already logged in our expedition archive.`,
      });
      return;
    }

    const nextSecrets = Array.from(new Set([...secretIdsRef.current, secret.id]));
    setSecretIds(nextSecrets);
    secretIdsRef.current = nextSecrets;
    pushNovaEvent({
      atPlaySeconds: (Date.now() - moonStartMsRef.current) / 1000,
      type: 'moon_secret',
      detail: secret.name,
    });

    // Persist immediately to game progress
    const saved = getSavedProgress();
    const updated: GameProgress = {
      ...saved,
      currentChapter: 8,
      badges: Array.from(new Set([...(saved.badges || []), secret.badge])),
      moonChapter: {
        relicIds: relicIdsRef.current,
        secretIds: nextSecrets,
        iceScannedIds: iceScannedIdsRef.current,
        monumentIds: monumentIdsRef.current,
        lunarRockIds: lunarRockIdsRef.current,
        thumperFired: thumperFiredRef.current,
        completed: false,
        rpApplied: false,
      },
    };
    saveProgress(updated, true);

    if (secret.type === 'golf_ball') {
      flyingGolfBallRef.current = {
        x: secret.tileX * TILE_SIZE + 8,
        y: secret.tileY * TILE_SIZE + 8,
        z: 2,
        vx: 135,
        vy: -60,
        vz: 95,
        trail: [],
        active: true,
      };
      sound.playLaunchIgnition();
      // Nova cat zoomies: leaps in pursuit of the hit golf ball!
      novaRef.current.ballChaseTimer = 3.0;
      sound.playNovaChirp();
      spawnHopLaunchDust(novaRef.current.x, novaRef.current.y);
      setToast('SECRET DISCOVERED: APOLLO 14 GOLF BALL');
    } else if (secret.type === 'orange_glass') {
      sound.playCollectSample();
      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * Math.PI * 2;
        const spd = 20 + Math.random() * 25;
        dustParticlesRef.current.push({
          x: secret.tileX * TILE_SIZE + 8,
          y: secret.tileY * TILE_SIZE + 8,
          z: 1,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd * 0.7,
          vz: 25 + Math.random() * 25,
          size: 2,
          alpha: 1.0,
          maxLife: 1.2,
          life: 0,
          color: '#f97316',
        });
      }
      setToast('SAMPLE COLLECTED: ORANGE GLASS (+1 RP MARS)');
    } else if (secret.type === 'apollo_flag') {
      sound.playDiscovery();
      setToast('SECRET DISCOVERED: BLEACHED APOLLO 11 FLAG');
    }

    setTimeout(() => setToast(null), 3000);
    showDialogue({
      text: secret.discoveredLine,
    });
  }, [showDialogue]);

  // Interact / Scan Subsurface Water-Ice Deposit in Permanently Shadowed Regions
  const triggerIceScan = useCallback((ice: IceDepositDef) => {
    sound.playCollectSample();
    const alreadyScanned = iceScannedIdsRef.current.includes(ice.id);

    if (alreadyScanned) {
      showDialogue({
        text: `${ice.name}: telemetry confirmed. High-purity water-ice volatile crystals detected.`,
      });
      return;
    }

    const nextIce = Array.from(new Set([...iceScannedIdsRef.current, ice.id]));
    setIceScannedIds(nextIce);
    iceScannedIdsRef.current = nextIce;
    pushNovaEvent({
      atPlaySeconds: (Date.now() - moonStartMsRef.current) / 1000,
      type: 'moon_ice',
      detail: ice.name,
    });

    // Persist immediately to game progress
    const saved = getSavedProgress();
    const updated: GameProgress = {
      ...saved,
      currentChapter: 8,
      badges: Array.from(new Set([...(saved.badges || []), 'Permafrost Prospector'])),
      moonChapter: {
        relicIds: relicIdsRef.current,
        secretIds: secretIdsRef.current,
        iceScannedIds: nextIce,
        monumentIds: monumentIdsRef.current,
        lunarRockIds: lunarRockIdsRef.current,
        thumperFired: thumperFiredRef.current,
        completed: false,
        rpApplied: false,
      },
    };
    saveProgress(updated, true);

    // Glimmer sparkles burst
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const spd = 20 + Math.random() * 25;
      dustParticlesRef.current.push({
        x: ice.tileX * TILE_SIZE + 8,
        y: ice.tileY * TILE_SIZE + 8,
        z: 1,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd * 0.7,
        vz: 20 + Math.random() * 28,
        size: 2,
        alpha: 1.0,
        maxLife: 1.4,
        life: 0,
        color: i % 2 === 0 ? '#38bdf8' : '#e0f2fe',
      });
    }

    setToast(`WATER ICE SCANNED (${nextIce.length}/6)`);
    setTimeout(() => setToast(null), 3000);

    showDialogue({
      text: `${ice.name} verified! Crystalline volatiles frozen at cryogenic temperatures. Subsurface lunar ice is the key to deep space propellant and life support!`,
    });
  }, [showDialogue]);

  // Interact with Historical Lunar Monument
  const triggerMonumentInteract = useCallback((monument: MonumentDef) => {
    sound.playClick();
    const alreadyFound = monumentIdsRef.current.includes(monument.id);

    if (alreadyFound) {
      if (monument.type === 'fallen_astronaut') {
        sound.playSolemnChime();
      } else {
        sound.playSurveyorPing();
      }
      showDialogue({
        text: `${monument.name} is inscribed in our planetary exploration codex.`,
      });
      return;
    }

    const nextMonuments = Array.from(new Set([...monumentIdsRef.current, monument.id]));
    setMonumentIds(nextMonuments);
    monumentIdsRef.current = nextMonuments;
    pushNovaEvent({
      atPlaySeconds: (Date.now() - moonStartMsRef.current) / 1000,
      type: 'moon_monument',
      detail: monument.name,
    });

    // Persist immediately to game progress
    const saved = getSavedProgress();
    const updated: GameProgress = {
      ...saved,
      currentChapter: 8,
      badges: Array.from(new Set([...(saved.badges || []), monument.badge])),
      moonChapter: {
        relicIds: relicIdsRef.current,
        secretIds: secretIdsRef.current,
        iceScannedIds: iceScannedIdsRef.current,
        monumentIds: nextMonuments,
        lunarRockIds: lunarRockIdsRef.current,
        thumperFired: thumperFiredRef.current,
        completed: false,
        rpApplied: false,
      },
    };
    saveProgress(updated, true);

    if (monument.type === 'fallen_astronaut') {
      sound.playSolemnChime();
      setToast('MEMORIAL VISITED: THE FALLEN ASTRONAUT');
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const spd = 14 + Math.random() * 18;
        dustParticlesRef.current.push({
          x: monument.tileX * TILE_SIZE + 8,
          y: monument.tileY * TILE_SIZE + 8,
          z: 2,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd * 0.7,
          vz: 16 + Math.random() * 20,
          size: 2,
          alpha: 0.9,
          maxLife: 1.6,
          life: 0,
          color: i % 2 === 0 ? '#fde047' : '#f8fafc',
        });
      }
    } else {
      sound.playSurveyorPing();
      setToast('HISTORIC PROBE INSPECTED: SURVEYOR 3');
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2;
        const spd = 16 + Math.random() * 20;
        dustParticlesRef.current.push({
          x: monument.tileX * TILE_SIZE + 8,
          y: monument.tileY * TILE_SIZE + 8,
          z: 2,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd * 0.7,
          vz: 18 + Math.random() * 22,
          size: 2,
          alpha: 0.9,
          maxLife: 1.4,
          life: 0,
          color: i % 2 === 0 ? '#67e8f9' : '#e2e8f0',
        });
      }
    }

    setTimeout(() => setToast(null), 3000);
    showDialogue({
      text: monument.discoveredLine,
    });
  }, [showDialogue]);

  // Phase 10: Sample Geological Rock Specimen
  const triggerRockSample = useCallback((rock: LunarRockDef) => {
    sound.playClick();
    const alreadyFound = lunarRockIdsRef.current.includes(rock.id);

    if (alreadyFound) {
      sound.playGeologicalHammer();
      showDialogue({
        text: `${rock.name} specimen already collected and cataloged in the Lunar Return Kit.`,
      });
      return;
    }

    sound.playGeologicalHammer();
    const nextRocks = Array.from(new Set([...lunarRockIdsRef.current, rock.id]));
    setLunarRockIds(nextRocks);
    lunarRockIdsRef.current = nextRocks;
    pushNovaEvent({
      atPlaySeconds: (Date.now() - moonStartMsRef.current) / 1000,
      type: 'moon_rock',
      detail: rock.name,
    });

    const allThreeCollected = nextRocks.length >= 3;
    const earnedBadges = [rock.badge];
    if (allThreeCollected) {
      earnedBadges.push('Lunar Petrologist');
    }

    const saved = getSavedProgress();
    const currentBadges = saved.badges || [];
    const updated: GameProgress = {
      ...saved,
      currentChapter: 8,
      badges: Array.from(new Set([...currentBadges, ...earnedBadges])),
      moonChapter: {
        relicIds: relicIdsRef.current,
        secretIds: secretIdsRef.current,
        iceScannedIds: iceScannedIdsRef.current,
        monumentIds: monumentIdsRef.current,
        lunarRockIds: nextRocks,
        thumperFired: thumperFiredRef.current,
        completed: false,
        rpApplied: false,
      },
    };
    saveProgress(updated, true);

    // Particle burst with rock's distinct mineral color
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const spd = 16 + Math.random() * 24;
      dustParticlesRef.current.push({
        x: rock.tileX * TILE_SIZE + 8,
        y: rock.tileY * TILE_SIZE + 8,
        z: 2,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd * 0.7,
        vz: 18 + Math.random() * 22,
        size: Math.random() < 0.4 ? 2.5 : 1.5,
        alpha: 0.95,
        maxLife: 1.5,
        life: 0,
        color: i % 2 === 0 ? rock.color : '#f8fafc',
      });
    }

    setToast(
      allThreeCollected
        ? `GEOLOGY KIT COMPLETE: ${rock.name.toUpperCase()}`
        : `SPECIMEN COLLECTED: ${rock.name.toUpperCase()}`
    );
    setTimeout(() => setToast(null), 3500);

    showDialogue({
      text: allThreeCollected
        ? `[LUNAR PETROLOGY COMPLETE] Sampled ${rock.name} (${rock.chemicalFormula}, ${rock.mineralAge}). All 3 key Apollo geological lithologies cataloged for Earth return!`
        : `[SAMPLE COLLECTED] ${rock.name} (${rock.chemicalFormula}, ${rock.mineralAge}). ${rock.discoveredLine}`,
    });
  }, [showDialogue]);

  // Phase 10: Detonate ALSEP Active Seismic Thumper Station
  const triggerSeismicThumper = useCallback(() => {
    sound.playClick();
    sound.playSeismicThumper();

    // Camera shake detonation effect
    cameraShakeRef.current = 3.6;

    // Spawn 4 expanding concentric seismic acoustic wavefront rings
    const tx = mapData.seismicThumper.tileX * TILE_SIZE + 8;
    const ty = mapData.seismicThumper.tileY * TILE_SIZE + 8;
    for (let i = 0; i < 4; i++) {
      seismicWavesRef.current.push({
        x: tx,
        y: ty,
        radius: 6 + i * 14,
        maxRadius: 160 + i * 20,
        alpha: 1.0,
        life: 0,
        maxLife: 1.8 + i * 0.2,
      });
    }

    // Regolith dust kick around baseplate
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const spd = 20 + Math.random() * 28;
      dustParticlesRef.current.push({
        x: tx,
        y: ty,
        z: 2,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd * 0.7,
        vz: 24 + Math.random() * 28,
        size: Math.random() < 0.35 ? 2.5 : 1.5,
        alpha: 0.9,
        maxLife: 1.4,
        life: 0,
        color: i % 2 === 0 ? '#fbbf24' : '#cbd5e1',
      });
    }

    // Delayed sonar echo from subterranean strata reflection
    setTimeout(() => {
      sound.playSonarPing();
    }, 750);

    if (!thumperFiredRef.current) {
      setThumperFired(true);
      thumperFiredRef.current = true;
      pushNovaEvent({
        atPlaySeconds: (Date.now() - moonStartMsRef.current) / 1000,
        type: 'moon_thumper',
        detail: 'ALSEP Active Seismic Thumper',
      });

      const saved = getSavedProgress();
      const currentBadges = saved.badges || [];
      const updated: GameProgress = {
        ...saved,
        currentChapter: 8,
        badges: Array.from(new Set([...currentBadges, 'Seismic Sounder'])),
        moonChapter: {
          relicIds: relicIdsRef.current,
          secretIds: secretIdsRef.current,
          iceScannedIds: iceScannedIdsRef.current,
          monumentIds: monumentIdsRef.current,
          lunarRockIds: lunarRockIdsRef.current,
          thumperFired: true,
          completed: false,
          rpApplied: false,
        },
      };
      saveProgress(updated, true);
    }

    setToast('ALSEP SEISMIC THUMPER DETONATED');
    setTimeout(() => setToast(null), 3000);

    showDialogue({
      text: '[ACTIVE SEISMIC SOUNDING] Sub-surface acoustic shockwave recorded by 3 geophones. Crustal thickness: 40 km. Detected subterranean basalt lava tube cavity at 45 m depth!',
    });
  }, [mapData.seismicThumper, showDialogue]);

  // Pet Nova Companion in 1/6th Gravity (Zero-G belly roll & resonant purr)
  const triggerPetNova = useCallback(() => {
    const nova = novaRef.current;
    if (nova.isPetting) return;
    nova.isPetting = true;
    nova.petTimer = 2.2;
    nova.hopTimer = 0;
    nova.isHopping = false;
    nova.hopLift = 0;
    nova.isMoving = false;
    sound.playNovaPurr();

    // Spawn floating heart particles in low-G
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const spd = 12 + Math.random() * 16;
      dustParticlesRef.current.push({
        x: nova.x + (Math.random() - 0.5) * 6,
        y: nova.y - 12 + (Math.random() - 0.5) * 6,
        z: 6 + Math.random() * 6,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd * 0.6,
        vz: 16 + Math.random() * 16,
        size: 4,
        alpha: 1.0,
        maxLife: 2.2,
        life: 0,
        color: i % 2 === 0 ? '#f43f5e' : '#fb7185',
        shape: 'heart',
      });
    }

    setToast('NOVA PURRS IN 1/6TH GRAVITY ❤️');
    setTimeout(() => setToast(null), 3000);

    const saved = getSavedProgress();
    const currentBadges = saved.badges || [];
    if (!currentBadges.includes('Cosmic Companion')) {
      const updated: GameProgress = {
        ...saved,
        currentChapter: 8,
        badges: Array.from(new Set([...currentBadges, 'Cosmic Companion'])),
        moonChapter: {
          relicIds: relicIdsRef.current,
          secretIds: secretIdsRef.current,
          iceScannedIds: iceScannedIdsRef.current,
          monumentIds: monumentIdsRef.current,
          lunarRockIds: lunarRockIdsRef.current,
          thumperFired: thumperFiredRef.current,
          completed: false,
          rpApplied: false,
        },
      };
      saveProgress(updated, true);
    }
  }, []);

  // Board Apollo Lunar Roving Vehicle (LRV)
  const boardRover = useCallback(() => {
    const rover = roverRef.current;
    if (rover.isDriving) return;
    rover.isDriving = true;
    rover.speed = 0;
    isDrivingRoverRef.current = true;
    setIsDrivingRover(true);
    pushNovaEvent({
      atPlaySeconds: (Date.now() - moonStartMsRef.current) / 1000,
      type: 'moon_lrv',
      detail: 'Apollo LRV boarded',
    });
    setNearbyRover(false);
    nearbyRoverRef.current = false;
    sound.playClick();
    setToast('BOARDED APOLLO LUNAR ROVING VEHICLE (LRV) 🏎️');
    setTimeout(() => setToast(null), 3000);

    const saved = getSavedProgress();
    const currentBadges = saved.badges || [];
    if (!currentBadges.includes('Lunar Grand Prix')) {
      const updated: GameProgress = {
        ...saved,
        currentChapter: 8,
        badges: Array.from(new Set([...currentBadges, 'Lunar Grand Prix'])),
        moonChapter: {
          relicIds: relicIdsRef.current,
          secretIds: secretIdsRef.current,
          iceScannedIds: iceScannedIdsRef.current,
          monumentIds: monumentIdsRef.current,
          lunarRockIds: lunarRockIdsRef.current,
          thumperFired: thumperFiredRef.current,
          completed: false,
          rpApplied: false,
        },
      };
      saveProgress(updated, true);
    }

    if (!hasBoardedRoverRef.current) {
      hasBoardedRoverRef.current = true;
      showDialogue({
        text: 'Nova: "All four DC wheel motors humming! 4-wheel independent steering and 1/6th gravity suspension engaged—watch those vacuum rooster tails!"',
      });
    }
  }, [showDialogue]);

  // Dismount Apollo Lunar Roving Vehicle
  const dismountRover = useCallback(() => {
    const rover = roverRef.current;
    if (!rover.isDriving) return;
    rover.isDriving = false;
    rover.speed = 0;
    isDrivingRoverRef.current = false;
    setIsDrivingRover(false);

    // Place astronaut and Nova beside rover safely
    const dismountX = rover.x - Math.sin(rover.angle) * 16;
    const dismountY = rover.y + Math.cos(rover.angle) * 16;
    playerRef.current.x = dismountX;
    playerRef.current.y = dismountY;
    novaRef.current.x = rover.x - 18;
    novaRef.current.y = rover.y;

    sound.playClick();
    setToast('DISMOUNTED LUNAR ROVER');
    setTimeout(() => setToast(null), 2500);
  }, []);

  // Handle Relic MiniGame Logged / Won
  const handleRelicLogged = useCallback((relicId: string) => {
    const nextRelics = Array.from(new Set([...relicIdsRef.current, relicId]));
    setRelicIds(nextRelics);
    relicIdsRef.current = nextRelics;
    const relicName = mapData.relics.find((r) => r.id === relicId)?.name || relicId;
    pushNovaEvent({
      atPlaySeconds: (Date.now() - moonStartMsRef.current) / 1000,
      type: 'moon_relic',
      detail: `${relicName} (${nextRelics.length}/3)`,
    });

    // Persist immediately to game progress
    const saved = getSavedProgress();
    const updated: GameProgress = {
      ...saved,
      currentChapter: 8,
      moonChapter: {
        relicIds: nextRelics,
        secretIds: secretIdsRef.current,
        iceScannedIds: iceScannedIdsRef.current,
        monumentIds: monumentIdsRef.current,
        lunarRockIds: lunarRockIdsRef.current,
        thumperFired: thumperFiredRef.current,
        completed: false,
        rpApplied: false,
      },
    };
    saveProgress(updated, true);

    setActiveRelic(null);
    setToast(`RELIC ${nextRelics.length}/3`);
    setTimeout(() => setToast(null), 2500);
  }, [mapData]);

  const buildMoonContext = useCallback((): MoonGameContext => {
    return {
      location: 'moon',
      relicIds: [...relicIdsRef.current],
      monumentIds: [...monumentIdsRef.current],
      lunarRockIds: [...lunarRockIdsRef.current],
      iceScannedIds: [...iceScannedIdsRef.current],
      secretIds: [...secretIdsRef.current],
      thumperFired: thumperFiredRef.current,
      ridingLrv: isDrivingRoverRef.current,
      chapterCompleted: moonCompletedRef.current || showEarthriseRef.current,
    };
  }, []);

  // Direct Click/Tap to Pet Nova on Foot
  const handleCanvasPointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeRelicRef.current || showEarthriseRef.current || isDrivingRoverRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const viewW = canvas.width;
    const viewH = canvas.height;
    const viewWorldW = viewW / MOON_CAMERA_ZOOM;
    const viewWorldH = viewH / MOON_CAMERA_ZOOM;

    const mapWorldW = mapData.width * TILE_SIZE;
    const mapWorldH = mapData.height * TILE_SIZE;

    let camX = cameraRef.current.x;
    let camY = cameraRef.current.y;
    if (mapWorldW >= viewWorldW) {
      const minCamX = viewWorldW / 2;
      const maxCamX = mapWorldW - viewWorldW / 2;
      camX = Math.max(minCamX, Math.min(maxCamX, camX));
    } else {
      camX = mapWorldW / 2;
    }
    if (mapWorldH >= viewWorldH) {
      const minCamY = (viewWorldH / 2) - 80;
      const maxCamY = mapWorldH - viewWorldH / 2;
      camY = Math.max(minCamY, Math.min(maxCamY, camY));
    } else {
      camY = mapWorldH / 2;
    }

    const viewLeft = camX - viewWorldW / 2;
    const viewTop = camY - viewWorldH / 2;

    const worldX = viewLeft + clickX / MOON_CAMERA_ZOOM;
    const worldY = viewTop + clickY / MOON_CAMERA_ZOOM;

    const nova = novaRef.current;
    const player = playerRef.current;
    const dClickNova = Math.hypot(worldX - nova.x, worldY - (nova.y - 12));
    const dPlayerNova = Math.hypot(player.x - nova.x, player.y - nova.y);

    if (dClickNova <= 24 && dPlayerNova <= 45 && !nova.isPetting) {
      triggerPetNova();
    }
  }, [mapData, triggerPetNova]);

  // Input & Keyboard / Touch Cleanup Hook
  useMoonInput({
    mapData,
    heldKeysRef,
    clearAllInputs,
    isNovaChatOpenRef,
    activeRelicRef,
    showEarthriseRef,
    isDrivingRoverRef,
    isHoppingRef,
    hopCooldownRef,
    novaDialogueRef,
    playerRef,
    novaRef,
    nearbyRelicRef,
    nearbyMonumentRef,
    nearbyRockRef,
    nearbyThumperRef,
    nearbySecretRef,
    nearbyIceRef,
    nearbyRoverRef,
    canPetNovaRef,
    setIsNovaChatOpen,
    showDialogue,
    startHop,
    triggerRelicInteract,
    triggerMonumentInteract,
    triggerRockSample,
    triggerSeismicThumper,
    triggerSecretInteract,
    triggerIceScan,
    triggerPetNova,
    boardRover,
    dismountRover,
  });

  // Main 60fps Game Loop
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();

    const loop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;

      if (!isNovaChatOpenRef.current) {
        updateMoonFrame({
          dt,
          time,
          mapData,
          activeRelic,
          showEarthrise,
          novaDialogue,
          playerRef,
          novaRef,
          roverRef,
          cameraRef,
          lastSafeGroundRef,
          heldKeysRef,
          touchStateRef,
          isHoppingRef,
          hopTimerRef,
          hopCooldownRef,
          hopDirRef,
          playerDistSinceStepRef,
          isLeftFootRef,
          novaDistSinceStepRef,
          footprintsRef,
          dustParticlesRef,
          cameraShakeRef,
          nextMeteorTimerRef,
          micrometeoritesRef,
          impactFlashesRef,
          seismicWavesRef,
          hasWitnessedMeteorRef,
          flashlightAngleRef,
          hasTriggeredIceTransmissionRef,
          hasTriggeredHorizonTransRef,
          flyingGolfBallRef,
          relicIdsRef,
          showEarthriseRef,
          beaconRef,
          beaconArrowRef,
          nearbyRelicRef,
          nearbyMonumentRef,
          nearbyRockRef,
          nearbyThumperRef,
          nearbySecretRef,
          nearbyIceRef,
          nearbyRoverRef,
          canPetNovaRef,
          setIsHopping,
          setCurrentTile,
          setToast,
          setNovaDialogue,
          setNearbyRelic,
          setNearbyMonument,
          setNearbyRock,
          setNearbyThumper,
          setNearbySecret,
          setNearbyIce,
          setNearbyRover,
          setCanPetNova,
          showDialogue,
          spawnDust,
          spawnHopLaunchDust,
          spawnHopLandDust,
        });
      }

      if (canvasRef.current) {
        renderMoonFrame({
          canvas: canvasRef.current,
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
        });
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [mapData, activeRelic, showEarthrise, novaDialogue, reduceMotion, showDialogue, spawnDust, spawnHopLaunchDust, spawnHopLandDust]);

  return (
    <div
      data-testid="moon-scene"
      data-hopping={isHopping ? 'true' : 'false'}
      data-player-tile={currentTile}
      data-player-sprite-height={28 * MOON_CAMERA_ZOOM}
      className="relative w-screen h-screen overflow-hidden bg-[#03060d] text-slate-100 flex flex-col font-sans select-none touch-none overscroll-none"
    >
      {/* Background World Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        className="absolute inset-0 w-full h-full block cursor-default"
      />

      <MoonHud
        relicIds={relicIds}
        secretIds={secretIds}
        iceScannedIds={iceScannedIds}
        monumentIds={monumentIds}
        lunarRockIds={lunarRockIds}
        isMuted={isMuted}
        onToggleSound={onToggleSound}
        onSkip={onSkip}
        beaconRef={beaconRef}
        beaconArrowRef={beaconArrowRef}
        toast={toast}
        showEarthrise={showEarthrise}
        onToggleNovaChat={() => setIsNovaChatOpen((prev) => !prev)}
        nearbyRelic={nearbyRelic}
        nearbyMonument={nearbyMonument}
        nearbyRock={nearbyRock}
        nearbyThumper={nearbyThumper}
        nearbySecret={nearbySecret}
        nearbyIce={nearbyIce}
        canPetNova={canPetNova}
        nearbyRover={nearbyRover}
        isDrivingRover={isDrivingRover}
        novaDialogue={novaDialogue}
        activeRelic={activeRelic}
        isHopping={isHopping}
        onTouchStick={handleTouchStick}
        onStartHop={startHop}
        onBoardRover={boardRover}
        onDismountRover={dismountRover}
        onTriggerRelicInteract={triggerRelicInteract}
        onTriggerMonumentInteract={triggerMonumentInteract}
        onTriggerRockSample={triggerRockSample}
        onTriggerSeismicThumper={triggerSeismicThumper}
        onTriggerSecretInteract={triggerSecretInteract}
        onTriggerIceScan={triggerIceScan}
        onTriggerPetNova={triggerPetNova}
        isDrivingRoverRef={isDrivingRoverRef}
      />

      <MoonModals
        novaDialogue={novaDialogue}
        onDismissDialogue={() => showDialogue(null)}
        activeRelic={activeRelic}
        onRelicLogged={handleRelicLogged}
        onCloseRelicGame={() => setActiveRelic(null)}
        showEarthrise={showEarthrise}
        onEarthriseContinue={onComplete}
        reduceMotion={reduceMotion}
        isNovaChatOpen={isNovaChatOpen}
        onCloseNovaChat={() => setIsNovaChatOpen(false)}
        buildMoonContext={buildMoonContext}
      />
    </div>
  );
};
