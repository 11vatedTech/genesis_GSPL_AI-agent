/**
 * CYCLE 6d — INVARIANT GENE SUPPORT
 * =================================
 * Tests invariant declaration compilation → IR → SEC lowering → runtime integration.
 *
 * Covered:
 *   - Top-level invariant parses and compiles to IRSymbol with severity + check modifiers
 *   - Gene-inline invariant compiles as child IRSymbol of the gene
 *   - SEC lowering maps invariant→ConstraintGene, gene-inline invariants→separate ConstraintGene
 *   - ConstraintGene runs through SECRuntime with NullInvariantHost
 *   - Invariant modifiers survive round-trip (severity, check expression string)
 */

import { describe, it, expect } from 'vitest';
import { GsplCompilerEngine } from '../packages/gspl-compiler/src/index';
import { lowerToSEC, type GsplSECContext } from '../packages/gspl-compiler/src/sec-lowering';
import { type IRSymbol } from '../packages/gspl-compiler/src/index';
import {
  type Configuration,
  type Gene,
  type SECError,
  runMaximalStep,
  SECRuntime,
  NullInvariantHost,
  defaultPhysicalState,
  emptyConfiguration,
} from '../packages/runtime-core/src/sec-runtime.js';

// ── HELPERS ──

function compile(src: string) {
  const engine = new GsplCompilerEngine();
  const result = engine.compileSource(src, 'test.gspl');
  if (result.errors.length > 0) throw new Error(`Parse error: ${result.errors[0]!.message}`);
  return { ir: result.ir!, symbols: result.ir!.globalSymbols };
}

function lower(ir: ReturnType<typeof compile>['ir']): Configuration<IRSymbol, void, GsplSECContext> {
  return lowerToSEC(ir);
}

// ── TESTS ──

describe('Invariant Declaration Compilation', () => {
  it('top-level invariant compiles to IRSymbol with severity modifier', () => {
    const { symbols } = compile('invariant Safe { check: x > 0, severity: error }');
    const inv = Object.values(symbols).find(s => s.kind === 'invariant');
    expect(inv).toBeTruthy();
    expect(inv!.modifiers).toContain('severity:error');
  });

  it('top-level invariant stores check expression as modifier string', () => {
    const { symbols } = compile('invariant Safe { check: x > 0, severity: warning }');
    const inv = Object.values(symbols).find(s => s.kind === 'invariant');
    expect(inv).toBeTruthy();
    expect(inv!.modifiers).toContain('severity:warning');
    // check expression stored as string
    const checkMod = inv!.modifiers.find(m => m.startsWith('check:'));
    expect(checkMod).toBeTruthy();
    expect(checkMod).toContain('x');
    expect(checkMod).toContain('>');
    expect(checkMod).toContain('0');
  });

  it('top-level invariant stores message modifier when present', () => {
    const { symbols } = compile('invariant Safe { check: true, severity: error, message: "must be safe" }');
    const inv = Object.values(symbols).find(s => s.kind === 'invariant');
    expect(inv).toBeTruthy();
    expect(inv!.modifiers).toContain('message:must be safe');
  });

  it('top-level invariant has correct kind in IR', () => {
    const { symbols } = compile('invariant I { check: true, severity: info }');
    const inv = Object.values(symbols).find(s => s.kind === 'invariant');
    expect(inv).toBeTruthy();
    expect(inv!.kind).toBe('invariant');
    expect(inv!.name).toBe('I');
  });

  it('gene with inline invariant compiles invariant as child symbol', () => {
    const { symbols } = compile(
      'gene constraint C { rule: string, invariant Safe { check: rule > 0, severity: error } }',
    );
    const gene = Object.values(symbols).find(s => s.kind === 'gene');
    expect(gene).toBeTruthy();
    const invChildren = gene!.children
      .map(cid => symbols[cid])
      .filter(s => s && s.kind === 'invariant');
    expect(invChildren.length).toBe(1);
    expect(invChildren[0]!.name).toBe('Safe');
    expect(invChildren[0]!.modifiers).toContain('severity:error');
  });

  it('gene with multiple inline invariants compiles all as children', () => {
    const { symbols } = compile(
      'gene architecture A { type: string, invariant Size { check: true, severity: warning }, invariant Path { check: true, severity: error } }',
    );
    const gene = Object.values(symbols).find(s => s.kind === 'gene');
    expect(gene).toBeTruthy();
    const invChildren = gene!.children
      .map(cid => symbols[cid])
      .filter(s => s && s.kind === 'invariant');
    expect(invChildren.length).toBe(2);
  });
});

describe('Invariant SEC Lowering', () => {
  it('top-level invariant lowers to ConstraintGene', () => {
    const { ir } = compile('invariant Safe { check: x > 0, severity: error }');
    const config = lower(ir);
    const genes = [...config.genes.values()];
    const constraintGenes = genes.filter(g => g.gene_type === 'ConstraintGene');
    expect(constraintGenes.length).toBe(1);
  });

  it('top-level invariant lowers with dormant state', () => {
    const { ir } = compile('invariant Safe { check: x > 0, severity: error }');
    const config = lower(ir);
    const gene = [...config.genes.values()].find(g => g.gene_type === 'ConstraintGene');
    expect(gene).toBeTruthy();
    expect(gene!.state).toBe('dormant');
  });

  it('top-level invariant has activation condition', () => {
    const { ir } = compile('invariant Safe { check: x > 0, severity: error }');
    const config = lower(ir);
    const gene = [...config.genes.values()].find(g => g.gene_type === 'ConstraintGene')!;
    // Default activation: confidence > 0.3 && energy > 5
    expect(gene.activation_cond(config.omega)).toBe(true);
  });

  it('gene-inline invariant lowers to separate ConstraintGene', () => {
    const src = 'gene constraint C { rule: string, invariant Safe { check: rule > 0, severity: error } }';
    const { ir } = compile(src);
    const config = lower(ir);

    // Should have: 1 gene (EvolutionGene for the parent) + 1 ConstraintGene (invariant child)
    const allGenes = [...config.genes.values()];
    expect(allGenes.length).toBeGreaterThanOrEqual(2);

    const constraintGenes = allGenes.filter(g => g.gene_type === 'ConstraintGene');
    expect(constraintGenes.length).toBe(1);
  });

  it('constraint lowers to ConstraintGene', () => {
    const { ir } = compile('constraint C { check: x > 0, severity: error }');
    const config = lower(ir);
    const constraintGenes = [...config.genes.values()].filter(g => g.gene_type === 'ConstraintGene');
    expect(constraintGenes.length).toBe(1);
  });
});

describe('Invariant SEC Runtime Integration', () => {
  it('ConstraintGene activates through SECRuntime', () => {
    const { ir } = compile('constraint C { check: x > 0, severity: error }');
    const config = lower(ir);
    const host = new NullInvariantHost();
    const runtime = new SECRuntime(config, { host, max_steps: 5 });

    const dormantGenes = [...config.genes.values()].filter(g => g.state === 'dormant');
    expect(dormantGenes.length).toBeGreaterThan(0);

    const geneId = dormantGenes[0]!.id;
    const r = runtime.step('E-ACTIVATE', { geneId });
    expect(r.ok).toBe(true);
  });

  it('ConstraintGene deactivates when activation_cond fails', () => {
    const { ir } = compile('constraint C { check: x > 0, severity: error }');
    const config = lower(ir);
    // Artificially drain energy so activation fails
    const exhaustedConfig = { ...config, omega: { ...config.omega, energy_remaining: 0, confidence: 0 } };

    const dormantGenes = [...exhaustedConfig.genes.values()].filter(g => g.state === 'dormant');
    // With 0 energy and 0 confidence, activation_cond returns false for constraint genes
    const geneId = dormantGenes[0]!.id;
    const host = new NullInvariantHost();
    const runtime = new SECRuntime(exhaustedConfig, { host, max_steps: 5 });
    const r = runtime.step('E-ACTIVATE', { geneId });
    // Activation should fail because energy=0 and confidence=0
    expect(r.ok).toBe(false);
    expect(r.ok ? null : r.error.reason).toBe('premise_violated');
  });

  it('top-level invariant survives maximal step', () => {
    const { ir } = compile(`
      entity User { name: string, age: number }
      invariant Safe { check: true, severity: warning }
    `);
    const config = lower(ir);
    const host = new NullInvariantHost();
    const result = runMaximalStep(config, { host, evolutions: [] });
    // Should succeed - the invariant doesn't block the step
    expect(result.ok).toBe(true);
  });

  it('gene-inline invariants survive maximal step pipeline', () => {
    const { ir } = compile(`
      entity Task { title: string, done: boolean }
      gene constraint Safety { rule: string, invariant Safe { check: true, severity: error } }
    `);
    const config = lower(ir);
    const host = new NullInvariantHost();
    const result = runMaximalStep(config, { host, evolutions: [] });
    expect(result.ok).toBe(true);
    // At least one ConstraintGene should be present
    const constraintGenes = [...result.configuration.genes.values()]
      .filter((g: Gene) => g.gene_type === 'ConstraintGene');
    expect(constraintGenes.length).toBe(1);
  });

  it('runMaximalStep with invariant gene shows it in gene map', () => {
    const { ir } = compile('invariant I { check: true, severity: error }');
    const config = lower(ir);
    const host = new NullInvariantHost();
    const result = runMaximalStep(config, { host, evolutions: [] });

    // After the step, the invariant gene should still be present
    const genes = [...result.configuration.genes.values()];
    expect(genes.length).toBe(1);
    expect(genes[0]!.gene_type).toBe('ConstraintGene');
  });
});

describe('Invariant Round-Trip', () => {
  it('invariant → IR → SEC Configuration is deterministic', () => {
    const src = 'invariant Safe { check: x > 0, severity: error, message: "must be safe" }';
    const { ir: ir1 } = compile(src);
    const { ir: ir2 } = compile(src);

    const config1 = lower(ir1);
    const config2 = lower(ir2);

    expect(config1.genes.size).toBe(config2.genes.size);
    expect(config1.xi.entity_count).toBe(config2.xi.entity_count);
    expect(config1.xi.gene_count).toBe(config2.xi.gene_count);
  });

  it('multiple invariants compile and lower independently', () => {
    const { ir } = compile(`
      invariant Safety { check: true, severity: error }
      invariant Security { check: true, severity: warning }
      invariant Quality { check: true, severity: info }
    `);
    const config = lower(ir);
    expect(config.genes.size).toBe(3);
    const types = [...config.genes.values()].map(g => g.gene_type);
    expect(types.every(t => t === 'ConstraintGene')).toBe(true);
  });
});
