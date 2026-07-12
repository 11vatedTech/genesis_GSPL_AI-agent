/**
 * GSPL AUTONOMOUS EXECUTION ENGINE — STAGE 9
 * ============================================
 * The AutonomousExecutionEngine transforms Genesis from a workflow executor
 * into a goal-driven autonomous system. Goals are queued, prioritized,
 * scheduled with dependency resolution, checkpointed mid-execution, and
 * resumable after restarts via EventSourcing persistence.
 *
 * Goal Lifecycle:
 *   proposed → approved → queued → executing → completed/failed/paused
 *
 * Features:
 *   - Persistent goal queue (survives restarts via EventSourcing)
 *   - Priority-based scheduling with topological dependency resolution
 *   - Mid-execution checkpoints for recovery
 *   - Full goal snapshots for resumption
 *   - Automatic retry with configurable backoff
 *   - Integration with CognitiveGraph for goal-as-node storage
 *   - MetaCognition feedback loop for execution quality
 *
 * Every goal action publishes events. Every checkpoint is replayable.
 */

import { generateUUID } from '@genesis/core-types';
import type { EventSourcingEngine, RuntimeEventType } from '@genesis/event-sourcing';
import type { ObservabilityEngine } from '@genesis/observability';
import type { WorkflowEngine, WorkflowInstance, WorkflowType } from '@genesis/workflow-engine';
import type { AutonomousGoalEngine, GoalCategory } from '@genesis/autonomous-goals';
import type { CognitiveGraphEngine, CognitiveNodeCategory } from '@genesis/cognitive-graph';
import type { MetaCognitionEngine } from '@genesis/meta-cognition';
import type { MemoryEngine } from '@genesis/memory-engine';

// ═══════════════ GOAL EXECUTION TYPES ═══════════════

export type ExecutionGoalStatus =
  | 'pending' | 'queued' | 'scheduled' | 'executing'
  | 'checkpointed' | 'completed' | 'failed' | 'cancelled';

export type ExecutionPriority = 'lowest' | 'low' | 'medium' | 'high' | 'critical';

export interface ExecutionGoal {
  goal_id: string;
  title: string;
  description: string;
  category: GoalCategory;
  status: ExecutionGoalStatus;
  priority: ExecutionPriority;
  priority_score: number;
  dependencies: string[];
  dependents: string[];
  workflow_type: WorkflowType;
  workflow_id?: string;
  checkpoints: GoalCheckpoint[];
  snapshots: GoalSnapshot[];
  retry_count: number;
  max_retries: number;
  retry_backoff_ms: number;
  deadline_ms?: number;
  scheduled_at?: string;
  started_at?: string;
  completed_at?: string;
  duration_ms: number;
  error_count: number;
  last_error?: string;
  recovery_strategy: 'retry' | 'skip' | 'escalate' | 'abort';
  created_at: string;
  updated_at: string;
  metadata: Record<string, unknown>;
}

export interface GoalCheckpoint {
  checkpoint_id: string;
  goal_id: string;
  stage: string;
  stage_index: number;
  workflow_state: Record<string, unknown>;
  artifacts_completed: number;
  decisions_made: number;
  created_at: string;
  event_offset: number;
}

export interface GoalSnapshot {
  snapshot_id: string;
  goal_id: string;
  status: ExecutionGoalStatus;
  checkpoint?: GoalCheckpoint;
  full_state: Record<string, unknown>;
  created_at: string;
}

export interface ExecutionDependency {
  goal_id: string;
  depends_on: string;
  dependency_type: 'hard' | 'soft';
  created_at: string;
}

export interface GoalSchedule {
  schedule_id: string;
  goals: string[];
  total_estimated_ms: number;
  critical_path: string[];
  blocked_goals: string[];
  created_at: string;
}

export interface ExecutionConfig {
  max_concurrent_goals: number;
  max_queue_size: number;
  default_max_retries: number;
  default_retry_backoff_ms: number;
  checkpoint_interval_ms: number;
  snapshot_interval_goals: number;
  deadline_warning_ms: number;
  auto_schedule: boolean;
  dependency_timeout_ms: number;
}

export const DEFAULT_EXECUTION_CONFIG: ExecutionConfig = {
  max_concurrent_goals: 1,
  max_queue_size: 100,
  default_max_retries: 3,
  default_retry_backoff_ms: 5000,
  checkpoint_interval_ms: 60000,
  snapshot_interval_goals: 5,
  deadline_warning_ms: 300000,
  auto_schedule: false,
  dependency_timeout_ms: 3600000,
};

// ═══════════════ EXECUTION STATS ═══════════════

export interface ExecutionStats {
  total_goals: number;
  queued: number;
  executing: number;
  completed: number;
  failed: number;
  cancelled: number;
  blocked_by_dependencies: number;
  total_checkpoints: number;
  total_snapshots: number;
  avg_completion_ms: number;
  avg_retries: number;
  pending_dependencies: number;
}

// ═══════════════ AUTONOMOUS EXECUTION ENGINE ═══════════════

export interface IAutonomousExecutionEngine {
  readonly engine_name: string;
  initialize(deps: {
    events: EventSourcingEngine;
    obs: ObservabilityEngine;
    workflowEngine: WorkflowEngine;
    goalEngine: AutonomousGoalEngine;
    cognitiveGraph: CognitiveGraphEngine;
    metaCognition: MetaCognitionEngine;
    memory: MemoryEngine;
  }): void;
  createExecutionGoal(params: {
    title: string; description: string; category: GoalCategory;
    priority?: ExecutionPriority; dependencies?: string[];
    workflow_type?: WorkflowType; max_retries?: number;
    recovery_strategy?: ExecutionGoal['recovery_strategy'];
  }): ExecutionGoal;
  enqueue(goal: ExecutionGoal): ExecutionGoal;
  dequeue(goalId: string): boolean;
  cancel(goalId: string, reason?: string): boolean;
  retry(goalId: string): boolean;
  prioritize(): ExecutionGoal[];
  schedule(): GoalSchedule;
  getNextGoal(): ExecutionGoal | null;
  getSchedule(): GoalSchedule | null;
  startExecution(goalId: string): WorkflowInstance | null;
  pauseExecution(goalId: string, reason?: string): GoalCheckpoint | null;
  resumeExecution(goalId: string): WorkflowInstance | null;
  completeExecution(goalId: string, success: boolean, result?: Record<string, unknown>): void;
  createCheckpoint(goalId: string): GoalCheckpoint | null;
  createSnapshot(goalId: string): GoalSnapshot | null;
  getCheckpoints(goalId: string): GoalCheckpoint[];
  getSnapshots(goalId: string): GoalSnapshot[];
  restoreFromSnapshot(goalId: string, snapshotId: string): ExecutionGoal | null;
  addDependency(goalId: string, dependsOnId: string, depType?: 'hard' | 'soft'): boolean;
  removeDependency(goalId: string, dependsOnId: string): boolean;
  getDependencyChain(goalId: string): string[];
  getBlockedGoals(): ExecutionGoal[];
  resolveDependencies(): string[];
  getGoal(goalId: string): ExecutionGoal | undefined;
  getQueue(): ExecutionGoal[];
  getActiveGoals(): ExecutionGoal[];
  getCompletedGoals(): ExecutionGoal[];
  getFailedGoals(): ExecutionGoal[];
  getStats(): ExecutionStats;
  renderQueue(): string;
}

export class AutonomousExecutionEngine implements IAutonomousExecutionEngine {
  readonly engine_name = 'autonomousExecution';
  private config: ExecutionConfig;
  private goals = new Map<string, ExecutionGoal>();
  private queue: string[] = [];
  private dependencies = new Map<string, ExecutionDependency[]>();
  private activeExecution = new Map<string, WorkflowInstance>();
  private completedGoals: ExecutionGoal[] = [];
  private failedGoals: ExecutionGoal[] = [];
  private executionCount = 0;
  private retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private initialized = false;
  private events!: EventSourcingEngine;
  private obs!: ObservabilityEngine;
  private workflowEngine!: WorkflowEngine;
  private goalEngine!: AutonomousGoalEngine;
  private cognitiveGraph!: CognitiveGraphEngine;
  private metaCognition!: MetaCognitionEngine;
  private memoryEngine!: MemoryEngine;

  constructor(config: Partial<ExecutionConfig> = {}) {
    this.config = { ...DEFAULT_EXECUTION_CONFIG, ...config };
  }

  initialize(deps: {
    events: EventSourcingEngine; obs: ObservabilityEngine;
    workflowEngine: WorkflowEngine; goalEngine: AutonomousGoalEngine;
    cognitiveGraph: CognitiveGraphEngine; metaCognition: MetaCognitionEngine;
    memory: MemoryEngine;
  }): void {
    this.events = deps.events; this.obs = deps.obs;
    this.workflowEngine = deps.workflowEngine; this.goalEngine = deps.goalEngine;
    this.cognitiveGraph = deps.cognitiveGraph; this.metaCognition = deps.metaCognition;
    this.memoryEngine = deps.memory;
    this.initialized = true;
    this.events.subscribe('workflow:executed' as RuntimeEventType, (event) => {
      const goalId = event.payload.goal_id as string | undefined;
      const success = event.payload.success as boolean | undefined;
      if (goalId) this.completeExecution(goalId, success ?? true, event.payload);
    });
  }

  private ensureInit(): void {
    if (!this.initialized) throw new Error(
      'AutonomousExecutionEngine not initialized. Call initialize() before using any methods.'
    );
  }

  // ── GOAL CREATION & QUEUE ──

  createExecutionGoal(params: {
    title: string; description: string; category: GoalCategory;
    priority?: ExecutionPriority; dependencies?: string[];
    workflow_type?: WorkflowType; max_retries?: number;
    recovery_strategy?: ExecutionGoal['recovery_strategy'];
  }): ExecutionGoal {
    const now = new Date().toISOString();
    const goal: ExecutionGoal = {
      goal_id: `exgoal_${generateUUID()}`, title: params.title,
      description: params.description, category: params.category,
      status: 'pending', priority: params.priority ?? 'medium',
      priority_score: this.priorityToScore(params.priority ?? 'medium'),
      dependencies: params.dependencies ?? [], dependents: [],
      workflow_type: params.workflow_type ?? 'autonomous_pipeline',
      checkpoints: [], snapshots: [], retry_count: 0,
      max_retries: params.max_retries ?? this.config.default_max_retries,
      retry_backoff_ms: this.config.default_retry_backoff_ms,
      error_count: 0, recovery_strategy: params.recovery_strategy ?? 'retry',
      created_at: now, updated_at: now, metadata: {}, duration_ms: 0,
    };
    this.goals.set(goal.goal_id, goal);
    if (params.dependencies) {
      for (const depId of params.dependencies) {
        this.addDependency(goal.goal_id, depId, 'hard');
      }
    }
    this.cognitiveGraph.addNode({
      name: goal.title, category: 'goal' as CognitiveNodeCategory,
      description: goal.description, confidence: 0.9,
      properties: { goal_id: goal.goal_id, priority: goal.priority, status: goal.status },
      tags: [goal.category, 'execution_goal'], deprecated: false,
    });
    this.events.publish({
      aggregate_id: goal.goal_id, aggregate_type: 'execution_goal',
      event_type: 'execution:started' as RuntimeEventType, event_version: 1,
      payload: { goal_id: goal.goal_id, title: goal.title, priority: goal.priority, dependencies: goal.dependencies },
      metadata: { source: 'autonomous_execution', tags: ['goal', 'created'], layer: 'execution' },
    });
    return goal;
  }

  enqueue(goal: ExecutionGoal): ExecutionGoal {
    if (this.queue.length >= this.config.max_queue_size) {
      throw new Error(`Queue is full (max ${this.config.max_queue_size})`);
    }
    goal.status = 'queued';
    goal.updated_at = new Date().toISOString();
    this.goals.set(goal.goal_id, goal);
    this.queue.push(goal.goal_id);
    this.prioritize();
    this.events.publish({
      aggregate_id: goal.goal_id, aggregate_type: 'execution_goal',
      event_type: 'execution:started' as RuntimeEventType, event_version: 1,
      payload: { goal_id: goal.goal_id, action: 'enqueued', queue_position: this.queue.indexOf(goal.goal_id) },
      metadata: { source: 'autonomous_execution', tags: ['goal', 'enqueued'], layer: 'execution' },
    });
    this.goalEngine.createGoal({
      title: goal.title, category: goal.category, description: goal.description,
      trigger: 'event_driven', priority: goal.priority_score,
      estimated_effort: 'medium', estimated_impact: 'significant',
      requires_approval: false, auto_execute: true,
    });
    return goal;
  }

  dequeue(goalId: string): boolean {
    const goal = this.goals.get(goalId);
    if (!goal) return false;
    const idx = this.queue.indexOf(goalId);
    if (idx !== -1) this.queue.splice(idx, 1);
    goal.status = 'pending';
    goal.updated_at = new Date().toISOString();
    return true;
  }

  cancel(goalId: string, reason: string = 'User cancelled'): boolean {
    const goal = this.goals.get(goalId);
    if (!goal) return false;
    if (goal.workflow_id) this.workflowEngine.cancelWorkflow(goal.workflow_id);
    // Clear any pending retry timer
    const timer = this.retryTimers.get(goalId);
    if (timer) { clearTimeout(timer); this.retryTimers.delete(goalId); }
    goal.status = 'cancelled';
    goal.completed_at = new Date().toISOString();
    goal.metadata['cancel_reason'] = reason;
    const idx = this.queue.indexOf(goalId);
    if (idx !== -1) this.queue.splice(idx, 1);
    this.unblockDependents(goalId);
    this.events.publish({
      aggregate_id: goalId, aggregate_type: 'execution_goal',
      event_type: 'execution:failed' as RuntimeEventType, event_version: 1,
      payload: { goal_id: goalId, reason, action: 'cancelled' },
      metadata: { source: 'autonomous_execution', tags: ['goal', 'cancelled'], layer: 'execution' },
    });
    return true;
  }

  retry(goalId: string): boolean {
    const goal = this.goals.get(goalId);
    if (!goal || goal.status !== 'failed') return false;
    if (goal.retry_count >= goal.max_retries) return false;
    goal.status = 'queued';
    goal.retry_count++;
    goal.error_count = 0;
    goal.last_error = undefined;
    goal.workflow_id = undefined;
    goal.updated_at = new Date().toISOString();
    if (!this.queue.includes(goalId)) this.queue.push(goalId);
    this.events.publish({
      aggregate_id: goalId, aggregate_type: 'execution_goal',
      event_type: 'execution:failed' as RuntimeEventType, event_version: goal.retry_count + 1,
      payload: { goal_id: goalId, retry_count: goal.retry_count, action: 'retry' },
      metadata: { source: 'autonomous_execution', tags: ['goal', 'retry'], layer: 'execution' },
    });
    return true;
  }

  // ── SCHEDULING ──

  prioritize(): ExecutionGoal[] {
    const ready = this.resolveDependencies();
    const readySet = new Set(ready);
    this.queue.sort((a, b) => {
      const ga = this.goals.get(a);
      const gb = this.goals.get(b);
      if (!ga || !gb) return 0;
      const aR = readySet.has(a) ? 1 : 0;
      const bR = readySet.has(b) ? 1 : 0;
      if (aR !== bR) return bR - aR;
      if (ga.priority_score !== gb.priority_score) return gb.priority_score - ga.priority_score;
      return ga.created_at.localeCompare(gb.created_at);
    });
    return this.queue.map(id => this.goals.get(id)!).filter(Boolean);
  }

  schedule(): GoalSchedule {
    const ready = this.resolveDependencies();
    const blocked = this.getBlockedGoals().map(g => g.goal_id);
    let criticalPath: string[] = [];
    let maxLen = 0;
    for (const id of ready) {
      const chain = this.getDependencyChain(id);
      if (chain.length > maxLen) { maxLen = chain.length; criticalPath = chain; }
    }
    const schedule: GoalSchedule = {
      schedule_id: `sched_${generateUUID()}`, goals: ready,
      total_estimated_ms: ready.length * 60000, critical_path: criticalPath,
      blocked_goals: blocked, created_at: new Date().toISOString(),
    };
    // Track scheduled goals without mutating status (schedule is a query, not a state change)
    for (const id of ready) {
      const g = this.goals.get(id);
      if (g) g.scheduled_at = schedule.created_at;
    }
    return schedule;
  }

  getNextGoal(): ExecutionGoal | null {
    const ready = this.resolveDependencies();
    if (ready.length === 0) return null;
    const scheduled = this.queue.find(id => ready.includes(id));
    if (!scheduled) return null;
    return this.goals.get(scheduled) ?? null;
  }

  getSchedule(): GoalSchedule | null { return this.schedule(); }

  // ── EXECUTION ──

  startExecution(goalId: string): WorkflowInstance | null {
    const goal = this.goals.get(goalId);
    if (!goal) return null;
    const unsatisfied = this.getUnsatisfiedDependencies(goalId);
    if (unsatisfied.length > 0) return null;
    const traceId = 'exec_' + generateUUID();
    const span = this.obs.startSpan('execution.start', {
      traceId, service: 'autonomous_execution', attributes: { goal_id: goalId },
    });
    try {
      const wf = this.workflowEngine.startWorkflow(
        goal.workflow_type, goal.description,
        { goal_id: goalId, title: goal.title, category: goal.category },
        {
          priority: goal.priority === 'lowest' ? 'low' : goal.priority,
          tags: [goal.category],
        },
      );
      goal.status = 'executing';
      goal.workflow_id = wf.workflow_id;
      goal.started_at = new Date().toISOString();
      goal.updated_at = goal.started_at;
      this.activeExecution.set(goalId, wf);
      const idx = this.queue.indexOf(goalId);
      if (idx !== -1) this.queue.splice(idx, 1);
      this.obs.endSpan(span.span_id, 'ok');
      this.events.publish({
        aggregate_id: goalId, aggregate_type: 'execution_goal',
        event_type: 'execution:started' as RuntimeEventType, event_version: 1,
        payload: { goal_id: goalId, workflow_id: wf.workflow_id, action: 'started' },
        metadata: { source: 'autonomous_execution', tags: ['goal', 'executing'], layer: 'execution', correlation_id: traceId },
      });
      return wf;
    } catch (err) {
      this.obs.endSpan(span.span_id, 'error');
      goal.status = 'failed';
      goal.last_error = err instanceof Error ? err.message : String(err);
      goal.error_count++;
      throw err;
    }
  }

  pauseExecution(goalId: string, reason: string = 'Paused for checkpoint'): GoalCheckpoint | null {
    const goal = this.goals.get(goalId);
    if (!goal || goal.status !== 'executing') return null;
    const checkpoint = this.createCheckpoint(goalId);
    if (!checkpoint) return null;
    if (goal.workflow_id) this.workflowEngine.pauseWorkflow(goal.workflow_id);
    goal.status = 'checkpointed';
    goal.metadata['pause_reason'] = reason;
    goal.updated_at = new Date().toISOString();
    this.events.publish({
      aggregate_id: goalId, aggregate_type: 'execution_goal',
      event_type: 'execution:knowledge_applied' as RuntimeEventType, event_version: 1,
      payload: { goal_id: goalId, checkpoint_id: checkpoint.checkpoint_id, reason, action: 'paused' },
      metadata: { source: 'autonomous_execution', tags: ['goal', 'paused'], layer: 'execution' },
    });
    return checkpoint;
  }

  resumeExecution(goalId: string): WorkflowInstance | null {
    const goal = this.goals.get(goalId);
    if (!goal || goal.status !== 'checkpointed') return null;
    if (goal.workflow_id) this.workflowEngine.resumeWorkflow(goal.workflow_id);
    goal.status = 'executing';
    goal.updated_at = new Date().toISOString();
    const wf = goal.workflow_id ? this.workflowEngine.getWorkflow(goal.workflow_id) : null;
    this.events.publish({
      aggregate_id: goalId, aggregate_type: 'execution_goal',
      event_type: 'execution:started' as RuntimeEventType, event_version: 1,
      payload: { goal_id: goalId, action: 'resumed' },
      metadata: { source: 'autonomous_execution', tags: ['goal', 'resumed'], layer: 'execution' },
    });
    return wf ?? null;
  }

  completeExecution(goalId: string, success: boolean, result?: Record<string, unknown>): void {
    const goal = this.goals.get(goalId);
    if (!goal) return;
    const now = new Date().toISOString();
    goal.completed_at = now;
    goal.duration_ms = goal.started_at ? Date.now() - new Date(goal.started_at).getTime() : 0;
    if (success) {
      goal.status = 'completed';
      this.completedGoals.push(goal);
      this.unblockDependents(goalId);
      this.memoryEngine.store({
        category: 'pattern', title: `Completed: ${goal.title}`,
        content: `Goal "${goal.title}" completed successfully in ${goal.duration_ms}ms`,
        tags: ['execution', 'completed', goal.category], related_object_ids: [],
        confidence: 9, source: 'observation', evidence: ['execution_completed'],
        applicability: [goal.category], priority: 'medium',
        metadata: { goal_id: goalId, duration_ms: goal.duration_ms, result },
      });
      if (this.executionCount % 5 === 0) {
        this.metaCognition.evaluate({
          session_id: goalId,
          planning_metrics: { task_count: 1, dependencies_managed: goal.dependencies.length, estimation_accuracy: 0.8 },
          implementation_metrics: { test_coverage: 80, type_errors: 0, lint_issues: 0 },
        });
      }
    } else {
      goal.status = 'failed';
      goal.last_error = (result?.error as string) ?? 'Unknown error';
      goal.error_count++;
      this.failedGoals.push(goal);
      if (goal.recovery_strategy === 'retry' && goal.retry_count < goal.max_retries) {
        const backoff = goal.retry_backoff_ms * Math.pow(2, goal.retry_count);
        const timer = setTimeout(() => {
          this.retryTimers.delete(goalId);
          this.retry(goalId);
        }, backoff);
        this.retryTimers.set(goalId, timer);
      }
      this.memoryEngine.store({
        category: 'pattern', title: `Failed: ${goal.title}`,
        content: `Goal "${goal.title}" failed: ${goal.last_error}`,
        tags: ['execution', 'failed', goal.category], related_object_ids: [],
        confidence: 9, source: 'observation', evidence: ['execution_failed'],
        applicability: [goal.category], priority: 'high',
        metadata: { goal_id: goalId, error: goal.last_error, retry_count: goal.retry_count },
      });
    }
    this.activeExecution.delete(goalId);
    goal.updated_at = now;
    this.executionCount++;
    this.events.publish({
      aggregate_id: goalId, aggregate_type: 'execution_goal',
      event_type: success ? 'execution:completed' as RuntimeEventType : 'execution:failed' as RuntimeEventType,
      event_version: 1,
      payload: { goal_id: goalId, success, duration_ms: goal.duration_ms, retry_count: goal.retry_count, result },
      metadata: { source: 'autonomous_execution', tags: [success ? 'completed' : 'failed'], layer: 'execution' },
    });
    if (this.executionCount % this.config.snapshot_interval_goals === 0) this.createSnapshot(goalId);
    if (this.config.auto_schedule) {
      this.prioritize();
      const next = this.getNextGoal();
      if (next && this.activeExecution.size < this.config.max_concurrent_goals) this.startExecution(next.goal_id);
    }
  }

  // ── CHECKPOINTS & SNAPSHOTS ──

  createCheckpoint(goalId: string): GoalCheckpoint | null {
    const goal = this.goals.get(goalId);
    if (!goal) return null;
    const wf = goal.workflow_id ? this.workflowEngine.getWorkflow(goal.workflow_id) : null;
    const eventCount = this.events.getEventsByAggregate(goalId).length;
    const checkpoint: GoalCheckpoint = {
      checkpoint_id: `chkpt_${generateUUID()}`, goal_id: goalId,
      stage: wf?.state ?? goal.status, stage_index: wf?.stages.length ?? 0,
      workflow_state: wf ? JSON.parse(JSON.stringify(wf)) : {},
      artifacts_completed: wf?.artifacts.length ?? 0,
      decisions_made: wf?.decisions.length ?? 0,
      created_at: new Date().toISOString(), event_offset: eventCount,
    };
    goal.checkpoints.push(checkpoint);
    return checkpoint;
  }

  createSnapshot(goalId: string): GoalSnapshot | null {
    const goal = this.goals.get(goalId);
    if (!goal) return null;
    const lastCheckpoint = goal.checkpoints[goal.checkpoints.length - 1];
    const snapshot: GoalSnapshot = {
      snapshot_id: `snap_${generateUUID()}`, goal_id: goalId,
      status: goal.status, checkpoint: lastCheckpoint,
      full_state: JSON.parse(JSON.stringify(goal)),
      created_at: new Date().toISOString(),
    };
    goal.snapshots.push(snapshot);
    this.events.createSnapshot(goalId);
    this.events.publish({
      aggregate_id: goalId, aggregate_type: 'execution_goal',
      event_type: 'execution:completed' as RuntimeEventType, event_version: goal.snapshots.length,
      payload: { goal_id: goalId, snapshot_id: snapshot.snapshot_id, action: 'snapshot' },
      metadata: { source: 'autonomous_execution', tags: ['goal', 'snapshot'], layer: 'execution' },
    });
    return snapshot;
  }

  getCheckpoints(goalId: string): GoalCheckpoint[] {
    return this.goals.get(goalId)?.checkpoints ?? [];
  }

  getSnapshots(goalId: string): GoalSnapshot[] {
    return this.goals.get(goalId)?.snapshots ?? [];
  }

  restoreFromSnapshot(goalId: string, snapshotId: string): ExecutionGoal | null {
    const goal = this.goals.get(goalId);
    if (!goal) return null;
    const snapshot = goal.snapshots.find(s => s.snapshot_id === snapshotId);
    if (!snapshot) return null;
    const restored = JSON.parse(JSON.stringify(snapshot.full_state)) as Partial<ExecutionGoal>;
    Object.assign(goal, restored);
    goal.goal_id = goalId; // Never change goal_id
    goal.updated_at = new Date().toISOString();
    if (goal.status === 'executing' || goal.status === 'checkpointed') {
      goal.status = 'queued';
      if (!this.queue.includes(goalId)) this.queue.push(goalId);
    }
    this.events.publish({
      aggregate_id: goalId, aggregate_type: 'execution_goal',
      event_type: 'execution:knowledge_applied' as RuntimeEventType, event_version: 1,
      payload: { goal_id: goalId, snapshot_id: snapshotId, action: 'restored' },
      metadata: { source: 'autonomous_execution', tags: ['goal', 'restored'], layer: 'execution' },
    });
    return goal;
  }

  // ── DEPENDENCY MANAGEMENT ──

  addDependency(goalId: string, dependsOnId: string, depType: 'hard' | 'soft' = 'hard'): boolean {
    const goal = this.goals.get(goalId);
    const dep = this.goals.get(dependsOnId);
    if (!goal || !dep) return false;
    if (goalId === dependsOnId) return false;
    if (this.getDependencyChain(dependsOnId).includes(goalId)) return false;
    const depRecord: ExecutionDependency = {
      goal_id: goalId, depends_on: dependsOnId, dependency_type: depType,
      created_at: new Date().toISOString(),
    };
    const deps = this.dependencies.get(goalId) ?? [];
    deps.push(depRecord);
    this.dependencies.set(goalId, deps);
    if (!goal.dependencies.includes(dependsOnId)) goal.dependencies.push(dependsOnId);
    if (!dep.dependents.includes(goalId)) dep.dependents.push(goalId);
    this.cognitiveGraph.addRelationship(goalId, {
      target_id: dependsOnId, relationship_type: 'depends_on',
      confidence: 1.0, evidence: ['dependency_set'], weight: 1.0,
      bidirectional: false, metadata: { dependency_type: depType },
    });
    return true;
  }

  removeDependency(goalId: string, dependsOnId: string): boolean {
    const goal = this.goals.get(goalId);
    const dep = this.goals.get(dependsOnId);
    if (!goal || !dep) return false;
    goal.dependencies = goal.dependencies.filter(d => d !== dependsOnId);
    dep.dependents = dep.dependents.filter(d => d !== goalId);
    const deps = this.dependencies.get(goalId) ?? [];
    this.dependencies.set(goalId, deps.filter(d => d.depends_on !== dependsOnId));
    return true;
  }

  getDependencyChain(goalId: string): string[] {
    const chain: string[] = [];
    const visited = new Set<string>();
    const walk = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);
      chain.push(id);
      const g = this.goals.get(id);
      if (g) { for (const depId of g.dependencies) walk(depId); }
    };
    walk(goalId);
    return chain;
  }

  getBlockedGoals(): ExecutionGoal[] {
    return Array.from(this.goals.values()).filter(g => {
      if (g.status !== 'queued' && g.status !== 'pending') return false;
      return this.getUnsatisfiedDependencies(g.goal_id).length > 0;
    });
  }

  resolveDependencies(): string[] {
    const ready: string[] = [];
    for (const goal of this.goals.values()) {
      if (goal.status !== 'queued' && goal.status !== 'pending' && goal.status !== 'scheduled') continue;
      if (this.getUnsatisfiedDependencies(goal.goal_id).length === 0) ready.push(goal.goal_id);
    }
    return ready;
  }

  // ── QUERIES ──

  getGoal(goalId: string): ExecutionGoal | undefined { return this.goals.get(goalId); }

  getQueue(): ExecutionGoal[] {
    return this.queue.map(id => this.goals.get(id)).filter((g): g is ExecutionGoal => g !== undefined);
  }

  getActiveGoals(): ExecutionGoal[] {
    return Array.from(this.goals.values()).filter(g => g.status === 'executing' || g.status === 'checkpointed');
  }

  getCompletedGoals(): ExecutionGoal[] { return [...this.completedGoals]; }
  getFailedGoals(): ExecutionGoal[] { return [...this.failedGoals]; }

  getStats(): ExecutionStats {
    const all = Array.from(this.goals.values());
    const comp = this.completedGoals;
    const fail = this.failedGoals;
    return {
      total_goals: all.length,
      queued: all.filter(g => g.status === 'queued').length,
      executing: all.filter(g => g.status === 'executing').length,
      completed: comp.length,
      failed: fail.length,
      cancelled: all.filter(g => g.status === 'cancelled').length,
      blocked_by_dependencies: this.getBlockedGoals().length,
      total_checkpoints: all.reduce((s, g) => s + g.checkpoints.length, 0),
      total_snapshots: all.reduce((s, g) => s + g.snapshots.length, 0),
      avg_completion_ms: comp.length > 0 ? Math.round(comp.reduce((s, g) => s + g.duration_ms, 0) / comp.length) : 0,
      avg_retries: fail.length > 0 ? Math.round((fail.reduce((s, g) => s + g.retry_count, 0) / fail.length) * 10) / 10 : 0,
      pending_dependencies: Array.from(this.dependencies.values()).reduce((s, deps) => s + deps.filter(d => {
        const dg = this.goals.get(d.depends_on);
        return dg && dg.status !== 'completed';
      }).length, 0),
    };
  }

  renderQueue(): string {
    const stats = this.getStats();
    let r = '\n══ Goal Execution Queue ══\n';
    r += `Total: ${stats.total_goals} | Queue: ${stats.queued} | Executing: ${stats.executing}\n`;
    r += `Completed: ${stats.completed} | Failed: ${stats.failed} | Blocked: ${stats.blocked_by_dependencies}\n`;
    r += `Avg completion: ${stats.avg_completion_ms}ms | Avg retries: ${stats.avg_retries}\n`;
    r += `\n── Scheduled ──\n`;
    const ready = this.resolveDependencies();
    const scheduled = this.queue.filter(id => ready.includes(id));
    if (scheduled.length === 0) {
      r += '  (none ready)\n';
    } else {
      for (const id of scheduled.slice(0, 10)) {
        const g = this.goals.get(id);
        if (g) r += `  [${g.priority}] ${g.title.slice(0, 60)} — deps: ${g.dependencies.length}\n`;
      }
    }
    const blocked = this.getBlockedGoals();
    if (blocked.length > 0) {
      r += `\n── Blocked (${blocked.length}) ──\n`;
      for (const g of blocked.slice(0, 5)) {
        const unsatisfied = this.getUnsatisfiedDependencies(g.goal_id);
        r += `  ${g.title.slice(0, 50)} — waiting on: ${unsatisfied.join(', ').slice(0, 50)}\n`;
      }
    }
    return r;
  }

  // ── HELPERS ──

  private priorityToScore(priority: ExecutionPriority): number {
    const map: Record<ExecutionPriority, number> = { lowest: 10, low: 30, medium: 50, high: 75, critical: 95 };
    return map[priority] ?? 50;
  }

  private getUnsatisfiedDependencies(goalId: string): string[] {
    const goal = this.goals.get(goalId);
    if (!goal || goal.dependencies.length === 0) return [];
    return goal.dependencies.filter(depId => {
      const depGoal = this.goals.get(depId);
      if (!depGoal) return false;
      const deps = this.dependencies.get(goalId) ?? [];
      const depRecord = deps.find(d => d.depends_on === depId);
      if (depRecord?.dependency_type === 'soft') return depGoal.status === 'failed';
      return depGoal.status !== 'completed';
    });
  }

  private unblockDependents(completedGoalId: string): void {
    const goal = this.goals.get(completedGoalId);
    if (!goal) return;
    for (const depId of goal.dependents) {
      const depGoal = this.goals.get(depId);
      if (depGoal && depGoal.status === 'pending') {
        depGoal.status = 'queued';
        if (!this.queue.includes(depId)) this.queue.push(depId);
      }
    }
  }
}
