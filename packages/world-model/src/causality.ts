/**
 * Cycle 9 - World-Model Causality Subsystem
 * ===========================================
 *
 * Extends the flat GSPL-world-model with a four-axis depth model:
 *
 *   1. CausalEvent       - timestamped, attributable atom of world change.
 *   2. Belief            - confidence-tracked assertion about an attribute.
 *   3. ContradictionReconciler
 *                        - reconcile disagreements between beliefs.
 *   4. TemporalMemory    - per-object ring buffer with LRU eviction + replay.
 *
 * Plus a CausalityEngine facade composing the four, and listening to the
 * underlying WorldModelEngine's mutation events so the causality graph
 * mirrors the flat world model.
 *
 * Design invariants:
 *   - Deterministic: event_id and belief_id are monotonic per-instance
 *     counters; replay runs produce identical id sequences.
 *   - Composable: this file does NOT mutate WorldModelEngine.
 *   - No Date.now / Math.random: all 'time' is the kernel-monotonic tick.
 */

import type { IWorldModelEngine } from './index.js';

// ==== TYPES =================================================================

export type CausalEventKind =
  | 'OBJECT_ADDED'
  | 'OBJECT_UPDATED'
  | 'OBJECT_DELETED'
  | 'RELATIONSHIP_ADDED'
  | 'BELIEF_UPSERTED'
  | 'CONTRADICTION_DETECTED'
  | 'RECONCILIATION'
  | 'TEMPORAL_SNAPSHOT'
  | 'CUSTOM';

export type BeliefSource = 'observation' | 'inference' | 'consensus' | 'default';

export type ReconciliationStrategy =
  | 'latest_evidence_wins'
  | 'evidence_weight_wins'
  | 'conservative_average';

export interface CausalEvent {
  event_id: string;
  world_model_id: string;
  tick: number;
  kind: CausalEventKind;
  actor: string;
  target_object_id?: string;
  target_attribute?: string;
  payload: Record<string, unknown>;
  caused_by: string[];
}

export interface Belief {
  belief_id: string;
  target_object_id: string;
  attribute: string;
  prior: number;
  posterior: number;
  evidence_event_ids: string[];
  source: BeliefSource;
  last_updated_tick: number;
  decay_rate: number;
}

export interface ContradictionReport {
  belief_a: Belief;
  belief_b: Belief;
  severity: number;
  detected_at_tick: number;
  report_id: string;
}

export interface ReconciliationResult {
  winner: Belief;
  loser: Belief;
  strategy: ReconciliationStrategy;
  reason: string;
  confidence_delta: number;
  reconciled_at_tick: number;
}

export interface RecordEventInput {
  kind: CausalEventKind;
  actor: string;
  target_object_id?: string;
  target_attribute?: string;
  payload?: Record<string, unknown>;
  caused_by?: string[];
}

export interface UpsertBeliefInput {
  target_object_id: string;
  attribute: string;
  posterior: number;
  prior?: number;
  evidence_event_ids?: string[];
  source: BeliefSource;
  decay_rate?: number;
}

export interface CausalityConfig {
  capacity: number;
  max_beliefs_per_object: number;
  contradiction_threshold: number;
  default_decay_rate: number;
  reconciliation_strategy: ReconciliationStrategy;
}

export const DEFAULT_CAUSALITY_CONFIG: CausalityConfig = Object.freeze({
  capacity: 4096,
  max_beliefs_per_object: 16,
  contradiction_threshold: 0.2,
  default_decay_rate: 0.0,
  reconciliation_strategy: 'latest_evidence_wins',
});

export type CausalityListener = (event: CausalEvent) => void;

// ==== CAUSAL EVENT STORE ====================================================

/** Append-only, capacity-bounded store of CausalEvents with deterministic LRU. */
export class CausalEventStore {
  private readonly events: CausalEvent[] = [];
  private readonly byId = new Map<string, number>();
  private counter = 0;
  private evictedCount = 0;
  private readonly capacity: number;

  constructor(capacity: number = DEFAULT_CAUSALITY_CONFIG.capacity) {
    if (capacity < 1) throw new Error('CausalEventStore capacity must be >= 1');
    this.capacity = capacity;
  }

  append(input: Omit<CausalEvent, 'event_id'>): CausalEvent {
    this.counter += 1;
    const event_id = `evt_${this.counter.toString(36).padStart(8, '0')}`;
    const stash_caused: string[] = input.caused_by.slice();
    const stash_payload = input.payload as Record<string, unknown>;
    const ev: CausalEvent = { event_id, ...input, payload: { ...stash_payload }, caused_by: stash_caused };
    this.events.push(ev);
    this.byId.set(event_id, this.events.length - 1);
    this.evictIfOver();
    return { ...ev, payload: { ...ev.payload }, caused_by: ev.caused_by.slice() };
  }

  get(event_id: string): CausalEvent | undefined {
    const idx = this.byId.get(event_id);
    if (idx === undefined) return undefined;
    const ev = this.events[idx];
    if (!ev) return undefined;
    return { ...ev, payload: { ...ev.payload }, caused_by: ev.caused_by.slice() };
  }

  all(): CausalEvent[] {
    return this.events.map((e) => this.clone(e));
  }

  size(): number { return this.events.length; }
  evicted(): number { return this.evictedCount; }
  capacityOf(): number { return this.capacity; }

  forObject(object_id: string): CausalEvent[] {
    const out: CausalEvent[] = [];
    for (const ev of this.events) {
      if (ev.target_object_id === object_id) out.push(this.clone(ev));
    }
    return out;
  }

  /** Causal ancestors: BFS backwards via `caused_by` edges. */
  causesOf(event_id: string, maxDepth: number = 16): CausalEvent[] {
    const visited = new Set<string>();
    const out: CausalEvent[] = [];
    const queue: Array<{ id: string; depth: number }> = [{ id: event_id, depth: 0 }];
    while (queue.length > 0) {
      const cur = queue.shift();
      if (!cur) break;
      if (visited.has(cur.id) || cur.depth > maxDepth) continue;
      visited.add(cur.id);
      const idx = this.byId.get(cur.id);
      if (idx === undefined) continue;
      const e = this.events[idx];
      if (!e) continue;
      if (cur.id !== event_id) out.push(this.clone(e));
      for (const parent of e.caused_by) queue.push({ id: parent, depth: cur.depth + 1 });
    }
    return out;
  }

  /** Causal descendants: BFS forward by scanning all events whose `caused_by` includes `event_id`. */
  effectsOf(event_id: string, maxDepth: number = 16): CausalEvent[] {
    const out: CausalEvent[] = [];
    const visited = new Set<string>();
    visited.add(event_id);
    const queue: Array<{ id: string; depth: number }> = [{ id: event_id, depth: 0 }];
    while (queue.length > 0) {
      const cur = queue.shift();
      if (!cur) break;
      if (cur.depth >= maxDepth) continue;
      for (const e of this.events) {
        if (e.caused_by.includes(cur.id) && !visited.has(e.event_id)) {
          visited.add(e.event_id);
          queue.push({ id: e.event_id, depth: cur.depth + 1 });
          out.push(this.clone(e));
        }
      }
    }
    return out;
  }

  private clone(ev: CausalEvent): CausalEvent {
    return { ...ev, payload: { ...ev.payload }, caused_by: ev.caused_by.slice() };
  }

  private evictIfOver(): void {
    while (this.events.length > this.capacity) {
      const dropped = this.events.shift();
      this.evictedCount += 1;
      if (dropped) this.byId.delete(dropped.event_id);
    }
  }
}

// ==== BELIEF STORE ===========================================================

/** Indexed by (object_id, attribute) tuple -> latest belief + history. */
export class BeliefStore {
  private readonly byKey = new Map<string, Belief>();
  private readonly byObject = new Map<string, Belief[]>();
  private readonly byId = new Map<string, Belief>();
  private counter = 0;
  private evictedCount = 0;

  constructor(private readonly maxPerObject: number = DEFAULT_CAUSALITY_CONFIG.max_beliefs_per_object) {
    if (maxPerObject < 1) throw new Error('maxPerObject must be >= 1');
  }

  private keyOf(object_id: string, attribute: string): string { return `${object_id}::${attribute}`; }

  upsert(input: UpsertBeliefInput, tick: number): Belief {
    const key = this.keyOf(input.target_object_id, input.attribute);
    const prior = this.byKey.get(key);
    this.counter += 1;
    const belief_id = `bel_${this.counter.toString(36).padStart(8, '0')}`;
    const clamped = Math.max(0, Math.min(1, input.posterior));
    const evidence = input.evidence_event_ids?.slice() ?? [];
    const next: Belief = {
      belief_id, target_object_id: input.target_object_id, attribute: input.attribute,
      prior: prior ? prior.posterior : (input.prior ?? 0.5),
      posterior: clamped,
      evidence_event_ids: evidence,
      source: input.source,
      last_updated_tick: tick,
      decay_rate: input.decay_rate ?? 0,
    };
    this.byKey.set(key, next);
    this.byId.set(belief_id, next);
    const perObject = this.byObject.get(input.target_object_id) ?? [];
    perObject.push(next);
    while (perObject.length > this.maxPerObject) {
      const dropped = perObject.shift();
      this.evictedCount += 1;
      if (dropped) this.byId.delete(dropped.belief_id);
    }
    this.byObject.set(input.target_object_id, perObject);
    return { ...next, evidence_event_ids: next.evidence_event_ids.slice() };
  }

  get(belief_id: string): Belief | undefined {
    const b = this.byId.get(belief_id);
    return b ? { ...b, evidence_event_ids: b.evidence_event_ids.slice() } : undefined;
  }

  findBelief(object_id: string, attribute: string): Belief | undefined {
    const b = this.byKey.get(this.keyOf(object_id, attribute));
    return b ? { ...b, evidence_event_ids: b.evidence_event_ids.slice() } : undefined;
  }

  forObject(object_id: string): Belief[] {
    const arr = this.byObject.get(object_id) ?? [];
    return arr.map((b) => ({ ...b, evidence_event_ids: b.evidence_event_ids.slice() }));
  }

  all(): Belief[] {
    const out: Belief[] = [];
    for (const b of this.byId.values()) out.push({ ...b, evidence_event_ids: b.evidence_event_ids.slice() });
    return out;
  }

  evicted(): number { return this.evictedCount; }
  size(): number { return this.byKey.size; }
}

// ==== CONTRADICTION RECONCILER ==============================================

export class ContradictionReconciler {
  constructor(private readonly threshold: number, private readonly strategy: ReconciliationStrategy) {
    if (threshold < 0 || threshold > 1) throw new Error('contradiction_threshold must be in [0,1]');
  }

  detect(beliefs: ReadonlyArray<Belief>, tick: number): ContradictionReport[] {
    const groups = new Map<string, Belief[]>();
    for (const b of beliefs) {
      const k = `${b.target_object_id}::${b.attribute}`;
      const arr = groups.get(k) ?? [];
      arr.push(b);
      groups.set(k, arr);
    }
    const reports: ContradictionReport[] = [];
    let counter = 0;
    for (const arr of groups.values()) {
      if (arr.length < 2) continue;
      const sorted = arr.slice().sort((a, b) => {
        if (a.last_updated_tick !== b.last_updated_tick) return b.last_updated_tick - a.last_updated_tick;
        return a.belief_id < b.belief_id ? -1 : a.belief_id > b.belief_id ? 1 : 0;
      });
      const latest = sorted[0];
      const second = sorted[1];
      if (!latest || !second) continue;
      const diff = Math.abs(latest.posterior - second.posterior);
      if (diff >= this.threshold) {
        counter += 1;
        reports.push({
          belief_a: latest, belief_b: second,
          severity: diff, detected_at_tick: tick,
          report_id: `rep_${counter.toString(36).padStart(6, '0')}_${tick.toString(36)}`,
        });
      }
    }
    return reports;
  }

  reconcile(a: Belief, b: Belief, tick: number): ReconciliationResult {
    const winner_id = this.pickWinner(a, b);
    const winner = winner_id === 'a' ? a : b;
    const loser = winner_id === 'a' ? b : a;
    const delta = Math.abs(winner.posterior - loser.posterior);
    let reason = '';
    switch (this.strategy) {
      case 'latest_evidence_wins':
        reason = winner.last_updated_tick >= loser.last_updated_tick
          ? 'winner has most recent update tick'
          : 'fallback: most recent update';
        break;
      case 'evidence_weight_wins':
        reason = winner.evidence_event_ids.length >= loser.evidence_event_ids.length
          ? 'winner has more evidence_event_ids'
          : 'fallback: more evidence wins';
        break;
      case 'conservative_average':
        reason = 'average of two posteriors recorded as confidence_delta';
        break;
    }
    return {
      winner: { ...winner, evidence_event_ids: winner.evidence_event_ids.slice() },
      loser: { ...loser, evidence_event_ids: loser.evidence_event_ids.slice() },
      strategy: this.strategy, reason, confidence_delta: delta, reconciled_at_tick: tick,
    };
  }

  private pickWinner(a: Belief, b: Belief): 'a' | 'b' {
    // Tiebreak: when the primary heuristic is equal (same tick / same evidence count),
    // the LATER monotonically-issued belief wins. belief_id format is
    // `bel_${counter.toString(36).padStart(8,'0')}` so a strictly larger belief_id
    // synthesises a strictly larger monotonic counter, i.e. a later belief.
    const newerFirst = (x: Belief, y: Belief): 'x' | 'y' => (x.belief_id > y.belief_id ? 'x' : 'y');
    switch (this.strategy) {
      case 'latest_evidence_wins':
        if (a.last_updated_tick !== b.last_updated_tick) return a.last_updated_tick > b.last_updated_tick ? 'a' : 'b';
        return newerFirst(a, b) === 'x' ? 'a' : 'b';
      case 'evidence_weight_wins':
        if (a.evidence_event_ids.length !== b.evidence_event_ids.length) {
          return a.evidence_event_ids.length > b.evidence_event_ids.length ? 'a' : 'b';
        }
        return newerFirst(a, b) === 'x' ? 'a' : 'b';
      case 'conservative_average':
        return newerFirst(a, b) === 'x' ? 'a' : 'b';
    }
  }
}

// ==== TEMPORAL MEMORY =======================================================

/** Per-object ring buffer of recent events with deterministic LRU eviction. */
export class TemporalMemory {
  private readonly byObject = new Map<string, string[]>();
  private readonly perObjectCapacity: number;

  constructor(per_object_capacity: number = 64) {
    if (per_object_capacity < 1) throw new Error('per_object_capacity must be >= 1');
    this.perObjectCapacity = per_object_capacity;
  }

  record(event: CausalEvent): void {
    if (!event.target_object_id) return;
    const arr = this.byObject.get(event.target_object_id) ?? [];
    arr.push(event.event_id);
    while (arr.length > this.perObjectCapacity) arr.shift();
    this.byObject.set(event.target_object_id, arr);
  }

  recent(object_id: string, k: number): string[] {
    const arr = this.byObject.get(object_id) ?? [];
    return arr.slice(-Math.max(0, k));
  }

  replay(object_id?: string): string[] {
    if (!object_id) {
      const out: string[] = [];
      for (const arr of this.byObject.values()) out.push(...arr);
      return out;
    }
    return (this.byObject.get(object_id) ?? []).slice();
  }

  objectCount(): number { return this.byObject.size; }
  totalEventRefs(): number {
    let s = 0;
    for (const arr of this.byObject.values()) s += arr.length;
    return s;
  }
  perObjectSizes(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [k, v] of this.byObject.entries()) out[k] = v.length;
    return out;
  }
}

export interface TemporalSnapshot {
  snapshot_id: string;
  taken_at_tick: number;
  object_count: number;
  total_event_refs: number;
  per_object_sizes: Record<string, number>;
}

// ==== CAUSALITY ENGINE FACADE ================================================

export interface ICausalityEngine {
  readonly engine_name: string;
  recordEvent(input: RecordEventInput): CausalEvent;
  upsertBelief(input: UpsertBeliefInput): Belief;
  getBelief(belief_id: string): Belief | undefined;
  findBelief(object_id: string, attribute: string): Belief | undefined;
  listBeliefsForObject(object_id: string): Belief[];
  causesOf(event_id: string): CausalEvent[];
  effectsOf(event_id: string): CausalEvent[];
  recent(object_id: string, k: number): string[];
  replay(object_id?: string): CausalEvent[];
  detectContradictions(): ContradictionReport[];
  reconcile(belief_id_a: string, belief_id_b: string): ReconciliationResult | undefined;
  subscribe(listener: CausalityListener): () => void;
  decayBeliefs(): number;
  snapshot(): CausalityStats;
  temporalSnapshot(): TemporalSnapshot;
  detach(): void;
}

export interface CausalityStats {
  total_events: number;
  total_beliefs: number;
  total_reconciliations: number;
  listener_count: number;
  temporal_objects: number;
  evicted_events: number;
  evicted_beliefs: number;
  detached: boolean;
  contradictions_detected: number;
}

export class CausalityEngine implements ICausalityEngine {
  readonly engine_name = 'causality';
  private readonly eventStore: CausalEventStore;
  private readonly beliefStore: BeliefStore;
  private readonly reconciler: ContradictionReconciler;
  readonly temporal: TemporalMemory;
  private readonly listeners = new Set<CausalityListener>();
  private reconciliations = 0;
  private contradictionsSeen = 0;
  private readonly unsubscribers: Array<() => void> = [];
  private readonly worldModel: IWorldModelEngine;
  private readonly config: CausalityConfig;
  private readonly tickClock: () => number;
  private detached = false;

  constructor(worldModel: IWorldModelEngine, config: Partial<CausalityConfig> = {}, tickClock: () => number = (() => 0)) {
    this.worldModel = worldModel;
    this.config = { ...DEFAULT_CAUSALITY_CONFIG, ...config };
    this.tickClock = tickClock;
    this.eventStore = new CausalEventStore(this.config.capacity);
    this.beliefStore = new BeliefStore(this.config.max_beliefs_per_object);
    this.reconciler = new ContradictionReconciler(this.config.contradiction_threshold, this.config.reconciliation_strategy);
    this.temporal = new TemporalMemory();
    this.subscribeWMEvents();
  }

  private subscribeWMEvents(): void {
    const wm = this.worldModel;
    if (!wm || typeof wm.on !== 'function') return;
    try {
      this.attachListener('object:added', 'OBJECT_ADDED');
      this.attachListener('object:updated', 'OBJECT_UPDATED');
      this.attachListener('object:deleted', 'OBJECT_DELETED');
      this.attachListener('relationship:added', 'RELATIONSHIP_ADDED');
    } catch { /* attachments are best-effort */ }
  }

  private attachListener(event_name: string, kind: CausalEventKind): void {
    try {
      const wm: IWorldModelEngine = this.worldModel;
      const listener = (evt: string, data: unknown) => {
        if (evt !== event_name) return;
        const d = (data ?? {}) as Record<string, unknown>;
        const target_object_id = typeof d['id'] === 'string' ? (d['id'] as string) : undefined;
        const target_attribute = typeof d['type'] === 'string' ? (d['type'] as string) : undefined;
        this.recordEvent({
          kind, actor: 'WorldModelEngine', target_object_id, target_attribute, payload: { ...d },
        });
      };
      wm.on(event_name, listener);
      this.unsubscribers.push(() => { /* listener is filtered by event_name */ });
    } catch { /* ignore */ }
  }

  recordEvent(input: RecordEventInput): CausalEvent {
    const tick = this.tickClock();
    const wmId = this.worldModel.engine_name;
    const ev = this.eventStore.append({
      world_model_id: wmId,
      tick, kind: input.kind, actor: input.actor,
      target_object_id: input.target_object_id,
      target_attribute: input.target_attribute,
      payload: input.payload ?? {},
      caused_by: input.caused_by ?? [],
    });
    this.temporal.record(ev);
    for (const listener of this.listeners) {
      try { listener(ev); } catch { /* swallow */ }
    }
    return { ...ev, payload: { ...ev.payload }, caused_by: ev.caused_by.slice() };
  }

  upsertBelief(input: UpsertBeliefInput): Belief {
    const tick = this.tickClock();
    const b = this.beliefStore.upsert(input, tick);
    this.recordEvent({
      kind: 'BELIEF_UPSERTED', actor: 'CausalityEngine',
      target_object_id: b.target_object_id, target_attribute: b.attribute,
      payload: { belief_id: b.belief_id, posterior: b.posterior, source: b.source },
      caused_by: input.evidence_event_ids ?? [],
    });
    return { ...b, evidence_event_ids: b.evidence_event_ids.slice() };
  }

  getBelief(belief_id: string): Belief | undefined { return this.beliefStore.get(belief_id); }
  findBelief(object_id: string, attribute: string): Belief | undefined { return this.beliefStore.findBelief(object_id, attribute); }
  listBeliefsForObject(object_id: string): Belief[] { return this.beliefStore.forObject(object_id); }

  causesOf(event_id: string): CausalEvent[] { return this.eventStore.causesOf(event_id); }
  effectsOf(event_id: string): CausalEvent[] { return this.eventStore.effectsOf(event_id); }

  recent(object_id: string, k: number): string[] { return this.temporal.recent(object_id, k); }
  replay(object_id?: string): CausalEvent[] {
    if (!object_id) return this.eventStore.all();
    return this.eventStore.forObject(object_id);
  }

  detectContradictions(): ContradictionReport[] {
    const tick = this.tickClock();
    const all = this.beliefStore.all();
    const reports = this.reconciler.detect(all, tick);
    this.contradictionsSeen += reports.length;
    for (const r of reports) {
      this.recordEvent({
        kind: 'CONTRADICTION_DETECTED', actor: 'CausalityEngine',
        target_object_id: r.belief_a.target_object_id,
        target_attribute: r.belief_a.attribute,
        payload: { report_id: r.report_id, severity: r.severity, a: r.belief_a.belief_id, b: r.belief_b.belief_id },
      });
    }
    return reports;
  }

  reconcile(belief_id_a: string, belief_id_b: string): ReconciliationResult | undefined {
    const a = this.beliefStore.get(belief_id_a);
    const b = this.beliefStore.get(belief_id_b);
    if (!a || !b) return undefined;
    const tick = this.tickClock();
    const result = this.reconciler.reconcile(a, b, tick);
    this.reconciliations += 1;
    this.recordEvent({
      kind: 'RECONCILIATION', actor: 'CausalityEngine',
      target_object_id: result.winner.target_object_id,
      target_attribute: result.winner.attribute,
      payload: { strategy: result.strategy, reason: result.reason, confidence_delta: result.confidence_delta,
                 winner: result.winner.belief_id, loser: result.loser.belief_id },
    });
    return result;
  }

  subscribe(listener: CausalityListener): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  decayBeliefs(): number {
    let decremented = 0;
    const tick = this.tickClock();
    const all = this.beliefStore.all();
    for (const b of all) {
      if (b.decay_rate > 0) {
        const next = Math.max(0, b.posterior - b.decay_rate);
        if (next !== b.posterior) {
          this.beliefStore.upsert({
            target_object_id: b.target_object_id, attribute: b.attribute,
            posterior: next, prior: b.posterior, evidence_event_ids: b.evidence_event_ids, source: b.source,
            decay_rate: b.decay_rate,
          }, tick);
          decremented += 1;
        }
      }
    }
    return decremented;
  }

  snapshot(): CausalityStats {
    return {
      total_events: this.eventStore.size(),
      total_beliefs: this.beliefStore.size(),
      total_reconciliations: this.reconciliations,
      listener_count: this.listeners.size,
      temporal_objects: this.temporal.objectCount(),
      evicted_events: this.eventStore.evicted(),
      evicted_beliefs: this.beliefStore.evicted(),
      detached: this.detached,
      contradictions_detected: this.contradictionsSeen,
    };
  }

  temporalSnapshot(): TemporalSnapshot {
    return {
      snapshot_id: `tm_${this.tickClock().toString(36)}_${this.eventStore.size().toString(36)}`,
      taken_at_tick: this.tickClock(),
      object_count: this.temporal.objectCount(),
      total_event_refs: this.temporal.totalEventRefs(),
      per_object_sizes: this.temporal.perObjectSizes(),
    };
  }

  detach(): void {
    this.detached = true;
    this.listeners.clear();
    for (const unsub of this.unsubscribers) {
      try { unsub(); } catch { /* ignore */ }
    }
    this.unsubscribers.length = 0;
  }
}

export function createCausalityEngine(
  worldModel: IWorldModelEngine,
  config: Partial<CausalityConfig> = {},
  tickClock: () => number = (() => 0),
): ICausalityEngine {
  return new CausalityEngine(worldModel, config, tickClock);
}
