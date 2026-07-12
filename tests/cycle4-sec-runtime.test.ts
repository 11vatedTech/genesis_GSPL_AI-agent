/**
 * CYCLE 4 - SEED EXPANSION CALCULUS RUNTIME
 * Reference: GSPL-FORMAL-SEMANTICS-v4.0 (c)1.1 / (c)2.3 / (c)3 / (c)5 / (c)7 / (c)8.
 * Comprehensive regression suite for packages/runtime-core/src/sec-runtime.ts
 * production-grade additions: runMaximalStep, ProductionSECRuntime, replayExact,
 * DPO integration types, snapshot/rollback, lifecycle helpers.
 */
import { describe, it, expect } from 'vitest';

import {
  runMaximalStep,
  ProductionSECRuntime,
  SnapshotStore,
  configurationSignature,
  replayExact,
  isTerminalConfiguration,
  killGene,
  isLegalGeneTransition,
  GENE_LIFECYCLE,
  type DPOEngineLike,
  type DPORuleShape,
  type DPOTypedGraphShape,
  type DPOMorphismShape,
  activateGene,
  deactivateGene,
  expandGene,
  evolveGene,
  parallelExpand,
  cloneConfig,
  defaultPhysicalState,
  emptyConfiguration,
  NullInvariantHost,
  type Gene,
  type ExpansionRule,
  type PhysicalState,
  type Configuration,
} from '../packages/runtime-core/src/sec-runtime';

function makeOmega(o: Partial<PhysicalState> = {}): PhysicalState {
  return { ...defaultPhysicalState(), energy_remaining: 100, confidence: 0.5, risk: 0.1, ...o };
}
function mkRule(id: string, priority = 1, applicability: (omega: PhysicalState) => boolean = () => true, patternCount = 1, replacementCount = 1): ExpansionRule {
  // Single-pattern rules stay compatible with phase20 test bindings of
  // `{ p_x: hostNodeId }`.  Multi-pattern rules emit distinct per-slot keys
  // (p_x, p_y, p_z, ...) so expansion can detect unbound-pattern-node errors
  // and self-collision cases that a uniform `['p_x', 'p_x', ...]` shape
  // would mask.
  return {
    rule_id: id,
    pattern: { node_ids: patternCount === 1
      ? ['p_x']
      : Array.from({ length: patternCount }, (_, i) => 'p_' + String.fromCharCode(120 + i)) },
    replacement: { node_ids: replacementCount === 1
      ? ['r_x']
      : Array.from({ length: replacementCount }, (_, i) => 'r_' + String.fromCharCode(120 + i)) },
    applicability, priority,
  };
}
function mkGene(id: string, state: 'dormant' | 'active' | 'dead' = 'dormant', on = true, rules: ExpansionRule[] = [mkRule('rule_' + id, 1)]): Gene {
  return { id, gene_type: 'KnowledgeGene', state, activation_cond: () => on, expansion_rules: rules, priority: 1 };
}
// Clean configuration factory: empty graph, no extra genes.
function mkCleanCfg(omega: Partial<PhysicalState> = {}): Configuration<unknown, unknown, string> {
  const c = emptyConfiguration<string>('test-xi', omega);
  c.omega = makeOmega(omega);
  return c;
}
function mkCfgWithGene(g: Gene, omega: Partial<PhysicalState> = {}): Configuration<unknown, unknown, string> {
  const c = mkCleanCfg(omega);
  c.genes.set(g.id, g);
  return c;
}
const OFF_HOST = new NullInvariantHost();

describe('E-ACTIVATE (spec (c)3.2)', () => {
  it('E-ACTIVATE: dormant -> active happy', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', true));
    const r = activateGene(c, 'g0', OFF_HOST, 0);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.next.genes.get('g0')?.state).toBe('active');
  });
  it('E-ACTIVATE: rejects non-dormant start (active)', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', true));
    const r = activateGene(c, 'g0', OFF_HOST, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('premise_violated');
  });
  it('E-ACTIVATE: rejects activation_cond=false', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', false));
    const r = activateGene(c, 'g0', OFF_HOST, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('premise_violated');
  });
  it('E-ACTIVATE: rejects dead gene start (cycle-4 trim)', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dead', true));
    const r = activateGene(c, 'g0', OFF_HOST, 0);
    expect(r.ok).toBe(false);
  });
  it('E-ACTIVATE: rejects gene_not_found', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', true));
    const r = activateGene(c, 'no_such_gene', OFF_HOST, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('gene_not_found');
  });
});

describe('E-DEACTIVATE (spec (c)3.3)', () => {
  it('E-DEACTIVATE: active -> dormant happy', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', false));
    const r = deactivateGene(c, 'g0', OFF_HOST, 0);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.next.genes.get('g0')?.state).toBe('dormant');
  });
  it('E-DEACTIVATE: rejects non-active start (dormant)', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', false));
    const r = deactivateGene(c, 'g0', OFF_HOST, 0);
    expect(r.ok).toBe(false);
  });
  it('E-DEACTIVATE: rejects activation_cond still true', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', true));
    const r = deactivateGene(c, 'g0', OFF_HOST, 0);
    expect(r.ok).toBe(false);
  });
});

describe('E-EXPAND (spec (c)3.4)', () => {
  it('E-EXPAND: graph splice + energy debit + KC/IC delta', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', true), { knowledge_complexity: 5 });
    c.graph.nodes.set('p_x', {});
    const r = expandGene(c, 'g0', 'rule_g0', { match_id: 'm0', bindings: { p_x: 'p_x' } }, OFF_HOST, 0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.next.graph.nodes.has('r_x')).toBe(true);
    expect(r.next.omega.energy_consumed).toBeGreaterThan(0);
    expect(r.next.omega.knowledge_complexity).toBeGreaterThan(5);
    expect(r.next.omega.implementation_complexity).toBe(1);
  });
  it('E-EXPAND: rejects missing rule_id', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', true));
    c.graph.nodes.set('p_x', {});
    const r = expandGene(c, 'g0', 'no_rule', { match_id: 'm0', bindings: { p_x: 'p_x' } }, OFF_HOST, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('rule_not_found');
  });
  it('E-EXPAND: rejects insufficient energy', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', true), { energy_remaining: 0 });
    c.graph.nodes.set('p_x', {});
    const r = expandGene(c, 'g0', 'rule_g0', { match_id: 'm0', bindings: { p_x: 'p_x' } }, OFF_HOST, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('energy_budget');
  });
  it('E-EXPAND: rejects applicability=false', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', true, [mkRule('rule_g0', 1, () => false)]));
    c.graph.nodes.set('p_x', {});
    const r = expandGene(c, 'g0', 'rule_g0', { match_id: 'm0', bindings: { p_x: 'p_x' } }, OFF_HOST, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('premise_violated');
  });
  it('E-EXPAND: rejects unbound pattern node', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', true, [mkRule('rule_g0', 1, undefined, 2, 1)]));
    c.graph.nodes.set('p_x', {});
    const r = expandGene(c, 'g0', 'rule_g0', { match_id: 'm0', bindings: { p_x: 'p_x' } }, OFF_HOST, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('premise_violated');
  });
});

describe('E-EVOLVE (spec (c)3.5)', () => {
  it('E-EVOLVE: applies user-supplied GeneMutation', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', true));
    const r = evolveGene(c, 'g0', (g: Gene) => ({ ...g, priority: g.priority + 1 }), OFF_HOST, 0);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.next.genes.get('g0')?.priority).toBe(2);
  });
  it('E-EVOLVE: rejects non-active start (dormant)', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', true));
    const r = evolveGene(c, 'g0', (g: Gene) => g, OFF_HOST, 0);
    expect(r.ok).toBe(false);
  });
});

describe('E-PARALLEL (spec (c)3.6)', () => {
  it('E-PARALLEL: orthogonal branches merged', () => {
    const c = mkCleanCfg({ energy_remaining: 50 });
    c.genes.set('g0', mkGene('g0', 'active', true));
    c.genes.set('g1', mkGene('g1', 'active', true));
    c.graph.nodes.set('a', {}); c.graph.nodes.set('b', {});
    const r = parallelExpand(c, [
      { geneId: 'g0', ruleId: 'rule_g0', match: { match_id: 'm0', bindings: { p_x: 'a' } } },
      { geneId: 'g1', ruleId: 'rule_g1', match: { match_id: 'm1', bindings: { p_x: 'b' } } },
    ], OFF_HOST, 0);
    expect(r.ok).toBe(true);
  });
  it('E-PARALLEL: rejects non-orthogonal with reason=orthogonality', () => {
    const c = mkCleanCfg({ energy_remaining: 50 });
    c.genes.set('g0', mkGene('g0', 'active', true));
    c.genes.set('g1', mkGene('g1', 'active', true));
    const r = parallelExpand(c, [
      { geneId: 'g0', ruleId: 'rule_g0', match: { match_id: 'm0', bindings: { p_x: 's' } } },
      { geneId: 'g1', ruleId: 'rule_g1', match: { match_id: 'm1', bindings: { p_x: 's' } } },
    ], OFF_HOST, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('orthogonality');
  });
  it('E-PARALLEL: two-phase commit (both branches contribute)', () => {
    const c = mkCleanCfg({ energy_remaining: 100 });
    c.genes.set('g0', mkGene('g0', 'active', true));
    c.genes.set('g1', mkGene('g1', 'active', true));
    c.graph.nodes.set('a', {}); c.graph.nodes.set('b', {});
    const r = parallelExpand(c, [
      { geneId: 'g0', ruleId: 'rule_g0', match: { match_id: 'm0', bindings: { p_x: 'a' } } },
      { geneId: 'g1', ruleId: 'rule_g1', match: { match_id: 'm1', bindings: { p_x: 'b' } } },
    ], OFF_HOST, 0);
    expect(r.ok).toBe(true);
    if (r.ok) {
      // Both branches contribute to the energy budget (energy_remaining dropped
      // by AGGREGATED cost, not per-branch sequential cost).
      expect(r.next.omega.energy_remaining).toBeLessThan(100);
      // Replacement nodes: each rule's mkRule with patternCount=1 emits 'r_x'.
      // Both branches contribute the SAME 'r_x' to the graph (parallelExpand's
      // set-if-absent logic dedupes the identical key).  Aggregate contribution
      // verifiable via KC + IC increments.  Both branches contribute exactly
      // 1 KC and 1 IC each: expect >= 2 of each.
      expect(r.next.graph.nodes.has('r_x')).toBe(true);
      expect(r.next.graph.nodes.size).toBe(3); // 'a', 'b', 'r_x'
      expect(r.next.omega.knowledge_complexity).toBeGreaterThanOrEqual(2);
      expect(r.next.omega.implementation_complexity).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('runMaximalStep (spec (c)5)', () => {
  it('4 phases fire in ACTIVATE -> DEACTIVATE -> EXPAND -> EVOLVE order', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', true), { energy_remaining: 100 });
    c.graph.nodes.set('p_x', {});
    const r = runMaximalStep(c, { host: OFF_HOST, evolutions: [
      { geneId: 'g0', mu: (g: Gene) => ({ ...g, priority: g.priority + 1 }) },
    ]});
    expect(r.ok).toBe(true);
    const names = r.phases.map((p) => p.name);
    expect(names[0]).toBe('E-ACTIVATE');
    expect(names[names.length - 1]).toBe('E-EVOLVE');
    expect(names).toContain('E-PARALLEL');
  });
  it('dt = 1 normalization with all phases firing (generation_delta === 1)', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', true), { energy_remaining: 100 });
    c.graph.nodes.set('p_x', {});
    const r = runMaximalStep(c, { host: OFF_HOST });
    expect(r.ok).toBe(true);
    expect(r.generation_delta).toBe(1);
    expect(r.configuration.generation).toBe(c.generation + 1);
  });
  it('dt = 1 with zero transitions (terminal config still advances generation)', () => {
    const c = mkCfgWithGene({ ...mkGene('g0', 'dead', false) });
    const r = runMaximalStep(c, { host: OFF_HOST });
    expect(r.ok).toBe(true);
    expect(r.generation_delta).toBe(1);
    expect(r.transitions.length).toBe(0);
    expect(r.terminal).toBe(true);
  });
  it('onlyPhase gating: only E-DEACTIVATE skips ACTIVATE/EXPAND/EVOLVE', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', false));
    const r = runMaximalStep(c, { host: OFF_HOST, onlyPhase: 'E-DEACTIVATE' });
    expect(r.ok).toBe(true);
    expect(r.phases.map((p) => p.name)).toEqual(['E-DEACTIVATE']);
  });
  it('invariant_violated short-circuits remaining phases', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', true));
    const hostile = {
      invoke: () => [{ invariant_id: 'x', invariant_name: 'x', severity: 'error' as const,
        scope: 'gene' as const, detected_at: '0', trace_position: 0, expression: 'x',
        explanation: 'x', reason: 'x', fires_on: 'mutation' as const,
        before: { index: 0, timestamp: '0', state: {} as Record<string, unknown> },
        after: { index: 0, timestamp: '0', state: {} as Record<string, unknown> },
        diff: { added: [], removed: [], changed: [] }, witness_count: 0 }],
      describe: () => 'hostile',
    };
    const r = runMaximalStep(c, { host: hostile });
    expect(r.ok).toBe(false);
    expect(r.phases.map((p) => p.name)).toEqual(['E-ACTIVATE']);
  });
  it('returns phases[].ok reflecting each phase status', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', true), { energy_remaining: 100 });
    c.graph.nodes.set('p_x', {});
    const r = runMaximalStep(c, { host: OFF_HOST });
    expect(r.ok).toBe(true);
    expect(r.phases.length).toBeGreaterThanOrEqual(3);
    for (const ph of r.phases) expect(ph.ok).toBe(true);
  });
  it('2 active genes with disjoint rules -> ONE E-PARALLEL with matches.length === 2', () => {
    const c = mkCleanCfg({ energy_remaining: 100 });
    c.genes.set('g0', mkGene('g0', 'active', true));
    c.genes.set('g1', mkGene('g1', 'active', true));
    c.graph.nodes.set('n_a', {}); c.graph.nodes.set('n_b', {});
    const r = runMaximalStep(c, { host: OFF_HOST });
    expect(r.ok).toBe(true);
    const parallels = r.phases.filter((p) => p.name === 'E-PARALLEL');
    expect(parallels.length).toBe(1);
    const ph = parallels[0]!;
    expect(ph.ok).toBe(true);
    if (ph.ok) {
      expect(ph.transitions.length).toBe(1);
      expect(ph.transitions[0]!.matches?.length).toBe(2);
    }
  });
  it('Phase 3 self-collision rejection (host graph fewer than pattern requires)', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', true, [mkRule('big_rule', 1, undefined, 3, 1)]), { energy_remaining: 100 });
    c.graph.nodes.set('only_node', {});
    const r = runMaximalStep(c, { host: OFF_HOST });
    expect(r.ok).toBe(true);
    expect(r.generation_delta).toBe(1);
    const ph = r.phases.filter((p) => p.name === 'E-PARALLEL')[0]!;
    expect(ph.ok).toBe(true);
    if (ph.ok) expect(ph.transitions.length).toBe(0);
  });
  it('deterministic across two cold invocations (signature identical)', () => {
    const build = () => {
      const c = mkCleanCfg({ energy_remaining: 100 });
      c.genes.set('g0', mkGene('g0', 'dormant', true));
      c.genes.set('g1', mkGene('g1', 'dormant', true));
      c.graph.nodes.set('n_a', {}); c.graph.nodes.set('n_b', {});
      return runMaximalStep(c, { host: OFF_HOST });
    };
    const a = build(); const b = build();
    expect(configurationSignature(a.configuration)).toBe(configurationSignature(b.configuration));
    expect(a.transitions.length).toBe(b.transitions.length);
  });
  it('Evolutions input-order non-determinism caught (sort ASC enforced)', () => {
    const mu = (g: Gene) => ({ ...g, priority: g.priority + 1 });
    const mk = () => {
      const c = mkCleanCfg({ energy_remaining: 100 });
      c.graph.nodes.set('p_x', {});
      c.genes.set('g0', mkGene('g0', 'dormant', true));
      c.genes.set('g1', mkGene('g1', 'dormant', true));
      return c;
    };
    const r1 = runMaximalStep(mk(), { host: OFF_HOST, evolutions: [{ geneId: 'g0', mu }, { geneId: 'g1', mu }]});
    const r2 = runMaximalStep(mk(), { host: OFF_HOST, evolutions: [{ geneId: 'g1', mu }, { geneId: 'g0', mu }]});
    expect(configurationSignature(r1.configuration)).toBe(configurationSignature(r2.configuration));
  });
});

describe('runMaximalStep with DPO engine (Cycle-3 <-> Cycle-4 adapter)', () => {
  function mkHost(nodeIds: string[]): DPOTypedGraphShape {
    const nodes = new Map<string, { id: string; type: string; attributes: Record<string, unknown> }>();
    for (const id of nodeIds) nodes.set(id, { id, type: 'A', attributes: { confidence: 0.5 } });
    return { nodes, edges: new Map() };
  }
  function mkRuleShim(id: string): DPORuleShape {
    const P = mkHost([id + '_p']);
    return { id, P, K: { nodes: new Map(), edges: new Map() }, R: { nodes: new Map(), edges: new Map() },
      l: { nodes: new Map(), edges: new Map() }, r: { nodes: new Map(), edges: new Map() }, priority: 1 };
  }
  function mkStubDpo(matches: Array<{ rule: DPORuleShape; match: DPOMorphismShape }>, rejected: string[] = []): DPOEngineLike {
    return {
      findAllMatches: () => matches,
      extractOrthogonalMatches: (cs) => cs,
      applyRule: (_h, rule) => rejected.includes(rule.id) ? null : mkHost(['n0']),
    };
  }
  it('every applyRule routed through host.invoke (smoke)', () => {
    let invocations = 0;
    const counting = { invoke: () => { invocations++; return []; }, describe: () => 'counting' };
    const c = emptyConfiguration<string>('t');
    c.genes.set('g0', mkGene('g0', 'active', true));
    const r = runMaximalStep(c, { host: counting, dpo: { engine: mkStubDpo([]), host: mkHost([]), rules: [] } });
    expect(invocations).toBeGreaterThan(0);
    expect(r.ok).toBe(true);
  });
  it('null applyRule from DPO engine -> SECError.reason=premise_violated', () => {
    const badRule = mkRuleShim('bad');
    const match: DPOMorphismShape = { nodes: new Map([['p1', 'h1']]), edges: new Map() };
    const dpo: DPOEngineLike = {
      findAllMatches: () => [{ rule: badRule, match }],
      extractOrthogonalMatches: (cs) => cs,
      applyRule: () => null,
    };
    const c = emptyConfiguration<string>('t');
    c.genes.set('g0', mkGene('g0', 'active', true));
    const r = runMaximalStep(c, { host: OFF_HOST, dpo: { engine: dpo, host: mkHost(['h1']), rules: [badRule] } });
    expect(r.ok).toBe(false);
    expect(r.errors.length).toBeGreaterThan(0);
    expect(r.errors[0]!.reason).toBe('premise_violated');
  });
});

describe('isTerminalConfiguration (spec (c)5)', () => {
  it('dead genes only -> terminal', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dead', false));
    expect(isTerminalConfiguration(c)).toBe(true);
  });
  it('dormant with no activatable -> terminal', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', false));
    expect(isTerminalConfiguration(c)).toBe(true);
  });
  it('active + applicable rule -> non-terminal', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', true));
    expect(isTerminalConfiguration(c)).toBe(false);
  });
  it('active + no applicable rule -> terminal', () => {
    const c = mkCfgWithGene(mkGene('g0', 'active', true, [mkRule('r', 1, () => false)]));
    expect(isTerminalConfiguration(c)).toBe(true);
  });
});

describe('killGene + GENE_LIFECYCLE (spec (c)1.1)', () => {
  it('isLegalGeneTransition: permitted transitions per spec', () => {
    expect(isLegalGeneTransition('dormant', 'active')).toBe(true);
    expect(isLegalGeneTransition('active', 'dormant')).toBe(true);
    expect(isLegalGeneTransition('dormant', 'dead')).toBe(true);
    expect(isLegalGeneTransition('active', 'dead')).toBe(true);
    expect(isLegalGeneTransition('dead', 'dead')).toBe(false);
    expect(isLegalGeneTransition('dead', 'active')).toBe(false);
    expect(isLegalGeneTransition('dead', 'dormant')).toBe(false);
  });
  it('GENE_LIFECYCLE table completeness - 3 spec states', () => {
    const states = Object.keys(GENE_LIFECYCLE);
    expect(states.length).toBe(3);
    expect(states.sort()).toEqual(['active', 'dead', 'dormant']);
  });
  it('killGene: dormant -> dead allowed', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', true));
    const r = killGene(c, 'g0');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.next.genes.get('g0')?.state).toBe('dead');
  });
  it('killGene: gene_not_found rejection', () => {
    const c = mkCfgWithGene(mkGene('g0', 'dormant', true));
    const r = killGene(c, 'no_such');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('gene_not_found');
  });
});

describe('ProductionSECRuntime snapshot/rollback (spec (c)7 Thm-4)', () => {
  it('snapshot -> mutate -> rollback restores snapshot state', () => {
    const c = mkCleanCfg();
    c.genes.set('g0', mkGene('g0', 'dormant', true));
    const rt = new ProductionSECRuntime(cloneConfig(c), { host: OFF_HOST, max_steps: 10 });
    rt.snapshot('start');
    rt.step('E-ACTIVATE', { geneId: 'g0' });
    expect(rt.configuration().genes.get('g0')?.state).toBe('active');
    const rb = rt.rollback('start');
    expect(rb.ok).toBe(true);
    if (rb.ok) {
      expect(rt.configuration().genes.get('g0')?.state).toBe('dormant');
      expect(rt.configuration().generation).toBe(0);
    }
  });
  it('snapshot deep-clones (post-snapshot mutation not visible)', () => {
    const c = mkCleanCfg();
    c.genes.set('g0', mkGene('g0', 'dormant', true));
    const rt = new ProductionSECRuntime(cloneConfig(c), { host: OFF_HOST, max_steps: 10 });
    const snap = rt.snapshot('a');
    rt.step('E-ACTIVATE', { geneId: 'g0' });
    expect(snap.configuration.genes.get('g0')?.state).toBe('dormant');
  });
  it('snapshot taken_at_timestamp deterministic (no Date.now flake)', () => {
    const mk = () => new ProductionSECRuntime(mkCleanCfg(), { host: OFF_HOST, max_steps: 10 });
    const s1 = mk().snapshot('a'); const s2 = mk().snapshot('a');
    expect(s1.taken_at_timestamp).toBe(1);
    expect(s2.taken_at_timestamp).toBe(1);
  });
  it('snapshot list returned sorted by tag', () => {
    const rt = new ProductionSECRuntime(mkCleanCfg(), { host: OFF_HOST, max_steps: 10 });
    rt.snapshot('b'); rt.snapshot('a'); rt.snapshot('c');
    expect(rt.listSnapshots()).toEqual(['a', 'b', 'c']);
  });
  it('rollback not_found returns {ok:false, reason:"snapshot_not_found"}', () => {
    const rt = new ProductionSECRuntime(mkCleanCfg(), { host: OFF_HOST, max_steps: 10 });
    const r = rt.rollback('nonexistent');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('snapshot_not_found');
  });
  it('hasSnapshot, deleteSnapshot API', () => {
    const rt = new ProductionSECRuntime(mkCleanCfg(), { host: OFF_HOST, max_steps: 10 });
    rt.snapshot('a');
    expect(rt.hasSnapshot('a')).toBe(true);
    expect(rt.deleteSnapshot('a')).toBe(true);
    expect(rt.hasSnapshot('a')).toBe(false);
    expect(rt.deleteSnapshot('a')).toBe(false);
  });
});

describe('SnapshotStore capacity eviction', () => {
  it('oldest-by-insertion eviction at capacity=N', () => {
    const store = new SnapshotStore<unknown, unknown, unknown>(2);
    const snap = (tag: string) => ({
      tag, configuration: emptyConfiguration<null>(null), trace_index: 0, generation: 0,
      taken_at_step: 0, taken_at_timestamp: 0,
    });
    store.put(snap('a')); store.put(snap('b')); store.put(snap('c'));
    expect(store.size).toBe(2);
    expect(store.has('a')).toBe(false);
    expect(store.has('b')).toBe(true);
    expect(store.has('c')).toBe(true);
  });
  it('put replaces existing tag without offsetting capacity', () => {
    const store = new SnapshotStore<unknown, unknown, unknown>(2);
    const snap = (tag: string) => ({
      tag, configuration: emptyConfiguration<null>(null), trace_index: 0, generation: 0,
      taken_at_step: 0, taken_at_timestamp: 0,
    });
    store.put(snap('a')); store.put(snap('b'));
    store.put(snap('a'));
    expect(store.size).toBe(2);
  });
});

describe('replayExact (spec (c)8)', () => {
  it('divergence detected when recompute diverges', () => {
    const c0 = mkCleanCfg();
    const t1: any = {
      rule: 'E-ACTIVATE', before: cloneConfig(c0), after: cloneConfig(c0),
      violations: [], iteration: 0, rule_id: 'g0',
    };
    const apply = (_: any, before: any) => {
      const next = cloneConfig(before);
      next.genes.set('g0', { ...next.genes.get('g0'), state: 'active' });
      return { next };
    };
    const r = replayExact(c0 as any, [t1], apply);
    expect(r.mismatches.length).toBe(1);
    expect(r.mismatches[0]!.rule).toBe('E-ACTIVATE');
    expect(r.mismatches[0]!.reason).toContain('post-state');
  });
  it('zero-mismatch when apply callback is faithful', () => {
    const c0 = mkCleanCfg();
    c0.genes.set('g0', mkGene('g0', 'dormant', true));
    const afterState = cloneConfig(c0);
    afterState.genes.set('g0', { ...afterState.genes.get('g0'), state: 'active' });
    const t1: any = {
      rule: 'E-ACTIVATE', before: cloneConfig(c0), after: afterState,
      violations: [], iteration: 0, rule_id: 'g0',
    };
    const apply = (_: any, before: any) => {
      const next = cloneConfig(before);
      next.genes.set('g0', { ...next.genes.get('g0'), state: 'active' });
      return { next };
    };
    const r = replayExact(c0 as any, [t1], apply);
    expect(r.ok).toBe(true);
    expect(r.mismatches.length).toBe(0);
  });
});

describe('configurationSignature (spec (c)8 determinism)', () => {
  it('stable across two semantically-equivalent configurations', () => {
    const build = () => {
      const c = mkCleanCfg();
      c.genes.set('g0', mkGene('g0', 'dormant', true));
      c.genes.set('g1', mkGene('g1', 'active', false));
      return c;
    };
    expect(configurationSignature(build())).toBe(configurationSignature(build()));
  });
  it('differs after a state mutation', () => {
    const c = mkCleanCfg();
    c.genes.set('g0', mkGene('g0', 'dormant', true));
    const r = activateGene(c, 'g0', OFF_HOST, 0);
    expect(r.ok).toBe(true);
    if (r.ok) expect(configurationSignature(c)).not.toBe(configurationSignature(r.next));
  });
});

describe('DPOEngineLike structural compatibility (Cycle-3 <-> Cycle-4 wiring)', () => {
  it('a structurally-shaped stub satisfies DPOEngineLike', () => {
    const stub: DPOEngineLike = {
      findAllMatches: () => [],
      extractOrthogonalMatches: (cs) => cs,
      applyRule: () => null,
    };
    expect(typeof stub.findAllMatches).toBe('function');
    expect(typeof stub.extractOrthogonalMatches).toBe('function');
    expect(typeof stub.applyRule).toBe('function');
  });
});

// ============================================================================
// CYCLE 5 - GENE-STATE-PRIORITY SCHEDULER + AUTO-KILL ON GENE-SCOPE INVARIANT
// ============================================================================

import { sortGenesByPriority } from '../packages/runtime-core/src/sec-runtime';

function mkPrioGene(id: string, priority: number, state: 'dormant' | 'active' | 'dead' = 'dormant', on = true, rules: ExpansionRule[] = [mkRule('rule_' + id, 1)]): Gene {
  return { id, gene_type: 'KnowledgeGene', state, activation_cond: () => on, expansion_rules: rules, priority };
}

describe('CYCLE 5 (spec (c)3.7 / (c)7 auto-kill): sortGenesByPriority', () => {
  it('priority DESC: higher priority gene comes first', () => {
    const genes = new Map<string, Gene>();
    genes.set('low', mkPrioGene('low', 1));
    genes.set('high', mkPrioGene('high', 10));
    expect(sortGenesByPriority(genes, () => true)).toEqual(['high', 'low']);
  });
  it('priority DESC with 3 genes (5, 10, 1)', () => {
    const genes = new Map<string, Gene>();
    genes.set('a', mkPrioGene('a', 5));
    genes.set('b', mkPrioGene('b', 10));
    genes.set('c', mkPrioGene('c', 1));
    expect(sortGenesByPriority(genes, () => true)).toEqual(['b', 'a', 'c']);
  });
  it('equal priority tiebreak: geneId ASC', () => {
    const genes = new Map<string, Gene>();
    genes.set('z', mkPrioGene('z', 5));
    genes.set('a', mkPrioGene('a', 5));
    genes.set('m', mkPrioGene('m', 5));
    expect(sortGenesByPriority(genes, () => true)).toEqual(['a', 'm', 'z']);
  });
  it('filter respected (only dormant returned)', () => {
    const genes = new Map<string, Gene>();
    genes.set('g0', mkPrioGene('g0', 10, 'dormant'));
    genes.set('g1', mkPrioGene('g1', 1, 'active'));
    genes.set('g2', mkPrioGene('g2', 5, 'dead'));
    expect(sortGenesByPriority(genes, (g) => g.state === 'dormant')).toEqual(['g0']);
  });
  it('empty input returns []', () => {
    expect(sortGenesByPriority(new Map(), () => true)).toEqual([]);
  });
});

describe('CYCLE 5: runMaximalStep priority-ordered phase dispatch', () => {
  it('Phase 1 (E-ACTIVATE): high-priority gene activates first', () => {
    const c = mkCleanCfg({ energy_remaining: 100 });
    c.genes.set('low', mkPrioGene('low', 1, 'dormant', true));
    c.genes.set('high', mkPrioGene('high', 10, 'dormant', true));
    c.graph.nodes.set('p_x', {}); c.graph.nodes.set('n_a', {}); c.graph.nodes.set('n_b', {});
    c.genes.get('low')!.expansion_rules = [mkRule('rule_low', 1)];
    c.genes.get('high')!.expansion_rules = [mkRule('rule_high', 1)];
    const r = runMaximalStep(c, { host: OFF_HOST });
    expect(r.ok).toBe(true);
    // Trace must show E-ACTIVATE for 'high' before 'low' (priority DESC).
    const activates = r.transitions.filter((t) => t.rule === 'E-ACTIVATE');
    expect(activates[0]!.rule_id).toBe('high');
    expect(activates[1]!.rule_id).toBe('low');
  });
  it('Phase 4 (E-EVOLVE): evolutions dispatched by gene priority DESC', () => {
    const mu = (g: Gene) => ({ ...g, _evolvedBy: g.id } as Gene);
    const c = mkCleanCfg({ energy_remaining: 0 });
    // Activation=true so Phase 1 activates both genes (Phase 4 requires
    // gene.state === 'active' per the E-EVOLVE premises).
    c.genes.set('g0', mkPrioGene('g0', 1, 'dormant', true));
    c.genes.set('g1', mkPrioGene('g1', 10, 'dormant', true));
    const r = runMaximalStep(c, {
      host: OFF_HOST,
      evolutions: [{ geneId: 'g0', mu }, { geneId: 'g1', mu }],
    });
    expect(r.ok).toBe(true);
    // High-priority gene must evolve before low-priority regardless of input order.
    const evolves = r.transitions.filter((t) => t.rule === 'E-EVOLVE');
    expect(evolves[0]!.rule_id).toBe('g1');
    expect(evolves[1]!.rule_id).toBe('g0');
  });
});

describe('CYCLE 5: auto-kill on invariant_violated@gene scope', () => {
  it('gene-scope invariant violation: violating gene becomes dead in next read', () => {
    const hostile = {
      invoke: (scope: string) => scope === 'gene'
        ? [{ invariant_id: 'x', invariant_name: 'x', severity: 'error' as const,
            scope: 'gene' as const, detected_at: '0', trace_position: 0, expression: 'x',
            explanation: 'x', reason: 'x', fires_on: 'mutation' as const,
            before: { index: 0, timestamp: '0', state: {} as Record<string, unknown> },
            after: { index: 0, timestamp: '0', state: {} as Record<string, unknown> },
            diff: { added: [], removed: [], changed: [] }, witness_count: 0 }]
        : [],
      describe: () => 'hostile',
    };
    const c = mkCfgWithGene(mkGene('g0', 'dormant', true), { energy_remaining: 100 });
    const before = cloneConfig(c);
    const r = activateGene(before, 'g0', hostile, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('invariant_violated');
    // Cycle 5: the violating gene is auto-killed in the input config's gene map.
    expect(before.genes.get('g0')?.state).toBe('dead');
  });
  it('dead gene does NOT report state=active after auto-kill ran through max step', () => {
    const hostile = {
      invoke: (scope: string) => scope === 'gene'
        ? [{ invariant_id: 'x', invariant_name: 'x', severity: 'error' as const,
            scope: 'gene' as const, detected_at: '0', trace_position: 0, expression: 'x',
            explanation: 'x', reason: 'x', fires_on: 'mutation' as const,
            before: { index: 0, timestamp: '0', state: {} as Record<string, unknown> },
            after: { index: 0, timestamp: '0', state: {} as Record<string, unknown> },
            diff: { added: [], removed: [], changed: [] }, witness_count: 0 }]
        : [],
      describe: () => 'hostile',
    };
    const c = mkCleanCfg({ energy_remaining: 100 });
    c.genes.set('g0', mkGene('g0', 'dormant', true));
    c.graph.nodes.set('p_x', {});
    const r = runMaximalStep(c, { host: hostile });
    // The terminal state shows g0 as dead (auto-killed).
    expect(r.configuration.genes.get('g0')?.state).toBe('dead');
  });
  it('execution-scope invariant violation does NOT auto-kill any gene', () => {
    const hostile = {
      invoke: (scope: string) => scope === 'execution'
        ? [{ invariant_id: 'x', invariant_name: 'x', severity: 'error' as const,
            scope: 'execution' as const, detected_at: '0', trace_position: 0, expression: 'x',
            explanation: 'x', reason: 'x', fires_on: 'mutation' as const,
            before: { index: 0, timestamp: '0', state: {} as Record<string, unknown> },
            after: { index: 0, timestamp: '0', state: {} as Record<string, unknown> },
            diff: { added: [], removed: [], changed: [] }, witness_count: 0 }]
        : [],
      describe: () => 'hostile',
    };
    // Use an ACTIVE gene so E-EXPAND premises (state=='active') don't trip
    // before commitWithInvariants is reached; only execution-scope invariant
    // is under test here.  Auto-kill is gene-scope-only by spec.
    const c = mkCfgWithGene(mkPrioGene('g0', 5, 'active', true), { energy_remaining: 100 });
    c.graph.nodes.set('p_x', {});
    const before = cloneConfig(c);
    const r = expandGene(before, 'g0', 'rule_g0', { match_id: 'm0', bindings: { p_x: 'p_x' } }, hostile, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.reason).toBe('invariant_violated');
    expect(before.genes.get('g0')?.state).toBe('active');
  });
  it('auto-killed gene does NOT re-enter Phase 1 or Phase 3 on next maximal step', () => {
    const hostile = {
      invoke: (scope: string) => scope === 'gene'
        ? [{ invariant_id: 'x', invariant_name: 'x', severity: 'error' as const,
            scope: 'gene' as const, detected_at: '0', trace_position: 0, expression: 'x',
            explanation: 'x', reason: 'x', fires_on: 'mutation' as const,
            before: { index: 0, timestamp: '0', state: {} as Record<string, unknown> },
            after: { index: 0, timestamp: '0', state: {} as Record<string, unknown> },
            diff: { added: [], removed: [], changed: [] }, witness_count: 0 }]
        : [],
      describe: () => 'hostile',
    };
    const c = mkCleanCfg({ energy_remaining: 100 });
    c.genes.set('g0', mkGene('g0', 'dormant', true));
    c.graph.nodes.set('p_x', {});
    const r1 = runMaximalStep(c, { host: hostile });
    // g0 auto-killed during Phase 1.
    expect(r1.configuration.genes.get('g0')?.state).toBe('dead');
    expect(r1.ok).toBe(false);
    const r2 = runMaximalStep(r1.configuration, { host: hostile });
    expect(r2.configuration.genes.get('g0')?.state).toBe('dead');
  });
});
