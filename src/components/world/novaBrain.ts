import { GAME_CONSTANTS } from '../../data/gameFacts';
import { pickNovaLine } from '../../data/novaLines';
import { NOVA_FOLLOW_REST_GAP } from '../../render/companionFollow';

export type NovaBehaviourMode =
  | 'follow'
  | 'sitting'
  | 'trotting_reaction'
  | 'digging_trot'
  | 'digging_action'
  | 'digging_sit'
  | 'hazard_alert'
  | 'fetching_out'
  | 'fetching_back';

export type NovaFetchKind = 'sample' | 'minorFind';

export interface FetchCandidate {
  kind: NovaFetchKind;
  id: string;
  x: number;
  y: number;
  label: string;
}

export interface DigCandidate {
  id: string;
  x: number;
  y: number;
}

export interface NovaTierUnlock {
  tier: 25 | 50 | 80;
  label: string;
  bubbleText: string;
}

export interface NovaHudSnapshot {
  bond: number;
  tier: 0 | 1 | 2 | 3;
  behaviour: NovaBehaviourMode;
  isNervousAtNight: boolean;
  fetchUnlocked: boolean;
  fetchAvailable: boolean;
  fetchCooldownS: number;
  fetchTargetLabel: string | null;
}

export interface NovaBrainState {
  bond: number;
  unlockedTiers: number[];
  petWindowElapsedS: number;
  petBondInWindow: number;
  behaviour: NovaBehaviourMode;
  idleStandTimerS: number;
  digCooldownS: number;
  digTarget: DigCandidate | null;
  digTimerS: number;
  digParticleAccumS: number;
  stormWarnedCycle: boolean;
  dustDevilCooldownS: number;
  nightNerveCooldownS: number;
  isNervousAtNight: boolean;
  fetchCooldownS: number;
  fetchTarget: FetchCandidate | null;
  fetchDelivered: boolean;
  /**
   * Set on the frame NOVA hands a fetched item over. The collect path then calls
   * triggerCollectionReaction for the item's original (far) spot; this flag makes
   * that reaction an ear perk only, so NOVA doesn't run back out.
   */
  justDeliveredFetch: boolean;
  earPerkTimerS: number;
  earFlickTimerS: number;
  reactionTrot: { x: number; y: number; timerS: number } | null;
  lastLineIndexByCategory: Record<string, number>;
  lineSeedCounter: number;
}

export interface NovaBrainSnapshot {
  playerX: number;
  playerY: number;
  playerIsMoving: boolean;
  novaX: number;
  novaY: number;
  shipX: number;
  shipY: number;
  isNight: boolean;
  isPaused: boolean;
  isLaunching: boolean;
  showEnding: boolean;
  isDroneFlying: boolean;
  isDrivingRover: boolean;
  reduceMotion: boolean;
  stormPhase: 'clear' | 'warning' | 'active';
  stormTimerS: number;
  dustDevilPos: { x: number; y: number } | null;
  digCandidate: DigCandidate | null;
  fetchCandidate: FetchCandidate | null;
}

export interface NovaBrainIntents {
  trotTo: { x: number; y: number; speed: number; arriveDist: number } | null;
  faceTarget: { x: number; y: number } | null;
  bubble: { text: string; mood: 'happy' | 'curious' | 'warning' | 'celebrate'; durationS: number } | null;
  tierUnlocks: NovaTierUnlock[];
  playHazardChirp: boolean;
  spawnDigParticles: { x: number; y: number } | null;
  collectFetchTarget: FetchCandidate | null;
  followRestGapPx: number;
  earPerk: boolean;
  earFlick: boolean;
  carryingItem: boolean;
  hudSnapshot: NovaHudSnapshot;
}

const TIER_LABELS: Record<25 | 50 | 80, string> = {
  25: 'Sniff & Dig Unlocked',
  50: 'Hazard Warning Unlocked',
  80: 'Fetch Command Unlocked',
};

export function clampBond(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(GAME_CONSTANTS.NOVA.BOND_MAX, value));
}

export function getNovaTier(bond: number): 0 | 1 | 2 | 3 {
  if (bond >= GAME_CONSTANTS.NOVA.TIER_FETCH) return 3;
  if (bond >= GAME_CONSTANTS.NOVA.TIER_WARN) return 2;
  if (bond >= GAME_CONSTANTS.NOVA.TIER_DIG) return 1;
  return 0;
}

export function createInitialNovaBrainState(savedBond?: number): NovaBrainState {
  const bond = clampBond(savedBond);
  const unlockedTiers: number[] = [];
  for (const tier of GAME_CONSTANTS.NOVA.TIERS) {
    if (bond >= tier) unlockedTiers.push(tier);
  }
  return {
    bond,
    unlockedTiers,
    petWindowElapsedS: 0,
    petBondInWindow: 0,
    behaviour: 'follow',
    idleStandTimerS: 0,
    digCooldownS: 12,
    digTarget: null,
    digTimerS: 0,
    digParticleAccumS: 0,
    stormWarnedCycle: false,
    dustDevilCooldownS: 0,
    nightNerveCooldownS: 8,
    isNervousAtNight: false,
    fetchCooldownS: 0,
    fetchTarget: null,
    fetchDelivered: false,
    justDeliveredFetch: false,
    earPerkTimerS: 0,
    earFlickTimerS: 0,
    reactionTrot: null,
    lastLineIndexByCategory: {},
    lineSeedCounter: 0,
  };
}

function nextLine(state: NovaBrainState, cat: Parameters<typeof pickNovaLine>[0]): string {
  state.lineSeedCounter += 1;
  return pickNovaLine(cat, state.lastLineIndexByCategory, state.lineSeedCounter);
}

/**
 * Adds bond points (clamped 0..100) and returns any tier unlocks crossed for the first time.
 */
export function grantBondPoints(state: NovaBrainState, delta: number): NovaTierUnlock[] {
  if (!Number.isFinite(delta) || delta <= 0) return [];
  state.bond = Math.min(GAME_CONSTANTS.NOVA.BOND_MAX, state.bond + delta);
  const newlyUnlocked: NovaTierUnlock[] = [];
  for (const tier of GAME_CONSTANTS.NOVA.TIERS) {
    if (state.bond >= tier && !state.unlockedTiers.includes(tier)) {
      state.unlockedTiers.push(tier);
      const lineCat = tier === 25 ? 'tier_25' : tier === 50 ? 'tier_50' : 'tier_80';
      newlyUnlocked.push({
        tier,
        label: TIER_LABELS[tier],
        bubbleText: nextLine(state, lineCat),
      });
    }
  }
  return newlyUnlocked;
}

/**
 * Direct debug/test setter for bond level; keeps unlockedTiers synced without spamming unlock toasts.
 */
export function setNovaBond(state: NovaBrainState, targetBond: number): void {
  state.bond = clampBond(targetBond);
  state.unlockedTiers = GAME_CONSTANTS.NOVA.TIERS.filter((t) => state.bond >= t);
}

/**
 * Applies pet bond reward (capped per 60s window) and picks either calming night dialogue or regular purr dialogue.
 */
export function applyPetBond(state: NovaBrainState): {
  bondGained: number;
  tierUnlocks: NovaTierUnlock[];
  bubbleText: string;
} {
  const remaining = Math.max(0, GAME_CONSTANTS.NOVA.PET_BOND_CAP_PER_MIN - state.petBondInWindow);
  const bondGained = Math.min(GAME_CONSTANTS.NOVA.PET_BOND_GAIN, remaining);
  state.petBondInWindow += bondGained;
  const tierUnlocks = grantBondPoints(state, bondGained);
  state.earPerkTimerS = GAME_CONSTANTS.NOVA.EAR_PERK_DURATION_S;

  let bubbleText: string;
  if (state.isNervousAtNight) {
    state.isNervousAtNight = false;
    state.nightNerveCooldownS = GAME_CONSTANTS.NOVA.NIGHT_NERVE_INTERVAL_S;
    bubbleText = nextLine(state, 'pet_calm_night');
  } else {
    bubbleText = nextLine(state, 'pet_regular');
  }
  return { bondGained, tierUnlocks, bubbleText };
}

export function applyQuestBond(state: NovaBrainState): NovaTierUnlock[] {
  return grantBondPoints(state, GAME_CONSTANTS.NOVA.QUEST_BOND_GAIN);
}

/**
 * Drops whatever NOVA was busy with (dig, fetch, reaction trot, sitting) and
 * returns it to plain following. Bond, unlocked tiers and cooldowns are kept.
 * Used when the player is moved suddenly, such as the oxygen blackout respawn.
 */
export function resetNovaBehaviour(state: NovaBrainState): void {
  state.behaviour = 'follow';
  state.digTarget = null;
  state.digTimerS = 0;
  state.digParticleAccumS = 0;
  state.fetchTarget = null;
  state.fetchDelivered = false;
  state.justDeliveredFetch = false;
  state.reactionTrot = null;
  state.idleStandTimerS = 0;
  state.isNervousAtNight = false;
}

export function triggerCollectionReaction(state: NovaBrainState, targetX: number, targetY: number): void {
  state.earPerkTimerS = GAME_CONSTANTS.NOVA.EAR_PERK_DURATION_S;
  if (state.justDeliveredFetch) {
    // NOVA is already beside the player holding this item: perk ears, don't trot back out.
    state.justDeliveredFetch = false;
    return;
  }
  if (state.behaviour === 'fetching_out' || state.behaviour === 'fetching_back') {
    return;
  }
  if (
    state.behaviour === 'digging_trot' ||
    state.behaviour === 'digging_action' ||
    state.behaviour === 'digging_sit'
  ) {
    // Collecting anything ends the current dig, and the normal wait before the
    // next one still applies.
    state.digTarget = null;
    state.digTimerS = 0;
    state.digCooldownS = GAME_CONSTANTS.NOVA.DIG_INTERVAL_S;
  }
  state.behaviour = 'trotting_reaction';
  state.reactionTrot = {
    x: targetX,
    y: targetY,
    timerS: GAME_CONSTANTS.NOVA.REACTION_TROT_DURATION_S,
  };
}

/**
 * Selects the nearest eligible uncollected minor find within 6 tiles for NOVA's Sniff & Dig.
 */
export function findEligibleDigTarget(
  playerX: number,
  playerY: number,
  minorFinds: ReadonlyArray<{ id: string; worldX: number; worldY: number; nightOnly?: boolean }>,
  collectedMinorIds: ReadonlySet<string>,
  isNight: boolean,
  isNightVisible?: (x: number, y: number) => boolean,
): DigCandidate | null {
  let best: DigCandidate | null = null;
  let bestDist = GAME_CONSTANTS.NOVA.DIG_RADIUS_PX;
  for (let i = 0; i < minorFinds.length; i++) {
    const mf = minorFinds[i];
    if (collectedMinorIds.has(mf.id)) continue;
    if (mf.nightOnly && (!isNight || (isNightVisible && !isNightVisible(mf.worldX, mf.worldY)))) {
      continue;
    }
    const dist = Math.hypot(playerX - mf.worldX, playerY - mf.worldY);
    if (dist <= bestDist) {
      bestDist = dist;
      best = { id: mf.id, x: mf.worldX, y: mf.worldY };
    }
  }
  return best;
}

export function isEligibleFetchItemKind(kind: string): kind is NovaFetchKind {
  return kind === 'sample' || kind === 'minorFind';
}

/**
 * Selects the nearest visible/in-range sample or minor find >8 tiles from the player for Tier 80 Fetch.
 * Explicitly excludes mission equipment/parts, story spots, landmarks, and beacons by only scanning samples and minor finds.
 */
export function findEligibleFetchTarget(
  playerX: number,
  playerY: number,
  items: ReadonlyArray<{
    kind: string;
    id: string;
    x: number;
    y: number;
    label: string;
    collected?: boolean;
    nightOnly?: boolean;
    isVisible?: boolean;
  }>,
  isNight: boolean,
): FetchCandidate | null {
  let best: FetchCandidate | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!isEligibleFetchItemKind(item.kind)) continue;
    if (item.collected) continue;
    if (item.nightOnly && !isNight) continue;
    if (item.isVisible === false) continue;

    const dist = Math.hypot(item.x - playerX, item.y - playerY);
    if (dist < GAME_CONSTANTS.NOVA.FETCH_MIN_DIST_PX || dist > GAME_CONSTANTS.NOVA.FETCH_MAX_DIST_PX) {
      continue;
    }
    if (dist < bestDist) {
      bestDist = dist;
      best = {
        kind: item.kind,
        id: item.id,
        x: item.x,
        y: item.y,
        label: item.label,
      };
    }
  }
  return best;
}

export function startNovaFetch(
  state: NovaBrainState,
  candidate: FetchCandidate | null,
): { started: boolean; bubbleText?: string } {
  if (!candidate || !isEligibleFetchItemKind(candidate.kind)) return { started: false };
  if (getNovaTier(state.bond) < 3) return { started: false };
  if (state.fetchCooldownS > 0) return { started: false };
  if (state.behaviour === 'fetching_out' || state.behaviour === 'fetching_back') {
    return { started: false };
  }

  state.digTarget = null;
  state.digTimerS = 0;
  state.reactionTrot = null;
  state.fetchTarget = { ...candidate };
  state.fetchDelivered = false;
  state.behaviour = 'fetching_out';
  state.earPerkTimerS = GAME_CONSTANTS.NOVA.EAR_PERK_DURATION_S;
  return { started: true, bubbleText: nextLine(state, 'fetch_start') };
}

export function buildNovaHudSnapshot(
  state: NovaBrainState,
  fetchCandidate: FetchCandidate | null,
): NovaHudSnapshot {
  const tier = getNovaTier(state.bond);
  const fetchUnlocked = tier >= 3;
  const busyFetching = state.behaviour === 'fetching_out' || state.behaviour === 'fetching_back';
  const fetchAvailable = fetchUnlocked && !busyFetching && state.fetchCooldownS <= 0 && fetchCandidate !== null;
  return {
    bond: Math.round(state.bond),
    tier,
    behaviour: state.behaviour,
    isNervousAtNight: state.isNervousAtNight,
    fetchUnlocked,
    fetchAvailable,
    fetchCooldownS: Math.ceil(state.fetchCooldownS),
    fetchTargetLabel: fetchCandidate?.label ?? null,
  };
}

/**
 * Pure per-frame NOVA companion AI step returning intents for worldUpdate.ts to apply.
 */
export function stepNovaBrain(
  state: NovaBrainState,
  snapshot: NovaBrainSnapshot,
  dt: number,
): { state: NovaBrainState; intents: NovaBrainIntents } {
  const tierUnlocks: NovaTierUnlock[] = [];
  let bubble: NovaBrainIntents['bubble'] = null;
  let trotTo: NovaBrainIntents['trotTo'] = null;
  let faceTarget: NovaBrainIntents['faceTarget'] = null;
  let playHazardChirp = false;
  let spawnDigParticles: { x: number; y: number } | null = null;
  let collectFetchTarget: FetchCandidate | null = null;

  // The delivery reaction is consumed on the frame it happens; never let it linger.
  state.justDeliveredFetch = false;

  state.petWindowElapsedS += dt;
  if (state.petWindowElapsedS >= 60) {
    state.petWindowElapsedS %= 60;
    state.petBondInWindow = 0;
  }

  state.earPerkTimerS = Math.max(0, state.earPerkTimerS - dt);
  state.earFlickTimerS = Math.max(0, state.earFlickTimerS - dt);
  state.dustDevilCooldownS = Math.max(0, state.dustDevilCooldownS - dt);
  state.fetchCooldownS = Math.max(0, state.fetchCooldownS - dt);

  const distToPlayer = Math.hypot(snapshot.playerX - snapshot.novaX, snapshot.playerY - snapshot.novaY);
  const activePlay = !snapshot.isPaused && !snapshot.isLaunching && !snapshot.showEnding;

  // Compute follow rest gap (Tier 80 sticks closer at night >8 tiles from ship)
  const distFromShip = Math.hypot(snapshot.playerX - snapshot.shipX, snapshot.playerY - snapshot.shipY);
  const nightDangerZone = getNovaTier(state.bond) >= 3 && snapshot.isNight && distFromShip > GAME_CONSTANTS.NOVA.NIGHT_FAR_FROM_SHIP_PX;
  const followRestGapPx = nightDangerZone ? GAME_CONSTANTS.NOVA.NIGHT_FOLLOW_REST_GAP_PX : NOVA_FOLLOW_REST_GAP;

  if (!nightDangerZone) {
    state.isNervousAtNight = false;
  }

  if (activePlay) {
    // 1. Passive exploration bond when near each other and on the move
    if (distToPlayer <= GAME_CONSTANTS.NOVA.EXPLORE_NEAR_PX && (snapshot.playerIsMoving || snapshot.isDrivingRover)) {
      tierUnlocks.push(...grantBondPoints(state, GAME_CONSTANTS.NOVA.EXPLORE_BOND_PER_S * dt));
    }

    const tier = getNovaTier(state.bond);

    // 2. Hazard warning (Tier 50): ~3s before active dust storm, or approaching dust_devil landmark
    if (snapshot.stormPhase !== 'warning') {
      state.stormWarnedCycle = false;
    } else if (
      tier >= 2 &&
      !state.stormWarnedCycle &&
      snapshot.stormTimerS > 0 &&
      snapshot.stormTimerS <= GAME_CONSTANTS.NOVA.STORM_WARN_LEAD_S
    ) {
      state.stormWarnedCycle = true;
      state.earFlickTimerS = GAME_CONSTANTS.NOVA.EAR_FLICK_DURATION_S;
      playHazardChirp = true;
      faceTarget = { x: snapshot.playerX - 24, y: snapshot.playerY };
      bubble = { text: nextLine(state, 'storm_warning'), mood: 'warning', durationS: 4.5 };
    }

    if (
      tier >= 2 &&
      !bubble &&
      snapshot.dustDevilPos &&
      state.dustDevilCooldownS <= 0 &&
      Math.hypot(snapshot.playerX - snapshot.dustDevilPos.x, snapshot.playerY - snapshot.dustDevilPos.y) <=
        GAME_CONSTANTS.NOVA.DUST_DEVIL_WARN_RADIUS_PX
    ) {
      state.dustDevilCooldownS = GAME_CONSTANTS.NOVA.DUST_DEVIL_WARN_COOLDOWN_S;
      state.earFlickTimerS = GAME_CONSTANTS.NOVA.EAR_FLICK_DURATION_S;
      playHazardChirp = true;
      faceTarget = { x: snapshot.dustDevilPos.x, y: snapshot.dustDevilPos.y };
      bubble = { text: nextLine(state, 'dust_devil_warning'), mood: 'warning', durationS: 4.5 };
    }

    // 3. Night nerves (Tier 80): occasional nervous bubble far from ship at night
    if (nightDangerZone && !snapshot.isDrivingRover && !snapshot.isDroneFlying) {
      state.isNervousAtNight = true;
      state.nightNerveCooldownS = Math.max(0, state.nightNerveCooldownS - dt);
      if (
        state.nightNerveCooldownS <= 0 &&
        !bubble &&
        state.behaviour !== 'fetching_out' &&
        state.behaviour !== 'fetching_back'
      ) {
        state.nightNerveCooldownS = GAME_CONSTANTS.NOVA.NIGHT_NERVE_INTERVAL_S;
        state.earFlickTimerS = GAME_CONSTANTS.NOVA.EAR_FLICK_DURATION_S;
        bubble = { text: nextLine(state, 'night_nerves'), mood: 'curious', durationS: 4.5 };
      }
    }

    // 4. Cancel active dig if drone launches, rover boarded, or player moves >10 tiles away
    const inDigState =
      state.behaviour === 'digging_trot' ||
      state.behaviour === 'digging_action' ||
      state.behaviour === 'digging_sit';
    if (
      inDigState &&
      (snapshot.isDroneFlying ||
        snapshot.isDrivingRover ||
        !state.digTarget ||
        Math.hypot(snapshot.playerX - state.digTarget.x, snapshot.playerY - state.digTarget.y) >
          GAME_CONSTANTS.NOVA.DIG_CANCEL_PLAYER_DIST_PX ||
        // Give up before the follow code's catch-up teleport (120 px) can move NOVA
        // away from the dig spot while it still thinks it's digging.
        distToPlayer > GAME_CONSTANTS.NOVA.DIG_CANCEL_NOVA_DIST_PX)
    ) {
      state.digTarget = null;
      state.digTimerS = 0;
      state.digCooldownS = GAME_CONSTANTS.NOVA.DIG_RETRY_S;
      state.behaviour = 'follow';
    }

    // 5. Fetch state machine (Tier 80): sprint out to target, carry back, collect once
    if (state.behaviour === 'fetching_out' && state.fetchTarget) {
      if (snapshot.isDrivingRover || snapshot.isDroneFlying) {
        // Hold in place cleanly while busy
      } else {
        const dTarget = Math.hypot(state.fetchTarget.x - snapshot.novaX, state.fetchTarget.y - snapshot.novaY);
        if (dTarget <= 10) {
          state.behaviour = 'fetching_back';
        } else {
          trotTo = {
            x: state.fetchTarget.x,
            y: state.fetchTarget.y,
            speed: GAME_CONSTANTS.NOVA.FETCH_RUN_SPEED,
            arriveDist: 10,
          };
        }
      }
    } else if (state.behaviour === 'fetching_back' && state.fetchTarget) {
      const dBack = Math.hypot(snapshot.playerX - snapshot.novaX, snapshot.playerY - snapshot.novaY);
      if (dBack <= 18 && !state.fetchDelivered) {
        state.fetchDelivered = true;
        state.justDeliveredFetch = true;
        collectFetchTarget = { ...state.fetchTarget };
        state.fetchTarget = null;
        state.behaviour = 'follow';
        state.fetchCooldownS = GAME_CONSTANTS.NOVA.FETCH_COOLDOWN_S;
        state.earPerkTimerS = GAME_CONSTANTS.NOVA.EAR_PERK_DURATION_S;
        bubble = { text: nextLine(state, 'fetch_done'), mood: 'happy', durationS: 4.0 };
      } else {
        trotTo = {
          x: snapshot.playerX,
          y: snapshot.playerY,
          speed: GAME_CONSTANTS.NOVA.FETCH_RUN_SPEED,
          arriveDist: 18,
        };
      }
    } else if (state.behaviour === 'digging_trot' && state.digTarget) {
      const dDig = Math.hypot(state.digTarget.x - snapshot.novaX, state.digTarget.y - snapshot.novaY);
      if (dDig <= 10) {
        state.behaviour = 'digging_action';
        state.digTimerS = GAME_CONSTANTS.NOVA.DIG_DURATION_S;
        state.digParticleAccumS = 0.22;
        if (!snapshot.reduceMotion) {
          spawnDigParticles = { x: state.digTarget.x, y: state.digTarget.y };
        }
      } else {
        trotTo = { x: state.digTarget.x, y: state.digTarget.y, speed: 54, arriveDist: 10 };
      }
    } else if (state.behaviour === 'digging_action' && state.digTarget) {
      state.digTimerS -= dt;
      state.digParticleAccumS -= dt;
      if (state.digParticleAccumS <= 0 && !snapshot.reduceMotion) {
        state.digParticleAccumS = 0.22;
        spawnDigParticles = { x: state.digTarget.x, y: state.digTarget.y };
      }
      if (state.digTimerS <= 0) {
        state.behaviour = 'digging_sit';
        state.digTimerS = 4.0;
        bubble = { text: nextLine(state, 'dig_hint'), mood: 'curious', durationS: 4.5 };
      }
    } else if (state.behaviour === 'digging_sit') {
      state.digTimerS -= dt;
      if (state.digTimerS <= 0) {
        state.digTarget = null;
        state.digTimerS = 0;
        state.digCooldownS = GAME_CONSTANTS.NOVA.DIG_INTERVAL_S;
        state.behaviour = 'follow';
      }
    } else {
      // Idle sit check & periodic Sniff & Dig trigger
      if (!snapshot.playerIsMoving && !snapshot.isDrivingRover && !snapshot.isDroneFlying) {
        state.idleStandTimerS += dt;
      } else {
        state.idleStandTimerS = 0;
        if (state.behaviour === 'sitting') {
          state.behaviour = 'follow';
        }
      }

      if (state.behaviour === 'trotting_reaction' && state.reactionTrot) {
        state.reactionTrot.timerS -= dt;
        const dReact = Math.hypot(state.reactionTrot.x - snapshot.novaX, state.reactionTrot.y - snapshot.novaY);
        if (state.reactionTrot.timerS <= 0 || dReact <= 10) {
          state.reactionTrot = null;
          state.behaviour = 'follow';
        } else {
          trotTo = { x: state.reactionTrot.x, y: state.reactionTrot.y, speed: 56, arriveDist: 10 };
        }
      } else if (!snapshot.isDrivingRover && !snapshot.isDroneFlying) {
        state.digCooldownS = Math.max(0, state.digCooldownS - dt);
        if (tier >= 1 && state.digCooldownS <= 0 && snapshot.digCandidate) {
          state.digTarget = { ...snapshot.digCandidate };
          state.behaviour = 'digging_trot';
          state.idleStandTimerS = 0;
          trotTo = { x: state.digTarget.x, y: state.digTarget.y, speed: 54, arriveDist: 10 };
        } else if (tier >= 1 && state.digCooldownS <= 0) {
          state.digCooldownS = GAME_CONSTANTS.NOVA.DIG_RETRY_S;
        } else if (
          state.idleStandTimerS >= GAME_CONSTANTS.NOVA.IDLE_SIT_DELAY_S &&
          distToPlayer <= GAME_CONSTANTS.NOVA.SIT_MAX_DIST_PX
        ) {
          // Only sit once NOVA is actually beside the player, or it would sit wherever it stopped.
          state.behaviour = 'sitting';
        } else {
          state.behaviour = 'follow';
        }
      }
    }
  } else if (
    snapshot.isPaused &&
    (state.behaviour === 'digging_trot' || state.behaviour === 'digging_action' || state.behaviour === 'digging_sit')
  ) {
    // Cancel dig cleanly when a modal opens
    state.digTarget = null;
    state.digTimerS = 0;
    state.digCooldownS = GAME_CONSTANTS.NOVA.DIG_RETRY_S;
    state.behaviour = 'follow';
  }

  return {
    state,
    intents: {
      trotTo,
      faceTarget,
      bubble,
      tierUnlocks,
      playHazardChirp,
      spawnDigParticles,
      collectFetchTarget,
      followRestGapPx,
      earPerk: !snapshot.reduceMotion && state.earPerkTimerS > 0,
      earFlick: !snapshot.reduceMotion && state.earFlickTimerS > 0,
      carryingItem: state.behaviour === 'fetching_back' && state.fetchTarget !== null,
      hudSnapshot: buildNovaHudSnapshot(state, snapshot.fetchCandidate),
    },
  };
}
