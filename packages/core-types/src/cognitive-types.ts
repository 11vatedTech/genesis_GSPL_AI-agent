/**
 * GSPL COGNITIVE RUNTIME TYPES
 * =============================
 * The Cognitive Runtime is the heart of the platform — a 15-layer architecture
 * that implements the full cognitive loop from perception to optimization.
 * This is NOT an LLM wrapper. It is an Engineering Cognition Runtime.
 */

export const COGNITIVE_LAYERS = [
  'identity',         // Layer 0
  'perception',       // Layer 1
  'understanding',    // Layer 2
  'knowledge',        // Layer 3
  'goal_recognition', // Layer 4
  'constraint',       // Layer 5
  'planning',         // Layer 6
  'simulation',       // Layer 7
  'architecture',     // Layer 8
  'implementation',   // Layer 9
  'execution',        // Layer 10
  'validation',       // Layer 11
  'reflection',       // Layer 12
  'learning',         // Layer 13
  'optimization',     // Layer 14
] as const;

export type CognitiveLayer = typeof COGNITIVE_LAYERS[number];

export const COGNITIVE_LAYER_INDEX: Record<CognitiveLayer, number> = {
  identity: 0, perception: 1, understanding: 2, knowledge: 3,
  goal_recognition: 4, constraint: 5, planning: 6, simulation: 7,
  architecture: 8, implementation: 9, execution: 10, validation: 11,
  reflection: 12, learning: 13, optimization: 14,
};

export interface CognitiveState {
  session_id: string;
  current_layer: CognitiveLayer;
  layer_index: number;
  loop_iteration: number;
  started_at: string;
  last_transition_at: string;
  layer_states: Record<string, {
    status: 'idle' | 'active' | 'completed' | 'failed';
    started_at?: string;
    completed_at?: string;
    output_objects: string[];
    error?: string;
  }>;
  context_stack: string[]; // IDs of context objects
  goal_stack: string[];    // IDs of goal objects
  metrics: {
    total_loops: number;
    avg_loop_time_ms: number;
    successful_loops: number;
    failed_loops: number;
  };
}

export interface CognitiveLoopResult {
  loop_id: string;
  iteration: number;
  completed_layers: CognitiveLayer[];
  output_objects: string[];
  decisions_made: string[];
  knowledge_updated: boolean;
  world_model_changed: boolean;
  duration_ms: number;
  errors: string[];
  warnings: string[];
}

export interface PerceptionResult {
  observations: Array<{
    source: string;
    type: string;
    raw_data: unknown;
    normalized_data: Record<string, unknown>;
    confidence: number;
  }>;
  total_observed: number;
  new_observations: number;
}

export interface UnderstandingResult {
  intents: Array<{
    intent_type: string;
    confidence: number;
    evidence: string[];
  }>;
  entities: Array<{
    entity_type: string;
    name: string;
    properties: Record<string, unknown>;
  }>;
  relationships: Array<{
    source: string;
    target: string;
    relationship_type: string;
  }>;
  context_summary: string;
  open_questions: string[];
}

export interface PlanningResult {
  plan_id: string;
  goal: string;
  tasks: Array<{
    task_id: string;
    description: string;
    dependencies: string[];
    estimated_complexity: 'trivial' | 'low' | 'medium' | 'high' | 'extreme';
    estimated_effort_minutes: number;
    success_criteria: string[];
    validation_strategy: string;
  }>;
  milestones: Array<{
    milestone_id: string;
    description: string;
    tasks: string[];
    deadline?: string;
  }>;
  risks: Array<{
    risk_id: string;
    description: string;
    probability: number;
    impact: 'low' | 'medium' | 'high' | 'critical';
    mitigation: string;
  }>;
  total_estimated_effort_minutes: number;
}

export interface ExecutionResult {
  execution_id: string;
  status: 'success' | 'partial' | 'failed';
  tasks_completed: number;
  tasks_failed: number;
  outputs: string[];
  artifacts: Array<{
    type: string;
    path: string;
    description: string;
  }>;
  duration_ms: number;
  model_calls: number;
  tool_calls: number;
}

export interface ReflectionResult {
  reflection_id: string;
  what_succeeded: string[];
  what_failed: string[];
  why_failed: string[];
  wrong_assumptions: string[];
  architecture_improvements: string[];
  complexity_reductions: string[];
  performance_improvements: string[];
  knowledge_gained: string[];
  lessons_learned: string[];
  next_actions: string[];
}

export function createCognitiveState(sessionId: string): CognitiveState {
  const now = new Date().toISOString();
  const layerStates: CognitiveState['layer_states'] = {};
  for (const layer of COGNITIVE_LAYERS) {
    layerStates[layer] = { status: 'idle', output_objects: [] };
  }
  return {
    session_id: sessionId,
    current_layer: 'identity',
    layer_index: 0,
    loop_iteration: 0,
    started_at: now,
    last_transition_at: now,
    layer_states: layerStates,
    context_stack: [],
    goal_stack: [],
    metrics: { total_loops: 0, avg_loop_time_ms: 0, successful_loops: 0, failed_loops: 0 },
  };
}
