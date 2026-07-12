/**
 * GSPL PLANNING ENGINE — HIERARCHICAL RECURSIVE PLANNING
 * =======================================================
 * Transforms high-level intent into executable engineering graphs.
 * Intent → Requirements → Architecture → Subsystems → Tasks → Dependencies → Execution Graph
 */
import { generateUUID } from '@genesis/core-types';
import type { WorldModelEngine } from '@genesis/world-model';
import type { DecisionEngine } from '@genesis/decision-engine';

export type TaskComplexity = 'trivial' | 'low' | 'medium' | 'high' | 'extreme';
export type TaskStatus = 'pending' | 'ready' | 'in_progress' | 'blocked' | 'completed' | 'failed' | 'skipped';

export interface PlanNode {
  node_id: string;
  parent_id?: string;
  type: 'goal' | 'requirement' | 'architecture' | 'subsystem' | 'task' | 'implementation' | 'validation' | 'deployment';
  title: string;
  description: string;
  status: TaskStatus;
  complexity: TaskComplexity;
  priority: number;
  estimated_effort_minutes: number;
  actual_effort_minutes?: number;
  dependencies: string[];
  dependents: string[];
  children: string[];
  success_criteria: string[];
  validation_strategy: string;
  risks: PlanRisk[];
  created_at: string;
  started_at?: string;
  completed_at?: string;
  metadata: Record<string, unknown>;
}
export interface PlanRisk {
  risk_id: string;
  description: string;
  probability: number;
  impact: 'low' | 'medium' | 'high' | 'critical';
  mitigation: string;
  contingency: string;
  status: 'identified' | 'mitigated' | 'materialized' | 'resolved';
}
export interface PlanMilestone {
  milestone_id: string;
  title: string;
  description: string;
  required_tasks: string[];
  completed_tasks: string[];
  status: 'pending' | 'in_progress' | 'completed';
}
export interface Plan {
  plan_id: string;
  goal: string;
  intent: string;
  context: string[];
  constraints: string[];
  root_node_id: string;
  nodes: Map<string, PlanNode>;
  milestones: PlanMilestone[];
  critical_path: string[];
  total_estimated_effort_minutes: number;
  completion_percentage: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  version: number;
  created_at: string;
  updated_at: string;
}

export interface IPlanningEngine {
  readonly engine_name: string;
  createPlan(params: { goal: string; intent: string; context?: string[]; constraints?: string[] }): Plan;
  decomposeNode(planId: string, parentId: string, children: Array<{ type: PlanNode['type']; title: string; description: string; complexity?: TaskComplexity; priority?: number; estimated_effort_minutes?: number; success_criteria?: string[] }>): PlanNode[];
  addDependency(planId: string, nodeId: string, dependsOn: string[]): boolean;
  updateNodeStatus(planId: string, nodeId: string, status: TaskStatus): boolean;
  replan(planId: string, reason: string): Plan;
  addMilestone(planId: string, p: { title: string; description: string; required_tasks: string[] }): PlanMilestone | null;
  addRisk(planId: string, nodeId: string, risk: Omit<PlanRisk, 'risk_id' | 'status'>): PlanRisk | null;
  getReadyTasks(planId: string): PlanNode[];
  getPlan(planId: string): Plan | undefined;
  getBlockedTasks(planId: string): PlanNode[];
  renderPlanTree(planId: string): string;
}

export class PlanningEngine implements IPlanningEngine {
  readonly engine_name = 'planning';
  private plans = new Map<string, Plan>();

  constructor(private worldModel: WorldModelEngine, private decisionEngine?: DecisionEngine) {}

  createPlan(params: { goal: string; intent: string; context?: string[]; constraints?: string[] }): Plan {
    const now = new Date().toISOString();
    const root: PlanNode = this.makeNode({ type: 'goal', title: 'Root Goal', description: params.goal, priority: 10 });
    const plan: Plan = {
      plan_id: `plan_${generateUUID()}`, goal: params.goal, intent: params.intent,
      context: params.context ?? [], constraints: params.constraints ?? [],
      root_node_id: root.node_id, nodes: new Map([[root.node_id, root]]),
      milestones: [], critical_path: [], total_estimated_effort_minutes: 0,
      completion_percentage: 0, risk_level: 'medium', version: 1,
      created_at: now, updated_at: now,
    };
    this.plans.set(plan.plan_id, plan);
    this.decisionEngine?.createDecision({ title: `Plan: ${params.goal}`, category: 'process',
      problem: `How to achieve: ${params.goal}`, goal: params.goal, context: params.context, constraints: params.constraints });
    return plan;
  }

  decomposeNode(planId: string, parentId: string, children: Array<{
    type: PlanNode['type']; title: string; description: string;
    complexity?: TaskComplexity; priority?: number; estimated_effort_minutes?: number; success_criteria?: string[];
  }>): PlanNode[] {
    const plan = this.plans.get(planId);
    if (!plan) return [];
    const parent = plan.nodes.get(parentId);
    if (!parent) return [];
    const nodes: PlanNode[] = [];
    for (const c of children) {
      const node = this.makeNode({
        parent_id: parentId, type: c.type, title: c.title, description: c.description,
        complexity: c.complexity ?? 'medium', priority: c.priority ?? 5,
        estimated_effort_minutes: c.estimated_effort_minutes ?? 60,
        success_criteria: c.success_criteria ?? [],
      });
      plan.nodes.set(node.node_id, node);
      parent.children.push(node.node_id);
      nodes.push(node);
    }
    for (let i = 1; i < nodes.length; i++) this.addDependency(planId, nodes[i]!.node_id, [nodes[i-1]!.node_id]);
    this.recalc(planId);
    return nodes;
  }

  addDependency(planId: string, nodeId: string, dependsOn: string[]): boolean {
    const plan = this.plans.get(planId);
    if (!plan) return false;
    const node = plan.nodes.get(nodeId);
    if (!node) return false;
    for (const depId of dependsOn) {
      const dep = plan.nodes.get(depId);
      if (!dep || depId === nodeId || this.hasCycle(plan, nodeId, depId)) continue;
      if (!node.dependencies.includes(depId)) node.dependencies.push(depId);
      if (!dep.dependents.includes(nodeId)) dep.dependents.push(nodeId);
    }
    this.recalc(planId);
    return true;
  }

  updateNodeStatus(planId: string, nodeId: string, status: TaskStatus): boolean {
    const plan = this.plans.get(planId);
    if (!plan) return false;
    const node = plan.nodes.get(nodeId);
    if (!node) return false;
    node.status = status;
    const now = new Date().toISOString();
    if (status === 'in_progress' && !node.started_at) node.started_at = now;
    if (status === 'completed') node.completed_at = now;
    if (status === 'completed') {
      for (const depId of node.dependents) {
        const d = plan.nodes.get(depId);
        if (d && d.status === 'pending' && d.dependencies.every(id => { const n = plan.nodes.get(id); return n?.status === 'completed' || n?.status === 'skipped'; })) {
          d.status = 'ready';
        }
      }
    }
    this.recalc(planId);
    return true;
  }

  replan(planId: string, reason: string): Plan {
    const orig = this.plans.get(planId);
    if (!orig) throw new Error(`Plan ${planId} not found`);
    const now = new Date().toISOString();
    const newPlan: Plan = {
      ...orig, plan_id: `plan_${generateUUID()}`, version: orig.version + 1,
      nodes: new Map(), created_at: now, updated_at: now,
    };
    for (const [id, n] of orig.nodes) {
      const nn: PlanNode = {
        ...n, node_id: n.status === 'completed' ? id : `node_${generateUUID()}`,
        status: n.status === 'completed' ? 'completed' : 'pending',
        started_at: n.status === 'completed' ? n.started_at : undefined,
        completed_at: n.status === 'completed' ? n.completed_at : undefined,
      };
      newPlan.nodes.set(nn.node_id, nn);
    }
    this.plans.set(newPlan.plan_id, newPlan);
    this.decisionEngine?.createDecision({ title: `Replan: ${orig.goal} v${newPlan.version}`, category: 'process',
      problem: reason, goal: `Adapt plan for: ${orig.goal}`, context: [`Previous: ${orig.plan_id}`] });
    return newPlan;
  }

  addMilestone(planId: string, p: { title: string; description: string; required_tasks: string[] }): PlanMilestone | null {
    const plan = this.plans.get(planId);
    if (!plan) return null;
    const ms: PlanMilestone = { milestone_id: `ms_${generateUUID()}`, ...p, completed_tasks: [], status: 'pending' };
    plan.milestones.push(ms);
    return ms;
  }

  addRisk(planId: string, nodeId: string, risk: Omit<PlanRisk, 'risk_id' | 'status'>): PlanRisk | null {
    const plan = this.plans.get(planId);
    const node = plan?.nodes.get(nodeId);
    if (!node) return null;
    const r: PlanRisk = { risk_id: `risk_${generateUUID()}`, status: 'identified', ...risk };
    node.risks.push(r);
    return r;
  }

  getReadyTasks(planId: string): PlanNode[] {
    const plan = this.plans.get(planId);
    if (!plan) return [];
    return Array.from(plan.nodes.values()).filter(n => {
      if (n.type !== 'task' && n.type !== 'implementation') return false;
      if (n.status === 'ready') return true;
      if (n.status === 'pending' && n.dependencies.every(d => {
        const dep = plan.nodes.get(d);
        return dep?.status === 'completed' || dep?.status === 'skipped';
      })) {
        n.status = 'ready';
        return true;
      }
      return false;
    });
  }

  getPlan(planId: string): Plan | undefined {
    return this.plans.get(planId);
  }

  getBlockedTasks(planId: string): PlanNode[] {
    const plan = this.plans.get(planId);
    if (!plan) return [];
    return Array.from(plan.nodes.values()).filter(n => n.status === 'blocked');
  }

  renderPlanTree(planId: string): string {
    const plan = this.plans.get(planId);
    if (!plan) return 'Plan not found';
    let out = `Plan: ${plan.goal} v${plan.version}\n`;
    out += `Completion: ${plan.completion_percentage}% | Risk: ${plan.risk_level}\n`;
    const render = (nodeId: string, indent: number) => {
      const n = plan.nodes.get(nodeId);
      if (!n) return;
      const statusIcon = {pending:'○',ready:'◌',in_progress:'●',blocked:'⊘',completed:'✓',failed:'✕',skipped:'−'}[n.status] ?? '?';
      out += `${'  '.repeat(indent)}${statusIcon} ${n.title} [${n.type}] (${n.estimated_effort_minutes}m)\n`;
      for (const childId of n.children) render(childId, indent + 1);
    };
    render(plan.root_node_id, 0);
    return out;
  }

  private makeNode(params: {
    parent_id?: string; type: PlanNode['type']; title: string; description: string;
    complexity?: TaskComplexity; priority?: number; estimated_effort_minutes?: number;
    success_criteria?: string[];
  }): PlanNode {
    const now = new Date().toISOString();
    return {
      node_id: `node_${generateUUID()}`,
      parent_id: params.parent_id,
      type: params.type,
      title: params.title,
      description: params.description,
      status: 'pending',
      complexity: params.complexity ?? 'medium',
      priority: params.priority ?? 5,
      estimated_effort_minutes: params.estimated_effort_minutes ?? 60,
      dependencies: [],
      dependents: [],
      children: [],
      success_criteria: params.success_criteria ?? [],
      validation_strategy: '',
      risks: [],
      created_at: now,
      metadata: {},
    };
  }

  private recalc(planId: string): void {
    const plan = this.plans.get(planId);
    if (!plan) return;
    const allNodes = Array.from(plan.nodes.values());
    const completed = allNodes.filter(n => n.status === 'completed').length;
    const total = allNodes.length;
    plan.completion_percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    plan.total_estimated_effort_minutes = allNodes.reduce((s, n) => s + n.estimated_effort_minutes, 0);
    plan.updated_at = new Date().toISOString();

    // Compute critical path (longest dependency chain)
    const topo = this.topologicalSort(plan);
    const dist = new Map<string, number>();
    for (const id of topo) {
      const node = plan.nodes.get(id);
      if (!node) continue;
      let maxDep = 0;
      for (const depId of node.dependencies) {
        maxDep = Math.max(maxDep, (dist.get(depId) ?? 0));
      }
      dist.set(id, maxDep + node.estimated_effort_minutes);
    }
    const maxDist = Math.max(...Array.from(dist.values()), 0);
    plan.critical_path = Array.from(dist.entries())
      .filter(([, d]) => d === maxDist)
      .map(([id]) => id);
  }

  private topologicalSort(plan: Plan): string[] {
    const inDeg = new Map<string, number>();
    const result: string[] = [];
    for (const [id, node] of plan.nodes) {
      inDeg.set(id, node.dependencies.length);
    }
    const queue: string[] = [];
    for (const [id, deg] of inDeg) {
      if (deg === 0) queue.push(id);
    }
    while (queue.length > 0) {
      const cur = queue.shift()!;
      result.push(cur);
      const node = plan.nodes.get(cur);
      if (!node) continue;
      for (const depId of node.dependents) {
        const nd = (inDeg.get(depId) ?? 1) - 1;
        inDeg.set(depId, nd);
        if (nd === 0) queue.push(depId);
      }
    }
    return result;
  }

  private hasCycle(plan: Plan, from: string, to: string): boolean {
    const visited = new Set<string>();
    const stack = [to];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (cur === from) return true;
      if (visited.has(cur)) continue;
      visited.add(cur);
      const node = plan.nodes.get(cur);
      if (node) {
        for (const dep of node.dependencies) stack.push(dep);
      }
    }
    return false;
  }
}
