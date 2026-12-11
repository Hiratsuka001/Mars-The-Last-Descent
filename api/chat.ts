import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildNovaSystemPrompt } from '../src/data/novaKnowledge';
import type { MarsGameContext, MoonGameContext, NovaGameContext } from '../src/data/novaContext';
import { QUEST_DEFINITIONS } from '../src/data/quests';
import {
  ALL_MINOR_ANALYSIS_CATEGORIES,
  ALL_SAMPLE_ANALYSIS_IDS,
} from '../src/data/rockAnalysis';
import { STORY_SPOT_DEFINITIONS } from '../src/data/storySpots';

const KNOWN_QUEST_IDS: ReadonlySet<string> = new Set(Object.keys(QUEST_DEFINITIONS));
const KNOWN_STORY_SPOT_KINDS: ReadonlySet<string> = new Set(Object.keys(STORY_SPOT_DEFINITIONS));
const KNOWN_SAMPLE_IDS: ReadonlySet<string> = new Set(ALL_SAMPLE_ANALYSIS_IDS);
const KNOWN_MINOR_CATEGORIES: ReadonlySet<string> = new Set<string>(ALL_MINOR_ANALYSIS_CATEGORIES);
const DROP_DIRECTION_PATTERN = /^\d{1,4}m (N|NE|E|SE|S|SW|W|NW)$/;
// The world is endless, so a player can wander any distance from the beacon. Cap the
// number NOVA sees instead of rejecting the request (rejecting broke NOVA chat entirely).
export const MAX_SIGNAL_DISTANCE_TILES = 9999;

/** Keeps only IDs the game defines (deduplicated); undefined stays undefined. */
export function keepKnownIds(values: string[] | undefined, known: ReadonlySet<string>): string[] | undefined {
  if (values === undefined) return undefined;
  return [...new Set(values.filter((v) => known.has(v)))];
}

/** Accepts only the "<distance>m <compass>" label the game produces, e.g. "40m NE". */
export function normalizeDropDirection(value: string | undefined): string | undefined {
  return value !== undefined && DROP_DIRECTION_PATTERN.test(value) ? value : undefined;
}

const DEFAULT_PRIMARY_MODEL = 'gemini-3.6-flash';
const DEFAULT_FALLBACK_MODEL = 'gemini-3.5-flash';

export const MAX_BODY_BYTES = 24 * 1024; // 24 KB
export const MAX_GAME_CONTEXT_BYTES = 4 * 1024; // 4 KB
export const MAX_MESSAGES = 12;
export const MAX_MESSAGE_CHARS = 1500;
export const MAX_TOTAL_MESSAGE_CHARS = 8000;
export const RATE_LIMIT_WINDOW_MS = 60_000;
export const RATE_LIMIT_MAX_REQUESTS = 20;

export function getActiveGeminiModels(overrideModel?: string): string[] {
  const configured = (overrideModel || process.env.GEMINI_MODEL || process.env.VITE_GEMINI_MODEL || '').trim();
  const primary = configured || DEFAULT_PRIMARY_MODEL;
  return primary === DEFAULT_FALLBACK_MODEL ? [primary] : [primary, DEFAULT_FALLBACK_MODEL];
}

export const ACTIVE_GEMINI_MODELS = [DEFAULT_PRIMARY_MODEL, DEFAULT_FALLBACK_MODEL] as const;

export interface GeminiContentPart {
  text?: string;
  thought?: boolean;
}

export interface GeminiContentMessage {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

export interface GeminiProxyPayload {
  contents?: unknown;
  location?: unknown;
  gameContext?: unknown;
  systemPrompt?: unknown;
  systemInstruction?: unknown;
  system_instruction?: unknown;
}

export interface GeminiProxyResult {
  status: number;
  body: {
    reply?: string;
    model?: string;
    error?: string;
  };
}

export interface ChatRequestContext {
  apiKey: string;
  allowedOrigins?: string;
}

interface VercelRequest extends IncomingMessage {
  body?: unknown;
  method?: string;
}

interface VercelResponse extends ServerResponse {
  status?: (code: number) => VercelResponse;
  json?: (data: unknown) => void;
}

interface GeminiCandidate {
  finishReason?: string;
  content?: { parts?: GeminiContentPart[] };
}

class PayloadTooLargeError extends Error {
  constructor(message = 'Request body exceeds maximum allowed size.') {
    super(message);
    this.name = 'PayloadTooLargeError';
  }
}

// Note: In-memory rate limiting is per warm instance on Vercel serverless functions
// and does not share counters across concurrent or newly cold-started instances.
interface RateLimitEntry {
  count: number;
  resetAt: number;
}
const ipRateLimitStore = new Map<string, RateLimitEntry>();

/** Test-only helpers: inspect and clear the in-memory rate-limit store. */
export function getRateLimitStoreSizeForTests(): number {
  return ipRateLimitStore.size;
}
export function resetRateLimitStoreForTests(): void {
  ipRateLimitStore.clear();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasDisallowedKeys(obj: Record<string, unknown>, allowedKeys: readonly string[]): boolean {
  const allowed = new Set(allowedKeys);
  return Object.keys(obj).some((k) => !allowed.has(k));
}

function isSafeString(value: unknown, maxLen: number): value is string {
  return (
    typeof value === 'string' &&
    value.length <= maxLen &&
    !/[<>\r\n\0]/.test(value)
  );
}

function isStringArray(value: unknown, maxItems: number, maxItemLen = 64): value is string[] {
  if (!Array.isArray(value) || value.length > maxItems) return false;
  return value.every((item) => isSafeString(item, maxItemLen) && item.length > 0);
}

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

const VALID_BIOMES = new Set(['rocky', 'desert', 'snow', 'grassland']);
const OPTIONAL_UPGRADE_KEYS = [
  'stormResist',
  'headlamp',
  'coldResist',
  'o2Tank',
  'drone',
  'droneRange',
  'droneBattery',
  'rockAnalyser',
] as const;

const ALL_CONTEXT_UPGRADE_KEYS = ['jetpack', 'scan', 'minimap', ...OPTIONAL_UPGRADE_KEYS] as const;
const VALID_STORM_STATES = new Set(['clear', 'warning', 'active']);
const VALID_SIGNAL_DIRS = new Set(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);
const VALID_NOVA_BEHAVIOURS = new Set([
  'follow',
  'sitting',
  'trotting_reaction',
  'digging_trot',
  'digging_action',
  'digging_sit',
  'hazard_alert',
  'fetching_out',
  'fetching_back',
]);
const MARS_CONTEXT_KEYS = [
  'location',
  'solNumber',
  'clock',
  'isNight',
  'biome',
  'collectedPartIds',
  'completedEquipmentIds',
  'collectedSampleIds',
  'discoveredLandmarkIds',
  'canyonSounded',
  'researchPoints',
  'upgrades',
  'sprintEnergy',
  'sonarCooldownS',
  'moraleBoostS',
  'isShipRepaired',
  'nearObjectName',
  'minorFindsCount',
  'discoveredStorySpotKinds',
  'supplyDropsClaimed',
  'activeDropDirection',
  'activeQuestIds',
  'completedQuestIds',
  'stormState',
  'isSheltered',
  'analysedSampleIds',
  'analysedMinorCategories',
  'signalStrengthPct',
  'signalDirection',
  'signalDistanceTiles',
  'mysterySiteDiscovered',
  'roverUnlocked',
  'isDrivingRover',
  'roverBatteryPct',
  'novaBond',
  'novaBehaviour',
  'oxygenPct',
  'relaxedMode',
] as const;

const MOON_CONTEXT_KEYS = [
  'location',
  'relicIds',
  'monumentIds',
  'lunarRockIds',
  'iceScannedIds',
  'secretIds',
  'thumperFired',
  'ridingLrv',
  'chapterCompleted',
] as const;

/**
 * Validates the shape and size of the client-supplied gameContext snapshot.
 */
export function validateGameContext(
  raw: unknown,
): { ok: true; value?: NovaGameContext } | { ok: false; status: number; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: undefined };
  }
  if (!isPlainObject(raw)) {
    return { ok: false, status: 400, error: 'gameContext must be a JSON object.' };
  }
  if (Buffer.byteLength(JSON.stringify(raw), 'utf8') > MAX_GAME_CONTEXT_BYTES) {
    return { ok: false, status: 413, error: 'gameContext exceeds maximum allowed size.' };
  }

  if (raw.location === 'mars') {
    if (hasDisallowedKeys(raw, MARS_CONTEXT_KEYS)) {
      return { ok: false, status: 400, error: 'gameContext contains unsupported fields.' };
    }
    if (
      !isFiniteInRange(raw.solNumber, 0, 100_000) ||
      !isSafeString(raw.clock, 16) ||
      typeof raw.isNight !== 'boolean' ||
      (raw.biome !== undefined && (typeof raw.biome !== 'string' || !VALID_BIOMES.has(raw.biome))) ||
      !isStringArray(raw.collectedPartIds, 16) ||
      !isStringArray(raw.completedEquipmentIds, 16) ||
      !isStringArray(raw.collectedSampleIds, 32) ||
      !isStringArray(raw.discoveredLandmarkIds, 32) ||
      typeof raw.canyonSounded !== 'boolean' ||
      !isFiniteInRange(raw.researchPoints, 0, 100_000) ||
      !isPlainObject(raw.upgrades) ||
      hasDisallowedKeys(raw.upgrades, ALL_CONTEXT_UPGRADE_KEYS) ||
      !isFiniteInRange(raw.upgrades.jetpack, 0, 10) ||
      !isFiniteInRange(raw.upgrades.scan, 0, 10) ||
      !isFiniteInRange(raw.upgrades.minimap, 0, 10) ||
      OPTIONAL_UPGRADE_KEYS.some(
        (k) => raw.upgrades && (raw.upgrades as Record<string, unknown>)[k] !== undefined && !isFiniteInRange((raw.upgrades as Record<string, unknown>)[k], 0, 10),
      ) ||
      !isFiniteInRange(raw.sprintEnergy, 0, 1000) ||
      !isFiniteInRange(raw.sonarCooldownS, 0, 1000) ||
      !isFiniteInRange(raw.moraleBoostS, 0, 1000) ||
      typeof raw.isShipRepaired !== 'boolean' ||
      (raw.nearObjectName !== undefined && !isSafeString(raw.nearObjectName, 120)) ||
      (raw.minorFindsCount !== undefined && !isFiniteInRange(raw.minorFindsCount, 0, 100_000)) ||
      (raw.discoveredStorySpotKinds !== undefined && !isStringArray(raw.discoveredStorySpotKinds, 16)) ||
      (raw.supplyDropsClaimed !== undefined && !isFiniteInRange(raw.supplyDropsClaimed, 0, 10_000)) ||
      (raw.activeDropDirection !== undefined && !isSafeString(raw.activeDropDirection, 32)) ||
      (raw.activeQuestIds !== undefined && !isStringArray(raw.activeQuestIds, 4)) ||
      (raw.completedQuestIds !== undefined && !isStringArray(raw.completedQuestIds, 32)) ||
      (raw.stormState !== undefined && (typeof raw.stormState !== 'string' || !VALID_STORM_STATES.has(raw.stormState))) ||
      (raw.isSheltered !== undefined && typeof raw.isSheltered !== 'boolean') ||
      (raw.analysedSampleIds !== undefined && !isStringArray(raw.analysedSampleIds, 16)) ||
      (raw.analysedMinorCategories !== undefined && !isStringArray(raw.analysedMinorCategories, 16)) ||
      (raw.signalStrengthPct !== undefined && !isFiniteInRange(raw.signalStrengthPct, 0, 100)) ||
      (raw.signalDirection !== undefined && (typeof raw.signalDirection !== 'string' || !VALID_SIGNAL_DIRS.has(raw.signalDirection))) ||
      (raw.signalDistanceTiles !== undefined && !isFiniteInRange(raw.signalDistanceTiles, 0, Number.MAX_SAFE_INTEGER)) ||
      (raw.mysterySiteDiscovered !== undefined && typeof raw.mysterySiteDiscovered !== 'boolean') ||
      (raw.roverUnlocked !== undefined && typeof raw.roverUnlocked !== 'boolean') ||
      (raw.isDrivingRover !== undefined && typeof raw.isDrivingRover !== 'boolean') ||
      (raw.roverBatteryPct !== undefined && !isFiniteInRange(raw.roverBatteryPct, 0, 100)) ||
      (raw.novaBond !== undefined && !isFiniteInRange(raw.novaBond, 0, 100)) ||
      (raw.novaBehaviour !== undefined && (typeof raw.novaBehaviour !== 'string' || !VALID_NOVA_BEHAVIOURS.has(raw.novaBehaviour))) ||
      (raw.oxygenPct !== undefined && !isFiniteInRange(raw.oxygenPct, 0, 100)) ||
      (raw.relaxedMode !== undefined && typeof raw.relaxedMode !== 'boolean')
    ) {
      return { ok: false, status: 400, error: 'Invalid Mars gameContext shape.' };
    }

    const validMars: MarsGameContext = {
      location: 'mars',
      solNumber: Math.floor(raw.solNumber),
      clock: raw.clock,
      isNight: raw.isNight,
      biome: raw.biome as MarsGameContext['biome'],
      collectedPartIds: [...raw.collectedPartIds],
      completedEquipmentIds: [...raw.completedEquipmentIds],
      collectedSampleIds: [...raw.collectedSampleIds],
      discoveredLandmarkIds: [...raw.discoveredLandmarkIds],
      canyonSounded: raw.canyonSounded,
      researchPoints: Math.floor(raw.researchPoints),
      upgrades: {
        jetpack: Math.floor(raw.upgrades.jetpack),
        scan: Math.floor(raw.upgrades.scan),
        minimap: Math.floor(raw.upgrades.minimap),
        ...(raw.upgrades.stormResist !== undefined ? { stormResist: Math.floor(raw.upgrades.stormResist as number) } : {}),
        ...(raw.upgrades.headlamp !== undefined ? { headlamp: Math.floor(raw.upgrades.headlamp as number) } : {}),
        ...(raw.upgrades.coldResist !== undefined ? { coldResist: Math.floor(raw.upgrades.coldResist as number) } : {}),
        ...(raw.upgrades.o2Tank !== undefined ? { o2Tank: Math.floor(raw.upgrades.o2Tank as number) } : {}),
        ...(raw.upgrades.drone !== undefined ? { drone: Math.floor(raw.upgrades.drone as number) } : {}),
        ...(raw.upgrades.droneRange !== undefined ? { droneRange: Math.floor(raw.upgrades.droneRange as number) } : {}),
        ...(raw.upgrades.droneBattery !== undefined ? { droneBattery: Math.floor(raw.upgrades.droneBattery as number) } : {}),
        ...(raw.upgrades.rockAnalyser !== undefined ? { rockAnalyser: Math.floor(raw.upgrades.rockAnalyser as number) } : {}),
      },
      sprintEnergy: raw.sprintEnergy,
      sonarCooldownS: raw.sonarCooldownS,
      moraleBoostS: raw.moraleBoostS,
      isShipRepaired: raw.isShipRepaired,
      nearObjectName: raw.nearObjectName,
      minorFindsCount: raw.minorFindsCount !== undefined ? Math.floor(raw.minorFindsCount) : undefined,
      // IDs and the direction label end up in NOVA's prompt, so only values the game itself
      // can produce get through. Unknown values are dropped rather than rejected, so a page
      // built from a slightly different game version still gets answers from NOVA.
      discoveredStorySpotKinds: keepKnownIds(raw.discoveredStorySpotKinds, KNOWN_STORY_SPOT_KINDS),
      supplyDropsClaimed: raw.supplyDropsClaimed !== undefined ? Math.floor(raw.supplyDropsClaimed) : undefined,
      activeDropDirection: normalizeDropDirection(raw.activeDropDirection),
      activeQuestIds: keepKnownIds(raw.activeQuestIds, KNOWN_QUEST_IDS),
      completedQuestIds: keepKnownIds(raw.completedQuestIds, KNOWN_QUEST_IDS),
      stormState: raw.stormState as MarsGameContext['stormState'],
      isSheltered: raw.isSheltered,
      analysedSampleIds: keepKnownIds(raw.analysedSampleIds, KNOWN_SAMPLE_IDS),
      analysedMinorCategories: keepKnownIds(raw.analysedMinorCategories, KNOWN_MINOR_CATEGORIES),
      signalStrengthPct: raw.signalStrengthPct !== undefined ? Math.floor(raw.signalStrengthPct) : undefined,
      signalDirection: raw.signalDirection as MarsGameContext['signalDirection'],
      signalDistanceTiles: raw.signalDistanceTiles !== undefined ? Math.min(Math.floor(raw.signalDistanceTiles), MAX_SIGNAL_DISTANCE_TILES) : undefined,
      mysterySiteDiscovered: raw.mysterySiteDiscovered,
      roverUnlocked: raw.roverUnlocked,
      isDrivingRover: raw.isDrivingRover,
      roverBatteryPct: raw.roverBatteryPct !== undefined ? Math.floor(raw.roverBatteryPct) : undefined,
      novaBond: raw.novaBond !== undefined ? Math.min(100, Math.max(0, Math.round(raw.novaBond))) : undefined,
      novaBehaviour: raw.novaBehaviour as MarsGameContext['novaBehaviour'],
      oxygenPct:
        raw.oxygenPct !== undefined ? Math.min(100, Math.max(0, Math.round(raw.oxygenPct))) : undefined,
      relaxedMode: raw.relaxedMode,
    };
    return { ok: true, value: validMars };
  }

  if (raw.location === 'moon') {
    if (hasDisallowedKeys(raw, MOON_CONTEXT_KEYS)) {
      return { ok: false, status: 400, error: 'gameContext contains unsupported fields.' };
    }
    if (
      !isStringArray(raw.relicIds, 24) ||
      !isStringArray(raw.monumentIds, 24) ||
      !isStringArray(raw.lunarRockIds, 24) ||
      !isStringArray(raw.iceScannedIds, 24) ||
      !isStringArray(raw.secretIds, 24) ||
      typeof raw.thumperFired !== 'boolean' ||
      typeof raw.ridingLrv !== 'boolean' ||
      typeof raw.chapterCompleted !== 'boolean'
    ) {
      return { ok: false, status: 400, error: 'Invalid Moon gameContext shape.' };
    }

    const validMoon: MoonGameContext = {
      location: 'moon',
      relicIds: [...raw.relicIds],
      monumentIds: [...raw.monumentIds],
      lunarRockIds: [...raw.lunarRockIds],
      iceScannedIds: [...raw.iceScannedIds],
      secretIds: [...raw.secretIds],
      thumperFired: raw.thumperFired,
      ridingLrv: raw.ridingLrv,
      chapterCompleted: raw.chapterCompleted,
    };
    return { ok: true, value: validMoon };
  }

  return { ok: false, status: 400, error: 'gameContext.location must be "mars" or "moon".' };
}

/**
 * Validates chat messages, location, and optional gameContext while rejecting client-supplied system prompts.
 */
export function validateProxyPayload(raw: unknown):
  | {
      ok: true;
      contents: GeminiContentMessage[];
      location: 'mars' | 'moon';
      gameContext?: NovaGameContext;
    }
  | { ok: false; status: number; error: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, status: 400, error: 'Request body must be a JSON object.' };
  }

  if (
    raw.systemPrompt !== undefined ||
    raw.systemInstruction !== undefined ||
    raw.system_instruction !== undefined
  ) {
    return { ok: false, status: 400, error: 'Client-supplied system instructions are not allowed.' };
  }

  if (hasDisallowedKeys(raw, ['contents', 'location', 'gameContext'])) {
    return { ok: false, status: 400, error: 'Request contains unsupported fields.' };
  }

  const ctxCheck = validateGameContext(raw.gameContext);
  if (!ctxCheck.ok) {
    return ctxCheck;
  }

  let location: 'mars' | 'moon' = ctxCheck.value?.location ?? 'mars';
  if (raw.location !== undefined) {
    if (raw.location !== 'mars' && raw.location !== 'moon') {
      return { ok: false, status: 400, error: 'location must be "mars" or "moon".' };
    }
    if (ctxCheck.value && ctxCheck.value.location !== raw.location) {
      return { ok: false, status: 400, error: 'location does not match gameContext.location.' };
    }
    location = raw.location;
  }

  if (!Array.isArray(raw.contents) || raw.contents.length === 0) {
    return { ok: false, status: 400, error: 'Missing chat contents array.' };
  }
  if (raw.contents.length > MAX_MESSAGES) {
    return { ok: false, status: 400, error: `Too many messages (max ${MAX_MESSAGES}).` };
  }

  let totalChars = 0;
  const sanitizedContents: GeminiContentMessage[] = [];

  for (const entry of raw.contents) {
    if (!isPlainObject(entry) || hasDisallowedKeys(entry, ['role', 'parts'])) {
      return { ok: false, status: 400, error: 'Invalid chat message structure.' };
    }
    if (entry.role !== 'user' && entry.role !== 'model') {
      return { ok: false, status: 400, error: 'Message role must be "user" or "model".' };
    }
    if (!Array.isArray(entry.parts) || entry.parts.length === 0 || entry.parts.length > 4) {
      return { ok: false, status: 400, error: 'Each message must have 1 to 4 parts.' };
    }

    const sanitizedParts: Array<{ text: string }> = [];
    for (const part of entry.parts) {
      if (!isPlainObject(part) || hasDisallowedKeys(part, ['text']) || typeof part.text !== 'string') {
        return { ok: false, status: 400, error: 'Each message part must contain a text string.' };
      }
      const trimmed = part.text.trim();
      if (trimmed.length === 0) {
        return { ok: false, status: 400, error: 'Message text cannot be empty.' };
      }
      if (part.text.length > MAX_MESSAGE_CHARS) {
        return { ok: false, status: 400, error: `Message exceeds max length of ${MAX_MESSAGE_CHARS} characters.` };
      }
      totalChars += part.text.length;
      if (totalChars > MAX_TOTAL_MESSAGE_CHARS) {
        return { ok: false, status: 413, error: `Total chat payload exceeds ${MAX_TOTAL_MESSAGE_CHARS} characters.` };
      }
      sanitizedParts.push({ text: trimmed });
    }

    sanitizedContents.push({ role: entry.role, parts: sanitizedParts });
  }

  return {
    ok: true,
    contents: sanitizedContents,
    location,
    gameContext: ctxCheck.value,
  };
}

/**
 * Checks whether an Origin header is allowed by ALLOWED_ORIGINS (or localhost dev defaults).
 */
export function isOriginAllowed(originHeader: string, allowedOriginsRaw?: string): boolean {
  const normalized = originHeader.trim().replace(/\/+$/, '');
  if (!normalized) return false;

  const rawList = (allowedOriginsRaw ?? process.env.ALLOWED_ORIGINS ?? '').trim();
  if (rawList.length > 0) {
    const allowed = rawList
      .split(',')
      .map((item) => item.trim().replace(/\/+$/, ''))
      .filter((item) => item.length > 0 && item !== '*');
    return allowed.includes(normalized);
  }

  // Default for local development when ALLOWED_ORIGINS is not configured
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized);
}

/**
 * Simple fixed-window per-IP rate limiter (in-memory; per-instance on Vercel).
 */
export function checkRateLimit(
  ip: string,
  now = Date.now(),
): RateLimitResult {
  if (ipRateLimitStore.size > 500) {
    for (const [key, entry] of ipRateLimitStore.entries()) {
      if (now >= entry.resetAt) {
        ipRateLimitStore.delete(key);
      }
    }
  }

  const existing = ipRateLimitStore.get(ip);
  if (!existing || now >= existing.resetAt) {
    ipRateLimitStore.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true };
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true };
}

type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

function firstHeaderValue(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' ? raw.split(',')[0].trim() : '';
}

/**
 * Works out the caller's IP for rate limiting.
 *
 * The leftmost X-Forwarded-For value is whatever the client sent, so trusting it
 * would let a caller pick a fresh "IP" for every request and dodge the limit.
 * Instead, prefer headers the hosting platform sets itself:
 *   1. x-vercel-forwarded-for: set by Vercel's edge, cannot be supplied by clients.
 *   2. x-real-ip: set by Vercel and most reverse proxies (nginx etc.).
 *   3. The rightmost X-Forwarded-For entry: appended by the nearest proxy.
 *   4. The socket address (local dev / no proxy).
 */
export function getClientIp(req: IncomingMessage): string {
  const vercelIp = firstHeaderValue(req.headers['x-vercel-forwarded-for']);
  if (vercelIp) return vercelIp;

  const realIp = firstHeaderValue(req.headers['x-real-ip']);
  if (realIp) return realIp;

  const forwardedRaw = req.headers['x-forwarded-for'];
  const forwarded = Array.isArray(forwardedRaw) ? forwardedRaw.join(',') : forwardedRaw;
  if (typeof forwarded === 'string') {
    const hops = forwarded
      .split(',')
      .map((hop) => hop.trim())
      .filter((hop) => hop.length > 0);
    if (hops.length > 0) return hops[hops.length - 1];
  }

  return req.socket?.remoteAddress || 'unknown';
}

/**
 * Optional shared rate limit via Upstash Redis (REST API, no extra dependency).
 * Active only when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set;
 * this makes the limit hold across all Vercel instances. Returns null if Upstash
 * is not configured or the call fails, so the caller can fall back to memory.
 */
export async function checkSharedRateLimit(
  ip: string,
  env: { url?: string; token?: string } = {
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  },
): Promise<RateLimitResult | null> {
  const url = (env.url || '').trim().replace(/\/+$/, '');
  const token = (env.token || '').trim();
  if (!url || !token) return null;

  const key = `nova-chat:rl:${ip}`;
  try {
    const response = await fetch(`${url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([
        ['INCR', key],
        ['PEXPIRE', key, String(RATE_LIMIT_WINDOW_MS), 'NX'],
        ['PTTL', key],
      ]),
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return null;

    const results = (await response.json()) as Array<{ result?: unknown; error?: string }>;
    const count = Number(results?.[0]?.result);
    let ttlMs = Number(results?.[2]?.result);
    if (!Number.isFinite(count)) return null;

    // If the key ended up with no expiry (PEXPIRE ... NX failed or is unsupported,
    // PTTL returns -1), the count would only ever grow and lock this IP out for good.
    // Set the expiry again without NX; if that also fails, fall back to memory.
    if (!(ttlMs > 0)) {
      const repair = await fetch(`${url}/pexpire/${encodeURIComponent(key)}/${RATE_LIMIT_WINDOW_MS}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(1500),
      });
      if (!repair.ok) return null;
      ttlMs = RATE_LIMIT_WINDOW_MS;
    }

    if (count > RATE_LIMIT_MAX_REQUESTS) {
      const retryAfterSeconds = Math.max(1, Math.ceil(ttlMs / 1000));
      return { allowed: false, retryAfterSeconds };
    }
    return { allowed: true };
  } catch {
    return null;
  }
}

/**
 * Applies the shared (Upstash) limit when configured, otherwise the in-memory one.
 */
export async function consumeRateLimit(ip: string): Promise<RateLimitResult> {
  const shared = await checkSharedRateLimit(ip);
  return shared ?? checkRateLimit(ip);
}

/**
 * Extracts the visible response text from a Gemini generateContent payload,
 * treating SAFETY/RECITATION blocks or empty parts as failures.
 */
export function extractGeminiReplyText(data: unknown): string | null {
  const candidate = (data as { candidates?: GeminiCandidate[] })?.candidates?.[0];
  if (!candidate) return null;
  if (candidate.finishReason === 'SAFETY' || candidate.finishReason === 'RECITATION') {
    return null;
  }

  const parts = candidate.content?.parts;
  if (!Array.isArray(parts)) return null;

  const visibleText = parts
    .filter((part) => !part.thought && typeof part.text === 'string' && part.text.trim().length > 0)
    .map((part) => part.text as string)
    .join('\n')
    .trim();

  return visibleText || null;
}

/**
 * Validates the request payload, builds NOVA's system prompt server-side,
 * and forwards the conversation to Gemini's generateContent REST API.
 */
export async function forwardChatToGemini(
  apiKey: string,
  payload: GeminiProxyPayload,
): Promise<GeminiProxyResult> {
  if (!apiKey) {
    return { status: 500, body: { error: 'GEMINI_API_KEY is not configured on the server.' } };
  }

  const validated = validateProxyPayload(payload);
  if (!validated.ok) {
    return { status: validated.status, body: { error: validated.error } };
  }

  const systemText = buildNovaSystemPrompt(validated.location, validated.gameContext).trim();
  const models = getActiveGeminiModels();

  let lastStatus = 502;
  let lastError = 'All Gemini models failed to respond.';

  for (const model of models) {
    try {
      const generationConfig: Record<string, unknown> = {
        temperature: 0.6,
        topP: 0.95,
        maxOutputTokens: 600,
      };
      if (/^gemini-2\.5-/i.test(model)) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }

      const requestBody: Record<string, unknown> = {
        contents: validated.contents,
        generationConfig,
      };
      if (systemText.length > 0) {
        requestBody.system_instruction = {
          parts: [{ text: systemText }],
        };
      }

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(9000),
      });

      if (!upstream.ok) {
        lastStatus = upstream.status;
        const errText = await upstream.text().catch(() => upstream.statusText);
        lastError = `Model ${model} returned ${upstream.status}: ${errText.slice(0, 240)}`;
        continue;
      }

      const data = await upstream.json();
      const reply = extractGeminiReplyText(data);
      if (reply) {
        return { status: 200, body: { reply, model } };
      }

      lastStatus = 502;
      lastError = `Model ${model} returned an empty or blocked candidate.`;
    } catch (err) {
      lastStatus = 502;
      lastError = err instanceof Error ? err.message : 'Network error calling Gemini API.';
    }
  }

  return { status: lastStatus, body: { error: lastError } };
}

function applyCorsHeaders(
  req: IncomingMessage,
  res: ServerResponse,
  allowedOriginsRaw?: string,
): { allowed: boolean } {
  res.setHeader('Vary', 'Origin');
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  if (!originHeader) {
    return { allowed: true };
  }

  if (!isOriginAllowed(originHeader, allowedOriginsRaw)) {
    return { allowed: false };
  }

  res.setHeader('Access-Control-Allow-Origin', originHeader);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  return { allowed: true };
}

function sendJson(res: VercelResponse, statusCode: number, data: unknown): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode);
    res.json(data);
    return;
  }

  res.statusCode = statusCode;
  res.end(JSON.stringify(data));
}

async function readJsonBody(req: VercelRequest): Promise<GeminiProxyPayload> {
  const contentLengthHeader = req.headers['content-length'];
  if (typeof contentLengthHeader === 'string') {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      throw new PayloadTooLargeError(`Request body exceeds ${MAX_BODY_BYTES} bytes.`);
    }
  }

  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > MAX_BODY_BYTES) {
        throw new PayloadTooLargeError(`Request body exceeds ${MAX_BODY_BYTES} bytes.`);
      }
      return req.body.trim() ? (JSON.parse(req.body) as GeminiProxyPayload) : {};
    }
    if (typeof req.body === 'object' && req.body !== null) {
      const serialized = JSON.stringify(req.body);
      if (Buffer.byteLength(serialized, 'utf8') > MAX_BODY_BYTES) {
        throw new PayloadTooLargeError(`Request body exceeds ${MAX_BODY_BYTES} bytes.`);
      }
      return req.body as GeminiProxyPayload;
    }
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new PayloadTooLargeError(`Request body exceeds ${MAX_BODY_BYTES} bytes.`);
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  return raw ? (JSON.parse(raw) as GeminiProxyPayload) : {};
}

/**
 * Shared HTTP handler used by both Vercel api/chat.ts and Vite dev/preview middleware.
 */
export async function handleChatRequest(
  req: VercelRequest,
  res: VercelResponse,
  ctx: ChatRequestContext,
): Promise<void> {
  const cors = applyCorsHeaders(req, res, ctx.allowedOrigins);
  if (!cors.allowed) {
    sendJson(res, 403, { error: 'Origin not allowed by CORS policy.' });
    return;
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed. Use POST.' });
    return;
  }

  const rate = await consumeRateLimit(getClientIp(req));
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    sendJson(res, 429, { error: 'Rate limit exceeded. Please wait before sending more messages.' });
    return;
  }

  try {
    const payload = await readJsonBody(req);
    const result = await forwardChatToGemini(ctx.apiKey, payload);
    sendJson(res, result.status, result.body);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      sendJson(res, 413, { error: err.message });
      return;
    }
    const message = err instanceof Error ? err.message : 'Invalid request payload.';
    sendJson(res, 400, { error: message });
  }
}

/**
 * Serverless proxy endpoint for NOVA chat so GEMINI_API_KEY remains secret on the server.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  await handleChatRequest(req, res, {
    apiKey: (process.env.GEMINI_API_KEY || '').trim(),
    allowedOrigins: process.env.ALLOWED_ORIGINS,
  });
}
