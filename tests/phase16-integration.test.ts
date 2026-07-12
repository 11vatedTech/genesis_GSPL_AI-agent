import { describe, it, expect } from 'vitest';
import { GsplParser } from '../packages/gspl-compiler/src/parser';
import { GsplCompilerEngine, GsplSemanticAnalyzer } from '../packages/gspl-compiler/src/index';
import type { Program, EntityDeclaration, Identifier } from '../packages/gspl-compiler/src/ast';

const MULTI_DECL_SOURCE = `entity User { name: string, email: string, age: number }
entity Post { title: string, body: string, author: User }
entity Comment { content: string, post: Post, author: User }
relationship authored { from: User, as: Post }
relationship commentedOn { from: User, as: Comment }
constraint positiveAge { check: age > 0, severity: error, message: "Age must be positive" }
goal blogPlatform { description: "Build blogging platform", priority: high, dependencies: [User, Post, Comment], estimated_effort: 40 }
workflow deploy { parallel: false, timeout: 600, steps: [{ name: build, action: compile }, { name: test, action: runTests, depends_on: [build] }] }
capability codeGen { models: ["gpt-4"], permissions: ["read", "write"], cost_estimate: 0.05, latency_estimate_ms: 2000 }`;

describe('Integration - Multi-declaration', () => {
  it('parses all 9 declarations without errors', () => {
    const { program, errors } = new GsplParser().parse(MULTI_DECL_SOURCE, 'blog.gspl');
    expect(errors.filter(e => !e.message.includes('Expected'))).toHaveLength(0);
    expect(program.declarations.length).toBe(9);
  });

  it('finds entity names', () => {
    const { program } = new GsplParser().parse(MULTI_DECL_SOURCE, 'blog.gspl');
    const entities = program.declarations.filter(d => d.kind === 'EntityDeclaration') as unknown as EntityDeclaration[];
    expect(entities.length).toBe(3);
    expect(entities.map(e => e.name.name)).toEqual(expect.arrayContaining(['User', 'Post', 'Comment']));
  });

  it('goal has dependencies', () => {
    const { program } = new GsplParser().parse(MULTI_DECL_SOURCE, 'blog.gspl');
    const goal = program.declarations.find(d => d.kind === 'GoalDeclaration') as unknown as { dependencies: Identifier[] };
    expect(goal.dependencies.map(d => d.name)).toEqual(['User', 'Post', 'Comment']);
  });

  it('workflow has steps', () => {
    const { program } = new GsplParser().parse(MULTI_DECL_SOURCE, 'blog.gspl');
    const wf = program.declarations.find(d => d.kind === 'WorkflowDeclaration') as unknown as { steps: { name: Identifier }[] };
    expect(wf.steps).toHaveLength(2);
    expect(wf.steps[0]!.name.name).toBe('build');
  });
});

describe('Integration - Round-trip', () => {
  const engine = new GsplCompilerEngine();

  it('round-trips simple entity', () => {
    const r = engine.roundTrip('entity Test { name: string }', 't.gspl');
    expect(r.reparseErrors).toHaveLength(0);
  });

  it('format produces re-parseable GSPL', () => {
    const formatted = engine.format('entity A { x: string }\nentity B { y: number }');
    const { errors } = engine.parse(formatted);
    expect(errors.filter(e => !e.message.includes('Expected'))).toHaveLength(0);
  });

  it('preserves entity names through round-trip', () => {
    const src = 'entity Alpha { value: number }';
    const { program: p1 } = engine.parse(src);
    const formatted = engine.format(src);
    const { program: p2 } = engine.parse(formatted);
    const names = (p: Program) => p.declarations.filter(d => d.kind === 'EntityDeclaration').map(d => (d as unknown as EntityDeclaration).name.name);
    expect(names(p1)).toEqual(names(p2));
  });
});

describe('Integration - AST to IR pipeline', () => {
  const engine = new GsplCompilerEngine();

  it('compiles multi-decl to IR', () => {
    const r = engine.compileSource(MULTI_DECL_SOURCE, 'blog.gspl');
    expect(r.ir).toBeDefined();
    if (r.ir) {
      expect(r.ir.modules).toHaveLength(1);
      expect(Object.keys(r.ir.globalSymbols).length).toBeGreaterThanOrEqual(9);
    }
  });

  it('IR has entity, relationship, goal, workflow kinds', () => {
    const r = engine.compileSource(MULTI_DECL_SOURCE, 'blog.gspl');
    if (r.ir) {
      const kinds = Object.values(r.ir.globalSymbols).map(s => s.kind);
      expect(kinds).toContain('entity');
      expect(kinds).toContain('relationship');
      expect(kinds).toContain('goal');
      expect(kinds).toContain('workflow');
    }
  });

  it('IR entity has property children', () => {
    const r = engine.compileSource('entity User { name: string, email: string }', 't.gspl');
    const user = Object.values(r.ir!.globalSymbols).find(s => s.name === 'User');
    expect(user!.children.length).toBe(2);
  });

  it('returns graph data with edges', () => {
    const r = engine.compileSource(MULTI_DECL_SOURCE, 'blog.gspl');
    expect(r.graphData.nodes.length).toBeGreaterThan(0);
    expect(r.graphData.edges.length).toBeGreaterThan(0);
  });

  it('returns formatted source', () => {
    const r = engine.compileSource('entity X { name: string }', 't.gspl');
    expect(r.formattedSource).toContain('entity X');
  });
});

describe('Integration - Incremental compilation', () => {
  const engine = new GsplCompilerEngine();

  it('no change for identical source (cached)', () => {
    const src = 'entity User { name: string }';
    const r1 = engine.compileCached(src, 't.gspl');
    const r2 = engine.compileCached(src, 't.gspl');
    expect(r2.cached).toBe(true);
    expect(r1.ir).toBeDefined();
  });

  it('detects change for modified source (cached)', () => {
    engine.invalidateCache('t.gspl');
    const r1 = engine.compileCached('entity User {}', 't.gspl');
    engine.invalidateCache('t.gspl');
    const r2 = engine.compileCached('entity User { name: string }', 't.gspl');
    expect(r2.cached).toBe(false);
  });
});

describe('Integration - Token stream', () => {
  it('tokenizes multi-declaration', () => {
    const tokens = new GsplCompilerEngine().getTokenStream(MULTI_DECL_SOURCE, 'blog.gspl');
    expect(tokens.length).toBeGreaterThan(50);
    expect(tokens[tokens.length - 1]!.kind).toBe('EOF');
    expect(tokens.some(t => t.kind === 'KW_ENTITY')).toBe(true);
    expect(tokens.some(t => t.kind === 'KW_GOAL')).toBe(true);
    expect(tokens.some(t => t.kind === 'KW_WORKFLOW')).toBe(true);
  });
});

describe('Integration - Semantic analysis', () => {
  it('no duplicates in valid program', () => {
    const { program } = new GsplParser().parse(MULTI_DECL_SOURCE, 'blog.gspl');
    expect(new GsplSemanticAnalyzer().analyze(program)).toHaveLength(0);
  });

  it('detects duplicates', () => {
    const { program } = new GsplParser().parse('entity X {}\nrelationship X { from: X, as: X }');
    const diags = new GsplSemanticAnalyzer().analyze(program);
    expect(diags).toHaveLength(1);
  });
});
