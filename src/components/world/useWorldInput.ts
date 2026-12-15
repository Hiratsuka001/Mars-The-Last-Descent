import { useEffect } from 'react';
import type React from 'react';
import { sound } from '../../systems/audio';
import { isDebugMode } from '../../systems/debug';
import {
  cancelOppositeDirection,
  releaseDirectionalKey,
} from '../../systems/useDirectionalInput';
import type { WorldNovaDialogue } from './worldTypes';

const WORLD_GAME_KEY_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyE',
  'KeyT',
  'KeyM',
  'KeyN',
  'Escape',
  'Space',
  'Enter',
  'ShiftLeft',
  'ShiftRight',
  'KeyQ',
  'KeyP',
  'KeyF',
  'KeyX',
  'KeyR',
  'KeyB',
  'KeyC',
]);

export interface UseWorldInputParams {
  heldKeysRef: React.MutableRefObject<Set<string>>;
  clearAllInputs: () => void;
  isPausedRef: React.MutableRefObject<boolean>;
  isNovaChatOpenRef: React.MutableRefObject<boolean>;
  isMapOpenRef: React.MutableRefObject<boolean>;
  isShipTerminalOpenRef: React.MutableRefObject<boolean>;
  showCodexRef: React.MutableRefObject<boolean>;
  showCreditsRef: React.MutableRefObject<boolean>;
  showDebugRef: React.MutableRefObject<boolean>;
  novaDialogueRef: React.MutableRefObject<WorldNovaDialogue | null>;
  hasSeenMapHintRef: React.MutableRefObject<boolean>;
  teleportNearestRef: React.MutableRefObject<() => void>;
  setIsNovaChatOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setShowDebug: React.Dispatch<React.SetStateAction<boolean>>;
  setShowTileDebug: React.Dispatch<React.SetStateAction<boolean>>;
  setIsMapOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setNovaDialogue: React.Dispatch<React.SetStateAction<WorldNovaDialogue | null>>;
  setIsShipTerminalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setShowCodex: React.Dispatch<React.SetStateAction<boolean>>;
  setShowCredits: React.Dispatch<React.SetStateAction<boolean>>;
  triggerPetNova: () => void;
  triggerNovaFetch: () => void;
  triggerSonarScan: () => void;
  triggerDroneToggle: () => void;
  triggerOutpostAction: () => void;
  triggerCairnAction: () => void;
  triggerRoverToggle: () => void;
  /** True while exploring a lava tube: surface-only keys (map, rover, drone, sonar, building) do nothing. */
  insideTubeRef: React.MutableRefObject<boolean>;
}

/**
 * Registers keyboard controls, modal Escape handling, and debug hotkeys for Mars WorldScene.
 */
export function useWorldInput(params: UseWorldInputParams): void {
  const {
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
  } = params;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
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

      cancelOppositeDirection(heldKeysRef.current, e.code, e.key);

      if (e.code === 'F3') {
        e.preventDefault();
        if (isDebugMode) {
          setShowDebug((prev) => !prev);
        }
        return;
      }

      if (e.code === 'F4') {
        e.preventDefault();
        if (isDebugMode) {
          setShowTileDebug((prev) => !prev);
        }
        return;
      }

      if (insideTubeRef.current && ['KeyM', 'KeyP', 'KeyF', 'KeyQ', 'KeyX', 'KeyB', 'KeyC', 'KeyR'].includes(e.code)) {
        e.preventDefault();
        return;
      }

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

      if (
        novaDialogueRef.current &&
        (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Escape')
      ) {
        e.preventDefault();
        const currentDialogue = novaDialogueRef.current;
        if (currentDialogue.onAction) {
          currentDialogue.onAction();
        } else {
          setNovaDialogue(null);
        }
        return;
      }

      if (e.code === 'Escape' && isMapOpenRef.current) {
        e.preventDefault();
        setIsMapOpen(false);
        return;
      }

      if (e.code === 'Escape' && isShipTerminalOpenRef.current) {
        e.preventDefault();
        sound.playClick();
        clearAllInputs();
        setIsShipTerminalOpen(false);
        return;
      }

      if (e.code === 'Escape' && showCodexRef.current) {
        e.preventDefault();
        sound.playClick();
        clearAllInputs();
        setShowCodex(false);
        return;
      }

      if (e.code === 'Escape' && showCreditsRef.current) {
        e.preventDefault();
        sound.playClick();
        clearAllInputs();
        setShowCredits(false);
        return;
      }

      if (isDebugMode && showDebugRef.current && (e.code === 'KeyT' || e.key === 't' || e.key === 'T')) {
        e.preventDefault();
        teleportNearestRef.current();
        return;
      }

      if (e.code === 'KeyP' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        if (!isPausedRef.current) {
          triggerPetNova();
        }
        return;
      }

      if (e.code === 'KeyF' || e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        if (!isPausedRef.current) {
          triggerNovaFetch();
        }
        return;
      }

      if (e.code === 'KeyQ' || e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        if (!isPausedRef.current) {
          triggerSonarScan();
        }
        return;
      }

      if (e.code === 'KeyX' || e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        if (!isPausedRef.current) {
          triggerDroneToggle();
        }
        return;
      }

      if (e.code === 'KeyB' || e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        if (!isPausedRef.current) {
          triggerOutpostAction();
        }
        return;
      }

      if ((e.code === 'KeyC' || e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if (!isPausedRef.current) {
          triggerCairnAction();
        }
        return;
      }

      if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        if (!isPausedRef.current) {
          triggerRoverToggle();
        }
        return;
      }

      if (e.code === 'KeyN' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        sound.playClick();
        sound.playNovaChirp();
        clearAllInputs();
        setIsNovaChatOpen(true);
        return;
      }

      if (WORLD_GAME_KEY_CODES.has(e.code)) {
        e.preventDefault();
        heldKeysRef.current.add(e.code);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (WORLD_GAME_KEY_CODES.has(e.code)) {
        e.preventDefault();
      }
      releaseDirectionalKey(heldKeysRef.current, e.code, e.key, true);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    clearAllInputs,
    hasSeenMapHintRef,
    heldKeysRef,
    isMapOpenRef,
    isNovaChatOpenRef,
    isPausedRef,
    isShipTerminalOpenRef,
    novaDialogueRef,
    setIsMapOpen,
    setIsNovaChatOpen,
    setIsShipTerminalOpen,
    setNovaDialogue,
    setShowCodex,
    setShowCredits,
    setShowDebug,
    setShowTileDebug,
    showCodexRef,
    showCreditsRef,
    showDebugRef,
    teleportNearestRef,
    triggerPetNova,
    triggerNovaFetch,
    triggerSonarScan,
    triggerDroneToggle,
    triggerOutpostAction,
    triggerCairnAction,
  ]);
}
