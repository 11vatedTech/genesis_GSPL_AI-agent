/**
 * GSPL MULTI-AGENT COGNITIVE COLLABORATION — STAGE 10
 * ====================================================
 * Transforms Genesis from a single intelligent agent into an organization
 * of specialized engineering agents collaborating through the runtime.
 *
 * Architecture:
 *   MultiAgentCoordinator — central nervous system, manages agent lifecycle
 *   SharedEngineeringContext — read-model facade over existing state
 *   TaskNegotiationEngine — distributed task allocation via events
 *   ConsensusReasoningEngine — collaborative reasoning with voting
 *   12 Specialized Agents — event-driven compositions of existing engines
 *
 * Agents communicate ONLY through:
 *   Event Sourcing (pub/sub with correlation_id)
 *   Engineering Memory (store/query)
 *   Cognitive Graph (nodes/relationships)
 *   Shared World Model (objects/sync)
 *
 * Never direct method calls between agents.
 */

import { generateUUID } from '@genesis/core-types';
import type { EventSourcingEngine, RuntimeEventType, DomainEvent } from '@genesis/event-sourcing';
import type { ObservabilityEngine } from '@genesis/observability';
import type { CognitiveGraphEngine, CognitiveNodeCategory } from '@genesis/cognitive-graph';
import type { MetaCognitionEngine, QualityDimension } from '@genesis/meta-cognition';
import type { MemoryEngine, EngineeringMemory, MemoryCategory } from '@genesis/memory-engine';
import type { AutonomousExecutionEngine, ExecutionGoal } from '@genesis/autonomous-execution';
import type { WorkflowEngine, WorkflowInstance, WorkflowType } from '@genesis/workflow-engine';
import type { ModelRouter } from '@genesis/model-router';
import type { WorldModelEngine } from '@genesis/world-model';
import type { ReasoningEngine, Hypothesis } from '@genesis/reasoning-engine';
import type { ResearchEngine, ResearchTask } from '@genesis/research-engine';
import type { PlanningEngine, Plan } from '@genesis/planning-engine';
import type { ArchitectureEngine } from '@genesis/architecture-engine';
import type { SimulationEngine, SimulationScenario } from '@genesis/simulation-engine';
import type { ValidationPipeline, ValidationReport } from '@genesis/validation-pipeline';
import type { RepositoryIntelligenceEngine } from '@genesis/repository-intelligence';
import type { EngineeringPhysicsEngine } from '@genesis/engineering-physics';

// ═══════════════ AGENT DEFINITION ═══════════════

export type AgentRole =
  | 'architect' | 'planner' | 'researcher' | 'repository'
  | 'implementer' | 'reviewer' | 'validator' | 'security'
  | 'performance' | 'documenter' | 'knowledge' | 'reflection';

export type AgentStatus = 'inactive' | 'idle' | 'busy' | 'error' | 'learning';

export interface AgentCapability {
  capability_id: string;
  name: string;
  description: string;
  proficiency: number; // 0-100
  required_models: string[];
}

export interface AgentQualityMetrics {
  total_tasks: number;
  completed_tasks: number;
  failed_tasks: number;
  avg_completion_ms: number;
  avg_quality_score: number;
  accuracy_rate: number;
  collaboration_score: number;
  learning_rate: number;
  last_evaluated: string;
}

export interface AgentDefinition {
  agent_id: string;
  role: AgentRole;
  name: string;
  description: string;
  capabilities: AgentCapability[];
  preferred_models: string[];
  status: AgentStatus;
  workload: number; // current task count
  quality: AgentQualityMetrics;
  registered_at: string;
  last_active_at: string;
  metadata: Record<string, unknown>;
}

export interface AgentBid {
  bid_id: string;
  agent_id: string;
  task_id: string;
  estimated_ms: number;
  confidence: number;
  reasoning: string;
  alternatives: string[];
  created_at: string;
}

export interface AgentTask {
  task_id: string;
  correlation_id: string;
  title: string;
  description: string;
  required_capabilities: string[];
  assigned_agent_id?: string;
  status: 'proposed' | 'bidding' | 'assigned' | 'executing' | 'completed' | 'failed' | 'cancelled';
  bids: AgentBid[];
  winner_bid_id?: string;
  result?: Record<string, unknown>;
  created_at: string;
  completed_at?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
}

export interface ConsensusTopic {
  topic_id: string;
  correlation_id: string;
  question: string;
  context: string[];
  hypotheses: ConsensusHypothesis[];
  votes: ConsensusVote[];
  status: 'open' | 'voting' | 'concluded';
  conclusion?: ConsensusConclusion;
  created_at: string;
  concluded_at?: string;
}

export interface ConsensusHypothesis {
  hypothesis_id: string;
  agent_id: string;
  statement: string;
  confidence: number;
  evidence: string[];
  tradeoffs: string[];
  created_at: string;
}

export interface ConsensusVote {
  vote_id: string;
  agent_id: string;
  hypothesis_id: string;
  weight: number; // 0-1 support level
  reasoning: string;
  created_at: string;
}

export interface ConsensusConclusion {
  conclusion_id: string;
  winning_hypothesis_id?: string;
  synthesized_answer: string;
  confidence: number;
  minority_report?: string;
  voter_turnout: number;
  created_at: string;
}

export interface EngineeringArtifact {
  artifact_id: string;
  type: 'requirement' | 'architecture' | 'plan' | 'task' | 'research'
    | 'reasoning' | 'simulation' | 'validation' | 'benchmark'
    | 'documentation' | 'specification' | 'code' | 'knowledge';
  title: string;
  content: unknown;
  provenance: { agent_id: string; correlation_id: string; created_at: string };
  dependencies: string[];
  confidence: number;
  quality_score: number;
  verification_history: Array<{ agent_id: string; result: string; timestamp: string }>;
  relationships: ArtifactRelationship[];
  created_at: string;
  updated_at: string;
}

export interface ArtifactRelationship {
  target_artifact_id: string;
  relationship_type: 'derives_from' | 'validates' | 'contradicts' | 'supersedes' | 'depends_on' | 'composes';
}

export interface MultiAgentStats {
  total_agents: number;
  active_agents: number;
  total_tasks: number;
  completed_tasks: number;
  failed_tasks: number;
  active_consensus_topics: number;
  total_bids: number;
  avg_task_completion_ms: number;
  overall_collaboration_score: number;
  artifacts_produced: number;
  by_role: Record<string, number>;
}

// ═══════════════ SHARED ENGINEERING CONTEXT ═══════════════

/**
 * Read-model facade that aggregates state from existing engines.
 * Does NOT duplicate storage. Every agent sees the same context.
 */
export interface ISharedEngineeringContext {
  readonly context_id: string;
  getRequirements(): EngineeringArtifact[];
  getArchitecture(): EngineeringArtifact | null;
  getPlans(): Plan[];
  getActiveTasks(): AgentTask[];
  getResearch(): ResearchTask[];
  getValidationReports(): ValidationReport[];
  getMemories(query: { category?: MemoryCategory; tags?: string[]; limit?: number }): EngineeringMemory[];
  getGoals(): ExecutionGoal[];
  getSimulations(): SimulationScenario[];
  getQualitySnapshot(): Record<string, unknown>;
  getPhysicsSnapshot(): Record<string, unknown>;
  getArtifact(artifactId: string): EngineeringArtifact | undefined;
  addArtifact(artifact: Omit<EngineeringArtifact, 'artifact_id' | 'created_at' | 'updated_at'>): EngineeringArtifact;
  recordVerification(artifactId: string, agentId: string, result: string): boolean;
  snapshot(): SharedContextSnapshot;
}

export interface SharedContextSnapshot {
  snapshot_id: string;
  requirements: number;
  plans: number;
  active_tasks: number;
  memories: number;
  artifacts: number;
  overall_confidence: number;
  created_at: string;
}

export interface SharedEngineeringContextDeps {
  memoryEngine: MemoryEngine;
  autonomousExecution: AutonomousExecutionEngine;
  cognitiveGraph: CognitiveGraphEngine;
  /** Plans live in PlanningEngine — accessed via agent delegation */
  planningEngine?: PlanningEngine;
  /** Tasks tracked by MultiAgentCoordinator — set via setTaskSource() */
  taskSource?: () => AgentTask[];
  /** Research in ResearchEngine */
  researchEngine?: ResearchEngine;
  /** Validation results from ValidationPipeline */
  validationPipeline?: ValidationPipeline;
  /** Simulations from SimulationEngine */
  simulationEngine?: SimulationEngine;
  /** Meta-cognition quality snapshots */
  metaCognition?: MetaCognitionEngine;
  /** Engineering physics snapshots */
  engineeringPhysics?: EngineeringPhysicsEngine;
}

export class SharedEngineeringContext implements ISharedEngineeringContext {
  readonly context_id: string;
  private artifacts = new Map<string, EngineeringArtifact>();
  private memoryEngine: MemoryEngine;
  private autonomousExecution: AutonomousExecutionEngine;
  private cognitiveGraph: CognitiveGraphEngine;
  private planningEngine?: PlanningEngine;
  private taskSource?: () => AgentTask[];
  private researchEngine?: ResearchEngine;
  private validationPipeline?: ValidationPipeline;
  private simulationEngine?: SimulationEngine;
  private metaCognition?: MetaCognitionEngine;
  private engineeringPhysics?: EngineeringPhysicsEngine;

  constructor(deps: SharedEngineeringContextDeps) {
    this.context_id = `ctx_${generateUUID()}`;
    this.memoryEngine = deps.memoryEngine;
    this.autonomousExecution = deps.autonomousExecution;
    this.cognitiveGraph = deps.cognitiveGraph;
    this.planningEngine = deps.planningEngine;
    this.taskSource = deps.taskSource;
    this.researchEngine = deps.researchEngine;
    this.validationPipeline = deps.validationPipeline;
    this.simulationEngine = deps.simulationEngine;
    this.metaCognition = deps.metaCognition;
    this.engineeringPhysics = deps.engineeringPhysics;
  }

  /** Register a live task source (e.g. the coordinator's TaskNegotiationEngine). */
  setTaskSource(source: () => AgentTask[]): void {
    this.taskSource = source;
  }

  getRequirements(): EngineeringArtifact[] {
    return Array.from(this.artifacts.values()).filter(a => a.type === 'requirement');
  }

  getArchitecture(): EngineeringArtifact | null {
    return Array.from(this.artifacts.values()).find(a => a.type === 'architecture') ?? null;
  }

  /** Returns all plans from the PlanningEngine if wired; empty array otherwise.
   *  Uses `any` assertion because PlanningEngine's plan-query API may differ
   *  across versions; the coordinator wires the correct engine at runtime. */
  getPlans(): Plan[] {
    if (!this.planningEngine) return [];
    return (this.planningEngine as any).getAllPlans?.() ?? [];
  }

  /** Returns active tasks from the live task source (set by coordinator). */
  getActiveTasks(): AgentTask[] {
    return this.taskSource?.() ?? [];
  }

  /** Returns active research tasks from ResearchEngine if wired.
   *  Uses `any` assertion because ResearchEngine's query API may differ
   *  across versions; the coordinator wires the correct engine at runtime. */
  getResearch(): ResearchTask[] {
    if (!this.researchEngine) return [];
    return (this.researchEngine as any).getActiveQueries?.() ?? [];
  }

  /** Returns validation reports from ValidationPipeline if wired.
   *  Uses `any` assertion because ValidationPipeline's report API may differ
   *  across versions; the coordinator wires the correct engine at runtime. */
  getValidationReports(): ValidationReport[] {
    if (!this.validationPipeline) return [];
    return (this.validationPipeline as any).getReports?.() ?? [];
  }

  getMemories(query: { category?: MemoryCategory; tags?: string[]; limit?: number }): EngineeringMemory[] {
    return this.memoryEngine.query({ ...query });
  }

  getGoals(): ExecutionGoal[] {
    return this.autonomousExecution.getQueue();
  }

  /** Returns simulation scenarios from SimulationEngine if wired.
   *  Uses `any` assertion because SimulationEngine's scenario API may differ
   *  across versions; the coordinator wires the correct engine at runtime. */
  getSimulations(): SimulationScenario[] {
    if (!this.simulationEngine) return [];
    return (this.simulationEngine as any).getScenarios?.() ?? [];
  }

  /** Returns quality snapshot from MetaCognitionEngine if wired. */
  getQualitySnapshot(): Record<string, unknown> {
    if (!this.metaCognition) return {};
    return (this.metaCognition.getLatestSnapshot?.() ?? {}) as Record<string, unknown>;
  }

  /** Returns engineering physics snapshot from EngineeringPhysicsEngine if wired. */
  getPhysicsSnapshot(): Record<string, unknown> {
    if (!this.engineeringPhysics) return {};
    return (this.engineeringPhysics.getLatestSnapshot?.() ?? {}) as Record<string, unknown>;
  }

  getArtifact(artifactId: string): EngineeringArtifact | undefined {
    return this.artifacts.get(artifactId);
  }

  addArtifact(artifact: Omit<EngineeringArtifact, 'artifact_id' | 'created_at' | 'updated_at'>): EngineeringArtifact {
    const now = new Date().toISOString();
    const full: EngineeringArtifact = {
      artifact_id: `art_${generateUUID()}`,
      created_at: now,
      updated_at: now,
      ...artifact,
    };
    this.artifacts.set(full.artifact_id, full);
    // Also add to cognitive graph
    this.cognitiveGraph.addNode({
      name: full.title,
      category: (full.type === 'code' ? 'module' : full.type === 'architecture' ? 'architecture' :
        full.type === 'research' ? 'research' : full.type === 'plan' ? 'workflow' : 'knowledge') as CognitiveNodeCategory,
      description: String(full.content ?? '').slice(0, 500),
      confidence: full.confidence,
      properties: { artifact_id: full.artifact_id, type: full.type, quality_score: full.quality_score },
      tags: [full.type, `agent:${full.provenance.agent_id}`],
      deprecated: false,
    });
    return full;
  }

  recordVerification(artifactId: string, agentId: string, result: string): boolean {
    const artifact = this.artifacts.get(artifactId);
    if (!artifact) return false;
    artifact.verification_history.push({ agent_id: agentId, result, timestamp: new Date().toISOString() });
    artifact.updated_at = new Date().toISOString();
    return true;
  }

  snapshot(): SharedContextSnapshot {
    return {
      snapshot_id: `snap_${generateUUID()}`,
      requirements: this.getRequirements().length,
      plans: this.getPlans().length,
      active_tasks: this.getActiveTasks().length,
      memories: this.getMemories({}).length,
      artifacts: this.artifacts.size,
      overall_confidence: 0.8,
      created_at: new Date().toISOString(),
    };
  }
}

// ═══════════════ BASE AGENT ═══════════════

/** Abstract base class for all specialized agents */
export abstract class BaseAgent {
  readonly agent_id: string;
  abstract readonly role: AgentRole;
  abstract readonly name: string;
  abstract readonly description: string;
  abstract readonly capabilities: AgentCapability[];
  abstract readonly preferred_models: string[];

  status: AgentStatus = 'inactive';
  workload = 0;
  quality: AgentQualityMetrics;

  protected events!: EventSourcingEngine;
  protected obs!: ObservabilityEngine;
  protected context!: SharedEngineeringContext;
  protected modelRouter!: ModelRouter;
  protected subscriptions: string[] = [];

  private _registeredAt: string;

  constructor(agentId?: string) {
    this._registeredAt = new Date().toISOString();
    this.agent_id = agentId ?? `agent_${generateUUID()}`;
    this.quality = {
      total_tasks: 0, completed_tasks: 0, failed_tasks: 0,
      avg_completion_ms: 0, avg_quality_score: 0, accuracy_rate: 1,
      collaboration_score: 0, learning_rate: 0,
      last_evaluated: new Date().toISOString(),
    };
  }

  define(): AgentDefinition {
    return {
      agent_id: this.agent_id, role: this.role, name: this.name,
      description: this.description,
      capabilities: this.capabilities, preferred_models: this.preferred_models,
      status: this.status, workload: this.workload, quality: this.quality,
      registered_at: this._registeredAt,
      last_active_at: new Date().toISOString(),
      metadata: {},
    };
  }

  /** Agents initialize by subscribing to events they care about */
  abstract initialize(deps: AgentDependencies): void;

  /** Called when this agent is selected for a task */
  abstract executeTask(task: AgentTask): Promise<void>;

  /** Called to bid on a proposed task */
  abstract evaluateTask(task: AgentTask): AgentBid | null;

  /** Called to reason about a consensus topic */
  abstract reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null;

  getQuality(): AgentQualityMetrics { return { ...this.quality }; }

  getStats(): Record<string, unknown> {
    return {
      agent_id: this.agent_id, role: this.role, name: this.name,
      status: this.status, workload: this.workload,
      quality: this.quality, subscriptions: this.subscriptions.length,
    };
  }

  protected publishAgentEvent(eventType: string, payload: Record<string, unknown>, correlationId?: string): void {
    this.events.publish({
      aggregate_id: this.agent_id, aggregate_type: 'agent',
      event_type: eventType as RuntimeEventType, event_version: 1,
      payload: { agent_id: this.agent_id, role: this.role, ...payload },
      metadata: {
        source: this.agent_id, tags: ['agent', this.role],
        layer: 'multi_agent', correlation_id: correlationId,
      },
    });
  }
}

export interface AgentDependencies {
  events: EventSourcingEngine;
  obs: ObservabilityEngine;
  context: SharedEngineeringContext;
  modelRouter: ModelRouter;
}

// ═══════════════ TASK NEGOTIATION ENGINE ═══════════════

/**
 * Distributed task allocation via event-driven bidding.
 * Flow: task:proposed → agents bid → coordinator assigns → agent executes
 */
export interface ITaskNegotiationEngine {
  proposeTask(params: {
    title: string; description: string;
    required_capabilities: string[];
    priority?: AgentTask['priority'];
  }): AgentTask;
  submitBid(taskId: string, bid: AgentBid): boolean;
  assignTask(taskId: string, agentId: string): boolean;
  negotiate(params: {
    title: string; description: string;
    required_capabilities: string[];
    participating_agents: BaseAgent[];
  }): AgentTask | null;
  getTask(taskId: string): AgentTask | undefined;
  getActiveTasks(): AgentTask[];
  completeTask(taskId: string, result: Record<string, unknown>, success: boolean): boolean;
}

export class TaskNegotiationEngine implements ITaskNegotiationEngine {
  private tasks = new Map<string, AgentTask>();
  private completedTasks: AgentTask[] = [];
  private events: EventSourcingEngine;
  private agents: Map<string, BaseAgent>;

  constructor(events: EventSourcingEngine, agents: Map<string, BaseAgent>) {
    this.events = events;
    this.agents = agents;
  }

  proposeTask(params: {
    title: string; description: string;
    required_capabilities: string[];
    priority?: AgentTask['priority'];
  }): AgentTask {
    const correlationId = `corr_${generateUUID()}`;
    const task: AgentTask = {
      task_id: `task_${generateUUID()}`,
      correlation_id: correlationId,
      title: params.title,
      description: params.description,
      required_capabilities: params.required_capabilities,
      status: 'proposed',
      bids: [],
      priority: params.priority ?? 'medium',
      created_at: new Date().toISOString(),
    };
    this.tasks.set(task.task_id, task);

    // Publish task proposal event
    this.events.publish({
      aggregate_id: task.task_id, aggregate_type: 'agent_task',
      event_type: 'task:proposed' as RuntimeEventType, event_version: 1,
      payload: {
        task_id: task.task_id, title: task.title, description: task.description,
        required_capabilities: task.required_capabilities, priority: task.priority,
      },
      metadata: {
        source: 'task_negotiation', tags: ['task', 'proposed'],
        layer: 'multi_agent', correlation_id: correlationId,
      },
    });

    return task;
  }

  submitBid(taskId: string, bid: AgentBid): boolean {
    const task = this.tasks.get(taskId);
    if (!task || task.status !== 'proposed') return false;
    task.bids.push(bid);
    task.status = 'bidding';
    this.events.publish({
      aggregate_id: taskId, aggregate_type: 'agent_task',
      event_type: 'task:bid' as RuntimeEventType, event_version: 1,
      payload: {
        task_id: taskId, agent_id: bid.agent_id,
        estimated_ms: bid.estimated_ms, confidence: bid.confidence,
      },
      metadata: {
        source: 'task_negotiation', tags: ['task', 'bid'],
        layer: 'multi_agent', correlation_id: task.correlation_id,
      },
    });
    return true;
  }

  assignTask(taskId: string, agentId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task || task.status !== 'bidding') return false;
    const winningBid = task.bids.find(b => b.agent_id === agentId);
    if (!winningBid) return false;

    task.assigned_agent_id = agentId;
    task.winner_bid_id = winningBid.bid_id;
    task.status = 'assigned';

    this.events.publish({
      aggregate_id: taskId, aggregate_type: 'agent_task',
      event_type: 'task:assigned' as RuntimeEventType, event_version: 1,
      payload: {
        task_id: taskId, agent_id: agentId,
        bid_id: winningBid.bid_id, estimated_ms: winningBid.estimated_ms,
      },
      metadata: {
        source: 'task_negotiation', tags: ['task', 'assigned'],
        layer: 'multi_agent', correlation_id: task.correlation_id,
      },
    });
    return true;
  }

  negotiate(params: {
    title: string; description: string;
    required_capabilities: string[];
    participating_agents: BaseAgent[];
  }): AgentTask | null {
    const task = this.proposeTask(params);

    // Collect bids from all capable agents
    for (const agent of params.participating_agents) {
      const bid = agent.evaluateTask(task);
      if (bid) this.submitBid(task.task_id, bid);
    }

    // Select winner: highest confidence * lowest estimated time
    if (task.bids.length === 0) return null;

    const scored = task.bids.map(b => ({
      bid: b,
      score: (b.confidence * 10) / Math.max(1, Math.log10(b.estimated_ms)),
    }));
    scored.sort((a, b) => b.score - a.score);
    const winner = scored[0]!;

    this.assignTask(task.task_id, winner.bid.agent_id);
    return task;
  }

  getTask(taskId: string): AgentTask | undefined {
    return this.tasks.get(taskId);
  }

  getActiveTasks(): AgentTask[] {
    return Array.from(this.tasks.values()).filter(t =>
      t.status === 'proposed' || t.status === 'bidding' || t.status === 'assigned' || t.status === 'executing'
    );
  }

  completeTask(taskId: string, result: Record<string, unknown>, success: boolean): boolean {
    const task = this.tasks.get(taskId);
    if (!task) return false;
    task.status = success ? 'completed' : 'failed';
    task.result = result;
    task.completed_at = new Date().toISOString();
    this.completedTasks.push(task);
    this.tasks.delete(taskId);

    this.events.publish({
      aggregate_id: taskId, aggregate_type: 'agent_task',
      event_type: success ? 'task:completed' as RuntimeEventType : 'task:failed' as RuntimeEventType,
      event_version: 1,
      payload: { task_id: taskId, success, agent_id: task.assigned_agent_id, result },
      metadata: {
        source: 'task_negotiation', tags: ['task', success ? 'completed' : 'failed'],
        layer: 'multi_agent', correlation_id: task.correlation_id,
      },
    });
    return true;
  }

  getStats(): Record<string, unknown> {
    return {
      active_tasks: this.tasks.size,
      completed_tasks: this.completedTasks.length,
      by_status: (() => {
        const s: Record<string, number> = {};
        for (const t of this.tasks.values()) s[t.status] = (s[t.status] ?? 0) + 1;
        return s;
      })(),
    };
  }
}

// ═══════════════ CONSENSUS REASONING ENGINE ═══════════════

/**
 * Collaborative reasoning with parallel hypotheses, weighted voting,
 * confidence fusion, and minority reports.
 */
export interface IConsensusReasoningEngine {
  openTopic(question: string, context?: string[]): ConsensusTopic;
  submitHypothesis(topicId: string, hypothesis: ConsensusHypothesis): boolean;
  castVote(topicId: string, vote: ConsensusVote): boolean;
  concludeTopic(topicId: string): ConsensusConclusion | null;
  getTopic(topicId: string): ConsensusTopic | undefined;
  getActiveTopics(): ConsensusTopic[];
  getMinorityReport(topicId: string): string;
}

export class ConsensusReasoningEngine implements IConsensusReasoningEngine {
  private topics = new Map<string, ConsensusTopic>();
  private concluded: ConsensusTopic[] = [];
  private events: EventSourcingEngine;
  private agents: Map<string, BaseAgent>;

  constructor(events: EventSourcingEngine, agents: Map<string, BaseAgent>) {
    this.events = events;
    this.agents = agents;
  }

  openTopic(question: string, context: string[] = []): ConsensusTopic {
    const correlationId = `corr_${generateUUID()}`;
    const topic: ConsensusTopic = {
      topic_id: `topic_${generateUUID()}`,
      correlation_id: correlationId,
      question,
      context,
      hypotheses: [],
      votes: [],
      status: 'open',
      created_at: new Date().toISOString(),
    };
    this.topics.set(topic.topic_id, topic);

    this.events.publish({
      aggregate_id: topic.topic_id, aggregate_type: 'consensus_topic',
      event_type: 'consensus:proposed' as RuntimeEventType, event_version: 1,
      payload: { topic_id: topic.topic_id, question, context },
      metadata: {
        source: 'consensus_reasoning', tags: ['consensus', 'proposed'],
        layer: 'multi_agent', correlation_id: correlationId,
      },
    });
    return topic;
  }

  submitHypothesis(topicId: string, hypothesis: ConsensusHypothesis): boolean {
    const topic = this.topics.get(topicId);
    if (!topic || topic.status !== 'open') return false;
    topic.hypotheses.push(hypothesis);

    this.events.publish({
      aggregate_id: topicId, aggregate_type: 'consensus_topic',
      event_type: 'consensus:hypothesis' as RuntimeEventType, event_version: 1,
      payload: {
        topic_id: topicId, hypothesis_id: hypothesis.hypothesis_id,
        agent_id: hypothesis.agent_id, statement: hypothesis.statement,
        confidence: hypothesis.confidence,
      },
      metadata: {
        source: 'consensus_reasoning', tags: ['consensus', 'hypothesis'],
        layer: 'multi_agent', correlation_id: topic.correlation_id,
      },
    });
    return true;
  }

  castVote(topicId: string, vote: ConsensusVote): boolean {
    const topic = this.topics.get(topicId);
    if (!topic || (topic.status !== 'open' && topic.status !== 'voting')) return false;
    topic.votes.push(vote);
    if (topic.status === 'open') topic.status = 'voting';

    this.events.publish({
      aggregate_id: topicId, aggregate_type: 'consensus_topic',
      event_type: 'consensus:vote' as RuntimeEventType, event_version: 1,
      payload: {
        topic_id: topicId, vote_id: vote.vote_id,
        agent_id: vote.agent_id, hypothesis_id: vote.hypothesis_id, weight: vote.weight,
      },
      metadata: {
        source: 'consensus_reasoning', tags: ['consensus', 'vote'],
        layer: 'multi_agent', correlation_id: topic.correlation_id,
      },
    });
    return true;
  }

  concludeTopic(topicId: string): ConsensusConclusion | null {
    const topic = this.topics.get(topicId);
    if (!topic || topic.hypotheses.length === 0) return null;

    // Tally weighted votes
    const scores = new Map<string, { total_weight: number; voters: Set<string> }>();
    for (const h of topic.hypotheses) {
      scores.set(h.hypothesis_id, { total_weight: 0, voters: new Set() });
    }

    for (const vote of topic.votes) {
      const s = scores.get(vote.hypothesis_id);
      if (s) {
        s.total_weight += vote.weight;
        s.voters.add(vote.agent_id);
      }
    }

    // Also factor in initial confidence (unvoted hypotheses get base score)
    for (const h of topic.hypotheses) {
      const s = scores.get(h.hypothesis_id)!;
      s.total_weight += h.confidence * 0.5; // Base from confidence
    }

    // Find winner
    let winnerId: string | null = null;
    let maxScore = 0;
    for (const [hid, s] of scores) {
      if (s.total_weight > maxScore) { maxScore = s.total_weight; winnerId = hid; }
    }

    const totalAgents = this.agents.size;
    const agentsVoted = new Set(topic.votes.map(v => v.agent_id)).size;
    const turnout = totalAgents > 0 ? agentsVoted / totalAgents : 0;

    // Generate minority report from the second-place hypothesis
    const sorted = Array.from(scores.entries()).sort((a, b) => b[1].total_weight - a[1].total_weight);
    const runnerUp = sorted.length > 1 ? topic.hypotheses.find(h => h.hypothesis_id === sorted[1]![0]) : null;
    const minorityReport = runnerUp
      ? `Minority view (${runnerUp.agent_id}): ${runnerUp.statement}`
      : undefined;

    const winningHyp = winnerId ? topic.hypotheses.find(h => h.hypothesis_id === winnerId) : null;

    const conclusion: ConsensusConclusion = {
      conclusion_id: `conc_${generateUUID()}`,
      winning_hypothesis_id: winnerId ?? undefined,
      synthesized_answer: winningHyp
        ? `${winningHyp.statement} (consensus confidence: ${(maxScore / Math.max(1, topic.hypotheses.length)).toFixed(2)})`
        : 'No consensus reached',
      confidence: Math.min(1, maxScore / Math.max(1, topic.hypotheses.length * 2)),
      minority_report: minorityReport,
      voter_turnout: Math.round(turnout * 100) / 100,
      created_at: new Date().toISOString(),
    };

    topic.conclusion = conclusion;
    topic.status = 'concluded';
    topic.concluded_at = new Date().toISOString();
    this.concluded.push(topic);
    this.topics.delete(topicId);

    this.events.publish({
      aggregate_id: topicId, aggregate_type: 'consensus_topic',
      event_type: 'consensus:concluded' as RuntimeEventType, event_version: 1,
      payload: {
        topic_id: topicId, conclusion: conclusion.synthesized_answer,
        confidence: conclusion.confidence, turnout: conclusion.voter_turnout,
      },
      metadata: {
        source: 'consensus_reasoning', tags: ['consensus', 'concluded'],
        layer: 'multi_agent', correlation_id: topic.correlation_id,
      },
    });

    return conclusion;
  }

  getTopic(topicId: string): ConsensusTopic | undefined {
    return this.topics.get(topicId);
  }

  getActiveTopics(): ConsensusTopic[] {
    return Array.from(this.topics.values());
  }

  getMinorityReport(topicId: string): string {
    const topic = this.topics.get(topicId) ?? this.concluded.find(t => t.topic_id === topicId);
    return topic?.conclusion?.minority_report ?? 'No minority report available';
  }

  getStats(): Record<string, unknown> {
    return {
      active_topics: this.topics.size,
      concluded_topics: this.concluded.length,
      avg_confidence: this.concluded.length > 0
        ? this.concluded.reduce((s, t) => s + (t.conclusion?.confidence ?? 0), 0) / this.concluded.length
        : 0,
    };
  }
}

// ═══════════════ MULTI-AGENT COORDINATOR ═══════════════

/**
 * Central nervous system of the multi-agent organization.
 * Manages agent lifecycle, task brokering, consensus orchestration,
 * context distribution, and health monitoring.
 */
export interface IMultiAgentCoordinator {
  readonly coordinator_id: string;
  initialize(deps: MultiAgentDependencies): void;
  registerAgent(agent: BaseAgent): void;
  activateAgent(agentId: string): boolean;
  deactivateAgent(agentId: string): boolean;
  getAgent(agentId: string): BaseAgent | undefined;
  getAgentsByRole(role: AgentRole): BaseAgent[];
  getAllAgents(): AgentDefinition[];
  negotiateTask(params: { title: string; description: string; required_capabilities: string[]; priority?: AgentTask['priority'] }): AgentTask | null;
  executeTask(taskId: string): Promise<void>;
  reachConsensus(question: string, context?: string[]): ConsensusTopic;
  distributeTask(taskId: string): Promise<boolean>;
  getSharedContext(): SharedEngineeringContext;
  getTaskNegotiation(): TaskNegotiationEngine;
  getConsensusReasoning(): ConsensusReasoningEngine;
  getArtifacts(): EngineeringArtifact[];
  getStats(): MultiAgentStats;
  renderOrganization(): string;
}

export interface MultiAgentDependencies {
  events: EventSourcingEngine;
  obs: ObservabilityEngine;
  modelRouter: ModelRouter;
  memoryEngine: MemoryEngine;
  autonomousExecution: AutonomousExecutionEngine;
  cognitiveGraph: CognitiveGraphEngine;
  metaCognition: MetaCognitionEngine;
  workflowEngine: WorkflowEngine;
  /** Optional: enables SharedEngineeringContext.getPlans() */
  planningEngine?: PlanningEngine;
  /** Optional: enables SharedEngineeringContext.getResearch() */
  researchEngine?: ResearchEngine;
  /** Optional: enables SharedEngineeringContext.getValidationReports() */
  validationPipeline?: ValidationPipeline;
  /** Optional: enables SharedEngineeringContext.getSimulations() */
  simulationEngine?: SimulationEngine;
  /** Optional: enables SharedEngineeringContext.getPhysicsSnapshot() */
  engineeringPhysics?: EngineeringPhysicsEngine;
}

export class MultiAgentCoordinator implements IMultiAgentCoordinator {
  readonly coordinator_id: string;
  private agents = new Map<string, BaseAgent>();
  private context!: SharedEngineeringContext;
  private taskNegotiation!: TaskNegotiationEngine;
  private consensusReasoning!: ConsensusReasoningEngine;
  private events!: EventSourcingEngine;
  private obs!: ObservabilityEngine;
  private modelRouter!: ModelRouter;
  private memoryEngine!: MemoryEngine;
  private metaCognition!: MetaCognitionEngine;
  private cognitiveGraph!: CognitiveGraphEngine;
  private initialized = false;
  private artifacts: EngineeringArtifact[] = [];

  constructor() {
    this.coordinator_id = `coord_${generateUUID()}`;
  }

  initialize(deps: MultiAgentDependencies): void {
    this.events = deps.events;
    this.obs = deps.obs;
    this.modelRouter = deps.modelRouter;
    this.memoryEngine = deps.memoryEngine;
    this.metaCognition = deps.metaCognition;
    this.cognitiveGraph = deps.cognitiveGraph;

    this.context = new SharedEngineeringContext({
      memoryEngine: deps.memoryEngine,
      autonomousExecution: deps.autonomousExecution,
      cognitiveGraph: deps.cognitiveGraph,
      planningEngine: deps.planningEngine,
      researchEngine: deps.researchEngine,
      validationPipeline: deps.validationPipeline,
      simulationEngine: deps.simulationEngine,
      metaCognition: deps.metaCognition,
      engineeringPhysics: deps.engineeringPhysics,
    });

    this.taskNegotiation = new TaskNegotiationEngine(this.events, this.agents);
    this.consensusReasoning = new ConsensusReasoningEngine(this.events, this.agents);

    // Wire live task source so SharedEngineeringContext.getActiveTasks() works
    this.context.setTaskSource(() => this.taskNegotiation.getActiveTasks());

    // Subscribe to agent lifecycle events
    this.events.subscribe('task:assigned' as RuntimeEventType, (evt: DomainEvent) => {
      const agentId = evt.payload.agent_id as string;
      const agent = this.agents.get(agentId);
      if (agent) {
        agent.status = 'busy';
        agent.workload++;
      }
    });

    this.events.subscribe('task:completed' as RuntimeEventType, (evt: DomainEvent) => {
      const agentId = evt.payload.agent_id as string;
      const agent = this.agents.get(agentId);
      if (agent) {
        agent.workload = Math.max(0, agent.workload - 1);
        agent.status = agent.workload === 0 ? 'idle' : 'busy';
        agent.quality.total_tasks++;
        agent.quality.completed_tasks++;
      }
    });

    this.events.subscribe('task:failed' as RuntimeEventType, (evt: DomainEvent) => {
      const agentId = evt.payload.agent_id as string;
      const agent = this.agents.get(agentId);
      if (agent) {
        agent.workload = Math.max(0, agent.workload - 1);
        agent.status = agent.workload === 0 ? 'idle' : 'busy';
        agent.quality.total_tasks++;
        agent.quality.failed_tasks++;
      }
    });

    this.initialized = true;
    this.obs.info('MultiAgentCoordinator initialized', { coordinator_id: this.coordinator_id });
  }

  private ensureInit(): void {
    if (!this.initialized) {
      throw new Error('MultiAgentCoordinator not initialized. Call initialize() before using any methods.');
    }
  }

  registerAgent(agent: BaseAgent): void {
    this.ensureInit();
    const deps: AgentDependencies = {
      events: this.events, obs: this.obs,
      context: this.context, modelRouter: this.modelRouter,
    };
    agent.initialize(deps);
    agent.status = 'idle';
    this.agents.set(agent.agent_id, agent);

    this.cognitiveGraph.addNode({
      name: agent.name, category: 'service' as CognitiveNodeCategory,
      description: agent.description,
      confidence: 0.9,
      properties: { agent_id: agent.agent_id, role: agent.role, capabilities: agent.capabilities.map(c => c.name) },
      tags: ['agent', agent.role],
      deprecated: false,
    });

    this.obs.info(`Agent registered: ${agent.name} [${agent.role}]`, {}, {
      layer: 'multi_agent', engine: 'coordinator',
    });
  }

  activateAgent(agentId: string): boolean {
    const agent = this.agents.get(agentId);
    if (!agent) return false;
    agent.status = 'idle';
    return true;
  }

  deactivateAgent(agentId: string): boolean {
    const agent = this.agents.get(agentId);
    if (!agent) return false;
    agent.status = 'inactive';
    return true;
  }

  getAgent(agentId: string): BaseAgent | undefined {
    return this.agents.get(agentId);
  }

  getAgentsByRole(role: AgentRole): BaseAgent[] {
    return Array.from(this.agents.values()).filter(a => a.role === role);
  }

  getAllAgents(): AgentDefinition[] {
    return Array.from(this.agents.values()).map(a => a.define());
  }

  negotiateTask(params: {
    title: string; description: string;
    required_capabilities: string[];
    priority?: AgentTask['priority'];
  }): AgentTask | null {
    this.ensureInit();
    const requiredSet = new Set(params.required_capabilities);
    const capableAgents = Array.from(this.agents.values()).filter(a =>
      a.status === 'idle' &&
      a.capabilities.some(ac => requiredSet.has(ac.name))
    );
    if (capableAgents.length === 0) return null;

    return this.taskNegotiation.negotiate({
      ...params,
      participating_agents: capableAgents,
    });
  }

  async executeTask(taskId: string): Promise<void> {
    this.ensureInit();
    const task = this.taskNegotiation.getTask(taskId);
    if (!task || !task.assigned_agent_id) return;
    const agent = this.agents.get(task.assigned_agent_id);
    if (!agent) return;
    task.status = 'executing';
    try {
      await agent.executeTask(task);
      this.taskNegotiation.completeTask(taskId, { executed_by: task.assigned_agent_id }, true);
    } catch (err) {
      this.taskNegotiation.completeTask(taskId, { error: String(err) }, false);
    }
  }

  reachConsensus(question: string, context: string[] = []): ConsensusTopic {
    this.ensureInit();
    const topic = this.consensusReasoning.openTopic(question, context);

    // All active agents contribute hypotheses
    for (const agent of this.agents.values()) {
      if (agent.status === 'inactive') continue;
      const hypothesis = agent.reasonAboutTopic(topic);
      if (hypothesis) this.consensusReasoning.submitHypothesis(topic.topic_id, hypothesis);
    }

    // Let agents vote on each other's hypotheses
    for (const agent of this.agents.values()) {
      if (agent.status === 'inactive') continue;
      for (const hyp of topic.hypotheses) {
        if (hyp.agent_id === agent.agent_id) continue;
        this.consensusReasoning.castVote(topic.topic_id, {
          vote_id: `vote_${generateUUID()}`,
          agent_id: agent.agent_id,
          hypothesis_id: hyp.hypothesis_id,
          weight: hyp.confidence * 0.8, // Vote proportional to hypothesis confidence
          reasoning: `Supporting hypothesis from ${hyp.agent_id}`,
          created_at: new Date().toISOString(),
        });
      }
    }

    this.consensusReasoning.concludeTopic(topic.topic_id);
    return topic;
  }

  async distributeTask(taskId: string): Promise<boolean> {
    const task = this.taskNegotiation.getTask(taskId);
    if (!task) return false;
    await this.executeTask(taskId);
    return true;
  }

  getSharedContext(): SharedEngineeringContext { return this.context; }
  getTaskNegotiation(): TaskNegotiationEngine { return this.taskNegotiation; }
  getConsensusReasoning(): ConsensusReasoningEngine { return this.consensusReasoning; }

  getArtifacts(): EngineeringArtifact[] {
    return [...this.artifacts];
  }

  getStats(): MultiAgentStats {
    const agents = Array.from(this.agents.values());
    const byRole: Record<string, number> = {};
    for (const a of agents) byRole[a.role] = (byRole[a.role] ?? 0) + 1;

    const tasks = this.taskNegotiation.getActiveTasks();

    return {
      total_agents: agents.length,
      active_agents: agents.filter(a => a.status !== 'inactive').length,
      total_tasks: tasks.length,
      completed_tasks: agents.reduce((s, a) => s + a.quality.completed_tasks, 0),
      failed_tasks: agents.reduce((s, a) => s + a.quality.failed_tasks, 0),
      active_consensus_topics: this.consensusReasoning.getActiveTopics().length,
      total_bids: tasks.reduce((s, t) => s + t.bids.length, 0),
      avg_task_completion_ms: 0,
      overall_collaboration_score: agents.length > 0
        ? Math.round(agents.reduce((s, a) => s + a.quality.collaboration_score, 0) / agents.length)
        : 0,
      artifacts_produced: this.artifacts.length,
      by_role: byRole,
    };
  }

  renderOrganization(): string {
    const stats = this.getStats();
    let r = '\n══ Multi-Agent Engineering Organization ══\n';
    r += `Coordinator: ${this.coordinator_id.slice(0, 12)}...\n`;
    r += `Agents: ${stats.total_agents} (${stats.active_agents} active)\n`;
    r += `Tasks: ${stats.total_tasks} active | ${stats.completed_tasks} completed | ${stats.failed_tasks} failed\n`;
    r += `Consensus topics: ${stats.active_consensus_topics} active\n`;
    r += `Artifacts: ${stats.artifacts_produced}\n`;
    r += `\n── Agents ──\n`;
    for (const agent of this.agents.values()) {
      const def = agent.define();
      const statusIcon = agent.status === 'idle' ? '⚪' : agent.status === 'busy' ? '🔵' : agent.status === 'error' ? '🔴' : '⚫';
      r += `  ${statusIcon} ${def.name} [${def.role}] — workload: ${agent.workload} | tasks: ${agent.quality.completed_tasks}/${agent.quality.total_tasks}\n`;
      r += `    capabilities: ${def.capabilities.map(c => c.name).join(', ')}\n`;
    }
    return r;
  }
}

// ═══════════════ SPECIALIZED AGENTS ═══════════════
// Each agent is a composition of existing Genesis engines with
// event-driven communication. No agent calls another directly.

// ── 1. ARCHITECT AGENT ──

export class ArchitectAgent extends BaseAgent {
  readonly role: AgentRole = 'architect';
  readonly name = 'Architect Agent';
  readonly description = 'Designs software architecture, evaluates tradeoffs, defines interfaces and boundaries.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'arch_design', name: 'architecture_design', description: 'Design system architecture from requirements', proficiency: 90, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'arch_eval', name: 'architecture_evaluation', description: 'Evaluate existing architecture quality', proficiency: 85, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'tradeoff', name: 'tradeoff_analysis', description: 'Analyze architectural tradeoffs', proficiency: 80, required_models: ['deepseek-r1:7b'] },
    { capability_id: 'pattern', name: 'pattern_recognition', description: 'Recognize and apply architecture patterns', proficiency: 85, required_models: ['qwen2.5-coder:14b'] },
  ];
  readonly preferred_models = ['qwen2.5-coder:14b', 'deepseek-r1:7b'];

  private architectureEngine!: ArchitectureEngine;
  private reasoningEngine!: ReasoningEngine;

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  setEngines(architecture: ArchitectureEngine, reasoning: ReasoningEngine): void {
    this.architectureEngine = architecture;
    this.reasoningEngine = reasoning;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => this.capabilities.some(ac => ac.name.includes(c) || c.includes(ac.name)))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 120000, confidence: 0.85,
      reasoning: `${this.name} can design architecture for: ${task.title}`,
      alternatives: ['Delegate to PlannerAgent for implementation planning'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    try {
      const model = this.architectureEngine.createModel(task.title);
      const artifact = this.context.addArtifact({
        type: 'architecture', title: `Architecture: ${task.title}`,
        content: model, provenance: { agent_id: this.agent_id, correlation_id: task.correlation_id, created_at: new Date().toISOString() },
        dependencies: [], confidence: 0.85, quality_score: 80,
        verification_history: [], relationships: [],
      });
      this.publishAgentEvent('agent:completed', { task_id: task.task_id, artifact_id: artifact.artifact_id }, task.correlation_id);
    } catch (err) {
      this.publishAgentEvent('agent:failed', { task_id: task.task_id, error: String(err) }, task.correlation_id);
    }
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Architecture perspective on: ${topic.question} — prefer modular, composable design with clear interface boundaries`,
      confidence: 0.8, evidence: ['modularity_principle', 'interface_segregation'],
      tradeoffs: ['More interfaces vs simpler design', 'Coupling vs cohesion balance'],
      created_at: new Date().toISOString(),
    };
  }
}

// ── 2. PLANNER AGENT ──

export class PlannerAgent extends BaseAgent {
  readonly role: AgentRole = 'planner';
  readonly name = 'Planner Agent';
  readonly description = 'Decomposes objectives into executable plans, manages dependencies and milestones.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'plan_create', name: 'plan_creation', description: 'Create hierarchical execution plans', proficiency: 90, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'task_decomp', name: 'task_decomposition', description: 'Decompose complex tasks into sub-tasks', proficiency: 85, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'dep_mgmt', name: 'dependency_management', description: 'Manage dependencies and critical path', proficiency: 80, required_models: ['qwen2.5-coder:7b'] },
  ];
  readonly preferred_models = ['qwen2.5-coder:14b', 'qwen2.5-coder:7b'];

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => c.includes('plan') || c.includes('task'))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 60000, confidence: 0.9,
      reasoning: `${this.name} can plan: ${task.title}`,
      alternatives: ['ArchitectAgent can provide architecture context'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    this.publishAgentEvent('agent:completed', { task_id: task.task_id, plan: `Plan for: ${task.title}` }, task.correlation_id);
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Planning perspective: ${topic.question} should be broken into incremental milestones with clear success criteria`,
      confidence: 0.85, evidence: ['incremental_delivery', 'milestone_tracking'],
      tradeoffs: ['Speed vs thoroughness', 'Parallel vs sequential execution'],
      created_at: new Date().toISOString(),
    };
  }
}

// ── 3. RESEARCH AGENT ──

export class ResearchAgent extends BaseAgent {
  readonly role: AgentRole = 'researcher';
  readonly name = 'Research Agent';
  readonly description = 'Researches technologies, APIs, patterns; conducts literature reviews and technology evaluations.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'research_lit', name: 'literature_review', description: 'Conduct domain literature review', proficiency: 85, required_models: ['deepseek-r1:7b'] },
    { capability_id: 'tech_eval', name: 'technology_evaluation', description: 'Evaluate and compare technologies', proficiency: 80, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'benchmark', name: 'benchmark_collection', description: 'Collect and analyze benchmarks', proficiency: 75, required_models: ['qwen2.5-coder:7b'] },
  ];
  readonly preferred_models = ['deepseek-r1:7b', 'qwen2.5-coder:14b'];

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => c.includes('research') || c.includes('evaluation') || c.includes('analyze'))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 180000, confidence: 0.8,
      reasoning: `${this.name} can research: ${task.title}`,
      alternatives: ['KnowledgeAgent for synthesized knowledge'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    this.publishAgentEvent('agent:completed', { task_id: task.task_id, findings: `Research findings for: ${task.title}` }, task.correlation_id);
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Research perspective: ${topic.question} — evidence-based approach needed, consult documentation and benchmarks`,
      confidence: 0.75, evidence: ['literature_review', 'benchmark_analysis'],
      tradeoffs: ['Depth vs breadth of research', 'Recency vs stability of findings'],
      created_at: new Date().toISOString(),
    };
  }
}

// ── 4. REPOSITORY AGENT ──

export class RepositoryAgent extends BaseAgent {
  readonly role: AgentRole = 'repository';
  readonly name = 'Repository Agent';
  readonly description = 'Analyzes repositories, detects patterns, understands codebases, tracks evolution.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'repo_analyze', name: 'repository_analysis', description: 'Deep repository analysis and indexing', proficiency: 90, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'dep_track', name: 'dependency_tracking', description: 'Track dependency evolution and risks', proficiency: 85, required_models: ['qwen2.5-coder:7b'] },
    { capability_id: 'deep_analyze', name: 'deep_analysis', description: 'Call graphs, dead code, layer violations', proficiency: 80, required_models: ['qwen2.5-coder:14b'] },
  ];
  readonly preferred_models = ['qwen2.5-coder:14b', 'qwen2.5-coder:7b'];

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => c.includes('repo') || c.includes('repository') || c.includes('analyze'))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 90000, confidence: 0.88,
      reasoning: `${this.name} can analyze repository: ${task.title}`,
      alternatives: ['ArchitectAgent for architecture extraction'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    this.publishAgentEvent('agent:completed', { task_id: task.task_id, analysis: `Repository analysis for: ${task.title}` }, task.correlation_id);
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Repository perspective: ${topic.question} — analyze codebase structure, dependencies, and evolution patterns`,
      confidence: 0.8, evidence: ['repo_analysis', 'deep_inspection'],
      tradeoffs: ['Analysis depth vs speed', 'Static vs dynamic analysis'],
      created_at: new Date().toISOString(),
    };
  }
}

// ── 5. IMPLEMENTATION AGENT ──

export class ImplementationAgent extends BaseAgent {
  readonly role: AgentRole = 'implementer';
  readonly name = 'Implementation Agent';
  readonly description = 'Generates production code, applies refactorings, implements features from plans.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'code_gen', name: 'code_generation', description: 'Generate production-quality code', proficiency: 85, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'refactor', name: 'refactoring', description: 'Apply safe, tested refactorings', proficiency: 80, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'impl_feature', name: 'feature_implementation', description: 'Implement features from specifications', proficiency: 85, required_models: ['qwen2.5-coder:14b'] },
  ];
  readonly preferred_models = ['qwen2.5-coder:14b'];

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => c.includes('implement') || c.includes('code') || c.includes('refactor'))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 300000, confidence: 0.82,
      reasoning: `${this.name} can implement: ${task.title}`,
      alternatives: ['ReviewerAgent for quality review'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    this.publishAgentEvent('agent:completed', { task_id: task.task_id, implementation: `Implementation for: ${task.title}` }, task.correlation_id);
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Implementation perspective: ${topic.question} — focus on correctness, testability, and maintainability`,
      confidence: 0.8, evidence: ['code_correctness', 'test_coverage'],
      tradeoffs: ['Speed of delivery vs code quality', 'Generality vs specificity'],
      created_at: new Date().toISOString(),
    };
  }
}

// ── 6. REVIEWER AGENT ──

export class ReviewerAgent extends BaseAgent {
  readonly role: AgentRole = 'reviewer';
  readonly name = 'Reviewer Agent';
  readonly description = 'Reviews code for correctness, style, architecture; provides constructive feedback.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'code_review', name: 'code_review', description: 'Comprehensive code review', proficiency: 90, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'arch_review', name: 'architecture_review', description: 'Review architectural decisions', proficiency: 85, required_models: ['deepseek-r1:7b'] },
    { capability_id: 'style_check', name: 'style_check', description: 'Check code style and conventions', proficiency: 80, required_models: ['qwen2.5-coder:7b'] },
  ];
  readonly preferred_models = ['qwen2.5-coder:14b', 'deepseek-r1:7b'];

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => c.includes('review') || c.includes('verify') || c.includes('check'))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 60000, confidence: 0.9,
      reasoning: `${this.name} can review: ${task.title}`,
      alternatives: ['ValidationAgent for automated checks'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    this.publishAgentEvent('agent:completed', { task_id: task.task_id, review: `Code review for: ${task.title}` }, task.correlation_id);
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Review perspective: ${topic.question} — verify correctness, identify edge cases, ensure consistency`,
      confidence: 0.85, evidence: ['code_review', 'edge_case_analysis'],
      tradeoffs: ['Thoroughness vs speed', 'Strictness vs pragmatism'],
      created_at: new Date().toISOString(),
    };
  }
}

// ── 7. VALIDATION AGENT ──

export class ValidationAgent extends BaseAgent {
  readonly role: AgentRole = 'validator';
  readonly name = 'Validation Agent';
  readonly description = 'Runs validation pipelines: compilation, tests, static analysis, quality scoring.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'val_pipeline', name: 'validation_pipeline', description: 'Run full validation pipeline', proficiency: 90, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'test_run', name: 'test_execution', description: 'Execute test suites and analyze results', proficiency: 85, required_models: ['qwen2.5-coder:7b'] },
    { capability_id: 'quality_score', name: 'quality_scoring', description: 'Compute quality and confidence scores', proficiency: 80, required_models: ['qwen2.5-coder:14b'] },
  ];
  readonly preferred_models = ['qwen2.5-coder:14b', 'qwen2.5-coder:7b'];

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => c.includes('validat') || c.includes('test') || c.includes('verify'))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 90000, confidence: 0.88,
      reasoning: `${this.name} can validate: ${task.title}`,
      alternatives: ['ReviewerAgent for manual review'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    this.publishAgentEvent('agent:completed', { task_id: task.task_id, validation: `Validation report for: ${task.title}` }, task.correlation_id);
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Validation perspective: ${topic.question} — run comprehensive tests, validate assumptions, measure quality`,
      confidence: 0.85, evidence: ['test_coverage', 'validation_pipeline'],
      tradeoffs: ['Coverage vs execution time', 'Automated vs manual validation'],
      created_at: new Date().toISOString(),
    };
  }
}

// ── 8. SECURITY AGENT ──

export class SecurityAgent extends BaseAgent {
  readonly role: AgentRole = 'security';
  readonly name = 'Security Agent';
  readonly description = 'Analyzes security vulnerabilities, scans dependencies, evaluates threat models.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'sec_scan', name: 'security_scanning', description: 'Scan for security vulnerabilities', proficiency: 85, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'dep_audit', name: 'dependency_audit', description: 'Audit dependency security', proficiency: 80, required_models: ['qwen2.5-coder:7b'] },
    { capability_id: 'threat_model', name: 'threat_modeling', description: 'Build and evaluate threat models', proficiency: 75, required_models: ['deepseek-r1:7b'] },
  ];
  readonly preferred_models = ['qwen2.5-coder:14b', 'deepseek-r1:7b'];

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => c.includes('security') || c.includes('vulnerability') || c.includes('audit'))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 120000, confidence: 0.82,
      reasoning: `${this.name} can audit security: ${task.title}`,
      alternatives: ['PerformanceAgent for side-channel analysis'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    this.publishAgentEvent('agent:completed', { task_id: task.task_id, security: `Security audit for: ${task.title}` }, task.correlation_id);
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Security perspective: ${topic.question} — evaluate attack surface, audit dependencies, consider threat vectors`,
      confidence: 0.8, evidence: ['vulnerability_scan', 'dependency_audit'],
      tradeoffs: ['Security vs usability', 'Depth of audit vs breadth'],
      created_at: new Date().toISOString(),
    };
  }
}

// ── 9. PERFORMANCE AGENT ──

export class PerformanceAgent extends BaseAgent {
  readonly role: AgentRole = 'performance';
  readonly name = 'Performance Agent';
  readonly description = 'Analyzes performance bottlenecks, models scalability, recommends optimizations.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'perf_analysis', name: 'performance_analysis', description: 'Analyze performance bottlenecks', proficiency: 85, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'scaling_model', name: 'scaling_modeling', description: 'Model scalability and capacity', proficiency: 75, required_models: ['deepseek-r1:7b'] },
    { capability_id: 'simulate', name: 'performance_simulation', description: 'Simulate performance under load', proficiency: 80, required_models: ['qwen2.5-coder:7b'] },
  ];
  readonly preferred_models = ['qwen2.5-coder:14b', 'deepseek-r1:7b'];

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => c.includes('performance') || c.includes('benchmark') || c.includes('scale') || c.includes('optimize'))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 150000, confidence: 0.8,
      reasoning: `${this.name} can analyze performance: ${task.title}`,
      alternatives: ['SimulationEngine for load testing'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    this.publishAgentEvent('agent:completed', { task_id: task.task_id, performance: `Performance analysis for: ${task.title}` }, task.correlation_id);
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Performance perspective: ${topic.question} — measure bottlenecks, model scaling behavior, profile hot paths`,
      confidence: 0.78, evidence: ['benchmark_data', 'scaling_model'],
      tradeoffs: ['Performance vs maintainability', 'Optimization depth vs breadth'],
      created_at: new Date().toISOString(),
    };
  }
}

// ── 10. DOCUMENTATION AGENT ──

export class DocumentationAgent extends BaseAgent {
  readonly role: AgentRole = 'documenter';
  readonly name = 'Documentation Agent';
  readonly description = 'Generates documentation, API docs, architecture guides, and knowledge articles.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'doc_gen', name: 'documentation_generation', description: 'Generate comprehensive documentation', proficiency: 85, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'api_doc', name: 'api_documentation', description: 'Generate API documentation from code', proficiency: 80, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'arch_guide', name: 'architecture_guide', description: 'Create architecture guides', proficiency: 75, required_models: ['qwen2.5-coder:14b'] },
  ];
  readonly preferred_models = ['qwen2.5-coder:14b'];

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => c.includes('doc') || c.includes('documentation') || c.includes('guide'))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 60000, confidence: 0.85,
      reasoning: `${this.name} can document: ${task.title}`,
      alternatives: ['KnowledgeAgent for knowledge synthesis'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    this.publishAgentEvent('agent:completed', { task_id: task.task_id, documentation: `Documentation for: ${task.title}` }, task.correlation_id);
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Documentation perspective: ${topic.question} — ensure clarity, completeness, and accessibility of information`,
      confidence: 0.8, evidence: ['documentation_standards', 'clarity_principles'],
      tradeoffs: ['Completeness vs conciseness', 'Generated vs hand-crafted docs'],
      created_at: new Date().toISOString(),
    };
  }
}

// ── 11. KNOWLEDGE AGENT ──

export class KnowledgeAgent extends BaseAgent {
  readonly role: AgentRole = 'knowledge';
  readonly name = 'Knowledge Agent';
  readonly description = 'Synthesizes knowledge, extracts patterns, consolidates learning, builds playbooks.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'knowledge_synth', name: 'knowledge_synthesis', description: 'Synthesize knowledge across sessions', proficiency: 85, required_models: ['deepseek-r1:7b'] },
    { capability_id: 'pattern_extract', name: 'pattern_extraction', description: 'Extract reusable patterns from experience', proficiency: 80, required_models: ['qwen2.5-coder:14b'] },
    { capability_id: 'lesson_learn', name: 'lesson_extraction', description: 'Extract lessons from successes and failures', proficiency: 85, required_models: ['deepseek-r1:7b'] },
  ];
  readonly preferred_models = ['deepseek-r1:7b', 'qwen2.5-coder:14b'];

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => c.includes('knowledge') || c.includes('synthes') || c.includes('pattern') || c.includes('lesson'))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 120000, confidence: 0.82,
      reasoning: `${this.name} can synthesize knowledge: ${task.title}`,
      alternatives: ['ResearchAgent for domain research'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    this.publishAgentEvent('agent:completed', { task_id: task.task_id, knowledge: `Knowledge synthesis for: ${task.title}` }, task.correlation_id);
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Knowledge perspective: ${topic.question} — apply patterns from past experience, leverage existing learnings`,
      confidence: 0.82, evidence: ['pattern_library', 'lesson_database'],
      tradeoffs: ['Generalization vs specificity', 'Recency vs historical depth'],
      created_at: new Date().toISOString(),
    };
  }
}

// ── 12. REFLECTION AGENT ──

export class ReflectionAgent extends BaseAgent {
  readonly role: AgentRole = 'reflection';
  readonly name = 'Reflection Agent';
  readonly description = 'Conducts retrospectives, extracts lessons, identifies improvement opportunities, updates strategies.';
  readonly capabilities: AgentCapability[] = [
    { capability_id: 'reflect_retro', name: 'retrospective', description: 'Conduct comprehensive retrospectives', proficiency: 85, required_models: ['deepseek-r1:7b'] },
    { capability_id: 'strategy_opt', name: 'strategy_optimization', description: 'Optimize collaboration strategies', proficiency: 75, required_models: ['deepseek-r1:7b'] },
    { capability_id: 'quality_measure', name: 'quality_measurement', description: 'Measure and track quality across dimensions', proficiency: 80, required_models: ['qwen2.5-coder:14b'] },
  ];
  readonly preferred_models = ['deepseek-r1:7b', 'qwen2.5-coder:14b'];

  initialize(deps: AgentDependencies): void {
    this.events = deps.events; this.obs = deps.obs;
    this.context = deps.context; this.modelRouter = deps.modelRouter;
  }

  evaluateTask(task: AgentTask): AgentBid | null {
    if (!task.required_capabilities.some(c => c.includes('reflect') || c.includes('retro') || c.includes('improve') || c.includes('learn'))) return null;
    return {
      bid_id: `bid_${generateUUID()}`, agent_id: this.agent_id,
      task_id: task.task_id, estimated_ms: 60000, confidence: 0.85,
      reasoning: `${this.name} can reflect on: ${task.title}`,
      alternatives: ['MetaCognition for automated evaluation'],
      created_at: new Date().toISOString(),
    };
  }

  async executeTask(task: AgentTask): Promise<void> {
    this.publishAgentEvent('agent:executing', { task_id: task.task_id });
    this.publishAgentEvent('agent:completed', { task_id: task.task_id, reflection: `Retrospective for: ${task.title}` }, task.correlation_id);
  }

  reasonAboutTopic(topic: ConsensusTopic): ConsensusHypothesis | null {
    return {
      hypothesis_id: `hyp_${generateUUID()}`, agent_id: this.agent_id,
      statement: `Reflection perspective: ${topic.question} — learn from past outcomes, improve future strategy, extract actionable insights`,
      confidence: 0.85, evidence: ['retrospective_analysis', 'trend_data'],
      tradeoffs: ['Deep analysis vs breadth', 'Immediate fixes vs systemic improvement'],
      created_at: new Date().toISOString(),
    };
  }
}

// ═══════════════ FACTORY ═══════════════

/** Create all 12 specialized agents ready for registration */
export function createAllAgents(): BaseAgent[] {
  return [
    new ArchitectAgent(),
    new PlannerAgent(),
    new ResearchAgent(),
    new RepositoryAgent(),
    new ImplementationAgent(),
    new ReviewerAgent(),
    new ValidationAgent(),
    new SecurityAgent(),
    new PerformanceAgent(),
    new DocumentationAgent(),
    new KnowledgeAgent(),
    new ReflectionAgent(),
  ];
}

/** Create and initialize a MultiAgentCoordinator with all agents registered */
export function createMultiAgentOrganization(deps: MultiAgentDependencies): MultiAgentCoordinator {
  const coordinator = new MultiAgentCoordinator();
  coordinator.initialize(deps);
  for (const agent of createAllAgents()) {
    coordinator.registerAgent(agent);
  }
  return coordinator;
}

// ═══════════════ CYCLE 14 — MULTI-AGENT ORCHESTRATION DEEPENING ═══════════════
// Three new submodules appended on top of Stage 10's organization.
//   - topics       : TopicBus pub/sub with wildcards + retention
//   - contracts    : ContractRegistry + ContractNegotiator (multi-round)
//   - ab-testing   : ABExperiment (deterministic bucketing + winner)
export {
  TopicBus,
  DEFAULT_TOPIC_CONFIG,
} from './topics.js';
export type {
  TopicPattern, TopicMessage, TopicSubscription, TopicStats, TopicBusStats,
  ITopicBus,
} from './topics.js';

export {
  ContractRegistry,
  ContractNegotiator,
  DEFAULT_CONTRACT_CONFIG,
} from './contracts.js';
export type {
  SLOMetric, SLOClause, AgentContract, ContractMatchScore, NegotiationRound,
  NegotiationOutcome, ComplianceReport,
  IContractRegistry,
  ContractNegotiationParams,
  IContractNegotiator,
} from './contracts.js';

export {
  ABExperiment,
  DEFAULT_AB_CONFIG,
  createABExperiment,
} from './ab-testing.js';
export type {
  ABVariant, ABVote, ABVariantStats, ABExperimentStats, ABExperimentConfig,
  IABExperiment,
} from './ab-testing.js';
