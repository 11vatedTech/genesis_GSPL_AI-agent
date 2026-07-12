/**
 * CYCLE 19 — MULTI-AGENT COLLABORATION TEST
 * ==========================================
 * Tests two AgentLoopEngines sharing cognitive state through the
 * SharedEngineeringContext from the multi-agent package.
 *
 * Agents communicate ONLY through:
 *   - SharedEngineeringContext (artifacts, memories)
 *   - Event Sourcing (pub/sub with correlation_id)
 *   - Consensus topics (hypotheses + voting)
 */
import { describe, it, expect, vi } from 'vitest';
import { AgentLoopEngine, DEFAULT_LOOP_CONFIG } from '../packages/agent-loop/src/index';
import {
  MultiAgentCoordinator,
  SharedEngineeringContext,
  TaskNegotiationEngine,
  ConsensusReasoningEngine,
} from '../packages/multi-agent/src/index';

// ═══════════════ SHARED MOCK INFRASTRUCTURE ═══════════════
const makeSession = () => ({
  session_id: 'sess_001', objective: '', status: 'implementing', current_stage: 'implementing',
  started_at: new Date().toISOString(), completed_at: undefined, duration_ms: 0, confidence: 5,
  artifacts: [] as any[], decisions: [] as any[], errors: [] as any[],
  stage_timeline: [] as any[], metrics: { stage_durations_ms: {} } as any,
});

function makeSharedMocks() {
  // Shared state between agents
  const sharedArtifacts: any[] = [];
  const sharedMemories: any[] = [];

  return {
    events: {
      publish: vi.fn().mockReturnValue({ event_id: 'evt_001' }),
      subscribe: vi.fn(),
    },
    obs: {
      info: vi.fn(),
      warn: vi.fn(),
    },
    cognitiveGraph: {
      search: vi.fn().mockReturnValue([]),
      addNode: vi.fn().mockReturnValue({ node_id: 'n1' }),
    },
    memoryEngine: {
      query: vi.fn().mockReturnValue(sharedMemories),
      store: vi.fn().mockImplementation((m: any) => { sharedMemories.push(m); }),
      getRecent: vi.fn().mockReturnValue(sharedMemories.slice(-5)),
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
    sharedArtifacts,
    sharedMemories,
  };
}

function makeAgentLoopDeps(mocks: ReturnType<typeof makeSharedMocks>) {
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
    autonomousExecution: mocks.autonomousExecution,
    goalEngine: {} as any,
    memoryEngine: mocks.memoryEngine,
    metaCognition: mocks.metaCognition,
    reasoningEngine: {
      generateAlternatives: vi.fn().mockReturnValue([
        { alternative_id: 'a1', description: 'Approach A', feasibility: 0.8, pros: ['P'], cons: ['C'] },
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
    events: mocks.events,
    obs: mocks.obs,
    history: { recordSession: vi.fn() },
    evolution: { discoverPatterns: vi.fn().mockReturnValue([]), generateAbstractions: vi.fn().mockReturnValue([]) },
    modelRouter: mocks.modelRouter,
    cognitiveGraph: mocks.cognitiveGraph,
  };
}

// ═══════════════ TESTS ═══════════════

describe('Multi-Agent Collaboration — Shared Context', () => {

  it('SharedEngineeringContext aggregates artifacts across agents', () => {
    const mocks = makeSharedMocks();
    const context = new SharedEngineeringContext({
      memoryEngine: mocks.memoryEngine as any,
      autonomousExecution: mocks.autonomousExecution as any,
      cognitiveGraph: mocks.cognitiveGraph as any,
    });

    const art1 = context.addArtifact({
      type: 'architecture', title: 'Agent A Design',
      content: 'Architecture v1', provenance: { agent_id: 'agent_a', correlation_id: 'c1', created_at: new Date().toISOString() },
      dependencies: [], confidence: 0.9, quality_score: 85,
      verification_history: [], relationships: [],
    });

    const art2 = context.addArtifact({
      type: 'code', title: 'Agent B Implementation',
      content: 'Code v1', provenance: { agent_id: 'agent_b', correlation_id: 'c2', created_at: new Date().toISOString() },
      dependencies: [art1.artifact_id], confidence: 0.85, quality_score: 80,
      verification_history: [], relationships: [],
    });

    expect(context.getRequirements().length).toBeGreaterThanOrEqual(0);
    expect(context.getArtifact(art1.artifact_id)).toBeDefined();
    expect(context.getArtifact(art2.artifact_id)).toBeDefined();

    const snap = context.snapshot();
    expect(snap.artifacts).toBe(2);
  });

  it('SharedEngineeringContext records cross-agent verification', () => {
    const mocks = makeSharedMocks();
    const context = new SharedEngineeringContext({
      memoryEngine: mocks.memoryEngine as any,
      autonomousExecution: mocks.autonomousExecution as any,
      cognitiveGraph: mocks.cognitiveGraph as any,
    });

    const art = context.addArtifact({
      type: 'code', title: 'Shared Code',
      content: 'fn main() {}', provenance: { agent_id: 'agent_a', correlation_id: 'c1', created_at: new Date().toISOString() },
      dependencies: [], confidence: 0.8, quality_score: 75,
      verification_history: [], relationships: [],
    });

    const verified = context.recordVerification(art.artifact_id, 'agent_b', 'Approved with minor changes');
    expect(verified).toBe(true);

    const retrieved = context.getArtifact(art.artifact_id);
    expect(retrieved!.verification_history.length).toBe(1);
    expect(retrieved!.verification_history[0]!.agent_id).toBe('agent_b');
  });

  it('two AgentLoopEngines produce independent iterations', async () => {
    const mocks = makeSharedMocks();
    const config = { ...DEFAULT_LOOP_CONFIG, publish_events: false };

    const agentA = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, config);
    const agentB = new AgentLoopEngine(makeAgentLoopDeps(mocks) as any, config);

    const r1 = await agentA.run('Agent A task');
    const r2 = await agentB.run('Agent B task');

    expect(r1.status).toBe('completed');
    expect(r2.status).toBe('completed');
    expect(r1.iteration_id).not.toBe(r2.iteration_id);
  });

  it('two agents share memory through the same memory engine', async () => {
    const mocks = makeSharedMocks();
    const config = { ...DEFAULT_LOOP_CONFIG, publish_events: false, store_memories: true };

    // Wire memoryEngine to actually share state between agents
    const sharedMemory: any[] = [];
    const sharedMemoryEngine = {
      query: vi.fn().mockReturnValue(sharedMemory),
      store: vi.fn().mockImplementation((m: any) => { sharedMemory.push(m); }),
      getRecent: vi.fn().mockImplementation(() => sharedMemory.slice(-10)),
    };

    const depsA = { ...makeAgentLoopDeps(mocks), memoryEngine: sharedMemoryEngine };
    const depsB = { ...makeAgentLoopDeps(mocks), memoryEngine: sharedMemoryEngine };

    const agentA = new AgentLoopEngine(depsA as any, config);
    const agentB = new AgentLoopEngine(depsB as any, config);

    await agentA.run('Agent A task');
    await agentB.run('Agent B task');

    // Both agents' memories were stored in the same shared array
    expect(sharedMemoryEngine.store).toHaveBeenCalledTimes(2);
    expect(sharedMemory.length).toBeGreaterThanOrEqual(2);
  });

  it('MultiAgentCoordinator registers and manages agents', () => {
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
      workflowEngine: {} as any,
    });

    const stats = coordinator.getStats();
    expect(stats.total_agents).toBe(0); // No agents registered yet
    expect(coordinator.getAllAgents()).toHaveLength(0);
  });

  it('consensus topic lifecycle: open → hypothesize → vote → conclude', () => {
    const mocks = makeSharedMocks();
    const coordinator = new MultiAgentCoordinator();
    coordinator.initialize({
      events: mocks.events as any, obs: mocks.obs as any,
      modelRouter: mocks.modelRouter as any, memoryEngine: mocks.memoryEngine as any,
      autonomousExecution: mocks.autonomousExecution as any, cognitiveGraph: mocks.cognitiveGraph as any,
      metaCognition: mocks.metaCognition as any, workflowEngine: {} as any,
    });

    const consensus = coordinator.getConsensusReasoning();

    // Open a topic manually (without agents registered, just test the engine)
    const topic = consensus.openTopic('What is the best architecture?', ['context1']);
    expect(topic.status).toBe('open');
    expect(topic.question).toBe('What is the best architecture?');

    // Submit a hypothesis
    const hyp = {
      hypothesis_id: 'hyp_001', agent_id: 'agent_test',
      statement: 'Use hexagonal architecture',
      confidence: 0.85, evidence: ['scalability'], tradeoffs: ['complexity'],
      created_at: new Date().toISOString(),
    };
    expect(consensus.submitHypothesis(topic.topic_id, hyp)).toBe(true);

    // Cast a vote
    const vote = {
      vote_id: 'vote_001', agent_id: 'agent_test2',
      hypothesis_id: 'hyp_001', weight: 0.9,
      reasoning: 'Good pattern', created_at: new Date().toISOString(),
    };
    expect(consensus.castVote(topic.topic_id, vote)).toBe(true);

    // Conclude (no agents registered, so turnout=0 — engine functions correctly in isolation)
    const conclusion = consensus.concludeTopic(topic.topic_id);
    expect(conclusion).not.toBeNull();
    expect(conclusion!.confidence).toBeGreaterThan(0);
    expect(conclusion!.winning_hypothesis_id).toBeDefined();
    expect(conclusion!.synthesized_answer).toBeTruthy();
  });

  it('TaskNegotiationEngine: propose → bid → assign → complete', () => {
    const mocks = makeSharedMocks();
    const agents = new Map();
    const negotiation = new TaskNegotiationEngine(mocks.events as any, agents as any);

    const task = negotiation.proposeTask({
      title: 'Implement login', description: 'Add OAuth2 login',
      required_capabilities: ['code_generation'],
    });

    expect(task.status).toBe('proposed');

    const bid = {
      bid_id: 'bid_001', agent_id: 'agent_impl', task_id: task.task_id,
      estimated_ms: 60000, confidence: 0.9, reasoning: 'I can do this',
      alternatives: [], created_at: new Date().toISOString(),
    };
    expect(negotiation.submitBid(task.task_id, bid)).toBe(true);
    expect(task.status).toBe('bidding');

    expect(negotiation.assignTask(task.task_id, 'agent_impl')).toBe(true);
    expect(task.status).toBe('assigned');

    expect(negotiation.completeTask(task.task_id, { output: 'done' }, true)).toBe(true);

    const completed = negotiation.getActiveTasks();
    expect(completed).toHaveLength(0); // Removed from active tasks
  });
});
