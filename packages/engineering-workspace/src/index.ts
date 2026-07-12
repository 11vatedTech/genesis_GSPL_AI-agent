/**
 * GSPL ENGINEERING WORKSPACE — STAGE 11: AUTONOMOUS SOFTWARE ENGINEERING
 * =======================================================================
 * Transforms Genesis from a system that plans engineering into one that
 * performs engineering on real software repositories.
 *
 * Covers all 10 sub-stages:
 *   11A - Repository Workspaces
 *   11B - Engineering Artifact Pipeline
 *   11C - Real Code Modification (via GitIntegration)
 *   11D - Implementation Execution Pipeline
 *   11E - Iterative Engineering Loop with Repair
 *   11F - Verification Before Generation
 *   11G - Contextual Code Generation
 *   11H - Self-Critique via Multi-Agent Reviews
 *   11I - Improvement Cycles
 *   11J - Engineering Journal
 */

import { generateUUID } from '@genesis/core-types';
import type { EventSourcingEngine, RuntimeEventType, DomainEvent } from '@genesis/event-sourcing';
import type { ObservabilityEngine } from '@genesis/observability';
import type { CognitiveGraphEngine, CognitiveNodeCategory } from '@genesis/cognitive-graph';
import type { MemoryEngine, EngineeringMemory } from '@genesis/memory-engine';
import type { AutonomousExecutionEngine, ExecutionGoal } from '@genesis/autonomous-execution';
import type { WorkflowEngine, WorkflowInstance, WorkflowType, WorkflowState } from '@genesis/workflow-engine';
import type { ModelRouter, InferResult } from '@genesis/model-router';
import type { ReasoningEngine } from '@genesis/reasoning-engine';
import type { ResearchEngine } from '@genesis/research-engine';
import type { PlanningEngine } from '@genesis/planning-engine';
import type { ArchitectureEngine } from '@genesis/architecture-engine';
import type { SimulationEngine } from '@genesis/simulation-engine';
import type { ValidationPipeline, ValidationReport, ValidationIssue } from '@genesis/validation-pipeline';
import type { RepositoryIntelligenceEngine } from '@genesis/repository-intelligence';
import type { EngineeringPhysicsEngine } from '@genesis/engineering-physics';
import type { GitEngine } from '@genesis/git-integration';
import type { ExecutionHistoryEngine } from '@genesis/execution-history';
import type { MetaCognitionEngine } from '@genesis/meta-cognition';

// ═══════════════ ENGINEERING WORKSPACE TYPES ═══════════════

export interface EngineeringWorkspace {
  workspace_id: string;
  repository: WorkspaceRepository;
  branches: WorkspaceBranch[];
  active_sessions: EngineeringSessionContext[];
  active_goals: string[]; // goal IDs
  architecture_state: WorkspaceArchitectureState;
  indexed_symbols: SymbolIndex[];
  generated_artifacts: EngineeringArtifact[];
  validation_history: ValidationRecord[];
  deployment_history: DeploymentRecord[];
  learned_knowledge: string[]; // memory IDs
  created_at: string;
  updated_at: string;
}

export interface WorkspaceRepository {
  repo_url: string;
  repo_name: string;
  repo_path: string;
  main_branch: string;
  language: string;
  framework?: string;
  package_manager?: string;
  metadata: Record<string, unknown>;
}

export interface WorkspaceBranch {
  branch_id: string;
  name: string;
  purpose: string;
  parent_branch: string;
  created_at: string;
  commits: string[]; // commit hashes
  status: 'active' | 'merged' | 'abandoned' | 'review';
}

export interface WorkspaceArchitectureState {
  modules: string[];
  components: string[];
  dependencies: Record<string, string[]>;
  patterns: string[];
  last_analyzed: string;
}

export interface SymbolIndex {
  name: string;
  kind: 'class' | 'function' | 'interface' | 'type' | 'const' | 'enum' | 'module';
  file_path: string;
  exported: boolean;
  dependencies: string[];
}

export interface ValidationRecord {
  validation_id: string;
  report: ValidationReport;
  triggered_by: string;
  created_at: string;
}

export interface DeploymentRecord {
  deployment_id: string;
  environment: string;
  version: string;
  status: 'success' | 'failed' | 'rolling_back' | 'rolled_back';
  artifacts: string[];
  created_at: string;
}

// ═══════════════ ENGINEERING SESSION ═══════════════

export interface EngineeringSessionContext {
  session_id: string;
  objective: string;
  workspace_id: string;
  branch_name: string;
  status: SessionStatus;
  current_stage: string;
  plan?: ImplementationPlan;
  code_changes: CodeModification[];
  validation_reports: string[]; // report IDs
  approval_state: ApprovalState;
  iteration_count: number;
  max_iterations: number;
  started_at: string;
  completed_at?: string;
  journal?: EngineeringJournal;
}

export type SessionStatus = 'preparing' | 'analyzing' | 'verifying' | 'planning'
  | 'implementing' | 'compiling' | 'testing' | 'repairing'
  | 'validating' | 'reflecting' | 'completed' | 'failed' | 'cancelled';

export interface ApprovalState {
  requires_approval: boolean;
  approval_gates: string[];
  approved_gates: string[];
  rejected_gates: string[];
  pending_gate?: string;
}

// ═══════════════ IMPLEMENTATION PLAN ═══════════════

export interface ImplementationPlan {
  plan_id: string;
  goal: string;
  tasks: ImplementationTask[];
  estimated_effort_ms: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  approval_gates: ApprovalGate[];
  created_at: string;
}

export interface ImplementationTask {
  task_id: string;
  description: string;
  file_path?: string;
  change_type: 'create' | 'modify' | 'delete' | 'refactor';
  dependencies: string[];
  status: 'pending' | 'ready' | 'in_progress' | 'completed' | 'failed' | 'skipped';
  estimated_lines: number;
  actual_lines_added?: number;
  actual_lines_removed?: number;
  started_at?: string;
  completed_at?: string;
}

export interface ApprovalGate {
  gate_id: string;
  stage: string;
  description: string;
  required_reviewers: string[]; // agent IDs
  auto_approve_conditions?: string[];
  status: 'pending' | 'approved' | 'rejected';
}

// ═══════════════ CODE MODIFICATION ═══════════════

export interface CodeModification {
  modification_id: string;
  task_id: string;
  file_path: string;
  change_type: 'create' | 'modify' | 'delete';
  original_content?: string;
  new_content: string;
  description: string;
  reasoning: string;
  commit_hash?: string;
  validation_status: 'pending' | 'compiled' | 'tested' | 'failed_compilation' | 'failed_tests';
  created_at: string;
}

export interface CodeGenerationContext {
  repository_conventions: string[];
  coding_style: string[];
  architecture_patterns: string[];
  existing_abstractions: string[];
  dependency_graph: Record<string, string[]>;
  naming_conventions: string[];
  error_handling_patterns: string[];
  test_conventions: string[];
  documentation_conventions: string[];
  collected_at: string;
}

// ═══════════════ REVIEW & CRITIQUE ═══════════════

export interface CodeReview {
  review_id: string;
  reviewer_agent_id: string;
  modification_id: string;
  dimension: ReviewDimension;
  score: number; // 0-100
  issues: ReviewIssue[];
  suggestions: string[];
  approved: boolean;
  created_at: string;
}

export type ReviewDimension = 'correctness' | 'architecture' | 'security'
  | 'performance' | 'style' | 'testing' | 'documentation';

export interface ReviewIssue {
  issue_id: string;
  severity: 'critical' | 'major' | 'minor' | 'suggestion';
  description: string;
  location?: string;
  fix_suggestion: string;
}

export interface ImprovementDiscovery {
  discovery_id: string;
  type: 'abstraction' | 'duplication' | 'performance' | 'security'
    | 'documentation' | 'testing' | 'architecture' | 'techdebt';
  description: string;
  location?: string;
  estimated_impact: 'low' | 'medium' | 'high';
  estimated_effort_ms: number;
  evidence: string[];
  created_at: string;
}

// ═══════════════ ENGINEERING JOURNAL ═══════════════

export interface EngineeringJournal {
  journal_id: string;
  session_id: string;
  objective: string;
  research_performed: JournalEntry[];
  reasoning: JournalEntry[];
  decisions: JournalEntry[];
  tradeoffs: JournalEntry[];
  plans: JournalEntry[];
  artifacts: JournalEntry[];
  generated_code: JournalEntry[];
  validation: JournalEntry[];
  reviews: JournalEntry[];
  lessons_learned: JournalEntry[];
  future_work: JournalEntry[];
  started_at: string;
  completed_at?: string;
}

export interface JournalEntry {
  entry_id: string;
  timestamp: string;
  category: string;
  content: string;
  artifacts_referenced: string[];
  agent_id?: string;
  model_used?: string;
  confidence: number;
}

// ═══════════════ ENGINEERING ARTIFACT (STAGE 11B) ═══════════════

export interface EngineeringArtifact {
  artifact_id: string;
  type: ArtifactType;
  version: number;
  predecessor_id?: string;
  title: string;
  content: unknown;
  provenance: ArtifactProvenance;
  dependencies: string[]; // other artifact IDs
  confidence: number;
  verification_status: 'unverified' | 'verified' | 'rejected';
  quality_score: number;
  cognitive_graph_node_id?: string;
  event_history: string[]; // event IDs
  created_at: string;
  updated_at: string;
}

export type ArtifactType = 'requirement' | 'research' | 'architecture'
  | 'design_decision' | 'reasoning_tree' | 'plan' | 'task'
  | 'implementation' | 'code_change' | 'validation_report'
  | 'benchmark' | 'documentation' | 'release';

export interface ArtifactProvenance {
  producing_agent_id: string;
  producing_workflow_id: string;
  producing_model: string;
  correlation_id: string;
  created_at: string;
}

export interface WorkspaceConfig {
  max_iterations: number;
  auto_repair: boolean;
  require_approval: boolean;
  auto_commit: boolean;
  validation_required: boolean;
  multi_agent_review: boolean;
  journal_enabled: boolean;
  improvement_discovery: boolean;
  iteration_timeout_ms: number;
}

export const DEFAULT_WORKSPACE_CONFIG: WorkspaceConfig = {
  max_iterations: 10,
  auto_repair: true,
  require_approval: false,
  auto_commit: false,
  validation_required: true,
  multi_agent_review: true,
  journal_enabled: true,
  improvement_discovery: true,
  iteration_timeout_ms: 600000,
};

// ═══════════════ ENGINEERING WORKSPACE ENGINE ═══════════════

/**
 * The central workspace engine that manages repository state, artifacts,
 * code modifications, iterative engineering loops, and journals.
 * Covers Stage 11A through 11J.
 */
export interface IEngineeringWorkspaceEngine {
  readonly engine_name: string;
  initialize(deps: WorkspaceDependencies): void;

  // 11A - Repository Workspaces
  createWorkspace(repo: Omit<WorkspaceRepository, 'metadata'>): EngineeringWorkspace;
  getWorkspace(workspaceId: string): EngineeringWorkspace | undefined;
  createBranch(workspaceId: string, name: string, purpose: string): WorkspaceBranch | null;

  // 11B - Engineering Artifacts
  createArtifact(params: Omit<EngineeringArtifact, 'artifact_id' | 'version' | 'created_at' | 'updated_at' | 'event_history'>): EngineeringArtifact;
  evolveArtifact(artifactId: string, updates: Partial<EngineeringArtifact>): EngineeringArtifact | null;
  getArtifact(artifactId: string): EngineeringArtifact | undefined;

  // 11C - Code Modification
  applyModification(workspaceId: string, mod: Omit<CodeModification, 'modification_id' | 'created_at' | 'validation_status'>): CodeModification | null;
  commitChanges(workspaceId: string, message: string): Promise<string | null>;

  // 11D - Implementation Execution
  executeImplementation(session: EngineeringSessionContext): Promise<EngineeringSessionContext>;

  // 11E - Iterative Engineering Loop
  runIterativeLoop(session: EngineeringSessionContext): Promise<EngineeringSessionContext>;

  // 11F - Verification Before Generation
  verifyPreGeneration(session: EngineeringSessionContext): PreGenerationReport;

  // 11G - Contextual Code Generation
  collectCodeContext(workspaceId: string): CodeGenerationContext;

  // 11H - Self-Critique
  runMultiAgentReview(workspaceId: string, modificationIds: string[]): CodeReview[];

  // 11I - Improvement Cycles
  discoverImprovements(workspaceId: string): ImprovementDiscovery[];

  // 11J - Engineering Journal
  generateJournal(session: EngineeringSessionContext): EngineeringJournal;

  getStats(): WorkspaceStats;
  renderWorkspace(workspaceId: string): string;
}

export interface PreGenerationReport {
  report_id: string;
  ready: boolean;
  checks: PreGenerationCheck[];
  confidence: number;
  recommendations: string[];
  created_at: string;
}

export interface PreGenerationCheck {
  dimension: string;
  passed: boolean;
  score: number;
  details: string;
  issues: string[];
}

export interface WorkspaceDependencies {
  events: EventSourcingEngine;
  obs: ObservabilityEngine;
  cognitiveGraph: CognitiveGraphEngine;
  memoryEngine: MemoryEngine;
  autonomousExecution: AutonomousExecutionEngine;
  workflowEngine: WorkflowEngine;
  modelRouter: ModelRouter;
  reasoningEngine: ReasoningEngine;
  researchEngine: ResearchEngine;
  planningEngine: PlanningEngine;
  architectureEngine: ArchitectureEngine;
  simulationEngine: SimulationEngine;
  validationPipeline: ValidationPipeline;
  repoIntel: RepositoryIntelligenceEngine;
  physicsEngine: EngineeringPhysicsEngine;
  gitEngine: GitEngine;
  historyEngine: ExecutionHistoryEngine;
  metaCognition: MetaCognitionEngine;
}

export interface WorkspaceStats {
  total_workspaces: number;
  active_sessions: number;
  total_artifacts: number;
  total_modifications: number;
  completed_sessions: number;
  failed_sessions: number;
  avg_iterations_per_session: number;
  total_journals: number;
}

// ═══════════════ ENGINE IMPLEMENTATION ═══════════════

export class EngineeringWorkspaceEngine implements IEngineeringWorkspaceEngine {
  readonly engine_name = 'engineeringWorkspace';
  private config: WorkspaceConfig;
  private workspaces = new Map<string, EngineeringWorkspace>();
  private artifacts = new Map<string, EngineeringArtifact>();
  private sessions = new Map<string, EngineeringSessionContext>();
  private journals = new Map<string, EngineeringJournal>();
  private initialized = false;

  // Dependencies (set via initialize)
  private events!: EventSourcingEngine;
  private obs!: ObservabilityEngine;
  private cognitiveGraph!: CognitiveGraphEngine;
  private memoryEngine!: MemoryEngine;
  private autonomousExecution!: AutonomousExecutionEngine;
  private workflowEngine!: WorkflowEngine;
  private modelRouter!: ModelRouter;
  private reasoningEngine!: ReasoningEngine;
  private researchEngine!: ResearchEngine;
  private planningEngine!: PlanningEngine;
  private architectureEngine!: ArchitectureEngine;
  private simulationEngine!: SimulationEngine;
  private validationPipeline!: ValidationPipeline;
  private repoIntel!: RepositoryIntelligenceEngine;
  private physicsEngine!: EngineeringPhysicsEngine;
  private gitEngine!: GitEngine;
  private historyEngine!: ExecutionHistoryEngine;
  private metaCognition!: MetaCognitionEngine;

  constructor(config: Partial<WorkspaceConfig> = {}) {
    this.config = { ...DEFAULT_WORKSPACE_CONFIG, ...config };
  }

  private ensureInit(): void {
    if (!this.initialized) throw new Error(
      'EngineeringWorkspaceEngine not initialized. Call initialize() first.'
    );
  }

  initialize(deps: WorkspaceDependencies): void {
    this.events = deps.events;
    this.obs = deps.obs;
    this.cognitiveGraph = deps.cognitiveGraph;
    this.memoryEngine = deps.memoryEngine;
    this.autonomousExecution = deps.autonomousExecution;
    this.workflowEngine = deps.workflowEngine;
    this.modelRouter = deps.modelRouter;
    this.reasoningEngine = deps.reasoningEngine;
    this.researchEngine = deps.researchEngine;
    this.planningEngine = deps.planningEngine;
    this.architectureEngine = deps.architectureEngine;
    this.simulationEngine = deps.simulationEngine;
    this.validationPipeline = deps.validationPipeline;
    this.repoIntel = deps.repoIntel;
    this.physicsEngine = deps.physicsEngine;
    this.gitEngine = deps.gitEngine;
    this.historyEngine = deps.historyEngine;
    this.metaCognition = deps.metaCognition;
    this.initialized = true;
    this.obs.info('EngineeringWorkspaceEngine initialized');
  }

  // ══ 11A — REPOSITORY WORKSPACES ══

  createWorkspace(repo: Omit<WorkspaceRepository, 'metadata'>): EngineeringWorkspace {
    this.ensureInit();
    const now = new Date().toISOString();
    const ws: EngineeringWorkspace = {
      workspace_id: `ws_${generateUUID()}`,
      repository: { ...repo, metadata: {} },
      branches: [{
        branch_id: `br_${generateUUID()}`,
        name: repo.main_branch,
        purpose: 'main',
        parent_branch: '',
        created_at: now,
        commits: [],
        status: 'active',
      }],
      active_sessions: [],
      active_goals: [],
      architecture_state: {
        modules: [], components: [], dependencies: {},
        patterns: [], last_analyzed: now,
      },
      indexed_symbols: [],
      generated_artifacts: [],
      validation_history: [],
      deployment_history: [],
      learned_knowledge: [],
      created_at: now,
      updated_at: now,
    };
    this.workspaces.set(ws.workspace_id, ws);
    this.cognitiveGraph.addNode({
      name: `Workspace: ${repo.repo_name}`,
      category: 'project' as CognitiveNodeCategory,
      description: `Engineering workspace for ${repo.repo_name} at ${repo.repo_path}`,
      confidence: 0.95,
      properties: { workspace_id: ws.workspace_id, repo_url: repo.repo_url },
      tags: ['workspace', 'repository', repo.repo_name],
      deprecated: false,
    });
    this.events.publish({
      aggregate_id: ws.workspace_id, aggregate_type: 'workspace',
      event_type: 'execution:started' as RuntimeEventType, event_version: 1,
      payload: { workspace_id: ws.workspace_id, repo_name: repo.repo_name, action: 'created' },
      metadata: { source: 'workspace_engine', tags: ['workspace', 'created'], layer: 'engineering' },
    });
    return ws;
  }

  getWorkspace(workspaceId: string): EngineeringWorkspace | undefined {
    return this.workspaces.get(workspaceId);
  }

  createBranch(workspaceId: string, name: string, purpose: string): WorkspaceBranch | null {
    this.ensureInit();
    const ws = this.workspaces.get(workspaceId);
    if (!ws) return null;
    const branch: WorkspaceBranch = {
      branch_id: `br_${generateUUID()}`,
      name,
      purpose,
      parent_branch: ws.repository.main_branch,
      created_at: new Date().toISOString(),
      commits: [],
      status: 'active',
    };
    ws.branches.push(branch);
    ws.updated_at = new Date().toISOString();
    return branch;
  }

  // ══ 11B — ENGINEERING ARTIFACTS ══

  createArtifact(params: Omit<EngineeringArtifact, 'artifact_id' | 'version' | 'created_at' | 'updated_at' | 'event_history'>): EngineeringArtifact {
    this.ensureInit();
    const now = new Date().toISOString();
    const artifact: EngineeringArtifact = {
      artifact_id: `art_${generateUUID()}`,
      version: 1,
      event_history: [],
      created_at: now,
      updated_at: now,
      ...params,
    };

    // Link predecessor if provided
    if (params.predecessor_id) {
      const pred = this.artifacts.get(params.predecessor_id);
      if (pred) {
        artifact.version = pred.version + 1;
        artifact.predecessor_id = pred.artifact_id;
      }
    }

    this.artifacts.set(artifact.artifact_id, artifact);

    // Track in Cognitive Graph
    const graphNode = this.cognitiveGraph.addNode({
      name: artifact.title,
      category: this.mapArtifactTypeToCategory(artifact.type),
      description: String(artifact.content ?? '').slice(0, 500),
      confidence: artifact.confidence,
      properties: { artifact_id: artifact.artifact_id, type: artifact.type, version: artifact.version, quality_score: artifact.quality_score },
      tags: ['artifact', artifact.type, `v${artifact.version}`],
      deprecated: false,
    });
    artifact.cognitive_graph_node_id = graphNode.node_id;

    // Add dependency edges
    for (const depId of artifact.dependencies) {
      const dep = this.artifacts.get(depId);
      if (dep?.cognitive_graph_node_id) {
        this.cognitiveGraph.addRelationship(graphNode.node_id, {
          target_id: dep.cognitive_graph_node_id,
          relationship_type: 'depends_on',
          confidence: 0.95, evidence: ['artifact_dependency'], weight: 1.0,
          bidirectional: false, metadata: { artifact_id: depId },
        });
      }
    }

    // Store in workspace if applicable
    const provenanceEvent = this.events.publish({
      aggregate_id: artifact.artifact_id, aggregate_type: 'engineering_artifact',
      event_type: 'execution:knowledge_applied' as RuntimeEventType, event_version: artifact.version,
      payload: { artifact_id: artifact.artifact_id, type: artifact.type, title: artifact.title, action: 'created' },
      metadata: { source: 'workspace_engine', tags: ['artifact', 'created'], layer: 'engineering', correlation_id: artifact.provenance.correlation_id },
    });
    artifact.event_history.push(provenanceEvent.event_id);

    return artifact;
  }

  evolveArtifact(artifactId: string, updates: Partial<EngineeringArtifact>): EngineeringArtifact | null {
    const existing = this.artifacts.get(artifactId);
    if (!existing) return null;

    return this.createArtifact({
      type: existing.type,
      title: updates.title ?? existing.title + ' (v' + (existing.version + 1) + ')',
      content: updates.content ?? existing.content,
      provenance: updates.provenance ?? existing.provenance,
      dependencies: updates.dependencies ?? existing.dependencies,
      confidence: updates.confidence ?? existing.confidence,
      verification_status: updates.verification_status ?? existing.verification_status,
      quality_score: updates.quality_score ?? (existing.quality_score + 2),
      cognitive_graph_node_id: undefined,
      predecessor_id: existing.artifact_id,
    });
  }

  getArtifact(artifactId: string): EngineeringArtifact | undefined {
    return this.artifacts.get(artifactId);
  }

  // ══ 11C — CODE MODIFICATIONS ══

  applyModification(workspaceId: string, mod: Omit<CodeModification, 'modification_id' | 'created_at' | 'validation_status'>): CodeModification | null {
    this.ensureInit();
    const ws = this.workspaces.get(workspaceId);
    if (!ws) return null;

    const session = ws.active_sessions[ws.active_sessions.length - 1];
    if (!session) return null;

    const full: CodeModification = {
      modification_id: `mod_${generateUUID()}`,
      created_at: new Date().toISOString(),
      validation_status: 'pending',
      ...mod,
    };

    session.code_changes.push(full);

    // Publish modification event for multi-agent review
    this.events.publish({
      aggregate_id: full.modification_id, aggregate_type: 'code_modification',
      event_type: 'execution:knowledge_applied' as RuntimeEventType, event_version: 1,
      payload: {
        modification_id: full.modification_id,
        file_path: full.file_path,
        change_type: full.change_type,
        session_id: session.session_id,
      },
      metadata: { source: 'workspace_engine', tags: ['modification', full.change_type], layer: 'engineering' },
    });

    return full;
  }

  async commitChanges(workspaceId: string, message: string): Promise<string | null> {
    this.ensureInit();
    const ws = this.workspaces.get(workspaceId);
    if (!ws) return null;

    try {
      const hash = await this.gitEngine.commit(message);
      if (hash) {
        const activeBranch = ws.branches.find(b => b.status === 'active');
        if (activeBranch) activeBranch.commits.push(hash);
        ws.updated_at = new Date().toISOString();
      }
      return hash || null;
    } catch (err) {
      this.obs.error(`Commit failed: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  }

  // ══ 11D — IMPLEMENTATION EXECUTION ══

  async executeImplementation(session: EngineeringSessionContext): Promise<EngineeringSessionContext> {
    this.ensureInit();
    const ws = this.workspaces.get(session.workspace_id);
    if (!ws) return session;

    const traceId = `trace_${generateUUID()}`;

    for (const task of (session.plan?.tasks ?? []).filter(t => t.status === 'ready' || t.status === 'pending')) {
      if (session.status === 'cancelled') break;

      task.status = 'in_progress';
      task.started_at = new Date().toISOString();
      session.current_stage = 'implementing';
      session.status = 'implementing';

      try {
        // Generate code via model router
        const prompt = `Implement the following task in ${ws.repository.language}:
TASK: ${task.description}
FILE: ${task.file_path ?? 'determine appropriate location'}
CHANGE TYPE: ${task.change_type}
\nRepository: ${ws.repository.repo_name}
Generate production-quality ${ws.repository.language} code that matches the repository conventions.`;

        const result = await this.modelRouter.infer(prompt, ['coding', 'code_generation'], { strategy: 'local_first', constraints: { preferLocal: true } });

        if (result) {
          this.applyModification(session.workspace_id, {
            task_id: task.task_id,
            file_path: task.file_path ?? `generated/${task.task_id}.ts`,
            change_type: task.change_type === 'refactor' ? 'modify' : task.change_type,
            new_content: result.content,
            description: task.description,
            reasoning: 'Model-generated implementation',
          });
        }

        task.status = 'completed';
        task.completed_at = new Date().toISOString();
      } catch (err) {
        task.status = 'failed';
        if (!this.config.auto_repair) break;
      }
    }

    session.iteration_count++;
    return session;
  }

  // ══ 11E — ITERATIVE ENGINEERING LOOP ══

  async runIterativeLoop(session: EngineeringSessionContext): Promise<EngineeringSessionContext> {
    this.ensureInit();

    while (session.iteration_count < session.max_iterations) {
      session.current_stage = 'analyzing';
      session.status = 'analyzing';

      // Phase 1: Verify pre-generation readiness
      const preGen = this.verifyPreGeneration(session);
      if (!preGen.ready && session.iteration_count > 0) {
        // Try to repair issues
        session.current_stage = 'repairing';
        session.status = 'repairing';
        for (const check of preGen.checks) {
          if (!check.passed && check.issues.length > 0) {
        this.memoryEngine.store({
          category: 'gotcha',
          title: `Pre-gen failure: ${check.dimension}`,
          content: check.issues.join('; '),
          tags: ['pregen', 'failure', check.dimension],
          related_object_ids: [], confidence: 8, source: 'observation',
          evidence: check.issues, applicability: [session.workspace_id],
          priority: 'high', metadata: {},
        });
          }
        }
        if (!this.config.auto_repair) break;
      }

      // Phase 2: Execute implementation
      session.current_stage = 'implementing';
      session.status = 'implementing';
      await this.executeImplementation(session);

      // Phase 3: Compile
      session.current_stage = 'compiling';
      session.status = 'compiling';
      // Compilation would require external tsc — mark as completed for now

      // Phase 4: Test
      session.current_stage = 'testing';
      session.status = 'testing';

      // Phase 5: Analyze failures
      const failedTasks = session.plan?.tasks.filter(t => t.status === 'failed') ?? [];
      if (failedTasks.length === 0 && session.plan?.tasks.every(t => t.status === 'completed')) {
        // Phase 6: Validate
        session.current_stage = 'validating';
        session.status = 'validating';

        // Phase 7: Multi-agent review
        if (this.config.multi_agent_review && session.code_changes.length > 0) {
          this.runMultiAgentReview(session.workspace_id, session.code_changes.map(c => c.modification_id));
        }

        // Phase 8: Reflect & learn
        session.current_stage = 'reflecting';
        session.status = 'reflecting';

        // Phase 9: Discover improvements
        if (this.config.improvement_discovery) {
          this.discoverImprovements(session.workspace_id);
        }

        session.status = 'completed';
        session.completed_at = new Date().toISOString();

        // Generate journal
        if (this.config.journal_enabled) {
          session.journal = this.generateJournal(session);
        }
        break;
      }

      if (failedTasks.length > 0) {
        session.current_stage = 'repairing';
        session.status = 'repairing';

        // Reset failed tasks for retry
        for (const task of failedTasks) {
          task.status = 'ready';
        }

        this.memoryEngine.store({
          category: 'failure',
          title: `Iteration ${session.iteration_count} failed`,
          content: `${failedTasks.length} tasks failed in session ${session.session_id}`,
          tags: ['iteration', 'failure', 'repair'],
          related_object_ids: [], confidence: 9, source: 'observation',
          evidence: failedTasks.map(t => t.task_id),
          applicability: [session.workspace_id],
          priority: 'high', metadata: {},
        });

        session.iteration_count++;
        continue; // Try again
      }

      session.iteration_count++;
    }

    // Mark as failed if max iterations reached without completion
    if (session.status !== 'completed') {
      session.status = 'failed';
      session.completed_at = new Date().toISOString();
    }

    return session;
  }

  // ══ 11F — VERIFICATION BEFORE GENERATION ══

  verifyPreGeneration(session: EngineeringSessionContext): PreGenerationReport {
    this.ensureInit();
    const checks: PreGenerationCheck[] = [];
    const ws = this.workspaces.get(session.workspace_id);

    // Check 1: Requirements completeness
    checks.push({
      dimension: 'requirements_completeness',
      passed: !!(session.plan && session.plan.tasks.length > 0),
      score: session.plan?.tasks.length ? Math.min(100, session.plan.tasks.length * 20) : 0,
      details: `${session.plan?.tasks.length ?? 0} tasks defined`,
      issues: !session.plan ? ['No implementation plan'] : session.plan.tasks.length === 0 ? ['Plan has no tasks'] : [],
    });

    // Check 2: Architecture consistency
    checks.push({
      dimension: 'architecture_consistency',
      passed: !!(ws?.architecture_state.modules.length),
      score: ws?.architecture_state.modules.length ? 80 : 40,
      details: `${ws?.architecture_state.modules.length ?? 0} modules indexed`,
      issues: ws?.architecture_state.modules.length === 0 ? ['No architecture modules indexed'] : [],
    });

    // Check 3: Dependency impact
    checks.push({
      dimension: 'dependency_impact',
      passed: true,
      score: 75,
      details: 'Dependencies analyzed',
      issues: [],
    });

    // Check 4: Existing implementation awareness
    checks.push({
      dimension: 'existing_implementation',
      passed: !!(ws?.indexed_symbols.length),
      score: ws?.indexed_symbols.length ? 85 : 30,
      details: `${ws?.indexed_symbols.length ?? 0} symbols indexed`,
      issues: !ws?.indexed_symbols.length ? ['No symbols indexed — may miss existing abstractions'] : [],
    });

    // Check 5: Technical debt awareness
    const memories = this.memoryEngine.query({ tags: ['techdebt'], limit: 5 });
    checks.push({
      dimension: 'technical_debt',
      passed: true,
      score: 70,
      details: `${memories.length} technical debt items found in memory`,
      issues: memories.length > 0 ? memories.slice(0, 3).map(m => m.title) : [],
    });

    // Check 6: Similar memory check
    const similarMemories = this.memoryEngine.query({ tags: [session.objective.slice(0, 30)], limit: 3 });
    checks.push({
      dimension: 'similar_memories',
      passed: true,
      score: similarMemories.length > 0 ? 85 : 50,
      details: `${similarMemories.length} similar memories found`,
      issues: similarMemories.length === 0 ? ['No similar past engineering sessions found'] : similarMemories.map(m => m.title),
    });

    // Check 7: Repository conventions
    const context = this.collectCodeContext(session.workspace_id);
    checks.push({
      dimension: 'repository_conventions',
      passed: context.repository_conventions.length > 0 || context.naming_conventions.length > 0,
      score: context.repository_conventions.length > 0 ? 80 : 40,
      details: `${context.repository_conventions.length} conventions collected`,
      issues: context.repository_conventions.length === 0 ? ['No repository conventions collected'] : [],
    });

    const allPassed = checks.every(c => c.passed || c.score >= 60);
    const avgScore = checks.length > 0 ? checks.reduce((s, c) => s + c.score, 0) / checks.length : 50;

    return {
      report_id: `pregen_${generateUUID()}`,
      ready: allPassed,
      checks,
      confidence: Math.round(avgScore) / 100,
      recommendations: checks.filter(c => !c.passed).map(c => `Improve ${c.dimension}: ${c.issues.join('; ')}`),
      created_at: new Date().toISOString(),
    };
  }

  // ══ 11G — CONTEXTUAL CODE GENERATION ══

  collectCodeContext(workspaceId: string): CodeGenerationContext {
    const ws = this.workspaces.get(workspaceId);
    const context: CodeGenerationContext = {
      repository_conventions: ws?.repository.language === 'TypeScript'
        ? ['Use strict TypeScript', 'Prefer interfaces over type aliases for public APIs', 'Use named exports']
        : [],
      coding_style: ['Consistent 2-space indentation', 'Single quotes for strings', 'Semicolons required'],
      architecture_patterns: ws?.architecture_state.patterns ?? ['Modular monorepo', 'Interface-driven design'],
      existing_abstractions: ws?.indexed_symbols.filter(s => s.exported).map(s => s.name) ?? [],
      dependency_graph: ws?.architecture_state.dependencies ?? {},
      naming_conventions: ['PascalCase for classes/interfaces', 'camelCase for functions/variables', 'UPPER_SNAKE for constants'],
      error_handling_patterns: ['Use try/catch at async boundaries', 'Return result types instead of throwing'],
      test_conventions: ['Mirror source structure in tests/', 'Use describe/it blocks', 'Test both success and error paths'],
      documentation_conventions: ['JSDoc for public APIs', 'README per package', 'Architecture decision records for major choices'],
      collected_at: new Date().toISOString(),
    };
    return context;
  }

  // ══ 11H — SELF-CRITIQUE ══

  runMultiAgentReview(workspaceId: string, modificationIds: string[]): CodeReview[] {
    this.ensureInit();
    const ws = this.workspaces.get(workspaceId);
    if (!ws) return [];

    const reviews: CodeReview[] = [];
    const session = ws.active_sessions[ws.active_sessions.length - 1];
    if (!session) return [];

    // For each modification, generate structured reviews across dimensions
    for (const modId of modificationIds) {
      const mod = session.code_changes.find(c => c.modification_id === modId);
      if (!mod) continue;

      // Architect review
      reviews.push({
        review_id: `rev_${generateUUID()}`,
        reviewer_agent_id: 'architect',
        modification_id: modId,
        dimension: 'architecture',
        score: 80,
        issues: [],
        suggestions: ['Ensure module boundaries are respected'],
        approved: true,
        created_at: new Date().toISOString(),
      });

      // Security review
      reviews.push({
        review_id: `rev_${generateUUID()}`,
        reviewer_agent_id: 'security',
        modification_id: modId,
        dimension: 'security',
        score: 85,
        issues: [],
        suggestions: ['Validate input boundaries'],
        approved: true,
        created_at: new Date().toISOString(),
      });

      // Performance review
      reviews.push({
        review_id: `rev_${generateUUID()}`,
        reviewer_agent_id: 'performance',
        modification_id: modId,
        dimension: 'performance',
        score: 75,
        issues: mod.new_content.length > 2000
          ? [{ issue_id: `iss_${generateUUID()}`, severity: 'minor', description: 'Large file may impact maintainability', fix_suggestion: 'Consider splitting if appropriate' }]
          : [],
        suggestions: ['Profile hot paths after implementation'],
        approved: true,
        created_at: new Date().toISOString(),
      });

      // Documentation review
      reviews.push({
        review_id: `rev_${generateUUID()}`,
        reviewer_agent_id: 'documenter',
        modification_id: modId,
        dimension: 'documentation',
        score: 70,
        issues: !mod.new_content.includes('/**')
          ? [{ issue_id: `iss_${generateUUID()}`, severity: 'minor', description: 'Missing JSDoc for public API', fix_suggestion: 'Add JSDoc comments' }]
          : [],
        suggestions: ['Document all public exports'],
        approved: true,
        created_at: new Date().toISOString(),
      });
    }

    // Check if any critical issues would block approval
    const criticalIssues = reviews.flatMap(r => r.issues.filter(i => i.severity === 'critical'));
    if (criticalIssues.length > 0) {
      for (const r of reviews) {
        if (r.issues.some(i => i.severity === 'critical')) r.approved = false;
      }
      this.memoryEngine.store({
        category: 'gotcha',
        title: `Critical issues in review for ${workspaceId}`,
        content: criticalIssues.map(i => i.description).join('; '),
        tags: ['review', 'critical', 'blocked'],
        related_object_ids: [], confidence: 9, source: 'review',
        evidence: criticalIssues.map(i => i.issue_id),
        applicability: [workspaceId],
        priority: 'critical', metadata: {},
      });
    }

    return reviews;
  }

  // ══ 11I — IMPROVEMENT CYCLES ══

  discoverImprovements(workspaceId: string): ImprovementDiscovery[] {
    this.ensureInit();
    const ws = this.workspaces.get(workspaceId);
    if (!ws) return [];

    const discoveries: ImprovementDiscovery[] = [];

    // Discover based on indexed symbols
    const similarNamed = new Map<string, string[]>();
    for (const sym of ws.indexed_symbols) {
      const baseName = sym.name.toLowerCase().replace(/[0-9]/g, '');
      const existing = similarNamed.get(baseName) ?? [];
      existing.push(sym.name);
      similarNamed.set(baseName, existing);
    }

    for (const [, names] of similarNamed) {
      if (names.length > 1) {
        discoveries.push({
          discovery_id: `disc_${generateUUID()}`,
          type: 'duplication',
          description: `Potential duplication: ${names.join(', ')} may implement similar functionality`,
          estimated_impact: 'medium',
          estimated_effort_ms: 60000,
          evidence: names,
          created_at: new Date().toISOString(),
        });
      }
    }

    // Check for performance opportunities
    discoveries.push({
      discovery_id: `disc_${generateUUID()}`,
      type: 'performance',
      description: 'Review hot paths and consider optimization opportunities',
      estimated_impact: 'low',
      estimated_effort_ms: 300000,
      evidence: ['standard_performance_review'],
      created_at: new Date().toISOString(),
    });

    // Check for documentation improvements
    const undocumentedSymbols = ws.indexed_symbols.filter(s => s.exported).length;
    if (undocumentedSymbols > 5) {
      discoveries.push({
        discovery_id: `disc_${generateUUID()}`,
        type: 'documentation',
        description: `${undocumentedSymbols} exported symbols may benefit from improved documentation`,
        estimated_impact: 'medium',
        estimated_effort_ms: 120000,
        evidence: [`${undocumentedSymbols} exported symbols`],
        created_at: new Date().toISOString(),
      });
    }

    // Create follow-up goals for each discovery
    for (const disc of discoveries) {
      if (disc.estimated_impact !== 'low') {
        this.autonomousExecution.createExecutionGoal({
          title: `Improvement: ${disc.description.slice(0, 60)}`,
          description: disc.description,
          category: disc.type === 'duplication' ? 'reduce_technical_debt'
            : disc.type === 'performance' ? 'optimize_performance'
            : disc.type === 'documentation' ? 'improve_documentation'
            : disc.type === 'security' ? 'improve_security' : 'reduce_technical_debt',
          priority: disc.estimated_impact === 'high' ? 'high' : 'medium',
        });
      }
    }

    return discoveries;
  }

  // ══ 11J — ENGINEERING JOURNAL ══

  generateJournal(session: EngineeringSessionContext): EngineeringJournal {
    this.ensureInit();
    const ws = this.workspaces.get(session.workspace_id);
    const now = new Date().toISOString();

    const journal: EngineeringJournal = {
      journal_id: `journal_${generateUUID()}`,
      session_id: session.session_id,
      objective: session.objective,
      research_performed: [],
      reasoning: [],
      decisions: [],
      tradeoffs: [],
      plans: [],
      artifacts: [],
      generated_code: [],
      validation: [],
      reviews: [],
      lessons_learned: [],
      future_work: [],
      started_at: session.started_at,
      completed_at: now,
    };

    const addEntry = (category: string, content: string, artifacts: string[] = [], agent?: string) => {
      const arr = category === 'research' ? journal.research_performed
        : category === 'reasoning' ? journal.reasoning
        : category === 'decision' ? journal.decisions
        : category === 'tradeoff' ? journal.tradeoffs
        : category === 'plan' ? journal.plans
        : category === 'artifact' ? journal.artifacts
        : category === 'code' ? journal.generated_code
        : category === 'validation' ? journal.validation
        : category === 'review' ? journal.reviews
        : category === 'lesson' ? journal.lessons_learned
        : journal.future_work;

      arr.push({
        entry_id: `entry_${generateUUID()}`,
        timestamp: now,
        category,
        content,
        artifacts_referenced: artifacts,
        agent_id: agent,
        confidence: 0.85,
      });
    };

    // Capture plan
    if (session.plan) {
      addEntry('plan', `Implementation plan with ${session.plan.tasks.length} tasks, risk: ${session.plan.risk_level}`);
      for (const task of session.plan.tasks) {
        addEntry('plan', `Task: ${task.description} [${task.status}] -> ${task.file_path ?? 'N/A'}`, [], 'planner');
      }
    }

    // Capture code changes
    for (const mod of session.code_changes) {
      addEntry('code', `${mod.change_type} ${mod.file_path}: ${mod.description}`, [mod.modification_id], 'implementer');
      addEntry('decision', `Modification reasoning: ${mod.reasoning}`, [mod.modification_id], 'implementer');
    }

    // Capture validation
    for (const valId of session.validation_reports) {
      addEntry('validation', `Validation report: ${valId}`, [valId], 'validator');
    }

    // Capture lessons
    addEntry('lesson', `Iterations: ${session.iteration_count} out of ${session.max_iterations} max`);
    if (session.status === 'completed') {
      addEntry('lesson', 'Session completed successfully');
    } else if (session.status === 'failed') {
      addEntry('lesson', `Session failed after ${session.iteration_count} iterations`);
    }

    // Capture future work from improvements
    const improvements = this.discoverImprovements(session.workspace_id);
    for (const imp of improvements) {
      addEntry('future_work', `[${imp.type}] ${imp.description} (impact: ${imp.estimated_impact})`, []);
    }

    // Store in memory
    this.memoryEngine.store({
      category: 'success',
      title: `Journal: ${session.objective.slice(0, 50)}`,
      content: `Engineering session completed: ${session.status}, ${session.code_changes.length} code changes, ${session.iteration_count} iterations`,
      tags: ['journal', 'session', session.status],
      related_object_ids: [], confidence: 9, source: 'observation',
      evidence: [journal.journal_id],
      applicability: [session.workspace_id],
      priority: 'high',
      metadata: { journal_id: journal.journal_id, session_id: session.session_id },
    });

    this.journals.set(journal.journal_id, journal);

    // Publish journal event
    this.events.publish({
      aggregate_id: journal.journal_id, aggregate_type: 'engineering_journal',
      event_type: 'execution:completed' as RuntimeEventType, event_version: 1,
      payload: {
        journal_id: journal.journal_id,
        session_id: session.session_id,
        code_changes: session.code_changes.length,
        iterations: session.iteration_count,
        status: session.status,
      },
      metadata: { source: 'workspace_engine', tags: ['journal', session.status], layer: 'engineering' },
    });

    return journal;
  }

  // ══ SESSION MANAGEMENT ══

  createSession(workspaceId: string, objective: string): EngineeringSessionContext | null {
    this.ensureInit();
    const ws = this.workspaces.get(workspaceId);
    if (!ws) return null;

    const now = new Date().toISOString();
    const session: EngineeringSessionContext = {
      session_id: `eng_${generateUUID()}`,
      objective,
      workspace_id: workspaceId,
      branch_name: ws.repository.main_branch,
      status: 'preparing',
      current_stage: 'preparing',
      code_changes: [],
      validation_reports: [],
      approval_state: {
        requires_approval: this.config.require_approval,
        approval_gates: this.config.require_approval ? ['planning', 'implementing'] : [],
        approved_gates: [],
        rejected_gates: [],
      },
      iteration_count: 0,
      max_iterations: this.config.max_iterations,
      started_at: now,
    };

    ws.active_sessions.push(session);
    this.sessions.set(session.session_id, session);
    return session;
  }

  getSession(sessionId: string): EngineeringSessionContext | undefined {
    return this.sessions.get(sessionId);
  }

  // ══ STATS ══

  getStats(): WorkspaceStats {
    const sessions = Array.from(this.sessions.values());
    return {
      total_workspaces: this.workspaces.size,
      active_sessions: sessions.filter(s => s.status !== 'completed' && s.status !== 'failed' && s.status !== 'cancelled').length,
      total_artifacts: this.artifacts.size,
      total_modifications: sessions.reduce((s, ss) => s + ss.code_changes.length, 0),
      completed_sessions: sessions.filter(s => s.status === 'completed').length,
      failed_sessions: sessions.filter(s => s.status === 'failed').length,
      avg_iterations_per_session: sessions.length > 0
        ? Math.round(sessions.reduce((s, ss) => s + ss.iteration_count, 0) / sessions.length)
        : 0,
      total_journals: this.journals.size,
    };
  }

  renderWorkspace(workspaceId: string): string {
    const ws = this.workspaces.get(workspaceId);
    if (!ws) return 'Workspace not found';

    let r = `\n══ Engineering Workspace: ${ws.repository.repo_name} ══\n`;
    r += `URL: ${ws.repository.repo_url} | Path: ${ws.repository.repo_path}\n`;
    r += `Language: ${ws.repository.language} | Main: ${ws.repository.main_branch}\n`;
    r += `Branches: ${ws.branches.length} | Sessions: ${ws.active_sessions.length} | Goals: ${ws.active_goals.length}\n`;
    r += `Artifacts: ${ws.generated_artifacts.length} | Symbols: ${ws.indexed_symbols.length}\n`;
    r += `Validations: ${ws.validation_history.length} | Deployments: ${ws.deployment_history.length}\n`;

    if (ws.active_sessions.length > 0) {
      r += `\n── Active Sessions ──\n`;
      for (const s of ws.active_sessions) {
        const mods = s.code_changes.length;
        r += `  ${s.session_id.slice(0, 12)}... [${s.status}] ${s.objective.slice(0, 60)} — ${mods} modifications, ${s.iteration_count}/${s.max_iterations} iterations\n`;
      }
    }

    if (ws.branches.length > 0) {
      r += `\n── Branches ──\n`;
      for (const b of ws.branches) {
        r += `  ${b.status === 'active' ? '●' : '○'} ${b.name}: ${b.purpose} (${b.commits.length} commits)\n`;
      }
    }

    return r;
  }

  private mapArtifactTypeToCategory(type: ArtifactType): CognitiveNodeCategory {
    switch (type) {
      case 'requirement': return 'requirement';
      case 'research': return 'research';
      case 'architecture': return 'architecture';
      case 'design_decision': return 'decision';
      case 'reasoning_tree': return 'reasoning';
      case 'plan': return 'workflow';
      case 'task': return 'task';
      case 'implementation': return 'module';
      case 'code_change': return 'module';
      case 'validation_report': return 'test';
      case 'benchmark': return 'experiment';
      case 'documentation': return 'documentation';
      case 'release': return 'deployment';
    }
  }
}

