import { describe, expect, it } from 'vitest';
import {
  ALL_MINOR_ANALYSIS_CATEGORIES,
  ALL_SAMPLE_ANALYSIS_IDS,
  canAnalyseMinorCategory,
  canAnalyseSample,
  getTotalRockAnalysisCost,
  isMinorCategoryCollectedForAnalysis,
  isSampleCollectedForAnalysis,
  MINOR_CATEGORY_ANALYSES,
  SAMPLE_ANALYSES,
} from '../rockAnalysis';
import { getTotalTerminalUpgradeCost } from '../upgrades';

describe('rock analysis data & unlock rules', () => {
  it('covers all 6 samples and 8 minor-find categories with accurate RP totals', () => {
    expect(ALL_SAMPLE_ANALYSIS_IDS).toHaveLength(6);
    expect(ALL_MINOR_ANALYSIS_CATEGORIES).toHaveLength(8);
    expect(getTotalRockAnalysisCost()).toBe(60);
    // Combined total sink across Ship Terminal (228) + Codex Rock Analyser (60) = 288 RP (~3x thorough earn)
    expect(getTotalTerminalUpgradeCost() + getTotalRockAnalysisCost()).toBe(288);
  });

  it('requires rockAnalyser upgrade, collected item, sufficient RP, and avoids re-analysing', () => {
    const sampleId = 'sample_hematite_blueberry';
    const cost = SAMPLE_ANALYSES[sampleId].costRp;

    expect(isSampleCollectedForAnalysis(sampleId, [`${sampleId}_0`])).toBe(true);
    expect(canAnalyseSample(sampleId, { rockAnalyser: 0 }, 20, [`${sampleId}_0`], [])).toBe(false);
    expect(canAnalyseSample(sampleId, { rockAnalyser: 1 }, 20, [], [])).toBe(false);
    expect(canAnalyseSample(sampleId, { rockAnalyser: 1 }, cost - 1, [`${sampleId}_0`], [])).toBe(false);
    expect(canAnalyseSample(sampleId, { rockAnalyser: 1 }, cost, [`${sampleId}_0`], [])).toBe(true);
    expect(canAnalyseSample(sampleId, { rockAnalyser: 1 }, 20, [`${sampleId}_0`], [sampleId])).toBe(false);
  });

  it('enforces minor-find category unlock and legacy save fallback safely', () => {
    const cat = 'meteorite';
    const cost = MINOR_CATEGORY_ANALYSES[cat].costRp;

    expect(isMinorCategoryCollectedForAnalysis(cat, [], 0)).toBe(false);
    expect(isMinorCategoryCollectedForAnalysis(cat, ['basalt'], 1)).toBe(false);
    expect(isMinorCategoryCollectedForAnalysis(cat, [], 2)).toBe(true); // Legacy save fallback
    expect(canAnalyseMinorCategory(cat, { rockAnalyser: 1 }, cost, ['meteorite'], 1, [])).toBe(true);
    expect(canAnalyseMinorCategory(cat, { rockAnalyser: 1 }, cost - 1, ['meteorite'], 1, [])).toBe(false);
    expect(canAnalyseMinorCategory(cat, { rockAnalyser: 1 }, 20, ['meteorite'], 1, ['meteorite'])).toBe(false);
  });
});
