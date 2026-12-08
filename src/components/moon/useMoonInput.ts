import { useEffect } from 'react';
import type React from 'react';
import type {
  IceDepositDef,
  LunarRockDef,
  MonumentDef,
  MoonMapData,
  RelicDef,
  SecretDef,
} from '../../data/moonMap';
import { GAME_CONSTANTS } from '../../data/gameFacts';
import { sound } from '../../systems/audio';
import {
  cancelOppositeDirection,
  releaseDirectionalKey,
} from '../../systems/useDirectionalInput';
import type { MoonDialogueState, MoonNovaState, MoonPlayerState } from './moonTypes';

const TILE_SIZE = GAME_CONSTANTS.TILE_PX;
const MOON_CONTROL_CODES = new Set([
  'Space',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyE',
  'Enter',
  'KeyP',
  'KeyN',
]);

export interface UseMoonInputParams {
  mapData: MoonMapData;
  heldKeysRef: React.MutableRefObject<Set<string>>;
  clearAllInputs: () => void;
  isNovaChatOpenRef: React.MutableRefObject<boolean>;
  activeRelicRef: React.MutableRefObject<RelicDef | null>;
  showEarthriseRef: React.MutableRefObject<boolean>;
  isDrivingRoverRef: React.MutableRefObject<boolean>;
  isHoppingRef: React.MutableRefObject<boolean>;
  hopCooldownRef: React.MutableRefObject<number>;
  novaDialogueRef: React.MutableRefObject<MoonDialogueState | null>;
  playerRef: React.MutableRefObject<MoonPlayerState>;
  novaRef: React.MutableRefObject<MoonNovaState>;
  nearbyRelicRef: React.MutableRefObject<RelicDef | null>;
  nearbyMonumentRef: React.MutableRefObject<MonumentDef | null>;
  nearbyRockRef: React.MutableRefObject<LunarRockDef | null>;
  nearbyThumperRef: React.MutableRefObject<boolean>;
  nearbySecretRef: React.MutableRefObject<SecretDef | null>;
  nearbyIceRef: React.MutableRefObject<IceDepositDef | null>;
  nearbyRoverRef: React.MutableRefObject<boolean>;
  canPetNovaRef: React.MutableRefObject<boolean>;
  setIsNovaChatOpen: React.Dispatch<React.SetStateAction<boolean>>;
  showDialogue: (dialogue: MoonDialogueState | null) => void;
  startHop: () => void;
  triggerRelicInteract: (relic: RelicDef) => void;
  triggerMonumentInteract: (monument: MonumentDef) => void;
  triggerRockSample: (rock: LunarRockDef) => void;
  triggerSeismicThumper: () => void;
  triggerSecretInteract: (secret: SecretDef) => void;
  triggerIceScan: (ice: IceDepositDef) => void;
  triggerPetNova: () => void;
  boardRover: () => void;
  dismountRover: () => void;
}

/**
 * Registers keyboard controls, hop/interact actions, and NOVA chat/pet shortcuts for MoonScene.
 */
export function useMoonInput(params: UseMoonInputParams): void {
  const {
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
  } = params;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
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

      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') {
        return;
      }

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

      cancelOppositeDirection(heldKeysRef.current, e.code, e.key);

      if (MOON_CONTROL_CODES.has(e.code)) {
        e.preventDefault();
      }

      heldKeysRef.current.add(e.code);

      if ((e.code === 'KeyN' || e.key === 'n' || e.key === 'N') && !activeRelicRef.current && !showEarthriseRef.current) {
        sound.playClick();
        sound.playNovaChirp();
        clearAllInputs();
        setIsNovaChatOpen(true);
        return;
      }

      if (
        (e.code === 'KeyP' || e.key === 'p' || e.key === 'P') &&
        !activeRelicRef.current &&
        !showEarthriseRef.current &&
        !isDrivingRoverRef.current
      ) {
        const p = playerRef.current;
        const n = novaRef.current;
        if (Math.hypot(p.x - n.x, p.y - n.y) <= 45 && !n.isPetting) {
          triggerPetNova();
          return;
        }
      }

      if (
        e.code === 'Space' &&
        !isDrivingRoverRef.current &&
        !isHoppingRef.current &&
        hopCooldownRef.current <= 0 &&
        !activeRelicRef.current &&
        !showEarthriseRef.current
      ) {
        startHop();
      }

      if ((e.code === 'KeyE' || e.code === 'Enter') && !activeRelicRef.current && !showEarthriseRef.current) {
        if (novaDialogueRef.current?.onAction) {
          novaDialogueRef.current.onAction();
        } else if (novaDialogueRef.current) {
          showDialogue(null);
        } else if (isDrivingRoverRef.current) {
          const p = playerRef.current;
          const nr =
            nearbyRelicRef.current ||
            mapData.relics.find((r) => Math.hypot(p.x - (r.tileX * TILE_SIZE + 8), p.y - (r.tileY * TILE_SIZE + 8)) <= 36);
          const nm =
            nearbyMonumentRef.current ||
            mapData.monuments.find((m) => Math.hypot(p.x - (m.tileX * TILE_SIZE + 8), p.y - (m.tileY * TILE_SIZE + 8)) <= 36);
          const nrock =
            nearbyRockRef.current ||
            mapData.rocks.find((rk) => Math.hypot(p.x - (rk.tileX * TILE_SIZE + 8), p.y - (rk.tileY * TILE_SIZE + 8)) <= 36);
          const nthumper =
            nearbyThumperRef.current ||
            Math.hypot(p.x - (mapData.seismicThumper.tileX * TILE_SIZE + 8), p.y - (mapData.seismicThumper.tileY * TILE_SIZE + 8)) <= 36;
          if (nr) {
            dismountRover();
            triggerRelicInteract(nr);
          } else if (nm) {
            dismountRover();
            triggerMonumentInteract(nm);
          } else if (nrock) {
            dismountRover();
            triggerRockSample(nrock);
          } else if (nthumper) {
            dismountRover();
            triggerSeismicThumper();
          } else {
            dismountRover();
          }
        } else {
          const p = playerRef.current;
          const nr =
            nearbyRelicRef.current ||
            mapData.relics.find((r) => Math.hypot(p.x - (r.tileX * TILE_SIZE + 8), p.y - (r.tileY * TILE_SIZE + 8)) <= 36);
          if (nr) {
            triggerRelicInteract(nr);
          } else {
            const nm =
              nearbyMonumentRef.current ||
              mapData.monuments.find((m) => Math.hypot(p.x - (m.tileX * TILE_SIZE + 8), p.y - (m.tileY * TILE_SIZE + 8)) <= 36);
            if (nm) {
              triggerMonumentInteract(nm);
            } else {
              const nrock =
                nearbyRockRef.current ||
                mapData.rocks.find((rk) => Math.hypot(p.x - (rk.tileX * TILE_SIZE + 8), p.y - (rk.tileY * TILE_SIZE + 8)) <= 36);
              if (nrock) {
                triggerRockSample(nrock);
              } else {
                const nthumper =
                  nearbyThumperRef.current ||
                  Math.hypot(p.x - (mapData.seismicThumper.tileX * TILE_SIZE + 8), p.y - (mapData.seismicThumper.tileY * TILE_SIZE + 8)) <= 36;
                if (nthumper) {
                  triggerSeismicThumper();
                } else {
                  const ns =
                    nearbySecretRef.current ||
                    mapData.secrets.find((s) => Math.hypot(p.x - (s.tileX * TILE_SIZE + 8), p.y - (s.tileY * TILE_SIZE + 8)) <= 36);
                  if (ns) {
                    triggerSecretInteract(ns);
                  } else {
                    const ni =
                      nearbyIceRef.current ||
                      mapData.iceDeposits.find((ice) => Math.hypot(p.x - (ice.tileX * TILE_SIZE + 8), p.y - (ice.tileY * TILE_SIZE + 8)) <= 32);
                    if (ni) {
                      triggerIceScan(ni);
                    } else if (nearbyRoverRef.current) {
                      boardRover();
                    } else if (canPetNovaRef.current) {
                      triggerPetNova();
                    }
                  }
                }
              }
            }
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (MOON_CONTROL_CODES.has(e.code)) {
        e.preventDefault();
      }
      releaseDirectionalKey(heldKeysRef.current, e.code, e.key, false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    activeRelicRef,
    boardRover,
    canPetNovaRef,
    clearAllInputs,
    dismountRover,
    heldKeysRef,
    hopCooldownRef,
    isDrivingRoverRef,
    isHoppingRef,
    isNovaChatOpenRef,
    mapData,
    nearbyIceRef,
    nearbyMonumentRef,
    nearbyRelicRef,
    nearbyRockRef,
    nearbyRoverRef,
    nearbySecretRef,
    nearbyThumperRef,
    novaDialogueRef,
    novaRef,
    playerRef,
    setIsNovaChatOpen,
    showDialogue,
    showEarthriseRef,
    startHop,
    triggerIceScan,
    triggerMonumentInteract,
    triggerPetNova,
    triggerRelicInteract,
    triggerRockSample,
    triggerSecretInteract,
    triggerSeismicThumper,
  ]);
}
