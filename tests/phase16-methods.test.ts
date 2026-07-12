import { describe, it, expect, beforeAll } from 'vitest';
import { GsplCompilerEngine } from '../packages/gspl-compiler/src/index';

describe('Phase 16 - Constraint Satisfiability', () => {
  const engine = new GsplCompilerEngine();

  it('empty program is satisfiable', () => {
    const r = engine.checkConstraintSatisfiability('');
    expect(r.satisfiable).toBe(true);
    expect(r.totalConstraints).toBe(0);
  });

  it('literal true constraint is satisfied', () => {
    const r = engine.checkConstraintSatisfiability('constraint c { check: true, severity: error }');
    expect(r.satisfiable).toBe(true);
    expect(r.satisfiedCount).toBe(1);
  });

  it('literal false constraint is violated', () => {
    const r = engine.checkConstraintSatisfiability('constraint c { check: false, severity: error }');
    expect(r.satisfiable).toBe(false);
    expect(r.violations.length).toBe(1);
  });

  it('binary AND with both true', () => {
    const r = engine.checkConstraintSatisfiability('constraint c { check: true && true, severity: error }');
    expect(r.satisfiable).toBe(true);
  });

  it('unary NOT flips satisfiability', () => {
    const r = engine.checkConstraintSatisfiability('constraint c { check: !false, severity: error }');
    expect(r.satisfiable).toBe(true);
  });

  it('multiple constraints tracked separately', () => {
    const r = engine.checkConstraintSatisfiability('constraint a { check: true, severity: error }\nconstraint b { check: false, severity: warning, message: "fails" }');
    expect(r.totalConstraints).toBe(2);
    expect(r.satisfiedCount).toBe(1);
    expect(r.violations.length).toBe(1);
  });

  it('parse errors make unsatisfiable', () => {
    const r = engine.checkConstraintSatisfiability('@@@invalid');
    expect(r.satisfiable).toBe(false);
  });
});

describe('Phase 16 - Cached Compilation', () => {
  const engine = new GsplCompilerEngine();

  it('first compile not cached', () => {
    const r = engine.compileCached('entity User { name: string }', 't1.gspl');
    expect(r.cached).toBe(false);
    expect(r.ir).toBeDefined();
  });

  it('second compile of same source is cached', () => {
    const src = 'entity User { name: string, age: number }';
    engine.compileCached(src, 't2.gspl');
    const r = engine.compileCached(src, 't2.gspl');
    expect(r.cached).toBe(true);
  });

  it('different file path uses separate entry', () => {
    const r1 = engine.compileCached('entity A {}', 'a.gspl');
    const r2 = engine.compileCached('entity B {}', 'b.gspl');
    expect(r1.cached).toBe(false);
    expect(r2.cached).toBe(false);
  });

  it('invalidateCache removes entry', () => {
    engine.compileCached('entity X {}', 'x.gspl');
    engine.invalidateCache('x.gspl');
    const r = engine.compileCached('entity X {}', 'x.gspl');
    expect(r.cached).toBe(false);
  });

  it('clearCache removes all', () => {
    engine.compileCached('entity P {}', 'p.gspl');
    engine.compileCached('entity Q {}', 'q.gspl');
    engine.clearCache();
    expect(engine.compileCached('entity P {}', 'p.gspl').cached).toBe(false);
    expect(engine.compileCached('entity Q {}', 'q.gspl').cached).toBe(false);
  });

  it('changed source triggers recompile', () => {
    engine.invalidateCache('ch.gspl');
    engine.compileCached('entity A { x: string }', 'ch.gspl');
    expect(engine.compileCached('entity A { x: number }', 'ch.gspl').cached).toBe(false);
  });

  it('getStats includes cache entries', () => {
    engine.clearCache();
    engine.compileCached('entity A {}', 's1.gspl');
    engine.compileCached('entity B {}', 's2.gspl');
    expect((engine.getStats() as { irCache_entries: number }).irCache_entries).toBe(2);
  });
});

describe('Phase 16 - Module System', () => {
  let GsplModuleResolver: any;
  let GsplFileWatcher: any;

  beforeAll(async () => {
    const mod = await import('../packages/gspl-compiler/src/module-system');
    GsplModuleResolver = mod.GsplModuleResolver;
    GsplFileWatcher = mod.GsplFileWatcher;
  });

  it('module resolver handles missing file', () => {
    const resolver = new GsplModuleResolver();
    const r = resolver.resolve('/nonexistent/module.gspl');
    expect(r.modules.size).toBe(0);
  });

  it('file watcher can be created and closed', () => {
    const watcher = new GsplFileWatcher();
    expect(() => watcher.close()).not.toThrow();
  });

  it('module resolver getModuleCount is 0', () => {
    const resolver = new GsplModuleResolver();
    expect(resolver.getModuleCount()).toBe(0);
  });
});
