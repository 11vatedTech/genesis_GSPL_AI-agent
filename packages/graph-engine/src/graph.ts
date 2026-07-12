/**
 * TYPED PROPERTY GRAPH - Core Data Structure
 * ===========================================
 * Immutable typed attributed graph with adjacency indexing.
 * All mutations return new graphs (structural sharing for snapshot versioning).
 */

import {
  type NodeId, type EdgeId, type Label,
  type NodeAttributes, type EdgeAttributes,
  type NodeDescriptor, type EdgeDescriptor,
  newId,
} from './types';

/**
 * TypedPropertyGraph: the core CIR/CGS data structure for SEC.
 * Nodes carry a type label and attributes; edges are directed and labeled.
 * The graph is treated as immutable; mutation methods return new instances.
 */
export class TypedPropertyGraph {
  /** nodeId -> NodeDescriptor */
  readonly nodes: ReadonlyMap<NodeId, NodeDescriptor>;
  /** edgeId -> EdgeDescriptor */
  readonly edges: ReadonlyMap<EdgeId, EdgeDescriptor>;
  /** Adjacency: source node -> outgoing edges */
  readonly outgoing: ReadonlyMap<NodeId, ReadonlyMap<EdgeId, EdgeDescriptor>>;
  /** Adjacency: target node -> incoming edges */
  readonly incoming: ReadonlyMap<NodeId, ReadonlyMap<EdgeId, EdgeDescriptor>>;
  /** Label index: type label -> node ids */
  readonly nodeLabelIndex: ReadonlyMap<Label, ReadonlySet<NodeId>>;
  /** Label index: edge label -> edge ids */
  readonly edgeLabelIndex: ReadonlyMap<Label, ReadonlySet<EdgeId>>;
  readonly revision: number;

  constructor(init?: {
    nodes?: Iterable<NodeDescriptor>;
    edges?: Iterable<EdgeDescriptor>;
    revision?: number;
  }) {
    const nodes = new Map<NodeId, NodeDescriptor>();
    const edges = new Map<EdgeId, EdgeDescriptor>();
    const outgoing = new Map<NodeId, Map<EdgeId, EdgeDescriptor>>();
    const incoming = new Map<NodeId, Map<EdgeId, EdgeDescriptor>>();
    const nodeLabelIndex = new Map<Label, Set<NodeId>>();
    const edgeLabelIndex = new Map<Label, Set<EdgeId>>();

    if (init?.nodes) {
      for (const n of init.nodes) {
        nodes.set(n.id, n);
        if (!nodeLabelIndex.has(n.type)) nodeLabelIndex.set(n.type, new Set());
        nodeLabelIndex.get(n.type)!.add(n.id);
      }
    }
    if (init?.edges) {
      for (const e of init.edges) {
        if (!nodes.has(e.source)) {
          throw new Error(`Edge ${e.id} references missing source node ${e.source}`);
        }
        if (!nodes.has(e.target)) {
          throw new Error(`Edge ${e.id} references missing target node ${e.target}`);
        }
        edges.set(e.id, e);
        if (!outgoing.has(e.source)) outgoing.set(e.source, new Map());
        outgoing.get(e.source)!.set(e.id, e);
        if (!incoming.has(e.target)) incoming.set(e.target, new Map());
        incoming.get(e.target)!.set(e.id, e);
        if (!edgeLabelIndex.has(e.label)) edgeLabelIndex.set(e.label, new Set());
        edgeLabelIndex.get(e.label)!.add(e.id);
      }
    }

    this.nodes = nodes;
    this.edges = edges;
    this.outgoing = outgoing;
    this.incoming = incoming;
    this.nodeLabelIndex = nodeLabelIndex;
    this.edgeLabelIndex = edgeLabelIndex;
    this.revision = init?.revision ?? 0;
  }

  /* =========== ACCESSORS =========== */

  getNode(id: NodeId): NodeDescriptor | undefined { return this.nodes.get(id); }
  getEdge(id: EdgeId): EdgeDescriptor | undefined { return this.edges.get(id); }
  outgoingOf(id: NodeId): EdgeDescriptor[] {
    const m = this.outgoing.get(id);
    return m ? Array.from(m.values()) : [];
  }
  incomingOf(id: NodeId): EdgeDescriptor[] {
    const m = this.incoming.get(id);
    return m ? Array.from(m.values()) : [];
  }
  nodesByType(label: Label): NodeId[] {
    const s = this.nodeLabelIndex.get(label);
    return s ? Array.from(s) : [];
  }

  /* =========== SIZE / EQUALITY =========== */

  get nodeCount(): number { return this.nodes.size; }
  get edgeCount(): number { return this.edges.size; }

  structurallyEqual(other: TypedPropertyGraph): boolean {
    if (this.nodes.size !== other.nodes.size) return false;
    if (this.edges.size !== other.edges.size) return false;
    for (const [id, n] of this.nodes) {
      const o = other.nodes.get(id);
      if (!o) return false;
      if (o.type !== n.type) return false;
      if (JSON.stringify(o.attributes) !== JSON.stringify(n.attributes)) return false;
    }
    for (const [id, e] of this.edges) {
      const o = other.edges.get(id);
      if (!o) return false;
      if (o.source !== e.source || o.target !== e.target || o.label !== e.label) return false;
      if (JSON.stringify(o.attributes) !== JSON.stringify(e.attributes)) return false;
    }
    return true;
  }

  /* =========== IMMUTABLE MUTATIONS =========== */

  addNode(type: Label, attributes: NodeAttributes = {}, id?: NodeId): TypedPropertyGraph {
    const nid = id ?? newId('n');
    if (id !== undefined && this.nodes.has(id)) {
      throw new Error(`Duplicate node id: ${id}`);
    }
    const nodes: NodeDescriptor[] = Array.from(this.nodes.values());
    nodes.push({ id: nid, type, attributes: { ...attributes } });
    return new TypedPropertyGraph({
      nodes,
      edges: this.edges.values(),
      revision: this.revision + 1,
    });
  }

  addEdge(source: NodeId, target: NodeId, label: Label, attributes: EdgeAttributes = {}, id?: EdgeId): TypedPropertyGraph {
    if (!this.nodes.has(source)) throw new Error(`Missing source node ${source}`);
    if (!this.nodes.has(target)) throw new Error(`Missing target node ${target}`);
    const eid = id ?? newId('e');
    if (id !== undefined && this.edges.has(id)) {
      throw new Error(`Duplicate edge id: ${id}`);
    }
    const edges: EdgeDescriptor[] = Array.from(this.edges.values());
    edges.push({ id: eid, source, target, label, attributes: { ...attributes } });
    return new TypedPropertyGraph({ nodes: this.nodes.values(), edges, revision: this.revision + 1 });
  }

  removeNode(id: NodeId): TypedPropertyGraph {
    if (!this.nodes.has(id)) return this;
    const nodes = Array.from(this.nodes.values()).filter(n => n.id !== id);
    const edges = Array.from(this.edges.values()).filter(e => e.source !== id && e.target !== id);
    return new TypedPropertyGraph({ nodes, edges, revision: this.revision + 1 });
  }

  removeEdge(id: EdgeId): TypedPropertyGraph {
    if (!this.edges.has(id)) return this;
    const edges = Array.from(this.edges.values()).filter(e => e.id !== id);
    return new TypedPropertyGraph({ nodes: this.nodes.values(), edges, revision: this.revision + 1 });
  }

  /* =========== SERIALIZATION =========== */

  toJSON(): { revision: number; nodes: NodeDescriptor[]; edges: EdgeDescriptor[] } {
    return {
      revision: this.revision,
      nodes: Array.from(this.nodes.values()),
      edges: Array.from(this.edges.values()),
    };
  }

  static fromJSON(data: { nodes?: NodeDescriptor[]; edges?: EdgeDescriptor[]; revision?: number }): TypedPropertyGraph {
    return new TypedPropertyGraph({
      nodes: data.nodes ?? [],
      edges: data.edges ?? [],
      revision: data.revision ?? 0,
    });
  }

  /* =========== FACTORIES =========== */

  static empty(): TypedPropertyGraph {
    return new TypedPropertyGraph();
  }

  static of(nodes: Array<{ id?: NodeId; type: Label; attributes?: NodeAttributes }>,
            edges: Array<{ id?: EdgeId; source: NodeId; target: NodeId; label: Label; attributes?: EdgeAttributes }> = []): TypedPropertyGraph {
    const nodeDescs: NodeDescriptor[] = nodes.map((n, idx) => ({
      id: n.id ?? `n${idx}`,
      type: n.type,
      attributes: n.attributes ?? {},
    }));
    const idMap = new Map<number, NodeId>();
    nodes.forEach((n, idx) => idMap.set(idx, n.id ?? `n${idx}`));

    const edgeDescs: EdgeDescriptor[] = [];
    nodes.forEach((n, i) => {
      if (n.attributes && (n.attributes as Record<string, unknown>).__edges) {
        for (const e of (n.attributes as Record<string, unknown>).__edges as Array<{ target: number; label: Label }>) {
          edgeDescs.push({
            id: `e${i}_${e.target}`,
            source: idMap.get(i)!,
            target: idMap.get(e.target)!,
            label: e.label,
            attributes: {},
          });
        }
      }
    });

    return new TypedPropertyGraph({ nodes: nodeDescs, edges: edgeDescs });
  }
}
