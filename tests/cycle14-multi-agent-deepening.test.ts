/**
 * Cycle 14 - Multi-Agent Orchestration Deepening.
 * ================================================
 * Verifies the three new submodules in @genesis/multi-agent:
 *   - topics.ts       : TopicBus with wildcard pub/sub + retention
 *   - contracts.ts    : ContractRegistry + ContractNegotiator (multi-round)
 *   - ab-testing.ts   : ABExperiment (deterministic bucketing + winner)
 */
import { describe, it, expect } from 'vitest';
import {
  TopicBus, DEFAULT_TOPIC_CONFIG,
  ContractRegistry, ContractNegotiator, DEFAULT_CONTRACT_CONFIG,
  ABExperiment, DEFAULT_AB_CONFIG, createABExperiment,
  type AgentContract, type ABVariant,
} from '../packages/multi-agent/src/index.js';

// ─── TopicBus ───
describe('TopicBus (spec: layered pub/sub + retention)', () => {
  it('a) publish assigns monotonic message_id', () => {
    const bus = new TopicBus();
    const m1 = bus.publish('agent:lifecycle', { v: 1 }, { published_at_tick: 1 });
    const m2 = bus.publish('agent:lifecycle', { v: 2 }, { published_at_tick: 2 });
    expect(m1.message_id).toBe('msg_00000001');
    expect(m2.message_id).toBe('msg_00000002');
    expect(m1.topic).toBe('agent:lifecycle');
    expect(m1.published_at_tick).toBe(1);
  });
  it('b) subscribe() assigns monotonic subscription_id + fan-out', () => {
    const bus = new TopicBus();
    const s = bus.subscribe('agent:lifecycle', 'agent-1');
    expect(s.subscription_id).toBe('sub_000001');
    bus.publish('agent:lifecycle', { v: 9 });
    expect(s.enqueued_count).toBe(1);
    const got = bus.pull(s.subscription_id, 10);
    expect(got.length).toBe(1);
    expect(got[0]!.payload['v']).toBe(9);
    expect(s.delivered_count).toBe(1);
  });
  it('c) wildcard "*" matches one segment; ">" matches rest', () => {
    const bus = new TopicBus();
    const sub = bus.subscribe('agent:*', 'agent-x');
    bus.subscribe('consensus>', 'agent-y');
    bus.publish('agent:lifecycle', { x: 1 });
    bus.publish('consensus.vote', { y: 2 });
    bus.publish('consensus.conclusion', { z: 3 });
    expect(sub.enqueued_count).toBe(1);
    expect(bus.history('consensus.vote').length).toBe(1);
    expect(bus.history('consensus.conclusion').length).toBe(1);
  });
  it('d) filter_predicate suppresses non-matching messages', () => {
    const bus = new TopicBus();
    const sub = bus.subscribe('agent:lifecycle', 'a1', (msg) => msg.payload['priority'] === 'high');
    bus.publish('agent:lifecycle', { priority: 'low' });
    bus.publish('agent:lifecycle', { priority: 'high' });
    expect(sub.enqueued_count).toBe(1);
    expect(bus.pull(sub.subscription_id).length).toBe(1);
  });
  it('e) retention cap with default config', () => {
    const bus = new TopicBus();
    for (let i = 0; i < DEFAULT_TOPIC_CONFIG.retention_per_topic + 5; i++) {
      bus.publish('t', { i });
    }
    expect(bus.history('t').length).toBe(DEFAULT_TOPIC_CONFIG.retention_per_topic);
  });
  it('f) unsubscribe removes sub + queue', () => {
    const bus = new TopicBus();
    const s = bus.subscribe('t', 'a');
    bus.publish('t', {});
    expect(bus.unsubscribe(s.subscription_id)).toBe(true);
    expect(bus.unsubscribe(s.subscription_id)).toBe(false);
  });
  it('g) stats() returns TopicBusStats with by_topic_count histogram', () => {
    const bus = new TopicBus();
    bus.publish('a', {}); bus.publish('a', {}); bus.publish('b', {});
    const s = bus.getStats();
    expect(s).not.toBeNull();
    const byTopic = (s as { by_topic_count: Record<string, number> }).by_topic_count;
    expect(byTopic['a']).toBe(2);
    expect(byTopic['b']).toBe(1);
  });
  it('h) determinism: same publish/subscribe sequence yields same message_ids', () => {
    const runOnce = (): string => {
      const b = new TopicBus();
      b.subscribe('x', 'sub-1');
      const m1 = b.publish('x', { v: 1 }, { correlation_id: 'c1' });
      const m2 = b.publish('x', { v: 2 }, { correlation_id: 'c2' });
      return m1.message_id + ':' + m2.message_id;
    };
    expect(runOnce()).toBe(runOnce());
  });
});

// ─── ContractRegistry + ContractNegotiator ───
describe('ContractRegistry + ContractNegotiator', () => {
  function mkContract(agent_id: string, caps: string[], prof: number, latency_target: number, acc_target: number): Omit<AgentContract, 'contract_id' | 'created_at_tick' | 'expires_at_tick'> {
    return {
      agent_id,
      role: agent_id === 'a1' ? 'architect' : 'implementer',
      required_capabilities: caps,
      preferred_capabilities: [],
      slos: [
        { metric: 'latency_ms', target_value: latency_target, tolerance_band: 0.1 },
        { metric: 'accuracy', target_value: acc_target, tolerance_band: 0.1 },
      ],
      proficiency_profile: Object.fromEntries(caps.map((c, i) => [c, Math.min(1, prof + i * 0.01)])),
    };
  }
  it('a) registry returns contracts with monotonic contract_ids', () => {
    const r = new ContractRegistry();
    const c1 = r.register(mkContract('a1', ['code_generation'], 0.9, 100, 0.95), 0);
    const c2 = r.register(mkContract('a2', ['code_review'], 0.85, 200, 0.9), 0);
    expect(c1.contract_id).toBe('ct_000001');
    expect(c2.contract_id).toBe('ct_000002');
    expect(r.byAgent('a1').length).toBe(1);
  });
  it('b) registry.pruneExpired drops contracts whose ttl elapsed', () => {
    const r = new ContractRegistry();
    r.register(mkContract('a', ['x'], 0.5, 100, 0.5), 0, 5);
    expect(r.pruneExpired(100)).toBe(1);
    expect(r.list().length).toBe(0);
  });
  it('c) negotiator.score() components sum within 0..1', () => {
    const reg = new ContractRegistry();
    const c = reg.register(mkContract('a', ['code_generation'], 1.0, 50, 0.99), 0);
    const neg = new ContractNegotiator();
    const score = neg.score(c, {
      task_id: 't1',
      required_capabilities: ['code_generation'],
      slos: [{ metric: 'latency_ms', target_value: 100 }, { metric: 'accuracy', target_value: 0.95 }],
      candidate_contracts: [c],
    });
    expect(score.capability_coverage).toBeCloseTo(1, 5);
    expect(score.proficiency_score).toBeCloseTo(1, 5);
    expect(score.slo_alignment).toBeGreaterThan(0.5);
    expect(score.overall).toBeLessThanOrEqual(1);
    expect(score.overall).toBeGreaterThan(0.5);
  });
  it('d) negotiate() picks the highest-overall score among candidates', () => {
    const reg = new ContractRegistry();
    const strong = reg.register(mkContract('strong', ['code_generation'], 0.95, 50, 0.99), 0);
    const weak = reg.register(mkContract('weak', ['code_generation'], 0.3, 5000, 0.1), 0);
    const neg = new ContractNegotiator();
    const outcome = neg.negotiate({
      task_id: 't1',
      required_capabilities: ['code_generation'],
      slos: [{ metric: 'latency_ms', target_value: 200 }, { metric: 'accuracy', target_value: 0.9 }],
      candidate_contracts: [strong, weak],
    });
    expect(outcome.winning_contract_id).toBe(strong.contract_id);
    expect(outcome.shortlisted.length).toBeGreaterThanOrEqual(1);
    expect(outcome.rounds[0]!.status).toBe('open');
  });
  it('e) negotiate() expands to >=2 rounds when matching fires', () => {
    const reg = new ContractRegistry();
    const c = reg.register(mkContract('a', ['code_generation'], 0.9, 100, 0.95), 0);
    const neg = new ContractNegotiator();
    const out = neg.negotiate({
      task_id: 't',
      required_capabilities: ['code_generation'],
      slos: [{ metric: 'accuracy', target_value: 0.9 }],
      candidate_contracts: [c],
    });
    expect(out.rounds.length).toBeGreaterThanOrEqual(2);
    const firstRound = out.rounds[0]!;
    expect(firstRound.status).toBe('open');
  });
  it('f) negotiate() with all sub-threshold candidates yields null winner', () => {
    const reg = new ContractRegistry();
    // Use non-matching caps so capability_coverage=0, ensuring overall score < drop_threshold.
    const bad = reg.register(mkContract('bad', ['nonexistent_capability'], 0.05, 99999, 0.01), 0);
    const neg = new ContractNegotiator();
    const out = neg.negotiate({
      task_id: 't',
      required_capabilities: ['code_generation'],
      slos: [{ metric: 'accuracy', target_value: 0.9 }],
      candidate_contracts: [bad],
    });    expect(out.winning_contract_id).toBeNull();
    expect(out.rounds[0]!.status).toBe('failed');
  });

  it('g) verifyCompliance() respects tolerance_band for lower-is-better SLOs', () => {
    const reg = new ContractRegistry();
    const c = reg.register(mkContract('a', ['x'], 0.5, 100, 0.9), 0);
    const neg = new ContractNegotiator();
    const rep = neg.verifyCompliance(c, { latency_ms: 110, accuracy: 0.85 });
    expect(rep.slos_met).toBe(2);
    expect(rep.slos_failed).toBe(0);
  });

  it('h) negotiate determinism across two identical runs', () => {
    const run = (): string => {
      const reg = new ContractRegistry();
      const c = reg.register(mkContract('a', ['code_generation'], 0.8, 80, 0.9), 0);
      const neg = new ContractNegotiator();
      const out = neg.negotiate({
        task_id: 't',
        required_capabilities: ['code_generation'],
        slos: [{ metric: 'accuracy', target_value: 0.85 }],
        candidate_contracts: [c],
      });
      return JSON.stringify({
        winner: out.winning_contract_id,
        shortlisted: out.shortlisted,
        roundCount: out.rounds.length,
        converged: out.converged,
      });
    };
    expect(run()).toBe(run());
  });
});

// ─── ABExperiment ───
describe('ABExperiment (spec: deterministic bucketing + winner selector)', () => {
  function abVariants(): ABVariant[] {
    return [
      { variant_id: 'A', label: 'control', cumulative_weight: 0.5, description: 'baseline', metadata: {} },
      { variant_id: 'B', label: 'treatment', cumulative_weight: 1.0, description: 'experimental', metadata: {} },
    ];
  }
  it('a) allocate is deterministic for same (agent_id, experiment_id)', () => {
    const cfg = {
      experiment_id: 'exp-1', description: '', variants: abVariants(),
      primary_metric: 'quality_score', min_samples_per_variant: 5,
      bucket_size: 1.0, created_at_tick: 0,
    };
    const e1 = new ABExperiment(cfg);
    const e2 = new ABExperiment(cfg);
    for (let i = 0; i < 10; i++) {
      expect(e1.allocate('agent-' + i).variant_id).toBe(e2.allocate('agent-' + i).variant_id);
    }
  });
  it('b) recordVote assigns monotonic vote_ids', () => {
    const e = createABExperiment('exp-2', abVariants());
    const v1 = e.recordVote({ agent_id: 'a1', variant_id: 'A', outcome: 0.5, confidence: 0.9, recorded_at_tick: 1 });
    const v2 = e.recordVote({ agent_id: 'a2', variant_id: 'B', outcome: 0.7, confidence: 0.8, recorded_at_tick: 2 });
    expect(v1.vote_id).toBe('vote_00000001');
    expect(v2.vote_id).toBe('vote_00000002');
  });
  it('c) stats: mean / variance / ci95 in expected ranges for samples', () => {
    const e = createABExperiment('exp-3', abVariants());
    for (let i = 0; i < 10; i++) {
      const v = e.allocate('a-' + i);
      e.recordVote({ agent_id: 'a-' + i, variant_id: v.variant_id, outcome: 0.5 + 0.01 * i, confidence: 0.9, recorded_at_tick: i });
    }
    const s = e.computeStats();
    for (const vs of s.by_variant) {
      if (vs.sample_count > 1) {
        expect(vs.mean).toBeGreaterThan(0);
        expect(vs.variance).toBeGreaterThanOrEqual(0);
        expect(vs.ci95_halfwidth).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it('d) winner=null when below min-samples on any variant (inconclusive)', () => {
    const e = createABExperiment('exp-4', abVariants(), 0, { min_samples_per_variant: 100 });
    e.recordVote({ agent_id: 'a', variant_id: 'A', outcome: 0.9, confidence: 1, recorded_at_tick: 1 });
    const s = e.computeStats();
    expect(s.winner).toBeNull();
    expect(s.inconclusive).toBe(true);
  });
  it('e) winner() picks highest-mean variant when both meet min-samples', () => {
    const e = createABExperiment('exp-5', abVariants(), 0, { min_samples_per_variant: 3 });
    for (let i = 0; i < 6; i++) {
      const v = e.allocate('k' + i);
      e.recordVote({ agent_id: 'k' + i, variant_id: v.variant_id, outcome: v.variant_id === 'B' ? 0.9 : 0.3, confidence: 1, recorded_at_tick: i });
    }
    const s = e.computeStats();
    expect(s.winner).not.toBeNull();
    if (s.winner !== null) {
      const winnerMean = s.by_variant.find(v => v.variant_id === s.winner)!.mean;
      const otherMean = s.by_variant.find(v => v.variant_id !== s.winner)!.mean;
      expect(winnerMean).toBeGreaterThanOrEqual(otherMean);
    }
  });
  it('f) invalid cumulative_weight sequence throws on construction', () => {
    expect(() => new ABExperiment({
      experiment_id: 'bad', description: '',
      variants: [
        { variant_id: 'A', label: 'a', cumulative_weight: 0.7, description: '', metadata: {} },
        { variant_id: 'B', label: 'b', cumulative_weight: 0.5, description: '', metadata: {} },
      ],
      primary_metric: 'quality_score', min_samples_per_variant: 1, bucket_size: 1.0, created_at_tick: 0,
    })).toThrow(/monotonic/);
  });
  it('g) reset() clears votes + counter', () => {
    const e = createABExperiment('exp-6', abVariants());
    e.recordVote({ agent_id: 'a', variant_id: 'A', outcome: 0.5, confidence: 1, recorded_at_tick: 1 });
    e.reset();
    expect(e.getVotes().length).toBe(0);
    const v = e.recordVote({ agent_id: 'a', variant_id: 'A', outcome: 0.5, confidence: 1, recorded_at_tick: 2 });
    expect(v.vote_id).toBe('vote_00000001');
  });
  it('h) bucketFor is in [0, bucket_size]', () => {
    const e = createABExperiment('exp-7', abVariants(), 0, { bucket_size: 0.5 });
    for (let i = 0; i < 50; i++) {
      const b = e.bucketFor('agent-' + i);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(0.5);
    }
  });
  it('i) determinism: same run twice produces identical stats', () => {
    const run = (): string => {
      const e = createABExperiment('exp-det', abVariants());
      for (let i = 0; i < 20; i++) {
        const v = e.allocate('agent-' + i);
        e.recordVote({ agent_id: 'agent-' + i, variant_id: v.variant_id, outcome: 0.5 + 0.01 * (i % 7), confidence: 0.9, recorded_at_tick: i });
      }
      const s = e.computeStats();
      return JSON.stringify({ total: s.total_votes, byMean: s.by_variant.map(x => +x.mean.toFixed(4)), w: s.winner });
    };
    expect(run()).toBe(run());
  });
  it('j) DEFAULT_AB_CONFIG is frozen', () => {
    expect(Object.isFrozen(DEFAULT_AB_CONFIG)).toBe(true);
  });
  it('k) MIXED-PASS regression: one variant meets min-samples, the other does not → winner preserved', () => {
    const e = createABExperiment('exp-mix', abVariants(), 0, { min_samples_per_variant: 3 });
    for (let i = 0; i < 5; i++) {
      e.recordVote({ agent_id: 'onlyA-' + i, variant_id: 'A', outcome: 0.9, confidence: 1, recorded_at_tick: i });
    }
    e.recordVote({ agent_id: 'onlyB', variant_id: 'B', outcome: 0.5, confidence: 1, recorded_at_tick: 6 });
    const s = e.computeStats();
    expect(s.winner).toBe('A');
    expect(s.inconclusive).toBe(false);
  });
});

// ─── WildcardTopic regression (test c tightened) ───
describe('TopicBus wildcard patterns end-to-end', () => {
  it('l) "consensus>" sub receives both consensus.* publishes end-to-end', () => {
    const bus = new TopicBus();
    const sub1 = bus.subscribe('agent:*', 'agent-x');
    const sub2 = bus.subscribe('consensus>', 'agent-y');
    bus.publish('agent:lifecycle', { v: 1 });
    bus.publish('consensus.vote', { v: 2 });
    bus.publish('consensus.conclusion', { v: 3 });
    bus.publish('unrelated.topic', { v: 4 });
    expect(sub1.enqueued_count).toBe(1);
    expect(sub2.enqueued_count).toBe(2);
    const a = bus.pull(sub1.subscription_id); expect(a.length).toBe(1);
    const b = bus.pull(sub2.subscription_id); expect(b.length).toBe(2);
  });
});
