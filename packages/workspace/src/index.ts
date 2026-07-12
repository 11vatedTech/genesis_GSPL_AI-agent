/**
 * GSPL ENGINEERING WORKSPACE — THE ENGINEERING UNIVERSE (PHASE IV P9)
 * =====================================================================
 * A workspace represents an engineering universe containing repositories,
 * projects, architectures, tasks, plans, knowledge, memories, benchmarks,
 * capabilities, metrics, and decisions. The runtime operates on workspaces
 * rather than individual repositories.
 *
 * Phase IV P9: Multi-workspace relationships, cross-project knowledge sharing,
 * portfolio-wide analysis, workspace linking.
 */
import { generateUUID } from '@genesis/core-types';

export interface Workspace {
  workspace_id: string;
  name: string;
  description: string;
  root_path: string;
  repositories: string[];
  projects: string[];
  architectures: string[];
  task_graphs: string[];
  memories: string[];
  benchmarks: WorkspaceBenchmark[];
  capabilities: string[];
  metrics: WorkspaceMetrics;
  decisions: string[];
  active_plan?: string;
  active_model_route?: string;
  plugin_configs: Record<string, unknown>;
  environment_variables: Record<string, string>;
  tags: string[];
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceBenchmark {
  benchmark_id: string;
  name: string;
  category: 'performance' | 'build' | 'test' | 'lint' | 'security' | 'bundle_size';
  value: number;
  unit: string;
  target?: number;
  status: 'pass' | 'fail' | 'warn';
  recorded_at: string;
}

export interface WorkspaceMetrics {
  total_repositories: number;
  total_projects: number;
  total_files: number;
  total_lines_of_code: number;
  total_test_coverage: number;
  total_memories: number;
  total_decisions: number;
  total_tasks_completed: number;
  total_tasks_pending: number;
  health_score: number;
  last_activity_at: string;
}

// ── P9: Multi-Workspace Types ──

export interface WorkspaceRelationship {
  relationship_id: string;
  source_ws_id: string;
  target_ws_id: string;
  type: 'depends_on' | 'contains' | 'references' | 'parent_of' | 'child_of' | 'sibling';
  strength: 'strong' | 'moderate' | 'weak';
  description: string;
  created_at: string;
}

export interface CrossProjectKnowledge {
  knowledge_id: string;
  title: string;
  content: string;
  category: 'best_practice' | 'pattern' | 'lesson_learned' | 'standard' | 'guideline' | 'decision';
  source_ws_id: string;
  shared_with: string[];
  confidence: number;
  created_at: string;
}

export interface PortfolioAnalysis {
  total_workspaces: number;
  total_repos: number;
  total_projects: number;
  health_scores: Record<string, number>;
  cross_cutting_concerns: string[];
  dependency_map: Record<string, string[]>;
  risk_areas: Array<{ workspace: string; risk: string; severity: 'high' | 'medium' | 'low' }>;
  synergy_opportunities: string[];
  analyzed_at: string;
}

export interface IWorkspaceManager {
  readonly engine_name: string;
  create(name: string, description: string, rootPath?: string): Workspace;
  activate(workspaceId: string): boolean;
  getActive(): Workspace | undefined;
  getWorkspace(id: string): Workspace | undefined;
  getAllWorkspaces(): Workspace[];
  addRepository(wsId: string, repoGraphId: string): boolean;
  addProject(wsId: string, planId: string): boolean;
  linkWorkspace(sourceId: string, targetId: string, type: WorkspaceRelationship['type']): WorkspaceRelationship | null;
  shareKnowledge(sourceWsId: string, knowledge: Omit<CrossProjectKnowledge, 'knowledge_id' | 'created_at' | 'source_ws_id'>): CrossProjectKnowledge;
  getPortfolioAnalysis(): PortfolioAnalysis;
  renderReport(wsId: string): string;
  getStats(): Record<string, unknown>;
}

// Cycle 16: monotonic counters replace Date.now() for deterministic IDs
let _relCounter = 0;
let _ckCounter = 0;

export class WorkspaceManager implements IWorkspaceManager {
  readonly engine_name = 'workspace';
  private workspaces = new Map<string, Workspace>();
  private activeWorkspaceId?: string;
  private relationships = new Map<string, WorkspaceRelationship>();
  private sharedKnowledge = new Map<string, CrossProjectKnowledge>();

  create(name: string, description: string, rootPath: string = '.'): Workspace {
    const now = new Date().toISOString();
    const ws: Workspace = {
      workspace_id: `ws_${generateUUID()}`,
      name, description, root_path: rootPath,
      repositories: [], projects: [], architectures: [], task_graphs: [],
      memories: [], benchmarks: [], capabilities: [], decisions: [],
      metrics: { total_repositories: 0, total_projects: 0, total_files: 0, total_lines_of_code: 0, total_test_coverage: 0, total_memories: 0, total_decisions: 0, total_tasks_completed: 0, total_tasks_pending: 0, health_score: 100, last_activity_at: now },
      plugin_configs: {}, environment_variables: {}, tags: [], metadata: {}, created_at: now, updated_at: now,
    };
    this.workspaces.set(ws.workspace_id, ws);
    return ws;
  }

  activate(workspaceId: string): boolean {
    if (!this.workspaces.has(workspaceId)) return false;
    this.activeWorkspaceId = workspaceId;
    return true;
  }

  getActive(): Workspace | undefined {
    return this.activeWorkspaceId ? this.workspaces.get(this.activeWorkspaceId) : undefined;
  }

  getWorkspace(id: string): Workspace | undefined { return this.workspaces.get(id); }
  getAllWorkspaces(): Workspace[] { return Array.from(this.workspaces.values()); }

  addRepository(wsId: string, repoGraphId: string): boolean {
    const ws = this.workspaces.get(wsId); if (!ws) return false;
    if (!ws.repositories.includes(repoGraphId)) ws.repositories.push(repoGraphId);
    ws.metrics.total_repositories = ws.repositories.length;
    ws.updated_at = new Date().toISOString();
    return true;
  }

  addProject(wsId: string, planId: string): boolean {
    const ws = this.workspaces.get(wsId); if (!ws) return false;
    if (!ws.projects.includes(planId)) ws.projects.push(planId);
    ws.metrics.total_projects = ws.projects.length;
    ws.updated_at = new Date().toISOString();
    return true;
  }

  addArchitecture(wsId: string, archModelId: string): boolean {
    const ws = this.workspaces.get(wsId); if (!ws) return false;
    if (!ws.architectures.includes(archModelId)) ws.architectures.push(archModelId);
    ws.updated_at = new Date().toISOString();
    return true;
  }

  addTaskGraph(wsId: string, graphId: string): boolean {
    const ws = this.workspaces.get(wsId); if (!ws) return false;
    if (!ws.task_graphs.includes(graphId)) ws.task_graphs.push(graphId);
    ws.updated_at = new Date().toISOString();
    return true;
  }

  addMemory(wsId: string, memoryId: string): boolean {
    const ws = this.workspaces.get(wsId); if (!ws) return false;
    if (!ws.memories.includes(memoryId)) ws.memories.push(memoryId);
    ws.metrics.total_memories = ws.memories.length;
    ws.updated_at = new Date().toISOString();
    return true;
  }

  addBenchmark(wsId: string, benchmark: WorkspaceBenchmark): boolean {
    const ws = this.workspaces.get(wsId); if (!ws) return false;
    ws.benchmarks.push(benchmark);
    ws.updated_at = new Date().toISOString();
    return true;
  }

  addDecision(wsId: string, decisionId: string): boolean {
    const ws = this.workspaces.get(wsId); if (!ws) return false;
    if (!ws.decisions.includes(decisionId)) ws.decisions.push(decisionId);
    ws.metrics.total_decisions = ws.decisions.length;
    ws.updated_at = new Date().toISOString();
    return true;
  }

  setActivePlan(wsId: string, planId: string): boolean {
    const ws = this.workspaces.get(wsId); if (!ws) return false;
    ws.active_plan = planId;
    ws.updated_at = new Date().toISOString();
    return true;
  }

  recalculateMetrics(wsId: string): WorkspaceMetrics | null {
    const ws = this.workspaces.get(wsId); if (!ws) return null;
    ws.metrics.total_repositories = ws.repositories.length;
    ws.metrics.total_projects = ws.projects.length;
    ws.metrics.total_memories = ws.memories.length;
    ws.metrics.total_decisions = ws.decisions.length;
    ws.metrics.last_activity_at = new Date().toISOString();
    ws.updated_at = new Date().toISOString();
    return ws.metrics;
  }

  // ── P9: Multi-Workspace Linking ──

  linkWorkspace(sourceId: string, targetId: string, type: WorkspaceRelationship['type'], description?: string): WorkspaceRelationship | null {
    if (!this.workspaces.has(sourceId) || !this.workspaces.has(targetId)) return null;
    const rel: WorkspaceRelationship = {
      relationship_id: `rel_${++_relCounter}`,
      source_ws_id: sourceId, target_ws_id: targetId,
      type, strength: 'moderate',
      description: description ?? '',
      created_at: new Date().toISOString(),
    };
    this.relationships.set(rel.relationship_id, rel);
    return rel;
  }

  getRelationships(workspaceId: string): WorkspaceRelationship[] {
    return Array.from(this.relationships.values())
      .filter(r => r.source_ws_id === workspaceId || r.target_ws_id === workspaceId);
  }

  // ── P9: Cross-Project Knowledge Sharing ──

  shareKnowledge(sourceWsId: string, knowledge: Omit<CrossProjectKnowledge, 'knowledge_id' | 'created_at' | 'source_ws_id'>): CrossProjectKnowledge {
    const k: CrossProjectKnowledge = {
      knowledge_id: `ck_${++_ckCounter}`,
      created_at: new Date().toISOString(),
      source_ws_id: sourceWsId,
      ...knowledge,
    };
    this.sharedKnowledge.set(k.knowledge_id, k);
    return k;
  }

  getSharedKnowledge(workspaceId?: string): CrossProjectKnowledge[] {
    const all = Array.from(this.sharedKnowledge.values());
    if (workspaceId) return all.filter(k => k.source_ws_id === workspaceId || k.shared_with.includes(workspaceId));
    return all;
  }

  // ── P9: Portfolio Analysis ──

  getPortfolioAnalysis(): PortfolioAnalysis {
    const allWs = Array.from(this.workspaces.values());
    const healthScores: Record<string, number> = {};
    const risks: PortfolioAnalysis['risk_areas'] = [];

    for (const ws of allWs) {
      healthScores[ws.name] = ws.metrics.health_score;
      if (ws.metrics.health_score < 50) risks.push({ workspace: ws.name, risk: 'Low health score', severity: 'high' });
      if (ws.metrics.total_test_coverage < 50) risks.push({ workspace: ws.name, risk: `Low test coverage (${ws.metrics.total_test_coverage}%)`, severity: 'medium' });
      if (ws.repositories.length === 0) risks.push({ workspace: ws.name, risk: 'No repositories linked', severity: 'low' });
    }

    const totalRepos = allWs.reduce((s, w) => s + w.repositories.length, 0);
    const totalProjects = allWs.reduce((s, w) => s + w.projects.length, 0);

    return {
      total_workspaces: allWs.length,
      total_repos: totalRepos,
      total_projects: totalProjects,
      health_scores: healthScores,
      cross_cutting_concerns: Array.from(this.relationships.values()).map(r => `${r.source_ws_id} ${r.type} ${r.target_ws_id}`),
      dependency_map: this.buildDependencyMap(allWs),
      risk_areas: risks,
      synergy_opportunities: [],
      analyzed_at: new Date().toISOString(),
    };
  }

  renderPortfolioReport(): string {
    const analysis = this.getPortfolioAnalysis();
    let r = '\n══ Portfolio Analysis ══\n';
    r += `Workspaces: ${analysis.total_workspaces} | Repos: ${analysis.total_repos} | Projects: ${analysis.total_projects}\n\n`;
    r += '── Health Scores ──\n';
    for (const [name, score] of Object.entries(analysis.health_scores)) {
      const bar = '█'.repeat(Math.round(score / 5));
      r += `  ${name}: ${bar} ${score}/100\n`;
    }
    if (analysis.risk_areas.length > 0) {
      r += '\n── Risk Areas ──\n';
      for (const risk of analysis.risk_areas) {
        r += `  ${risk.severity === 'high' ? '🔴' : risk.severity === 'medium' ? '🟡' : '🟢'} ${risk.workspace}: ${risk.risk}\n`;
      }
    }
    return r;
  }

  renderReport(wsId: string): string {
    const ws = this.workspaces.get(wsId);
    if (!ws) return 'Workspace not found';
    let r = `\n══ Workspace: ${ws.name} ══\n`;
    r += `${ws.description}\n`;
    r += `Path: ${ws.root_path}\n\n`;
    r += `── Resources ──\n`;
    r += `Repositories: ${ws.metrics.total_repositories}\n`;
    r += `Projects: ${ws.metrics.total_projects}\n`;
    r += `Architectures: ${ws.architectures.length}\n`;
    r += `Task Graphs: ${ws.task_graphs.length}\n`;
    r += `Memories: ${ws.metrics.total_memories}\n`;
    r += `Decisions: ${ws.metrics.total_decisions}\n`;
    r += `Benchmarks: ${ws.benchmarks.length}\n\n`;
    r += `── Health ──\n`;
    r += `Score: ${ws.metrics.health_score}/100\n`;
    if (ws.active_plan) r += `Active Plan: ${ws.active_plan}\n`;
    r += `Last Activity: ${ws.metrics.last_activity_at}\n`;
    if (ws.benchmarks.length) {
      r += `\n── Benchmarks ──\n`;
      for (const b of ws.benchmarks) r += `  ${b.status === 'pass' ? '✓' : b.status === 'fail' ? '✗' : '⚠'} ${b.name}: ${b.value}${b.unit} (target: ${b.target ?? 'N/A'}${b.unit})\n`;
    }
    return r;
  }

  private buildDependencyMap(allWs: Workspace[]): Record<string, string[]> {
    const map: Record<string, string[]> = {};
    for (const ws of allWs) {
      const deps: string[] = [];
      for (const rel of this.relationships.values()) {
        if (rel.source_ws_id === ws.workspace_id) deps.push(rel.target_ws_id);
        if (rel.target_ws_id === ws.workspace_id) deps.push(rel.source_ws_id);
      }
      if (deps.length > 0) map[ws.name] = [...new Set(deps)];
    }
    return map;
  }

  getStats() {
    return {
      total_workspaces: this.workspaces.size,
      active_workspace: this.activeWorkspaceId,
      total_repositories: Array.from(this.workspaces.values()).reduce((s, w) => s + w.repositories.length, 0),
      total_projects: Array.from(this.workspaces.values()).reduce((s, w) => s + w.projects.length, 0),
      total_memories: Array.from(this.workspaces.values()).reduce((s, w) => s + w.memories.length, 0),
      total_decisions: Array.from(this.workspaces.values()).reduce((s, w) => s + w.decisions.length, 0),
      relationships: this.relationships.size,
      shared_knowledge: this.sharedKnowledge.size,
    };
  }
}
