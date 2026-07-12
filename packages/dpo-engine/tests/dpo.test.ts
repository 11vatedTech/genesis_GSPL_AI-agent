/**
 * @genesis/dpo-engine regression tests
 * ====================================
 * Coverage:
 *   1. Rule construction & morphism validation
 *   2. Ehrig dangling condition
 *   3. Löwe-Ehrig pushout complement + applyDPO
 *   4. Parallel independence (orthogonality)
 *   5. Deterministic priority-then-lex selection
 *   6. extractOrthogonalMatches: maximal independent set extraction
 *   7. Church-Rosser confluence (sanity)
 *   8. DPOEngine.step refind: when disjoint matches exist, step() rewrites both
 *      and the result equals manual sequencing of applyRule calls.
 */
import { describe, it, expect } from 'vitest';
import { TypedPropertyGraph, type Morphism } from '../../graph-engine/src/index';
import {
  DPOEngine,
  buildRule,
  danglingCondition,
  areParallelIndependent,
  sortSelectable,
  toSelectable,
  applyDPO,
  type DPORule,
} from '../src/index';

/** Build a rule that retags an edge labelled 'old' to 'new', preserving both endpoint nodes. */
function buildAddEdgeRule(): {
  rule: DPORule;
  P: TypedPropertyGraph;
  K: TypedPropertyGraph;
  R: TypedPropertyGraph;
  l: Morphism;
  r: Morphism;
} {
  const P = TypedPropertyGraph.empty()
    .addNode('A', {}, 'a')
    .addNode('B', {}, 'b')
    .addEdge('a', 'b', 'old', {}, 'e_old');
  // Both endpoints must be in K so they're preserved across the pushout (otherwise
  // a retag rule that "deletes" b on the second apply produces duplicate-node-id
  // errors when the second apply re-adds 'b' to a host that already has 'b' from
  // the first apply's Step 2 gluing).
  const K = TypedPropertyGraph.empty()
    .addNode('A', {}, 'mid_a')
    .addNode('B', {}, 'mid_b');
  const l: Morphism = {
    nodes: new Map([['mid_a', 'a'], ['mid_b', 'b']]),
    edges: new Map(),
  };
  const R = TypedPropertyGraph.empty()
    .addNode('A', {}, 'a')
    .addNode('B', {}, 'b')
    .addEdge('a', 'b', 'new', {}, 'e_new');
  const r: Morphism = {
    nodes: new Map([['mid_a', 'a'], ['mid_b', 'b']]),
    edges: new Map(),
  };
  const rule = buildRule({ id: 'retag', P, K, R, l, r });
  return { rule, P, K, R, l, r };
}

/** Build a rule that retags an edge label from `fromLabel` to `toLabel`,
 *  preserving both endpoint nodes. Used to compose chained rewrites that
 *  exercise the step() refind-fix across iterations. */
function buildChainRule(id: string, fromLabel: string, toLabel: string): DPORule {
  const P = TypedPropertyGraph.empty()
    .addNode('A', {}, 'a')
    .addNode('B', {}, 'b')
    .addEdge('a', 'b', fromLabel, {}, 'e_p');
  const K = TypedPropertyGraph.empty()
    .addNode('A', {}, 'ka')
    .addNode('B', {}, 'kb');
  const l: Morphism = {
    nodes: new Map([['ka', 'a'], ['kb', 'b']]),
    edges: new Map(),
  };
  const R = TypedPropertyGraph.empty()
    .addNode('A', {}, 'a')
    .addNode('B', {}, 'b')
    .addEdge('a', 'b', toLabel, {}, 'e_r');
  const r: Morphism = {
    nodes: new Map([['ka', 'a'], ['kb', 'b']]),
    edges: new Map(),
  };
  return buildRule({ id, P, K, R, l, r, priority: id === 'r1' ? 2 : 1 });
}

// ---------------------------------------------------------------------------
// 1) Rule construction
// ---------------------------------------------------------------------------
describe('Rule construction', () => {
  it('builds a valid rule', () => {
    const { rule } = buildAddEdgeRule();
    expect(rule.id).toBe('retag');
    expect(rule.priority).toBe(0);
  });

  it('rejects non-injective l-morphism', () => {
    const P = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addEdge('a', 'b', 'old', {}, 'e_old');
    const K = TypedPropertyGraph.empty().addNode('A', {}, 'mid');
    // Make l map mid -> a, and try to map K-node again to a (non-injective).
    const l: Morphism = {
      nodes: new Map([
        ['mid', 'a'],
        ['mid2', 'a'],
      ]),
      edges: new Map(),
    };
    const R = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addEdge('a', 'b', 'new', {}, 'e_new');
    const r: Morphism = { nodes: new Map([['mid', 'a']]), edges: new Map() };
    // Mid has no K-node instance; that's OK because we directly construct l.
    // But injectivity check fails: l maps two K-ids to the same P-id 'a'.
    expect(() => buildRule({ id: 'invalid', P, K, R, l, r })).toThrow(/Invalid l-morphism/);
  });
});

// ---------------------------------------------------------------------------
// 2) Dangling condition
// ---------------------------------------------------------------------------
describe('Dangling condition', () => {
  it('is satisfied when no preserved-context violations exist', () => {
    const { rule } = buildAddEdgeRule();
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addEdge('a', 'b', 'old', {}, 'e_x');
    const m: Morphism = {
      nodes: new Map([
        ['a', 'a'],
        ['b', 'b'],
      ]),
      edges: new Map([['e_old', 'e_x']]),
    };
    const report = danglingCondition(host, rule, m);
    expect(report.satisfies).toBe(true);
  });

  it('is satisfied when an extra edge touches a node preserved by l(K)', () => {
    const { rule } = buildAddEdgeRule();
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addEdge('a', 'b', 'old', {}, 'e_x')
      // extra edge from b to outside — would dangle if b is to-delete (it is, but via l K-preservation b is preserved)
      .addNode('C', {}, 'c')
      .addEdge('b', 'c', 'extra', {}, 'e_extra');
    const m: Morphism = {
      nodes: new Map([
        ['a', 'a'],
        ['b', 'b'],
      ]),
      edges: new Map([['e_old', 'e_x']]),
    };
    // b is preserved via l(K); c is not in match => not deleted. e_extra is fine.
    const report = danglingCondition(host, rule, m);
    expect(report.satisfies).toBe(true);
  });

  it('detects dangling when a node truly removed exposes an external edge', () => {
    // Pattern deletes node 'a' (not preserved) — external edge from a to c dangles.
    const P = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addEdge('a', 'b', 'old', {}, 'e_old');
    const K = TypedPropertyGraph.empty(); // empty K -> nothing preserved
    const l: Morphism = { nodes: new Map(), edges: new Map() };
    const R = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addEdge('a', 'b', 'new', {}, 'e_new');
    const r: Morphism = { nodes: new Map(), edges: new Map() };
    const rule = buildRule({ id: 'deleteEverything', P, K, R, l, r });

    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addNode('C', {}, 'c')
      .addEdge('a', 'b', 'old', {}, 'e_x')
      .addEdge('a', 'c', 'extra', {}, 'e_extra'); // touches a, will dangle after a deletion
    const m: Morphism = {
      nodes: new Map([['a', 'a'], ['b', 'b']]),
      edges: new Map([['e_old', 'e_x']]),
    };
    const report = danglingCondition(host, rule, m);
    expect(report.satisfies).toBe(false);
    expect(report.danglingEdges.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// 3) DPO application (pushout complement + glue)
// ---------------------------------------------------------------------------
describe('DPO application', () => {
  it('applies a simple retag rule end-to-end', () => {
    const { rule } = buildAddEdgeRule();
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addEdge('a', 'b', 'old', {}, 'e_x');
    const m: Morphism = {
      nodes: new Map([['a', 'a'], ['b', 'b']]),
      edges: new Map([['e_old', 'e_x']]),
    };
    const next = applyDPO(host, rule, m);
    expect(next).not.toBeNull();
    // The 'old' edge should now be 'new'.
    const edges = Array.from(next!.edges.values());
    expect(edges.some((e) => e.label === 'new')).toBe(true);
    expect(edges.some((e) => e.label === 'old')).toBe(false);
    // Both endpoints preserved.
    expect(next!.nodes.has('a')).toBe(true);
    expect(next!.nodes.has('b')).toBe(true);
  });

  it('returns null when dangling condition is violated', () => {
    const P = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addEdge('a', 'b', 'old', {}, 'e_old');
    const K = TypedPropertyGraph.empty();
    const l: Morphism = { nodes: new Map(), edges: new Map() };
    const R = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addEdge('a', 'b', 'new', {}, 'e_new');
    const r: Morphism = { nodes: new Map(), edges: new Map() };
    const rule = buildRule({ id: 'deleteBoth', P, K, R, l, r });

    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addEdge('a', 'b', 'old', {}, 'e_x')
      .addEdge('a', 'b', 'extra', {}, 'e_extra'); // second parallel edge => dangles
    const m: Morphism = {
      nodes: new Map([['a', 'a'], ['b', 'b']]),
      edges: new Map([['e_old', 'e_x']]),
    };
    expect(applyDPO(host, rule, m)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// 4) Parallel independence
// ---------------------------------------------------------------------------
describe('Parallel independence', () => {
  it('two matches on disjoint subgraphs are parallel independent', () => {
    const { rule } = buildAddEdgeRule();
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a1')
      .addNode('B', {}, 'b1')
      .addEdge('a1', 'b1', 'old', {}, 'r1')
      .addNode('A', {}, 'a2')
      .addNode('B', {}, 'b2')
      .addEdge('a2', 'b2', 'old', {}, 'r2');
    const m1: Morphism = {
      nodes: new Map([['a', 'a1'], ['b', 'b1']]),
      edges: new Map([['e_old', 'r1']]),
    };
    const m2: Morphism = {
      nodes: new Map([['a', 'a2'], ['b', 'b2']]),
      edges: new Map([['e_old', 'r2']]),
    };
    expect(areParallelIndependent({ rule, match: m1 }, { rule, match: m2 })).toBe(true);
  });

  it('overlapping matches on the preserved interface stay independent', () => {
    const { rule } = buildAddEdgeRule();
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'r1')
      .addEdge('a', 'r1', 'old', {}, 'r1_e')
      .addNode('B', {}, 'r2')
      .addEdge('a', 'r2', 'old', {}, 'r2_e');
    const m1: Morphism = {
      nodes: new Map([['a', 'a'], ['b', 'r1']]),
      edges: new Map([['e_old', 'r1_e']]),
    };
    const m2: Morphism = {
      nodes: new Map([['a', 'a'], ['b', 'r2']]),
      edges: new Map([['e_old', 'r2_e']]),
    };
    // Both share host 'a' which is preserved under l(K) image, so still independent.
    expect(areParallelIndependent({ rule, match: m1 }, { rule, match: m2 })).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 5) Deterministic selection
// ---------------------------------------------------------------------------
describe('Deterministic selection', () => {
  it('sorts by priority then ruleId then match-id lex order', () => {
    const a = toSelectable({
      rule: { ...({} as DPORule), id: 'rA', priority: 5 },
      match: { nodes: new Map([['z', 'z9']]), edges: new Map() },
    });
    const b = toSelectable({
      rule: { ...({} as DPORule), id: 'rB', priority: 5 },
      match: { nodes: new Map([['a', 'a1']]), edges: new Map() },
    });
    const c = toSelectable({
      rule: { ...({} as DPORule), id: 'rC', priority: 9 },
      match: { nodes: new Map([['a', 'a1']]), edges: new Map() },
    });
    const sorted = sortSelectable([a, b, c]);
    // c (priority 9) > a (5) > b (5); a and b tiebreak by ruleId: rA < rB.
    expect(sorted.map((s) => s.ruleId)).toEqual(['rC', 'rA', 'rB']);
  });
});

// ---------------------------------------------------------------------------
// 6) extractOrthogonalMatches: maximal independent set
// ---------------------------------------------------------------------------
describe('extractOrthogonalMatches', () => {
  it('picks a maximal set of independent matches', () => {
    const { rule } = buildAddEdgeRule();
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a1')
      .addNode('B', {}, 'b1')
      .addEdge('a1', 'b1', 'old', {}, 'r1')
      .addNode('A', {}, 'a2')
      .addNode('B', {}, 'b2')
      .addEdge('a2', 'b2', 'old', {}, 'r2');
    const cands = [
      {
        rule,
        match: {
          nodes: new Map([['a', 'a1'], ['b', 'b1']]),
          edges: new Map([['e_old', 'r1']]),
        } as Morphism,
      },
      {
        rule,
        match: {
          nodes: new Map([['a', 'a2'], ['b', 'b2']]),
          edges: new Map([['e_old', 'r2']]),
        } as Morphism,
      },
    ];
    const selected = new DPOEngine().extractOrthogonalMatches(cands);
    expect(selected.length).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// 7) Confluence (sanity)
// ---------------------------------------------------------------------------
describe('Confluence (sanity)', () => {
  it('two disjoint matches rewrite to the same graph regardless of order', () => {
    const { rule } = buildAddEdgeRule();
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a1')
      .addNode('B', {}, 'b1')
      .addEdge('a1', 'b1', 'old', {}, 'r1')
      .addNode('A', {}, 'a2')
      .addNode('B', {}, 'b2')
      .addEdge('a2', 'b2', 'old', {}, 'r2');
    const m1: Morphism = {
      nodes: new Map([['a', 'a1'], ['b', 'b1']]),
      edges: new Map([['e_old', 'r1']]),
    };
    const m2: Morphism = {
      nodes: new Map([['a', 'a2'], ['b', 'b2']]),
      edges: new Map([['e_old', 'r2']]),
    };
    const engine = new DPOEngine();
    const orderA = engine.applyRule(engine.applyRule(host, rule, m1)!, rule, m2);
    const orderB = engine.applyRule(engine.applyRule(host, rule, m2)!, rule, m1);
    expect(orderA).not.toBeNull();
    expect(orderB).not.toBeNull();
    expect(orderA!.edges.size).toBe(orderB!.edges.size);
    expect(orderA!.nodes.size).toBe(orderB!.nodes.size);
    const aLabels = Array.from(orderA!.edges.values()).map((e) => e.label).sort();
    const bLabels = Array.from(orderB!.edges.values()).map((e) => e.label).sort();
    expect(aLabels).toEqual(bLabels);
  });
});

// ---------------------------------------------------------------------------
// 8) DPOEngine.step refind regression
//
// Critical behaviour: step() refinds matches against the intermediate graph
// after each apply. With two disjoint rules (here: identical rule applied to
// two separate subgraphs), both matches must be exercised across the same
// step. Compare the step() output to manual sequencing of applyRule.
// ---------------------------------------------------------------------------
describe('DPOEngine.step (refind)', () => {
  it('rewrites every disjoint match in one step', () => {
    const { rule } = buildAddEdgeRule();
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a1')
      .addNode('B', {}, 'b1')
      .addEdge('a1', 'b1', 'old', {}, 'r1')
      .addNode('A', {}, 'a2')
      .addNode('B', {}, 'b2')
      .addEdge('a2', 'b2', 'old', {}, 'r2');
    const engine = new DPOEngine();
    const stepped = engine.step(host, [rule]);
    expect(stepped).not.toBeNull();
    // Both 'old' edges replaced with 'new'.
    const labels = Array.from(stepped!.edges.values()).map((e) => e.label).sort();
    expect(labels).toEqual(['new', 'new']);
    // No 'old' edges remain.
    expect(labels.includes('old')).toBe(false);
    // All four nodes preserved.
    expect(stepped!.nodes.size).toBe(4);
  });

  it('step() output equals manual sequential apply for disjoint matches', () => {
    const { rule } = buildAddEdgeRule();
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a1')
      .addNode('B', {}, 'b1')
      .addEdge('a1', 'b1', 'old', {}, 'r1')
      .addNode('A', {}, 'a2')
      .addNode('B', {}, 'b2')
      .addEdge('a2', 'b2', 'old', {}, 'r2');
    const m1: Morphism = {
      nodes: new Map([['a', 'a1'], ['b', 'b1']]),
      edges: new Map([['e_old', 'r1']]),
    };
    const m2: Morphism = {
      nodes: new Map([['a', 'a2'], ['b', 'b2']]),
      edges: new Map([['e_old', 'r2']]),
    };
    const engine = new DPOEngine();
    const stepped = engine.step(host, [rule])!;
    const manual = engine.applyRule(engine.applyRule(host, rule, m1)!, rule, m2)!;
    // Same edge count, same node count, same label multiset.
    expect(stepped.edges.size).toBe(manual.edges.size);
    expect(stepped.nodes.size).toBe(manual.nodes.size);
    const steppedLabels = Array.from(stepped.edges.values()).map((e) => e.label).sort();
    const manualLabels = Array.from(manual.edges.values()).map((e) => e.label).sort();
    expect(steppedLabels).toEqual(manualLabels);
  });

  it('step() halts when no matches remain (no infinite loop)', () => {
    const { rule } = buildAddEdgeRule();
    // Host has nothing matching the rule.
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'x')
      .addNode('B', {}, 'y');
    const stepped = new DPOEngine().step(host, [rule]);
    expect(stepped).not.toBeNull();
    expect(stepped!.edges.size).toBe(0);
  });

  it('chains rewrites across iterations (pinpoint refind regression)', () => {
    // Without the refind fix, a single precomputed match for r1 stays in the
    // candidate set across iterations; r1 cannot match the post-r1 graph
    // (label 'y' is gone), so r2 would never fire. With refind, step() runs
    // findAllMatches each iteration, so r2's fresh morphism is picked up.
    const r1 = buildChainRule('r1', 'y', 'y2');
    const r2 = buildChainRule('r2', 'y2', 'z');
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a')
      .addNode('B', {}, 'b')
      .addEdge('a', 'b', 'y', {}, 'e_ab');
    const engine = new DPOEngine();
    const stepped = engine.step(host, [r1, r2]);
    expect(stepped).not.toBeNull();
    const labels = Array.from(stepped!.edges.values()).map((e) => e.label);
    expect(labels).toEqual(['z']);
  });
});

describe('applySequentialOrthogonal', () => {
  it('applies all orthogonal matches in one call', () => {
    const { rule } = buildAddEdgeRule();
    const host = TypedPropertyGraph.empty()
      .addNode('A', {}, 'a1')
      .addNode('B', {}, 'b1')
      .addEdge('a1', 'b1', 'old', {}, 'r1')
      .addNode('A', {}, 'a2')
      .addNode('B', {}, 'b2')
      .addEdge('a2', 'b2', 'old', {}, 'r2');
    const engine = new DPOEngine();
    const result = engine.applySequentialOrthogonal(host, [rule]);
    expect(result).not.toBeNull();
    expect(Array.from(result!.edges.values()).every((e) => e.label === 'new')).toBe(true);
  });
});
