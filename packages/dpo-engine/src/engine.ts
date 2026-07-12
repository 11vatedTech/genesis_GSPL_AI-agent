import { TypedPropertyGraph, findMatches, type Morphism } from '../../graph-engine/src/index';
import type { DPORule, MatchCandidate } from './types';
import { danglingCondition } from './dangling';
import { applyDPO } from './pushout';
import { areParallelIndependent } from './parallel-independence';
import { toSelectable, sortSelectable, compareSelectable } from './selection';

export class DPOEngine {
  findAllMatches(host: TypedPropertyGraph, rules: DPORule[]): MatchCandidate[] {
    const out: MatchCandidate[] = [];
    for (const rule of rules) {
      const matches = findMatches(rule.P, host, { limit: 1000, allowAttributeMismatch: true });
      for (const m of matches) {
        if (rule.applicability && !rule.applicability(host)) continue;
        const report = danglingCondition(host, { P: rule.P, l: rule.l, K: rule.K }, m);
        if (!report.satisfies) continue;
        out.push({ rule, match: m });
      }
    }
    return out;
  }

  extractOrthogonalMatches(candidates: MatchCandidate[]): MatchCandidate[] {
    // Sort candidates directly (not through toSelectable round-trip), preserving morphism.
    const ordered = [...candidates].sort((a, b) => {
      const selA = toSelectable(a);
      const selB = toSelectable(b);
      return compareSelectable(selA, selB);
    });
    const accepted: MatchCandidate[] = [];
    for (const cand of ordered) {
      let independent = true;
      for (const acc of accepted) {
        if (!areParallelIndependent(cand, acc)) { independent = false; break; }
      }
      if (independent) accepted.push(cand);
    }
    return accepted;
  }

  applyRule(host: TypedPropertyGraph, rule: DPORule, match: Morphism): TypedPropertyGraph | null {
    return applyDPO(host, rule, match);
  }

  /**
   * One-step maximal sequential application: refinds matches against the intermediate graph
   * after each apply. Returns null if any accepted match's rule application fails.
   */
  step(host: TypedPropertyGraph, rules: DPORule[]): TypedPropertyGraph | null {
    let g = host;
    while (true) {
      const cands = this.findAllMatches(g, rules);
      const ortho = this.extractOrthogonalMatches(cands);
      if (ortho.length === 0) return g;
      const next = applyDPO(g, ortho[0]!.rule, ortho[0]!.match);
      if (next === null) return null;
      g = next;
    }
  }

  /**
   * Sequential application of mutually orthogonal matches. The spec's [E-PARALLEL]
   * requires disjoint matches to fire simultaneously; because orthogonal DPO
   * rewrites commute by the Church-Rosser property (per Löwe-Ehrig), sequential
   * application yields the same final graph as a single parallel pushout.
   * The caller must guarantee matches are mutually orthogonal.
   */
  applySequentialOrthogonal(host: TypedPropertyGraph, rules: DPORule[]): TypedPropertyGraph | null {
    const cands = this.findAllMatches(host, rules);
    const ortho = this.extractOrthogonalMatches(cands);
    let g = host;
    for (const c of ortho) {
      const next = applyDPO(g, c.rule, c.match);
      if (next === null) return null;
      g = next;
    }
    return g;
  }
}

function stableMatchSig(match: Morphism): string {
  return Array.from(match.nodes.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([pid, hid]) => `${pid}=${hid}`)
    .join(',');
}
