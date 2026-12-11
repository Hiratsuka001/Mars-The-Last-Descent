import { describe, expect, it } from 'vitest';
import { GAME_CONSTANTS } from '../../../data/gameFacts';
import { NOVA_FOLLOW_REST_GAP } from '../../../render/companionFollow';
import {
  applyPetBond,
  applyQuestBond,
  createInitialNovaBrainState,
  findEligibleDigTarget,
  findEligibleFetchTarget,
  grantBondPoints,
  startNovaFetch,
  stepNovaBrain,
  type NovaBrainSnapshot,
} from '../novaBrain';

function baseSnapshot(overrides: Partial<NovaBrainSnapshot> = {}): NovaBrainSnapshot {
  return {
    playerX: 200,
    playerY: 200,
    playerIsMoving: false,
    novaX: 185,
    novaY: 200,
    shipX: 0,
    shipY: 0,
    isNight: false,
    isPaused: false,
    isLaunching: false,
    showEnding: false,
    isDroneFlying: false,
    isDrivingRover: false,
    reduceMotion: false,
    stormPhase: 'clear',
    stormTimerS: 100,
    dustDevilPos: null,
    digCandidate: null,
    fetchCandidate: null,
    ...overrides,
  };
}

describe('novaBrain companion behaviours and bond', () => {
  it('accumulates bond from petting (capped per minute), exploring together, and quests', () => {
    const state = createInitialNovaBrainState();
    expect(state.bond).toBe(0);

    // Spam petting 5 times inside the same 60s window -> capped at PET_BOND_CAP_PER_MIN (12)
    let totalPetGain = 0;
    for (let i = 0; i < 5; i++) {
      totalPetGain += applyPetBond(state).bondGained;
    }
    expect(totalPetGain).toBe(GAME_CONSTANTS.NOVA.PET_BOND_CAP_PER_MIN);
    expect(state.bond).toBe(12);

    // Advance 61s to reset the per-minute petting cap window
    stepNovaBrain(state, baseSnapshot(), 61);
    const nextPet = applyPetBond(state);
    expect(nextPet.bondGained).toBe(GAME_CONSTANTS.NOVA.PET_BOND_GAIN);

    // Quest completion adds QUEST_BOND_GAIN
    const beforeQuest = state.bond;
    applyQuestBond(state);
    expect(state.bond).toBe(beforeQuest + GAME_CONSTANTS.NOVA.QUEST_BOND_GAIN);

    // Exploring together while moving near each other raises bond slowly
    const beforeExplore = state.bond;
    stepNovaBrain(state, baseSnapshot({ playerIsMoving: true }), 10);
    expect(state.bond).toBeCloseTo(beforeExplore + GAME_CONSTANTS.NOVA.EXPLORE_BOND_PER_S * 10, 4);
  });

  it('fires tier unlock events strictly once per tier threshold (25, 50, 80)', () => {
    const state = createInitialNovaBrainState();
    const first = grantBondPoints(state, 26);
    expect(first.map((u) => u.tier)).toEqual([25]);

    const repeat = grantBondPoints(state, 10);
    expect(repeat).toEqual([]);

    const bothRemaining = grantBondPoints(state, 50); // 36 + 50 = 86
    expect(bothRemaining.map((u) => u.tier)).toEqual([50, 80]);

    // Loaded mid-tier save does not re-emit already unlocked tiers
    const loaded = createInitialNovaBrainState(60);
    expect(loaded.unlockedTiers).toEqual([25, 50]);
    expect(grantBondPoints(loaded, 5).map((u) => u.tier)).toEqual([]);
  });

  it('selects nearest minor find within 6 tiles for Sniff & Dig and cancels if interrupted or player walks >10 tiles away', () => {
    const tooFar = findEligibleDigTarget(
      0,
      0,
      [{ id: 'mf_far', worldX: 8 * 16, worldY: 0 }],
      new Set(),
      false,
    );
    expect(tooFar).toBeNull();

    const valid = findEligibleDigTarget(
      0,
      0,
      [{ id: 'mf_near', worldX: 4 * 16, worldY: 0 }],
      new Set(),
      false,
    );
    expect(valid).toEqual({ id: 'mf_near', x: 64, y: 0 });

    const state = createInitialNovaBrainState(25);
    state.digCooldownS = 0;

    // Trigger dig trot
    const step1 = stepNovaBrain(
      state,
      baseSnapshot({ playerX: 0, playerY: 0, novaX: 0, novaY: 0, digCandidate: valid }),
      0.1,
    );
    expect(state.behaviour).toBe('digging_trot');
    expect(step1.intents.trotTo?.x).toBe(64);

    // Arrive -> digging action spawns dirt particles
    const step2 = stepNovaBrain(
      state,
      baseSnapshot({ playerX: 0, playerY: 0, novaX: 60, novaY: 0, digCandidate: valid }),
      0.1,
    );
    expect(state.behaviour).toBe('digging_action');
    expect(step2.intents.spawnDigParticles).toEqual({ x: 64, y: 0 });

    // Moving >10 tiles away cancels dig cleanly
    stepNovaBrain(
      state,
      baseSnapshot({ playerX: 16 * 16, playerY: 0, novaX: 64, novaY: 0, digCandidate: valid }),
      0.1,
    );
    expect(state.behaviour).toBe('follow');
    expect(state.digTarget).toBeNull();

    // Launching drone also cancels dig cleanly
    state.digCooldownS = 0;
    stepNovaBrain(state, baseSnapshot({ playerX: 0, playerY: 0, novaX: 0, novaY: 0, digCandidate: valid }), 0.1);
    expect(state.behaviour).toBe('digging_trot');
    stepNovaBrain(state, baseSnapshot({ playerX: 0, playerY: 0, isDroneFlying: true, digCandidate: valid }), 0.1);
    expect(state.behaviour).toBe('follow');
  });

  it('triggers hazard warning ~3s before active dust storm (Tier 50) once per storm cycle', () => {
    const state = createInitialNovaBrainState(50);

    // Too early (6s left): no chirp yet
    const early = stepNovaBrain(
      state,
      baseSnapshot({ stormPhase: 'warning', stormTimerS: 6.0 }),
      0.1,
    );
    expect(early.intents.playHazardChirp).toBe(false);
    expect(early.intents.bubble).toBeNull();

    // At 2.8s left (<= 3s lead time): fires chirp & warning bubble once
    const warn = stepNovaBrain(
      state,
      baseSnapshot({ stormPhase: 'warning', stormTimerS: 2.8 }),
      0.1,
    );
    expect(warn.intents.playHazardChirp).toBe(true);
    expect(warn.intents.earFlick).toBe(true);
    expect(warn.intents.bubble?.mood).toBe('warning');

    // Subsequent frame in same warning cycle does not repeat
    const repeat = stepNovaBrain(
      state,
      baseSnapshot({ stormPhase: 'warning', stormTimerS: 2.0 }),
      0.1,
    );
    expect(repeat.intents.playHazardChirp).toBe(false);
  });

  it('reduces night follow rest gap when far from ship at Tier 80 and calms when petted', () => {
    const state = createInitialNovaBrainState(80);
    state.nightNerveCooldownS = 0;

    // Daytime -> normal follow gap
    const day = stepNovaBrain(state, baseSnapshot({ playerX: 250, playerY: 0, isNight: false }), 0.1);
    expect(day.intents.followRestGapPx).toBe(NOVA_FOLLOW_REST_GAP);
    expect(state.isNervousAtNight).toBe(false);

    // Night & >8 tiles from ship -> tighter follow gap & nervous bubble
    const night = stepNovaBrain(state, baseSnapshot({ playerX: 250, playerY: 0, isNight: true }), 0.1);
    expect(night.intents.followRestGapPx).toBe(GAME_CONSTANTS.NOVA.NIGHT_FOLLOW_REST_GAP_PX);
    expect(night.intents.followRestGapPx).toBeLessThan(NOVA_FOLLOW_REST_GAP);
    expect(state.isNervousAtNight).toBe(true);
    expect(night.intents.bubble).not.toBeNull();

    // Petting clears nervous flag with soothing line
    applyPetBond(state);
    expect(state.isNervousAtNight).toBe(false);
  });

  it('enforces Fetch eligibility (samples/minor finds only, >8 tiles), cooldown, and collect-once delivery', () => {
    // Rejects parts, story spots, and too-close items
    const ineligible = findEligibleFetchTarget(
      0,
      0,
      [
        { kind: 'part', id: 'part_camera', x: 10 * 16, y: 0, label: 'Camera' },
        { kind: 'story_spot', id: 'ss_1', x: 10 * 16, y: 0, label: 'Crater' },
        { kind: 'sample', id: 's_close', x: 4 * 16, y: 0, label: 'Close Sample' },
      ],
      false,
    );
    expect(ineligible).toBeNull();

    const candidate = findEligibleFetchTarget(
      0,
      0,
      [{ kind: 'sample', id: 's_far', x: 10 * 16, y: 0, label: 'Hematite' }],
      false,
    );
    expect(candidate?.id).toBe('s_far');

    const state = createInitialNovaBrainState(80);
    const start = startNovaFetch(state, candidate);
    expect(start.started).toBe(true);
    expect(state.behaviour).toBe('fetching_out');

    // Outbound leg reaches item -> switches to fetching_back
    const out = stepNovaBrain(
      state,
      baseSnapshot({ playerX: 0, playerY: 0, novaX: 10 * 16 - 5, novaY: 0 }),
      0.1,
    );
    expect(state.behaviour).toBe('fetching_back');
    expect(out.intents.carryingItem).toBe(true);

    // Return leg arrives at player -> emits collectFetchTarget once & starts cooldown
    const back = stepNovaBrain(
      state,
      baseSnapshot({ playerX: 0, playerY: 0, novaX: 10, novaY: 0 }),
      0.1,
    );
    expect(back.intents.collectFetchTarget?.id).toBe('s_far');
    expect(state.behaviour).toBe('follow');
    expect(state.fetchCooldownS).toBe(GAME_CONSTANTS.NOVA.FETCH_COOLDOWN_S);

    // Cooldown prevents immediate re-fetch, and next frame does not duplicate collection
    const secondFrame = stepNovaBrain(
      state,
      baseSnapshot({ playerX: 0, playerY: 0, novaX: 10, novaY: 0 }),
      0.1,
    );
    expect(secondFrame.intents.collectFetchTarget).toBeNull();
    expect(startNovaFetch(state, candidate).started).toBe(false);
  });

  it('sits beside idle player after ~5 seconds when Reduce Motion is respected', () => {
    const state = createInitialNovaBrainState(0);
    stepNovaBrain(state, baseSnapshot({ playerIsMoving: false, reduceMotion: true }), GAME_CONSTANTS.NOVA.IDLE_SIT_DELAY_S + 0.1);
    expect(state.behaviour).toBe('sitting');

    // Moving stands NOVA back up; Reduce Motion suppresses ear-perk/flick flags
    state.earPerkTimerS = 1.0;
    const moving = stepNovaBrain(state, baseSnapshot({ playerIsMoving: true, reduceMotion: true }), 0.1);
    expect(state.behaviour).toBe('follow');
    expect(moving.intents.earPerk).toBe(false);
  });
});
