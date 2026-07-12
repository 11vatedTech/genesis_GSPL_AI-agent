/**
 * PHASE 20 -- SEED EXPANSION CALCULUS RUNTIME
 * Reference: GSPL-FORMAL-SEMANTICS-v4.0 (c) 1.1 / 2.3 / 3 (Plotkin SOS).
 * Regression suite for packages/runtime-core/src/sec-runtime.ts after Cycle 2.
 */
import { describe, it, expect } from 'vitest';

import {
  SECRuntime, activateGene, deactivateGene, expandGene, parallelExpand,
  defaultPhysicalState, emptyConfiguration, NullInvariantHost, makeObservabilityHost,
  type Gene, type ExpansionRule, type PhysicalState, type Configuration,
} from '../packages/runtime-core/src/sec-runtime';

import { OperationalInvariantEngine, registerBuiltinInvariants } from '../packages/observability/src/index';

// === Helpers ===============================================================
function makeOmega(o: Partial<PhysicalState> = {}): PhysicalState {
  return { ...defaultPhysicalState(), energy_remaining: 100, confidence: 0.5, risk: 0.1, ...o };
}
function rule(id: string, priority = 1): ExpansionRule {
  return {
    rule_id: id, pattern: { node_ids: ['p_x'] }, replacement: { node_ids: [`r_${id}`] },
    applicability: () => true, priority,
  };
}
function gene(id: string, state: 'dormant' | 'active' = 'dormant', on = true): Gene {
  return {
    id, gene_type: 'KnowledgeGene', state, activation_cond: () => on,
    expansion_rules: [rule(`rule_${id}`, 1)], priority: 1,
  };
}
function cfg(genes: number, omega: Partial<PhysicalState> = {}): Configuration<unknown, unknown, string> {
  const c = emptyConfiguration<string>('test-xi', omega);
  c.omega = makeOmega(omega);
  for (let i = 0; i < genes; i++) c.genes.set(`gene${i}`, gene(`gene${i}`));
  return c;
}
const OFF = new NullInvariantHost();

// === E-ACTIVATE / E-DEACTIVATE =============================================
describe('E-ACTIVATE / E-DEACTIVATE', () => {
  it('E-ACTIVATE promotes dormant when alpha holds', () => {
    const c = cfg(1); c.genes.set('g0', gene('g0', 'dormant', true));
    const a = activateGene(c, 'g0', OFF, 0);
    expect(a.ok).toBe(true);
    if (a.ok) expect(a.next.genes.get('g0')?.state).toBe('active');
  });
  it('E-DEACTIVATE demotes active when alpha fails', () => {
    const c = cfg(1); c.genes.set('g0', gene('g0', 'active', false));
    const d = deactivateGene(c, 'g0', OFF, 0);
    expect(d.ok).toBe(true);
    if (d.ok) expect(d.next.genes.get('g0')?.state).toBe('dormant');
  });
  it('rejects E-ACTIVATE when activation_cond fails', () => {
    const c = cfg(1); c.genes.set('g0', gene('g0', 'dormant', false));
    const r = activateGene(c, 'g0', OFF, 0);
    expect(r.ok).toBe(false); if (!r.ok) expect(r.error.reason).toBe('premise_violated');
  });
});

// === E-EXPAND ==============================================================
describe('E-EXPAND', () => {
  it('splices replacement node and decrements energy', () => {
    const c = cfg(1, { energy_remaining: 50 });
    c.genes.set('g0', gene('g0', 'active', true));
    c.graph.nodes.set('p_x', {});
    const r = expandGene(c, 'g0', 'rule_g0', { match_id: 'm0', bindings: { p_x: 'p_x' } }, OFF, 0);
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.next.graph.nodes.has('r_rule_g0')).toBe(true);
    expect(r.next.omega.energy_remaining).toBeLessThan(50);
    expect(r.next.generation).toBe(1);
  });
  it('rejects on insufficient energy', () => {
    const c = cfg(1, { energy_remaining: 0 });
    c.genes.set('g0', gene('g0', 'active', true));
    c.graph.nodes.set('p_x', {});
    const r = expandGene(c, 'g0', 'rule_g0', { match_id: 'm0', bindings: { p_x: 'p_x' } }, OFF, 0);
    expect(r.ok).toBe(false); if (!r.ok) expect(r.error.reason).toBe('energy_budget');
  });
});

// === E-PARALLEL ===========================================================
describe('E-PARALLEL', () => {
  it('composes orthogonal matches (BUG-1 happy path)', () => {
    const c = cfg(2, { energy_remaining: 50 });
    c.genes.set('g0', gene('g0', 'active', true));
    c.genes.set('g1', gene('g1', 'active', true));
    c.graph.nodes.set('a', {}); c.graph.nodes.set('b', {});
    const r = parallelExpand(c, [
      { geneId: 'g0', ruleId: 'rule_g0', match: { match_id: 'm0', bindings: { p_x: 'a' } } },
      { geneId: 'g1', ruleId: 'rule_g1', match: { match_id: 'm1', bindings: { p_x: 'b' } } },
    ], OFF, 0);
    expect(r.ok).toBe(true);
  });
  it('rejects when one branch is inapplicable (BUG-1 regression)', () => {
    const c = cfg(2, { energy_remaining: 50 });
    c.genes.set('g0', gene('g0', 'active', true));
    const g1base = gene('g1', 'active', true);
    const g1inapplicable: Gene = {
      ...g1base,
      expansion_rules: [{ ...g1base.expansion_rules[0], applicability: () => false }],
    };
    c.genes.set('g1', g1inapplicable);
    c.graph.nodes.set('a', {}); c.graph.nodes.set('b', {});
    const r = parallelExpand(c, [
      { geneId: 'g0', ruleId: 'rule_g0', match: { match_id: 'm0', bindings: { p_x: 'a' } } },
      { geneId: 'g1', ruleId: 'rule_g1', match: { match_id: 'm1', bindings: { p_x: 'b' } } },
    ], OFF, 0);
    expect(r.ok).toBe(false); if (!r.ok) expect(r.error.reason).toBe('premise_violated');
  });
  it('rejects overlap (orthogonality)', () => {
    const c = cfg(2, { energy_remaining: 50 });
    c.genes.set('g0', gene('g0', 'active', true));
    c.genes.set('g1', gene('g1', 'active', true));
    const r = parallelExpand(c, [
      { geneId: 'g0', ruleId: 'rule_g0', match: { match_id: 'm0', bindings: { p_x: 's' } } },
      { geneId: 'g1', ruleId: 'rule_g1', match: { match_id: 'm1', bindings: { p_x: 's' } } },
    ], OFF, 0);
    expect(r.ok).toBe(false); if (!r.ok) expect(r.error.reason).toBe('orthogonality');
  });
});

// === SECRuntime driver =====================================================
describe('SECRuntime', () => {
  it('runs an ACTIVATE-then-EXPAND plan to completion', () => {
    const c = cfg(1, { energy_remaining: 100 });
    c.genes.set('g0', gene('g0', 'dormant', true));
    c.graph.nodes.set('p_x', {});
    const rt = new SECRuntime(c, { host: OFF, max_steps: 10 });
    const r = rt.run([
      { kind: 'E-ACTIVATE', payload: { geneId: 'g0' } },
      { kind: 'E-EXPAND', payload: { geneId: 'g0', ruleId: 'rule_g0', match: { match_id: 'm0', bindings: { p_x: 'p_x' } } } },
    ]);
    expect(r.ok).toBe(true);
    const s = rt.summary();
    expect(s.steps).toBe(2); expect(s.activations).toBe(1); expect(s.expansions).toBe(1);
  });
  it('halts on failure but preserves prior successful commits', () => {
    const c = cfg(1); c.genes.set('g0', gene('g0', 'dormant', true));
    const rt = new SECRuntime(c, { host: OFF, max_steps: 10 });
    const r = rt.run([
      { kind: 'E-ACTIVATE', payload: { geneId: 'g0' } },
      { kind: 'E-EXPAND', payload: { geneId: 'g0', ruleId: 'rule_g0', match: { match_id: 'm0', bindings: {} } } },
    ]);
    expect(r.ok).toBe(false);
    expect(rt.transitions().length).toBe(1);
    if (!r.ok) expect(r.haltedAt).toBe(1);
  });
  it('attempts()/max_steps reserves budget on every call (BUG-3 v2 regression)', () => {
    const c = cfg(1); c.genes.set('g0', gene('g0', 'dormant', false));
    const rt = new SECRuntime(c, { host: OFF, max_steps: 3 });
    rt.step('E-ACTIVATE', { geneId: 'g0' });
    rt.step('E-ACTIVATE', { geneId: 'g0' });
    rt.step('E-ACTIVATE', { geneId: 'g0' });
    const fourth = rt.step('E-ACTIVATE', { geneId: 'g0' });
    expect(fourth.ok).toBe(false);
    if (!fourth.ok) expect(fourth.error.witness).toContain('max_steps');
    expect(rt.attempts()).toBe(4);
  });
  it('records matches for E-PARALLEL (BUG-2 regression)', () => {
    const c = cfg(2);
    c.genes.set('g0', gene('g0', 'active', true));
    c.genes.set('g1', gene('g1', 'active', true));
    c.graph.nodes.set('a', {}); c.graph.nodes.set('b', {});
    const rt = new SECRuntime(c, { host: OFF, max_steps: 10 });
    rt.step('E-PARALLEL', { branches: [
      { geneId: 'g0', ruleId: 'rule_g0', match: { match_id: 'm0', bindings: { p_x: 'a' } } },
      { geneId: 'g1', ruleId: 'rule_g1', match: { match_id: 'm1', bindings: { p_x: 'b' } } },
    ] });
    expect(rt.transitions().length).toBe(1);
    expect(rt.transitions()[0]?.matches?.length).toBe(2);
  });
});

// === Canonical invariant wiring through SECRuntime (B-B fix verification) ==
describe('B-B fix: canonical invariants fire on SEC commits', () => {
  it('registerBuiltinInvariants defines every canonical predicate on every canonical scope', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const active = engine.listInvariants();
    const SCOPES = ['world_model', 'execution', 'gene', 'global'] as const;
    const PREDICATES = ['energy_non_negativity', 'coupling_within_limit', 'kcomplexity_monotone', 'confidence_conservation', 'intent_conservation', 'provenance_monotonicity', 'risk_within_tolerance', 'cognitive_load_within_budget'];
    // Each canonical predicate must have an invariant defined for each canonical scope.
    for (const pred of PREDICATES) {
      for (const scope of SCOPES) {
        const found = active.find((i) => i.scope === scope && i.invariant_id === `${pred}@${scope}`);
        expect(found).toBeDefined();
        expect(found?.predicate_id).toBe(pred);
        expect(found?.severity).toBe('error');
      }
    }
    // 8 predicates x 4 scopes = 32 invariants expected.
    expect(active.length).toBe(32);
  });
  it('risk_within_tolerance fires on E-EXPAND via the canonical invariant pipeline', () => {
    // B-B fix verification: SECRuntime commits through makeObservabilityHost
    // (the canonical adapter built in Cycle 1) and the risk_within_tolerance
    // predicate must detect the violation when risk exceeds tolerance.
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const observabilityHost = makeObservabilityHost(engine);
    const c = cfg(1, { energy_remaining: 100, risk: 1.5 });  // risk > tolerance (defaults to 1)
    c.genes.set('g0', gene('g0', 'active', true));
    c.graph.nodes.set('p_x', {});
    const r = expandGene(c, 'g0', 'rule_g0', { match_id: 'm0', bindings: { p_x: 'p_x' } }, observabilityHost, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.reason).toBe('invariant_violated');
      expect(r.error.violations.length).toBeGreaterThan(0);
      const violationNames = r.error.violations.map((v) => v.invariant_name);
      expect(violationNames.some((n) => /risk/i.test(n))).toBe(true);
    }
  });
  it('view() prior-state fix: all 8 canonical invariants pass on a clean E-EXPAND', () => {
    // Close-the-loop on the view() refactor.  The merged view exposes
    // both current and previous_* fields so the monotonicity predicates
    // (kcomplexity_monotone, intent_conservation, provenance_monotonicity)
    // do not collapse to tautologies.  Expansion kc: 5 -> 6, ic: 0 -> 1,
    // confidence: 0.5 -> 0.51, risk: 0.1 (unchanged, priority=1), energy: 100 -> 99.
    // All 8 predicates should pass.
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const observabilityHost = makeObservabilityHost(engine);
    const c = cfg(1, { energy_remaining: 100, knowledge_complexity: 5 });
    c.genes.set('g0', gene('g0', 'active', true));
    c.graph.nodes.set('p_x', {});
    const r = expandGene(c, 'g0', 'rule_g0', { match_id: 'm0', bindings: { p_x: 'p_x' } }, observabilityHost, 0);
    expect(r.ok).toBe(true);
  });
});

// === Determinism ==========================================================
describe('Determinism', () => {
  it('two independent runs produce identical summary metrics', () => {
    const build = () => {
      const c = cfg(1); c.genes.set('g0', gene('g0', 'dormant', true));
      const rt = new SECRuntime(c, { host: OFF, max_steps: 5 });
      rt.run([{ kind: 'E-ACTIVATE', payload: { geneId: 'g0' } }]);
      return rt.summary();
    };
    const a = build(); const b = build();
    expect(a.steps).toBe(b.steps);
    expect(a.energy_consumed).toBe(b.energy_consumed);
  });
});
