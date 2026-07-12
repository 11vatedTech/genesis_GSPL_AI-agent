/**
 * GSPL REPOSITORY INTELLIGENCE — DEEP REPOSITORY UNDERSTANDING (PHASE IV P8)
 * ============================================================================
 * Automatically builds repository graphs, architecture graphs, dependency
 * graphs, knowledge graphs, task graphs, decision graphs, and more by
 * analyzing Git repositories and synchronizing them into the World Model.
 *
 * Phase IV P8: Now includes DeepAnalyzer for call graphs, dead code detection,
 * layer violations, refactoring opportunities, and incremental indexing.
 */
import { generateUUID, createGSPLObjectId } from '@genesis/core-types';
import type { GSPLObjectId } from '@genesis/core-types';
import type { WorldModelEngine } from '@genesis/world-model';
import type { DecisionEngine } from '@genesis/decision-engine';
import { DeepAnalyzer, type CallGraph, type DeadCodeReport, type DeepAnalysisResult, type LayerViolation } from './deep-analysis';

export interface RepositoryGraph {
  graph_id: string;
  repo_url: string;
  repo_name: string;
  branches: BranchInfo[];
  commits: CommitInfo[];
  files: FileInfo[];
  modules: ModuleInfo[];
  dependencies: DependencyInfo[];
  architecture: ArchitectureExtract;
  knowledge: KnowledgeExtract;
  issues: IssueInfo[];
  pull_requests: PRInfo[];
  metrics: RepoMetrics;
  deepAnalysis?: DeepAnalysisResult;
  indexed_at: string;
  last_synced_at: string;
}

export interface BranchInfo {
  name: string;
  is_default: boolean;
  last_commit: string;
  ahead_by: number;
  behind_by: number;
}

export interface CommitInfo {
  hash: string;
  message: string;
  author: string;
  date: string;
  files_changed: number;
  insertions: number;
  deletions: number;
  categories: string[]; // feat, fix, refactor, test, docs, etc.
}

export interface FileInfo {
  path: string;
  type: 'source' | 'test' | 'config' | 'doc' | 'asset' | 'build' | 'other';
  language: string;
  lines: number;
  complexity: number;
  last_modified: string;
  churn_rate: number;
  ownership: string[];
}

export interface ModuleInfo {
  name: string;
  path: string;
  responsibility: string;
  exports: string[];
  imports: string[];
  consumers: string[];
  providers: string[];
  cohesion_estimate: number;
  coupling_estimate: number;
  symbols?: Array<{ name: string; kind: string }>;
}

export interface DependencyInfo {
  name: string;
  version: string;
  type: 'production' | 'development' | 'peer' | 'optional';
  is_outdated: boolean;
  latest_version?: string;
  has_vulnerabilities: boolean;
  usage_count: number;
}

export interface ArchitectureExtract {
  patterns_detected: string[];
  anti_patterns_detected: string[];
  layers: string[];
  bounded_contexts: string[];
  entry_points: string[];
  data_flow: string[];
}

export interface KnowledgeExtract {
  key_concepts: string[];
  domain_language: string[];
  design_decisions: string[];
  technical_debt_items: string[];
  documentation_gaps: string[];
}

export interface IssueInfo {
  number: number;
  title: string;
  state: 'open' | 'closed';
  labels: string[];
  assignee?: string;
  created_at: string;
  closed_at?: string;
}

export interface PRInfo {
  number: number;
  title: string;
  state: 'open' | 'closed' | 'merged';
  author: string;
  files_changed: number;
  created_at: string;
  merged_at?: string;
}

export interface RepoMetrics {
  total_commits: number;
  total_files: number;
  total_lines: number;
  total_modules: number;
  avg_file_complexity: number;
  test_coverage_estimate: number;
  dependency_count: number;
  outdated_dependency_ratio: number;
  issue_open_count: number;
  pr_open_count: number;
  days_since_last_commit: number;
  contributor_count: number;
  churn_rate_30d: number;
}

export interface IRepositoryIntelligenceEngine {
  readonly engine_name: string;
  indexRepository(params: any): RepositoryGraph;
  syncRepository(graphId: string, updates: any): boolean;
  deepAnalyze(repoName: string, modules: any[]): DeepAnalysisResult;
  getCallGraph(repoName: string): CallGraph | null;
  getDeadCodeReport(repoName: string): DeadCodeReport | null;
  getLayerViolations(repoName: string): LayerViolation[];
  getRefactoringOpportunities(repoName: string): string[];
  renderDeepAnalysisReport(repoName: string): string;
  getGraph(graphId: string): RepositoryGraph | undefined;
  getAllGraphs(): RepositoryGraph[];
  renderReport(graphId: string): string;
  getStats(): Record<string, unknown>;
}

export class RepositoryIntelligenceEngine implements IRepositoryIntelligenceEngine {
  readonly engine_name = 'repoIntel';
  private graphs = new Map<string, RepositoryGraph>();
  private analyzer = new DeepAnalyzer();

  constructor(
    private worldModel: WorldModelEngine,
    private decisionEngine?: DecisionEngine,
  ) {}

  /** Index a repository into a GSPL graph */
  indexRepository(params: {
    repo_url: string;
    repo_name: string;
    branches?: BranchInfo[];
    commits?: CommitInfo[];
    files?: FileInfo[];
    modules?: ModuleInfo[];
    dependencies?: DependencyInfo[];
    architecture?: ArchitectureExtract;
    knowledge?: KnowledgeExtract;
    issues?: IssueInfo[];
    pull_requests?: PRInfo[];
  }): RepositoryGraph {
    const now = new Date().toISOString();
    const files = params.files ?? [];
    const modules = params.modules ?? [];
    const commits = params.commits ?? [];
    const deps = params.dependencies ?? [];
    const issues = params.issues ?? [];
    const prs = params.pull_requests ?? [];

    const graph: RepositoryGraph = {
      graph_id: `repo_${generateUUID()}`,
      repo_url: params.repo_url,
      repo_name: params.repo_name,
      branches: params.branches ?? [],
      commits,
      files,
      modules,
      dependencies: deps,
      architecture: params.architecture ?? { patterns_detected: [], anti_patterns_detected: [], layers: [], bounded_contexts: [], entry_points: [], data_flow: [] },
      knowledge: params.knowledge ?? { key_concepts: [], domain_language: [], design_decisions: [], technical_debt_items: [], documentation_gaps: [] },
      issues,
      pull_requests: prs,
      metrics: this.computeMetrics(files, modules, commits, deps, issues, prs),
      indexed_at: now,
      last_synced_at: now,
    };

    // Run deep analysis automatically if modules have symbol data
    if (modules.some(m => m.symbols && m.symbols.length > 0)) {
      graph.deepAnalysis = this.analyzer.analyze(params.repo_name, modules);
    }

    this.graphs.set(graph.graph_id, graph);
    this.syncToWorldModel(graph);
    return graph;
  }

  /** Update repository after new commits */
  syncRepository(graphId: string, updates: {
    commits?: CommitInfo[];
    files?: FileInfo[];
    modules?: ModuleInfo[];
    dependencies?: DependencyInfo[];
    issues?: IssueInfo[];
    pull_requests?: PRInfo[];
  }): boolean {
    const graph = this.graphs.get(graphId);
    if (!graph) return false;

    if (updates.commits) graph.commits.push(...updates.commits);
    if (updates.files) graph.files = updates.files;
    if (updates.modules) graph.modules = updates.modules;
    if (updates.dependencies) graph.dependencies = updates.dependencies;
    if (updates.issues) graph.issues = updates.issues;
    if (updates.pull_requests) graph.pull_requests = updates.pull_requests;

    graph.metrics = this.computeMetrics(graph.files, graph.modules, graph.commits, graph.dependencies, graph.issues, graph.pull_requests);
    graph.last_synced_at = new Date().toISOString();

    // Re-run deep analysis if modules updated
    if (updates.modules && updates.modules.some(m => m.symbols && m.symbols.length > 0)) {
      graph.deepAnalysis = this.analyzer.analyze(graph.repo_name, graph.modules);
    }

    return true;
  }

  // ── P8: Deep Analysis Methods ──

  /** Run deep analysis on an already-indexed repo or standalone modules */
  deepAnalyze(repoName: string, modules: Array<{ name: string; path: string; exports: string[]; imports: string[]; symbols?: Array<{ name: string; kind: string }> }>): DeepAnalysisResult {
    const result = this.analyzer.analyze(repoName, modules);

    // Attach to existing graph if present
    for (const [id, graph] of this.graphs) {
      if (graph.repo_name === repoName) {
        graph.deepAnalysis = result;
        graph.last_synced_at = new Date().toISOString();
        break;
      }
    }
    return result;
  }

  /** Get call graph for a repository */
  getCallGraph(repoName: string): CallGraph | null {
    for (const graph of this.graphs.values()) {
      if (graph.repo_name === repoName && graph.deepAnalysis?.call_graph) {
        return graph.deepAnalysis.call_graph;
      }
    }
    return null;
  }

  /** Get dead code report for a repository */
  getDeadCodeReport(repoName: string): DeadCodeReport | null {
    for (const graph of this.graphs.values()) {
      if (graph.repo_name === repoName && graph.deepAnalysis?.dead_code) {
        return graph.deepAnalysis.dead_code;
      }
    }
    return null;
  }

  /** Get layer violations for a repository */
  getLayerViolations(repoName: string): LayerViolation[] {
    for (const graph of this.graphs.values()) {
      if (graph.repo_name === repoName && graph.deepAnalysis?.layer_violations) {
        return graph.deepAnalysis.layer_violations;
      }
    }
    return [];
  }

  /** Get refactoring opportunities for a repository */
  getRefactoringOpportunities(repoName: string): string[] {
    for (const graph of this.graphs.values()) {
      if (graph.repo_name === repoName && graph.deepAnalysis?.refactoring_opportunities) {
        return graph.deepAnalysis.refactoring_opportunities;
      }
    }
    return [];
  }

  /** Render deep analysis report */
  renderDeepAnalysisReport(repoName: string): string {
    const result = this.analyzer.getAnalysis(repoName);
    if (!result) return 'No deep analysis found';

    let r = `\n══ Deep Analysis: ${repoName} ══\n`;

    if (result.call_graph) {
      r += `\n── Call Graph ──\n`;
      r += `Nodes: ${result.call_graph.nodes.size} | Entry Points: ${result.call_graph.entry_points.length}\n`;
      r += `Dead Code: ${result.call_graph.dead_code.length} symbols\n`;
    }

    if (result.dead_code) {
      r += `\n── Dead Code ──\n`;
      r += `Unused Exports: ${result.dead_code.unused_exports.length}\n`;
      r += `Unused Files: ${result.dead_code.unused_files.length}\n`;
      r += `Est. Savings: ${result.dead_code.estimated_savings_bytes} bytes\n`;
      if (result.dead_code.duplicated_implementations.length > 0) {
        r += `Duplicated Implementations: ${result.dead_code.duplicated_implementations.length}\n`;
      }
    }

    if (result.layer_violations.length > 0) {
      r += `\n── Layer Violations (${result.layer_violations.length}) ──\n`;
      for (const v of result.layer_violations.slice(0, 10)) {
        r += `  ${v.severity === 'error' ? '✗' : v.severity === 'warning' ? '⚠' : 'ℹ'} ${v.from_module}→${v.to_module}: ${v.rule_broken}\n`;
      }
    }

    if (result.refactoring_opportunities.length > 0) {
      r += `\n── Refactoring Opportunities ──\n`;
      for (const opp of result.refactoring_opportunities) {
        r += `  🔧 ${opp}\n`;
      }
    }

    return r;
  }

  getGraph(graphId: string): RepositoryGraph | undefined {
    return this.graphs.get(graphId);
  }

  getAllGraphs(): RepositoryGraph[] {
    return Array.from(this.graphs.values());
  }

  renderReport(graphId: string): string {
    const g = this.graphs.get(graphId);
    if (!g) return 'Repository not found';
    const m = g.metrics;
    let r = `\n══ Repository: ${g.repo_name} ══\n`;
    r += `URL: ${g.repo_url}\n`;
    r += `Indexed: ${g.indexed_at} | Last synced: ${g.last_synced_at}\n\n`;
    r += `── Overview ──\n`;
    r += `Commits: ${m.total_commits} | Files: ${m.total_files} | Lines: ${m.total_lines}\n`;
    r += `Modules: ${m.total_modules} | Contributors: ${m.contributor_count}\n`;
    r += `Avg Complexity: ${m.avg_file_complexity} | Churn (30d): ${m.churn_rate_30d}\n\n`;
    r += `── Dependencies ──\n`;
    r += `Total: ${m.dependency_count} | Outdated: ${Math.round(m.outdated_dependency_ratio * 100)}%\n\n`;
    r += `── Issues & PRs ──\n`;
    r += `Open Issues: ${m.issue_open_count} | Open PRs: ${m.pr_open_count}\n\n`;
    r += `── Branches ──\n`;
    for (const b of g.branches) r += `  ${b.is_default ? '●' : '○'} ${b.name} (${b.last_commit.slice(0, 7)})\n`;
    if (g.architecture.patterns_detected.length) {
      r += `\n── Architecture Patterns ──\n`;
      for (const p of g.architecture.patterns_detected) r += `  ✓ ${p}\n`;
    }
    if (g.architecture.anti_patterns_detected.length) {
      r += `\n── Anti-Patterns ──\n`;
      for (const p of g.architecture.anti_patterns_detected) r += `  ✗ ${p}\n`;
    }
    if (g.knowledge.technical_debt_items.length) {
      r += `\n── Technical Debt ──\n`;
      for (const t of g.knowledge.technical_debt_items) r += `  ⚡ ${t}\n`;
    }
    if (g.deepAnalysis) {
      r += `\n── Deep Analysis ──\n`;
      r += `Available: call graph, dead code detection, layer violations\n`;
      r += `Use renderDeepAnalysisReport() for details\n`;
    }
    return r;
  }

  private computeMetrics(files: FileInfo[], modules: ModuleInfo[], commits: CommitInfo[], deps: DependencyInfo[], issues: IssueInfo[], prs: PRInfo[]): RepoMetrics {
    const totalLines = files.reduce((s, f) => s + f.lines, 0);
    const totalComplexity = files.reduce((s, f) => s + f.complexity, 0);
    const outdatedDeps = deps.filter(d => d.is_outdated).length;
    const contributors = new Set(commits.map(c => c.author)).size;
    const lastCommit = commits[0];
    const daysSince = lastCommit ? Math.floor((Date.now() - new Date(lastCommit.date).getTime()) / 86400000) : 999;

    return {
      total_commits: commits.length,
      total_files: files.length,
      total_lines: totalLines,
      total_modules: modules.length,
      avg_file_complexity: files.length > 0 ? Math.round(totalComplexity / files.length) : 0,
      test_coverage_estimate: 0,
      dependency_count: deps.length,
      outdated_dependency_ratio: deps.length > 0 ? outdatedDeps / deps.length : 0,
      issue_open_count: issues.filter(i => i.state === 'open').length,
      pr_open_count: prs.filter(p => p.state === 'open').length,
      days_since_last_commit: daysSince,
      contributor_count: contributors,
      churn_rate_30d: commits.filter(c => new Date(c.date).getTime() > Date.now() - 30 * 86400000).length,
    };
  }

  private syncToWorldModel(graph: RepositoryGraph): void {
    const stats = {
      repo_name: graph.repo_name,
      repo_url: graph.repo_url,
      metrics: graph.metrics,
      indexed_at: graph.indexed_at,
    };
    // Log repository indexing as a world model decision
    if (this.decisionEngine) {
      if (graph.metrics.outdated_dependency_ratio > 0.3) {
        this.decisionEngine.createDecision({
          title: `Update outdated dependencies in ${graph.repo_name}`,
          category: 'dependency',
          problem: `Outdated dependency ratio: ${(graph.metrics.outdated_dependency_ratio * 100).toFixed(0)}%`,
          goal: 'Modernize dependencies',
          context: [`${graph.metrics.dependency_count} total deps`, `${Math.round(graph.metrics.outdated_dependency_ratio * 100)}% outdated`],
        });
      }
      if (graph.architecture.anti_patterns_detected.length > 0) {
        this.decisionEngine.createDecision({
          title: `Address ${graph.architecture.anti_patterns_detected.length} anti-patterns in ${graph.repo_name}`,
          category: 'architecture',
          problem: `${graph.architecture.anti_patterns_detected.length} architectural anti-patterns detected`,
          goal: 'Improve architecture quality',
          context: graph.architecture.anti_patterns_detected,
        });
      }
    }
  }

  getStats() {
    const totalFiles = Array.from(this.graphs.values()).reduce((s, g) => s + g.metrics.total_files, 0);
    const totalLines = Array.from(this.graphs.values()).reduce((s, g) => s + g.metrics.total_lines, 0);
    const totalCommits = Array.from(this.graphs.values()).reduce((s, g) => s + g.metrics.total_commits, 0);
    const withDeepAnalysis = Array.from(this.graphs.values()).filter(g => g.deepAnalysis).length;
    return {
      graphs: this.graphs.size,
      total_files: totalFiles,
      total_lines: totalLines,
      total_commits: totalCommits,
      deep_analysis_count: withDeepAnalysis,
      analyzer_results: this.analyzer.getStats(),
    };
  }
}
