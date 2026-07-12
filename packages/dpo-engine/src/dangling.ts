/**
 * Dangling Condition (Ehrig 1973, attributed-graph variant).
 *
 * An edge e = (v, w, l) in host G is DANGLING under match m: P -> G if
 * either v or w is in m(P \ l(K)) but e is NOT in m(E_P).
 * The match m satisfies the dangling condition iff no dangling edge exists.
 */
import type { TypedPropertyGraph, Morphism, NodeId, EdgeId } from '../../graph-engine/src/index';

export interface DanglingReport {
  satisfies: boolean;
  danglingEdges: Array<{ edgeId: EdgeId; reason: 'in_D_minus_K' | 'in_K_but_missing' }>;
}

export function danglingCondition(
  host: TypedPropertyGraph,
  rule: { P: { nodes: ReadonlyMap<NodeId, unknown>; edges: ReadonlyMap<EdgeId, unknown> }; l: Morphism; K: { nodes: ReadonlyMap<NodeId, unknown> } },
  match: Morphism,
): DanglingReport {
  // Compute P \ l(K): image of P-nodes minus image of K-nodes under l.
  const survivingImage = new Set<NodeId>(match.nodes.values());
  const preservedImage = new Set<NodeId>(
    [...rule.l.nodes.values()].map((kNodeId) => match.nodes.get(kNodeId as NodeId)).filter((v): v is NodeId => v !== undefined),
  );
  const toDelete = new Set<NodeId>();
  for (const v of survivingImage) if (!preservedImage.has(v)) toDelete.add(v);

  // Edges of m(E_P): image edges of pattern edges
  const mappedPEdges = new Set<EdgeId>(match.edges.values());

  const dangling: DanglingReport['danglingEdges'] = [];
  // Iterate host edges. If edge touches a deleted node but is not in mappedPEdges => dangling.
  for (const [edgeId, e] of host.edges.entries()) {
    const incidentDeleted = toDelete.has(e.source) || toDelete.has(e.target);
    if (incidentDeleted && !mappedPEdges.has(edgeId)) {
      dangling.push({ edgeId, reason: 'in_D_minus_K' });
    }
  }
  return { satisfies: dangling.length === 0, danglingEdges: dangling };
}
