import { describe, it, expect } from 'vitest';
import {
  CompositePrioritizer, GoalComposer, GoalDecomposer, GoalMerger, GoalAbandoner, GoalSplitter,
} from '../packages/autonomous-goals/src/composition.js';
import { AutonomousGoalEngine } from '../packages/autonomous-goals/src/index.js';

describe('Cycle 10 - CompositePrioritizer', () => {
  it('a) compositeScore formula p*i*u/10 and caps at 10', () => {
    const p = new CompositePrioritizer();
    expect(p.compositeScore(8, 2, 2)).toBeCloseTo(3.2, 2);
    expect(p.compositeScore(10, 10, 10)).toBe(10);
    expect(p.compositeScore(5, 5, 5)).toBe(10);
    expect(p.compositeScore(2, 2, 2)).toBeCloseTo(0.8, 2);
  });
  it('b) impactOf maps estimated_impact enum to 0..10', () => {
    const p = new CompositePrioritizer();
    expect(p.impactOf({ estimated_impact: 'negligible' } as never)).toBe(1);
    expect(p.impactOf({ estimated_impact: 'transformative' } as never)).toBe(10);
  });
  it('c) rank orders by composite_score DESC', () => {
    const eng = new AutonomousGoalEngine();
    const a = eng.createGoal({ title: 'A', category: 'fix_bugs', description: '', trigger: 'event_driven', priority: 2 });
    const b = eng.createGoal({ title: 'B', category: 'fix_bugs', description: '', trigger: 'event_driven', priority: 9 });
    const ranked = new CompositePrioritizer().rank([a, b]);
    expect(ranked[0]!.goal.title).toBe('B');
    expect(ranked[1]!.goal.title).toBe('A');
  });
});

describe('Cycle 10 - GoalComposer', () => {
  it('d) combineScanners returns deterministic id + synthesised scanner', () => {
    const eng = new AutonomousGoalEngine();
    const c = new GoalComposer();
    const s = c.combineScanners('AND', ['a', 'b'], eng);
    expect(s.scanner_id).toMatch(/^comp_scan_[0-9a-z]{6}$/);
    expect(s.metric_name).toBe('CMPS_AND_a_b');
    expect(s.direction).toBe('above');
  });
  it('e) compose() with AND: fires only when ALL underlying scanners fire', () => {
    const eng = new AutonomousGoalEngine();
    const sa = eng.registerScanner({ category: 'fix_bugs', metric_name: 'm_a', threshold_warning: 5, threshold_critical: 8, direction: 'above', enabled: true, scan_interval_ms: 1000 });
    const sb = eng.registerScanner({ category: 'fix_bugs', metric_name: 'm_b', threshold_warning: 5, threshold_critical: 8, direction: 'above', enabled: true, scan_interval_ms: 1000 });
    const c = new GoalComposer();
    const r1 = c.compose('AND', [sa.scanner_id, sb.scanner_id], { m_a: 6, m_b: 6 }, eng);
    expect(r1.fired).toBe(true);
    const r2 = c.compose('AND', [sa.scanner_id, sb.scanner_id], { m_a: 6, m_b: 4 }, eng);
    expect(r2.fired).toBe(false);
  });
  it('f) compose() with OR + NOT behaviour', () => {
    const eng = new AutonomousGoalEngine();
    const sa = eng.registerScanner({ category: 'fix_bugs', metric_name: 'x', threshold_warning: 5, threshold_critical: 8, direction: 'above', enabled: true, scan_interval_ms: 1000 });
    const c = new GoalComposer();
    expect(c.compose('OR', [sa.scanner_id], { x: 6 }, eng).fired).toBe(true);
    expect(c.compose('OR', [sa.scanner_id], { x: 1 }, eng).fired).toBe(false);
    expect(c.compose('NOT', [sa.scanner_id], { x: 1 }, eng).fired).toBe(true);
    expect(c.compose('NOT', [sa.scanner_id], { x: 6 }, eng).fired).toBe(false);
  });
});

describe('Cycle 10 - GoalDecomposer', () => {
  it('g) sequential yields 3 sub-goal ids with sub_seq prefix', () => {
    const d = new GoalDecomposer();
    const ids = d.decompose('parent', 'sequential');
    expect(ids).toHaveLength(3);
    expect(ids[0]).toMatch(/^sub_seq1_/);
  });
  it('h) parallel yields 3 sub-goal ids with sub_par prefix', () => {
    const d = new GoalDecomposer();
    const ids = d.decompose('parent', 'parallel');
    expect(ids).toHaveLength(3);
    expect(ids[0]).toMatch(/^sub_par1_/);
  });
  it('i) explore-then-commit yields 4 ids (1 explore + 3 commit)', () => {
    const d = new GoalDecomposer();
    const ids = d.decompose('parent', 'explore-then-commit');
    expect(ids).toHaveLength(4);
    expect(ids[0]).toMatch(/^sub_explore_/);
    expect(ids[1]).toMatch(/^sub_commit1_/);
  });
});

describe('Cycle 10 - GoalMerger / GoalAbandoner / GoalSplitter', () => {
  it('j) merge max_priority encodes 8-char prefix of highest-priority goal id', () => {
    const eng = new AutonomousGoalEngine();
    const g1 = eng.createGoal({ title: 'low', category: 'fix_bugs', description: '', trigger: 'event_driven', priority: 2, auto_execute: true });
    const g2 = eng.createGoal({ title: 'high', category: 'fix_bugs', description: '', trigger: 'event_driven', priority: 8, auto_execute: true });
    const out = new GoalMerger().merge([g1.goal_id, g2.goal_id], 'max_priority', eng);
    expect(out).toMatch(/^merged_max_autogoal_[0-9a-z]{6}$/);
    expect(out).not.toBe(g1.goal_id);
    expect(out).not.toBe(g2.goal_id);
  });
  it('k) merge sum_impact encodes impact-sum in id', () => {
    const eng = new AutonomousGoalEngine();
    const g1 = eng.createGoal({ title: 'a', category: 'fix_bugs', description: '', trigger: 'event_driven', priority: 5, estimated_impact: 'minor', auto_execute: true });
    const g2 = eng.createGoal({ title: 'b', category: 'fix_bugs', description: '', trigger: 'event_driven', priority: 5, estimated_impact: 'moderate', auto_execute: true });
    const out = new GoalMerger().merge([g1.goal_id, g2.goal_id], 'sum_impact', eng);
    expect(out).toMatch(/^merged_sum_8_/); // minor=3 + moderate=5 = 8
  });
  it('l) abandon transitions goal status to archived + reason metadata recorded', () => {
    const eng = new AutonomousGoalEngine();
    const g = eng.createGoal({ title: 'x', category: 'fix_bugs', description: '', trigger: 'event_driven', auto_execute: true });
    expect(new GoalAbandoner().abandon(g.goal_id, 'blocked', eng)).toBe(true);
    expect(eng.getGoal(g.goal_id)?.status).toBe('archived');
    expect(new GoalAbandoner().reasonFor(g.goal_id, eng)).toBe('blocked');
    expect(new GoalAbandoner().abandon('not-real', 'duplicate', eng)).toBe(false);
  });
  it('m) splitStuckGoal yields 3 sub-target ids', () => {
    const s = new GoalSplitter();
    const ids = s.splitStuckGoal('stuck-parent');
    expect(ids).toHaveLength(3);
    expect(ids[0]).toMatch(/^split_/);
  });
});
