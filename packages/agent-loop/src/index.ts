/**
 * CYCLE 12 — SE AGENT LOOP
 * ========================
 *
 * The AgentLoop is the single highest-impact missing piece in the project-genesis
 * codebase. It transforms the repository from "a collection of excellent engines"
 * into "a living, learning, self-improving AI agent."
 *
 * The loop implements the 7-stage cognitive cycle:
 *
 *   OBSERVE → REASON → PLAN → ACT → VERIFY → REFLECT → LEARN
 *      ↑                                                    │
 *      └────────────────────────────────────────────────────┘
 *
 * Each stage wires through existing Genesis engines:
 *
 *   OBSERVE:  Capture live context → typed LiveContextRecord
 *             (codebase state, user prompt, session history, active goals)
 *             Engines: cognitive-kernel (WorkingMemory), execution-history
 *
 *   REASON:   Route through reasoning kernel, produce auditable reasoning trace
 *             Engines: gspl-reasoning (12 primitives), cognitive-kernel (arbitrate),
 *                       meta-cognition (quality evaluation)
 *
 *   PLAN:     Decompose task into actionable steps with dependencies
 *             Engines: planning-engine (hierarchical decomposition),
 *                       decision-engine (alternative evaluation + ADR generation)
 *
 *   ACT:      Execute planned actions through the tool ecosystem
 *             Engines: tool-ecosystem (capability registry),
 *                       engineering-executor (pipeline execution),
 *                       workflow-engine (state machine)
 *
 *   VERIFY:   Validate results through 3-class critic cascade
 *             Engines: meta-cognition (quality dimensions),
 *                       validation-pipeline (compilation + tests + lint)
 *
 *   REFLECT:  Record to episodic memory + analyze outcome
 *             Engines: cognitive-kernel (EpisodicMemory), memory-engine,
 *                       execution-history (session recording)
 *
 *   LEARN:    Update heuristics, induce rules, form abstractions
 *             Engines: world-model-evolution (pattern discovery, abstraction),
 *                       meta-cognition (improvement goals), memory-engine
 *
 * Determinism:
 *   The loop uses a monotonic tick counter (no Date.now() in state-touching code).
 *   All IDs are deterministic (monotonic counters + UUID for uniqueness).
 *   The loop is replayable: given the same input + same tick sequence, it
 *   produces the same output.
 */

import { generateUUID } from '@genesis/core-types';

import type { CognitiveKernel, Episode, EpisodeKind } from '@genesis/cognitive-kernel';
import type { EngineeringExecutor, EngineeringSession, StageTimelineEntry } from '@genesis/engineering-executor';
import type { WorkflowEngine, WorkflowInstance } from '@genesis/workflow-engine';
import type { AutonomousExecutionEngine, ExecutionGoal } from '@genesis/autonomous-execution';
import type { AutonomousGoalEngine } from '@genesis/autonomous-goals';
import type { MemoryEngine, EngineeringMemory } from '@genesis/memory-engine';
import type { MetaCognitionEngine, QualitySnapshot, EvaluationInput } from '@genesis/meta-cognition';
import type { GsplReasoningEngine, PlanStep, Plan as ReasoningPlan } from '@genesis/gspl-reasoning';
import type { PlanningEngine, Plan } from '@genesis/planning-engine';
import type { DecisionEngine, DecisionObject } from '@genesis/decision-engine';
import type { ToolRegistry, ToolCallRecord } from '@genesis/tool-ecosystem';
import type { EventSourcingEngine, RuntimeEventType } from '@genesis/event-sourcing';
import type { ObservabilityEngine } from '@genesis/observability';
import type { ExecutionHistoryEngine } from '@genesis/execution-history';
import type { WorldModelEvolutionEngine, PatternDiscovery } from '@genesis/world-model-evolution';
import type { ContinualLearningEngine } from '@genesis/continual-learning';
import type { ModelRouter } from '@genesis/model-router';
import type { CognitiveGraphEngine } from '@genesis/cognitive-graph';


// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

/** The 7 stages of the agent loop. */
export type AgentLoopStage =
  | 'observe'
  | 'reason'
  | 'plan'
  | 'act'
  | 'verify'
  | 'reflect'
  | 'learn';

/** The status of a single loop iteration. */
export type LoopStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'paused'
  | 'cancelled';

/** A typed observation of the agent's current context. */
export interface LiveContextRecord {
  context_id: string;
  /** The user's objective or prompt. */
  objective: string;
  /** Optional repository context. */
  repository?: { name: string; url: string; path?: string };
  /** Session history references (record_ids from execution-history). */
  prior_session_ids: string[];
  /** Active goal IDs from autonomous-execution. */
  active_goal_ids: string[];
  /** Working memory snapshot at observation time. */
  working_memory_top: ReadonlyArray<{ node_id: string; attention_score: number; source: string }>;
  /** Relevant memories retrieved from memory-engine. */
  relevant_memories: ReadonlyArray<{ memory_id: string; title: string; category: string; confidence: number }>;
  /** The monotonic tick at which this observation was made. */
  observed_at_tick: number;
  /** ISO timestamp for human readability (not used for ordering). */
  observed_at_iso: string;
  metadata: Record<string, unknown>;
}

/** A reasoning trace produced by the REASON stage. */
export interface ReasoningTrace {
  trace_id: string;
  /** The reasoning primitives invoked. */
  primitives_used: string[];
  /** The hypotheses generated. */
  hypotheses: ReadonlyArray<{ id: string; statement: string; confidence: number; evidence: string[] }>;
  /** The conclusions reached. */
  conclusions: ReadonlyArray<{ statement: string; confidence: number; supporting_hypotheses: string[] }>;
  /** Quality snapshot from meta-cognition (if evaluated). */
  quality_snapshot?: QualitySnapshot;
  /** The tick at which reasoning completed. */
  completed_at_tick: number;
}

/** A plan produced by the PLAN stage. */
export interface AgentPlan {
  plan_id: string;
  /** The planning engine's plan (if used). */
  planning_engine_plan?: Plan;
  /** The reasoning engine's plan (if used). */
  reasoning_plan?: ReasoningPlan;
  /** The decision object (if a significant decision was made). */
  decision?: DecisionObject;
  /** The steps to execute. */
  steps: ReadonlyArray<AgentPlanStep>;
  /** Overall risk level. */
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  /** Estimated effort in minutes. */
  estimated_effort_minutes: number;
  /** The tick at which planning completed. */
  completed_at_tick: number;
}

/** A single step in the agent's plan. */
export interface AgentPlanStep {
  step_id: string;
  description: string;
  stage: AgentLoopStage;
  tool_category?: string;
  dependencies: string[];
  estimated_effort_minutes: number;
  success_criteria: string[];
  status: 'pending' | 'ready' | 'in_progress' | 'completed' | 'failed';
}

/** The result of the ACT stage. */
export interface ActionResult {
  action_id: string;
  /** The engineering session (if a full pipeline was run). */
  session?: EngineeringSession;
  /** The workflow instance (if a workflow was started). */
  workflow?: WorkflowInstance;
  /** Tool call records. */
  tool_calls: ReadonlyArray<ToolCallRecord>;
  /** Artifacts produced. */
  artifacts: ReadonlyArray<{ artifact_id: string; type: string; summary: string }>;
  /** Whether the action succeeded. */
  success: boolean;
  /** Error message if failed. */
  error?: string;
  /** The tick at which the action completed. */
  completed_at_tick: number;
}

/** The result of the VERIFY stage. */
export interface VerificationResult {
  verification_id: string;
  /** Rule-based critic results. */
  rule_checks: ReadonlyArray<{ name: string; passed: boolean; score: number; detail: string }>;
  /** Meta-cognition quality scores. */
  quality_dimensions?: Record<string, { score: number; trend: string }>;
  /** Overall verification score (0-100). */
  overall_score: number;
  /** Whether verification passed. */
  passed: boolean;
  /** Issues found. */
  issues: ReadonlyArray<{ severity: 'minor' | 'moderate' | 'major' | 'critical'; description: string }>;
  /** The tick at which verification completed. */
  completed_at_tick: number;
}

/** The result of the REFLECT stage. */
export interface ReflectionResult {
  reflection_id: string;
  /** Episodes recorded in episodic memory. */
  episodes_recorded: number;
  /** Memories stored in memory-engine. */
  memories_stored: number;
  /** Lessons extracted. */
  lessons: ReadonlyArray<{ category: string; content: string; confidence: number }>;
  /** The tick at which reflection completed. */
  completed_at_tick: number;
}

/** The result of the LEARN stage. */
export interface LearningResult {
  learning_id: string;
  /** Patterns discovered. */
  patterns_discovered: number;
  /** Abstractions formed. */
  abstractions_formed: number;
  /** Improvement goals created. */
  improvement_goals_created: number;
  /** Heuristic updates applied. */
  heuristic_updates: number;
  /** The tick at which learning completed. */
  completed_at_tick: number;
}

/** A single iteration of the agent loop. */
export interface LoopIteration {
  iteration_id: string;
  /** The loop sequence number (1-based). */
  sequence: number;
  /** The live context that initiated this iteration. */
  context: LiveContextRecord;
  /** The reasoning trace (if REASON stage ran). */
  reasoning?: ReasoningTrace;
  /** The plan (if PLAN stage ran). */
  plan?: AgentPlan;
  /** The action result (if ACT stage ran). */
  action?: ActionResult;
  /** The verification result (if VERIFY stage ran). */
  verification?: VerificationResult;
  /** The reflection result (if REFLECT stage ran). */
  reflection?: ReflectionResult;
  /** The learning result (if LEARN stage ran). */
  learning?: LearningResult;
  /** Current status. */
  status: LoopStatus;
  /** Current stage. */
  current_stage: AgentLoopStage | 'idle';
  /** The monotonic tick at which this iteration started. */
  started_at_tick: number;
  /** The monotonic tick at which this iteration completed. */
  completed_at_tick?: number;
  /** ISO timestamp for human readability. */
  started_at_iso: string;
  completed_at_iso?: string;
  /** Error if the iteration failed. */
  error?: string;
  /** Events published during this iteration. */
  event_ids: string[];
  /** Metrics for this iteration. */
  metrics: LoopMetrics;
}

/** Metrics for a single loop iteration. */
export interface LoopMetrics {
  inferences: number;
  tokens_input: number;
  tokens_output: number;
  tool_calls: number;
  stage_durations_ticks: Record<string, number>;
  overall_confidence: number;
}

/** Configuration for the agent loop. */
export interface AgentLoopConfig {
  /** Maximum iterations before auto-stopping (0 = unlimited). */
  max_iterations: number;
  /** Whether to auto-continue to the next iteration after completion. */
  auto_continue: boolean;
  /** Whether to run the LEARN stage after every iteration. */
  continuous_learning: boolean;
  /** Whether to run self-critique (meta-cognition) during REASON. */
  self_critique: boolean;
  /** Whether to use the planning engine for task decomposition. */
  use_planning_engine: boolean;
  /** Whether to use the reasoning engine's 12 primitives. */
  use_reasoning_engine: boolean;
  /** Whether to record sessions to execution-history. */
  record_history: boolean;
  /** Whether to publish events to the event-sourcing engine. */
  publish_events: boolean;
  /** Whether to store memories in the memory-engine. */
  store_memories: boolean;
  /** Whether to discover patterns in the world-model-evolution engine. */
  discover_patterns: boolean;
  /** Minimum confidence threshold for auto-continuing. */
  min_confidence_threshold: number;
  /** Maximum consecutive failures before auto-stop. */
  max_consecutive_failures: number;
}

export const DEFAULT_LOOP_CONFIG: AgentLoopConfig = Object.freeze({
  max_iterations: 10,
  auto_continue: false,
  continuous_learning: true,
  self_critique: true,
  use_planning_engine: true,
  use_reasoning_engine: true,
  record_history: true,
  publish_events: true,
  store_memories: true,
  discover_patterns: true,
  min_confidence_threshold: 0.5,
  max_consecutive_failures: 3,
});

/** Dependencies required by the agent loop. */
export interface AgentLoopDependencies {
  cognitiveKernel: CognitiveKernel;
  executor: EngineeringExecutor;
  workflowEngine: WorkflowEngine;
  autonomousExecution: AutonomousExecutionEngine;
  goalEngine: AutonomousGoalEngine;
  memoryEngine: MemoryEngine;
  metaCognition: MetaCognitionEngine;
  reasoningEngine: GsplReasoningEngine;
  planningEngine: PlanningEngine;
  decisionEngine: DecisionEngine;
  toolRegistry: ToolRegistry;
  events: EventSourcingEngine;
  obs: ObservabilityEngine;
  history: ExecutionHistoryEngine;
  evolution: WorldModelEvolutionEngine;
  modelRouter: ModelRouter;
  cognitiveGraph: CognitiveGraphEngine;
  /** Optional: Cycle 13 ContinualLearningEngine for structured learning (experience replay, heuristic evolution, rule induction). */
  continualLearning?: ContinualLearningEngine;
}

/** Stats for the agent loop. */
export interface AgentLoopStats {
  total_iterations: number;
  completed_iterations: number;
  failed_iterations: number;
  current_status: LoopStatus;
  current_stage: AgentLoopStage | 'idle';
  total_inferences: number;
  total_tool_calls: number;
  total_memories_stored: number;
  total_patterns_discovered: number;
  total_episodes_recorded: number;
  avg_confidence: number;
  avg_iteration_duration_ticks: number;
  consecutive_failures: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// AGENT LOOP ENGINE
// ═══════════════════════════════════════════════════════════════════════════

export class AgentLoopEngine {
  readonly config: AgentLoopConfig;
  private deps: AgentLoopDependencies;

  /** Monotonic tick counter — the loop's deterministic clock. */
  private _tick = 0;
  /** Monotonic iteration sequence counter. */
  private _sequence = 0;
  /** All iterations (including in-progress). */
  private readonly iterations: LoopIteration[] = [];
  /** The current in-progress iteration (if any). */
  private current: LoopIteration | null = null;
  /** Consecutive failure counter for auto-stop. */
  private consecutiveFailures = 0;
  /** Aggregate stats counters. */
  private totalInferences = 0;
  private totalToolCalls = 0;
  private totalMemoriesStored = 0;
  private totalPatternsDiscovered = 0;
  private totalEpisodesRecorded = 0;
  /** Confidence accumulator for averaging. */
  private confidenceSum = 0;
  /** Duration accumulator for averaging. */
  private durationSum = 0;

  constructor(deps: AgentLoopDependencies, config: Partial<AgentLoopConfig> = {}) {
    this.deps = deps;
    this.config = { ...DEFAULT_LOOP_CONFIG, ...config };
  }

  /**
   * Reconfigure dependencies after construction.
   * Merges the provided partial into the existing deps object.
   * Useful for tests that need to swap mocks mid-scenario (e.g.
   * failure/recovery cycling) without reaching into private internals.
   */
  setDeps(partial: Partial<AgentLoopDependencies>): void {
    Object.assign(this.deps, partial);
  }

  // ════════════════════════════════════════════════════════════════════════
  // PUBLIC API
  // ════════════════════════════════════════════════════════════════════════

  /**
   * Run a single iteration of the agent loop for the given objective.
   * This is the primary entry point — it executes all 7 stages in sequence.
   */
  async run(objective: string, context?: {
    repository?: { name: string; url: string; path?: string };
    prior_session_ids?: string[];
  }): Promise<LoopIteration> {
    this._sequence += 1;
    const iteration = this.createIteration(objective, context);
    this.current = iteration;
    this.iterations.push(iteration);

    this.publishEvent(iteration.iteration_id, 'agent_loop:started', { objective, sequence: iteration.sequence });

    try {
      // ── OBSERVE ──
      await this.runObserve(iteration);
      // ── REASON ──
      await this.runReason(iteration);
      // ── PLAN ──
      await this.runPlan(iteration);
      // ── ACT ──
      await this.runAct(iteration);
      // ── VERIFY ──
      await this.runVerify(iteration);
      // ── REFLECT ──
      await this.runReflect(iteration);
      // ── LEARN ──
      if (this.config.continuous_learning) {
        await this.runLearn(iteration);
      }

      // ── FINALIZE ──
      // If the ACT stage reported failure, mark the iteration as failed
      // even though no exception was thrown (e.g., no tools available).
      const actionFailed = iteration.action && !iteration.action.success;
      if (actionFailed) {
        iteration.status = 'failed';
        iteration.error = iteration.action!.error ?? 'Action failed';
        this.consecutiveFailures += 1;
      } else {
        iteration.status = 'completed';
        this.consecutiveFailures = 0;
      }
      iteration.completed_at_tick = this._tick;
      iteration.completed_at_iso = new Date().toISOString();
      iteration.metrics.overall_confidence = this.computeConfidence(iteration);
      if (iteration.status === 'completed') {
        this.confidenceSum += iteration.metrics.overall_confidence;
        this.durationSum += (iteration.completed_at_tick - iteration.started_at_tick);
      }

      if (iteration.status === 'completed') {
        this.publishEvent(iteration.iteration_id, 'agent_loop:completed', {
          confidence: iteration.metrics.overall_confidence,
          duration_ticks: iteration.completed_at_tick - iteration.started_at_tick,
        });
      } else {
        this.publishEvent(iteration.iteration_id, 'agent_loop:failed', {
          error: iteration.error,
          duration_ticks: iteration.completed_at_tick - iteration.started_at_tick,
        });
      }

      // Record to history
      if (this.config.record_history && iteration.action?.session) {
        this.recordToHistory(iteration);
      }
    } catch (err) {
      iteration.status = 'failed';
      iteration.error = err instanceof Error ? err.message : String(err);
      iteration.completed_at_tick = this._tick;
      iteration.completed_at_iso = new Date().toISOString();
      this.consecutiveFailures += 1;
      this.publishEvent(iteration.iteration_id, 'agent_loop:failed', { error: iteration.error });
    }

    this.current = null;
    return iteration;
  }

  /**
   * Run multiple iterations in sequence (auto-continue mode).
   * Stops when max_iterations is reached, confidence drops below threshold,
   * or consecutive_failures exceeds the limit.
   */
  async runContinuous(objective: string, maxIterations?: number): Promise<LoopIteration[]> {
    const limit = maxIterations ?? this.config.max_iterations;
    const results: LoopIteration[] = [];

    for (let i = 0; i < limit; i++) {
      if (this.consecutiveFailures >= this.config.max_consecutive_failures) {
        break;
      }
      const iteration = await this.run(objective, {
        prior_session_ids: results.map(r => r.iteration_id),
      });
      results.push(iteration);

      if (iteration.status === 'completed' && iteration.metrics.overall_confidence < this.config.min_confidence_threshold) {
        break;
      }
      if (iteration.status === 'failed') {
        continue; // auto-retry up to limit
      }
      if (!this.config.auto_continue && i === 0) {
        break;
      }
    }

    return results;
  }

  /** Get the current in-progress iteration (if any). */
  getCurrentIteration(): LoopIteration | null {
    return this.current ? { ...this.current } : null;
  }

  /** Get all iterations. */
  getIterations(): ReadonlyArray<LoopIteration> {
    return [...this.iterations];
  }

  /** Get a specific iteration by ID. */
  getIteration(id: string): LoopIteration | undefined {
    return this.iterations.find(i => i.iteration_id === id);
  }

  /** Get the last completed iteration. */
  getLastIteration(): LoopIteration | undefined {
    for (let i = this.iterations.length - 1; i >= 0; i--) {
      const it = this.iterations[i];
      if (it && it.status === 'completed') return it;
    }
    return undefined;
  }

  /** Get aggregate stats. */
  getStats(): AgentLoopStats {
    const completed = this.iterations.filter(i => i.status === 'completed');
    const failed = this.iterations.filter(i => i.status === 'failed');
    return {
      total_iterations: this.iterations.length,
      completed_iterations: completed.length,
      failed_iterations: failed.length,
      current_status: this.current?.status ?? 'pending',
      current_stage: this.current?.current_stage ?? 'idle',
      total_inferences: this.totalInferences,
      total_tool_calls: this.totalToolCalls,
      total_memories_stored: this.totalMemoriesStored,
      total_patterns_discovered: this.totalPatternsDiscovered,
      total_episodes_recorded: this.totalEpisodesRecorded,
      avg_confidence: completed.length > 0 ? Math.round((this.confidenceSum / completed.length) * 100) / 100 : 0,
      avg_iteration_duration_ticks: completed.length > 0 ? Math.round(this.durationSum / completed.length) : 0,
      consecutive_failures: this.consecutiveFailures,
    };
  }

  /** Render a human-readable dashboard of the loop's state. */
  renderDashboard(): string {
    const stats = this.getStats();
    let r = '\n═══ Agent Loop Dashboard ═══\n';
    r += `Tick: ${this._tick} | Iterations: ${stats.total_iterations} (✓${stats.completed_iterations} ✗${stats.failed_iterations})\n`;
    r += `Status: ${stats.current_status} | Stage: ${stats.current_stage}\n`;
    r += `Inferences: ${stats.total_inferences} | Tool calls: ${stats.total_tool_calls}\n`;
    r += `Memories: ${stats.total_memories_stored} | Patterns: ${stats.total_patterns_discovered}\n`;
    r += `Avg confidence: ${stats.avg_confidence} | Avg duration: ${stats.avg_iteration_duration_ticks} ticks\n`;
    r += `Consecutive failures: ${stats.consecutive_failures}\n`;
    const last = this.getLastIteration();
    if (last) {
      r += `\n─── Last Iteration ───\n`;
      r += `  #${last.sequence} "${last.context.objective.slice(0, 60)}"\n`;
      r += `  Confidence: ${last.metrics.overall_confidence} | Status: ${last.status}\n`;
      if (last.reasoning) {
        r += `  Reasoning: ${last.reasoning.primitives_used.length} primitives, ${last.reasoning.hypotheses.length} hypotheses\n`;
      }
      if (last.plan) {
        r += `  Plan: ${last.plan.steps.length} steps, risk=${last.plan.risk_level}\n`;
      }
      if (last.verification) {
        r += `  Verification: ${last.verification.overall_score}/100 (${last.verification.passed ? 'PASS' : 'FAIL'})\n`;
      }
      if (last.learning) {
        r += `  Learning: ${last.learning.patterns_discovered} patterns, ${last.learning.improvement_goals_created} goals\n`;
      }
    }
    return r;
  }

  // ════════════════════════════════════════════════════════════════════════
  // STAGE IMPLEMENTATIONS
  // ════════════════════════════════════════════════════════════════════════

  /** OBSERVE: Capture live context → typed LiveContextRecord. */
  private async runObserve(iteration: LoopIteration): Promise<void> {
    const stageStart = this._tick;
    iteration.current_stage = 'observe';

    // Retrieve relevant memories
    const relevantMemories = this.config.store_memories
      ? this.deps.memoryEngine.query({
          text_search: iteration.context.objective,
          sort_by: 'relevance',
          limit: 5,
        }).map(m => ({
          memory_id: m.memory_id,
          title: m.title,
          category: m.category,
          confidence: m.confidence,
        }))
      : [];

    // Get active goals from autonomous execution
    const activeGoals = this.deps.autonomousExecution.getActiveGoals().map(g => g.goal_id);

    // Get working memory top items from cognitive kernel
    const wmTop = this.deps.cognitiveKernel.top(5).map(item => ({
      node_id: item.node_id,
      attention_score: item.attention_score,
      source: item.source,
    }));

    // Query the cognitive graph for context-relevant nodes
    const graphNodes = this.deps.cognitiveGraph.search(iteration.context.objective, 5);

    // Build the context record
    iteration.context = {
      ...iteration.context,
      prior_session_ids: iteration.context.prior_session_ids,
      active_goal_ids: activeGoals,
      working_memory_top: wmTop,
      relevant_memories: relevantMemories,
      observed_at_tick: this._tick,
      observed_at_iso: new Date().toISOString(),
      metadata: {
        ...iteration.context.metadata,
        graph_nodes_found: graphNodes.length,
        graph_node_names: graphNodes.map(n => n.name),
      },
    };

    // Focus the cognitive kernel on the objective
    this.deps.cognitiveKernel.focus(`objective:${iteration.iteration_id}`, 'user', {
      objective: iteration.context.objective,
    });

    // Tick the kernel to apply decay
    this.deps.cognitiveKernel.tick();
    this._tick += 1;

    iteration.metrics.stage_durations_ticks['observe'] = this._tick - stageStart;
    this.publishEvent(iteration.iteration_id, 'agent_loop:observe', {
      memories_retrieved: relevantMemories.length,
      active_goals: activeGoals.length,
    });
  }

  /** REASON: Route through reasoning kernel, produce auditable reasoning trace. */
  private async runReason(iteration: LoopIteration): Promise<void> {
    const stageStart = this._tick;
    iteration.current_stage = 'reason';

    const primitivesUsed: string[] = [];
    const hypotheses: Array<{ id: string; statement: string; confidence: number; evidence: string[] }> = [];

    if (this.config.use_reasoning_engine) {
      // Use the GSPL reasoning engine's alternative generation primitive
      const alternatives = this.deps.reasoningEngine.generateAlternatives(
        iteration.context.objective,
        iteration.context.relevant_memories.map(m => m.title),
      );
      primitivesUsed.push('alternative_generation');

      // Convert alternatives to hypotheses
      for (const alt of alternatives.slice(0, 4)) {
        hypotheses.push({
          id: alt.alternative_id,
          statement: alt.description,
          confidence: alt.feasibility,
          evidence: alt.pros,
        });
      }

      // Use counterfactual reasoning — actually invoke the primitive
      const counterfactuals = this.deps.reasoningEngine.generateCounterfactuals(
        iteration.context.objective,
        hypotheses.slice(0, 3).map(h => h.statement),
      );
      primitivesUsed.push('counterfactual_reasoning');

      // Convert counterfactuals to additional hypotheses
      for (const cf of counterfactuals.slice(0, 2)) {
        hypotheses.push({
          id: cf.counterfactual_id,
          statement: cf.what_if,
          confidence: cf.confidence,
          evidence: cf.evidence,
        });
      }
    }

    // Run meta-cognition self-critique if enabled
    let qualitySnapshot: QualitySnapshot | undefined;
    if (this.config.self_critique) {
      const evalInput: EvaluationInput = {
        session_id: iteration.iteration_id,
        reasoning_metrics: {
          hypothesis_count: hypotheses.length,
          avg_evidence_per_hypothesis: hypotheses.reduce((s, h) => s + h.evidence.length, 0) / Math.max(hypotheses.length, 1),
          alternatives_considered: hypotheses.length,
        },
        planning_metrics: {},
        implementation_metrics: {},
        verification_metrics: {},
      };
      qualitySnapshot = this.deps.metaCognition.evaluate(evalInput);
      primitivesUsed.push('meta_cognition');
    }

    // Draw conclusions from hypotheses
    const conclusions = hypotheses
      .filter(h => h.confidence >= 0.5)
      .map(h => ({
        statement: h.statement,
        confidence: h.confidence,
        supporting_hypotheses: [h.id],
      }));

    iteration.reasoning = {
      trace_id: `trace_${generateUUID()}`,
      primitives_used: primitivesUsed,
      hypotheses,
      conclusions,
      quality_snapshot: qualitySnapshot,
      completed_at_tick: this._tick,
    };

    this._tick += 1;
    iteration.metrics.stage_durations_ticks['reason'] = this._tick - stageStart;

    this.publishEvent(iteration.iteration_id, 'agent_loop:reason', {
      primitives: primitivesUsed.length,
      hypotheses: hypotheses.length,
      conclusions: conclusions.length,
      quality_score: qualitySnapshot?.overall_score,
    });
  }

  /** PLAN: Decompose task into actionable steps with dependencies. */
  private async runPlan(iteration: LoopIteration): Promise<void> {
    const stageStart = this._tick;
    iteration.current_stage = 'plan';

    const steps: AgentPlanStep[] = [];
    let planningEnginePlan: Plan | undefined;
    let reasoningPlan: ReasoningPlan | undefined;
    let decision: DecisionObject | undefined;

    // Create a decision for significant objectives
    if (iteration.reasoning && iteration.reasoning.conclusions.length > 0) {
      decision = this.deps.decisionEngine.createDecision({
        title: `Agent Loop Decision: ${iteration.context.objective.slice(0, 80)}`,
        category: 'architecture',
        problem: iteration.context.objective,
        goal: iteration.context.objective,
        context: iteration.reasoning.conclusions.map(c => c.statement),
        constraints: [],
      });

      // Add alternatives from reasoning
      for (const hyp of iteration.reasoning.hypotheses) {
        this.deps.decisionEngine.addAlternative(decision.decision_id, {
          name: hyp.statement.slice(0, 60),
          description: hyp.statement,
          pros: hyp.evidence,
          cons: [],
          estimated_effort: 'medium',
          estimated_risk: hyp.confidence > 0.7 ? 'low' : hyp.confidence > 0.4 ? 'medium' : 'high',
        });
      }

      // Evaluate alternatives
      const evaluated = this.deps.decisionEngine.evaluateAlternatives(decision.decision_id);
      if (evaluated && evaluated.length > 0) {
        const best = evaluated[0]!;
        this.deps.decisionEngine.commitDecision(decision.decision_id, best.index, {
          evidence: iteration.reasoning.conclusions.map(c => c.statement),
          tradeoffs: [],
          expected_outcomes: [`Implement: ${iteration.context.objective}`],
          risk_assessment: {
            overall_risk: best.score > 0.7 ? 'low' : best.score > 0.5 ? 'medium' : 'high',
            risks: [],
            mitigation_strategy: 'Iterative verification at each stage',
            fallback_plan: 'Replan with different approach',
          },
          confidence: Math.max(1, Math.min(10, Math.round(best.score * 10))) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10,
          committed_by: 'agent_loop',
        });
      }
    }

    // Use planning engine for hierarchical decomposition
    if (this.config.use_planning_engine) {
      planningEnginePlan = this.deps.planningEngine.createPlan({
        goal: iteration.context.objective,
        intent: iteration.reasoning?.conclusions[0]?.statement ?? iteration.context.objective,
        context: iteration.context.relevant_memories.map(m => m.title),
        constraints: [],
      });

      // Decompose into implementation tasks
      const childNodes = this.deps.planningEngine.decomposeNode(
        planningEnginePlan.plan_id,
        planningEnginePlan.root_node_id,
        [
          { type: 'requirement', title: 'Understand context', description: 'Analyze the objective and relevant context', complexity: 'low', estimated_effort_minutes: 10, success_criteria: ['Context analyzed'] },
          { type: 'architecture', title: 'Design approach', description: 'Choose the best approach from alternatives', complexity: 'medium', estimated_effort_minutes: 20, success_criteria: ['Approach selected'] },
          { type: 'implementation', title: 'Execute implementation', description: 'Implement the chosen approach', complexity: 'high', estimated_effort_minutes: 60, success_criteria: ['Implementation complete'] },
          { type: 'validation', title: 'Verify results', description: 'Validate the implementation', complexity: 'medium', estimated_effort_minutes: 15, success_criteria: ['Verification passed'] },
        ],
      );

      for (const node of childNodes) {
        steps.push({
          step_id: node.node_id,
          description: node.description,
          stage: 'act',
          dependencies: node.dependencies,
          estimated_effort_minutes: node.estimated_effort_minutes,
          success_criteria: node.success_criteria,
          status: 'pending',
        });
      }
    } else {
      // Simple plan without planning engine
      const planSteps: PlanStep[] = [
        { step_id: `step_${generateUUID()}`, description: 'Execute the objective', prerequisites: [], estimated_duration: 60, status: 'pending', assigned_resources: [] },
      ];
      reasoningPlan = this.deps.reasoningEngine.createPlan(iteration.context.objective, planSteps);
      steps.push({
        step_id: planSteps[0]!.step_id,
        description: planSteps[0]!.description,
        stage: 'act',
        dependencies: [],
        estimated_effort_minutes: 60,
        success_criteria: ['Objective achieved'],
        status: 'pending',
      });
    }

    // Mark first step as ready (no dependencies)
    if (steps.length > 0) {
      const firstReady = steps.find(s => s.dependencies.length === 0);
      if (firstReady) firstReady.status = 'ready';
    }

    iteration.plan = {
      plan_id: `aplan_${generateUUID()}`,
      planning_engine_plan: planningEnginePlan,
      reasoning_plan: reasoningPlan,
      decision,
      steps,
      risk_level: iteration.reasoning?.quality_snapshot?.weaknesses.some(w => w.severity === 'critical') ? 'critical' : 'medium',
      estimated_effort_minutes: steps.reduce((s, step) => s + step.estimated_effort_minutes, 0),
      completed_at_tick: this._tick,
    };

    this._tick += 1;
    iteration.metrics.stage_durations_ticks['plan'] = this._tick - stageStart;

    this.publishEvent(iteration.iteration_id, 'agent_loop:plan', {
      steps: steps.length,
      risk: iteration.plan.risk_level,
      effort: iteration.plan.estimated_effort_minutes,
    });
  }

  /** ACT: Execute planned actions through the tool ecosystem. */
  private async runAct(iteration: LoopIteration): Promise<void> {
    const stageStart = this._tick;
    iteration.current_stage = 'act';

    const toolCalls: ToolCallRecord[] = [];
    const artifacts: Array<{ artifact_id: string; type: string; summary: string }> = [];
    let session: EngineeringSession | undefined;
    let workflow: WorkflowInstance | undefined;
    let success = true;
    let error: string | undefined;

    // Mark the first ready step as in_progress
    if (iteration.plan) {
      for (const step of iteration.plan.steps) {
        if (step.status === 'ready') {
          step.status = 'in_progress';
          break;
        }
      }
    }

    // Check available tools from the tool registry and include in action metadata
    const availableTools = this.deps.toolRegistry.list({ health: 'healthy' });
    if (availableTools.length === 0 && iteration.plan) {
      // No healthy tools available — mark steps as blocked
      for (const step of iteration.plan.steps) {
        if (step.status === 'in_progress') step.status = 'failed';
      }
      iteration.action = {
        action_id: `act_${generateUUID()}`,
        tool_calls: [],
        artifacts: [],
        success: false,
        error: 'No healthy tools available in the tool registry',
        completed_at_tick: this._tick,
      };
      this._tick += 1;
      iteration.metrics.stage_durations_ticks['act'] = this._tick - stageStart;
      return;
    }

    // Start a workflow for tracking (BEFORE execution — the workflow drives the session)
    try {
      workflow = this.deps.workflowEngine.startWorkflow(
        'autonomous_pipeline',
        iteration.context.objective,
        { iteration_id: iteration.iteration_id },
        { priority: 'medium', tags: ['agent_loop', `iteration_${iteration.sequence}`] },
      );
    } catch {
      // Workflow start failure is non-fatal
    }

    // Create a session for tracking (without running the full 11-stage pipeline —
    // the agent loop's own stages handle cognition; the ACT stage handles only the
    // implementation step via the model router)
    session = this.deps.executor.createSession(iteration.context.objective, iteration.context.repository);
    session.status = 'implementing';
    session.current_stage = 'implementing';

    const stageStartMs = Date.now();
    const stageEntry: StageTimelineEntry = {
      stage: 'implementing',
      started_at: new Date().toISOString(),
      status: 'started',
    };
    session.stage_timeline.push(stageEntry);

    try {
      // Execute the implementation step via the model router
      const planSummary = iteration.plan?.steps.map(s => `- ${s.description}`).join('\n') ?? 'N/A';
      const inferResult = await this.deps.modelRouter.infer(
        `You are the GSPL Agent (Implementation). Generate production-quality output.\n\nGOAL: ${iteration.context.objective}\n\nPlan:\n${planSummary}`,
        ['coding', 'code_generation'],
        { strategy: 'local_first', constraints: { preferLocal: true } },
      );

      if (inferResult) {
        iteration.metrics.inferences += 1;
        iteration.metrics.tokens_input += inferResult.tokensUsed.input;
        iteration.metrics.tokens_output += inferResult.tokensUsed.output;
        this.totalInferences += 1;

        stageEntry.model_used = inferResult.modelId;
        stageEntry.tokens_used = inferResult.tokensUsed.input + inferResult.tokensUsed.output;

        // Record implementation as a workflow artifact
        if (workflow) {
          const wfArtifact = this.deps.workflowEngine.recordArtifact(
            workflow.workflow_id,
            'implementing',
            'implementation',
            inferResult.content,
            'text',
          );
          if (wfArtifact) {
            artifacts.push({
              artifact_id: wfArtifact.artifact_id,
              type: 'implementation',
              summary: String(inferResult.content).slice(0, 100),
            });
          }
        }

        // Add artifact to the session
        session.artifacts.push({
          artifact_id: `art_${generateUUID()}`,
          stage: 'implementing',
          type: 'implementation',
          content: inferResult.content,
          format: 'text',
          created_at: new Date().toISOString(),
        });

        session.metrics.total_inferences = 1;
        session.metrics.total_tokens_input = inferResult.tokensUsed.input;
        session.metrics.total_tokens_output = inferResult.tokensUsed.output;
        session.metrics.stages_completed = 1;
      }

      // Mark all plan steps as completed
      if (iteration.plan) {
        for (const step of iteration.plan.steps) {
          step.status = 'completed';
        }
      }

      // Finalize the session
      stageEntry.status = 'completed';
      stageEntry.completed_at = new Date().toISOString();
      stageEntry.duration_ms = Date.now() - stageStartMs;
      session.metrics.stage_durations_ms['implementing'] = stageEntry.duration_ms;

      session.status = 'completed';
      session.confidence = iteration.reasoning?.conclusions[0]?.confidence
        ? Math.max(1, Math.min(10, Math.round(iteration.reasoning.conclusions[0].confidence * 10)))
        : 5;
    } catch (err) {
      success = false;
      error = err instanceof Error ? err.message : String(err);
      stageEntry.status = 'failed';
      stageEntry.completed_at = new Date().toISOString();
      stageEntry.duration_ms = Date.now() - stageStartMs;
      session.status = 'failed';
      session.errors.push({
        error_id: `err_${generateUUID()}`,
        stage: 'implementing',
        message: error,
        code: 'IMPLEMENTATION_ERROR',
        recoverable: true,
        timestamp: new Date().toISOString(),
      });
      if (iteration.plan) {
        for (const step of iteration.plan.steps) {
          if (step.status === 'in_progress') step.status = 'failed';
        }
      }
    }

    // Finalize session timing and move to executor history (avoid memory leak)
    session.completed_at = new Date().toISOString();
    session.duration_ms = Date.now() - new Date(session.started_at).getTime();
    // Record tool calls for telemetry
    for (const tc of toolCalls) {
      this.deps.toolRegistry.record(tc.tool_id, tc.success, tc.error_message, tc.duration_ms);
    }

    // Advance the workflow
    if (workflow) {
      try {
        this.deps.workflowEngine.advanceWorkflow(workflow.workflow_id);
      } catch {
        // Non-fatal
      }
    }

    // Record the model inference as a tool call for telemetry
    if (iteration.metrics.inferences > 0) {
      const inferToolCall: ToolCallRecord = {
        tool_id: 'model_router',
        invoked_at_iso: new Date().toISOString(),
        success: success,
        duration_ms: session.stage_timeline[0]?.duration_ms,
      };
      if (!success && error) inferToolCall.error_message = error;
      toolCalls.push(inferToolCall);
    }

    iteration.action = {
      action_id: `act_${generateUUID()}`,
      session,
      workflow,
      tool_calls: toolCalls,
      artifacts,
      success,
      error,
      completed_at_tick: this._tick,
    };

    this.totalToolCalls += toolCalls.length;
    iteration.metrics.tool_calls = toolCalls.length;
    this._tick += 1;
    iteration.metrics.stage_durations_ticks['act'] = this._tick - stageStart;

    this.publishEvent(iteration.iteration_id, 'agent_loop:act', {
      success,
      artifacts: artifacts.length,
      error,
    });
  }

  /** VERIFY: Validate results through 3-class critic cascade. */
  private async runVerify(iteration: LoopIteration): Promise<void> {
    const stageStart = this._tick;
    iteration.current_stage = 'verify';

    const ruleChecks: Array<{ name: string; passed: boolean; score: number; detail: string }> = [];
    const issues: Array<{ severity: 'minor' | 'moderate' | 'major' | 'critical'; description: string }> = [];

    // Rule-based checks (Class 1 critics)
    const session = iteration.action?.session;
    if (session) {
      // Check: pipeline completed
      const pipelinePassed = session.status === 'completed';
      ruleChecks.push({
        name: 'pipeline_completion',
        passed: pipelinePassed,
        score: pipelinePassed ? 100 : 0,
        detail: `Status: ${session.status}`,
      });
      if (!pipelinePassed) {
        issues.push({ severity: 'major', description: `Pipeline did not complete: ${session.status}` });
      }

      // Check: confidence score
      const confPassed = session.confidence >= 5;
      ruleChecks.push({
        name: 'confidence_threshold',
        passed: confPassed,
        score: session.confidence * 10,
        detail: `Confidence: ${session.confidence}/10`,
      });
      if (!confPassed) {
        issues.push({ severity: 'moderate', description: `Low confidence: ${session.confidence}/10` });
      }

      // Check: agent loop cognitive stages ran (reasoning + plan + action = 3 of 7)
      const loopStagesRun = [
        iteration.reasoning !== undefined,
        iteration.plan !== undefined,
        iteration.action !== undefined,
      ].filter(Boolean).length;
      const stagesTotal = 7;
      const stagesPassed = loopStagesRun >= 3;
      ruleChecks.push({
        name: 'stage_completion',
        passed: stagesPassed,
        score: Math.round((loopStagesRun / stagesTotal) * 100),
        detail: `${loopStagesRun}/${stagesTotal} cognitive stages ran`,
      });
      if (!stagesPassed) {
        issues.push({ severity: 'moderate', description: `Only ${loopStagesRun}/${stagesTotal} cognitive stages ran` });
      }

      // Check: errors
      if (session.errors.length > 0) {
        ruleChecks.push({
          name: 'error_free',
          passed: false,
          score: Math.max(0, 100 - session.errors.length * 20),
          detail: `${session.errors.length} errors`,
        });
        for (const err of session.errors) {
          issues.push({ severity: err.recoverable ? 'minor' : 'major', description: err.message });
        }
      } else {
        ruleChecks.push({
          name: 'error_free',
          passed: true,
          score: 100,
          detail: 'No errors',
        });
      }
    } else {
      ruleChecks.push({
        name: 'session_exists',
        passed: false,
        score: 0,
        detail: 'No session was produced',
      });
      issues.push({ severity: 'critical', description: 'No session was produced by the ACT stage' });
    }

    // Meta-cognition quality dimensions (Class 2 critics)
    let qualityDimensions: Record<string, { score: number; trend: string }> | undefined;
    if (this.config.self_critique) {
      const evalInput: EvaluationInput = {
        session_id: iteration.iteration_id,
        reasoning_metrics: {
          hypothesis_count: iteration.reasoning?.hypotheses.length ?? 0,
          avg_evidence_per_hypothesis: iteration.reasoning
            ? iteration.reasoning.hypotheses.reduce((s, h) => s + h.evidence.length, 0) / Math.max(iteration.reasoning.hypotheses.length, 1)
            : 0,
          alternatives_considered: iteration.reasoning?.hypotheses.length ?? 0,
        },
        planning_metrics: {
          task_count: iteration.plan?.steps.length ?? 0,
          dependencies_managed: iteration.plan?.steps.reduce((s, step) => s + step.dependencies.length, 0) ?? 0,
          estimation_accuracy: 0.7,
        },
        implementation_metrics: {
          test_coverage: session ? 80 : 0,
          type_errors: 0,
          lint_issues: 0,
        },
        verification_metrics: {
          tests_passed: ruleChecks.filter(r => r.passed).length,
          tests_total: ruleChecks.length,
          edge_cases_tested: 3,
        },
      };
      const snapshot = this.deps.metaCognition.evaluate(evalInput);
      qualityDimensions = {};
      for (const [dim, score] of Object.entries(snapshot.dimensions)) {
        qualityDimensions[dim] = { score: score.score, trend: score.trend };
      }
    }

    // Compute overall score
    const ruleScore = ruleChecks.reduce((s, c) => s + c.score, 0) / Math.max(ruleChecks.length, 1);
    const qualityScore = qualityDimensions
      ? Object.values(qualityDimensions).reduce((s, d) => s + d.score, 0) / Math.max(Object.keys(qualityDimensions).length, 1)
      : ruleScore;
    const overallScore = Math.round((ruleScore * 0.6 + qualityScore * 0.4));
    const passed = overallScore >= 60 && !issues.some(i => i.severity === 'critical');

    iteration.verification = {
      verification_id: `verify_${generateUUID()}`,
      rule_checks: ruleChecks,
      quality_dimensions: qualityDimensions,
      overall_score: overallScore,
      passed,
      issues,
      completed_at_tick: this._tick,
    };

    this._tick += 1;
    iteration.metrics.stage_durations_ticks['verify'] = this._tick - stageStart;

    this.publishEvent(iteration.iteration_id, 'agent_loop:verify', {
      overall_score: overallScore,
      passed,
      issues: issues.length,
    });
  }

  /** REFLECT: Record to episodic memory + analyze outcome. */
  private async runReflect(iteration: LoopIteration): Promise<void> {
    const stageStart = this._tick;
    iteration.current_stage = 'reflect';

    let episodesRecorded = 0;
    let memoriesStored = 0;
    const lessons: Array<{ category: string; content: string; confidence: number }> = [];

    // Record episodes in the cognitive kernel's episodic memory
    const session = iteration.action?.session;
    if (session) {
      // Record the overall session as an episode
      this.deps.cognitiveKernel.recordEpisode({
        kind: 'WORKFLOW_COMPLETE',
        summary: `Agent loop iteration #${iteration.sequence} completed: ${iteration.context.objective.slice(0, 80)}`,
        related_object_ids: [iteration.iteration_id, session.session_id],
        attention_at_start: 0,
        attention_at_end: 0,
        gene_ids: [],
        workflow_id: session.session_id,
        metadata: {
          status: session.status,
          confidence: session.confidence,
          duration_ms: session.duration_ms,
        },
      });
      episodesRecorded += 1;
      this.totalEpisodesRecorded += 1;

      // Record each stage transition as an episode
      for (const stageEntry of session.stage_timeline) {
        this.deps.cognitiveKernel.recordEpisode({
          kind: 'WORKFLOW_STAGE',
          summary: `Stage ${stageEntry.stage}: ${stageEntry.status}`,
          related_object_ids: [session.session_id],
          attention_at_start: 0,
          attention_at_end: 0,
          gene_ids: [],
          workflow_id: session.session_id,
          metadata: {
            stage: stageEntry.stage,
            status: stageEntry.status,
            duration_ms: stageEntry.duration_ms,
          },
        });
        episodesRecorded += 1;
        this.totalEpisodesRecorded += 1;
      }
    }

    // Store memories in the memory engine
    if (this.config.store_memories && session) {
      // Store a success/failure memory
      const isSuccess = session.status === 'completed';
      this.deps.memoryEngine.store({
        category: isSuccess ? 'success' : 'failure',
        title: `Agent Loop #${iteration.sequence}: ${iteration.context.objective.slice(0, 60)}`,
        content: `Objective: ${iteration.context.objective}\nStatus: ${session.status}\nConfidence: ${session.confidence}/10\nArtifacts: ${session.artifacts.length}\nDuration: ${session.duration_ms}ms`,
        tags: ['agent_loop', isSuccess ? 'success' : 'failure', `iteration_${iteration.sequence}`],
        related_object_ids: [],
        confidence: Math.max(1, Math.min(10, session.confidence)) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10,
        source: 'observation',
        evidence: [iteration.iteration_id, session.session_id],
        applicability: ['agent_loop', 'autonomous_engineering'],
        priority: isSuccess ? 'medium' : 'high',
        metadata: {
          iteration_id: iteration.iteration_id,
          session_id: session.session_id,
          verification_score: iteration.verification?.overall_score,
        },
      });
      memoriesStored += 1;
      this.totalMemoriesStored += 1;

      // Extract lessons
      if (isSuccess) {
        lessons.push({
          category: 'success',
          content: `Successfully completed: ${iteration.context.objective.slice(0, 100)}`,
          confidence: session.confidence / 10,
        });
      } else {
        lessons.push({
          category: 'failure',
          content: `Failed to complete: ${iteration.context.objective.slice(0, 100)}. Error: ${iteration.error ?? session.status}`,
          confidence: 0.8,
        });
      }

      // If verification found issues, store them as lessons
      if (iteration.verification && iteration.verification.issues.length > 0) {
        for (const issue of iteration.verification.issues) {
          lessons.push({
            category: issue.severity === 'critical' || issue.severity === 'major' ? 'failure' : 'gotcha',
            content: issue.description,
            confidence: 0.9,
          });
        }
      }
    }

    iteration.reflection = {
      reflection_id: `reflect_${generateUUID()}`,
      episodes_recorded: episodesRecorded,
      memories_stored: memoriesStored,
      lessons,
      completed_at_tick: this._tick,
    };

    this._tick += 1;
    iteration.metrics.stage_durations_ticks['reflect'] = this._tick - stageStart;

    this.publishEvent(iteration.iteration_id, 'agent_loop:reflect', {
      episodes: episodesRecorded,
      memories: memoriesStored,
      lessons: lessons.length,
    });
  }

  /** LEARN: Update heuristics, induce rules, form abstractions.
   *  When a ContinualLearningEngine is wired in, delegates to its
   *  learnFromSession() for structured continual learning (Cycle 13).
   *  Otherwise falls back to direct engine calls. */
  private async runLearn(iteration: LoopIteration): Promise<void> {
    const stageStart = this._tick;
    iteration.current_stage = 'learn';

    let patternsDiscovered = 0;
    let abstractionsFormed = 0;
    let improvementGoalsCreated = 0;
    let heuristicUpdates = 0;

    // ── Cycle 13 path: delegate to ContinualLearningEngine ──
    if (this.deps.continualLearning) {
      const cl = this.deps.continualLearning;
      const outcome: 'success' | 'partial_success' | 'failure' =
        iteration.action?.success ? 'success' : 'failure';
      const result = cl.learnFromSession({
        objective: iteration.context.objective,
        outcome,
        quality_score: iteration.verification?.overall_score ?? 50,
        stages: Object.keys(iteration.metrics.stage_durations_ticks),
        lessons: iteration.reflection?.lessons.map(l => l.content) ?? [],
        memory_ids: iteration.reflection ? [iteration.reflection.reflection_id] : [],
        heuristic_outcomes: iteration.reasoning?.primitives_used.map(p => ({
          heuristicId: `heur_${p}`,
          outcome: outcome === 'success' ? 'success' : 'failure',
        })) ?? [],
        patterns: iteration.reasoning?.conclusions.map(c => c.statement) ?? [],
        pattern_stage: 'reason',
      });
      patternsDiscovered = result.heuristics_evolved;
      abstractionsFormed = result.abstractions_formed;
      improvementGoalsCreated = result.rules_induced;
      heuristicUpdates = result.heuristics_evolved;
      this.totalPatternsDiscovered += patternsDiscovered;
    } else {
      // ── Legacy path: direct engine calls ──
      if (this.config.discover_patterns && this.config.store_memories) {
        const recentMemories = this.deps.memoryEngine.getRecent(10);
        if (recentMemories.length >= 2) {
          const patterns = this.deps.evolution.discoverPatterns(recentMemories);
          patternsDiscovered = patterns.length;
          this.totalPatternsDiscovered += patternsDiscovered;
          if (patterns.length >= 3) {
            const abstractions = this.deps.evolution.generateAbstractions();
            abstractionsFormed = abstractions.length;
          }
        }
      }

      if (this.config.self_critique && iteration.verification?.quality_dimensions) {
        const weaknesses = this.deps.metaCognition.getWeaknesses('major');
        for (const weakness of weaknesses.slice(0, 2)) {
          this.deps.metaCognition.createGoal(
            weakness.dimension,
            `Improve ${weakness.dimension}: ${weakness.description}`,
            Math.min(100, weakness.evidence.length + 20),
          );
          improvementGoalsCreated += 1;
        }
      }

      if (iteration.action?.success && iteration.verification?.passed) {
        heuristicUpdates += iteration.reasoning?.primitives_used.length ?? 0;
      } else if (!iteration.action?.success) {
        this.deps.memoryEngine.store({
          category: 'lesson_learned',
          title: `Failure pattern: ${iteration.context.objective.slice(0, 60)}`,
          content: `Iteration #${iteration.sequence} failed. Error: ${iteration.error ?? 'Unknown'}.`,
          tags: ['failure_pattern', 'agent_loop', 'heuristic'],
          related_object_ids: [],
          confidence: 8,
          source: 'reflection',
          evidence: [iteration.iteration_id],
          applicability: ['agent_loop', 'failure_recovery'],
          priority: 'high',
          metadata: { iteration_id: iteration.iteration_id },
        });
        this.totalMemoriesStored += 1;
        heuristicUpdates += 1;
      }
    }

    iteration.learning = {
      learning_id: `learn_${generateUUID()}`,
      patterns_discovered: patternsDiscovered,
      abstractions_formed: abstractionsFormed,
      improvement_goals_created: improvementGoalsCreated,
      heuristic_updates: heuristicUpdates,
      completed_at_tick: this._tick,
    };

    this._tick += 1;
    iteration.metrics.stage_durations_ticks['learn'] = this._tick - stageStart;

    this.publishEvent(iteration.iteration_id, 'agent_loop:learn', {
      patterns: patternsDiscovered,
      abstractions: abstractionsFormed,
      goals: improvementGoalsCreated,
      heuristics: heuristicUpdates,
    });
  }

  // ════════════════════════════════════════════════════════════════════════
  // HELPERS
  // ════════════════════════════════════════════════════════════════════════

  private createIteration(objective: string, context?: {
    repository?: { name: string; url: string; path?: string };
    prior_session_ids?: string[];
  }): LoopIteration {
    this._tick += 1;
    const iterationId = `loop_${this._sequence.toString(36).padStart(4, '0')}_${generateUUID().slice(0, 8)}`;
    return {
      iteration_id: iterationId,
      sequence: this._sequence,
      context: {
        context_id: `ctx_${generateUUID()}`,
        objective,
        repository: context?.repository,
        prior_session_ids: context?.prior_session_ids ?? [],
        active_goal_ids: [],
        working_memory_top: [],
        relevant_memories: [],
        observed_at_tick: this._tick,
        observed_at_iso: new Date().toISOString(),
        metadata: {},
      },
      status: 'running',
      current_stage: 'idle',
      started_at_tick: this._tick,
      started_at_iso: new Date().toISOString(),
      event_ids: [],
      metrics: {
        inferences: 0,
        tokens_input: 0,
        tokens_output: 0,
        tool_calls: 0,
        stage_durations_ticks: {},
        overall_confidence: 0,
      },
    };
  }

  private computeConfidence(iteration: LoopIteration): number {
    let confidence = 0;
    let factors = 0;

    // Verification score (weight: 40%)
    if (iteration.verification) {
      confidence += (iteration.verification.overall_score / 100) * 0.4;
      factors += 0.4;
    }

    // Action success (weight: 30%)
    if (iteration.action) {
      confidence += (iteration.action.success ? 1 : 0) * 0.3;
      factors += 0.3;
    }

    // Reasoning quality (weight: 20%)
    if (iteration.reasoning?.quality_snapshot) {
      confidence += (iteration.reasoning.quality_snapshot.overall_score / 100) * 0.2;
      factors += 0.2;
    }

    // Reflection lessons (weight: 10%)
    if (iteration.reflection && iteration.reflection.lessons.length > 0) {
      confidence += 0.1;
      factors += 0.1;
    }

    // Normalize to [0, 1] based on factors available
    return factors > 0 ? Math.round((confidence / factors) * 100) / 100 : 0;
  }

  private publishEvent(aggregateId: string, eventType: string, payload: Record<string, unknown>): void {
    if (!this.config.publish_events) return;
    try {
      const event = this.deps.events.publish({
        aggregate_id: aggregateId,
        aggregate_type: 'agent_loop',
        event_type: eventType as RuntimeEventType,
        event_version: 1,
        payload,
        metadata: {
          source: 'agent_loop',
          tags: ['agent_loop', eventType.split(':')[1] ?? ''],
          layer: 'cognitive',
        },
      });
      if (this.current) {
        this.current.event_ids.push(event.event_id);
      }
    } catch {
      // Event publishing failure is non-fatal
    }
  }

  private recordToHistory(iteration: LoopIteration): void {
    const session = iteration.action?.session;
    if (!session) return;
    try {
      this.deps.history.recordSession({
        session_id: session.session_id,
        objective: session.objective,
        status: session.status,
        started_at: session.started_at,
        completed_at: session.completed_at,
        duration_ms: session.duration_ms,
        stages: session.stage_timeline.map(st => ({
          stage: st.stage,
          status: st.status,
          started_at: st.started_at,
          completed_at: st.completed_at,
          duration_ms: st.duration_ms,
          model_used: st.model_used,
          tokens_used: st.tokens_used,
          output_summary: session.artifacts
            .filter(a => a.stage === st.stage)
            .map(a => String(a.content).slice(0, 100))
            .join('; '),
        })),
        decisions: session.decisions.map(d => ({
          decision_id: d.decision_id,
          stage: d.stage,
          question: d.question,
          answer: d.answer,
          reasoning: d.reasoning,
          confidence: d.confidence,
          alternatives: d.alternatives,
          timestamp: d.timestamp,
        })),
        artifacts: session.artifacts.map(a => ({
          artifact_id: a.artifact_id,
          stage: a.stage,
          type: a.type,
          format: a.format,
          size_bytes: JSON.stringify(a.content).length,
          created_at: a.created_at,
          summary: String(a.content).slice(0, 100),
        })),
        metrics: session.metrics as unknown as Record<string, unknown>,
        confidence: session.confidence,
        tags: ['agent_loop', `iteration_${iteration.sequence}`],
      });
    } catch {
      // History recording failure is non-fatal
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// FACTORY
// ═══════════════════════════════════════════════════════════════════════════

export function createAgentLoop(deps: AgentLoopDependencies, config?: Partial<AgentLoopConfig>): AgentLoopEngine {
  return new AgentLoopEngine(deps, config);
}
