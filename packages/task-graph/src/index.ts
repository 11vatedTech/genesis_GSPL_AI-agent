/**
 * GSPL TASK GRAPH ENGINE — EXECUTABLE ENGINEERING GRAPHS
 * =======================================================
 * Every project becomes an executable directed graph.
 * Goal → Requirement → Architecture → Subsystem → Task → Implementation → Validation → Deployment → Monitor → Optimize
 */
import { generateUUID } from '@genesis/core-types';
import type { WorldModelEngine } from '@genesis/world-model';

export interface TaskNode {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'ready' | 'running' | 'completed' | 'failed' | 'blocked' | 'skipped';
  layer: 0|1|2|3|4|5|6|7|8|9; // goal→...→optimize
  estimated_minutes: number;
  actual_minutes?: number;
  assigned_to?: string;
  dependencies: string[];
  dependents: string[];
  blockers_description: string[];
  completion_criteria: string[];
  validation_checks: string[];
  artifacts: string[];
  errors: string[];
  priority: number;
  metadata: Record<string, unknown>;
  created_at: string;
  started_at?: string;
  completed_at?: string;
}

export interface TaskGraph {
  graph_id: string;
  name: string;
  description: string;
  nodes: Map<string, TaskNode>;
  root_ids: string[];
  leaf_ids: string[];
  total_nodes: number;
  completed_nodes: number;
  failed_nodes: number;
  created_at: string;
  updated_at: string;
}

export interface ITaskGraphEngine {
  readonly engine_name: string;
  createGraph(name: string, description: string): TaskGraph;
  addNode(graphId: string, node: { title: string; description: string; layer: TaskNode['layer']; estimated_minutes: number; dependencies?: string[]; completion_criteria?: string[]; priority?: number }): TaskNode | null;
  updateStatus(graphId: string, nodeId: string, status: TaskNode['status']): boolean;
  addDependency(graphId: string, fromId: string, onId: string): boolean;
  getReadyTasks(graphId: string): TaskNode[];
  getBlockedTasks(graphId: string): TaskNode[];
  getExecutionOrder(graphId: string): TaskNode[];
  renderGraph(graphId: string): string;
  getGraphStats(graphId: string): Record<string, unknown> | null;
  getGraph(graphId: string): TaskGraph | undefined;
}

export class TaskGraphEngine implements ITaskGraphEngine {
  readonly engine_name = 'taskGraph';
  private graphs = new Map<string, TaskGraph>();
  constructor(private worldModel: WorldModelEngine) {}

  createGraph(name: string, description: string): TaskGraph {
    const now = new Date().toISOString();
    const g: TaskGraph = {
      graph_id: `tg_${generateUUID()}`, name, description,
      nodes: new Map(), root_ids: [], leaf_ids: [],
      total_nodes: 0, completed_nodes: 0, failed_nodes: 0,
      created_at: now, updated_at: now,
    };
    this.graphs.set(g.graph_id, g);
    return g;
  }

  addNode(graphId: string, node: {
    title: string; description: string; layer: TaskNode['layer'];
    estimated_minutes: number; dependencies?: string[];
    completion_criteria?: string[]; priority?: number;
  }): TaskNode | null {
    const g = this.graphs.get(graphId);
    if (!g) return null;
    const now = new Date().toISOString();
    const n: TaskNode = {
      id: `task_${generateUUID()}`,
      title: node.title, description: node.description, layer: node.layer,
      status: 'pending', estimated_minutes: node.estimated_minutes,
      dependencies: node.dependencies ?? [], dependents: [],
      blockers_description: [], completion_criteria: node.completion_criteria ?? [],
      validation_checks: [], artifacts: [], errors: [], priority: node.priority ?? 5,
      metadata: {}, created_at: now,
    };
    // Update dependents on dependency nodes
    for (const depId of n.dependencies) {
      const dep = g.nodes.get(depId);
      if (dep) dep.dependents.push(n.id);
    }
    g.nodes.set(n.id, n);
    g.total_nodes++;
    g.updated_at = now;
    // Track roots and leaves
    if (n.dependencies.length === 0) g.root_ids.push(n.id);
    this.updateLeaves(g);
    return n;
  }

  updateStatus(graphId: string, nodeId: string, status: TaskNode['status']): boolean {
    const g = this.graphs.get(graphId);
    if (!g) return false;
    const n = g.nodes.get(nodeId);
    if (!n) return false;
    const now = new Date().toISOString();
    n.status = status;
    if (status === 'running' && !n.started_at) n.started_at = now;
    if (status === 'completed') {
      n.completed_at = now;
      g.completed_nodes++;
      // Unblock dependents
      for (const depId of n.dependents) {
        const dep = g.nodes.get(depId);
        if (dep && dep.status === 'pending' && dep.dependencies.every(d => g.nodes.get(d)?.status === 'completed')) {
          dep.status = 'ready';
        }
      }
    }
    if (status === 'failed') g.failed_nodes++;
    g.updated_at = now;
    this.updateLeaves(g);
    return true;
  }

  addDependency(graphId: string, fromId: string, onId: string): boolean {
    const g = this.graphs.get(graphId);
    if (!g) return false;
    const from = g.nodes.get(fromId);
    const on = g.nodes.get(onId);
    if (!from || !on || fromId === onId) return false;
    // Block same-layer backward deps
    if (from.layer < on.layer) return false;
    if (this.hasCycle(g, fromId, onId)) return false;
    if (!from.dependencies.includes(onId)) from.dependencies.push(onId);
    if (!on.dependents.includes(fromId)) on.dependents.push(fromId);
    g.root_ids = g.root_ids.filter(id => id !== fromId);
    this.updateLeaves(g);
    g.updated_at = new Date().toISOString();
    return true;
  }

  getReadyTasks(graphId: string): TaskNode[] {
    const g = this.graphs.get(graphId);
    return g ? Array.from(g.nodes.values()).filter(n => n.status === 'ready') : [];
  }

  getBlockedTasks(graphId: string): TaskNode[] {
    const g = this.graphs.get(graphId);
    return g ? Array.from(g.nodes.values()).filter(n => n.status === 'blocked') : [];
  }

  getExecutionOrder(graphId: string): TaskNode[] {
    const g = this.graphs.get(graphId);
    if (!g) return [];
    const order: TaskNode[] = [];
    const inDeg = new Map<string, number>();
    for (const [id, n] of g.nodes) inDeg.set(id, n.dependencies.length);
    const queue: string[] = [];
    for (const [id, d] of inDeg) if (d === 0) queue.push(id);
    while (queue.length) {
      const id = queue.shift()!;
      const n = g.nodes.get(id);
      if (n) { order.push(n); for (const d of n.dependents) { const nd = (inDeg.get(d) ?? 1) - 1; inDeg.set(d, nd); if (nd === 0) queue.push(d); } }
    }
    return order;
  }

  renderGraph(graphId: string): string {
    const g = this.graphs.get(graphId);
    if (!g) return 'Graph not found';
    const layers: Record<number, string> = {0:'Goal',1:'Requirement',2:'Architecture',3:'Subsystem',4:'Task',5:'Implementation',6:'Validation',7:'Deployment',8:'Monitor',9:'Optimize'};
    const statusIcons: Record<string, string> = {pending:'○',ready:'◌',running:'●',completed:'✓',failed:'✕',blocked:'⊘',skipped:'−'};
    let out = `Task Graph: ${g.name} (${g.completed_nodes}/${g.total_nodes} done, ${g.failed_nodes} failed)\n`;
    const byLayer = new Map<number, TaskNode[]>();
    for (const n of g.nodes.values()) { const arr = byLayer.get(n.layer) ?? []; arr.push(n); byLayer.set(n.layer, arr); }
    const sortedLayers = Array.from(byLayer.keys()).sort();
    for (const layer of sortedLayers) {
      out += `\n${layers[layer] ?? layer}:\n`;
      const nodes = byLayer.get(layer)!;
      for (const n of nodes) out += `  ${statusIcons[n.status] ?? '?'} ${n.title} (${n.estimated_minutes}m, deps:${n.dependencies.length})\n`;
    }
    return out;
  }

  getGraphStats(graphId: string) {
    const g = this.graphs.get(graphId);
    if (!g) return null;
    const byStatus: Record<string, number> = {};
    for (const n of g.nodes.values()) byStatus[n.status] = (byStatus[n.status] ?? 0) + 1;
    return { graph_id: graphId, name: g.name, total: g.total_nodes, completed: g.completed_nodes, failed: g.failed_nodes, by_status: byStatus, roots: g.root_ids.length, leaves: g.leaf_ids.length };
  }

  getGraph(graphId: string): TaskGraph | undefined { return this.graphs.get(graphId); }

  // ── Internal ──
  private hasCycle(g: TaskGraph, from: string, to: string): boolean {
    const visited = new Set<string>();
    const stack = [to];
    while (stack.length) { const cur = stack.pop()!; if (cur === from) return true; if (visited.has(cur)) continue; visited.add(cur); const n = g.nodes.get(cur); if (n) for (const d of n.dependencies) stack.push(d); }
    return false;
  }

  private updateLeaves(g: TaskGraph): void {
    g.leaf_ids = Array.from(g.nodes.keys()).filter(id => {
      const n = g.nodes.get(id);
      return n ? n.dependents.length === 0 : false;
    });
  }
}
