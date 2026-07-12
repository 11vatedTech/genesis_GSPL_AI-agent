/**
 * GSPL TYPED PROPERTY GRAPH - Core Types
 * ======================================
 * Typed attributed graph: V x E x L with vertex and edge attributes.
 * Foundation for all DPO rewriting in SEC.
 */

// Local monotonic ID generator — avoids cross-package dependency cycle
// and preserves determinism: each call returns a strictly increasing id
// for a given process lifetime. No randoms involved.
let __idCounter = 0;
function generateUUID(): string {
  __idCounter = (__idCounter + 1) >>> 0;
  return `id_${__idCounter.toString(36)}`;
}

export type NodeId = string;
export type EdgeId = string;
export type Label = string;

export type AttributeValue = string | number | boolean | null;

export interface NodeAttributes {
  confidence?: number;
  state?: 'dormant' | 'active' | 'expanding' | 'stable' | 'evolving' | 'dead';
  provenance?: string;
  [key: string]: AttributeValue | undefined;
}

export interface EdgeAttributes {
  weight?: number;
  [key: string]: AttributeValue | undefined;
}

export interface NodeDescriptor {
  id: NodeId;
  type: Label;
  attributes: NodeAttributes;
}

export interface EdgeDescriptor {
  id: EdgeId;
  source: NodeId;
  target: NodeId;
  label: Label;
  attributes: EdgeAttributes;
}

export interface Morphism {
  nodes: Map<NodeId, NodeId>;   // Pattern node id -> host node id
  edges: Map<EdgeId, EdgeId>;   // Pattern edge id -> host edge id
}

export function sameMorphism(a: Morphism, b: Morphism): boolean {
  if (a.nodes.size !== b.nodes.size || a.edges.size !== b.edges.size) return false;
  for (const [k, v] of a.nodes) if (b.nodes.get(k) !== v) return false;
  for (const [k, v] of a.edges) if (b.edges.get(k) !== v) return false;
  return true;
}

export function newId(prefix: string): string {
  return `${prefix}_${generateUUID()}`;
}
