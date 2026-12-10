import React from 'react';
import { SHIP_PARTS } from '../data/equipment';
import { Wrench } from 'lucide-react';

interface PartsHUDProps {
  collectedPartIds: string[];
  /** Smaller layout for phone screens: no "PARTS:" label, smaller slots and padding. */
  compact?: boolean;
}

export const PartsHUD: React.FC<PartsHUDProps> = ({ collectedPartIds, compact = false }) => {
  const allParts = Object.values(SHIP_PARTS);
  const count = collectedPartIds.length;
  const total = allParts.length;

  return (
    <div
      data-testid="parts-hud"
      className={`flex items-center rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 font-mono shadow-lg pointer-events-auto ${
        compact ? 'gap-1.5 px-2 py-1 text-[10px]' : 'gap-3 p-2 px-3 text-xs'
      }`}
    >
      <div className={`flex items-center text-cyan-400 font-bold ${compact ? 'gap-1' : 'gap-1.5'}`}>
        <Wrench className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        {!compact && <span>PARTS:</span>}
        <span className={count >= 5 ? 'text-emerald-400' : 'text-amber-400'} aria-label={`Ship parts ${count} of ${total}`}>
          {count}/{total}
        </span>
      </div>

      <div className={`flex items-center ${compact ? 'gap-0.5' : 'gap-1'}`}>
        {allParts.map((part) => {
          const isCollected = collectedPartIds.includes(part.id);
          return (
            <div
              key={part.id}
              title={`${part.name}: ${isCollected ? 'Acquired' : 'Missing'}`}
              className={`rounded flex items-center justify-center border transition-all ${compact ? 'w-3.5 h-3.5' : 'w-5 h-5'} ${
                isCollected
                  ? 'border-cyan-400 bg-cyan-950/60 text-cyan-300 shadow-[0_0_8px_rgba(6,182,212,0.4)]'
                  : 'border-slate-800 bg-slate-900/40 text-slate-700'
              }`}
            >
              <div className={`rounded-full ${compact ? 'w-1.5 h-1.5' : 'w-2 h-2'} ${isCollected ? 'bg-cyan-400' : 'bg-slate-700'}`} />
            </div>
          );
        })}
      </div>
    </div>
  );
};
