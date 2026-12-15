/**
 * Ship Terminal bounties: short field jobs offered on the terminal's bounty
 * board. The board shows a few offers per sol (seeded, never random), up to
 * two can be active, and each pays RP the moment it is completed.
 *
 * Progress only counts after a bounty is accepted. Bounties on things the
 * world has a limited number of (vistas, masts, samples) are only offered
 * while enough are left to finish them.
 *
 * Pure rules with no React or DOM.
 */
import { GAME_CONSTANTS } from '../../data/gameFacts';
import { SeededRNG } from '../../world/noise';

export type BountyKind =
  | 'minor_find'
  | 'sample'
  | 'vista_photo'
  | 'weather_repair'
  | 'o2_cache'
  | 'trial_finish'
  | 'trial_par';

export interface BountyDef {
  id: string;
  kind: BountyKind;
  target: number;
  rewardRp: number;
  title: string;
}

export const BOUNTY_DEFS: readonly BountyDef[] = [
  { id: 'b_finds_4', kind: 'minor_find', target: 4, rewardRp: 2, title: 'Pick up 4 field finds' },
  { id: 'b_finds_8', kind: 'minor_find', target: 8, rewardRp: 4, title: 'Pick up 8 field finds' },
  { id: 'b_samples_2', kind: 'sample', target: 2, rewardRp: 3, title: 'Collect 2 geology samples' },
  { id: 'b_vista_2', kind: 'vista_photo', target: 2, rewardRp: 2, title: 'Photograph 2 vistas' },
  { id: 'b_wx_2', kind: 'weather_repair', target: 2, rewardRp: 3, title: 'Repair 2 weather masts' },
  { id: 'b_o2_2', kind: 'o2_cache', target: 2, rewardRp: 2, title: 'Dig up 2 buried O₂ caches' },
  { id: 'b_trial_1', kind: 'trial_finish', target: 1, rewardRp: 2, title: 'Finish a rover time trial' },
  { id: 'b_par_1', kind: 'trial_par', target: 1, rewardRp: 3, title: 'Beat par on a rover time trial' },
];

export const BOUNTY_DEFS_BY_ID: Readonly<Record<string, BountyDef>> = Object.fromEntries(
  BOUNTY_DEFS.map((d) => [d.id, d]),
);

export interface ActiveBounty {
  id: string;
  progress: number;
}

export interface BountyState {
  active: ActiveBounty[];
  /** Sol the board was last refreshed for. */
  boardSol: number;
  /** Offers already accepted from this sol's board (they do not come back until the next sol). */
  taken: string[];
  completedCount: number;
}

export function createBountyState(): BountyState {
  return { active: [], boardSol: 0, taken: [], completedCount: 0 };
}

/** What the world still has enough of to finish a bounty. */
export interface BountySupply {
  remainingSamples: number;
  remainingVistas: number;
  remainingMasts: number;
  roverUnlocked: boolean;
  trialTracks: number;
}

export function isBountyPossible(def: BountyDef, supply: BountySupply, progress = 0): boolean {
  const need = def.target - progress;
  switch (def.kind) {
    case 'sample':
      return supply.remainingSamples >= need;
    case 'vista_photo':
      return supply.remainingVistas >= need;
    case 'weather_repair':
      return supply.remainingMasts >= need;
    case 'trial_finish':
    case 'trial_par':
      // Any course counts, including ones already finished or under par
      return supply.roverUnlocked && supply.trialTracks > 0;
    default:
      return true;
  }
}

/** Starts a new board when the sol changes (taken offers come back). */
export function refreshBountyBoard(state: BountyState, sol: number): void {
  if (state.boardSol !== sol) {
    state.boardSol = sol;
    state.taken = [];
  }
}

/** This sol's offers: a seeded shuffle of possible bounties, minus active and taken ones. */
export function getBountyOffers(state: BountyState, seed: string, supply: BountySupply): BountyDef[] {
  const rng = new SeededRNG(`${seed}_bounty_${state.boardSol}`);
  const order = BOUNTY_DEFS.map((d) => ({ d, k: rng.next() })).sort((a, b) => a.k - b.k);
  const out: BountyDef[] = [];
  for (const { d } of order) {
    if (out.length >= GAME_CONSTANTS.BOUNTY.OFFERS) break;
    if (state.taken.includes(d.id)) continue;
    if (state.active.some((a) => a.id === d.id)) continue;
    if (!isBountyPossible(d, supply)) continue;
    out.push(d);
  }
  return out;
}

export type AcceptBountyResult = 'accepted' | 'full' | 'not_offered';

export function acceptBounty(state: BountyState, id: string, offers: readonly BountyDef[]): AcceptBountyResult {
  if (!offers.some((o) => o.id === id)) return 'not_offered';
  if (state.active.length >= GAME_CONSTANTS.BOUNTY.MAX_ACTIVE) return 'full';
  state.active.push({ id, progress: 0 });
  state.taken.push(id);
  return 'accepted';
}

export function dropBounty(state: BountyState, id: string): boolean {
  const before = state.active.length;
  state.active = state.active.filter((a) => a.id !== id);
  return state.active.length !== before;
}

/** Counts an event toward active bounties; returns the ones it completed (removed from active). */
export function applyBountyEvent(state: BountyState, kind: BountyKind, amount = 1): BountyDef[] {
  const done: BountyDef[] = [];
  const keep: ActiveBounty[] = [];
  for (const a of state.active) {
    const def = BOUNTY_DEFS_BY_ID[a.id];
    if (!def) continue;
    if (def.kind === kind) a.progress = Math.min(def.target, a.progress + amount);
    if (a.progress >= def.target) {
      done.push(def);
      state.completedCount++;
    } else {
      keep.push(a);
    }
  }
  state.active = keep;
  return done;
}

/** Cleans a saved bounty state. */
export function sanitizeBountyState(raw: unknown): BountyState {
  const out = createBountyState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const r = raw as Record<string, unknown>;
  if (typeof r.boardSol === 'number' && Number.isInteger(r.boardSol) && r.boardSol >= 0 && r.boardSol < 1e6) {
    out.boardSol = r.boardSol;
  }
  if (typeof r.completedCount === 'number' && Number.isInteger(r.completedCount) && r.completedCount >= 0) {
    out.completedCount = Math.min(r.completedCount, 1e6);
  }
  if (Array.isArray(r.taken)) {
    out.taken = [...new Set(r.taken.filter((id): id is string => typeof id === 'string' && id in BOUNTY_DEFS_BY_ID))];
  }
  if (Array.isArray(r.active)) {
    for (const item of r.active) {
      if (out.active.length >= GAME_CONSTANTS.BOUNTY.MAX_ACTIVE) break;
      if (!item || typeof item !== 'object') continue;
      const { id, progress } = item as { id?: unknown; progress?: unknown };
      if (typeof id !== 'string' || !(id in BOUNTY_DEFS_BY_ID)) continue;
      if (out.active.some((a) => a.id === id)) continue;
      const def = BOUNTY_DEFS_BY_ID[id];
      const p = typeof progress === 'number' && Number.isFinite(progress) ? Math.floor(progress) : 0;
      out.active.push({ id, progress: Math.max(0, Math.min(def.target - 1, p)) });
    }
  }
  return out;
}
