/**
 * CYCLE 18 — AGENT LOOP STRESS TEST
 * ==================================
 * Runs the AgentLoopEngine for many iterations to verify:
 * - No memory leaks (stats scale linearly, not exponentially)
 * - Determinism holds (same input → same output)
 * - Consecutive failure detection works
 * - Dashboard rendering remains stable under load
 */
import { describe, it, expect, vi } from 'vitest';
import { AgentLoopEngine, DEFAULT_LOOP_CONFIG } from '../packages/agent-loop/src/index';

// ═══════════════ REUSABLE MOCKS ═══════════════
const makeSession = () => ({
  session_id: 'sess_001', objective: '', status: 'implementing', current_stage: 'implementing',
  started_at: new Date().toISOString(), completed_at: undefined, duration_ms: 0, confidence: 5,
  artifacts: [] as any[], decisions: [] as any[], errors: [] as any[],
  stage_timeline: [] as any[], metrics: { stage_durations_ms: {} } as any,
});

function makeMocks() {
  return {
    cognitiveKernel: {
      top: vi.fn().mockReturnValue([]),
      focus: vi.fn(),
      tick: vi.fn(),
      recordEpisode: vi.fn().mockReturnValue({ episode_id: 'ep_001' }),
    },
    executor: { createSession: vi.fn().mockReturnValue(makeSession()) },
    workflowEngine: {
      startWorkflow: vi.fn().mockReturnValue({ workflow_id: 'wf_001', type: 'pipeline' }),
      recordArtifact: vi.fn().mockReturnValue({ artifact_id: 'art_001' }),
      advanceWorkflow: vi.fn(),
    },
    autonomousExecution: { getActiveGoals: vi.fn().mockReturnValue([]) },
    goalEngine: {} as any,
    memoryEngine: {
      query: vi.fn().mockReturnValue([]),
      store: vi.fn(),
      getRecent: vi.fn().mockReturnValue([{ title: 'mem1', category: 'success' }, { title: 'mem2', category: 'pattern' }]),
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
    reasoningEngine: {
      generateAlternatives: vi.fn().mockReturnValue([
        { alternative_id: 'alt_1', description: 'A', feasibility: 0.8, pros: ['P'], cons: ['C'] },
      ]),
      generateCounterfactuals: vi.fn().mockReturnValue([]),
      createPlan: vi.fn().mockReturnValue({ plan_id: 'rp_1' }),
    },
    planningEngine: {
      createPlan: vi.fn().mockReturnValue({ plan_id: 'p_1', root_node_id: 'r_1' }),
      decomposeNode: vi.fn().mockReturnValue([
        { node_id: 'n1', description: 'Step', dependencies: [], estimated_effort_minutes: 5, success_criteria: ['Done'] },
      ]),
    },
    decisionEngine: {
      createDecision: vi.fn().mockReturnValue({ decision_id: 'd_1' }),
      addAlternative: vi.fn(),
      evaluateAlternatives: vi.fn().mockReturnValue([{ index: 0, score: 0.9, name: 'Alt' }]),
      commitDecision: vi.fn(),
    },
    toolRegistry: { list: vi.fn().mockReturnValue([{ tool_id: 't1' }]), record: vi.fn() },
    events: { publish: vi.fn().mockReturnValue({ event_id: 'e_1' }) },
    obs: { info: vi.fn(), warn: vi.fn() },
    history: { recordSession: vi.fn() },
    evolution: { discoverPatterns: vi.fn().mockReturnValue([]), generateAbstractions: vi.fn().mockReturnValue([]) },
    modelRouter: {
      infer: vi.fn().mockImplementation(() => Promise.resolve({
        content: 'Output', modelId: 'm1', tokensUsed: { input: 5, output: 10 }, latencyMs: 50,
      })),
    },
    cognitiveGraph: { search: vi.fn().mockReturnValue([]) },
  };
}

// ═══════════════ STRESS TESTS ═══════════════

describe('AgentLoopEngine — Stress Tests', () => {

  it('survives 100 iterations without crashing', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
      max_iterations: 200,
    });

    const ITERATIONS = 100;
    for (let i = 0; i < ITERATIONS; i++) {
      const result = await loop.run(`Stress test iteration ${i}`);
      expect(result.status === 'completed' || result.status === 'failed').toBe(true);
    }

    const stats = loop.getStats();
    expect(stats.total_iterations).toBe(ITERATIONS);
  });

  it('stats scale linearly with iteration count', async () => {
    const ITERATIONS = 25;
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
    });

    for (let i = 0; i < ITERATIONS; i++) {
      await loop.run(`Iteration ${i}`);
    }

    const stats = loop.getStats();
    // Completed iterations should equal total (all succeed)
    expect(stats.completed_iterations).toBe(ITERATIONS);
    // Failed iterations should be 0
    expect(stats.failed_iterations).toBe(0);
    // Stats should be consistent
    expect(stats.total_iterations).toBe(stats.completed_iterations + stats.failed_iterations);
  });

  it('dashboard renders stably after many iterations', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
    });

    // Run some iterations
    for (let i = 0; i < 20; i++) {
      await loop.run(`Dashboard test ${i}`);
    }

    // Dashboard should render without throwing
    const d1 = loop.renderDashboard();
    expect(d1).toContain('Agent Loop Dashboard');

    // Run more iterations
    for (let i = 0; i < 10; i++) {
      await loop.run(`Dashboard test extra ${i}`);
    }

    const d2 = loop.renderDashboard();
    expect(d2).toContain('Agent Loop Dashboard');
    const stats = loop.getStats();
    expect(d2).toContain(String(stats.total_iterations));
  });

  it('determinism holds: identical input streams produce identical stats', async () => {
    const makeLoop = () => {
      const m = makeMocks();
      return new AgentLoopEngine(m as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false, max_iterations: 200 });
    };

    const a = makeLoop();
    const b = makeLoop();

    const N = 10;
    const objectives = Array.from({ length: N }, (_, i) => `Task ${i}`);

    for (const obj of objectives) {
      await a.run(obj);
      await b.run(obj);
    }

    const sa = a.getStats();
    const sb = b.getStats();

    expect(sa.total_iterations).toBe(sb.total_iterations);
    expect(sa.completed_iterations).toBe(sb.completed_iterations);
    expect(sa.failed_iterations).toBe(sb.failed_iterations);
    expect(sa.total_inferences).toBe(sb.total_inferences);
  });

  it('consecutive failure counter works', async () => {
    const mocks = makeMocks();
    // Make ALL tools unhealthy to force failure
    mocks.toolRegistry.list.mockReturnValue([]);
    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
      max_consecutive_failures: 3,
    });

    // Run a few failing iterations
    for (let i = 0; i < 3; i++) {
      await loop.run(`Fail ${i}`);
    }

    const stats = loop.getStats();
    expect(stats.failed_iterations).toBe(3);
    expect(stats.completed_iterations).toBe(0);
    expect(stats.consecutive_failures).toBe(3);
  });

  it('runContinuous stops at max_consecutive_failures', async () => {
    const mocks = makeMocks();
    mocks.toolRegistry.list.mockReturnValue([]); // Force all to fail
    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
      max_iterations: 10,
      max_consecutive_failures: 3,
    });

    const results = await loop.runContinuous('Always fails', 10);
    // Should stop after 3 consecutive failures, exactly at max_consecutive_failures
    expect(results.length).toBe(3);
    for (const r of results) {
      expect(r.status).toBe('failed');
    }
  });

  it('getIteration returns iteration by ID', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
    });

    const r = await loop.run('Find me');
    const found = loop.getIteration(r.iteration_id);
    expect(found).toBeDefined();
    expect(found!.context.objective).toBe('Find me');
  });

  it('iteration IDs are unique across many runs', async () => {
    const mocks = makeMocks();
    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
    });

    const ids = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const r = await loop.run(`ID test ${i}`);
      ids.add(r.iteration_id);
    }

    expect(ids.size).toBe(50);
  });
});
