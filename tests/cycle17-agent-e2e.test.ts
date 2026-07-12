/**
 * CYCLE 17 — AGENT LOOP E2E TEST
 * ===============================
 * Verifies the AgentLoopEngine's 7-stage cognitive cycle runs end-to-end:
 *   OBSERVE → REASON → PLAN → ACT → VERIFY → REFLECT → LEARN
 *
 * Key: use mockReturnValue for sync methods, mockResolvedValue for async only.
 */
import { describe, it, expect, vi } from 'vitest';
import { AgentLoopEngine, DEFAULT_LOOP_CONFIG } from '../packages/agent-loop/src/index';

// ═══════════════ MINIMAL MOCKS ═══════════════

const makeSession = () => ({
  session_id: 'sess_001', objective: '', status: 'implementing', current_stage: 'implementing',
  started_at: new Date().toISOString(), completed_at: undefined, duration_ms: 0, confidence: 5,
  artifacts: [] as any[], decisions: [] as any[], errors: [] as any[],
  stage_timeline: [] as any[], metrics: { stage_durations_ms: {} } as any,
});

function makeMocks(overrides: any = {}) {
  const m = {
    cognitiveKernel: {
      top: vi.fn().mockReturnValue([]),
      focus: vi.fn(),
      tick: vi.fn(),
      recordEpisode: vi.fn().mockReturnValue({ episode_id: 'ep_001' }),
    },
    executor: {
      createSession: vi.fn().mockReturnValue(makeSession()),
    },
    workflowEngine: {
      startWorkflow: vi.fn().mockReturnValue({ workflow_id: 'wf_001', type: 'autonomous_pipeline' }),
      recordArtifact: vi.fn().mockReturnValue({ artifact_id: 'art_001' }),
      advanceWorkflow: vi.fn(),
    },
    autonomousExecution: {
      getActiveGoals: vi.fn().mockReturnValue([]),
    },
    goalEngine: {} as any,
    memoryEngine: {
      query: vi.fn().mockReturnValue([]),
      store: vi.fn(),
      getRecent: vi.fn().mockReturnValue([{ title: 'mem1', category: 'success' }, { title: 'mem2', category: 'pattern' }]),
    },
    metaCognition: {
      evaluate: vi.fn().mockReturnValue({
        snapshot_id: 'snap_001', overall_score: 75,
        dimensions: { implementation: { score: 80, trend: 'stable' }, planning: { score: 70, trend: 'improving' } },
        weaknesses: [], strengths: [], recommendations: [],
      }),
      getWeaknesses: vi.fn().mockReturnValue([]),
      createGoal: vi.fn(),
    },
    reasoningEngine: {
      generateAlternatives: vi.fn().mockReturnValue([
        { alternative_id: 'alt_1', description: 'Approach A', feasibility: 0.8, pros: ['Simple'], cons: ['Limited'] },
      ]),
      generateCounterfactuals: vi.fn().mockReturnValue([
        { counterfactual_id: 'cf_1', what_if: 'What if we skip?', confidence: 0.3, evidence: [] },
      ]),
      createPlan: vi.fn().mockReturnValue({ plan_id: 'rplan_001' }),
    },
    planningEngine: {
      createPlan: vi.fn().mockReturnValue({ plan_id: 'plan_001', root_node_id: 'root_001' }),
      decomposeNode: vi.fn().mockReturnValue([
        { node_id: 'n1', description: 'Understand', dependencies: [], estimated_effort_minutes: 10, success_criteria: ['Done'] },
        { node_id: 'n2', description: 'Design', dependencies: ['n1'], estimated_effort_minutes: 20, success_criteria: ['Done'] },
      ]),
    },
    decisionEngine: {
      createDecision: vi.fn().mockReturnValue({ decision_id: 'dec_001' }),
      addAlternative: vi.fn(),
      evaluateAlternatives: vi.fn().mockReturnValue([{ index: 0, score: 0.85, name: 'Approach A' }]),
      commitDecision: vi.fn(),
    },
    toolRegistry: {
      list: vi.fn().mockReturnValue([{ tool_id: 't1', name: 'Test Tool' }]),
      record: vi.fn(),
    },
    events: {
      publish: vi.fn().mockReturnValue({ event_id: 'evt_001' }),
    },
    obs: {
      info: vi.fn(),
      warn: vi.fn(),
    },
    history: {
      recordSession: vi.fn(),
    },
    evolution: {
      discoverPatterns: vi.fn().mockReturnValue([]),
      generateAbstractions: vi.fn().mockReturnValue([]),
    },
    modelRouter: {
      infer: vi.fn().mockImplementation(() => Promise.resolve({
        content: 'Mock implementation output',
        modelId: 'test-model',
        tokensUsed: { input: 10, output: 20 },
        latencyMs: 100,
      })),
    },
    cognitiveGraph: {
      search: vi.fn().mockReturnValue([]),
    },
  };
  return { ...m, ...overrides };
}

// ═══════════════ TESTS ═══════════════

describe('AgentLoopEngine — E2E 7-Stage Cycle', () => {

  it('constructs with all dependencies', () => {
    const loop = new AgentLoopEngine(makeMocks() as any, DEFAULT_LOOP_CONFIG);
    expect(loop).toBeDefined();
    expect(loop.config.max_iterations).toBe(10);
  });

  it('runs a single iteration and completes all 7 stages', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false });

    const result = await loop.run('Implement a simple feature');

    expect(result.status).toBe('completed');
    expect(result.sequence).toBe(1);
    expect(result.context.objective).toBe('Implement a simple feature');
  });

  it('OBSERVE stage captures context from memory+kernel+graph', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false });
    await loop.run('Analyze repo structure');

    expect(mocks.memoryEngine.query).toHaveBeenCalled();
    expect(mocks.autonomousExecution.getActiveGoals).toHaveBeenCalled();
    expect(mocks.cognitiveKernel.top).toHaveBeenCalled();
    expect(mocks.cognitiveGraph.search).toHaveBeenCalled();
    expect(mocks.cognitiveKernel.focus).toHaveBeenCalled();
  });

  it('REASON stage generates alternatives', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false, use_reasoning_engine: true });
    const result = await loop.run('Design a new API');

    expect(result.reasoning).toBeDefined();
    expect(result.reasoning!.primitives_used).toContain('alternative_generation');
    expect(result.reasoning!.hypotheses.length).toBeGreaterThanOrEqual(1);
  });

  it('REASON stage runs self-critique via meta-cognition', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false, self_critique: true });
    await loop.run('Write a test suite');

    expect(mocks.metaCognition.evaluate).toHaveBeenCalled();
  });

  it('PLAN stage decomposes objective into steps', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false, use_planning_engine: true });
    const result = await loop.run('Refactor auth module');

    expect(result.plan).toBeDefined();
    expect(result.plan!.steps.length).toBeGreaterThanOrEqual(1);
    expect(mocks.planningEngine.createPlan).toHaveBeenCalled();
  });

  it('ACT stage invokes model router for implementation', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false });
    const result = await loop.run('Add login endpoint');

    expect(result.action).toBeDefined();
    expect(result.action!.success).toBe(true);
    expect(mocks.modelRouter.infer).toHaveBeenCalled();
    expect(mocks.workflowEngine.startWorkflow).toHaveBeenCalled();
  });

  it('ACT stage fails gracefully with no healthy tools', async () => {
    const mocks = makeMocks({
      toolRegistry: { list: vi.fn().mockReturnValue([]), record: vi.fn() },
    });
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false });
    const result = await loop.run('Do something');

    expect(result.action).toBeDefined();
    expect(result.action!.success).toBe(false);
    expect(result.action!.error).toContain('No healthy tools');
  });

  it('VERIFY stage runs rule checks', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false, self_critique: true });
    const result = await loop.run('Optimize queries');

    expect(result.verification).toBeDefined();
    expect(result.verification!.overall_score).toBeGreaterThanOrEqual(0);
    expect(result.verification!.rule_checks.length).toBeGreaterThanOrEqual(1);
  });

  it('REFLECT stage records episodes + stores memories', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false, store_memories: true });
    const result = await loop.run('Update dependencies');

    expect(result.reflection).toBeDefined();
    expect(mocks.cognitiveKernel.recordEpisode).toHaveBeenCalled();
    expect(mocks.memoryEngine.store).toHaveBeenCalled();
    expect(result.reflection!.lessons.length).toBeGreaterThanOrEqual(1);
  });

  it('LEARN stage discovers patterns via evolution engine', async () => {
    const mocks = makeMocks();
    // getRecent already returns 2+ items so discoverPatterns will be called
    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG, publish_events: false,
      continuous_learning: true, discover_patterns: true, store_memories: true,
    });
    await loop.run('Fix memory leak');

    expect(mocks.evolution.discoverPatterns).toHaveBeenCalled();
  });

  it('runContinuous executes multiple iterations', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false, max_iterations: 3 });
    const results = await loop.runContinuous('Iterate on design', 3);

    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0]!.status).toBe('completed');
  });

  it('getStats returns aggregate statistics', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false });
    await loop.run('Task A');
    await loop.run('Task B');

    const stats = loop.getStats();
    expect(stats.total_iterations).toBe(2);
    expect(stats.completed_iterations).toBe(2);
  });

  it('renderDashboard produces a human-readable string', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false });
    await loop.run('Generate report');

    const dashboard = loop.renderDashboard();
    expect(dashboard).toContain('Agent Loop Dashboard');
  });

  it('getLastIteration returns the most recent completed iteration', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false });
    await loop.run('First task');
    await loop.run('Second task');

    const last = loop.getLastIteration();
    expect(last).toBeDefined();
    expect(last!.sequence).toBe(2);
  });

  it('deterministic: same input produces same structure', async () => {
    const makeLoop = () => {
      const m = makeMocks();
      return { loop: new AgentLoopEngine(m as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false }), mocks: m };
    };
    const a = makeLoop(); const b = makeLoop();
    const r1 = await a.loop.run('Test determinism');
    const r2 = await b.loop.run('Test determinism');

    expect(r1.status).toBe(r2.status);
    expect(r1.sequence).toBe(r2.sequence);
    expect(r1.context.objective).toBe(r2.context.objective);
  });
});
