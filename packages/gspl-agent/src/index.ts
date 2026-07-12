/**
 * GSPL AGENT — GENESIS V1 COGNITIVE ENGINEERING OS (STAGE 12)
 * ============================================================
 * The GSPL Agent composes all Genesis engines into a unified autonomous
 * engineering intelligence. Stage 12 adds the Genesis V1 continuous
 * operations layer — transforming Genesis from an autonomous engineering
 * platform into a persistently operating cognitive engineering OS.
 *
 * Stage 12 additions:
 *   - GenesisV1Engine: continuous operation, portfolio engineering,
 *     architecture governance, long-term learning, adaptive execution,
 *     research continuity, organizational memory, autonomous backlog,
 *     release intelligence, executive dashboard
 */

import { generateUUID } from '@genesis/core-types';
import type { GSPLObjectId } from '@genesis/core-types';

import { WorldModelEngine } from '@genesis/world-model';
import { RealityEngine } from '@genesis/reality-engine';
import { CognitiveRuntime, type ModelProvider } from '@genesis/cognitive-runtime';
import { ModelRouter } from '@genesis/model-router';
import { DecisionEngine } from '@genesis/decision-engine';
import { PlanningEngine } from '@genesis/planning-engine';
import { ArchitectureEngine } from '@genesis/architecture-engine';
import { MemoryEngine } from '@genesis/memory-engine';
import { ReasoningEngine } from '@genesis/reasoning-engine';
import { ResearchEngine } from '@genesis/research-engine';
import { RepositoryIntelligenceEngine } from '@genesis/repository-intelligence';
import { TaskGraphEngine } from '@genesis/task-graph';
import { SimulationEngine } from '@genesis/simulation-engine';
import { EngineeringPhysicsEngine } from '@genesis/engineering-physics';
import { EventSourcingEngine } from '@genesis/event-sourcing';
import { ObservabilityEngine } from '@genesis/observability';
import { WorkspaceManager } from '@genesis/workspace';
import { OllamaModelProvider, createOllamaProvider } from '@genesis/ollama-provider';
import {
  WorkflowEngine,
  ECOSYSTEM_UNDERSTAND_WORKFLOW,
  CROSS_PROJECT_KNOWLEDGE_WORKFLOW,
} from '@genesis/workflow-engine';
import {
  MultiAgentCoordinator,
  type MultiAgentStats,
  type AgentDefinition,
  type AgentTask,
  type ConsensusTopic,
  type EngineeringArtifact,
  type SharedContextSnapshot,
} from '@genesis/multi-agent';
import {
  EngineeringWorkspaceEngine,
  type EngineeringWorkspace,
  type EngineeringSessionContext,
  type EngineeringJournal,
  type CodeModification,
  type CodeReview,
  type PreGenerationReport,
  type WorkspaceStats,
  type WorkspaceConfig,
} from '@genesis/engineering-workspace';
import { GsplCompilerEngine } from '@genesis/gspl-compiler';
import { CognitiveKernel } from '@genesis/cognitive-kernel';
import { GsplReasoningEngine } from '@genesis/gspl-reasoning';
import { ToolRegistry } from '@genesis/tool-ecosystem';
import { WorldModelEvolutionEngine } from '@genesis/world-model-evolution';
import { ContinualLearningEngine } from '@genesis/continual-learning';
import {
  AgentLoopEngine,
  type LoopIteration,
  type AgentLoopStats,
} from '@genesis/agent-loop';

import {
  GenesisV1Engine,
  type GenesisV1Stats,
  type ExecutiveDashboard,
  type Organization,
  type PortfolioRepo,
  type ArchitectureHealthReport,
  type OrganizationalLearning,
  type OrganizationalMemory,
  type BacklogItem,
  type BacklogStats,
  type ReleasePlan,
  type ReleaseReadiness,
  type ReleaseJournal,
  type ReleaseRetrospective,
  type ResearchProject,
  type OperationHealth,
  type ScheduledSession,
  type OptimizationRecord,
  type AdaptiveConfig,
} from '@genesis/genesis-v1';

import { EngineeringExecutor, type EngineeringSession } from '@genesis/engineering-executor';
import { createGitEngine, type GitEngine } from '@genesis/git-integration';
import { ValidationPipeline } from '@genesis/validation-pipeline';
import { ExecutionHistoryEngine } from '@genesis/execution-history';
import { AutonomousGoalEngine } from '@genesis/autonomous-goals';
import { CognitiveGraphEngine } from '@genesis/cognitive-graph';
import { MetaCognitionEngine } from '@genesis/meta-cognition';
import {
  AutonomousExecutionEngine,
  type ExecutionGoal,
  type GoalCheckpoint,
  type GoalSnapshot,
  type GoalSchedule,
  type ExecutionStats,
} from '@genesis/autonomous-execution';

// ═══════════════ AGENT CONFIG ═══════════════

export interface GSPLAgentConfig {
  ollamaUrl: string;
  architectModel: string;
  fastModel: string;
  reasonerModel: string;
  autonomous: boolean;
  continuousLearning: boolean;
  selfCritique: boolean;
  maxAutonomousLoops: number;
  inferenceTimeoutMs: number;
  ecosystemMode: boolean;
  repoPath: string;
}

export const DEFAULT_AGENT_CONFIG: GSPLAgentConfig = {
  ollamaUrl: 'http://127.0.0.1:11434',
  architectModel: 'qwen2.5-coder:14b',
  fastModel: 'qwen2.5-coder:7b',
  reasonerModel: 'deepseek-r1:7b',
  autonomous: false,
  continuousLearning: true,
  selfCritique: true,
  maxAutonomousLoops: 10,
  inferenceTimeoutMs: 300000,
  ecosystemMode: true,
  repoPath: '.',
};

// ═══════════════ AGENT STATE ═══════════════

export interface AgentState {
  status: 'idle' | 'running' | 'waiting' | 'error' | 'shutdown';
  active_sessions: number;
  completed_sessions: number;
  total_inferences: number;
  total_tokens: number;
  total_memories: number;
  uptime_ms: number;
}

// ═══════════════ GSPL AGENT (STAGE 9) ═══════════════

export class GSPLAgent {
  readonly config: GSPLAgentConfig;

  // Core engines
  private worldModel!: WorldModelEngine;
  private decisions!: DecisionEngine;
  private planning!: PlanningEngine;
  private architecture!: ArchitectureEngine;
  private modelRouter!: ModelRouter;
  private ollama!: OllamaModelProvider;
  private memoryEngine!: MemoryEngine;
  private reasoningEngine!: ReasoningEngine;
  private researchEngine!: ResearchEngine;
  private repoIntel!: RepositoryIntelligenceEngine;
  private taskGraph!: TaskGraphEngine;
  private simulation!: SimulationEngine;
  private physics!: EngineeringPhysicsEngine;
  private events!: EventSourcingEngine;
  private obs!: ObservabilityEngine;
  private workspace!: WorkspaceManager;

  // Stage 3 engines
  private executor!: EngineeringExecutor;
  private git!: GitEngine;
  private validation!: ValidationPipeline;
  private history!: ExecutionHistoryEngine;

  // Stage 9: Autonomous Execution
  private autonomousGoals!: AutonomousGoalEngine;
  private cognitiveGraph!: CognitiveGraphEngine;
  private metaCognition!: MetaCognitionEngine;
  private autonomousExecution!: AutonomousExecutionEngine;

  // Stage 10: Multi-Agent Collaboration
  private multiAgent!: MultiAgentCoordinator;

  // Stage 11: Engineering Workspace
  private engineeringWorkspace!: EngineeringWorkspaceEngine;

  // Stage 12: Genesis V1 — Continuous Autonomous Engineering OS
  private genesisV1!: GenesisV1Engine;

  // Stage 15: GSPL Compiler — Complete GSPL Language
  private gsplCompiler!: GsplCompilerEngine;

  // Stage 16: Agent Loop — 7-Stage Cognitive Cycle (OBSERVE→REASON→PLAN→ACT→VERIFY→REFLECT→LEARN)
  private cognitiveKernel!: CognitiveKernel;
  private gsplReasoning!: GsplReasoningEngine;
  private toolRegistry!: ToolRegistry;
  private worldModelEvolution!: WorldModelEvolutionEngine;
  private continualLearning!: ContinualLearningEngine;
  private agentLoop!: AgentLoopEngine;

  private state: AgentState;
  private startedAt = 0;

  constructor(config: Partial<GSPLAgentConfig> = {}) {
    this.config = { ...DEFAULT_AGENT_CONFIG, ...config };
    this.state = {
      status: 'idle', active_sessions: 0, completed_sessions: 0,
      total_inferences: 0, total_tokens: 0, total_memories: 0, uptime_ms: 0,
    };
  }

  // ═══════════════ BOOTSTRAP ═══════════════

  async initialize(): Promise<void> {
    console.log('\n== GSPL Agent Stage 12 - Initializing ==');
    console.log('Architect: ' + this.config.architectModel + ' | Reasoner: ' + this.config.reasonerModel);
    console.log('Ecosystem Mode: ' + (this.config.ecosystemMode ? '11vatedTech' : 'Generic'));

    // Phase 1: Core engines
    this.worldModel = new WorldModelEngine(generateUUID() as unknown as GSPLObjectId);
    this.decisions = new DecisionEngine(this.worldModel);
    this.planning = new PlanningEngine(this.worldModel, this.decisions);
    this.architecture = new ArchitectureEngine(this.worldModel, this.decisions);
    this.memoryEngine = new MemoryEngine(this.worldModel);
    this.reasoningEngine = new ReasoningEngine();
    this.researchEngine = new ResearchEngine();
    this.repoIntel = new RepositoryIntelligenceEngine(this.worldModel, this.decisions);
    this.taskGraph = new TaskGraphEngine(this.worldModel);
    this.simulation = new SimulationEngine();
    this.physics = new EngineeringPhysicsEngine(this.worldModel);
    this.events = new EventSourcingEngine(this.worldModel);
    this.obs = new ObservabilityEngine({ logLevel: 'info' });
    this.workspace = new WorkspaceManager();
    this.modelRouter = new ModelRouter({ defaultStrategy: 'local_first' });

    // Phase 2: Stage 3 engines
    this.executor = new EngineeringExecutor({
      autonomous: this.config.autonomous,
      continuousLearning: this.config.continuousLearning,
      selfCritique: this.config.selfCritique,
      defaultModel: this.config.architectModel,
      architectModel: this.config.architectModel,
      fastModel: this.config.fastModel,
      reasonerModel: this.config.reasonerModel,
      inferenceTimeoutMs: this.config.inferenceTimeoutMs,
    });

    this.git = createGitEngine(this.config.repoPath);
    this.validation = new ValidationPipeline();
    this.history = new ExecutionHistoryEngine(this.events);

    // Create shared workflow engine (used by executor, ecosystem, and autonomous execution)
    const sharedWfEngine = new WorkflowEngine();
    if (this.config.ecosystemMode) {
      sharedWfEngine.registerWorkflow(ECOSYSTEM_UNDERSTAND_WORKFLOW);
      sharedWfEngine.registerWorkflow(CROSS_PROJECT_KNOWLEDGE_WORKFLOW);
      console.log('  11vatedTech Ecosystem workflows registered');
    }

    // Wire executor dependencies
    this.executor.initialize({
      events: this.events,
      obs: this.obs,
      workflows: sharedWfEngine,
      taskGraph: this.taskGraph,
      simulation: this.simulation,
      repoIntel: this.repoIntel,
      physics: this.physics,
      memory: this.memoryEngine,
      reasoning: this.reasoningEngine,
      research: this.researchEngine,
      planning: this.planning,
      architecture: this.architecture,
      modelRouter: this.modelRouter,
      workspace: this.workspace,
    });

    // Phase 3: Register Ollama provider
    this.ollama = createOllamaProvider({
      baseUrl: this.config.ollamaUrl,
      timeoutMs: this.config.inferenceTimeoutMs,
      defaultModel: this.config.architectModel,
    });
    this.modelRouter.registerProvider(this.ollama);

    // Phase 5: Stage 9 — Autonomous Execution Engine
    this.autonomousGoals = new AutonomousGoalEngine();
    this.cognitiveGraph = new CognitiveGraphEngine();
    this.metaCognition = new MetaCognitionEngine();
    this.autonomousExecution = new AutonomousExecutionEngine({
      max_concurrent_goals: 1,
      auto_schedule: this.config.autonomous,
    });
    this.autonomousExecution.initialize({
      events: this.events,
      obs: this.obs,
      workflowEngine: sharedWfEngine,
      goalEngine: this.autonomousGoals,
      cognitiveGraph: this.cognitiveGraph,
      metaCognition: this.metaCognition,
      memory: this.memoryEngine,
    });
    console.log('  Autonomous Execution Engine initialized');

    // Phase 6: Stage 10 — Multi-Agent Cognitive Collaboration
    this.multiAgent = new MultiAgentCoordinator();
    this.multiAgent.initialize({
      events: this.events,
      obs: this.obs,
      modelRouter: this.modelRouter,
      memoryEngine: this.memoryEngine,
      autonomousExecution: this.autonomousExecution,
      cognitiveGraph: this.cognitiveGraph,
      metaCognition: this.metaCognition,
      workflowEngine: sharedWfEngine,
    });
    console.log('  Multi-Agent Organization initialized (12 specialized agents)');

    // Phase 7: Stage 11 — Engineering Workspace
    this.engineeringWorkspace = new EngineeringWorkspaceEngine({
      max_iterations: this.config.maxAutonomousLoops,
      auto_repair: true,
      require_approval: !this.config.autonomous,
      auto_commit: false,
      validation_required: true,
      multi_agent_review: true,
      journal_enabled: true,
      improvement_discovery: this.config.continuousLearning,
    });
    this.engineeringWorkspace.initialize({
      events: this.events,
      obs: this.obs,
      cognitiveGraph: this.cognitiveGraph,
      memoryEngine: this.memoryEngine,
      autonomousExecution: this.autonomousExecution,
      workflowEngine: sharedWfEngine,
      modelRouter: this.modelRouter,
      reasoningEngine: this.reasoningEngine,
      researchEngine: this.researchEngine,
      planningEngine: this.planning,
      architectureEngine: this.architecture,
      simulationEngine: this.simulation,
      validationPipeline: this.validation,
      repoIntel: this.repoIntel,
      physicsEngine: this.physics,
      gitEngine: this.git,
      historyEngine: this.history,
      metaCognition: this.metaCognition,
    });
    console.log('  Engineering Workspace initialized (Stages 11A-11J)');

    // Phase 8: Stage 12 — Genesis V1 Continuous Autonomous Engineering OS
    this.genesisV1 = new GenesisV1Engine();
    this.genesisV1.initialize({
      events: this.events,
      obs: this.obs,
      cognitiveGraph: this.cognitiveGraph,
      memoryEngine: this.memoryEngine,
      autonomousExecution: this.autonomousExecution,
      multiAgent: this.multiAgent,
      engineeringWorkspace: this.engineeringWorkspace,
      workflowEngine: sharedWfEngine,
      metaCognition: this.metaCognition,
      modelRouter: this.modelRouter,
      validationPipeline: this.validation,
      repoIntel: this.repoIntel,
      executor: this.executor,
      historyEngine: this.history,
      gitEngine: this.git,
      worldModel: this.worldModel,
      reasoningEngine: this.reasoningEngine,
      researchEngine: this.researchEngine,
      planningEngine: this.planning,
      architectureEngine: this.architecture,
      simulationEngine: this.simulation,
      physicsEngine: this.physics,
    });
    console.log('  Genesis V1 initialized — Continuous Autonomous Engineering OS (Stages 12.1-12.10)');

    // Phase 9: Stage 15 — GSPL Compiler (Complete GSPL Language)
    this.gsplCompiler = new GsplCompilerEngine();
    console.log('  GSPL Compiler initialized (lexer, parser, type system, compiler, optimizer, LSP)');

    // Phase 10: Stage 16 — Agent Loop (7-Stage Cognitive Cycle)
    this.cognitiveKernel = new CognitiveKernel();
    this.gsplReasoning = new GsplReasoningEngine();
    this.toolRegistry = new ToolRegistry();
    this.worldModelEvolution = new WorldModelEvolutionEngine(this.worldModel, this.memoryEngine);
    this.continualLearning = new ContinualLearningEngine();
    this.continualLearning.wireDeps({
      memoryEngine: this.memoryEngine,
      metaCognition: this.metaCognition,
      evolution: this.worldModelEvolution,
      cognitiveKernel: this.cognitiveKernel,
      autonomousExecution: this.autonomousExecution,
    });

    this.agentLoop = new AgentLoopEngine(
      {
        cognitiveKernel: this.cognitiveKernel,
        executor: this.executor,
        workflowEngine: sharedWfEngine,
        autonomousExecution: this.autonomousExecution,
        goalEngine: this.autonomousGoals,
        memoryEngine: this.memoryEngine,
        metaCognition: this.metaCognition,
        reasoningEngine: this.gsplReasoning,
        planningEngine: this.planning,
        decisionEngine: this.decisions,
        toolRegistry: this.toolRegistry,
        events: this.events,
        obs: this.obs,
        history: this.history,
        evolution: this.worldModelEvolution,
        modelRouter: this.modelRouter,
        cognitiveGraph: this.cognitiveGraph,
        continualLearning: this.continualLearning,
      },
      {
        max_iterations: this.config.maxAutonomousLoops,
        auto_continue: false,
        continuous_learning: this.config.continuousLearning,
        self_critique: this.config.selfCritique,
        use_planning_engine: true,
        use_reasoning_engine: true,
        record_history: true,
        publish_events: true,
        store_memories: true,
        discover_patterns: true,
        min_confidence_threshold: 0.5,
        max_consecutive_failures: 3,
      },
    );
    console.log('  Agent Loop initialized — 7-stage cognitive cycle (OBSERVE→REASON→PLAN→ACT→VERIFY→REFLECT→LEARN)');

    const availableModels = await this.ollama.listAvailableModels();
    console.log('Models: ' + availableModels.length + ' | Workspaces: ' + this.workspace.getAllWorkspaces().length);
    console.log('== GSPL Agent Stage 12 (Genesis V1) Ready ==\n');
  }

  async shutdown(): Promise<void> {
    this.state.status = 'shutdown';
    this.state.uptime_ms = Date.now() - this.startedAt;
    console.log('[GSPL Agent] Shutdown. ' + this.state.completed_sessions + ' sessions completed.');
  }

  // ═══════════════ ENGINEERING SESSION API ═══════════════

  /** Run the full autonomous engineering pipeline */
  async engineer(
    objective: string,
    context?: { repository?: { name: string; url: string; path?: string }; workspaceId?: string },
  ): Promise<EngineeringSession> {
    this.state.status = 'running';
    this.state.active_sessions++;

    const session = await this.executor.executePipeline(objective, context);

    this.state.active_sessions--;
    this.state.completed_sessions++;
    this.state.status = 'idle';

    // Record to history
    this.recordToHistory(session);

    return session;
  }

  /** Quick question */
  async ask(question: string, capabilities: string[] = ['reasoning']): Promise<string> {
    return this.executor.ask(question, capabilities);
  }

  /** Review code */
  async review(code: string): Promise<string> {
    return this.executor.reviewCode(code);
  }

  /** Self-critique a session */
  async critique(sessionId: string): Promise<string> {
    return this.executor.selfCritique(sessionId);
  }

  // ═══════════════ GIT API ═══════════════

  async gitStatus() { return this.git.status(); }
  async gitHistory(count?: number) { return this.git.history(count); }
  async gitDiff(from?: string, to?: string) { return this.git.diff(from, to); }
  async gitBranches() { return this.git.branches(); }
  async gitBlame(filePath: string) { return this.git.blame(filePath); }
  async gitCheckout(branch: string, createNew?: boolean) { return this.git.checkout(branch, createNew); }
  async gitCommit(message: string) { return this.git.commit(message); }
  async gitAnalyzeMerge(source: string, target: string) { return this.git.analyzeMerge(source, target); }
  async gitChangeSummary() { return this.git.generateChangeSummary(); }
  async gitRollbackPlan() { return this.git.createRollbackPlan(); }

  // ═══════════════ VALIDATION API ═══════════════

  async validate(target: string, context?: Parameters<ValidationPipeline['validate']>[1]) {
    return this.validation.validate(target, context);
  }

  // ═══════════════ HISTORY API ═══════════════

  async replayTimeline(recordId: string) { return this.history.replayTimeline(recordId); }
  async replayDecisions(recordId: string) { return this.history.replayDecisions(recordId); }
  async replayReasoning(recordId: string) { return this.history.replayReasoning(recordId); }
  async replayWorkflow(recordId: string) { return this.history.replayWorkflow(recordId); }
  async compareSessions(a: string, b: string) { return this.history.renderComparison(a, b); }
  async getAnalytics() { return this.history.getAnalytics(); }
  renderAnalytics() { return this.history.renderAnalytics(); }

  // ═══════════════ REPOSITORY API ═══════════════

  async analyzeRepository(
    repoName: string,
    repoUrl: string,
    modules: Array<{
      name: string; path: string; exports: string[]; imports: string[];
      responsibility: string; consumers: string[]; providers: string[];
      cohesion_estimate: number; coupling_estimate: number;
      symbols?: Array<{ name: string; kind: string }>;
    }>,
  ): Promise<string> {
    const graph = this.repoIntel.indexRepository({ repo_url: repoUrl, repo_name: repoName, modules });
    this.repoIntel.deepAnalyze(repoName, modules);
    const report = this.repoIntel.renderReport(graph.graph_id);
    const deepReport = this.repoIntel.renderDeepAnalysisReport(repoName);

    this.memoryEngine.store({
      category: 'architectural_reasoning',
      title: 'Repository analysis: ' + repoName,
      content: 'Analyzed ' + repoName + ': ' + graph.metrics.total_files + ' files',
      tags: ['repository', 'analysis', repoName],
      related_object_ids: [], confidence: 9, source: 'observation',
      evidence: ['repo_indexed', 'deep_analysis_complete'],
      applicability: [repoName], priority: 'high',
      metadata: { repo: repoName, metrics: graph.metrics },
    });
    this.state.total_memories++;
    return report + '\n' + deepReport;
  }

  // ═══════════════ AUTONOMOUS EXECUTION API (STAGE 9) ═══════════════

  /** Create and enqueue an execution goal */
  createGoal(params: {
    title: string; description: string;
    category: Parameters<AutonomousExecutionEngine['createExecutionGoal']>[0]['category'];
    priority?: Parameters<AutonomousExecutionEngine['createExecutionGoal']>[0]['priority'];
    dependencies?: string[];
  }): ExecutionGoal {
    return this.autonomousExecution.createExecutionGoal(params);
  }

  /** Enqueue a goal for execution */
  enqueueGoal(goal: ExecutionGoal): ExecutionGoal {
    return this.autonomousExecution.enqueue(goal);
  }

  /** Cancel a goal */
  cancelGoal(goalId: string, reason?: string): boolean {
    return this.autonomousExecution.cancel(goalId, reason);
  }

  /** Get the current goal queue */
  getQueue(): ExecutionGoal[] {
    return this.autonomousExecution.getQueue();
  }

  /** Get the next scheduled goal */
  getNextGoal(): ExecutionGoal | null {
    return this.autonomousExecution.getNextGoal();
  }

  /** Schedule goals and get execution plan */
  schedule(): GoalSchedule {
    return this.autonomousExecution.schedule();
  }

  /** Start executing a goal */
  startGoal(goalId: string) {
    return this.autonomousExecution.startExecution(goalId);
  }

  /** Pause an executing goal with a checkpoint */
  pauseGoal(goalId: string, reason?: string): GoalCheckpoint | null {
    return this.autonomousExecution.pauseExecution(goalId, reason);
  }

  /** Resume a paused goal */
  resumeGoal(goalId: string) {
    return this.autonomousExecution.resumeExecution(goalId);
  }

  /** Get goal checkpoints */
  getGoalCheckpoints(goalId: string): GoalCheckpoint[] {
    return this.autonomousExecution.getCheckpoints(goalId);
  }

  /** Create a goal snapshot */
  snapshotGoal(goalId: string): GoalSnapshot | null {
    return this.autonomousExecution.createSnapshot(goalId);
  }

  /** Restore goal from snapshot */
  restoreGoal(goalId: string, snapshotId: string): ExecutionGoal | null {
    return this.autonomousExecution.restoreFromSnapshot(goalId, snapshotId);
  }

  /** Get execution stats */
  getExecutionStats(): ExecutionStats {
    return this.autonomousExecution.getStats();
  }

  /** Render the goal execution queue */
  renderQueue(): string {
    return this.autonomousExecution.renderQueue();
  }

  // ═══════════════ ECOSYSTEM API ═══════════════

  discoverEcosystem(): string[] {
    const knownRepos = ['GSPL', 'Paradigm', 'GOE', 'Genesis', 'Seed Programming'];
    console.log('\n== 11vatedTech Ecosystem Discovery ==');
    for (const repo of knownRepos) console.log('  - ' + repo);
    return knownRepos;
  }

  // ═══════════════ MULTI-AGENT API (STAGE 10) ═══════════════

  /** Get all registered agents */
  getAgents(): AgentDefinition[] {
    return this.multiAgent.getAllAgents();
  }

  /** Get agent by ID */
  getAgent(agentId: string): AgentDefinition | undefined {
    const agent = this.multiAgent.getAgent(agentId);
    return agent ? agent.define() : undefined;
  }

  /** Negotiate and assign a task to the best agent */
  negotiateTask(params: {
    title: string; description: string;
    required_capabilities: string[];
    priority?: 'low' | 'medium' | 'high' | 'critical';
  }): AgentTask | null {
    return this.multiAgent.negotiateTask(params);
  }

  /** Execute an assigned task */
  async executeAgentTask(taskId: string): Promise<void> {
    return this.multiAgent.executeTask(taskId);
  }

  /** Reach consensus on a question across all agents */
  reachConsensus(question: string, context?: string[]): ConsensusTopic {
    return this.multiAgent.reachConsensus(question, context);
  }

  /** Get the shared engineering context */
  getSharedContext(): SharedContextSnapshot {
    return this.multiAgent.getSharedContext().snapshot();
  }

  /** Get multi-agent artifacts */
  getArtifacts(): EngineeringArtifact[] {
    return this.multiAgent.getArtifacts();
  }

  /** Add an engineering artifact */
  addArtifact(artifact: Omit<EngineeringArtifact, 'artifact_id' | 'created_at' | 'updated_at'>): EngineeringArtifact {
    return this.multiAgent.getSharedContext().addArtifact(artifact);
  }

  /** Get multi-agent stats */
  getMultiAgentStats(): MultiAgentStats {
    return this.multiAgent.getStats();
  }

  /** Render the full multi-agent organization */
  renderOrganization(): string {
    return this.multiAgent.renderOrganization();
  }

  // ═══════════════ ENGINEERING WORKSPACE API (STAGE 11) ═══════════════

  /** Create an engineering workspace for a repository */
  createWorkspace(repo: { repo_url: string; repo_name: string; repo_path: string; main_branch: string; language: string; framework?: string; package_manager?: string }): EngineeringWorkspace {
    return this.engineeringWorkspace.createWorkspace(repo);
  }

  /** Get a workspace by ID */
  getWorkspace(workspaceId: string): EngineeringWorkspace | undefined {
    return this.engineeringWorkspace.getWorkspace(workspaceId);
  }

  /** Create a new branch in a workspace */
  createWorkspaceBranch(workspaceId: string, name: string, purpose: string) {
    return this.engineeringWorkspace.createBranch(workspaceId, name, purpose);
  }

  /** Create an engineering session in a workspace */
  createEngineeringSession(workspaceId: string, objective: string): EngineeringSessionContext | null {
    return this.engineeringWorkspace.createSession(workspaceId, objective);
  }

  /** Run the iterative engineering loop on a session */
  async runIterativeLoop(sessionId: string): Promise<EngineeringSessionContext | undefined> {
    const session = this.engineeringWorkspace.getSession(sessionId);
    if (!session) return undefined;
    return this.engineeringWorkspace.runIterativeLoop(session);
  }

  /** Run pre-generation verification */
  verifyPreGeneration(sessionId: string): PreGenerationReport | null {
    const session = this.engineeringWorkspace.getSession(sessionId);
    if (!session) return null;
    return this.engineeringWorkspace.verifyPreGeneration(session);
  }

  /** Collect code generation context from a workspace */
  collectCodeContext(workspaceId: string) {
    return this.engineeringWorkspace.collectCodeContext(workspaceId);
  }

  /** Run multi-agent code review */
  runMultiAgentReview(workspaceId: string, modificationIds: string[]): CodeReview[] {
    return this.engineeringWorkspace.runMultiAgentReview(workspaceId, modificationIds);
  }

  /** Discover improvement opportunities */
  discoverImprovements(workspaceId: string) {
    return this.engineeringWorkspace.discoverImprovements(workspaceId);
  }

  /** Generate an engineering journal for a session */
  generateJournal(sessionId: string): EngineeringJournal | null {
    const session = this.engineeringWorkspace.getSession(sessionId);
    if (!session) return null;
    return this.engineeringWorkspace.generateJournal(session);
  }

  /** Get workspace stats */
  getWorkspaceStats(): WorkspaceStats {
    return this.engineeringWorkspace.getStats();
  }

  /** Render a workspace */
  renderWorkspace(workspaceId: string): string {
    return this.engineeringWorkspace.renderWorkspace(workspaceId);
  }

  // ═══════════════ GENESIS V1 API (STAGE 12) ═══════════════

  /** Start continuous operation mode */
  startContinuousOperation(config?: Parameters<GenesisV1Engine['startContinuousOperation']>[0]): void {
    return this.genesisV1.startContinuousOperation(config);
  }

  /** Stop continuous operation mode */
  stopContinuousOperation(): void {
    return this.genesisV1.stopContinuousOperation();
  }

  /** Get operation health */
  getOperationHealth(): OperationHealth {
    return this.genesisV1.getOperationHealth();
  }

  /** Create an organization in the portfolio */
  createOrganization(name: string, description: string): Organization {
    return this.genesisV1.createOrganization(name, description);
  }

  /** Run architecture governance on a workspace */
  runArchitectureGovernance(workspaceId: string): ArchitectureHealthReport {
    return this.genesisV1.runArchitectureGovernance(workspaceId);
  }

  /** Derive organizational learning from memory */
  deriveOrganizationalLearning(): OrganizationalLearning {
    return this.genesisV1.deriveOrganizationalLearning();
  }

  /** Optimize execution strategies */
  optimizeExecution(): OptimizationRecord[] {
    return this.genesisV1.optimizeExecution();
  }

  /** Get adaptive execution config */
  getAdaptiveConfig(): AdaptiveConfig {
    return this.genesisV1.getAdaptiveConfig();
  }

  /** Create a persistent research project */
  createResearchProject(title: string, description: string): ResearchProject {
    return this.genesisV1.createResearchProject(title, description);
  }

  /** Consolidate organizational memory */
  consolidateOrganizationalMemory(): OrganizationalMemory {
    return this.genesisV1.consolidateOrganizationalMemory();
  }

  /** Refresh the autonomous backlog */
  refreshBacklog(): BacklogItem[] {
    return this.genesisV1.refreshBacklog();
  }

  /** Get backlog stats */
  getBacklogStats(): BacklogStats {
    return this.genesisV1.getBacklogStats();
  }

  /** Accept a backlog item (creates execution goal) */
  acceptBacklogItem(itemId: string): boolean {
    return this.genesisV1.acceptBacklogItem(itemId);
  }

  /** Create a release plan */
  createReleasePlan(params: Parameters<GenesisV1Engine['createReleasePlan']>[0]): ReleasePlan {
    return this.genesisV1.createReleasePlan(params);
  }

  /** Assess release readiness */
  assessReleaseReadiness(releaseId: string): ReleaseReadiness {
    return this.genesisV1.assessReleaseReadiness(releaseId);
  }

  /** Generate a release journal */
  generateReleaseJournal(releaseId: string): ReleaseJournal | null {
    return this.genesisV1.generateReleaseJournal(releaseId);
  }

  /** Generate a release retrospective */
  generateRetrospective(releaseId: string): ReleaseRetrospective {
    return this.genesisV1.generateRetrospective(releaseId);
  }

  /** Generate the executive dashboard */
  generateDashboard(): ExecutiveDashboard {
    return this.genesisV1.generateDashboard();
  }

  /** Render the executive dashboard as text */
  renderDashboard(): string {
    return this.genesisV1.renderDashboard();
  }

  /** Get Genesis V1 stats */
  getGenesisV1Stats(): GenesisV1Stats {
    return this.genesisV1.getStats();
  }

  // ═══════════════ GSPL COMPILER API (STAGE 15) ═══════════════

  /** Compile GSPL source code */
  compileGspl(source: string, file?: string) {
    return this.gsplCompiler.compileSource(source, file);
  }

  /** Parse GSPL source (no compilation) */
  parseGspl(source: string, file?: string) {
    return this.gsplCompiler.parse(source, file);
  }

  /** Tokenize GSPL source */
  tokenizeGspl(source: string, file?: string) {
    return this.gsplCompiler.tokenize(source, file);
  }

  /** Format GSPL source */
  formatGspl(source: string): string {
    return this.gsplCompiler.format(source);
  }

  /** Generate documentation from GSPL source */
  generateGsplDocs(source: string, title?: string): string {
    const { program } = this.gsplCompiler.parse(source);
    return this.gsplCompiler.generateDocs(program, title);
  }

  /** Generate visual graph data from GSPL source */
  generateGsplGraph(source: string) {
    const { program } = this.gsplCompiler.parse(source);
    return this.gsplCompiler.generateGraphData(program);
  }

  /** Round-trip test: parse → format → reparse */
  roundTripGspl(source: string) {
    return this.gsplCompiler.roundTrip(source);
  }

  /** Get GSPL compiler stats */
  getCompilerStats() {
    return this.gsplCompiler.getStats();
  }

  // ═══════════════ AGENT LOOP API (STAGE 16) ═══════════════

  /** Run a single iteration of the 7-stage cognitive agent loop */
  async runAgentLoop(objective: string, context?: {
    repository?: { name: string; url: string; path?: string };
    prior_session_ids?: string[];
  }): Promise<LoopIteration> {
    return this.agentLoop.run(objective, context);
  }

  /** Run multiple iterations continuously */
  async runAgentLoopContinuous(objective: string, maxIterations?: number): Promise<LoopIteration[]> {
    return this.agentLoop.runContinuous(objective, maxIterations);
  }

  /** Get the current in-progress loop iteration */
  getCurrentLoopIteration(): LoopIteration | null {
    return this.agentLoop.getCurrentIteration();
  }

  /** Get all loop iterations */
  getLoopIterations(): ReadonlyArray<LoopIteration> {
    return this.agentLoop.getIterations();
  }

  /** Get aggregate agent loop stats */
  getAgentLoopStats(): AgentLoopStats {
    return this.agentLoop.getStats();
  }

  /** Render the agent loop dashboard */
  renderAgentLoopDashboard(): string {
    return this.agentLoop.renderDashboard();
  }

  // ═══════════════ ECOSYSTEM API ═══════════════

  /** @deprecated Use createWorkspace + runIterativeLoop instead */
  async synthesizeEcosystemKnowledge(): Promise<string> {
    console.log('\n== 11vatedTech Ecosystem Knowledge Synthesis ==');
    const repos = this.discoverEcosystem();

    const prompt = 'You are the 11vatedTech Ecosystem Intelligence. Synthesize knowledge across: ' +
      repos.join(', ') +
      '. Identify shared patterns, architectural principles, common conventions, and synergies.';

    const result = await this.modelRouter.infer(prompt, ['reasoning', 'architecture'], {
      strategy: 'local_first', constraints: { preferLocal: true },
    });
    this.state.total_inferences++;

    if (result) {
      this.memoryEngine.store({
        category: 'pattern',
        title: 'Ecosystem Knowledge Synthesis',
        content: result.content.slice(0, 2000),
        tags: ['ecosystem', '11vatedtech', 'synthesis'],
        related_object_ids: [], confidence: 8, source: 'research',
        evidence: repos, applicability: repos, priority: 'high',
        metadata: { generated_at: new Date().toISOString() },
      });
      this.state.total_memories++;
    }

    return result?.content ?? 'Synthesis unavailable';
  }

  // ═══════════════ STATE ═══════════════

  getState(): AgentState {
    this.state.uptime_ms = this.startedAt ? Date.now() - this.startedAt : 0;
    return { ...this.state };
  }

  getStats(): Record<string, unknown> {
    return {
      state: this.getState(),
      config: {
        architect_model: this.config.architectModel,
        reasoner_model: this.config.reasonerModel,
        autonomous: this.config.autonomous,
        ecosystem_mode: this.config.ecosystemMode,
      },
      runtime: {
        executor: this.executor.getStats(),
        git: this.git.getStats(),
        validation: this.validation.getStats(),
        history: this.history.getStats(),
        model_router: this.modelRouter.getStats(),
        memory: this.memoryEngine.getStats(),
        research: this.researchEngine.getStats(),
        reasoning: this.reasoningEngine.getStats(),
        repo_intel: this.repoIntel.getStats(),
        ollama: this.ollama.getStats(),
        events: this.events.getStats(),
        obs: this.obs.getStats(),
        autonomous_execution: this.autonomousExecution.getStats(),
        autonomous_goals: this.autonomousGoals.getStats(),
        meta_cognition: this.metaCognition.getStats(),
        cognitive_graph: this.cognitiveGraph.getStats(),
        multi_agent: this.multiAgent.getStats(),
        engineering_workspace: this.engineeringWorkspace.getStats(),
        genesis_v1: this.genesisV1.getStats(),
        gspl_compiler: this.gsplCompiler.getStats(),
        agent_loop: this.agentLoop.getStats(),
        cognitive_kernel: this.cognitiveKernel.getStats(),
      },
    };
  }

  // ═══════════════ HELPERS ═══════════════

  private recordToHistory(session: EngineeringSession): void {
    this.history.recordSession({
      session_id: session.session_id,
      objective: session.objective,
      status: session.status,
      started_at: session.started_at,
      completed_at: session.completed_at,
      duration_ms: session.duration_ms,
      stages: session.stage_timeline.map((st: { stage: string; status: 'started' | 'completed' | 'failed' | 'skipped'; started_at: string; completed_at?: string; duration_ms?: number; model_used?: string; tokens_used?: number }) => ({
        stage: st.stage,
        status: st.status,
        started_at: st.started_at,
        completed_at: st.completed_at,
        duration_ms: st.duration_ms,
        model_used: st.model_used,
        tokens_used: st.tokens_used,
        output_summary: session.artifacts
          .filter((a: { stage: string; content: unknown }) => a.stage === st.stage)
          .map((a: { content: unknown }) => String(a.content).slice(0, 100))
          .join('; '),
      })),
      decisions: session.decisions,
      artifacts: session.artifacts.map((a: { artifact_id: string; stage: string; type: string; format: string; content: unknown; created_at: string }) => ({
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
    });
  }
}

// ═══════════════ FACTORY ═══════════════

export async function createGSPLAgent(config?: Partial<GSPLAgentConfig>): Promise<GSPLAgent> {
  const agent = new GSPLAgent(config);
  await agent.initialize();
  return agent;
}
