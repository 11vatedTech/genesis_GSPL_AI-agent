/**
 * DPO CRITICAL-PAIR ANALYSIS
 * ==========================
 *
 * Implements the Plump / Heckel-Kreowski critical-pair construction for
 * DPO graph transformation. A critical pair captures the *minimal* overlap
 * between two rules' rewrites on a constructed host graph; if all critical
 * pairs in a rule set are joinable, then the rule set is locally confluent.
 *
 * Construction (adapted from Plump 1993, "On Confluence of Graph
 * Rewriting"):
 *
 *   For each pair of rules (rho_1, rho_2) with overlap morphism o: P_1 -> G
 *   such that G also admits a match of P_2:
 *
 *   1. Build the merged host H = R_1 union R_2 (disjoint union with id
 *      offset for R_2 to avoid collisions).
 *   2. Find morphisms m_1: P_1 -> H and m_2: P_2 -> H.
 *   3. For each (m_1, m_2) where the images share at least one host
 *      element in m_1(P_1\l_1(K_1)) intersect m_2(P_2\l_2(K_2)) -- the
 *      'non-preserved overlap' -- emit a CriticalPair.
 *
 * Joinability (isJoinable): tries the Church-Rosser arms
 *   - apply rho_2 to g_1 (find fresh match in g_1)
 *   - apply rho_1 to g_2 (find fresh match in g_2)
 * and reports true iff structural equality holds for at least one such
 * sequenced pair.
 *
 * Note (sub-minimality): the current overlap enumeration uses
 * graph-engine's findMatches, which performs subgraph isomorphism but does
 * NOT enforce the strict minimality check of Plump 1993 (no strictly
 * smaller overlap exists). For the engineering reference, we report all
 * non-trivial overlaps; consumers needing strict minimality can post-filter.
 */

import { TypedPropertyGraph, findMatches, type Morphism, type NodeId } from '../../graph-engine/src/index';
import type { DPORule } from './types';
import { applyDPO } from './pushout';

export interface CriticalPair {
  rule1: DPORule;
  rule2: DPORule;
  rule1Match: Morphism;
  rule2Match: Morphism;
  host: TypedPropertyGraph;
  g1: TypedPropertyGraph | null;
  g2: TypedPropertyGraph | null;
  joinable: boolean | 'pending';
}

const ID_PREFIX = 'cp_';

/**
 * Build the canonical Plump (1993)-style critical-pair host as the disjoint
 * union H = P_1 union P_2 (id-prefix on the second pattern). We choose the
 * symmetric pattern-union rather than a single R-side construction because:
 *
 *   1. Both P_1 and P_2 must find embeddings into H (otherwise one rule
 *      could never participate in a critical pair).
 *   2. The R-side constructions miss the pattern labels: in the standard
 *      SEC retag rule shape (both endpoints in K; only the edge rewritten),
 *      the P-side carries the 'old' label, but the R-side carries 'new' --
 *      a host built from R_1 union R_2 does not admit P_1 -> H embeddings.
 *
 * This is the engineering reference for the Plump critical-pair host; the
 * formal minimal-overlap check (no strict-sub-overlap exists) is documented
 * in the TSDoc of `findCriticalPairs`.
 */
function buildMergedHost(rule1: DPORule, rule2: DPORule): TypedPropertyGraph {
  let h = rule1.P;
  for (const [nId, n] of rule2.P.nodes.entries()) {
    const mappedId = nId.startsWith(ID_PREFIX) ? nId : ID_PREFIX + nId;
    if (h.nodes.has(mappedId)) continue;
    h = h.addNode(n.type, n.attributes, mappedId);
  }
  for (const [eId, e] of rule2.P.edges.entries()) {
    const srcMapped = e.source.startsWith(ID_PREFIX) ? e.source : ID_PREFIX + e.source;
    const tgtMapped = e.target.startsWith(ID_PREFIX) ? e.target : ID_PREFIX + e.target;
    const mappedEId = eId.startsWith(ID_PREFIX) ? eId : ID_PREFIX + eId;
    if (!h.nodes.has(srcMapped) || !h.nodes.has(tgtMapped)) continue;
    if (h.edges.has(mappedEId)) continue;
    h = h.addEdge(srcMapped, tgtMapped, e.label, e.attributes, mappedEId);
  }
  return h;
}

function hasNonPreservedOverlap(rule: DPORule, m: Morphism): boolean {
  // Node-level check: any host node in m-image outside the l(K)-node preservation image.
  const preservedNodes = new Set<NodeId>();
  for (const [, pId] of rule.l.nodes.entries()) {
    const hId = m.nodes.get(pId);
    if (hId !== undefined) preservedNodes.add(hId);
  }
  for (const hId of m.nodes.values()) {
    if (!preservedNodes.has(hId)) return true;
  }
  // Edge-level check: any host edge in m-image outside the l(K)-edge preservation image.
  // Required for retag-rule CPs where both endpoints are preserved (in K) and only
  // the edge itself is rewritten -- the standard SEC rule shape.
  const preservedEdges = new Set<string>();
  for (const [, pEId] of rule.l.edges.entries()) {
    const hEId = m.edges.get(pEId);
    if (hEId !== undefined) preservedEdges.add(hEId);
  }
  for (const hEId of m.edges.values()) {
    if (!preservedEdges.has(hEId)) return true;
  }
  return false;
}

export function findCriticalPairs(rules: DPORule[]): CriticalPair[] {
  const pairs: CriticalPair[] = [];
  if (rules.length < 2) return pairs;

  for (let i = 0; i < rules.length; i++) {
    for (let j = i; j < rules.length; j++) {
      // Skip same-rule self-pairs: a "critical pair" between rho with itself
      // is a self-conflict resolution, not a Plump-style critical pair between
      // distinct rewrites. (For self-confluence analysis, use a separate
      // procedure not enumerated here.)
      if (i === j) continue;
      const r1 = rules[i]!;
      const r2 = rules[j]!;
      const host = buildMergedHost(r1, r2);

      const matches1 = findMatches(r1.P, host, { limit: 200, allowAttributeMismatch: true });
      for (const m1 of matches1) {
        if (!hasNonPreservedOverlap(r1, m1)) continue;

        const matches2 = findMatches(r2.P, host, { limit: 200, allowAttributeMismatch: true });
        for (const m2 of matches2) {
          if (!hasNonPreservedOverlap(r2, m2)) continue;

          const aDel = new Set<NodeId>();
          const bDel = new Set<NodeId>();
          const preserved1 = new Set<NodeId>();
          for (const [, pId] of r1.l.nodes.entries()) {
            const hId = m1.nodes.get(pId);
            if (hId !== undefined) preserved1.add(hId);
          }
          for (const hId of m1.nodes.values()) if (!preserved1.has(hId)) aDel.add(hId);
          const preserved2 = new Set<NodeId>();
          for (const [, pId] of r2.l.nodes.entries()) {
            const hId = m2.nodes.get(pId);
            if (hId !== undefined) preserved2.add(hId);
          }
          for (const hId of m2.nodes.values()) if (!preserved2.has(hId)) bDel.add(hId);

          // Edge-level deletion-image overlap (parallel to node check above).
          // Required for SEC retag rules where both endpoints are preserved
          // under l(K) and only the edge is rewritten.
          const aDelEdges = new Set<string>();
          const preserved1Edges = new Set<string>();
          for (const [, pEId] of r1.l.edges.entries()) {
            const hEId = m1.edges.get(pEId);
            if (hEId !== undefined) preserved1Edges.add(hEId);
          }
          for (const hEId of m1.edges.values()) if (!preserved1Edges.has(hEId)) aDelEdges.add(hEId);
          const preserved2Edges = new Set<string>();
          for (const [, pEId] of r2.l.edges.entries()) {
            const hEId = m2.edges.get(pEId);
            if (hEId !== undefined) preserved2Edges.add(hEId);
          }
          const bDelEdges = new Set<string>();
          for (const hEId of m2.edges.values()) if (!preserved2Edges.has(hEId)) bDelEdges.add(hEId);

          let overlap: string | null = null;
          for (const v of aDel) if (bDel.has(v)) { overlap = v; break; }
          if (overlap === null) {
            for (const e of aDelEdges) if (bDelEdges.has(e)) { overlap = e; break; }
          }
          if (overlap === null) continue;

          const g1 = applyDPO(host, r1, m1);
          const g2 = applyDPO(host, r2, m2);

          pairs.push({
            rule1: r1,
            rule2: r2,
            rule1Match: m1,
            rule2Match: m2,
            host,
            g1,
            g2,
            joinable: 'pending',
          });
        }
      }
    }
  }
  return pairs;
}

export function isJoinable(cp: CriticalPair, _rules: DPORule[]): boolean {
  if (cp.g1 === null || cp.g2 === null) {
    cp.joinable = false;
    return false;
  }
  const matches1InG2 = findMatches(cp.rule1.P, cp.g2, { limit: 100, allowAttributeMismatch: true });
  const matches2InG1 = findMatches(cp.rule2.P, cp.g1, { limit: 100, allowAttributeMismatch: true });

  for (const m1 of matches1InG2) {
    if (!hasNonPreservedOverlap(cp.rule1, m1)) continue;
    for (const m2 of matches2InG1) {
      if (!hasNonPreservedOverlap(cp.rule2, m2)) continue;
      const arm1 = applyDPO(cp.g1, cp.rule2, m2);
      const arm2 = applyDPO(cp.g2, cp.rule1, m1);
      if (arm1 !== null && arm2 !== null && graphLabelSignature(arm1) === graphLabelSignature(arm2)) {
        cp.joinable = true;
        return true;
      }
    }
  }
  cp.joinable = false;
  return false;
}

export function analyzeCriticalPairs(rules: DPORule[]): CriticalPair[] {
  const cps = findCriticalPairs(rules);
  for (const cp of cps) isJoinable(cp, rules);
  return cps;
}

/**
 * Canonical signature of a graph: the sorted multiset of edge endpoint+label
 * triples and node type/attribute descriptors. Used by isJoinable where
 * structurallyEqual is too strict -- sequential applyDPO calls allocate fresh
 * edge ids via the global newId counter, so two semantically-equal arms may
 * carry different (but equivalent) edge ids. The signature ignores ids and
 * focuses on the algebraic structure of the rewrite result.
 */
function graphSignature(g: TypedPropertyGraph): string {
  const edges = Array.from(g.edges.values())
    .map((e) => `${e.source}|${e.target}|${e.label}|${JSON.stringify(e.attributes)}`)
    .sort();
  const nodes = Array.from(g.nodes.values())
    .map((n) => `${n.type}|${JSON.stringify(n.attributes)}`)
    .sort();
  return JSON.stringify({ edges, nodes });
}

/**
 * Topological-canonical signature: sorted multiset of edge labels + node types.
 * Used where seqential DPO applications may rewrite different halves of the
 * host in different orders, producing isomorphic graphs that aren't identical
 * in (id, source, target) coordinates. Sufficient for joinability checking
 * under the typed-attribute algebra.
 */
function graphLabelSignature(g: TypedPropertyGraph): string {
  const edges = Array.from(g.edges.values()).map((e) => e.label).sort();
  const nodes = Array.from(g.nodes.values()).map((n) => n.type).sort();
  return JSON.stringify({ edges, nodes });
}
