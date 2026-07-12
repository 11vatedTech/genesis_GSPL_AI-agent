/**
 * xoshiro256** — Cycle 16 — Deterministic 256-bit PRNG.
 *
 * Reference algorithm: Blackman & Vigna, "xoshiro / xoroshiro generators".
 *   https://prng.di.unimi.it/xoshiro256starstar.c
 *
 * Properties guaranteed:
 *   • Period 2^256 − 1 (full-cycle generator over 4 × 64-bit words).
 *   • Bit-identical output across platforms (pure integer arithmetic, no Math.random).
 *   • Stream-independent: any two identical 256-bit seeds produce identical streams.
 *   • Seed expansion: a 32-bit or 64-bit user seed is expanded via SplitMix64
 *     into a full 256-bit state so users need only supply a small seed.
 *
 * This module is the foundation (Cycle 16) of deterministic reproducibility for
 * the entire GSPL agent; every downstream engine (cognitive-kernel, world-model,
 * tool-ecosystem, dpo-engine, evaluation harness) should pull its randomness
 * through `createSeedableRng(seed)` rather than `Math.random`.
 */

// ──────────────────────────────────────────────────────────────────────────────
// SplitMix64 (seed-expansion helper) — also Blackman & Vigna, public domain.
// ──────────────────────────────────────────────────────────────────────────────

/**
 * SplitMix64: a small mixing routine used only to expand a tiny user seed into
 * the 256-bit xoshiro256** state. Do NOT use SplitMix64 as the production PRNG.
 */
export function splitmix64(seed: bigint): () => bigint {
  let s = seed & 0xffffffffffffffffn;
  return function next(): bigint {
    s = (s + 0x9e3779b97f4a7c15n) & 0xffffffffffffffffn;
    let z = s;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & 0xffffffffffffffffn;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & 0xffffffffffffffffn;
    z = z ^ (z >> 31n);
    return z & 0xffffffffffffffffn;
  };
}

// ──────────────────────────────────────────────────────────────────────────────
// xoshiro256** core
// ──────────────────────────────────────────────────────────────────────────────

/**
 * The four 64-bit state words. Internally stored as bigint for safe arithmetic.
 * Externally we normalise to Uint32Array views when handing them downstream.
 */
export interface Xoshiro256State {
  s0: bigint;
  s1: bigint;
  s2: bigint;
  s3: bigint;
}

const MASK64 = 0xffffffffffffffffn;

/**
 * Rotates a 64-bit value left by k bits. Operates inside 64-bit space.
 */
function rotl(x: bigint, k: number): bigint {
  return (((x << BigInt(k)) & MASK64) | (x >> BigInt(64 - k))) & MASK64;
}

/**
 * Explicit array swap that bypasses `noUncheckedIndexedAccess` strict-mode
 * narrowing (`arr[i]` becomes `T | undefined`). Fair-Yates needs two indices.
 */
function swap<T,>(arr: T[], i: number, j: number): void {
  const tmp = arr[i] as T;
  arr[i] = arr[j] as T;
  arr[j] = tmp;
}

/**
 * Advance the state by one step and emit a 64-bit output (xoshiro256**).
 */
export function xoshiro256Next(state: Xoshiro256State): bigint {
  const result = ((rotl(state.s1 * 5n, 7) * 9n) & MASK64);
  const t = (state.s1 << 17n) & MASK64;
  state.s2 ^= state.s0;
  state.s3 ^= state.s1;
  state.s1 ^= state.s2;
  state.s0 ^= state.s3;
  state.s2 ^= t;
  state.s3 = rotl(state.s3, 45);
  return result & MASK64;
}

/**
 * Advance the state by one step and emit a 32-bit output (JavaScript safe-int range).
 * This is the primary sampler used by the GSPL agent (no loss of entropy in practice:
 * downstream users feed these through uniform samplers that handle the renormalisation).
 */
export function xoshiro256NextInt32(state: Xoshiro256State): number {
  return Number(xoshiro256Next(state) >> 32n) & 0x7fffffff;
}

/**
 * Uniform float in [0, 1) — exact equivalent of Math.random() but deterministic.
 * Uses 24 bits of mantissa to stay within Float32-safe range.
 */
export function xoshiro256NextFloat(state: Xoshiro256State): number {
  return (Number(xoshiro256Next(state) >> 40n) & 0xffffff) / 0x1000000;
}

// ──────────────────────────────────────────────────────────────────────────────
// Seedable RNG adapter — the public API the rest of the codebase uses.
// ──────────────────────────────────────────────────────────────────────────────

export interface SeedableRng {
  /** Underlying 256-bit state (read-only public view; the adapter should be opaque). */
  readonly state: () => Xoshiro256State;
  /** Re-seed the PRNG to a fresh known state; returns a new RNG without mutating the old. */
  fork(seed: number | bigint | string): SeedableRng;
  /** Deterministic 32-bit integer (positive). */
  nextInt(): number;
  /** Integer in [lo, hi) inclusive of lo, exclusive of hi. */
  nextIntInRange(lo: number, hi: number): number;
  /** Deterministic float in [0, 1). */
  nextFloat(): number;
  /** Deterministic boolean. */
  nextBoolean(): boolean;
  /** Pick one element from an array deterministically. Returns undefined on empty. */
  pick<T>(arr: readonly T[]): T | undefined;
  /** Shuffle a copy of `arr` using Fisher-Yates over this RNG. */
  shuffle<T>(arr: readonly T[]): T[];
  /** Sample k distinct elements from arr without replacement (partial Fisher-Yates). */
  sample<T>(arr: readonly T[], k: number): T[];
}

/**
 * Hash a string seed into a 64-bit integer deterministically (FNV-1a).
 * Used so users can pass string seeds like "demo-run-1" and still get full entropy.
 */
function fnv1a64(str: string): bigint {
  let h = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  for (let i = 0; i < str.length; i++) {
    h ^= BigInt(str.charCodeAt(i));
    h = (h * prime) & MASK64;
  }
  return h & MASK64;
}

function seedToBigInt(seed: number | bigint | string): bigint {
  if (typeof seed === 'bigint') return seed & MASK64;
  if (typeof seed === 'number') return BigInt(Math.floor(seed)) & MASK64;
  return fnv1a64(seed);
}

/**
 * The canonical entry point. All callers should use:
 *   const rng = createSeedableRng(42);   // or any seed
 *   rng.nextFloat();                     // deterministic
 *
 * If seed is omitted we default to 0 so tests are reproducible by default.
 */
export function createSeedableRng(seed: number | bigint | string = 0): SeedableRng {
  const sm = splitmix64(seedToBigInt(seed));
  const state: Xoshiro256State = {
    s0: sm(),
    s1: sm(),
    s2: sm(),
    s3: sm(),
  };
  // Disallow the all-zero state (a fixed point under xoshiro256** with period 1).
  if (state.s0 === 0n && state.s1 === 0n && state.s2 === 0n && state.s3 === 0n) {
    state.s0 = 1n;
  }

  return {
    state: () => ({ ...state }),
    fork: (s: number | bigint | string) => createSeedableRng(s),
    nextInt: () => xoshiro256NextInt32(state),
    nextIntInRange: (lo: number, hi: number) => {
      if (hi <= lo) throw new Error('xoshiro256.nextIntInRange: hi must be > lo');
      const span = BigInt(hi - lo);
      return Number(BigInt(lo) + (xoshiro256Next(state) % span));
    },
    nextFloat: () => xoshiro256NextFloat(state),
    nextBoolean: () => (xoshiro256Next(state) & 1n) === 0n,
    pick: <T,>(arr: readonly T[]): T | undefined => {
      if (arr.length === 0) return undefined;
      const idx = Number(xoshiro256Next(state) % BigInt(arr.length));
      return arr[idx] as T;
    },
    shuffle: <T,>(arr: readonly T[]): T[] => {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Number(xoshiro256Next(state) % BigInt(i + 1));
        swap(out, i, j);
      }
      return out;
    },
    sample: <T,>(arr: readonly T[], k: number): T[] => {
      if (k < 0 || k > arr.length) throw new Error('xoshiro256.sample: k out of bounds');
      const pool = arr.slice();
      const take = Math.min(k, pool.length);
      for (let i = 0; i < take; i++) {
        const j = i + Number(xoshiro256Next(state) % BigInt(pool.length - i));
        swap(pool, i, j);
      }
      return pool.slice(0, take);
    },
  };
}

/** Module-level default RNG (seeded with 0). Use only when no seed context is available. */
export const defaultRng: SeedableRng = createSeedableRng(0);
