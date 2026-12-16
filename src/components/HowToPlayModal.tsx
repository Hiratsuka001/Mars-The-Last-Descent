import React from 'react';
import { sound } from '../systems/audio';
import { useModalA11y } from '../systems/useModalA11y';
import { X, Gamepad2, Search, Wrench, Rocket, Zap, Radio, Heart } from 'lucide-react';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => {
  const { dialogRef, titleId } = useModalA11y({ onClose });

  return (
    <div
      data-testid="how-to-play-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150 select-none cursor-pointer"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative w-full max-w-lg bg-slate-950 border border-cyan-500/40 rounded-2xl shadow-[0_0_50px_rgba(6,182,212,0.25)] overflow-hidden text-slate-100 flex flex-col max-h-[90vh] cursor-default focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="w-5 h-5 text-cyan-400" />
            <h3 id={titleId} className="text-base font-bold font-display tracking-wider text-white">
              MISSION BRIEFING & CONTROLS
            </h3>
          </div>
          <button
            data-testid="how-to-play-close-btn"
            aria-label="Close mission briefing and controls"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Grid & List */}
        <div className="p-5 space-y-2.5 font-mono text-xs overflow-y-auto max-h-[calc(90vh-120px)] custom-scrollbar">
          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center text-cyan-300 font-bold shrink-0">
              🕹️
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                MOVE & JETPACK SPRINT
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono">NEW</span>
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                <span className="text-cyan-300 font-mono">[WASD]</span> / Arrows to walk · Hold <span className="text-amber-300 font-mono font-bold">[Shift]</span> / <span className="text-amber-300 font-mono font-bold">BOOST</span> button for Jetpack Thruster sprint!
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-blue-950/80 border border-blue-500/40 flex items-center justify-center text-blue-300 font-bold shrink-0">
              <Radio className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                NOVA SONAR RADAR PING
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] font-mono">NEW</span>
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                Press <span className="text-cyan-300 font-mono font-bold">[Space]</span> / <span className="text-cyan-300 font-mono font-bold">[Q]</span> / <span className="text-cyan-300 font-mono font-bold">SCAN</span> to emit an expanding radar wave that clears fog and reveals rover beacons!
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-rose-950/80 border border-rose-500/40 flex items-center justify-center text-rose-300 font-bold shrink-0">
              <Heart className="w-4 h-4 text-rose-400" />
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                PET NOVA COMPANION
                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-mono">NEW</span>
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                Walk up to robotic cat NOVA and press <span className="text-rose-300 font-mono font-bold">[P]</span> or tap NOVA to pet! Triggers purr and <span className="text-emerald-300 font-bold">+15% Morale Overdrive</span>.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-purple-950/80 border border-purple-500/40 flex items-center justify-center text-purple-300 font-bold shrink-0">
              <Search className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                FIELD SCIENCE SAMPLES
                <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-mono">NEW</span>
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                Collect 6 rare Martian geological specimens with <span className="text-cyan-300 font-mono font-bold">[E]</span>. Inspect NASA discovery facts in Mission Codex (<span className="text-cyan-300 font-mono font-bold">[C]</span>).
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-orange-950/80 border border-orange-500/40 flex items-center justify-center text-orange-300 font-bold shrink-0">
              ☄️
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                METEOR SHOWERS
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                Some nights NOVA spots a meteor shower. Fresh <span className="text-orange-300 font-bold">meteorite fragments</span> land nearby (orange dots); pick them up with <span className="text-cyan-300 font-mono font-bold">[E]</span> before blowing dust buries them.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-amber-950/80 border border-amber-400/40 flex items-center justify-center text-amber-200 font-bold shrink-0">
              🌅
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                SKY EVENTS
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono">NEW</span>
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                Some sols are <span className="text-amber-300 font-bold">calm, bright or clear</span> (icon by the sol number). Photograph <span className="text-amber-300 font-bold">Phobos crossing the Sun</span>, take vista photos at the blue sunset for bonus RP, and drive the rover through a <span className="text-amber-300 font-bold">dust devil</span> to clean its panels.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-sky-950/80 border border-sky-400/40 flex items-center justify-center text-sky-200 font-bold shrink-0">
              🕳️
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                LAVA TUBES
                <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-mono">NEW</span>
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                Press <span className="text-sky-300 font-bold">[E]</span> at a dark pit to climb down. Chip ice samples and find the rare mineral by headlamp, then climb the ladder back out. <span className="text-sky-300 font-bold">O₂ keeps draining</span> underground.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-orange-950/80 border border-orange-400/40 flex items-center justify-center text-orange-200 font-bold shrink-0">
              🏁
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                TIME TRIALS &amp; BOUNTIES
                <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 text-[10px] font-mono">NEW</span>
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                Drive the rover through a checkered start gate, pass the numbered gates in order and come back to set a time. The Ship Terminal's <span className="text-orange-300 font-bold">Bounty Board</span> offers new RP jobs every sol (up to 2 at once).
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-stone-800/80 border border-stone-400/40 flex items-center justify-center text-stone-200 font-bold shrink-0">
              🪨
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                CAIRNS &amp; VISTAS
                <span className="px-1.5 py-0.5 rounded bg-stone-500/20 text-stone-300 text-[10px] font-mono">NEW</span>
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                Press <span className="text-cyan-300 font-mono font-bold">[C]</span> to stack a stone cairn as a waypoint (grey diamonds on the map, up to 8). Find the camera tripods (pink rings) and press <span className="text-cyan-300 font-mono font-bold">[E]</span> to photograph the view for RP, when the sky is clear.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-sky-950/80 border border-sky-400/40 flex items-center justify-center text-sky-200 font-bold shrink-0">
              📡
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                WEATHER STATIONS
                <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-mono">NEW</span>
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                Broken masts (amber triangles on the map) ring the landing site. Press <span className="text-cyan-300 font-mono font-bold">[E]</span> and lock the needle in the green band to fix one. Every station you fix warns of dust storms further ahead.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-slate-800/80 border border-cyan-400/40 flex items-center justify-center text-cyan-200 font-bold shrink-0">
              ⛺
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                FIELD OUTPOSTS
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] font-mono">NEW</span>
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                Press <span className="text-cyan-300 font-mono font-bold">[B]</span> twice far from the ship to set up a habitat pod for RP. Beside it you refill O₂, shelter from storms and keep your finds safe. Pack it up with <span className="text-cyan-300 font-mono font-bold">[B]</span> to move it (about half the RP comes back).
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-green-950/80 border border-green-500/40 flex items-center justify-center text-green-300 font-bold text-[10px] shrink-0">
              O₂
            </div>
            <div>
              <div className="font-bold text-white text-[13px] flex items-center gap-2">
                FIELD SITES
                <span className="px-1.5 py-0.5 rounded bg-green-500/20 text-green-300 text-[10px] font-mono">NEW</span>
              </div>
              <div className="text-slate-400 text-[11px] font-sans">
                Sonar pings uncover <span className="text-green-300 font-bold">buried O₂ canisters</span> (green dots); dig them up with <span className="text-cyan-300 font-mono font-bold">[E]</span>. Survey beacons on rocks and brine pools need the scout drone (<span className="text-cyan-300 font-mono font-bold">[X]</span>): hover over one to scan it for RP.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-emerald-950/80 border border-emerald-500/40 flex items-center justify-center text-emerald-300 font-bold shrink-0">
              <Wrench className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <div className="font-bold text-white text-[13px]">SALVAGE 8 ROVER PARTS</div>
              <div className="text-slate-400 text-[11px] font-sans">
                Follow radar signals to historical rovers (Sojourner, Opportunity, InSight, Spirit...) and solve engineering puzzles to salvage parts.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 p-2.5 rounded-xl bg-slate-900/50 border border-slate-800/80">
            <div className="w-9 h-9 rounded-lg bg-amber-950/80 border border-amber-500/40 flex items-center justify-center text-amber-300 font-bold shrink-0">
              <Rocket className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <div className="font-bold text-white text-[13px]">REPAIR & LAUNCH</div>
              <div className="text-slate-400 text-[11px] font-sans">
                Return to your crashed ship · Calibrate subsystems with your salvaged components · Ascent to orbit!
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-900/40 flex justify-end">
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold font-mono text-xs cursor-pointer transition-colors shadow-md"
          >
            Got it, Let's Explore! →
          </button>
        </div>
      </div>
    </div>
  );
};

