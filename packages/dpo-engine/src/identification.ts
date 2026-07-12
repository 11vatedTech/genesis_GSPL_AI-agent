/**
 * DPO IDENTIFICATION CONDITION
 * ============================
 * Per Ehrig-Kreowski (1976), a direct derivation G => H via rule rho = (P <-l- K -r-> R)
 * and match m: P->G exists and is unique iff BOTH
 *   (a) the dangling condition (no host edge outside m(E_P) incident to a
 *       host node in m(P \ l(K)) ), AND
 *   (b) the identification condition (m restricted to P \ l(K) is
 *       injective on nodes AND edges, and its image is disjoint from
 *       m(l(K))'s image).
 *
 * The identification condition guarantees that the pushout complement D is
 * uniquely determined and that the second pushout D <-l- X -r-> G recomposes
 * the host without losing information about which P-elements originated which
 * G-nodes/-edges. Without (b), two distinct pattern nodes/edges collapse
 * onto one host node/edge at the rewritten state -- the direct derivation
 * namesake 'natural pushout' morphism is then non-unique, and the inverse
 * pushout complement computation loses information about the source rewrite.
 *
 * For typed property graphs with the standard DPO presentation (l: K->P,
 * r: K->R as inclusions), the practical checks are:
 *
 *   NODES: 1. m|_{P\l(K)} is injective (no two distinct P-nodes in the
 *             deletion part collapse to the same host node)
 *          2. m(P\l(K)) intersect m(l(K)) = empty (deleted-image disjoint from preserved-image)
 *
 *   EDGES: 1. m|_{E_P\E_l(K)} is injective (no two distinct P-edges in the
 *             deletion part collapse to the same host edge)
 *          2. m(E_P\E_l(K)) and m(E_l(K)) are disjoint (analogous)
 *
 * Each violation is reported with the offending pattern node/edge ids and
 * the host node/edge onto which they collide, together with a coarse reason
 * (merge-into-deletion / merge-at-glue / edge-collision).
 */

import type { TypedPropertyGraph, Morphism, NodeId, EdgeId } from '../../graph-engine/src/index';

export type IdentificationReason =
  | 'merge-into-deletion'
  | 'merge-at-glue'
  | 'edge-collision';

export interface IdentificationViolation {
  kind: 'node' | 'edge';
  patternIds: ReadonlyArray<string>;
  hostId: string;
  reason: IdentificationReason;
}

export interface IdentificationReport {
  satisfies: boolean;
  violations: ReadonlyArray<IdentificationViolation>;
}

export function identificationCondition(
  _host: TypedPropertyGraph,
  rule: { P: TypedPropertyGraph; K: TypedPropertyGraph; l: Morphism; r?: Morphism },
  match: Morphism,
): IdentificationReport {
  // Pattern node-ids PRESERVED under l (image in P).
  const pNodePreserved = new Set<NodeId>();
  for (const pId of rule.l.nodes.values()) pNodePreserved.add(pId);

  // Pattern edges PRESERVED under l.
  const pEdgePreserved = new Set<EdgeId>();
  for (const pEId of rule.l.edges.values()) pEdgePreserved.add(pEId);

  // Reverse-map: host node -> contributing pattern-node ids.
  const nodePreimage = new Map<NodeId, NodeId[]>();
  for (const [pId, hId] of match.nodes.entries()) {
    if (!nodePreimage.has(hId)) nodePreimage.set(hId, []);
    nodePreimage.get(hId)!.push(pId);
  }

  const edgePreimage = new Map<EdgeId, EdgeId[]>();
  for (const [pEId, hEId] of match.edges.entries()) {
    if (!edgePreimage.has(hEId)) edgePreimage.set(hEId, []);
    edgePreimage.get(hEId)!.push(pEId);
  }

  const violations: IdentificationViolation[] = [];

  for (const [hId, pIds] of nodePreimage.entries()) {
    if (pIds.length <= 1) continue;
    const preservedSources = pIds.filter(pId => pNodePreserved.has(pId));
    const deletionSources = pIds.filter(pId => !pNodePreserved.has(pId));
    if (deletionSources.length === 0) continue;
    if (preservedSources.length === 0) {
      violations.push({ kind: 'node', patternIds: pIds, hostId: hId, reason: 'merge-into-deletion' });
    } else {
      violations.push({ kind: 'node', patternIds: pIds, hostId: hId, reason: 'merge-at-glue' });
    }
  }

  for (const [hEId, pEIds] of edgePreimage.entries()) {
    if (pEIds.length <= 1) continue;
    const preservedSources = pEIds.filter(pEId => pEdgePreserved.has(pEId));
    const deletionSources = pEIds.filter(pEId => !pEdgePreserved.has(pEId));
    if (deletionSources.length === 0) continue;
    if (preservedSources.length === 0) {
      violations.push({ kind: 'edge', patternIds: pEIds, hostId: hEId, reason: 'edge-collision' });
    } else {
      violations.push({ kind: 'edge', patternIds: pEIds, hostId: hEId, reason: 'merge-at-glue' });
    }
  }

  return { satisfies: violations.length === 0, violations };
}

export function isInjectiveMatch(match: Morphism): boolean {
  const seenNodes = new Set<NodeId>();
  for (const v of match.nodes.values()) {
    if (seenNodes.has(v)) return false;
    seenNodes.add(v);
  }
  const seenEdges = new Set<EdgeId>();
  for (const v of match.edges.values()) {
    if (seenEdges.has(v)) return false;
    seenEdges.add(v);
  }
  return true;
}
