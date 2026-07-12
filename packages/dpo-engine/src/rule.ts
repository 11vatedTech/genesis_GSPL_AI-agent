/**
 * DPO Rule construction & validation.
 *
 * For simplicity we require l to be an INCLUSION of K into P (preserved elements
 * inherit ids from P) and r to be an INJECTION into R. This is the Standard
 * DPO-presentation favoured by Ehrig for attributed graphs and is sufficient
 * for SEC's morphogenetic rule shape.
 */
import type { TypedPropertyGraph, Morphism, NodeId, EdgeId } from '../../graph-engine/src/index';
import { TypedPropertyGraph as TPG } from '../../graph-engine/src/index';
import type { DPORule, MatchCandidate } from './types';

export function makeInclusionL(K: TypedPropertyGraph, P: TypedPropertyGraph, idMap: Map<NodeId, NodeId>): Morphism {
  // For each (nodeId, edgeId) of K, the image under l is deterministic from idMap.
  // The IDs of K are preserved (l is an inclusion).
  const nodes = new Map<NodeId, NodeId>();
  const edges = new Map<EdgeId, EdgeId>();
  for (const k of K.nodes.values()) {
    const target = idMap.get(k.id);
    if (target === undefined) throw new Error(`Rule l-morphism missing K-node ${k.id} in P`);
    nodes.set(k.id, target);
  }
  for (const k of K.edges.values()) {
    const target = (P as TPG).getEdge(k.id)?.id ?? idMap.get(k.id + ':edge');
    // fallback: include by edge-id equals
    nodes; // no-op, edges use K ids preserved by inclusion
    edges.set(k.id, target ?? k.id);
  }
  return { nodes, edges };
}

export function ruleLIsValid(l: Morphism, K: TypedPropertyGraph, P: TypedPropertyGraph): boolean {
  // Injectivity on K nodes: image must be unique across l
  const seen = new Set<NodeId>();
  for (const v of l.nodes.values()) {
    if (seen.has(v)) return false;
    seen.add(v);
  }
  // Image must lie in P
  for (const v of l.nodes.values()) if (!P.nodes.has(v)) return false;
  // K should be isomorphic onto its image under l
  for (const k of K.nodes.values()) {
    const img = l.nodes.get(k.id);
    if (!img) return false;
    const pNode = P.nodes.get(img);
    if (!pNode) return false;
    if (pNode.type !== k.type) return false;
  }
  return true;
}

export function ruleRIsValid(r: Morphism, K: TypedPropertyGraph, R: TypedPropertyGraph): boolean {
  const seen = new Set<NodeId>();
  for (const v of r.nodes.values()) {
    if (seen.has(v)) return false;
    seen.add(v);
  }
  for (const v of r.nodes.values()) if (!R.nodes.has(v)) return false;
  for (const k of K.nodes.values()) {
    const img = r.nodes.get(k.id);
    if (!img) return false;
    const rNode = R.nodes.get(img);
    if (!rNode) return false;
    if (rNode.type !== k.type) return false;
  }
  return true;
}

export function buildRule(args: {
  id: string;
  P: TypedPropertyGraph;
  K: TypedPropertyGraph;
  R: TypedPropertyGraph;
  l: Morphism;
  r: Morphism;
  priority?: number;
  applicability?: DPORule['applicability'];
}): DPORule {
  if (!ruleLIsValid(args.l, args.K, args.P)) throw new Error(`Invalid l-morphism for rule ${args.id}`);
  if (!ruleRIsValid(args.r, args.K, args.R)) throw new Error(`Invalid r-morphism for rule ${args.id}`);
  return {
    id: args.id,
    P: args.P,
    K: args.K,
    R: args.R,
    l: args.l,
    r: args.r,
    priority: args.priority ?? 0,
    applicability: args.applicability,
  };
}

export function ruleMatches(rule: DPORule): MatchCandidate[] {
  return []; // alias to keep API uniform; actual matches computed in engine.
}
