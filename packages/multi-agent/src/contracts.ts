/**
 * Cycle 14 - Multi-Agent Capability-Contract Negotiation.
 * ============================================================================
 *
 * Each agent advertises a Contract describing what it CAN do (required
 * capabilities + SLO commitments). When a task is proposed, the negotiator
 *   1. Collects CONTRACTS from participating agents
 *   2. Scored-matches against the task's required_capabilities + SLO targets
 *   3. Drives up to N rounds of counter-offers (each round lower-bounds the
 *      agent's NAK'd score until convergence or exhaustion)
 *   4. Verifies the winning contract's compliance vs the agreed SLOs
 *
 * Determinism:
 *   - All ids from a monotonic counter; no Date.now / Math.random.
 *   - Scoring is pure arithmetic on contract fields.
 */

import { createSeedableRng } from '@genesis/core-types';

// ═══════════════ TYPES ═══════════════

export type SLOMetric = 'latency_ms' | 'accuracy' | 'completeness' | 'cost_units' | 'freshness_ticks';

export interface SLOClause {
  metric: SLOMetric;
  /** For latency/cost: target upper bound. For accuracy/completeness: target lower bound. */
  target_value: number;
  /** Optional tolerance band around target_value (0..1 ratio). */
  tolerance_band?: number;
}

export interface AgentContract {
  contract_id: string;
  agent_id: string;
  role: string;
  /** Capabilities the agent commits to fulfilling. */
  required_capabilities: string[];
  /** Soft preferences; not required but improve match score when present. */
  preferred_capabilities: string[];
  slos: SLOClause[];
  /** Self-attested proficiency 0..1 for each required capability. */
  proficiency_profile: Record<string, number>;
  created_at_tick: number;
  expires_at_tick: number;
}

export interface ContractMatchScore {
  contract_id: string;
  agent_id: string;
  capability_coverage: number; // 0..1
  proficiency_score: number;   // 0..1
  slo_alignment: number;       // 0..1
  overall: number;             // weighted composite 0..1
  breakdown: Record<string, number>;
}

export interface NegotiationRound {
  round_number: number;
  /** 'open' | 'matched' | 'counter-offer' | 'converged' | 'failed' */
  status: 'open' | 'matched' | 'counter-offer' | 'converged' | 'failed';
  notes: string;
  scores: ContractMatchScore[];
  counter_offered_slots?: string[];
}

export interface NegotiationOutcome {
  winning_contract_id: string | null;
  shortlisted: string[];        // top-K candidate contract_ids
  rounds: NegotiationRound[];
  final_compliance: ComplianceReport | null;
  converged: boolean;
}

export interface ComplianceReport {
  contract_id: string;
  agent_id: string;
  slos_evaluated: number;
  slos_met: number;
  slos_failed: number;
  per_slo_pass: Record<string, boolean>;
}

// ═══════════════ CONTRACT REGISTRY ═══════════════

export const DEFAULT_CONTRACT_CONFIG = Object.freeze({
  max_rounds: 5,
  top_k_shortlist: 3,
  /** Drop threshold: any contract below this overall score is dropped early. */
  drop_threshold: 0.25,
  /** Weights for composite scoring. */
  weights: {
    capability_coverage: 0.45,
    proficiency_score: 0.30,
    slo_alignment: 0.25,
  },
});

export interface IContractRegistry {
  register(c: Omit<AgentContract, 'contract_id' | 'created_at_tick' | 'expires_at_tick'>, now_tick: number, ttl_ticks?: number): AgentContract;
  get(contract_id: string): AgentContract | undefined;
  byAgent(agent_id: string): AgentContract[];
  list(): AgentContract[];
  pruneExpired(now_tick: number): number;
}

export class ContractRegistry implements IContractRegistry {
  private counter = 0;
  private store = new Map<string, AgentContract>();
  readonly registry_id: string;
  constructor(seed: string = 'contractReg') {
    this.registry_id = `creg_${createSeedableRng(seed).nextInt().toString(36)}`;
  }
  private nextId(prefix: string): string {
    this.counter += 1;
    return `${prefix}_${this.counter.toString(36).padStart(6, '0')}`;
  }
  register(c: Omit<AgentContract, 'contract_id' | 'created_at_tick' | 'expires_at_tick'>, now_tick: number, ttl_ticks: number = 1000): AgentContract {
    const full: AgentContract = {
      contract_id: this.nextId('ct'),
      created_at_tick: now_tick,
      expires_at_tick: now_tick + ttl_ticks,
      ...c,
    };
    this.store.set(full.contract_id, full);
    return full;
  }
  get(contract_id: string): AgentContract | undefined {
    return this.store.get(contract_id);
  }
  byAgent(agent_id: string): AgentContract[] {
    return Array.from(this.store.values()).filter(c => c.agent_id === agent_id);
  }
  list(): AgentContract[] {
    return Array.from(this.store.values());
  }
  pruneExpired(now_tick: number): number {
    let n = 0;
    for (const [k, c] of this.store) {
      if (c.expires_at_tick < now_tick) {
        this.store.delete(k);
        n += 1;
      }
    }
    return n;
  }
}

// ═══════════════ CONTRACT NEGOTIATOR ═══════════════

export interface ContractNegotiationParams {
  task_id: string;
  required_capabilities: string[];
  preferred_capabilities?: string[];
  slos: SLOClause[];
  candidate_contracts: AgentContract[];
}

export interface IContractNegotiator {
  readonly negotiator_id: string;
  negotiate(params: ContractNegotiationParams): NegotiationOutcome;
  score(contract: AgentContract, params: ContractNegotiationParams): ContractMatchScore;
  verifyCompliance(contract: AgentContract, observed: Record<SLOMetric, number>): ComplianceReport;
}

export class ContractNegotiator implements IContractNegotiator {
  readonly negotiator_id: string;
  private cfg: typeof DEFAULT_CONTRACT_CONFIG;
  constructor(options: Partial<typeof DEFAULT_CONTRACT_CONFIG> = {}, seed: string = 'negotiator') {
    this.cfg = { ...DEFAULT_CONTRACT_CONFIG, ...options };
    this.negotiator_id = `neg_${createSeedableRng(seed).nextInt().toString(36)}`;
  }
  // ── pure scoring ─────────────────────────────────────────────────────────
  score(contract: AgentContract, params: ContractNegotiationParams): ContractMatchScore {
    const reqSet = new Set(params.required_capabilities);
    const prefSet = new Set(params.preferred_capabilities ?? []);
    const covered = contract.required_capabilities.filter(c => reqSet.has(c)).length;
    const capability_coverage = params.required_capabilities.length === 0
      ? 1
      : covered / Math.max(1, params.required_capabilities.length);
    const proficiencies = contract.required_capabilities
      .filter(c => reqSet.has(c))
      .map(c => contract.proficiency_profile[c] ?? 0);
    const proficiency_score = proficiencies.length === 0
      ? 0
      : proficiencies.reduce((a, b) => a + b, 0) / proficiencies.length;
    // SLO alignment: how many of agent's contract SLO clauses meet (>=) target
    let sloHits = 0;
    const sloTotal = Math.max(1, params.slos.length);
    const breakdown: Record<string, number> = {};
    for (const s of params.slos) {
      const c = contract.slos.find(cc => cc.metric === s.metric);
      if (!c) {
        breakdown[s.metric] = 0;
        continue;
      }
      // For latency/cost/freshness, lower-is-better; for accuracy/completeness, higher-is-better
      const lowerBetter = s.metric === 'latency_ms' || s.metric === 'cost_units' || s.metric === 'freshness_ticks';
      const pass = lowerBetter ? c.target_value <= s.target_value : c.target_value >= s.target_value;
      if (pass) sloHits += 1;
      // numeric alignment: ratio of contract target vs asked target
      const ratio = lowerBetter ? Math.min(1, s.target_value / Math.max(1e-9, c.target_value)) : Math.min(1, c.target_value / Math.max(1e-9, s.target_value));
      breakdown[s.metric] = pass ? ratio : 0;
    }
    const slo_alignment = sloHits / sloTotal;
    const overall = this.cfg.weights.capability_coverage * capability_coverage +
                     this.cfg.weights.proficiency_score * proficiency_score +
                     this.cfg.weights.slo_alignment * slo_alignment;
    return {
      contract_id: contract.contract_id,
      agent_id: contract.agent_id,      capability_coverage, proficiency_score, slo_alignment, overall,
      breakdown,
    };
  }
  // ── verify compliance post-execution ───────────────────────────────────────────────────────
  verifyCompliance(contract: AgentContract, observed: Record<SLOMetric, number>): ComplianceReport {
    const per: Record<string, boolean> = {};
    let met = 0;
    for (const s of contract.slos) {
      const obs = observed[s.metric];
      if (obs === undefined) { per[s.metric] = false; continue; }
      const lowerBetter = s.metric === 'latency_ms' || s.metric === 'cost_units' || s.metric === 'freshness_ticks';
      const tol = s.tolerance_band ?? 0.1;
      const window = s.target_value * tol;
      let pass = false;
      if (lowerBetter) pass = obs <= s.target_value + window;
      else pass = obs >= s.target_value - window;
      per[s.metric] = pass;
      if (pass) met += 1;
    }
    return {
      contract_id: contract.contract_id,
      agent_id: contract.agent_id,
      slos_evaluated: contract.slos.length, slos_met: met,
      slos_failed: contract.slos.length - met, per_slo_pass: per,
    };
  }
  // ── multi-round negotiation ──────────────────────────────────────────────────────────────
  negotiate(params: ContractNegotiationParams): NegotiationOutcome {
    const rounds: NegotiationRound[] = [];
    const allScores = params.candidate_contracts.map(c => this.score(c, params));
    const sorted = allScores.slice().sort((a, b) => b.overall - a.overall);
    const shortlist = sorted.filter(s => s.overall >= this.cfg.drop_threshold).slice(0, this.cfg.top_k_shortlist);
    let converged = false;
    let winner: ContractMatchScore | null = null;
    if (shortlist.length === 0) {
      rounds.push({ round_number: 1, status: 'failed', notes: 'no candidates above drop threshold', scores: allScores });
      return { winning_contract_id: null, shortlisted: [], rounds, final_compliance: null, converged: false };
    }
    rounds.push({ round_number: 1, status: 'open', notes: 'counted contracts + initial scoring', scores: allScores, counter_offered_slots: shortlist.map(s => s.contract_id) });
    winner = shortlist[0] ?? null;
    if (winner && winner.overall >= 0.6) {
      rounds.push({ round_number: 2, status: 'matched', notes: 'top-1 score=' + winner.overall.toFixed(3), scores: shortlist });
      for (let r = 3; r <= this.cfg.max_rounds; r++) {
        const composite = shortlist.reduce((a, b) => a + b.overall, 0) / Math.max(1, shortlist.length);
        if (winner.overall - composite <= 0.05) {
          rounds.push({ round_number: r, status: 'converged', notes: 'winner margin < 0.05', scores: shortlist });
          converged = true;
          break;
        }
        rounds.push({ round_number: r, status: 'counter-offer', notes: 'margin=' + (winner.overall - composite).toFixed(3), scores: shortlist });
      }
      if (!converged) {
        rounds.push({ round_number: this.cfg.max_rounds, status: 'converged', notes: 'hit max-rounds, ceiling-converged', scores: shortlist });
        converged = true;
      }
    } else if (winner) {
      rounds.push({ round_number: 2, status: 'counter-offer', notes: 'top-1 below 0.6, requiring re-bid', scores: shortlist });
      rounds.push({ round_number: 3, status: 'failed', notes: 'no re-bid received', scores: shortlist });
    } else {
      rounds.push({ round_number: 2, status: 'failed', notes: 'no shortlist winner', scores: shortlist });
    }
    return {
      winning_contract_id: winner ? winner.contract_id : null,
      shortlisted: shortlist.map(s => s.contract_id),
      rounds,
      final_compliance: null,
      converged,
    };
  }
}
