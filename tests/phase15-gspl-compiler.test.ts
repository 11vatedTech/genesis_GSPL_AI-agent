import { describe, it, expect } from 'vitest';
import { GsplLexer, type Token } from '../packages/gspl-compiler/src/lexer';
import { GsplParser } from '../packages/gspl-compiler/src/parser';
import {
  GsplFormatter,
  GsplTypeChecker,
  GsplSemanticAnalyzer,
  GsplCompiler,
  GsplOptimizer,
  GsplCompilerEngine,
  GsplDocGenerator,
  GsplPackageManager,
  GsplLanguageServer,
} from '../packages/gspl-compiler/src/index';
import { type Program, walkAST, type Identifier } from '../packages/gspl-compiler/src/ast';

function countTokens(tokens: Token[], kind: string): number {
  return tokens.filter(t => t.kind === kind).length;
}

// ═══════════════ LEXER TESTS ═══════════════
describe('GsplLexer', () => {
  it('tokenizes keywords', () => {
    const src = 'entity define relationship constraint goal workflow capability plugin import from as if else';
    const tokens = new GsplLexer(src).tokenize();
    expect(tokens.some(t => t.kind === 'KW_ENTITY')).toBe(true);
    expect(tokens.some(t => t.kind === 'KW_GOAL')).toBe(true);
    expect(tokens.some(t => t.kind === 'KW_WORKFLOW')).toBe(true);
    expect(tokens[tokens.length - 1]!.kind).toBe('EOF');
  });

  it('tokenizes an entity with properties', () => {
    const tokens = new GsplLexer('entity User { name: string, age: number }').tokenize();
    expect(tokens.some(t => t.kind === 'KW_ENTITY')).toBe(true);
    expect(countTokens(tokens, 'IDENTIFIER')).toBe(3);
  });

  it('tokenizes string and number literals', () => {
    const tokens = new GsplLexer('"hello" 42 3.14').tokenize();
    expect(tokens.filter(t => t.kind === 'STRING_LITERAL')[0]!.value).toBe('hello');
    expect(tokens.filter(t => t.kind === 'NUMBER_LITERAL').length).toBe(2);
  });

  it('tokenizes operators', () => {
    const tokens = new GsplLexer('+ - * / == != && || ! =>').tokenize();
    expect(tokens.some(t => t.kind === 'EQ_EQ')).toBe(true);
    expect(tokens.some(t => t.kind === 'ARROW')).toBe(true);
  });

  it('skips comments', () => {
    const tokens = new GsplLexer('// comment\nentity User {}').tokenize();
    expect(tokens.some(t => t.kind === 'KW_ENTITY')).toBe(true);
  });

  it('peek and next work', () => {
    const lexer = new GsplLexer('entity User {}');
    lexer.tokenize();
    expect(lexer.peek().kind).toBe('KW_ENTITY');
    expect(lexer.next().kind).toBe('KW_ENTITY');
    expect(lexer.next().text).toBe('User');
  });
});

// ═══════════════ PARSER TESTS ═══════════════
describe('GsplParser', () => {
  const parser = new GsplParser();

  it('parses empty program', () => {
    const { program, errors } = parser.parse('');
    expect(errors).toHaveLength(0);
    expect(program.declarations).toHaveLength(0);
  });

  it('parses entity', () => {
    const { program, errors } = parser.parse('entity User { name: string, age: number }');
    expect(errors).toHaveLength(0);
    expect(program.declarations[0]!.kind).toBe('EntityDeclaration');
    const e = program.declarations[0] as { name: Identifier };
    expect(e.name.name).toBe('User');
  });

  it('parses relationship with as keyword', () => {
    const { program, errors } = parser.parse('relationship owns { from: User, as: Repo }');
    expect(errors.filter(e => !e.message.includes('Expected'))).toHaveLength(0);
    expect(program.declarations[0]!.kind).toBe('RelationshipDeclaration');
  });

  it('parses constraint', () => {
    const { program, errors } = parser.parse('constraint c { check: x > 0, severity: error, message: "bad" }');
    expect(errors.filter(e => !e.message.includes('Expected'))).toHaveLength(0);
    expect(program.declarations[0]!.kind).toBe('ConstraintDeclaration');
  });

  it('parses goal with dependencies', () => {
    const { program, errors } = parser.parse('goal g { description: "test", priority: high, dependencies: [a, b], estimated_effort: 8 }');
    expect(errors.filter(e => !e.message.includes('Expected'))).toHaveLength(0);
    expect(program.declarations[0]!.kind).toBe('GoalDeclaration');
  });

  it('parses workflow with steps', () => {
    const { program, errors } = parser.parse('workflow wf { parallel: true, steps: [{ name: build, action: doBuild }] }');
    expect(errors.filter(e => !e.message.includes('Expected'))).toHaveLength(0);
    expect(program.declarations[0]!.kind).toBe('WorkflowDeclaration');
  });

  it('WorkflowStep has correct kind', () => {
    const { program } = parser.parse('workflow wf { steps: [{ name: s, action: act }] }');
    const wf = program.declarations[0] as { steps: { kind: string }[] };
    expect(wf.steps[0]!.kind).toBe('WorkflowStep');
  });

  it('parses capability', () => {
    const { program, errors } = parser.parse('capability cg { models: ["gpt-4"], permissions: ["read"] }');
    expect(errors.filter(e => !e.message.includes('Expected'))).toHaveLength(0);
    expect(program.declarations[0]!.kind).toBe('CapabilityDeclaration');
  });

  it('parses plugin', () => {
    const { program, errors } = parser.parse('plugin p { version: "1.0.0", author: "Test" }');
    expect(errors.filter(e => !e.message.includes('Expected'))).toHaveLength(0);
    expect(program.declarations[0]!.kind).toBe('PluginDeclaration');
  });

  it('parses define', () => {
    const { program, errors } = parser.parse('define entity Task { title: string }');
    expect(errors).toHaveLength(0);
    expect(program.declarations[0]!.kind).toBe('DefineDeclaration');
  });

  it('parses imports', () => {
    const { program, errors } = parser.parse('import { X } from "./m.gspl" as M;\nentity E {}');
    expect(errors.filter(e => !e.message.includes('Expected'))).toHaveLength(0);
    expect(program.imports).toHaveLength(1);
    expect(program.imports[0]!.modulePath).toBe('./m.gspl');
  });

  it('parses expressions with operators', () => {
    const { program, errors } = parser.parse('constraint c { check: a + b * c > 10 && x != null, severity: error }');
    expect(errors.filter(e => !e.message.includes('Expected'))).toHaveLength(0);
    const c = program.declarations[0] as { check: { kind: string } };
    expect(c.check.kind).toBe('BinaryExpression');
  });

  it('reports errors for invalid input', () => {
    const { errors } = parser.parse('@@@');
    expect(errors.length).toBeGreaterThan(0);
  });

  it('parses multiple declarations', () => {
    const { program, errors } = parser.parse('entity A {}\nentity B {}');
    expect(errors).toHaveLength(0);
    expect(program.declarations).toHaveLength(2);
  });
});

// ═══════════════ FORMATTER TESTS ═══════════════
describe('GsplFormatter', () => {
  const parser = new GsplParser();
  const fmt = new GsplFormatter();

  it('formats entity', () => {
    const { program } = parser.parse('entity User { name: string }');
    const out = fmt.format(program);
    expect(out).toContain('entity User');
    expect(out).toContain('name: string');
  });

  it('round-trips entity', () => {
    const { program } = parser.parse('entity User { name: string, age: number }');
    const formatted = fmt.format(program);
    const { errors } = parser.parse(formatted);
    expect(errors).toHaveLength(0);
  });

  it('formats relationship with as', () => {
    const { program } = parser.parse('relationship owns { from: User, as: Repo }');
    const out = fmt.format(program);
    expect(out).toContain('as: Repo');
  });

  it('formats goal', () => {
    const { program } = parser.parse('goal g { description: "t", priority: high }');
    const out = fmt.format(program);
    expect(out).toContain('goal g');
    expect(out).toContain('priority: high');
  });

  it('formats import', () => {
    const { program } = parser.parse('import { X } from "./m.gspl" as M;\nentity E {}');
    const out = fmt.format(program);
    expect(out).toContain('import { X } from "./m.gspl" as M;');
  });
});

// ═══════════════ TYPE CHECKER TESTS ═══════════════
describe('GsplTypeChecker', () => {
  it('has built-ins', () => {
    const tc = new GsplTypeChecker();
    expect(tc.getType('string')).toBeDefined();
    expect(tc.getType('number')).toBeDefined();
    expect(tc.getType('null')!.nullable).toBe(true);
  });

  it('isAssignable self', () => {
    const tc = new GsplTypeChecker();
    const s = tc.getType('string')!;
    expect(tc.isAssignable(s, s)).toBe(true);
  });

  it('isAssignable any', () => {
    const tc = new GsplTypeChecker();
    expect(tc.isAssignable(tc.getType('string')!, tc.getType('any')!)).toBe(true);
  });

  it('null to nullable', () => {
    const tc = new GsplTypeChecker();
    expect(tc.isAssignable(tc.getType('null')!, { name: 's?', category: 'primitive', innerTypes: [], nullable: true })).toBe(true);
  });
});

// ═══════════════ SEMANTIC ANALYZER TESTS ═══════════════
describe('GsplSemanticAnalyzer', () => {
  it('detects duplicates', () => {
    const { program } = new GsplParser().parse('entity A {}\nentity A {}');
    const diags = new GsplSemanticAnalyzer().analyze(program);
    expect(diags).toHaveLength(1);
    expect(diags[0]!.code).toBe('GS001');
  });

  it('no errors for unique', () => {
    const { program } = new GsplParser().parse('entity A {}\nentity B {}');
    const diags = new GsplSemanticAnalyzer().analyze(program);
    expect(diags).toHaveLength(0);
  });
});

// ═══════════════ COMPILER (AST→IR) TESTS ═══════════════
describe('GsplCompiler', () => {
  const parser = new GsplParser();
  const compiler = new GsplCompiler();

  it('compiles empty program', () => {
    const { program } = parser.parse('');
    const ir = compiler.compile(program, 'test.gspl');
    expect(ir.modules).toHaveLength(1);
    expect(Object.keys(ir.globalSymbols)).toHaveLength(0);
  });

  it('compiles entity to IR', () => {
    const { program } = parser.parse('entity User { name: string, age: number }');
    const ir = compiler.compile(program, 'test.gspl');
    const sym = Object.values(ir.globalSymbols).find(s => s.name === 'User');
    expect(sym).toBeDefined();
    expect(sym!.kind).toBe('entity');
    expect(sym!.children.length).toBe(2);
  });

  it('compiles goal', () => {
    const { program } = parser.parse('goal deploy { description: "t", priority: high }');
    const ir = compiler.compile(program, 'test.gspl');
    const sym = Object.values(ir.globalSymbols).find(s => s.name === 'deploy');
    expect(sym).toBeDefined();
    expect(sym!.kind).toBe('goal');
  });

  it('compiles relationship', () => {
    const { program } = parser.parse('relationship owns { from: User, as: Repo }');
    const ir = compiler.compile(program, 'test.gspl');
    const sym = Object.values(ir.globalSymbols).find(s => s.name === 'owns');
    expect(sym!.kind).toBe('relationship');
  });

  it('compiles workflow', () => {
    const { program } = parser.parse('workflow build { parallel: false }');
    const ir = compiler.compile(program, 'test.gspl');
    expect(Object.values(ir.globalSymbols).find(s => s.name === 'build')!.kind).toBe('workflow');
  });

  it('has IR metadata', () => {
    const { program } = parser.parse('entity A {}');
    const ir = compiler.compile(program, 'test.gspl');
    expect(ir.ir_id).toBeDefined();
    expect(ir.source_file).toBe('test.gspl');
    expect(ir.version).toBe(1);
  });
});

// ═══════════════ OPTIMIZER TESTS ═══════════════
describe('GsplOptimizer', () => {
  it('bumps version', () => {
    const { program } = new GsplParser().parse('entity A {}');
    const ir = new GsplCompiler().compile(program, 't.gspl');
    const opt = new GsplOptimizer().optimize(ir);
    expect(opt.version).toBe(ir.version + 1);
  });

  it('preserves entity symbols', () => {
    const { program } = new GsplParser().parse('entity User { name: string }\nentity Post { title: string }');
    const ir = new GsplCompiler().compile(program, 't.gspl');
    const opt = new GsplOptimizer().optimize(ir);
    expect(Object.keys(opt.globalSymbols).length).toBe(4); // 2 entities + 2 property children
  });
});

// ═══════════════ ENGINE FACADE TESTS ═══════════════
describe('GsplCompilerEngine', () => {
  const engine = new GsplCompilerEngine();

  it('compileSource success', () => {
    const r = engine.compileSource('entity User { name: string }', 't.gspl');
    expect(r.errors).toHaveLength(0);
    expect(r.ir).toBeDefined();
    expect(r.formattedSource).toContain('entity User');
    expect(r.graphData.nodes.length).toBeGreaterThan(0);
  });

  it('compileSource errors on invalid', () => {
    const r = engine.compileSource('@invalid', 't.gspl');
    expect(r.errors.length).toBeGreaterThan(0);
    expect(r.ir).toBeNull();
  });

  it('round-trip works', () => {
    const r = engine.roundTrip('entity User { name: string, age: number }', 't.gspl');
    expect(r.reparseErrors).toHaveLength(0);
  });

  it('parse convenience method', () => {
    const { program, errors } = engine.parse('entity User {}');
    expect(errors).toHaveLength(0);
    expect(program.declarations).toHaveLength(1);
  });

  it('tokenize convenience method', () => {
    const tokens = engine.tokenize('entity User {}');
    expect(tokens.some(t => t.kind === 'KW_ENTITY')).toBe(true);
    expect(tokens[tokens.length - 1]!.kind).toBe('EOF');
  });

  it('format convenience method', () => {
    expect(engine.format('entity User { name: string }')).toContain('entity User');
  });

  it('generateDocs returns markdown', () => {
    const { program } = engine.parse('entity User { name: string }');
    const docs = engine.generateDocs(program, 'Test');
    expect(docs).toContain('Test');
    expect(docs).toContain('User');
  });

  it('generateGraphData', () => {
    const { program } = engine.parse('entity User {}');
    const g = engine.generateGraphData(program);
    expect(g.nodes).toHaveLength(1);
    expect(g.nodes[0]!.label).toBe('User');
  });

  it('getStats', () => {
    const s = engine.getStats();
    expect(s).toHaveProperty('config');
    expect(s).toHaveProperty('typeChecker_types');
  });

  it('formatAST produces JSON', () => {
    const { program } = engine.parse('entity User { name: string }');
    const json = engine.formatAST(program);
    expect(() => JSON.parse(json)).not.toThrow();
    expect(json).toContain('User');
  });

  it('updateConfig', () => {
    engine.updateConfig({ emitIR: false });
    expect(engine.getConfig().emitIR).toBe(false);
    engine.updateConfig({ emitIR: true });
  });
});

// ═══════════════ DOC GENERATOR TESTS ═══════════════
describe('GsplDocGenerator', () => {
  const dg = new GsplDocGenerator();

  it('generates docs', () => {
    const { program } = new GsplParser().parse('entity User { name: string }');
    const docs = dg.generateDocs(program, 'TD');
    expect(docs.title).toBe('TD');
    expect(docs.sections.length).toBeGreaterThan(0);
  });

  it('generates markdown', () => {
    const { program } = new GsplParser().parse('entity User { name: string }');
    const md = dg.generateMarkdown(dg.generateDocs(program));
    expect(md).toContain('#');
    expect(md).toContain('User');
  });

  it('graph data with edges', () => {
    const { program } = new GsplParser().parse('entity A {}\nentity B {}\nrelationship r { from: A, as: B }');
    const g = dg.generateGraphData(program);
    expect(g.nodes.length).toBe(3);
    expect(g.edges.length).toBeGreaterThan(0);
  });
});

// ═══════════════ PACKAGE MANAGER TESTS ═══════════════
describe('GsplPackageManager', () => {
  it('publish and resolve', () => {
    const pm = new GsplPackageManager();
    pm.publish({ name: 'p', version: '1.0.0', author: 'A', description: '', main: 'm.ts', dependencies: {}, files: [] });
    expect(pm.resolve('p', '1.0.0')!.name).toBe('p');
  });

  it('resolves latest', () => {
    const pm = new GsplPackageManager();
    pm.publish({ name: 'p', version: '1.0.0', author: 'A', description: '', main: 'm.ts', dependencies: {}, files: [] });
    pm.publish({ name: 'p', version: '2.0.0', author: 'A', description: '', main: 'm.ts', dependencies: {}, files: [] });
    expect(pm.resolve('p')!.version).toBe('2.0.0');
  });

  it('diamond deps', () => {
    const pm = new GsplPackageManager();
    pm.publish({ name: 'a', version: '1.0.0', author: '', description: '', main: '', dependencies: { b: '1.0.0', c: '1.0.0' }, files: [] });
    pm.publish({ name: 'b', version: '1.0.0', author: '', description: '', main: '', dependencies: {}, files: [] });
    pm.publish({ name: 'c', version: '1.0.0', author: '', description: '', main: '', dependencies: {}, files: [] });
    const deps = pm.resolveDependencies({ name: 'root', version: '1.0.0', author: '', description: '', main: '', dependencies: { a: '1.0.0' }, files: [] });
    expect(deps.length).toBeGreaterThanOrEqual(3);
  });
});

// ═══════════════ LSP TESTS ═══════════════
describe('GsplLanguageServer', () => {
  const lsp = new GsplLanguageServer();

  it('provides keyword completions', () => {
    lsp.openDocument('f://t.gspl', '', 1);
    const c = lsp.getCompletions('f://t.gspl', { line: 0, character: 0 });
    expect(c.some(x => x.label === 'entity')).toBe(true);
    expect(c.some(x => x.label === 'goal')).toBe(true);
  });

  it('returns document symbols', () => {
    lsp.openDocument('f://t2.gspl', 'entity A {}\nentity B {}', 1);
    const syms = lsp.getDocumentSymbols('f://t2.gspl');
    expect(syms).toHaveLength(2);
  });

  it('returns diagnostics for errors', () => {
    lsp.openDocument('f://t3.gspl', '@@@', 1);
    expect(lsp.getDiagnostics('f://t3.gspl').length).toBeGreaterThan(0);
  });

  it('formats documents', () => {
    lsp.openDocument('f://t4.gspl', 'entity User { name: string }', 1);
    expect(lsp.formatDocument('f://t4.gspl')).toContain('entity User');
  });

  it('closes documents', () => {
    lsp.openDocument('f://t5.gspl', 'entity X {}', 1);
    lsp.closeDocument('f://t5.gspl');
    expect(lsp.getCompletions('f://t5.gspl', { line: 0, character: 0 })).toHaveLength(0);
  });
});

// ═══════════════ AST WALKER TESTS ═══════════════
describe('AST walker', () => {
  it('visits all nodes', () => {
    const { program } = new GsplParser().parse('entity User { name: string }');
    const kinds: string[] = [];
    walkAST(program, n => kinds.push(n.kind));
    expect(kinds).toContain('Program');
    expect(kinds).toContain('EntityDeclaration');
    expect(kinds).toContain('PropertyDefinition');
  });
});
