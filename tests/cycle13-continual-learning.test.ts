/**
 * CYCLE 13 — CONTINUAL LEARNING TESTS
 * ====================================
 * Tests for: ExperienceReplayEngine, HeuristicEvolutionEngine,
 * RuleInductionEngine, and ContinualLearningEngine.
 */

import { describe, test, expect, beforeEach } from 'vitest';
import {
  ExperienceReplayEngine, HeuristicEvolutionEngine, RuleInductionEngine,
  ContinualLearningEngine, DEFAULT_CL_CONFIG, createContinualLearningEngine,
} from '../packages/continual-learning/src/index.js';

// ═══════════════ EXPERIENCE REPLAY ═══════════════

describe('ExperienceReplayEngine', () => {
  let engine: ExperienceReplayEngine;

  beforeEach(() => { engine = new ExperienceReplayEngine(DEFAULT_CL_CONFIG); });

  test('records a trajectory and returns it with correct fields', () => {
    const tr = engine.recordTrajectory({
      objective: 'test', outcome: 'success', quality_score: 85,
      stages: ['observe', 'reason', 'act'], lessons: ['lesson 1'],
      heuristic_snapshot: { h1: 0.7 }, memory_ids: ['mem_1'],
    });
    expect(tr.objective).toBe('test');
    expect(tr.outcome).toBe('success');
    expect(tr.quality_score).toBe(85);
    expect(tr.stages).toEqual(['observe', 'reason', 'act']);
    expect(tr.replay_count).toBe(0);
    expect(tr.trajectory_id.startsWith('traj_')).toBe(true);
  });

  test('selectForReplay returns highest-quality under-replayed', () => {
    engine.recordTrajectory({ objective: 'a', outcome: 'success', quality_score: 90, stages: [], lessons: [], heuristic_snapshot: {}, memory_ids: [] });
    engine.recordTrajectory({ objective: 'b', outcome: 'success', quality_score: 50, stages: [], lessons: [], heuristic_snapshot: {}, memory_ids: [] });
    engine.recordTrajectory({ objective: 'c', outcome: 'success', quality_score: 80, stages: [], lessons: [], heuristic_snapshot: {}, memory_ids: [] });
    const selected = engine.selectForReplay(2);
    expect(selected.length).toBe(2);
    expect(selected[0]!.quality_score).toBeGreaterThanOrEqual(selected[1]!.quality_score);
  });

  test('replay increments replay_count', () => {
    engine.recordTrajectory({ objective: 'a', outcome: 'success', quality_score: 90, stages: [], lessons: [], heuristic_snapshot: {}, memory_ids: [] });
    const replayed = engine.replay(1);
    expect(replayed.length).toBe(1);
    expect(replayed[0]!.replay_count).toBe(1);
  });

  test('does not select below min quality', () => {
    engine.recordTrajectory({ objective: 'low', outcome: 'failure', quality_score: 30, stages: [], lessons: [], heuristic_snapshot: {}, memory_ids: [] });
    expect(engine.selectForReplay(5).length).toBe(0);
  });

  test('enforces max replay count', () => {
    engine.recordTrajectory({ objective: 'a', outcome: 'success', quality_score: 90, stages: [], lessons: [], heuristic_snapshot: {}, memory_ids: [] });
    for (let i = 0; i < 5; i++) engine.replay(1);
    expect(engine.selectForReplay(5).length).toBe(0);
  });

  test('getStats reports correct totals', () => {
    engine.recordTrajectory({ objective: 'a', outcome: 'success', quality_score: 90, stages: [], lessons: [], heuristic_snapshot: {}, memory_ids: [] });
    engine.recordTrajectory({ objective: 'b', outcome: 'failure', quality_score: 80, stages: [], lessons: [], heuristic_snapshot: {}, memory_ids: [] });
    engine.replay(2);
    const stats = engine.getStats();
    expect(stats.total).toBe(2);
    expect(stats.replayed).toBe(2);
    expect(stats.avg_quality).toBe(85);
  });
});

// ═══════════════ HEURISTIC EVOLUTION ═══════════════

describe('HeuristicEvolutionEngine', () => {
  let engine: HeuristicEvolutionEngine;

  beforeEach(() => { engine = new HeuristicEvolutionEngine(DEFAULT_CL_CONFIG); });

  test('registers a heuristic with initial weight', () => {
    const hw = engine.registerHeuristic('test', 'planning', 0.5);
    expect(hw.name).toBe('test');
    expect(hw.category).toBe('planning');
    expect(hw.weight).toBe(0.5);
  });

  test('updateHeuristic increases weight on success', () => {
    const hw = engine.registerHeuristic('test', 'planning', 0.5);
    const updated = engine.updateHeuristic(hw.heuristic_id, 'success');
    expect(updated.weight).toBeGreaterThan(0.5);
    expect(updated.use_count).toBe(1);
  });

  test('updateHeuristic decreases weight on failure', () => {
    const hw = engine.registerHeuristic('test', 'planning', 0.5);
    const updated = engine.updateHeuristic(hw.heuristic_id, 'failure');
    expect(updated.weight).toBeLessThan(0.5);
    expect(updated.use_count).toBe(1);
  });

  test('weight stays within [0, 1] bounds', () => {
    const hw = engine.registerHeuristic('test', 'planning', 0.99);
    for (let i = 0; i < 20; i++) engine.updateHeuristic(hw.heuristic_id, 'success');
    expect(hw.weight).toBeLessThanOrEqual(1.0);
    const hw2 = engine.registerHeuristic('test2', 'planning', 0.01);
    for (let i = 0; i < 20; i++) engine.updateHeuristic(hw2.heuristic_id, 'failure');
    expect(hw2.weight).toBeGreaterThanOrEqual(0.0);
  });

  test('getBestForCategory returns highest-weight heuristic', () => {
    engine.registerHeuristic('a', 'planning', 0.3);
    engine.registerHeuristic('b', 'planning', 0.7);
    engine.registerHeuristic('c', 'reasoning', 0.9);
    expect(engine.getBestForCategory('planning')!.name).toBe('b');
  });

  test('evolve processes batch outcomes', () => {
    const h1 = engine.registerHeuristic('h1', 'planning', 0.5);
    const h2 = engine.registerHeuristic('h2', 'planning', 0.5);
    const results = engine.evolve([
      { heuristicId: h1.heuristic_id, outcome: 'success' },
      { heuristicId: h2.heuristic_id, outcome: 'failure' },
    ]);
    expect(results.length).toBe(2);
    expect(results[0]!.weight).toBeGreaterThan(0.5);
    expect(results[1]!.weight).toBeLessThan(0.5);
  });

  test('determinism: same inputs produce same outputs', () => {
    const e1 = createContinualLearningEngine({ heuristic_learning_rate: 0.1 });
    const e2 = createContinualLearningEngine({ heuristic_learning_rate: 0.1 });
    const h1 = e1.getHeuristicEvolution().registerHeuristic('test', 'planning', 0.5);
    const h2 = e2.getHeuristicEvolution().registerHeuristic('test', 'planning', 0.5);
    e1.getHeuristicEvolution().updateHeuristic(h1.heuristic_id, 'success');
    e2.getHeuristicEvolution().updateHeuristic(h2.heuristic_id, 'success');
    expect(h1.weight).toBe(h2.weight);
  });
});

// ═══════════════ RULE INDUCTION ═══════════════

describe('RuleInductionEngine', () => {
  let engine: RuleInductionEngine;

  beforeEach(() => { engine = new RuleInductionEngine(DEFAULT_CL_CONFIG); });

  test('induces rule when observation threshold met', () => {
    for (let i = 0; i < 3; i++) engine.observe('patternA', 'success', 'reason');
    const rules = engine.induceRules();
    expect(rules.length).toBe(1);
    expect(rules[0]!.pattern).toBe('patternA');
    expect(rules[0]!.confidence).toBe(1.0);
  });

  test('does not induce if observations insufficient', () => {
    engine.observe('patternA', 'success', 'reason');
    engine.observe('patternA', 'success', 'reason');
    expect(engine.induceRules().length).toBe(0);
  });

  test('does not induce below confidence threshold', () => {
    engine.observe('patternA', 'success', 'reason');
    engine.observe('patternA', 'failure', 'reason');
    engine.observe('patternA', 'failure', 'reason');
    expect(engine.induceRules().length).toBe(0);
  });

  test('queryRules filters by pattern and stage', () => {
    for (let i = 0; i < 3; i++) {
      engine.observe('patternA', 'success', 'reason');
      engine.observe('patternB', 'success', 'act');
    }
    engine.induceRules();
    expect(engine.queryRules('patternA').length).toBe(1);
    expect(engine.queryRules(undefined, 'act').length).toBe(1);
    expect(engine.queryRules('patternC').length).toBe(0);
  });

  test('reviewRule marks as reviewed', () => {
    for (let i = 0; i < 3; i++) engine.observe('patternA', 'success', 'reason');
    engine.induceRules();
    const rules = engine.getRules();
    expect(rules[0]!.reviewed).toBe(false);
    engine.reviewRule(rules[0]!.rule_id);
    expect(engine.getRules()[0]!.reviewed).toBe(true);
  });
});

// ═══════════════ CONTINUAL LEARNING ENGINE ═══════════════

describe('ContinualLearningEngine', () => {
  test('factory creates engine with default config', () => {
    const engine = createContinualLearningEngine();
    expect(engine.engine_name).toBe('continualLearning');
    expect(engine.config.auto_replay).toBe(true);
  });

  test('throws if learnFromSession called before wireDeps', () => {
    const engine = createContinualLearningEngine();
    expect(() => engine.learnFromSession({
      objective: 'test', outcome: 'success', quality_score: 80,
      stages: [], lessons: [], memory_ids: [],
      heuristic_outcomes: [], patterns: [], pattern_stage: 'reason',
    })).toThrow('not wired');
  });

  test('heuristic evolution standalone works without wiring', () => {
    const engine = createContinualLearningEngine();
    const heur = engine.getHeuristicEvolution();
    const hw = heur.registerHeuristic('test', 'planning', 0.5);
    heur.updateHeuristic(hw.heuristic_id, 'success');
    expect(hw.weight).toBeGreaterThan(0.5);
  });

  test('custom config overrides defaults', () => {
    const custom = createContinualLearningEngine({
      max_trajectories: 50, heuristic_learning_rate: 0.2,
      min_rule_observations: 5, auto_replay: false,
    });
    expect(custom.config.max_trajectories).toBe(50);
    expect(custom.config.min_rule_observations).toBe(5);
    expect(custom.config.auto_replay).toBe(false);
  });

  test('capacity respects limit', () => {
    const engine = createContinualLearningEngine({ max_trajectories: 10 });
    const exp = engine.getExperienceReplay();
    for (let i = 0; i < 50; i++) {
      exp.recordTrajectory({ objective: `t${i}`, outcome: 'success', quality_score: 80, stages: [], lessons: [], heuristic_snapshot: {}, memory_ids: [] });
    }
    expect(exp.getTrajectories().length).toBeLessThanOrEqual(10);
  });

  test('renderDashboard returns non-empty string', () => {
    const engine = createContinualLearningEngine();
    const dash = engine.renderDashboard();
    expect(dash).toContain('Continual Learning Dashboard');
    expect(dash).toContain('Trajectories');
    expect(dash).toContain('Heuristics');
  });
});
