import { describe, expect, it } from 'vitest';
import { PerlinNoise2D, SeededRNG } from '../noise';

describe('SeededRNG', () => {
  it('produces the exact same sequence for the same numeric or string seed', () => {
    const a = new SeededRNG(19970704);
    const b = new SeededRNG(19970704);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);

    const sa = new SeededRNG('mars_seed_alpha');
    const sb = new SeededRNG('mars_seed_alpha');
    const sSeqA = Array.from({ length: 20 }, () => sa.nextInt(0, 100));
    const sSeqB = Array.from({ length: 20 }, () => sb.nextInt(0, 100));
    expect(sSeqA).toEqual(sSeqB);
  });

  it('produces different sequences for different seeds', () => {
    const a = new SeededRNG(101);
    const b = new SeededRNG(202);
    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());
    expect(seqA).not.toEqual(seqB);
  });

  it('keeps nextRange and nextInt within bounds', () => {
    const rng = new SeededRNG('bounds');
    for (let i = 0; i < 100; i++) {
      const val = rng.nextRange(5, 10);
      expect(val).toBeGreaterThanOrEqual(5);
      expect(val).toBeLessThan(10);

      const intVal = rng.nextInt(1, 6);
      expect(intVal).toBeGreaterThanOrEqual(1);
      expect(intVal).toBeLessThanOrEqual(6);
      expect(Number.isInteger(intVal)).toBe(true);
    }
  });
});

describe('PerlinNoise2D', () => {
  it('returns identical noise values for the same seed and coordinates', () => {
    const n1 = new PerlinNoise2D('olympus_mons');
    const n2 = new PerlinNoise2D('olympus_mons');

    const coords: Array<[number, number]> = [
      [0.15, 0.75],
      [-4.2, 12.8],
      [100.3, -55.9],
      [0, 0],
    ];

    for (const [x, y] of coords) {
      expect(n1.sample(x, y)).toBe(n2.sample(x, y));
      expect(n1.sample01(x, y)).toBe(n2.sample01(x, y));
      expect(n1.fbm(x, y, 4, 0.5, 2.0)).toBe(n2.fbm(x, y, 4, 0.5, 2.0));
    }
  });

  it('produces different output when given different seeds', () => {
    const n1 = new PerlinNoise2D(1);
    const n2 = new PerlinNoise2D(2);
    const diffs = [0.25, 1.4, 7.8, 22.1].filter((v) => n1.fbm(v, v) !== n2.fbm(v, v));
    expect(diffs.length).toBeGreaterThan(0);
  });

  it('keeps sample in [-1, 1] and sample01 / fbm in [0, 1]', () => {
    const noise = new PerlinNoise2D(4242);
    for (let i = -20; i <= 20; i++) {
      const x = i * 0.37;
      const y = i * -0.53;
      const s = noise.sample(x, y);
      const s01 = noise.sample01(x, y);
      const f = noise.fbm(x, y);
      expect(s).toBeGreaterThanOrEqual(-1);
      expect(s).toBeLessThanOrEqual(1);
      expect(s01).toBeGreaterThanOrEqual(0);
      expect(s01).toBeLessThanOrEqual(1);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(1);
    }
  });
});
