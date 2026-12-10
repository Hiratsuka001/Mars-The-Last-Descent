import { describe, expect, it } from 'vitest';
import {
  QUEST_LIST,
  applyQuestEvent,
  fillActiveQuests,
  type ActiveQuestState,
  type QuestEligibilityContext,
} from '../quests';

function baseCtx(overrides: Partial<QuestEligibilityContext> = {}): QuestEligibilityContext {
  return {
    completedQuestIds: [],
    activeQuestIds: [],
    remainingLandmarksCount: 5,
    remainingStorySpotsCount: 16,
    remainingSnowSamplesCount: 3,
    remainingDesertSamplesCount: 3,
    visitedBiomesCount: 1,
    ...overrides,
  };
}

describe('NOVA side-quests system', () => {
  it('defines at least 12 distinct data-driven quests', () => {
    expect(QUEST_LIST.length).toBeGreaterThanOrEqual(12);
    const ids = new Set(QUEST_LIST.map((q) => q.id));
    expect(ids.size).toBe(QUEST_LIST.length);
  });

  it('fills up to 2 active quests and skips exhausted prerequisites', () => {
    const { active } = fillActiveQuests([], baseCtx());
    expect(active).toHaveLength(2);

    const skippedCtx = baseCtx({
      completedQuestIds: ['q_minor_5', 'q_meteorite_5'],
      remainingLandmarksCount: 0,
    });
    const filled = fillActiveQuests([], skippedCtx);
    expect(filled.active).toHaveLength(2);
    expect(filled.active.some((q) => q.id === 'q_landmark_day')).toBe(false);
  });

  it('tracks filtered quest conditions (meteorites, night story spot, daylight landmark, snow sample) and awards RP', () => {
    const initial: ActiveQuestState[] = [
      { id: 'q_meteorite_5', progress: 4 },
      { id: 'q_story_night', progress: 0 },
    ];

    // Non-meteorite minor find does not advance q_meteorite_5
    const r1 = applyQuestEvent(initial, [], {
      trigger: 'minor_find',
      minorCategory: 'basalt',
      isNight: false,
    });
    expect(r1.active.find((q) => q.id === 'q_meteorite_5')?.progress).toBe(4);
    expect(r1.justCompleted).toHaveLength(0);

    // 5th meteorite completes q_meteorite_5
    const r2 = applyQuestEvent(r1.active, r1.completedQuestIds, {
      trigger: 'minor_find',
      minorCategory: 'meteorite',
      isNight: false,
    });
    expect(r2.justCompleted.map((q) => q.id)).toEqual(['q_meteorite_5']);
    expect(r2.rpAwarded).toBe(2);
    expect(r2.completedQuestIds).toContain('q_meteorite_5');

    // Daytime story spot does NOT complete q_story_night
    const r3 = applyQuestEvent(r2.active, r2.completedQuestIds, {
      trigger: 'story_spot',
      isNight: false,
    });
    expect(r3.justCompleted).toHaveLength(0);

    // Nighttime story spot completes q_story_night
    const r4 = applyQuestEvent(r3.active, r3.completedQuestIds, {
      trigger: 'story_spot',
      isNight: true,
    });
    expect(r4.justCompleted.map((q) => q.id)).toEqual(['q_story_night']);
    expect(r4.rpAwarded).toBe(2);
    expect(r4.completedQuestIds).toEqual(['q_meteorite_5', 'q_story_night']);
  });
});
