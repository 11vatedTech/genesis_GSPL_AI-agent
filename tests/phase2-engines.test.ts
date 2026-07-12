import { describe, it, expect, beforeEach } from 'vitest';
import { WorldModelEngine } from '../packages/world-model/src/index.js';
import { DecisionEngine } from '../packages/decision-engine/src/index.js';
import { PlanningEngine } from '../packages/planning-engine/src/index.js';
import { TaskGraphEngine } from '../packages/task-graph/src/index.js';
import { ArchitectureEngine } from '../packages/architecture-engine/src/index.js';
import { EngineeringPhysicsEngine } from '../packages/engineering-physics/src/index.js';
import { CapabilityEngine } from '../packages/capability-engine/src/index.js';
import { MemoryEngine } from '../packages/memory-engine/src/index.js';
import { EventSourcingEngine } from '../packages/event-sourcing/src/index.js';
import { RepositoryIntelligenceEngine } from '../packages/repository-intelligence/src/index.js';

function makeId(s: string) { return s as any; }

// ════════════════════ DECISION ENGINE ════════════════════
describe('DecisionEngine', () => {
  let wm: WorldModelEngine;
  let de: DecisionEngine;
  beforeEach(() => { wm = new WorldModelEngine(makeId('wm_test')); de = new DecisionEngine(wm); });

  it('should create a decision and track its lifecycle', () => {
    const d = de.createDecision({ title: 'Test Decision', category: 'architecture', problem: 'Test problem', goal: 'Test goal' });
    expect(d.phase).toBe('identified');
    expect(d.decision_id).toBeTruthy();
    expect(de.getDecisionCount()).toBe(1);
  });

  it('should evaluate alternatives and commit', () => {
    const d = de.createDecision({ title: 'Choose DB', category: 'technology', problem: 'Which DB?', goal: 'Pick database' });
    de.addAlternative(d.decision_id, { name: 'SQLite', description: 'Local SQL', pros: ['fast'], cons: ['no HA'], estimated_effort: 'low', estimated_risk: 'low' });
    de.addAlternative(d.decision_id, { name: 'Postgres', description: 'Full RDBMS', pros: ['scalable'], cons: ['complex'], estimated_effort: 'medium', estimated_risk: 'medium' });
    const scored = de.evaluateAlternatives(d.decision_id);
    expect(scored?.length).toBe(2);
    expect(scored![0]!.score).toBeGreaterThan(0);
    const committed = de.commitDecision(d.decision_id, 0, {
      evidence: ['benchmark'], tradeoffs: ['no HA'], expected_outcomes: ['works'],
      risk_assessment: { overall_risk: 'low', risks: [], mitigation_strategy: '', fallback_plan: '' },
      confidence: 8, committed_by: 'tester',
    });
    expect(committed?.phase).toBe('decided');
    expect(de.getADRCount()).toBe(1);
    const adr = de.renderADR(1);
    expect(adr).toContain('ADR-0001');
  });

  it('should record outcomes and supersede decisions', () => {
    const d = de.createDecision({ title: 'Old Decision', category: 'process', problem: 'X', goal: 'Y' });
    de.addAlternative(d.decision_id, { name: 'A', description: 'Opt A', pros: [], cons: [], estimated_effort: 'low', estimated_risk: 'low' });
    de.commitDecision(d.decision_id, 0, {
      evidence: [], tradeoffs: [], expected_outcomes: ['ok'],
      risk_assessment: { overall_risk: 'low', risks: [], mitigation_strategy: '', fallback_plan: '' },
      confidence: 5, committed_by: 'tester',
    });
    de.recordOutcome(d.decision_id, { measured_at: new Date().toISOString(), outcome: 'Works great', matches_expectation: true, evidence: 'tests pass' });
    expect(d.phase).toBe('validated');
    const d2 = de.createDecision({ title: 'New Decision', category: 'process', problem: 'X2', goal: 'Y2' });
    de.supersedeDecision(d.decision_id, d2.decision_id);
    expect(d.phase).toBe('superseded');
  });

  it('should render ADR index', () => {
    const d = de.createDecision({ title: 'D1', category: 'architecture', problem: 'P1', goal: 'G1' });
    de.addAlternative(d.decision_id, { name: 'A', description: 'A', pros: [], cons: [], estimated_effort: 'low', estimated_risk: 'low' });
    de.commitDecision(d.decision_id, 0, { evidence: [], tradeoffs: [], expected_outcomes: [], risk_assessment: { overall_risk: 'low', risks: [], mitigation_strategy: '', fallback_plan: '' }, confidence: 5, committed_by: 'tester' });
    const index = de.renderADRIndex();
    expect(index).toContain('ADR-0001');
  });
});

// ════════════════════ PLANNING ENGINE ════════════════════
describe('PlanningEngine', () => {
  let wm: WorldModelEngine;
  let pe: PlanningEngine;
  let planId: string;
  beforeEach(() => { wm = new WorldModelEngine(makeId('wm_p')); pe = new PlanningEngine(wm); });

  it('should create a plan with root goal', () => {
    const plan = pe.createPlan({ goal: 'Build feature X', intent: 'Engineering plan' });
    planId = plan.plan_id;
    expect(plan.goal).toBe('Build feature X');
    expect(plan.nodes.size).toBe(1);
    expect(plan.version).toBe(1);
  });

  it('should decompose a goal into sub-tasks', () => {
    const plan = pe.createPlan({ goal: 'Add auth', intent: 'Auth feature' });
    const children = pe.decomposeNode(plan.plan_id, plan.root_node_id, [
      { type: 'requirement', title: 'Auth requirement', description: 'Define auth spec' },
      { type: 'task', title: 'Implement login', description: 'Code login flow', complexity: 'medium', estimated_effort_minutes: 120 },
      { type: 'task', title: 'Implement register', description: 'Code register flow', complexity: 'medium', estimated_effort_minutes: 120 },
      { type: 'validation', title: 'Test auth', description: 'Integration tests', estimated_effort_minutes: 60 },
    ]);
    expect(children.length).toBe(4);
    expect(plan.nodes.size).toBe(5); // root + 4 children
    // Children should have sequential dependencies
    const task2 = children[2];
    expect(task2?.dependencies.length).toBeGreaterThan(0);
  });

  it('should compute critical path', () => {
    const plan = pe.createPlan({ goal: 'Sequential tasks', intent: 'Test' });
    pe.decomposeNode(plan.plan_id, plan.root_node_id, [
      { type: 'task', title: 'T1', description: 'Task 1', estimated_effort_minutes: 60 },
      { type: 'task', title: 'T2', description: 'Task 2', estimated_effort_minutes: 120 },
      { type: 'task', title: 'T3', description: 'Task 3', estimated_effort_minutes: 30 },
    ]);
    expect(plan.critical_path.length).toBeGreaterThan(0);
  });

  it('should update statuses and cascade ready state', () => {
    const plan = pe.createPlan({ goal: 'Cascade test', intent: 'Test' });
    const children = pe.decomposeNode(plan.plan_id, plan.root_node_id, [
      { type: 'task', title: 'T1', description: 'A', estimated_effort_minutes: 30 },
      { type: 'task', title: 'T2', description: 'B', estimated_effort_minutes: 30 },
    ]);
    pe.updateNodeStatus(plan.plan_id, children[0]!.node_id, 'completed');
    const updated = pe.getPlan(plan.plan_id);
    const t2 = updated?.nodes.get(children[1]!.node_id);
    expect(t2?.status).toBe('ready');
  });

  it('should replan and increment version', () => {
    const plan = pe.createPlan({ goal: 'Original plan', intent: 'Test' });
    pe.decomposeNode(plan.plan_id, plan.root_node_id, [
      { type: 'task', title: 'T1', description: 'A', estimated_effort_minutes: 60 },
    ]);
    const newPlan = pe.replan(plan.plan_id, 'Requirements changed');
    expect(newPlan.version).toBe(2);
    expect(newPlan.plan_id).not.toBe(plan.plan_id);
  });

  it('should render plan tree', () => {
    const plan = pe.createPlan({ goal: 'Render test', intent: 'Test' });
    pe.decomposeNode(plan.plan_id, plan.root_node_id, [
      { type: 'task', title: 'Task A', description: 'Desc', estimated_effort_minutes: 60 },
    ]);
    const tree = pe.renderPlanTree(plan.plan_id);
    expect(tree).toContain('Root Goal');
    expect(tree).toContain('Task A');
  });
});

// ════════════════════ TASK GRAPH ════════════════════
describe('TaskGraphEngine', () => {
  let wm: WorldModelEngine;
  let tg: TaskGraphEngine;
  beforeEach(() => { wm = new WorldModelEngine(makeId('wm_tg')); tg = new TaskGraphEngine(wm); });

  it('should create a task graph and add nodes', () => {
    const g = tg.createGraph('Feature X', 'Build feature X');
    const t1 = tg.addNode(g.graph_id, { title: 'Design', description: 'Design the feature', layer: 0, estimated_minutes: 60 });
    expect(t1).not.toBeNull();
    expect(t1!.title).toBe('Design');
    expect(g.nodes.size).toBe(1);
  });

  it('should add dependencies between tasks', () => {
    const g = tg.createGraph('Dep test', 'Test deps');
    const t1 = tg.addNode(g.graph_id, { title: 'Task 1', description: 'First', layer: 1, estimated_minutes: 30 });
    const t2 = tg.addNode(g.graph_id, { title: 'Task 2', description: 'Second', layer: 2, estimated_minutes: 30, dependencies: [t1!.id] });
    expect(t2!.dependencies).toContain(t1!.id);
  });

  it('should update task statuses', () => {
    const g = tg.createGraph('Status test', 'Test');
    const t = tg.addNode(g.graph_id, { title: 'Task', description: 'A task', layer: 0, estimated_minutes: 30 });
    tg.updateStatus(g.graph_id, t!.id, 'completed');
    expect(t!.status).toBe('completed');
  });

  it('should get ready tasks', () => {
    const g = tg.createGraph('Ready test', 'Test');
    const t1 = tg.addNode(g.graph_id, { title: 'T1', description: 'First', layer: 1, estimated_minutes: 30 });
    const t2 = tg.addNode(g.graph_id, { title: 'T2', description: 'Second', layer: 1, estimated_minutes: 30, dependencies: [t1!.id] });
    tg.updateStatus(g.graph_id, t1!.id, 'completed');
    const ready = tg.getReadyTasks(g.graph_id);
    expect(ready.length).toBeGreaterThan(0);
  });
});

// ════════════════════ ARCHITECTURE ENGINE ════════════════════
describe('ArchitectureEngine', () => {
  let wm: WorldModelEngine;
  let ae: ArchitectureEngine;
  beforeEach(() => { wm = new WorldModelEngine(makeId('wm_ae')); ae = new ArchitectureEngine(wm); });

  it('should create an architecture model', () => {
    const model = ae.createModel('test-project');
    expect(model.project_name).toBe('test-project');
    expect(model.modules.size).toBe(0);
  });

  it('should add modules', () => {
    const model = ae.createModel('test-project');
    const mod = ae.addModule(model.model_id, { name: 'core', responsibility: 'Core logic', layer: 'domain' });
    expect(mod).not.toBeNull();
    expect(mod!.name).toBe('core');
  });

  it('should compute metrics', () => {
    const model = ae.createModel('test-project');
    ae.addModule(model.model_id, { name: 'core', responsibility: 'Core', layer: 'domain' });
    ae.addModule(model.model_id, { name: 'infra', responsibility: 'Infra', layer: 'infrastructure' });
    const metrics = ae.recomputeMetrics(model.model_id);
    expect(metrics).not.toBeNull();
    expect(metrics!.total_modules).toBe(2);
  });
});

// ════════════════════ ENGINEERING PHYSICS ════════════════════
describe('EngineeringPhysicsEngine', () => {
  let wm: WorldModelEngine;
  let ep: EngineeringPhysicsEngine;
  beforeEach(() => { wm = new WorldModelEngine(makeId('wm_ep')); ep = new EngineeringPhysicsEngine(wm); });

  it('should take a physics snapshot', () => {
    const snap = ep.snapshot();
    expect(snap.metrics).toBeDefined();
    expect(snap.score).toBeGreaterThanOrEqual(0);
    expect(snap.score).toBeLessThanOrEqual(100);
  });

  it('should compute trends after multiple snapshots', () => {
    ep.snapshot();
    ep.snapshot();
    const trends = ep.getTrends();
    expect(trends.length).toBeGreaterThan(0);
  });
});

// ════════════════════ CAPABILITY ENGINE ════════════════════
describe('CapabilityEngine', () => {
  let wm: WorldModelEngine;
  let ce: CapabilityEngine;
  beforeEach(() => { wm = new WorldModelEngine(makeId('wm_ce')); ce = new CapabilityEngine(wm); });

  it('should register and retrieve capabilities', () => {
    const cap = ce.registerCapability({
      name: 'test', purpose: 'testing', description: 'A test capability',
      category: 'execution', inputs: [], outputs: [],
      requirements: [], dependencies: [], permissions: [], models: [],
      cost_estimate: 0, latency_estimate_ms: 1, quality_estimate: 1,
      validation: { preconditions: [], postconditions: [], invariants: [], error_handling: 'none', timeout_ms: 1000 },
      version: '1.0.0', status: 'active', provider: 'local', provider_id: 'test',
      metadata: {}, examples: [],
    });
    expect(cap.name).toBe('test');
    const found = ce.getCapability(cap.capability_id);
    expect(found).toBeDefined();
  });

  it('should create and validate workflows', () => {
    const cap = ce.registerCapability({
      name: 'step1', purpose: 'step', description: 'A step',
      category: 'execution', inputs: [], outputs: [],
      requirements: [], dependencies: [], permissions: [], models: [],
      cost_estimate: 0, latency_estimate_ms: 1, quality_estimate: 1,
      validation: { preconditions: [], postconditions: [], invariants: [], error_handling: 'none', timeout_ms: 1000 },
      version: '1.0.0', status: 'active', provider: 'local', provider_id: 'test',
      metadata: {}, examples: [],
    });
    const wf = ce.createWorkflow('test-flow', 'A test workflow');
    ce.addWorkflowStep(wf.workflow_id, { capability_id: cap.capability_id, label: 'Step 1', config: {}, retry_count: 0, on_failure: 'abort' });
    const result = ce.validateWorkflow(wf.workflow_id);
    expect(result.valid).toBe(true);
  });
});

// ════════════════════ MEMORY ENGINE ════════════════════
describe('MemoryEngine', () => {
  let wm: WorldModelEngine;
  let me: MemoryEngine;
  beforeEach(() => { wm = new WorldModelEngine(makeId('wm_me')); me = new MemoryEngine(wm); });

  it('should store and retrieve memories', () => {
    const mem = me.store({
      category: 'pattern', title: 'Test Pattern', content: 'A test pattern',
      tags: ['test'], related_object_ids: [],
      confidence: 8 as any, source: 'reflection', evidence: [],
      applicability: [], priority: 'medium', metadata: {},
    });
    expect(mem.title).toBe('Test Pattern');
    const found = me.getMemory(mem.memory_id);
    expect(found).toBeDefined();
  });

  it('should query by category', () => {
    me.store({ category: 'pattern', title: 'P1', content: 'Pattern 1', tags: [], related_object_ids: [], confidence: 5 as any, source: 'reflection', evidence: [], applicability: [], priority: 'medium', metadata: {} });
    me.store({ category: 'lesson_learned', title: 'L1', content: 'Lesson 1', tags: [], related_object_ids: [], confidence: 5 as any, source: 'reflection', evidence: [], applicability: [], priority: 'medium', metadata: {} });
    const patterns = me.query({ category: 'pattern' });
    expect(patterns.length).toBe(1);
    const lessons = me.getLessonsLearned();
    expect(lessons.length).toBe(1);
  });
});

// ════════════════════ EVENT SOURCING ════════════════════
describe('EventSourcingEngine', () => {
  let wm: WorldModelEngine;
  let es: EventSourcingEngine;
  beforeEach(() => { wm = new WorldModelEngine(makeId('wm_es')); es = new EventSourcingEngine(wm); });

  it('should publish and retrieve events', () => {
    es.publish({
      aggregate_id: 'agg1', aggregate_type: 'Test',
      event_type: 'system:bootstrap', event_version: 1,
      payload: { key: 'value' },
      metadata: { source: 'test', tags: [] },
    });
    const events = es.getEventsByAggregate('agg1');
    expect(events.length).toBe(1);
    expect(events[0]!.payload.key).toBe('value');
  });

  it('should create and retrieve snapshots', () => {
    es.publish({ aggregate_id: 'agg2', aggregate_type: 'Test', event_type: 'system:bootstrap', event_version: 1, payload: { a: 1 }, metadata: { source: 'test', tags: [] } });
    es.publish({ aggregate_id: 'agg2', aggregate_type: 'Test', event_type: 'system:health_check', event_version: 2, payload: { b: 2 }, metadata: { source: 'test', tags: [] } });
    const snap = es.createSnapshot('agg2');
    expect(snap.state).toBeDefined();
    expect(snap.event_count).toBe(2);
  });

  it('should replay events', () => {
    es.publish({ aggregate_id: 'agg3', aggregate_type: 'Test', event_type: 'object:added', event_version: 1, payload: { x: 1 }, metadata: { source: 'test', tags: [] } });
    es.publish({ aggregate_id: 'agg3', aggregate_type: 'Test', event_type: 'object:updated', event_version: 2, payload: { y: 2 }, metadata: { source: 'test', tags: [] } });
    const state = es.replayEvents('agg3');
    expect((state as any).x).toBe(1);
    expect((state as any).y).toBe(2);
  });

  it('should subscribe to events', () => {
    const received: any[] = [];
    es.subscribe('*', (event) => { received.push(event); });
    es.publish({ aggregate_id: 'agg4', aggregate_type: 'Test', event_type: 'system:health_check', event_version: 1, payload: {}, metadata: { source: 'test', tags: [] } });
    expect(received.length).toBe(1);
  });
});
