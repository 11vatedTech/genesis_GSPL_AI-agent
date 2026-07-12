/**
 * GSPL RUNTIME TYPES
 * ===================
 * The GSPL Runtime is not a script executor. It is a cognitive operating system.
 * Its core responsibility is knowledge execution — structured engineering cognition.
 */

import type { GSPLObject, GSPLObjectId } from './gspl-object.js';
import type { CognitiveLayer } from './cognitive-types.js';

export interface GSPLRuntimeState {
  runtime_id: string;
  version: string;
  started_at: string;
  world_model_id: GSPLObjectId;
  active_layer: CognitiveLayer;
  is_running: boolean;
  capabilities: string[];
  installed_plugins: string[];
  active_models: string[];
  session_count: number;
  total_executions: number;
  total_planning_cycles: number;
  total_reflections: number;
  error_count: number;
}

export interface KnowledgeExecution {
  execution_id: string;
  knowledge_object_id: GSPLObjectId;
  operation: 'validate' | 'apply' | 'simulate' | 'query' | 'evolve';
  input: unknown;
  output?: unknown;
  status: 'pending' | 'running' | 'completed' | 'failed';
  duration_ms?: number;
  error?: string;
  evidence: string[];
}

export interface CapabilityRoute {
  route_id: string;
  capability: string;
  provider: 'local' | 'model' | 'plugin' | 'tool';
  provider_id: string;
  cost_estimate?: number;
  latency_estimate_ms?: number;
  quality_estimate?: number;
  constraints: string[];
}

export interface ModelRoute {
  route_id: string;
  model_id: string;
  model_provider: string;
  capabilities: string[];
  context_window: number;
  cost_per_token?: number;
  latency_ms?: number;
  local_only: boolean;
  requires_auth: boolean;
  fallback_models: string[];
}

export interface ExecutionContext {
  context_id: string;
  session_id: string;
  goal: string;
  world_model_snapshot: GSPLObjectId;
  active_objects: GSPLObjectId[];
  constraints: Array<{
    type: string;
    expression: string;
    severity: 'error' | 'warning' | 'info';
  }>;
  available_capabilities: string[];
  active_model_route?: ModelRoute;
  stack: Array<{
    layer: CognitiveLayer;
    started_at: string;
    object_id?: GSPLObjectId;
  }>;
  created_at: string;
}

export interface ExecutionOutput {
  output_id: string;
  execution_id: string;
  type: 'gsp_object' | 'artifact' | 'knowledge' | 'decision' | 'plan';
  object?: GSPLObject;
  artifacts: Array<{
    type: string;
    path: string;
    content?: string;
  }>;
  decisions: Array<{
    decision: string;
    rationale: string;
    alternatives: string[];
  }>;
  knowledge_updates: string[];
  reflections: string[];
  next_steps: string[];
}

export function createRuntimeState(id: string, worldModelId: GSPLObjectId): GSPLRuntimeState {
  return {
    runtime_id: id,
    version: '0.1.0',
    started_at: new Date().toISOString(),
    world_model_id: worldModelId,
    active_layer: 'identity',
    is_running: false,
    capabilities: ['observe', 'understand', 'plan', 'execute', 'reflect', 'learn'],
    installed_plugins: [],
    active_models: [],
    session_count: 0,
    total_executions: 0,
    total_planning_cycles: 0,
    total_reflections: 0,
    error_count: 0,
  };
}
