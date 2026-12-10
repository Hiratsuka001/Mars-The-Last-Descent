import { describe, it, expect } from 'vitest';
import {
  LOG_ENTRIES,
  ORDERED_LOGS,
  getLogForWreck,
  getLogForPart,
  deriveLogIdsFromParts,
} from '../logs';

describe('audio log trail', () => {
  it('defines 8 ordered logs with unique IDs and reactions under 8 words', () => {
    expect(ORDERED_LOGS).toHaveLength(8);
    expect(Object.keys(LOG_ENTRIES)).toHaveLength(8);

    ORDERED_LOGS.forEach((entry, idx) => {
      expect(entry.order).toBe(idx + 1);
      expect(getLogForWreck(entry.wreckId)?.id).toBe(entry.id);
      expect(getLogForPart(entry.partId)?.id).toBe(entry.id);
      const reactionWords = entry.reaction.trim().split(/\s+/).filter(Boolean);
      expect(reactionWords.length).toBeGreaterThan(0);
      expect(reactionWords.length).toBeLessThanOrEqual(8);
    });
  });

  it('preserves original core text and appends an exploration trail hint on every log', () => {
    expect(LOG_ENTRIES.eq_opportunity.text).toContain(
      'This rover worked for years beyond its plan. Lesson: keep going past the plan.',
    );
    expect(LOG_ENTRIES.eq_surveyor.text).toContain(
      "If you found all eight: the ship isn't the broken one, I am. Take me home anyway.",
    );

    for (const entry of ORDERED_LOGS) {
      expect(entry.text).toContain('Trail note:');
      const [, trailPart] = entry.text.split('Trail note:');
      expect(trailPart.trim().length).toBeGreaterThan(20);
    }
  });

  it('derives log IDs deterministically from collected part IDs', () => {
    expect(deriveLogIdsFromParts([])).toEqual([]);
    expect(deriveLogIdsFromParts(['part_drive_motor', 'part_solar_bus'])).toEqual([
      'log_sojourner',
      'log_opportunity',
    ]);
  });
});
