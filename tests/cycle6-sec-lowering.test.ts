import { describe, it, expect } from 'vitest';
import { GsplCompilerEngine } from '../packages/gspl-compiler/src/index.js';
import { lowerToSEC, type GsplSECContext } from '../packages/gspl-compiler/src/sec-lowering.js';
import {
  SECRuntime,
  NullInvariantHost,
  defaultPhysicalState,
  emptyConfiguration,
  type Gene,
  type Configuration,
} from '../packages/runtime-core/src/sec-runtime.js';
import type { IRSymbol } from '../packages/gspl-compiler/src/index.js';

const BASIC_GSPL = `entity User { name: string, email: string }
entity Post { title: string, body: string }
relationship User_authored_Post { from: User, as: Post }
goal blogPlatform { description: "Build blog", priority: high, dependencies: [User, Post], estimated_effort: 30 }`;

const SEED_GSPL = `seed BlogSeed {
  intent: buildBlog,
  constraint: noDeadLinks,
  capability: codeGen,
  meta { confidence: 8, completeness: 0 }
}

gene intent buildBlog {
  confidence: 0.9,
  dependencies: [User, Post]
}`;

function compile(source: string) {
  const engine = new GsplCompilerEngine();
  const r = engine.compileSource(source, 't.gspl');
  if (!r.ir) throw new Error('Compilation failed: ' + JSON.stringify(r.errors));
  return { engine, ir: r.ir };
}

// ═══════════════ Lowering: Entity → Node ═══════════════

describe('SEC Lowering - Entity → Graph Node', () => {
  const { ir } = compile(BASIC_GSPL);
  const config = lowerToSEC(ir);

  it('entities become graph nodes', () => {
    expect(config.graph.nodes.size).toBeGreaterThanOrEqual(2);
    const nodeNames = [...config.graph.nodes.values()].map((n: IRSymbol) => n.name);
    expect(nodeNames).toContain('User');
    expect(nodeNames).toContain('Post');
  });

  it('graph nodes preserve IRSymbol data', () => {
    const userNode = [...config.graph.nodes.values()].find((n: IRSymbol) => n.name === 'User')!;
    expect(userNode.kind).toBe('entity');
    expect(userNode.children.length).toBe(2); // name, email properties
  });
});

// ═══════════════ Lowering: Relationship → Edge ═══════════════

describe('SEC Lowering - Relationship → Graph Edge', () => {
  const { ir } = compile(BASIC_GSPL);
  const config = lowerToSEC(ir);

  it('relationships become graph edges', () => {
    expect(config.graph.edges.size).toBeGreaterThanOrEqual(1);
  });

  it('edge has correct source and target', () => {
    const edge = [...config.graph.edges.values()][0]!;
    // Relationship name disambiguates direction via underscore convention
    expect(edge.source.length).toBeGreaterThan(0);
    expect(edge.target.length).toBeGreaterThan(0);
    expect(edge.label).toContain('authored');
  });
});

// ═══════════════ Lowering: Goal → Gene ═══════════════

describe('SEC Lowering - Goal → Gene', () => {
  const { ir } = compile(BASIC_GSPL);
  const config = lowerToSEC(ir);

  it('goals become genes', () => {
    expect(config.genes.size).toBeGreaterThanOrEqual(1);
  });

  it('goal gene has IntentGene type', () => {
    const gene = [...config.genes.values()].find((g: Gene) =>
      g.gene_type === 'IntentGene'
    );
    expect(gene).toBeDefined();
    expect(gene!.state).toBe('dormant');
  });

  it('goal gene has priority from GSPL priority', () => {
    const gene = [...config.genes.values()].find((g: Gene) =>
      g.gene_type === 'IntentGene'
    )!;
    expect(gene.priority).toBe(8); // 'high' → 8
  });

  it('goal gene activation_cond is callable and returns boolean', () => {
    const gene = [...config.genes.values()].find((g: Gene) =>
      g.gene_type === 'IntentGene'
    )!;
    const result = gene.activation_cond(defaultPhysicalState());
    expect(typeof result).toBe('boolean');
  });

  it('goal gene activation_cond is true with sufficient energy', () => {
    const gene = [...config.genes.values()].find((g: Gene) =>
      g.gene_type === 'IntentGene'
    )!;
    expect(gene.activation_cond(defaultPhysicalState())).toBe(true);
  });
});

// ═══════════════ Lowering: Context (xi) ═══════════════

describe('SEC Lowering - Context', () => {
  const { ir } = compile(BASIC_GSPL);
  const config = lowerToSEC(ir);
  const ctx = config.xi;

  it('context preserves source file', () => {
    expect(ctx.source_file).toBe('t.gspl');
  });

  it('context preserves IR id', () => {
    expect(ctx.ir_id.length).toBeGreaterThan(0);
  });

  it('context has correct entity and goal counts', () => {
    expect(ctx.entity_count).toBe(2);
    expect(ctx.goal_count).toBe(1);
  });

  it('physical state is initialized from IR', () => {
    expect(config.omega.knowledge_complexity).toBeGreaterThan(0);
    expect(config.omega.confidence).toBeGreaterThan(0);
  });
});

// ═══════════════ Lowering: Seed + Gene → Gene ═══════════════

describe('SEC Lowering - Seed/Gene → Gene', () => {
  it('seed becomes IntentGene', () => {
    const { ir } = compile(`seed TestSeed { intent: test, meta { confidence: 5, completeness: 0 } }`);
    const config = lowerToSEC(ir);
    const seedGene = [...config.genes.values()].find((g: Gene) => g.gene_type === 'IntentGene');
    expect(seedGene).toBeDefined();
    expect(seedGene!.state).toBe('dormant');
  });

  it('gene becomes EvolutionGene', () => {
    const { ir } = compile(`gene intent testGene { confidence: 0.5 }`);
    const config = lowerToSEC(ir);
    const gene = [...config.genes.values()].find((g: Gene) => g.gene_type === 'EvolutionGene');
    expect(gene).toBeDefined();
  });

  it('constraint becomes ConstraintGene', () => {
    const { ir } = compile(`constraint posAge { check: age > 0, severity: error }`);
    const config = lowerToSEC(ir);
    const gene = [...config.genes.values()].find((g: Gene) => g.gene_type === 'ConstraintGene');
    expect(gene).toBeDefined();
  });

  it('capability becomes CapabilityGene', () => {
    const { ir } = compile(`capability codeGen { models: ["gpt-4"], permissions: ["read"], cost_estimate: 0.05, latency_estimate_ms: 2000 }`);
    const config = lowerToSEC(ir);
    const gene = [...config.genes.values()].find((g: Gene) => g.gene_type === 'CapabilityGene');
    expect(gene).toBeDefined();
  });

  it('workflow becomes ArchitectureGene', () => {
    const { ir } = compile(`workflow deploy { parallel: false, timeout: 600, steps: [{ name: build, action: compile }] }`);
    const config = lowerToSEC(ir);
    const gene = [...config.genes.values()].find((g: Gene) => g.gene_type === 'ArchitectureGene');
    expect(gene).toBeDefined();
  });
});

// ═══════════════ Lowering → SEC Runtime Integration ═══════════════

describe('SEC Lowering - Runtime Integration', () => {
  it('lowered config runs in SECRuntime without errors', () => {
    const { ir } = compile(BASIC_GSPL);
    const config = lowerToSEC(ir);

    const runtime = new SECRuntime(config, {
      host: new NullInvariantHost(),
      max_steps: 10,
    });

    // Configuration should be accessible
    expect(runtime.configuration()).toBeDefined();
    expect(runtime.transitions()).toHaveLength(0);
    expect(runtime.attempts()).toBe(0);
  });

  it('lowered config enables gene activation via SEC step', () => {
    const { ir } = compile(BASIC_GSPL);
    const config = lowerToSEC(ir);

    const runtime = new SECRuntime(config, {
      host: new NullInvariantHost(),
      max_steps: 100,
    });

    // Find a goal gene to activate
    const geneIds = [...config.genes.keys()];
    expect(geneIds.length).toBeGreaterThan(0);

    const goalGeneId = geneIds.find(id => {
      const g = config.genes.get(id)!;
      return g.gene_type === 'IntentGene' && g.state === 'dormant';
    });
    expect(goalGeneId).toBeDefined();

    // Activate the gene
    const result = runtime.step('E-ACTIVATE', { geneId: goalGeneId });
    expect(result.ok).toBe(true);
  });

  it('lowered config has summary with zero steps initially', () => {
    const { ir } = compile(BASIC_GSPL);
    const config = lowerToSEC(ir);

    const runtime = new SECRuntime(config, {
      host: new NullInvariantHost(),
      max_steps: 10,
    });

    const summary = runtime.summary();
    expect(summary.steps).toBe(0);
    expect(summary.start_generation).toBe(0);
  });

  it('lowered config is deterministic (same IR → same config)', () => {
    const { ir: ir1 } = compile(BASIC_GSPL);
    const { ir: ir2 } = compile(BASIC_GSPL);

    const config1 = lowerToSEC(ir1);
    const config2 = lowerToSEC(ir2);

    // Same source → same entity count, gene count
    expect(config1.graph.nodes.size).toBe(config2.graph.nodes.size);
    expect(config1.graph.edges.size).toBe(config2.graph.edges.size);
    expect(config1.genes.size).toBe(config2.genes.size);
  });

  it('empty IR produces valid (empty) configuration', () => {
    const emptyIR = {
      ir_id: 'empty', source_file: 'empty.gspl', version: 1,
      modules: [], globalSymbols: {}, diagnostics: [],
      compiled_at: new Date().toISOString(),
    };
    const config = lowerToSEC(emptyIR);
    expect(config.graph.nodes.size).toBe(0);
    expect(config.graph.edges.size).toBe(0);
    expect(config.genes.size).toBe(0);
    expect(config.xi.entity_count).toBe(0);
    expect(config.xi.goal_count).toBe(0);
  });
});
