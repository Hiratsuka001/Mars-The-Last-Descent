import { describe, expect, it } from 'vitest';
import {
  calculateSeismicResonance,
  evaluateApolloLrvStars,
  evaluateBlueberryStars,
  evaluateDeepSpaceDishStars,
  evaluatePhoenixIceStars,
  evaluateSojournerStars,
  evaluateSpiritWheelStars,
  evaluateSurveyorSalvageStars,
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

describe('Extracted mini-game star rules', () => {
  it('Apollo LRV: needs all samples for 2+, plus <=1 rock hit and a jump for 3', () => {
    expect(evaluateApolloLrvStars(4, 4, 1, 1)).toBe(3);
    expect(evaluateApolloLrvStars(4, 4, 2, 1)).toBe(2);
    expect(evaluateApolloLrvStars(4, 4, 0, 0)).toBe(2);
    expect(evaluateApolloLrvStars(3, 4, 0, 3)).toBe(1);
  });

  it('Deep Space Dish: 3 for no flare hits with combo 3+, 2 for <=1 hit', () => {
    expect(evaluateDeepSpaceDishStars(0, 3)).toBe(3);
    expect(evaluateDeepSpaceDishStars(0, 2)).toBe(2);
    expect(evaluateDeepSpaceDishStars(1, 5)).toBe(2);
    expect(evaluateDeepSpaceDishStars(2, 5)).toBe(1);
  });

  it('Phoenix Ice Dig: 3 for no rock hits with >=0.5 time left, 2 for <=1 hit', () => {
    expect(evaluatePhoenixIceStars(0, 0.5)).toBe(3);
    expect(evaluatePhoenixIceStars(0, 0.49)).toBe(2);
    expect(evaluatePhoenixIceStars(1, 0.9)).toBe(2);
    expect(evaluatePhoenixIceStars(2, 0.9)).toBe(1);
  });

  it('Spirit Wheel: 3 for 7+ silica and <=1 bog, 2 for 4+ silica', () => {
    expect(evaluateSpiritWheelStars(7, 1)).toBe(3);
    expect(evaluateSpiritWheelStars(8, 2)).toBe(2);
    expect(evaluateSpiritWheelStars(4, 0)).toBe(2);
    expect(evaluateSpiritWheelStars(3, 0)).toBe(1);
  });

  it('Surveyor Salvage: 3 for 1200+ points or combo 4+, 2 with 10+ s left', () => {
    expect(evaluateSurveyorSalvageStars(1200, 0, 0)).toBe(3);
    expect(evaluateSurveyorSalvageStars(900, 4, 0)).toBe(3);
    expect(evaluateSurveyorSalvageStars(900, 3, 10)).toBe(2);
    expect(evaluateSurveyorSalvageStars(900, 3, 9.9)).toBe(1);
  });

  it('Sojourner: 1 after 2+ attempts or with assist; 2 for >8 commands or exactly 1 attempt', () => {
    expect(evaluateSojournerStars(0, 8, false)).toBe(3);
    expect(evaluateSojournerStars(0, 9, false)).toBe(2);
    expect(evaluateSojournerStars(1, 5, false)).toBe(2);
    expect(evaluateSojournerStars(2, 5, false)).toBe(1);
    expect(evaluateSojournerStars(0, 5, true)).toBe(1);
  });

  it('Opportunity Blueberry: 1 with assist/2+ mistakes/over 30 s; 2 for 1 mistake or no gold berry', () => {
    expect(evaluateBlueberryStars(false, 0, 20, true)).toBe(3);
    expect(evaluateBlueberryStars(false, 0, 20, false)).toBe(2);
    expect(evaluateBlueberryStars(false, 1, 20, true)).toBe(2);
    expect(evaluateBlueberryStars(false, 2, 20, true)).toBe(1);
    expect(evaluateBlueberryStars(false, 0, 30.1, true)).toBe(1);
    expect(evaluateBlueberryStars(true, 0, 5, true)).toBe(1);
  });
});
