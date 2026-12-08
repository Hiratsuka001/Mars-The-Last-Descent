/**
 * Pure win-condition and scoring rules extracted from mini-game components
 * so both the React components and unit tests share one source of truth.
 */

export type MiniGameStars = 1 | 2 | 3;

/**
 * Luna 9 Soft Landing star evaluation based on touchdown vertical speed.
 */
export function evaluateLunaTouchdownStars(
  touchSpeed: number,
  safeSpeedLimit: number,
  mediumSpeedMax = 7.0,
): MiniGameStars {
  if (touchSpeed <= safeSpeedLimit) return 3;
  if (touchSpeed <= mediumSpeedMax) return 2;
  return 1;
}

/**
 * InSight Seismometer resonance calculation and lock-in star evaluation.
 */
export function calculateSeismicResonance(
  frequency: number,
  domeLowered: boolean,
  targetFreq = 50,
): { resonance: number; isOptimal: boolean } {
  const freqDist = Math.abs(frequency - targetFreq);
  const freqClarity = Math.max(0, 1 - freqDist / 35);
  const domeFactor = domeLowered ? 1.0 : 0.25;
  const rawResonance = Math.round(freqClarity * 100 * domeFactor);
  const resonance = Math.max(0, Math.min(100, rawResonance));
  return {
    resonance,
    isOptimal: resonance >= 85,
  };
}

export function evaluateSeismicStars(
  elapsedSec: number,
  mistakes: number,
  assistActive: boolean,
): MiniGameStars {
  if (assistActive || mistakes >= 2 || elapsedSec > 30) {
    return 1;
  }
  if (mistakes === 1 || elapsedSec > 15) {
    return 2;
  }
  return 3;
}

/**
 * Lunokhod 1 Lost Rover grid scan star evaluation.
 */
export function evaluateLunokhodStars(
  scansCount: number,
  assistActive: boolean,
): MiniGameStars {
  const limit3 = assistActive ? 5 : 4;
  const limit2 = assistActive ? 8 : 7;
  if (scansCount <= limit3) return 3;
  if (scansCount <= limit2) return 2;
  return 1;
}

/**
 * Apollo 11 Laser Retroreflector ping star evaluation by reticle distance to target.
 */
export function evaluateApolloLaserStars(
  distancePx: number,
  innerRadiusPx: number,
  outerRadiusPx: number,
): MiniGameStars {
  if (distancePx <= innerRadiusPx) return 3;
  if (distancePx <= outerRadiusPx) return 2;
  return 1;
}
