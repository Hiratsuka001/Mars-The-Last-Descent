/**
 * Story Logs Data: "Memory Fragments"
 * Nova wrote these notes on old probes while you recovered from the crash.
 * Fiction is strictly demarcated from real NASA mission history.
 */

export interface LogEntry {
  id: string;
  wreckId: string;
  partId: string;
  probeName: string;
  order: number;
  text: string;
  reaction: string;
}

export const LOG_ENTRIES: Record<string, LogEntry> = {
  eq_sojourner: {
    id: 'log_sojourner',
    wreckId: 'eq_sojourner',
    partId: 'part_drive_motor',
    probeName: 'Pathfinder & Sojourner',
    order: 1,
    text: "Another power fault. My memory resets every few sols. I'm leaving notes on old probes so I can rebuild the ship. Trail note: sweep rocky ridges and red sand basins for dust-devil tracks and wind-scoured bedrock — Opportunity rests farther out in the dunes.",
    reaction: "A note left behind... but who?",
  },
  eq_opportunity: {
    id: 'log_opportunity',
    wreckId: 'eq_opportunity',
    partId: 'part_solar_bus',
    probeName: 'Opportunity',
    order: 2,
    text: "This rover worked for years beyond its plan. Lesson: keep going past the plan. Trail note: search highland grasslands and rusty ledges for pale fracture veins — InSight's seismometer and the Deep Space Relay Array lie along that mid-ring belt.",
    reaction: "Keep going past the plan... agreed.",
  },
  eq_insight: {
    id: 'log_insight',
    wreckId: 'eq_insight',
    partId: 'part_inertial_gyro',
    probeName: 'InSight',
    order: 3,
    text: "A lander that only listened. The planet isn't silent. I just had to hold still. Trail note: beneath the wind I keep catching a faint 401.5 MHz pulse — head toward rocky basalt basins for Spirit; every salvaged relay sharpens that signal.",
    reaction: "Hold still and listen. Good advice.",
  },
  eq_spirit: {
    id: 'log_spirit',
    wreckId: 'eq_spirit',
    partId: 'part_suspension_link',
    probeName: 'Spirit',
    order: 4,
    text: "Stuck in soft sand, and still working. Being stuck isn't the end. Trail note: inspect fresh crater rays and dark slope streaks along steep rocky scarps, then push across greener highland flats for the 70-meter relay dish.",
    reaction: "Being stuck isn't the end... true.",
  },
  eq_deep_space_dish: {
    id: 'log_deep_space_dish',
    wreckId: 'eq_deep_space_dish',
    partId: 'part_comm_transponder',
    probeName: 'Deep Space Relay Array',
    order: 5,
    text: "I can still hear Earth, faintly. Somebody is listening. I hope it's someone kind. Trail note: patch one more relay to sharpen the 401.5 MHz receiver — look toward pale frost margins in the snow plains for the Phoenix lander.",
    reaction: "Somebody is listening. I hope so.",
  },
  eq_phoenix: {
    id: 'log_phoenix',
    wreckId: 'eq_phoenix',
    partId: 'part_thermal_core',
    probeName: 'Phoenix',
    order: 6,
    text: "Found ice under the dust. Where there is ice, there is time. No need to hurry. Trail note: honeycomb permafrost polygons and sublimating frost mark the cold plains — once six wrecks are salvaged, the 401.5 MHz signal can lock onto a distant outer beacon.",
    reaction: "No need to hurry... copy that.",
  },
  eq_lrv_buggy: {
    id: 'log_lrv_buggy',
    wreckId: 'eq_lrv_buggy',
    partId: 'part_wheel_actuator',
    probeName: 'Apollo LRV',
    order: 7,
    text: "People drove on the Moon first. Everything we build is a note for the next traveller. Trail note: scan layered sediment outcrops across rocky highlands, and check desert ridges for Surveyor 3's sampler arm to strengthen the receiver array.",
    reaction: "A note for the next traveller.",
  },
  eq_surveyor: {
    id: 'log_surveyor',
    wreckId: 'eq_surveyor',
    partId: 'part_sample_arm',
    probeName: 'Surveyor 3',
    order: 8,
    text: "If you found all eight: the ship isn't the broken one, I am. Take me home anyway. Trail note: every relay is active — check the SIGNAL meter on your HUD for the locked 401.5 MHz beacon beyond the outer wreck ring.",
    reaction: "Take me home anyway... will do.",
  },
};

export const ORDERED_LOGS: LogEntry[] = Object.values(LOG_ENTRIES).sort((a, b) => a.order - b.order);

export function getLogForWreck(wreckId: string): LogEntry | undefined {
  return LOG_ENTRIES[wreckId];
}

export function getLogForPart(partId: string): LogEntry | undefined {
  return Object.values(LOG_ENTRIES).find((l) => l.partId === partId);
}

// Explicit legacy mapping table for older saves (e.g. v1 / v2 save formats)
const LEGACY_PART_MAP: Record<string, string> = {
  rover_wheel: 'part_drive_motor',
  solar_panel: 'part_solar_bus',
};

const LEGACY_WRECK_MAP: Record<string, string> = {
  sojourner_rover: 'eq_sojourner',
  opportunity_rover: 'eq_opportunity',
  insight_lander: 'eq_insight',
  spirit_rover: 'eq_spirit',
  deep_space_dish: 'eq_deep_space_dish',
  phoenix_lander: 'eq_phoenix',
  apollo_lrv: 'eq_lrv_buggy',
  surveyor_lander: 'eq_surveyor',
};

export function deriveLogIdsFromParts(partIds: string[] = [], wreckIds: string[] = []): string[] {
  const result: string[] = [];
  const normalizedParts = new Set<string>();
  for (const p of partIds) {
    if (typeof p === 'string' && p.trim().length > 0) {
      normalizedParts.add(LEGACY_PART_MAP[p] || p);
    }
  }

  const normalizedWrecks = new Set<string>();
  for (const w of wreckIds) {
    if (typeof w === 'string' && w.trim().length > 0) {
      normalizedWrecks.add(LEGACY_WRECK_MAP[w] || w);
    }
  }

  for (const log of ORDERED_LOGS) {
    const hasPart = normalizedParts.has(log.partId) || normalizedParts.has(log.wreckId);
    const hasWreck = normalizedWrecks.has(log.wreckId) || normalizedWrecks.has(log.partId);
    if (hasPart || hasWreck) {
      if (!result.includes(log.id)) {
        result.push(log.id);
      }
    }
  }
  return result;
}
