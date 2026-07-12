/**
 * GSPL STATIC CODE ANALYSIS — LANGUAGE-AWARE CODE DISCOVERY
 * ==========================================================
 * Automatically discovers modules, namespaces, classes, interfaces,
 * functions, inheritance, composition, dependencies, imports, exports,
 * and architectural boundaries from source code.
 * Language adapters allow additional languages without changing core architecture.
 */
import { generateUUID, createGSPLObjectId } from '@genesis/core-types';

export interface LanguageAdapter {
  language: string;
  fileExtensions: string[];
  parseSource(content: string, filePath: string): ParsedSourceFile;
  extractModules(source: ParsedSourceFile): DiscoveredModule[];
  extractDependencies(modules: DiscoveredModule[]): DependencyGraph;
}

export interface ParsedSourceFile {
  filePath: string;
  language: string;
  imports: ImportInfo[];
  exports: ExportInfo[];
  symbols: SymbolInfo[];
  linesOfCode: number;
  commentLines: number;
  complexity: number;
}

export interface ImportInfo {
  source: string;
  names: string[];
  isDefault: boolean;
  isTypeImport: boolean;
  line: number;
}

export interface ExportInfo {
  name: string;
  kind: 'class' | 'function' | 'interface' | 'type' | 'enum' | 'variable' | 'const' | 'default';
  isDefault: boolean;
  line: number;
}

export interface SymbolInfo {
  name: string;
  kind: SymbolKind;
  modifiers: string[]; // public, static, async, abstract, readonly, etc.
  location: { line: number; column: number };
  parent?: string;
  dependencies: string[]; // symbols this symbol depends on
  complexity: number;
  documentation?: string;
}

export type SymbolKind = 'class' | 'interface' | 'type' | 'enum' | 'function' | 'method' | 'property' | 'parameter' | 'variable' | 'constant' | 'module' | 'namespace';

export interface DiscoveredModule {
  module_id: string;
  name: string;
  filePath: string;
  responsibility: string; // inferred from name/docs
  language: string;
  symbols: SymbolInfo[];
  imports: ImportInfo[];
  exports: ExportInfo[];
  consumers: string[]; // module IDs that import this
  providers: string[]; // module IDs this imports from
  cohesion: number; // estimated cohesion score 0-1
}

export interface DependencyGraph {
  nodes: Map<string, DiscoveredModule>;
  edges: DependencyEdge[];
  circular: string[][]; // circular dependency chains
  orphanNodes: string[]; // modules with no deps
  hubNodes: string[]; // modules with most connections
}

export interface DependencyEdge {
  from: string;
  to: string;
  type: 'imports' | 'exports_to' | 'extends' | 'implements' | 'uses';
  weight: number; // number of individual references
}

export interface AnalysisResult {
  analysis_id: string;
  root_path: string;
  modules: DiscoveredModule[];
  dependencyGraph: DependencyGraph;
  architecture_layer_map: Record<string, string>; // module → layer mapping
  metrics: AnalysisMetrics;
  violations: ArchitectureViolation[];
  warnings: string[];
  analyzed_at: string;
}

export interface AnalysisMetrics {
  total_files: number;
  total_modules: number;
  total_symbols: number;
  total_lines: number;
  avg_complexity: number;
  max_complexity: number;
  circular_deps: number;
  coupling_density: number;
  abstractness_index: number;
}

export interface ArchitectureViolation {
  violation_id: string;
  rule: string;
  description: string;
  location: string;
  severity: 'error' | 'warning' | 'info';
  suggestion: string;
}

// ─── STATIC ANALYSIS ENGINE ────────────────────────────────────────────

export interface IStaticAnalysisEngine {
  readonly engine_name: string;
  registerAdapter(adapter: LanguageAdapter): void;
  getAdapter(language: string): LanguageAdapter | undefined;
  analyze(files: Array<{ path: string; content: string; language: string }>): AnalysisResult;
  getResult(analysisId: string): AnalysisResult | undefined;
  renderReport(analysisId: string): string;
  addRule(violation: ArchitectureViolation): void;
  getStats(): Record<string, unknown>;
}

// Cycle 16: monotonic counters replace Date.now()/Math.random() for deterministic IDs
let _violCounter = 0;

export class StaticAnalysisEngine implements IStaticAnalysisEngine {
  readonly engine_name = 'staticAnalysis';
  private adapters = new Map<string, LanguageAdapter>();
  private results = new Map<string, AnalysisResult>();
  private rules: ArchitectureViolation[] = [];

  registerAdapter(adapter: LanguageAdapter): void {
    this.adapters.set(adapter.language, adapter);
  }

  getAdapter(language: string): LanguageAdapter | undefined {
    return this.adapters.get(language);
  }

  /** Analyze a set of source files and produce a full analysis */
  analyze(files: Array<{ path: string; content: string; language: string }>): AnalysisResult {
    const analysisId = `analysis_${generateUUID()}`;
    const modules: DiscoveredModule[] = [];

    for (const file of files) {
      const adapter = this.adapters.get(file.language);
      if (!adapter) continue;
      const parsed = adapter.parseSource(file.content, file.path);
      const mods = adapter.extractModules(parsed);
      modules.push(...mods);
    }

    const depGraph = this.buildDependencyGraph(modules);
    const layerMap = this.inferArchitectureLayers(modules);
    const violations = this.checkArchitectureRules(modules, depGraph);
    const metrics = this.computeAnalysisMetrics(modules, depGraph);

    const result: AnalysisResult = {
      analysis_id: analysisId,
      root_path: '.',
      modules,
      dependencyGraph: depGraph,
      architecture_layer_map: layerMap,
      metrics,
      violations,
      warnings: [],
      analyzed_at: new Date().toISOString(),
    };

    this.results.set(analysisId, result);
    return result;
  }

  getResult(analysisId: string): AnalysisResult | undefined {
    return this.results.get(analysisId);
  }

  renderReport(analysisId: string): string {
    const r = this.results.get(analysisId);
    if (!r) return 'Analysis not found';
    let out = `\n══ Static Analysis Report ══\n`;
    out += `Files: ${r.metrics.total_files} | Modules: ${r.metrics.total_modules} | Symbols: ${r.metrics.total_symbols}\n`;
    out += `Lines: ${r.metrics.total_lines} | Avg Complexity: ${r.metrics.avg_complexity} | Max: ${r.metrics.max_complexity}\n`;
    out += `Circular Deps: ${r.metrics.circular_deps} | Abstractness: ${r.metrics.abstractness_index}\n`;
    if (r.violations.length) {
      out += `\n── Violations (${r.violations.length}) ──\n`;
      for (const v of r.violations) out += `  ${v.severity === 'error' ? '✗' : '⚠'} ${v.rule}: ${v.description}\n    → ${v.suggestion}\n`;
    }
    out += `\n── Module Graph ──\n`;
    for (const mod of r.modules) {
      out += `  ${mod.name} (${mod.language}) → ${mod.responsibility}`;
      if (mod.providers.length) out += ` ← imports:${mod.providers.length}`;
      if (mod.consumers.length) out += ` → consumers:${mod.consumers.length}`;
      out += `\n`;
    }
    return out;
  }

  // ── Internal ──

  private buildDependencyGraph(modules: DiscoveredModule[]): DependencyGraph {
    const nodes = new Map<string, DiscoveredModule>();
    const edges: DependencyEdge[] = [];
    for (const m of modules) nodes.set(m.module_id, m);
    for (const m of modules) {
      for (const imp of m.imports) {
        const target = modules.find(t => t.filePath === imp.source);
        if (target) {
          edges.push({ from: m.module_id, to: target.module_id, type: 'imports', weight: imp.names.length });
        }
      }
    }
    const circular = this.findCircularDeps(nodes, edges);
    const degrees = new Map<string, number>();
    for (const e of edges) { degrees.set(e.from, (degrees.get(e.from) ?? 0) + 1); degrees.set(e.to, (degrees.get(e.to) ?? 0) + 1); }
    const maxDeg = Math.max(...Array.from(degrees.values()), 1);
    const hubs = Array.from(degrees.entries()).filter(([_, d]) => d >= maxDeg * 0.75).map(([id]) => id);
    return { nodes, edges, circular, orphanNodes: modules.filter(m => m.imports.length === 0 && m.exports.length === 0).map(m => m.module_id), hubNodes: hubs };
  }

  private findCircularDeps(nodes: Map<string, DiscoveredModule>, edges: DependencyEdge[]): string[][] {
    const adj = new Map<string, string[]>();
    for (const e of edges) { const a = adj.get(e.from) ?? []; a.push(e.to); adj.set(e.from, a); }
    const cycles: string[][] = [];
    const visited = new Set<string>();
    const recStack = new Set<string>();
    const path: string[] = [];
    const dfs = (node: string): void => {
      visited.add(node); recStack.add(node); path.push(node);
      for (const next of adj.get(node) ?? []) {
        if (!visited.has(next)) dfs(next);
        else if (recStack.has(next)) {
          const cycleStart = path.indexOf(next);
          if (cycleStart >= 0) {
            cycles.push([...path.slice(cycleStart)]);
          }
        }
      }
      path.pop();
      recStack.delete(node);
    };
    for (const node of nodes.keys()) {
      if (!visited.has(node)) dfs(node);
    }
    return cycles;
  }

  private inferArchitectureLayers(modules: DiscoveredModule[]): Record<string, string> {
    const layerMap: Record<string, string> = {};
    for (const mod of modules) {
      if (mod.filePath.includes('/domain/') || mod.filePath.includes('/models/') || mod.filePath.includes('/entities/')) {
        layerMap[mod.module_id] = 'domain';
      } else if (mod.filePath.includes('/infra/') || mod.filePath.includes('/data/') || mod.filePath.includes('/db/')) {
        layerMap[mod.module_id] = 'infrastructure';
      } else if (mod.filePath.includes('/ui/') || mod.filePath.includes('/components/') || mod.filePath.includes('/pages/')) {
        layerMap[mod.module_id] = 'presentation';
      } else if (mod.filePath.includes('/services/') || mod.filePath.includes('/use-cases/') || mod.filePath.includes('/handlers/')) {
        layerMap[mod.module_id] = 'application';
      } else {
        layerMap[mod.module_id] = 'unknown';
      }
    }
    return layerMap;
  }

  private checkArchitectureRules(modules: DiscoveredModule[], depGraph: DependencyGraph): ArchitectureViolation[] {
    const violations: ArchitectureViolation[] = [];
    for (const edge of depGraph.edges) {
      const fromMod = modules.find(m => m.module_id === edge.from);
      const toMod = modules.find(m => m.module_id === edge.to);
      if (fromMod && toMod) {
        if (fromMod.filePath.includes('/domain/') && toMod.filePath.includes('/infrastructure/')) {
          violations.push({
            violation_id: `viol_${++_violCounter}_d2i`,
            rule: 'domain-infra',
            description: `Domain module imports infrastructure: ${fromMod.name} → ${toMod.name}`,
            location: fromMod.filePath,
            severity: 'warning',
            suggestion: 'Use dependency inversion — define interface in domain, implement in infrastructure',
          });
        }
      }
    }
    if (depGraph.circular.length > 0) {
      for (const cycle of depGraph.circular) {
        violations.push({
          violation_id: `viol_${++_violCounter}_circ`,
          rule: 'no-circular-deps',
          description: `Circular dependency: ${cycle.join(' → ')}`,
          location: '',
          severity: 'error',
          suggestion: 'Break the cycle by extracting shared interfaces or using dependency inversion',
        });
      }
    }
    return violations;
  }

  private computeAnalysisMetrics(modules: DiscoveredModule[], depGraph: DependencyGraph): AnalysisMetrics {
    const totalLines = modules.reduce((s, m) => s + 0, 0); // Would need actual source
    const complexities = modules.flatMap(m => m.symbols.map(s => s.complexity));
    const avgComplexity = complexities.length > 0 ? Math.round(complexities.reduce((s, c) => s + c, 0) / complexities.length) : 0;
    const maxComplexity = complexities.length > 0 ? Math.max(...complexities) : 0;
    const totalSymbols = modules.reduce((s, m) => s + m.symbols.length, 0);
    return {
      total_files: modules.length,
      total_modules: modules.length,
      total_symbols: totalSymbols,
      total_lines: totalLines,
      avg_complexity: avgComplexity,
      max_complexity: maxComplexity,
      circular_deps: depGraph.circular.length,
      coupling_density: depGraph.edges.length / Math.max(1, modules.length),
      abstractness_index: modules.filter(m => m.exports.length > 0 && m.exports.every(e => e.kind === 'interface' || e.kind === 'type')).length / Math.max(1, modules.length),
    };
  }

  addRule(violation: ArchitectureViolation): void {
    this.rules.push(violation);
  }

  getStats() {
    return {
      total_adapters: this.adapters.size,
      total_analyses: this.results.size,
      total_rules: this.rules.length,
    };
  }
}
