/**
 * GSPL COMPILER - Complete GSPL Language (Phase 15)
 * ==================================================
 * Facade engine orchestrating: lexer, parser, type system,
 * semantic analysis, constraint solver, compiler, IR, optimizer,
 * incremental compilation, diagnostics, formatter, LSP basics,
 * package manager, doc generator, visual graph export, round-trip.
 */

import { generateUUID } from '@genesis/core-types';

import {
  type Program, type Declaration, type ASTNode,
  type EntityDeclaration, type RelationshipDeclaration,
  type GoalDeclaration, type ConstraintDeclaration,
  type WorkflowDeclaration, type CapabilityDeclaration,
  type PluginDeclaration, type DefineDeclaration,
  type Identifier, type Expression, type TypeExpression,
  type PropertyDefinition, type LiteralExpression,
  type BinaryExpression, type UnaryExpression,
  type CallExpression, type ListExpression,
  type BlockExpression, type IfExpression,
  type BinaryOperator, type UnaryOperator,
  type SourceLocation, type SourceRange,
  type SeedDeclaration, type GeneDeclaration, type InvariantDeclaration,
  type BreedDeclaration, type MutateDeclaration, type EvolveDeclaration,
  type ComposeDeclaration, type ExpandDeclaration,
  type GeneType, type GeneReference,
  loc, range, id, dummyRange, walkAST,
} from './ast';

import { GsplLexer, type Token, type TokenKind } from './lexer';
import { GsplParser, type GsplParseError } from './parser';

// Re-export module system (Phase 17)
export {
  GsplModuleResolver,
  GsplFileWatcher,
  GsplLiveRecompiler,
  type ResolvedModule,
  type ProjectCompilation,
  type WatchEvent,
  type WatchCallback,
  type LiveRecompileOptions,
} from './module-system';

// Re-export SEC lowering bridge (Cycle 6c)
import { lowerToSEC as _lowerToSEC, compileAndLower, type GsplSECContext } from './sec-lowering';
export { _lowerToSEC as lowerToSEC, compileAndLower, type GsplSECContext };

// ═══════════════ INTERMEDIATE REPRESENTATION ═══════════════

export interface GsplIR {
  ir_id: string;
  source_file: string;
  version: number;
  modules: IRModule[];
  globalSymbols: Record<string, IRSymbol>;
  diagnostics: CompilerDiagnostic[];
  compiled_at: string;
}

export interface IRModule {
  module_id: string;
  name: string;
  declarations: string[];
  imports: string[];
  exports: string[];
}

export interface IRSymbol {
  symbol_id: string;
  name: string;
  kind: IRSymbolKind;
  type: IRType;
  location: SourceRange;
  documentation?: string;
  modifiers: string[];
  children: string[];
}

export type IRSymbolKind =
  | 'entity' | 'relationship' | 'constraint' | 'goal'
  | 'workflow' | 'capability' | 'plugin' | 'property' | 'function' | 'variable'
  | 'seed' | 'gene' | 'invariant' | 'breed' | 'mutate' | 'evolve' | 'compose' | 'expand';

export interface IRType {
  type_id: string;
  name: string;
  category: 'primitive' | 'enum' | 'array' | 'map' | 'reference' | 'function' | 'union' | 'unknown';
  innerTypes: string[];
  nullable: boolean;
}

export interface CompilerDiagnostic {
  diagnostic_id: string;
  severity: 'error' | 'warning' | 'info' | 'hint';
  code: string;
  message: string;
  location: SourceRange;
  source: string;
  relatedInfo: Array<{ message: string; location: SourceRange }>;
}

// ═══════════════ TYPE SYSTEM ═══════════════

export interface GsplType {
  name: string;
  category: 'primitive' | 'entity' | 'enum' | 'array' | 'map' | 'reference' | 'function' | 'union' | 'unknown' | 'error';
  innerTypes: GsplType[];
  nullable: boolean;
  sourceNode?: ASTNode;
}

export class GsplTypeChecker {
  private types = new Map<string, GsplType>();
  private errors: CompilerDiagnostic[] = [];

  constructor() {
    this.registerBuiltins();
  }

  private registerBuiltins(): void {
    for (const name of ['string', 'number', 'boolean', 'any', 'void', 'null']) {
      this.types.set(name, { name, category: 'primitive', innerTypes: [], nullable: name === 'null' });
    }
  }

  registerType(name: string, type: GsplType): void {
    this.types.set(name, type);
  }

  getType(name: string): GsplType | undefined {
    return this.types.get(name);
  }

  checkType(node: TypeExpression): GsplType {
    switch (node.kind) {
      case 'PrimitiveType':
        return { name: node.typeName, category: 'primitive', innerTypes: [], nullable: node.nullable };
      case 'EnumType':
        return { name: `enum<${node.values.join('|')}>`, category: 'enum', innerTypes: [], nullable: false };
      case 'ArrayType':
        return { name: 'array', category: 'array', innerTypes: [this.checkType(node.elementType)], nullable: false };
      case 'MapType':
        return { name: 'map', category: 'map', innerTypes: [this.checkType(node.keyType), this.checkType(node.valueType)], nullable: false };
      case 'ReferenceType': {
        const resolved = this.types.get(node.targetName.name);
        if (!resolved) {
          return { name: node.targetName.name, category: 'unknown', innerTypes: [], nullable: false };
        }
        return resolved;
      }
    }
  }

  typeCheck(program: Program): CompilerDiagnostic[] {
    const diags: CompilerDiagnostic[] = [];

    for (const decl of program.declarations) {
      if (decl.kind === 'EntityDeclaration') {
        const entity = decl as unknown as EntityDeclaration;
        for (const prop of entity.properties) {
          const propType = this.checkType(prop.type);
          this.types.set(`${entity.name.name}.${prop.name.name}`, propType);
        }
      }
      if (decl.kind === 'GoalDeclaration') {
        const goal = decl as unknown as GoalDeclaration;
        for (const subGoal of goal.subGoals) {
          this.typeCheck({ kind: 'Program', range: dummyRange(), declarations: [subGoal], imports: [], comments: [] });
        }
      }
    }

    return diags;
  }

  isAssignable(from: GsplType, to: GsplType): boolean {
    const toCat: string = to.category;
    const fromCat: string = from.category;
    if (to.name === 'any' || toCat === 'unknown') return true;
    if (from.name === to.name) return true;
    if (from.name === 'null' && to.nullable) return true;
    if (fromCat === 'array' && toCat === 'array') {
      if (from.innerTypes.length > 0 && to.innerTypes.length > 0) {
        return this.isAssignable(from.innerTypes[0]!, to.innerTypes[0]!);
      }
    }
    return false;
  }

  getErrors(): CompilerDiagnostic[] { return this.errors; }
  getRegisteredTypes(): Map<string, GsplType> { return this.types; }
}

// ═══════════════ SEMANTIC ANALYZER ═══════════════

export class GsplSemanticAnalyzer {
  private symbols = new Map<string, { node: ASTNode; type: GsplType }>();
  private diagnostics: CompilerDiagnostic[] = [];

  analyze(program: Program): CompilerDiagnostic[] {
    this.diagnostics = [];
    this.symbols.clear();

    // Pass 1: collect declarations
    for (const decl of program.declarations) {
      const name = this.getDeclarationName(decl);
      if (name) {
        if (this.symbols.has(name)) {
          this.diagnostics.push(
            this.makeDiag('error', 'GS001', `Duplicate declaration: ${name}`, decl.range),
          );
        }
        this.symbols.set(name, {
          node: decl,
          type: { name, category: 'entity', innerTypes: [], nullable: false },
        });
      }
    }

    // Pass 2: resolve references
    for (const decl of program.declarations) {
      this.resolveReferences(decl);
    }

    return this.diagnostics;
  }

  private resolveReferences(node: ASTNode): void {
    walkAST(node, (n) => {
      if (n.kind === 'Identifier') {
        const idNode = n as Identifier;
        if (!idNode.resolved) {
          const sym = this.symbols.get(idNode.name);
          if (sym) {
            idNode.resolved = sym.node;
          } else if (!this.isBuiltin(idNode.name)) {
            // Don't warn on builtins or keywords
          }
        }
      }
    });
  }

  private isBuiltin(name: string): boolean {
    const builtins = new Set([
      'string', 'number', 'boolean', 'any', 'void', 'null',
      'true', 'false', 'if', 'else', 'in', 'contains', 'matches',
      'not', 'exists', 'cyclic', 'required', 'optional',
      'from', 'to', 'check', 'severity', 'message',
      'description', 'priority', 'dependencies', 'sub_goals',
      'steps', 'on_failure', 'on_success', 'timeout', 'parallel',
    ]);
    return builtins.has(name);
  }

  private getDeclarationName(decl: Declaration): string {
    if ('name' in decl && decl.name) {
      const n = decl.name as { kind: string; name: string };
      if (n.kind === 'Identifier') return n.name;
    }
    // SeedDeclaration, GeneDeclaration, etc.
    // Use source location to disambiguate repeat operations of the same operands.
    const locSuffix = `@${decl.range.start.line}:${decl.range.start.column}`;
    if (decl.kind === 'BreedDeclaration') {
      const b = decl as unknown as { left: { name: string }; right: { name: string } };
      return `breed_${b.left.name}_${b.right.name}${locSuffix}`;
    }
    if (decl.kind === 'MutateDeclaration') {
      const m = decl as unknown as { target: { name: string } };
      return `mutate_${m.target.name}${locSuffix}`;
    }
    if (decl.kind === 'EvolveDeclaration') {
      const e = decl as unknown as { target: { name: string } };
      return `evolve_${e.target.name}${locSuffix}`;
    }
    if (decl.kind === 'ComposeDeclaration') {
      const c = decl as unknown as { left: { name: string }; right: { name: string } };
      return `compose_${c.left.name}_${c.right.name}${locSuffix}`;
    }
    if (decl.kind === 'ExpandDeclaration') {
      const e = decl as unknown as { target: { name: string } };
      return `expand_${e.target.name}${locSuffix}`;
    }
    return '';
  }

  private makeDiag(
    severity: CompilerDiagnostic['severity'],
    code: string,
    message: string,
    location: SourceRange,
  ): CompilerDiagnostic {
    return {
      diagnostic_id: `diag_${generateUUID()}`,
      severity,
      code,
      message,
      location,
      source: 'semantic',
      relatedInfo: [],
    };
  }

  getDiagnostics(): CompilerDiagnostic[] { return this.diagnostics; }
  getSymbols(): Map<string, { node: ASTNode; type: GsplType }> { return this.symbols; }
}

// ═══════════════ COMPILER (AST → IR) ═══════════════

export class GsplCompiler {
  private formatter = new GsplFormatter();

  compile(program: Program, sourceFile: string): GsplIR {
    const ir: GsplIR = {
      ir_id: `ir_${generateUUID()}`,
      source_file: sourceFile,
      version: 1,
      modules: [],
      globalSymbols: {},
      diagnostics: [],
      compiled_at: new Date().toISOString(),
    };

    const mainModule: IRModule = {
      module_id: `mod_${generateUUID()}`,
      name: 'main',
      declarations: [],
      imports: program.imports.map((imp) => imp.modulePath),
      exports: [],
    };

    for (const decl of program.declarations) {
      const result = this.compileDeclaration(decl, ir.globalSymbols);
      if (result) {
        ir.globalSymbols[result.symbol_id] = result;
        mainModule.declarations.push(result.symbol_id);
        mainModule.exports.push(result.symbol_id);
      }
    }

    ir.modules.push(mainModule);
    return ir;
  }

  private compileDeclaration(decl: Declaration, symbols: Record<string, IRSymbol>): IRSymbol | null {
    const name = 'name' in decl && decl.name ? (decl.name as Identifier).name : 'unknown';
    const kind = this.mapKind(decl.kind);
    const modifiers: string[] = [];
    const sym: IRSymbol = {
      symbol_id: `sym_${generateUUID()}`,
      name,
      kind,
      type: this.compileType(decl),
      location: decl.range,
      documentation: this.extractDoc(decl),
      modifiers,
      children: [],
    };

    // Goal dependency & priority modifiers
    if (decl.kind === 'GoalDeclaration') {
      const goal = decl as unknown as GoalDeclaration;
      if (goal.dependencies.length > 0) modifiers.push(`deps:${goal.dependencies.length}`);
      modifiers.push(`priority:${goal.priority}`);
    }

    if ('properties' in decl && decl.properties) {
      for (const prop of decl.properties as PropertyDefinition[]) {
        const childId = `prop_${generateUUID()}`;
        const propSym: IRSymbol = {
          symbol_id: childId,
          name: prop.name.name,
          kind: 'property',
          type: this.compilePropertyType(prop.type, !prop.required),
          location: prop.range,
          documentation: prop.documentation,
          modifiers: prop.required ? ['required'] : [],
          children: [],
        };
        symbols[childId] = propSym;
        sym.children.push(childId);
      }
    }

    // Invariant: extract check expression, severity, and message as modifiers
    if (decl.kind === 'InvariantDeclaration') {
      const inv = decl as unknown as InvariantDeclaration;
      modifiers.push(`severity:${inv.severity}`);
      if (inv.message) modifiers.push(`message:${inv.message}`);
      // Store the check expression as a string modifier for runtime evaluation
      modifiers.push(`check:${this.formatter.formatExpression(inv.check)}`);
    }

    // Gene: extract inline invariants as child symbols
    if (decl.kind === 'GeneDeclaration') {
      const gene = decl as unknown as GeneDeclaration;
      for (const inv of gene.invariants) {
        const invId = `inv_${generateUUID()}`;
        const invSym: IRSymbol = {
          symbol_id: invId,
          name: inv.name.name,
          kind: 'invariant',
          type: { type_id: `type_${generateUUID()}`, name: 'invariant', category: 'unknown', innerTypes: [], nullable: false },
          location: inv.range,
          documentation: inv.message,
          modifiers: [`severity:${inv.severity}`, `check:${this.formatter.formatExpression(inv.check)}`],
          children: [],
        };
        symbols[invId] = invSym;
        sym.children.push(invId);
      }
    }

    return sym;
  }

  /** Compute IRType from a property's TypeExpression, propagating kind + inner types */
  private compilePropertyType(typeExpr: TypeExpression, nullable: boolean): IRType {
    switch (typeExpr.kind) {
      case 'PrimitiveType':
        return { type_id: `type_${generateUUID()}`, name: typeExpr.typeName, category: 'primitive', innerTypes: [], nullable };
      case 'EnumType':
        return { type_id: `type_${generateUUID()}`, name: `enum<${typeExpr.values.join('|')}>`, category: 'enum', innerTypes: [], nullable };
      case 'ReferenceType':
        return { type_id: `type_${generateUUID()}`, name: typeExpr.targetName.name, category: 'reference', innerTypes: [], nullable };
      case 'ArrayType': {
        const elemName = this.getTypeName(typeExpr.elementType);
        return { type_id: `type_${generateUUID()}`, name: 'array', category: 'array', innerTypes: [elemName], nullable };
      }
      case 'MapType': {
        const keyName = this.getTypeName(typeExpr.keyType);
        const valName = this.getTypeName(typeExpr.valueType);
        return { type_id: `type_${generateUUID()}`, name: 'map', category: 'map', innerTypes: [keyName, valName], nullable };
      }
    }
  }

  private compileType(_decl: Declaration): IRType {
    return { type_id: `type_${generateUUID()}`, name: 'unknown', category: 'reference', innerTypes: [], nullable: false };
  }

  private getTypeName(type: TypeExpression): string {
    switch (type.kind) {
      case 'PrimitiveType': return type.typeName;
      case 'EnumType': return `enum<${type.values.join('|')}>`;
      case 'ArrayType': return `array<${this.getTypeName(type.elementType)}>`;
      case 'MapType': return `map<${this.getTypeName(type.keyType)}, ${this.getTypeName(type.valueType)}>`;
      case 'ReferenceType': return type.targetName.name;
    }
  }

  private extractDoc(decl: Declaration): string | undefined {
    if ('documentation' in decl && decl.documentation) return decl.documentation as string;
    if ('description' in decl && decl.description) return decl.description as string;
    return undefined;
  }

  private mapKind(kind: string): IRSymbolKind {
    switch (kind) {
      case 'EntityDeclaration': return 'entity';
      case 'RelationshipDeclaration': return 'relationship';
      case 'ConstraintDeclaration': return 'constraint';
      case 'GoalDeclaration': return 'goal';
      case 'WorkflowDeclaration': return 'workflow';
      case 'CapabilityDeclaration': return 'capability';
      case 'PluginDeclaration': return 'plugin';
      case 'SeedDeclaration': return 'seed';
      case 'GeneDeclaration': return 'gene';
      case 'InvariantDeclaration': return 'invariant';
      case 'BreedDeclaration': return 'breed';
      case 'MutateDeclaration': return 'mutate';
      case 'EvolveDeclaration': return 'evolve';
      case 'ComposeDeclaration': return 'compose';
      case 'ExpandDeclaration': return 'expand';
      case 'DefineDeclaration': return 'entity';
      default: return 'variable';
    }
  }
}

// ═══════════════ OPTIMIZER ═══════════════

export interface OptimizationOptions {
  deadCodeElimination: boolean;
  constantFolding: boolean;
  inlining: boolean;
  treeShaking: boolean;
}

export class GsplOptimizer {
  private options: OptimizationOptions;

  constructor(options?: Partial<OptimizationOptions>) {
    this.options = {
      deadCodeElimination: true,
      constantFolding: true,
      inlining: false,
      treeShaking: true,
      ...options,
    };
  }

  optimize(ir: GsplIR): GsplIR {
    // Deep copy to avoid mutation
    const optimized: GsplIR = JSON.parse(JSON.stringify(ir));

    if (this.options.deadCodeElimination) {
      this.eliminateDeadSymbols(optimized);
    }
    if (this.options.treeShaking) {
      this.treeShakeModules(optimized);
    }

    optimized.version += 1;
    return optimized;
  }

  private eliminateDeadSymbols(ir: GsplIR): void {
    const referenced = new Set<string>();

    // Find all references from modules
    for (const mod of ir.modules) {
      for (const declId of mod.declarations) {
        referenced.add(declId);
      }
      for (const expId of mod.exports) {
        referenced.add(expId);
      }
    }

    // Recursively mark children of referenced symbols (properties, invariants, etc.)
    let added = true;
    while (added) {
      added = false;
      for (const id of [...referenced]) {
        const sym = ir.globalSymbols[id];
        if (sym) {
          for (const childId of sym.children) {
            if (!referenced.has(childId)) {
              referenced.add(childId);
              added = true;
            }
          }
        }
      }
    }

    // Remove unreferenced symbols (preserve entities, relationships, and their children)
    for (const [id, sym] of Object.entries(ir.globalSymbols)) {
      if (!referenced.has(id) && sym.kind !== 'entity' && sym.kind !== 'relationship') {
        delete ir.globalSymbols[id];
      }
    }
  }

  private treeShakeModules(ir: GsplIR): void {
    for (const mod of ir.modules) {
      mod.declarations = mod.declarations.filter((id) => id in ir.globalSymbols);
      mod.exports = mod.exports.filter((id) => id in ir.globalSymbols);
    }
  }
}

// ═══════════════ FORMATTER ═══════════════

export class GsplFormatter {
  format(program: Program): string {
    const lines: string[] = [];

    for (const imp of program.imports) {
      const names = imp.importedNames.map((n) => n.name).join(', ');
      lines.push(`import { ${names} } from "${imp.modulePath}"${imp.alias ? ` as ${imp.alias.name}` : ''};`);
    }
    if (program.imports.length > 0) lines.push('');

    for (const decl of program.declarations) {
      lines.push(this.formatDeclaration(decl, 0));
      lines.push('');
    }

    return lines.join('\n').trim() + '\n';
  }

  private formatDeclaration(decl: Declaration, depth: number): string {
    const indent = '  '.repeat(depth);
    const name = 'name' in decl && decl.name ? (decl.name as Identifier).name : 'unknown';

    switch (decl.kind) {
      case 'EntityDeclaration': {
        const entity = decl as unknown as EntityDeclaration;
        let out = `${indent}entity ${name}`;
        if (entity.superType) out += ` : ${entity.superType.name}`;
        out += ' {\n';
        for (const prop of entity.properties) {
          const opt = prop.required ? '' : 'optional ';
          out += `${indent}  ${prop.name.name}: ${opt}${this.formatType(prop.type)}`;
          if (prop.defaultValue) out += ` = ${this.formatExpression(prop.defaultValue)}`;
          out += ',\n';
        }
        for (const c of entity.constraints) {
          out += `${indent}  ${this.formatDeclaration(c as unknown as Declaration, depth + 1).trimStart()}\n`;
        }
        out += `${indent}}`;
        return out;
      }
      case 'RelationshipDeclaration': {
        const rel = decl as unknown as RelationshipDeclaration;
        let out = `${indent}relationship ${name} {\n`;
        out += `${indent}  from: ${this.formatType(rel.from)},\n`;
        out += `${indent}  as: ${this.formatType(rel.to)},\n`;
        for (const prop of rel.properties) {
          out += `${indent}  ${prop.name.name}: ${this.formatType(prop.type)},\n`;
        }
        out += `${indent}}`;
        return out;
      }
      case 'ConstraintDeclaration': {
        const c = decl as unknown as ConstraintDeclaration;
        return `${indent}constraint ${name} {\n${indent}  check: ${this.formatExpression(c.check)},\n${indent}  severity: ${c.severity},\n${indent}}`;
      }
      case 'GoalDeclaration': {
        const g = decl as unknown as GoalDeclaration;
        let out = `${indent}goal ${name} {\n`;
        if (g.description) out += `${indent}  description: "${g.description}",\n`;
        out += `${indent}  priority: ${g.priority},\n`;
        if (g.dependencies.length > 0) {
          out += `${indent}  dependencies: [${g.dependencies.map((d) => d.name).join(', ')}],\n`;
        }
        if (g.subGoals.length > 0) {
          out += `${indent}  sub_goals: [\n`;
          for (const sg of g.subGoals) {
            out += `${this.formatDeclaration(sg as unknown as Declaration, depth + 2)}\n`;
          }
          out += `${indent}  ],\n`;
        }
        if (g.completionCriteria.length > 0) {
          out += `${indent}  completion_criteria: [${g.completionCriteria.map((c) => `"${c}"`).join(', ')}],\n`;
        }
        if (g.estimatedEffort > 0) out += `${indent}  estimated_effort: ${g.estimatedEffort},\n`;
        out += `${indent}}`;
        return out;
      }
      case 'WorkflowDeclaration': {
        const wf = decl as unknown as WorkflowDeclaration;
        let out = `${indent}workflow ${name} {\n`;
        out += `${indent}  parallel: ${wf.parallel ? 'true' : 'false'},\n`;
        if (wf.timeout) out += `${indent}  timeout: ${wf.timeout},\n`;
        if (wf.steps.length > 0) {
          out += `${indent}  steps: [\n`;
          for (const step of wf.steps) {
            out += `${indent}    { name: ${step.name.name}, action: ${step.action.kind === 'CallExpression' ? `${(step.action as { callee: Identifier }).callee.name}()` : (step.action as Identifier).name} },\n`;
          }
          out += `${indent}  ],\n`;
        }
        if (wf.onFailure) out += `${indent}  on_failure: ${wf.onFailure.name},\n`;
        if (wf.onSuccess) out += `${indent}  on_success: ${wf.onSuccess.name},\n`;
        out += `${indent}}`;
        return out;
      }
      case 'CapabilityDeclaration': {
        const cap = decl as unknown as CapabilityDeclaration;
        let out = `${indent}capability ${name} {\n`;
        if (cap.models.length > 0) out += `${indent}  models: [${cap.models.map((m) => `"${m}"`).join(', ')}],\n`;
        if (cap.permissions.length > 0) out += `${indent}  permissions: [${cap.permissions.map((p) => `"${p}"`).join(', ')}],\n`;
        if (cap.costEstimate > 0) out += `${indent}  cost_estimate: ${cap.costEstimate},\n`;
        if (cap.latencyEstimateMs > 0) out += `${indent}  latency_estimate_ms: ${cap.latencyEstimateMs},\n`;
        out += `${indent}}`;
        return out;
      }
      case 'PluginDeclaration': {
        const pl = decl as unknown as PluginDeclaration;
        let out = `${indent}plugin ${name} {\n`;
        out += `${indent}  version: "${pl.version}",\n`;
        if (pl.author) out += `${indent}  author: "${pl.author}",\n`;
        if (pl.entryPoint) out += `${indent}  entry_point: "${pl.entryPoint}",\n`;
        if (Object.keys(pl.dependencies).length > 0) {
          out += `${indent}  dependencies: {\n`;
          for (const [k, v] of Object.entries(pl.dependencies)) {
            out += `${indent}    ${k}: "${v}",\n`;
          }
          out += `${indent}  },\n`;
        }
        out += `${indent}}`;
        return out;
      }
      case 'SeedDeclaration': {
        const seed = decl as unknown as SeedDeclaration;
        let out = `${indent}seed ${name} {\n`;
        for (const g of seed.genes) {
          out += `${indent}  ${g.geneType}: ${g.name},\n`;
        }
        if (seed.reasoning) {
          out += `${indent}  reasoning {\n`;
          if (seed.reasoning.problemStatement) out += `${indent}    problem_statement: "${seed.reasoning.problemStatement}",\n`;
          out += `${indent}  },\n`;
        }
        if (seed.expansion) {
          out += `${indent}  expansion {\n`;
          if (seed.expansion.strategy) out += `${indent}    strategy: "${seed.expansion.strategy}",\n`;
          if (seed.expansion.estimatedEffort) out += `${indent}    estimated_effort: ${seed.expansion.estimatedEffort},\n`;
          out += `${indent}  },\n`;
        }
        if (seed.meta) {
          out += `${indent}  meta {\n`;
          out += `${indent}    confidence: ${seed.meta.confidence},\n`;
          out += `${indent}    completeness: ${seed.meta.completeness},\n`;
          out += `${indent}  },\n`;
        }
        out += `${indent}}`;
        return out;
      }
      case 'GeneDeclaration': {
        const gene = decl as unknown as GeneDeclaration;
        let out = `${indent}gene ${gene.geneType} ${name} {\n`;
        for (const prop of gene.properties) {
          out += `${indent}  ${prop.name.name}: ${this.formatType(prop.type)},\n`;
        }
        if (gene.confidence !== undefined) {
          out += `${indent}  confidence: ${gene.confidence},\n`;
        }
        if (gene.dependencies.length > 0) {
          out += `${indent}  dependencies: [${gene.dependencies.map(d => d.name).join(', ')}],\n`;
        }
        for (const inv of gene.invariants) {
          out += `  ${indent}invariant ${inv.name.name} { check: ${this.formatExpression(inv.check)}, severity: ${inv.severity} },\n`;
        }
        out += `${indent}}`;
        return out;
      }
      case 'InvariantDeclaration': {
        const inv = decl as unknown as InvariantDeclaration;
        return `${indent}invariant ${name} {\n${indent}  check: ${this.formatExpression(inv.check)},\n${indent}  severity: ${inv.severity},\n${indent}}`;
      }
      case 'BreedDeclaration': {
        const br = decl as unknown as BreedDeclaration;
        let out = `${indent}breed ${br.left.name} with ${br.right.name}`;
        if (br.selecting && br.selecting.length > 0) out += ` selecting [${br.selecting.map(s => s.name).join(', ')}]`;
        return out;
      }
      case 'MutateDeclaration': {
        const mt = decl as unknown as MutateDeclaration;
        let out = `${indent}mutate ${mt.target.name} {\n`;
        for (const prop of mt.properties) out += `${indent}  ${prop.name.name}: ${this.formatType(prop.type)},\n`;
        out += `${indent}}`;
        return out;
      }
      case 'EvolveDeclaration': {
        const ev = decl as unknown as EvolveDeclaration;
        return `${indent}evolve ${ev.target.name} over ${ev.generations} generations`;
      }
      case 'ComposeDeclaration': {
        const cp = decl as unknown as ComposeDeclaration;
        return `${indent}compose ${cp.left.name} + ${cp.right.name}`;
      }
      case 'ExpandDeclaration': {
        const ex = decl as unknown as ExpandDeclaration;
        return `${indent}expand ${ex.target.name} into ${ex.targetDomain}`;
      }
      case 'DefineDeclaration': {
        const def = decl as unknown as DefineDeclaration;
        let out = `${indent}define ${def.category} ${name}`;
        if (def.properties.length > 0) {
          out += ' {\n';
          for (const prop of def.properties) {
            out += `${indent}  ${prop.name.name}: ${this.formatType(prop.type)},\n`;
          }
          out += `${indent}}`;
        }
        return out;
      }
    }
    return `${indent}// ${(decl as Declaration).kind}: ${name}`;
  }

  private formatType(type: TypeExpression): string {
    switch (type.kind) {
      case 'PrimitiveType': return type.nullable ? `${type.typeName}?` : type.typeName;
      case 'EnumType': return `enum { ${type.values.join(', ')} }`;
      case 'ArrayType': return `[${this.formatType(type.elementType)}]`;
      case 'MapType': return `map<${this.formatType(type.keyType)}, ${this.formatType(type.valueType)}>`;
      case 'ReferenceType': {
        let out = type.targetName.name;
        if (type.genericArgs && type.genericArgs.length > 0) {
          out += `<${type.genericArgs.map((a) => this.formatType(a)).join(', ')}>`;
        }
        return out;
      }
    }
  }

  formatExpression(expr: Expression): string {
    switch (expr.kind) {
      case 'LiteralExpression': {
        const lit = expr as unknown as { value: unknown; literalType: string };
        if (lit.literalType === 'string') return `"${lit.value}"`;
        if (lit.literalType === 'null') return 'null';
        return String(lit.value);
      }
      case 'Identifier': return (expr as unknown as Identifier).name;
      case 'BinaryExpression': {
        const bin = expr as unknown as BinaryExpression;
        return `${this.formatExpression(bin.left)} ${bin.operator} ${this.formatExpression(bin.right)}`;
      }
      case 'UnaryExpression': {
        const un = expr as unknown as UnaryExpression;
        return `${un.operator}${this.formatExpression(un.operand)}`;
      }
      case 'CallExpression': {
        const call = expr as unknown as CallExpression;
        return `${call.callee.name}(${call.arguments.map((a) => this.formatExpression(a)).join(', ')})`;
      }
      case 'ListExpression': {
        const list = expr as unknown as ListExpression;
        return `[${list.elements.map((e) => this.formatExpression(e)).join(', ')}]`;
      }
      case 'IfExpression': {
        const ife = expr as unknown as { condition: Expression; thenBranch: Expression; elseBranch?: Expression };
        let out = `if (${this.formatExpression(ife.condition)}) ${this.formatExpression(ife.thenBranch)}`;
        if (ife.elseBranch) out += ` else ${this.formatExpression(ife.elseBranch)}`;
        return out;
      }
      default: return String((expr as Expression).kind);
    }
  }
}

// ═══════════════ LANGUAGE SERVER (LSP BASICS) ═══════════════

export interface LspPosition { line: number; character: number; }
export interface LspRange { start: LspPosition; end: LspPosition; }

export interface CompletionItem {
  label: string;
  kind: 'keyword' | 'function' | 'variable' | 'type' | 'snippet';
  detail?: string;
  documentation?: string;
  insertText?: string;
}

export interface HoverInfo {
  contents: string;
  range: LspRange;
}

export interface Diagnostic {
  range: LspRange;
  severity: 1 | 2 | 3 | 4; // Error, Warning, Info, Hint
  message: string;
  source: string;
  code: string;
}

export class GsplLanguageServer {
  private documents = new Map<string, { source: string; program: Program; version: number }>();

  openDocument(uri: string, source: string, version = 1): void {
    const parser = new GsplParser();
    const { program } = parser.parse(source, uri);
    this.documents.set(uri, { source, program, version });
  }

  updateDocument(uri: string, source: string, version: number): void {
    this.openDocument(uri, source, version);
  }

  closeDocument(uri: string): void {
    this.documents.delete(uri);
  }

  getCompletions(uri: string, _position: LspPosition): CompletionItem[] {
    const doc = this.documents.get(uri);
    if (!doc) return [];

    const completions: CompletionItem[] = [];

    // Keywords
    for (const kw of ['entity', 'relationship', 'constraint', 'goal', 'workflow', 'capability', 'plugin', 'import', 'define']) {
      completions.push({ label: kw, kind: 'keyword', detail: `GSPL keyword: ${kw}` });
    }

    // Type keywords
    for (const t of ['string', 'number', 'boolean', 'any', 'void', 'null', 'enum']) {
      completions.push({ label: t, kind: 'type', detail: `GSPL type: ${t}` });
    }

    // Symbols from current document
    for (const decl of doc.program.declarations) {
      const name = 'name' in decl && decl.name ? (decl.name as Identifier).name : '';
      if (name) {
        completions.push({
          label: name,
          kind: decl.kind === 'CapabilityDeclaration' ? 'function' :
                decl.kind === 'EntityDeclaration' ? 'type' : 'variable',
          detail: decl.kind,
        });
      }
    }

    return completions;
  }

  getHover(uri: string, _position: LspPosition): HoverInfo | null {
    const doc = this.documents.get(uri);
    if (!doc) return null;

    // Simplified: return program-level hover
    return {
      contents: `GSPL Program — ${doc.program.declarations.length} declarations, ${doc.program.imports.length} imports`,
      range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
    };
  }

  getDiagnostics(uri: string): Diagnostic[] {
    const doc = this.documents.get(uri);
    if (!doc) return [];

    const parser = new GsplParser();
    const { errors } = parser.parse(doc.source, uri);

    return errors.map((e) => ({
      range: {
        start: { line: e.location.start.line - 1, character: e.location.start.column - 1 },
        end: { line: e.location.end.line - 1, character: e.location.end.column - 1 },
      },
      severity: 1 as const,
      message: e.message,
      source: 'gspl',
      code: 'parse-error',
    }));
  }

  getDocumentSymbols(uri: string): Array<{ name: string; kind: string; range: LspRange }> {
    const doc = this.documents.get(uri);
    if (!doc) return [];

    return doc.program.declarations
      .filter((d) => 'name' in d && d.name)
      .map((d) => ({
        name: (d as { name: Identifier }).name.name,
        kind: d.kind,
        range: {
          start: { line: d.range.start.line - 1, character: d.range.start.column - 1 },
          end: { line: d.range.end.line - 1, character: d.range.end.column - 1 },
        },
      }));
  }

  formatDocument(uri: string): string | null {
    const doc = this.documents.get(uri);
    if (!doc) return null;
    const formatter = new GsplFormatter();
    return formatter.format(doc.program);
  }
}

// ═══════════════ PACKAGE MANAGER ═══════════════

export interface GsplPackage {
  name: string;
  version: string;
  author: string;
  description: string;
  main: string;
  dependencies: Record<string, string>;
  files: string[];
}

export class GsplPackageManager {
  private registry = new Map<string, Map<string, GsplPackage>>();

  publish(pkg: GsplPackage): void {
    if (!this.registry.has(pkg.name)) {
      this.registry.set(pkg.name, new Map());
    }
    this.registry.get(pkg.name)!.set(pkg.version, pkg);
  }

  resolve(name: string, version = 'latest'): GsplPackage | null {
    const versions = this.registry.get(name);
    if (!versions || versions.size === 0) return null;
    if (version === 'latest') {
      return Array.from(versions.values()).pop()!;
    }
    return versions.get(version) ?? null;
  }

  resolveDependencies(pkg: GsplPackage, resolved: Set<string> = new Set()): GsplPackage[] {
    const deps: GsplPackage[] = [];
    for (const [name, version] of Object.entries(pkg.dependencies)) {
      const dep = this.resolve(name, version);
      if (dep && !resolved.has(`${name}@${dep.version}`)) {
        resolved.add(`${name}@${dep.version}`);
        deps.push(dep);
        deps.push(...this.resolveDependencies(dep, resolved));
      }
    }
    return deps;
  }

  listPackages(): string[] {
    const names: string[] = [];
    for (const [name, versions] of this.registry) {
      for (const v of versions.keys()) {
        names.push(`${name}@${v}`);
      }
    }
    return names;
  }
}

// ═══════════════ DOCUMENTATION GENERATOR ═══════════════

export interface GsplDocPage {
  title: string;
  sections: GsplDocSection[];
}

export interface GsplDocSection {
  heading: string;
  level: number;
  content: string;
  subsections: GsplDocSection[];
}

export interface GraphData {
  nodes: Array<{ id: string; label: string; kind: string }>;
  edges: Array<{ from: string; to: string; label: string }>;
}

export class GsplDocGenerator {
  generateDocs(program: Program, title = 'GSPL Program Documentation'): GsplDocPage {
    const sections: GsplDocSection[] = [
      {
        heading: 'Overview',
        level: 1,
        content: `This GSPL program defines ${program.declarations.length} declarations across ${this.countKinds(program)} constructs.`,
        subsections: [],
      },
    ];

    const entitySection: GsplDocSection = { heading: 'Entities', level: 2, content: '', subsections: [] };
    const goalSection: GsplDocSection = { heading: 'Goals', level: 2, content: '', subsections: [] };
    const workflowSection: GsplDocSection = { heading: 'Workflows', level: 2, content: '', subsections: [] };

    for (const decl of program.declarations) {
      const docSection = this.declarationToSection(decl);
      if (decl.kind === 'EntityDeclaration') entitySection.subsections.push(docSection);
      else if (decl.kind === 'GoalDeclaration') goalSection.subsections.push(docSection);
      else if (decl.kind === 'WorkflowDeclaration') workflowSection.subsections.push(docSection);
    }

    if (entitySection.subsections.length > 0) sections.push(entitySection);
    if (goalSection.subsections.length > 0) sections.push(goalSection);
    if (workflowSection.subsections.length > 0) sections.push(workflowSection);

    return { title, sections };
  }

  generateMarkdown(doc: GsplDocPage): string {
    let md = `# ${doc.title}\n\n`;
    for (const section of doc.sections) {
      md += this.sectionToMarkdown(section);
    }
    return md;
  }

  generateGraphData(program: Program): GraphData {
    const nodes: GraphData['nodes'] = [];
    const edges: GraphData['edges'] = [];

    for (const decl of program.declarations) {
      const name = 'name' in decl && decl.name ? (decl.name as Identifier).name : `anon_${nodes.length}`;
      nodes.push({ id: name, label: name, kind: decl.kind });

      if (decl.kind === 'RelationshipDeclaration') {
        const rel = decl as unknown as RelationshipDeclaration;
        if (rel.from.kind === 'ReferenceType') edges.push({ from: rel.from.targetName.name, to: name, label: 'from' });
        if (rel.to.kind === 'ReferenceType') edges.push({ from: name, to: rel.to.targetName.name, label: 'to' });
      }

      if (decl.kind === 'GoalDeclaration') {
        const goal = decl as unknown as GoalDeclaration;
        for (const dep of goal.dependencies) {
          edges.push({ from: name, to: dep.name, label: 'depends_on' });
        }
      }
    }

    return { nodes, edges };
  }

  private declarationToSection(decl: Declaration): GsplDocSection {
    const name = 'name' in decl && decl.name ? (decl.name as Identifier).name : 'unknown';
    let content = `**Type:** \`${decl.kind}\`\n\n`;

    if ('properties' in decl && decl.properties) {
      const props = decl.properties as PropertyDefinition[];
      if (props.length > 0) {
        content += '**Properties:**\n';
        for (const prop of props) {
          content += `- \`${prop.name.name}\`: ${this.formatTypeForDoc(prop.type)}${prop.required ? ' (required)' : ''}\n`;
        }
      }
    }

    if ('description' in decl && decl.description) {
      content += `\n${decl.description}\n`;
    }

    return { heading: name, level: 3, content, subsections: [] };
  }

  private formatTypeForDoc(type: TypeExpression): string {
    switch (type.kind) {
      case 'PrimitiveType': return type.typeName;
      case 'ReferenceType': return type.targetName.name;
      case 'ArrayType': return `Array<${this.formatTypeForDoc(type.elementType)}>`;
      default: return type.kind;
    }
  }

  private sectionToMarkdown(section: GsplDocSection): string {
    const prefix = '#'.repeat(section.level);
    let md = `${prefix} ${section.heading}\n\n${section.content}\n\n`;
    for (const sub of section.subsections) {
      md += this.sectionToMarkdown(sub);
    }
    return md;
  }

  private countKinds(program: Program): string {
    const counts: Record<string, number> = {};
    for (const decl of program.declarations) {
      counts[decl.kind] = (counts[decl.kind] ?? 0) + 1;
    }
    return Object.entries(counts)
      .map(([k, v]) => `${v} ${k.replace('Declaration', '').toLowerCase()}${v > 1 ? 's' : ''}`)
      .join(', ');
  }
}

// ═══════════════ COMPILER ENGINE (FACADE) ═══════════════

export interface GsplCompilerConfig {
  sourceRoot: string;
  optimization: Partial<OptimizationOptions>;
  strict: boolean;
  emitIR: boolean;
  incremental: boolean;
}

export class GsplCompilerEngine {
  readonly lexer = new GsplLexer('');
  readonly parser = new GsplParser();
  readonly typeChecker = new GsplTypeChecker();
  readonly semanticAnalyzer = new GsplSemanticAnalyzer();
  readonly compiler = new GsplCompiler();
  readonly optimizer = new GsplOptimizer();
  readonly formatter = new GsplFormatter();
  readonly languageServer = new GsplLanguageServer();
  readonly packageManager = new GsplPackageManager();
  readonly docGenerator = new GsplDocGenerator();
  readonly codeGenerator = new GsplCodeGenerator();

  // Phase 16: Incremental compilation cache (file → IR)
  private irCache = new Map<string, { hash: string; ir: GsplIR; compiledAt: number }>();

  private config: GsplCompilerConfig;

  constructor(config?: Partial<GsplCompilerConfig>) {
    this.config = {
      sourceRoot: '.',
      optimization: { deadCodeElimination: true, constantFolding: true, inlining: false, treeShaking: true },
      strict: true,
      emitIR: true,
      incremental: false,
      ...config,
    };
  }

  // ═══ COMPILATION PIPELINE ═══

  compileSource(source: string, file = '<input>', options?: { emitIR?: boolean }): {
    ir: GsplIR | null;
    errors: (GsplParseError | CompilerDiagnostic)[];
    warnings: CompilerDiagnostic[];
    formattedSource: string;
    graphData: GraphData;
  } {
    const { program, errors } = this.parser.parse(source, file);
    const warnings: CompilerDiagnostic[] = [];

    if (errors.length > 0) {
      return {
        ir: null,
        errors,
        warnings,
        formattedSource: source,
        graphData: { nodes: [], edges: [] },
      };
    }

    // Semantic analysis
    const semanticDiags = this.semanticAnalyzer.analyze(program);
    for (const d of semanticDiags) {
      if (d.severity === 'error') errors.push({ message: d.message, location: d.location });
      else warnings.push(d);
    }

    // Type check
    const typeDiags = this.typeChecker.typeCheck(program);
    for (const d of typeDiags) {
      if (d.severity === 'error') errors.push({ message: d.message, location: d.location });
      else warnings.push(d);
    }

    let ir: GsplIR | null = null;
    if (errors.length === 0 && (options?.emitIR ?? this.config.emitIR)) {
      ir = this.compiler.compile(program, file);
      ir = this.optimizer.optimize(ir);
    }

    const formattedSource = this.formatter.format(program);
    const graphData = this.docGenerator.generateGraphData(program);

    return { ir, errors, warnings, formattedSource, graphData };
  }

  // ═══ INCREMENTAL COMPILATION ═══

  incrementalCompile(
    source: string,
    file: string,
    previousIR: GsplIR | null,
  ): { ir: GsplIR; changed: boolean } {
    const result = this.compileSource(source, file, { emitIR: true });

    if (!result.ir) {
      // Create empty IR on error
      return {
        ir: {
          ir_id: `ir_${generateUUID()}`,
          source_file: file,
          version: 1,
          modules: [],
          globalSymbols: {},
          diagnostics: result.warnings,
          compiled_at: new Date().toISOString(),
        },
        changed: true,
      };
    }

    if (!previousIR) {
      return { ir: result.ir, changed: true };
    }

    // Compare IR contents
    const prevStr = JSON.stringify({
      modules: previousIR.modules,
      globalSymbols: previousIR.globalSymbols,
    });
    const currStr = JSON.stringify({
      modules: result.ir.modules,
      globalSymbols: result.ir.globalSymbols,
    });

    if (prevStr === currStr) {
      return { ir: previousIR, changed: false };
    }

    return { ir: result.ir, changed: true };
  }

  // ═══ ROUND-TRIP (PARSE → FORMAT → RE-PARSE) ═══

  roundTrip(source: string, file = '<input>'): {
    source: string;
    formatted: string;
    reparseErrors: GsplParseError[];
    identical: boolean;
  } {
    const { program, errors } = this.parser.parse(source, file);
    if (errors.length > 0) {
      return { source, formatted: source, reparseErrors: errors, identical: false };
    }

    const formatted = this.formatter.format(program);
    const { errors: reparseErrors } = this.parser.parse(formatted, file);

    return {
      source,
      formatted,
      reparseErrors,
      identical: formatted === source,
    };
  }

  // ═══ CONVENIENCE METHODS (delegating to sub-engines) ═══

  parse(source: string, file?: string) {
    return this.parser.parse(source, file);
  }

  tokenize(source: string, file?: string): Token[] {
    return this.getTokenStream(source, file);
  }

  format(source: string, file?: string): string {
    const { program } = this.parser.parse(source, file);
    return this.formatter.format(program);
  }

  generateDocs(program: Program, title?: string): string {
    const doc = this.docGenerator.generateDocs(program, title);
    return this.docGenerator.generateMarkdown(doc);
  }

  generateGraphData(program: Program): GraphData {
    return this.docGenerator.generateGraphData(program);
  }

  /** Cycle 6: Emit compiled IR to target language */
  emitCode(ir: GsplIR, target: CodeGenTarget): CodeGenResult {
    return this.codeGenerator.emit(ir, target);
  }

  /** Cycle 6: Emit compiled IR to all targets */
  emitAllTargets(ir: GsplIR): CodeGenResult[] {
    return this.codeGenerator.emitAll(ir);
  }

  /** Cycle 6c: Compile source + lower to SEC Configuration in one step.
   *  Returns null if compilation fails. */
  lowerToSEC(source: string, file = '<input>'): ReturnType<typeof _lowerToSEC> | null {
    const result = this.compileSource(source, file);
    if (!result.ir) return null;
    return _lowerToSEC(result.ir);
  }

  getStats(): Record<string, unknown> {
    return {
      config: this.config,
      typeChecker_types: this.typeChecker.getRegisteredTypes().size,
      semantic_symbols: this.semanticAnalyzer.getSymbols().size,
      packageManager_packages: this.packageManager.listPackages().length,
      irCache_entries: this.irCache.size,
    };
  }

  // ═══ PHASE 16: CONSTRAINT SATISFIABILITY ═══

  /** Extract constraints from a parsed GSPL program and check satisfiability */
  checkConstraintSatisfiability(source: string, file = '<input>'): {
    satisfiable: boolean;
    totalConstraints: number;
    satisfiedCount: number;
    violations: string[];
  } {
    const { program, errors } = this.parser.parse(source, file);
    if (errors.length > 0) {
      return { satisfiable: false, totalConstraints: 0, satisfiedCount: 0, violations: errors.map(e => e.message) };
    }

    const constraints = program.declarations
      .filter(d => d.kind === 'ConstraintDeclaration') as unknown as ConstraintDeclaration[];

    if (constraints.length === 0) {
      return { satisfiable: true, totalConstraints: 0, satisfiedCount: 0, violations: [] };
    }

    // Check each constraint's expression for basic satisfiability
    let satisfiedCount = 0;
    const violations: string[] = [];

    for (const c of constraints) {
      const checkExpr = this.evaluateConstraintExpression(c.check);
      if (checkExpr.satisfiable) {
        satisfiedCount++;
      } else {
        violations.push(`${c.name.name}: ${c.message ?? 'Constraint not satisfied'}`);
      }
    }

    return {
      satisfiable: violations.length === 0,
      totalConstraints: constraints.length,
      satisfiedCount,
      violations,
    };
  }

  private evaluateConstraintExpression(expr: Expression): { satisfiable: boolean; details: string } {
    // Evaluate simple constraint expressions heuristically
    switch (expr.kind) {
      case 'LiteralExpression': {
        const lit = expr as unknown as LiteralExpression;
        if (lit.literalType === 'boolean') return { satisfiable: Boolean(lit.value), details: String(lit.value) };
        return { satisfiable: true, details: 'non-boolean literal' };
      }
      case 'BinaryExpression': {
        const bin = expr as unknown as BinaryExpression;
        const left = this.evaluateConstraintExpression(bin.left);
        const right = this.evaluateConstraintExpression(bin.right);
        const combinedSatisfiable = left.satisfiable && right.satisfiable;
        return {
          satisfiable: combinedSatisfiable,
          details: `${left.details} ${bin.operator} ${right.details}`,
        };
      }
      case 'UnaryExpression': {
        const un = expr as unknown as UnaryExpression;
        const operand = this.evaluateConstraintExpression(un.operand);
        return {
          satisfiable: (un.operator === 'not' || un.operator === '!') ? !operand.satisfiable : operand.satisfiable,
          details: `${un.operator}(${operand.details})`,
        };
      }
      default:
        return { satisfiable: true, details: 'default-satisfiable' };
    }
  }

  // ═══ PHASE 16: INCREMENTAL COMPILATION CACHE ═══

  /** Compile with file-hash-based caching; skips recompilation if source unchanged */
  compileCached(source: string, file = '<input>'): {
    ir: GsplIR | null;
    errors: (GsplParseError | CompilerDiagnostic)[];
    warnings: CompilerDiagnostic[];
    formattedSource: string;
    graphData: GraphData;
    cached: boolean;
  } {
    const hash = this.hashSource(source);
    const cached = this.irCache.get(file);

    if (cached && cached.hash === hash) {
      return {
        ir: cached.ir,
        errors: [],
        warnings: [],
        formattedSource: '',
        graphData: { nodes: [], edges: [] },
        cached: true,
      };
    }

    const result = this.compileSource(source, file);
    if (result.ir) {
      this.irCache.set(file, { hash, ir: result.ir, compiledAt: Date.now() });
    }

    return { ...result, cached: false };
  }

  /** Invalidate cache for a file */
  invalidateCache(file: string): void {
    this.irCache.delete(file);
  }

  /** Clear all cached compilations */
  clearCache(): void {
    this.irCache.clear();
  }

  private hashSource(source: string): string {
    let hash = 0;
    for (let i = 0; i < source.length; i++) {
      const char = source.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    return `h${Math.abs(hash).toString(36)}`;
  }

  // ═══ PHASE 16: LSP STDIO TRANSPORT ═══

  /** Run the GSPL language server over stdio (JSON-RPC 2.0) */
  runStdioLsp(): void {
    const stdin = process.stdin;
    const stdout = process.stdout;
    let buffer = '';

    const send = (response: Record<string, unknown>): void => {
      const content = JSON.stringify(response);
      const header = `Content-Length: ${Buffer.byteLength(content, 'utf-8')}\r\n\r\n`;
      stdout.write(header + content);
    };

    const handleMessage = (message: Record<string, unknown>): void => {
      const method = message.method as string;
      const id = message.id;
      const params = (message.params ?? {}) as Record<string, unknown>;

      switch (method) {
        case 'initialize': {
          send({
            jsonrpc: '2.0', id,
            result: {
              capabilities: {
                textDocumentSync: 1, // Full sync
                completionProvider: { triggerCharacters: ['.', ':'] },
                hoverProvider: true,
                documentSymbolProvider: true,
                documentFormattingProvider: true,
              },
              serverInfo: { name: 'gspl-language-server', version: '0.1.0' },
            },
          });
          break;
        }
        case 'initialized': break; // No-op
        case 'textDocument/didOpen': {
          const td = params.textDocument as { uri: string; text: string; version: number };
          this.languageServer.openDocument(td.uri, td.text, td.version);
          this.publishDiagnostics(td.uri, send);
          break;
        }
        case 'textDocument/didChange': {
          const td = params.textDocument as { uri: string; version: number };
          const changes = params.contentChanges as Array<{ text: string }>;
          if (changes && changes.length > 0) {
            this.languageServer.updateDocument(td.uri, changes[0]!.text, td.version);
          }
          break;
        }
        case 'textDocument/didClose': {
          const td = params.textDocument as { uri: string };
          this.languageServer.closeDocument(td.uri);
          break;
        }
        case 'textDocument/completion': {
          const pos = (params.position ?? { line: 0, character: 0 }) as { line: number; character: number };
          const uri = (params.textDocument as { uri: string }).uri;
          const items = this.languageServer.getCompletions(uri, pos);
          send({ jsonrpc: '2.0', id, result: items });
          break;
        }
        case 'textDocument/hover': {
          const pos = (params.position ?? { line: 0, character: 0 }) as { line: number; character: number };
          const uri = (params.textDocument as { uri: string }).uri;
          const hover = this.languageServer.getHover(uri, pos);
          send({ jsonrpc: '2.0', id, result: hover });
          break;
        }
        case 'textDocument/documentSymbol': {
          const uri = (params.textDocument as { uri: string }).uri;
          const symbols = this.languageServer.getDocumentSymbols(uri);
          send({ jsonrpc: '2.0', id, result: symbols });
          break;
        }
        case 'textDocument/formatting': {
          const uri = (params.textDocument as { uri: string }).uri;
          const formatted = this.languageServer.formatDocument(uri);
          if (formatted) {
            send({
              jsonrpc: '2.0', id,
              result: [{ range: { start: { line: 0, character: 0 }, end: { line: 9999, character: 0 } }, newText: formatted }],
            });
          } else {
            send({ jsonrpc: '2.0', id, result: [] });
          }
          break;
        }
        case 'shutdown': {
          send({ jsonrpc: '2.0', id, result: null });
          break;
        }
        case 'exit': {
          process.exit(0);
          break;
        }
      }
    };

    stdin.setEncoding('utf-8');
    stdin.on('data', (chunk: string) => {
      buffer += chunk;

      while (true) {
        const headerEnd = buffer.indexOf('\r\n\r\n');
        if (headerEnd === -1) break;

        const header = buffer.slice(0, headerEnd);
        const lengthMatch = header.match(/Content-Length: (\d+)/i);
        if (!lengthMatch) { buffer = ''; break; }

        const contentLength = parseInt(lengthMatch[1]!, 10);
        const contentStart = headerEnd + 4;
        if (buffer.length < contentStart + contentLength) break;

        const content = buffer.slice(contentStart, contentStart + contentLength);
        buffer = buffer.slice(contentStart + contentLength);

        try {
          const message = JSON.parse(content) as Record<string, unknown>;
          handleMessage(message);
        } catch {
          // Skip malformed messages
        }
      }
    });

    console.error('GSPL Language Server running on stdio');
  }

  private publishDiagnostics(uri: string, send: (r: Record<string, unknown>) => void): void {
    const diags = this.languageServer.getDiagnostics(uri);
    send({
      jsonrpc: '2.0',
      method: 'textDocument/publishDiagnostics',
      params: { uri, diagnostics: diags },
    });
  }

  // ═══ UTILITY ═══

  formatAST(program: Program): string {
    return JSON.stringify(program, (key, value) => {
      if (key === 'parent' || key === 'resolved') return undefined;
      return value;
    }, 2);
  }

  getTokenStream(source: string, file = '<input>'): Token[] {
    const lexer = new GsplLexer(source, file);
    return lexer.tokenize();
  }

  getConfig(): Readonly<GsplCompilerConfig> {
    return this.config;
  }

  updateConfig(partial: Partial<GsplCompilerConfig>): void {
    this.config = { ...this.config, ...partial };
  }
}

// ═══════════════ CYCLE 6: MULTI-TARGET CODE GENERATOR ═══════════════

export type CodeGenTarget = 'typescript' | 'json-schema' | 'graphviz' | 'mermaid';

export interface CodeGenResult {
  target: CodeGenTarget;
  output: string;
  generated_at: string;
}

export class GsplCodeGenerator {
  /** Emit IR to the specified target language/format */
  emit(ir: GsplIR, target: CodeGenTarget): CodeGenResult {
    switch (target) {
      case 'typescript': return { target, output: this.emitTypeScript(ir), generated_at: new Date().toISOString() };
      case 'json-schema': return { target, output: this.emitJsonSchema(ir), generated_at: new Date().toISOString() };
      case 'graphviz': return { target, output: this.emitGraphviz(ir), generated_at: new Date().toISOString() };
      case 'mermaid': return { target, output: this.emitMermaid(ir), generated_at: new Date().toISOString() };
    }
  }

  /** Emit to all targets */
  emitAll(ir: GsplIR): CodeGenResult[] {
    return (['typescript', 'json-schema', 'graphviz', 'mermaid'] as CodeGenTarget[])
      .map(t => this.emit(ir, t));
  }

  // ── TypeScript Emitter ──

  private emitTypeScript(ir: GsplIR): string {
    const lines: string[] = [
      `// Generated by GSPL Compiler — ${ir.source_file}`,
      `// IR version ${ir.version}, compiled ${ir.compiled_at}`,
      '',
    ];

    const entities = Object.values(ir.globalSymbols).filter(s => s.kind === 'entity');
    const enums = entities.filter(e => e.type.name.startsWith('enum<'));
    const ifaces = entities.filter(e => !e.type.name.startsWith('enum<'));

    // Emit enums first (they may be referenced by interfaces)
    for (const sym of enums) {
      lines.push(`export enum ${this.tsSafeName(sym.name)} {`);
      const members = sym.type.name.replace('enum<', '').replace('>', '').split('|');
      for (const m of members) {
        lines.push(`  ${this.toPascalCase(m.trim())} = "${m.trim()}",`);
      }
      lines.push('}', '');
    }

    // Emit interfaces
    for (const sym of ifaces) {
      if (sym.documentation) {
        lines.push(`/** ${sym.documentation} */`);
      }
      lines.push(`export interface ${this.tsSafeName(sym.name)} {`);

      for (const cid of sym.children) {
        const prop = ir.globalSymbols[cid];
        if (!prop || prop.kind !== 'property') continue;
        const optional = prop.modifiers.includes('required') ? '' : '?';
        const tsType = this.toTypeScriptType(prop.type);
        if (prop.documentation) lines.push(`  /** ${prop.documentation} */`);
        lines.push(`  ${this.tsSafeProp(prop.name)}${optional}: ${tsType};`);
      }

      lines.push('}', '');
    }

    // Emit relationships as type aliases
    const relationships = Object.values(ir.globalSymbols).filter(s => s.kind === 'relationship');
    for (const rel of relationships) {
      lines.push(`/** Relationship: ${rel.name} */`);
      lines.push(`export interface ${this.tsSafeName(rel.name)}Relationship {`);
      for (const cid of rel.children) {
        const prop = ir.globalSymbols[cid];
        if (!prop) continue;
        lines.push(`  ${this.tsSafeProp(prop.name)}: ${this.toTypeScriptType(prop.type)};`);
      }
      lines.push('}', '');
    }

    // Emit goals as type aliases
    const goals = Object.values(ir.globalSymbols).filter(s => s.kind === 'goal');
    if (goals.length > 0) {
      lines.push('export type Goals = {');
      for (const g of goals) {
        const prio = g.modifiers.find(m => m.startsWith('priority:')) ?? 'priority: medium';
        lines.push(`  ${this.tsSafeProp(g.name)}: { priority: string; deps: string[] };`);
      }
      lines.push('};', '');
    }

    return lines.join('\n');
  }

  // ── JSON Schema Emitter ──

  private emitJsonSchema(ir: GsplIR): string {
    const entities = Object.values(ir.globalSymbols).filter(s => s.kind === 'entity');

    const schema: Record<string, unknown> = {
      $schema: 'http://json-schema.org/draft-07/schema#',
      title: ir.source_file,
      type: 'object',
      properties: {} as Record<string, unknown>,
      definitions: {} as Record<string, unknown>,
    };

    const definitions = schema.definitions as Record<string, unknown>;

    for (const sym of entities) {
      const props: Record<string, unknown> = {};
      const required: string[] = [];

      for (const cid of sym.children) {
        const prop = ir.globalSymbols[cid];
        if (!prop || prop.kind !== 'property') continue;
        const schemaType = this.toJsonSchemaType(prop.type);
        props[prop.name] = schemaType;
        if (prop.modifiers.includes('required')) required.push(prop.name);
      }

      const def: Record<string, unknown> = {
        type: 'object',
        properties: props,
      };
      if (required.length > 0) def.required = required;
      if (sym.documentation) def.description = sym.documentation;

      definitions[this.tsSafeName(sym.name)] = def;
    }

    // Top-level: reference all entity definitions
    for (const sym of entities) {
      (schema.properties as Record<string, unknown>)[sym.name] = {
        $ref: `#/definitions/${this.tsSafeName(sym.name)}`,
      };
    }

    return JSON.stringify(schema, null, 2);
  }

  // ── Graphviz DOT Emitter ──

  private emitGraphviz(ir: GsplIR): string {
    const lines: string[] = [
      `// Generated by GSPL Compiler — ${ir.source_file}`,
      'digraph GSPL {',
      '  rankdir=TB;',
      '  node [shape=record, style=filled];',
      '',
    ];

    const entities = Object.values(ir.globalSymbols).filter(s => s.kind === 'entity');
    const relationships = Object.values(ir.globalSymbols).filter(s => s.kind === 'relationship');

    // Entity nodes
    const shapeByKind: Record<string, string> = {
      entity: 'record', goal: 'box', workflow: 'box',
      capability: 'box', plugin: 'box', seed: 'ellipse', gene: 'ellipse',
    };
    const colorByKind: Record<string, string> = {
      entity: '#e8f4fd', goal: '#fef3c7', workflow: '#d1fae5',
      capability: '#ede9fe', plugin: '#fce7f3', seed: '#e0f2fe', gene: '#fef9c3',
    };

    for (const sym of entities) {
      const color = colorByKind[sym.kind] ?? '#f3f4f6';
      const shape = shapeByKind[sym.kind] ?? 'record';
      const label = this.dotLabel(sym.name, sym.kind);
      lines.push(`  "${sym.name}" [label="${label}", shape=${shape}, fillcolor="${color}"];`);
    }

    // Relationship edges
    for (const rel of relationships) {
      const from = rel.name;
      // Infer edge targets from relationship name pattern (from_to)
      const parts = rel.name.split('_');
      if (parts.length >= 2) {
        const to = parts[parts.length - 1];
        if (to && entities.some(e => e.name === to)) {
          lines.push(`  "${from}" -> "${to}" [label="${rel.name}"];`);
        }
      }
    }

    // Dependency edges from goals
    const goals = Object.values(ir.globalSymbols).filter(s => s.kind === 'goal');
    for (const goal of goals) {
      const depsMod = goal.modifiers.find(m => m.startsWith('deps:'));
      if (depsMod) {
        const count = parseInt(depsMod.replace('deps:', ''), 10);
        if (count > 0) {
          lines.push(`  "${goal.name}" [fillcolor="#fef3c7", shape=box];`);
        }
      }
    }

    lines.push('}', '');
    return lines.join('\n');
  }

  // ── Mermaid Emitter ──

  private emitMermaid(ir: GsplIR): string {
    const lines: string[] = [
      `%% Generated by GSPL Compiler — ${ir.source_file}`,
      'classDiagram',
    ];

    const entities = Object.values(ir.globalSymbols).filter(s => s.kind === 'entity');
    const relationships = Object.values(ir.globalSymbols).filter(s => s.kind === 'relationship');

    // Class definitions with members
    for (const sym of entities) {
      lines.push(`  class ${this.tsSafeName(sym.name)} {`);
      if (sym.documentation) lines.push(`    <<${sym.documentation.slice(0, 50)}>>`);

      for (const cid of sym.children) {
        const prop = ir.globalSymbols[cid];
        if (!prop || prop.kind !== 'property') continue;
        const tsType = this.toTypeScriptType(prop.type);
        const visibility = prop.modifiers.includes('required') ? '+' : '~';
        lines.push(`    ${visibility}${this.tsSafeProp(prop.name)}: ${tsType}`);
      }

      lines.push('  }');
    }

    // Relationships
    for (const rel of relationships) {
      const from = rel.name.split('_')[0] ?? rel.name;
      const to = rel.name.split('_').pop() ?? '';
      if (from && to && from !== to && entities.some(e => e.name === from || e.name === to)) {
        lines.push(`  ${this.tsSafeName(from)} -- ${this.tsSafeName(to)} : ${rel.name}`);
      }
    }

    return lines.join('\n');
  }

  // ── Type Helpers ──

  private toTypeScriptType(type: IRType): string {
    switch (type.category) {
      case 'primitive': return this.mapPrimitive(type.name);
      case 'array': return type.innerTypes.length > 0 ? `${this.toTypeScriptTypeByRef(type.innerTypes[0]!)}[]` : 'unknown[]';
      case 'map': {
        const k = type.innerTypes.length > 0 ? this.toTypeScriptTypeByRef(type.innerTypes[0]!) : 'string';
        const v = type.innerTypes.length > 1 ? this.toTypeScriptTypeByRef(type.innerTypes[1]!) : 'unknown';
        return `Record<${k}, ${v}>`;
      }
      case 'reference': return this.tsSafeName(type.name);
      case 'enum': return `"${type.name.replace('enum<', '').replace('>', '').split('|').map(s => s.trim()).join('" | "')}"`;
      default: return type.nullable ? `${type.name} | null` : type.name;
    }
  }

  private toTypeScriptTypeByRef(typeId: string): string {
    if (typeId === 'string' || typeId === 'number' || typeId === 'boolean') return typeId;
    return this.tsSafeName(typeId);
  }

  private toJsonSchemaType(type: IRType): Record<string, unknown> {
    switch (type.category) {
      case 'primitive': return this.primitiveToSchema(type.name);
      case 'array': return { type: 'array', items: type.innerTypes.length > 0 ? this.toJsonSchemaTypeByRef(type.innerTypes[0]!) : {} };
      case 'reference': return { $ref: `#/definitions/${this.tsSafeName(type.name)}` };
      default: return { type: type.nullable ? ['string', 'null'] : 'string' };
    }
  }

  private toJsonSchemaTypeByRef(typeId: string): Record<string, unknown> {
    if (typeId === 'string' || typeId === 'number' || typeId === 'boolean') {
      return { type: typeId };
    }
    return { $ref: `#/definitions/${this.tsSafeName(typeId)}` };
  }

  private primitiveToSchema(name: string): Record<string, unknown> {
    switch (name) {
      case 'string': return { type: 'string' };
      case 'number': return { type: 'number' };
      case 'boolean': return { type: 'boolean' };
      default: return { type: 'string' };
    }
  }

  private mapPrimitive(name: string): string {
    switch (name) {
      case 'string': return 'string';
      case 'number': return 'number';
      case 'boolean': return 'boolean';
      case 'any': return 'unknown';
      case 'void': return 'void';
      case 'null': return 'null';
      default: return name;
    }
  }

  private tsSafeName(name: string): string {
    return name.replace(/[^a-zA-Z0-9_]/g, '_').replace(/^\d/, '_$&');
  }

  private tsSafeProp(name: string): string {
    const reserved = new Set(['constructor', 'prototype', 'toString', 'valueOf']);
    const safe = this.tsSafeName(name);
    return reserved.has(safe) ? `_${safe}` : safe;
  }

  private toPascalCase(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1).replace(/_./g, m => m[1]!.toUpperCase());
  }

  private dotLabel(name: string, kind: string): string {
    const escaped = name.replace(/"/g, '\\"');
    return `{${escaped}|${kind}}`;
  }
}

// ═══════════════ EXPORT FACTORY ═══════════════

export function createGsplCompilerEngine(config?: Partial<GsplCompilerConfig>): GsplCompilerEngine {
  return new GsplCompilerEngine(config);
}

export const DEFAULT_COMPILER_CONFIG: GsplCompilerConfig = {
  sourceRoot: '.',
  optimization: { deadCodeElimination: true, constantFolding: true, inlining: false, treeShaking: true },
  strict: true,
  emitIR: true,
  incremental: false,
};
