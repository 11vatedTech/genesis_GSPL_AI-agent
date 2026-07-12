/**
 * PHASE 18 — INTEGRATION SMOKE TEST
 * =================================
 * Comprehensive smoke coverage for all Phase III (infrastructure) and Phase
 * IV (intelligence / IV-infra) engines that previously had no dedicated test
 * file. Each block exercises constructor invocation + 1-2 method calls so
 * future regressions in the engine surface are caught at CI time.
 *
 * Per ARCHITECTURE.md Phase IV P8-P15 capabilities, the runtime libraries
 * are already implemented under packages/<engine>/src/index.ts. This file
 * locks them in against future surface regression.
 */

import { describe, it, expect, beforeEach } from 'vitest';

// ── Phase I (Kernel) ─────────────────────────────────────────────────────
import { WorldModelEngine } from '../packages/world-model/src/index.js';

// ── Phase III (Infrastructure) ────────────────────────────────────────────
import { createBackend, MemoryBackend, SQLiteBackend, FilesystemBackend, PostgresBackend } from '../packages/persistence/src/index.js';
import { ModelRouter } from '../packages/model-router/src/index.js';
import { PluginHost } from '../packages/plugin-host/src/index.js';
import { ObservabilityEngine } from '../packages/observability/src/index.js';
import { ProductionInfraEngine } from '../packages/production-infra/src/index.js';
import { RepositoryIntelligenceEngine } from '../packages/repository-intelligence/src/index.js';

// ── Phase IV (Intelligence) ──────────────────────────────────────────────
import { ReasoningEngine } from '../packages/reasoning-engine/src/index.js';
import { SimulationEngine } from '../packages/simulation-engine/src/index.js';
import { KnowledgeGraphRuntime } from '../packages/knowledge-graph/src/index.js';
import { AutonomousGoalEngine } from '../packages/autonomous-goals/src/index.js';

function makeId(s: string) { return s as any; }

// ════════════════ PHASE I — KERNEL ════════════════
describe('Phase I (Kernel): WorldModelEngine', () => {
  it('creates a model and exercises CRUD + sync ops', () => {
    const wm = new WorldModelEngine(makeId('wm_test_phase18'));
    expect(wm.stats.total_objects).toBe(0);
    expect(wm.getObject('nope')).toBeUndefined();
    expect(wm.markDirty('nope')).toBe(false);
    expect(wm.markSynced('nope')).toBe(false);
    expect(wm.query({ type: 'project' })).toEqual([]);
    expect(wm.getRelatedObjects('nope')).toEqual([]);
    expect(wm.getObjectGraph('nope').size).toBe(0);

    const physics = wm.computeEngineeringPhysics();
    expect(physics.total_objects).toBe(0);
    expect(physics.domain_count).toBeGreaterThanOrEqual(0);

    let received = 0;
    wm.on('object:added', () => { received++; });
    expect(received).toBe(0);
  });
});

// ════════════════ PHASE III — INFRASTRUCTURE ════════════════
describe('Phase III (Infrastructure)', () => {
  describe('persistence', () => {
    it('createBackend (memory) returns MemoryBackend', () => {
      const b = createBackend({ backend: 'memory' });
      expect(b).toBeInstanceOf(MemoryBackend);
    });

    it('MemoryBackend connect + put + get + keys + snapshot', async () => {
      const b = new MemoryBackend();
      await b.connect();
      expect(b.isConnected()).toBe(true);
      await b.set('hello', { world: 'value' });
      const got = await b.get('hello');
      expect(got?.['world']).toBe('value');
      const keys = await b.keys();
      expect(keys).toContain('hello');

      const idx = await b.appendToLog('audit', { event: 'test' });
      expect(idx).toBe(0);
      expect(await b.readLog('audit')).toHaveLength(1);

      await b.saveSnapshot('snap1', { state: 'frozen' });
      expect((await b.getSnapshot('snap1'))?.['state']).toBe('frozen');

      const txn = await b.beginTransaction();
      await b.set('hello', { world: 'rolled' });
      await b.rollbackTransaction(txn);
      expect((await b.get('hello'))?.['world']).toBe('value');

      await b.disconnect();
      expect(b.isConnected()).toBe(false);
    });

    it('alternate backend stubs construct', () => {
      expect(new SQLiteBackend(':memory:').backend_type).toBe('sqlite');
      expect(new FilesystemBackend('/tmp').backend_type).toBe('filesystem');
      expect(new PostgresBackend('postgres://localhost/x').backend_type).toBe('postgresql');
    });
  });

  describe('model-router', () => {
    it('routes by capability with deterministic scoring', async () => {
      const router = new ModelRouter({ defaultStrategy: 'highest_quality' });
      router.registerProvider({
        providerId: 'p1', providerName: 'P1', providerType: 'local',
        models: [{
          modelId: 'm1', modelName: 'M1', version: '1.0',
          capabilities: ['code'], contextWindow: 4096, maxTokens: 2048,
          qualityScore: 0.6, local: true, requiresAuth: false,
          inputModalities: ['text'], outputModalities: ['text'],
          metadata: {},
        }],
        isAvailable: () => true,
        getModel: () => undefined,
        infer: async () => ({ resultId: 'r', content: 'ok', modelId: 'm1', providerId: 'p1', tokensUsed: { input: 1, output: 1 }, cost: 0, latencyMs: 5, finishReason: 'stop', timestamp: new Date().toISOString() }),
      });
      const r = router.route(['code']);
      expect(r?.modelId).toBe('m1');
      expect(r?.strategy).toBe('highest_quality');
      expect(router.findModels(['code'])).toHaveLength(1);
      expect(router.findModels(['nope'])).toHaveLength(0);
      expect(router.getAllModels()).toHaveLength(1);
      expect(router.route(['nope'])).toBeNull();
      expect(router.getStats().total_providers).toBe(1);
    });
  });

  describe('plugin-host', () => {
    let host: PluginHost;
    beforeEach(() => { host = new PluginHost(); });

    it('register, install, activate, deactivate, uninstall', async () => {
      host.registerManifest({
        plugin_id: 'p1', name: 'P1', version: '0.1.0', description: 'Test',
        author: 'tester', license: 'MIT', entry_point: './p1.js',
        dependencies: {}, permissions: ['read_filesystem'], capabilities: ['demo'],
        hooks: [{ hook: 'onInstall', handler: 'onInstallHandler', priority: 10 }],
        metadata: {},
      });
      const inst = await host.install('p1');
      expect(inst?.state).toBe('installed');
      expect(host.listPlugins()).toHaveLength(1);
      expect(host.checkPermission('p1', 'read_filesystem')).toBe(true);
      expect(host.checkPermission('p1', 'write_filesystem')).toBe(false);

      expect(await host.activate('p1')).toBe(true);

      const caps = host.discoverCapabilities();
      expect(caps.some((c) => c.capabilities.includes('demo'))).toBe(true);

      const mp = host.publishPlugin({
        plugin_id: 'mp1', name: 'MP1', version: '0.1.0', description: 'Marketplace test',
        author: 't', license: 'MIT', entry_point: './mp1.js',
        dependencies: {}, permissions: [], capabilities: ['ml'],
        hooks: [], metadata: {},
      }, 'tester');
      expect(mp.entry_id).toContain('mp_');

      expect(host.searchMarketplace('MP1')).toHaveLength(1);
      expect(host.searchMarketplace('nothing')).toHaveLength(0);

      const rel = await host.hotReload('p1');
      expect(rel.success).toBe(true);
      expect(rel.plugin_id).toBe('p1');

      expect(host.resolveDependencies('p1').nodes.size).toBeGreaterThan(0);

      expect(await host.deactivate('p1')).toBe(true);
      expect(await host.uninstall('p1')).toBe(true);
      expect(host.listPlugins()).toHaveLength(0);

      expect(host.generateSdkDocs()).toContain('Plugin Manifest');

      const stats = host.getStats();
      expect(stats.registered).toBeGreaterThan(0);
    });

    it('cannot install missing plugin', async () => {
      expect(await host.install('missing')).toBeNull();
    });
  });

  describe('observability', () => {
    let obs: ObservabilityEngine;
    beforeEach(() => { obs = new ObservabilityEngine({ logLevel: 'trace' }); });

    it('logs, traces, dashboards, evolution, metrics', () => {
      obs.info('hello', { foo: 1 });
      obs.warn('careful');
      obs.error('oh no');
      expect(obs.getLogs('info')).toHaveLength(1);
      expect(obs.getLogs('error')).toHaveLength(1);
      expect(obs.getLogs('warn')).toHaveLength(1);

      const span = obs.startSpan('test-op', { service: 'smoke' });
      expect(span.name).toBe('test-op');
      expect(obs.endSpan(span.span_id, 'ok')).toBe(true);
      const trace = obs.getTrace(span.trace_id);
      expect(trace?.status).toBe('ok');

      const dash = obs.createDashboard('exec');
      expect(dash.name).toBe('exec');
      obs.addPanel(dash.dashboard_id, { title: 'p1', type: 'gauge', query: 'm', panel_options: {} });
      expect(obs.getDashboard(dash.dashboard_id)?.panels).toHaveLength(1);

      obs.recordEvolution({ entity_type: 'world_model', entity_id: 'o1', action: 'created', timestamp: new Date().toISOString() });
      obs.recordMetric({ coupling: 5, complexity: 12 });
      expect(obs.getEvolutionTimeline('world_model')).toContain('world_model');
      expect(obs.getMetricTrend('coupling')).toContain('coupling');
      expect(obs.getErrorSummary()).toBeDefined();

      const stats = obs.getStats();
      expect(stats.logs).toBeGreaterThan(0);
      expect(stats.traces).toBeGreaterThan(0);
    });
  });

  describe('production-infra', () => {
    let prod: ProductionInfraEngine;
    beforeEach(() => { prod = new ProductionInfraEngine(); });

    it('schedules, runs, caches, lifecycle', async () => {
      const id = prod.scheduleJob({
        name: 'j1', type: 'on_demand', priority: 5,
        handler: async () => {},
        retry_policy: { max_retries: 1, backoff: 'fixed', initial_delay_ms: 5, max_delay_ms: 10, retry_on: [] },
        timeout_ms: 1000,
      });
      expect(await prod.executeJob(id)).toBe(true);

      let ticks = 0;
      const ticker = prod.scheduleJob({
        name: 'ticker', type: 'scheduled', priority: 1,
        handler: async () => { ticks++; },
        retry_policy: { max_retries: 0, backoff: 'fixed', initial_delay_ms: 5, max_delay_ms: 5, retry_on: [] },
        timeout_ms: 1000,
        schedule: { interval_ms: 30, execution_count: 0 },
      });
      prod.start();
      await new Promise((r) => setTimeout(r, 120));
      await prod.stop();
      expect(ticks).toBeGreaterThan(0);

      prod.cacheSet('k', { v: 1 }, 5000);
      expect((prod.cacheGet<{ v: number }>('k'))?.v).toBe(1);
      expect(prod.cacheGet('missing')).toBeNull();
      expect(prod.cacheKeys()).toContain('k');
      expect(prod.cacheSize()).toBeGreaterThan(0);
      prod.cacheDelete('k');
      expect(prod.cacheGet('k')).toBeNull();

      const health = prod.getHealth();
      expect(health.healthy).toBe(true);
      expect(health.issues).toEqual([]);

      const stats = prod.getStats();
      expect(stats.total_jobs).toBeGreaterThan(0);
    });
  });

  describe('repository-intelligence', () => {
    it('indexes repo and reports', () => {
      const wm = new WorldModelEngine(makeId('wm_ri_smoke'));
      const ri = new RepositoryIntelligenceEngine(wm);
      const graph = ri.indexRepository({
        repo_url: 'https://github.com/x/y', repo_name: 'y',
        branches: [{ name: 'main', is_default: true, last_commit: 'abc1234567890', ahead_by: 0, behind_by: 0 }],
        commits: [{ hash: 'abc1234567890', message: 'init', author: 'tester', date: new Date().toISOString(), files_changed: 1, insertions: 100, deletions: 0, categories: ['feat'] }],
        files: [{ path: 'src/index.ts', type: 'source', language: 'typescript', lines: 100, complexity: 5, last_modified: new Date().toISOString(), churn_rate: 0.1, ownership: ['tester'] }],
        modules: [{ name: 'core', path: 'src/', responsibility: 'main', exports: ['main'], imports: [], consumers: [], providers: [], cohesion_estimate: 0.7, coupling_estimate: 0.3, symbols: [{ name: 'main', kind: 'function' }] }],
        dependencies: [{ name: 'lodash', version: '^4.0.0', type: 'production', is_outdated: false, has_vulnerabilities: false, usage_count: 5 }],
        architecture: { patterns_detected: ['layered'], anti_patterns_detected: [], layers: ['domain'], bounded_contexts: ['core'], entry_points: ['main'], data_flow: [] },
        knowledge: { key_concepts: ['main'], domain_language: ['gen'], design_decisions: ['modular'], technical_debt_items: [], documentation_gaps: [] },
      });
      expect(graph.graph_id).toBeTruthy();
      expect(graph.metrics.total_files).toBe(1);
      expect(graph.metrics.total_modules).toBe(1);

      expect(ri.syncRepository(graph.graph_id, { issues: [{ number: 1, title: 'bug', state: 'open', labels: ['bug'], created_at: new Date().toISOString() }] })).toBe(true);

      expect(ri.deepAnalyze('y', [{ name: 'core', path: 'src/', exports: ['main'], imports: [] }])).toBeDefined();
      expect(ri.getCallGraph('y')).not.toBeNull();
      expect(ri.getDeadCodeReport('y')).not.toBeNull();
      expect(ri.getLayerViolations('y')).toEqual([]);
      expect(ri.renderReport(graph.graph_id)).toContain('Repository: y');
      expect(ri.renderDeepAnalysisReport('y')).toContain('Deep Analysis');
      expect(ri.getStats().graphs).toBe(1);
    });
  });
});

// ════════════════ PHASE IV — INTELLIGENCE ════════════════
describe('Phase IV (Intelligence)', () => {
  describe('reasoning-engine', () => {
    let re: ReasoningEngine;
    beforeEach(() => { re = new ReasoningEngine(); });

    it('session, hypothesis, evidence, recommendation, outcome', () => {
      const s = re.startSession('test', 'verify engine');
      const h = re.proposeHypothesis(s.session_id, 'TS is best for X', 'architecture', 0.5)!;
      expect(h.status).toBe('proposed');
      expect(h.hypothesis_id).toBeTruthy();

      expect(re.addEvidence(h.hypothesis_id, { type: 'benchmark', description: 'fast', source: 'test', strength: 'strong', data: {} })).toBe(true);
      expect(re.addEvidence(h.hypothesis_id, { type: 'documentation', description: 'mature', source: 'docs', strength: 'moderate', data: {} })).toBe(true);
      expect(re.addContradictingEvidence(h.hypothesis_id, { type: 'production_metric', description: 'slower', source: 'prod', strength: 'moderate', data: {} })).toBe(true);
      expect(h.confidence).not.toBe(0.5);
      expect(h.status).not.toBe('proposed');

      const rec = re.generateRecommendation(h.hypothesis_id, 'use TS', 'low');
      expect(rec).toBeTruthy();
      expect(re.getTopRecommendations(s.session_id)[0]?.action).toBe('use TS');

      const alt = re.addAlternativeHypothesis(h.hypothesis_id, 'Python is better', 'architecture');
      expect(alt?.statement).toContain('Python');

      expect(re.checkConstraint(h.hypothesis_id, 'must compile', true, 'minor')).toBe(true);
      expect(re.recordOutcome(h.hypothesis_id, true, ['works'], ['learned'])).toBe(true);
      expect(h.outcome?.accepted).toBe(true);

      expect(re.getHypothesesByConfidence(s.session_id)).toHaveLength(1);
      expect(re.renderSession(s.session_id)).toContain('Reasoning');
      expect(re.concludeSession(s.session_id)).toBe(true);
      expect(re.getSession(s.session_id)?.phase).toBe('concluded');

      expect(re.getStats().total_sessions).toBe(1);
    });
  });

  describe('simulation-engine', () => {
    let sim: SimulationEngine;
    beforeEach(() => { sim = new SimulationEngine(); });

    it('creates scenarios, runs, predicts, compares', () => {
      const s1 = sim.createScenario('A', 'first', 'architecture', { modules: 10 }, [
        { description: 'add module', target: 'core', change_type: 'add', estimated_effort: 'medium', blast_radius: 'module', affected_modules: ['core'], affected_dependencies: [], rollback_complexity: 'moderate' },
      ]);
      const s2 = sim.createScenario('B', 'second', 'architecture', { modules: 10 }, [
        { description: 'refactor', target: 'core', change_type: 'refactor', estimated_effort: 'high', blast_radius: 'module', affected_modules: ['core'], affected_dependencies: [], rollback_complexity: 'difficult' },
      ]);

      expect(sim.runModel(s1.scenario_id, 'architecture', { modules: 10 })).toBeTruthy();
      expect(sim.runModel(s1.scenario_id, 'performance', {})).toBeTruthy();
      expect(sim.runModel(s2.scenario_id, 'architecture', { modules: 10 })).toBeTruthy();
      expect(sim.runModel(s2.scenario_id, 'deployment', {})).toBeTruthy();

      expect(s1.risk_assessment.overall_risk).toBeTruthy();
      expect(s1.risk_assessment.mitigation_strategies.length).toBeGreaterThan(0);
      expect(s2.risk_assessment.rollback_feasibility).toBeTruthy();

      const preds = sim.predictOutcomes(s1.scenario_id);
      expect(preds.length).toBeGreaterThan(0);

      const cmp = sim.compareScenarios([s1.scenario_id, s2.scenario_id], ['coupling_index']);
      expect(cmp).not.toBeNull();
      expect(cmp?.winner_id).toBeTruthy();

      expect(sim.compareScenarios([s1.scenario_id], ['x'])).toBeNull();
      expect(sim.compareScenarios(['nonexistent'], ['x'])).toBeNull();

      expect(sim.getScenario(s1.scenario_id)?.scenario_id).toBe(s1.scenario_id);
      expect(sim.getStats().total_scenarios).toBe(2);
    });
  });

  describe('knowledge-graph', () => {
    it('addNode, query, relationships, stats', () => {
      const kg = new KnowledgeGraphRuntime();

      const n1 = kg.addNode({
        name: 'TypeScript', category: 'programming_language', description: 'TS', confidence: 0.95,
        properties: {}, tags: ['lang', 'js'], url: 'https://ts', license: 'Apache-2.0', deprecated: false,
      });
      const n2 = kg.addNode({
        name: 'JavaScript', category: 'programming_language', description: 'JS', confidence: 1.0,
        properties: {}, tags: ['lang'], deprecated: false,
      });
      const n3 = kg.addNode({
        name: 'GSPL', category: 'specification', description: 'Gen Seed Prog Lang', confidence: 0.8,
        properties: {}, tags: ['gspl'], deprecated: false,
      });

      expect(kg.findByName('typescript')?.node_id).toBe(n1.node_id);
      expect(kg.getNode(n1.node_id)?.name).toBe('TypeScript');

      kg.addRelationship(n1.node_id, { relationship_id: 'rel1', target_id: n2.node_id, relationship_type: 'extends', confidence: 1, evidence: [], metadata: {} });
      kg.addRelationship(n1.node_id, { relationship_id: 'rel2', target_id: n3.node_id, relationship_type: 'implements', confidence: 0.7, evidence: [], metadata: {} });

      expect(kg.getRelatedNodes(n1.node_id)).toHaveLength(2);

      expect(kg.query({ category: 'programming_language' }).length).toBeGreaterThanOrEqual(2);
      expect(kg.query({ tags: ['lang'] }).length).toBeGreaterThanOrEqual(2);
      expect(kg.query({ min_confidence: 0.9 }).length).toBe(2);
      expect(kg.search('TS').length).toBeGreaterThanOrEqual(1);
      expect(kg.findAlternatives(n1.node_id).length).toBeGreaterThanOrEqual(1);

      const updated = kg.updateNode(n1.node_id, { description: 'TypeScript updated' });
      expect(updated?.description).toContain('updated');

      const imported = kg.importFromSchema('library', [
        { name: 'lodash', version: '4.0.0', description: 'util', properties: { url: 'https://lodash.com' }, tags: ['util'] },
        { name: 'lodash', version: '4.1.0', description: 'util', properties: {}, tags: ['util'] },
      ]);
      expect(imported).toHaveLength(2);

      const stats = kg.getStats();
      expect(stats.total_nodes).toBeGreaterThanOrEqual(3);
      expect(stats.by_category.programming_language).toBeGreaterThanOrEqual(2);

      expect(kg.renderNode(n1.node_id)).toContain('TypeScript');
      expect(kg.getDependencyChain(n1.node_id)).toContain(n1.node_id);
    });
  });

  describe('autonomous-goals', () => {
    let age: AutonomousGoalEngine;
    beforeEach(() => { age = new AutonomousGoalEngine(); });

    it('scanner, scan, createGoal, approve, lifecycle, queries', () => {
      age.registerScanner({
        category: 'reduce_complexity', metric_name: 'avg_complexity', threshold_warning: 5,
        threshold_critical: 10, direction: 'above', enabled: true,
        scan_interval_ms: 1000,
      });

      expect(age.scan({ avg_complexity: 3 })).toEqual([]);
      const warnGoals = age.scan({ avg_complexity: 7 });
      expect(warnGoals).toHaveLength(1);
      expect(warnGoals[0]!.status).toBe('proposed');

      // Re-scan same metric — no duplicate
      expect(age.scan({ avg_complexity: 8 })).toEqual([]);

      // Drain pending so the assertion below is meaningful.
      const warnId = warnGoals[0]!.goal_id;
      expect(age.approve(warnId)).toBe(true);
      // Cycle-7 fix: drain the warning goal through the full lifecycle so it
      // is no longer 'approved' when getReadyForExecution() runs at the end.
      // Approve alone moves it from 'proposed' to 'approved', which still
      // counts as "ready" -- a deliberate scope of `approve` is to enqueue.
      expect(age.startExecution(warnId)).toBe(true);
      expect(age.complete(warnId, {
        accepted: true, results: [], metrics_improved: {},
        lessons: [], completed_at: new Date().toISOString(),
      })).toBe(true);

      const critGoal = age.createGoal({
        title: 'critical', category: 'improve_security', description: 'vuln', trigger: 'security_advisory',
        priority: 9, evidence: [{ evidence_id: 'e', description: 'x', current_value: 1, threshold_value: 0, direction: 'above_threshold', severity: 'critical', recorded_at: new Date().toISOString() }],
      });
      expect(critGoal.priority).toBe(9);

      expect(age.approve(critGoal.goal_id, 'human')).toBe(true);
      expect(age.startExecution(critGoal.goal_id)).toBe(true);
      expect(age.complete(critGoal.goal_id, {
        accepted: true, results: ['patched'], metrics_improved: {},
        lessons: [], completed_at: new Date().toISOString(),
      })).toBe(true);

      const auto = age.createGoal({
        title: 'auto', category: 'fix_bugs', description: 'auto',
        trigger: 'event_driven', auto_execute: true,
      });
      expect(auto.status).toBe('approved');

      expect(age.getPendingApproval()).toHaveLength(0);
      expect(age.getReadyForExecution()).toHaveLength(1);
      expect(age.getByCategory('improve_security')).toHaveLength(1);
      // Cycle-7 fix: scan(avg_complexity=7) generates a WARNING-goal
      // (priority=6, < critical).  Only the explicit critical goal (priority=9)
      // crosses the priority>=8 filter, so length is 1 — the prior
      // expectation of 2 was a stale assertion that pre-dated the drain
      // fix and assumed both goals were priority>=8.
      expect(age.getByPriority(8)).toHaveLength(1);
      expect(age.getGoal(auto.goal_id)?.goal_id).toBe(auto.goal_id);

      const stats = age.getStats();
      expect(stats.total_goals).toBeGreaterThanOrEqual(3);
    });
  });
});
