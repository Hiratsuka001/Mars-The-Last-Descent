import { describe, expect, it } from 'vitest';
import { GAME_CONSTANTS } from '../../../data/gameFacts';
import { MARS_ROVER_CONSTANTS } from '../rover';
import {
  canDriveBetween,
  createTrialRuntime,
  formatTrialTime,
  placeTrialTracks,
  resolveTrialReward,
  sanitizeTrialBestTimes,
  stepTrial,
  type TrialTrack,
} from '../timeTrials';
import {
  acceptBounty,
  applyBountyEvent,
  BOUNTY_DEFS_BY_ID,
  createBountyState,
  dropBounty,
  getBountyOffers,
  refreshBountyBoard,
  sanitizeBountyState,
  type BountySupply,
} from '../bounties';

const cfg = GAME_CONSTANTS.TIME_TRIAL;
const open = () => true;

describe('time trial courses', () => {
  it('par speed stays tied to half the rover top speed', () => {
    expect(cfg.PAR_SPEED_PX_S).toBe(MARS_ROVER_CONSTANTS.MAX_SPEED / 2);
  });

  it('places one looped course per slot on open ground, deterministically', () => {
    const a = placeTrialTracks({ seed: 't1', shipTileX: 0, shipTileY: 0, isDrivable: open });
    const b = placeTrialTracks({ seed: 't1', shipTileX: 0, shipTileY: 0, isDrivable: open });
    expect(a).toEqual(b);
    expect(a).toHaveLength(cfg.CENTER_DIST_TILES.length);
    for (const t of a) {
      expect(t.gates).toHaveLength(cfg.CHECKPOINTS + 1);
      expect(t.id).toBe(`trial_${t.gates[0].tileX}_${t.gates[0].tileY}`);
      expect(t.parS).toBeGreaterThan(0);
      for (let i = 0; i < t.gates.length; i++) {
        for (let j = 0; j < i; j++) {
          expect(Math.hypot(t.gates[i].tileX - t.gates[j].tileX, t.gates[i].tileY - t.gates[j].tileY)).toBeGreaterThanOrEqual(4);
        }
      }
    }
  });

  it('skips a course that cannot be linked by drivable ground', () => {
    // A wall of rock at x = 30..32 cuts through everything east of the ship
    const walled = (x: number) => x < 30 || x > 32;
    const tracks = placeTrialTracks({ seed: 't2', shipTileX: 0, shipTileY: 0, isDrivable: walled });
    for (const t of tracks) {
      for (let g = 0; g < t.gates.length; g++) {
        expect(canDriveBetween(t.gates[g], t.gates[(g + 1) % t.gates.length], walled)).toBe(true);
      }
    }
    expect(canDriveBetween({ tileX: 25, tileY: 0 }, { tileX: 36, tileY: 0 }, walled)).toBe(false);
  });
});

describe('running a course', () => {
  const track: TrialTrack = {
    id: 'trial_0_0',
    name: 'Test Loop',
    gates: [
      { tileX: 0, tileY: 0, worldX: 8, worldY: 8 },
      { tileX: 10, tileY: 0, worldX: 168, worldY: 8 },
      { tileX: 10, tileY: 10, worldX: 168, worldY: 168 },
    ],
    lengthPx: 500,
    parS: 6,
  };
  const base = { tracks: [track], dt: 1, isPaused: false, isDriving: true, batteryEmpty: false, blocked: false };
  const at = (g: number) => ({ roverX: track.gates[g].worldX, roverY: track.gates[g].worldY });

  it('starts at the start gate, counts gates in order, and finishes back at the start', () => {
    const rt = createTrialRuntime();
    expect(stepTrial(rt, { ...base, ...at(0) })?.kind).toBe('start');
    // Skipping ahead to gate 2 does nothing
    expect(stepTrial(rt, { ...base, ...at(2) })).toBeNull();
    expect(stepTrial(rt, { ...base, ...at(1) })).toMatchObject({ kind: 'gate', passed: 1, total: 2 });
    expect(stepTrial(rt, { ...base, ...at(2) })).toMatchObject({ kind: 'gate', passed: 2, total: 2 });
    const fin = stepTrial(rt, { ...base, ...at(0) });
    // Four 1 s frames after the start: gate 2 (ignored), gate 1, gate 2, finish
    expect(fin).toMatchObject({ kind: 'finish', timeS: 4 });
    // Sitting on the start gate does not restart until the rover leaves it
    expect(stepTrial(rt, { ...base, ...at(0) })).toBeNull();
    expect(stepTrial(rt, { ...base, ...at(1) })).toBeNull();
    expect(stepTrial(rt, { ...base, ...at(0) })?.kind).toBe('start');
  });

  it('holds the clock while paused and cancels on dismount, empty battery or timeout', () => {
    const rt = createTrialRuntime();
    stepTrial(rt, { ...base, ...at(0) });
    stepTrial(rt, { ...base, ...at(1), isPaused: true, dt: 50 });
    expect(rt.run?.elapsedS).toBe(0);
    expect(stepTrial(rt, { ...base, ...at(1), isDriving: false })).toMatchObject({ kind: 'cancel', reason: 'dismount' });

    const rt2 = createTrialRuntime();
    stepTrial(rt2, { ...base, ...at(0) });
    expect(stepTrial(rt2, { ...base, ...at(1), batteryEmpty: true })).toMatchObject({ kind: 'cancel', reason: 'battery' });

    const rt3 = createTrialRuntime();
    stepTrial(rt3, { ...base, ...at(0) });
    expect(stepTrial(rt3, { ...base, roverX: 400, roverY: 400, dt: cfg.MAX_RUN_S + 1 })).toMatchObject({
      kind: 'cancel',
      reason: 'timeout',
    });
  });

  it('pays the finish and par rewards once per course', () => {
    expect(resolveTrialReward(undefined, 10, 6)).toMatchObject({ rp: cfg.FINISH_RP, firstFinish: true, beatPar: false });
    expect(resolveTrialReward(10, 5.5, 6)).toMatchObject({ rp: cfg.PAR_RP, beatPar: true, newBest: true });
    expect(resolveTrialReward(5.5, 5, 6)).toMatchObject({ rp: 0, newBest: true });
    expect(resolveTrialReward(undefined, 5, 6).rp).toBe(cfg.FINISH_RP + cfg.PAR_RP);
    expect(resolveTrialReward(5, 7, 6)).toMatchObject({ rp: 0, newBest: false });
  });

  it('formats and sanitises times', () => {
    expect(formatTrialTime(65.25)).toBe('1:05.3');
    expect(formatTrialTime(9.04)).toBe('0:09.0');
    expect(sanitizeTrialBestTimes({ trial_1_2: 12.34, trial_x: 5, trial_3_4: -1, foo: 2 })).toEqual({ trial_1_2: 12.3 });
    expect(sanitizeTrialBestTimes(null)).toEqual({});
  });
});

describe('bounties', () => {
  const supply: BountySupply = { remainingSamples: 10, remainingVistas: 5, remainingMasts: 6, roverUnlocked: true, trialTracks: 3 };

  it('offers a seeded board per sol, without impossible or active bounties', () => {
    const s = createBountyState();
    refreshBountyBoard(s, 1);
    const offers = getBountyOffers(s, 'seed', supply);
    expect(offers).toHaveLength(GAME_CONSTANTS.BOUNTY.OFFERS);
    expect(getBountyOffers(s, 'seed', supply)).toEqual(offers);
    const noRover = getBountyOffers(s, 'seed', { ...supply, roverUnlocked: false, remainingMasts: 1, remainingVistas: 0 });
    for (const o of noRover) expect(['trial_finish', 'trial_par', 'weather_repair', 'vista_photo']).not.toContain(o.kind);
  });

  it('accepts up to the limit, counts only matching events, pays on completion, and allows dropping', () => {
    const s = createBountyState();
    refreshBountyBoard(s, 1);
    const offers = getBountyOffers(s, 'seed', supply);
    expect(acceptBounty(s, offers[0].id, offers)).toBe('accepted');
    expect(acceptBounty(s, offers[1].id, offers)).toBe('accepted');
    expect(acceptBounty(s, offers[2].id, offers)).toBe('full');
    expect(acceptBounty(s, 'b_nope', offers)).toBe('not_offered');
    // Accepted offers leave the board until the next sol
    const after = getBountyOffers(s, 'seed', supply).map((o) => o.id);
    expect(after).not.toContain(offers[0].id);
    expect(after).not.toContain(offers[1].id);

    const first = BOUNTY_DEFS_BY_ID[s.active[0].id];
    let done = [] as ReturnType<typeof applyBountyEvent>;
    for (let i = 0; i < first.target; i++) done = applyBountyEvent(s, first.kind);
    expect(done.map((d) => d.id)).toContain(first.id);
    expect(s.active.some((a) => a.id === first.id)).toBe(false);
    expect(s.completedCount).toBeGreaterThanOrEqual(1);

    const hadActive = s.active.length > 0;
    expect(dropBounty(s, s.active[0]?.id ?? 'none')).toBe(hadActive);
    expect(s.active).toHaveLength(0);

    refreshBountyBoard(s, 2);
    expect(s.taken).toEqual([]);
  });

  it('sanitises saved state', () => {
    const s = sanitizeBountyState({
      active: [{ id: 'b_wx_2', progress: 9 }, { id: 'b_wx_2', progress: 0 }, { id: 'bad', progress: 1 }, { id: 'b_o2_2' }],
      boardSol: 3,
      taken: ['b_wx_2', 'nope'],
      completedCount: 4,
    });
    expect(s.active).toEqual([
      { id: 'b_wx_2', progress: 1 },
      { id: 'b_o2_2', progress: 0 },
    ]);
    expect(s.taken).toEqual(['b_wx_2']);
    expect(s.boardSol).toBe(3);
    expect(s.completedCount).toBe(4);
    expect(sanitizeBountyState('x')).toEqual(createBountyState());
  });
});
