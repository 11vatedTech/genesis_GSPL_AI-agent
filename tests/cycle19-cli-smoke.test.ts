/**
 * CYCLE 19 — CLI E2E SMOKE TEST
 * ==============================
 * Simulates the full CLI workflow programmatically:
 *   init --scaffold → compile → lowerToSEC → runMaximalStep
 * Verifies the entire GSPL agent pipeline from source to SEC runtime.
 */
import { describe, it, expect } from 'vitest';
import { GsplCompilerEngine, lowerToSEC } from '../packages/gspl-compiler/src/index';
import { runMaximalStep, NullInvariantHost } from '../packages/runtime-core/src/sec-runtime';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

// ═══════════════ SCAFFOLD CONTENT (same as CLI --scaffold) ═══════════════
const SCAFFOLD = `// Genesis GSPL Agent — Sample Seed + Gene + Invariant
// ========================================================

seed AutonomousEngineer {
  capability: CodeGenerator,
  goal: ArchitectureDesigner,
}

gene capability CodeGenerator {
  language: string,
  target: string,
  dependencies: [ModelRouter, ValidationPipeline],
  invariant SafeGeneration {
    check: true,
    severity: error,
    message: "Generator must produce safe output"
  },
}

gene goal ArchitectureDesigner {
  patterns: [string],
  max_depth: number,
  auto_approve: boolean,
  invariant DesignReview {
    check: max_depth > 0,
    severity: warning,
    message: "Design depth must be positive"
  },
}

invariant GlobalSafety {
  check: true,
  severity: error,
  message: "Global safety invariant — always active"
}
`;

describe('CLI E2E Smoke — Init → Compile → Run', () => {

  let tmpFile: string;

  // Setup: create temp .gspl file with scaffold content
  function createTempFile(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gspl-smoke-'));
    const file = path.join(dir, 'genesis.gspl');
    fs.writeFileSync(file, SCAFFOLD, 'utf-8');
    return file;
  }

  beforeEach(() => {
    tmpFile = createTempFile();
  });

  afterEach(() => {
    try { fs.rmSync(path.dirname(tmpFile), { recursive: true }); } catch {}
  });

  it('init: scaffold file exists and contains seed+gene+invariant', () => {
    const content = fs.readFileSync(tmpFile, 'utf-8');
    expect(content).toContain('seed AutonomousEngineer');
    expect(content).toContain('gene capability CodeGenerator');
    expect(content).toContain('gene goal ArchitectureDesigner');
    expect(content).toContain('invariant GlobalSafety');
    expect(content).toContain('invariant SafeGeneration');
    expect(content).toContain('invariant DesignReview');
  });

  it('compile: parses scaffold without errors', () => {
    const engine = new GsplCompilerEngine();
    const result = engine.compileSource(SCAFFOLD, 'genesis.gspl');

    expect(result.errors).toHaveLength(0);
    expect(result.ir).not.toBeNull();
  });

  it('compile: produces IR with expected symbols', () => {
    const engine = new GsplCompilerEngine();
    const result = engine.compileSource(SCAFFOLD, 'genesis.gspl');

    const symbols = result.ir!.globalSymbols;
    const kinds = Object.values(symbols).map(s => s.kind);

    expect(kinds).toContain('seed');
    expect(kinds).toContain('gene');
    expect(kinds).toContain('invariant');
  });

  it('compile: genes have children (properties + invariants)', () => {
    const engine = new GsplCompilerEngine();
    const result = engine.compileSource(SCAFFOLD, 'genesis.gspl');

    const genes = Object.values(result.ir!.globalSymbols).filter(s => s.kind === 'gene');
    expect(genes.length).toBeGreaterThanOrEqual(2);

    for (const gene of genes) {
      // Each gene should have property children and possibly invariant children
      expect(gene.children.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('lower: produces SEC Configuration from compiled IR', () => {
    const engine = new GsplCompilerEngine();
    const result = engine.compileSource(SCAFFOLD, 'genesis.gspl');
    const config = lowerToSEC(result.ir!);

    expect(config.genes.size).toBeGreaterThanOrEqual(1);
    expect(config.graph).toBeDefined();
    expect(config.omega.energy_remaining).toBeGreaterThan(0);
  });

  it('run: SEC runtime processes configuration', () => {
    const engine = new GsplCompilerEngine();
    const result = engine.compileSource(SCAFFOLD, 'genesis.gspl');
    const config = lowerToSEC(result.ir!);

    const host = new NullInvariantHost();
    const step = runMaximalStep(config, { host, evolutions: [] });

    expect(step.ok).toBe(true);
    expect(step.configuration.generation).toBeGreaterThanOrEqual(config.generation);
  });

  it('run: multiple maximal steps advance generation', () => {
    const engine = new GsplCompilerEngine();
    const result = engine.compileSource(SCAFFOLD, 'genesis.gspl');
    let config = lowerToSEC(result.ir!);

    const host = new NullInvariantHost();
    let steps = 0;
    for (let i = 0; i < 10; i++) {
      const step = runMaximalStep(config, { host, evolutions: [] });
      if (!step.ok) break;
      config = step.configuration;
      steps++;
      if (step.terminal) break;
    }

    expect(steps).toBeGreaterThanOrEqual(1);
    expect(config.generation).toBeGreaterThanOrEqual(1);
  });

  it('full pipeline: file → compile → lower → run → verify gene states', () => {
    const engine = new GsplCompilerEngine();
    const result = engine.compileSource(SCAFFOLD, 'genesis.gspl');
    expect(result.errors).toHaveLength(0);

    const config = lowerToSEC(result.ir!);
    expect(config.genes.size).toBeGreaterThanOrEqual(1);

    const host = new NullInvariantHost();
    const step = runMaximalStep(config, { host, evolutions: [] });
    expect(step.ok).toBe(true);

    // Verify gene states are tracked
    const geneStates = [...step.configuration.genes.values()].map(g => g.state);
    expect(geneStates.length).toBeGreaterThanOrEqual(1);
    // All genes should have a valid state
    for (const state of geneStates) {
      expect(['dormant', 'active', 'dead']).toContain(state);
    }
  });

  it('determinism: same scaffold → same pipeline output', () => {
    const e1 = new GsplCompilerEngine();
    const e2 = new GsplCompilerEngine();

    const r1 = e1.compileSource(SCAFFOLD, 'genesis.gspl');
    const r2 = e2.compileSource(SCAFFOLD, 'genesis.gspl');

    const c1 = lowerToSEC(r1.ir!);
    const c2 = lowerToSEC(r2.ir!);

    expect(c1.genes.size).toBe(c2.genes.size);
    expect(c1.graph.nodes.size).toBe(c2.graph.nodes.size);
    expect(c1.omega.energy_remaining).toBe(c2.omega.energy_remaining);
  });
});
