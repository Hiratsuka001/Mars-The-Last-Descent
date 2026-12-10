import type { BiomeType } from '../world/biomes';
import type { MinorFindCategory } from './minorFinds';

export type QuestTriggerType =
  | 'minor_find'
  | 'story_spot'
  | 'landmark'
  | 'sample'
  | 'sonar'
  | 'pet_nova'
  | 'biome_visit'
  | 'night_collect'
  | 'supply_drop'
  | 'edl_find'
  | 'storm_shelter';

export interface QuestDefinition {
  id: string;
  title: string;
  description: string;
  trigger: QuestTriggerType;
  target: number;
  rewardRp: number;
  biomeFilter?: BiomeType;
  categoryFilter?: MinorFindCategory;
  timeWindow?: 'day' | 'night';
  novaOfferLine: string;
  novaCompleteLine: string;
}

export interface ActiveQuestState {
  id: string;
  progress: number;
}

export interface QuestProgressEvent {
  trigger: QuestTriggerType;
  biome?: BiomeType;
  minorCategory?: MinorFindCategory;
  isNight?: boolean;
  distinctBiomesCount?: number;
}

export interface QuestEligibilityContext {
  completedQuestIds: string[];
  activeQuestIds: string[];
  remainingLandmarksCount: number;
  remainingStorySpotsCount: number;
  remainingSnowSamplesCount: number;
  remainingDesertSamplesCount: number;
  visitedBiomesCount: number;
}

export const MAX_ACTIVE_QUESTS = 2;

export const QUEST_LIST: QuestDefinition[] = [
  {
    id: 'q_minor_5',
    title: 'Surface Scavenger',
    description: 'Collect 5 minor field finds',
    trigger: 'minor_find',
    target: 5,
    rewardRp: 1,
    novaOfferLine: 'Quest: Collect 5 minor field finds across the regolith.',
    novaCompleteLine: '5 field finds logged! +1 RP credited.',
  },
  {
    id: 'q_meteorite_5',
    title: 'Meteorite Survey',
    description: 'Collect 5 meteorite fragments',
    trigger: 'minor_find',
    categoryFilter: 'meteorite',
    target: 5,
    rewardRp: 2,
    novaOfferLine: 'Quest: Gather 5 iron-nickel meteorite fragments for metallurgy data.',
    novaCompleteLine: 'Meteorite survey complete! +2 RP awarded.',
  },
  {
    id: 'q_landmark_day',
    title: 'Sunlit Horizon',
    description: 'Reach a major landmark before sunset',
    trigger: 'landmark',
    timeWindow: 'day',
    target: 1,
    rewardRp: 2,
    novaOfferLine: 'Quest: Reach any major Martian landmark during daylight.',
    novaCompleteLine: 'Daylight landmark surveyed! +2 RP awarded.',
  },
  {
    id: 'q_story_night',
    title: 'Nocturnal Geology',
    description: 'Visit a story spot at night',
    trigger: 'story_spot',
    timeWindow: 'night',
    target: 1,
    rewardRp: 2,
    novaOfferLine: 'Quest: Inspect a geological story spot under the Martian night sky.',
    novaCompleteLine: 'Nighttime story spot logged! +2 RP awarded.',
  },
  {
    id: 'q_sample_snow',
    title: 'Cryo Fieldwork',
    description: 'Find a sample in the snow biome',
    trigger: 'sample',
    biomeFilter: 'snow',
    target: 1,
    rewardRp: 2,
    novaOfferLine: 'Quest: Collect a science sample from the Glacial Cryo Plain.',
    novaCompleteLine: 'Cryo biome specimen analyzed! +2 RP awarded.',
  },
  {
    id: 'q_sample_desert',
    title: 'Dune Reconnaissance',
    description: 'Find a sample in the desert biome',
    trigger: 'sample',
    biomeFilter: 'desert',
    target: 1,
    rewardRp: 2,
    novaOfferLine: 'Quest: Collect a science sample inside the Martian Dune Desert.',
    novaCompleteLine: 'Dune specimen secured! +2 RP awarded.',
  },
  {
    id: 'q_story_3',
    title: 'Micro-Scene Catalog',
    description: 'Visit 3 geological story spots',
    trigger: 'story_spot',
    target: 3,
    rewardRp: 2,
    novaOfferLine: 'Quest: Observe 3 geological story spots across Mars.',
    novaCompleteLine: '3 micro-geology sites cataloged! +2 RP awarded.',
  },
  {
    id: 'q_sonar_3',
    title: 'Acoustic Sweep',
    description: 'Emit 3 NOVA Sonar pings [Q]',
    trigger: 'sonar',
    target: 3,
    rewardRp: 1,
    novaOfferLine: 'Quest: Pulse Sonar [Q] 3 times to map terrain & samples.',
    novaCompleteLine: 'Acoustic sweeps calibrated! +1 RP awarded.',
  },
  {
    id: 'q_pet_nova',
    title: 'Morale Check',
    description: 'Pet NOVA [P] to boost morale',
    trigger: 'pet_nova',
    target: 1,
    rewardRp: 1,
    novaOfferLine: 'Quest: Press [P] nearby to calibrate NOVA morale telemetry!',
    novaCompleteLine: 'Purr telemetry nominal! +1 RP awarded.',
  },
  {
    id: 'q_biomes_4',
    title: 'Planetary Traverse',
    description: 'Explore all 4 Martian land biomes',
    trigger: 'biome_visit',
    target: 4,
    rewardRp: 2,
    novaOfferLine: 'Quest: Set foot in Rocky, Desert, Clay Basin, and Snow biomes.',
    novaCompleteLine: 'All 4 land biomes charted! +2 RP awarded.',
  },
  {
    id: 'q_night_finds_3',
    title: 'Headlamp Patrol',
    description: 'Collect 3 finds or samples at night',
    trigger: 'night_collect',
    target: 3,
    rewardRp: 2,
    novaOfferLine: 'Quest: Collect 3 minor finds or samples during Martian night.',
    novaCompleteLine: 'Headlamp patrol complete! +2 RP awarded.',
  },
  {
    id: 'q_supply_drop',
    title: 'Orbital Intercept',
    description: 'Claim an orbital supply drop',
    trigger: 'supply_drop',
    target: 1,
    rewardRp: 2,
    novaOfferLine: 'Quest: Reach and open an orbital supply capsule before decay.',
    novaCompleteLine: 'Orbital supply intercept complete! +2 RP awarded.',
  },
  {
    id: 'q_edl_find_3',
    title: 'EDL Debris Trail',
    description: 'Collect 3 backshell or instrument parts',
    trigger: 'edl_find',
    target: 3,
    rewardRp: 2,
    novaOfferLine: 'Quest: Recover 3 backshell scraps or dropped instrument parts.',
    novaCompleteLine: 'Hardware debris cataloged! +2 RP awarded.',
  },
  {
    id: 'q_storm_shelter',
    title: 'Weather the Gale',
    description: 'Shelter by ship or wreck in a dust storm',
    trigger: 'storm_shelter',
    target: 1,
    rewardRp: 2,
    novaOfferLine: 'Quest: Take shelter beside the ship or a wreck during a dust storm.',
    novaCompleteLine: 'Dust storm shelter verified! +2 RP awarded.',
  },
];

export const QUEST_DEFINITIONS: Record<string, QuestDefinition> = Object.fromEntries(
  QUEST_LIST.map((q) => [q.id, q]),
);

export function isQuestEligible(quest: QuestDefinition, ctx: QuestEligibilityContext): boolean {
  if (ctx.completedQuestIds.includes(quest.id)) return false;
  if (ctx.activeQuestIds.includes(quest.id)) return false;
  if (quest.id === 'q_landmark_day' && ctx.remainingLandmarksCount <= 0) return false;
  if (quest.id === 'q_story_3' && ctx.remainingStorySpotsCount < 3) return false;
  if (quest.id === 'q_story_night' && ctx.remainingStorySpotsCount <= 0) return false;
  if (quest.id === 'q_sample_snow' && ctx.remainingSnowSamplesCount <= 0) return false;
  if (quest.id === 'q_sample_desert' && ctx.remainingDesertSamplesCount <= 0) return false;
  if (quest.id === 'q_biomes_4' && ctx.visitedBiomesCount >= 4) return false;
  return true;
}

export function fillActiveQuests(
  currentActive: ActiveQuestState[],
  ctx: QuestEligibilityContext,
): { active: ActiveQuestState[]; newlyOffered: QuestDefinition[] } {
  const validCurrent = currentActive.filter((a) => Boolean(QUEST_DEFINITIONS[a.id]));
  const nextActive = [...validCurrent];
  const newlyOffered: QuestDefinition[] = [];

  if (nextActive.length >= MAX_ACTIVE_QUESTS) {
    return { active: nextActive.slice(0, MAX_ACTIVE_QUESTS), newlyOffered };
  }

  for (const q of QUEST_LIST) {
    if (nextActive.length >= MAX_ACTIVE_QUESTS) break;
    const updatedCtx: QuestEligibilityContext = {
      ...ctx,
      activeQuestIds: nextActive.map((a) => a.id),
    };
    if (isQuestEligible(q, updatedCtx)) {
      const initialProgress =
        q.trigger === 'biome_visit' ? Math.min(q.target, ctx.visitedBiomesCount) : 0;
      if (initialProgress < q.target) {
        nextActive.push({ id: q.id, progress: initialProgress });
        newlyOffered.push(q);
      }
    }
  }

  return { active: nextActive, newlyOffered };
}

export function applyQuestEvent(
  activeQuests: ActiveQuestState[],
  completedQuestIds: string[],
  event: QuestProgressEvent,
): {
  active: ActiveQuestState[];
  completedQuestIds: string[];
  justCompleted: QuestDefinition[];
  rpAwarded: number;
} {
  const remaining: ActiveQuestState[] = [];
  const nextCompleted = [...completedQuestIds];
  const justCompleted: QuestDefinition[] = [];
  let rpAwarded = 0;

  for (const aq of activeQuests) {
    const def = QUEST_DEFINITIONS[aq.id];
    if (!def) continue;

    let matches = def.trigger === event.trigger;
    if (matches && def.biomeFilter && event.biome !== def.biomeFilter) {
      matches = false;
    }
    if (matches && def.categoryFilter && event.minorCategory !== def.categoryFilter) {
      matches = false;
    }
    if (matches && def.timeWindow === 'night' && !event.isNight) {
      matches = false;
    }
    if (matches && def.timeWindow === 'day' && event.isNight) {
      matches = false;
    }

    let nextProgress = aq.progress;
    if (matches) {
      if (def.trigger === 'biome_visit' && typeof event.distinctBiomesCount === 'number') {
        nextProgress = Math.max(nextProgress, Math.min(def.target, event.distinctBiomesCount));
      } else {
        nextProgress = Math.min(def.target, aq.progress + 1);
      }
    }

    if (nextProgress >= def.target) {
      if (!nextCompleted.includes(def.id)) {
        nextCompleted.push(def.id);
      }
      justCompleted.push(def);
      rpAwarded += def.rewardRp;
    } else {
      remaining.push({ id: def.id, progress: nextProgress });
    }
  }

  return {
    active: remaining,
    completedQuestIds: nextCompleted,
    justCompleted,
    rpAwarded,
  };
}
