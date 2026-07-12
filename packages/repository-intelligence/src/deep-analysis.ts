/**
 * Phase IV P8: Deep Repository Analysis
 * Call graphs, dead code detection, layer violations, incremental indexing.
 */

export interface CallGraphNode {
  symbol: string;
  file: string;
  kind: 'function' | 'method' | 'constructor' | 'getter' | 'setter';
  callers: string[]; // symbol names that call this
  callees: string[]; // symbol names this calls
  depth: number; // max call depth
  is_entry_point: boolean;
  is_dead: boolean; // no callers and not exported
}

export interface CallGraph {
  graph_id: string;
  repo_name: string;
  nodes: Map<string, CallGraphNode>;
  entry_points: string[];
  dead_code: string[];
  max_call_depth: number;
  cyclomatic_complexity: number;
  generated_at: string;
}

export interface DeadCodeReport {
  unused_exports: string[];
  unused_files: string[];
  unused_dependencies: string[];
  duplicated_implementations: Array<{ symbols: string[]; files: string[]; similarity_score: number }>;
  total_dead_lines: number;
  estimated_savings_bytes: number;
}

export interface LayerViolation {
  violation_id: string;
  from_module: string;
  from_layer: string;
  to_module: string;
  to_layer: string;
  rule_broken: string;
  severity: 'error' | 'warning' | 'info';
  occurred_at: string;
}

export interface IncrementalIndex {
  base_graph_id: string;
  delta_commits: string[]; // commit hashes since last full index
  added_files: string[];
  modified_files: string[];
  deleted_files: string[];
  reanalyzed_modules: string[];
  last_incremental_at: string;
}

export interface DeepAnalysisResult {
  analysis_id: string;
  repo_name: string;
  call_graph: CallGraph | null;
  dead_code: DeadCodeReport | null;
  layer_violations: LayerViolation[];
  incremental_index: IncrementalIndex | null;
  refactoring_opportunities: string[];
  knowledge_extracted: string[];
  analyzed_at: string;
}

// Cycle 16: monotonic counters replace Date.now()/Math.random() for deterministic IDs
let _deepCounter = 0;
let _cgCounter = 0;
let _violCounter = 0;

export class DeepAnalyzer {
  private results = new Map<string, DeepAnalysisResult>();

  analyze(repoName: string, modules: Array<{ name: string; path: string; exports: string[]; imports: string[]; symbols?: Array<{ name: string; kind: string }> }>): DeepAnalysisResult {
    const callGraph = this.buildCallGraph(repoName, modules);
    const deadCode = this.detectDeadCode(modules, callGraph);
    const violations = this.detectLayerViolations(modules);
    const dupes = this.detectDuplicates(modules);

    const result: DeepAnalysisResult = {
      analysis_id: `deep_${++_deepCounter}`,
      repo_name: repoName,
      call_graph: callGraph,
      dead_code: deadCode,
      layer_violations: violations,
      incremental_index: null,
      refactoring_opportunities: this.findRefactoringOpportunities(violations, deadCode, dupes),
      knowledge_extracted: [],
      analyzed_at: new Date().toISOString(),
    };

    this.results.set(result.analysis_id, result);
    return result;
  }

  private buildCallGraph(repoName: string, modules: Array<{ name: string; path: string; exports: string[]; imports: string[]; symbols?: Array<{ name: string; kind: string }> }>): CallGraph {
    const nodes = new Map<string, CallGraphNode>();
    for (const mod of modules) {
      for (const sym of mod.symbols ?? []) {
        const fullName = `${mod.name}.${sym.name}`;
        nodes.set(fullName, {
          symbol: fullName, file: mod.path, kind: sym.kind as CallGraphNode['kind'],
          callers: [], callees: mod.imports,
          depth: 0, is_entry_point: mod.exports.includes(sym.name), is_dead: false,
        });
      }
    }
    // Link callers from callees
    for (const [name, node] of nodes) {
      for (const callee of node.callees) {
        const target = nodes.get(callee);
        if (target && !target.callers.includes(name)) target.callers.push(name);
      }
    }
    // Detect dead code
    const dead: string[] = [];
    for (const [name, node] of nodes) {
      node.is_dead = node.callers.length === 0 && !node.is_entry_point;
      if (node.is_dead) dead.push(name);
    }
    return {
      graph_id: `cg_${++_cgCounter}`, repo_name: repoName,
      nodes, entry_points: Array.from(nodes.values()).filter(n => n.is_entry_point).map(n => n.symbol),
      dead_code: dead, max_call_depth: 0, cyclomatic_complexity: nodes.size,
      generated_at: new Date().toISOString(),
    };
  }

  private detectDeadCode(modules: Array<{ name: string; path: string; exports?: string[]; imports: string[] }>, callGraph?: CallGraph): DeadCodeReport {
    const allExports = modules.flatMap(m => (m.exports ?? []).map(e => ({ sym: `${m.name}.${e}`, file: m.path })));
    const unusedFiles = modules.filter(m => (m.exports ?? []).length === 0 && m.imports.length === 0).map(m => m.path);
    const allImports = new Set(modules.flatMap(m => m.imports));
    const unusedExports = allExports.filter(e => !allImports.has(e.sym)).map(e => e.sym);
    return {
      unused_exports: unusedExports,
      unused_files: unusedFiles,
      unused_dependencies: [],
      duplicated_implementations: [],
      total_dead_lines: unusedExports.length * 10 + unusedFiles.length * 50,
      estimated_savings_bytes: (unusedExports.length * 10 + unusedFiles.length * 50) * 100,
    };
  }

  private detectLayerViolations(modules: Array<{ name: string; path: string; imports: string[]; exports?: string[] }>): LayerViolation[] {
    const violations: LayerViolation[] = [];
    const getLayer = (path: string): string => {
      if (path.includes('/domain/') || path.includes('/models/') || path.includes('/entities/')) return 'domain';
      if (path.includes('/infra/') || path.includes('/data/') || path.includes('/db/')) return 'infrastructure';
      if (path.includes('/ui/') || path.includes('/components/') || path.includes('/pages/')) return 'presentation';
      if (path.includes('/services/') || path.includes('/use-cases/') || path.includes('/handlers/')) return 'application';
      return 'unknown';
    };
    for (const mod of modules) {
      const fromLayer = getLayer(mod.path);
      for (const imp of mod.imports) {
        const targetMod = modules.find(m => m.name === imp || (m.exports ?? []).includes(imp));
        if (targetMod) {
          const toLayer = getLayer(targetMod.path);
          if (fromLayer === 'domain' && toLayer === 'infrastructure') {
            violations.push({ violation_id: `viol_${++_violCounter}_d2i`, from_module: mod.name, from_layer: fromLayer, to_module: targetMod.name, to_layer: toLayer, rule_broken: 'domain→infrastructure', severity: 'warning', occurred_at: new Date().toISOString() });
          }
          if (fromLayer === 'presentation' && toLayer === 'infrastructure' && !targetMod.path.includes('/repositories/')) {
            violations.push({ violation_id: `viol_${++_violCounter}_p2i`, from_module: mod.name, from_layer: fromLayer, to_module: targetMod.name, to_layer: toLayer, rule_broken: 'presentation→infrastructure (bypass)', severity: 'error', occurred_at: new Date().toISOString() });
          }
        }
      }
    }
    return violations;
  }

  private detectDuplicates(modules: Array<{ name: string; path: string; exports?: string[] }>): Array<{ symbols: string[]; files: string[]; similarity_score: number }> {
    const byExport = new Map<string, string[]>();
    for (const mod of modules) {
      for (const exp of (mod.exports ?? [])) {
        const files = byExport.get(exp) ?? [];
        files.push(mod.path);
        byExport.set(exp, files);
      }
    }
    const dupes: Array<{ symbols: string[]; files: string[]; similarity_score: number }> = [];
    for (const [sym, files] of byExport) {
      if (files.length > 1) dupes.push({ symbols: [sym], files, similarity_score: 0.9 });
    }
    return dupes;
  }

  private findRefactoringOpportunities(violations: LayerViolation[], deadCode: DeadCodeReport, dupes: Array<{ symbols: string[]; files: string[]; similarity_score: number }>): string[] {
    const opps: string[] = [];
    if (deadCode.unused_exports.length > 5) opps.push(`Remove ${deadCode.unused_exports.length} unused exports (est. ${deadCode.estimated_savings_bytes} bytes)`);
    if (deadCode.unused_files.length > 0) opps.push(`Remove ${deadCode.unused_files.length} unused files`);
    if (deadCode.unused_dependencies.length > 0) opps.push(`Remove ${deadCode.unused_dependencies.length} unused dependencies`);
    if (deadCode.duplicated_implementations.length > 0) opps.push(`Consolidate ${deadCode.duplicated_implementations.length} duplicate implementations`);
    for (const v of violations.filter(v => v.severity === 'error')) opps.push(`Fix layer violation: ${v.from_module}→${v.to_module} (${v.rule_broken})`);
    for (const d of dupes) opps.push(`Consolidate duplicate: ${d.symbols.join(', ')} in ${d.files.join(', ')}`);
    return opps;
  }

  /** Create an incremental index from a base analysis */
  createIncrementalIndex(baseAnalysisId: string, deltaCommits: string[], added: string[], modified: string[], deleted: string[]): IncrementalIndex | null {
    const base = this.results.get(baseAnalysisId);
    if (!base) return null;
    return {
      base_graph_id: baseAnalysisId,
      delta_commits: deltaCommits,
      added_files: added,
      modified_files: modified,
      deleted_files: deleted,
      reanalyzed_modules: modified,
      last_incremental_at: new Date().toISOString(),
    };
  }

  getAnalysis(analysisIdOrRepoName: string): DeepAnalysisResult | undefined {
    // Try by ID first
    const byId = this.results.get(analysisIdOrRepoName);
    if (byId) return byId;
    // Try by repo name
    for (const result of this.results.values()) {
      if (result.repo_name === analysisIdOrRepoName) return result;
    }
    return undefined;
  }

  getStats() {
    const totalViolations = Array.from(this.results.values()).reduce((s, r) => s + r.layer_violations.length, 0);
    const totalDeadCode = Array.from(this.results.values()).reduce((s, r) => s + (r.dead_code?.total_dead_lines ?? 0), 0);
    return {
      analyses: this.results.size,
      total_violations: totalViolations,
      total_dead_code_lines: totalDeadCode,
    };
  }
}
