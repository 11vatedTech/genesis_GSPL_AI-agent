/**
 * GSPL WORKFLOW ENGINE — ENGINEERING WORKFLOW ORCHESTRATION
 * ===========================================================
 * Replaces individual engine execution with formal engineering workflows.
 * Every workflow is a state machine producing GSPL objects at each stage.
 *
 * Workflows are the primary abstraction of the GSPL Agent.
 * They compose existing runtime engines into repeatable cognitive processes.
 */

import { generateUUID } from '@genesis/core-types';

// ═══════════════ WORKFLOW TYPES ═══════════════

export type WorkflowType =
  | 'understand_repository' | 'research_problem' | 'analyze_architecture'
  | 'generate_architecture' | 'create_plan' | 'implement_feature'
  | 'refactor_system' | 'review_code' | 'repair_bugs' | 'generate_tests'
  | 'run_validation' | 'optimize_performance' | 'security_audit'
  | 'generate_docs' | 'self_critique' | 'autonomous_pipeline' | 'custom';

export type WorkflowState =
  | 'pending' | 'preparing' | 'perceiving' | 'understanding'
  | 'researching' | 'reasoning' | 'planning' | 'architecting'
  | 'simulating' | 'implementing' | 'verifying' | 'reflecting'
  | 'learning' | 'awaiting_approval' | 'approved' | 'rejected'
  | 'completed' | 'failed' | 'cancelled' | 'paused';

export type WorkflowPriority = 'low' | 'medium' | 'high' | 'critical';

// ═══════════════ WORKFLOW ARTIFACTS ═══════════════

export interface WorkflowArtifact {
  artifact_id: string;
  stage: WorkflowState;
  type: string;
  content: unknown;
  format: 'json' | 'text' | 'gspl' | 'code' | 'graph';
  created_at: string;
  metadata: Record<string, unknown>;
}

export interface WorkflowDecision {
  decision_id: string;
  stage: WorkflowState;
  question: string;
  answer: string;
  reasoning: string;
  confidence: number;
  alternatives: string[];
  timestamp: string;
}

export interface WorkflowStageResult {
  stage: WorkflowState;
  status: 'success' | 'partial' | 'failed' | 'skipped';
  output?: unknown;
  artifacts: string[];
  decisions: string[];
  errors: string[];
  started_at: string;
  completed_at: string;
  duration_ms: number;
}

export interface WorkflowError {
  error_id: string;
  stage: WorkflowState;
  message: string;
  code: string;
  recoverable: boolean;
  recovery_action?: string;
  timestamp: string;
}

export interface WorkflowInstance {
  workflow_id: string;
  type: WorkflowType;
  state: WorkflowState;
  goal: string;
  context: Record<string, unknown>;
  stages: WorkflowStageResult[];
  artifacts: WorkflowArtifact[];
  decisions: WorkflowDecision[];
  errors: WorkflowError[];
  started_at: string;
  completed_at?: string;
  duration_ms: number;
  retry_count: number;
  max_retries: number;
  priority: WorkflowPriority;
  tags: string[];
  metadata: Record<string, unknown>;
}

export interface WorkflowDefinition {
  type: WorkflowType;
  name: string;
  description: string;
  stages: WorkflowState[];
  transitions: Partial<Record<WorkflowState, WorkflowState[]>>;
  required_capabilities: Partial<Record<WorkflowState, string[]>>;
  model_preferences: Partial<Record<WorkflowState, string>>;
  approval_gates: WorkflowState[];
  max_retries: number;
  timeout_ms: number;
}

// ═══════════════ PREDEFINED WORKFLOWS ═══════════════

export const AUTONOMOUS_ENGINEERING_PIPELINE: WorkflowDefinition = {
  type: 'autonomous_pipeline',
  name: 'Autonomous Engineering Pipeline',
  description: 'Complete autonomous software engineering lifecycle from understanding to learning.',
  stages: [
    'perceiving', 'understanding', 'researching', 'reasoning',
    'planning', 'architecting', 'simulating', 'implementing',
    'verifying', 'reflecting', 'learning',
  ],
  transitions: {
    pending: ['perceiving'], preparing: ['perceiving'],
    perceiving: ['understanding'], understanding: ['researching'],
    researching: ['reasoning'], reasoning: ['planning'],
    planning: ['architecting'], architecting: ['simulating'],
    simulating: ['implementing'], implementing: ['verifying'],
    verifying: ['reflecting', 'implementing'], reflecting: ['learning'],
    learning: ['completed'], failed: ['pending'],
    awaiting_approval: ['approved', 'rejected'],
    approved: ['implementing'], rejected: ['planning'],
    completed: [], cancelled: [], paused: [],
  },
  required_capabilities: {
    perceiving: ['perception', 'repository_analysis'],
    understanding: ['understanding', 'architecture'],
    researching: ['research', 'reasoning'],
    reasoning: ['reasoning', 'architecture'],
    planning: ['planning', 'coding'],
    architecting: ['architecture', 'design'],
    simulating: ['simulation', 'analysis'],
    implementing: ['coding', 'code_generation'],
    verifying: ['verification', 'code_review'],
    reflecting: ['reasoning', 'analysis'],
    learning: ['learning', 'memory'],
  },
  model_preferences: {
    perceiving: 'qwen2.5-coder:14b',
    understanding: 'qwen2.5-coder:14b',
    researching: 'deepseek-r1:7b',
    reasoning: 'deepseek-r1:7b',
    planning: 'qwen2.5-coder:14b',
    architecting: 'qwen2.5-coder:14b',
    simulating: 'deepseek-r1:7b',
    implementing: 'codestral:22b',
    verifying: 'qwen2.5-coder:14b',
    reflecting: 'deepseek-r1:7b',
    learning: 'qwen2.5-coder:7b',
  },
  approval_gates: ['planning', 'architecting'],
  max_retries: 3,
  timeout_ms: 3600000,
};

export const IMPLEMENT_FEATURE_WORKFLOW: WorkflowDefinition = {
  type: 'implement_feature',
  name: 'Implement Feature',
  description: 'Implement a feature from understanding through verification.',
  stages: ['understanding', 'planning', 'implementing', 'verifying', 'reflecting'],
  transitions: {
    pending: ['understanding'], preparing: ['understanding'],
    understanding: ['planning'], planning: ['implementing'],
    implementing: ['verifying'], verifying: ['reflecting', 'implementing'],
    reflecting: ['completed'], failed: ['pending'],
    awaiting_approval: ['approved', 'rejected'],
    approved: ['implementing'], rejected: ['planning'],
    completed: [], cancelled: [], paused: [],
  },
  required_capabilities: {
    understanding: ['understanding', 'coding'],
    planning: ['planning', 'architecture'],
    implementing: ['coding', 'code_generation'],
    verifying: ['verification', 'code_review'],
    reflecting: ['reasoning'],
  },
  model_preferences: {
    understanding: 'qwen2.5-coder:14b',
    planning: 'qwen2.5-coder:14b',
    implementing: 'codestral:22b',
    verifying: 'qwen2.5-coder:14b',
    reflecting: 'deepseek-r1:7b',
  },
  approval_gates: ['planning'],
  max_retries: 2,
  timeout_ms: 1800000,
};

export const REVIEW_CODE_WORKFLOW: WorkflowDefinition = {
  type: 'review_code',
  name: 'Review Code',
  description: 'Comprehensive code review covering architecture, correctness, style, security.',
  stages: ['understanding', 'reasoning', 'reflecting'],
  transitions: {
    pending: ['understanding'], preparing: ['understanding'],
    understanding: ['reasoning'], reasoning: ['reflecting'],
    reflecting: ['completed'], failed: ['pending'],
    awaiting_approval: [], approved: [], rejected: [],
    completed: [], cancelled: [], paused: [],
  },
  required_capabilities: {
    understanding: ['understanding', 'code_review'],
    reasoning: ['reasoning', 'code_review'],
    reflecting: ['reasoning'],
  },
  model_preferences: {
    understanding: 'qwen2.5-coder:14b',
    reasoning: 'deepseek-r1:7b',
    reflecting: 'qwen2.5-coder:14b',
  },
  approval_gates: [],
  max_retries: 1,
  timeout_ms: 600000,
};

const BUILT_IN_WORKFLOWS: Record<string, WorkflowDefinition> = {
  implement_feature: IMPLEMENT_FEATURE_WORKFLOW,
  review_code: REVIEW_CODE_WORKFLOW,
};

// ═══════════════ WORKFLOW ENGINE INTERFACE ═══════════════

export interface IWorkflowEngine {
  readonly engine_name: string;
  registerWorkflow(definition: WorkflowDefinition): void;
  startWorkflow(type: WorkflowType, goal: string, context?: Record<string, unknown>, options?: { priority?: WorkflowPriority; tags?: string[] }): WorkflowInstance;
  advanceWorkflow(workflowId: string, stageOutput?: unknown): WorkflowInstance | null;
  recordArtifact(workflowId: string, stage: WorkflowState, type: string, content: unknown, format?: WorkflowArtifact['format']): WorkflowArtifact | null;
  recordDecision(workflowId: string, stage: WorkflowState, question: string, answer: string, reasoning: string, confidence: number, alternatives?: string[]): WorkflowDecision | null;
  recordError(workflowId: string, stage: WorkflowState, message: string, code?: string, recoverable?: boolean): WorkflowError;
  pauseWorkflow(workflowId: string): boolean;
  resumeWorkflow(workflowId: string): boolean;
  cancelWorkflow(workflowId: string): boolean;
  approveStage(workflowId: string): boolean;
  rejectStage(workflowId: string, reason: string): boolean;
  getWorkflow(workflowId: string): WorkflowInstance | undefined;
  getAllWorkflows(): WorkflowInstance[];
  getDefinition(type: WorkflowType): WorkflowDefinition | undefined;
  getAllDefinitions(): WorkflowDefinition[];
  getStats(): Record<string, unknown>;
  getHistory(): WorkflowInstance[];
}

// ═══════════════ WORKFLOW ENGINE IMPLEMENTATION ═══════════════

export class WorkflowEngine implements IWorkflowEngine {
  readonly engine_name = 'workflowEngine';
  private definitions = new Map<string, WorkflowDefinition>();
  private instances = new Map<string, WorkflowInstance>();
  private history: WorkflowInstance[] = [];

  constructor() {
    for (const [, def] of Object.entries(BUILT_IN_WORKFLOWS)) {
      this.registerWorkflow(def);
    }
    this.registerWorkflow(AUTONOMOUS_ENGINEERING_PIPELINE);
  }

  registerWorkflow(definition: WorkflowDefinition): void {
    this.definitions.set(definition.type, definition);
  }

  startWorkflow(
    type: WorkflowType,
    goal: string,
    context: Record<string, unknown> = {},
    options?: { priority?: WorkflowPriority; tags?: string[] },
  ): WorkflowInstance {
    const definition = this.definitions.get(type);
    if (!definition) throw new Error(`Unknown workflow type: ${type}`);

    const now = new Date().toISOString();
    const instance: WorkflowInstance = {
      workflow_id: `wf_${generateUUID()}`,
      type,
      state: 'pending',
      goal,
      context,
      stages: [],
      artifacts: [],
      decisions: [],
      errors: [],
      started_at: now,
      duration_ms: 0,
      retry_count: 0,
      max_retries: definition.max_retries,
      priority: options?.priority ?? 'medium',
      tags: options?.tags ?? [],
      metadata: { definition: definition.name },
    };

    this.instances.set(instance.workflow_id, instance);
    if (definition.stages[0]) instance.state = 'preparing';
    return instance;
  }

  advanceWorkflow(workflowId: string, stageOutput?: unknown): WorkflowInstance | null {
    const instance = this.instances.get(workflowId);
    if (!instance) return null;

    const definition = this.definitions.get(instance.type);
    if (!definition) return null;

    const now = new Date().toISOString();

    // Record completion of current stage
    if (instance.state !== 'pending' && instance.state !== 'preparing' &&
        instance.state !== 'awaiting_approval' && instance.state !== 'approved' &&
        instance.state !== 'rejected') {
      instance.stages.push({
        stage: instance.state,
        status: stageOutput !== undefined ? 'success' : 'partial',
        output: stageOutput,
        artifacts: instance.artifacts.filter(a => a.stage === instance.state).map(a => a.artifact_id),
        decisions: instance.decisions.filter(d => d.stage === instance.state).map(d => d.decision_id),
        errors: [],
        started_at: instance.started_at,
        completed_at: now,
        duration_ms: Date.now() - new Date(instance.started_at).getTime(),
      });
    }

    // Check approval gate
    if (definition.approval_gates.includes(instance.state)) {
      instance.state = 'awaiting_approval';
      return instance;
    }

    // Check verify→implement loop with retry limit
    if (instance.state === 'verifying' && stageOutput === 'failed') {
      if (instance.retry_count < instance.max_retries) {
        instance.state = 'implementing';
        instance.retry_count++;
        return instance;
      }
      instance.state = 'failed';
      instance.completed_at = now;
      instance.duration_ms = Date.now() - new Date(instance.started_at).getTime();
      this.history.push(instance);
      return instance;
    }

    // Find next stage
    const possibleNext = definition.transitions[instance.state];
    if (!possibleNext || possibleNext.length === 0) {
      instance.state = 'completed';
      instance.completed_at = now;
      instance.duration_ms = Date.now() - new Date(instance.started_at).getTime();
      this.history.push(instance);
      return instance;
    }

    instance.state = possibleNext[0]!;
    return instance;
  }

  recordArtifact(
    workflowId: string,
    stage: WorkflowState,
    type: string,
    content: unknown,
    format: WorkflowArtifact['format'] = 'json',
  ): WorkflowArtifact | null {
    const instance = this.instances.get(workflowId);
    if (!instance) return null;

    const artifact: WorkflowArtifact = {
      artifact_id: `art_${generateUUID()}`,
      stage,
      type,
      content,
      format,
      created_at: new Date().toISOString(),
      metadata: {},
    };
    instance.artifacts.push(artifact);
    return artifact;
  }

  recordDecision(
    workflowId: string,
    stage: WorkflowState,
    question: string,
    answer: string,
    reasoning: string,
    confidence: number,
    alternatives: string[] = [],
  ): WorkflowDecision | null {
    const instance = this.instances.get(workflowId);
    if (!instance) return null;

    const decision: WorkflowDecision = {
      decision_id: `dec_${generateUUID()}`,
      stage,
      question,
      answer,
      reasoning,
      confidence,
      alternatives,
      timestamp: new Date().toISOString(),
    };
    instance.decisions.push(decision);
    return decision;
  }

  recordError(
    workflowId: string,
    stage: WorkflowState,
    message: string,
    code = 'WORKFLOW_ERROR',
    recoverable = true,
  ): WorkflowError {
    const instance = this.instances.get(workflowId);
    const error: WorkflowError = {
      error_id: `err_${generateUUID()}`,
      stage,
      message,
      code,
      recoverable,
      recovery_action: recoverable ? 'Retry stage' : undefined,
      timestamp: new Date().toISOString(),
    };
    if (instance) {
      instance.errors.push(error);
      if (!recoverable) {
        instance.state = 'failed';
        instance.completed_at = new Date().toISOString();
        instance.duration_ms = Date.now() - new Date(instance.started_at).getTime();
      }
    }
    return error;
  }

  pauseWorkflow(workflowId: string): boolean {
    const instance = this.instances.get(workflowId);
    if (!instance) return false;
    if (instance.state === 'completed' || instance.state === 'failed' || instance.state === 'cancelled') return false;

    // Preserve the current stage so we can resume it
    instance.metadata['paused_at_stage'] = instance.state;
    instance.state = 'paused';
    return true;
  }

  resumeWorkflow(workflowId: string): boolean {
    const instance = this.instances.get(workflowId);
    if (!instance || instance.state !== 'paused') return false;

    // Resume from the stage that was in progress when paused
    const pausedStage = instance.metadata['paused_at_stage'] as WorkflowState | undefined;
    if (pausedStage && pausedStage !== 'paused' && pausedStage !== 'completed') {
      instance.state = pausedStage;
    } else {
      // Fallback: resume from last completed stage
      const lastCompleted = instance.stages[instance.stages.length - 1];
      if (lastCompleted) {
        const definition = this.definitions.get(instance.type);
        const next = definition?.transitions[lastCompleted.stage];
        instance.state = next?.[0] ?? 'completed';
      } else {
        instance.state = 'preparing';
      }
    }
    delete instance.metadata['paused_at_stage'];
    return true;
  }

  cancelWorkflow(workflowId: string): boolean {
    const instance = this.instances.get(workflowId);
    if (!instance) return false;
    instance.state = 'cancelled';
    instance.completed_at = new Date().toISOString();
    instance.duration_ms = Date.now() - new Date(instance.started_at).getTime();
    return true;
  }

  approveStage(workflowId: string): boolean {
    const instance = this.instances.get(workflowId);
    if (!instance || instance.state !== 'awaiting_approval') return false;
    instance.state = 'approved';
    return true;
  }

  rejectStage(workflowId: string, reason: string): boolean {
    const instance = this.instances.get(workflowId);
    if (!instance || instance.state !== 'awaiting_approval') return false;
    instance.state = 'rejected';
    instance.errors.push({
      error_id: `err_${generateUUID()}`,
      stage: 'awaiting_approval',
      message: `Rejected: ${reason}`,
      code: 'APPROVAL_REJECTED',
      recoverable: true,
      recovery_action: 'Revise and resubmit',
      timestamp: new Date().toISOString(),
    });
    return true;
  }

  getWorkflow(workflowId: string): WorkflowInstance | undefined {
    return this.instances.get(workflowId);
  }

  getAllWorkflows(): WorkflowInstance[] {
    return Array.from(this.instances.values());
  }

  getDefinition(type: WorkflowType): WorkflowDefinition | undefined {
    return this.definitions.get(type);
  }

  getAllDefinitions(): WorkflowDefinition[] {
    return Array.from(this.definitions.values());
  }

  getHistory(): WorkflowInstance[] {
    return [...this.history];
  }

  getStats(): Record<string, unknown> {
    const byState: Record<string, number> = {};
    const byType: Record<string, number> = {};
    for (const wf of this.instances.values()) {
      byState[wf.state] = (byState[wf.state] ?? 0) + 1;
      byType[wf.type] = (byType[wf.type] ?? 0) + 1;
    }
    return {
      total_workflows: this.instances.size,
      total_completed: this.history.length,
      definitions: this.definitions.size,
      by_state: byState,
      by_type: byType,
    };
  }
}

// ═══════════════ 11VATEDTECH WORKFLOWS (PHASE 11) ═══════════════

export const ECOSYSTEM_UNDERSTAND_WORKFLOW: WorkflowDefinition = {
  type: 'custom',
  name: '11vatedTech Ecosystem Understanding',
  description: 'Deep understanding of the GSPL/Paradigm/GOE/Genesis/Seed Programming ecosystem.',
  stages: ['perceiving', 'understanding', 'researching', 'reasoning', 'reflecting', 'learning'],
  transitions: {
    pending: ['perceiving'], preparing: ['perceiving'],
    perceiving: ['understanding'], understanding: ['researching'],
    researching: ['reasoning'], reasoning: ['reflecting'],
    reflecting: ['learning'], learning: ['completed'],
    failed: ['pending'], awaiting_approval: ['approved', 'rejected'],
    approved: [], rejected: [], completed: [], cancelled: [], paused: [],
  },
  required_capabilities: {
    perceiving: ['perception', 'repository_analysis'],
    understanding: ['understanding', 'architecture'],
    researching: ['research', 'reasoning'],
    reasoning: ['reasoning', 'architecture'],
    reflecting: ['reasoning'],
    learning: ['learning', 'memory'],
  },
  model_preferences: {
    perceiving: 'qwen2.5-coder:14b',
    understanding: 'qwen2.5-coder:14b',
    researching: 'deepseek-r1:7b',
    reasoning: 'deepseek-r1:7b',
    reflecting: 'qwen2.5-coder:14b',
    learning: 'qwen2.5-coder:7b',
  },
  approval_gates: [],
  max_retries: 2,
  timeout_ms: 1800000,
};

export const CROSS_PROJECT_KNOWLEDGE_WORKFLOW: WorkflowDefinition = {
  type: 'custom',
  name: 'Cross-Project Knowledge Synthesis',
  description: 'Synthesize knowledge across all 11vatedTech repositories into a unified engineering graph.',
  stages: ['perceiving', 'understanding', 'reasoning', 'learning'],
  transitions: {
    pending: ['perceiving'], preparing: ['perceiving'],
    perceiving: ['understanding'], understanding: ['reasoning'],
    reasoning: ['learning'], learning: ['completed'],
    failed: ['pending'], awaiting_approval: ['approved', 'rejected'],
    approved: [], rejected: [], completed: [], cancelled: [], paused: [],
  },
  required_capabilities: {
    perceiving: ['perception', 'repository_analysis'],
    understanding: ['understanding', 'architecture'],
    reasoning: ['reasoning', 'analysis'],
    learning: ['learning', 'memory'],
  },
  model_preferences: {
    perceiving: 'qwen2.5-coder:14b',
    understanding: 'qwen2.5-coder:14b',
    reasoning: 'deepseek-r1:7b',
    learning: 'qwen2.5-coder:7b',
  },
  approval_gates: [],
  max_retries: 2,
  timeout_ms: 3600000,
};

// Auto-register 11vatedTech workflows
(() => {})(); // Prevent top-level side effects — workflows registered explicitly
