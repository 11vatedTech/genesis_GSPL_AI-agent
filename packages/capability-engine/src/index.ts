/**
 * GSPL CAPABILITY ENGINE — SELF-DESCRIBING CAPABILITIES
 * =======================================================
 * Every capability becomes self-describing with name, purpose, inputs,
 * outputs, requirements, permissions, and performance characteristics.
 * Capabilities can compose into dynamic workflows.
 */
import { generateUUID } from '@genesis/core-types';
import type { GSPLObjectId } from '@genesis/core-types';
import type { WorldModelEngine } from '@genesis/world-model';

export interface Capability {
  capability_id: string;
  name: string;
  purpose: string;
  description: string;
  category: CapabilityCategory;
  inputs: CapabilityIO[];
  outputs: CapabilityIO[];
  requirements: string[];
  dependencies: string[]; // Other capability IDs
  permissions: string[];
  models: string[]; // Required model capabilities
  cost_estimate: number;
  latency_estimate_ms: number;
  quality_estimate: number;
  validation: CapabilityValidation;
  version: string;
  status: 'active' | 'deprecated' | 'experimental' | 'disabled';
  provider: 'local' | 'model' | 'plugin' | 'tool' | 'external';
  provider_id: string;
  metadata: Record<string, unknown>;
  examples: string[];
  created_at: string;
}

export type CapabilityCategory =
  | 'perception' | 'understanding' | 'planning' | 'execution'
  | 'validation' | 'reflection' | 'learning' | 'optimization'
  | 'filesystem' | 'git' | 'browser' | 'terminal'
  | 'analysis' | 'generation' | 'transformation' | 'communication';

export interface CapabilityIO {
  name: string;
  type: string;
  description: string;
  required: boolean;
  schema?: Record<string, unknown>;
  example?: unknown;
}

export interface CapabilityValidation {
  preconditions: string[];
  postconditions: string[];
  invariants: string[];
  error_handling: string;
  retry_strategy?: 'none' | 'exponential_backoff' | 'fixed' | 'linear';
  timeout_ms: number;
}

export interface Workflow {
  workflow_id: string;
  name: string;
  description: string;
  steps: WorkflowStep[];
  edges: WorkflowEdge[];
  config: WorkflowConfig;
  status: 'draft' | 'validated' | 'active' | 'deprecated';
  version: string;
  created_at: string;
  updated_at: string;
}

export interface WorkflowStep {
  step_id: string;
  capability_id: string;
  label: string;
  config: Record<string, unknown>;
  retry_count: number;
  on_failure: 'abort' | 'retry' | 'skip' | 'fallback';
  fallback_step_id?: string;
}

export interface WorkflowEdge {
  from_step: string;
  to_step: string;
  condition?: string;
  data_mapping?: Record<string, string>;
}

export interface WorkflowConfig {
  max_concurrent_steps: number;
  timeout_ms: number;
  retry_max: number;
  rollback_on_failure: boolean;
  collect_metrics: boolean;
}

export interface CapabilityQuery {
  category?: CapabilityCategory;
  provider?: Capability['provider'];
  required_inputs?: string[];
  required_outputs?: string[];
  max_cost?: number;
  max_latency_ms?: number;
  status?: Capability['status'];
}

export interface ICapabilityEngine {
  readonly engine_name: string;
  registerCapability(cap: Omit<Capability, 'capability_id' | 'created_at'>): Capability;
  getCapability(id: string): Capability | undefined;
  findCapabilities(query: CapabilityQuery): Capability[];
  resolveDependencies(capabilityId: string): Capability[];
  createWorkflow(name: string, description: string, config?: Partial<WorkflowConfig>): Workflow;
  addWorkflowStep(workflowId: string, step: Omit<WorkflowStep, 'step_id'>): WorkflowStep | null;
  addWorkflowEdge(workflowId: string, fromStep: string, toStep: string, condition?: string): boolean;
  validateWorkflow(workflowId: string): { valid: boolean; errors: string[] };
  getWorkflowExecutionOrder(workflowId: string): string[];
  getWorkflow(workflowId: string): Workflow | undefined;
  getAllWorkflows(): Workflow[];
  getCapabilityStats(): Record<string, unknown>;
}

export class CapabilityEngine implements ICapabilityEngine {
  readonly engine_name = 'capabilities';
  private capabilities = new Map<string, Capability>();
  private workflows = new Map<string, Workflow>();

  constructor(private worldModel: WorldModelEngine) {}

  registerCapability(cap: Omit<Capability, 'capability_id' | 'created_at'>): Capability {
    const c: Capability = {
      capability_id: `cap_${generateUUID()}`,
      created_at: new Date().toISOString(),
      ...cap,
    };
    this.capabilities.set(c.capability_id, c);
    return c;
  }

  getCapability(id: string): Capability | undefined {
    return this.capabilities.get(id);
  }

  findCapabilities(query: CapabilityQuery): Capability[] {
    let results = Array.from(this.capabilities.values());
    if (query.category) results = results.filter(c => c.category === query.category);
    if (query.provider) results = results.filter(c => c.provider === query.provider);
    if (query.required_inputs) {
      results = results.filter(c => query.required_inputs!.every(ri => c.inputs.some(i => i.name === ri)));
    }
    if (query.required_outputs) {
      results = results.filter(c => query.required_outputs!.every(ro => c.outputs.some(o => o.name === ro)));
    }
    if (query.max_cost !== undefined) results = results.filter(c => c.cost_estimate <= query.max_cost!);
    if (query.max_latency_ms !== undefined) results = results.filter(c => c.latency_estimate_ms <= query.max_latency_ms!);
    if (query.status) results = results.filter(c => c.status === query.status);
    return results;
  }

  resolveDependencies(capabilityId: string): Capability[] {
    const resolved: Capability[] = [];
    const visited = new Set<string>();
    const resolve = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);
      const cap = this.capabilities.get(id);
      if (!cap) return;
      for (const depId of cap.dependencies) resolve(depId);
      resolved.push(cap);
    };
    resolve(capabilityId);
    return resolved;
  }

  // ── Workflows ──

  createWorkflow(name: string, description: string, config?: Partial<WorkflowConfig>): Workflow {
    const w: Workflow = {
      workflow_id: `wf_${generateUUID()}`,
      name,
      description,
      steps: [],
      edges: [],
      config: {
        max_concurrent_steps: 1,
        timeout_ms: 300000,
        retry_max: 3,
        rollback_on_failure: false,
        collect_metrics: true,
        ...config,
      },
      status: 'draft',
      version: '0.1.0',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.workflows.set(w.workflow_id, w);
    return w;
  }

  addWorkflowStep(workflowId: string, step: Omit<WorkflowStep, 'step_id'>): WorkflowStep | null {
    const w = this.workflows.get(workflowId);
    if (!w) return null;
    const cap = this.capabilities.get(step.capability_id);
    if (!cap) return null; // Must reference a known capability
    const s: WorkflowStep = { step_id: `step_${generateUUID()}`, ...step };
    w.steps.push(s);
    w.updated_at = new Date().toISOString();
    return s;
  }

  addWorkflowEdge(workflowId: string, fromStep: string, toStep: string, condition?: string): boolean {
    const w = this.workflows.get(workflowId);
    if (!w) return false;
    if (!w.steps.find(s => s.step_id === fromStep) || !w.steps.find(s => s.step_id === toStep)) return false;
    w.edges.push({ from_step: fromStep, to_step: toStep, condition });
    w.updated_at = new Date().toISOString();
    return true;
  }

  validateWorkflow(workflowId: string): { valid: boolean; errors: string[] } {
    const w = this.workflows.get(workflowId);
    if (!w) return { valid: false, errors: ['Workflow not found'] };
    const errors: string[] = [];
    if (w.steps.length === 0) errors.push('Workflow has no steps');
    for (const step of w.steps) {
      const cap = this.capabilities.get(step.capability_id);
      if (!cap) errors.push(`Step ${step.label} references unknown capability ${step.capability_id}`);
    }
    // Check for cycles
    const adj = new Map<string, string[]>();
    for (const edge of w.edges) {
      const arr = adj.get(edge.from_step) ?? [];
      arr.push(edge.to_step);
      adj.set(edge.from_step, arr);
    }
    if (this.hasCycle(adj)) errors.push('Workflow contains a cycle');
    if (errors.length === 0) w.status = 'validated';
    return { valid: errors.length === 0, errors };
  }

  getWorkflowExecutionOrder(workflowId: string): string[] {
    const w = this.workflows.get(workflowId);
    if (!w) return [];
    const inDeg = new Map<string, number>();
    const adj = new Map<string, string[]>();
    for (const s of w.steps) { inDeg.set(s.step_id, 0); adj.set(s.step_id, []); }
    for (const e of w.edges) {
      adj.get(e.from_step)?.push(e.to_step);
      inDeg.set(e.to_step, (inDeg.get(e.to_step) ?? 0) + 1);
    }
    const order: string[] = [];
    const queue: string[] = [];
    for (const [id, deg] of inDeg) if (deg === 0) queue.push(id);
    while (queue.length) {
      const cur = queue.shift()!;
      order.push(cur);
      for (const next of adj.get(cur) ?? []) {
        const nd = (inDeg.get(next) ?? 1) - 1;
        inDeg.set(next, nd);
        if (nd === 0) queue.push(next);
      }
    }
    return order;
  }

  getWorkflow(workflowId: string): Workflow | undefined {
    return this.workflows.get(workflowId);
  }

  getAllWorkflows(): Workflow[] {
    return Array.from(this.workflows.values());
  }

  getCapabilityStats() {
    const byCategory: Record<string, number> = {};
    for (const c of this.capabilities.values()) {
      byCategory[c.category] = (byCategory[c.category] ?? 0) + 1;
    }
    return {
      total_capabilities: this.capabilities.size,
      total_workflows: this.workflows.size,
      by_category: byCategory,
    };
  }

  private hasCycle(adj: Map<string, string[]>): boolean {
    const visited = new Set<string>();
    const recStack = new Set<string>();
    const dfs = (node: string): boolean => {
      visited.add(node);
      recStack.add(node);
      for (const next of adj.get(node) ?? []) {
        if (!visited.has(next)) {
          if (dfs(next)) return true;
        } else if (recStack.has(next)) {
          return true;
        }
      }
      recStack.delete(node);
      return false;
    };
    for (const node of adj.keys()) {
      if (!visited.has(node) && dfs(node)) return true;
    }
    return false;
  }
}
