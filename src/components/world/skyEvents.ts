import { GAME_CONSTANTS } from '../../data/gameFacts';
import { SeededRNG } from '../../world/noise';

/**
 * Sky and sol events: each sol may have a twist (calm, bright or clear), a Phobos transit
 * crossing the Sun, and every evening has a blue sunset. Pure logic only: no React, no canvas.
 */

export type SolTwist = 'normal' | 'calm' | 'bright' | 'clear';

export interface SolPlan {
  sol: number;
  twist: SolTwist;
  /** Time of day (sol fraction) the Phobos transit starts, or null for none this sol. */
  transitAt: number | null;
}

/** Same seed and sol, same plan: every player on a seed sees the same sky. */
export function getSolPlan(seed: string, sol: number): SolPlan {
  const cfg = GAME_CONSTANTS.SKY;
  // The first sol is always ordinary, so new players learn the basics first
  if (sol <= 1) return { sol, twist: 'normal', transitAt: null };
  const rng = new SeededRNG(`${seed}_sky_${sol}`);
  const r = rng.next();
  let twist: SolTwist = 'normal';
  if (r < cfg.CALM_CHANCE) twist = 'calm';
  else if (r < cfg.CALM_CHANCE + cfg.BRIGHT_CHANCE) twist = 'bright';
  else if (r < cfg.CALM_CHANCE + cfg.BRIGHT_CHANCE + cfg.CLEAR_CHANCE) twist = 'clear';
  const hasTransit = twist === 'clear' || rng.next() < cfg.TRANSIT_CHANCE;
  // Mid-morning to early afternoon: well inside one sol (a sol's number changes near 0.35)
  const transitAt = hasTransit ? 0.4 + rng.next() * 0.18 : null;
  return { sol, twist, transitAt };
}

const transitLength = (): number => GAME_CONSTANTS.SKY.TRANSIT_DURATION_S / GAME_CONSTANTS.SOL.REAL_SECONDS;

/** 0..1 through the transit, or null when Phobos is not crossing the Sun. */
export function getTransitProgress(plan: SolPlan, solTime: number): number | null {
  if (plan.transitAt === null) return null;
  const p = (solTime - plan.transitAt) / transitLength();
  return p >= 0 && p < 1 ? p : null;
}

/** How much the transit dims the daylight (a gentle dip, deepest mid-transit). */
export function getTransitDimming(plan: SolPlan, solTime: number): number {
  const p = getTransitProgress(plan, solTime);
  return p === null ? 0 : Math.sin(p * Math.PI) * 0.22;
}

export function isBlueHour(solTime: number): boolean {
  return solTime >= GAME_CONSTANTS.SKY.BLUE_HOUR_START && solTime < GAME_CONSTANTS.SKY.BLUE_HOUR_END;
}

/** 0..1 strength of the blue sunset glow (peaks mid blue hour). */
export function getBlueHourStrength(solTime: number): number {
  const { BLUE_HOUR_START: a, BLUE_HOUR_END: b } = GAME_CONSTANTS.SKY;
  if (solTime < a || solTime >= b) return 0;
  return Math.sin(((solTime - a) / (b - a)) * Math.PI);
}

export type VistaBonusReason = 'blue_hour' | 'clear_sol';

/** Extra RP for a vista photo taken at the blue sunset or on a clear sol (they stack). */
export function getVistaPhotoBonus(plan: SolPlan, solTime: number): { rp: number; reasons: VistaBonusReason[] } {
  const cfg = GAME_CONSTANTS.SKY;
  const reasons: VistaBonusReason[] = [];
  let rp = 0;
  if (isBlueHour(solTime)) {
    rp += cfg.BLUE_HOUR_BONUS_RP;
    reasons.push('blue_hour');
  }
  if (plan.twist === 'clear') {
    rp += cfg.CLEAR_SOL_VISTA_BONUS_RP;
    reasons.push('clear_sol');
  }
  return { rp, reasons };
}

/** On a calm sol no dust storm begins: a due storm waits until a later sol. */
export const shouldHoldStorm = (plan: SolPlan): boolean => plan.twist === 'calm';

export function getRoverRechargeMult(plan: SolPlan): number {
  return plan.twist === 'bright' ? GAME_CONSTANTS.SKY.BRIGHT_RECHARGE_MULT : 1;
}

export const SOL_TWIST_INFO: Record<SolTwist, { label: string; icon: string; announce: string }> = {
  normal: { label: 'Ordinary sol', icon: '', announce: '' },
  calm: {
    label: 'Calm sol: no new dust storms today',
    icon: '🍃',
    announce: 'Calm sol! The winds are low, so no new dust storm will start today. Good day to travel far.',
  },
  bright: {
    label: 'Bright sol: rover charges twice as fast, more dust devils',
    icon: '☀️',
    announce: 'Bright sol! Strong sunlight charges the rover twice as fast, and the hot ground stirs up dust devils.',
  },
  clear: {
    label: 'Clear sol: vista photos +1 RP, Phobos crosses the Sun',
    icon: '🔭',
    announce: 'Clear sol! The air is unusually clean: vista photos are worth extra today, and Phobos will cross the Sun.',
  },
};

/** Sols on which the Phobos transit was already photographed (one photo per transit). */
export function sanitizePhobosPhotoSols(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<number>();
  for (const v of raw) {
    if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v < 1e6) out.add(v);
  }
  return [...out].sort((a, b) => a - b).slice(-30);
}

/** HUD for sky events: the sol's twist, the Phobos transit and the blue sunset. */
export interface SkyHudState {
  twist: SolTwist;
  /**
   * While Phobos crosses the Sun: 'available' when [E] takes the photo right now, 'blocked' when it
   * can't (dust storm, flying the drone), 'done' once today's photo is taken.
   */
  transit: 'none' | 'available' | 'blocked' | 'done';
  /** 0..1 through the transit, in 5% steps (for the little sun diagram). */
  transitProgress: number;
  blueHour: boolean;
}

export const INITIAL_SKY_HUD: SkyHudState = { twist: 'normal', transit: 'none', transitProgress: 0, blueHour: false };

export const skyHudKey = (h: SkyHudState): string => `${h.twist}|${h.transit}|${h.transitProgress}|${h.blueHour}`;
