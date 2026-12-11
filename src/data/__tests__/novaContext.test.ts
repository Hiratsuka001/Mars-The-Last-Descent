import { describe, expect, it } from 'vitest';
import {
  describeActiveQuests,
  pushNovaEvent,
  clearNovaEvents,
  formatRecentEventsBlock,
  formatGameStateBlock,
} from '../novaContext';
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

describe('Phase 1 & Phase 2 NOVA events and mystery signal state formatting', () => {
  it('formats drone_launched, rock_analysed, signal_level_changed, and final_site_found events', () => {
    clearNovaEvents();
    pushNovaEvent({ atPlaySeconds: 12, type: 'drone_launched' });
    pushNovaEvent({ atPlaySeconds: 25, type: 'rock_analysed', detail: 'Basalt Core' });
    pushNovaEvent({ atPlaySeconds: 40, type: 'signal_level_changed', detail: 'Receiver tier 4/4' });
    pushNovaEvent({ atPlaySeconds: 60, type: 'final_site_found', detail: 'Ares-IV Precursor Homing Beacon (+6 RP)' });
    pushNovaEvent({ atPlaySeconds: 70, type: 'rover_boarded' });
    pushNovaEvent({ atPlaySeconds: 85, type: 'rover_depleted' });

    const block = formatRecentEventsBlock(6);
    expect(block).toContain('launched scout drone');
    expect(block).toContain('analysed specimen Basalt Core');
    expect(block).toContain('mystery signal upgraded Receiver tier 4/4');
    expect(block).toContain('discovered precursor beacon site Ares-IV Precursor Homing Beacon (+6 RP)');
    expect(block).toContain('boarded Mars LRV rover');
    expect(block).toContain('Mars rover battery depleted (recharges parked in daylight)');
    clearNovaEvents();
  });

  it('renders mystery_signal and mars_rover status in game state block', () => {
    const baseMars = {
      location: 'mars' as const,
      solNumber: 2,
      clock: '14:20',
      isNight: false,
      biome: 'rocky' as const,
      collectedPartIds: [],
      completedEquipmentIds: [],
      collectedSampleIds: [],
      discoveredLandmarkIds: [],
      canyonSounded: false,
      upgrades: { jetpack: 0, scan: 0, minimap: 0 },
      sprintEnergy: 100,
      sonarCooldownS: 0,
      moraleBoostS: 0,
      isShipRepaired: false,
    };

    const locked = formatGameStateBlock({
      ...baseMars,
      researchPoints: 5,
      signalStrengthPct: 100,
      signalDirection: 'NE',
      signalDistanceTiles: 94,
      mysterySiteDiscovered: false,
    });
    expect(locked).toContain('mystery_signal: 100% bearing NE (94m)');

    const decoded = formatGameStateBlock({
      ...baseMars,
      researchPoints: 11,
      mysterySiteDiscovered: true,
      novaBond: 82,
      novaBehaviour: 'fetching_out',
      oxygenPct: 45,
      relaxedMode: false,
      upgrades: { jetpack: 0, scan: 0, minimap: 0, o2Tank: 1 },
    });
    expect(decoded).toContain('mystery_signal: decoded (Ares-IV Precursor Beacon found)');
    expect(decoded).toContain('nova_partner: bond 82/100 (fetching_out)');
    expect(decoded).toContain('suit_oxygen: 45% (O2 tank L1)');

    clearNovaEvents();
    pushNovaEvent({ atPlaySeconds: 90, type: 'oxygen_low', detail: '28% O2' });
    pushNovaEvent({ atPlaySeconds: 120, type: 'oxygen_depleted' });
    const o2Events = formatRecentEventsBlock(2);
    expect(o2Events).toContain('suit oxygen low (28% O2)');
    expect(o2Events).toContain('suit oxygen depleted');
    clearNovaEvents();
  });
});
