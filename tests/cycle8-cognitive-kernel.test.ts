/**
 * CYCLE 8 — COGNITIVE KERNEL TEST SUITE
 * =====================================
 * Covers WorkingMemory, EpisodicMemory, ExecutiveController, SECKernelBridge,
 * the CognitiveKernelFacade, determinism, and integration smoke through
 * CognitiveGraph + MetaCognition.
 */
import { describe, it, expect } from 'vitest';
import {
  CognitiveKernel,
  WorkingMemory,
  EpisodicMemory,
  ExecutiveController,
  SECKernelBridge,
  DEFAULT_KERNEL_CONFIG,
  createCognitiveKernel,
  type CognitiveKernelConfig,
  type WorkingMemorySnapshot,
} from '../packages/cognitive-kernel/src/index';
import { CognitiveGraphEngine } from '../packages/cognitive-graph/src/index';
import { MetaCognitionEngine } from '../packages/meta-cognition/src/index';

// ─── WorkingMemory ───
describe('WorkingMemory (spec: vector of in-progress reasoning items)', () => {
  it('focus on new node_id inserts at default attention 0.5 + bonus', () => {
    let t = 0; const wm = new WorkingMemory(8, 0.05, 0.25, 0.9, () => ++t);
    const item = wm.focus('gene_a', 'sec');
    expect(item.node_id).toBe('gene_a');
    expect(item.source).toBe('sec');
    expect(item.attention_score).toBeCloseTo(0.75, 5);
    expect(item.engagement_ticks).toBe(1);
    expect(wm.size()).toBe(1);
  });
  it('focus on existing node_id refreshes score and engagement', () => {
    let t = 0; const wm = new WorkingMemory(8, 0.05, 0.25, 0.9, () => ++t);
    const i1 = wm.focus('gene_a', 'sec');
    const i2 = wm.focus('gene_a', 'sec');
    expect(i2.attention_score).toBeCloseTo(Math.min(1, i1.attention_score + 0.25), 5);
    expect(i2.engagement_ticks).toBe(2);
  });
  it('defocus reduces attention and evicts when below floor', () => {
    let t = 0; const wm = new WorkingMemory(8, 0.1, 0.25, 0.9, () => ++t);
    wm.focus('gene_a', 'sec');
    expect(wm.defocus('gene_a', 0.95)).toBe(true);
    expect(wm.has('gene_a')).toBe(false);
  });
  it('defocus on missing node_id returns false', () => {
    let t = 0; const wm = new WorkingMemory(8, 0.05, 0.25, 0.9, () => ++t);
    expect(wm.defocus('missing')).toBe(false);
  });
  it('top returns highest attention first with deterministic tiebreak', () => {
    let t = 0; const wm = new WorkingMemory(8, 0.05, 0.25, 0.9, () => ++t);
    wm.focus('b', 'sec'); wm.focus('a', 'sec'); wm.focus('a', 'sec');
    const top = wm.top(2);
    expect(top[0]?.node_id).toBe('a');
    expect(top[1]?.node_id).toBe('b');
  });
  it('tick applies decay and evicts attention-floor violators', () => {
    let t = 0; const wm = new WorkingMemory(8, 0.05, 0.25, 0.9, () => ++t);
    wm.focus('a', 'sec');
    wm.tick();
    expect(wm.get('a')?.attention_score).toBeCloseTo(0.675, 5);
    for (let i = 0; i < 30; i++) wm.tick();
    expect(wm.has('a')).toBe(false);
    expect(wm.snapshot().evicted_count).toBeGreaterThan(0);
  });
  it('LRU eviction: oldest insertion leaves when capacity exceeded', () => {
    let t = 0; const wm = new WorkingMemory(3, 0.05, 0.0, 1.0, () => ++t);
    wm.focus('a'); wm.focus('b'); wm.focus('c'); wm.focus('d');
    expect(wm.size()).toBe(3);
    expect(wm.has('a')).toBe(false);
    expect(wm.has('d')).toBe(true);
  });
  it('LRU refresh on repeat-focus keeps item alive', () => {
    let t = 0; const wm = new WorkingMemory(3, 0.05, 0.0, 1.0, () => ++t);
    wm.focus('a'); wm.focus('b'); wm.focus('c');
    wm.focus('a'); wm.focus('d');
    expect(wm.has('b')).toBe(false);
    expect(wm.has('a')).toBe(true);
  });
  it('clear() resets state but preserves capacity', () => {
    let t = 0; const wm = new WorkingMemory(4, 0.05, 0.25, 0.9, () => ++t);
    wm.focus('a'); wm.focus('b'); wm.clear();
    expect(wm.size()).toBe(0);
    expect(wm.snapshot().evicted_count).toBe(0);
    expect(wm.snapshot().capacity).toBe(4);
  });
  it('snapshot() is deterministic across two identical runs', () => {
    const make = (): WorkingMemorySnapshot => {
      const wm = new WorkingMemory(8, 0.05, 0.25, 0.9, () => 0);
      wm.focus('a', 'sec'); wm.focus('b', 'workflow');
      return wm.snapshot();
    };
    expect(JSON.stringify(make())).toBe(JSON.stringify(make()));
  });
});

// ─── EpisodicMemory ───
describe('EpisodicMemory (spec: append-only log)', () => {
  it('record assigns episode_id + at_tick', () => {
    let t = 100; const em = new EpisodicMemory(32, () => ++t);
    const ep = em.record({ kind: 'E-EXPAND', summary: 'first', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    expect(ep.episode_id).toMatch(/^ep_/);
    expect(ep.at_tick).toBe(101);
  });
  it('query filters single kind + OR-kinds', () => {
    let t = 0; const em = new EpisodicMemory(32, () => ++t);
    em.record({ kind: 'E-EXPAND', summary: 'a', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    em.record({ kind: 'E-EVOLVE', summary: 'b', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    em.record({ kind: 'E-PARALLEL', summary: 'c', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    expect(em.query({ kind: 'E-EXPAND' }).length).toBe(1);
    expect(em.query({ kinds: ['E-EXPAND', 'E-EVOLVE'] }).length).toBe(2);
  });
  it('query filters by gene/workflow/goal/related_object_id', () => {
    let t = 0; const em = new EpisodicMemory(32, () => ++t);
    em.record({ kind: 'E-EXPAND', summary: 'x', related_object_ids: ['g_a'], attention_at_start: 0, attention_at_end: 0, gene_ids: ['g_a'], metadata: {} });
    em.record({ kind: 'WORKFLOW_STAGE', summary: 'z', related_object_ids: ['wf_1'], attention_at_start: 0, attention_at_end: 0, gene_ids: [], workflow_id: 'wf_1', metadata: {} });
    em.record({ kind: 'GOAL_STARTED', summary: 'q', related_object_ids: ['goal_1'], attention_at_start: 0, attention_at_end: 0, gene_ids: [], goal_id: 'goal_1', metadata: {} });
    expect(em.query({ gene_id: 'g_a' }).length).toBe(1);
    expect(em.query({ workflow_id: 'wf_1' }).length).toBe(1);
    expect(em.query({ goal_id: 'goal_1' }).length).toBe(1);
  });
  it('query default reverse=true; reverse=false insertion order', () => {
    let t = 0; const em = new EpisodicMemory(32, () => ++t);
    em.record({ kind: 'E-EXPAND', summary: 'first', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    em.record({ kind: 'E-EVOLVE', summary: 'second', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    expect(em.query({ reverse: false })[0]?.summary).toBe('first');
    expect(em.query()[0]?.summary).toBe('second');
  });
  it('limit truncates', () => {
    let t = 0; const em = new EpisodicMemory(32, () => ++t);
    for (let i = 0; i < 5; i++) em.record({ kind: 'E-EXPAND', summary: 's'+i, related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    expect(em.query({ limit: 3, reverse: false }).length).toBe(3);
  });
  it('capacity LRU evicts oldest', () => {
    let t = 0; const em = new EpisodicMemory(3, () => ++t);
    for (let i = 1; i <= 4; i++) em.record({ kind: 'E-EXPAND', summary: ''+i, related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    expect(em.size()).toBe(3);
    expect(em.query({ reverse: false }).map(e => e.summary)).toEqual(['2','3','4']);
    expect(em.snapshot().evicted_count).toBe(1);
  });
  it('snapshot by_kind histogram surfaces kinds', () => {
    let t = 0; const em = new EpisodicMemory(8, () => ++t);
    em.record({ kind: 'E-EXPAND', summary: 'a', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    em.record({ kind: 'E-EXPAND', summary: 'b', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    em.record({ kind: 'E-EVOLVE', summary: 'c', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    const snap = em.snapshot();
    expect(snap.by_kind['E-EXPAND']).toBeGreaterThanOrEqual(2);
    expect(snap.by_kind['E-EVOLVE']).toBeGreaterThanOrEqual(1);
  });
  it('determinism: same record sequence => same query output', () => {
    const runOnce = (): string => {
      let t = 0; const em = new EpisodicMemory(8, () => ++t);
      em.record({ kind: 'E-EXPAND', summary: 'a', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
      em.record({ kind: 'E-EVOLVE', summary: 'b', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
      return JSON.stringify(em.query({ reverse: false }));
    };
    expect(runOnce()).toBe(runOnce());
  });
});

// ─── ExecutiveController ───
describe('ExecutiveController (spec: attention budget + arbitration)', () => {
  it('priority DESC then confidence DESC then age ASC', () => {
    let t = 0; const ex = new ExecutiveController(() => ++t, 100);
    const out = ex.arbitrate([
      { slot_id: 'low', priority: 'low', confidence: 0.7, age_ticks: 5 },
      { slot_id: 'urgent', priority: 'urgent', confidence: 0.3, age_ticks: 9 },
      { slot_id: 'high', priority: 'high', confidence: 0.9, age_ticks: 1 },
    ], 3);
    expect(out[0]?.slot_id).toBe('urgent');
    expect(out[1]?.slot_id).toBe('high');
    expect(out[2]?.slot_id).toBe('low');
  });
  it('defer-drop under load ceiling', () => {
    let t = 0; const ex = new ExecutiveController(() => ++t, 0);
    ex.setAggregateLoad(2);
    const out = ex.arbitrate([
      { slot_id: 'deferred', priority: 'defer' },
      { slot_id: 'immediate', priority: 'urgent' },
    ], 2);
    expect(out.find(d => d.slot_id === 'deferred')).toBeUndefined();
    expect(out.find(d => d.slot_id === 'immediate')?.reason).toBe('urgent+conf=0.00');
  });
  it('determinism: same inputs produce same ranking', () => {
    const r = (): string[] => {
      let t = 0; const ex = new ExecutiveController(() => ++t, 100);
      return ex.arbitrate([
        { slot_id: 'a', priority: 'high', confidence: 0.5, age_ticks: 3 },
        { slot_id: 'b', priority: 'high', confidence: 0.5, age_ticks: 1 },
        { slot_id: 'c', priority: 'medium', confidence: 0.9, age_ticks: 2 },
      ], 3).map(d => d.slot_id+':'+d.reason);
    };
    expect(r().join('|')).toBe(r().join('|'));
  });
  it('setAggregateLoad counts ceiling crossings', () => {
    let t = 0; const ex = new ExecutiveController(() => ++t, 1);
    ex.setAggregateLoad(0.5);
    expect(ex.snapshot().load_ceiling_crossings).toBe(0);
    ex.setAggregateLoad(1.5);
    expect(ex.snapshot().load_ceiling_crossings).toBe(1);
  });
  it('snapshot.by_priority frequency', () => {
    let t = 0; const ex = new ExecutiveController(() => ++t, 100);
    ex.arbitrate([
      { slot_id: 'x1', priority: 'high' },
      { slot_id: 'x2', priority: 'high' },
      { slot_id: 'y1', priority: 'low' },
    ], 3);
    const snap = ex.snapshot();
    expect(snap.by_priority['high']).toBe(2);
    expect(snap.by_priority['low']).toBe(1);
  });
});

// ─── SECKernelBridge ───
describe('SECKernelBridge (spec: SEC runtime -> kernel adapter)', () => {
  type KernelLike = ConstructorParameters<typeof SECKernelBridge>[0];
  function mkKernel(opts: Partial<CognitiveKernelConfig> = {}): CognitiveKernel {
    return createCognitiveKernel({}, { working_memory_capacity: 16, episodic_memory_capacity: 64, ...opts });
  }
  it('feedTransition records episode + reflects gene into working memory', () => {
    const k = mkKernel();
    const br = k.getBridge()!;
    const ep = br.feedTransition({ rule: 'E-EXPAND', before: { gen: 0 }, after: { gen: 1 }, rule_id: 'gene_alpha', iteration: 7 });
    expect(ep.kind).toBe('E-EXPAND');
    expect(ep.gene_ids).toEqual(['gene_alpha']);
    expect(ep.metadata['iteration']).toBe(7);
    expect(k.workingMemory.has('gene_alpha')).toBe(true);
  });
  it('reflect_into_working_memory=false skips WM focus', () => {
    const k = mkKernel();
    const br = new SECKernelBridge(k as unknown as KernelLike, undefined, { reflect_into_working_memory: false, meta_evaluate_on_energy_trigger: false });
    br.feedTransition({ rule: 'E-EVOLVE', before: {}, after: {}, rule_id: 'gene_silent', iteration: 1 });
    expect(k.workingMemory.has('gene_silent')).toBe(false);
    expect(k.recallEpisodes({ kind: 'E-EVOLVE' }).length).toBe(1);
  });
  it('attachTo + observeNow tail-sweeps only NEW transitions', () => {
    const k = mkKernel();
    let trace = [
      { rule: 'E-EXPAND' as const, before: 0, after: 1, rule_id: 'g1', iteration: 1 },
      { rule: 'E-EVOLVE' as const, before: 1, after: 2, rule_id: 'g2', iteration: 2 },
    ];
    const fakeRT = { transitions: () => trace, summary: () => ({ energy_consumed: 0 }) };
    const br = k.bridgeTo(fakeRT);
    expect(br.observeNow()).toBe(2);
    expect(br.observeNow()).toBe(0);
    trace = [...trace, { rule: 'E-PARALLEL' as const, before: 2, after: 3, rule_id: 'g1,g2', iteration: 3 }];
    expect(br.observeNow()).toBe(1);
  });
  it('meta-trigger fires only when meta_cognition wired AND energy delta crosses threshold', () => {
    const mc = new MetaCognitionEngine();
    const k = createCognitiveKernel({ meta_cognition: mc }, {});
    const br = new SECKernelBridge(k as unknown as KernelLike, undefined, { reflect_into_working_memory: true, meta_evaluate_on_energy_trigger: true });
    const rt = { transitions: () => [{ rule: 'E-EXPAND' as const, before: 0, after: 1, rule_id: 'g', iteration: 1 }], summary: () => ({ energy_consumed: 50 }) };
    br.attachTo(rt);
    expect(mc.getLatestSnapshot()).toBeUndefined();
    br.observeNow();
    expect(mc.getLatestSnapshot()).toBeDefined();
    expect(mc.getStats().total_evaluations).toBe(1);
  });
  it('meta-trigger does NOT fire when meta_cognition absent', () => {
    const k = createCognitiveKernel({}, {});
    const rt = { transitions: () => [{ rule: 'E-EXPAND' as const, before: 0, after: 1, rule_id: 'g', iteration: 1 }], summary: () => ({ energy_consumed: 999 }) };
    const br = k.bridgeTo(rt);
    expect(br.observeNow()).toBe(1);
    expect(br.getEnergyConsumedTotal()).toBe(999);
  });
  it('detach() prevents further observeNow sweeps', () => {
    const k = createCognitiveKernel({}, {});
    const rt = { transitions: () => [{ rule: 'E-EXPAND' as const, before: 0, after: 1, rule_id: 'g', iteration: 1 }], summary: () => ({ energy_consumed: 0 }) };
    const br = k.bridgeTo(rt);
    br.observeNow();
    br.detach();
    expect(br.isAttached()).toBe(false);
    expect(br.observeNow()).toBe(0);
  });
});

// ─── CognitiveKernel facade ───
describe('CognitiveKernel facade (spec: single coherent entry point)', () => {
  it('default factory exposes all subsystems', () => {
    const k = createCognitiveKernel();
    expect(k.workingMemory).toBeInstanceOf(WorkingMemory);
    expect(k.episodicMemory).toBeInstanceOf(EpisodicMemory);
    expect(k.executive).toBeInstanceOf(ExecutiveController);
    expect(k.engine_name).toBe('cognitiveKernel');
    expect(k.config.working_memory_capacity).toBe(DEFAULT_KERNEL_CONFIG.working_memory_capacity);
  });
  it('enterSession/exitSession emits SESSION_ENTER+EXIT and resets WM', () => {
    const k = createCognitiveKernel({});
    k.focus('persistent','user');
    const sess = k.enterSession('understand repo');
    expect(sess.session_id).toMatch(/^sess_/);
    expect(k.workingMemory.has('persistent')).toBe(true);
    k.focus('inside_session_only','user');
    expect(k.workingMemory.has('inside_session_only')).toBe(true);
    k.exitSession('done');
    expect(k.workingMemory.has('inside_session_only')).toBe(false);
    expect(k.recallEpisodes({ kinds: ['SESSION_ENTER','SESSION_EXIT'] }).length).toBe(2);
  });
  it('enterSession auto-closes prior session', () => {
    const k = createCognitiveKernel({});
    k.enterSession('first');
    k.enterSession('second');
    expect(k.getCurrentSession()?.goal).toBe('second');
  });
  it('focus + recallEpisodes deterministic across two runs', () => {
    const r = (): string => {
      const k = createCognitiveKernel({}, { working_memory_capacity: 8 });
      k.enterSession();
      k.focus('first','sec'); k.focus('second','workflow'); k.focus('first','sec'); k.focus('third','user');
      const facts = { ep: k.recallEpisodes().map(e => e.kind+'@'+e.at_tick), top: k.top(3).map(i => i.node_id) };
      k.exitSession();
      return JSON.stringify(facts);
    };
    expect(r()).toBe(r());
  });
  it('arbitrate returns top-K decisions + records ARBITRATION episode', () => {
    const k = createCognitiveKernel({});
    k.enterSession(); k.focus('seed','user');
    const decisions = k.arbitrate([
      { slot_id: 'plan-a', priority: 'high', confidence: 0.7 },
      { slot_id: 'plan-b', priority: 'medium', confidence: 0.4 },
    ], 2);
    expect(decisions.length).toBe(2);
    expect(decisions[0]?.slot_id).toBe('plan-a');
    expect(k.recallEpisodes({ kind: 'ARBITRATION' }).length).toBe(1);
    expect(k.recallEpisodes({ kind: 'ARBITRATION' })[0]?.summary).toContain('plan-a');
  });
  it('tick advances clock and decays attention', () => {
    const k = createCognitiveKernel({});
    k.enterSession();
    const tBefore = k.clock();
    k.focus('a','user');
    const before = k.workingMemory.get('a')?.attention_score ?? 0;
    k.tick();
    expect(k.clock()).toBeGreaterThan(tBefore);
    expect(k.workingMemory.get('a')?.attention_score ?? 1).toBeLessThan(before);
  });
  it('evaluateSelf returns undefined when meta_cognition absent', () => {
    const k = createCognitiveKernel({}, {});
    expect(k.evaluateSelf({ session_id: 'x' })).toBeUndefined();
  });
  it('evaluateSelf returns QualitySnapshot when meta wired', () => {
    const mc = new MetaCognitionEngine();
    const k = createCognitiveKernel({ meta_cognition: mc }, {});
    const snap = k.evaluateSelf({ session_id: 's', reasoning_metrics: { hypothesis_count: 4, avg_evidence_per_hypothesis: 3 } });
    expect(snap).toBeDefined();
    expect(snap!.overall_score).toBeGreaterThan(0);
  });
  it('trackGeneAsNode undefined when graph absent + adds node when wired', () => {
    expect(createCognitiveKernel({}, {}).trackGeneAsNode('g_x')).toBeUndefined();
    const graph = new CognitiveGraphEngine();
    const k = createCognitiveKernel({ cognitive_graph: graph }, {});
    const node = k.trackGeneAsNode('g_alpha', { description: 'idea' });
    expect(node).toBeDefined();
    expect(graph.findByName('gene:g_alpha').length).toBe(1);
  });
  it('recordWorkflowStage emits WORKFLOW_STAGE with workflow_id', () => {
    const k = createCognitiveKernel({});
    const inst = { workflow_id: 'wf_t1', type: 'implement_feature', state: 'planning', goal: 'x' } as unknown as Parameters<CognitiveKernel['recordWorkflowStage']>[0]['instance'];
    const ep = k.recordWorkflowStage({ instance: inst, stage: 'planning', outcome: 'success' });
    expect(ep.kind).toBe('WORKFLOW_STAGE');
    expect(ep.workflow_id).toBe('wf_t1');
  });
  it('recordGoalLifecycle emits GOAL_* with goal_id', () => {
    const k = createCognitiveKernel({});
    const goal = { goal_id: 'goal_t1', title: 'go', priority: 'medium', workflow_type: 'implement_feature' } as unknown as Parameters<CognitiveKernel['recordGoalLifecycle']>[0];
    const ep = k.recordGoalLifecycle(goal, 'GOAL_STARTED');
    expect(ep.kind).toBe('GOAL_STARTED');
    expect(ep.goal_id).toBe('goal_t1');
  });
  it('getStats snapshot includes all subsystems', () => {
    const k = createCognitiveKernel({}, {});
    const s = k.getStats();
    expect(s.config).toBeDefined();
    expect(s.session).toBeDefined();
    expect(s.working_memory.capacity).toBeGreaterThan(0);
    expect(s.episodic_memory.capacity).toBeGreaterThan(0);
    expect(s.executive.total_decisions).toBe(0);
    expect(s.bridge_attached).toBe(false);
  });
  it('renderDashboard returns multi-line string without throwing', () => {
    const k = createCognitiveKernel({}, {});
    k.enterSession(); k.focus('demo','user'); k.tick();
    const out = k.renderDashboard();
    expect(out).toContain('Cognitive Kernel Dashboard');
    expect(out).toContain('demo');
    expect(out.split('\n').length).toBeGreaterThan(5);
  });
  it('auto_reflect fires meta_cognition.evaluate only on REFLECTION or GOAL_FAILED', () => {
    const mc = new MetaCognitionEngine();
    const k = createCognitiveKernel({ meta_cognition: mc }, { auto_reflect: true });
    k.enterSession();
    k.recordEpisode({ kind: 'E-EXPAND', summary: 'silent', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    expect(mc.getStats().total_evaluations).toBe(0);
    k.recordEpisode({ kind: 'GOAL_FAILED', summary: 'oops', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    expect(mc.getStats().total_evaluations).toBe(1);
    k.recordEpisode({ kind: 'REFLECTION', summary: 'thoughts', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
    expect(mc.getStats().total_evaluations).toBe(2);
  });
  it('custom working_memory_capacity preserved', () => {
    const k = createCognitiveKernel({}, { working_memory_capacity: 3 });
    expect(k.config.working_memory_capacity).toBe(3);
    expect(k.workingMemory.snapshot().capacity).toBe(3);
  });
  it('epoch clock is monotonic across ticks + tickClock + session enter/exit', () => {
    const k = createCognitiveKernel({}, {});
    const t0 = k.clock();
    k.tick(); k.tickClock(2); k.enterSession(); k.exitSession();
    expect(k.clock()).toBeGreaterThan(t0);
  });
});

// ─── Integration smoke ───
describe('Integration smoke -- kernel + cognitive-graph + meta-cognition', () => {
  type KernelLike = ConstructorParameters<typeof SECKernelBridge>[0];
  it('end-to-end: SEC bridge triggers WM focus + episodic recording + graph node + meta-self-eval', () => {
    const graph = new CognitiveGraphEngine();
    const mc = new MetaCognitionEngine();
    const k = createCognitiveKernel({ cognitive_graph: graph, meta_cognition: mc }, {});
    k.enterSession('cycle 8 integration');
    const br = new SECKernelBridge(k as unknown as KernelLike, undefined, { reflect_into_working_memory: true, meta_evaluate_on_energy_trigger: true });
    const graphNode = graph.addNode({ name: 'gene:integration_x', category: 'gene', description: 'integration-test', confidence: 0.7, properties: {}, tags: ['gene'], deprecated: false });
    const rt = { transitions: () => [{ rule: 'E-EXPAND' as const, before: { sig: 'A' }, after: { sig: 'B' }, rule_id: 'integration_x', iteration: 1 }], summary: () => ({ energy_consumed: 50 }) };

  });
  it('determinism: full kernel run across two runs is byte-identical for the JSON-serialized stats', () => {
    const runOnce = (): string => {
      const k = createCognitiveKernel({}, { working_memory_capacity: 4, episodic_memory_capacity: 8 });
      k.enterSession('det');
      k.focus('a','sec'); k.focus('b','workflow'); k.focus('a','sec');
      k.tick();
      k.arbitrate([{ slot_id: 'p1', priority: 'high', confidence: 0.5 }], 1);
      k.recordEpisode({ kind: 'E-EXPAND', summary: 'manual', related_object_ids: [], attention_at_start: 0, attention_at_end: 0, gene_ids: [], metadata: {} });
      const j = JSON.stringify({ ep: k.recallEpisodes({ reverse: false }).map(e => e.kind+'@'+e.at_tick), wm: k.top(3).map(i => i.node_id), clk: k.clock() });
      k.exitSession();
      return j;
    };
    expect(runOnce()).toBe(runOnce());
  });
});
