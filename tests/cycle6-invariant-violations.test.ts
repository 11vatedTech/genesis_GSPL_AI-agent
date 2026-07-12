/**
 * CYCLE 6e — INVARIANT VIOLATION TESTING
 * ======================================
 * Verifies that OperationalInvariantEngine + SECRuntime detect invariant violations
 * during maximal-step execution. Uses makeObservabilityHost to bridge the
 * observability engine into the SEC transition system.
 *
 * Covered:
 *   - registerBuiltinInvariants registers all 8 canonical predicates across 4 scopes
 *   - makeObservabilityHost wraps OperationalInvariantEngine as InvariantHostHandle
 *   - runMaximalStep with observability host detects risk/coupling/energy violations
 *   - ConstraintGene survives maximal steps without violating (NullInvariantHost baseline)
 *   - ProductionSECRuntime works with observability host
 *   - Violation severity escalates to error and halts transitions
 */

import { describe, it, expect } from 'vitest';
import {
  OperationalInvariantEngine,
  registerBuiltinInvariants,
  type Violation,
} from '../packages/observability/src/index';
import {
  runMaximalStep,
  makeObservabilityHost,
  NullInvariantHost,
  defaultPhysicalState,
  emptyConfiguration,
  type Configuration,
  type Gene,
  SECRuntime,
} from '../packages/runtime-core/src/sec-runtime.js';

// ── HELPERS ──

function makeConfig(overrides: Partial<ReturnType<typeof defaultPhysicalState>> = {}): Configuration<unknown, unknown, { test: string }> {
  const c = emptyConfiguration({ test: 'config' }, { ...defaultPhysicalState(), ...overrides }) as Configuration<unknown, unknown, { test: string }>;
  return c;
}

function dormantGene(id: string, geneType = 'ConstraintGene' as const): Gene {
  return {
    id,
    gene_type: geneType,
    state: 'dormant',
    activation_cond: () => true,
    expansion_rules: [],
    priority: 5,
  };
}

function activeGeneWithRule(id: string): Gene {
  return {
    id,
    gene_type: 'EvolutionGene',
    state: 'active',
    activation_cond: () => true,
    expansion_rules: [{
      rule_id: `${id}_r0`,
      pattern: { node_ids: ['p_x'] },
      replacement: { node_ids: ['r_y'] },
      applicability: () => true,
      priority: 5,
    }],
    priority: 5,
  };
}

// ── TESTS ──

describe('Canonical Invariant Registration', () => {
  it('registerBuiltinInvariants creates 32 invariants (8 predicates × 4 scopes)', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const invariants = engine.listInvariants();
    expect(invariants.length).toBe(32); // 8 predicates × 4 scopes
  });

  it('every canonical predicate has invariants for all 4 scopes', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const scopes = ['world_model', 'execution', 'gene', 'global'] as const;
    const predicates = ['energy_non_negativity', 'coupling_within_limit', 'kcomplexity_monotone',
      'confidence_conservation', 'intent_conservation', 'provenance_monotonicity',
      'risk_within_tolerance', 'cognitive_load_within_budget'];

    for (const pred of predicates) {
      for (const scope of scopes) {
        const found = engine.listInvariants().find(i => i.scope === scope && i.invariant_id === `${pred}@${scope}`);
        expect(found).toBeTruthy();
      }
    }
  });

  it('registerBuiltinInvariants is idempotent', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const count1 = engine.listInvariants().length;
    registerBuiltinInvariants(engine);
    const count2 = engine.listInvariants().length;
    expect(count1).toBe(count2);
  });
});

describe('ObservabilityHost Bridge', () => {
  it('makeObservabilityHost wraps OperationalInvariantEngine as InvariantHostHandle', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const host = makeObservabilityHost(engine);
    expect(host).toBeTruthy();
    expect(host.describe()).toContain('ObservabilityHost');
    expect(typeof host.invoke).toBe('function');
  });

  it('NullInvariantHost returns no violations', () => {
    const host = new NullInvariantHost();
    const c = makeConfig();
    const violations = host.invoke('global', c as Configuration<unknown, unknown, unknown>, c as Configuration<unknown, unknown, unknown>, 'mutation');
    expect(violations.length).toBe(0);
  });

  it('observability host detects risk violation when risk exceeds tolerance', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const host = makeObservabilityHost(engine);

    // risk=1.5 exceeds the risk_within_tolerance bound (1.0)
    const before = makeConfig({ risk: 0.5 });
    const after = makeConfig({ risk: 1.5 });

    // The observability host needs before and after for the view() snapshot
    const violations = host.invoke(
      'execution',
      before as Configuration<unknown, unknown, unknown>,
      after as Configuration<unknown, unknown, unknown>,
      'mutation',
    );
    // At least one violation should be detected
    expect(violations.length).toBeGreaterThan(0);
    const riskViolations = violations.filter((v: Violation) =>
      v.invariant_id.includes('risk') || v.invariant_name.toLowerCase().includes('risk'),
    );
    expect(riskViolations.length).toBeGreaterThan(0);
  });
});

describe('SEC Runtime with Observable Invariants', () => {
  it('runMaximalStep with NullInvariantHost succeeds normally', () => {
    const c = makeConfig({ energy_remaining: 100, risk: 0.3 });
    c.graph.nodes.set('p_x', {} as unknown);
    c.genes.set('g0', activeGeneWithRule('g0'));
    const host = new NullInvariantHost();
    const result = runMaximalStep(c, { host, evolutions: [] });
    expect(result.ok).toBe(true);
  });

  it('runMaximalStep with observability host succeeds on clean config', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const host = makeObservabilityHost(engine);

    const c = makeConfig({ energy_remaining: 100, risk: 0.3, coupling: 0.2, confidence: 0.9, knowledge_complexity: 0 });
    c.graph.nodes.set('p_x', {} as unknown);
    c.genes.set('g0', activeGeneWithRule('g0'));
    const result = runMaximalStep(c, { host, evolutions: [] });
    // Should succeed - no invariants violated with clean config
    expect(result.ok).toBe(true);
  });

  it('runMaximalStep detects risk_within_tolerance violation and short-circuits', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const host = makeObservabilityHost(engine);

    // risk=1.5 exceeds the tolerance of 1.0
    const c = makeConfig({ energy_remaining: 100, risk: 1.5 });
    c.graph.nodes.set('p_x', {} as unknown);
    c.genes.set('g0', activeGeneWithRule('g0'));
    const result = runMaximalStep(c, { host, evolutions: [] });
    // The transition should be blocked by invariant violation
    expect(result.ok).toBe(false);
    const invariantErrors = result.errors.filter(e => ((e as { reason: string }).reason) === 'invariant_violated');
    expect(invariantErrors.length).toBeGreaterThan(0);
  });

  it('SERuntime.step works with observability host', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const host = makeObservabilityHost(engine);

    const c = makeConfig({ energy_remaining: 100, risk: 0.3, coupling: 0.2, confidence: 0.9 });
    c.genes.set('g0', dormantGene('g0'));

    const runtime = new SECRuntime(c, { host, max_steps: 5 });
    const r = runtime.step('E-ACTIVATE', { geneId: 'g0' });
    // Activation should succeed with clean config
    expect(r.ok).toBe(true);
  });
});

describe('ConstraintGene + Invariant Integration', () => {
  it('ConstraintGene survives maximal step with NullInvariantHost', () => {
    const c = makeConfig({ energy_remaining: 100, risk: 0.3 });
    c.genes.set('c0', dormantGene('c0', 'ConstraintGene'));
    const host = new NullInvariantHost();
    const result = runMaximalStep(c, { host, evolutions: [] });
    expect(result.ok).toBe(true);
    // Gene should be activated
    const gene = result.configuration.genes.get('c0');
    expect(gene?.state).toBe('active');
  });

  it('ConstraintGene with observability host survives clean config', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const host = makeObservabilityHost(engine);

    const c = makeConfig({ energy_remaining: 100, risk: 0.3, coupling: 0.2, confidence: 0.9 });
    c.genes.set('c0', dormantGene('c0', 'ConstraintGene'));
    const result = runMaximalStep(c, { host, evolutions: [] });
    expect(result.ok).toBe(true);
  });

  it('gene-scope invariant violation kills offending gene', () => {
    // Use a dormant gene that will be activated in Phase 1, triggering gene-scope violation
    const c = makeConfig({ energy_remaining: 100, risk: 0.3 });
    c.genes.set('bad_gene', dormantGene('bad_gene'));

    // Host that returns gene-scope violation on mutation (fired during activation)
    const killingHost = {
      invoke(scope: string, _before: unknown, _after: unknown, _fires: string) {
        if (scope === 'gene') {
          return [{
            invariant_id: 'test',
            invariant_name: 'test-kill',
            severity: 'error' as const,
            scope: 'gene' as const,
            fires_on: 'mutation' as const,
          }];
        }
        return [];
      },
      describe() { return 'gene-killer'; },
    };

    const result = runMaximalStep(c, { host: killingHost as unknown as ReturnType<typeof makeObservabilityHost>, evolutions: [] });
    // The gene should be killed by the gene-scope invariant violation during Phase 1 activation
    const gene = result.configuration.genes.get('bad_gene');
    expect(gene?.state).toBe('dead');
  });
});

describe('Violation Severity Escalation', () => {
  it('error-severity violations prevent transition commitment', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const host = makeObservabilityHost(engine);

    // Multiple violations: risk > 1, coupling > 1, confidence out of [0,1]
    const c = makeConfig({ energy_remaining: 100, risk: 2.0, coupling: 1.5, confidence: 1.5 });
    c.graph.nodes.set('p_x', {} as unknown);
    c.genes.set('g0', activeGeneWithRule('g0'));

    const result = runMaximalStep(c, { host, evolutions: [] });
    expect(result.ok).toBe(false);
    // Should have at least one invariant_violated error
    const invErrors = result.errors.filter(e => ((e as { reason: string }).reason) === 'invariant_violated');
    expect(invErrors.length).toBeGreaterThan(0);
  });

  it('observability host returns violations array with non-zero length when invariants fail', () => {
    const engine = new OperationalInvariantEngine();
    registerBuiltinInvariants(engine);
    const host = makeObservabilityHost(engine);

    const before = makeConfig({ risk: 0.3 });
    const after = makeConfig({ risk: 1.5, coupling: 2.0 });

    const violations = host.invoke(
      'execution',
      before as Configuration<unknown, unknown, unknown>,
      after as Configuration<unknown, unknown, unknown>,
      'mutation',
    );

    expect(violations.length).toBeGreaterThan(0);
    // All violations should have severity 'error' (the canonical default)
    expect(violations.every((v: Violation) => v.severity === 'error')).toBe(true);
  });
});
