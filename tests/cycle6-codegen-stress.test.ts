import { describe, it, expect } from 'vitest';
import { GsplCompilerEngine, type CodeGenTarget } from '../packages/gspl-compiler/src/index.js';

// Generate a large GSPL program with N entities, relationships, and goals
function generateLargeGspl(entityCount: number): string {
  const lines: string[] = [];

  // Generate entities with varied property types
  for (let i = 1; i <= entityCount; i++) {
    const props = [
      `name: string`,
      `id: number`,
      `active: boolean`,
      `description: string`,
      `score: number`,
      `category: string`,
    ];
    lines.push(`entity Entity${i} { ${props.slice(0, 2 + (i % 5)).join(', ')} }`);
  }

  // Generate relationships connecting entities
  for (let i = 1; i <= Math.min(entityCount - 1, 30); i++) {
    const from = `Entity${i}`;
    const to = `Entity${i + 1}`;
    lines.push(`relationship ${from}_links_${to} { from: ${from}, as: ${to} }`);
  }

  // Generate a few goals
  for (let i = 1; i <= 3; i++) {
    const deps = Array.from({ length: Math.min(5, entityCount) }, (_, j) => `Entity${j + 1}`).join(', ');
    lines.push(`goal Goal${i} { description: "Goal number ${i}", priority: high, dependencies: [${deps}], estimated_effort: ${i * 10} }`);
  }

  return lines.join('\n');
}

const LARGE_GSPL = generateLargeGspl(60);

describe('Cycle 6 - Stress Test (60 entities)', () => {
  const engine = new GsplCompilerEngine();

  it('compiles 60 entities without errors', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    expect(r.errors).toHaveLength(0);
    expect(r.ir).toBeDefined();
    expect(Object.keys(r.ir!.globalSymbols).length).toBeGreaterThanOrEqual(60);
  });

  it('TypeScript output has 60 interfaces', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    const ts = engine.emitCode(r.ir!, 'typescript').output;
    const ifaceCount = (ts.match(/export interface Entity\d+ \{/g) || []).length;
    expect(ifaceCount).toBe(60);
  });

  it('TypeScript output has relationship interfaces', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    const ts = engine.emitCode(r.ir!, 'typescript').output;
    expect(ts).toContain('export interface Entity1_links_Entity2Relationship');
    expect(ts).toContain('export interface Entity29_links_Entity30Relationship');
  });

  it('TypeScript output has Goals type alias with all goals', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    const ts = engine.emitCode(r.ir!, 'typescript').output;
    expect(ts).toContain('export type Goals');
    expect(ts).toContain('Goal1:');
    expect(ts).toContain('Goal3:');
  });

  it('JSON Schema has 60 definitions', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    const schemaStr = engine.emitCode(r.ir!, 'json-schema').output;
    const schema = JSON.parse(schemaStr);
    const defKeys = Object.keys(schema.definitions);
    expect(defKeys.length).toBe(60);
    // All definitions are type object
    for (const key of defKeys) {
      expect(schema.definitions[key].type).toBe('object');
    }
  });

  it('JSON Schema has valid $ref entries for all entities', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    const schemaStr = engine.emitCode(r.ir!, 'json-schema').output;
    const schema = JSON.parse(schemaStr);
    for (let i = 1; i <= 60; i++) {
      expect(schema.properties[`Entity${i}`].$ref).toBe(`#/definitions/Entity${i}`);
    }
  });

  it('Graphviz has 60 entity nodes', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    const dot = engine.emitCode(r.ir!, 'graphviz').output;
    const nodeCount = (dot.match(/\{\w+\|entity\}/g) || []).length;
    expect(nodeCount).toBe(60);
  });

  it('Graphviz has relationship edges', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    const dot = engine.emitCode(r.ir!, 'graphviz').output;
    // Should have edges for underscore-named relationships
    expect(dot).toContain('"Entity1_links_Entity2" -> "Entity2"');
    expect(dot).toContain('"Entity29_links_Entity30" -> "Entity30"');
  });

  it('Mermaid has 60 class definitions', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    const mermaid = engine.emitCode(r.ir!, 'mermaid').output;
    const classCount = (mermaid.match(/class Entity\d+ \{/g) || []).length;
    expect(classCount).toBe(60);
  });

  it('Mermaid has relationship edges for all connected entities', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    const mermaid = engine.emitCode(r.ir!, 'mermaid').output;
    expect(mermaid).toMatch(/Entity1 -- Entity2/);
    expect(mermaid).toMatch(/Entity29 -- Entity30/);
  });

  it('all 4 targets produce output within performance bounds', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    const start = Date.now();
    for (const target of ['typescript', 'json-schema', 'graphviz', 'mermaid'] as CodeGenTarget[]) {
      const result = engine.emitCode(r.ir!, target);
      expect(result.output.length).toBeGreaterThan(1000);
    }
    const elapsed = Date.now() - start;
    // All 4 targets should complete in under 5 seconds
    expect(elapsed).toBeLessThan(5000);
  });

  it('emitAll produces 4 valid results for 60 entities', () => {
    const r = engine.compileSource(LARGE_GSPL, 'stress.gspl');
    const results = engine.emitAllTargets(r.ir!);
    expect(results).toHaveLength(4);
    for (const res of results) {
      expect(res.output.length).toBeGreaterThan(500);
      expect(res.generated_at).toBeDefined();
    }
  });
});
