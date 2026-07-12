/**
 * PATTERN MATCHING - Subgraph Isomorphism
 * ========================================
 * VF2-inspired backtracking with type and attribute pruning.
 * Bounded by pattern size to keep deterministic for small patterns.
 */

import { TypedPropertyGraph } from './graph';
import {
  type NodeId, type EdgeId, type Morphism,
} from './types';

/**
 * Deep equality helper supporting nested objects and arrays in attribute values.
 * Required for typed attributes like `config: { retries: 3 }` and
 * `tags: ['x','y']` used throughout GSPL.
 */
/**
 * Finalize a candidate morphism at leaf depth. Returns null if any pattern edge
 * cannot be satisfied (including injectivity violations).
 */
function finalizeMorphism(
  patternNodes: { id: NodeId }[],
  patternEdges: { id: EdgeId; source: NodeId; target: NodeId; label: string; attributes: Record<string, unknown> }[],
  partialNodes: Map<number, NodeId>,
  host: TypedPropertyGraph,
  allowMismatch: boolean,
): Morphism | null {
  const edgeMap = new Map<EdgeId, EdgeId>();
  for (const pe of patternEdges) {
    const patternSrcIdx = patternNodes.findIndex(n => n.id === pe.source);
    const patternTgtIdx = patternNodes.findIndex(n => n.id === pe.target);
    const hostSrc = partialNodes.get(patternSrcIdx);
    const hostTgt = partialNodes.get(patternTgtIdx);
    if (hostSrc === undefined || hostTgt === undefined) return null;
    const eid = host.outgoingOf(hostSrc).find(e =>
      e.target === hostTgt && e.label === pe.label &&
      (allowMismatch || attrsEqual(pe.attributes, e.attributes))
    );
    if (!eid) return null;
    edgeMap.set(pe.id, eid.id);
  }
  // Injectivity guard: build the morphism, then collapse via set membership.
  const m: Morphism = {
    nodes: new Map(patternNodes.map((p, i) => [p.id, partialNodes.get(i)!] as const)),
    edges: edgeMap,
  };
  const seen = new Set<NodeId>();
  for (const v of m.nodes.values()) {
    if (seen.has(v)) return null;
    seen.add(v);
  }
  return m;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return a === b;
  if (typeof a !== typeof b) return false;
  if (typeof a === 'object') {
    if (Array.isArray(a)) {
      if (!Array.isArray(b)) return false;
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i])) return false;
      return true;
    }
    if (Array.isArray(b)) return false;
    const ao = a as Record<string, unknown>, bo = b as Record<string, unknown>;
    const ak = Object.keys(ao), bk = Object.keys(bo);
    if (ak.length !== bk.length) return false;
    for (const k of ak) if (!deepEqual(ao[k], bo[k])) return false;
    return true;
  }
  return false;
}

function attrsEqual(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  if (Object.keys(a).length !== Object.keys(b).length) return false;
  for (const [k, v] of Object.entries(a)) {
    if (!deepEqual(v, b[k])) return false;
  }
  return true;
}

/**
 * Find all injective morphisms from pattern into host graph.
 * Match is constrained by:
 *   - node types equal
 *   - edge labels equal
 *   - attribute equality (when allowAttributeMismatch is false)
 * Returns at most `limit` matches for determinism.
 */
export function findMatches(
  pattern: TypedPropertyGraph,
  host: TypedPropertyGraph,
  opts: { limit?: number; allowAttributeMismatch?: boolean } = {},
): Morphism[] {
  const limit = opts.limit ?? 1000;
  const allowMismatch = opts.allowAttributeMismatch ?? true;

  const patternNodes = Array.from(pattern.nodes.values());
  const patternEdges = Array.from(pattern.edges.values());

  if (patternNodes.length === 0) return [{ nodes: new Map(), edges: new Map() }];

  // Candidate sets: per pattern-node, all host nodes with matching type
  const candidates: NodeId[][] = patternNodes.map(p => {
    const all = host.nodesByType(p.type);
    return allowMismatch ? all : all.filter(h => attrsEqual(p.attributes, host.getNode(h)!.attributes));
  });

  // Pre-prune: any pattern node with empty candidates -> no matches
  if (candidates.some(c => c.length === 0)) return [];

  // Sort pattern nodes (descending by degree) for better backtracking pruning
  const order = patternNodes
    .map((p, i) => ({ i, deg: patternEdges.filter(e => e.source === p.id || e.target === p.id).length }))
    .sort((a, b) => b.deg - a.deg)
    .map(o => o.i);

  const results: Morphism[] = [];
  const partialNodes = new Map<number, NodeId>();
  const used = new Set<NodeId>();

  const backtrack = (depth: number): boolean => {
    if (depth === patternNodes.length) {
      const m = finalizeMorphism(patternNodes, patternEdges, partialNodes, host, allowMismatch);
      if (m !== null) {
        results.push(m);
        // Once we reach the limit at leaf, signal the outer caller to stop backtracking.
        if (results.length >= limit) return true;
      }
      // ok=false OR limit not reached at this leaf: return false so caller continues.
      return false;
    }

    const patternIdx = order[depth]!;
    const pNode = patternNodes[patternIdx]!;
    const cands = candidates[patternIdx]!;
    for (const hostNode of cands) {
      if (used.has(hostNode)) continue;
      // Connectivity-prune: ensure all incident edges to assigned neighbors are satisfied
      let ok = true;
      for (const [otherIdx, otherHost] of partialNodes.entries()) {
        if (otherIdx === patternIdx) continue;
        const otherPat = patternNodes[otherIdx]!;
        for (const pe of patternEdges) {
          const involvesOther = pe.source === otherPat.id || pe.target === otherPat.id;
          const involvesThis = pe.source === pNode.id || pe.target === pNode.id;
          if (!involvesOther || !involvesThis) continue;
          const expectTargetEdge = pe.source === pNode.id && pe.target === otherPat.id;
          const expectSourceEdge = pe.target === pNode.id && pe.source === otherPat.id;
          let satisfied = false;
          if (expectTargetEdge) {
            satisfied = host.outgoingOf(hostNode).some(e =>
              e.target === otherHost && e.label === pe.label &&
              (allowMismatch || attrsEqual(pe.attributes, e.attributes))
            );
          } else if (expectSourceEdge) {
            satisfied = host.outgoingOf(otherHost).some(e =>
              e.target === hostNode && e.label === pe.label &&
              (allowMismatch || attrsEqual(pe.attributes, e.attributes))
            );
          }
          if (!satisfied) { ok = false; break; }
        }
        if (!ok) break;
      }
      if (!ok) continue;
      partialNodes.set(patternIdx, hostNode);
      used.add(hostNode);
      if (backtrack(depth + 1)) return true;
      partialNodes.delete(patternIdx);
      used.delete(hostNode);
    }
    return false;
  };

  while (results.length < limit) {
    if (!backtrack(0)) break;
  }
  return results;
}
