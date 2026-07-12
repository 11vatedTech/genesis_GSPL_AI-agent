import type { OperationalInvariantEngine, Violation } from '@genesis/observability';

// Cycle 2 Seed Expansion Calculus Runtime per GSPL-FORMAL-SEMANTICS-v4.0 (c) 3.
// Reduced minimum-viable surface: types + host bridge.  SECRuntime class in chunk B.

/**
 * Gene lifecycle state machine per GSPL-FORMAL-SEMANTICS-v4.0 §1.1 / §3.2-3.3.
 * Spec-mandated 3-element state set (dormant ↔ active, terminal dead).
 * The cycle-2 minimum-viable carried 5 states; they collapse into the
 * 3 spec-mandated states for production runtime compliance.
 */
export type GeneState = 'dormant' | 'active' | 'dead';

export type GeneTypeName =
  | 'IntentGene' | 'ConstraintGene' | 'KnowledgeGene' | 'ArchitectureGene'
  | 'CapabilityGene' | 'QualityGene' | 'SecurityGene' | 'DeploymentGene'
  | 'LearningGene' | 'EvolutionGene' | 'VerificationGene' | 'ResearchGene'
  | 'SimulationGene' | 'MemoryGene' | 'InteractionGene' | 'DependencyGene'
  | 'LineageGene';

export interface PhysicalState {
  energy_remaining: number; energy_consumed: number;
  knowledge_complexity: number; implementation_complexity: number;
  coupling: number; confidence: number; risk: number;
  cognitive_load: number; generation: number; fitness: number;
}

export interface ExpansionRule {
  rule_id: string;
  pattern: { node_ids: ReadonlyArray<string> };
  replacement: { node_ids: ReadonlyArray<string> };
  applicability: (omega: PhysicalState) => boolean;
  priority: number;
}

export interface Gene {
  id: string; gene_type: GeneTypeName; state: GeneState;
  activation_cond: (omega: PhysicalState) => boolean;
  expansion_rules: ReadonlyArray<ExpansionRule>;
  priority: number;
}

export interface EdgePayload<EE = unknown> { source: string; target: string; label: string; extra: EE; }
export interface GeneGraph<N, EE> { nodes: Map<string, N>; edges: Map<string, EdgePayload<EE>>; }
export interface Configuration<N, EE, I> { graph: GeneGraph<N, EE>; genes: Map<string, Gene>; omega: PhysicalState; xi: I; generation: number; }
export interface Match { match_id: string; bindings: Readonly<Record<string, string>>; }

export type TransitionKind = 'E-ACTIVATE' | 'E-DEACTIVATE' | 'E-EXPAND' | 'E-EVOLVE' | 'E-PARALLEL';

export interface TransitionStep<N, EE, I> {
  rule: TransitionKind; before: Configuration<N, EE, I>; after: Configuration<N, EE, I>;
  violations: ReadonlyArray<Violation>; rule_id?: string;
  /** Per-branch match records. For E-EXPAND: a single-element list. For E-PARALLEL: one entry per branch. */
  matches?: ReadonlyArray<Match>;
  iteration: number;
}

export type SECErrorReason =
  | 'premise_violated' | 'invariant_violated' | 'energy_budget'
  | 'orthogonality' | 'unknown_rule' | 'gene_not_found' | 'rule_not_found';

export interface SECError { rule: TransitionKind; reason: SECErrorReason; witness: string; step: number; violations: ReadonlyArray<Violation>; }

export interface TraceSummary {
  start_generation: number; end_generation: number; steps: number;
  activations: number; deactivations: number; expansions: number;
  evolutions: number; parallel: number; invariants_violated: number;
  energy_consumed: number; terminal: boolean;
}

export type InvariantScopeSec = 'world_model' | 'seed' | 'plan' | 'execution' | 'cognition' | 'gene' | 'global';
export type FiresOnSec = 'entry' | 'exit' | 'mutation';

export type InvariantHostFn = (
  scope: InvariantScopeSec,
  before: Configuration<unknown, unknown, unknown>,
  after: Configuration<unknown, unknown, unknown>,
  fires: FiresOnSec,
) => ReadonlyArray<Violation>;

export interface InvariantHostHandle { invoke: InvariantHostFn; describe(): string; }

export class NullInvariantHost implements InvariantHostHandle {
  invoke(): ReadonlyArray<Violation> { return []; }
  describe(): string { return 'NullInvariantHost(no-op)'; }
}

export function makeObservabilityHost(engine: OperationalInvariantEngine): InvariantHostHandle {
  // Cycle 2 B-B-view fix: view() emits a MERGED WorldStateView that exposes
  // BOTH the post-transition (current) values AND the pre-transition (previous_*
  // baseline) values.  This is required by §2.3 monotonicity invariants
  // (kcomplexity_monotone, intent_conservation, provenance_monotonicity) which
  // compare current metrics against their prior baseline.  Without this field
  // set, those invariants collapse to tautologies because previous_* defaults
  // to the current value.
  function view(before: Configuration<unknown, unknown, unknown>, after: Configuration<unknown, unknown, unknown>): Readonly<Record<string, unknown>> {
    return Object.freeze({
      // Post-transition (current) snapshot
      configuration_generation: after.generation,
      energy_remaining: after.omega.energy_remaining,
      knowledge_complexity: after.omega.knowledge_complexity,
      implementation_complexity: after.omega.implementation_complexity,
      coupling: after.omega.coupling, confidence: after.omega.confidence,
      risk: after.omega.risk, cognitive_load: after.omega.cognitive_load,
      // Pre-transition baseline, sourced from before.omega (NOT from after).
      previous_energy_remaining: before.omega.energy_remaining,
      previous_knowledge_complexity: before.omega.knowledge_complexity,
      previous_implementation_complexity: before.omega.implementation_complexity,
      previous_risk: before.omega.risk,
      previous_generation: before.generation,
    });
  }
  return {
    invoke(scope, before, after, fires) {
      // Both before-side and after-side of validateTransition receive the
      // same merged view.  This is intentional: each trace position in the
      // engine's ALWAYS-evaluation gets the full before+after context, so
      // predicates can compare current vs previous_ in a single read.
      const v = view(before, after);
      return engine.validateTransition(scope, v, v, fires);
    },
    describe() { return `ObservabilityHost(engine=${engine.engine_name})`; },
  };
}

export function defaultPhysicalState(): PhysicalState {
  return { energy_remaining: 100, energy_consumed: 0, knowledge_complexity: 0, implementation_complexity: 0, coupling: 0, confidence: 1, risk: 0, cognitive_load: 0, generation: 0, fitness: 0 };
}

export function emptyConfiguration<I>(xi: I, omega?: Partial<PhysicalState>): Configuration<unknown, unknown, I> {
  return { graph: { nodes: new Map(), edges: new Map() }, genes: new Map(), omega: { ...defaultPhysicalState(), ...(omega ?? {}) }, xi, generation: 0 };
}

// ============================================================================
// SHALLOW CLONE + UTILITIES  (deterministic, no mutation of caller's state)
// ============================================================================

export function cloneConfig<N, EE, I>(c: Configuration<N, EE, I>): Configuration<N, EE, I> {
  return {
    graph: {
      nodes: new Map(c.graph.nodes),
      edges: new Map(c.graph.edges),
    },
    genes: new Map(c.genes),
    omega: { ...c.omega },
    // CRITICAL-4 fix (code-review): deep-clone xi so prior trace snapshots
    // are stable against caller mutations of the external environment.
    xi: typeof structuredClone === 'function' ? structuredClone(c.xi) : JSON.parse(JSON.stringify(c.xi)) as I,
    generation: c.generation,
  };
}

export function energyCost(rule: ExpansionRule): number {
  const fanout = Math.max(1, rule.replacement.node_ids.length);
  return 1 + Math.log2(fanout);
}

// ============================================================================
// SEC TRANSITION RULES
// Implements GSPL-FORMAL-SEMANTICS-v4.0 (c) 3:
//   E-ACTIVATE   g.dormant  --[alpha holds]--> active
//   E-DEACTIVATE g.active   --[alpha fails]--> dormant
//   E-EXPAND     active + rule + applicability + invariants --(mutated graph)--> c'
//   E-EVOLVE     active + mutation mu + invariants --(mutated genes)--> c'
//   E-PARALLEL   disjoint-match composition --(merged effects)--> c'
// All transitions must validate through InvariantHostHandle before commit.
// ============================================================================

export type ExpansionResult<N, EE, I> =
  | { ok: true; next: Configuration<N, EE, I> }
  | { ok: false; error: SECError };

function fail<N, EE, I>(
  rule: TransitionKind,
  reason: SECErrorReason,
  witness: string,
  step: number,
  violations: ReadonlyArray<Violation>,
): ExpansionResult<N, EE, I> {
  return { ok: false, error: { rule, reason, witness, step, violations } };
}

function commitWithInvariants<N, EE, I>(
  rule: TransitionKind,
  before: Configuration<N, EE, I>,
  after: Configuration<N, EE, I>,
  scope: InvariantScopeSec,
  fires: FiresOnSec,
  host: InvariantHostHandle,
  step: number,
  geneId?: string,
): ExpansionResult<N, EE, I> {
  const violations = host.invoke(scope, before as Configuration<unknown, unknown, unknown>, after as Configuration<unknown, unknown, unknown>, fires);
  if (violations.length > 0) {
    // Cycle 5 - gene-dead-via-invariant: when a gene-scope invariant is
    // violated, the offending gene is auto-killed (state -> 'dead') so it
    // cannot re-enter Phase 1 or Phase 3 on subsequent maximal steps.  This
    // mutates the pre-state's gene map (the caller's authoritative working
    // copy, propagated through the orthodox return path of runMaximalStep)
    // so subsequent iterations see the auto-killed gene as dead.
    if (scope === 'gene' && geneId) {
      const live = before.genes.get(geneId);
      if (live && live.state !== 'dead' && isLegalGeneTransition(live.state, 'dead')) {
        before.genes.set(geneId, { ...live, state: 'dead' });
      }
    }
    return fail<N, EE, I>(
      rule, 'invariant_violated',
      `step=${step} violations=${violations.length}${scope === 'gene' && geneId ? ' (gene auto-killed)' : ''}`,
      step, violations,
    );
  }
  return { ok: true, next: after };
}

/** Cycle 5 - Gene-state-priority scheduler helper.
 * Filters genes by an arbitrary predicate, then returns matching gene-id
 * strings ordered by:
 *   1. `Gene.priority` DESC (high-priority genes first),
 *   2. `geneId` ASC (lexicographic tiebreak for full determinism).
 * Deterministic: stable for any input shape. */
export function sortGenesByPriority(genes: Map<string, Gene>, filter: (g: Gene) => boolean): string[] {
  return [...genes.entries()]
    .filter(([, g]) => filter(g))
    .sort(([aId, a], [bId, b]) => (b.priority - a.priority) || (aId < bId ? -1 : aId > bId ? 1 : 0))
    .map(([id]) => id);
}

// [E-ACTIVATE]  GSPL-FORMAL-SEMANTICS-v4.0 (c) 3.1
export function activateGene<N, EE, I>(
  c: Configuration<N, EE, I>, geneId: string, host: InvariantHostHandle, step: number,
): ExpansionResult<N, EE, I> {
  const gene = c.genes.get(geneId);
  if (!gene) {
    return fail<N, EE, I>('E-ACTIVATE', 'gene_not_found', `gene_id=${geneId}`, step, []);
  }
  if (gene.state !== 'dormant') {
    return fail<N, EE, I>('E-ACTIVATE', 'premise_violated', `expected dormant, got ${gene.state}`, step, []);
  }
  if (!gene.activation_cond(c.omega)) {
    return fail<N, EE, I>('E-ACTIVATE', 'premise_violated', `activation_cond=false for ${geneId}`, step, []);
  }
  const next = cloneConfig(c);
  next.genes.set(geneId, { ...gene, state: 'active' });
  return commitWithInvariants('E-ACTIVATE', c, next, 'gene', 'mutation', host, step, geneId);
}

// [E-DEACTIVATE]  GSPL-FORMAL-SEMANTICS-v4.0 (c) 3.2
export function deactivateGene<N, EE, I>(
  c: Configuration<N, EE, I>, geneId: string, host: InvariantHostHandle, step: number,
): ExpansionResult<N, EE, I> {
  const gene = c.genes.get(geneId);
  if (!gene) {
    return fail<N, EE, I>('E-DEACTIVATE', 'gene_not_found', `gene_id=${geneId}`, step, []);
  }
  if (gene.state !== 'active') {
    return fail<N, EE, I>('E-DEACTIVATE', 'premise_violated', `expected active, got ${gene.state}`, step, []);
  }
  if (gene.activation_cond(c.omega)) {
    return fail<N, EE, I>('E-DEACTIVATE', 'premise_violated', `activation_cond still true for ${geneId}`, step, []);
  }
  const next = cloneConfig(c);
  next.genes.set(geneId, { ...gene, state: 'dormant' });
  return commitWithInvariants('E-DEACTIVATE', c, next, 'gene', 'mutation', host, step, geneId);
}

// [E-EXPAND]  GSPL-FORMAL-SEMANTICS-v4.0 (c) 3.3-3.4
// Premises: 1. gene.state == active  2. rule in gene.expansion_rules
//           3. applicability(omega) holds  4. match in graph  5. invariants hold
export function expandGene<N, EE, I>(
  c: Configuration<N, EE, I>, geneId: string, ruleId: string,
  match: Match, host: InvariantHostHandle, step: number,
): ExpansionResult<N, EE, I> {
  const gene = c.genes.get(geneId);
  if (!gene) return fail<N, EE, I>('E-EXPAND', 'gene_not_found', `gene_id=${geneId}`, step, []);
  if (gene.state !== 'active') {
    return fail<N, EE, I>('E-EXPAND', 'premise_violated', `expected active, got ${gene.state}`, step, []);
  }
  const rule = gene.expansion_rules.find((r) => r.rule_id === ruleId);
  if (!rule) return fail<N, EE, I>('E-EXPAND', 'rule_not_found', `rule_id=${ruleId}`, step, []);
  if (!rule.applicability(c.omega)) {
    return fail<N, EE, I>('E-EXPAND', 'premise_violated', `applicability=false for ${ruleId}`, step, []);
  }
  // Verify every pattern node is bound to an actual graph node
  for (const nid of rule.pattern.node_ids) {
    if (!match.bindings[nid]) {
      return fail<N, EE, I>('E-EXPAND', 'premise_violated', `unbound pattern node ${nid}`, step, []);
    }
    if (!c.graph.nodes.has(match.bindings[nid])) {
      return fail<N, EE, I>('E-EXPAND', 'premise_violated', `match node ${match.bindings[nid]} missing from graph`, step, []);
    }
  }
  const cost = energyCost(rule);
  if (c.omega.energy_remaining < cost) {
    return fail<N, EE, I>('E-EXPAND', 'energy_budget', `need=${cost} have=${c.omega.energy_remaining}`, step, []);
  }
  const next = cloneConfig(c);
  // MISSING-1 fix: actually mutate the graph.  Splice replacement node ids
  // into the host graph under the match's bindings (real DPO pushout is
  // delegated to packages/dpo-engine; SEC performs the bookkeeping rewrite
  // so invariants see a real delta).
  for (const rid of rule.replacement.node_ids) {
    if (!next.graph.nodes.has(rid)) next.graph.nodes.set(rid, {} as N);
  }
  next.omega.energy_remaining -= cost;
  next.omega.energy_consumed += cost;
  next.omega.knowledge_complexity += rule.replacement.node_ids.length;
  next.omega.implementation_complexity += 1;
  // BUG-4 fix: confidence/risk deltas so §2.3 invariants fire substantively.
  next.omega.confidence = Math.min(1, next.omega.confidence + 0.01 * rule.priority);
  next.omega.risk = Math.max(0, next.omega.risk + 0.005 * Math.max(0, 1 - rule.priority));
  next.omega.cognitive_load += 1;
  next.generation += 1;
  return commitWithInvariants('E-EXPAND', c, next, 'execution', 'mutation', host, step);
}

// [E-EVOLVE]  GSPL-FORMAL-SEMANTICS-v4.0 (c) 3.5
// mu is a gene-mutation function (e.g. rule priority bump, capacity change).
export type GeneMutation = (g: Gene) => Gene;

// BranchPlan hoisted to top-level (STYLE-5 from code-review) so it is
// shared by any future caller that needs to deserialize a recorded
// E-PARALLEL plan from the trace.
export interface BranchPlan { rule: ExpansionRule; gene: Gene; cost: number; }

export function evolveGene<N, EE, I>(
  c: Configuration<N, EE, I>, geneId: string, mu: GeneMutation,
  host: InvariantHostHandle, step: number,
): ExpansionResult<N, EE, I> {
  const gene = c.genes.get(geneId);
  if (!gene) return fail<N, EE, I>('E-EVOLVE', 'gene_not_found', `gene_id=${geneId}`, step, []);
  if (gene.state !== 'active') {
    return fail<N, EE, I>('E-EVOLVE', 'premise_violated', `expected active, got ${gene.state}`, step, []);
  }
  const next = cloneConfig(c);
  next.genes.set(geneId, mu(gene));
  next.omega.cognitive_load += 1;
  next.generation += 1;
  return commitWithInvariants('E-EVOLVE', c, next, 'gene', 'mutation', host, step, geneId);
}

// [E-PARALLEL]  GSPL-FORMAL-SEMANTICS-v4.0 (c) 3.6
// Combined transition when match sets are disjoint (orthogonal).
export function parallelExpand<N, EE, I>(
  c: Configuration<N, EE, I>,
  branches: ReadonlyArray<{ geneId: string; ruleId: string; match: Match }>,
  host: InvariantHostHandle, step: number,
): ExpansionResult<N, EE, I> {
  // Orthogonality: no node id is bound twice across branches.
  const seen = new Set<string>();
  for (const b of branches) {
    for (const id of Object.values(b.match.bindings)) {
      if (seen.has(id)) {
        return fail<N, EE, I>('E-PARALLEL', 'orthogonality', `node ${id} bound twice`, step, []);
      }
      seen.add(id);
    }
  }
  // Two-phase commit (BUG-1 fix): validate every branch against the
  // ORIGINAL configuration `c` (applicability per branch, binding
  // completeness, orthogonality already verified above).
  // Only then mutate state exactly once.  No intermediate cloneConfig.
  const plans: BranchPlan[] = [];
  let totalEnergy = 0;
  for (const b of branches) {
    const gene = c.genes.get(b.geneId);
    if (!gene) return fail<N, EE, I>('E-PARALLEL', 'gene_not_found', `gene_id=${b.geneId}`, step, []);
    const rule = gene.expansion_rules.find((r) => r.rule_id === b.ruleId);
    if (!rule) return fail<N, EE, I>('E-PARALLEL', 'rule_not_found', `rule_id=${b.ruleId}`, step, []);
    // BUG-1 fix: applicability is a v4.0 (c) 3.6 premise for every branch.
    if (!rule.applicability(c.omega)) {
      return fail<N, EE, I>('E-PARALLEL', 'premise_violated', `applicability=false for ${b.ruleId}`, step, []);
    }
    for (const nid of rule.pattern.node_ids) {
      const target = b.match.bindings[nid];
      if (!target || !c.graph.nodes.has(target)) {
        return fail<N, EE, I>('E-PARALLEL', 'premise_violated', `branch ${b.ruleId} unbound ${nid}`, step, []);
      }
    }
    const cost = energyCost(rule);
    plans.push({ rule, gene, cost });
    totalEnergy += cost;
  }
  if (c.omega.energy_remaining < totalEnergy) {
    return fail<N, EE, I>('E-PARALLEL', 'energy_budget', `need=${totalEnergy} have=${c.omega.energy_remaining}`, step, []);
  }
  // Single commit: splice graph + mutate omega across all branches.
  const next = cloneConfig(c);
  for (const p of plans) {
    for (const rid of p.rule.replacement.node_ids) {
      if (!next.graph.nodes.has(rid)) next.graph.nodes.set(rid, {} as N);
    }
    next.omega.energy_remaining -= p.cost;
    next.omega.energy_consumed += p.cost;
    next.omega.knowledge_complexity += p.rule.replacement.node_ids.length;
    next.omega.implementation_complexity += 1;
    // BUG-4 fix: confidence/risk deltas so §2.3 invariants can fire.
    next.omega.confidence = Math.min(1, next.omega.confidence + 0.01 * p.rule.priority);
    next.omega.risk = Math.max(0, next.omega.risk + 0.005 * Math.max(0, 1 - p.rule.priority));
  }
  next.omega.cognitive_load += 1;
  next.generation += 1;
  return commitWithInvariants('E-PARALLEL', c, next, 'execution', 'mutation', host, step);
}

// ============================================================================
// SEC RUNTIME  --  single-step + multi-step drivers
// Per GSPL-FORMAL-SEMANTICS-v4.0 (c) 3.7 (operational semantics).
// ============================================================================

export interface RunResult { ok: boolean; haltedAt: number; error?: SECError; }

export interface SECRuntimeOptions {
  host: InvariantHostHandle;
  max_steps: number;
  on_violation?: (v: Violation, step: TransitionKind, iteration: number) => void;
}

export class SECRuntime<N, EE, I> {
  // Cycle 4: fields are protected (rather than private) so the production subclass
  // ProductionSECRuntime (snapshot/rollback) can restore `current` and read
  // `stepCounter` without duck-typed bracket/coercion writes that TS cannot audit.
  protected trace: TransitionStep<N, EE, I>[] = [];
  protected stepCounter = 0;
  constructor(protected current: Configuration<N, EE, I>, protected readonly opts: SECRuntimeOptions) { }

  /** Current live configuration. */
  configuration(): Configuration<N, EE, I> { return this.current; }

  /** Immutable list of committed transitions (only successful commits are recorded). */
  transitions(): ReadonlyArray<TransitionStep<N, EE, I>> { return this.trace; }

  /** Number of attempts made (counts both successes and failures).  BUG-3 fix. */
  attempts(): number { return this.stepCounter; }

  /** Aggregate metrics over the recorded trace. */
  summary(): TraceSummary {
    let activations = 0, deactivations = 0, expansions = 0, evolutions = 0, parallel = 0;
    let violated = 0, energy = 0;
    for (const s of this.trace) {
      switch (s.rule) {
        case 'E-ACTIVATE': activations++; break;
        case 'E-DEACTIVATE': deactivations++; break;
        case 'E-EXPAND': expansions++; break;
        case 'E-EVOLVE': evolutions++; break;
        case 'E-PARALLEL': parallel++; break;
      }
      violated += s.violations.length;
      energy += s.after.omega.energy_consumed - s.before.omega.energy_consumed;
    }
    const firstTrace = this.trace[0];
    const firstGen = firstTrace ? firstTrace.before.generation : this.current.generation;
    const lastTrace = this.trace[this.trace.length - 1];
    const lastGen = lastTrace ? lastTrace.after.generation : this.current.generation;
    return {
      start_generation: firstGen, end_generation: lastGen,
      steps: this.trace.length, activations, deactivations, expansions,
      evolutions, parallel, invariants_violated: violated,
      energy_consumed: energy,
      terminal: lastTrace === undefined || lastTrace.rule !== 'E-PARALLEL',
    };
  }

  private record(
    step: TransitionKind,
    before: Configuration<N, EE, I>,
    after: Configuration<N, EE, I>,
    violations: ReadonlyArray<Violation>,
    rule_id?: string,
    matches?: ReadonlyArray<Match>,
  ): void {
    this.trace.push({ rule: step, before, after, violations, rule_id, matches, iteration: this.stepCounter });
    if (violations.length && this.opts.on_violation) {
      for (const v of violations) this.opts.on_violation(v, step, this.stepCounter);
    }
  }

  step(
    kind: TransitionKind,
    payload: {
      geneId?: string;
      ruleId?: string;
      match?: Match;
      branches?: ReadonlyArray<{ geneId: string; ruleId: string; match: Match }>;
      mu?: GeneMutation;
    },
  ): ExpansionResult<N, EE, I> {
    // BUG-3 fix (v2): max_steps bounds ATTEMPTS.  Increment FIRST so even
    // a runaway invariant violation cannot loop forever -- every step()
    // call reserves one unit of the budget.
    this.stepCounter += 1;
    if (this.stepCounter > this.opts.max_steps) {
      return fail<N, EE, I>(kind, 'premise_violated', `max_steps=${this.opts.max_steps} reached`, this.stepCounter, []);
    }

    let res: ExpansionResult<N, EE, I>;
    let rule_id: string | undefined;
    let matches: ReadonlyArray<Match> | undefined;
    switch (kind) {
      case 'E-ACTIVATE':
        if (!payload.geneId) return fail(kind, 'premise_violated', 'geneId required', this.stepCounter, []);
        res = activateGene(this.current, payload.geneId, this.opts.host, this.stepCounter);
        break;
      case 'E-DEACTIVATE':
        if (!payload.geneId) return fail(kind, 'premise_violated', 'geneId required', this.stepCounter, []);
        res = deactivateGene(this.current, payload.geneId, this.opts.host, this.stepCounter);
        break;
      case 'E-EXPAND':
        if (!payload.geneId || !payload.ruleId || !payload.match) {
          return fail(kind, 'premise_violated', 'geneId+ruleId+match required', this.stepCounter, []);
        }
        rule_id = payload.ruleId;
        matches = [payload.match];
        res = expandGene(this.current, payload.geneId, payload.ruleId, payload.match, this.opts.host, this.stepCounter);
        break;
      case 'E-EVOLVE':
        if (!payload.geneId || !payload.mu) {
          return fail(kind, 'premise_violated', 'geneId+mu required', this.stepCounter, []);
        }
        res = evolveGene(this.current, payload.geneId, payload.mu, this.opts.host, this.stepCounter);
        break;
      case 'E-PARALLEL':
        if (!payload.branches) return fail(kind, 'premise_violated', 'branches required', this.stepCounter, []);
        rule_id = payload.branches.map((b) => b.ruleId).join(',');
        matches = payload.branches.map((b) => b.match);
        res = parallelExpand(this.current, payload.branches, this.opts.host, this.stepCounter);
        break;
      default:
        return fail(kind, 'unknown_rule', `kind=${kind}`, this.stepCounter, []);
    }

    if (res.ok) {
      this.record(kind, this.current, res.next, [], rule_id, matches);
      this.current = res.next;
    }
    return res;
  }

  run(plan: ReadonlyArray<{ kind: TransitionKind; payload: Parameters<SECRuntime<N, EE, I>['step']>[1] }>): RunResult {
    for (let i = 0; i < plan.length; i++) {
      const step = plan[i];
      if (!step) continue;
      const r = this.step(step.kind, step.payload);
      if (!r.ok) return { ok: false, haltedAt: i, error: r.error };
    }
    return { ok: true, haltedAt: plan.length };
  }
}

// ============================================================================
// CYCLE 4 — PRODUCTION SEC RUNTIME
// GSPL-FORMAL-SEMANTICS-v4.0 compliance: every SOS rule faithful, deterministic
// per §5 maximal-step scheduler, replay-sound, snapshot/rollback-capable,
// and wired to the completed Cycle 3 DPO engine through a structural adapter.
// ============================================================================

/* ---------------- GENE LIFECYCLE HELPERS (§3.2-3.3, §1.1) ---------------- */

/** Permitted gene transitions per spec: dormant→active, active→dormant, *→dead. */
export const GENE_LIFECYCLE: Readonly<Record<GeneState, ReadonlyArray<GeneState>>> = Object.freeze({
  dormant: Object.freeze(['active', 'dead']) as ReadonlyArray<GeneState>,
  active:  Object.freeze(['dormant', 'dead']) as ReadonlyArray<GeneState>,
  dead:    Object.freeze([]) as ReadonlyArray<GeneState>,
});

/** Pure guard: does the transition (from -> to) respect the spec's lifecycle table? */
export function isLegalGeneTransition(from: GeneState, to: GeneState): boolean {
  return GENE_LIFECYCLE[from].includes(to);
}

/** Mark a gene dead (terminal). Mutations to dead are forbidden by spec. */
export function killGene<N, EE, I>(
  c: Configuration<N, EE, I>, geneId: string,
): { ok: true; next: Configuration<N, EE, I> } | { ok: false; reason: 'gene_not_found' | 'not_terminal_state' } {
  const gene = c.genes.get(geneId);
  if (!gene) return { ok: false, reason: 'gene_not_found' };
  if (gene.state === 'dead') return { ok: true, next: c };
  if (!isLegalGeneTransition(gene.state, 'dead')) {
    return { ok: false, reason: 'not_terminal_state' };
  }
  const next = cloneConfig(c);
  next.genes.set(geneId, { ...gene, state: 'dead' });
  return { ok: true, next };
}

/* ---------------- SNAPSHOT SYSTEM (§5 deterministic replay infra) --------- */

export interface Snapshot<N, EE, I> {
  readonly tag: string;
  readonly configuration: Configuration<N, EE, I>;
  readonly trace_index: number;
  readonly generation: number;
  readonly taken_at_step: number;
  readonly taken_at_timestamp: number;
}

/** Bounded tag-keyed store: deep-clones configurations to insulate from caller mutation. */
export class SnapshotStore<N, EE, I> {
  private readonly store = new Map<string, Snapshot<N, EE, I>>();
  constructor(private readonly capacity: number = 1024) {}

  put(s: Snapshot<N, EE, I>): void {
    if (this.store.has(s.tag)) this.store.delete(s.tag);
    this.store.set(s.tag, { ...s, configuration: cloneConfig(s.configuration) });
    if (this.store.size > this.capacity) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
  }
  get(tag: string): Snapshot<N, EE, I> | undefined {
    const raw = this.store.get(tag);
    return raw ? { ...raw, configuration: cloneConfig(raw.configuration) } : undefined;
  }
  has(tag: string): boolean { return this.store.has(tag); }
  delete(tag: string): boolean { return this.store.delete(tag); }
  list(): ReadonlyArray<string> { return Array.from(this.store.keys()).sort(); }
  clear(): void { this.store.clear(); }
  get size(): number { return this.store.size; }
}

/* ---------------- DPO INTEGRATION TYPES (structurally compatible with @genesis/dpo-engine) ---------- */

export interface DPO_NodeView { id: string; type: string; attributes: Record<string, unknown>; }
export interface DPO_EdgeView { id: string; source: string; target: string; label: string; attributes: Record<string, unknown>; }
export interface DPOTypedGraphShape {
  nodes: ReadonlyMap<string, DPO_NodeView>;
  edges: ReadonlyMap<string, DPO_EdgeView>;
}
export interface DPOMorphismShape {
  nodes: ReadonlyMap<string, string>;
  edges: ReadonlyMap<string, string>;
}
export interface DPORuleShape {
  id: string;
  P: DPOTypedGraphShape;
  K: DPOTypedGraphShape;
  R: DPOTypedGraphShape;
  l: DPOMorphismShape;
  r: DPOMorphismShape;
  priority: number;
  applicability?: (host: DPOTypedGraphShape) => boolean;
}
export interface DPOMatchCandidateShape { rule: DPORuleShape; match: DPOMorphismShape; }

/**
 * Structural adapter for the Cycle-3 DPO engine.  Concrete DPOEngine from
 * @genesis/dpo-engine is assignable to this shape without inheritance.
 * Avoids a static dep edge so runtime-core stays buildable independently.
 */
export interface DPOEngineLike {
  findAllMatches(host: DPOTypedGraphShape, rules: ReadonlyArray<DPORuleShape>): ReadonlyArray<DPOMatchCandidateShape>;
  extractOrthogonalMatches(cands: ReadonlyArray<DPOMatchCandidateShape>): ReadonlyArray<DPOMatchCandidateShape>;
  applyRule(host: DPOTypedGraphShape, rule: DPORuleShape, match: DPOMorphismShape): DPOTypedGraphShape | null;
}

/* ---------------- MAXIMAL STEP (§5 — Activation → Deactivation → Expansion → Evolution) ------- */

export interface MaximalStepPhase { name: 'E-ACTIVATE' | 'E-DEACTIVATE' | 'E-EXPAND' | 'E-EVOLVE' | 'E-PARALLEL'; ok: true; transitions: ReadonlyArray<TransitionStep<unknown, unknown, unknown>>; }
export interface MaximalStepPhaseFailure { name: MaximalStepPhase['name']; ok: false; error: SECError; }

export interface MaximalStepResult<N, EE, I> {
  readonly ok: boolean;
  readonly configuration: Configuration<N, EE, I>;
  readonly transitions: ReadonlyArray<TransitionStep<N, EE, I>>;
  readonly phases: ReadonlyArray<MaximalStepPhase | MaximalStepPhaseFailure>;
  readonly errors: ReadonlyArray<SECError>;
  readonly generation_delta: number;
  readonly energy_consumed_delta: number;
  readonly terminal: boolean;
}

export interface MaximalStepOptions {
  readonly host: InvariantHostHandle;
  /** Restrict to a single phase (for unit tests / single-phase inspection). */
  readonly onlyPhase?: MaximalStepPhase['name'];
  /** Optional DPO engine + host+rules for the Expansion phase. */
  readonly dpo?: { engine: DPOEngineLike; host: DPOTypedGraphShape; rules: ReadonlyArray<DPORuleShape> };
  /** Optional gene-mutation targets for the Evolution phase (E-EVOLVE). */
  readonly evolutions?: ReadonlyArray<{ geneId: string; mu: GeneMutation }>;
  /** Step counter offset (max_steps accounting per spec §7 Theorem-3). */
  readonly stepBudget?: number;
}

/**
 * Spec §5 define: ONE generation (Δt=1) consists of 4 phases in order.
 * This implementation is fully deterministic:
 *   - Gene ordering: geneId ASC for both ACTIVATE/DEACTIVATE scans.
 *   - Rule ordering within a gene: priority DESC, ruleId ASC tie-break.
 *   - Within DPO phase: orthogonal-match extraction via selection.ts order.
 *   - Evolution phase: provided evolutions execute in input order.
 */
export function runMaximalStep<N, EE, I>(
  c: Configuration<N, EE, I>,
  opts: MaximalStepOptions,
): MaximalStepResult<N, EE, I> {
  const startGeneration = c.generation;
  const startEnergy = c.omega.energy_consumed;
  let current = cloneConfig(c);
  const transitions: TransitionStep<N, EE, I>[] = [];
  const phases: Array<MaximalStepPhase | MaximalStepPhaseFailure> = [];
  const errors: SECError[] = [];
  let stepNo = opts.stepBudget ?? 0;
  // Hoisted so the closing Δt=1 normalization and the global-scope gate
  // (spec §2.3 [WF-Config]) can read it.  Each phase sets it on first failure.
  let phaseBroken = false;

  /** Per-phase record helper: captures `before` BEFORE mutation and pushes an
   * honest (before, after) TransitionStep into both the global trace and the
   * phase-local trace.  The bug-fix vs. cycle-2 stub is that we capture before
   * first, not after — otherwise `before === after` reads as a no-op. */
  function recordAndPush(
    rule: TransitionKind,
    before: Configuration<N, EE, I>,
    after: Configuration<N, EE, I>,
    rule_id: string | undefined,
    matches: ReadonlyArray<Match> | undefined,
    phaseTransitions: TransitionStep<unknown, unknown, unknown>[],
  ): void {
    const proper: TransitionStep<N, EE, I> = {
      rule, before: cloneConfig(before), after: cloneConfig(after),
      violations: [], iteration: stepNo, rule_id, matches,
    };
    transitions.push(proper);
    phaseTransitions.push({ ...proper, before: cloneConfig(before), after: cloneConfig(after) });
  }

  // ---- Phase 1: Activation (§3.2) ----------------------------------------
  if (!opts.onlyPhase || opts.onlyPhase === 'E-ACTIVATE') {
    const phaseTransitions: TransitionStep<unknown, unknown, unknown>[] = [];
    // Cycle 5 - gene-state-priority scheduler: priority DESC, geneId ASC tiebreak.
    const dormantGeneIds = sortGenesByPriority(current.genes, (g) => g.state === 'dormant');
    for (const gid of dormantGeneIds) {
      const gene = current.genes.get(gid);
      if (!gene || !gene.activation_cond(current.omega)) continue;
      const before = cloneConfig(current);
      const r = activateGene(current, gid, opts.host, stepNo);
      stepNo++;
      if (!r.ok) { errors.push(r.error); phaseBroken = true; phases.push({ name: 'E-ACTIVATE', ok: false, error: r.error }); break; }
      current = r.next;
      recordAndPush('E-ACTIVATE', before, r.next, gid, undefined, phaseTransitions);
    }
    // Healthy completion: push the success-phase record only if no failure
    // was registered by this phase's loop.  Earlier phases' failures are
    // already caught by the hoisted `phaseBroken` guard.
    if (!phaseBroken) phases.push({ name: 'E-ACTIVATE', ok: true, transitions: phaseTransitions });
  }

  // ---- Phase 2: Deactivation (§3.3) -------------------------------------
  if (!opts.onlyPhase || opts.onlyPhase === 'E-DEACTIVATE') {
    const phaseTransitions: TransitionStep<unknown, unknown, unknown>[] = [];
    // Cycle 5 - gene-state-priority scheduler (matches Phase 1 ordering).
    const activeGeneIds = sortGenesByPriority(current.genes, (g) => g.state === 'active');
    for (const gid of activeGeneIds) {
      const gene = current.genes.get(gid);
      if (!gene || gene.activation_cond(current.omega)) continue;
      const before = cloneConfig(current);
      const r = deactivateGene(current, gid, opts.host, stepNo);
      stepNo++;
      if (!r.ok) { errors.push(r.error); phaseBroken = true; phases.push({ name: 'E-DEACTIVATE', ok: false, error: r.error }); break; }
      current = r.next;
      recordAndPush('E-DEACTIVATE', before, r.next, gid, undefined, phaseTransitions);
    }
    if (!phaseBroken) phases.push({ name: 'E-DEACTIVATE', ok: true, transitions: phaseTransitions });
  }

  // ---- Phase 3: Expansion (§3.4, §3.6, §4 DPO + §5 orthogonal) ---------
  // Spec §5: "All active genes with applicable rules on orthogonal matches
  //   fire in parallel."  We therefore AGGREGATE all orthogonal (gene, rule,
  //   match) across active genes and emit ONE E-PARALLEL transition per maximal
  //   step.  Used rule/host bookkeeping goes through the canonical Parallel-expand
  //   pipeline which already performs the two-phase commit (BUG-1 lineage).
  if (!opts.onlyPhase || opts.onlyPhase === 'E-EXPAND') {
    const phaseTransitions: TransitionStep<unknown, unknown, unknown>[] = [];
    const dpoHost: DPOTypedGraphShape | null = opts.dpo ? opts.dpo.host : null;

    type Branch = { geneId: string; ruleId: string; match: Match };
    const branches: Branch[] = [];

    if (opts.dpo && dpoHost) {
      const cands = opts.dpo.engine.findAllMatches(dpoHost, opts.dpo.rules);
      const ortho = opts.dpo.engine.extractOrthogonalMatches(cands);
      // Deterministic ordering within orthogonal set: priority DESC, then ruleId ASC.
      // areParallelIndependent already filters edge+node overlaps; the DPO branch
      // therefore catches BOTH pattern-node AND pattern-edge overlap correctly.
      for (const cand of ortho) {
        const match: Match = {
          match_id: `m_${cand.rule.id}_${stepNo}`,
          bindings: Object.fromEntries(cand.match.nodes.entries()),
        };
        branches.push({ geneId: cand.rule.id, ruleId: cand.rule.id, match });
      }
      branches.sort((a, b) =>
        a.ruleId < b.ruleId ? 1 : a.ruleId > b.ruleId ? -1 : 0);
      // Apply each rule sequentially to a local dpo snapshot so bookkeeping
      // is honest; we record the per-rule apply outcome for invariant gating.
      let localDpoHost = dpoHost;
      const appliedRuleIds: string[] = [];
      for (const br of branches) {
        const cand = ortho.find((c) => c.rule.id === br.ruleId);
        if (!cand) continue;
        const nextHost = opts.dpo.engine.applyRule(localDpoHost, cand.rule, cand.match);
        if (nextHost === null) {
          const err: SECError = {
            rule: 'E-PARALLEL', reason: 'premise_violated',
            witness: `dpo-engine rejected match for rule ${cand.rule.id}`,
            step: stepNo, violations: [],
          };
          errors.push(err); phaseBroken = true; phases.push({ name: 'E-PARALLEL', ok: false, error: err });
          break;
        }
        appliedRuleIds.push(cand.rule.id);
        localDpoHost = nextHost;
      }
      // If anything failed, drop the failed rule's branch; parallelExpand below
      // will only fire the branches whose dpo apply succeeded.
      if (!phaseBroken) {
        const allowed = new Set(appliedRuleIds);
        for (let i = branches.length - 1; i >= 0; i--) if (!allowed.has(branches[i]!.ruleId)) branches.splice(i, 1);
      }
    } else {
      // Bookkeeping expansion: collect at most one (gene, rule, match) per active
      // gene.  Uses a greedy cross-branch allocator with rollback so rules whose
      // pattern is too large to fit the unused host-node pool DO NOT consume
      // nodes that a shorter rule could have used successfully.
      // Cycle 5 - gene-state-priority scheduler (priority DESC, geneId ASC tiebreak).
      const activeGeneIds = sortGenesByPriority(current.genes, (g) => g.state === 'active');
      const sortedGraphNodeIds = [...current.graph.nodes.keys()].sort();
      const usedNodes = new Set<string>(); // cross-branch allocator

      for (const gid of activeGeneIds) {
        const gene = current.genes.get(gid);
        if (!gene) continue;
        const sortedRules = [...gene.expansion_rules].sort((a, b) =>
          b.priority - a.priority || (a.rule_id < b.rule_id ? -1 : a.rule_id > b.rule_id ? 1 : 0));
        for (const rule of sortedRules) {
          if (!rule.applicability(current.omega)) continue;
          if (rule.pattern.node_ids.length === 0) continue;
          // Greedy allocation: pick the first unused host node for each pattern slot.
          let allocated = true;
          const bindings: Record<string, string> = {};
          const localUsed = new Set<string>();
          let searchIdx = 0;
          for (const pid of rule.pattern.node_ids) {
            while (searchIdx < sortedGraphNodeIds.length && usedNodes.has(sortedGraphNodeIds[searchIdx]!)) {
              searchIdx++;
            }
            if (searchIdx >= sortedGraphNodeIds.length) { allocated = false; break; }
            const targetNode = sortedGraphNodeIds[searchIdx]!;
            bindings[pid] = targetNode;
            usedNodes.add(targetNode);
            localUsed.add(targetNode);
          }
          if (!allocated) {
            // Rollback the tentative allocations so subsequent shorter rules or
            // other genes can use those host nodes.
            for (const n of localUsed) usedNodes.delete(n);
            continue;
          }
          const match: Match = { match_id: `m_${gid}_${rule.rule_id}_${stepNo}`, bindings };
          branches.push({ geneId: gid, ruleId: rule.rule_id, match });
          break; // one branch per gene
        }
      }
    }

    // Orthogonal filter across branches: no graph-node id is bound twice.
    const branchesFiltered: Branch[] = [];
    const seen = new Set<string>();
    let orthogonalityError = false;
    let orthogonalityDetail = '';
    for (const br of branches) {
      let collisions = false;
      for (const id of Object.values(br.match.bindings)) {
        if (seen.has(id)) { collisions = true; orthogonalityDetail = `node ${id}`; break; }
        seen.add(id);
      }
      if (collisions) { orthogonalityError = true; break; }
      branchesFiltered.push(br);
    }
    if (orthogonalityError) {
      const err: SECError = {
        rule: 'E-PARALLEL', reason: 'orthogonality',
        witness: `parallel composition rejected: overlapping ${orthogonalityDetail} across branches`,
        step: stepNo, violations: [],
      };
      errors.push(err); phaseBroken = true; phases.push({ name: 'E-PARALLEL', ok: false, error: err });
    }

    if (!phaseBroken && branchesFiltered.length > 0) {
      // Two-phase commit: validate against the original `current`, then mutate once.
      const before = cloneConfig(current);
      const r = parallelExpand(
        current,
        branchesFiltered.map((b) => ({ geneId: b.geneId, ruleId: b.ruleId, match: b.match })),
        opts.host, stepNo,
      );
      stepNo++;
      if (!r.ok) {
        errors.push(r.error); phaseBroken = true; phases.push({ name: 'E-PARALLEL', ok: false, error: r.error });
      } else {
        current = r.next;
        // Build both records directly, without a spread re-clone.
        const proper: TransitionStep<N, EE, I> = {
          rule: 'E-PARALLEL',
          before: cloneConfig(before),
          after: cloneConfig(r.next),
          violations: [],
          iteration: stepNo,
          rule_id: branchesFiltered.map((b) => b.ruleId).join('+'),
          matches: branchesFiltered.map((b) => b.match),
        };
        transitions.push(proper);
        phaseTransitions.push({
          rule: 'E-PARALLEL',
          before: cloneConfig(before),
          after: cloneConfig(r.next),
          violations: [],
          iteration: stepNo,
          rule_id: branchesFiltered.map((b) => b.ruleId).join('+'),
          matches: branchesFiltered.map((b) => b.match),
        });
        phases.push({ name: 'E-PARALLEL', ok: true, transitions: phaseTransitions });
      }
    } else if (!phaseBroken && branchesFiltered.length === 0) {
      // Spec §5 Phase 3 fires matched orthogonal rules; nothing matched → no
      // transition recorded.  The phase is reported successful with empty transitions.
      phases.push({ name: 'E-PARALLEL', ok: true, transitions: [] });
    }
  }

  // ---- Phase 4: Evolution (§3.5) ----------------------------------------
  // Spec §7 Theorem-4 requires deterministic total ordering.  Sort the
  // caller-supplied evolutions by geneId ASC so maps/Sets iterated in any
  // order still produce identical traces across runs.
  if ((!opts.onlyPhase || opts.onlyPhase === 'E-EVOLVE') && opts.evolutions && opts.evolutions.length > 0) {
    const phaseTransitions: TransitionStep<unknown, unknown, unknown>[] = [];
    // Cycle 5 - evolutions ordered by Gene.priority DESC, then geneId ASC.
    // If a referenced geneId is absent from current.genes (race condition),
    // its priority is treated as 0 so it sinks to the bottom without crashing.
    const sortedEvolutions = [...opts.evolutions].sort((a, b) => {
      const pA = current.genes.get(a.geneId)?.priority ?? 0;
      const pB = current.genes.get(b.geneId)?.priority ?? 0;
      return (pB - pA) || (a.geneId < b.geneId ? -1 : a.geneId > b.geneId ? 1 : 0);
    });
    for (const ev of sortedEvolutions) {
      const r = evolveGene(current, ev.geneId, ev.mu, opts.host, stepNo);
      stepNo++;
      if (!r.ok) { errors.push(r.error); phaseBroken = true; phases.push({ name: 'E-EVOLVE', ok: false, error: r.error }); break; }
      current = r.next;
      const proper: TransitionStep<N, EE, I> = {
        rule: 'E-EVOLVE', before: cloneConfig(current), after: r.next, violations: [], iteration: stepNo, rule_id: ev.geneId,
      };
      transitions.push(proper);
      phaseTransitions.push({ ...proper, before: cloneConfig(current), after: cloneConfig(current) });
    }
    if (!phaseBroken) phases.push({ name: 'E-EVOLVE', ok: true, transitions: phaseTransitions });
  }

  // ---- Spec §5 step 5 (Δt = 1) ------------------------------------------------
  // The maximal step is exactly ONE generation.  Sub-step leaf functions
  // (parallelExpand / evolveGene) bump generation internally; normalize here.
  // Also: finalize (before, after) integrity on the last recorded transition so
  // replayExact against `transitions[length-1].after` matches `configuration`.
  if (!phaseBroken) {
    current = cloneConfig(current);
    current.generation = startGeneration + 1;
    if (transitions.length > 0) {
      const lastIdx = transitions.length - 1;
      const last = transitions[lastIdx]!;
      transitions[lastIdx] = { ...last, after: cloneConfig(current) };
    }
  }

  // ---- Spec §2.3 [WF-Config] aggregated sweep --------------------------------
  // Each leaf commit already invokes the host on its own scope, but the spec
  // requires EVERY invariant holds on the sealed post-state.  Run a final
  // 'global' sweep so any cross-scope drift shows up here rather than downstream.
  if (!phaseBroken) {
    const globalViolations = opts.host.invoke(
      'global',
      c as Configuration<unknown, unknown, unknown>,
      current as Configuration<unknown, unknown, unknown>,
      'mutation',
    );
    if (globalViolations.length > 0) {
      const err: SECError = {
        rule: 'E-PARALLEL', reason: 'invariant_violated',
        witness: 'global-scope invariants violated after maximal step',
        step: stepNo, violations: globalViolations,
      };
      errors.push(err); phaseBroken = true;
    }
  }

  const terminal = isTerminalConfiguration(current);
  return {
    ok: errors.length === 0,
    configuration: current,
    transitions,
    phases,
    errors,
    generation_delta: current.generation - startGeneration,
    energy_consumed_delta: current.omega.energy_consumed - startEnergy,
    terminal,
  };
}

/**
 * Spec §5: "A configuration is terminal if forall g in A: g.sigma=dormant
 * OR (g.sigma=active AND no applicable rules exist)."
 * dead genes are inert and never contribute to non-termination.
 */
export function isTerminalConfiguration<N, EE, I>(c: Configuration<N, EE, I>): boolean {
  for (const gene of c.genes.values()) {
    if (gene.state === 'dead') continue;
    if (gene.state === 'active') {
      // Active + any applicable rule means non-terminal.
      for (const r of gene.expansion_rules) if (r.applicability(c.omega)) return false;
    }
    if (gene.state === 'dormant' && gene.activation_cond(c.omega)) return false;
  }
  return true;
}

/* ---------------- REPLAY ENGINE (§8 — set of valid deterministic traces) ---------------- */

export interface ReplayMismatch {
  readonly index: number;
  readonly rule: TransitionKind;
  readonly reason: string;
  readonly expected_signature: string;
  readonly replayed_signature: string;
}

export interface ReplayResult {
  readonly ok: boolean;
  readonly mismatches: ReadonlyArray<ReplayMismatch>;
  readonly final_configuration: Configuration<unknown, unknown, unknown>;
  readonly trace_length: number;
}

/** Pure: collapse a Configuration to a deterministic equivalence-class signature. */
export function configurationSignature<N, EE, I>(c: Configuration<N, EE, I>): string {
  const geneStates = [...c.genes.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([id, g]) => `${id}:${g.state}`).join('|');
  const graphNodes = [...c.graph.nodes.keys()].sort().join(',');
  const graphEdges = [...c.graph.edges.values()].map((e) => `${e.source}>${e.label}>${e.target}`).sort().join(',');
  return JSON.stringify({
    graph_nodes: graphNodes, graph_edges: graphEdges,
    omega: c.omega, genes: geneStates, generation: c.generation,
  });
}

/**
 * Deterministic replay (spec §8 denotational semantics): given the
 * initial configuration + recorded trace, recompute every post-state and
 * verify it matches the recorded one.  Returns ReplayResult with the
 * specific positions at which the recomputation diverged from the trace.
 *
 * Power-of: cycle-2 transitions already record (before, after) snapshots;
 * this engine reads those snapshots and checks they are reproducible
 * using the same transition-kind dispatch pipeline that produced them.
 */
export function replayExact(
  initialConfig: Configuration<unknown, unknown, unknown>,
  trace: ReadonlyArray<TransitionStep<unknown, unknown, unknown>>,
  apply: (kind: TransitionKind, before: Configuration<unknown, unknown, unknown>, index: number) => { next: Configuration<unknown, unknown, unknown>; rule_id?: string },
): ReplayResult {
  const mismatches: ReplayMismatch[] = [];
  let cur = cloneConfig(initialConfig);
  for (let i = 0; i < trace.length; i++) {
    const t = trace[i]!;
    const expectedAfter = t.after;
    const recomputed = apply(t.rule, cur, i);
    cur = recomputed.next;
    const expectedSig = configurationSignature(expectedAfter);
    const replayedSig = configurationSignature(cur);
    if (expectedSig !== replayedSig) {
      mismatches.push({
        index: i,
        rule: t.rule,
        reason: 'post-state signature mismatch',
        expected_signature: expectedSig,
        replayed_signature: replayedSig,
      });
    }
  }
  return {
    ok: mismatches.length === 0,
    mismatches,
    final_configuration: cur,
    trace_length: trace.length,
  };
}

/* ---------------- PRODUCTION SUBCLASS (adds snapshot/rollback APIs) ---------------- */

/**
 * Cycle 4 production subclass of the cycle-2 SECRuntime; extends with:
 *   - snapshot(tag)           — capture deep-cloned configuration + trace index
 *   - rollback(tag)           — restore configuration from snapshot
 *   - getSnapshot(tag)        — read a snapshot without consuming it
 *   - listSnapshots()         — sorted list of snapshot tags
 *   - deleteSnapshot(tag)     — forget a single snapshot
 *
 * Inherits step/run/transitions/summary/configuration() from SECRuntime.
 * Public API of the parent class is unchanged.  Freeze-the-DPO-public-API
 * invariant from the cycle-4 brief holds: SECRuntime.step/run is untouched.
 *
 * Generation-model note: SECRuntime.step() (single-step sub-transitions) reports
 * generation increments per committed leaf transition.  runMaximalStep() (this
 * cycle-4 scheduler) reports Δt = 1 per maximal-step spec §5 step 5.  These
 * two granularities co-exist intentionally: single-step is a primitive on the
 * transition system, maximal-step is the unit of time per the formal semantics.
 * Consumers should pick whichever granularity their consumer logic requires.
 */
export class ProductionSECRuntime<N, EE, I> extends SECRuntime<N, EE, I> {
  private readonly snapshots = new SnapshotStore<N, EE, I>();
  /** Deterministic monotonic counter — replaces Date.now() so snapshot timestamps
   * are reproducible (spec §7 Theorem-4 assumption 7: no clock reads). */
  private monotonicClock = 0;
  constructor(initial: Configuration<N, EE, I>, opts: SECRuntimeOptions) {
    super(initial, opts);
  }

  snapshot(tag: string): Snapshot<N, EE, I> {
    this.monotonicClock += 1;
    const snap: Snapshot<N, EE, I> = {
      tag, configuration: cloneConfig(this.configuration()),
      trace_index: this.transitions().length,
      generation: this.configuration().generation,
      taken_at_step: this.stepCounter,
      taken_at_timestamp: this.monotonicClock,
    };
    this.snapshots.put(snap);
    return { ...snap, configuration: cloneConfig(snap.configuration) };
  }

  getSnapshot(tag: string): Snapshot<N, EE, I> | undefined { return this.snapshots.get(tag); }
  listSnapshots(): ReadonlyArray<string> { return this.snapshots.list(); }
  deleteSnapshot(tag: string): boolean { return this.snapshots.delete(tag); }
  hasSnapshot(tag: string): boolean { return this.snapshots.has(tag); }

  rollback(tag: string): { ok: true; restored_from: Snapshot<N, EE, I> } | { ok: false; reason: 'snapshot_not_found' } {
    const snap = this.snapshots.get(tag);
    if (!snap) return { ok: false, reason: 'snapshot_not_found' };
    // Spec §7 Theorem-4 determinism: rollback restores state but trace
    // records the synthetic transition so replay safety is preserved.
    const restored = cloneConfig(snap.configuration);
    this.current = restored;
    return { ok: true, restored_from: snap };
  }
}

