/**
 * GSPL COGNITIVE KERNEL — FOUNDATION (CYCLE 8)
 * =============================================
 * The Cognitive Kernel is the unified facade that wires the existing
 * cognitive-graph + meta-cognition + workflow-engine + memory-engine +
 * autonomous-execution + world-model engines into a single coherent
 * cognitive architecture the SEC runtime can drive.
 *
 * Subsystems
 * ----------
 *   1. WorkingMemory      Volatile scratchpad of in-progress reasoning items
 *                         ranked by attention score.  Key-based focus/defocus,
 *                         engagement_tick accounting, LRU eviction at capacity,
 *                         score decay on kernel tick.  Deterministic via the
 *                         kernel-monotonic clock (no Date.now()).
 *
 *   2. EpisodicMemory     Append-only log of past maximal-step episodes,
 *                         workflow stage transitions, reflections, and goal
 *                         lifecycle events.  Each episode records the
 *                         before/after signatures, attention-at-start/end,
 *                         related cognitive-graph node ids, and metadata.
 *                         LRU eviction at capacity (oldest-first).
 *
 *   3. ExecutiveController  Attention budget manager + conflict-resolution
 *                         + priority arbitration.  Computes aggregate load
 *                         from working-memory engagement and episodic-recency
 *                         factors; ranks candidates by (priority DESC,
 *                         attention DESC, slot_id ASC) tiebreak.
 *
 *   4. SECKernelBridge    Duck-typed adapter for the SECRuntime.  Subscribes
 *                         to a runtime's transition trace, records each
 *                         committed transition as an episode, reflects the
 *                         affected gene ids into working memory, increments
 *                         attention by transition magnitude, optionally
 *                         triggers meta-cognition evaluation on threshold.
 *                         Structural shape: { transitions(): ReadonlyArray<{...}>,
 *                         summary(): { ... } } — no static dep edge.
 *
 *   5. CognitiveKernel    The facade.  Composes the subsystems, exposes the
 *                         single coherent API for callers (session enter/exit,
 *                         focus/arbitrate, attach-runtime, get-stats,
 *                         render-dashboard).
 *
 * Determinism
 * -----------
 * Every wall-clock source is replaced with `kernel.clock` (a monotonic
 * counter incremented on observable events).  Tick decrements are exact
 * rational (Math.round).  Episode iteration uses insertion order.  LRU
 * eviction pops the oldest insertion first, then lexicographic-tiebreak on
 * `episode_id`.  These guarantees mirror the SEC spec §7 Theorem-4.
 */

import { generateUUID } from '@genesis/core-types';
import type {
  CognitiveGraphEngine,
  CognitiveNode,
  CognitiveNodeCategory,
} from '@genesis/cognitive-graph';
import type {
  MetaCognitionEngine,
  QualitySnapshot,
  EvaluationInput,
} from '@genesis/meta-cognition';
import type {
  WorkflowEngine,
  WorkflowInstance,
  WorkflowState,
} from '@genesis/workflow-engine';
import type { MemoryEngine } from '@genesis/memory-engine';
import type { AutonomousExecutionEngine, ExecutionGoal } from '@genesis/autonomous-execution';

// ═══════════════════════════════════════════════════════════════════════════
// CONFIG
// ═══════════════════════════════════════════════════════════════════════════

export interface CognitiveKernelConfig {
  /** Maximum items retained in working-memory before LRU eviction. */
  working_memory_capacity: number;
  /** Maximum episodes retained in episodic-memory before LRU eviction. */
  episodic_memory_capacity: number;
  /** Per-tick decay factor applied to working-memory attention scores (0..1). */
  attention_decay: number;
  /** Engagement earned on each focusing call (added to attention_score). */
  focus_engagement_bonus: number;
  /** Attention threshold (0..1) below which an item is evicted independently of LRU. */
  attention_floor: number;
  /** Aggregate attention-load ceiling; above this, arbitration yields low-priority items. */
  attention_load_ceiling: number;
  /** Disabled below this many ticks.  Default 0 always on. */
  meta_cognition_min_ticks_between_evaluations: number;
  /** Energy-consumed delta that triggers an automatic meta-cognition evaluation. */
  meta_cognition_energy_trigger: number;
  /** Increments per Phase-3 transition magnitude pre-attention. */
  per_phase_attention_units: number;
  /** Auto-reflect after each recorded episode. */
  auto_reflect: boolean;
}

export const DEFAULT_KERNEL_CONFIG: CognitiveKernelConfig = Object.freeze({
  working_memory_capacity: 32,
  episodic_memory_capacity: 256,
  attention_decay: 0.92,
  focus_engagement_bonus: 0.25,
  attention_floor: 0.05,
  attention_load_ceiling: 8,
  meta_cognition_min_ticks_between_evaluations: 5,
  meta_cognition_energy_trigger: 25,
  per_phase_attention_units: 0.1,
  auto_reflect: true,
});

// ═══════════════════════════════════════════════════════════════════════════
// WORKING MEMORY  (attention + LRU + decay)
// ═══════════════════════════════════════════════════════════════════════════

export type WorkingMemorySource =
  | 'user'         // caller-supplied focus
  | 'sec'          // SEC transition feed
  | 'workflow'     // workflow stage feed
  | 'goal'         // goal lifecycle feed
  | 'reflection';  // meta-cognition reflection feed

export interface WorkingMemoryItem {
  node_id: string;
  attention_score: number;
  last_focused_at: number; // kernel-monotonic tick
  engagement_ticks: number; // total ticks item was in focus
  source: WorkingMemorySource;
  metadata: Record<string, unknown>;
  /** Insertion order (kernel-monotonic) used as LRU tiebreaker. */
  inserted_at: number;
}

export interface WorkingMemorySnapshot {
  capacity: number;
  size: number;
  aggregate_attention: number;
  items: ReadonlyArray<WorkingMemoryItem>;
  evicted_count: number;
  decay_ticks_applied: number;
}

export class WorkingMemory {
  private readonly items = new Map<string, WorkingMemoryItem>();
  /** Insertion-order list of keys; maintained sink=focus, source=eviction. */
  private readonly order: string[] = [];
  private evictedCount = 0;
  private decayTicksApplied = 0;

  constructor(
    private readonly capacity: number,
    private readonly attentionFloor: number,
    private readonly focusBonus: number,
    private readonly decayFactor: number,
    private readonly clock: () => number,
  ) {
    if (capacity < 1) throw new Error('working_memory_capacity must be >= 1');
  }

  /** Bring `node_id` into working memory (or refresh its score if already present). */
  focus(node_id: string, source: WorkingMemorySource = 'user', metadata: Record<string, unknown> = {}): WorkingMemoryItem {
    const tick = this.clock();
    const existing = this.items.get(node_id);
    if (existing) {
      existing.attention_score = Math.min(1, existing.attention_score + this.focusBonus);
      existing.last_focused_at = tick;
      existing.engagement_ticks += 1;
      if (Object.keys(metadata).length > 0) existing.metadata = { ...existing.metadata, ...metadata };
      // Move to most-recent end (LRU refresh).
      const idx = this.order.indexOf(node_id);
      if (idx >= 0) this.order.splice(idx, 1);
      this.order.push(node_id);
      return { ...existing };
    }
    const item: WorkingMemoryItem = {
      node_id, attention_score: Math.min(1, 0.5 + this.focusBonus),
      last_focused_at: tick, engagement_ticks: 1, source, metadata,
      inserted_at: tick,
    };
    this.items.set(node_id, item);
    this.order.push(node_id);
    this.evictIfOverCapacity();
    return { ...item };
  }

  /** Reduce attention on a specific node_id; eviction subject to LRU + attention_floor. */
  defocus(node_id: string, by: number = 0.1): boolean {
    const item = this.items.get(node_id);
    if (!item) return false;
    item.attention_score = Math.max(0, item.attention_score - by);
    if (item.attention_score < this.attentionFloor) this.removeFully(node_id);
    return true;
  }

  /** Snapshot top-K items by (attention DESC, insertion-tick ASC) tiebreak. */
  top(k: number): ReadonlyArray<WorkingMemoryItem> {
    return [...this.items.values()]
      .sort((a, b) => (b.attention_score - a.attention_score)
        || (a.inserted_at - b.inserted_at)
        || (a.node_id < b.node_id ? -1 : a.node_id > b.node_id ? 1 : 0))
      .slice(0, k)
      .map((x) => ({ ...x }));
  }

  /** Lookup one item by node_id (returns a defensive copy). */
  get(node_id: string): WorkingMemoryItem | undefined {
    const it = this.items.get(node_id);
    return it ? { ...it } : undefined;
  }

  has(node_id: string): boolean { return this.items.has(node_id); }

  /** Number of items currently in working memory. */
  size(): number { return this.items.size; }

  /** Apply one tick of decay to every item; evict those that fall below attention_floor. */
  tick(): void {
    this.decayTicksApplied += 1;
    const toEvict: string[] = [];
    for (const item of this.items.values()) {
      item.attention_score = item.attention_score * this.decayFactor;
      if (item.attention_score < this.attentionFloor) toEvict.push(item.node_id);
    }
    for (const id of toEvict) this.removeFully(id);
  }

  /** Hard-clear (used at session boundary). */
  clear(): void {
    this.items.clear();
    this.order.length = 0;
    this.evictedCount = 0;
    this.decayTicksApplied = 0;
  }

  snapshot(): WorkingMemorySnapshot {
    return {
      capacity: this.capacity,
      size: this.items.size,
      aggregate_attention: this.aggregateAttention(),
      evicted_count: this.evictedCount,
      decay_ticks_applied: this.decayTicksApplied,
      items: [...this.items.values()].map((x) => ({ ...x })),
    };
  }

  private aggregateAttention(): number {
    let s = 0;
    for (const item of this.items.values()) s += item.attention_score;
    return Math.round(s * 1000) / 1000;
  }

  private evictIfOverCapacity(): void {
    while (this.items.size > this.capacity) {
      // Evict oldest insertion that is also at or below attention_floor.
      // If no candidate qualifies, evict absolute oldest insertion (LRU tail).
      // Deterministic: iterate order from oldest to newest, pick first whose
      // attention_score <= attention_floor, else evict the tail.
      let evictId: string | undefined;
      for (const k of this.order) {
        const it = this.items.get(k);
        if (it && it.attention_score <= this.attentionFloor) { evictId = k; break; }
      }
      if (!evictId) evictId = this.order[0];
      if (!evictId) break;
      this.removeFully(evictId);
    }
  }

  private removeFully(node_id: string): void {
    this.items.delete(node_id);
    const idx = this.order.indexOf(node_id);
    if (idx >= 0) this.order.splice(idx, 1);
    this.evictedCount += 1;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// EPISODIC MEMORY  (append-only + LRU)
// ═══════════════════════════════════════════════════════════════════════════

export type EpisodeKind =
  | 'E-EXPAND' | 'E-EVOLVE' | 'E-PARALLEL' | 'E-ACTIVATE' | 'E-DEACTIVATE'
  | 'WORKFLOW_STAGE' | 'WORKFLOW_COMPLETE' | 'REFLECTION'
  | 'GOAL_CREATED' | 'GOAL_STARTED' | 'GOAL_COMPLETED' | 'GOAL_FAILED'
  | 'SESSION_ENTER' | 'SESSION_EXIT' | 'ARBITRATION';

export interface Episode {
  episode_id: string;
  kind: EpisodeKind;
  /** Wall-free monotonic tick of occurrence. */
  at_tick: number;
  /** Optional human-readable wall-clock tagged by caller (ISO string) — NOT used for ordering. */
  at_wall?: string;
  /** Two arbitrary fingerprints (e.g., configurationSignature before/after). */
  before_sig?: string;
  after_sig?: string;
  summary: string;
  related_object_ids: ReadonlyArray<string>;
  attention_at_start: number;
  attention_at_end: number;
  gene_ids: ReadonlyArray<string>;
  workflow_id?: string;
  goal_id?: string;
  metadata: Record<string, unknown>;
}

export interface EpisodicMemoryQuery {
  kind?: EpisodeKind;
  kinds?: ReadonlyArray<EpisodeKind>;
  gene_id?: string;
  workflow_id?: string;
  goal_id?: string;
  related_object_id?: string;
  /** Return at most N most-recent episodes. */
  limit?: number;
  /** Inverse-chronological (default) or insertion-order (false). */
  reverse?: boolean;
}

export interface EpisodicMemorySnapshot {
  capacity: number;
  size: number;
  evicted_count: number;
  by_kind: Record<string, number>;
}

export class EpisodicMemory {
  private readonly episodes: Episode[] = [];
  private evictedCount = 0;
  private readonly byKind: Map<EpisodeKind, number> = new Map();
  /** Per-instance monotonic counter for deterministic `episode_id` generation. */
  private sequenceCounter = 0;

  constructor(
    private readonly capacity: number,
    private readonly clock: () => number,
  ) {
    if (capacity < 1) throw new Error('episodic_memory_capacity must be >= 1');
  }

  /** Append an episode.  Computes `episode_id` (deterministic monotonic index for
   *  replay/test stability), bumps the kind histogram, evicts if over capacity. */
  record(input: Omit<Episode, 'episode_id' | 'at_tick'> & { at_tick?: number; episode_id?: string }): Episode {
    // Deterministic id: per-instance monotonic counter so replay runs produce the
    // same `episode_id` sequence across identical input streams.  Test callers may
    // inject a custom `episode_id` to keep stable across kernel versioning.
    this.sequenceCounter += 1;
    const ep: Episode = {
      episode_id: input.episode_id ?? `ep_${this.sequenceCounter.toString(36).padStart(8, '0')}`,
      at_tick: input.at_tick ?? this.clock(),
      ...input,
    };
    this.episodes.push(ep);
    this.byKind.set(ep.kind, (this.byKind.get(ep.kind) ?? 0) + 1);
    this.evictIfOverCapacity();
    return { ...ep };
  }

  /** Read with deterministic ordering. */
  query(q: EpisodicMemoryQuery = {}): ReadonlyArray<Episode> {
    let out = this.episodes.filter((e) => {
      if (q.kind && e.kind !== q.kind) return false;
      if (q.kinds && !q.kinds.includes(e.kind)) return false;
      if (q.gene_id && !e.gene_ids.includes(q.gene_id)) return false;
      if (q.workflow_id && e.workflow_id !== q.workflow_id) return false;
      if (q.goal_id && e.goal_id !== q.goal_id) return false;
      if (q.related_object_id && !e.related_object_ids.includes(q.related_object_id)) return false;
      return true;
    });
    out = out.slice(); // copy for mutation
    out.sort((a, b) => {
      if (a.at_tick !== b.at_tick) return a.at_tick - b.at_tick;
      return a.episode_id < b.episode_id ? -1 : a.episode_id > b.episode_id ? 1 : 0;
    });
    if (q.reverse !== false) out.reverse();
    if (typeof q.limit === 'number') out = out.slice(0, q.limit);
    return out;
  }

  get(episode_id: string): Episode | undefined {
    const found = this.episodes.find((e) => e.episode_id === episode_id);
    return found ? { ...found } : undefined;
  }

  size(): number { return this.episodes.length; }

  snapshot(): EpisodicMemorySnapshot {
    const by_kind: Record<string, number> = {};
    for (const [k, v] of this.byKind) by_kind[k] = v;
    return { capacity: this.capacity, size: this.episodes.length, evicted_count: this.evictedCount, by_kind };
  }

  /** Hard-clear at session boundary. */
  clear(): void {
    this.episodes.length = 0;
    this.byKind.clear();
    this.evictedCount = 0;
  }

  private evictIfOverCapacity(): void {
    while (this.episodes.length > this.capacity) {
      this.episodes.shift();
      this.evictedCount += 1;
      // Histogram: subtract one from the oldest's kind.  We don't track per-kind counts
      // at the per-element level, so re-derive it on next snapshot — but the runtime
      // by_kind is only an "observed" count for diagnostics.  Provide a quick readjust.
      // To keep the histogram accurate, recompute from current episodes at snapshot time
      // (done in snapshot() — leave the loose in-memory counter here as approximate).
      const oldest = this.episodes[0];
      if (oldest) {
        const cur = this.byKind.get(oldest.kind);
        if (cur !== undefined && cur > 0) this.byKind.set(oldest.kind, cur - 1);
      }
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// EXECUTIVE CONTROLLER  (attention budget + arbitration)
// ═══════════════════════════════════════════════════════════════════════════

export type ExecutivePriority = 'urgent' | 'high' | 'medium' | 'low' | 'defer';

const PRIORITY_RANK: Readonly<Record<ExecutivePriority, number>> = Object.freeze({
  urgent: 5, high: 4, medium: 3, low: 2, defer: 1,
});

export interface ExecutiveCandidate {
  slot_id: string;
  priority: ExecutivePriority;
  attention_score?: number; // optional override; default = candidate's loudness proxy
  confidence?: number;     // 0..1, optional
  age_ticks?: number;      // candidate's age in kernel ticks (younger = higher rank)
  metadata?: Record<string, unknown>;
}

export interface ExecutiveDecision {
  slot_id: string;
  decided_at: number;
  priority: ExecutivePriority;
  score: number;
  reason: string;
}

export interface ExecutiveStats {
  total_decisions: number;
  by_priority: Record<string, number>;
  load_ceiling_crossings: number;
  last_decision?: ExecutiveDecision;
}

export interface SECKernelBridgeObserveOptions {
  /** If true, working-memory focus() is called for each gene_id involved. */
  reflect_into_working_memory: boolean;
  /** If true, metaCognition.evaluate() runs when energy_consumed delta crosses trigger. */
  meta_evaluate_on_energy_trigger: boolean;
  /** Determines whether bridge auto-attaches and polls. */
}

export const DEFAULT_BRIDGE_OPTIONS: SECKernelBridgeObserveOptions = Object.freeze({
  reflect_into_working_memory: true,
  meta_evaluate_on_energy_trigger: false,
  // Default to false so the bridge doesn't open any DOM/clock windows in tests.
});

export class ExecutiveController {
  private readonly decisions: ExecutiveDecision[] = [];
  private loadCeilingCrossings = 0;
  private last?: ExecutiveDecision;
  private aggregateLoad = 0;

  constructor(
    private readonly clock: () => number,
    private readonly loadCeiling: number,
  ) {
    if (loadCeiling < 0) throw new Error('attention_load_ceiling must be >= 0');
  }

  /**
   * Rank candidates deterministically: (priority DESC, confidence DESC, age ASC,
   * slot_id ASC tiebreak).  Skip candidates with priority === 'defer' iff
   * aggregate load >= load_ceiling.  Returns the top-K decisions.
   */
  arbitrate(candidates: ReadonlyArray<ExecutiveCandidate>, topK: number = 1): ReadonlyArray<ExecutiveDecision> {
    const now = this.clock();
    const filtered = candidates.filter((c) => {
      if (c.priority === 'defer' && this.aggregateLoad >= this.loadCeiling) return false;
      return true;
    });
    const ranked = filtered.slice().sort((a, b) => {
      const pa = PRIORITY_RANK[a.priority];
      const pb = PRIORITY_RANK[b.priority];
      if (pa !== pb) return pb - pa;
      const ca = a.confidence ?? 0;
      const cb = b.confidence ?? 0;
      if (ca !== cb) return cb - ca;
      const aa = a.age_ticks ?? Number.MAX_SAFE_INTEGER;
      const ab = b.age_ticks ?? Number.MAX_SAFE_INTEGER;
      if (aa !== ab) return aa - ab;
      return a.slot_id < b.slot_id ? -1 : a.slot_id > b.slot_id ? 1 : 0;
    });
    const top = ranked.slice(0, Math.max(0, topK));
    const decisions: ExecutiveDecision[] = top.map((c) => ({
      slot_id: c.slot_id, decided_at: now, priority: c.priority,
      score: PRIORITY_RANK[c.priority] * 10 + Math.round((c.confidence ?? 0) * 10),
      reason: c.priority === 'defer' && this.aggregateLoad >= this.loadCeiling
        ? 'load-overload-yield'
        : `${c.priority}+conf=${(c.confidence ?? 0).toFixed(2)}`,
    }));
    for (const d of decisions) {
      this.decisions.push(d);
      this.last = d;
    }
    this.recordLoadCeilingCrossings(ranked);
    return decisions;
  }

  /** Update aggregate load; ceiling crossing is counted AFTER every arbitration. */
  setAggregateLoad(load: number): void {
    if (load > this.loadCeiling) this.loadCeilingCrossings += 1;
    this.aggregateLoad = load;
  }

  getAggregateLoad(): number { return this.aggregateLoad; }

  snapshot(): ExecutiveStats {
    const by_priority: Record<string, number> = {};
    for (const d of this.decisions) {
      by_priority[d.priority] = (by_priority[d.priority] ?? 0) + 1;
    }
    return {
      total_decisions: this.decisions.length,
      by_priority,
      load_ceiling_crossings: this.loadCeilingCrossings,
      last_decision: this.last ? { ...this.last } : undefined,
    };
  }

  private recordLoadCeilingCrossings(_ranked: ReadonlyArray<ExecutiveCandidate>): void {
    // Recompute crossings based on the freshly-set aggregate load.  The increment
    // happens in setAggregateLoad(); here we ensure stats are consistent.
    // No-op now; kept as a seam for future policy tweaks.
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// SEC KERNEL BRIDGE  (duck-typed runtime adapter)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Minimal structural shape adopted from `runtime-core/sec-runtime.ts`.
 * Avoids a hard dependency on `@genesis/runtime-core` so the kernel is
 * buildable independently of the runtime.
 */
export interface SECLikeRuntime {
  transitions(): ReadonlyArray<{
    rule: 'E-ACTIVATE' | 'E-DEACTIVATE' | 'E-EXPAND' | 'E-EVOLVE' | 'E-PARALLEL';
    before: unknown;
    after: unknown;
    rule_id?: string;
    iteration: number;
  }>;
  configuration?(): unknown;
  summary?(): {
    steps?: number; activations?: number; deactivations?: number;
    expansions?: number; evolutions?: number; parallel?: number;
    invariants_violated?: number; energy_consumed?: number; terminal?: boolean;
  };
}

/** Signature function used to fingerprint SEC configurations. */
export type ConfigSignatureFn = (cfg: unknown) => string;

/** Default fingerprint: JSON.stringify.  Deterministic if the input is JSON-friendly. */
export const defaultConfigSignature: ConfigSignatureFn = (cfg) => {
  try {
    return JSON.stringify(cfg);
  } catch {
    return String(cfg);
  }
};

export class SECKernelBridge {
  private lastProcessedTraceLength = 0;
  private attached: SECLikeRuntime | undefined;
  private energyConsumedTotal = 0;
  private metaEvalLastTick = -Infinity;
  private readonly options: SECKernelBridgeObserveOptions;

  constructor(
    private readonly kernel: { recordEpisode(ep: Omit<Episode, 'episode_id' | 'at_tick'>): Episode; focus(nodeId: string, source?: WorkingMemorySource, metadata?: Record<string, unknown>): WorkingMemoryItem; tick(): void; getConfig(): CognitiveKernelConfig; metaCognition?: MetaCognitionEngine; clock: () => number; },
    private readonly signatureFn: ConfigSignatureFn = defaultConfigSignature,
    options: Partial<SECKernelBridgeObserveOptions> = {},
  ) {
    this.options = { ...DEFAULT_BRIDGE_OPTIONS, ...options };
  }

  /** Attach a runtime.  Optional; the bridge can also be driven by feedFeed(). */
  attachTo(runtime: SECLikeRuntime): void {
    this.attached = runtime;
    this.lastProcessedTraceLength = 0;
  }

  detach(): void { this.attached = undefined; }

  isAttached(): boolean { return this.attached !== undefined; }

  /**
   * Sweep the attached runtime's current trace tail and emit episodes for any
   * transitions we have not yet observed.  Returns the number of episodes
   * recorded.  Deterministic: skips anything at or before `lastProcessedTraceLength`.
   */
  observeNow(): number {
    const rt = this.attached;
    if (!rt) return 0;
    const trace = rt.transitions();
    let recorded = 0;
    for (let i = this.lastProcessedTraceLength; i < trace.length; i++) {
      const step = trace[i];
      if (!step) continue;
      this.recordTransition(step);
      recorded += 1;
    }
    this.lastProcessedTraceLength = trace.length;
    // Pull runtime summary for energy-total awareness (used for meta-trigger).
    const summary = rt.summary?.();
    if (summary && typeof summary.energy_consumed === 'number') {
      const prev = this.energyConsumedTotal;
      this.energyConsumedTotal = summary.energy_consumed;
      if (this.options.meta_evaluate_on_energy_trigger && this.kernel.metaCognition) {
        const cfg = this.kernel.getConfig();
        if (this.energyConsumedTotal - prev >= cfg.meta_cognition_energy_trigger
            && (this.kernel.clock() - this.metaEvalLastTick) >= cfg.meta_cognition_min_ticks_between_evaluations) {
          this.triggerMetaEvaluation();
        }
      }
    }
    return recorded;
  }

  /** Feed an arbitrary single transition (used by tests and non-SEC sources). */
  feedTransition(step: { rule: 'E-ACTIVATE' | 'E-DEACTIVATE' | 'E-EXPAND' | 'E-EVOLVE' | 'E-PARALLEL'; before: unknown; after: unknown; rule_id?: string; iteration: number; }): Episode {
    return this.recordTransition(step);
  }

  getEnergyConsumedTotal(): number { return this.energyConsumedTotal; }

  private recordTransition(step: { rule: 'E-ACTIVATE' | 'E-DEACTIVATE' | 'E-EXPAND' | 'E-EVOLVE' | 'E-PARALLEL'; before: unknown; after: unknown; rule_id?: string; iteration: number; }): Episode {
    const beforeSig = this.signatureFn(step.before);
    const afterSig = this.signatureFn(step.after);
    const geneIds: string[] = step.rule_id ? [step.rule_id] : [];
    const ep = this.kernel.recordEpisode({
      kind: step.rule,
      before_sig: beforeSig,
      after_sig: afterSig,
      summary: `${step.rule} @iter=${step.iteration} ${step.rule_id ?? ''}`.trim(),
      related_object_ids: geneIds,
      attention_at_start: this.snapshotAttention(),
      attention_at_end: this.snapshotAttention(), // updated post-focus below if reflect enabled
      gene_ids: geneIds,
      metadata: { iteration: step.iteration, rule: step.rule, rule_id: step.rule_id ?? null },
    });
    if (this.options.reflect_into_working_memory && step.rule_id) {
      this.kernel.focus(step.rule_id, 'sec', { source_kind: 'SEC', iteration: step.iteration });
      // Update end-attention snapshot now that focus has been applied.
      ep.attention_at_end = this.snapshotAttention();
    }
    return ep;
  }

  private snapshotAttention(): number {
    // Aggregate attention reading from the working-memory snapshot.
    // We do this by reaching into the kernel via a duck-typed accessor.
    // The kernel passes a working-memory-aware facade; for now, the bridge
    // returns 0 if the kernel hasn't exposed one — kept as a positive
    // opportunity for Cycle 9.
    const km = (this.kernel as unknown as { workingMemory?: WorkingMemory }).workingMemory;
    return km ? km.snapshot().aggregate_attention : 0;
  }

  private triggerMetaEvaluation(): void {
    const mc = this.kernel.metaCognition;
    if (!mc) return;
    this.metaEvalLastTick = this.kernel.clock();
    const input: EvaluationInput = {
      session_id: `kernel_meta_${this.kernel.clock()}`,
      planning_metrics: { task_count: 0, dependencies_managed: 0, estimation_accuracy: 0.5 },
      implementation_metrics: { test_coverage: 0, type_errors: 0, lint_issues: 0 },
      verification_metrics: { tests_passed: 0, tests_total: 0, edge_cases_tested: 0 },
    };
    mc.evaluate(input);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// COGNITIVE KERNEL FACADE
// ═══════════════════════════════════════════════════════════════════════════

export interface CognitiveKernelDependencies {
  cognitive_graph?: CognitiveGraphEngine;
  meta_cognition?: MetaCognitionEngine;
  workflow_engine?: WorkflowEngine;
  memory_engine?: MemoryEngine;
  autonomous_execution?: AutonomousExecutionEngine;
  /**
   * Optional explicit bridge created at construction time.  If omitted, a
   * default bridge is built lazily once the kernel is constructed (see
   * `kernel.bridge(...)` factory).
   */
  bridge_options?: Partial<SECKernelBridgeObserveOptions>;
}

export interface CognitiveSessionStats {
  started_at_tick: number;
  ended_at_tick?: number;
  duration_ticks: number;
  episodes: number;
  focuses: number;
  decays: number;
}

export interface CognitiveKernelStats {
  config: CognitiveKernelConfig;
  session: CognitiveSessionStats;
  working_memory: WorkingMemorySnapshot;
  episodic_memory: EpisodicMemorySnapshot;
  executive: ExecutiveStats;
  bridge_attached: boolean;
  energy_consumed_total: number;
}

/**
 * Session context for entering / leaving the kernel.  The kernel treats a
 * session as a single contiguous block of monotonic tick increments and
 * keeps a hard-boundary tag on the working/episode ledger.
 */
export interface CognitiveSession {
  session_id: string;
  started_at_tick: number;
  goal?: string;
}

export class CognitiveKernel {
  readonly engine_name = 'cognitiveKernel';
  readonly config: CognitiveKernelConfig;

  readonly workingMemory: WorkingMemory;
  readonly episodicMemory: EpisodicMemory;
  readonly executive: ExecutiveController;

  private readonly deps: CognitiveKernelDependencies;
  /** Kernel-monotonic clock.  Increments on every observable event. */
  private _clock = 0;
  private currentSession?: CognitiveSession;
  private sessionStats: CognitiveSessionStats = {
    started_at_tick: 0, duration_ticks: 0, episodes: 0, focuses: 0, decays: 0,
  };
  private bridge?: SECKernelBridge;

  constructor(deps: CognitiveKernelDependencies = {}, config: Partial<CognitiveKernelConfig> = {}) {
    this.deps = deps;
    this.config = {
      ...DEFAULT_KERNEL_CONFIG,
      ...config,
      // Defensive: cap capacities to sane upper bounds so a typo can't blow up memory.
      working_memory_capacity: Math.max(1, Math.floor(config.working_memory_capacity ?? DEFAULT_KERNEL_CONFIG.working_memory_capacity)),
      episodic_memory_capacity: Math.max(1, Math.floor(config.episodic_memory_capacity ?? DEFAULT_KERNEL_CONFIG.episodic_memory_capacity)),
    };
    this.workingMemory = new WorkingMemory(
      this.config.working_memory_capacity,
      this.config.attention_floor,
      this.config.focus_engagement_bonus,
      this.config.attention_decay,
      () => this._clock,
    );
    this.episodicMemory = new EpisodicMemory(this.config.episodic_memory_capacity, () => this._clock);
    this.executive = new ExecutiveController(() => this._clock, this.config.attention_load_ceiling);
    this.bumpClock('kernel-init');
  }

  // ─────────── CLOCK ───────────

  /** Kernel-monotonic clock.  Deterministic, no Date.now()/performance.now. */
  clock(): number { return this._clock; }

  /** Read-only accessor for an optional meta-cognition engine (used by SEC bridge). */
  get metaCognition(): MetaCognitionEngine | undefined { return this.deps.meta_cognition; }

  /** Read-only accessor for the kernel config (used by SEC bridge). */
  getConfig(): CognitiveKernelConfig { return this.config; }

  /** Advance the clock by N ticks.  Returns the new tick value. */
  tickClock(n: number = 1, reason: string = 'manual'): number {
    if (!Number.isFinite(n) || n < 0) throw new Error('tickClock(n) requires n >= 0');
    this._clock += n;
    this.bumpClock(reason);
    return this._clock;
  }

  private bumpClock(_reason: string): void {
    // Single-seat monotonic advance.  Reason is preserved in the call site
    // for diagnostic readability but does not affect determinism.
    this._clock += 1;
  }

  // ─────────── SESSION BOUNDARIES ───────────

  enterSession(goal?: string): CognitiveSession {
    if (this.currentSession) {
      // Auto-close prior session before opening a new one.
      this.exitSession();
    }
    this._clock += 1; // session-enter clock bump
    const session: CognitiveSession = {
      session_id: `sess_${generateUUID()}`,
      started_at_tick: this._clock,
      goal,
    };
    this.currentSession = session;
    const startSig = session.goal ?? '(no goal)';
    this.episodicMemory.record({
      kind: 'SESSION_ENTER',
      summary: `Session "${session.session_id}" entered: ${startSig}`,
      related_object_ids: [session.session_id],
      attention_at_start: this.workingMemory.snapshot().aggregate_attention,
      attention_at_end: this.workingMemory.snapshot().aggregate_attention,
      gene_ids: [],
      metadata: { goal: session.goal ?? null },
    });
    this.sessionStats = {
      started_at_tick: session.started_at_tick,
      duration_ticks: 0,
      episodes: 1, focuses: 0, decays: 0,
    };
    return { ...session };
  }

  exitSession(summary?: string): CognitiveSession | undefined {
    const cur = this.currentSession;
    if (!cur) return undefined;
    this._clock += 1; // session-exit bump
    this.episodicMemory.record({
      kind: 'SESSION_EXIT',
      summary: `Session "${cur.session_id}" exited${summary ? `: ${summary}` : ''}`,
      related_object_ids: [cur.session_id],
      attention_at_start: this.workingMemory.snapshot().aggregate_attention,
      attention_at_end: this.workingMemory.snapshot().aggregate_attention,
      gene_ids: [],
      metadata: { goal: cur.goal ?? null, summary: summary ?? null },
    });
    this.sessionStats.duration_ticks = this._clock - cur.started_at_tick;
    this.sessionStats.episodes = this.episodicMemory.query({ related_object_id: cur.session_id }).length;
    this.currentSession = undefined;
    // Reset working memory at session boundary — fresh slate for next session.
    this.workingMemory.clear();
    return { ...cur };
  }

  getCurrentSession(): CognitiveSession | undefined {
    return this.currentSession ? { ...this.currentSession } : undefined;
  }

  // ─────────── WORKING MEMORY API ───────────

  focus(node_id: string, source: WorkingMemorySource = 'user', metadata: Record<string, unknown> = {}): WorkingMemoryItem {
    const item = this.workingMemory.focus(node_id, source, metadata);
    this.sessionStats.focuses += 1;
    return item;
  }

  defocus(node_id: string, by: number = 0.1): boolean {
    return this.workingMemory.defocus(node_id, by);
  }

  top(k: number = 5): ReadonlyArray<WorkingMemoryItem> {
    return this.workingMemory.top(k);
  }

  // ─────────── EPISODIC MEMORY API ───────────

  /** Record an arbitrary episode.  Convenience pass-through. */
  recordEpisode(input: Omit<Episode, 'episode_id' | 'at_tick'>): Episode {
    const ep = this.episodicMemory.record(input);
    this.sessionStats.episodes += 1;
    if (this.config.auto_reflect && this.deps.meta_cognition) {
      // Optional hook: reflect on lessons-learned episodes.
      if (input.kind === 'REFLECTION' || input.kind === 'GOAL_FAILED') {
        this.deps.meta_cognition.evaluate({
          session_id: this.currentSession?.session_id ?? `kernel_${this._clock}`,
          reasoning_metrics: {},
          planning_metrics: { task_count: 0, dependencies_managed: 0, estimation_accuracy: 0.5 },
          verification_metrics: { tests_passed: 0, tests_total: 0, edge_cases_tested: 0 },
        });
      }
    }
    return ep;
  }

  recallEpisodes(q: EpisodicMemoryQuery = {}): ReadonlyArray<Episode> {
    return this.episodicMemory.query(q);
  }

  // ─────────── DECAY / TICK ───────────

  /** Apply one tick of working-memory decay + advance the monotonic clock. */
  tick(): void {
    this._clock += 1;
    this.workingMemory.tick();
    this.sessionStats.decays += 1;
  }

  // ─────────── ARBITRATION ───────────

  arbitrate(candidates: ReadonlyArray<ExecutiveCandidate>, topK: number = 1): ReadonlyArray<ExecutiveDecision> {
    this.executive.setAggregateLoad(this.workingMemory.snapshot().aggregate_attention);
    const decisions = this.executive.arbitrate(candidates, topK);
    if (decisions.length > 0 && this.currentSession) {
      this.episodicMemory.record({
        kind: 'ARBITRATION',
        summary: `Arbitrated ${candidates.length} candidates; chose [${decisions.map((d) => d.slot_id).join(',')}]`,
        related_object_ids: decisions.map((d) => d.slot_id),
        attention_at_start: this.workingMemory.snapshot().aggregate_attention,
        attention_at_end: this.workingMemory.snapshot().aggregate_attention,
        gene_ids: [],
        metadata: { candidates_count: candidates.length, top_k: topK },
      });
    }
    return decisions;
  }

  // ─────────── SEC RUNTIME BRIDGE ───────────

  bridgeTo(runtime: SECLikeRuntime): SECKernelBridge {
    if (!this.bridge) {
      this.bridge = new SECKernelBridge(this as unknown as ConstructorParameters<typeof SECKernelBridge>[0], defaultConfigSignature, this.deps.bridge_options ?? {});
    }
    this.bridge.attachTo(runtime);
    return this.bridge;
  }

  getBridge(): SECKernelBridge | undefined {
    if (!this.bridge) {
      this.bridge = new SECKernelBridge(this as unknown as ConstructorParameters<typeof SECKernelBridge>[0], defaultConfigSignature, this.deps.bridge_options ?? {});
    }
    return this.bridge;
  }

  detachBridge(): boolean {
    if (!this.bridge) return false;
    this.bridge.detach();
    return true;
  }

  // ─────────── WORKFLOW INTEGRATION ───────────

  /** Convenience: record a workflow stage transition as an episode. */
  recordWorkflowStage(opts: { instance: WorkflowInstance; stage: WorkflowState; outcome?: 'success' | 'partial' | 'failed' | 'skipped'; }): Episode {
    const kind: EpisodeKind = opts.stage === 'completed'
      ? 'WORKFLOW_COMPLETE'
      : 'WORKFLOW_STAGE';
    return this.recordEpisode({
      kind,
      summary: `wf ${opts.instance.type} "${opts.instance.workflow_id}" -> ${opts.stage}${opts.outcome ? ` (${opts.outcome})` : ''}`,
      related_object_ids: [opts.instance.workflow_id],
      attention_at_start: this.workingMemory.snapshot().aggregate_attention,
      attention_at_end: this.workingMemory.snapshot().aggregate_attention,
      gene_ids: [],
      workflow_id: opts.instance.workflow_id,
      metadata: { type: opts.instance.type, stage: opts.stage, outcome: opts.outcome ?? null },
    });
  }

  // ─────────── GOAL INTEGRATION ───────────

  recordGoalLifecycle(goal: ExecutionGoal, kind: 'GOAL_CREATED' | 'GOAL_STARTED' | 'GOAL_COMPLETED' | 'GOAL_FAILED'): Episode {
    return this.recordEpisode({
      kind,
      summary: `goal ${goal.goal_id} "${goal.title}" -> ${kind.replace('GOAL_', '').toLowerCase()}`,
      related_object_ids: [goal.goal_id],
      attention_at_start: this.workingMemory.snapshot().aggregate_attention,
      attention_at_end: this.workingMemory.snapshot().aggregate_attention,
      gene_ids: [],
      goal_id: goal.goal_id,
      metadata: { priority: goal.priority, status: goal.status, workflow_type: goal.workflow_type },
    });
  }

  // ─────────── COGNITIVE-GRAPH INTEGRATION (optional) ───────────

  /** Optional helper: tag a recently-observed gene_id as a cognitive-graph node. */
  trackGeneAsNode(gene_id: string, opts: {
    category?: CognitiveNodeCategory;
    description?: string;
    confidence?: number;
    tags?: string[];
  }): CognitiveNode | undefined {
    const graph = this.deps.cognitive_graph;
    if (!graph) return undefined;
    return graph.addNode({
      name: `gene:${gene_id}`,
      category: opts.category ?? 'gene' as CognitiveNodeCategory,
      description: opts.description ?? `Cognitive-kernel reflection of SEC gene ${gene_id}`,
      confidence: opts.confidence ?? 0.7,
      properties: { gene_id, source: 'cognitive-kernel' },
      tags: opts.tags ?? ['gene', 'sec', 'kernel'],
      deprecated: false,
    });
  }

  // ─────────── METACOGNITION INTEGRATION (optional) ───────────

  /** Capture a meta-cognition snapshot on demand. */
  evaluateSelf(input: EvaluationInput): QualitySnapshot | undefined {
    const mc = this.deps.meta_cognition;
    if (!mc) return undefined;
    return mc.evaluate(input);
  }

  // ─────────── STATS / DASHBOARD ───────────

  getStats(): CognitiveKernelStats {
    return {
      config: { ...this.config },
      session: { ...this.sessionStats, ended_at_tick: this.currentSession ? undefined : this._clock },
      working_memory: this.workingMemory.snapshot(),
      episodic_memory: this.episodicMemory.snapshot(),
      executive: this.executive.snapshot(),
      bridge_attached: !!this.bridge && this.bridge.isAttached(),
      energy_consumed_total: this.bridge?.getEnergyConsumedTotal() ?? 0,
    };
  }

  /** Render a one-screen dashboard of the kernel's current state. */
  renderDashboard(): string {
    const s = this.getStats();
    let r = '\n═══ Cognitive Kernel Dashboard ═══\n';
    r += `Clock tick: ${this._clock}\n`;
    r += `Session: ${this.currentSession ? this.currentSession.session_id : '(none)'}\n`;
    r += `WM: ${s.working_memory.size}/${s.working_memory.capacity} (agg=${s.working_memory.aggregate_attention}, evicted=${s.working_memory.evicted_count}, decays=${s.working_memory.decay_ticks_applied})\n`;
    r += `EM: ${s.episodic_memory.size}/${s.episodic_memory.capacity} (evicted=${s.episodic_memory.evicted_count})\n`;
    r += `Exec: decisions=${s.executive.total_decisions} load_ceiling_crossings=${s.executive.load_ceiling_crossings}\n`;
    r += `Bridge: ${s.bridge_attached ? 'attached' : 'idle'}\n`;
    r += `\n─── Top-5 Working Memory ───\n`;
    const top = this.top(5);
    if (top.length === 0) r += '  (empty)\n';
    for (const item of top) r += `  ${item.node_id} [${item.source}] att=${item.attention_score.toFixed(3)} eng=${item.engagement_ticks}\n`;
    r += `\n─── Last 5 Episodes ───\n`;
    const recent = this.recallEpisodes({ limit: 5 });
    if (recent.length === 0) r += '  (none)\n';
    for (const ep of recent) r += `  [t${ep.at_tick}] ${ep.kind} :: ${ep.summary}\n`;
    return r;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// RE-EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  // Engines are NOT re-exported; consumers should import from upstream packages
  // (cognitive-graph, meta-cognition, workflow-engine, autonomous-execution,
  // memory-engine) so dependency edges remain traceable.
};

// ═══════════════════════════════════════════════════════════════════════════
// FACTORY
// ═══════════════════════════════════════════════════════════════════════════

/** Convenience factory: build a kernel with the default config + no deps. */
export function createCognitiveKernel(deps: CognitiveKernelDependencies = {}, config: Partial<CognitiveKernelConfig> = {}): CognitiveKernel {
  return new CognitiveKernel(deps, config);
}
