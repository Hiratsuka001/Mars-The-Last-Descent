import type React from 'react';
import { GAME_CONSTANTS } from '../../data/gameFacts';
import type {
  IceDepositDef,
  LunarRockDef,
  MonumentDef,
  MoonMapData,
  RelicDef,
  SecretDef,
} from '../../data/moonMap';
import { sound } from '../../systems/audio';
import { isReduceMotionEnabled } from '../../systems/saveManager';
import { frameLerpFactor } from '../../render/sceneRenderHelpers';
import { novaFollowSpeed } from '../../render/companionFollow';
import {
  readMovementVector,
  scaleAnalogMovement,
  type TouchDirectionalState,
} from '../../systems/useDirectionalInput';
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
  SeismicWave,
} from './moonTypes';

const TILE_SIZE = GAME_CONSTANTS.TILE_PX;
const WALK_SPEED = GAME_CONSTANTS.WALK_SPEED;
const HOP_SPEED_MULT = GAME_CONSTANTS.MOON.HOP_MULT;
const HOP_AIRTIME = GAME_CONSTANTS.MOON.HOP_AIRTIME_S;
const HOP_COOLDOWN = GAME_CONSTANTS.MOON.HOP_COOLDOWN_S;

export interface MoonUpdateParams {
  dt: number;
  time: number;
  mapData: MoonMapData;
  activeRelic: RelicDef | null;
  showEarthrise: boolean;
  novaDialogue: MoonDialogueState | null;
  playerRef: React.MutableRefObject<MoonPlayerState>;
  novaRef: React.MutableRefObject<MoonNovaState>;
  roverRef: React.MutableRefObject<LunarRoverState>;
  cameraRef: React.MutableRefObject<{ x: number; y: number }>;
  lastSafeGroundRef: React.MutableRefObject<{ x: number; y: number }>;
  heldKeysRef: React.MutableRefObject<Set<string>>;
  touchStateRef: React.MutableRefObject<TouchDirectionalState>;
  isHoppingRef: React.MutableRefObject<boolean>;
  hopTimerRef: React.MutableRefObject<number>;
  hopCooldownRef: React.MutableRefObject<number>;
  hopDirRef: React.MutableRefObject<{ x: number; y: number }>;
  playerDistSinceStepRef: React.MutableRefObject<number>;
  isLeftFootRef: React.MutableRefObject<boolean>;
  novaDistSinceStepRef: React.MutableRefObject<number>;
  footprintsRef: React.MutableRefObject<Footprint[]>;
  dustParticlesRef: React.MutableRefObject<DustParticle[]>;
  cameraShakeRef: React.MutableRefObject<number>;
  nextMeteorTimerRef: React.MutableRefObject<number>;
  micrometeoritesRef: React.MutableRefObject<Micrometeorite[]>;
  impactFlashesRef: React.MutableRefObject<KineticImpactFlash[]>;
  seismicWavesRef: React.MutableRefObject<SeismicWave[]>;
  hasWitnessedMeteorRef: React.MutableRefObject<boolean>;
  flashlightAngleRef: React.MutableRefObject<number>;
  hasTriggeredIceTransmissionRef: React.MutableRefObject<boolean>;
  hasTriggeredHorizonTransRef: React.MutableRefObject<boolean>;
  flyingGolfBallRef: React.MutableRefObject<FlyingGolfBallState | null>;
  relicIdsRef: React.MutableRefObject<string[]>;
  showEarthriseRef: React.MutableRefObject<boolean>;
  beaconRef: React.MutableRefObject<HTMLDivElement | null>;
  beaconArrowRef: React.MutableRefObject<HTMLDivElement | null>;
  nearbyRelicRef: React.MutableRefObject<RelicDef | null>;
  nearbyMonumentRef: React.MutableRefObject<MonumentDef | null>;
  nearbyRockRef: React.MutableRefObject<LunarRockDef | null>;
  nearbyThumperRef: React.MutableRefObject<boolean>;
  nearbySecretRef: React.MutableRefObject<SecretDef | null>;
  nearbyIceRef: React.MutableRefObject<IceDepositDef | null>;
  nearbyRoverRef: React.MutableRefObject<boolean>;
  canPetNovaRef: React.MutableRefObject<boolean>;
  setIsHopping: (v: boolean) => void;
  setCurrentTile: (v: string) => void;
  setToast: (v: string | null) => void;
  setNovaDialogue: React.Dispatch<React.SetStateAction<MoonDialogueState | null>>;
  setNearbyRelic: (v: RelicDef | null) => void;
  setNearbyMonument: (v: MonumentDef | null) => void;
  setNearbyRock: (v: LunarRockDef | null) => void;
  setNearbyThumper: (v: boolean) => void;
  setNearbySecret: (v: SecretDef | null) => void;
  setNearbyIce: (v: IceDepositDef | null) => void;
  setNearbyRover: (v: boolean) => void;
  setCanPetNova: (v: boolean) => void;
  showDialogue: (dialogue: MoonDialogueState | null) => void;
  spawnDust: (x: number, y: number, baseVx: number, baseVy: number, count?: number) => void;
  spawnHopLaunchDust: (x: number, y: number) => void;
  spawnHopLandDust: (x: number, y: number) => void;
}

export function updateMoonFrame(params: MoonUpdateParams): void {
  const {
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
  } = params;

  const player = playerRef.current;
  const nova = novaRef.current;
  const keys = heldKeysRef.current;
  const touch = touchStateRef.current;

  if (hopCooldownRef.current > 0) {
    hopCooldownRef.current = Math.max(0, hopCooldownRef.current - dt);
  }

  const rover = roverRef.current;
  let currentTx = Math.floor(player.x / TILE_SIZE);
  let currentTy = Math.floor(player.y / TILE_SIZE);

  if (rover.isDriving) {
    const { inputX, inputY } = readMovementVector(keys, touch);
    const steerInput = inputX;
    const throttleInput = -inputY; // Forward (-Y) = +throttle

    const STEER_SPEED = 2.4;
    if (steerInput !== 0) {
      rover.steerAngle = Math.max(-0.6, Math.min(0.6, rover.steerAngle + steerInput * 4.0 * dt));
    } else {
      rover.steerAngle *= Math.max(0, 1 - 6.0 * dt);
    }

    if (Math.abs(rover.speed) > 2) {
      const turnDirection = rover.speed > 0 ? 1 : -1;
      rover.angle += rover.steerAngle * (rover.speed / 130) * STEER_SPEED * turnDirection * dt;
    }

    const ACCEL = 160;
    const BRAKE = 220;
    const DECEL_FRICTION = 70;
    const MAX_SPEED = 140;
    const MAX_REV = -50;

    if (throttleInput > 0) {
      rover.speed =
        rover.speed < 0
          ? Math.min(0, rover.speed + BRAKE * dt)
          : Math.min(MAX_SPEED, rover.speed + ACCEL * Math.min(1, Math.abs(throttleInput)) * dt);
    } else if (throttleInput < 0) {
      rover.speed =
        rover.speed > 0
          ? Math.max(0, rover.speed - BRAKE * dt)
          : Math.max(MAX_REV, rover.speed - ACCEL * 0.7 * Math.min(1, Math.abs(throttleInput)) * dt);
    } else if (rover.speed > 0) {
      rover.speed = Math.max(0, rover.speed - DECEL_FRICTION * dt);
    } else if (rover.speed < 0) {
      rover.speed = Math.min(0, rover.speed + DECEL_FRICTION * dt);
    }

    rover.bounceOffset =
      Math.abs(rover.speed) > 10 ? Math.sin(time * 0.016) * (Math.abs(rover.speed) / MAX_SPEED) * 1.5 : 0;

    const headingX = Math.cos(rover.angle);
    const headingY = Math.sin(rover.angle);
    const nextRoverX = rover.x + headingX * rover.speed * dt;
    const nextRoverY = rover.y + headingY * rover.speed * dt;

    const checkRoverPassable = (rx: number, ry: number) => {
      const rtx = Math.floor(rx / TILE_SIZE);
      const rty = Math.floor(ry / TILE_SIZE);
      if (rtx < 0 || rtx >= mapData.width || rty < 0 || rty >= mapData.height) return false;
      const ch = mapData.tiles[rty]?.[rtx];
      return ch !== '#' && ch !== '~';
    };

    const bumperPts = [
      { x: nextRoverX + headingX * 9, y: nextRoverY + headingY * 9 },
      { x: nextRoverX - headingX * 9, y: nextRoverY - headingY * 9 },
      { x: nextRoverX + headingY * 8, y: nextRoverY - headingX * 8 },
      { x: nextRoverX - headingY * 8, y: nextRoverY + headingX * 8 },
    ];

    let collision = false;
    for (const pt of bumperPts) {
      if (!checkRoverPassable(pt.x, pt.y)) {
        collision = true;
        break;
      }
    }

    if (!collision) {
      rover.x = nextRoverX;
      rover.y = nextRoverY;
    } else {
      if (Math.abs(rover.speed) > 30) {
        sound.playLunarSeismicThud();
        spawnDust(rover.x + headingX * 8, rover.y + headingY * 8, -headingX * 20, -headingY * 20, 6);
      }
      rover.speed = 0;
    }

    player.x = rover.x;
    player.y = rover.y;
    player.isMoving = Math.abs(rover.speed) > 5;
    if (Math.abs(headingX) > Math.abs(headingY)) {
      player.facing = headingX > 0 ? 'right' : 'left';
    } else {
      player.facing = headingY > 0 ? 'down' : 'up';
    }

    nova.x = rover.x;
    nova.y = rover.y;
    nova.isMoving = false;
    nova.isHopping = false;
    nova.facing = player.facing;

    if (Math.abs(rover.speed) > 10) {
      rover.motorSoundTimer += dt;
      if (rover.motorSoundTimer >= 0.16) {
        rover.motorSoundTimer = 0;
        sound.playRoverMotor(Math.abs(rover.speed) / MAX_SPEED);
      }
    } else {
      rover.motorSoundTimer = 0;
    }

    if (Math.abs(rover.speed) > 25) {
      rover.dustTimer += dt;
      if (rover.dustTimer >= 0.06) {
        rover.dustTimer = 0;
        const rearX = rover.x - headingX * 7;
        const rearY = rover.y - headingY * 7;
        const perpX = -headingY * 6;
        const perpY = headingX * 6;
        const speedRatio = Math.abs(rover.speed) / MAX_SPEED;
        const sprayVx = -headingX * (rover.speed > 0 ? 1 : -1) * (20 + speedRatio * 35);
        const sprayVy = -headingY * (rover.speed > 0 ? 1 : -1) * (20 + speedRatio * 35);

        spawnDust(rearX + perpX, rearY + perpY, sprayVx + (Math.random() - 0.5) * 10, sprayVy + (Math.random() - 0.5) * 10, 2);
        spawnDust(rearX - perpX, rearY - perpY, sprayVx + (Math.random() - 0.5) * 10, sprayVy + (Math.random() - 0.5) * 10, 2);
      }
    }

    currentTx = Math.floor(player.x / TILE_SIZE);
    currentTy = Math.floor(player.y / TILE_SIZE);
    setCurrentTile(`${currentTx},${currentTy}`);
  } else {
    let moveX = 0;
    let moveY = 0;
    let speed = WALK_SPEED;

    if (isHoppingRef.current) {
      speed = WALK_SPEED * HOP_SPEED_MULT;
      moveX = hopDirRef.current.x;
      moveY = hopDirRef.current.y;
      hopTimerRef.current -= dt;

      if (hopTimerRef.current <= 0) {
        isHoppingRef.current = false;
        setIsHopping(false);
        hopCooldownRef.current = HOP_COOLDOWN;

        const landTileX = Math.floor(player.x / TILE_SIZE);
        const landTileY = Math.floor(player.y / TILE_SIZE);
        const tileCh = mapData.tiles[landTileY]?.[landTileX];

        if (tileCh === '~') {
          spawnDust(player.x, player.y, 0, 0, 8);
          player.x = lastSafeGroundRef.current.x;
          player.y = lastSafeGroundRef.current.y;
          showDialogue({
            text: 'Whoa! Low gravity hop fell short. Back to safety!',
          });
          setTimeout(() => {
            setNovaDialogue((prev) => (prev?.text.includes('short') ? null : prev));
          }, 3000);
          sound.playMistake();
        } else {
          spawnHopLandDust(player.x, player.y);
          sound.playFootstep('regolith');

          const hopAngle = Math.atan2(hopDirRef.current.y, hopDirRef.current.x);
          const perpX = -hopDirRef.current.y * 3.5;
          const perpY = hopDirRef.current.x * 3.5;
          footprintsRef.current.push({
            x: player.x - perpX,
            y: player.y - perpY,
            angle: hopAngle,
            isLeft: true,
            type: 'boot',
            alpha: 1.0,
            age: 0,
          });
          footprintsRef.current.push({
            x: player.x + perpX,
            y: player.y + perpY,
            angle: hopAngle,
            isLeft: false,
            type: 'boot',
            alpha: 1.0,
            age: 0,
          });
          if (footprintsRef.current.length > 200) {
            footprintsRef.current.splice(0, footprintsRef.current.length - 200);
          }
        }
      }
    } else if (!activeRelic && !showEarthrise && (!novaDialogue || !novaDialogue.actionLabel)) {
      const { inputX, inputY } = readMovementVector(keys, touch);
      const scaled = scaleAnalogMovement(inputX, inputY);
      moveX = scaled.x;
      moveY = scaled.y;
    }

    const isMoving = moveX !== 0 || moveY !== 0;
    player.isMoving = isMoving;

    if (isMoving) {
      if (Math.abs(moveX) > Math.abs(moveY)) {
        player.facing = moveX > 0 ? 'right' : 'left';
      } else if (Math.abs(moveY) > 0) {
        player.facing = moveY > 0 ? 'down' : 'up';
      }
      player.walkFrame += dt * 8;
    } else {
      player.walkFrame = 0;
    }

    if (isMoving) {
      const nextX = player.x + moveX * speed * dt;
      const nextY = player.y + moveY * speed * dt;

      const checkWalkable = (testX: number, testY: number) => {
        const tx = Math.floor(testX / TILE_SIZE);
        const ty = Math.floor(testY / TILE_SIZE);
        if (tx < 0 || tx >= mapData.width || ty < 0 || ty >= mapData.height) return false;
        const ch = mapData.tiles[ty]?.[tx];
        if (ch === '#') return false;
        if (ch === '~' && !isHoppingRef.current) return false;
        return true;
      };

      if (
        checkWalkable(nextX - 5, player.y - 4) &&
        checkWalkable(nextX + 5, player.y - 4) &&
        checkWalkable(nextX - 5, player.y + 4) &&
        checkWalkable(nextX + 5, player.y + 4)
      ) {
        player.x = nextX;
      }

      if (
        checkWalkable(player.x - 5, nextY - 4) &&
        checkWalkable(player.x + 5, nextY - 4) &&
        checkWalkable(player.x - 5, nextY + 4) &&
        checkWalkable(player.x + 5, nextY + 4)
      ) {
        player.y = nextY;
      }

      if (!isHoppingRef.current) {
        playerDistSinceStepRef.current += speed * dt;
        if (playerDistSinceStepRef.current >= 13) {
          playerDistSinceStepRef.current = 0;
          isLeftFootRef.current = !isLeftFootRef.current;

          const ptx = Math.floor(player.x / TILE_SIZE);
          const pty = Math.floor(player.y / TILE_SIZE);
          if (mapData.tiles[pty]?.[ptx] === '.') {
            const angle = Math.atan2(moveY, moveX);
            const perpAngle = angle + (isLeftFootRef.current ? Math.PI / 2 : -Math.PI / 2);
            const footX = player.x + Math.cos(perpAngle) * 3;
            const footY = player.y + Math.sin(perpAngle) * 3;

            footprintsRef.current.push({
              x: footX,
              y: footY,
              angle,
              isLeft: isLeftFootRef.current,
              type: 'boot',
              alpha: 1.0,
              age: 0,
            });
            if (footprintsRef.current.length > 200) footprintsRef.current.shift();

            spawnDust(footX, footY, -moveX * 12, -moveY * 12, 2);
            sound.playFootstep('regolith');
          }
        }
      }
    }

    currentTx = Math.floor(player.x / TILE_SIZE);
    currentTy = Math.floor(player.y / TILE_SIZE);
    const currentTileCh = mapData.tiles[currentTy]?.[currentTx];

    if (!isHoppingRef.current) {
      if (currentTileCh === '.') {
        lastSafeGroundRef.current = { x: player.x, y: player.y };
      } else if (currentTileCh === '~') {
        spawnDust(player.x, player.y, 0, 0, 8);
        player.x = lastSafeGroundRef.current.x;
        player.y = lastSafeGroundRef.current.y;
        currentTx = Math.floor(player.x / TILE_SIZE);
        currentTy = Math.floor(player.y / TILE_SIZE);
        showDialogue({
          text: 'Whoa! Low gravity hop fell short. Back to safety!',
        });
        sound.playMistake();
      }
    }

    setCurrentTile(`${currentTx},${currentTy}`);
  }

  const camSmooth = isReduceMotionEnabled() ? 1 : frameLerpFactor(0.1, dt);
  cameraRef.current.x += (player.x - cameraRef.current.x) * camSmooth;
  cameraRef.current.y += (player.y - cameraRef.current.y) * camSmooth;

  // Nova companion 1/6th G logic (on foot)
  if (!rover.isDriving) {
    const lastTrail = nova.trail[nova.trail.length - 1];
    if (!lastTrail || Math.hypot(player.x - lastTrail.x, player.y - lastTrail.y) > 6) {
      nova.trail.push({ x: player.x, y: player.y, facing: player.facing });
      if (nova.trail.length > 20) nova.trail.shift();
    }

    const distToPlayer = Math.hypot(player.x - nova.x, player.y - nova.y);

    if (nova.isHopping) {
      nova.hopTimer -= dt;
      const progress = Math.max(0, Math.min(1, 1 - nova.hopTimer / 0.85));
      nova.hopLift = Math.sin(progress * Math.PI) * 14;
      if (nova.hopTimer <= 0) {
        nova.isHopping = false;
        nova.hopLift = 0;
        spawnHopLaunchDust(nova.x, nova.y);
      }
    }

    if (nova.isPetting) {
      nova.petTimer -= dt;
      nova.floatOffset = Math.sin(time * 0.006) * 3.5;
      if (nova.petTimer <= 0) {
        nova.isPetting = false;
        nova.floatOffset = 0;
      }
    }

    if (nova.pounceCooldown > 0) {
      nova.pounceCooldown -= dt;
    }

    if (nova.isPetting) {
      nova.isMoving = false;
      nova.walkFrame = 0;
    } else if (nova.ballChaseTimer > 0 && flyingGolfBallRef.current?.active) {
      nova.ballChaseTimer -= dt;
      const ball = flyingGolfBallRef.current;
      const chaseDx = ball.x - nova.x;
      const chaseDy = ball.y - nova.y;
      const chaseDist = Math.hypot(chaseDx, chaseDy);
      if (chaseDist > 16) {
        if (!nova.isHopping && Math.random() < 0.12) {
          nova.isHopping = true;
          nova.hopTimer = 0.6;
          spawnHopLaunchDust(nova.x, nova.y);
        }
        const chaseSpd = 125;
        nova.x += (chaseDx / chaseDist) * chaseSpd * dt;
        nova.y += (chaseDy / chaseDist) * chaseSpd * dt;
        nova.isMoving = true;
        nova.walkFrame += dt * 14;
        if (Math.abs(chaseDx) > Math.abs(chaseDy)) nova.facing = chaseDx > 0 ? 'right' : 'left';
        else nova.facing = chaseDy > 0 ? 'down' : 'up';
      }
    } else if (nova.pounceTarget) {
      const pdx = nova.pounceTarget.x - nova.x;
      const pdy = nova.pounceTarget.y - nova.y;
      const pd = Math.hypot(pdx, pdy);
      if (pd > 6 && nova.isHopping) {
        const pounceSpd = 115;
        nova.x += (pdx / pd) * pounceSpd * dt;
        nova.y += (pdy / pd) * pounceSpd * dt;
        nova.isMoving = true;
        nova.walkFrame += dt * 12;
        if (Math.abs(pdx) > Math.abs(pdy)) nova.facing = pdx > 0 ? 'right' : 'left';
        else nova.facing = pdy > 0 ? 'down' : 'up';
      } else {
        nova.pounceTarget = null;
        spawnHopLaunchDust(nova.x, nova.y);
      }
    } else if (nova.isMoving ? distToPlayer > 18 : distToPlayer > 26) {
      nova.idleTimer = 0;
      nova.floatOffset = 0;

      if ((distToPlayer > 36 || isHoppingRef.current) && !nova.isHopping && Math.random() < 0.05) {
        nova.isHopping = true;
        nova.hopTimer = 0.85;
        sound.playNovaPurr();
      }

      const target = nova.trail.length > 0 ? nova.trail[0] : player;
      const dx = target.x - nova.x;
      const dy = target.y - nova.y;
      const d = Math.hypot(dx, dy);
      if (d > 3) {
        const playerSpeed = player.isMoving ? WALK_SPEED * (isHoppingRef.current ? HOP_SPEED_MULT : 1) : 0;
        const novaSpeed = novaFollowSpeed(distToPlayer, playerSpeed) * (nova.isHopping ? 1.15 : 1);
        const speedMult = novaSpeed / WALK_SPEED;
        nova.x += (dx / d) * WALK_SPEED * dt * speedMult;
        nova.y += (dy / d) * WALK_SPEED * dt * speedMult;
        nova.isMoving = true;
        nova.walkFrame += dt * (nova.isHopping ? 12 : 8);
        if (Math.abs(dx) > Math.abs(dy)) nova.facing = dx > 0 ? 'right' : 'left';
        else nova.facing = dy > 0 ? 'down' : 'up';

        novaDistSinceStepRef.current += WALK_SPEED * dt * speedMult;
        if (novaDistSinceStepRef.current >= 12 && !nova.isHopping) {
          novaDistSinceStepRef.current = 0;
          const ntx = Math.floor(nova.x / TILE_SIZE);
          const nty = Math.floor(nova.y / TILE_SIZE);
          if (mapData.tiles[nty]?.[ntx] === '.') {
            footprintsRef.current.push({
              x: nova.x,
              y: nova.y,
              angle: Math.atan2(dy, dx),
              isLeft: false,
              type: 'paw',
              alpha: 0.85,
              age: 0,
            });
            if (footprintsRef.current.length > 200) footprintsRef.current.shift();
          }
        }
      } else if (nova.trail.length > 1) {
        nova.trail.shift();
      }
    } else {
      nova.isMoving = false;
      nova.walkFrame = 0;

      if (!nova.isHopping) {
        nova.idleTimer += dt;
        nova.floatOffset = nova.idleTimer > 2.0 ? Math.sin(time * 0.003 + 1.2) * 2.2 : 0;
        if (nova.idleTimer > 8.5 && !player.isMoving) {
          nova.isHopping = true;
          nova.hopTimer = 0.8;
          nova.idleTimer = 0;
          sound.playNovaChirp();
        }
      }

      if (!player.isMoving && !isHoppingRef.current && !nova.isHopping && nova.pounceCooldown <= 0) {
        const headX = player.x;
        const headY = player.y - 18;
        const spotX = headX + Math.cos(flashlightAngleRef.current) * 65;
        const spotY = headY + Math.sin(flashlightAngleRef.current) * 65;
        const dSpot = Math.hypot(spotX - nova.x, spotY - nova.y);
        if (dSpot >= 22 && dSpot <= 75) {
          nova.pounceTarget = { x: spotX, y: spotY };
          nova.isHopping = true;
          nova.hopTimer = 0.7;
          nova.pounceCooldown = 7.0;
          sound.playNovaChirp();
          spawnHopLaunchDust(nova.x, nova.y);
        }
      }

      const closeObj =
        mapData.secrets.find((s) => Math.hypot(s.tileX * TILE_SIZE + 8 - nova.x, s.tileY * TILE_SIZE + 8 - nova.y) <= 36) ||
        mapData.iceDeposits.find((ice) => Math.hypot(ice.tileX * TILE_SIZE + 8 - nova.x, ice.tileY * TILE_SIZE + 8 - nova.y) <= 32);
      if (closeObj) {
        const ox = closeObj.tileX * TILE_SIZE + 8 - nova.x;
        const oy = closeObj.tileY * TILE_SIZE + 8 - nova.y;
        if (Math.abs(ox) > Math.abs(oy)) nova.facing = ox > 0 ? 'right' : 'left';
        else nova.facing = oy > 0 ? 'down' : 'up';
      }
    }
  }

  // Footprints & Dust particles
  const fps = footprintsRef.current;
  for (let i = 0; i < fps.length; i++) {
    fps[i].age += dt;
    fps[i].alpha = Math.max(0, 1 - fps[i].age / 95);
  }

  const particles = dustParticlesRef.current;
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.vz -= 60 * dt;

    if (p.z <= 0) {
      p.z = 0;
      p.vx *= 0.6;
      p.vy *= 0.6;
      p.vz = 0;
    }

    p.alpha = Math.max(0, 1 - p.life / p.maxLife);
    if (p.life >= p.maxLife) {
      particles.splice(i, 1);
    }
  }

  if (cameraShakeRef.current > 0) {
    cameraShakeRef.current = Math.max(0, cameraShakeRef.current - dt * 6.5);
  }

  nextMeteorTimerRef.current -= dt;
  if (nextMeteorTimerRef.current <= 0) {
    nextMeteorTimerRef.current = 24 + Math.random() * 20;
    const targetX = 80 + Math.random() * (mapData.width * TILE_SIZE - 160);
    const targetY = 32 + Math.random() * 72;
    const angle = Math.PI * 0.32 + (Math.random() - 0.5) * 0.35;
    const spd = 640 + Math.random() * 160;
    const dist = 320;
    micrometeoritesRef.current.push({
      x: targetX - Math.cos(angle) * dist,
      y: targetY - Math.sin(angle) * dist,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      targetX,
      targetY,
      length: 28,
      trail: [],
      life: 0,
      maxLife: dist / spd,
      active: true,
    });
  }

  const meteors = micrometeoritesRef.current;
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    m.life += dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.trail.push({ x: m.x, y: m.y, alpha: 0.9 });
    if (m.trail.length > 7) m.trail.shift();
    for (const t of m.trail) t.alpha = Math.max(0, t.alpha - dt * 4.5);

    if (m.life >= m.maxLife) {
      m.active = false;
      impactFlashesRef.current.push({
        x: m.targetX,
        y: m.targetY,
        radius: 2,
        maxRadius: 24 + Math.random() * 8,
        alpha: 1.0,
        life: 0,
        maxLife: 0.28,
      });

      for (let pIdx = 0; pIdx < 18; pIdx++) {
        const eAngle = (pIdx / 18) * Math.PI + (Math.random() - 0.5) * 0.4;
        const eSpd = 28 + Math.random() * 45;
        dustParticlesRef.current.push({
          x: m.targetX + (Math.random() - 0.5) * 4,
          y: m.targetY + (Math.random() - 0.5) * 4,
          z: 1,
          vx: Math.cos(eAngle) * eSpd,
          vy: -Math.sin(eAngle) * eSpd * 0.65,
          vz: 25 + Math.random() * 35,
          size: Math.random() < 0.4 ? 2 : 1.2,
          alpha: 0.9,
          maxLife: 1.2 + Math.random() * 0.6,
          life: 0,
          color: pIdx % 2 === 0 ? '#f8fafc' : '#cbd5e1',
        });
      }

      const dToPlayer = Math.hypot(player.x - m.targetX, player.y - m.targetY);
      if (dToPlayer <= 280) {
        cameraShakeRef.current = Math.max(cameraShakeRef.current, (1 - dToPlayer / 280) * 2.2);
        sound.playLunarSeismicThud();
      }

      const dToNova = Math.hypot(nova.x - m.targetX, nova.y - m.targetY);
      if (dToNova <= 220 && !nova.isMoving && !nova.isPetting) {
        const nvx = m.targetX - nova.x;
        const nvy = m.targetY - nova.y;
        if (Math.abs(nvx) > Math.abs(nvy)) nova.facing = nvx > 0 ? 'right' : 'left';
        else nova.facing = nvy > 0 ? 'down' : 'up';
        nova.idleTimer = 0;
      }

      if (!hasWitnessedMeteorRef.current && dToPlayer <= 320) {
        hasWitnessedMeteorRef.current = true;
        sound.playCosmicStatic();
        setToast('MICROMETEORITE IMPACT (SILENT KINETIC FLASH)');
        setTimeout(() => setToast(null), 3000);
      }

      meteors.splice(i, 1);
    }
  }

  const flashes = impactFlashesRef.current;
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i];
    f.life += dt;
    f.radius = (f.life / f.maxLife) * f.maxRadius;
    f.alpha = Math.max(0, 1 - f.life / f.maxLife);
    if (f.life >= f.maxLife) flashes.splice(i, 1);
  }

  const waves = seismicWavesRef.current;
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i];
    w.life += dt;
    const progress = Math.min(1, w.life / w.maxLife);
    w.radius = 6 + (w.maxRadius - 6) * Math.sqrt(progress);
    w.alpha = Math.max(0, 1 - progress);
    if (w.life >= w.maxLife) waves.splice(i, 1);
  }

  // Proximity checks
  const nearR =
    mapData.relics.find((r) => Math.hypot(player.x - (r.tileX * TILE_SIZE + 8), player.y - (r.tileY * TILE_SIZE + 8)) <= 28) ||
    null;
  nearbyRelicRef.current = nearR;
  setNearbyRelic(nearR);

  const nearM =
    mapData.monuments.find(
      (m) => Math.hypot(player.x - (m.tileX * TILE_SIZE + 8), player.y - (m.tileY * TILE_SIZE + 8)) <= 30,
    ) || null;
  nearbyMonumentRef.current = nearM;
  setNearbyMonument(nearM);

  const nearRock =
    mapData.rocks.find(
      (rock) => Math.hypot(player.x - (rock.tileX * TILE_SIZE + 8), player.y - (rock.tileY * TILE_SIZE + 8)) <= 30,
    ) || null;
  nearbyRockRef.current = nearRock;
  setNearbyRock(nearRock);

  const stx = mapData.seismicThumper.tileX * TILE_SIZE + 8;
  const sty = mapData.seismicThumper.tileY * TILE_SIZE + 8;
  const nearThump = Math.hypot(player.x - stx, player.y - sty) <= 32;
  nearbyThumperRef.current = nearThump;
  setNearbyThumper(nearThump);

  const nearS =
    mapData.secrets.find(
      (s) => Math.hypot(player.x - (s.tileX * TILE_SIZE + 8), player.y - (s.tileY * TILE_SIZE + 8)) <= 30,
    ) || null;
  nearbySecretRef.current = nearS;
  setNearbySecret(nearS);

  const nearIce =
    mapData.iceDeposits.find(
      (ice) => Math.hypot(player.x - (ice.tileX * TILE_SIZE + 8), player.y - (ice.tileY * TILE_SIZE + 8)) <= 32,
    ) || null;
  nearbyIceRef.current = nearIce;
  setNearbyIce(nearIce);

  const nearRover = !rover.isDriving && Math.hypot(player.x - rover.x, player.y - rover.y) <= 32;
  if (nearbyRoverRef.current !== nearRover) {
    nearbyRoverRef.current = nearRover;
    setNearbyRover(nearRover);
  }

  const dPlayerNova = Math.hypot(player.x - nova.x, player.y - nova.y);
  const petPossible =
    !rover.isDriving &&
    !nearRover &&
    dPlayerNova <= 28 &&
    !isHoppingRef.current &&
    !nearR &&
    !nearM &&
    !nearRock &&
    !nearThump &&
    !nearS &&
    !nearIce &&
    !nova.isMoving &&
    !nova.isPetting &&
    !nova.pounceTarget &&
    nova.ballChaseTimer <= 0 &&
    nova.idleTimer >= 3.0 &&
    nova.idleTimer <= 7.0;
  if (canPetNovaRef.current !== petPossible) {
    canPetNovaRef.current = petPossible;
    setCanPetNova(petPossible);
  }

  const targetLightAngle =
    player.facing === 'right'
      ? 0
      : player.facing === 'down'
        ? Math.PI / 2
        : player.facing === 'left'
          ? Math.PI
          : -Math.PI / 2;
  let diff = targetLightAngle - flashlightAngleRef.current;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  flashlightAngleRef.current += diff * Math.min(1, dt * 14);

  if (!hasTriggeredIceTransmissionRef.current && !activeRelic && !showEarthrise && !novaDialogue) {
    const headX = player.x;
    const headY =
      player.y -
      18 -
      (isHoppingRef.current
        ? Math.sin(Math.max(0, Math.min(1, 1 - hopTimerRef.current / HOP_AIRTIME)) * Math.PI) * 20
        : 0);
    const beamAngle = Math.PI * 0.35;
    const beamRange = 135;
    for (const ice of mapData.iceDeposits) {
      const ix = ice.tileX * TILE_SIZE + 8;
      const iy = ice.tileY * TILE_SIZE + 8;
      const dToIce = Math.hypot(ix - headX, iy - headY);
      const aToIce = Math.atan2(iy - headY, ix - headX);
      let aDiff = aToIce - flashlightAngleRef.current;
      while (aDiff < -Math.PI) aDiff += Math.PI * 2;
      while (aDiff > Math.PI) aDiff -= Math.PI * 2;
      if (dToIce <= beamRange && Math.abs(aDiff) <= beamAngle / 2) {
        hasTriggeredIceTransmissionRef.current = true;
        showDialogue({
          text: 'Nova: "Optical sensors confirm crystalline water-ice in the shadow! Subsurface lunar ice preserved at 35 Kelvin—the key to rocket fuel and survival for the Mars transit!"',
        });
        break;
      }
    }
  }

  if (!hasTriggeredHorizonTransRef.current && player.y <= 165 && !activeRelic && !showEarthrise && !novaDialogue) {
    hasTriggeredHorizonTransRef.current = true;
    sound.playCosmicStatic();
    showDialogue({
      text: 'Nova: "Optical sensors confirm high-altitude electrostatic dust streamers along the northern terminator. Levitated nanoscale lunar dust—the exact twilight rays Cernan and Schmitt sketched during Apollo 17!"',
    });
  }

  const ball = flyingGolfBallRef.current;
  if (ball && ball.active) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    ball.vz -= 22 * dt;
    ball.trail.push({ x: ball.x, y: ball.y - ball.z });
    if (ball.trail.length > 25) ball.trail.shift();

    if (ball.z < -40 || ball.y < -350 || ball.x > 1200) {
      ball.active = false;
    }
  }

  if (beaconRef.current && beaconArrowRef.current) {
    const unfound = mapData.relics.filter((r) => !relicIdsRef.current.includes(r.id));
    if (unfound.length > 0 && !showEarthriseRef.current) {
      beaconRef.current.style.display = 'flex';
      const nearest = unfound.reduce((prev, curr) => {
        const dPrev = Math.hypot(player.x - (prev.tileX * TILE_SIZE + 8), player.y - (prev.tileY * TILE_SIZE + 8));
        const dCurr = Math.hypot(player.x - (curr.tileX * TILE_SIZE + 8), player.y - (curr.tileY * TILE_SIZE + 8));
        return dCurr < dPrev ? curr : prev;
      });
      const dx = nearest.tileX * TILE_SIZE + 8 - cameraRef.current.x;
      const dy = nearest.tileY * TILE_SIZE + 8 - cameraRef.current.y;
      const angle = Math.atan2(dy, dx);
      const deg = (angle * 180) / Math.PI;

      const w = window.innerWidth;
      const h = window.innerHeight;
      const marginX = 52;
      const marginY = 68;
      const halfW = Math.max(30, w / 2 - marginX);
      const halfH = Math.max(30, h / 2 - marginY);
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const scale =
        Math.abs(cosA * halfH) > Math.abs(sinA * halfW)
          ? halfW / Math.max(0.001, Math.abs(cosA))
          : halfH / Math.max(0.001, Math.abs(sinA));
      beaconRef.current.style.left = `${Math.round(w / 2 + cosA * scale)}px`;
      beaconRef.current.style.top = `${Math.round(h / 2 + sinA * scale)}px`;
      beaconArrowRef.current.style.transform = `rotate(${Math.round(deg + 90)}deg)`;
    } else {
      beaconRef.current.style.display = 'none';
    }
  }
}
