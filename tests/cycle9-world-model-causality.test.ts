import { describe, it, expect } from 'vitest';
import {
  CausalityEngine, CausalEventStore, BeliefStore, ContradictionReconciler, TemporalMemory,
  DEFAULT_CAUSALITY_CONFIG, createCausalityEngine,
} from '../packages/world-model/src/causality.js';
import { WorldModelEngine } from '../packages/world-model/src/index.js';

describe('Cycle 9 - CausalEventStore', () => {
  it('a) monotonic deterministic event_ids', () => {
    const s = new CausalEventStore(8);
    const a = s.append({ world_model_id: 'wm', tick: 1, kind: 'CUSTOM', actor: 't', payload: {}, caused_by: [] });
    const b = s.append({ world_model_id: 'wm', tick: 2, kind: 'CUSTOM', actor: 't', payload: {}, caused_by: [] });
    expect(a.event_id).toBe('evt_00000001');
    expect(b.event_id).toBe('evt_00000002');
  });
  it('b) capacity-overrides with eviction', () => {
    const s = new CausalEventStore(2);
    s.append({ world_model_id: 'w', tick: 1, kind: 'CUSTOM', actor: 'x', payload: {}, caused_by: [] });
    s.append({ world_model_id: 'w', tick: 2, kind: 'CUSTOM', actor: 'x', payload: {}, caused_by: [] });
    s.append({ world_model_id: 'w', tick: 3, kind: 'CUSTOM', actor: 'x', payload: {}, caused_by: [] });
    expect(s.size()).toBe(2);
    expect(s.evicted()).toBe(1);
  });
  it('c) forObject clones payload and caused_by defensively', () => {
    const s = new CausalEventStore();
    s.append({ world_model_id: 'w', tick: 1, kind: 'CUSTOM', actor: 't', payload: { x: 1 }, caused_by: ['e0'], target_object_id: 'obj-1' });
    const list = s.forObject('obj-1');
    expect(list).toHaveLength(1);
    const ev = list[0]!;
    ev.payload['x'] = 99; ev.caused_by.push('MUTATED');
    const again = s.forObject('obj-1');
    expect(again[0]!.payload['x']).toBe(1);
    expect(again[0]!.caused_by).toEqual(['e0']);
  });
  it('d) causesOf walks backwards through caused_by edges', () => {
    const s = new CausalEventStore();
    const a = s.append({ world_model_id: 'w', tick: 1, kind: 'CUSTOM', actor: 't', payload: {}, caused_by: [] });
    const b = s.append({ world_model_id: 'w', tick: 2, kind: 'CUSTOM', actor: 't', payload: {}, caused_by: [a.event_id] });
    const c = s.append({ world_model_id: 'w', tick: 3, kind: 'CUSTOM', actor: 't', payload: {}, caused_by: [b.event_id] });
    expect(s.causesOf(c.event_id).map(e => e.event_id)).toEqual([b.event_id, a.event_id]);
  });
  it('e) effectsOf walks forward through caused_by edges', () => {
    const s = new CausalEventStore();
    const a = s.append({ world_model_id: 'w', tick: 1, kind: 'CUSTOM', actor: 't', payload: {}, caused_by: [] });
    const b = s.append({ world_model_id: 'w', tick: 2, kind: 'CUSTOM', actor: 't', payload: {}, caused_by: [a.event_id] });
    const c = s.append({ world_model_id: 'w', tick: 3, kind: 'CUSTOM', actor: 't', payload: {}, caused_by: [b.event_id] });
    const ids = s.effectsOf(a.event_id).map(e => e.event_id).sort();
    expect(ids).toEqual([b.event_id, c.event_id].sort());
  });
});

describe('Cycle 9 - BeliefStore', () => {
  it('f) upsert monotonically increments belief_id', () => {
    const b = new BeliefStore();
    const r1 = b.upsert({ target_object_id: 'o', attribute: 'a', posterior: 0.4, source: 'observation', evidence_event_ids: ['e1','e2'] }, 1);
    const r2 = b.upsert({ target_object_id: 'o', attribute: 'a', posterior: 0.7, source: 'inference', evidence_event_ids: ['e3'] }, 2);
    expect(r1.belief_id).toBe('bel_00000001');
    expect(r2.belief_id).toBe('bel_00000002');
    expect(r2.prior).toBe(0.4);
    expect(r2.posterior).toBe(0.7);
  });
  it('g) posterior clamps to [0,1]', () => {
    const b = new BeliefStore();
    const a = b.upsert({ target_object_id: 'o', attribute: 'a', posterior: 2, source: 'observation' }, 1);
    const u = b.upsert({ target_object_id: 'o', attribute: 'a', posterior: -1, source: 'observation' }, 2);
    expect(a.posterior).toBe(1);
    expect(u.posterior).toBe(0);
  });
  it('h) findBelief returns latest upsert for (object, attribute)', () => {
    const b = new BeliefStore();
    b.upsert({ target_object_id: 'o', attribute: 'a', posterior: 0.2, source: 'observation' }, 1);
    b.upsert({ target_object_id: 'o', attribute: 'a', posterior: 0.8, source: 'observation' }, 2);
    expect(b.findBelief('o', 'a')?.posterior).toBe(0.8);
  });
});

describe('Cycle 9 - ContradictionReconciler', () => {
  const ba = { belief_id: 'A', target_object_id: 'o', attribute: 'a', prior: 0.3, posterior: 0.2, evidence_event_ids: ['e1'], source: 'observation' as const, last_updated_tick: 1, decay_rate: 0 };
  const bb = { belief_id: 'B', target_object_id: 'o', attribute: 'a', prior: 0.6, posterior: 0.8, evidence_event_ids: ['e2'], source: 'inference' as const, last_updated_tick: 2, decay_rate: 0 };
  it('i) detect emits report when |posterior diff| >= threshold', () => {
    const r = new ContradictionReconciler(0.2, 'latest_evidence_wins');
    const reports = r.detect([ba, bb], 5);
    expect(reports).toHaveLength(1);
    expect(reports[0]!.severity).toBeCloseTo(0.6);
  });
  it('j) latest_evidence_wins picks higher tick', () => {
    const r = new ContradictionReconciler(0.2, 'latest_evidence_wins');
    const out = r.reconcile(ba, bb, 10);
    expect(out.winner.belief_id).toBe('B');
    expect(out.loser.belief_id).toBe('A');
    expect(out.confidence_delta).toBeCloseTo(0.6);
  });
  it('k) evidence_weight_wins picks more evidence', () => {
    const r = new ContradictionReconciler(0.2, 'evidence_weight_wins');
    const winner = { ...ba, evidence_event_ids: ['e1','e2','e3'] };
    const out = r.reconcile(winner, bb, 10);
    expect(out.winner.belief_id).toBe('A');
  });
});

describe('Cycle 9 - TemporalMemory', () => {
  it('l) record + recent respects per-object capacity', () => {
    const t = new TemporalMemory(3);
    for (let i = 0; i < 5; i++) {
      t.record({ event_id: 'e' + i, world_model_id: 'w', tick: i, kind: 'CUSTOM', actor: 'x', payload: {}, caused_by: [], target_object_id: 'o' });
    }
    expect(t.recent('o', 3)).toEqual(['e2','e3','e4']);
  });
  it('m) replay per-object vs flatten-all', () => {
    const t = new TemporalMemory();
    t.record({ event_id: 'e1', world_model_id: 'w', tick: 1, kind: 'CUSTOM', actor: 'x', payload: {}, caused_by: [], target_object_id: 'a' });
    t.record({ event_id: 'e2', world_model_id: 'w', tick: 2, kind: 'CUSTOM', actor: 'x', payload: {}, caused_by: [], target_object_id: 'b' });
    expect(t.replay('a')).toEqual(['e1']);
    expect(t.replay('b')).toEqual(['e2']);
    expect(t.replay().length).toBe(2);
  });
});

describe('Cycle 9 - CausalityEngine facade', () => {
  it('n) recordEvent monotonic ids + subscribe broadcast', () => {
    let saw = 0;
    const wm = new WorldModelEngine('wm-1');
    const eng = new CausalityEngine(wm, {}, () => 1);
    const off = eng.subscribe(() => { saw += 1; });
    const a = eng.recordEvent({ kind: 'CUSTOM', actor: 't', payload: { v: 1 } });
    const b = eng.recordEvent({ kind: 'CUSTOM', actor: 't', payload: { v: 2 } });
    expect(a.event_id).toBe('evt_00000001');
    expect(b.event_id).toBe('evt_00000002');
    expect(saw).toBe(2);
    off();
    eng.detach();
  });
  it('o) upsertBelief + contradiction detection + reconcile', () => {
    const wm = new WorldModelEngine('wm-1');
    const eng = new CausalityEngine(wm, {}, () => 5);
    const b1 = eng.upsertBelief({ target_object_id: 'o', attribute: 'a', posterior: 0.1, source: 'observation' });
    const b2 = eng.upsertBelief({ target_object_id: 'o', attribute: 'a', posterior: 0.9, source: 'inference' });
    const reports = eng.detectContradictions();
    expect(reports.length).toBeGreaterThanOrEqual(1);
    const resolved = eng.reconcile(b1.belief_id, b2.belief_id);
    expect(resolved).toBeDefined();
    expect(resolved!.winner.posterior).toBe(0.9);
    expect(eng.snapshot().total_reconciliations).toBe(1);
    eng.detach();
  });
  it('p) listener exception swallowed on recordEvent', () => {
    const wm = new WorldModelEngine('wm-1');
    const eng = new CausalityEngine(wm, {}, () => 1);
    eng.subscribe(() => { throw new Error('boom'); });
    expect(() => eng.recordEvent({ kind: 'CUSTOM', actor: 't', payload: {} })).not.toThrow();
    eng.detach();
  });
  it('q) decayBeliefs decrements only when decay_rate > 0', () => {
    const wm = new WorldModelEngine('wm-1');
    const eng = new CausalityEngine(wm, {}, () => 1);
    eng.upsertBelief({ target_object_id: 'o', attribute: 'a', posterior: 0.5, source: 'observation', decay_rate: 0.01 });
    const before = eng.snapshot().total_beliefs;
    expect(eng.decayBeliefs()).toBe(1);
    expect(eng.snapshot().total_beliefs).toBe(before);
    eng.detach();
  });
  it('r) snapshot + temporalSnapshot reflect state', () => {
    const wm = new WorldModelEngine('wm-1');
    const eng = new CausalityEngine(wm, {}, () => 3);
    eng.recordEvent({ kind: 'CUSTOM', actor: 't', payload: {}, target_object_id: 'o-x' });
    const s = eng.snapshot();
    expect(s.total_events).toBe(1);
    expect(s.temporal_objects).toBe(1);
    expect(eng.temporalSnapshot().object_count).toBe(1);
    eng.detach();
  });
  it('s) DEFAULT_CAUSALITY_CONFIG is frozen', () => {
    expect(Object.isFrozen(DEFAULT_CAUSALITY_CONFIG)).toBe(true);
  });
  it('t) createCausalityEngine factory returns ICausalityEngine', () => {
    const wm = new WorldModelEngine('wm-1');
    const eng = createCausalityEngine(wm, {}, () => 1);
    expect(eng.engine_name).toBe('causality');
    eng.detach();
  });
});
