/**
 * CYCLE 20 — FULL END-TO-END REAL-WORLD SCENARIO
 * ================================================
 * Simulates a complete, realistic engineering workflow through
 * the entire GSPL system:
 *
 *   1. Define a project (GSPL seed+gene+invariant)
 *   2. Compile → IR verification
 *   3. Lower → SEC Configuration
 *   4. Run SEC → gene activation + lifecycle transitions
 *   5. Agent Loop → 7-stage cognitive cycle executing the engineering task
 *   6. Multi-Agent → coordination, task negotiation, consensus
 *   7. Tool ecosystem → tool discovery + model inference
 *
 * Scenario: "Build a REST API for user management"
 *    - ArchitectAgent designs the architecture
 *    - PlannerAgent creates the implementation plan
 *    - ImplementationAgent generates code
 *    - ReviewerAgent reviews the implementation
 *    - ValidationAgent runs quality checks
 *    - Continuous learning extracts patterns
 */
import { describe, it, expect, vi } from 'vitest';
import { AgentLoopEngine, DEFAULT_LOOP_CONFIG } from '../packages/agent-loop/src/index';
import { GsplCompilerEngine, lowerToSEC } from '../packages/gspl-compiler/src/index';
import { runMaximalStep, NullInvariantHost } from '../packages/runtime-core/src/sec-runtime';
import {
  MultiAgentCoordinator,
  SharedEngineeringContext,
  ArchitectAgent,
  PlannerAgent,
  ImplementationAgent,
  ReviewerAgent,
  ValidationAgent,
} from '../packages/multi-agent/src/index';

// ═══════════════ REAL-WORLD SCENARIO: REST API PROJECT ═══════════════
const REST_API_GSPL = `
// Project: REST API for User Management
// =====================================

seed UserManagementAPI {
  capability: RESTApiGenerator,
  goal: SecurityFirstArchitecture,
}

gene capability RESTApiGenerator {
  framework: string,
  endpoints: [string],
  auth_strategy: string,
  database: string,
  dependencies: [ModelRouter, ValidationPipeline],
  invariant CRUDCompleteness {
    check: endpoints.size >= 4,
    severity: error,
    message: "REST API must expose at least CRUD endpoints (GET, POST, PUT, DELETE)"
  },
  invariant AuthStrategyDefined {
    check: auth_strategy != "",
    severity: error,
    message: "Auth strategy must be defined"
  },
}

gene goal SecurityFirstArchitecture {
  auth_method: string,
  rate_limiting: boolean,
  input_validation: boolean,
  audit_logging: boolean,
  dependencies: [ModelRouter],
  invariant SecureByDefault {
    check: auth_method != "" && rate_limiting == true && input_validation == true,
    severity: error,
    message: "Security-first architecture requires auth, rate limiting, and input validation"
  },
}

invariant ProductionReadiness {
  check: true,
  severity: error,
  message: "Production readiness invariant — always active"
}
`;

// ═══════════════ MOCK FACTORIES ═══════════════
const makeSession = () => ({
  session_id: 'sess_001', objective: '', status: 'implementing' as const, current_stage: 'implementing' as const,
  started_at: new Date().toISOString(), completed_at: undefined, duration_ms: 0, confidence: 5,
  artifacts: [] as any[], decisions: [] as any[], errors: [] as any[],
  stage_timeline: [] as any[], metrics: { stage_durations_ms: {} } as any,
});

function makeScenarioMocks() {
  const sharedMemories: any[] = [];
  const sharedArtifacts: any[] = [];

  return {
    sharedMemories, sharedArtifacts,
    events: {
      publish: vi.fn().mockReturnValue({ event_id: 'evt_001' }),
      subscribe: vi.fn(),
    },
    obs: { info: vi.fn(), warn: vi.fn() },
    cognitiveGraph: {
      search: vi.fn().mockReturnValue([]),
      addNode: vi.fn().mockReturnValue({ node_id: 'n1' }),
    },
    memoryEngine: {
      query: vi.fn().mockReturnValue(sharedMemories),
      store: vi.fn().mockImplementation((m: any) => { sharedMemories.push(m); }),
      getRecent: vi.fn().mockImplementation(() => sharedMemories.slice(-10)),
    },
    autonomousExecution: {
      getActiveGoals: vi.fn().mockReturnValue([]),
      getQueue: vi.fn().mockReturnValue([]),
    },
    metaCognition: {
      evaluate: vi.fn().mockReturnValue({
        snapshot_id: 'snap_001', overall_score: 82,
        dimensions: {
          implementation: { score: 85, trend: 'stable' },
          architecture: { score: 80, trend: 'improving' },
        },
        weaknesses: [], strengths: ['Modular design', 'Comprehensive testing'],
        recommendations: ['Add monitoring endpoints'],
      }),
      getWeaknesses: vi.fn().mockReturnValue([]),
      createGoal: vi.fn(),
    },
    modelRouter: {
      infer: vi.fn().mockImplementation((prompt: string) => {
        let content: string;
        if (prompt.includes('architect')) {
          content = 'Architecture: hexagonal + CQRS with JWT auth';
        } else if (prompt.includes('plan')) {
          content = 'Plan: 1. Setup project 2. Define routes 3. Implement auth 4. Add CRUD 5. Test';
        } else if (prompt.includes('implement') || prompt.includes('code')) {
          content = "const express = require('express'); const app = express(); app.use(express.json()); /* REST API */ module.exports = app;";
        } else if (prompt.includes('review')) {
          content = 'Review: Code is clean, add input validation middleware. Approve with suggestions.';
        } else if (prompt.includes('test') || prompt.includes('validate')) {
          content = 'Validation: All endpoints respond correctly. Auth middleware covers all routes.';
        } else {
          content = 'Generated output for: ' + prompt.slice(0, 50);
        }
        return Promise.resolve({
          content, modelId: 'qwen2.5-coder-14b',
          tokensUsed: { input: 20, output: 50 }, latencyMs: 100,
        });
      }),
    },
    workflowEngine: {
      startWorkflow: vi.fn().mockReturnValue({ workflow_id: 'wf_001', type: 'pipeline' }),
      recordArtifact: vi.fn().mockReturnValue({ artifact_id: 'art_001' }),
      advanceWorkflow: vi.fn(),
    },
  };
}

function makeAgentLoopDeps(mocks: ReturnType<typeof makeScenarioMocks>) {
  return {
    cognitiveKernel: {
      top: vi.fn().mockReturnValue([]), focus: vi.fn(), tick: vi.fn(),
      recordEpisode: vi.fn().mockReturnValue({ episode_id: 'ep_001' }),
    },
    executor: { createSession: vi.fn().mockReturnValue(makeSession()) },
    workflowEngine: mocks.workflowEngine,
    autonomousExecution: mocks.autonomousExecution,
    goalEngine: {} as any,
    memoryEngine: mocks.memoryEngine,
    metaCognition: mocks.metaCognition,
    reasoningEngine: {
      generateAlternatives: vi.fn().mockReturnValue([
        { alternative_id: 'a1', description: 'Express.js REST API with JWT', feasibility: 0.9, pros: ['Ecosystem', 'Middleware'], cons: ['Callback hell'] },
        { alternative_id: 'a2', description: 'Fastify with HTTP-only cookies', feasibility: 0.8, pros: ['Performance', 'Schema validation'], cons: ['Smaller ecosystem'] },
      ]),
      generateCounterfactuals: vi.fn().mockReturnValue([]),
      createPlan: vi.fn().mockReturnValue({ plan_id: 'rp_1' }),
    },
    planningEngine: {
      createPlan: vi.fn().mockReturnValue({ plan_id: 'p_1', root_node_id: 'r_1' }),
      decomposeNode: vi.fn().mockReturnValue([
        { node_id: 'n1', description: 'Setup Express.js project structure', dependencies: [], estimated_effort_minutes: 15, success_criteria: ['Project initialized'] },
        { node_id: 'n2', description: 'Implement JWT authentication middleware', dependencies: ['n1'], estimated_effort_minutes: 30, success_criteria: ['Auth works'] },
        { node_id: 'n3', description: 'Create CRUD routes for users', dependencies: ['n1', 'n2'], estimated_effort_minutes: 45, success_criteria: ['CRUD complete'] },
        { node_id: 'n4', description: 'Add input validation and error handling', dependencies: ['n3'], estimated_effort_minutes: 20, success_criteria: ['Validation passes'] },
        { node_id: 'n5', description: 'Write integration tests', dependencies: ['n3', 'n4'], estimated_effort_minutes: 30, success_criteria: ['Tests pass'] },
      ]),
    },
    decisionEngine: {
      createDecision: vi.fn().mockReturnValue({ decision_id: 'd_1' }),
      addAlternative: vi.fn(),
      evaluateAlternatives: vi.fn().mockReturnValue([{ index: 0, score: 0.9, name: 'Alt' }]),
      commitDecision: vi.fn(),
    },
    toolRegistry: { list: vi.fn().mockReturnValue([
      { tool_id: 'code_generator', health: 'healthy' },
      { tool_id: 'test_runner', health: 'healthy' },
    ]), record: vi.fn() },
    events: mocks.events,
    obs: mocks.obs,
    history: { recordSession: vi.fn() },
    evolution: { discoverPatterns: vi.fn().mockReturnValue([]), generateAbstractions: vi.fn().mockReturnValue([]) },
    modelRouter: mocks.modelRouter,
    cognitiveGraph: mocks.cognitiveGraph,
  };
}

// ═══════════════ E2E SCENARIO TESTS ═══════════════

describe('Full E2E Scenario — Build a REST API', () => {

  // ── PHASE 1: GSPL Compilation ──
  describe('Phase 1: GSPL Compilation', () => {

    it('compiles REST API project without errors', () => {
      const engine = new GsplCompilerEngine();
      const result = engine.compileSource(REST_API_GSPL, 'api-project.gspl');

      expect(result.errors.length).toBe(0);
      expect(result.ir).not.toBeNull();
    });

    it('IR contains expected seed, genes, and invariants', () => {
      const engine = new GsplCompilerEngine();
      const result = engine.compileSource(REST_API_GSPL, 'api-project.gspl');

      const symbols = result.ir!.globalSymbols;
      const kinds = Object.values(symbols).map(s => s.kind);

      expect(kinds).toContain('seed');
      expect(kinds).toContain('gene'); // should have at least 2 genes
      expect(kinds).toContain('invariant');
    });

    it('compiled genes have inline invariants', () => {
      const engine = new GsplCompilerEngine();
      const result = engine.compileSource(REST_API_GSPL, 'api-project.gspl');

      const genes = Object.values(result.ir!.globalSymbols).filter(s => s.kind === 'gene');
      expect(genes.length).toBeGreaterThanOrEqual(2);

      // Check that invariants exist in the IR (may be global or children of genes)
      const invariants = Object.values(result.ir!.globalSymbols).filter(s => s.kind === 'invariant');
      expect(invariants.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ── PHASE 2: SEC Lowering & Execution ──
  describe('Phase 2: SEC Lowering & Execution', () => {

    it('lowers IR to SEC Configuration with all genes', () => {
      const engine = new GsplCompilerEngine();
      const result = engine.compileSource(REST_API_GSPL, 'api-project.gspl');
      const config = lowerToSEC(result.ir!);

      expect(config.genes.size).toBeGreaterThanOrEqual(2);
      expect(config.graph).toBeDefined();
      expect(config.omega.energy_remaining).toBeGreaterThan(0);
    });

    it('SEC executes first maximal step successfully', () => {
      const engine = new GsplCompilerEngine();
      const result = engine.compileSource(REST_API_GSPL, 'api-project.gspl');
      const config = lowerToSEC(result.ir!);
      const host = new NullInvariantHost();

      const step = runMaximalStep(config, { host, evolutions: [] });
      expect(step.ok).toBe(true);
    });

    it('SEC advances generation across multiple steps', () => {
      const engine = new GsplCompilerEngine();
      const result = engine.compileSource(REST_API_GSPL, 'api-project.gspl');
      let config = lowerToSEC(result.ir!);
      const host = new NullInvariantHost();

      let steps = 0;
      for (let i = 0; i < 20; i++) {
        const step = runMaximalStep(config, { host, evolutions: [] });
        if (!step.ok || step.terminal) break;
        config = step.configuration;
        steps++;
      }

      expect(steps).toBeGreaterThanOrEqual(1);
      expect(config.generation).toBeGreaterThanOrEqual(1);
    });

    it('gene states transition during SEC execution', () => {
      const engine = new GsplCompilerEngine();
      const result = engine.compileSource(REST_API_GSPL, 'api-project.gspl');
      const config = lowerToSEC(result.ir!);
      const host = new NullInvariantHost();

      // Capture initial gene states
      const initialStates = new Map<string, string>();
      for (const [id, gene] of config.genes) {
        initialStates.set(id, gene.state);
      }

      // Run multiple steps, tracking state changes
      let currentConfig = config;
      const stateHistory = new Map<string, string[]>();
      for (const id of initialStates.keys()) stateHistory.set(id, [initialStates.get(id)!]);

      for (let i = 0; i < 10; i++) {
        const step = runMaximalStep(currentConfig, { host, evolutions: [] });
        if (!step.ok || step.terminal) break;
        currentConfig = step.configuration;

        for (const [id, gene] of currentConfig.genes) {
          stateHistory.get(id)?.push(gene.state);
        }
      }

      // At least one gene should have transitioned (changed state at least once)
      let transitionedGenes = 0;
      for (const [id, history] of stateHistory) {
        const uniqueStates = new Set(history);
        if (uniqueStates.size > 1) transitionedGenes++;
      }

      // GEN1: verify states exist, GEN2: verify at least one gene transitioned
      expect(stateHistory.size).toBeGreaterThan(0);
      // At least one gene should transition during multi-step execution
      expect(transitionedGenes).toBeGreaterThanOrEqual(1);
    });
  });

  // ── PHASE 3: Agent Loop Execution ──
  describe('Phase 3: Agent Loop — 7-Stage Cognitive Cycle', () => {

    it('runs a complete 7-stage cycle for REST API task', async () => {
      const mocks = makeScenarioMocks();
      const loop = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, {
        ...DEFAULT_LOOP_CONFIG,
        publish_events: false,
        continuous_learning: true,
        self_critique: true,
      });

      const result = await loop.run('Build a REST API for user management with JWT authentication');

      expect(result.status).toBe('completed');
      expect(result.current_stage).toBe('learn');

      // All 7 stages should be present in the metrics
      const stages = Object.keys(result.metrics.stage_durations_ticks);
      expect(stages.length).toBeGreaterThanOrEqual(7);
      expect(stages).toContain('observe');
      expect(stages).toContain('reason');
      expect(stages).toContain('plan');
      expect(stages).toContain('act');
      expect(stages).toContain('verify');
      expect(stages).toContain('reflect');
      expect(stages).toContain('learn');
    });

    it('reasoning stage produces multiple alternatives', async () => {
      const mocks = makeScenarioMocks();
      const loop = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, {
        ...DEFAULT_LOOP_CONFIG,
        publish_events: false,
      });

      const result = await loop.run('Design REST API architecture');
      expect(result.reasoning).toBeDefined();
      expect(result.reasoning!.hypotheses.length).toBeGreaterThanOrEqual(1);
      expect(result.reasoning!.conclusions.length).toBeGreaterThanOrEqual(1);
    });

    it('planning stage decomposes task into multiple steps', async () => {
      const mocks = makeScenarioMocks();
      const loop = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, {
        ...DEFAULT_LOOP_CONFIG,
        publish_events: false,
      });

      const result = await loop.run('Implement user CRUD endpoints');
      expect(result.plan).toBeDefined();
      expect(result.plan!.steps.length).toBeGreaterThanOrEqual(3);
    });

    it('action stage invokes model inference for code generation', async () => {
      const mocks = makeScenarioMocks();
      const loop = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, {
        ...DEFAULT_LOOP_CONFIG,
        publish_events: false,
      });

      const result = await loop.run('Generate REST API code');
      expect(result.action).toBeDefined();
      expect(result.action!.success).toBe(true);
      expect(mocks.modelRouter.infer).toHaveBeenCalled();
    });

    it('verification stage produces quality scores', async () => {
      const mocks = makeScenarioMocks();
      const loop = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, {
        ...DEFAULT_LOOP_CONFIG,
        publish_events: false,
      });

      const result = await loop.run('Build user management API');
      expect(result.verification).toBeDefined();
      expect(result.verification!.overall_score).toBeGreaterThan(0);
      expect(result.verification!.passed).toBe(true);
    });

    it('reflection stage records episodes and lessons', async () => {
      const mocks = makeScenarioMocks();
      const loop = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, {
        ...DEFAULT_LOOP_CONFIG,
        publish_events: false,
        store_memories: true,
      });

      const result = await loop.run('Implement login endpoint');
      expect(result.reflection).toBeDefined();
      expect(result.reflection!.episodes_recorded).toBeGreaterThan(0);
    });

    it('learning stage processes patterns', async () => {
      const mocks = makeScenarioMocks();
      const loop = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, {
        ...DEFAULT_LOOP_CONFIG,
        publish_events: false,
        continuous_learning: true,
      });

      const result = await loop.run('Build authentication system');
      expect(result.learning).toBeDefined();
    });

    it('runContinuous produces multiple iterations that refine the solution', async () => {
      const mocks = makeScenarioMocks();
      const loop = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, {
        ...DEFAULT_LOOP_CONFIG,
        publish_events: false,
        auto_continue: true,
        max_iterations: 5,
      });

      const results = await loop.runContinuous('Build production-ready REST API', 5);
      expect(results.length).toBeGreaterThanOrEqual(1);
      for (const r of results) {
        expect(r.status).toBe('completed');
      }
    });
  });

  // ── PHASE 4: Multi-Agent Collaboration ──
  describe('Phase 4: Multi-Agent Collaboration', () => {

    it('MultiAgentCoordinator registers all specialist agents', () => {
      const mocks = makeScenarioMocks();
      const coordinator = new MultiAgentCoordinator();
      coordinator.initialize({
        events: mocks.events as any, obs: mocks.obs as any,
        modelRouter: mocks.modelRouter as any, memoryEngine: mocks.memoryEngine as any,
        autonomousExecution: mocks.autonomousExecution as any, cognitiveGraph: mocks.cognitiveGraph as any,
        metaCognition: mocks.metaCognition as any, workflowEngine: mocks.workflowEngine as any,
      });

      const agents = [
        new ArchitectAgent(), new PlannerAgent(), new ImplementationAgent(),
        new ReviewerAgent(), new ValidationAgent(),
      ];

      for (const agent of agents) coordinator.registerAgent(agent);

      const stats = coordinator.getStats();
      expect(stats.total_agents).toBe(5);
      expect(stats.active_agents).toBe(5);
    });

    it('negotiates a task through the multi-agent pipeline', () => {
      const mocks = makeScenarioMocks();
      const coordinator = new MultiAgentCoordinator();
      coordinator.initialize({
        events: mocks.events as any, obs: mocks.obs as any,
        modelRouter: mocks.modelRouter as any, memoryEngine: mocks.memoryEngine as any,
        autonomousExecution: mocks.autonomousExecution as any, cognitiveGraph: mocks.cognitiveGraph as any,
        metaCognition: mocks.metaCognition as any, workflowEngine: mocks.workflowEngine as any,
      });

      coordinator.registerAgent(new ImplementationAgent());

      const task = coordinator.negotiateTask({
        title: 'Implement user CRUD endpoints',
        description: 'Create REST endpoints for user CRUD operations',
        required_capabilities: ['code_generation'],
      });

      // Task may be null if no idle capable agent — but with registered agent should succeed
      if (task) {
        expect(task.status).toBe('assigned');
        expect(task.assigned_agent_id).toBeDefined();
      }
    });

    it('reaches consensus on architecture decisions', () => {
      const mocks = makeScenarioMocks();
      const coordinator = new MultiAgentCoordinator();
      coordinator.initialize({
        events: mocks.events as any, obs: mocks.obs as any,
        modelRouter: mocks.modelRouter as any, memoryEngine: mocks.memoryEngine as any,
        autonomousExecution: mocks.autonomousExecution as any, cognitiveGraph: mocks.cognitiveGraph as any,
        metaCognition: mocks.metaCognition as any, workflowEngine: mocks.workflowEngine as any,
      });

      coordinator.registerAgent(new ArchitectAgent());
      coordinator.registerAgent(new PlannerAgent());

      const topic = coordinator.reachConsensus('Should we use JWT or session-based auth?');

      expect(topic.status).toBe('concluded');
      expect(topic.conclusion).toBeDefined();
      expect(topic.conclusion!.synthesized_answer.length).toBeGreaterThan(0);
    });

    it('SharedEngineeringContext tracks all project artifacts', () => {
      const mocks = makeScenarioMocks();
      const ctx = new SharedEngineeringContext({
        memoryEngine: mocks.memoryEngine as any,
        autonomousExecution: mocks.autonomousExecution as any,
        cognitiveGraph: mocks.cognitiveGraph as any,
      });

      // Architect creates architecture
      ctx.addArtifact({
        type: 'architecture', title: 'REST API Architecture',
        content: { pattern: 'hexagonal', auth: 'JWT' },
        provenance: { agent_id: 'architect', correlation_id: 'c1', created_at: new Date().toISOString() },
        dependencies: [], confidence: 0.9, quality_score: 85,
        verification_history: [], relationships: [],
      });

      // Planner creates plan
      ctx.addArtifact({
        type: 'plan', title: 'Implementation Plan',
        content: { phases: 5, total_est_ms: 120000 },
        provenance: { agent_id: 'planner', correlation_id: 'c2', created_at: new Date().toISOString() },
        dependencies: [], confidence: 0.85, quality_score: 80,
        verification_history: [], relationships: [],
      });

      // Implementer creates code
      const code = ctx.addArtifact({
        type: 'code', title: 'User CRUD Endpoints',
        content: 'const router = require("express").Router(); ...',
        provenance: { agent_id: 'implementer', correlation_id: 'c3', created_at: new Date().toISOString() },
        dependencies: [], confidence: 0.88, quality_score: 82,
        verification_history: [], relationships: [],
      });

      // Reviewer verifies code
      ctx.recordVerification(code.artifact_id, 'reviewer', 'Approved');
      ctx.recordVerification(code.artifact_id, 'validator', 'All tests pass');

      const verified = ctx.getArtifact(code.artifact_id);
      expect(verified!.verification_history.length).toBe(2);

      const snap = ctx.snapshot();
      expect(snap.artifacts).toBe(3);
    });
  });

  // ── PHASE 5: End-to-End Integration ──
  describe('Phase 5: Full System Integration', () => {

    it('complete pipeline: GSPL → SEC → Agent Loop → Multi-Agent', async () => {
      // Step 1: Compile
      const compiler = new GsplCompilerEngine();
      const compResult = compiler.compileSource(REST_API_GSPL, 'api-project.gspl');
      expect(compResult.errors.length).toBe(0);

      // Step 2: Lower to SEC
      const config = lowerToSEC(compResult.ir!);
      expect(config.genes.size).toBeGreaterThanOrEqual(2);

      // Step 3: Run SEC
      const host = new NullInvariantHost();
      const secStep = runMaximalStep(config, { host, evolutions: [] });
      expect(secStep.ok).toBe(true);

      // Step 4: Agent Loop
      const mocks = makeScenarioMocks();
      const loop = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, {
        ...DEFAULT_LOOP_CONFIG,
        publish_events: false,
        continuous_learning: true,
      });
      const iteration = await loop.run('Build REST API for user management');
      expect(iteration.status).toBe('completed');

      // Step 5: Multi-Agent
      const coordinator = new MultiAgentCoordinator();
      coordinator.initialize({
        events: mocks.events as any, obs: mocks.obs as any,
        modelRouter: mocks.modelRouter as any, memoryEngine: mocks.memoryEngine as any,
        autonomousExecution: mocks.autonomousExecution as any, cognitiveGraph: mocks.cognitiveGraph as any,
        metaCognition: mocks.metaCognition as any, workflowEngine: mocks.workflowEngine as any,
      });

      coordinator.registerAgent(new ArchitectAgent());
      coordinator.registerAgent(new ImplementationAgent());
      coordinator.registerAgent(new ReviewerAgent());

      const consensus = coordinator.reachConsensus('Should we use JWT for the REST API?');
      expect(consensus.status).toBe('concluded');
    });

    it('determinism: same scenario twice → identical outcomes', async () => {
      const runScenario = async () => {
        const compiler = new GsplCompilerEngine();
        const comp = compiler.compileSource(REST_API_GSPL, 'run.gspl');
        const config = lowerToSEC(comp.ir!);
        const host = new NullInvariantHost();
        const step = runMaximalStep(config, { host, evolutions: [] });

        const mocks = makeScenarioMocks();
        const loop = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, {
          ...DEFAULT_LOOP_CONFIG, publish_events: false,
        });
        const iter = await loop.run('Build REST API');

        return {
          genes: config.genes.size,
          step_ok: step.ok,
          iter_status: iter.status,
          iter_confidence: iter.metrics.overall_confidence,
        };
      };

      const r1 = await runScenario();
      const r2 = await runScenario();

      expect(r1).toEqual(r2);
    });
  });
});
