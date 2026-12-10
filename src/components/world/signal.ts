import { SIGNAL_LOCK_WRECKS_REQUIRED } from '../../data/mysterySignal';

export type SignalCompassDir = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export type SignalTier = 0 | 1 | 2 | 3 | 4;

export interface SignalStatusSnapshot {
  tier: SignalTier;
  strengthPct: number;
  bars: number; // 1..5
  locked: boolean;
  discovered: boolean;
  direction?: SignalCompassDir;
  distTiles?: number;
  hudLabel: string;
  hintLine: string;
}

const DIRS_CLOCKWISE: readonly SignalCompassDir[] = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];

const STRENGTH_BY_WRECKS = [12, 24, 38, 52, 66, 82, 100, 100, 100] as const;

export const SIGNAL_TIER_NOVA_LINES: Record<Exclude<SignalTier, 0>, string> = {
  1: 'Wreck receiver boost! I can narrow that repeating 401.5 MHz signal to a broad quadrant now.',
  2: 'Signal clearing up—multi-probe array gives us an 8-wind sector bearing on the unknown pulse.',
  3: 'Signal at 82%! Salvage one more wreck and I can triangulate the exact mystery site coordinates.',
  4: 'SIGNAL LOCKED at 100%! Follow the violet SIGNAL marker beyond the outer wreck ring whenever you want.',
};

export function getCompassDirection(dx: number, dy: number): SignalCompassDir {
  const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
  return DIRS_CLOCKWISE[Math.round(deg / 45) % 8];
}

export function getSignalTier(completedWrecksCount: number): SignalTier {
  if (completedWrecksCount >= SIGNAL_LOCK_WRECKS_REQUIRED) return 4;
  if (completedWrecksCount >= 5) return 3;
  if (completedWrecksCount >= 3) return 2;
  if (completedWrecksCount >= 1) return 1;
  return 0;
}

/**
 * Computes pure Mystery Signal receiver strength, compass fuzziness tier, and HUD display text.
 */
export function computeSignalStatus(
  completedWrecksCount: number,
  discovered: boolean,
  playerTileX: number,
  playerTileY: number,
  siteTileX: number,
  siteTileY: number,
): SignalStatusSnapshot {
  const clamped = Math.max(0, Math.min(8, Math.floor(completedWrecksCount)));
  const tier = getSignalTier(clamped);
  const strengthPct = discovered ? 100 : STRENGTH_BY_WRECKS[clamped];
  const bars = discovered || tier === 4 ? 5 : tier === 3 ? 4 : tier === 2 ? 3 : tier === 1 ? 2 : 1;
  const locked = clamped >= SIGNAL_LOCK_WRECKS_REQUIRED;

  const dx = siteTileX - playerTileX;
  const dy = siteTileY - playerTileY;
  const distTiles = Math.round(Math.hypot(dx, dy));
  const exactDir = getCompassDirection(dx, dy);

  if (discovered) {
    return {
      tier: 4,
      strengthPct: 100,
      bars: 5,
      locked: true,
      discovered: true,
      direction: exactDir,
      distTiles,
      hudLabel: 'DECODED',
      hintLine: 'Ares-IV precursor transponder archived in Field Sites Codex.',
    };
  }

  if (locked) {
    return {
      tier,
      strengthPct,
      bars,
      locked: true,
      discovered: false,
      direction: exactDir,
      distTiles,
      hudLabel: `${distTiles}m ${exactDir}`,
      hintLine: `401.5 MHz lock established: ${distTiles} tiles ${exactDir} (beyond outer wreck ring).`,
    };
  }

  if (tier === 3) {
    return {
      tier,
      strengthPct,
      bars,
      locked: false,
      discovered: false,
      direction: exactDir,
      hudLabel: `${exactDir} (1 MORE)`,
      hintLine: `Bearing ~${exactDir}. Salvage 1 more wreck (${clamped}/${SIGNAL_LOCK_WRECKS_REQUIRED}) for distance lock.`,
    };
  }

  if (tier === 2) {
    return {
      tier,
      strengthPct,
      bars,
      locked: false,
      discovered: false,
      direction: exactDir,
      hudLabel: `${exactDir} SECTOR`,
      hintLine: `Coarse ~${exactDir} sector bearing. More wrecks boost receiver clarity (${clamped}/${SIGNAL_LOCK_WRECKS_REQUIRED}).`,
    };
  }

  if (tier === 1) {
    // Broad quadrant hint (diagonal NE/SE/SW/NW even if cardinal)
    const quadY = dy < 0 ? 'N' : 'S';
    const quadX = dx >= 0 ? 'E' : 'W';
    const quadDir = `${quadY}${quadX}` as SignalCompassDir;
    return {
      tier,
      strengthPct,
      bars,
      locked: false,
      discovered: false,
      direction: quadDir,
      hudLabel: `${quadDir} QUAD`,
      hintLine: `Weak pulse from ~${quadDir} hemisphere. Salvage wrecks to focus (${clamped}/${SIGNAL_LOCK_WRECKS_REQUIRED}).`,
    };
  }

  return {
    tier: 0,
    strengthPct,
    bars: 1,
    locked: false,
    discovered: false,
    hudLabel: 'STATIC',
    hintLine: `Faint 401.5 MHz pulse in static. Salvage wrecks to boost receiver (0/${SIGNAL_LOCK_WRECKS_REQUIRED}).`,
  };
}
