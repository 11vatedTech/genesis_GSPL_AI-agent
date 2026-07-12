/**
 * CYCLE 20 — CONCURRENT MULTI-AGENT EXECUTION
 * ============================================
 * Tests multiple AgentLoopEngines running in parallel, sharing state
 * through SharedEngineeringContext and the memory engine.
 *
 * Scenarios:
 *   - 5 agents running concurrently, all completing without interference
 *   - Shared memory consistency under concurrent writes
 *   - SharedEngineeringContext artifact isolation
 *   - MultiAgentCoordinator with concurrent task negotiation
 *   - Consensus reasoning with multiple agents voting in parallel
 *   - Event sourcing with concurrent event publication
 *   - Determinism: same concurrent workloads → same outcomes
 *   - Stress: 10 agents × 10 iterations = 100 concurrent operations
 */
import { describe, it, expect, vi } from 'vitest';
import { AgentLoopEngine, DEFAULT_LOOP_CONFIG } from '../packages/agent-loop/src/index';
import {
  MultiAgentCoordinator,
  SharedEngineeringContext,
  TaskNegotiationEngine,
  ConsensusReasoningEngine,
  ArchitectAgent,
  PlannerAgent,
  ImplementationAgent,
  ReviewerAgent,
  ValidationAgent,
} from '../packages/multi-agent/src/index';

// ═══════════════ MOCK FACTORIES ═══════════════
const makeSession = () => ({
  session_id: 'sess_001', objective: '', status: 'implementing' as const, current_stage: 'implementing' as const,
  started_at: new Date().toISOString(), completed_at: undefined, duration_ms: 0, confidence: 5,
  artifacts: [] as any[], decisions: [] as any[], errors: [] as any[],
  stage_timeline: [] as any[], metrics: { stage_durations_ms: {} } as any,
});

function makeSharedMocks() {
  const sharedMemories: any[] = [];
  const sharedEvents: any[] = [];
  return {
    sharedMemories,
    sharedEvents,
    events: {
      publish: vi.fn().mockImplementation((e: any) => {
        const evt = { event_id: `evt_${sharedEvents.length}`, ...e };
        sharedEvents.push(evt);
        return evt;
      }),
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
        snapshot_id: 'snap_001', overall_score: 75,
        dimensions: { implementation: { score: 80, trend: 'stable' } },
        weaknesses: [], strengths: [], recommendations: [],
      }),
      getWeaknesses: vi.fn().mockReturnValue([]),
      createGoal: vi.fn(),
    },
    modelRouter: {
      infer: vi.fn().mockImplementation(() => Promise.resolve({
        content: 'Implementation output', modelId: 'm1',
        tokensUsed: { input: 5, output: 10 }, latencyMs: 50,
      })),
    },
    workflowEngine: {
      startWorkflow: vi.fn().mockReturnValue({ workflow_id: 'wf_001', type: 'pipeline' }),
      recordArtifact: vi.fn().mockReturnValue({ artifact_id: 'art_001' }),
      advanceWorkflow: vi.fn(),
    },
  };
}

function makeAgentLoopDeps(mocks: ReturnType<typeof makeSharedMocks>) {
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
      generateAlternatives: vi.fn().mockReturnValue([{ alternative_id: 'a1', description: 'A', feasibility: 0.8, pros: ['P'], cons: ['C'] }]),
      generateCounterfactuals: vi.fn().mockReturnValue([]),
      createPlan: vi.fn().mockReturnValue({ plan_id: 'rp_1' }),
    },
    planningEngine: {
      createPlan: vi.fn().mockReturnValue({ plan_id: 'p_1', root_node_id: 'r_1' }),
      decomposeNode: vi.fn().mockReturnValue([{ node_id: 'n1', description: 'Step', dependencies: [], estimated_effort_minutes: 5, success_criteria: ['Done'] }]),
    },
    decisionEngine: {
      createDecision: vi.fn().mockReturnValue({ decision_id: 'd_1' }),
      addAlternative: vi.fn(),
      evaluateAlternatives: vi.fn().mockReturnValue([{ index: 0, score: 0.9, name: 'Alt' }]),
      commitDecision: vi.fn(),
    },
    toolRegistry: { list: vi.fn().mockReturnValue([{ tool_id: 't1' }]), record: vi.fn() },
    events: mocks.events,
    obs: mocks.obs,
    history: { recordSession: vi.fn() },
    evolution: { discoverPatterns: vi.fn().mockReturnValue([]), generateAbstractions: vi.fn().mockReturnValue([]) },
    modelRouter: mocks.modelRouter,
    cognitiveGraph: mocks.cognitiveGraph,
  };
}

// ═══════════════ CONCURRENCY TESTS ═══════════════

describe('Concurrent Multi-Agent Execution', () => {

  it('5 agents run concurrently without interference', async () => {
    const mocks = makeSharedMocks();
    const config = { ...DEFAULT_LOOP_CONFIG, publish_events: false };
    const AGENT_COUNT = 5;

    // Create 5 independent AgentLoopEngines
    const agents = Array.from({ length: AGENT_COUNT }, (_, i) => {
      return new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, config);
    });

    // Run all in parallel
    const results = await Promise.all(
      agents.map((agent, i) => agent.run(`Concurrent task ${i}`))
    );

    // All should complete successfully
    for (let i = 0; i < AGENT_COUNT; i++) {
      expect(results[i]!.status).toBe('completed');
    }

    // All should have unique iteration IDs
    const ids = new Set(results.map(r => r.iteration_id));
    expect(ids.size).toBe(AGENT_COUNT);
  });

  it('shared memory consistency: concurrent writes by 5 agents, all entries traceable', async () => {
    const mocks = makeSharedMocks();
    const config = { ...DEFAULT_LOOP_CONFIG, publish_events: false, store_memories: true };

    // All agents share the SAME memory engine
    const sharedMemory: any[] = [];
    const sharedMemoryEngine = {
      query: vi.fn().mockReturnValue(sharedMemory),
      store: vi.fn().mockImplementation((m: any) => { sharedMemory.push(m); }),
      getRecent: vi.fn().mockImplementation(() => sharedMemory.slice(-20)),
    };

    const makeDeps = () => ({
      ...makeAgentLoopDeps(mocks),
      memoryEngine: sharedMemoryEngine as any,
    });

    const AGENT_COUNT = 5;
    const agents = Array.from({ length: AGENT_COUNT }, (_, i) => {
      return new AgentLoopEngine(makeDeps(), config);
    });

    // Run all concurrently
    await Promise.all(agents.map((a, i) => a.run(`Agent ${i} writes`)));

    // Shared memory should contain entries from all agents — quantity check
    expect(sharedMemory.length).toBeGreaterThanOrEqual(AGENT_COUNT);

    // Deep check: each agent's memory title is present in the shared array
    const titles = sharedMemory.map((m: any) => m.title);
    for (let i = 0; i < AGENT_COUNT; i++) {
      expect(titles.some((t: string) => t.includes(`Agent ${i}`))).toBe(true);
    }
  });

  it('SharedEngineeringContext: concurrent artifact additions do not collide', () => {
    const mocks = makeSharedMocks();
    const ctx = new SharedEngineeringContext({
      memoryEngine: mocks.memoryEngine as any,
      autonomousExecution: mocks.autonomousExecution as any,
      cognitiveGraph: mocks.cognitiveGraph as any,
    });

    const agents = ['agent_a', 'agent_b', 'agent_c', 'agent_d', 'agent_e'];
    const ids: string[] = [];

    // Simulate concurrent artifact creation
    for (const agentId of agents) {
      const art = ctx.addArtifact({
        type: 'code',
        title: `Implementation by ${agentId}`,
        content: `Code from ${agentId}`,
        provenance: { agent_id: agentId, correlation_id: `corr_${agentId}`, created_at: new Date().toISOString() },
        dependencies: [],
        confidence: 0.9,
        quality_score: 85,
        verification_history: [],
        relationships: [],
      });
      ids.push(art.artifact_id);
    }

    // All should be retrievable
    for (const id of ids) {
      expect(ctx.getArtifact(id)).toBeDefined();
    }

    const snap = ctx.snapshot();
    expect(snap.artifacts).toBe(5);
  });

  it('MultiAgentCoordinator: concurrency-safe agent registration', () => {
    const mocks = makeSharedMocks();

    const coordinator = new MultiAgentCoordinator();
    coordinator.initialize({
      events: mocks.events as any,
      obs: mocks.obs as any,
      modelRouter: mocks.modelRouter as any,
      memoryEngine: mocks.memoryEngine as any,
      autonomousExecution: mocks.autonomousExecution as any,
      cognitiveGraph: mocks.cognitiveGraph as any,
      metaCognition: mocks.metaCognition as any,
      workflowEngine: mocks.workflowEngine as any,
    });

    // Register multiple agents
    const agents = [
      new ArchitectAgent(),
      new PlannerAgent(),
      new ImplementationAgent(),
      new ReviewerAgent(),
      new ValidationAgent(),
    ];

    for (const agent of agents) {
      coordinator.registerAgent(agent);
    }

    const stats = coordinator.getStats();
    expect(stats.total_agents).toBe(5);
    expect(stats.active_agents).toBe(5);
  });

  it('concurrent task negotiation: multiple tasks proposed simultaneously', () => {
    const mocks = makeSharedMocks();
    const coordinator = new MultiAgentCoordinator();
    coordinator.initialize({
      events: mocks.events as any, obs: mocks.obs as any,
      modelRouter: mocks.modelRouter as any, memoryEngine: mocks.memoryEngine as any,
      autonomousExecution: mocks.autonomousExecution as any, cognitiveGraph: mocks.cognitiveGraph as any,
      metaCognition: mocks.metaCognition as any, workflowEngine: mocks.workflowEngine as any,
    });

    // Register capable agents
    const impl = new ImplementationAgent();
    coordinator.registerAgent(impl);

    // Propose multiple tasks concurrently
    const tasks = [
      coordinator.negotiateTask({ title: 'Implement feature A', description: 'Feature A', required_capabilities: ['code_generation'] }),
      coordinator.negotiateTask({ title: 'Implement feature B', description: 'Feature B', required_capabilities: ['code_generation'] }),
      coordinator.negotiateTask({ title: 'Implement feature C', description: 'Feature C', required_capabilities: ['code_generation'] }),
    ];

    // All should have been proposed (some may fail to negotiate if no idle agent)
    const proposed = tasks.filter(t => t !== null);
    expect(proposed.length).toBeGreaterThan(0);
  });

  it('consensus reasoning: multiple agents vote concurrently', () => {
    const mocks = makeSharedMocks();
    const coordinator = new MultiAgentCoordinator();
    coordinator.initialize({
      events: mocks.events as any, obs: mocks.obs as any,
      modelRouter: mocks.modelRouter as any, memoryEngine: mocks.memoryEngine as any,
      autonomousExecution: mocks.autonomousExecution as any, cognitiveGraph: mocks.cognitiveGraph as any,
      metaCognition: mocks.metaCognition as any, workflowEngine: mocks.workflowEngine as any,
    });

    // Register voting agents
    coordinator.registerAgent(new ArchitectAgent());
    coordinator.registerAgent(new PlannerAgent());
    coordinator.registerAgent(new ReviewerAgent());

    // Reach consensus (agents will contribute hypotheses and vote)
    const topic = coordinator.reachConsensus('What architecture pattern to use?');

    expect(topic.status).toBe('concluded');
    expect(topic.hypotheses.length).toBeGreaterThan(0);
    expect(topic.conclusion).toBeDefined();
  });

  it('10 agents × 10 iterations stress test (100 concurrent operations)', async () => {
    const mocks = makeSharedMocks();
    const config = { ...DEFAULT_LOOP_CONFIG, publish_events: false };
    const AGENT_COUNT = 10;
    const ITERATIONS = 10;

    const agents = Array.from({ length: AGENT_COUNT }, () => {
      return new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, config);
    });

    const allPromises: Promise<any>[] = [];
    for (let i = 0; i < AGENT_COUNT; i++) {
      for (let j = 0; j < ITERATIONS; j++) {
        allPromises.push(agents[i]!.run(`Agent ${i} iter ${j}`));
      }
    }

    const results = await Promise.all(allPromises);
    const completed = results.filter(r => r.status === 'completed');
    const failed = results.filter(r => r.status === 'failed');

    expect(completed.length + failed.length).toBe(AGENT_COUNT * ITERATIONS);
    // All should succeed with mocks
    expect(failed.length).toBe(0);
  });

  it('determinism: same concurrent workloads → identical aggregate stats', async () => {
    const config = { ...DEFAULT_LOOP_CONFIG, publish_events: false };

    const runBatch = async () => {
      const m = makeSharedMocks();
      const agents = Array.from({ length: 3 }, () => new AgentLoopEngine(makeAgentLoopDeps(m) as any, config));
      const results = await Promise.all(agents.map((a, i) => a.run(`Batch ${i}`)));
      return results.map(r => ({ status: r.status, sequence: r.sequence }));
    };

    const batch1 = await runBatch();
    const batch2 = await runBatch();

    expect(batch1).toEqual(batch2);
  });
});
