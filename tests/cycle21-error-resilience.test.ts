/**
 * CYCLE 21 — ERROR RECOVERY & RESILIENCE
 * ========================================
 * Tests how the GSPL system handles failures, degrades gracefully,
 * and recovers automatically across all subsystems.
 *
 * Scenarios:
 *   - Agent Loop: model inference failure, no tools available, session failures
 *   - Agent Loop: recovery after consecutive failures
 *   - Agent Loop: partial success — some stages fail, others succeed
 *   - Multi-Agent: task failure handling, consensus with no agents
 *   - Multi-Agent: coordinator initialization failure
 *   - SEC Runtime: invariant violation, energy exhaustion
 *   - Pipeline: compilation error → graceful error reporting
 *   - Stress: rapid failure-recovery cycles
 *   - Determinism: same failures → same error states
 */
import { describe, it, expect, vi } from 'vitest';
import { AgentLoopEngine, DEFAULT_LOOP_CONFIG } from '../packages/agent-loop/src/index';
import { GsplCompilerEngine, lowerToSEC } from '../packages/gspl-compiler/src/index';
import { runMaximalStep, NullInvariantHost } from '../packages/runtime-core/src/sec-runtime';
import {
  MultiAgentCoordinator,
  SharedEngineeringContext,
  ConsensusReasoningEngine,
  TaskNegotiationEngine,
  ImplementationAgent,
} from '../packages/multi-agent/src/index';

// ═══════════════ MOCK FACTORIES ═══════════════
const makeSession = () => ({
  session_id: 'sess_001', objective: '', status: 'implementing' as const, current_stage: 'implementing' as const,
  started_at: new Date().toISOString(), completed_at: undefined, duration_ms: 0, confidence: 5,
  artifacts: [] as any[], decisions: [] as any[], errors: [] as any[],
  stage_timeline: [] as any[], metrics: { stage_durations_ms: {} } as any,
});

function makeBaseMocks(overrides: Partial<Record<string, any>> = {}) {
  return {
    cognitiveKernel: {
      top: vi.fn().mockReturnValue([]), focus: vi.fn(), tick: vi.fn(),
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
      getRecent: vi.fn().mockReturnValue([{ title: 'mem1' }, { title: 'mem2' }]),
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
    ...overrides,
  };
}

// ═══════════════ AGENT LOOP ERROR RECOVERY ═══════════════

describe('Agent Loop — Error Recovery', () => {

  it('model inference failure: ACT stage fails but loop marks iteration as failed gracefully', async () => {
    const mocks = makeBaseMocks({
      modelRouter: {
        infer: vi.fn().mockRejectedValue(new Error('Model not available')),
      },
    });

    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
    });

    const result = await loop.run('Task that will fail');
    expect(result.status).toBe('failed');
    expect(result.error).toContain('Model not available');

    // Loop should still be usable after a failure
    const stats = loop.getStats();
    expect(stats.total_iterations).toBe(1);
    expect(stats.failed_iterations).toBe(1);
    expect(stats.consecutive_failures).toBe(1);
  });

  it('no tools available: ACT stage fails with descriptive error', async () => {
    const mocks = makeBaseMocks({
      toolRegistry: { list: vi.fn().mockReturnValue([]), record: vi.fn() },
    });

    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
    });

    const result = await loop.run('Task with no tools');
    expect(result.status).toBe('failed');
    expect(result.error).toContain('No healthy tools');
    expect(result.action).toBeDefined();
    expect(result.action!.success).toBe(false);
  });

  it('recovery: after a failure, next iteration succeeds with tools restored', async () => {
    let toolsAvailable = false;
    const toolList = vi.fn().mockImplementation(() => toolsAvailable ? [{ tool_id: 't1' }] : []);

    const mocks = makeBaseMocks({ toolRegistry: { list: toolList, record: vi.fn() } });

    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
    });

    // First attempt: no tools, should fail
    const r1 = await loop.run('Task 1');
    expect(r1.status).toBe('failed');

    // Restore tools using setDeps API
    toolsAvailable = true;
    loop.setDeps({ toolRegistry: { list: vi.fn().mockReturnValue([{ tool_id: 't1' }]), record: vi.fn() } as any });

    // Second attempt: tools available, should succeed
    const r2 = await loop.run('Task 2');
    expect(r2.status).toBe('completed');

    // Stats should reflect the recovery
    const stats = loop.getStats();
    expect(stats.completed_iterations).toBe(1);
    expect(stats.failed_iterations).toBe(1);
    expect(stats.consecutive_failures).toBe(0); // Reset after success
  });

  it('consecutive failure counter resets after a success', async () => {
    const failModel = vi.fn().mockRejectedValue(new Error('Fail'));
    const passModel = vi.fn().mockResolvedValue({
      content: 'OK', modelId: 'm1', tokensUsed: { input: 5, output: 10 }, latencyMs: 50,
    });

    const modelRouter = { infer: failModel };
    const mocks = makeBaseMocks({ modelRouter });

    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
      max_consecutive_failures: 3,
    });

    // Fail twice
    await loop.run('Fail 1');
    await loop.run('Fail 2');

    let stats = loop.getStats();
    expect(stats.consecutive_failures).toBe(2);

    // Fix the model router using setDeps API
    loop.setDeps({ modelRouter: { infer: passModel } as any });

    await loop.run('Succeed');

    stats = loop.getStats();
    expect(stats.consecutive_failures).toBe(0);
    expect(stats.completed_iterations).toBe(1);
    expect(stats.failed_iterations).toBe(2);
  });

  it('runContinuous stops exactly at max_consecutive_failures (default: 3)', async () => {
    const mocks = makeBaseMocks({
      modelRouter: {
        infer: vi.fn().mockRejectedValue(new Error('Always fails')),
      },
    });

    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
      max_iterations: 20,
      max_consecutive_failures: 3,
    });

    const results = await loop.runContinuous('Always fails', 20);
    expect(results.length).toBe(3);
    expect(results.every(r => r.status === 'failed')).toBe(true);
  });

  it('partial success: some stages complete before failure', async () => {
    const mocks = makeBaseMocks({
      modelRouter: {
        infer: vi.fn().mockRejectedValue(new Error('Inference crash')),
      },
    });

    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
      self_critique: true,
    });

    const result = await loop.run('Partial success task');

    // OBSERVE, REASON, and PLAN should have completed before ACT failed
    expect(result.reasoning).toBeDefined();
    expect(result.plan).toBeDefined();
    expect(result.action).toBeDefined();
    expect(result.action!.success).toBe(false);

    // Later stages (VERIFY, REFLECT, LEARN) don't run after ACT failure
    expect(result.status).toBe('failed');
  });

  it('non-critical engine failures do not crash the loop', async () => {
    const mocks = makeBaseMocks({
      events: {
        publish: vi.fn().mockImplementation(() => { throw new Error('Event system down'); }),
      },
    });

    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: true,
    });

    // Event publishing failure should be non-fatal
    const result = await loop.run('Task despite event failure');
    expect(result.status).toBe('completed');
  });

  it('dashboard renders correctly even with all-failed iterations', async () => {
    const mocks = makeBaseMocks({
      modelRouter: {
        infer: vi.fn().mockRejectedValue(new Error('Down')),
      },
    });

    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG,
      publish_events: false,
    });

    // Fail several iterations
    for (let i = 0; i < 5; i++) {
      await loop.run(`Fail ${i}`);
    }

    // Dashboard should render without throwing
    const dash = loop.renderDashboard();
    expect(dash).toContain('Agent Loop Dashboard');
    expect(dash).toContain('✗5'); // 5 failed

    const stats = loop.getStats();
    expect(stats.failed_iterations).toBe(5);
    expect(stats.completed_iterations).toBe(0);
  });

  it('agent loop survives rapid failure-recovery cycling (50 cycles)', async () => {
    let shouldFail = false;
    const failModel = vi.fn().mockRejectedValue(new Error('Transient'));
    const passModel = vi.fn().mockResolvedValue({
      content: 'OK', modelId: 'm1', tokensUsed: { input: 5, output: 10 }, latencyMs: 50,
    });

    const loop = new AgentLoopEngine(makeBaseMocks() as any, {
      ...DEFAULT_LOOP_CONFIG, publish_events: false, max_iterations: 200,
    });

    // Cycle between failure and success 50 times using setDeps API
    for (let i = 0; i < 50; i++) {
      shouldFail = i % 2 === 0;
      loop.setDeps({
        modelRouter: { infer: shouldFail ? failModel : passModel } as any,
        toolRegistry: { list: vi.fn().mockReturnValue(shouldFail ? [] : [{ tool_id: 't' }]), record: vi.fn() } as any,
      });
      await loop.run(`Cycle ${i}`);
    }

    const stats = loop.getStats();
    expect(stats.total_iterations).toBe(50);
    expect(stats.completed_iterations + stats.failed_iterations).toBe(50);
  });
});

// ═══════════════ MULTI-AGENT ERROR HANDLING ═══════════════

describe('Multi-Agent — Error Handling', () => {

  function makeCoordinatorMocks() {
    const sharedMemories: any[] = [];
    return {
      events: {
        publish: vi.fn().mockReturnValue({ event_id: 'evt_001' }),
        subscribe: vi.fn(),
      },
      obs: { info: vi.fn(), warn: vi.fn() },
      modelRouter: {
        infer: vi.fn().mockImplementation(() => Promise.resolve({
          content: 'Output', modelId: 'm1', tokensUsed: { input: 5, output: 10 }, latencyMs: 50,
        })),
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
      cognitiveGraph: {
        search: vi.fn().mockReturnValue([]),
        addNode: vi.fn().mockReturnValue({ node_id: 'n1' }),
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
      workflowEngine: {
        startWorkflow: vi.fn().mockReturnValue({ workflow_id: 'wf_001' }),
        recordArtifact: vi.fn().mockReturnValue({ artifact_id: 'art_001' }),
        advanceWorkflow: vi.fn(),
      },
    };
  }

  it('coordinator refuses operations before initialization', () => {
    const coordinator = new MultiAgentCoordinator();
    // registerAgent requires initialization (calls ensureInit internally)
    expect(() => coordinator.registerAgent(new ImplementationAgent())).toThrow('not initialized');
    // After initialization, operations work
    const mocks = makeCoordinatorMocks();
    coordinator.initialize(mocks as any);
    expect(() => coordinator.getStats()).not.toThrow();
  });

  it('coordinator works fine after initialization', () => {
    const mocks = makeCoordinatorMocks();
    const coordinator = new MultiAgentCoordinator();
    coordinator.initialize(mocks as any);

    const stats = coordinator.getStats();
    expect(stats.total_agents).toBe(0);
  });

  it('task negotiation with no capable agents returns null', () => {
    const mocks = makeCoordinatorMocks();
    const coordinator = new MultiAgentCoordinator();
    coordinator.initialize(mocks as any);

    // No agents registered → no one to negotiate
    const task = coordinator.negotiateTask({
      title: 'Nobody can do this',
      description: 'Impossible task',
      required_capabilities: ['magic'],
    });

    expect(task).toBeNull();
  });

  it('TaskNegotiationEngine: completing non-existent task returns false', () => {
    const mocks = makeCoordinatorMocks();
    const agents = new Map();
    const negotiation = new TaskNegotiationEngine(mocks.events as any, agents as any);

    expect(negotiation.completeTask('nonexistent', {}, true)).toBe(false);
    expect(negotiation.getTask('nonexistent')).toBeUndefined();
  });

  it('TaskNegotiationEngine: assigning task that was never proposed returns false', () => {
    const mocks = makeCoordinatorMocks();
    const agents = new Map();
    const negotiation = new TaskNegotiationEngine(mocks.events as any, agents as any);

    expect(negotiation.assignTask('nonexistent', 'agent_1')).toBe(false);
  });

  it('ConsensusReasoningEngine: concluding topic with no hypotheses returns null', () => {
    const mocks = makeCoordinatorMocks();
    const agents = new Map();
    const consensus = new ConsensusReasoningEngine(mocks.events as any, agents as any);

    const topic = consensus.openTopic('What is the answer?');
    const conclusion = consensus.concludeTopic(topic.topic_id);

    // Opening created the topic, but concluding with no hypotheses → null
    expect(conclusion).toBeNull();
  });

  it('ConsensusReasoningEngine: submitting hypothesis to non-open topic returns false', () => {
    const mocks = makeCoordinatorMocks();
    const agents = new Map();
    const consensus = new ConsensusReasoningEngine(mocks.events as any, agents as any);

    // Try submitting to a topic that doesn't exist
    expect(consensus.submitHypothesis('nonexistent', {
      hypothesis_id: 'h1', agent_id: 'a1',
      statement: 'Test', confidence: 0.5,
      evidence: [], tradeoffs: [], created_at: new Date().toISOString(),
    })).toBe(false);
  });

  it('SharedEngineeringContext: getting non-existent artifact returns undefined', () => {
    const mocks = makeCoordinatorMocks();
    const ctx = new SharedEngineeringContext({
      memoryEngine: mocks.memoryEngine as any,
      autonomousExecution: mocks.autonomousExecution as any,
      cognitiveGraph: mocks.cognitiveGraph as any,
    });

    expect(ctx.getArtifact('nonexistent')).toBeUndefined();
  });

  it('SharedEngineeringContext: verifying non-existent artifact returns false', () => {
    const mocks = makeCoordinatorMocks();
    const ctx = new SharedEngineeringContext({
      memoryEngine: mocks.memoryEngine as any,
      autonomousExecution: mocks.autonomousExecution as any,
      cognitiveGraph: mocks.cognitiveGraph as any,
    });

    expect(ctx.recordVerification('nonexistent', 'agent', 'OK')).toBe(false);
  });
});

// ═══════════════ SEC RUNTIME ERROR HANDLING ═══════════════

describe('SEC Runtime — Error Handling', () => {

  it('compilation errors are reported with descriptive messages', () => {
    const engine = new GsplCompilerEngine();
    const result = engine.compileSource('invalid { syntax @@@', 'broken.gspl');

    // Should have parse errors (not crash)
    expect(result.errors).toBeDefined();
    expect(result.ir).toBeNull(); // No IR produced
  });

  it('compilation error on empty source', () => {
    const engine = new GsplCompilerEngine();
    const result = engine.compileSource('', 'empty.gspl');

    // May or may not have errors depending on parser, but shouldn't crash
    expect(result).toBeDefined();
  });

  it('SEC step with empty genes config does not crash', () => {
    const engine = new GsplCompilerEngine();

    // Minimal valid GSPL — no genes, just an invariant
    const minimal = 'invariant Minimal { check: true, severity: error, message: "OK" }';
    const compResult = engine.compileSource(minimal, 'minimal.gspl');

    if (compResult.ir) {
      const config = lowerToSEC(compResult.ir);
      const host = new NullInvariantHost();
      const step = runMaximalStep(config, { host, evolutions: [] });
      // Should not crash — may be ok or not
      expect(step).toBeDefined();
    }
  });

  it('NullInvariantHost accepts any invariant check via invoke', () => {
    const host = new NullInvariantHost();
    // NullInvariantHost.invoke() always returns empty violations array
    const violations = host.invoke('test_invariant', {} as any, {} as any, 'mutation');
    expect(violations).toEqual([]);
    expect(host.describe()).toBe('NullInvariantHost(no-op)');
  });
});

// ═══════════════ ERROR PROPAGATION & DETERMINISM ═══════════════

describe('Error Propagation & Determinism', () => {

  it('same failure sequence produces identical error states (deterministic failures)', async () => {
    const runFailureScenario = async () => {
      const mocks = makeBaseMocks({
        modelRouter: {
          infer: vi.fn().mockRejectedValue(new Error('Expected failure')),
        },
      });
      const loop = new AgentLoopEngine(mocks as any, {
        ...DEFAULT_LOOP_CONFIG, publish_events: false,
      });
      const r1 = await loop.run('Fail 1');
      const r2 = await loop.run('Fail 2');
      const stats = loop.getStats();
      return {
        total: stats.total_iterations,
        failed: stats.failed_iterations,
        consecutive: stats.consecutive_failures,
        r1_status: r1.status,
        r2_status: r2.status,
      };
    };

    const a = await runFailureScenario();
    const b = await runFailureScenario();

    expect(a).toEqual(b);
  });

  it('error messages are preserved in failed iterations', async () => {
    const customError = 'Custom error: Database connection refused at tcp://localhost:5432';
    const mocks = makeBaseMocks({
      modelRouter: {
        infer: vi.fn().mockRejectedValue(new Error(customError)),
      },
    });

    const loop = new AgentLoopEngine(mocks as any, {
      ...DEFAULT_LOOP_CONFIG, publish_events: false,
    });

    const result = await loop.run('DB migration');
    expect(result.error).toContain('Database connection refused');
  });

  it('errors from different stages produce distinct failure signatures', async () => {
    // ACT failure (model crash)
    const mocks1 = makeBaseMocks({
      modelRouter: { infer: vi.fn().mockRejectedValue(new Error('Model crash')) },
    });
    const loop1 = new AgentLoopEngine(mocks1 as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false });
    const r1 = await loop1.run('Model task');

    // ACT failure (no tools)
    const mocks2 = makeBaseMocks({
      toolRegistry: { list: vi.fn().mockReturnValue([]), record: vi.fn() },
    });
    const loop2 = new AgentLoopEngine(mocks2 as any, { ...DEFAULT_LOOP_CONFIG, publish_events: false });
    const r2 = await loop2.run('No-tools task');

    // Both fail, but for different reasons
    expect(r1.status).toBe('failed');
    expect(r2.status).toBe('failed');
    expect(r1.error).not.toBe(r2.error);

    // Both produce different action error signatures
    expect(r1.action?.error).toBeDefined();
    expect(r2.action?.error).toBeDefined();
    expect(r1.action?.error).not.toBe(r2.action?.error);
  });
});
