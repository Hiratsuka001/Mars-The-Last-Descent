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

/**
 * Apollo LRV Grand Prix: 3 stars for all samples, at most 1 rock hit and at least 1 jump;
 * 2 stars for all samples; otherwise 1.
 */
export function evaluateApolloLrvStars(
  collectedCount: number,
  totalSamples: number,
  rockHits: number,
  jumpCount: number,
): MiniGameStars {
  if (collectedCount >= totalSamples && rockHits <= 1 && jumpCount >= 1) return 3;
  if (collectedCount >= totalSamples) return 2;
  return 1;
}

/**
 * Deep Space Dish: 3 stars for no solar-flare hits and a combo of 3+; 2 stars for at most 1 hit.
 */
export function evaluateDeepSpaceDishStars(flareHits: number, combo: number): MiniGameStars {
  if (flareHits === 0 && combo >= 3) return 3;
  if (flareHits <= 1) return 2;
  return 1;
}

/**
 * Phoenix Ice Dig: 3 stars for no rock hits with at least 0.5 of sublimation time left;
 * 2 stars for at most 1 rock hit.
 */
export function evaluatePhoenixIceStars(rockHits: number, sublimationRemaining: number): MiniGameStars {
  if (rockHits === 0 && sublimationRemaining >= 0.5) return 3;
  if (rockHits <= 1) return 2;
  return 1;
}

/**
 * Spirit Wheel: 3 stars for 7+ silica and at most 1 sand bog; 2 stars for 4+ silica.
 */
export function evaluateSpiritWheelStars(silicaCount: number, sandBogs: number): MiniGameStars {
  if (silicaCount >= 7 && sandBogs <= 1) return 3;
  if (silicaCount >= 4) return 2;
  return 1;
}

/**
 * Surveyor Salvage: 3 stars for a score of 1200+ or a combo of 4+; 2 stars with 10+ seconds left.
 */
export function evaluateSurveyorSalvageStars(
  score: number,
  combo: number,
  secondsRemaining: number,
  threeStarScore = 1200,
): MiniGameStars {
  if (score >= threeStarScore || combo >= 4) return 3;
  if (secondsRemaining >= 10) return 2;
  return 1;
}

/**
 * Sojourner route programming: 1 star after a failed attempt or with assist;
 * 2 stars for a route longer than 8 commands (or exactly 1 prior attempt); otherwise 3.
 */
export function evaluateSojournerStars(
  attempts: number,
  commandCount: number,
  assistActive: boolean,
): MiniGameStars {
  if (attempts > 1 || assistActive) return 1;
  if (commandCount > 8 || attempts === 1) return 2;
  return 3;
}

/**
 * Opportunity Blueberry Lab: 1 star with assist, 2+ mistakes or over 30 s;
 * 2 stars for exactly 1 mistake or missing the gold berry; otherwise 3.
 */
export function evaluateBlueberryStars(
  assistActive: boolean,
  mistakes: number,
  elapsedSec: number,
  goldBerryCaught: boolean,
): MiniGameStars {
  if (assistActive || mistakes >= 2 || elapsedSec > 30) return 1;
  if (mistakes === 1 || !goldBerryCaught) return 2;
  return 3;
}
