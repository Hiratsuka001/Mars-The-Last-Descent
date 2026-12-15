import { describe, expect, it } from 'vitest';
import { GAME_CONSTANTS } from '../../../data/gameFacts';
import {
  createWeatherRepair,
  getForecastHorizonS,
  getStormForecastS,
  lockWeatherRepair,
  placeWeatherStations,
  stepWeatherRepair,
} from '../weatherStations';

const cfg = GAME_CONSTANTS.WEATHER_STATION;
const fixed = (v: number) => () => v;

describe('weather station placement', () => {
  it('places one station per ring slot, spaced out, deterministically', () => {
    const a = placeWeatherStations({ seed: 's1', shipTileX: 0, shipTileY: 0, factCount: 8, isTileOk: () => true });
    const b = placeWeatherStations({ seed: 's1', shipTileX: 0, shipTileY: 0, factCount: 8, isTileOk: () => true });
    expect(a).toEqual(b);
    expect(a).toHaveLength(cfg.DISTANCES_TILES.length);
    for (let i = 0; i < a.length; i++) {
      const d = Math.hypot(a[i].tileX, a[i].tileY);
      expect(Math.abs(d - cfg.DISTANCES_TILES[i])).toBeLessThan(2);
      expect(a[i].id).toBe(`wx_${a[i].tileX}_${a[i].tileY}`);
      for (let j = 0; j < i; j++) {
        expect(Math.hypot(a[i].tileX - a[j].tileX, a[i].tileY - a[j].tileY)).toBeGreaterThanOrEqual(cfg.MIN_SPACING_TILES);
      }
    }
  });

  it('keeps the full count on patchy terrain across seeds, and only uses accepted tiles', () => {
    // Accept only tiles where both coordinates are multiples of 3 (a sparse grid)
    const ok = (x: number, y: number) => x % 3 === 0 && y % 3 === 0;
    for (const seed of ['alpha', 'beta', 'gamma', 'delta', 'epsilon']) {
      const st = placeWeatherStations({ seed, shipTileX: 5, shipTileY: -7, factCount: 8, isTileOk: ok });
      expect(st).toHaveLength(cfg.DISTANCES_TILES.length);
      for (const s of st) expect(ok(s.tileX, s.tileY)).toBe(true);
    }
  });

  it('skips a slot with no good ground instead of placing on bad tiles', () => {
    const st = placeWeatherStations({ seed: 'x', shipTileX: 0, shipTileY: 0, factCount: 8, isTileOk: () => false });
    expect(st).toEqual([]);
  });
});

describe('weather station repair puzzle', () => {
  it('bounces the needle between the ends', () => {
    const r = createWeatherRepair('wx_1_1', fixed(0.5));
    stepWeatherRepair(r, cfg.SWEEP_TIME_S * 1.25);
    expect(r.needle).toBeCloseTo(0.75);
    expect(r.dir).toBe(-1);
    stepWeatherRepair(r, cfg.SWEEP_TIME_S);
    expect(r.needle).toBeCloseTo(0.25);
    expect(r.dir).toBe(1);
  });

  it('needs the set number of hits; misses widen the band and never lock out', () => {
    const r = createWeatherRepair('wx_1_1', fixed(0.5));
    let done = false;
    // Miss: needle at 0, band is in the middle
    expect(lockWeatherRepair(r, fixed(0.5))).toBe(false);
    expect(r.lastResult).toBe('miss');
    expect(r.zoneWidth).toBeCloseTo(cfg.ZONE_WIDTH + cfg.ZONE_WIDEN_ON_MISS);
    // Locks are ignored during the flash
    expect(lockWeatherRepair(r, fixed(0.5))).toBe(false);
    expect(r.misses).toBe(1);
    for (let i = 0; i < cfg.HITS_REQUIRED; i++) {
      stepWeatherRepair(r, cfg.LOCK_FLASH_S + 0.01);
      r.needle = r.zoneStart + r.zoneWidth / 2;
      done = lockWeatherRepair(r, fixed(0.5));
    }
    expect(done).toBe(true);
    expect(r.hits).toBe(cfg.HITS_REQUIRED);
    for (let i = 0; i < 20; i++) {
      stepWeatherRepair(r, 1);
      lockWeatherRepair(r, fixed(0.5));
    }
    expect(r.zoneWidth).toBeLessThanOrEqual(cfg.ZONE_MAX_WIDTH);
  });
});

describe('storm forecast', () => {
  it('sees further ahead with more stations repaired', () => {
    expect(getForecastHorizonS(0)).toBe(0);
    expect(getForecastHorizonS(1)).toBe(cfg.FORECAST_HORIZON_S[0]);
    expect(getForecastHorizonS(2)).toBe(cfg.FORECAST_HORIZON_S[1]);
    expect(getForecastHorizonS(6)).toBe(Infinity);
  });

  it('only forecasts in clear weather and within the horizon', () => {
    expect(getStormForecastS({ repairedCount: 0, stormPhase: 'clear', stormTimerS: 10 })).toBeNull();
    expect(getStormForecastS({ repairedCount: 1, stormPhase: 'clear', stormTimerS: 100 })).toBeNull();
    expect(getStormForecastS({ repairedCount: 1, stormPhase: 'clear', stormTimerS: 30.2 })).toBe(31);
    expect(getStormForecastS({ repairedCount: 3, stormPhase: 'clear', stormTimerS: 160 })).toBe(160);
    expect(getStormForecastS({ repairedCount: 3, stormPhase: 'warning', stormTimerS: 5 })).toBeNull();
  });
});
