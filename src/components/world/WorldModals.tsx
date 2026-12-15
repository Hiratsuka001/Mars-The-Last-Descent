import React from 'react';
import { Radio, Sparkles, Target, Wrench, X } from 'lucide-react';
import { GAME_CONSTANTS } from '../../data/gameFacts';
import type { BountyDef } from './bounties';
import { MYSTERY_SITE_DEFINITION, MYSTERY_SITE_RP_REWARD } from '../../data/mysterySignal';
import { drawMysteryBeaconScene } from '../../render/storySpotRender';
import {
  getNextUpgradeCost,
  getUpgradeLevel,
  isUpgradePrerequisiteMet,
  UPGRADE_SPECS,
  UPGRADE_SPECS_BY_KEY,
  type UpgradeCategory,
  type UpgradeKey,
} from '../../data/upgrades';
import type { MarsGameContext } from '../../data/novaContext';
import { sound } from '../../systems/audio';
import { getSavedProgress, type PlayerUpgrades } from '../../systems/saveManager';
import { CreditsModal } from '../CreditsModal';
import { EndingScreen } from '../EndingScreen';
import { FieldQuizModal } from '../FieldQuizModal';
import { LaunchCinematic } from '../LaunchCinematic';
import { ApolloLrvGame } from '../MiniGames/ApolloLrvGame';
import { DeepSpaceDishGame } from '../MiniGames/DeepSpaceDishGame';
import { InSightSeismicGame } from '../MiniGames/InSightSeismicGame';
import { OpportunityBlueberryGame } from '../MiniGames/OpportunityBlueberryGame';
import { PhoenixIceDigGame } from '../MiniGames/PhoenixIceDigGame';
import { SojournerRoverGame } from '../MiniGames/SojournerRoverGame';
import { SpiritWheelGame } from '../MiniGames/SpiritWheelGame';
import { SurveyorSalvageGame } from '../MiniGames/SurveyorSalvageGame';
import { MinimapHUD } from '../MinimapHUD';
import { MissionArchiveModal } from '../MissionArchiveModal';
import { NovaChatModal } from '../NovaChatModal';
import { NovaDialogue } from '../NovaDialogue';
import { SpacecraftRepairScene } from '../SpacecraftRepairScene';
import { TileDebugModal } from '../TileDebugModal';
import type { WorldActiveMiniGame, WorldDebugInfo, WorldNovaDialogue } from './worldTypes';

const TERMINAL_SECTIONS: Array<{ title: string; categories: UpgradeCategory[]; colsClass: string }> = [
  { title: 'Core Subsystems', categories: ['core'], colsClass: 'grid-cols-1 sm:grid-cols-3' },
  { title: 'Suit & Night Optics', categories: ['suit'], colsClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' },
  { title: 'Scout Drone & Codex Lab', categories: ['drone', 'science'], colsClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' },
];

export interface WorldModalsProps {
  novaDialogue: WorldNovaDialogue | null;
  onDismissDialogue: () => void;
  activeMiniGame: WorldActiveMiniGame | null;
  bonusRpWreckIds: string[];
  onMiniGameSuccess: () => void;
  onMiniGameClose: () => void;
  onAwardBonusRp: (equipId: string) => boolean;
  showTileDebug: boolean;
  onCloseTileDebug: () => void;
  isLaunching: boolean;
  showEnding: boolean;
  minimapCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  overlayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  isMapOpen: boolean;
  debugInfo: WorldDebugInfo;
  onToggleMap: () => void;
  onCloseMap: () => void;
  isNovaChatOpen: boolean;
  onCloseNovaChat: () => void;
  buildMarsContext: () => MarsGameContext;
  showCodex: boolean;
  onCloseCodex: () => void;
  completedEquipmentIds: string[];
  collectedSampleIds: string[];
  collectedMinorFindsCount?: number;
  collectedMinorFindCategories?: string[];
  analysedSampleIds?: string[];
  analysedMinorFindCategories?: string[];
  discoveredStorySpotKinds?: string[];
  mysterySiteDiscovered?: boolean;
  showMysterySiteModal?: boolean;
  onCloseMysterySiteModal?: () => void;
  discoveredLandmarkIds: string[];
  recoveredLogIds: string[];
  researchPoints: number;
  novaBond?: number;
  onAnalyseSample?: (sampleId: string) => void;
  onAnalyseMinorCategory?: (category: import('../../data/minorFinds').MinorFindCategory) => void;
  isShipTerminalOpen: boolean;
  onCloseShipTerminal: () => void;
  collectedPartIds: string[];
  isShipRepaired: boolean;
  upgrades: PlayerUpgrades;
  onBuyUpgrade: (key: UpgradeKey) => void;
  bountyBoard: { sol: number; offers: BountyDef[]; active: { def: BountyDef; progress: number }[] };
  onAcceptBounty: (id: string) => void;
  onDropBounty: (id: string) => void;
  onTerminalStartLaunch: () => void;
  onTerminalStartRepair: () => void;
  isRepairing: boolean;
  onRepairComplete: () => void;
  onCloseRepair: () => void;
  onLaunchCinematicComplete: () => void;
  playTimeSeconds: number;
  exploredTilesCount: number;
  seed: number | string;
  onPlayAgain: (newSeed: boolean) => void;
  onReturnToMenu: () => void;
  showCredits: boolean;
  onOpenCredits: () => void;
  onCloseCredits: () => void;
}

export const WorldModals: React.FC<WorldModalsProps> = ({
  novaDialogue,
  onDismissDialogue,
  activeMiniGame,
  bonusRpWreckIds,
  onMiniGameSuccess,
  onMiniGameClose,
  onAwardBonusRp,
  showTileDebug,
  onCloseTileDebug,
  isLaunching,
  showEnding,
  minimapCanvasRef,
  overlayCanvasRef,
  isMapOpen,
  debugInfo,
  onToggleMap,
  onCloseMap,
  isNovaChatOpen,
  onCloseNovaChat,
  buildMarsContext,
  showCodex,
  onCloseCodex,
  completedEquipmentIds,
  collectedSampleIds,
  collectedMinorFindsCount = 0,
  collectedMinorFindCategories = [],
  analysedSampleIds = [],
  analysedMinorFindCategories = [],
  discoveredStorySpotKinds = [],
  mysterySiteDiscovered = false,
  showMysterySiteModal = false,
  onCloseMysterySiteModal,
  discoveredLandmarkIds,
  recoveredLogIds,
  researchPoints,
  novaBond,
  onAnalyseSample,
  onAnalyseMinorCategory,
  isShipTerminalOpen,
  onCloseShipTerminal,
  collectedPartIds,
  isShipRepaired,
  upgrades,
  onBuyUpgrade,
  bountyBoard,
  onAcceptBounty,
  onDropBounty,
  onTerminalStartLaunch,
  onTerminalStartRepair,
  isRepairing,
  onRepairComplete,
  onCloseRepair,
  onLaunchCinematicComplete,
  playTimeSeconds,
  exploredTilesCount,
  seed,
  onPlayAgain,
  onReturnToMenu,
  showCredits,
  onOpenCredits,
  onCloseCredits,
}) => {
  return (
    <>
      {/* NOVA One-Line Dialogue Overlay */}
      {novaDialogue && (
        <div className="absolute bottom-20 left-4 right-4 max-w-xl mx-auto z-40">
          <NovaDialogue
            text={novaDialogue.text}
            mood="curious"
            actionLabel={novaDialogue.actionLabel}
            onAction={novaDialogue.onAction}
            onDismiss={onDismissDialogue}
          />
        </div>
      )}

      {/* MINI-GAMES MODAL CONTAINER */}
      {activeMiniGame?.type === 'sojourner' && (
        <SojournerRoverGame
          wreckId={activeMiniGame.equipId}
          onSuccess={onMiniGameSuccess}
          onClose={onMiniGameClose}
          onAwardBonusRp={() => onAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {(activeMiniGame?.type === 'phoenix' || activeMiniGame?.equipId === 'eq_phoenix') && (
        <PhoenixIceDigGame
          wreckId={activeMiniGame.equipId}
          onSuccess={onMiniGameSuccess}
          onClose={onMiniGameClose}
          onAwardBonusRp={() => onAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {(activeMiniGame?.type === 'spirit' || activeMiniGame?.equipId === 'eq_spirit') && (
        <SpiritWheelGame
          wreckId={activeMiniGame.equipId}
          onSuccess={onMiniGameSuccess}
          onClose={onMiniGameClose}
          onAwardBonusRp={() => onAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {(activeMiniGame?.type === 'deep_space' || activeMiniGame?.equipId === 'eq_deep_space_dish') && (
        <DeepSpaceDishGame
          wreckId={activeMiniGame.equipId}
          onSuccess={onMiniGameSuccess}
          onClose={onMiniGameClose}
          onAwardBonusRp={() => onAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {(activeMiniGame?.type === 'lrv_buggy' || activeMiniGame?.equipId === 'eq_lrv_buggy') && (
        <ApolloLrvGame
          wreckId={activeMiniGame.equipId}
          onSuccess={onMiniGameSuccess}
          onClose={onMiniGameClose}
          onAwardBonusRp={() => onAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {(activeMiniGame?.type === 'surveyor' || activeMiniGame?.equipId === 'eq_surveyor') && (
        <SurveyorSalvageGame
          wreckId={activeMiniGame.equipId}
          onSuccess={onMiniGameSuccess}
          onClose={onMiniGameClose}
          onAwardBonusRp={() => onAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {activeMiniGame?.type === 'marathon' && (
        <OpportunityBlueberryGame
          wreckId={activeMiniGame.equipId}
          onSuccess={onMiniGameSuccess}
          onClose={onMiniGameClose}
          onAwardBonusRp={() => onAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {activeMiniGame?.type === 'insight' && activeMiniGame.equipId !== 'eq_deep_space_dish' && (
        <InSightSeismicGame
          wreckId={activeMiniGame.equipId}
          onSuccess={onMiniGameSuccess}
          onClose={onMiniGameClose}
          onAwardBonusRp={() => onAwardBonusRp(activeMiniGame.equipId)}
          hasBonusRp={bonusRpWreckIds.includes(activeMiniGame.equipId)}
        />
      )}

      {activeMiniGame?.type === 'quiz' && activeMiniGame.def.miniGameParams?.quiz && (
        <FieldQuizModal
          title={activeMiniGame.def.name}
          quiz={activeMiniGame.def.miniGameParams.quiz}
          onSuccess={onMiniGameSuccess}
          onClose={onMiniGameClose}
        />
      )}

      {/* Tile Debugger Modal */}
      {showTileDebug && <TileDebugModal onClose={onCloseTileDebug} />}

      {/* Circular Minimap & Enlarged Full Map Overlay */}
      {!isLaunching && !showEnding && (
        <MinimapHUD
          canvasRef={minimapCanvasRef}
          overlayCanvasRef={overlayCanvasRef}
          isOpen={isMapOpen}
          exploredCount={debugInfo.exploredTiles}
          totalChunks={debugInfo.exploredChunks}
          onToggle={onToggleMap}
          onClose={onCloseMap}
        />
      )}

      {/* NOVA Interactive AI Companion Chatbot Modal */}
      <NovaChatModal
        isOpen={isNovaChatOpen}
        onClose={() => {
          sound.playClick();
          onCloseNovaChat();
        }}
        getGameContext={buildMarsContext}
      />

      {/* Planetary Exploration Codex Modal */}
      {showCodex && (
        <MissionArchiveModal
          completedEquipmentIds={completedEquipmentIds}
          collectedSampleIds={collectedSampleIds}
          collectedMinorFindsCount={collectedMinorFindsCount}
          collectedMinorFindCategories={collectedMinorFindCategories}
          analysedSampleIds={analysedSampleIds}
          analysedMinorFindCategories={analysedMinorFindCategories}
          upgrades={upgrades}
          discoveredStorySpotKinds={discoveredStorySpotKinds}
          mysterySiteDiscovered={mysterySiteDiscovered}
          discoveredLandmarkIds={discoveredLandmarkIds}
          recoveredLogIds={recoveredLogIds}
          researchPoints={researchPoints}
          novaBond={novaBond}
          moonRelicIds={getSavedProgress().moonChapter?.relicIds || []}
          onClose={onCloseCodex}
          onAnalyseSample={onAnalyseSample}
          onAnalyseMinorCategory={onAnalyseMinorCategory}
        />
      )}

      {/* Crashed Spaceship & Subsystems Upgrades Terminal Modal */}
      {isShipTerminalOpen && (
        <div
          data-testid="ship-terminal-modal"
          onClick={onCloseShipTerminal}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-150 select-none cursor-pointer overflow-y-auto"
        >
          <div
            className="relative w-full max-w-4xl my-auto bg-slate-950 border border-cyan-500/50 rounded-2xl shadow-[0_0_50px_rgba(6,182,212,0.3)] overflow-hidden text-slate-100 flex flex-col max-h-[92vh] cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 border-b border-slate-800 bg-slate-900/70 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Wrench className="w-5 h-5 text-cyan-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-bold font-display tracking-wider text-white">
                  ASCENT VEHICLE & UPGRADES TERMINAL
                </h3>
              </div>
              <button
                data-testid="close-ship-terminal-btn"
                onClick={onCloseShipTerminal}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 font-mono text-xs overflow-y-auto flex-1 min-h-0 custom-scrollbar">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800 flex items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider">
                      Ascent Vehicle Subsystems
                    </div>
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
                        onClick={onTerminalStartLaunch}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer transition-colors shadow-md text-xs shrink-0 whitespace-nowrap"
                      >
                        Launch Ascent →
                      </button>
                    ) : (
                      <button
                        data-testid="terminal-repair-btn"
                        onClick={onTerminalStartRepair}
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

                <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
                    <div>
                      <div className="text-[10px] text-amber-300/80 uppercase font-bold tracking-wider">
                        Field Research Points
                      </div>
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

              <div data-testid="bounty-board" className="p-3 rounded-xl bg-orange-950/20 border border-orange-500/40 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-orange-200 uppercase tracking-wider whitespace-nowrap">
                    <Target className="w-4 h-4 text-orange-400 shrink-0" />
                    Bounty Board · Sol {bountyBoard.sol}
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {bountyBoard.active.length}/{GAME_CONSTANTS.BOUNTY.MAX_ACTIVE} active · new offers each sol
                  </span>
                </div>
                {bountyBoard.active.length > 0 && (
                  <div className="space-y-1.5">
                    {bountyBoard.active.map((b) => (
                      <div
                        key={b.def.id}
                        data-testid={`active-bounty-${b.def.id}`}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/70 border border-orange-500/30"
                      >
                        <span className="text-slate-100 truncate">
                          🎯 {b.def.title} <span className="text-amber-300 font-bold">{b.progress}/{b.def.target}</span>
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="text-amber-300 font-bold">+{b.def.rewardRp} RP</span>
                          <button
                            data-testid={`drop-bounty-${b.def.id}`}
                            onClick={() => onDropBounty(b.def.id)}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold cursor-pointer"
                          >
                            Drop
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {bountyBoard.offers.length === 0 && (
                    <div className="text-[11px] text-slate-400 sm:col-span-3">No more offers this sol. Check back tomorrow.</div>
                  )}
                  {bountyBoard.offers.map((o) => {
                    const full = bountyBoard.active.length >= GAME_CONSTANTS.BOUNTY.MAX_ACTIVE;
                    return (
                      <div
                        key={o.id}
                        data-testid={`bounty-offer-${o.id}`}
                        className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex flex-col justify-between gap-2"
                      >
                        <div className="text-slate-100 font-sans text-xs leading-snug">{o.title}</div>
                        <button
                          data-testid={`accept-bounty-${o.id}`}
                          onClick={() => onAcceptBounty(o.id)}
                          disabled={full}
                          className={`w-full py-1.5 rounded-lg text-xs font-bold font-mono transition-colors ${
                            full
                              ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50'
                              : 'bg-orange-400 hover:bg-orange-300 text-slate-950 cursor-pointer shadow-md'
                          }`}
                        >
                          {full ? 'Board full' : `Accept (+${o.rewardRp} RP)`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 pt-0.5">
                {TERMINAL_SECTIONS.map((section) => {
                  const cards = UPGRADE_SPECS.filter((s) => section.categories.includes(s.category));
                  return (
                    <div key={section.title} className="space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                        {section.title}:
                      </div>
                      <div className={`grid ${section.colsClass} gap-2.5`}>
                        {cards.map((card) => {
                          const lvl = getUpgradeLevel(upgrades, card.key);
                          const isMax = lvl >= card.maxLevel;
                          const cost = getNextUpgradeCost(card.key, lvl) ?? 0;
                          const prereqMet = isUpgradePrerequisiteMet(upgrades, card.key);
                          const prereqTitle = card.requires
                            ? UPGRADE_SPECS_BY_KEY[card.requires].shortLabel
                            : '';
                          const canAfford = !isMax && prereqMet && researchPoints >= cost;
                          const needed = isMax ? 0 : Math.max(0, cost - researchPoints);
                          const effectText = card.effects[lvl] ?? card.effects[0];
                          return (
                            <div
                              key={card.key}
                              data-testid={`upgrade-card-${card.key}`}
                              className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col justify-between gap-2"
                            >
                              <div className="space-y-1">
                                <div className="font-bold text-white flex items-center justify-between gap-1.5">
                                  <span className="text-xs font-sans tracking-tight">{card.title}</span>
                                  {isMax && <span className="text-emerald-400 text-[10px] font-bold shrink-0">✓ MAX</span>}
                                </div>
                                <div className="flex items-center gap-1.5 py-0.5">
                                  <div className="flex items-center gap-1">
                                    {Array.from({ length: card.maxLevel }, (_, idx) => (
                                      <span
                                        key={idx}
                                        className={`w-2 h-2 rounded-full ${
                                          lvl >= idx + 1
                                            ? 'bg-cyan-400 shadow-[0_0_6px_rgba(6,182,212,0.8)]'
                                            : 'bg-slate-800 border border-slate-700'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                  <span className="text-[10px] font-mono text-slate-400">
                                    Level {lvl}/{card.maxLevel}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400 leading-snug">{card.description}</div>
                                <div data-testid={`effect-value-${card.key}`} className="text-[10px] text-cyan-300 font-bold pt-0.5">
                                  {effectText}
                                </div>
                              </div>
                              <button
                                data-testid={`buy-upgrade-${card.key}`}
                                onClick={() => onBuyUpgrade(card.key)}
                                disabled={isMax || !canAfford}
                                className={`w-full py-1.5 rounded-lg text-xs font-bold font-mono transition-colors ${
                                  isMax
                                    ? 'bg-slate-800 text-emerald-400 cursor-default border border-slate-700'
                                    : canAfford
                                      ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-md cursor-pointer'
                                      : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50'
                                }`}
                              >
                                {isMax
                                  ? 'Owned'
                                  : !prereqMet
                                    ? `Requires ${prereqTitle}`
                                    : canAfford
                                      ? `Buy (${cost} RP)`
                                      : `Need ${needed} more RP`}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-5 py-2.5 border-t border-slate-800 bg-slate-900/40 flex items-center justify-between shrink-0">
              <span className="text-[10px] font-mono text-slate-500 hidden sm:inline">
                Click outside or press [Esc] to exit
              </span>
              <button
                data-testid="exit-ship-terminal-btn"
                onClick={onCloseShipTerminal}
                className="ml-auto px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold font-mono text-xs cursor-pointer transition-colors"
              >
                Exit Terminal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mystery Signal Final Site Discovery Modal */}
      {showMysterySiteModal && onCloseMysterySiteModal && (
        <div
          data-testid="mystery-site-modal"
          onClick={onCloseMysterySiteModal}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 select-none cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-2xl bg-slate-950 border border-fuchsia-500/50 shadow-[0_0_55px_rgba(217,70,239,0.3)] overflow-hidden text-slate-100 cursor-default"
          >
            <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/75 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Radio className="w-5 h-5 text-fuchsia-400 shrink-0" />
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-mono text-fuchsia-300 uppercase font-bold tracking-wider">
                    <span>401.5 MHz SIGNAL SOURCE</span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[8px]">
                      FICTION
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold font-display text-white">
                    {MYSTERY_SITE_DEFINITION.name}
                  </h3>
                </div>
              </div>
              <button
                data-testid="close-mystery-site-modal"
                onClick={onCloseMysterySiteModal}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-900/70 border border-fuchsia-500/30">
                <canvas
                  width={96}
                  height={72}
                  className="w-24 h-18 rounded-lg bg-[#632617] border border-slate-800 shrink-0"
                  ref={(node) => {
                    if (!node) return;
                    const c = node.getContext('2d');
                    if (!c) return;
                    c.clearRect(0, 0, 96, 72);
                    c.imageSmoothingEnabled = false;
                    c.save();
                    c.scale(1.6, 1.6);
                    drawMysteryBeaconScene(c, 30, 38, 1200, true, true);
                    c.restore();
                  }}
                />
                <div className="space-y-1">
                  <div className="text-emerald-300 font-mono font-bold text-xs">
                    +{MYSTERY_SITE_RP_REWARD} RESEARCH POINTS · CODEX UPDATED
                  </div>
                  <p className="text-slate-200 leading-relaxed">{MYSTERY_SITE_DEFINITION.discoverySummary}</p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/35 space-y-1">
                <div className="text-[10px] font-mono text-cyan-300 font-bold uppercase tracking-wider">
                  Real Mars Mission Science · Electra UHF Relay
                </div>
                <p className="text-slate-200 leading-relaxed">{MYSTERY_SITE_DEFINITION.scienceFact}</p>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 font-mono text-[11px] text-fuchsia-200 italic">
                NOVA: "{MYSTERY_SITE_DEFINITION.novaReaction}"
              </div>

              <button
                type="button"
                onClick={onCloseMysterySiteModal}
                className="w-full py-2 rounded-xl bg-fuchsia-500 hover:bg-fuchsia-400 text-slate-950 font-bold font-mono text-xs cursor-pointer transition-colors"
              >
                Continue Expedition →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SPACECRAFT REPAIR SCENE */}
      {isRepairing && (
        <SpacecraftRepairScene
          collectedPartIds={collectedPartIds}
          onRepairComplete={onRepairComplete}
          onClose={onCloseRepair}
        />
      )}

      {/* LAUNCH CINEMATIC */}
      {isLaunching && <LaunchCinematic onCinematicComplete={onLaunchCinematicComplete} />}

      {/* ENDING VICTORY SCREEN */}
      {showEnding && (
        <EndingScreen
          playTimeSeconds={playTimeSeconds}
          partsCount={collectedPartIds.length}
          totalParts={8}
          exploredTiles={exploredTilesCount}
          seed={seed}
          recoveredLogIds={recoveredLogIds}
          onPlayAgain={onPlayAgain}
          onReturnToMenu={onReturnToMenu}
          onOpenCredits={onOpenCredits}
        />
      )}

      {/* CREDITS MODAL */}
      {showCredits && <CreditsModal onClose={onCloseCredits} />}
    </>
  );
};
