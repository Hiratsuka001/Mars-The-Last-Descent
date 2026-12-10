import React, { useCallback, useEffect, useRef, useState } from 'react';
import { isReduceMotionEnabled } from '../systems/saveManager';
import { JOYSTICK_DEADZONE_RATIO, computeJoystickAxes } from '../systems/useDirectionalInput';

export const JOYSTICK_BASE_SIZE_PX = 124;
export const JOYSTICK_KNOB_SIZE_PX = 48;
export const JOYSTICK_MAX_TRAVEL_PX = 40;

export interface VirtualJoystickProps {
  onStickMove: (x: number, y: number, isPointerActive?: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Pointer-captured analog virtual joystick for mobile open-world exploration.
 * Tracks a single active pointer at a time so other fingers can press action buttons simultaneously.
 */
export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onStickMove,
  disabled = false,
  className = '',
}) => {
  const activePointerIdRef = useRef<number | null>(null);
  const baseRef = useRef<HTMLDivElement | null>(null);
  const onStickMoveRef = useRef(onStickMove);
  useEffect(() => {
    onStickMoveRef.current = onStickMove;
  }, [onStickMove]);

  const [isActive, setIsActive] = useState(false);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const reduceMotion = isReduceMotionEnabled();

  const updateFromClientPos = useCallback((clientX: number, clientY: number) => {
    const baseEl = baseRef.current;
    if (!baseEl) return;
    const rect = baseEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, JOYSTICK_MAX_TRAVEL_PX);
    const scale = dist > 0 ? clampedDist / dist : 0;

    setKnobOffset({
      x: Math.round(dx * scale * 10) / 10,
      y: Math.round(dy * scale * 10) / 10,
    });

    const axes = computeJoystickAxes(dx, dy, JOYSTICK_MAX_TRAVEL_PX, JOYSTICK_DEADZONE_RATIO);
    onStickMoveRef.current(axes.x, axes.y, true);
  }, []);

  const releaseStick = useCallback(() => {
    activePointerIdRef.current = null;
    setIsActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onStickMoveRef.current(0, 0, false);
  }, []);

  useEffect(() => {
    if (disabled && activePointerIdRef.current !== null) {
      releaseStick();
    }
  }, [disabled, releaseStick]);

  useEffect(() => {
    return () => {
      onStickMoveRef.current(0, 0, false);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    // Track only the first finger on the stick so right-thumb action taps never steal control
    if (activePointerIdRef.current !== null) return;
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    setIsActive(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerIdRef.current) return;
    e.preventDefault();
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerIdRef.current) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    releaseStick();
  };

  const handleLostCapture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerIdRef.current) return;
    releaseStick();
  };

  return (
    <div
      ref={baseRef}
      data-testid="virtual-joystick"
      role="application"
      aria-roledescription="virtual joystick"
      aria-label="Movement joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handleLostCapture}
      style={{ touchAction: 'none', width: JOYSTICK_BASE_SIZE_PX, height: JOYSTICK_BASE_SIZE_PX }}
      className={`relative rounded-full touch-none select-none pointer-events-auto flex items-center justify-center backdrop-blur-sm border transition-colors ${
        isActive
          ? 'bg-cyan-950/55 border-cyan-400/80 shadow-[0_0_24px_rgba(6,182,212,0.35)]'
          : 'bg-slate-900/80 border-slate-700 shadow-[0_4px_18px_rgba(2,6,23,0.65)]'
      } ${className}`}
    >
      {/* Subtle inner dead-zone & travel boundary guide ring */}
      <div
        aria-hidden="true"
        className="absolute rounded-full border border-slate-700/60 pointer-events-none"
        style={{
          width: JOYSTICK_BASE_SIZE_PX - 26,
          height: JOYSTICK_BASE_SIZE_PX - 26,
        }}
      />

      {/* Cardinal orientation ticks */}
      <span aria-hidden="true" className="absolute top-1.5 text-[9px] font-bold text-slate-500 pointer-events-none">▲</span>
      <span aria-hidden="true" className="absolute bottom-1.5 text-[9px] font-bold text-slate-500 pointer-events-none">▼</span>
      <span aria-hidden="true" className="absolute left-2 text-[9px] font-bold text-slate-500 pointer-events-none">◀</span>
      <span aria-hidden="true" className="absolute right-2 text-[9px] font-bold text-slate-500 pointer-events-none">▶</span>

      {/* Movable thumb knob */}
      <div
        data-testid="virtual-joystick-knob"
        aria-hidden="true"
        style={{
          width: JOYSTICK_KNOB_SIZE_PX,
          height: JOYSTICK_KNOB_SIZE_PX,
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`rounded-full border-2 pointer-events-none flex items-center justify-center ${
          isActive || reduceMotion ? 'transition-none' : 'transition-transform duration-75 ease-out'
        } ${
          isActive
            ? 'bg-cyan-500/35 border-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.6)]'
            : 'bg-slate-800/95 border-slate-500/90 shadow-md'
        }`}
      >
        <div className={`w-3.5 h-3.5 rounded-full ${isActive ? 'bg-cyan-200' : 'bg-slate-400/70'}`} />
      </div>
    </div>
  );
};
