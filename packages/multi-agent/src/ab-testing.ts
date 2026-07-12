/**
 * Cycle 14 - Multi-Agent A/B Testing Framework.
 * ============================================================================
 *
 * Deterministic A/B voting for evaluating alternate agent strategies or
 * contract variants side-by-side.
 *
 *   - Variants are deterministic buckets: hash(agent_id + experiment_id) % 100
 *     places each agent in a fixed bucket, then bucket lives in cumulative_weights
 *     chooses the variant. Mirrors MD5-hash A/B convention but uses xoshiro
 *     via SeedableRng so it is auditable and seed-stable.
 *   - Vote collection is append-only; votes are tallied for each variant.
 *   - Statistical analysis produces mean/variance/95%-CI per variant on a
 *     numeric outcome metric, plus a deterministic winner selector.
 *   - Winner by primary metric must clear a minimum-sample threshold; otherwise
 *     the experiment returns 'inconclusive'.
 *
 * Determinism:
 *   - All ids and bucket hashes via createSeedableRng(...). The seed string is
 *     derived from agent_id + experiment_id, so identical runs produce identical
 *     buckets across hosts without Date.now / Math.random.
 */

import { createSeedableRng } from '@genesis/core-types';

// ═══════════════ TYPES ═══════════════

export interface ABVariant {
  variant_id: string;
  label: string;
  /** Cumulative weight (must be ascending; last entry must equal 1.0). */
  cumulative_weight: number;
  description: string;
  metadata: Record<string, unknown>;
}

export interface ABVote {
  vote_id: string;
  experiment_id: string;
  agent_id: string;
  variant_id: string;
  /** Numeric outcome metric (e.g. -1..1 utility, 0..1 success_rate). */
  outcome: number;
  /** Optional 0..1 confidence in the outcome sample. */
  confidence: number;
  recorded_at_tick: number;
}

export interface ABVariantStats {
  variant_id: string;
  label: string;
  sample_count: number;
  mean: number;
  variance: number;
  /** 95% confidence interval half-width assuming normal sampling. */
  ci95_halfwidth: number;
  mean_confidence: number;
  /** Agent-id schema-validated bucket range [lo, hi). */
  bucket_range: [number, number];
}

export interface ABExperimentStats {
  experiment_id: string;
  variant_count: number;
  total_votes: number;
  by_variant: ABVariantStats[];
  winner: string | null;
  inconclusive: boolean;
  primary_metric: string;
  created_at_tick: number;
}

export interface ABExperimentConfig {
  experiment_id: string;
  description: string;
  variants: ABVariant[];
  primary_metric: string;
  min_samples_per_variant: number;
  /** Expressed as ratio of full bucket space; default 1.0 (uniform). */
  bucket_size: number;
  created_at_tick: number;
}

// ═══════════════ ENGINE ═══════════════

export const DEFAULT_AB_CONFIG = Object.freeze({
  min_samples_per_variant: 5,
  bucket_size: 1.0,
});

export interface IABExperiment {
  readonly experiment_id: string;
  allocate(agent_id: string): ABVariant;
  recordVote(vote: Omit<ABVote, 'vote_id' | 'experiment_id'>): ABVote;
  computeStats(): ABExperimentStats;
  winner(): ABVariant | null;
  getVotes(variant_id?: string): ABVote[];
  reset(): void;
}

export class ABExperiment implements IABExperiment {
  readonly experiment_id: string;
  private cfg: ABExperimentConfig;
  private inner: typeof DEFAULT_AB_CONFIG;
  private votes: ABVote[] = [];
  private counter = 0;
  private weightBoundaries: number[] = [];

  constructor(cfg: ABExperimentConfig, options: Partial<typeof DEFAULT_AB_CONFIG> = {}) {
    this.experiment_id = cfg.experiment_id;
    this.cfg = cfg;
    this.inner = { ...DEFAULT_AB_CONFIG, ...options };
    // validate cumulative weights
    if (cfg.variants.length === 0) throw new Error('ABExperiment: variants must be non-empty');
    let prev = 0;
    const bounds: number[] = [];
    for (let i = 0; i < cfg.variants.length; i++) {
      const v = cfg.variants[i]!;
      if (v.cumulative_weight < prev || v.cumulative_weight > 1) {
        throw new Error('ABExperiment: cumulative_weight monotonic violation at index ' + i);
      }
      prev = v.cumulative_weight;
      bounds.push(v.cumulative_weight);
    }
    if (Math.abs(prev - 1) > 1e-6) throw new Error('ABExperiment: final cumulative_weight must be 1.0');
    this.weightBoundaries = bounds;
  }
  private nextVoteId(): string {
    this.counter += 1;
    return 'vote_' + this.counter.toString(36).padStart(8, '0');
  }
  /**
   * Deterministic bucketing via SeedableRng derived from agent_id + experiment_id.
   * Output: 0..bucket_size (default 0..1).
   */
  public bucketFor(agent_id: string): number {
    const rng = createSeedableRng(agent_id + ':' + this.experiment_id);
    return rng.nextFloat() * this.inner.bucket_size;
  }
  public allocate(agent_id: string): ABVariant {
    const b = Math.min(this.inner.bucket_size, this.bucketFor(agent_id));
    for (let i = 0; i < this.cfg.variants.length; i++) {
      if (b <= this.weightBoundaries[i]!) return this.cfg.variants[i]!;
    }
    return this.cfg.variants[this.cfg.variants.length - 1]!;
  }
  recordVote(vote: Omit<ABVote, 'vote_id' | 'experiment_id'>): ABVote {
    const full: ABVote = {
      vote_id: this.nextVoteId(),
      experiment_id: this.experiment_id,
      ...vote,
    };
    this.votes.push(full);
    return full;
  }
  // ── per-variant statistics ───────────────────────────────────────────────
  private computeVariantStats(v: ABVariant): ABVariantStats {
    const vs = this.votes.filter(vote => vote.variant_id === v.variant_id);
    const n = vs.length;
    if (n === 0) {
      return { variant_id: v.variant_id, label: v.label, sample_count: 0, mean: 0, variance: 0, ci95_halfwidth: 0, mean_confidence: 0, bucket_range: [0, v.cumulative_weight] };
    }
    const mean = vs.reduce((a, b) => a + b.outcome, 0) / n;
    const variance = n > 1 ? vs.reduce((a, b) => a + (b.outcome - mean) ** 2, 0) / (n - 1) : 0;
    const ci95 = n > 1 ? 1.96 * Math.sqrt(variance / n) : 0;
    const confMean = vs.reduce((a, b) => a + b.confidence, 0) / n;
    return {
      variant_id: v.variant_id,
      label: v.label,
      sample_count: n,
      mean, variance, ci95_halfwidth: ci95, mean_confidence: confMean,
      bucket_range: [0, v.cumulative_weight],
    };
  }
  computeStats(): ABExperimentStats {
    const byv = this.cfg.variants.map(v => this.computeVariantStats(v));
    // winner: highest mean among variants meeting min-sample threshold.
    // 'decided' is a one-way latch: once any variant qualifies, we commit.
    // We do NOT re-null the winner when a subsequent variant fails to qualify
    // (mixed-pass scenarios must preserve the leading variant_id).
    let decided = false;
    let winner: string | null = null;
    let bestMean = -Infinity;
    for (const s of byv) {
      if (s.sample_count < this.inner.min_samples_per_variant) continue;
      decided = true;
      if (s.mean > bestMean) { bestMean = s.mean; winner = s.variant_id; }
    }
    return {
      experiment_id: this.experiment_id,
      variant_count: this.cfg.variants.length,
      total_votes: this.votes.length,
      by_variant: byv,
      winner,
      inconclusive: !decided,
      primary_metric: this.cfg.primary_metric,
      created_at_tick: this.cfg.created_at_tick,
    };
  }
  winner(): ABVariant | null {
    const s = this.computeStats();
    if (s.winner === null) return null;
    return this.cfg.variants.find(v => v.variant_id === s.winner) ?? null;
  }
  getVotes(variant_id?: string): ABVote[] {
    if (variant_id === undefined) return this.votes.slice();
    return this.votes.filter(v => v.variant_id === variant_id);
  }
  reset(): void {
    this.votes = [];
    this.counter = 0;
  }
}

// ═══════════════ FACTORY ═══════════════

export function createABExperiment(
  experiment_id: string,
  variants: ABVariant[],
  created_at_tick: number = 0,
  options: Partial<typeof DEFAULT_AB_CONFIG> = {},
): ABExperiment {
  return new ABExperiment(
    {
      experiment_id,
      description: '',
      variants,
      primary_metric: 'quality_score',
      min_samples_per_variant: 5,
      bucket_size: 1.0,
      created_at_tick,
    },
    options,
  );
}
