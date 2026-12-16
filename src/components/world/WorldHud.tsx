import React from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  Gauge,
  Gem,
  Heart,
  ListChecks,
  Microscope,
  Moon,
  Radio,
  Shield,
  Sparkles,
  Sun,
  Wind,
} from 'lucide-react';
import { MINOR_FIND_DEFS } from '../../data/minorFinds';
import { QUEST_DEFINITIONS, type ActiveQuestState } from '../../data/quests';
import { sound } from '../../systems/audio';
import { isDebugMode } from '../../systems/debug';
import { isReduceMotionEnabled } from '../../systems/saveManager';
import type { CardinalDirection, TouchDirectionalState } from '../../systems/useDirectionalInput';
import type { MinorFindItem, O2CacheItem } from '../../world/chunk';
import type { CairnHudState, OutpostHudState, TrialHudState, VistaHudState, WeatherHudState } from './worldUpdate';
import type { BountyDef } from './bounties';
import type { TubeHudState } from './lavaTubes';
import { SOL_TWIST_INFO, type SkyHudState } from './skyEvents';
import { formatTrialTime } from './timeTrials';
import { GAME_CONSTANTS } from '../../data/gameFacts';
import type { PlacedEquipment, PlacedSample } from '../../world/placement';
import { PartsHUD } from '../PartsHUD';
import { VirtualJoystick } from '../VirtualJoystick';
import type { DroneHudState } from './drone';
import type { NovaHudSnapshot } from './novaBrain';
import type { OxygenHudState } from './oxygen';
import type { RoverHudState } from './rover';
import type { SignalStatusSnapshot } from './signal';
import type { DustStormHudState, MinorFindToastData, QuestToastData, SolTimeDisplay, StorySpotToastData, SupplyDropHudState, WorldDebugInfo, WorldNovaDialogue } from './worldTypes';

export interface WorldHudProps {
  isLaunching: boolean;
  showEnding: boolean;
  isShipTerminalOpen: boolean;
  isMuted?: boolean;
  onExitToMenu?: () => void;
  onToggleSound?: () => void;
  onOpenCodex: () => void;
  solTimeDisplay: SolTimeDisplay;
  collectedSampleIds: string[];
  totalSamplesCount: number;
  collectedMinorFindsCount: number;
  researchPoints: number;
  collectedPartIds: string[];
  completedEquipmentIds: string[];
  logToast: { number: number; reaction: string; probeName: string; text?: string } | null;
  partToast: { partName: string; iconKey: string; headerLabel?: string } | null;
  sampleToast: { name: string; fact: string } | null;
  minorFindToast: MinorFindToastData | null;
  storySpotToast: StorySpotToastData | null;
  supplyDropHud: SupplyDropHudState | null;
  supplyBoostHudSec: number;
  stormHud: DustStormHudState;
  signalHud: SignalStatusSnapshot;
  activeQuests: ActiveQuestState[];
  completedQuestsCount: number;
  questToast: QuestToastData | null;
  landmarkToast: { name: string; fact: string } | null;
  saveToast: string | null;
  novaBubble: { text: string; mood?: string } | null;
  novaDialogue: WorldNovaDialogue | null;
  novaBubbleElementRef: React.RefObject<HTMLDivElement | null>;
  showDebug: boolean;
  debugInfo: WorldDebugInfo;
  equipmentList: PlacedEquipment[];
  playerPos: { x: number; y: number };
  onTeleportToShip: () => void;
  onTeleportToNearestUncompleted: () => void;
  onTeleportToNearestSample: () => void;
  onOpenTileDebug: () => void;
  onManualSave: () => void;
  onManualLoad: () => void;
  onManualReset: () => void;
  onGrantOnePart: () => void;
  onGrantAllParts: () => void;
  onTeleportToEquipment: (tileX: number, tileY: number) => void;
  sprintEnergy: number;
  sonarCooldown: number;
  novaHud: NovaHudSnapshot;
  novaBondToast: { tier: 25 | 50 | 80; label: string } | null;
  onTriggerNovaFetch: () => void;
  oxygenHud: OxygenHudState;
  droneHud: DroneHudState;
  onTriggerDroneToggle: () => void;
  roverHud: RoverHudState;
  onTriggerRoverToggle: () => void;
  onTriggerSonarScan: () => void;
  onTriggerPetNova: () => void;
  onOpenNovaChat: () => void;
  onToggleNovaChat: () => void;
  nearbyEquipment: PlacedEquipment | null;
  isNearShip: boolean;
  isNearSupplyDrop: boolean;
  isNearMysterySite: boolean;
  isShipRepaired: boolean;
  nearbySample: PlacedSample | null;
  nearbyMinorFind: MinorFindItem | null;
  nearbyO2Cache: O2CacheItem | null;
  weatherHud: WeatherHudState;
  stormForecastS: number | null;
  outpostHud: OutpostHudState;
  onTriggerOutpostAction: () => void;
  cairnHud: CairnHudState;
  onTriggerCairnAction: () => void;
  vistaHud: VistaHudState;
  /** Bumps on every vista photo (replays the camera flash). */
  photoFlashKey: number;
  trialHud: TrialHudState;
  activeBounties: { def: BountyDef; progress: number }[];
  tubeHud: TubeHudState;
  skyHud: SkyHudState;
  canProbeCanyon: boolean;
  onTouchInteract: () => void;
  onTouchStick: (x: number, y: number, isPointerActive?: boolean) => void;
  touchStateRef: React.MutableRefObject<TouchDirectionalState>;
}

export const WorldHud: React.FC<WorldHudProps> = ({
  isLaunching,
  showEnding,
  isShipTerminalOpen,
  isMuted,
  onExitToMenu,
  onToggleSound,
  onOpenCodex,
  solTimeDisplay,
  collectedSampleIds,
  totalSamplesCount,
  collectedMinorFindsCount,
  researchPoints,
  collectedPartIds,
  completedEquipmentIds,
  logToast,
  partToast,
  sampleToast,
  minorFindToast,
  storySpotToast,
  supplyDropHud,
  supplyBoostHudSec,
  stormHud,
  signalHud,
  activeQuests,
  completedQuestsCount,
  questToast,
  landmarkToast,
  saveToast,
  novaBubble,
  novaDialogue,
  novaBubbleElementRef,
  showDebug,
  debugInfo,
  equipmentList,
  playerPos,
  onTeleportToShip,
  onTeleportToNearestUncompleted,
  onTeleportToNearestSample,
  onOpenTileDebug,
  onManualSave,
  onManualLoad,
  onManualReset,
  onGrantOnePart,
  onGrantAllParts,
  onTeleportToEquipment,
  sprintEnergy,
  sonarCooldown,
  novaHud,
  novaBondToast,
  onTriggerNovaFetch,
  oxygenHud,
  droneHud,
  onTriggerDroneToggle,
  roverHud,
  onTriggerRoverToggle,
  onTriggerSonarScan,
  onTriggerPetNova,
  onOpenNovaChat,
  onToggleNovaChat,
  nearbyEquipment,
  isNearShip,
  isNearSupplyDrop,
  isNearMysterySite,
  isShipRepaired,
  nearbySample,
  nearbyMinorFind,
  nearbyO2Cache,
  weatherHud,
  stormForecastS,
  outpostHud,
  onTriggerOutpostAction,
  cairnHud,
  onTriggerCairnAction,
  vistaHud,
  photoFlashKey,
  trialHud,
  activeBounties,
  tubeHud,
  skyHud,
  canProbeCanyon,
  onTouchInteract,
  onTouchStick,
  touchStateRef,
}) => {
  const [questsCollapsed, setQuestsCollapsed] = React.useState(false);
  // Something [E] would act on right now (drives the interact prompt and the button stack)
  // Lava tubes: inside, only the tube's own target counts (surface states are frozen at the entrance)
  const insideTube = tubeHud.mode === 'inside';
  const tubeTubeName = tubeHud.tubeName.toUpperCase();
  // Inside, the tube's target leads both prompt chains; at a rim the entrance comes last, matching the [E] order
  const tubePrompt = insideTube
    ? tubeHud.target === 'exit'
      ? 'CLIMB THE LADDER TO THE SURFACE'
      : tubeHud.target === 'ice'
        ? `CHIP AN ICE SAMPLE (+${GAME_CONSTANTS.LAVA_TUBE.ICE_RP} RP)`
        : tubeHud.target === 'rare'
          ? `COLLECT THE RARE FIND (+${GAME_CONSTANTS.LAVA_TUBE.RARE_RP} RP)`
          : null
    : null;
  const tubeTouchPrompt = insideTube
    ? tubeHud.target === 'exit'
      ? '[E] CLIMB OUT'
      : tubeHud.target === 'ice'
        ? '[E] ICE SAMPLE'
        : tubeHud.target === 'rare'
          ? '[E] COLLECT'
          : null
    : null;
  // Same order as the [E] chain: the transit photo comes just before the tube entrance
  const canPhotoTransit = skyHud.transit === 'available';
  const tubeEntrancePrompt = canPhotoTransit
    ? `PHOTOGRAPH THE PHOBOS TRANSIT (+${GAME_CONSTANTS.SKY.TRANSIT_PHOTO_RP} RP)`
    : tubeHud.mode === 'entrance'
      ? `CLIMB DOWN INTO ${tubeTubeName}`
      : 'INTERACT';
  const tubeEntranceTouchPrompt = canPhotoTransit ? '[E] PHOTO PHOBOS' : tubeHud.mode === 'entrance' ? '[E] CLIMB DOWN' : '[E] INTERACT';
  const twistInfo = SOL_TWIST_INFO[skyHud.twist];
  const hasInteract = insideTube
    ? tubeHud.target !== null
    : Boolean(nearbyEquipment || isNearShip || isNearSupplyDrop || isNearMysterySite || nearbySample || canProbeCanyon || nearbyMinorFind || nearbyO2Cache || weatherHud.station || vistaHud.vista || canPhotoTransit || tubeHud.mode === 'entrance');
  // Landscape phones: the rover button joins the bottom-centre row (the left column has no room above [E])
  const showRoverInRow = roverHud.unlocked && (roverHud.isDriving || roverHud.isNearRover);
  // Context buttons already stacked above the joystick, below the outpost/cairn row
  const outpostStackBelow =
    (hasInteract ? 1 : 0) +
    (roverHud.unlocked && (roverHud.isDriving || roverHud.isNearRover) ? 1 : 0);
  const [isSmUp, setIsSmUp] = React.useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    const wide = window.matchMedia('(min-width: 640px)').matches;
    const shortTouch =
      window.matchMedia('(pointer: coarse)').matches && window.matchMedia('(max-height: 511px)').matches;
    return wide && !shortTouch;
  });
  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mqlWide = window.matchMedia('(min-width: 640px)');
    const mqlCoarse = window.matchMedia('(pointer: coarse)');
    const mqlShort = window.matchMedia('(max-height: 511px)');
    const onChange = () => setIsSmUp(mqlWide.matches && !(mqlCoarse.matches && mqlShort.matches));
    onChange();
    mqlWide.addEventListener('change', onChange);
    mqlCoarse.addEventListener('change', onChange);
    mqlShort.addEventListener('change', onChange);
    return () => {
      mqlWide.removeEventListener('change', onChange);
      mqlCoarse.removeEventListener('change', onChange);
      mqlShort.removeEventListener('change', onChange);
    };
  }, []);
  const reduceMotion = isReduceMotionEnabled();
  const o2ToneClass = oxygenHud.isCritical
    ? `bg-rose-950/90 border-rose-400/80 text-rose-200 ${reduceMotion ? '' : 'animate-pulse'}`
    : oxygenHud.isLow
      ? 'bg-amber-950/90 border-amber-400/70 text-amber-200'
      : oxygenHud.isRefilling
        ? 'bg-emerald-950/85 border-emerald-400/60 text-emerald-200'
        : 'bg-slate-900/80 border-cyan-500/40 text-cyan-200';
  const o2BarClass = oxygenHud.isCritical
    ? 'bg-rose-400'
    : oxygenHud.isLow
      ? 'bg-amber-400'
      : oxygenHud.isRefilling
        ? 'bg-emerald-400'
        : 'bg-cyan-400';

  return (
    <>
      {/* Top HUD Strip */}
      {!isLaunching && !showEnding && (
        <div className="absolute top-3 sm:top-4 left-2.5 right-2.5 sm:left-4 sm:right-4 z-30 flex items-center justify-between gap-1.5 pointer-events-none">
          <div className="flex items-center gap-1.5 sm:gap-3 px-2 py-1.5 sm:p-2.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 pointer-events-auto shadow-lg min-w-0">
            <button
              onClick={onExitToMenu}
              className="px-1.5 py-1 sm:p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer text-[11px] sm:text-xs font-mono whitespace-nowrap shrink-0"
              title="Main Menu"
            >
              ← <span className="hidden sm:inline">Menu</span>
            </button>
            <div className="text-xs font-mono hidden md:block">
              <span className="text-orange-400 font-bold">CHAPTER 4: MARS EXPLORATION</span>
              <span className="text-slate-500 mx-2">·</span>
              <span className="text-cyan-300">Open-World Salvage</span>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/80 text-[11px] sm:text-xs font-mono whitespace-nowrap shrink-0">
              {solTimeDisplay.isNight ? (
                <Moon className="w-3.5 h-3.5 text-indigo-400" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-400 animate-spin-slow" />
              )}
              <span className="text-slate-200 font-bold">SOL {solTimeDisplay.sol}</span>
              <span className="text-slate-600">·</span>
              <span className="text-amber-300 font-bold">{solTimeDisplay.timeStr}</span>
              {skyHud.twist !== 'normal' && (
                <span data-testid="sol-twist-badge" data-twist={skyHud.twist} className="ml-0.5" title={twistInfo.label} aria-label={twistInfo.label}>
                  {twistInfo.icon}
                </span>
              )}
              {solTimeDisplay.isNight && (
                <span
                  data-testid="night-bonus-badge"
                  className="hidden sm:inline-block ml-1 px-1.5 py-0.5 rounded bg-indigo-500/25 border border-indigo-400/50 text-[9px] text-indigo-200 font-bold"
                  title="Nocturnal frost & mineral glints visible in headlamp beam; minor finds grant x2 RP progress"
                >
                  NIGHT ×2
                </span>
              )}
            </div>

            <div
              data-testid="samples-counter"
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/80 text-[11px] sm:text-xs font-mono text-cyan-300 whitespace-nowrap shrink-0"
            >
              <Microscope className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline text-slate-400">Samples:</span>
              <span className="text-white font-bold">{collectedSampleIds.length}</span>
              <span className="text-slate-500">/{totalSamplesCount}</span>
            </div>

            {oxygenHud.visible && isSmUp && (
              <div
                data-testid="o2-meter"
                role="progressbar"
                aria-label="Suit oxygen"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={oxygenHud.pct}
                data-o2={String(oxygenHud.pct)}
                data-o2-current={String(oxygenHud.current)}
                title={`Suit Oxygen: ${oxygenHud.current}/${oxygenHud.maxCapacity} (${oxygenHud.pct}%)${oxygenHud.isRefilling ? ' · Refilling' : oxygenHud.isSheltered ? ' · Sheltered' : ''}`}
                className={`hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] sm:text-xs font-mono whitespace-nowrap shrink-0 ${o2ToneClass}`}
              >
                <Wind className="w-3.5 h-3.5 shrink-0" />
                <span className="font-bold">O₂ {oxygenHud.pct}%</span>
                <span className="hidden lg:block w-10 h-1.5 rounded-full bg-slate-950/90 overflow-hidden">
                  <span
                    className={`block h-full transition-all duration-150 ${o2BarClass}`}
                    style={{ width: `${Math.max(0, Math.min(100, oxygenHud.pct))}%` }}
                  />
                </span>
              </div>
            )}

            <div
              data-testid="minor-finds-counter"
              className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/80 text-xs font-mono text-amber-300"
              title="Minor Field Finds collected (4 finds = +1 RP)"
            >
              <Gem className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-slate-400">Finds:</span>
              <span className="text-white font-bold">{collectedMinorFindsCount}</span>
            </div>

            <div
              data-testid="research-points-display"
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-amber-500/40 text-xs font-mono text-amber-300 font-bold"
            >
              <span className="text-amber-400">RP:</span>
              <span className="text-white">{researchPoints}</span>
            </div>
          </div>

          <div className="hidden sm:block pointer-events-auto">
            <PartsHUD collectedPartIds={collectedPartIds} />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
            <button
              data-testid="codex-btn"
              onClick={() => {
                sound.playClick();
                onOpenCodex();
              }}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 hover:border-cyan-500/50 text-[11px] sm:text-xs font-mono text-cyan-300 cursor-pointer whitespace-nowrap"
            >
              Codex
            </button>
            {onToggleSound && (
              <button
                onClick={onToggleSound}
                className="px-2 py-1.5 sm:p-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 text-slate-300 cursor-pointer text-[11px] sm:text-xs font-mono whitespace-nowrap"
              >
                <span className="sm:hidden">{isMuted ? 'Off' : 'Snd'}</span>
                <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Sound On'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mobile Parts Counter. Samples are already in the top bar on phones, so this row only
          carries parts, finds and the night badge; it wraps instead of running off-screen. */}
      {!isLaunching && !showEnding && (
        <div className="sm:hidden absolute top-[58px] left-2.5 right-2.5 pointer-events-auto z-20 flex flex-wrap items-center gap-1.5">
          <PartsHUD collectedPartIds={collectedPartIds} compact />
          <div
            data-testid="mobile-minor-finds-counter"
            className="flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-950/85 border border-slate-800 text-[10px] font-mono text-amber-300 shrink-0"
          >
            <Gem className="w-3 h-3 text-amber-400" />
            <span>{collectedMinorFindsCount}</span>
          </div>
          {oxygenHud.visible && !isSmUp && (
            <div
              data-testid="o2-meter"
              role="progressbar"
              aria-label="Suit oxygen"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={oxygenHud.pct}
              data-o2={String(oxygenHud.pct)}
              data-o2-current={String(oxygenHud.current)}
              className={`flex items-center gap-1 px-2 py-1 rounded-xl border text-[10px] font-mono shrink-0 ${o2ToneClass}`}
            >
              <Wind className="w-3 h-3 shrink-0" />
              <span className="font-bold">O₂ {oxygenHud.pct}%</span>
            </div>
          )}
          {solTimeDisplay.isNight && (
            <div className="px-1.5 py-1 rounded-xl bg-indigo-950/90 border border-indigo-400/50 text-[9px] font-mono text-indigo-200 font-bold shrink-0">
              NIGHT ×2
            </div>
          )}
        </div>
      )}

      {/* Active Scout Drone Telemetry Pill */}
      {!isLaunching && !showEnding && !isShipTerminalOpen && droneHud.visible && droneHud.phase !== 'docked' && (
        <div
          data-testid="drone-hud"
          className="absolute sm:top-16 sm:bottom-auto bottom-[168px] left-4 sm:left-1/2 sm:-translate-x-1/2 z-40 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-950/92 border border-cyan-400/80 text-cyan-200 font-mono text-[10px] sm:text-[11px] shadow-[0_0_24px_rgba(34,211,238,0.35)] flex items-center gap-2 pointer-events-auto select-none max-w-[215px] sm:max-w-[92vw]"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-cyan-400 animate-pulse shrink-0" />
          <span className="font-bold text-white whitespace-nowrap truncate">
            {droneHud.phase === 'flying'
              ? `DRONE · ${droneHud.battery}% (${droneHud.timeLeftS}s) · ${droneHud.tetherDistTiles}/${droneHud.maxTetherTiles}t`
              : 'DRONE RETURNING…'}
          </span>
          {droneHud.phase === 'flying' && (
            <button
              type="button"
              onClick={onTriggerDroneToggle}
              className="hidden sm:inline-block px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/60 text-[10px] font-bold text-cyan-200 cursor-pointer shrink-0"
            >
              [X] RECALL
            </button>
          )}
        </div>
      )}

      {/* Active NOVA Side-Quests Tracker */}
      {!isLaunching && !showEnding && !isShipTerminalOpen && !(showDebug && isDebugMode) && (activeQuests.length > 0 || activeBounties.length > 0) && (
        <div
          data-testid="quests-hud"
          className={`absolute sm:top-20 top-[102px] left-2.5 sm:left-4 z-20 pointer-events-auto select-none max-w-[180px] sm:max-w-[270px] ${activeQuests.length === 0 ? 'phone-landscape:hidden' : ''}`}
        >
          <div className="rounded-xl bg-slate-950/85 backdrop-blur-md border border-cyan-500/35 shadow-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setQuestsCollapsed((v) => !v)}
              className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px] font-mono text-cyan-300 hover:bg-slate-900/60 cursor-pointer"
            >
              <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider">
                <ListChecks className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>NOVA Quests ({completedQuestsCount})</span>
              </span>
              {questsCollapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
            </button>

            {!questsCollapsed && (
              // Landscape phones: fold the list while an [E] button sits below it (only the header stays)
              <div className={`px-2.5 pb-2 pt-0.5 space-y-1.5 border-t border-slate-800/70 ${hasInteract ? 'phone-landscape:hidden' : ''}`}>
                {activeQuests.map((aq) => {
                  const def = QUEST_DEFINITIONS[aq.id];
                  if (!def) return null;
                  const pct = Math.min(100, Math.round((aq.progress / def.target) * 100));
                  return (
                    <div key={aq.id} data-testid={`quest-item-${aq.id}`} className="text-[10px] font-mono">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-100 font-semibold truncate">{def.description}</span>
                        <span className="text-amber-300 font-bold shrink-0">
                          {aq.progress}/{def.target} · +{def.rewardRp}RP
                        </span>
                      </div>
                      <div className="w-full h-1 rounded-full bg-slate-800 overflow-hidden mt-0.5">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                {/* Terminal bounties (hidden on landscape phones, where the panel would reach the joystick) */}
                {activeBounties.map((b) => (
                  <div key={b.def.id} data-testid={`bounty-item-${b.def.id}`} className="text-[10px] font-mono phone-landscape:hidden">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-orange-200 font-semibold truncate">🎯 {b.def.title}</span>
                      <span className="text-amber-300 font-bold shrink-0">
                        {b.progress}/{b.def.target} · +{b.def.rewardRp}RP
                      </span>
                    </div>
                    <div className="w-full h-1 rounded-full bg-slate-800 overflow-hidden mt-0.5">
                      <div
                        className="h-full bg-gradient-to-r from-orange-400 to-amber-300 transition-all duration-200"
                        style={{ width: `${Math.min(100, Math.round((b.progress / b.def.target) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quest Completed Toast */}
      {questToast && (
        <div
          data-testid="quest-toast"
          className="absolute top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-emerald-400 text-slate-100 shadow-[0_0_35px_rgba(16,185,129,0.5)] flex items-center gap-3 pointer-events-none select-none"
        >
          <div className="p-2 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 shrink-0">
            <ListChecks className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <div className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest font-bold">
              NOVA QUEST COMPLETE · +{questToast.rewardRp} RP
            </div>
            <div className="text-xs sm:text-sm font-bold text-white">{questToast.title}</div>
          </div>
        </div>
      )}

      {/* NOVA Bond Tier Unlock Toast */}
      {novaBondToast && !questToast && (
        <div
          data-testid="nova-bond-toast"
          className="absolute top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-rose-400 text-slate-100 shadow-[0_0_35px_rgba(244,63,94,0.45)] flex items-center gap-3 pointer-events-none select-none"
        >
          <div className="p-2 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-300 shrink-0">
            <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />
          </div>
          <div>
            <div className="text-[10px] font-mono text-rose-300 uppercase tracking-widest font-bold">
              NOVA BOND TIER {novaBondToast.tier} REACHED
            </div>
            <div className="text-xs sm:text-sm font-bold text-white">{novaBondToast.label}</div>
          </div>
        </div>
      )}

      {/* Active Orbital Supply Drop, Dust Storm, Signal Meter & Overcharge Banner */}
      {!isLaunching && !showEnding && (
        <div className="absolute sm:top-20 top-[102px] right-2.5 sm:right-4 z-20 flex flex-col items-end gap-1.5 pointer-events-none select-none max-w-[178px] sm:max-w-none">
          <div
            data-testid="signal-hud"
            title={signalHud.hintLine}
            className={`px-2.5 sm:px-3 py-1 rounded-xl border font-mono text-[10px] sm:text-[11px] shadow-lg flex items-center gap-1.5 sm:gap-2 ${
              signalHud.discovered
                ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-200'
                : signalHud.locked
                  ? 'bg-fuchsia-950/90 border-fuchsia-400/80 text-fuchsia-100 shadow-[0_0_18px_rgba(217,70,239,0.35)]'
                  : 'bg-slate-950/85 border-purple-500/40 text-purple-200'
            }`}
          >
            <Radio className={`w-3 h-3 shrink-0 ${signalHud.locked && !signalHud.discovered ? 'text-fuchsia-300 animate-pulse' : 'text-purple-400'}`} />
            <span className="font-bold text-white">SIGNAL</span>
            <span className="flex items-end gap-0.5 h-2.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((b) => (
                <span
                  key={b}
                  className={`w-1 rounded-xs ${
                    b <= signalHud.bars
                      ? signalHud.discovered
                        ? 'bg-emerald-400'
                        : signalHud.locked
                          ? 'bg-fuchsia-400'
                          : 'bg-purple-400'
                      : 'bg-slate-800'
                  }`}
                  style={{ height: `${3 + b * 1.4}px` }}
                />
              ))}
            </span>
            <span className={`font-bold ${signalHud.discovered ? 'text-emerald-300' : signalHud.locked ? 'text-fuchsia-300' : 'text-purple-300'}`}>
              {signalHud.hudLabel}
            </span>
          </div>
          {stormHud.phase !== 'clear' && (
            <div
              data-testid="storm-hud"
              className={`px-3 py-1.5 rounded-xl border font-mono text-[11px] shadow-lg flex items-center gap-2 ${
                stormHud.phase === 'warning'
                  ? 'bg-amber-950/90 border-amber-400/70 text-amber-200'
                  : stormHud.isSheltered
                    ? 'bg-emerald-950/90 border-emerald-400/70 text-emerald-200'
                    : 'bg-orange-950/90 border-orange-400/80 text-orange-200'
              }`}
            >
              {stormHud.phase === 'active' && stormHud.isSheltered ? (
                <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <Wind className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              )}
              <span className="font-bold text-white">
                {stormHud.phase === 'warning'
                  ? `STORM IN ${stormHud.timeLeftS}s`
                  : stormHud.isSheltered
                    ? 'STORM · SHELTERED'
                    : (stormHud.penaltyPct ?? 22) === 0
                      ? 'STORM · SEALED'
                      : `DUST STORM (-${stormHud.penaltyPct ?? 22}% SPD)`}
              </span>
              {stormHud.phase === 'active' && (
                <span className="px-1.5 py-0.5 rounded bg-slate-900/90 text-amber-300 font-bold">
                  {stormHud.timeLeftS}s
                </span>
              )}
            </div>
          )}
          {(skyHud.transit !== 'none' || skyHud.blueHour) && (
            <div
              data-testid="sky-hud"
              data-transit={skyHud.transit}
              className={`pointer-events-none phone-landscape:fixed phone-landscape:top-[102px] phone-landscape:right-[172px] max-w-[150px] sm:max-w-none phone-landscape:max-w-none px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border font-mono text-[10px] sm:text-[11px] leading-tight shadow-lg flex items-center gap-1.5 sm:gap-2 sm:whitespace-nowrap phone-landscape:whitespace-nowrap ${
                skyHud.transit !== 'none' ? 'bg-slate-950/90 border-amber-400/70 text-amber-200' : 'bg-slate-950/85 border-blue-400/70 text-blue-200'
              }`}
            >
              {skyHud.transit !== 'none' ? (
                <>
                  {/* The Sun with Phobos's shadow sliding across it */}
                  <span aria-hidden="true" className="relative inline-block w-4 h-4 shrink-0 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.8)]">
                    <span
                      className="absolute top-1/2 w-2 h-1.5 -translate-y-1/2 rounded-full bg-slate-900"
                      style={{ left: `${-4 + skyHud.transitProgress * 16}px` }}
                    />
                  </span>
                  <span className="font-bold text-white">
                    PHOBOS<span className="phone-landscape:hidden"> TRANSIT</span> ·{' '}
                    {skyHud.transit === 'done'
                      ? 'PHOTO ✓'
                      : skyHud.transit === 'available'
                        ? `PHOTO +${GAME_CONSTANTS.SKY.TRANSIT_PHOTO_RP} RP`
                        : 'NO CLEAR SHOT'}
                  </span>
                </>
              ) : (
                <>
                  <span aria-hidden="true">🌅</span>
                  <span className="font-bold text-white">
                    BLUE SUNSET<span className="hidden sm:inline"> · VISTA PHOTOS +{GAME_CONSTANTS.SKY.BLUE_HOUR_BONUS_RP} RP</span>
                  </span>
                </>
              )}
            </div>
          )}
          {insideTube && (
            <div
              data-testid="tube-hud"
              className="pointer-events-none max-w-[150px] sm:max-w-none phone-landscape:max-w-none px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border font-mono text-[10px] sm:text-[11px] leading-tight shadow-lg flex items-center gap-1.5 sm:gap-2 sm:whitespace-nowrap bg-slate-950/90 border-sky-400/60 text-sky-200"
            >
              <span aria-hidden="true">🕳️</span>
              <span className="font-bold text-white">
                <span className="hidden sm:inline">{tubeTubeName} · </span>ICE {tubeHud.ice}/{tubeHud.iceTotal} · RARE {tubeHud.rare ? '✓' : '—'}
              </span>
            </div>
          )}
          {trialHud.mode !== 'hidden' && (
            <div
              data-testid="trial-hud"
              className={`pointer-events-none phone-landscape:fixed phone-landscape:bottom-[106px] phone-landscape:left-1/2 phone-landscape:-translate-x-1/2 max-w-[150px] sm:max-w-none phone-landscape:max-w-none px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border font-mono text-[10px] sm:text-[11px] leading-tight shadow-lg flex items-center gap-1.5 sm:gap-2 sm:whitespace-nowrap ${
                trialHud.mode === 'running'
                  ? 'bg-slate-950/90 border-emerald-400/70 text-emerald-200'
                  : 'bg-slate-950/85 border-orange-400/60 text-orange-200'
              }`}
            >
              <Gauge className="w-3.5 h-3.5 shrink-0" />
              {trialHud.mode === 'running' ? (
                <span className="font-bold text-white">
                  {formatTrialTime(trialHud.elapsedS)} · GATE {Math.min(trialHud.passed + 1, trialHud.total)}/{trialHud.total}
                  {trialHud.passed >= trialHud.total ? ' · FINISH!' : ''} · PAR {formatTrialTime(trialHud.parS)}
                </span>
              ) : (
                <span className="font-bold text-white">
                  <span className="hidden sm:inline">{trialHud.trackName.toUpperCase()}: </span>DRIVE THROUGH THE GATE
                  {trialHud.bestS !== null ? ` · BEST ${formatTrialTime(trialHud.bestS)}` : ` · PAR ${formatTrialTime(trialHud.parS)}`}
                </span>
              )}
            </div>
          )}
          {stormHud.phase === 'clear' && stormForecastS !== null && (
            <div
              data-testid="storm-forecast-hud"
              title={`Forecast from ${weatherHud.repairedCount} repaired weather station${weatherHud.repairedCount === 1 ? '' : 's'}`}
              className={`px-3 py-1.5 rounded-xl border font-mono text-[11px] shadow-lg flex items-center gap-2 ${
                stormForecastS <= 30
                  ? 'bg-amber-950/90 border-amber-400/70 text-amber-200'
                  : 'bg-slate-950/85 border-sky-400/60 text-sky-200'
              }`}
            >
              <Wind className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="font-bold text-white whitespace-nowrap">FORECAST: STORM IN {stormForecastS}s</span>
            </div>
          )}
          {supplyDropHud && (
            <div
              data-testid="supply-drop-hud"
              className="px-3 py-1.5 rounded-xl bg-emerald-950/90 border border-emerald-400/70 text-emerald-200 font-mono text-[11px] shadow-[0_0_20px_rgba(16,185,129,0.35)] flex items-center gap-2"
            >
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span className="font-bold text-white">SUPPLY DROP</span>
              <span className="text-emerald-300 font-bold">
                {supplyDropHud.distTiles}m {supplyDropHud.directionLabel}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-slate-900/90 text-amber-300 font-bold">
                {supplyDropHud.timeLeftS}s
              </span>
            </div>
          )}
          {supplyBoostHudSec > 0 && (
            <div
              data-testid="supply-boost-hud"
              className="px-2.5 py-1 rounded-lg bg-cyan-950/90 border border-cyan-400/60 text-cyan-200 font-mono text-[10px] font-bold"
            >
              BOOSTER OVERCHARGE · {supplyBoostHudSec}s
            </div>
          )}
          {roverHud.unlocked && (
            <div
              data-testid="mobile-rover-hud"
              className={`sm:hidden px-2.5 py-0.5 rounded-lg border font-mono text-[10px] font-bold flex items-center gap-1.5 ${
                roverHud.isDriving
                  ? 'bg-amber-950/90 border-amber-400/80 text-amber-200'
                  : roverHud.isDepleted
                    ? 'bg-red-950/90 border-red-400/70 text-red-200'
                    : 'bg-slate-950/85 border-amber-500/50 text-amber-200'
              }`}
            >
              <Gauge className="w-3 h-3 text-amber-400" />
              <span>{roverHud.isDriving ? 'LRV' : roverHud.isRecharging ? 'CHG' : 'ROVER'}</span>
              <span className={roverHud.batteryPct > 20 ? 'text-amber-300' : 'text-red-400'}>
                {roverHud.batteryPct}%
              </span>
            </div>
          )}
        </div>
      )}

      {/* Memory Log Recovered Toast */}
      {logToast && (
        <div
          data-testid="log-toast"
          className="absolute top-[150px] sm:top-20 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-2xl bg-slate-950/95 border border-cyan-400 text-slate-100 shadow-[0_0_35px_rgba(6,182,212,0.5)] flex items-start gap-2.5 animate-in fade-in zoom-in-95 duration-200 w-[min(92vw,28rem)] pointer-events-none select-none"
        >
          <div className="p-2 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 shrink-0 mt-0.5">
            <Radio className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span data-testid="log-toast-title" className="text-xs font-bold text-white font-mono uppercase tracking-wider truncate">
                LOG {logToast.number}/8 recovered · {logToast.probeName}
              </span>
              <span data-testid="fiction-tag" className="px-1.5 py-0.5 rounded text-[8px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase shrink-0">
                FICTION
              </span>
            </div>
            <div data-testid="log-toast-reaction" className="text-[11px] text-cyan-200 font-mono italic mt-0.5 leading-snug">
              Nova: "{logToast.reaction}"
            </div>
            {logToast.text && (
              <p data-testid="log-toast-text" className="text-[10px] text-slate-200 mt-1 leading-snug line-clamp-3">
                "{logToast.text}"
              </p>
            )}
          </div>
        </div>
      )}

      {/* Part Pickup Toast */}
      {partToast && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-slate-950/95 border border-cyan-400 text-slate-100 shadow-[0_0_40px_rgba(6,182,212,0.6)] flex items-center gap-3.5 animate-in fade-in zoom-in-90 duration-200">
          <div className="p-2 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-300">
            <Sparkles className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <div className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest font-semibold">
              {partToast.headerLabel || 'SHIP PART SALVAGED · CODEX UPDATED (+1)'}
            </div>
            <div className="text-sm font-bold text-white">{partToast.partName}</div>
          </div>
        </div>
      )}

      {/* Science Sample Pickup Toast */}
      {sampleToast && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-slate-950/95 border border-emerald-400 text-slate-100 shadow-[0_0_40px_rgba(16,185,129,0.5)] flex items-center gap-3.5 animate-in fade-in zoom-in-90 duration-200">
          <div className="p-2 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-300">
            <Microscope className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest font-semibold">
              MARTIAN FIELD SPECIMEN ANALYZED (+1)
            </div>
            <div className="text-sm font-bold text-white">{sampleToast.name}</div>
          </div>
        </div>
      )}

      {/* Minor Field Find Pickup Toast */}
      {minorFindToast && !sampleToast && !partToast && !logToast && (
        <div
          data-testid="minor-find-toast"
          className="absolute top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-amber-400/80 text-slate-100 shadow-[0_0_30px_rgba(245,158,11,0.35)] flex items-center gap-3 max-w-md w-[90vw] sm:w-auto pointer-events-none select-none"
        >
          <div className="p-2 rounded-xl bg-amber-950/80 border border-amber-500/50 text-amber-300 shrink-0">
            <Gem className="w-4 h-4 text-amber-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono text-amber-300 uppercase tracking-wider font-bold">
                {minorFindToast.name}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-amber-500/20 text-amber-200 border border-amber-500/40">
                {minorFindToast.awardedRp
                  ? '+1 RP!'
                  : `${minorFindToast.progress}/${minorFindToast.perRp} RP`}
              </span>
              {minorFindToast.nightBonus && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-indigo-500/25 text-indigo-200 border border-indigo-400/40">
                  NIGHT ×2
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-300 font-mono mt-0.5 leading-snug">
              {minorFindToast.fact}
            </div>
          </div>
        </div>
      )}

      {/* Story Spot Discovered Toast */}
      {storySpotToast && !landmarkToast && (
        <div
          data-testid="story-spot-toast"
          className="absolute bottom-36 sm:bottom-24 left-1/2 -translate-x-1/2 z-45 px-4 py-2.5 rounded-2xl bg-slate-950/95 border border-amber-400/80 text-slate-100 shadow-[0_0_30px_rgba(245,158,11,0.4)] flex items-center gap-3 max-w-md w-[92vw] sm:w-auto pointer-events-none select-none"
        >
          <div className="p-2 rounded-xl bg-amber-950/80 border border-amber-500/50 text-amber-300 shrink-0">
            <Compass className="w-5 h-5 text-amber-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono text-amber-300 uppercase tracking-wider font-bold">
                {storySpotToast.category}
              </span>
              {storySpotToast.isNewKind && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-amber-500/20 text-amber-200 border border-amber-500/40">
                  CODEX +1 RP
                </span>
              )}
            </div>
            <div className="text-sm font-bold text-white leading-tight">{storySpotToast.name}</div>
            <div className="text-[11px] text-slate-300 font-mono mt-0.5 leading-snug">
              {storySpotToast.fact}
            </div>
          </div>
        </div>
      )}

      {/* Natural Landmark Discovered Toast */}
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

      {/* NOVA Floating Speech Bubble */}
      {novaBubble && !novaDialogue && (
        <div
          ref={novaBubbleElementRef}
          data-testid="nova-speech-bubble"
          className="absolute top-0 left-0 z-30 pointer-events-none -translate-x-1/2 -translate-y-full px-3 py-1.5 rounded-xl bg-slate-900/95 border border-cyan-400 text-cyan-200 text-[11px] sm:text-xs font-mono shadow-[0_0_20px_rgba(6,182,212,0.45)] flex items-center gap-1.5 max-w-[88vw] sm:max-w-lg whitespace-normal text-center leading-snug animate-in fade-in zoom-in-95 duration-150"
          style={{ willChange: 'transform' }}
        >
          <span className="font-bold text-cyan-300">🐱 NOVA:</span>
          <span data-testid="nova-bubble-text">{novaBubble.text}</span>
          <div className="absolute left-1/2 -bottom-1 -translate-x-1/2 w-2 h-2 bg-slate-900 border-r border-b border-cyan-400 rotate-45" />
        </div>
      )}

      {/* F3 Debug Overlay & Teleportation Panel */}
      {showDebug && isDebugMode && !isLaunching && !showEnding && (
        <div
          data-testid="debug-panel"
          className="absolute top-16 left-4 z-40 p-4 rounded-xl bg-black/90 backdrop-blur-md border border-cyan-500/40 text-[11px] font-mono text-cyan-300 space-y-2 pointer-events-auto shadow-2xl max-w-sm max-h-[75vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between border-b border-cyan-500/30 pb-1">
            <span className="font-bold text-white">WORLD DEBUG (F3)</span>
            <span className="text-[10px] text-slate-400">T: Teleport · F4: Atlas</span>
          </div>

          <div className="grid grid-cols-2 gap-1 text-[10px]">
            <div>
              FPS: <span className="text-emerald-400 font-bold">{debugInfo.fps}</span>
            </div>
            <div>
              Seed: <span className="text-slate-200">{debugInfo.seed}</span>
            </div>
            <div>
              Tile: <span className="text-slate-200">({debugInfo.tileX}, {debugInfo.tileY})</span>
            </div>
            <div>
              Biome: <span className="text-amber-300 uppercase">{debugInfo.biome}</span>
            </div>
            <div>
              Player: <span className="text-amber-400 font-bold uppercase">{debugInfo.playerFacing}</span>
            </div>
            <div>
              Nova: <span className="text-cyan-300 font-bold uppercase">{debugInfo.novaFacing}</span>
            </div>
            <div>
              Parts: <span className="text-cyan-300">{completedEquipmentIds.length}/8</span>
            </div>
            <div>
              Chunks: <span className="text-slate-200">{debugInfo.chunksLoaded}</span>
            </div>
            <div>
              Explored: <span className="text-emerald-400 font-bold">{debugInfo.exploredTiles}</span> t
            </div>
            <div>
              Radar: <span className="text-cyan-300">{debugInfo.viewRadius}t</span> (rev {debugInfo.revealRadius}t)
            </div>
            <div className="col-span-2 text-[9px] text-slate-400 truncate">
              Spr: <span className="text-slate-200">{debugInfo.playerSprite}</span>
            </div>
            <div className="col-span-2 text-[9px] text-slate-400 truncate">
              Keys: <span className="text-emerald-400 font-bold">{debugInfo.heldKeysList}</span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 pt-1">
            <button
              data-testid="tp-ship-btn"
              onClick={onTeleportToShip}
              className="py-1 px-1 rounded bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-400/50 text-indigo-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              🚀 TP Ship
            </button>
            <button
              data-testid="tp-wreck-btn"
              onClick={onTeleportToNearestUncompleted}
              className="py-1 px-1 rounded bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-400/50 text-cyan-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              ⚡ TP Wreck
            </button>
            <button
              data-testid="tp-sample-btn"
              onClick={onTeleportToNearestSample}
              className="py-1 px-1 rounded bg-purple-600/30 hover:bg-purple-600/50 border border-purple-400/50 text-purple-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              💎 TP Sample
            </button>
            <button
              onClick={onOpenTileDebug}
              className="py-1 px-1 rounded bg-amber-600/30 hover:bg-amber-600/50 border border-amber-400/50 text-amber-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              🔍 Atlas
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-800">
            <button
              onClick={onManualSave}
              className="py-1 px-1.5 rounded bg-emerald-700/30 hover:bg-emerald-700/50 border border-emerald-500/50 text-emerald-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              💾 Save Now
            </button>
            <button
              onClick={onManualLoad}
              className="py-1 px-1.5 rounded bg-blue-700/30 hover:bg-blue-700/50 border border-blue-500/50 text-blue-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              📂 Load Save
            </button>
            <button
              onClick={onManualReset}
              className="py-1 px-1.5 rounded bg-rose-700/30 hover:bg-rose-700/50 border border-rose-500/50 text-rose-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              🔄 Reset Save
            </button>
            <button
              data-testid="grant-one-part-btn"
              onClick={onGrantOnePart}
              className="py-1 px-1.5 rounded bg-cyan-600/40 hover:bg-cyan-600/60 border border-cyan-400 text-cyan-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors"
            >
              ⚡ Grant 1 Part
            </button>
            <button
              data-testid="grant-parts-btn"
              onClick={onGrantAllParts}
              className="col-span-2 py-1 px-1.5 rounded bg-amber-500/40 hover:bg-amber-500/60 border border-amber-400 text-amber-200 font-mono text-[9px] font-bold text-center cursor-pointer transition-colors shadow-[0_0_10px_rgba(245,158,11,0.3)]"
            >
              ⚡ Grant 8 Parts
            </button>
          </div>

          <div className="space-y-1 pt-1 border-t border-slate-800">
            <div className="text-[10px] uppercase text-slate-400 font-bold">Equipment List (8 items):</div>
            {equipmentList.map((eq) => {
              const isDone = completedEquipmentIds.includes(eq.def.id);
              const dist = Math.round(Math.hypot(playerPos.x - eq.worldX, playerPos.y - eq.worldY) / 16);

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
                    onClick={() => onTeleportToEquipment(eq.tileX, eq.tileY)}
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

      {/* Autosave Notification Toast */}
      {saveToast && !logToast && !partToast && !sampleToast && !minorFindToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-xl bg-slate-950/95 border border-emerald-500/60 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.4)] flex items-center gap-2 text-xs font-mono animate-in fade-in duration-200 pointer-events-none">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{saveToast}</span>
        </div>
      )}

      {/* Desktop Ability Deck (Bottom Left) */}
      {!isLaunching && !showEnding && (
        <div className="hidden sm:flex absolute bottom-4 left-4 z-20 flex-col items-start gap-2 pointer-events-none">
          <div data-testid="jetpack-panel" className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 shadow-xl pointer-events-auto">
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

          <button
            data-testid="sonar-panel"
            onClick={onTriggerSonarScan}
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

          {droneHud.visible && (
            <button
              data-testid="desktop-drone-btn"
              onClick={onTriggerDroneToggle}
              className={`flex items-center gap-2.5 p-2 rounded-xl backdrop-blur-md border shadow-xl pointer-events-auto transition-all cursor-pointer ${
                droneHud.phase === 'flying'
                  ? 'bg-sky-950/90 border-sky-400 text-sky-100 shadow-[0_0_15px_rgba(56,189,248,0.35)]'
                  : droneHud.battery >= 20 && droneHud.phase === 'docked'
                    ? 'bg-slate-950/90 border-cyan-500/50 hover:bg-slate-900 text-cyan-200'
                    : 'bg-slate-950/80 border-slate-800 text-slate-500'
              }`}
              title="Launch or Recall Scout Drone [X]"
            >
              <Compass className={`w-4 h-4 ${droneHud.phase === 'flying' ? 'text-amber-300 animate-spin-slow' : 'text-cyan-400'}`} />
              <div className="text-left font-mono text-[10px]">
                <div className="font-bold uppercase tracking-wider">
                  {droneHud.phase === 'flying'
                    ? `DRONE FLYING (${droneHud.timeLeftS}s)`
                    : droneHud.phase === 'returning'
                      ? 'DRONE RETURNING'
                      : droneHud.battery >= 20
                        ? `SCOUT DRONE (${droneHud.battery}%)`
                        : `CHARGING (${droneHud.battery}%)`}
                </div>
                <div className="text-[9px] text-slate-400">
                  {droneHud.phase === 'flying' ? 'Steer with WASD · Reveals finds' : 'Reveals fog, finds & samples'}
                </div>
              </div>
              <span className="ml-auto px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] font-mono text-slate-300 font-semibold">
                X
              </span>
            </button>
          )}

          {roverHud.unlocked && (
            <button
              data-testid="rover-hud"
              onClick={onTriggerRoverToggle}
              className={`flex items-center gap-2.5 p-2 rounded-xl backdrop-blur-md border shadow-xl pointer-events-auto transition-all cursor-pointer ${
                roverHud.isDriving
                  ? 'bg-amber-950/90 border-amber-400 text-amber-100 shadow-[0_0_15px_rgba(245,158,11,0.35)]'
                  : roverHud.isDepleted
                    ? 'bg-slate-950/85 border-red-500/60 text-red-200'
                    : 'bg-slate-950/90 border-amber-500/50 hover:bg-slate-900 text-amber-200'
              }`}
              title="Board or Exit Mars LRV Rover [R]"
            >
              <Gauge className={`w-4 h-4 ${roverHud.isDriving ? 'text-amber-300' : roverHud.isDepleted ? 'text-red-400' : 'text-amber-400'}`} />
              <div className="text-left font-mono text-[10px] w-40">
                <div className="flex items-center justify-between font-bold uppercase tracking-wider">
                  <span>
                    {roverHud.isDriving
                      ? `LRV ${roverHud.speedKmh} KM/H`
                      : roverHud.isDepleted
                        ? 'ROVER EMPTY'
                        : roverHud.isRecharging
                          ? 'SOLAR CHARGING'
                          : 'MARS ROVER'}
                  </span>
                  <span className={roverHud.batteryPct > 20 ? 'text-amber-300' : 'text-red-400'}>
                    {roverHud.batteryPct}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1">
                  <div
                    className={`h-full transition-all duration-100 ${
                      roverHud.batteryPct > 20 ? 'bg-gradient-to-r from-amber-500 to-yellow-300' : 'bg-red-500'
                    }`}
                    style={{ width: `${roverHud.batteryPct}%` }}
                  />
                </div>
                <div className="text-[9px] text-slate-400 mt-0.5 truncate">
                  {roverHud.blockedBySnow
                    ? 'Ice locked: mesh tires skip snow'
                    : roverHud.isDriving
                      ? 'Park in daylight to solar-charge'
                      : 'No snow crossing · [R] near rover'}
                </div>
              </div>
              <span className="ml-auto px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9px] font-mono text-slate-300 font-semibold">
                R
              </span>
            </button>
          )}

          {/* Desktop NOVA Companion Bond & Partner Ability Card */}
          <div
            data-testid="nova-bond-hud"
            className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/90 backdrop-blur-md border border-rose-500/40 shadow-xl"
            title="NOVA Bond grows from petting [P], exploring close together, and quests (Unlocks at 25, 50, 80)"
          >
            <Heart className="w-4 h-4 text-rose-400 fill-rose-400/75 shrink-0" />
            <div className="text-left font-mono text-[10px] w-40">
              <div className="flex items-center justify-between font-bold text-rose-200 uppercase tracking-wider">
                <span>NOVA BOND</span>
                <span>{novaHud.bond}/100</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-pink-300 transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, novaHud.bond))}%` }}
                />
              </div>
              <div className="text-[9px] text-slate-400 mt-0.5 truncate">
                {novaHud.fetchUnlocked
                  ? novaHud.behaviour === 'fetching_out' || novaHud.behaviour === 'fetching_back'
                    ? 'NOVA fetching specimen...'
                    : novaHud.fetchCooldownS > 0
                      ? `Fetch cooldown ${novaHud.fetchCooldownS}s`
                      : novaHud.fetchAvailable
                        ? `[F] Fetch: ${novaHud.fetchTargetLabel}`
                        : 'Fetch ready (>8 tiles)'
                  : novaHud.tier >= 2
                    ? 'Alerts ON · Fetch at 80'
                    : novaHud.tier >= 1
                      ? 'Dig ON · Alerts at 50'
                      : 'Next unlock: Dig at 25'}
              </div>
            </div>
            {novaHud.fetchAvailable && (
              <button
                data-testid="fetch-action-prompt"
                onClick={onTriggerNovaFetch}
                className="ml-auto px-2 py-1 rounded bg-rose-500 hover:bg-rose-400 text-slate-950 text-[9px] font-mono font-bold cursor-pointer pointer-events-auto shrink-0"
                title={`Send NOVA to fetch ${novaHud.fetchTargetLabel} [F]`}
              >
                [F] FETCH
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950/80 backdrop-blur-sm border border-slate-800/80 text-[10px] font-mono text-slate-400">
            <span className="text-cyan-400 font-bold">WASD:</span> Move
            <span className="text-slate-600 mx-1">·</span>
            <span className="text-cyan-400 font-bold">[E]:</span> Interact
            {/* Underground: no petting (NOVA is up top) and no map, outposts or cairns */}
            {!insideTube && (
              <>
            <span className="text-slate-600 mx-1">·</span>
            <button
              onClick={onTriggerPetNova}
              className="text-pink-400 hover:text-pink-300 font-bold cursor-pointer underline pointer-events-auto"
              title="Pet NOVA Companion"
            >
              [P] Pet NOVA
            </button>
              </>
            )}
            <span className="text-slate-600 mx-1">·</span>
            <button
              onClick={() => {
                sound.playClick();
                sound.playNovaChirp();
                onOpenNovaChat();
              }}
              className="text-cyan-300 hover:text-cyan-100 font-bold cursor-pointer underline pointer-events-auto"
              title="Chat with NOVA AI Companion"
            >
              [N] Chat NOVA
            </button>
            {!insideTube && (
              <>
            <span className="text-slate-600 mx-1">·</span>
            <span className="text-cyan-400 font-bold">[M]:</span> Map
            <span className="text-slate-600 mx-1">·</span>
            <button
              data-testid="outpost-hint-btn"
              onClick={onTriggerOutpostAction}
              className={`font-bold cursor-pointer pointer-events-auto ${
                outpostHud.mode === 'hidden' ? 'text-slate-500' : outpostHud.armed ? 'text-amber-300 underline' : 'text-emerald-300 underline'
              }`}
              title="Set up or pack up a field outpost"
            >
              {outpostHud.mode === 'pack_up'
                ? `[B] Pack up outpost (+${outpostHud.rp} RP)`
                : outpostHud.mode === 'deploy'
                  ? `[B] Outpost (${outpostHud.rp} RP)`
                  : '[B] Outpost'}
            </button>
            <span className="text-slate-600 mx-1">·</span>
            <button
              data-testid="cairn-hint-btn"
              onClick={onTriggerCairnAction}
              className={`font-bold cursor-pointer pointer-events-auto ${
                cairnHud.mode === 'hidden' ? 'text-slate-500' : 'text-stone-300 underline'
              }`}
              title="Stack a waypoint cairn here, or knock down the one beside you"
            >
              {cairnHud.mode === 'remove'
                ? `[C] Knock down cairn (${cairnHud.count}/${GAME_CONSTANTS.CAIRN.MAX})`
                : `[C] Cairn (${cairnHud.count}/${GAME_CONSTANTS.CAIRN.MAX})`}
            </button>
              </>
            )}
            {isDebugMode && (
              <>
                <span className="text-slate-600 mx-1">·</span>
                <span className="text-cyan-400 font-bold">F3:</span> Debug
              </>
            )}
          </div>
        </div>
      )}

      {/* NOVA AI Companion Quick Trigger */}
      {!isLaunching && !showEnding && (
        <div
          data-testid="nova-chat-trigger"
          className="absolute sm:bottom-48 sm:right-4 bottom-56 right-4 phone-landscape:bottom-4 phone-landscape:right-auto phone-landscape:left-1/2 phone-landscape:-translate-x-1/2 z-20 pointer-events-auto select-none"
        >
          <button
            onClick={() => {
              sound.playClick();
              sound.playNovaChirp();
              onToggleNovaChat();
            }}
            className="group px-3.5 py-2 rounded-2xl bg-slate-950/90 hover:bg-slate-900 border border-cyan-500/50 hover:border-cyan-400 text-cyan-300 hover:text-cyan-100 shadow-[0_0_20px_rgba(6,182,212,0.3)] hover:shadow-[0_0_30px_rgba(6,182,212,0.5)] transition-all cursor-pointer flex items-center gap-2 backdrop-blur-md active:scale-95"
            title="Press [N] or tap to chat with NOVA AI Companion"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500" />
            </span>
            <span className="text-xs font-mono font-bold tracking-wide">
              {/* Short label on portrait phones so it never meets the left-hand button stack */}
              <span className="hidden sm:inline">🤖 [N] Tap to Chat with NOVA</span>
              <span className="sm:hidden">🤖 NOVA</span>
            </span>
          </button>
        </div>
      )}

      {/* Desktop Rover Board / Exit Prompt */}
      {!isShipTerminalOpen &&
        !isLaunching &&
        !showEnding &&
        droneHud.phase !== 'flying' &&
        roverHud.unlocked &&
        (roverHud.isDriving || roverHud.isNearRover) && (
          <div
            data-testid="rover-action-prompt"
            onClick={onTriggerRoverToggle}
            className={`hidden sm:flex absolute ${
              hasInteract
                ? 'bottom-28'
                : 'bottom-14'
            } left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl bg-slate-950/90 backdrop-blur-md border ${
              roverHud.isDepleted && !roverHud.isDriving ? 'border-red-400/70' : 'border-amber-400'
            } text-xs font-mono items-center gap-3 cursor-pointer pointer-events-auto shadow-[0_0_24px_rgba(245,158,11,0.35)]`}
          >
            <span className="p-1 px-2 rounded-lg bg-amber-400 text-slate-950 font-bold font-mono">[R]</span>
            <span className="text-white font-bold">
              {roverHud.isDriving
                ? `EXIT MARS ROVER (LRV · ${roverHud.batteryPct}%)`
                : roverHud.isDepleted
                  ? 'ROVER BATTERY EMPTY · SOLAR RECHARGE IN DAYLIGHT'
                  : `BOARD MARS ROVER (LRV · ${roverHud.batteryPct}%)`}
            </span>
          </div>
        )}

      {/* Desktop Proximity Interaction Prompt Banner */}
      {!isShipTerminalOpen &&
        !isLaunching &&
        !showEnding &&
        droneHud.phase !== 'flying' &&
        hasInteract && (
          <div
            data-testid="interact-prompt"
            onClick={onTouchInteract}
            className="hidden sm:flex absolute bottom-14 left-1/2 -translate-x-1/2 z-30 px-5 py-2.5 rounded-2xl bg-slate-950/90 backdrop-blur-md border border-cyan-400 text-xs font-mono items-center gap-3 animate-pulse cursor-pointer pointer-events-auto shadow-[0_0_30px_rgba(6,182,212,0.4)]"
          >
            <span className="p-1 px-2 rounded-lg bg-cyan-400 text-slate-950 font-bold font-mono">[E]</span>
            <span className="text-white font-bold">
              {tubePrompt
                ? tubePrompt
                : nearbyEquipment
                ? `SALVAGE ${nearbyEquipment.def.name.toUpperCase()}`
                : isShipRepaired
                  ? 'COMMENCE ORBITAL RETURN LAUNCH'
                  : isNearShip
                    ? collectedPartIds.length >= 8
                      ? 'COMMENCE SPACECRAFT REPAIR'
                      : 'INSPECT CRASHED SPACECRAFT'
                    : isNearSupplyDrop
                      ? 'OPEN ORBITAL SUPPLY DROP (+2 RP)'
                      : isNearMysterySite
                        ? 'INSPECT PRECURSOR BEACON (+6 RP)'
                        : nearbySample
                          ? `COLLECT ${nearbySample.def.name.toUpperCase()}`
                          : canProbeCanyon
                            ? 'DEPLOY DEPTH SOUNDER PROBE (+3 RP)'
                            : nearbyMinorFind
                              ? `COLLECT ${MINOR_FIND_DEFS[nearbyMinorFind.category].name.toUpperCase()}`
                              : nearbyO2Cache
                                ? oxygenHud.visible
                                  ? 'DIG UP BURIED O₂ CANISTER'
                                  : 'DIG UP BURIED CANISTER'
                                : vistaHud.vista
                                  ? `PHOTOGRAPH ${vistaHud.vista.name.toUpperCase()} (+${GAME_CONSTANTS.VISTA.PHOTO_RP} RP)`
                                  : weatherHud.station
                                  ? weatherHud.repairing
                                    ? `LOCK NEEDLE IN THE GREEN (${weatherHud.hits}/${GAME_CONSTANTS.WEATHER_STATION.HITS_REQUIRED})`
                                    : `REPAIR WEATHER STATION (+${GAME_CONSTANTS.WEATHER_STATION.REPAIR_RP} RP)`
                                  : tubeEntrancePrompt}
            </span>
          </div>
        )}

      {/* Touch Interaction & Analog Joystick Controls (Mobile) */}
      {!isShipTerminalOpen && !isLaunching && !showEnding && (
        <div className="sm:hidden absolute bottom-4 left-4 right-4 z-20 flex items-end justify-between pointer-events-none">
          <VirtualJoystick onStickMove={onTouchStick} />

          <div className="flex flex-col items-end gap-2 pointer-events-auto">
            <div className="flex items-center gap-1.5">
              {droneHud.visible && (
                <button
                  data-testid="touch-drone-btn"
                  onClick={onTriggerDroneToggle}
                  className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center border font-mono text-[9px] font-bold shadow-lg transition-transform active:scale-95 ${
                    droneHud.phase === 'flying'
                      ? 'bg-sky-500/90 border-sky-300 text-slate-950 shadow-[0_0_15px_rgba(56,189,248,0.5)]'
                      : droneHud.battery >= 20 && droneHud.phase === 'docked'
                        ? 'bg-emerald-700/90 active:bg-emerald-600 border-emerald-400 text-emerald-50 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                        : 'bg-slate-900/80 border-slate-800 text-slate-500'
                  }`}
                >
                  <Compass className="w-4 h-4" />
                  <span>
                    {droneHud.phase === 'flying'
                      ? 'RECALL'
                      : droneHud.battery >= 20
                        ? 'DRONE'
                        : `${droneHud.battery}%`}
                  </span>
                </button>
              )}

              <button
                data-testid="touch-boost-btn"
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
                data-testid="touch-sonar-btn"
                onClick={onTriggerSonarScan}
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
          </div>
        </div>
      )}

      {/* Mobile Rover Touch Board/Exit Button */}

      {!isShipTerminalOpen &&
        !isLaunching &&
        !showEnding &&
        droneHud.phase !== 'flying' &&
        roverHud.unlocked &&
        (roverHud.isDriving || roverHud.isNearRover) && (
          <button
            data-testid="touch-rover-btn"
            onClick={onTriggerRoverToggle}
            className={`sm:hidden phone-landscape:hidden fixed ${
              hasInteract
                ? 'bottom-[212px]'
                : 'bottom-[164px]'
            } left-4 z-30 px-3.5 py-2.5 rounded-2xl font-bold font-mono text-xs shadow-lg flex items-center gap-2 cursor-pointer pointer-events-auto border ${
              roverHud.isDriving
                ? 'bg-amber-400 active:bg-amber-300 border-amber-200 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.55)]'
                : roverHud.isDepleted
                  ? 'bg-slate-900/95 border-red-400/70 text-red-200'
                  : 'bg-amber-500 active:bg-amber-400 border-amber-300 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.5)] animate-pulse'
            }`}
          >
            <Gauge className="w-4 h-4" />
            <span>
              {roverHud.isDriving
                ? `[R] EXIT LRV (${roverHud.batteryPct}%)`
                : roverHud.isDepleted
                  ? `EMPTY (${roverHud.batteryPct}%)`
                  : `[R] DRIVE LRV (${roverHud.batteryPct}%)`}
            </span>
          </button>
        )}

      {/* Mobile Touch NOVA Fetch Button (Tier 80, only when eligible far sample/find visible) */}
      {!isShipTerminalOpen &&
        !isLaunching &&
        !showEnding &&
        droneHud.phase !== 'flying' &&
        novaHud.fetchAvailable && (
          <button
            data-testid="touch-fetch-btn"
            onClick={onTriggerNovaFetch}
            className={`sm:hidden fixed ${
              hasInteract
                ? roverHud.unlocked && (roverHud.isDriving || roverHud.isNearRover)
                  ? 'bottom-[260px]'
                  : 'bottom-[212px]'
                : roverHud.unlocked && (roverHud.isDriving || roverHud.isNearRover)
                  ? 'bottom-[212px]'
                  : 'bottom-[164px]'
            } left-4 phone-landscape:left-1/2 phone-landscape:-translate-x-1/2 phone-landscape:bottom-[58px] z-30 px-3.5 py-2 rounded-2xl bg-rose-500 active:bg-rose-400 border border-rose-200 text-slate-950 font-bold font-mono text-xs shadow-[0_0_20px_rgba(244,63,94,0.55)] flex items-center gap-1.5 cursor-pointer pointer-events-auto`}
          >
            <Heart className="w-3.5 h-3.5 fill-slate-950" />
            <span>[F] SEND NOVA</span>
          </button>
        )}

      {/* Mobile Proximity Action Button (floating above D-pad, never colliding with minimap) */}
      {!isShipTerminalOpen &&
        !isLaunching &&
        !showEnding &&
        droneHud.phase !== 'flying' &&
        hasInteract && (
          <button
            data-testid="touch-interact-btn"
            onClick={onTouchInteract}
            className={`sm:hidden fixed bottom-[164px] left-4 z-30 px-4 py-2.5 rounded-2xl font-bold font-mono text-xs shadow-lg animate-pulse flex items-center gap-2 cursor-pointer pointer-events-auto ${
              nearbyEquipment
                ? 'bg-cyan-400 active:bg-cyan-300 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.6)]'
                : isShipRepaired
                  ? 'bg-sky-400 active:bg-sky-300 text-slate-950 shadow-[0_0_20px_rgba(56,189,248,0.6)]'
                  : isNearShip
                    ? collectedPartIds.length >= 8
                      ? 'bg-emerald-400 active:bg-emerald-300 text-slate-950 shadow-[0_0_20px_rgba(34,197,94,0.6)]'
                      : 'bg-amber-400 active:bg-amber-300 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.6)]'
                    : isNearSupplyDrop
                      ? 'bg-emerald-400 active:bg-emerald-300 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.6)]'
                      : isNearMysterySite
                        ? 'bg-fuchsia-400 active:bg-fuchsia-300 text-slate-950 shadow-[0_0_20px_rgba(217,70,239,0.6)]'
                        : nearbySample
                          ? 'bg-emerald-400 active:bg-emerald-300 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.6)]'
                          : canProbeCanyon
                            ? 'bg-indigo-400 active:bg-indigo-300 text-slate-950 shadow-[0_0_20px_rgba(129,140,248,0.6)]'
                            : 'bg-amber-400 active:bg-amber-300 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.6)]'
            }`}
          >
            <span>
              {tubeTouchPrompt
                ? tubeTouchPrompt
                : nearbyEquipment
                ? '[E] SALVAGE'
                : isShipRepaired
                  ? '[E] LAUNCH'
                  : isNearShip
                    ? collectedPartIds.length >= 8
                      ? '[E] REPAIR SHIP'
                      : '[E] INSPECT SHIP'
                    : isNearSupplyDrop
                      ? '[E] SUPPLY DROP'
                      : isNearMysterySite
                        ? '[E] BEACON'
                        : nearbySample
                          ? '[E] SAMPLE'
                          : canProbeCanyon
                            ? '[E] PROBE'
                            : nearbyMinorFind
                              ? '[E] PICK UP'
                              : nearbyO2Cache
                                ? oxygenHud.visible
                                  ? '[E] DIG UP O₂'
                                  : '[E] DIG UP'
                                : vistaHud.vista
                                  ? '[E] TAKE PHOTO'
                                  : weatherHud.station
                                  ? weatherHud.repairing
                                    ? `TAP: LOCK (${weatherHud.hits}/${GAME_CONSTANTS.WEATHER_STATION.HITS_REQUIRED})`
                                    : '[E] REPAIR MAST'
                                  : tubeEntranceTouchPrompt}
            </span>
          </button>
        )}

      {/* Mobile outpost + cairn: top of the left-hand context stack (stacked in portrait, side by side in landscape), each only when its key would do something */}
      {!isShipTerminalOpen &&
        !isLaunching &&
        !showEnding &&
        droneHud.phase !== 'flying' &&
        (outpostHud.mode !== 'hidden' || cairnHud.mode !== 'hidden' || showRoverInRow) && (
          <div
            data-testid="touch-tools-row"
            style={
              {
                // Portrait: above the other context buttons. Landscape: the bottom-centre slot, above the fetch button if shown
                '--outpost-bottom': `${164 + 48 * (outpostStackBelow + (novaHud.fetchAvailable ? 1 : 0))}px`,
                '--outpost-bottom-landscape': `${58 + (novaHud.fetchAvailable ? 48 : 0)}px`,
              } as React.CSSProperties
            }
            className="sm:hidden fixed bottom-[var(--outpost-bottom)] phone-landscape:bottom-[var(--outpost-bottom-landscape)] left-4 phone-landscape:left-1/2 phone-landscape:-translate-x-1/2 z-30 flex flex-col-reverse items-start gap-2 phone-landscape:flex-row phone-landscape:items-center pointer-events-none"
          >
            {outpostHud.mode !== 'hidden' && (
              <button
                data-testid="touch-outpost-btn"
                onClick={onTriggerOutpostAction}
                className={`px-3.5 py-2 rounded-2xl border font-bold font-mono text-xs shadow-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer pointer-events-auto ${
                  outpostHud.armed
                    ? 'bg-amber-400 active:bg-amber-300 border-amber-200 text-slate-950 animate-pulse'
                    : 'bg-slate-900/95 active:bg-slate-800 border-emerald-400/80 text-emerald-200'
                }`}
              >
                <span>
                  {outpostHud.armed
                    ? 'TAP TO CONFIRM'
                    : outpostHud.mode === 'pack_up'
                      ? `PACK UP (+${outpostHud.rp} RP)`
                      : `OUTPOST (${outpostHud.rp} RP)`}
                </span>
              </button>
            )}
            {cairnHud.mode !== 'hidden' && (
              <button
                data-testid="touch-cairn-btn"
                onClick={onTriggerCairnAction}
                className="px-3.5 py-2 rounded-2xl border font-bold font-mono text-xs shadow-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer pointer-events-auto bg-slate-900/95 active:bg-slate-800 border-stone-400/80 text-stone-200"
              >
                <span>
                  {cairnHud.mode === 'remove'
                    ? 'KNOCK DOWN'
                    : `CAIRN (${cairnHud.count}/${GAME_CONSTANTS.CAIRN.MAX})`}
                </span>
              </button>
            )}
            {showRoverInRow && (
              <button
                data-testid="touch-rover-btn-landscape"
                onClick={onTriggerRoverToggle}
                className={`hidden phone-landscape:flex px-3.5 py-2 rounded-2xl border font-bold font-mono text-xs shadow-lg items-center gap-1.5 whitespace-nowrap cursor-pointer pointer-events-auto ${
                  roverHud.isDriving
                    ? 'bg-amber-400 active:bg-amber-300 border-amber-200 text-slate-950'
                    : roverHud.isDepleted
                      ? 'bg-slate-900/95 border-red-400/70 text-red-200'
                      : 'bg-amber-500 active:bg-amber-400 border-amber-300 text-slate-950'
                }`}
              >
                <Gauge className="w-3.5 h-3.5" />
                <span>{roverHud.isDriving ? `EXIT LRV ${roverHud.batteryPct}%` : `LRV ${roverHud.batteryPct}%`}</span>
              </button>
            )}
          </div>
        )}

      {/* Camera flash after a vista photo (keyed so each photo replays it) */}
      {photoFlashKey > 0 && (
        <div key={photoFlashKey} data-testid="photo-flash" className="photo-flash pointer-events-none fixed inset-0 z-40 bg-white" />
      )}

      {/* Soft-fail Suit Oxygen Depletion Fade Overlay */}
      {oxygenHud.isRespawning && (
        <div
          data-testid="oxygen-respawn-overlay"
          className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center px-6 text-center pointer-events-auto"
          style={{ opacity: oxygenHud.respawnAlpha }}
        >
          <div className="text-rose-400 font-mono font-bold text-xs sm:text-sm uppercase tracking-widest mb-2">
            SUIT O₂ DEPLETED
          </div>
          <div className="text-slate-100 font-mono text-sm sm:text-base">
            NOVA drags you back to the ship...
          </div>
        </div>
      )}
    </>
  );
};
