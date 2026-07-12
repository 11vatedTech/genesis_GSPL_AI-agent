/**
 * GSPL COGNITIVE GRAPH — UNIVERSAL COGNITIVE OPERATING SYSTEM (STAGE 4)
 * =====================================================================
 * The Cognitive Graph is the central abstraction of Genesis. Every engineering
 * entity becomes a node in a universal, queryable, traversable graph.
 *
 * Node categories (30+): project, repository, module, class, function,
 * interface, architecture, requirement, research, idea, goal, task, bug,
 * test, documentation, design, knowledge, reasoning, workflow, decision,
 * memory, person, organization, library, framework, protocol, model,
 * dataset, api, service, configuration, deployment, experiment.
 *
 * Relationship types (25+): depends_on, implements, extends, requires,
 * produces, consumes, derives_from, influences, validates, contradicts,
 * optimizes, explains, supersedes, supports, is_alternative_to,
 * references, contains, invokes, generates, transforms_to, relates_to,
 * conflicts_with, composes, configures, deploys_to.
 *
 * Graph algorithms: transitive closure, shortest path, centrality,
 * community detection, cycle detection, reachability, subgraph extraction,
 * similarity, ranking, and more.
 *
 * Every engineering session extends the graph. 100% GSPL-native.
 */

import { generateUUID } from '@genesis/core-types';

// ═══════════════ NODE CATEGORIES ═══════════════

export type CognitiveNodeCategory =
  // Code entities
  | 'project' | 'repository' | 'module' | 'class' | 'function'
  | 'interface' | 'type_definition' | 'component' | 'service'
  | 'endpoint' | 'middleware'
  // Engineering artifacts
  | 'architecture' | 'requirement' | 'specification' | 'design'
  | 'documentation' | 'test' | 'test_suite' | 'bug' | 'feature'
  // Cognitive entities
  | 'research' | 'idea' | 'goal' | 'task' | 'workflow'
  | 'reasoning' | 'decision' | 'hypothesis' | 'memory'
  | 'knowledge' | 'pattern' | 'lesson'
  // External entities
  | 'person' | 'organization' | 'library' | 'framework'
  | 'protocol' | 'model' | 'dataset' | 'api'
  | 'configuration' | 'deployment' | 'experiment'
  | 'concept' | 'abstraction' | 'heuristic';

// ═══════════════ RELATIONSHIP TYPES ═══════════════

export type CognitiveRelationshipType =
  // Structural
  | 'depends_on' | 'contains' | 'composes' | 'references'
  // Behavioral
  | 'implements' | 'extends' | 'invokes' | 'generates'
  | 'produces' | 'consumes' | 'transforms_to' | 'configures'
  // Cognitive
  | 'derives_from' | 'influences' | 'validates' | 'contradicts'
  | 'optimizes' | 'explains' | 'supports'
  // Evolutionary
  | 'supersedes' | 'is_alternative_to' | 'relates_to'
  | 'conflicts_with' | 'deploys_to' | 'requires';

// ═══════════════ CORE TYPES ═══════════════

export interface CognitiveNode {
  node_id: string;
  name: string;
  category: CognitiveNodeCategory;
  description: string;
  confidence: number; // 0-1
  properties: Record<string, unknown>;
  relationships: CognitiveRelationship[];
  tags: string[];
  version?: string;
  lineage: LineageRecord[];
  evidence: EvidenceRecord[];
  created_at: string;
  updated_at: string;
  created_by?: string;
  deprecated: boolean;
  superseded_by?: string;
}

export interface CognitiveRelationship {
  relationship_id: string;
  target_id: string;
  relationship_type: CognitiveRelationshipType;
  confidence: number;
  evidence: string[];
  weight: number; // 0-1 for graph algorithms
  bidirectional: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface LineageRecord {
  version: number;
  timestamp: string;
  change_type: 'created' | 'modified' | 'merged' | 'split' | 'derived' | 'deprecated';
  description: string;
  previous_node_id?: string;
  session_id?: string;
}

export interface EvidenceRecord {
  evidence_id: string;
  source: string;
  source_type: 'official_docs' | 'source_code' | 'test_result'
    | 'benchmark' | 'expert_review' | 'research' | 'observation'
    | 'inference' | 'user_input';
  confidence: number;
  retrieved_at: string;
  notes: string;
}

export interface GraphQuery {
  category?: CognitiveNodeCategory;
  categories?: CognitiveNodeCategory[];
  tags?: string[];
  name_pattern?: string;
  min_confidence?: number;
  related_to?: string;
  relationship_type?: CognitiveRelationshipType;
  deprecated?: boolean;
  created_after?: string;
  created_before?: string;
  sort_by?: 'confidence' | 'created_at' | 'name' | 'edge_count';
  sort_dir?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface GraphStats {
  total_nodes: number;
  total_relationships: number;
  by_category: Record<string, number>;
  by_relationship_type: Record<string, number>;
  avg_confidence: number;
  graph_density: number;
  connected_components: number;
  diameter: number;
  avg_clustering_coefficient: number;
}

export interface Subgraph {
  nodes: CognitiveNode[];
  relationships: CognitiveRelationship[];
  root_id: string;
  depth: number;
}

export interface PathResult {
  path: string[];
  relationships: CognitiveRelationship[];
  total_weight: number;
  length: number;
}

export interface CentralityResult {
  node_id: string;
  name: string;
  category: CognitiveNodeCategory;
  degree_centrality: number;
  betweenness_centrality: number;
  eigenvector_centrality: number;
  pagerank: number;
}

export interface CommunityResult {
  community_id: string;
  nodes: string[];
  density: number;
  primary_category?: CognitiveNodeCategory;
}

// ═══════════════ COGNITIVE GRAPH ENGINE ═══════════════

export interface ICognitiveGraph {
  readonly engine_name: string;

  // Node CRUD
  addNode(node: Omit<CognitiveNode, 'node_id' | 'created_at' | 'updated_at' | 'relationships' | 'lineage' | 'evidence'> & { relationships?: CognitiveRelationship[]; lineage?: LineageRecord[]; evidence?: EvidenceRecord[] }): CognitiveNode;
  getNode(id: string): CognitiveNode | undefined;
  findByName(name: string): CognitiveNode[];
  updateNode(id: string, updates: Partial<CognitiveNode>): CognitiveNode | null;
  deleteNode(id: string): boolean;

  // Relationship operations
  addRelationship(sourceId: string, rel: Omit<CognitiveRelationship, 'relationship_id' | 'created_at'>): CognitiveRelationship | null;
  removeRelationship(sourceId: string, relationshipId: string): boolean;
  getRelationships(sourceId: string, type?: CognitiveRelationshipType): CognitiveRelationship[];

  // Querying
  query(query: GraphQuery): CognitiveNode[];
  search(text: string, limit?: number): CognitiveNode[];
  getRelatedNodes(nodeId: string, opts?: { relationshipType?: CognitiveRelationshipType; maxDepth?: number; direction?: 'outgoing' | 'incoming' | 'both' }): CognitiveNode[];

  // Graph algorithms
  getSubgraph(rootId: string, maxDepth?: number): Subgraph;
  findShortestPath(fromId: string, toId: string): PathResult | null;
  findPaths(fromId: string, toId: string, maxPaths?: number): PathResult[];
  getDependencyChain(nodeId: string, maxDepth?: number): string[];
  findCycles(maxLength?: number): string[][];
  getTransitiveClosure(nodeId: string): string[];
  computeCentrality(topN?: number): CentralityResult[];
  detectCommunities(): CommunityResult[];
  findSimilarNodes(nodeId: string, limit?: number): CognitiveNode[];
  getReachableFrom(nodeId: string): string[];
  getTopologicalSort(): string[];

  // Bulk operations
  mergeGraph(other: CognitiveGraphEngine): number;
  exportSubgraph(rootId: string): Subgraph;
  importSubgraph(subgraph: Subgraph): number;

  // Analytics
  getStats(): GraphStats;
  renderNode(nodeId: string): string;
}

export class CognitiveGraphEngine implements ICognitiveGraph {
  readonly engine_name = 'cognitiveGraph';
  private nodes = new Map<string, CognitiveNode>();
  private indexByName = new Map<string, Set<string>>(); // name → node_ids
  private indexByTag = new Map<string, Set<string>>();
  private indexByCategory = new Map<CognitiveNodeCategory, Set<string>>();
  private adjacencyIn = new Map<string, Set<string>>(); // node → incoming edges
  private adjacencyOut = new Map<string, Set<string>>(); // node → outgoing edges

  // ── NODE CRUD ──

  addNode(input: Omit<CognitiveNode, 'node_id' | 'created_at' | 'updated_at' | 'relationships' | 'lineage' | 'evidence'> & {
    relationships?: CognitiveRelationship[];
    lineage?: LineageRecord[];
    evidence?: EvidenceRecord[];
  }): CognitiveNode {
    const now = new Date().toISOString();
    const node: CognitiveNode = {
      node_id: `cn_${generateUUID()}`,
      created_at: now,
      updated_at: now,
      relationships: (input.relationships ?? []).map(r => ({ ...r, relationship_id: r.relationship_id || `cr_${generateUUID()}`, created_at: r.created_at || now })),
      lineage: input.lineage ?? [{ version: 1, timestamp: now, change_type: 'created', description: 'Initial creation' }],
      evidence: input.evidence ?? [],
      ...input,
      deprecated: input.deprecated ?? false,
    };

    this.nodes.set(node.node_id, node);
    this.indexNode(node);

    // Build adjacency
    for (const rel of node.relationships) {
      this.addAdjacency(node.node_id, rel.target_id);
    }

    return node;
  }

  getNode(id: string): CognitiveNode | undefined {
    return this.nodes.get(id);
  }

  findByName(name: string): CognitiveNode[] {
    const ids = this.indexByName.get(name.toLowerCase());
    if (!ids) return [];
    return Array.from(ids).map(id => this.nodes.get(id)!).filter(Boolean);
  }

  updateNode(id: string, updates: Partial<CognitiveNode>): CognitiveNode | null {
    const node = this.nodes.get(id);
    if (!node) return null;
    const now = new Date().toISOString();
    Object.assign(node, updates, { updated_at: now });
    return node;
  }

  deleteNode(id: string): boolean {
    const node = this.nodes.get(id);
    if (!node) return false;
    node.deprecated = true;
    node.updated_at = new Date().toISOString();
    return true;
  }

  // ── RELATIONSHIPS ──

  addRelationship(sourceId: string, rel: Omit<CognitiveRelationship, 'relationship_id' | 'created_at'>): CognitiveRelationship | null {
    const node = this.nodes.get(sourceId);
    if (!node) return null;
    const full: CognitiveRelationship = {
      relationship_id: `cr_${generateUUID()}`,
      created_at: new Date().toISOString(),
      ...rel,
    };
    node.relationships.push(full);
    this.addAdjacency(sourceId, rel.target_id);
    return full;
  }

  removeRelationship(sourceId: string, relationshipId: string): boolean {
    const node = this.nodes.get(sourceId);
    if (!node) return false;
    const idx = node.relationships.findIndex(r => r.relationship_id === relationshipId);
    if (idx === -1) return false;
    const removed = node.relationships[idx]!;
    node.relationships.splice(idx, 1);
    // Remove from adjacency
    const outSet = this.adjacencyOut.get(sourceId);
    if (outSet) outSet.delete(removed.target_id);
    return true;
  }

  getRelationships(sourceId: string, type?: CognitiveRelationshipType): CognitiveRelationship[] {
    const node = this.nodes.get(sourceId);
    if (!node) return [];
    return type ? node.relationships.filter(r => r.relationship_type === type) : node.relationships;
  }

  // ── QUERYING ──

  query(q: GraphQuery): CognitiveNode[] {
    let results = Array.from(this.nodes.values());
    if (q.category) results = results.filter(n => n.category === q.category);
    if (q.categories?.length) results = results.filter(n => q.categories!.includes(n.category));
    if (q.tags?.length) results = results.filter(n => q.tags!.some(t => n.tags.includes(t)));
    if (q.name_pattern) {
      const p = q.name_pattern.toLowerCase();
      results = results.filter(n => n.name.toLowerCase().includes(p));
    }
    if (q.min_confidence !== undefined) results = results.filter(n => n.confidence >= q.min_confidence!);
    if (q.related_to) {
      results = results.filter(n => n.relationships.some(r => r.target_id === q.related_to));
    }
    if (q.relationship_type) {
      results = results.filter(n => n.relationships.some(r => r.relationship_type === q.relationship_type));
    }
    if (q.deprecated !== undefined) results = results.filter(n => n.deprecated === q.deprecated);
    if (q.created_after) results = results.filter(n => n.created_at >= q.created_after!);
    if (q.created_before) results = results.filter(n => n.created_at <= q.created_before!);

    // Sort
    if (q.sort_by === 'confidence') results.sort((a, b) => b.confidence - a.confidence);
    else if (q.sort_by === 'created_at') results.sort((a, b) => (q.sort_dir === 'asc' ? 1 : -1) * a.created_at.localeCompare(b.created_at));
    else if (q.sort_by === 'name') results.sort((a, b) => a.name.localeCompare(b.name));
    else if (q.sort_by === 'edge_count') results.sort((a, b) => b.relationships.length - a.relationships.length);

    if (q.offset) results = results.slice(q.offset);
    if (q.limit) results = results.slice(0, q.limit);
    return results;
  }

  search(text: string, limit: number = 20): CognitiveNode[] {
    const q = text.toLowerCase();
    const scored = Array.from(this.nodes.values()).map(n => {
      let score = 0;
      if (n.name.toLowerCase().includes(q)) score += 10;
      if (n.description.toLowerCase().includes(q)) score += 5;
      for (const t of n.tags) if (t.toLowerCase().includes(q)) score += 3;
      return { node: n, score };
    });
    return scored.filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map(x => x.node);
  }

  getRelatedNodes(nodeId: string, opts?: {
    relationshipType?: CognitiveRelationshipType;
    maxDepth?: number;
    direction?: 'outgoing' | 'incoming' | 'both';
  }): CognitiveNode[] {
    const result = new Map<string, CognitiveNode>();
    const direction = opts?.direction ?? 'outgoing';
    const visited = new Set<string>();
    const queue: Array<{ id: string; depth: number }> = [{ id: nodeId, depth: 0 }];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr.id)) continue;
      if (opts?.maxDepth && curr.depth > opts.maxDepth) continue;
      visited.add(curr.id);

      const rels: CognitiveRelationship[] = [];
      const node = this.nodes.get(curr.id);

      if (node && (direction === 'outgoing' || direction === 'both')) {
        for (const r of node.relationships) {
          if (!opts?.relationshipType || r.relationship_type === opts.relationshipType) {
            rels.push(r);
          }
        }
      }
      if (direction === 'incoming' || direction === 'both') {
        const inSet = this.adjacencyIn.get(curr.id);
        if (inSet) {
          for (const srcId of inSet) {
            const src = this.nodes.get(srcId);
            if (src) {
              for (const r of src.relationships) {
                if (r.target_id === curr.id && (!opts?.relationshipType || r.relationship_type === opts.relationshipType)) {
                  // Tag incoming edges with _srcId so we know which direction to traverse
                  const tagged = { ...r, _srcId: srcId } as CognitiveRelationship & { _srcId: string };
                  rels.push(tagged);
                }
              }
            }
          }
        }
      }

      for (const rel of rels) {
        // For outgoing edges: target is rel.target_id
        // For incoming edges: target is the source node (tracked in _srcId)
        const targetId = (rel as CognitiveRelationship & { _srcId?: string })._srcId ?? rel.target_id;
        const target = this.nodes.get(targetId);
        if (target && curr.id !== nodeId) result.set(targetId, target);
        if (!visited.has(targetId)) {
          queue.push({ id: targetId, depth: curr.depth + 1 });
        }
      }
    }

    return Array.from(result.values());
  }

  // ── GRAPH ALGORITHMS ──

  getSubgraph(rootId: string, maxDepth: number = 3): Subgraph {
    const root = this.nodes.get(rootId);
    if (!root) return { nodes: [], relationships: [], root_id: rootId, depth: 0 };

    const visited = new Set<string>();
    const subNodes: CognitiveNode[] = [];
    const subRels: CognitiveRelationship[] = [];
    const queue: Array<{ id: string; depth: number }> = [{ id: rootId, depth: 0 }];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr.id) || curr.depth > maxDepth) continue;
      visited.add(curr.id);

      const node = this.nodes.get(curr.id);
      if (!node) continue;
      subNodes.push(node);

      for (const rel of node.relationships) {
        subRels.push(rel);
        if (!visited.has(rel.target_id)) {
          queue.push({ id: rel.target_id, depth: curr.depth + 1 });
        }
      }
    }

    return { nodes: subNodes, relationships: subRels, root_id: rootId, depth: maxDepth };
  }

  findShortestPath(fromId: string, toId: string): PathResult | null {
    if (fromId === toId) return { path: [fromId], relationships: [], total_weight: 0, length: 0 };
    if (!this.nodes.has(fromId) || !this.nodes.has(toId)) return null;

    // Dijkstra
    const dist = new Map<string, number>();
    const prev = new Map<string, string>();
    const prevRel = new Map<string, CognitiveRelationship>();
    const unvisited = new Set<string>();

    for (const id of this.nodes.keys()) {
      dist.set(id, Infinity);
      unvisited.add(id);
    }
    dist.set(fromId, 0);

    while (unvisited.size > 0) {
      let minId = '';
      let minDist = Infinity;
      for (const id of unvisited) {
        const d = dist.get(id)!;
        if (d < minDist) { minDist = d; minId = id; }
      }
      if (minId === toId || minDist === Infinity) break;
      unvisited.delete(minId);

      const node = this.nodes.get(minId);
      if (!node) continue;

      for (const rel of node.relationships) {
        if (!unvisited.has(rel.target_id)) continue;
        const alt = minDist + (1 - rel.weight) + 0.01; // Lower weight = shorter distance
        if (alt < (dist.get(rel.target_id) ?? Infinity)) {
          dist.set(rel.target_id, alt);
          prev.set(rel.target_id, minId);
          prevRel.set(rel.target_id, rel);
        }
      }
    }

    if (!prev.has(toId) && fromId !== toId) return null;

    // Reconstruct path
    const path: string[] = [];
    const relationships: CognitiveRelationship[] = [];
    let curr = toId;
    while (curr !== fromId) {
      path.unshift(curr);
      const rel = prevRel.get(curr);
      if (rel) relationships.unshift(rel);
      const p = prev.get(curr);
      if (!p) return null;
      curr = p;
    }
    path.unshift(fromId);

    return {
      path,
      relationships,
      total_weight: dist.get(toId)!,
      length: path.length - 1,
    };
  }

  findPaths(fromId: string, toId: string, maxPaths: number = 5): PathResult[] {
    const results: PathResult[] = [];
    const visited = new Set<string>();

    const dfs = (currentId: string, path: string[], rels: CognitiveRelationship[], weight: number) => {
      if (results.length >= maxPaths) return;
      if (currentId === toId) {
        results.push({ path: [...path], relationships: [...rels], total_weight: weight, length: path.length - 1 });
        return;
      }
      if (path.length > 10) return; // Max path length

      const node = this.nodes.get(currentId);
      if (!node) return;

      for (const rel of node.relationships) {
        if (visited.has(rel.target_id)) continue;
        visited.add(rel.target_id);
        path.push(rel.target_id);
        rels.push(rel);
        dfs(rel.target_id, path, rels, weight + (1 - rel.weight));
        rels.pop();
        path.pop();
        visited.delete(rel.target_id);
      }
    };

    visited.add(fromId);
    dfs(fromId, [fromId], [], 0);
    return results;
  }

  getDependencyChain(nodeId: string, maxDepth: number = 10): string[] {
    const chain: string[] = [];
    const visited = new Set<string>();
    const walk = (id: string, depth: number) => {
      if (depth > maxDepth || visited.has(id)) return;
      visited.add(id);
      chain.push(id);
      const node = this.nodes.get(id);
      if (node) {
        for (const rel of node.relationships) {
          if (rel.relationship_type === 'depends_on' || rel.relationship_type === 'requires') {
            walk(rel.target_id, depth + 1);
          }
        }
      }
    };
    walk(nodeId, 0);
    return chain;
  }

  findCycles(maxLength: number = 10): string[][] {
    const cycles: string[][] = [];
    const WHITE = 0, GRAY = 1, BLACK = 2;
    const color = new Map<string, number>();
    const parent = new Map<string, string | null>();

    for (const id of this.nodes.keys()) color.set(id, WHITE);

    const dfs = (u: string) => {
      color.set(u, GRAY);
      const node = this.nodes.get(u);
      if (!node) return;

      for (const rel of node.relationships) {
        const v = rel.target_id;
        const c = color.get(v);
        if (c === GRAY) {
          // Cycle found
          const cycle: string[] = [v];
          let curr = u;
          while (curr !== v && cycle.length < maxLength) {
            cycle.unshift(curr);
            curr = parent.get(curr) ?? '';
            if (!curr) break;
          }
          if (cycle.length <= maxLength) cycles.push(cycle);
        } else if (c === WHITE) {
          parent.set(v, u);
          dfs(v);
        }
      }
      color.set(u, BLACK);
    };

    for (const id of this.nodes.keys()) {
      if (color.get(id) === WHITE) {
        parent.set(id, null);
        dfs(id);
      }
    }

    return cycles;
  }

  getTransitiveClosure(nodeId: string): string[] {
    const closure = new Set<string>();
    const queue: string[] = [nodeId];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (closure.has(curr)) continue;
      closure.add(curr);
      const node = this.nodes.get(curr);
      if (node) {
        for (const rel of node.relationships) {
          if (!closure.has(rel.target_id)) queue.push(rel.target_id);
        }
      }
    }
    closure.delete(nodeId); // Don't include self
    return Array.from(closure);
  }

  computeCentrality(topN: number = 20): CentralityResult[] {
    const nodeIds = Array.from(this.nodes.keys());
    const results: CentralityResult[] = [];
    const N = nodeIds.length;
    if (N === 0) return [];

    // Degree centrality
    for (const id of nodeIds) {
      const node = this.nodes.get(id)!;
      const outDeg = this.adjacencyOut.get(id)?.size ?? 0;
      const inDeg = this.adjacencyIn.get(id)?.size ?? 0;
      const totalDeg = outDeg + inDeg;

      results.push({
        node_id: id,
        name: node.name,
        category: node.category,
        degree_centrality: N > 1 ? totalDeg / (N - 1) : 0,
        betweenness_centrality: 0,
        eigenvector_centrality: 0,
        pagerank: 0,
      });
    }

    // Betweenness centrality (simplified Brandes for small graphs)
    const maxBetweenness = Math.min(N, 500); // Cap for performance
    for (let si = 0; si < maxBetweenness && si < results.length; si++) {
      const s = nodeIds[si]!;
      const stack: string[] = [];
      const pred = new Map<string, string[]>();
      for (const id of nodeIds) pred.set(id, []);
      const sigma = new Map<string, number>();
      for (const id of nodeIds) sigma.set(id, 0);
      sigma.set(s, 1);
      const dist = new Map<string, number>();
      for (const id of nodeIds) dist.set(id, -1);
      dist.set(s, 0);
      const queue: string[] = [s];

      while (queue.length > 0) {
        const v = queue.shift()!;
        stack.push(v);
        const dv = dist.get(v)!;
        const sv = sigma.get(v)!;
        const outSet = this.adjacencyOut.get(v);
        if (!outSet) continue;
        for (const w of outSet) {
          const dw = dist.get(w);
          if (dw === -1) {
            dist.set(w, dv + 1);
            queue.push(w);
          }
          if (dw === dv + 1) {
            sigma.set(w, (sigma.get(w) ?? 0) + sv);
            pred.get(w)!.push(v);
          }
        }
      }

      const delta = new Map<string, number>();
      for (const id of nodeIds) delta.set(id, 0);
      while (stack.length > 0) {
        const w = stack.pop()!;
        const sw = sigma.get(w)!;
        for (const v of pred.get(w)!) {
          const sv = sigma.get(v)!;
          delta.set(v, (delta.get(v) ?? 0) + (sv / sw) * (1 + (delta.get(w) ?? 0)));
        }
        if (w !== s) {
          const ri = results.findIndex(r => r.node_id === w);
          if (ri >= 0) results[ri]!.betweenness_centrality += (delta.get(w) ?? 0);
        }
      }
    }

    // Normalize betweenness
    const bcNorm = N > 2 ? 2 / ((N - 1) * (N - 2)) : 1;
    for (const r of results) r.betweenness_centrality *= bcNorm;

    // PageRank (simplified)
    const damping = 0.85;
    const pr = new Map<string, number>();
    for (const id of nodeIds) pr.set(id, 1 / N);
    for (let iter = 0; iter < 20; iter++) {
      const newPr = new Map<string, number>();
      let danglingSum = 0;
      for (const id of nodeIds) {
        const outDeg = this.adjacencyOut.get(id)?.size ?? 0;
        if (outDeg === 0) danglingSum += (pr.get(id) ?? 0);
      }
      for (const id of nodeIds) {
        let sum = 0;
        const inSet = this.adjacencyIn.get(id);
        if (inSet) {
          for (const src of inSet) {
            const outDeg = this.adjacencyOut.get(src)?.size ?? 1;
            sum += (pr.get(src) ?? 0) / outDeg;
          }
        }
        newPr.set(id, (1 - damping) / N + damping * (sum + danglingSum / N));
      }
      for (const id of nodeIds) pr.set(id, newPr.get(id)!);
    }
    for (const r of results) r.pagerank = pr.get(r.node_id) ?? 0;

    // Eigenvector centrality (power iteration)
    const ec = new Map<string, number>();
    for (const id of nodeIds) ec.set(id, 1);
    for (let iter = 0; iter < 30; iter++) {
      const newEc = new Map<string, number>();
      for (const id of nodeIds) {
        let sum = 0;
        const inSet = this.adjacencyIn.get(id);
        if (inSet) {
          for (const src of inSet) sum += (ec.get(src) ?? 0);
        }
        newEc.set(id, sum);
      }
      let norm = 0;
      for (const v of newEc.values()) norm += v * v;
      norm = Math.sqrt(norm);
      if (norm > 0) {
        for (const id of nodeIds) newEc.set(id, newEc.get(id)! / norm);
      }
      for (const id of nodeIds) ec.set(id, newEc.get(id)!);
    }
    for (const r of results) r.eigenvector_centrality = ec.get(r.node_id) ?? 0;

    return results.sort((a, b) => b.pagerank - a.pagerank).slice(0, topN);
  }

  detectCommunities(): CommunityResult[] {
    // Louvain-inspired community detection
    const nodeIds = Array.from(this.nodes.keys());
    if (nodeIds.length === 0) return [];

    let communities = new Map<string, string>(); // node → community
    let commToNodes = new Map<string, Set<string>>();

    // Initialize: each node is its own community
    for (const id of nodeIds) {
      communities.set(id, id);
      commToNodes.set(id, new Set([id]));
    }

    // Modularity optimization (simplified, single pass)
    let changed = true;
    let iterations = 0;
    const totalEdges = Array.from(this.nodes.values()).reduce((s, n) => s + n.relationships.length, 0);

    while (changed && iterations < 15) {
      changed = false;
      iterations++;
      for (const id of nodeIds) {
        const currentComm = communities.get(id)!;
        const neighborComms = new Map<string, number>();

        // Count edges to each community
        const node = this.nodes.get(id);
        if (node) {
          for (const rel of node.relationships) {
            const targetComm = communities.get(rel.target_id);
            if (targetComm) {
              neighborComms.set(targetComm, (neighborComms.get(targetComm) ?? 0) + 1);
            }
          }
        }
        const inSet = this.adjacencyIn.get(id);
        if (inSet) {
          for (const src of inSet) {
            const srcComm = communities.get(src);
            if (srcComm) {
              neighborComms.set(srcComm, (neighborComms.get(srcComm) ?? 0) + 1);
            }
          }
        }

        // Find best community
        let bestComm = currentComm;
        let bestGain = 0;
        for (const [comm, edges] of neighborComms) {
          if (comm === currentComm) continue;
          const gain = edges / (totalEdges || 1);
          if (gain > bestGain) { bestGain = gain; bestComm = comm; }
        }

        if (bestComm !== currentComm) {
          changed = true;
          communities.set(id, bestComm);
          commToNodes.get(currentComm)?.delete(id);
          const targetSet = commToNodes.get(bestComm) ?? new Set();
          targetSet.add(id);
          commToNodes.set(bestComm, targetSet);
        }
      }
    }

    // Build community results
    const results: CommunityResult[] = [];
    for (const [commId, members] of commToNodes) {
      if (members.size === 0) continue;
      const memberList = Array.from(members);

      // Compute density
      let internalEdges = 0;
      for (const mid of memberList) {
        const node = this.nodes.get(mid);
        if (node) {
          for (const rel of node.relationships) {
            if (members.has(rel.target_id)) internalEdges++;
          }
        }
      }
      const maxEdges = memberList.length * (memberList.length - 1);
      const density = maxEdges > 0 ? internalEdges / maxEdges : 0;

      // Primary category
      const catCounts = new Map<string, number>();
      for (const mid of memberList) {
        const nd = this.nodes.get(mid);
        if (nd) catCounts.set(nd.category, (catCounts.get(nd.category) ?? 0) + 1);
      }
      let primaryCategory: CognitiveNodeCategory | undefined;
      let maxCount = 0;
      for (const [cat, count] of catCounts) {
        if (count > maxCount) { maxCount = count; primaryCategory = cat as CognitiveNodeCategory; }
      }

      results.push({
        community_id: commId,
        nodes: memberList,
        density: Math.min(1, density),
        primary_category: primaryCategory,
      });
    }

    return results.sort((a, b) => b.nodes.length - a.nodes.length);
  }

  findSimilarNodes(nodeId: string, limit: number = 10): CognitiveNode[] {
    const source = this.nodes.get(nodeId);
    if (!source) return [];

    return Array.from(this.nodes.values())
      .filter(n => n.node_id !== nodeId)
      .map(n => ({
        node: n,
        score:
          (n.category === source.category ? 3 : 0) +
          n.tags.filter(t => source.tags.includes(t)).length * 2 +
          (n.confidence >= source.confidence - 0.1 && n.confidence <= source.confidence + 0.1 ? 1 : 0),
      }))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(r => r.node);
  }

  getReachableFrom(nodeId: string): string[] {
    return this.getTransitiveClosure(nodeId);
  }

  getTopologicalSort(): string[] {
    const visited = new Set<string>();
    const tempMark = new Set<string>();
    const result: string[] = [];

    const visit = (id: string): boolean => {
      if (tempMark.has(id)) return false; // Cycle detected
      if (visited.has(id)) return true;
      tempMark.add(id);
      const outSet = this.adjacencyOut.get(id);
      if (outSet) {
        for (const target of outSet) {
          if (!visit(target)) return false;
        }
      }
      tempMark.delete(id);
      visited.add(id);
      result.unshift(id);
      return true;
    };

    for (const id of this.nodes.keys()) {
      if (!visited.has(id)) {
        if (!visit(id)) return []; // Has cycles
      }
    }
    return result;
  }

  // ── BULK OPERATIONS ──

  mergeGraph(other: CognitiveGraphEngine): number {
    let count = 0;
    for (const node of other.nodes.values()) {
      const existing = this.findByName(node.name);
      if (existing.length > 0) {
        // Merge relationships and evidence into existing
        for (const ex of existing) {
          for (const rel of node.relationships) {
            if (!ex.relationships.some(r => r.target_id === rel.target_id)) {
              ex.relationships.push({ ...rel, relationship_id: `cr_${generateUUID()}` });
              this.addAdjacency(ex.node_id, rel.target_id);
            }
          }
          for (const ev of node.evidence) {
            if (!ex.evidence.some(e => e.source === ev.source)) {
              ex.evidence.push(ev);
            }
          }
          ex.updated_at = new Date().toISOString();
        }
      } else {
        this.addNode({
          name: node.name,
          category: node.category,
          description: node.description,
          confidence: node.confidence,
          properties: node.properties,
          tags: node.tags,
          version: node.version,
          deprecated: node.deprecated,
          superseded_by: node.superseded_by,
          created_by: node.created_by,
        });
        count++;
      }
    }
    return count;
  }

  exportSubgraph(rootId: string): Subgraph {
    return this.getSubgraph(rootId);
  }

  importSubgraph(subgraph: Subgraph): number {
    let count = 0;
    const idMap = new Map<string, string>();

    // First pass: add nodes
    for (const node of subgraph.nodes) {
      const newNode = this.addNode({
        name: node.name,
        category: node.category,
        description: node.description,
        confidence: node.confidence,
        properties: node.properties,
        tags: node.tags,
        version: node.version,
        deprecated: node.deprecated,
        superseded_by: node.superseded_by,
        created_by: node.created_by,
        evidence: node.evidence,
      });
      idMap.set(node.node_id, newNode.node_id);
      count++;
    }

    // Second pass: add relationships (remapped)
    for (const node of subgraph.nodes) {
      const newId = idMap.get(node.node_id);
      if (!newId) continue;
      for (const rel of node.relationships) {
        const newTarget = idMap.get(rel.target_id);
        if (newTarget) {
          this.addRelationship(newId, { ...rel, target_id: newTarget });
        }
      }
    }

    return count;
  }

  // ── ANALYTICS ──

  getStats(): GraphStats {
    let totalRels = 0;
    const byCategory: Record<string, number> = {};
    const byRelType: Record<string, number> = {};
    let totalConfidence = 0;

    for (const node of this.nodes.values()) {
      byCategory[node.category] = (byCategory[node.category] ?? 0) + 1;
      totalRels += node.relationships.length;
      totalConfidence += node.confidence;
      for (const rel of node.relationships) {
        byRelType[rel.relationship_type] = (byRelType[rel.relationship_type] ?? 0) + 1;
      }
    }

    const N = this.nodes.size;
    const maxEdges = N * (N - 1);
    const density = maxEdges > 0 ? totalRels / maxEdges : 0;
    const avgConfidence = N > 0 ? totalConfidence / N : 0;

    // Connected components
    const visited = new Set<string>();
    let components = 0;
    for (const id of this.nodes.keys()) {
      if (!visited.has(id)) {
        components++;
        const stack = [id];
        while (stack.length > 0) {
          const curr = stack.pop()!;
          if (visited.has(curr)) continue;
          visited.add(curr);
          const outSet = this.adjacencyOut.get(curr);
          if (outSet) for (const t of outSet) stack.push(t);
          const inSet = this.adjacencyIn.get(curr);
          if (inSet) for (const t of inSet) stack.push(t);
        }
      }
    }

    return {
      total_nodes: N,
      total_relationships: totalRels,
      by_category: byCategory,
      by_relationship_type: byRelType,
      avg_confidence: Math.round(avgConfidence * 1000) / 1000,
      graph_density: Math.round(density * 10000) / 10000,
      connected_components: components,
      diameter: -1, // Computationally expensive; computed on demand
      avg_clustering_coefficient: -1,
    };
  }

  renderNode(nodeId: string): string {
    const n = this.nodes.get(nodeId);
    if (!n) return 'Node not found';
    let r = `\n══ ${n.name} [${n.category}] ══\n`;
    r += `${n.description}\n`;
    r += `Confidence: ${(n.confidence * 100).toFixed(0)}% | Version: ${n.version ?? 'N/A'}\n`;
    if (n.tags.length > 0) r += `Tags: ${n.tags.join(', ')}\n`;
    if (n.relationships.length > 0) {
      r += `Relationships (${n.relationships.length}):\n`;
      for (const rel of n.relationships.slice(0, 15)) {
        const target = this.nodes.get(rel.target_id);
        r += `  → ${rel.relationship_type}: ${target?.name ?? rel.target_id} (w:${rel.weight.toFixed(2)})\n`;
      }
    }
    if (n.evidence.length > 0) r += `Evidence: ${n.evidence.length} sources\n`;
    if (n.deprecated) r += '⚠ DEPRECATED\n';
    if (n.superseded_by) r += `→ superseded by: ${n.superseded_by}\n`;
    return r;
  }

  // ── INTERNAL HELPERS ──

  private indexNode(node: CognitiveNode): void {
    const nameKey = node.name.toLowerCase();
    const nameSet = this.indexByName.get(nameKey) ?? new Set();
    nameSet.add(node.node_id);
    this.indexByName.set(nameKey, nameSet);

    const catSet = this.indexByCategory.get(node.category) ?? new Set();
    catSet.add(node.node_id);
    this.indexByCategory.set(node.category, catSet);

    for (const tag of node.tags) {
      const tagSet = this.indexByTag.get(tag) ?? new Set();
      tagSet.add(node.node_id);
      this.indexByTag.set(tag, tagSet);
    }
  }

  private addAdjacency(sourceId: string, targetId: string): void {
    const outSet = this.adjacencyOut.get(sourceId) ?? new Set();
    outSet.add(targetId);
    this.adjacencyOut.set(sourceId, outSet);

    const inSet = this.adjacencyIn.get(targetId) ?? new Set();
    inSet.add(sourceId);
    this.adjacencyIn.set(targetId, inSet);
  }
}
