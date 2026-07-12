import { describe, it, expect } from 'vitest';
import {
  createSeedableRng, defaultRng, splitmix64,
  xoshiro256Next, xoshiro256NextInt32, xoshiro256NextFloat,
} from '../packages/core-types/src/xoshiro256.js';
import type { SeedableRng, Xoshiro256State } from '../packages/core-types/src/xoshiro256.js';

function drawFloats(rng: SeedableRng, n: number): number[] {
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) out[i] = rng.nextFloat();
  return out;
}

describe('Cycle 16 - splitmix64 (seed expansion)', () => {
  it('deterministic across instances (same seed produces same next() calls)', () => {
    const a = splitmix64(42n), b = splitmix64(42n);
    for (let i = 0; i < 8; i++) expect(a()).toBe(b());
  });
  it('different seeds produce different streams', () => {
    const a = splitmix64(1n), b = splitmix64(2n);
    let diff = false;
    for (let i = 0; i < 16; i++) if (a() !== b()) { diff = true; break; }
    expect(diff).toBe(true);
  });
  it('never returns 0 for inputs in [0, 2^32)', () => {
    for (let s = 0n; s < 500n; s++) {
      const g = splitmix64(s);
      expect(g() === 0n).toBe(false);
    }
  });
});

describe('Cycle 16 - xoshiro256 core state advance', () => {
  function makeState(seed = 1n): Xoshiro256State {
    const sm = splitmix64(seed);
    return { s0: sm(), s1: sm(), s2: sm(), s3: sm() };
  }
  it('identical seed -> identical s0..s3 after N steps', () => {
    const a = makeState(7n), b = makeState(7n);
    for (let i = 0; i < 50; i++) { xoshiro256Next(a); xoshiro256Next(b); }
    expect(a).toEqual(b);
  });
  it('non-trivial mixing (large variance across consecutive draws)', () => {
    const st = makeState(99n);
    const samples: number[] = [];
    for (let i = 0; i < 200; i++) samples.push(xoshiro256NextInt32(st));
    let sum = 0;
    for (const s of samples) sum += s;
    const mean = sum / samples.length;
    let varAcc = 0;
    for (const s of samples) varAcc += (s - mean) ** 2;
    expect(varAcc / samples.length).toBeGreaterThan(1e8);
  });
  it('all-zero seed does NOT collapse to fixed point', () => {
    const st = makeState(0n);
    const allZero = st.s0 === 0n && st.s1 === 0n && st.s2 === 0n && st.s3 === 0n;
    expect(allZero).toBe(false);
  });
  it('state() returns independent snapshot (mutation does not affect stream)', () => {
    const rng = createSeedableRng(123);
    const snap = rng.state();
    snap.s0 = 999999n;
    const first = drawFloats(rng, 5);
    const replay = createSeedableRng(123);
    expect(drawFloats(replay, 5)).toEqual(first);
  });
});

describe('Cycle 16 - SeedableRng adapter', () => {
  it('two RNGs with same seed produce identical 1000-float streams', () => {
    expect(drawFloats(createSeedableRng('m'), 1000))
      .toEqual(drawFloats(createSeedableRng('m'), 1000));
  });
  it('fork produces independent stream', () => {
    const p = createSeedableRng('p');
    const c = p.fork('c');
    expect(p.nextFloat()).not.toBe(c.nextFloat());
    for (let i = 0; i < 5000; i++) p.nextFloat();
    expect(Number.isFinite(c.nextFloat())).toBe(true);
  });
  it('string seeds are deterministic (FNV-1a)', () => {
    const a = createSeedableRng('hello');
    const b = createSeedableRng('hello');
    const c = createSeedableRng('hellp');
    expect(a.nextFloat()).toBe(b.nextFloat());
    expect(a.nextFloat()).not.toBe(c.nextFloat());
  });
  it('nextIntInRange stays in [lo, hi) over 10k samples', () => {
    const rng = createSeedableRng(1);
    for (let i = 0; i < 10000; i++) {
      const v = rng.nextIntInRange(-7, 13);
      expect(v).toBeGreaterThanOrEqual(-7);
      expect(v).toBeLessThan(13);
    }
  });
  it('nextFloat stays in [0, 1)', () => {
    const rng = createSeedableRng(1);
    for (let i = 0; i < 10000; i++) {
      const v = rng.nextFloat();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('nextBoolean ~50/50 over 100k samples', () => {
    const rng = createSeedableRng('bias');
    let trues = 0;
    for (let i = 0; i < 100000; i++) if (rng.nextBoolean()) trues++;
    const r = trues / 100000;
    expect(r).toBeGreaterThan(0.49);
    expect(r).toBeLessThan(0.51);
  });
  it('pick returns undefined for empty array', () => {
    expect(createSeedableRng(2).pick([])).toBeUndefined();
  });
  it('shuffle is a permutation', () => {
    const rng = createSeedableRng('shuf');
    const input = [1,2,3,4,5,6,7,8,9,10];
    const shuffled = rng.shuffle(input);
    expect(shuffled.length).toBe(input.length);
    expect(new Set(shuffled)).toEqual(new Set(input));
  });
  it('sample draws k distinct without replacement', () => {
    const rng = createSeedableRng('smp');
    const got = rng.sample(['a','b','c','d','e'], 3);
    expect(got.length).toBe(3);
    expect(new Set(got).size).toBe(3);
  });
  it('sample(arr, arr.length) is a permutation of arr', () => {
    const rng = createSeedableRng('full');
    const input = [10,20,30,40];
    expect(rng.sample(input, input.length).slice().sort()).toEqual(input.slice().sort());
  });
});

describe('Cycle 16 - integration: reproducible agent runs', () => {
  it('two runs with same seed produce byte-identical output', () => {
    function run(seed: string): { step: number; clk: number }[] {
      const rng = createSeedableRng(seed);
      const out: { step: number; clk: number }[] = [];
      for (let s = 0; s < 32; s++) {
        out.push({ step: s, clk: rng.nextIntInRange(0, 1 << 24) });
      }
      return out;
    }
    expect(JSON.stringify(run('agent-A'))).toBe(JSON.stringify(run('agent-A')));
    expect(JSON.stringify(run('agent-A'))).not.toBe(JSON.stringify(run('agent-B')));
  });
  it('defaultRng matches createSeedableRng(0) over 100 floats', () => {
    const baseline = createSeedableRng(0);
    for (let i = 0; i < 100; i++) {
      expect(defaultRng.nextFloat()).toBeCloseTo(baseline.nextFloat(), 9);
    }
  });
});
