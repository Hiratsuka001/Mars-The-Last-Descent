import React from 'react';
import { Radio, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type {
  IceDepositDef,
  LunarRockDef,
  MonumentDef,
  RelicDef,
  SecretDef,
} from '../../data/moonMap';
import { sound } from '../../systems/audio';
import type { CardinalDirection } from '../../systems/useDirectionalInput';
import type { MoonDialogueState } from './moonTypes';

export interface MoonHudProps {
  relicIds: string[];
  secretIds: string[];
  iceScannedIds: string[];
  monumentIds: string[];
  lunarRockIds: string[];
  isMuted: boolean;
  onToggleSound: () => void;
  onSkip: () => void;
  beaconRef: React.RefObject<HTMLDivElement | null>;
  beaconArrowRef: React.RefObject<HTMLDivElement | null>;
  toast: string | null;
  showEarthrise: boolean;
  onToggleNovaChat: () => void;
  nearbyRelic: RelicDef | null;
  nearbyMonument: MonumentDef | null;
  nearbyRock: LunarRockDef | null;
  nearbyThumper: boolean;
  nearbySecret: SecretDef | null;
  nearbyIce: IceDepositDef | null;
  canPetNova: boolean;
  nearbyRover: boolean;
  isDrivingRover: boolean;
  novaDialogue: MoonDialogueState | null;
  activeRelic: RelicDef | null;
  isHopping: boolean;
  onTouchDir: (dir: CardinalDirection, active: boolean) => void;
  onStartHop: () => void;
  onBoardRover: () => void;
  onDismountRover: () => void;
  onTriggerRelicInteract: (relic: RelicDef) => void;
  onTriggerMonumentInteract: (monument: MonumentDef) => void;
  onTriggerRockSample: (rock: LunarRockDef) => void;
  onTriggerSeismicThumper: () => void;
  onTriggerSecretInteract: (secret: SecretDef) => void;
  onTriggerIceScan: (ice: IceDepositDef) => void;
  onTriggerPetNova: () => void;
  isDrivingRoverRef: React.MutableRefObject<boolean>;
}

export const MoonHud: React.FC<MoonHudProps> = ({
  relicIds,
  secretIds,
  iceScannedIds,
  monumentIds,
  lunarRockIds,
  isMuted,
  onToggleSound,
  onSkip,
  beaconRef,
  beaconArrowRef,
  toast,
  showEarthrise,
  onToggleNovaChat,
  nearbyRelic,
  nearbyMonument,
  nearbyRock,
  nearbyThumper,
  nearbySecret,
  nearbyIce,
  canPetNova,
  nearbyRover,
  isDrivingRover,
  novaDialogue,
  activeRelic,
  isHopping,
  onTouchDir,
  onStartHop,
  onBoardRover,
  onDismountRover,
  onTriggerRelicInteract,
  onTriggerMonumentInteract,
  onTriggerRockSample,
  onTriggerSeismicThumper,
  onTriggerSecretInteract,
  onTriggerIceScan,
  onTriggerPetNova,
  isDrivingRoverRef,
}) => {
  return (
    <>
      {/* Top HUD */}
      <div
        className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between pointer-events-none"
        style={{
          paddingTop: 'max(16px, env(safe-area-inset-top, 16px))',
          paddingLeft: 'max(16px, env(safe-area-inset-left, 16px))',
          paddingRight: 'max(16px, env(safe-area-inset-right, 16px))',
        }}
      >
        <div className="flex items-center gap-2 sm:gap-3 pointer-events-auto">
          <div
            data-testid="moon-relic-counter"
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-cyan-500/40 text-xs font-mono font-bold text-cyan-300 shadow-lg"
          >
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span>Relics {relicIds.length}/3</span>
          </div>

          {secretIds.length > 0 && (
            <div
              data-testid="moon-secrets-counter"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-amber-500/40 text-xs font-mono font-bold text-amber-300 shadow-lg animate-in fade-in"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Secrets {secretIds.length}/3</span>
            </div>
          )}

          {iceScannedIds.length > 0 && (
            <div
              data-testid="moon-ice-counter"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-sky-500/40 text-xs font-mono font-bold text-sky-300 shadow-lg animate-in fade-in"
            >
              <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
              <span>Ice {iceScannedIds.length}/6</span>
            </div>
          )}

          {monumentIds.length > 0 && (
            <div
              data-testid="moon-monuments-counter"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-yellow-500/40 text-xs font-mono font-bold text-yellow-300 shadow-lg animate-in fade-in"
            >
              <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
              <span>Monuments {monumentIds.length}/2</span>
            </div>
          )}

          {lunarRockIds.length > 0 && (
            <div
              data-testid="moon-rocks-counter"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-emerald-500/40 text-xs font-mono font-bold text-emerald-300 shadow-lg animate-in fade-in"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Rocks {lunarRockIds.length}/3</span>
            </div>
          )}

          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-cyan-500/30 text-[11px] font-mono text-slate-300 shadow-md">
            <span className="w-2 h-2 rounded-full bg-cyan-400 border border-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.9)] animate-pulse" />
            <Radio className="w-3.5 h-3.5 text-cyan-400" />
            <span>EARTH 384,400 km · radio delay 1.3 s</span>
          </div>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onToggleSound}
            className="p-2 rounded-xl bg-slate-950/80 backdrop-blur-md border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
            title="Toggle Sound"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
          </button>

          <button
            data-testid="moon-skip-btn"
            onClick={onSkip}
            className="px-3.5 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 active:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 text-xs font-mono transition-colors cursor-pointer shadow-lg"
          >
            Skip Moon →
          </button>
        </div>
      </div>

      {/* BEACON arrow */}
      <div
        ref={beaconRef}
        data-testid="moon-beacon"
        className="absolute pointer-events-none z-30 flex flex-col items-center justify-center"
        style={{
          transform: 'translate(-50%, -50%)',
          left: '50%',
          top: '50px',
        }}
      >
        <div ref={beaconArrowRef} className="flex items-center justify-center mb-0.5">
          <svg width="22" height="22" viewBox="0 0 24 24" className="text-cyan-400 drop-shadow-[0_0_8px_rgba(6,182,212,0.85)]">
            <polygon points="12,2 22,20 12,15 2,20" fill="currentColor" />
          </svg>
        </div>
        <span className="text-[9px] font-mono font-bold text-cyan-300 tracking-wider bg-slate-950/85 px-1.5 py-0.5 rounded border border-cyan-500/40 shadow-md">
          BEACON
        </span>
      </div>

      {/* Relic Found Toast */}
      {toast && (
        <div
          data-testid="moon-relic-toast"
          className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-5 py-2 rounded-full bg-cyan-500/90 text-slate-950 font-bold font-mono text-sm shadow-[0_0_25px_rgba(6,182,212,0.8)] animate-in fade-in zoom-in-95 pointer-events-none"
        >
          {toast}
        </div>
      )}

      {/* NOVA AI Companion Quick Trigger */}
      {!showEarthrise && (
        <div
          data-testid="nova-chat-trigger"
          className="absolute sm:bottom-6 sm:right-6 bottom-24 right-4 z-20 pointer-events-auto select-none"
        >
          <button
            onClick={() => {
              sound.playClick();
              sound.playNovaChirp();
              onToggleNovaChat();
            }}
            className="group px-3.5 py-2 rounded-2xl bg-slate-950/90 hover:bg-slate-900 border border-cyan-500/50 hover:border-cyan-400 text-cyan-300 hover:text-cyan-100 shadow-[0_0_20px_rgba(6,182,212,0.3)] hover:shadow-[0_0_30px_rgba(6,182,212,0.5)] transition-all cursor-pointer flex items-center gap-2 backdrop-blur-md active:scale-95"
            title="Press [N] or tap to chat with NOVA on the Moon"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500" />
            </span>
            <span className="text-xs font-mono font-bold tracking-wide">🤖 [N] Tap to Chat with NOVA</span>
          </button>
        </div>
      )}

      {/* Desktop Interaction Prompt Pill */}
      {(nearbyRelic ||
        nearbyMonument ||
        nearbyRock ||
        nearbyThumper ||
        nearbySecret ||
        nearbyIce ||
        canPetNova ||
        nearbyRover ||
        isDrivingRover) &&
        !novaDialogue &&
        !activeRelic &&
        !showEarthrise && (
          <div className="hidden sm:flex absolute bottom-8 left-1/2 -translate-x-1/2 z-30 items-center gap-2 px-4 py-2 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-700/60 text-xs font-mono font-bold shadow-xl pointer-events-none">
            <kbd className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-cyan-400 shadow">E</kbd>
            {isDrivingRover ? (
              <span className="text-amber-400">Dismount Lunar Rover (LRV)</span>
            ) : nearbyRelic ? (
              <span className="text-cyan-300">Interact with {nearbyRelic.name}</span>
            ) : nearbyMonument ? (
              <span className="text-amber-300">
                {nearbyMonument.name} · {nearbyMonument.interactionPrompt.replace(/^\[E\]\s*/, '')}
              </span>
            ) : nearbyRock ? (
              <span className="text-emerald-300">{nearbyRock.name} · Sample Specimen</span>
            ) : nearbyThumper ? (
              <span className="text-amber-300">ALSEP Active Seismic Experiment · Detonate Thumper</span>
            ) : nearbyRover ? (
              <span className="text-amber-300">Drive Apollo Lunar Rover (LRV)</span>
            ) : nearbySecret ? (
              <span className="text-amber-300">
                {nearbySecret.name} · {nearbySecret.interactionPrompt.replace(/^\[E\]\s*/, '')}
              </span>
            ) : nearbyIce ? (
              <span className="text-sky-300">Scan {nearbyIce.name}</span>
            ) : canPetNova ? (
              <span className="text-rose-300">Pet Nova (Purr in 1/6th G)</span>
            ) : null}
          </div>
        )}

      {/* Mobile Touch Controls */}
      <div className="sm:hidden absolute bottom-4 left-4 right-4 z-50 flex items-end justify-between pointer-events-none">
        <div data-testid="virtual-dpad" className="flex flex-col items-center pointer-events-auto">
          <button
            onPointerDown={(e) => {
              try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
              onTouchDir('up', true);
            }}
            onPointerUp={(e) => {
              try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
              onTouchDir('up', false);
            }}
            onPointerCancel={(e) => {
              try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
              onTouchDir('up', false);
            }}
            onPointerLeave={() => onTouchDir('up', false)}
            className="w-11 h-11 rounded-lg bg-slate-900/80 border border-slate-700 active:bg-cyan-900 text-slate-200 flex items-center justify-center font-bold"
          >
            ▲
          </button>
          <div className="flex gap-2 my-1">
            {(
              [
                ['left', '◀'],
                ['down', '▼'],
                ['right', '▶'],
              ] as const
            ).map(([dir, glyph]) => (
              <button
                key={dir}
                onPointerDown={(e) => {
                  try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
                  onTouchDir(dir, true);
                }}
                onPointerUp={(e) => {
                  try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                  onTouchDir(dir, false);
                }}
                onPointerCancel={(e) => {
                  try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
                  onTouchDir(dir, false);
                }}
                onPointerLeave={() => onTouchDir(dir, false)}
                className="w-11 h-11 rounded-lg bg-slate-900/80 border border-slate-700 active:bg-cyan-900 text-slate-200 flex items-center justify-center font-bold"
              >
                {glyph}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2.5 pointer-events-auto">
          {(() => {
            const contextBtns: React.ReactNode[] = [];

            if (isDrivingRover) {
              contextBtns.push(
                <button
                  key="dismount-rover"
                  data-testid="touch-dismount-rover-btn"
                  onClick={onDismountRover}
                  className="min-h-[48px] min-w-[48px] px-5 py-3 rounded-2xl font-bold font-mono text-xs bg-amber-500 active:bg-amber-400 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.6)] cursor-pointer flex items-center justify-center text-center"
                >
                  [E] DISMOUNT ROVER
                </button>,
              );
            } else {
              if (nearbyRelic) {
                contextBtns.push(
                  <button
                    key="relic"
                    data-testid="touch-interact-btn"
                    onClick={() => {
                      if (isDrivingRoverRef.current) {
                        onDismountRover();
                      }
                      onTriggerRelicInteract(nearbyRelic);
                    }}
                    className="min-h-[48px] min-w-[48px] px-5 py-3 rounded-2xl font-bold font-mono text-xs bg-cyan-400 active:bg-cyan-300 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.6)] cursor-pointer flex items-center justify-center text-center"
                  >
                    [E] LOG RELIC
                  </button>,
                );
              }

              if (nearbyRover) {
                contextBtns.push(
                  <button
                    key="board-rover"
                    data-testid="touch-board-rover-btn"
                    onClick={onBoardRover}
                    className="min-h-[48px] min-w-[48px] px-5 py-3 rounded-2xl font-bold font-mono text-xs bg-amber-400 active:bg-amber-300 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.6)] cursor-pointer flex items-center justify-center text-center"
                  >
                    [E] BOARD ROVER
                  </button>,
                );
              }

              if (nearbyMonument) {
                contextBtns.push(
                  <button
                    key="monument"
                    data-testid="touch-monument-btn"
                    onClick={() => {
                      if (isDrivingRoverRef.current) {
                        onDismountRover();
                      }
                      onTriggerMonumentInteract(nearbyMonument);
                    }}
                    className="min-h-[48px] min-w-[48px] px-5 py-3 rounded-2xl font-bold font-mono text-xs bg-amber-400 active:bg-amber-300 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.6)] cursor-pointer flex items-center justify-center text-center"
                  >
                    {nearbyMonument.interactionPrompt}
                  </button>,
                );
              }

              if (nearbyRock) {
                contextBtns.push(
                  <button
                    key="rock"
                    data-testid="touch-rock-btn"
                    onClick={() => {
                      if (isDrivingRoverRef.current) {
                        onDismountRover();
                      }
                      onTriggerRockSample(nearbyRock);
                    }}
                    className="min-h-[48px] min-w-[48px] px-5 py-3 rounded-2xl font-bold font-mono text-xs bg-emerald-400 active:bg-emerald-300 text-slate-950 shadow-[0_0_20px_rgba(52,211,153,0.6)] cursor-pointer flex items-center justify-center text-center"
                  >
                    [E] SAMPLE ROCK
                  </button>,
                );
              }

              if (nearbyThumper) {
                contextBtns.push(
                  <button
                    key="thumper"
                    data-testid="touch-thumper-btn"
                    onClick={() => {
                      if (isDrivingRoverRef.current) {
                        onDismountRover();
                      }
                      onTriggerSeismicThumper();
                    }}
                    className="min-h-[48px] min-w-[48px] px-5 py-3 rounded-2xl font-bold font-mono text-xs bg-amber-400 active:bg-amber-300 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.6)] cursor-pointer flex items-center justify-center text-center"
                  >
                    [E] FIRE THUMPER
                  </button>,
                );
              }

              if (nearbySecret) {
                contextBtns.push(
                  <button
                    key="secret"
                    data-testid="touch-secret-btn"
                    onClick={() => onTriggerSecretInteract(nearbySecret)}
                    className="min-h-[48px] min-w-[48px] px-5 py-3 rounded-2xl font-bold font-mono text-xs bg-amber-400 active:bg-amber-300 text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.6)] cursor-pointer flex items-center justify-center text-center"
                  >
                    [E]{' '}
                    {nearbySecret.id === 'secret_golf_ball'
                      ? 'SWING 6-IRON'
                      : nearbySecret.id === 'secret_orange_glass'
                        ? 'SAMPLE SOIL'
                        : 'INSPECT FLAG'}
                  </button>,
                );
              }

              if (nearbyIce) {
                contextBtns.push(
                  <button
                    key="ice"
                    data-testid="touch-ice-btn"
                    onClick={() => onTriggerIceScan(nearbyIce)}
                    className="min-h-[48px] min-w-[48px] px-5 py-3 rounded-2xl font-bold font-mono text-xs bg-sky-400 active:bg-sky-300 text-slate-950 shadow-[0_0_20px_rgba(56,189,248,0.6)] cursor-pointer flex items-center justify-center text-center"
                  >
                    [E] SCAN WATER ICE
                  </button>,
                );
              }

              if (canPetNova) {
                contextBtns.push(
                  <button
                    key="pet"
                    data-testid="touch-pet-btn"
                    onClick={onTriggerPetNova}
                    className="min-h-[48px] min-w-[48px] px-5 py-3 rounded-2xl font-bold font-mono text-xs bg-rose-500 active:bg-rose-400 text-slate-950 shadow-[0_0_20px_rgba(244,63,94,0.6)] cursor-pointer flex items-center justify-center text-center"
                  >
                    🐾 [E] PET NOVA
                  </button>,
                );
              }
            }

            return contextBtns.slice(0, 2);
          })()}

          <button
            data-testid="moon-hop-btn"
            onClick={onStartHop}
            disabled={isHopping || isDrivingRover}
            className={`w-14 h-14 min-w-[48px] min-h-[48px] rounded-2xl flex flex-col items-center justify-center border font-mono text-[10px] font-bold shadow-lg transition-transform active:scale-95 cursor-pointer ${
              !isHopping && !isDrivingRover
                ? 'bg-cyan-500 active:bg-cyan-400 border-cyan-300 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.5)]'
                : 'bg-slate-900/80 border-slate-800 text-slate-500'
            }`}
          >
            <span className="text-sm">✦</span>
            <span>HOP</span>
          </button>
        </div>
      </div>
    </>
  );
};
