/**
 * PUSHOUT COMPLEMENT & PUSHOUT FOR TYPED PROPERTY GRAPHS
 * ========================================================
 *
 * DPO rewriting step:
 *
 *     G  ←m—  P  ←l—  K  —r→  R  ⇒m'  G'
 *     ↑       └──────────────────────↓
 *     D   ←l'—— K  ——r'→           (G' = pushout of D ←K→ R)
 *
 * Two-step construction (Ehrig set-theoretic / Löwe 1993 variant):
 *   STEP 1 (pushout complement): D := G \ m(P \ l(K))
 *     — delete from G every node/edge whose only "pattern identity"
 *       originates in the deletion part P \ l(K).
 *
 *   STEP 2 (pushout): G' := D + R glued along K.
 *     — reuse preserved D-nodes for the r(K) image, fresh ids for R\R\r(K).
 *     — fresh edge ids for E_R \ E_r(K).
 *
 * The split is type-faithful: pushoutComplement is a pure function with no
 * side effects on R, and computePushout assumes input D already has the
 * deletion done. This separation enables:
 *   - inverse pushout complement (recompute D from G' + R + r)
 *   - critical-pair construction (which requires both D and G' as data)
 *   - auditing of intermediate states during rewrites
 *
 * Backwards compatibility: applyDPO() = computePushout(pushoutComplement(G,…))
 * preserves the previous single-call semantics; the legacy
 * computePushoutComplement() is kept as an alias returning G' (the fully
 * rewritten host) to avoid breaking existing callers.
 */

import { TypedPropertyGraph, type Morphism, type NodeId, type EdgeId } from '../../graph-engine/src/index';
import type { DPORule } from './types';
import { danglingCondition } from './dangling';

/**
 * STEP 1: Compute the pushout complement D = G \ m(P \ l(K)).
 *
 * Removes host nodes in m(P \ l(K)) and host edges in m(E_P \ E_l(K))
 * that would dangle or be replaced by R after the second pushout step.
 *
 * @returns The intermediate graph D with the deletion part removed.
 *          Caller is expected to follow this with computePushout(D, rule, m)
 *          to obtain the fully rewritten host G'.
 */
export function pushoutComplement(
  host: TypedPropertyGraph,
  rule: {
    P: TypedPropertyGraph;
    K: TypedPropertyGraph;
    R: TypedPropertyGraph;
    l: Morphism;
    r: Morphism;
  },
  match: Morphism,
): TypedPropertyGraph {
  // m(P) = image of match.nodes; m(l(K)) = image of l(K) under match.
  const preserved = new Set<NodeId>();
  for (const [, pId] of rule.l.nodes.entries()) {
    const hostId = match.nodes.get(pId);
    if (hostId) preserved.add(hostId);
  }
  const toDelete = new Set<NodeId>();
  for (const [pId, hId] of match.nodes.entries()) {
    if (!preserved.has(hId)) toDelete.add(hId);
  }

  // Delete nodes in the deletion-image. removeNode is no-op on missing ids.
  let D = host;
  for (const v of toDelete) D = D.removeNode(v);

  // Delete edges in m(E_P \ E_l(K)) — without this, an edge retag rule
  // leaves the old edge behind, causing infinite re-match loops.
  const preservedEdges = new Set<EdgeId>();
  for (const [, pEId] of rule.l.edges.entries()) {
    const hostEId = match.edges.get(pEId);
    if (hostEId !== undefined) preservedEdges.add(hostEId);
  }
  for (const hostEId of match.edges.values()) {
    if (preservedEdges.has(hostEId)) continue;
    D = D.removeEdge(hostEId);
  }
  return D;
}

/**
 * STEP 2: Compute the second pushout (D + R) along the interface K.
 *
 * Glue R into D along l(K)/r(K): reuse the existing D-nodes for r(K)-image
 * preservation, fresh ids for R\R\r(K).
 *
 * Pre-condition: D is the result of pushoutComplement(host, rule, match).
 * This split is documented so callers using inverse pushout complement
 * (recovering D from G') can pass the correct D here.
 */
export function computePushout(
  D: TypedPropertyGraph,
  rule: {
    P: TypedPropertyGraph;
    K: TypedPropertyGraph;
    R: TypedPropertyGraph;
    l: Morphism;
    r: Morphism;
  },
  match: Morphism,
): TypedPropertyGraph {
  // r(K) -> preserved host id table; non-r(K) R-nodes are added fresh.
  const rKMap = new Map<NodeId, NodeId>();
  for (const [kId, rId] of rule.r.nodes.entries()) {
    const lImg = rule.l.nodes.get(kId);
    const hostId = lImg !== undefined ? match.nodes.get(lImg) : undefined;
    if (hostId !== undefined) rKMap.set(rId, hostId);
  }

  // Edges in r(K) are skipped (preserved by the l/r interface alignment;
  // the original l(K)-edges are still in D from Step 1).
  const rEKImage = new Set<EdgeId>();
  for (const rEId of rule.r.edges.values()) rEKImage.add(rEId);

  // Add fresh R-nodes (not in r(K)-image).
  let G: TypedPropertyGraph = D;
  for (const [rId] of rule.R.nodes.entries()) {
    if (rKMap.has(rId)) continue;
    const rNode = rule.R.nodes.get(rId)!;
    // rNode.attributes is already NodeAttributes; no cast needed.
    G = G.addNode(rNode.type, rNode.attributes);
  }

  // Add fresh R-edges (not in r(K)-image).
  for (const [rEId, rEdge] of rule.R.edges.entries()) {
    if (rEKImage.has(rEId)) continue;
    const finalSrc = rKMap.get(rEdge.source) ?? rEdge.source;
    const finalTgt = rKMap.get(rEdge.target) ?? rEdge.target;
    // rEdge.attributes is already EdgeAttributes; no cast needed.
    G = G.addEdge(finalSrc, finalTgt, rEdge.label, rEdge.attributes);
  }
  return G;
}

/**
 * Backwards-compatible full DPO application — runs Step 1 + Step 2.
 * Returns null when the dangling condition fails (the pushout complement
 * is then not well-defined).
 */
export function applyDPO(
  host: TypedPropertyGraph,
  rule: DPORule,
  match: Morphism,
): TypedPropertyGraph | null {
  const report = danglingCondition(host, rule, match);
  if (!report.satisfies) return null;
  return computePushout(pushoutComplement(host, rule, match), rule, match);
}

/**
 * Legacy alias: named after the original full-rewrite semantics.
 * Identical to applyDPO minus the dangling-condition check (callers are
 * responsible for ensuring dangling condition holds before invoking).
 */
export function computePushoutComplement(
  host: TypedPropertyGraph,
  rule: {
    P: TypedPropertyGraph;
    K: TypedPropertyGraph;
    R: TypedPropertyGraph;
    l: Morphism;
    r: Morphism;
  },
  match: Morphism,
): TypedPropertyGraph {
  return computePushout(pushoutComplement(host, rule, match), rule, match);
}
