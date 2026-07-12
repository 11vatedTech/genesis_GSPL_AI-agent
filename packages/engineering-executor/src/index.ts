/**
 * GSPL ENGINEERING EXECUTOR — AUTONOMOUS ENGINEERING SESSION ORCHESTRATOR
 */

import { generateUUID } from '@genesis/core-types';
import type { EventSourcingEngine, RuntimeEventType } from '@genesis/event-sourcing';
import type { ObservabilityEngine } from '@genesis/observability';
import type { WorkflowEngine } from '@genesis/workflow-engine';
import type { TaskGraphEngine } from '@genesis/task-graph';
import type { SimulationEngine, RiskAssessment } from '@genesis/simulation-engine';
import type { RepositoryIntelligenceEngine } from '@genesis/repository-intelligence';
import type { EngineeringPhysicsEngine, EngineeringMetrics } from '@genesis/engineering-physics';
import type { MemoryEngine } from '@genesis/memory-engine';
import type { ReasoningEngine } from '@genesis/reasoning-engine';
import type { ResearchEngine } from '@genesis/research-engine';
import type { PlanningEngine } from '@genesis/planning-engine';
import type { ArchitectureEngine } from '@genesis/architecture-engine';
import type { ModelRouter, InferResult } from '@genesis/model-router';
import type { WorkspaceManager } from '@genesis/workspace';
import type { Configuration, TraceSummary, MaximalStepResult, SECError } from '@genesis/runtime-core';
import { runMaximalStep, NullInvariantHost } from '@genesis/runtime-core';

export type SessionStatus = 'preparing' | 'perceiving' | 'understanding' | 'researching' | 'reasoning' | 'planning' | 'architecting' | 'simulating' | 'implementing' | 'verifying' | 'reflecting' | 'learning' | 'completed' | 'failed' | 'cancelled';

export interface EngineeringSession {
  session_id: string; objective: string; repository?: { name: string; url: string; path?: string };
  status: SessionStatus; current_stage: string;
  perception?: string; understanding?: UnderstandingResult; research?: ResearchResult;
  reasoning?: ReasoningChain[]; plan?: ExecutionPlan; architecture?: ArchitectureDesign;
  simulation?: SimulationResult; implementation?: ImplementationResult;
  verification?: VerificationResult; reflection?: string; learning?: LearningResult;
  decisions: SessionDecision[]; code_changes: CodeChangeRecord[]; artifacts: SessionArtifact[];
  errors: SessionError[]; metrics: SessionMetrics; lessons: Lesson[]; confidence: number;
  started_at: string; completed_at?: string; duration_ms: number;
  event_ids: string[]; trace_id?: string; workspace_id?: string;
  stage_timeline: StageTimelineEntry[];
}

export interface UnderstandingResult { repo_structure: string; architecture_overview: string; key_modules: string[]; dependencies: string[]; constraints: string[]; patterns_detected: string[]; anti_patterns_detected: string[]; confidence: number; model_used: string; }
export interface ResearchResult { topic: string; findings: ResearchFinding[]; sources: ResearchSource[]; report: string; confidence: number; model_used: string; }
export interface ResearchFinding { statement: string; confidence: number; category: string; implications: string[]; }
export interface ResearchSource { title: string; relevance: number; verified: boolean; excerpt: string; }
export interface ReasoningChain { hypothesis: string; evidence: string[]; counter_arguments: string[]; conclusion: string; confidence: number; alternatives_considered: string[]; model_used: string; }
export interface ExecutionPlan { plan_id: string; phases: PlanPhase[]; total_estimated_minutes: number; risk_level: 'low' | 'medium' | 'high' | 'critical'; dependencies: string[]; success_criteria: string[]; model_used: string; }
export interface PlanPhase { name: string; description: string; estimated_minutes: number; deliverables: string[]; depends_on: string[]; }
export interface ArchitectureDesign { components: ArchitectureComponent[]; interfaces: ArchitectureInterface[]; data_flow: string[]; patterns: string[]; tradeoffs: string[]; decisions: string[]; model_used: string; }
export interface ArchitectureComponent { name: string; responsibility: string; dependencies: string[]; interfaces: string[]; }
export interface ArchitectureInterface { name: string; contract: string; consumers: string[]; providers: string[]; }
export interface SimulationResult { scenario: string; risk_assessment: RiskAssessment; predicted_outcomes: string[]; recommendations: string[]; confidence: number; model_used: string; }
export interface ImplementationResult { files_created: string[]; files_modified: string[]; lines_added: number; lines_removed: number; code_summary: string; model_used: string; }
export interface VerificationResult { compilation_passed: boolean; test_results: { passed: number; failed: number; skipped: number }; static_analysis_issues: number; architecture_violations: number; security_issues: number; performance_issues: number; quality_score: number; confidence_score: number; report: string; model_used: string; }
export interface LearningResult { patterns_identified: string[]; lessons_learned: string[]; reusable_knowledge: string[]; improvements_suggested: string[]; model_used: string; }
export interface SessionDecision { decision_id: string; stage: SessionStatus; question: string; answer: string; reasoning: string; confidence: number; alternatives: string[]; timestamp: string; }
export interface CodeChangeRecord { change_id: string; file_path: string; change_type: 'create' | 'modify' | 'delete' | 'rename'; description: string; reasoning: string; timestamp: string; }
export interface SessionArtifact { artifact_id: string; stage: SessionStatus; type: string; content: unknown; format: 'json' | 'text' | 'code' | 'gspl' | 'graph'; created_at: string; }
export interface SessionError { error_id: string; stage: SessionStatus; message: string; code: string; recoverable: boolean; timestamp: string; }
export interface SessionMetrics { total_inferences: number; total_tokens_input: number; total_tokens_output: number; stages_completed: number; stage_durations_ms: Record<string, number>; overall_confidence: number; }
export interface Lesson { lesson_id: string; stage: SessionStatus; category: 'success' | 'failure' | 'insight' | 'pattern' | 'warning'; content: string; applicability: string[]; confidence: number; }
export interface StageTimelineEntry { stage: string; started_at: string; completed_at?: string; duration_ms?: number; status: 'started' | 'completed' | 'failed' | 'skipped'; model_used?: string; tokens_used?: number; span_id?: string; }
export interface ExecutorConfig { autonomous: boolean; continuousLearning: boolean; selfCritique: boolean; requireApproval: boolean; maxRetries: number; inferenceTimeoutMs: number; defaultModel: string; architectModel: string; fastModel: string; reasonerModel: string; }
export const DEFAULT_EXECUTOR_CONFIG: ExecutorConfig = { autonomous: false, continuousLearning: true, selfCritique: true, requireApproval: false, maxRetries: 3, inferenceTimeoutMs: 300000, defaultModel: 'qwen2.5-coder:14b', architectModel: 'qwen2.5-coder:14b', fastModel: 'qwen2.5-coder:7b', reasonerModel: 'deepseek-r1:7b' };

export class EngineeringExecutor {
  readonly config: ExecutorConfig;
  private sessions = new Map<string, EngineeringSession>();
  private sessionHistory: EngineeringSession[] = [];
  private events!: EventSourcingEngine; private obs!: ObservabilityEngine;
  private modelRouter!: ModelRouter; private memoryEngine!: MemoryEngine;

  constructor(config: Partial<ExecutorConfig> = {}) { this.config = { ...DEFAULT_EXECUTOR_CONFIG, ...config }; }

  private workflows!: WorkflowEngine;
  private taskGraph!: TaskGraphEngine;
  private simulation!: SimulationEngine;
  private repoIntel!: RepositoryIntelligenceEngine;
  private physics!: EngineeringPhysicsEngine;
  private reasoning!: ReasoningEngine;
  private research!: ResearchEngine;
  private planning!: PlanningEngine;
  private architecture!: ArchitectureEngine;
  private workspace?: WorkspaceManager;

  initialize(deps: { events: EventSourcingEngine; obs: ObservabilityEngine; workflows: WorkflowEngine; taskGraph: TaskGraphEngine; simulation: SimulationEngine; repoIntel: RepositoryIntelligenceEngine; physics: EngineeringPhysicsEngine; memory: MemoryEngine; reasoning: ReasoningEngine; research: ResearchEngine; planning: PlanningEngine; architecture: ArchitectureEngine; modelRouter: ModelRouter; workspace?: WorkspaceManager; }): void {
    this.events = deps.events; this.obs = deps.obs; this.modelRouter = deps.modelRouter; this.memoryEngine = deps.memory;
    this.workflows = deps.workflows; this.taskGraph = deps.taskGraph; this.simulation = deps.simulation;
    this.repoIntel = deps.repoIntel; this.physics = deps.physics; this.reasoning = deps.reasoning;
    this.research = deps.research; this.planning = deps.planning; this.architecture = deps.architecture;
    this.workspace = deps.workspace;
  }

  createSession(objective: string, repository?: { name: string; url: string; path?: string }): EngineeringSession {
    const now = new Date().toISOString();
    const session: EngineeringSession = {
      session_id: 'eng_' + generateUUID(), objective, repository, status: 'preparing', current_stage: 'preparing',
      decisions: [], code_changes: [], artifacts: [], errors: [],
      metrics: { total_inferences: 0, total_tokens_input: 0, total_tokens_output: 0, stages_completed: 0, stage_durations_ms: {}, overall_confidence: 0 },
      lessons: [], confidence: 0, started_at: now, duration_ms: 0, event_ids: [], stage_timeline: [],
    };
    this.sessions.set(session.session_id, session);
    this.events.publish({ aggregate_id: session.session_id, aggregate_type: 'engineering_session', event_type: 'execution:started' as RuntimeEventType, event_version: 1, payload: { objective }, metadata: { source: 'executor', tags: ['session'], layer: 'execution' } });
    return session;
  }

  getSession(sessionId: string): EngineeringSession | undefined { return this.sessions.get(sessionId); }
  getSessionHistory(): EngineeringSession[] { return [...this.sessionHistory]; }

  async executePipeline(objective: string, context?: { repository?: { name: string; url: string; path?: string }; workspaceId?: string }): Promise<EngineeringSession> {
    const traceId = 'trace_' + generateUUID();
    const session = this.createSession(objective, context?.repository);
    session.trace_id = traceId; session.workspace_id = context?.workspaceId;
    const stages: SessionStatus[] = ['perceiving', 'understanding', 'researching', 'reasoning', 'planning', 'architecting', 'simulating', 'implementing', 'verifying', 'reflecting', 'learning'];
    let success = true;

    for (const stage of stages) {
      session.current_stage = stage; session.status = stage;
      const stageStart = Date.now();
      const span = this.obs.startSpan('pipeline.' + stage, { traceId, service: 'executor', attributes: { session_id: session.session_id } });
      const entry: StageTimelineEntry = { stage, started_at: new Date().toISOString(), status: 'started', span_id: span.span_id };
      session.stage_timeline.push(entry);

      try {
        const result = await this.modelRouter.infer(this.buildPrompt(stage, objective), this.getCapabilities(stage), { strategy: 'local_first', constraints: { preferLocal: true } });
        if (result) {
          session.metrics.total_inferences++;
          session.metrics.total_tokens_input += result.tokensUsed.input;
          session.metrics.total_tokens_output += result.tokensUsed.output;
          entry.model_used = result.modelId;
          if (stage === 'reasoning' && result.content) {
            session.decisions.push({ decision_id: 'dec_' + generateUUID(), stage: 'reasoning', question: 'Architecture decision for: ' + objective, answer: result.content.slice(0, 500), reasoning: 'Model inference', confidence: 0.8, alternatives: ['A', 'B'], timestamp: new Date().toISOString() });
          }
        }
        entry.status = 'completed';
        session.metrics.stages_completed++;
      } catch (err) {
        entry.status = 'failed';
        session.errors.push({ error_id: 'err_' + generateUUID(), stage, message: err instanceof Error ? err.message : String(err), code: 'STAGE_ERROR', recoverable: true, timestamp: new Date().toISOString() });
        success = false;
        if (!this.config.autonomous) break;
      }

      entry.completed_at = new Date().toISOString();
      entry.duration_ms = Date.now() - stageStart;
      session.metrics.stage_durations_ms[stage] = entry.duration_ms;
      this.obs.endSpan(span.span_id, entry.status === 'completed' ? 'ok' : 'error');
      this.events.publish({ aggregate_id: session.session_id, aggregate_type: 'engineering_session', event_type: 'execution:knowledge_applied' as RuntimeEventType, event_version: 1, payload: { stage, status: entry.status }, metadata: { source: 'executor', tags: ['pipeline', stage], layer: 'execution', correlation_id: traceId } });
    }

    session.status = success ? 'completed' : 'failed';
    session.completed_at = new Date().toISOString();
    session.duration_ms = Date.now() - new Date(session.started_at).getTime();
    session.confidence = Math.round(Math.min(10, (session.metrics.stages_completed / 11) * 10));
    if (this.config.continuousLearning && success) {
      session.lessons.push({ lesson_id: 'lesson_' + generateUUID(), stage: 'learning', category: 'insight', content: 'Completed: ' + objective.slice(0, 200), applicability: ['autonomous_engineering'], confidence: 8 });
    }

    this.sessionHistory.push(session);
    this.sessions.delete(session.session_id);
    this.events.publish({ aggregate_id: session.session_id, aggregate_type: 'engineering_session', event_type: 'execution:completed' as RuntimeEventType, event_version: 1, payload: { success, duration_ms: session.duration_ms }, metadata: { source: 'executor', tags: ['completed'], layer: 'execution', correlation_id: traceId } });
    return session;
  }

  private getCapabilities(stage: SessionStatus): string[] {
    const m: Record<string, string[]> = { perceiving: ['perception'], understanding: ['understanding'], researching: ['research'], reasoning: ['reasoning'], planning: ['planning'], architecting: ['architecture'], simulating: ['simulation'], implementing: ['coding'], verifying: ['verification'], reflecting: ['reasoning'], learning: ['learning'] };
    return m[stage] ?? ['reasoning'];
  }

  private buildPrompt(stage: SessionStatus, objective: string): string {
    const prompts: Record<string, string> = {
      perceiving: 'You are the GSPL Agent (Perception). Analyze this goal.\n\nGOAL: ' + objective + '\n\nWhat do you observe?',
      understanding: 'You are the GSPL Agent (Understanding). Deeply understand this.\n\nGOAL: ' + objective + '\n\nDescribe architecture, key modules, dependencies, and constraints.',
      researching: 'You are the GSPL Agent (Research). Research best practices.\n\nGOAL: ' + objective + '\n\nWhat technologies, patterns, and approaches are recommended?',
      reasoning: 'You are the GSPL Agent (Reasoning). Reason through architectural tradeoffs.\n\nGOAL: ' + objective + '\n\nAnalyze tradeoffs. Produce justified recommendations.',
      planning: 'You are the GSPL Agent (Planning). Create an implementation plan.\n\nGOAL: ' + objective + '\n\nBreak into specific tasks with dependencies and success criteria.',
      architecting: 'You are the GSPL Agent (Architecture). Design the system architecture.\n\nGOAL: ' + objective + '\n\nDefine components, interfaces, data flow, and patterns.',
      simulating: 'You are the GSPL Agent (Simulation). Simulate the proposed solution.\n\nGOAL: ' + objective + '\n\nPredict outcomes, identify risks, validate assumptions.',
      implementing: 'You are the GSPL Agent (Implementation). Generate production-quality code.\n\nGOAL: ' + objective + '\n\nWrite complete, tested, documented code.',
      verifying: 'You are the GSPL Agent (Verification). Verify the implementation.\n\nGOAL: ' + objective + '\n\nCheck correctness, completeness, performance, security.',
      reflecting: 'You are the GSPL Self-Critique Engine. Evaluate this session.\n\nGOAL: ' + objective + '\n\nScore 1-10: Architecture, Correctness, Performance, Maintainability.',
      learning: 'You are the GSPL Agent (Learning). Extract reusable knowledge.\n\nGOAL: ' + objective + '\n\nWhat reusable patterns or insights should be preserved?',
    };
    return prompts[stage] ?? objective;
  }

  async ask(prompt: string, capabilities: string[] = ['reasoning']): Promise<string> {
    const result = await this.modelRouter.infer(prompt, capabilities, { strategy: 'local_first' });
    return result?.content ?? 'No response';
  }

  async reviewCode(code: string): Promise<string> {
    const result = await this.modelRouter.infer('Review this code. Score 1-10: Correctness, Architecture, Performance, Security, Style.\n\n' + code.slice(0, 8000), ['code_review'], { strategy: 'local_first' });
    return result?.content ?? 'Review unavailable';
  }

  async selfCritique(sessionId: string): Promise<string> {
    const session = this.sessions.get(sessionId);
    if (!session) return 'Session not found';
    const result = await this.modelRouter.infer('Critique session: ' + session.objective + ' Status: ' + session.status + ' Confidence: ' + session.confidence, ['reasoning'], { strategy: 'local_first' });
    return result?.content ?? 'Critique unavailable';
  }

  /** Cycle 6c: Execute a SEC Configuration through the seed expansion calculus runtime.
   *  Runs up to `maxSteps` maximal steps and returns the trace summary. */
  executeSECPipeline(
    config: Configuration<unknown, unknown, unknown>,
    opts?: { maxSteps?: number },
  ): { steps: number; terminal: boolean; summary: TraceSummary; errors: SECError[] } {
    const maxSteps = opts?.maxSteps ?? 10;
    const errors: SECError[] = [];
    let current = config;
    const steps: MaximalStepResult<unknown, unknown, unknown>[] = [];
    const host = new NullInvariantHost();

    for (let i = 0; i < maxSteps; i++) {
      const result = runMaximalStep(current, { host, evolutions: [] });
      steps.push(result);
      if (!result.ok) {
        errors.push(...result.errors);
        break;
      }
      current = result.configuration;
      if (result.terminal) break;
    }

    const lastStep = steps[steps.length - 1];
    const summary: TraceSummary = {
      start_generation: config.generation,
      end_generation: lastStep?.configuration.generation ?? config.generation,
      steps: steps.length,
      activations: steps.reduce((s, r) => s + r.transitions.filter(t => t.rule === 'E-ACTIVATE').length, 0),
      deactivations: steps.reduce((s, r) => s + r.transitions.filter(t => t.rule === 'E-DEACTIVATE').length, 0),
      expansions: steps.reduce((s, r) => s + r.transitions.filter(t => t.rule === 'E-EXPAND' || t.rule === 'E-PARALLEL').length, 0),
      evolutions: steps.reduce((s, r) => s + r.transitions.filter(t => t.rule === 'E-EVOLVE').length, 0),
      parallel: 0,
      invariants_violated: errors.length,
      energy_consumed: lastStep?.configuration.omega.energy_consumed ?? 0,
      terminal: lastStep?.terminal ?? false,
    };

    return { steps: steps.length, terminal: lastStep?.terminal ?? false, summary, errors };
  }

  renderSession(sessionId: string): string {
    const s = this.getSession(sessionId) ?? this.sessionHistory.find(sh => sh.session_id === sessionId);
    if (!s) return 'Session not found';
    let r = '\n== Engineering Session ==\n';
    r += 'Objective: ' + s.objective.slice(0, 80) + '\n';
    r += 'Status: ' + s.status + ' | Confidence: ' + s.confidence + '/10 | Duration: ' + s.duration_ms + 'ms\n';
    r += 'Stages: ' + s.metrics.stages_completed + ' | Inferences: ' + s.metrics.total_inferences + '\n';
    return r;
  }

  getStats(): Record<string, unknown> {
    return {
      active_sessions: this.sessions.size,
      completed_sessions: this.sessionHistory.length,
      total_inferences: this.sessionHistory.reduce((s, sh) => s + sh.metrics.total_inferences, 0),
    };
  }
}
