import { describe, expect, it } from 'vitest';
import { GAME_CONSTANTS } from '../../../data/gameFacts';
import type { O2CacheItem, SurveySiteItem } from '../../../world/chunk';
import {
  createFieldSitesRuntime,
  createSurveyScanState,
  findNearestOpenableCache,
  findSurveyFootHint,
  gatherNearbyChunkItems,
  revealO2CachesInRadius,
  stepSurveyScan,
} from '../fieldSites';

const cfg = GAME_CONSTANTS.FIELD_SITES;

function cache(id: string, worldX: number, worldY: number): O2CacheItem {
  return { id, worldX, worldY, tileX: Math.floor(worldX / 16), tileY: Math.floor(worldY / 16) };
}

function site(id: string, worldX: number, worldY: number): SurveySiteItem {
  return {
    id,
    worldX,
    worldY,
    tileX: Math.floor(worldX / 16),
    tileY: Math.floor(worldY / 16),
    host: 'outcrop',
    factIndex: 0,
  };
}

describe('O2 caches', () => {
  it('sonar reveals only unopened caches inside its radius, once each', () => {
    const caches = [cache('o2c_a', 100, 0), cache('o2c_b', 300, 0), cache('o2c_c', 50, 0)];
    const revealed = new Set<string>();
    const opened = new Set<string>(['o2c_c']);
    expect(revealO2CachesInRadius(caches, 0, 0, 120, revealed, opened)).toEqual(['o2c_a']);
    expect(revealed.has('o2c_c')).toBe(false);
    // A second ping does not report it again
    expect(revealO2CachesInRadius(caches, 0, 0, 120, revealed, opened)).toEqual([]);
    expect(revealO2CachesInRadius(caches, 0, 0, 400, revealed, opened)).toEqual(['o2c_b']);
  });

  it('can only be opened once revealed, within reach, and not already opened', () => {
    const near = cache('o2c_near', 10, 0);
    const caches = [near, cache('o2c_far', cfg.O2_CACHE_INTERACT_RADIUS_PX + 40, 0)];
    const revealed = new Set<string>();
    const opened = new Set<string>();
    expect(findNearestOpenableCache(0, 0, caches, revealed, opened)).toBeNull();
    revealed.add('o2c_near');
    revealed.add('o2c_far');
    expect(findNearestOpenableCache(0, 0, caches, revealed, opened)?.id).toBe('o2c_near');
    opened.add('o2c_near');
    expect(findNearestOpenableCache(0, 0, caches, revealed, opened)).toBeNull();
  });
});

describe('drone survey scan', () => {
  const sites = [site('svy_a', 100, 100)];
  const step = (scan: ReturnType<typeof createSurveyScanState>, over: Partial<Parameters<typeof stepSurveyScan>[1]>) =>
    stepSurveyScan(scan, {
      droneFlying: true,
      droneX: 100,
      droneY: 100,
      isPaused: false,
      sites,
      scanned: new Set(),
      dt: 0.25,
      ...over,
    });

  it('completes after hovering for the scan time, exactly once', () => {
    const scan = createSurveyScanState();
    const frames = Math.ceil(cfg.SURVEY_SCAN_TIME_S / 0.25);
    let completed = 0;
    let lastProgress = 0;
    for (let i = 0; i < frames; i++) {
      const res = step(scan, {});
      if (res.completed) completed++;
      else {
        expect(res.progress).toBeGreaterThan(lastProgress);
        lastProgress = res.progress;
      }
    }
    expect(completed).toBe(1);
  });

  it('resets when the drone leaves, lands, or a different beacon is targeted', () => {
    const scan = createSurveyScanState();
    step(scan, {});
    step(scan, {});
    expect(scan.progressS).toBeCloseTo(0.5);
    step(scan, { droneX: 100 + cfg.SURVEY_SCAN_RADIUS_PX + 5 });
    expect(scan.progressS).toBe(0);

    step(scan, {});
    step(scan, { droneFlying: false });
    expect(scan.progressS).toBe(0);
    expect(scan.siteId).toBeNull();

    const two = [site('svy_a', 100, 100), site('svy_b', 130, 100)];
    step(scan, { sites: two, droneX: 100 });
    step(scan, { sites: two, droneX: 130 });
    expect(scan.siteId).toBe('svy_b');
    expect(scan.progressS).toBeCloseTo(0.25);
  });

  it('holds progress while paused and ignores scanned beacons', () => {
    const scan = createSurveyScanState();
    step(scan, {});
    step(scan, { isPaused: true, dt: 10 });
    expect(scan.progressS).toBeCloseTo(0.25);

    const fresh = createSurveyScanState();
    const res = step(fresh, { scanned: new Set(['svy_a']) });
    expect(res.scanning).toBeNull();
    expect(fresh.progressS).toBe(0);
  });

  it('shows the on-foot hint only near unscanned beacons', () => {
    expect(findSurveyFootHint(100, 100 + cfg.SURVEY_FOOT_HINT_RADIUS_PX - 1, sites, new Set())?.id).toBe('svy_a');
    expect(findSurveyFootHint(100, 100 + cfg.SURVEY_FOOT_HINT_RADIUS_PX + 5, sites, new Set())).toBeNull();
    expect(findSurveyFootHint(100, 100, sites, new Set(['svy_a']))).toBeNull();
  });
});

describe('field-site helpers', () => {
  it('gathers the 3x3 chunks around a centre into a reused array', () => {
    const seen: string[] = [];
    const out: string[] = ['stale'];
    const result = gatherNearbyChunkItems((cx, cy) => {
      seen.push(`${cx},${cy}`);
      return [`${cx},${cy}`];
    }, 5, -2, out);
    expect(result).toBe(out);
    expect(out).toHaveLength(9);
    expect(out).not.toContain('stale');
    expect(seen).toContain('4,-3');
    expect(seen).toContain('6,-1');
  });

  it('builds runtime state from saved IDs', () => {
    const rt = createFieldSitesRuntime(['o2c_1_1'], ['o2c_2_2'], ['svy_3_3']);
    expect(rt.revealedO2CacheIds.has('o2c_1_1')).toBe(true);
    expect(rt.openedO2CacheIds.has('o2c_2_2')).toBe(true);
    expect(rt.scannedSurveySiteIds.has('svy_3_3')).toBe(true);
    expect(rt.nearbyO2Cache).toBeNull();
  });
});
