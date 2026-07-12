/**
 * GSPL KNOWLEDGE GRAPH RUNTIME — STRUCTURED ENGINEERING KNOWLEDGE
 * =================================================================
 * Represents programming languages, frameworks, libraries, standards,
 * specifications, research papers, protocols, cloud platforms, build systems,
 * organizations, teams, products, external APIs, and security advisories.
 * Each entity supports relationships, provenance, versioning, and confidence.
 * This is NOT the raw World Model — it's the curated domain knowledge layer.
 */
import { generateUUID } from '@genesis/core-types';

export interface KnowledgeNode {
  node_id: string;
  name: string;
  category: KnowledgeCategory;
  description: string;
  version?: string;
  confidence: number; // 0-1
  provenance: ProvenanceRecord[];
  properties: Record<string, unknown>;
  relationships: KnowledgeRelationship[];
  tags: string[];
  url?: string;
  license?: string;
  deprecated: boolean;
  superseded_by?: string;
  created_at: string;
  updated_at: string;
}

export type KnowledgeCategory =
  | 'programming_language' | 'framework' | 'library' | 'standard'
  | 'specification' | 'research_paper' | 'protocol' | 'cloud_platform'
  | 'build_system' | 'organization' | 'team' | 'product'
  | 'external_api' | 'security_advisory' | 'design_pattern'
  | 'best_practice' | 'concept' | 'algorithm' | 'data_structure';

export interface KnowledgeRelationship {
  relationship_id: string;
  target_id: string;
  relationship_type: 'depends_on' | 'implements' | 'extends' | 'competes_with'
    | 'replaces' | 'is_alternative_to' | 'requires' | 'recommends'
    | 'cites' | 'standardizes' | 'vulnerable_to' | 'compatible_with';
  confidence: number;
  evidence: string[];
  metadata: Record<string, unknown>;
}

export interface ProvenanceRecord {
  source: string;
  source_type: 'official_docs' | 'research_paper' | 'blog_post'
    | 'github_repo' | 'security_advisory' | 'benchmark' | 'expert_review'
    | 'community_consensus' | 'static_analysis';
  url?: string;
  retrieved_at: string;
  confidence: number;
  notes: string;
}

export interface KnowledgeQuery {
  category?: KnowledgeCategory;
  tags?: string[];
  name_pattern?: string;
  min_confidence?: number;
  related_to?: string;
  deprecated?: boolean;
  limit?: number;
}

export interface IKnowledgeGraph {
  readonly engine_name: string;
  addNode(node: Omit<KnowledgeNode, 'node_id' | 'created_at' | 'updated_at' | 'relationships' | 'provenance'> & { relationships?: KnowledgeRelationship[]; provenance?: ProvenanceRecord[] }): KnowledgeNode;
  getNode(id: string): KnowledgeNode | undefined;
  findByName(name: string): KnowledgeNode | undefined;
  updateNode(id: string, updates: Partial<KnowledgeNode>): KnowledgeNode | null;
  query(query: KnowledgeQuery): KnowledgeNode[];
  addRelationship(sourceId: string, rel: KnowledgeRelationship): boolean;
  getRelatedNodes(nodeId: string, relationshipType?: KnowledgeRelationship['relationship_type']): KnowledgeNode[];
  search(query: string): KnowledgeNode[];
  getStats(): Record<string, unknown>;
}

export class KnowledgeGraphRuntime implements IKnowledgeGraph {
  readonly engine_name = 'knowledgeGraph';
  private nodes = new Map<string, KnowledgeNode>();
  private indexByName = new Map<string, string>(); // name → node_id
  private indexByTag = new Map<string, Set<string>>(); // tag → node_ids
  private indexByCategory = new Map<KnowledgeCategory, Set<string>>();

  // ── CRUD ──

  addNode(node: Omit<KnowledgeNode, 'node_id' | 'created_at' | 'updated_at' | 'relationships' | 'provenance'> & {
    relationships?: KnowledgeRelationship[];
    provenance?: ProvenanceRecord[];
  }): KnowledgeNode {
    const now = new Date().toISOString();
    const full: KnowledgeNode = {
      node_id: `kn_${generateUUID()}`,
      created_at: now,
      updated_at: now,
      relationships: node.relationships ?? [],
      provenance: node.provenance ?? [],
      ...node,
      deprecated: node.deprecated ?? false,
    };
    this.nodes.set(full.node_id, full);
    this.indexByName.set(full.name.toLowerCase(), full.node_id);
    this.indexTags(full);
    const catSet = this.indexByCategory.get(full.category) ?? new Set();
    catSet.add(full.node_id);
    this.indexByCategory.set(full.category, catSet);
    return full;
  }

  getNode(id: string): KnowledgeNode | undefined { return this.nodes.get(id); }
  findByName(name: string): KnowledgeNode | undefined {
    const id = this.indexByName.get(name.toLowerCase());
    return id ? this.nodes.get(id) : undefined;
  }

  updateNode(id: string, updates: Partial<KnowledgeNode>): KnowledgeNode | null {
    const node = this.nodes.get(id);
    if (!node) return null;
    Object.assign(node, updates, { updated_at: new Date().toISOString() });
    return node;
  }

  // ── Query ──

  query(query: KnowledgeQuery): KnowledgeNode[] {
    let results = Array.from(this.nodes.values());
    if (query.category) results = results.filter(n => n.category === query.category);
    if (query.tags?.length) results = results.filter(n => query.tags!.some(t => n.tags.includes(t)));
    if (query.name_pattern) {
      const pattern = query.name_pattern.toLowerCase();
      results = results.filter(n => n.name.toLowerCase().includes(pattern));
    }
    if (query.min_confidence !== undefined) results = results.filter(n => n.confidence >= query.min_confidence!);
    if (query.deprecated !== undefined) results = results.filter(n => n.deprecated === query.deprecated);
    if (query.related_to) {
      results = results.filter(n => n.relationships.some(r => r.target_id === query.related_to));
    }
    if (query.limit) results = results.slice(0, query.limit);
    return results;
  }

  // ── Relationships ──

  addRelationship(sourceId: string, rel: KnowledgeRelationship): boolean {
    const node = this.nodes.get(sourceId);
    if (!node) return false;
    node.relationships.push(rel);
    node.updated_at = new Date().toISOString();
    return true;
  }

  getRelatedNodes(nodeId: string, relationshipType?: KnowledgeRelationship['relationship_type']): KnowledgeNode[] {
    const node = this.nodes.get(nodeId);
    if (!node) return [];
    const rels = relationshipType ? node.relationships.filter(r => r.relationship_type === relationshipType) : node.relationships;
    return rels.map(r => this.nodes.get(r.target_id)).filter((n): n is KnowledgeNode => n !== undefined);
  }

  getDependencyChain(nodeId: string, maxDepth: number = 5): string[] {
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

  findAlternatives(nodeId: string): KnowledgeNode[] {
    const node = this.nodes.get(nodeId);
    if (!node) return [];
    return this.query({ category: node.category }).filter(n =>
      n.node_id !== nodeId &&
      (n.relationships.some(r => r.target_id === nodeId && r.relationship_type === 'is_alternative_to') ||
       n.tags.some(t => node.tags.includes(t)))
    );
  }

  // ── Bulk Import ──

  importFromSchema(category: KnowledgeCategory, items: Array<{ name: string; version: string; description: string; properties: Record<string, unknown>; tags?: string[] }>): KnowledgeNode[] {
    return items.map(item => {
      const existing = this.findByName(item.name);
      if (existing) {
        existing.version = item.version;
        existing.properties = { ...existing.properties, ...item.properties };
        existing.updated_at = new Date().toISOString();
        return existing;
      }
      return this.addNode({
        name: item.name, category, description: item.description,
        version: item.version, confidence: 1.0, properties: item.properties,
        tags: item.tags ?? [], url: item.properties.url as string,
        deprecated: false,
      });
    });
  }

  // ── Stats & Rendering ──

  getStats() {
    const byCategory: Record<string, number> = {};
    for (const n of this.nodes.values()) byCategory[n.category] = (byCategory[n.category] ?? 0) + 1;
    let totalRels = 0;
    for (const n of this.nodes.values()) totalRels += n.relationships.length;
    return {
      total_nodes: this.nodes.size, total_relationships: totalRels,
      by_category: byCategory, indexed_names: this.indexByName.size,
      indexed_tags: this.indexByTag.size,
    };
  }

  renderNode(nodeId: string): string {
    const n = this.nodes.get(nodeId);
    if (!n) return 'Node not found';
    let r = `\n── ${n.name} [${n.category}] ──\n`;
    r += `${n.description}\n`;
    if (n.version) r += `Version: ${n.version}\n`;
    if (n.url) r += `URL: ${n.url}\n`;
    r += `Confidence: ${(n.confidence * 100).toFixed(0)}%\n`;
    r += `Tags: ${n.tags.join(', ')}\n`;
    if (n.relationships.length > 0) {
      r += `Relationships (${n.relationships.length}):\n`;
      for (const rel of n.relationships.slice(0, 10)) {
        const target = this.nodes.get(rel.target_id);
        r += `  → ${rel.relationship_type}: ${target?.name ?? rel.target_id}\n`;
      }
    }
    if (n.provenance.length > 0) {
      r += `Provenance (${n.provenance.length} sources)\n`;
    }
    if (n.deprecated) r += '⚠ DEPRECATED\n';
    if (n.superseded_by) {
      const sup = this.nodes.get(n.superseded_by);
      r += `Superseded by: ${sup?.name ?? n.superseded_by}\n`;
    }
    return r;
  }

  search(query: string): KnowledgeNode[] {
    const q = query.toLowerCase();
    return Array.from(this.nodes.values()).filter(n =>
      n.name.toLowerCase().includes(q) ||
      n.description.toLowerCase().includes(q) ||
      n.tags.some(t => t.toLowerCase().includes(q))
    );
  }

  private indexTags(node: KnowledgeNode): void {
    for (const tag of node.tags) {
      const set = this.indexByTag.get(tag) ?? new Set();
      set.add(node.node_id);
      this.indexByTag.set(tag, set);
    }
  }
}
