import { describe, expect, it } from 'vitest';
import {
  calculateSeismicResonance,
  evaluateApolloLaserStars,
  evaluateLunaTouchdownStars,
  evaluateLunokhodStars,
  evaluateSeismicStars,
} from '../miniGameRules';

describe('Mini-game win and star rules', () => {
  describe('Luna 9 Soft Landing', () => {
    it('awards 3 stars at or below safeSpeedLimit, 2 up to mediumSpeedMax, and 1 above', () => {
      expect(evaluateLunaTouchdownStars(2.1, 3.5, 7.0)).toBe(3);
      expect(evaluateLunaTouchdownStars(3.5, 3.5, 7.0)).toBe(3);
      expect(evaluateLunaTouchdownStars(5.0, 3.5, 7.0)).toBe(2);
      expect(evaluateLunaTouchdownStars(7.0, 3.5, 7.0)).toBe(2);
      expect(evaluateLunaTouchdownStars(7.1, 3.5, 7.0)).toBe(1);
    });
  });

  describe('InSight Seismic Calibration', () => {
    it('caps resonance when shield dome is open and reaches optimal when lowered near 50 Hz', () => {
      const openDome = calculateSeismicResonance(50, false, 50);
      expect(openDome.resonance).toBe(25);
      expect(openDome.isOptimal).toBe(false);

      const closedOffTarget = calculateSeismicResonance(20, true, 50);
      expect(closedOffTarget.isOptimal).toBe(false);

      const closedOnTarget = calculateSeismicResonance(50, true, 50);
      expect(closedOnTarget.resonance).toBe(100);
      expect(closedOnTarget.isOptimal).toBe(true);
    });

    it('awards stars based on elapsed time, mistakes, and assist mode', () => {
      expect(evaluateSeismicStars(10, 0, false)).toBe(3);
      expect(evaluateSeismicStars(20, 0, false)).toBe(2);
      expect(evaluateSeismicStars(10, 1, false)).toBe(2);
      expect(evaluateSeismicStars(35, 0, false)).toBe(1);
      expect(evaluateSeismicStars(10, 2, false)).toBe(1);
      expect(evaluateSeismicStars(5, 0, true)).toBe(1);
    });
  });

  describe('Lunokhod 1 Lost Rover', () => {
    it('awards 3/2/1 stars based on scan count and relaxes thresholds by 1 under assist', () => {
      expect(evaluateLunokhodStars(4, false)).toBe(3);
      expect(evaluateLunokhodStars(5, false)).toBe(2);
      expect(evaluateLunokhodStars(7, false)).toBe(2);
      expect(evaluateLunokhodStars(8, false)).toBe(1);

      expect(evaluateLunokhodStars(5, true)).toBe(3);
      expect(evaluateLunokhodStars(8, true)).toBe(2);
      expect(evaluateLunokhodStars(9, true)).toBe(1);
    });
  });

  describe('Apollo 11 Laser Retroreflector', () => {
    it('awards 3 stars inside inner ring, 2 inside outer ring, 1 outside', () => {
      expect(evaluateApolloLaserStars(4, 8, 20)).toBe(3);
      expect(evaluateApolloLaserStars(8, 8, 20)).toBe(3);
      expect(evaluateApolloLaserStars(15, 8, 20)).toBe(2);
      expect(evaluateApolloLaserStars(20, 8, 20)).toBe(2);
      expect(evaluateApolloLaserStars(25, 8, 20)).toBe(1);
    });
  });
});
