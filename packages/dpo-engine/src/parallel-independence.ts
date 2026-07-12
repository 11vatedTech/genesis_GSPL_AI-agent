import type { TypedPropertyGraph, Morphism, NodeId, EdgeId } from '../../graph-engine/src/index';
import type { DPORule, MatchCandidate } from './types';

export function areParallelIndependent(a: MatchCandidate, b: MatchCandidate): boolean {
  const aP = new Set<NodeId>(a.match.nodes.values());
  const bP = new Set<NodeId>(b.match.nodes.values());
  const aE = new Set<EdgeId>(a.match.edges.values());
  const bE = new Set<EdgeId>(b.match.edges.values());
  const preservedImage = (m: MatchCandidate): { nodes: Set<NodeId>; edges: Set<EdgeId> } => {
    const nodes = new Set<NodeId>();
    for (const [kId, pId] of m.rule.l.nodes.entries()) {
      const hostId = m.match.nodes.get(pId);
      if (hostId) nodes.add(hostId);
    }
    const edges = new Set<EdgeId>();
    for (const [kId, pEdgeId] of m.rule.l.edges.entries()) {
      const hostEId = m.match.edges.get(pEdgeId);
      if (hostEId) edges.add(hostEId);
    }
    return { nodes, edges };
  };
  const aPres = preservedImage(a);
  const bPres = preservedImage(b);
  for (const v of aP) if (bP.has(v) && !(aPres.nodes.has(v) && bPres.nodes.has(v))) return false;
  for (const e of aE) if (bE.has(e) && !(aPres.edges.has(e) && bPres.edges.has(e))) return false;
  return true;
}

export type { DPORule, MatchCandidate };
