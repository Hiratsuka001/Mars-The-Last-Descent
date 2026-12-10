import { describe, expect, it } from 'vitest';
import { describeActiveQuests } from '../novaContext';
import { QUEST_DEFINITIONS } from '../quests';

describe('describeActiveQuests', () => {
  it('shows quest titles and goals instead of raw IDs', () => {
    const q = QUEST_DEFINITIONS.q_minor_5;
    const text = describeActiveQuests(['q_minor_5']);
    expect(text).toContain(q.title);
    expect(text).toContain(q.description);
    expect(text).not.toContain('q_minor_5');
  });

  it('skips unknown IDs and says "none" when nothing is left', () => {
    expect(describeActiveQuests(['not_a_quest'])).toBe('none');
    expect(describeActiveQuests(undefined)).toBe('none');
    expect(describeActiveQuests([])).toBe('none');
  });
});
