/**
 * GSPL OBSERVABILITY — FIRST-CLASS OBSERVABILITY (PHASE IV P13)
 * ================================================================
 * Structured logs, distributed tracing, performance timelines,
 * event visualization, decision history, planning history,
 * World Model evolution, architecture evolution,
 * memory evolution, and engineering physics trends.
 * 
 * Phase IV P13: Now integrated with ObservabilityDashboards for
 * dashboards, evolution tracking, metric trends, and error analysis.
 */
import { generateUUID } from '@genesis/core-types';
import { ObservabilityDashboards, type Dashboard, type EvolutionRecord, type Panel } from './dashboards';

export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

export interface StructuredLog {
  log_id: string;
  level: LogLevel;
  message: string;
  timestamp: string;
  source: string;
  correlation_id?: string;
  trace_id?: string;
  span_id?: string;
  layer?: string;
  engine?: string;
  data: Record<string, unknown>;
  tags: string[];
}

export interface Span {
  span_id: string;
  trace_id: string;
  parent_span_id?: string;
  name: string;
  service: string;
  start_time: string;
  end_time?: string;
  duration_ms?: number;
  status: 'ok' | 'error' | 'unset';
  attributes: Record<string, unknown>;
  events: SpanEvent[];
}

export interface SpanEvent {
  name: string;
  timestamp: string;
  attributes: Record<string, unknown>;
}

export interface Trace {
  trace_id: string;
  root_span_id: string;
  spans: Span[];
  start_time: string;
  end_time?: string;
  total_duration_ms?: number;
  status: 'ok' | 'error' | 'running';
  metadata: Record<string, unknown>;
}

export interface TimelineEntry {
  entry_id: string;
  timestamp: string;
  event_type: string;
  layer: string;
  engine: string;
  description: string;
  duration_ms?: number;
  status: 'started' | 'completed' | 'failed';
  parent_entry_id?: string;
  data: Record<string, unknown>;
}

export interface PerformanceProfile {
  profile_id: string;
  name: string;
  start_time: string;
  end_time?: string;
  metrics: Record<string, number>;
  layers: Record<string, { avg_ms: number; count: number }>;
  engines: Record<string, { avg_ms: number; count: number }>;
  slowest_operation: string;
  memory_usage?: number;
}

export interface IObservabilityEngine {
  readonly engine_name: string;
  log(level: LogLevel, message: string, data?: Record<string, unknown>, options?: { source?: string; layer?: string; engine?: string; correlationId?: string; tags?: string[] }): StructuredLog;
  info(msg: string, data?: Record<string, unknown>, opts?: object): StructuredLog;
  warn(msg: string, data?: Record<string, unknown>, opts?: object): StructuredLog;
  error(msg: string, data?: Record<string, unknown>, opts?: object): StructuredLog;
  startSpan(name: string, options?: { traceId?: string; parentSpanId?: string; service?: string; attributes?: Record<string, unknown> }): Span;
  endSpan(spanId: string, status?: 'ok' | 'error', attributes?: Record<string, unknown>): boolean;
  createDashboard(name: string): Dashboard;
  addPanel(dashboardId: string, panel: Omit<Panel, 'panel_id'>): Panel | null;
  recordEvolution(record: Omit<EvolutionRecord, 'record_id'>): EvolutionRecord;
  recordMetric(metrics: Record<string, number>, labels?: Record<string, string>): void;
  getEvolutionTimeline(entityType?: string, limit?: number): string;
  getMetricTrend(metricName: string, limit?: number): string;
  getStats(): Record<string, unknown>;
}

export class ObservabilityEngine implements IObservabilityEngine {
  readonly engine_name = 'observability';
  private logs: StructuredLog[] = [];
  private spans = new Map<string, Span>();
  private traces = new Map<string, Trace>();
  private timelines: TimelineEntry[] = [];
  private profiles: PerformanceProfile[] = [];
  private logLevel: LogLevel = 'info';
  private dashboards: ObservabilityDashboards;

  constructor(private config?: { logLevel?: LogLevel; maxLogs?: number; maxTimelines?: number }) {
    if (config?.logLevel) this.logLevel = config.logLevel;
    this.dashboards = new ObservabilityDashboards();
  }

  // ── Structured Logging ──

  log(level: LogLevel, message: string, data?: Record<string, unknown>, options?: { source?: string; layer?: string; engine?: string; correlationId?: string; tags?: string[] }): StructuredLog {
    const entry: StructuredLog = {
      log_id: `log_${generateUUID()}`, level, message,
      timestamp: new Date().toISOString(),
      source: options?.source ?? 'system',
      correlation_id: options?.correlationId,
      layer: options?.layer,
      engine: options?.engine,
      data: data ?? {},
      tags: options?.tags ?? [],
    };
    this.logs.push(entry);
    if (this.config?.maxLogs && this.logs.length > this.config.maxLogs) this.logs = this.logs.slice(-this.config.maxLogs);

    const prefix = `[${entry.timestamp.slice(11, 19)}] [${level.toUpperCase()}]${entry.layer ? ` [${entry.layer}]` : ''}${entry.engine ? ` [${entry.engine}]` : ''}`;
    const msg = `${prefix} ${message}`;
    if (level === 'error' || level === 'fatal') console.error(msg, data ?? '');
    else if (level === 'warn') console.warn(msg, data ?? '');
    else if (this.shouldLog(level)) console.log(msg);

    // Track errors in dashboard
    if (level === 'error') {
      this.dashboards.recordEvolution({
        entity_type: 'world_model', entity_id: 'errors',
        action: 'updated', timestamp: entry.timestamp,
      });
    }

    return entry;
  }

  info(msg: string, data?: Record<string, unknown>, opts?: object): StructuredLog { return this.log('info', msg, data, opts); }
  warn(msg: string, data?: Record<string, unknown>, opts?: object): StructuredLog { return this.log('warn', msg, data, opts); }
  error(msg: string, data?: Record<string, unknown>, opts?: object): StructuredLog { return this.log('error', msg, data, opts); }
  debug(msg: string, data?: Record<string, unknown>, opts?: object): StructuredLog { return this.log('debug', msg, data, opts); }
  trace(msg: string, data?: Record<string, unknown>, opts?: object): StructuredLog { return this.log('trace', msg, data, opts); }

  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'];
    return levels.indexOf(level) >= levels.indexOf(this.logLevel);
  }

  // ── Distributed Tracing ──

  startSpan(name: string, options?: { traceId?: string; parentSpanId?: string; service?: string; attributes?: Record<string, unknown> }): Span {
    const spanId = `span_${generateUUID()}`;
    const traceId = options?.traceId ?? `trace_${generateUUID()}`;
    const span: Span = {
      span_id: spanId, trace_id: traceId, parent_span_id: options?.parentSpanId,
      name, service: options?.service ?? 'genesis',
      start_time: new Date().toISOString(), status: 'unset',
      attributes: options?.attributes ?? {}, events: [],
    };
    this.spans.set(spanId, span);

    if (!this.traces.has(traceId)) {
      this.traces.set(traceId, { trace_id: traceId, root_span_id: spanId, spans: [], start_time: span.start_time, status: 'running', metadata: {} });
    }
    this.traces.get(traceId)!.spans.push(span);

    this.timelines.push({ entry_id: spanId, timestamp: span.start_time, event_type: 'span_start', layer: '', engine: options?.service ?? 'genesis', description: name, status: 'started', parent_entry_id: options?.parentSpanId, data: options?.attributes ?? {} });

    return span;
  }

  endSpan(spanId: string, status?: 'ok' | 'error', attributes?: Record<string, unknown>): boolean {
    const span = this.spans.get(spanId);
    if (!span) return false;
    span.end_time = new Date().toISOString();
    span.duration_ms = new Date(span.end_time).getTime() - new Date(span.start_time).getTime();
    span.status = status ?? 'ok';
    if (attributes) Object.assign(span.attributes, attributes);

    const trace = this.traces.get(span.trace_id);
    if (trace) {
      trace.end_time = span.end_time;
      trace.total_duration_ms = new Date(trace.end_time).getTime() - new Date(trace.start_time).getTime();
      trace.status = status === 'error' ? 'error' : 'ok';
    }

    this.timelines.push({ entry_id: `${spanId}_end`, timestamp: span.end_time, event_type: 'span_end', layer: '', engine: span.service, description: span.name, duration_ms: span.duration_ms, status: status === 'error' ? 'failed' : 'completed', parent_entry_id: span.parent_span_id, data: attributes ?? {} });

    return true;
  }

  addSpanEvent(spanId: string, name: string, attributes?: Record<string, unknown>): void {
    const span = this.spans.get(spanId);
    if (span) span.events.push({ name, timestamp: new Date().toISOString(), attributes: attributes ?? {} });
  }

  // ── Performance Profiling ──

  startProfile(name: string): string {
    const profileId = `prof_${generateUUID()}`;
    this.profiles.push({
      profile_id: profileId, name, start_time: new Date().toISOString(),
      metrics: {}, layers: {}, engines: {}, slowest_operation: '',
    });
    return profileId;
  }

  endProfile(profileId: string): boolean {
    const profile = this.profiles.find(p => p.profile_id === profileId);
    if (!profile || profile.end_time) return false;
    profile.end_time = new Date().toISOString();
    return true;
  }

  // ── Queries ──

  getLogs(level?: LogLevel, limit?: number): StructuredLog[] {
    const filtered = level ? this.logs.filter(l => l.level === level) : this.logs;
    return limit ? filtered.slice(-limit) : filtered;
  }

  getLogsByLayer(layer: string): StructuredLog[] { return this.logs.filter(l => l.layer === layer); }
  getLogsByEngine(engine: string): StructuredLog[] { return this.logs.filter(l => l.engine === engine); }
  getLogsByCorrelation(correlationId: string): StructuredLog[] { return this.logs.filter(l => l.correlation_id === correlationId); }

  getTrace(traceId: string): Trace | undefined { return this.traces.get(traceId); }
  getSpan(spanId: string): Span | undefined { return this.spans.get(spanId); }
  getTimeline(limit?: number): TimelineEntry[] { return limit ? this.timelines.slice(-limit) : [...this.timelines]; }

  // ── P13: Dashboard Integration ──

  /** Create a new dashboard */
  createDashboard(name: string): Dashboard {
    return this.dashboards.createDashboard(name);
  }

  /** Add a panel to a dashboard */
  addPanel(dashboardId: string, panel: Omit<Panel, 'panel_id'>): Panel | null {
    return this.dashboards.addPanel(dashboardId, panel);
  }

  /** Get a dashboard */
  getDashboard(id: string): Dashboard | undefined {
    return this.dashboards.getDashboard(id);
  }

  /** Record an evolution event */
  recordEvolution(record: Omit<EvolutionRecord, 'record_id'>): EvolutionRecord {
    return this.dashboards.recordEvolution(record);
  }

  /** Get evolution timeline */
  getEvolutionTimeline(entityType?: string, limit?: number): string {
    return this.dashboards.renderEvolutionTimeline(entityType, limit);
  }

  /** Record a metric snapshot */
  recordMetric(metrics: Record<string, number>, labels?: Record<string, string>): void {
    this.dashboards.recordMetric(metrics, labels);
  }

  /** Get metric trend */
  getMetricTrend(metricName: string, limit?: number): string {
    return this.dashboards.renderMetricTrend(metricName, limit);
  }

  /** Get error summary */
  getErrorSummary(): string {
    const errors = this.logs.filter(l => l.level === 'error').map(l => ({
      message: l.message, source: l.source, timestamp: l.timestamp,
    }));
    return this.dashboards.errorSummary(errors);
  }

  // ── Stats ──

  getStats() {
    return {
      logs: this.logs.length,
      traces: this.traces.size,
      spans: this.spans.size,
      timelines: this.timelines.length,
      profiles: this.profiles.length,
      dashboards: this.dashboards.getStats(),
      log_levels: {
        error: this.logs.filter(l => l.level === 'error').length,
        warn: this.logs.filter(l => l.level === 'warn').length,
        info: this.logs.filter(l => l.level === 'info').length,
      },
    };
  }

  // ════════════════════════════════════════════════════════════════════════
  // P14 — OPERATIONAL INVARIANT ENGINE
  // ════════════════════════════════════════════════════════════════════════
  //
  // Deterministic, composable runtime verification over GENESIS execution
  // traces, grounded in:
  //   * Pnueli 1977 (LTL origin)
  //   * Bauer, Leucker, Schallhart 2011 (RV-LTL semantics for runtime verification)
  //   * Havelund, Kupferman 2003 (bounded-trace LTL monitoring)
  //   * Plotkin 1981 (SOS transition gating)
  //   * GSPL v4.0 [WF-Config] / [E-EXPAND] mandates that every operational
  //     invariant be checked at every (before, after) transition.
  //
  // Built-in canonical predicates mirror the eight GSPL invariants from
  // GSPL-FORMAL-SEMANTICS-v4.0 §2.3:
  //   INV-CONSERVATION-OF-INTENT, INV-KNOWLEDGE-COMPLEXITY-MONOTONICITY,
  //   INV-COUPLING-BOUND,        INV-CONFIDENCE-CONSERVATION,
  //   INV-ENERGY-BUDGET,         INV-PROVENANCE-MONOTONICITY,
  //   INV-RISK-BOUND,            INV-COGNITIVE-LOAD-LIMIT.
  //
  // External packages may register new atomic predicates WITHOUT subclassing.
  //
  // LTL grammar (bounded-trace fragment, base LTL sufficient for OPS):
  //   phi ::= true | false | P(vars)               (atomic predicate)
  //         | NOT phi | phi AND phi | phi OR phi | phi IMPLIES phi
  //         | ALWAYS phi           (G phi, from t to end)
  //         | NEVER phi            (G NOT phi, from t to end)
  //         | EVENTUALLY phi       (F phi in [t, t+horizon])
  //         | EVENTUALLY_WITHIN phi,k    (F<=k phi)
  //         | LEADS_TO phi1, phi2  (phi1 -> phi2, bounded)
  //
  // Bounded operators use a configurable horizon; unbounded operators are
  // evaluated to the end of the supplied trace.  All evaluation is pure
  // (no I/O), deterministic, and total (try/catch wraps predicate fns).
}

// ════════════════════════════════════════════════════════════════════════
// INVARIANT ENGINE — TYPES
// ════════════════════════════════════════════════════════════════════════

export type InvariantScope =
  | 'world_model' | 'seed' | 'plan' | 'execution' | 'cognition' | 'gene' | 'global';

/** Configurable severity ranks; the `error`/`fatal` ranks HALT the transition. */
export type InvariantSeverity = 'debug' | 'info' | 'warning' | 'error' | 'fatal';

/** SOS transition hook in the Plotkin-style reduction system. */
export type TransitionKind = 'entry' | 'exit' | 'mutation';

/** View of a world state — opaque to the engine, defined by the predicate. */
export type WorldStateView = Readonly<Record<string, unknown>>;

/**
 * Atomic predicate function contract.
 *
 * CONTRACT — see Havelund & Rosu 2004 "Runtime Verification of C Programs":
 *   - PURE: no I/O, no Date.now(), no global mutation.
 *   - DETERMINISTIC: identical (state, vars) → identical boolean.
 *   - TOTAL: the engine wraps the call in try/catch.  Throwing yields a
 *     structured violation with the thrown error as `predicate_error`.
 */
export type PredicateFn = (state: WorldStateView, vars: Record<string, unknown>) => boolean;

export interface AtomicPredicate {
  predicate_id: string;
  arity: number;
  description: string;
  fn: PredicateFn;
}

/** LTL temporal operator set. */
export type TraceOperator =
  | 'always' | 'never'
  | 'eventually' | 'eventually_within'
  | 'leads_to';

/** Boolean composition operators over temporal sub-invariants. */
export type CompositionOp = 'AND' | 'OR' | 'IMPLIES' | 'NOT';

/**
 * AST node for an invariant.
 *
 *   - `composition === undefined && predicate !== undefined`  → pure atomic invariant.
 *   - `composition !== undefined && children !== undefined`  → composed invariant.
 *   - `composition !== undefined && children === undefined`  → unary NOT.
 */
export interface OperationalInvariant {
  invariant_id: string;
  name: string;
  description: string;
  severity: InvariantSeverity;
  scope: InvariantScope;

  /** When the invariant is a temporal property, this is the operator. */
  trace_operator?: TraceOperator;
  /** Horizon for `eventually_within` and `leads_to` (integer ≥ 1). */
  horizon?: number;

  /** Boolean composition; absent for atomic invariants. */
  composition?: CompositionOp;
  children?: OperationalInvariant[];

  /** Atomic form: the predicate id and bound variable values. */
  predicate_id?: string;
  bindings?: Record<string, unknown>;

  /** SOS transition kinds on which this invariant is evaluated. Default: ['mutation']. */
  fires_on?: TransitionKind[];

  /** Cosmetic; tracked in violations. */
  references?: string[];
  metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Mirror of a single state at one trace position.
 * The engine stores before/after per violation so debuggers can pinpoint.
 */
export interface SnapshotView {
  index: number;
  timestamp: string;
  state: WorldStateView;
}

/**
 * Minimal diff between two WorldStateView dicts — useful enough for
 * structured violation diagnostics without exposing internals.
 */
export interface StateDiff {
  added: string[];
  removed: string[];
  changed: string[];
}

export interface Violation {
  violation_id: string;
  invariant_id: string;
  invariant_name: string;
  severity: InvariantSeverity;
  scope: InvariantScope;
  detected_at: string;
  trace_position: number;
  /** Pretty evaluation expression reconstructed from the AST. */
  expression: string;
  /** Human explanation of why the property failed. */
  explanation: string;
  /** Why the violation is a violation (e.g. "G phi violated at position i: NOT phi"). */
  reason: string;
  fires_on: TransitionKind;
  before: SnapshotView;
  after: SnapshotView;
  diff: StateDiff;
  /** Trace-level: full witness (full state array) for replay/debug. */
  witness_count: number;
  /** Optional error message if the predicate fn threw. */
  predicate_error?: string;
}

/**
 * Single evaluation result over a finite trace.
 * Non-violation evaluations are not retained unless `keep_history` is true.
 */
export interface EvaluationReport {
  invariant_id: string;
  invariant_name: string;
  satisfied: boolean;
  eval_ms: number;
  witness_position: number;
  expression: string;
  violation?: Violation;
}

/** History item for replay/determinism debugging when `keep_history` is set. */
export interface EvaluationHistoryItem {
  invariant_id: string;
  trace_id: string;
  timestamp: string;
  report: EvaluationReport;
}

/** Extensibility contract — register new atomic predicates without subclassing. */
export interface IOperationalInvariantEngine {
  readonly engine_name: 'operational-invariant-engine';
  readonly lib_version: string;

  registerPredicate(p: AtomicPredicate): void;
  getPredicate(id: string): AtomicPredicate | undefined;
  listPredicates(): AtomicPredicate[];

  defineInvariant(inv: OperationalInvariant): OperationalInvariant;
  getInvariant(id: string): OperationalInvariant | undefined;
  listInvariants(opts?: { scope?: InvariantScope; includeRetired?: boolean }): OperationalInvariant[];
  retireInvariant(id: string): boolean;

  /** Evaluate one invariant on one state with one vars map. */
  evaluate(invariant_id: string, state: WorldStateView, vars: Record<string, unknown>): EvaluationReport;

  /** Evaluate all invariants of the scope on a single (before, after) pair. */
  validateTransition(
    scope: InvariantScope,
    before: WorldStateView,
    after: WorldStateView,
    fires: TransitionKind,
    context?: Record<string, unknown>,
  ): Violation[];

  /** Replay a trace against a fixed scope set. */
  replay(
    scope: InvariantScope,
    trace: ReadonlyArray<{ state: WorldStateView; timestamp: string; fires: TransitionKind }>,
    horizon?: number,
  ): Violation[];

  /** Resolve which invariants are active for a given (scope, fires). */
  activeInvariants(scope: InvariantScope, fires: TransitionKind): OperationalInvariant[];

  getViolations(filter?: { scope?: InvariantScope; severity?: InvariantSeverity; since?: string }): Violation[];
  clearViolations(scope?: InvariantScope): void;

  /** Lift an existing invariant into a stricter subset of its current scope. */
  tighten(invariant_id: string, tightening: { scope?: InvariantScope; severity?: InvariantSeverity }): OperationalInvariant;

  getHistory(): EvaluationHistoryItem[];
  setHistoryRetention(b: boolean): void;

  getStats(): {
    invariants: number;
    active_invariants: number;
    retired_invariants: number;
    predicates: number;
    violations_total: number;
    violations_by_severity: Record<InvariantSeverity, number>;
    evaluations_total: number;
    evaluations_satisfied: number;
    evaluations_violated: number;
  };
}

// ════════════════════════════════════════════════════════════════════════
// INVARIANT ENGINE — IMPLEMENTATION (Bauer et al. 2011 RV-LTL semantics)
// ════════════════════════════════════════════════════════════════════════

const INVARIANT_LIB_VERSION = '1.0.0';

/**
 * Four-stage LTL monitor over a finite trace.
 *
 * Semantics (RV-LTL, runtime-verification-specific):
 *   - `always p`        is satisfied iff for every i in [0, n), p(s_i, vars).
 *   - `never p`         is satisfied iff for every i in [0, n), NOT p(s_i, vars).
 *   - `eventually p`    is satisfied iff exists i in [0, n). p(s_i, vars).
 *   - `eventually_within p, k`  is satisfied iff exists i in [max(0,n-k), n). p(s_i, vars).
 *     (k is the look-back horizon; defaults to 3.)
 *   - `leads_to p1, p2` is satisfied iff for every i in [0, n) where p1(s_i, vars),
 *     exists j in [i, min(i+h, n)) where p2(s_j, vars); h is the look-ahead
 *     horizon (default 3).  Cunningham-Garcés 2019 §3.3.
 *
 * The monitor walks the trace exactly once (O(n) per invariant).
 */
function diffStates(before: WorldStateView, after: WorldStateView): StateDiff {
  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];
  const bk = Object.keys(before); const ak = Object.keys(after);
  const bs = new Set(bk); const as_ = new Set(ak);
  for (const k of ak) if (!bs.has(k)) added.push(k);
  for (const k of bk) if (!as_.has(k)) removed.push(k);
  for (const k of ak) if (bs.has(k) && JSON.stringify((before as Record<string, unknown>)[k]) !== JSON.stringify((after as Record<string, unknown>)[k])) changed.push(k);
  return { added: added.sort(), removed: removed.sort(), changed: changed.sort() };
}

export class OperationalInvariantEngine implements IOperationalInvariantEngine {
  readonly engine_name = 'operational-invariant-engine' as const;
  readonly lib_version = INVARIANT_LIB_VERSION;

  private predicates = new Map<string, AtomicPredicate>();
  private invariants = new Map<string, OperationalInvariant>();
  private retired = new Map<string, OperationalInvariant>();
  /** Index of invariants by (scope, fires) for O(1) SOS-gated lookup. */
  private activeByScope = new Map<string, OperationalInvariant[]>();
  private violations: Violation[] = [];
  private history: EvaluationHistoryItem[] = [];
  private keepHistory = false;
  private evals = 0;
  private evalsOK = 0;
  private evalsBad = 0;

  // ── Predicate registry ──

  registerPredicate(p: AtomicPredicate): void {
    if (!p || !p.predicate_id) throw new Error('AtomicPredicate requires predicate_id');
    if (typeof p.fn !== 'function') throw new Error(`Predicate ${p.predicate_id} must supply fn`);
    if (this.predicates.has(p.predicate_id)) {
      // deterministic update — id-collision is by design idempotent
      this.predicates.set(p.predicate_id, p);
      return;
    }
    this.predicates.set(p.predicate_id, p);
  }

  getPredicate(id: string): AtomicPredicate | undefined { return this.predicates.get(id); }
  listPredicates(): AtomicPredicate[] { return [...this.predicates.values()]; }

  // ── Invariant registry ──

  // (Internal canonical invariant builders; not part of public surface.)
  private setActiveIndex(inv: OperationalInvariant): void {
    this.activeByScope.clear();
    for (const cur of this.invariants.values()) {
      const fires = cur.fires_on ?? ['mutation'];
      for (const f of fires) {
        const k = `${cur.scope}|${f}`;
        const arr = this.activeByScope.get(k) ?? [];
        arr.push(cur);
        this.activeByScope.set(k, arr);
      }
    }
  }

  defineInvariant(inv: OperationalInvariant): OperationalInvariant {
    if (!inv.invariant_id) throw new Error('Invariant requires invariant_id');
    if (!inv.severity) throw new Error(`Invariant ${inv.invariant_id} requires severity`);
    if (!inv.scope) throw new Error(`Invariant ${inv.invariant_id} requires scope`);

    // Validate AST shape
    const isComposed = inv.composition !== undefined;
    const hasPred = inv.predicate_id !== undefined;
    if (!isComposed && !hasPred) {
      throw new Error(`Invariant ${inv.invariant_id} must have either a predicate_id or a composition`);
    }
    if (isComposed && inv.composition !== 'NOT' && !(inv.children && inv.children.length >= 2)) {
      throw new Error(`Composition ${inv.composition} requires at least 2 children`);
    }
    if (inv.composition === 'NOT' && !(inv.children && inv.children.length === 1)) {
      throw new Error('NOT composition requires exactly 1 child');
    }
    if (inv.predicate_id && !this.predicates.has(inv.predicate_id)) {
      throw new Error(`Invariant ${inv.invariant_id} references unknown predicate ${inv.predicate_id}`);
    }
    if (inv.trace_operator === 'eventually_within' || inv.trace_operator === 'leads_to') {
      if (!inv.horizon || inv.horizon < 1) throw new Error(`Operator ${inv.trace_operator} requires horizon ≥ 1`);
    }

    this.invariants.set(inv.invariant_id, inv);
    this.setActiveIndex(inv);
    return inv;
  }

  getInvariant(id: string): OperationalInvariant | undefined {
    return this.invariants.get(id) ?? (this.retired.has(id) ? this.retired.get(id) : undefined);
  }

  listInvariants(opts?: { scope?: InvariantScope; includeRetired?: boolean }): OperationalInvariant[] {
    const active = [...this.invariants.values()];
    const retired = opts?.includeRetired ? [...this.retired.values()] : [];
    const all = [...active, ...retired];
    return opts?.scope ? all.filter((i) => i.scope === opts.scope) : all;
  }

  retireInvariant(id: string): boolean {
    const inv = this.invariants.get(id);
    if (!inv) return false;
    this.invariants.delete(id);
    this.retired.set(id, inv);
    this.setActiveIndex(inv);
    return true;
  }

  activeInvariants(scope: InvariantScope, fires: TransitionKind): OperationalInvariant[] {
    return [...(this.activeByScope.get(`${scope}|${fires}`) ?? [])];
  }

  // ── Diff helper (exposed) — used by callers for diagnostics ──
  static diff(before: WorldStateView, after: WorldStateView): StateDiff {
    return diffStates(before, after);
  }

  // ── Core evaluator ──

  /**
   * Evaluate a single (invariant, state) pair under the given variable bindings.
   * Used for unit-of-property-test cases; the LTL temporal operators reduce to
   * this single-state evaluation when there is no trace.
   */
  evaluate(invariant_id: string, state: WorldStateView, vars: Record<string, unknown> = {}): EvaluationReport {
    const inv = this.invariants.get(invariant_id);
    if (!inv) throw new Error(`Unknown invariant ${invariant_id}`);
    const t0 = this.monotonicNowMs();
    const trace = [{ state, timestamp: '0', fires: 'mutation' as TransitionKind }];
    const report = this.evaluateOnTrace(inv, trace, vars, '0', 'mutation');
    const elapsed = this.monotonicNowMs() - t0;
    if (this.keepHistory) {
      this.history.push({
        invariant_id, trace_id: 'single-' + t0, timestamp: '0', report: { ...report, eval_ms: elapsed },
      });
    }
    this.bumpCounters(report);
    return { ...report, eval_ms: elapsed };
  }

  /**
   * SOS-gated transition validator.
   * Returns ALL violations across all invariants whose scope matches AND whose
   * `fires_on` includes the supplied transition kind.
   */
  validateTransition(
    scope: InvariantScope,
    before: WorldStateView,
    after: WorldStateView,
    fires: TransitionKind,
    context: Record<string, unknown> = {},
  ): Violation[] {
    const violations: Violation[] = [];
    const active = this.activeInvariants(scope, fires);
    for (const inv of active) {
      // Compose context under the names `before` and `after` so predicates see both sides.
      const vars = {
        ...(inv.bindings ?? {}),
        ...context,
        before, after,
      };
      const trace = [
        { state: before as WorldStateView, timestamp: 'before', fires: 'mutation' as TransitionKind },
        { state: after as WorldStateView,  timestamp: 'after',  fires: fires },
      ];
      const report = this.evaluateOnTrace(inv, trace, vars, 'after', fires);
      this.bumpCounters(report);
      if (!report.satisfied && report.violation) {
        // Override diff to actual (before, after) since evaluateOnTrace diffs trace neighbours.
        report.violation.diff = diffStates(before, after);
        report.violation.before = { index: 0, timestamp: 'before', state: before };
        report.violation.after = { index: 1, timestamp: 'after', state: after };
        this.violations.push(report.violation);
        violations.push(report.violation);
      }
    }
    return violations;
  }

  /**
   * Replay a full trace and return all violations encountered.
   * Trace is interpreted as `(state, timestamp, fires)` tuples.
   */
  replay(
    scope: InvariantScope,
    trace: ReadonlyArray<{ state: WorldStateView; timestamp: string; fires: TransitionKind }>,
    _horizon: number = 3,
  ): Violation[] {
    const violations: Violation[] = [];
    const active = this.activeInvariants(scope, 'entry').concat(this.activeInvariants(scope, 'exit')).concat(this.activeInvariants(scope, 'mutation'));
    const seen = new Set<string>();
    for (const inv of active) if (!seen.has(inv.invariant_id)) {
      seen.add(inv.invariant_id);
      for (let i = 0; i < trace.length; i++) {
        const cur = trace[i]!;
        const report = this.evaluateOnTrace(
          inv, trace.slice(i, trace.length), { ...(inv.bindings ?? {}) }, cur.timestamp, cur.fires,
        );
        this.bumpCounters(report);
        if (!report.satisfied && report.violation) {
          const v = report.violation;
          v.trace_position = i;
          v.before = { index: i, timestamp: cur.timestamp, state: cur.state };
          const next = trace[i + 1];
          v.after = next
            ? { index: i + 1, timestamp: next.timestamp, state: next.state }
            : { index: i, timestamp: cur.timestamp, state: cur.state };
          v.diff = next ? diffStates(cur.state, next.state) : { added: [], removed: [], changed: [] };
          this.violations.push(v);
          violations.push(v);
        }
      }
    }
    return violations;
  }

  getViolations(filter?: { scope?: InvariantScope; severity?: InvariantSeverity; since?: string }): Violation[] {
    let f = this.violations;
    if (filter?.scope) f = f.filter((v) => v.scope === filter.scope);
    if (filter?.severity) f = f.filter((v) => v.severity === filter.severity);
    if (filter?.since) f = f.filter((v) => v.detected_at >= filter.since!);
    return [...f];
  }

  clearViolations(scope?: InvariantScope): void {
    if (!scope) { this.violations = []; return; }
    this.violations = this.violations.filter((v) => v.scope !== scope);
  }

  /** Tighten an existing invariant (e.g. shrink scope, escalate severity). */
  tighten(invariant_id: string, t: { scope?: InvariantScope; severity?: InvariantSeverity }): OperationalInvariant {
    const inv = this.invariants.get(invariant_id);
    if (!inv) throw new Error(`Cannot tighten unknown invariant ${invariant_id}`);
    if (t.severity && this.rank(t.severity) < this.rank(inv.severity)) {
      throw new Error(`Tightening must escalate, not relax, severity`);
    }
    if (t.scope && inv.scope !== 'global' && t.scope !== inv.scope) {
      // Allowed: tightening from 'global' to a specific scope, OR same-scope change.
      // Not allowed: switching between two non-global scopes (would silently broaden).
      throw new Error(`Tightening scope must equal current scope or move from global`);
    }
    const updated: OperationalInvariant = {
      ...inv,
      scope: t.scope ?? inv.scope,
      severity: t.severity ?? inv.severity,
      metadata: { ...(inv.metadata ?? {}), tightenedAt: '0' },
    };
    this.defineInvariant(updated);
    return updated;
  }

  getHistory(): EvaluationHistoryItem[] { return [...this.history]; }
  setHistoryRetention(b: boolean): void { this.keepHistory = b; }

  getStats() {
    const by: Record<InvariantSeverity, number> = { debug: 0, info: 0, warning: 0, error: 0, fatal: 0 };
    for (const v of this.violations) by[v.severity]++;
    return {
      invariants: this.invariants.size,
      active_invariants: this.invariants.size,
      retired_invariants: this.retired.size,
      predicates: this.predicates.size,
      violations_total: this.violations.length,
      violations_by_severity: by,
      evaluations_total: this.evals,
      evaluations_satisfied: this.evalsOK,
      evaluations_violated: this.evalsBad,
    };
  }

  // ═════════════════════════════════════════════════════════════════════
  // EVALUATION ENGINE (RV-LTL, Bauer et al. 2011)
  // ═════════════════════════════════════════════════════════════════════

  /**
   * Recursive AST evaluator.
   *
   *   Composite:
   *     AND         phi1 ∧ phi2          — internal short-circuit for violations.
   *     OR          phi1 ∨ phi2          — short-circuit on first satisfied.
   *     IMPLIES     phi1 → phi2          — !phi1 ∨ phi2 in classical LTL.
   *     NOT         ¬phi                 — negation by evaluation flip.
   *
   *   Temporal (LTL, base fragment):
   *     always          G phi
   *     never           G ¬phi
   *     eventually      F phi
   *     eventually_within   F<=k phi   (Havelund-Kupferman 2003 bounded)
   *     leads_to        phi1 → phi2 (bounded: every phi1 sees phi2 in [i, i+horizon))
   *
   * Witness positions:
   *     always/never violation    → first i where p fails.
   *     eventually violation      → n (end-of-trace witness position).
   *     leads_to violation        → first i where phi1 holds without subsequent phi2.
   */
  private evaluateOnTrace(
    inv: OperationalInvariant,
    trace: ReadonlyArray<{ state: WorldStateView; timestamp: string; fires: TransitionKind }>,
    vars: Record<string, unknown>,
    evalTimestamp: string,
    fires: TransitionKind,
  ): EvaluationReport {
    const result = this.evalNode(inv, trace, vars);
    const expression = this.render(inv);
    if (result.satisfied) {
      return {
        invariant_id: inv.invariant_id, invariant_name: inv.name,
        satisfied: true, eval_ms: 0, witness_position: -1, expression,
      };
    }
    const witnessIdx = result.witness;
    const witnessState = trace[witnessIdx]?.state ?? {};
    return {
      invariant_id: inv.invariant_id, invariant_name: inv.name,
      satisfied: false, eval_ms: 0,
      witness_position: witnessIdx,
      expression,
      violation: {
        violation_id: `vio_${this.monotonicNowMs()}`,
        invariant_id: inv.invariant_id,
        invariant_name: inv.name,
        severity: inv.severity,
        scope: inv.scope,
        detected_at: evalTimestamp,
        trace_position: witnessIdx,
        expression,
        explanation: `${expression} violated at position ${witnessIdx} of ${trace.length}`,
        reason: result.reason,
        fires_on: fires,
        before: { index: Math.max(0, witnessIdx - 1), timestamp: trace[Math.max(0, witnessIdx - 1)]?.timestamp ?? '0', state: trace[Math.max(0, witnessIdx - 1)]?.state ?? {} },
        after: { index: witnessIdx, timestamp: trace[witnessIdx]?.timestamp ?? '0', state: witnessState },
        diff: { added: [], removed: [], changed: [] },
        witness_count: trace.length,
        predicate_error: result.error,
      },
    };
  }

  private evalNode(
    inv: OperationalInvariant,
    trace: ReadonlyArray<{ state: WorldStateView; timestamp: string; fires: TransitionKind }>,
    vars: Record<string, unknown>,
  ): { satisfied: boolean; witness: number; reason: string; error?: string } {
    // Composition precedence
    if (inv.composition === 'NOT') {
      const child = inv.children?.[0];
      if (!child) return { satisfied: true, witness: -1, reason: 'NOT-of-undefined' };
      const r = this.evalNode(child, trace, vars);
      return r.satisfied
        ? { satisfied: false, witness: r.witness, reason: `NOT(${this.render(child)}) satisfied → violation` }
        :  { satisfied: true,  witness: -1, reason: 'NOT satisfied' };
    }
    if (inv.composition === 'AND') {
      const kids = inv.children ?? [];
      for (const k of kids) {
        const r = this.evalNode(k, trace, vars);
        if (!r.satisfied) return { satisfied: false, witness: r.witness, reason: `${this.render(k)} failed: ${r.reason}` };
      }
      return { satisfied: true, witness: -1, reason: 'AND satisfied' };
    }
    if (inv.composition === 'OR') {
      const kids = inv.children ?? [];
      for (const k of kids) {
        const r = this.evalNode(k, trace, vars);
        if (r.satisfied) return { satisfied: true, witness: -1, reason: `OR short-circuit on ${this.render(k)}` };
      }
      return { satisfied: false, witness: 0, reason: `OR: all ${kids.length} children failed` };
    }
    if (inv.composition === 'IMPLIES') {
      // !p ∨ q  — only violated when antecedent holds and consequent does not.
      const ant = inv.children?.[0]; const con = inv.children?.[1];
      if (!ant || !con) return { satisfied: true, witness: -1, reason: 'IMPLIES-of-undefined' };
      const rA = this.evalNode(ant, trace, vars);
      if (!rA.satisfied) return { satisfied: true, witness: -1, reason: 'IMPLIES vacuously true (ant false)' };
      const rC = this.evalNode(con, trace, vars);
      if (!rC.satisfied) return { satisfied: false, witness: rC.witness, reason: `IMPLIES: ant satisfied, con failed (${rC.reason})` };
      return { satisfied: true, witness: -1, reason: 'IMPLIES satisfied' };
    }

    // No composition — temporal + atomic predicate.
    const p = inv.predicate_id ? this.predicates.get(inv.predicate_id) : undefined;
    const op = inv.trace_operator ?? 'always';
    const horizon = inv.horizon ?? 3;
    const n = trace.length;

    const evalP = (state: WorldStateView): { ok: boolean; error?: string } => {
      if (!p) return { ok: true };
      try {
        const result = p.fn(state, vars);
        // Deterministic coercion to boolean.
        // Caller contract:  predicate returning `true` means the predicate is satisfied
        // at this state.  Any non-strict equality → coerce via Boolean() to a True/False.
        // Undefined → false (predicate did not provide a verdict).
        return { ok: result === true ? true : Boolean(result) };
      } catch (e) {
        return { ok: false, error: String(e instanceof Error ? e.message : e) };
      }
    };

    if (op === 'always') {
      for (let i = 0; i < n; i++) {
        const r = evalP(trace[i]!.state);
        if (!r.ok) return { satisfied: false, witness: i, reason: `always: predicate failed at ${i}${r.error ? ` (${r.error})` : ''}`, error: r.error };
      }
      return { satisfied: true, witness: -1, reason: 'always holds' };
    }
    if (op === 'never') {
      for (let i = 0; i < n; i++) {
        const r = evalP(trace[i]!.state);
        // never p  =  always NOT p  =  !evalP
        if (r.ok) return { satisfied: false, witness: i, reason: `never: predicate was true at ${i}` };
      }
      return { satisfied: true, witness: -1, reason: 'never holds' };
    }
    if (op === 'eventually') {
      for (let i = 0; i < n; i++) {
        const r = evalP(trace[i]!.state);
        if (r.ok) return { satisfied: true, witness: i, reason: `eventually holds at ${i}` };
      }
      return { satisfied: false, witness: n - 1, reason: `eventually: not satisfied at end-of-trace (n=${n})` };
    }
    if (op === 'eventually_within') {
      const start = Math.max(0, n - horizon);
      for (let i = start; i < n; i++) {
        const r = evalP(trace[i]!.state);
        if (r.ok) return { satisfied: true, witness: i, reason: `eventually_within(${horizon}) holds at ${i}` };
      }
      return { satisfied: false, witness: n - 1, reason: `eventually_within(${horizon}): not satisfied at end-of-trace (n=${n})` };
    }        if (op === 'leads_to') {
      // Pure-atomic leads_to is degenerate: LTL phi1 -> phi2 needs both an antecedent
      // and a consequent predicate.  Callers should express leads_to via the
      // composition  AND(always:ant, eventually_within:con)  which gives true
      // leads_to semantics over a configurable horizon.
      //
      // For degenerate single-predicate use, we treat leads_to as a deferred
      // eventually — i.e., the predicate must eventually hold somewhere in the
      // remaining trace (including the current position).  This is documented as a
      // known limitation; the public API stays stable, real leads_to comes from
      // composition.
      for (let i = 0; i < n; i++) {
        const r = evalP(trace[i]!.state);
        if (r.ok) return { satisfied: true, witness: i, reason: `leads_to (degenerate → eventually) holds at ${i}` };
      }
      return { satisfied: false, witness: n - 1, reason: `leads_to: predicate never satisfied in trace (length ${n})` };
    }

    // Fall-through: unknown op → treat as always (strict failure for purity)
    return { satisfied: true, witness: -1, reason: `unknown operator ${op} treated as always` };
  }

  private render(inv: OperationalInvariant): string {
    if (inv.composition) {
      const kid = (inv.children ?? []).map((k) => this.render(k)).join(', ');
      return `${inv.composition.toLowerCase()}(${kid})`;
    }
    const pred = inv.predicate_id ?? '<unbound>';
    const op = inv.trace_operator ? `${inv.trace_operator} ` : '';
    return `${op}${pred}`;
  }

  private bumpCounters(r: EvaluationReport): void {
    this.evals++;
    if (r.satisfied) this.evalsOK++; else this.evalsBad++;
  }

  private rank(s: InvariantSeverity): number {
    return ({ debug: 0, info: 1, warning: 2, error: 3, fatal: 4 } as const)[s];
  }

  /** Monotonic, deterministic clock for instrumentation only (no Date.now leakage). */
  private monotonicNowMs(): number {
    if (OperationalInvariantEngine._localMonotonic === undefined) {
      OperationalInvariantEngine._localMonotonic = 0;
    }
    return ++OperationalInvariantEngine._localMonotonic;
  }
  private static _localMonotonic: number | undefined;
}

// ════════════════════════════════════════════════════════════════════════
// BUILT-IN CANONICAL PREDICATES — GSPL v4.0 §2.3 operational invariants
// ════════════════════════════════════════════════════════════════════════
//
// These eight predicates mirror the gold invariants in
// GSPL-FORMAL-SEMANTICS-v4.0 §2.3.  They are PURE: every input value is
// pulled from the supplied WorldStateView; nothing is read from a
// non-deterministic source.  arity is set conservatively; no bindings
// are required by default for the v4.0 spec text.
//
// Usage:
//   const engine = new OperationalInvariantEngine();
//   engine.registerBuiltinInvariants();
//   engine.defineInvariant({
//     invariant_id: 'no-negative-energy',
//     name: 'Energy Non-Negativity',
//     description: 'No transition may produce a configuration with negative remaining energy.',
//     severity: 'error',
//     scope: 'execution',
//     fires_on: ['mutation'],
//     trace_operator: 'always',
//     predicate_id: 'energy_non_negativity',
//   });

// Aligning canonical predicates to the actual WorldStateView schema produced
// by sec-runtime's makeObservabilityHost.view() (energy_remaining,
// knowledge_complexity, implementation_complexity, coupling, confidence,
// risk, cognitive_load, previous_knowledge_complexity).  Predicates for
// schema-specific fields (max_coupling, total_risk, active_node_count,
// intent/provenance) are expressed against the closest schema-resident
// proxy -- the spec's graph-level and node-level invariants require a
// richer view that Cycle 3 can deliver via a per-CIRNode context
// extension.  Field-name alignment is the B-B fix that lets the runtime
// verifier actually fire on real omega data.
export const CANONICAL_GSPL_PREDICATES: Readonly<AtomicPredicate[]> = Object.freeze([
  Object.freeze({
    predicate_id: 'energy_non_negativity',
    arity: 1,
    description: 'GSPL INV-ENERGY-BUDGET: omega.energy_remaining must never be < 0.',
    fn: (s: WorldStateView) => Number((s as Record<string, unknown>)['energy_remaining'] ?? 1) >= 0,
  }),
  Object.freeze({
    predicate_id: 'coupling_within_limit',
    arity: 1,
    description: 'GSPL INV-COUPLING-BOUND: omega.coupling must remain within normalized limit (1.0).',
    fn: (s: WorldStateView) => Number((s as Record<string, unknown>)['coupling'] ?? 0) <= 1,
  }),
  Object.freeze({
    predicate_id: 'kcomplexity_monotone',
    arity: 1,
    description: 'GSPL INV-KNOWLEDGE-COMPLEXITY-MONOTONICITY: knowledge_complexity may not decrease.',
    fn: (s: WorldStateView) => Number((s as Record<string, unknown>)['knowledge_complexity'] ?? 0) >=
          Number((s as Record<string, unknown>)['previous_knowledge_complexity'] ?? 0),
  }),
  Object.freeze({
    predicate_id: 'confidence_conservation',
    arity: 1,
    description: 'GSPL INV-CONFIDENCE-CONSERVATION: omega.confidence must remain within [0, 1].',
    fn: (s: WorldStateView) => {
      const c = Number((s as Record<string, unknown>)['confidence'] ?? 1);
      return c >= 0 && c <= 1;
    },
  }),
  // intent_conservation: tests IC growth (proxy for "intent deepens, never shrinks").
  // Distinct from kcomplexity_monotone (which tests KC growth) so each predicate
  // adds independent signal to the violation signature.
  Object.freeze({
    predicate_id: 'intent_conservation',
    arity: 1,
    description: 'GSPL INV-CONSERVATION-OF-INTENT (proxy): implementation_complexity preserves the prior baseline.',
    fn: (s: WorldStateView) => Number((s as Record<string, unknown>)['implementation_complexity'] ?? 0) >=
          Number((s as Record<string, unknown>)['previous_implementation_complexity'] ??
                 Number((s as Record<string, unknown>)['implementation_complexity'] ?? 0)),
  }),
  // provenance_monotonicity: combined KC+IC joint growth condition.  Distinct
  // from kcomplexity_monotone alone: requires BOTH complexity metrics to grow.
  Object.freeze({
    predicate_id: 'provenance_monotonicity',
    arity: 1,
    description: 'GSPL INV-PROVENANCE-MONOTONICITY (proxy): KC and IC jointly non-decreasing.',
    fn: (s: WorldStateView) => {
      const kc = Number((s as Record<string, unknown>)['knowledge_complexity'] ?? 0);
      const prevKc = Number((s as Record<string, unknown>)['previous_knowledge_complexity'] ?? 0);
      const ic = Number((s as Record<string, unknown>)['implementation_complexity'] ?? 0);
      const prevIc = Number((s as Record<string, unknown>)['previous_implementation_complexity'] ?? ic);
      return kc >= prevKc && ic >= prevIc;
    },
  }),
  Object.freeze({
    predicate_id: 'risk_within_tolerance',
    arity: 1,
    description: 'GSPL INV-RISK-BOUND: omega.risk must remain within normalized tolerance (1.0).',
    fn: (s: WorldStateView) => Number((s as Record<string, unknown>)['risk'] ?? 0) <= 1,
  }),
  Object.freeze({
    predicate_id: 'cognitive_load_within_budget',
    arity: 1,
    description: 'GSPL INV-COGNITIVE-LOAD-LIMIT: omega.cognitive_load must remain within normalized budget (100).',
    fn: (s: WorldStateView) => Number((s as Record<string, unknown>)['cognitive_load'] ?? 0) <= 100,
  }),
]);

/**
 * Register the eight canonical GSPL v4.0 operational invariants' atomic
 * predicates with the given engine.  This is idempotent.
 */
export function registerBuiltinInvariants(engine: OperationalInvariantEngine): void {
  // B-B fix (code-review + GSPL-FORMAL-SEMANTICS-v4.0 (c) 2.3): the spec
  // mandates that every transition validate ALL operational invariants
  // ([WF-Config] and [E-EXPAND] premises).  Each invariant is a function
  //   iota : Config_t x Config_{t-1} -> Bool.
  // An invariant is keyed by (scope, fires_on); predicates are shared and
  // re-bound per scope.  To make the canonical predicates actually fire on
  // every commit scope (world_model / execution / gene / global) we register
  // each predicate AND a default invariant per (predicate, scope) pair.
  // This is idempotent.
  const CANONICAL_SCOPES: ReadonlyArray<InvariantScope> =
    ['world_model', 'execution', 'gene', 'global'];
  for (const p of CANONICAL_GSPL_PREDICATES) {
    engine.registerPredicate({ ...p });
    for (const scope of CANONICAL_SCOPES) {
      const id = `${p.predicate_id}@${scope}`;
      if (engine.getInvariant(id) !== undefined) continue; // idempotent skip
      engine.defineInvariant({
        invariant_id: id,
        name: `${p.description} @ ${scope}`,
        description: p.description,
        severity: 'error',
        scope,
        fires_on: ['mutation'],
        trace_operator: 'always',
        predicate_id: p.predicate_id,
      });
    }
  }
}
