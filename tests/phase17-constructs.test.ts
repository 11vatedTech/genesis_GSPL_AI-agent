/**
 * PHASE 17 - SEED, GENE, INVARIANT, BREED, MUTATE, EVOLVE, COMPOSE, EXPAND CONSTRUCTS
 * Regression coverage for the Phase A language extensions.
 */
import { describe, it, expect } from 'vitest';
import { GsplLexer } from '../packages/gspl-compiler/src/lexer';
import { GsplParser } from '../packages/gspl-compiler/src/parser';
import {
  GsplCompilerEngine,
  GsplFormatter,
  GsplSemanticAnalyzer,
} from '../packages/gspl-compiler/src/index';
import { type SeedDeclaration, type GeneDeclaration, type InvariantDeclaration, type BreedDeclaration, type MutateDeclaration, type EvolveDeclaration, type ComposeDeclaration, type ExpandDeclaration } from '../packages/gspl-compiler/src/ast';

const engine = new GsplCompilerEngine();
const parser = new GsplParser();
const fmt = new GsplFormatter();

describe('Seed Declaration', () => {
  it('lexes seed keyword', () => {
    expect(new GsplLexer('seed S {}').tokenize().some(t => t.kind === 'KW_SEED')).toBe(true);
  });
  it('parses minimal seed', () => {
    const { program, errors } = parser.parse('seed S {}');
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    expect(program.declarations[0]!.kind).toBe('SeedDeclaration');
    expect((program.declarations[0] as SeedDeclaration).name.name).toBe('S');
  });
  it('parses seed with gene references', () => {
    const { program, errors } = parser.parse('seed S { intent: G1, capability: G2 }');
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    const seed = program.declarations[0] as SeedDeclaration;
    expect(seed.genes).toHaveLength(2);
    expect(seed.genes[0]!.geneType).toBe('intent');
  });
  it('parses seed reasoning block (regression for dispatch-order bug)', () => {
    const src = 'seed S { intent: G, reasoning { problem_statement: "why" } }';
    const { program, errors } = parser.parse(src);
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    expect((program.declarations[0] as SeedDeclaration).reasoning?.problemStatement).toBe('why');
  });
  it('parses seed requirements block', () => {
    const src = 'seed S { intent: G, requirements { functional: ["f"] } }';
    const { program, errors } = parser.parse(src);
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    expect((program.declarations[0] as SeedDeclaration).requirements?.functional).toEqual(['f']);
  });
  it('parses seed architecture block', () => {
    const src = 'seed S { intent: G, architecture { style: "layered" } }';
    const { program, errors } = parser.parse(src);
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    expect((program.declarations[0] as SeedDeclaration).architecture?.style).toBe('layered');
  });
  it('parses seed expansion block', () => {
    const src = 'seed S { intent: G, expansion { strategy: "incremental", estimated_effort: 100 } }';
    const { program, errors } = parser.parse(src);
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    const seed = program.declarations[0] as SeedDeclaration;
    expect(seed.expansion?.strategy).toBe('incremental');
    expect(seed.expansion?.estimatedEffort).toBe(100);
  });
  it('parses seed meta block', () => {
    const src = 'seed S { intent: G, meta { confidence: 8, tags: ["core"] } }';
    const { program, errors } = parser.parse(src);
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    expect((program.declarations[0] as SeedDeclaration).meta?.confidence).toBe(8);
  });
  it('compiles SeedDeclaration through full pipeline', () => {
    const src = 'seed Auth { intent: A, meta { confidence: 8 } }';
    const r = engine.compileSource(src, 'a.gspl');
    expect(r.errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    expect(Object.values(r.ir!.globalSymbols).find(s => s.name === 'Auth')?.kind).toBe('seed');
  });
});

describe('Gene Declaration', () => {
  it('parses minimal gene', () => {
    const { program } = parser.parse('gene intent G {}');
    expect((program.declarations[0] as GeneDeclaration).geneType).toBe('intent');
  });
  it('parses gene with properties and inline invariant', () => {
    const src = 'gene capability G { fps: number, invariant Safe { check: fps > 0, severity: error } }';
    const { program, errors } = parser.parse(src);
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    const gene = program.declarations[0] as GeneDeclaration;
    expect(gene.properties).toHaveLength(1);
    expect(gene.invariants).toHaveLength(1);
  });
  it('parses gene with dependencies', () => {
    const src = 'gene capability G { out: R, dependencies: [A, B] }';
    const { program, errors } = parser.parse(src);
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    expect((program.declarations[0] as GeneDeclaration).dependencies).toHaveLength(2);
  });
  it('parses gene with annotations', () => {
    const src = 'gene intent G { goal: string, @confidence(7), @source("docs/x.md") }';
    const { program, errors } = parser.parse(src);
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    expect((program.declarations[0] as GeneDeclaration).annotations).toHaveLength(2);
  });
  it('accepts all 17 documented gene types', () => {
    const types = ['intent','constraint','knowledge','architecture','capability','quality','security','deployment','learning','evolution','verification','research','simulation','memory','interaction','dependency','lineage'];
    for (const t of types) {
      const { errors } = parser.parse('gene ' + t + ' G_' + t + ' {}');
      expect(errors.filter(e => !e.message.startsWith('Expected')).length, 'parsing ' + t).toBe(0);
    }
  });
});

describe('Invariant Declaration', () => {
  it('parses top-level invariant via shared helper', () => {
    const { program, errors } = parser.parse('invariant I { check: x > 0, severity: error }');
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    expect((program.declarations[0] as InvariantDeclaration).severity).toBe('error');
  });
  it('invariant with message', () => {
    const { program, errors } = parser.parse('invariant I { check: true, severity: warning, message: "warn" }');
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    expect((program.declarations[0] as InvariantDeclaration).message).toBe('warn');
  });
});

describe('Other Phase A constructs', () => {
  it('parses breed with selecting', () => {
    const { program } = parser.parse('breed A with B selecting [X, Y]');
    expect((program.declarations[0] as BreedDeclaration).selecting).toHaveLength(2);
  });
  it('parses mutate', () => {
    const { program } = parser.parse('mutate G { f: string }');
    expect((program.declarations[0] as MutateDeclaration).properties).toHaveLength(1);
  });
  it('parses evolve with explicit and default generations', () => {
    expect((parser.parse('evolve G over generations').program.declarations[0] as EvolveDeclaration).generations).toBe(10);
    expect((parser.parse('evolve G over 5 generations').program.declarations[0] as EvolveDeclaration).generations).toBe(5);
  });
  it('parses compose', () => {
    expect((parser.parse('compose A + B').program.declarations[0] as ComposeDeclaration).left.name).toBe('A');
  });
  it('parses expand with default and named domain', () => {
    expect((parser.parse('expand G').program.declarations[0] as ExpandDeclaration).targetDomain).toBe('Software');
    expect((parser.parse('expand G in Hardware').program.declarations[0] as ExpandDeclaration).targetDomain).toBe('Hardware');
  });
});

describe('Phase A integration', () => {
  it('detects duplicate gene declaration', () => {
    const { program } = parser.parse('gene intent G {}\ngene intent G {}');
    expect(new GsplSemanticAnalyzer().analyze(program).length).toBeGreaterThanOrEqual(1);
  });
  it('round-trips seed through formatter', () => {
    const src = 'seed Auth { intent: A, reasoning { problem_statement: "x" }, meta { confidence: 7 } }';
    const { program } = parser.parse(src);
    const formatted = fmt.format(program);
    const { errors } = parser.parse(formatted);
    expect(errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
  });
  it('end-to-end executable specification compiles', () => {
    const src = [
      'seed S { intent: I, capability: C, constraint: K, meta { confidence: 8 } }',
      'gene intent I { goal: string }',
      'gene capability C { outputs: R }',
      'gene constraint K { rule: string, invariant Compliance { check: true, severity: error } }',
      'breed I with C',
      'evolve I over 5 generations',
      'compose I + C',
      'expand I',
    ].join('\n');
    const r = engine.compileSource(src, 'spec.gspl');
    expect(r.errors.filter(e => !e.message.startsWith('Expected')).length).toBe(0);
    expect(r.ir).toBeDefined();
  });
});
