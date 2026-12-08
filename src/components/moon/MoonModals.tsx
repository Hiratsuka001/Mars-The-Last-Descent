import React, { useEffect } from 'react';
import type { MoonGameContext } from '../../data/novaContext';
import type { RelicDef } from '../../data/moonMap';
import { sound } from '../../systems/audio';
import { ApolloLaserPingGame } from '../MiniGames/ApolloLaserPingGame';
import { LunaSoftLandingGame } from '../MiniGames/LunaSoftLandingGame';
import { LunokhodLostRoverGame } from '../MiniGames/LunokhodLostRoverGame';
import { NovaChatModal } from '../NovaChatModal';
import { NovaDialogue } from '../NovaDialogue';
import type { MoonDialogueState } from './moonTypes';

/**
 * Full-screen CSS Earthrise Panel
 * Stars, Earth rising over a grey horizon (~4s), "Transit to Mars..." text, and Continue button
 */
const EarthrisePanel: React.FC<{ onContinue: () => void; reduceMotion: boolean }> = ({
  onContinue,
  reduceMotion,
}) => {
  useEffect(() => {
    sound.playEarthriseChime();
  }, []);

  return (
    <div
      data-testid="moon-earthrise"
      onClick={onContinue}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between p-8 sm:p-12 bg-[#03060d] text-slate-100 overflow-hidden select-none cursor-pointer"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-[#03060d] to-black opacity-95 pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center gap-1.5 text-center">
        <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span>Transit to Mars...</span>
        </div>
        <div className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">
          Trans-Mars Injection Sequence Initiated
        </div>
      </div>

      <div className="relative z-10 w-full max-w-xl h-80 flex flex-col items-center justify-end overflow-hidden">
        <div
          className={`absolute w-44 h-44 sm:w-56 sm:h-56 rounded-full bg-cyan-500/15 blur-2xl pointer-events-none ${
            reduceMotion ? '' : 'animate-[earthrise_4s_cubic-bezier(0.2,0.8,0.2,1)_forwards]'
          }`}
          style={{
            transform: reduceMotion ? 'translateY(10px)' : undefined,
          }}
        />

        <div
          className={`relative w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-gradient-to-tr from-blue-950 via-sky-600 to-cyan-300 shadow-[0_0_60px_rgba(56,189,248,0.7)] border border-cyan-400/50 overflow-hidden ${
            reduceMotion ? '' : 'animate-[earthrise_4s_cubic-bezier(0.2,0.8,0.2,1)_forwards]'
          }`}
          style={{
            transform: reduceMotion ? 'translateY(10px)' : undefined,
          }}
        >
          <div className="absolute inset-0 opacity-40 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-white via-transparent to-transparent mix-blend-overlay" />
          <div className="absolute -top-4 -left-6 w-32 h-16 rounded-full bg-white/20 blur-sm rotate-12" />
          <div className="absolute top-12 left-2 w-28 h-12 rounded-full bg-white/25 blur-sm -rotate-6" />
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-950/40 to-slate-950/90" />
        </div>

        <div className="w-[140%] h-32 rounded-t-[50%] bg-gradient-to-t from-slate-950 via-slate-800 to-slate-700 border-t-2 border-slate-500/60 shadow-[0_-10px_30px_rgba(0,0,0,0.8)] -mt-16 z-10" />
      </div>

      <div className="relative z-10 flex flex-col items-center gap-4">
        <p className="text-xs sm:text-sm text-slate-400 font-mono text-center max-w-md">
          Three relics logged! Next stop: Mars.
        </p>

        <button
          data-testid="moon-earthrise-continue"
          onClick={onContinue}
          className="px-8 py-3.5 min-h-[48px] rounded-xl bg-cyan-500 hover:bg-cyan-400 active:bg-cyan-600 text-slate-950 font-bold font-mono text-sm tracking-wide shadow-lg shadow-cyan-500/30 cursor-pointer transition-transform active:scale-95"
        >
          Continue to Mars →
        </button>
      </div>

      <style>{`
        @keyframes earthrise {
          0% { transform: translateY(140px); opacity: 0.3; }
          40% { opacity: 1; }
          100% { transform: translateY(10px); opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export interface MoonModalsProps {
  novaDialogue: MoonDialogueState | null;
  onDismissDialogue: () => void;
  activeRelic: RelicDef | null;
  onRelicLogged: (relicId: string) => void;
  onCloseRelicGame: () => void;
  showEarthrise: boolean;
  onEarthriseContinue: () => void;
  reduceMotion: boolean;
  isNovaChatOpen: boolean;
  onCloseNovaChat: () => void;
  buildMoonContext: () => MoonGameContext;
}

export const MoonModals: React.FC<MoonModalsProps> = ({
  novaDialogue,
  onDismissDialogue,
  activeRelic,
  onRelicLogged,
  onCloseRelicGame,
  showEarthrise,
  onEarthriseContinue,
  reduceMotion,
  isNovaChatOpen,
  onCloseNovaChat,
  buildMoonContext,
}) => {
  return (
    <>
      {novaDialogue && (
        <div className="absolute bottom-20 left-4 right-4 max-w-xl mx-auto z-40 pointer-events-auto">
          <NovaDialogue
            text={novaDialogue.text}
            actionLabel={novaDialogue.actionLabel}
            onAction={novaDialogue.onAction}
            onDismiss={onDismissDialogue}
          />
        </div>
      )}

      {activeRelic && activeRelic.id === 'moon_luna9' && (
        <LunaSoftLandingGame
          onSuccess={() => onRelicLogged(activeRelic.id)}
          onClose={onCloseRelicGame}
        />
      )}

      {activeRelic && activeRelic.id === 'moon_apollo11' && (
        <ApolloLaserPingGame
          onSuccess={() => onRelicLogged(activeRelic.id)}
          onClose={onCloseRelicGame}
        />
      )}

      {activeRelic && activeRelic.id === 'moon_lunokhod1' && (
        <LunokhodLostRoverGame
          onSuccess={() => onRelicLogged(activeRelic.id)}
          onClose={onCloseRelicGame}
        />
      )}

      {showEarthrise && <EarthrisePanel onContinue={onEarthriseContinue} reduceMotion={reduceMotion} />}

      <NovaChatModal
        isOpen={isNovaChatOpen}
        onClose={() => {
          sound.playClick();
          onCloseNovaChat();
        }}
        location="moon"
        getGameContext={buildMoonContext}
      />
    </>
  );
};
