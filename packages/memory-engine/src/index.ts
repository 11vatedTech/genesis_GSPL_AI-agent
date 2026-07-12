/**
 * GSPL MEMORY ENGINE — PERSISTENT ENGINEERING MEMORY
 * ====================================================
 * Engineering memory that outlives conversations. Stores architectural
 * reasoning, research, benchmarks, refactorings, failures, successes,
 * patterns, and lessons learned. Searchable through GSPL structure.
 */
import { generateUUID, createGSPLObjectId } from '@genesis/core-types';
import type { GSPLObjectId, ConfidenceLevel } from '@genesis/core-types';
import type { WorldModelEngine } from '@genesis/world-model';

export interface EngineeringMemory {
  memory_id: string;
  category: MemoryCategory;
  title: string;
  content: string;
  tags: string[];
  related_object_ids: GSPLObjectId[];
  confidence: ConfidenceLevel;
  source: MemorySource;
  evidence: string[];
  applicability: string[];
  expiration?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  retrieval_count: number;
  usefulness_score: number;
  created_at: string;
  last_retrieved_at?: string;
  last_updated_at: string;
  metadata: Record<string, unknown>;
}

export type MemoryCategory =
  | 'architectural_reasoning' | 'design_decision' | 'pattern'
  | 'anti_pattern' | 'benchmark' | 'refactoring'
  | 'failure' | 'success' | 'lesson_learned'
  | 'research_finding' | 'performance_insight'
  | 'security_knowledge' | 'best_practice'
  | 'gotcha' | 'optimization' | 'workaround';

export type MemorySource =
  | 'reflection' | 'decision' | 'execution' | 'research'
  | 'observation' | 'benchmark' | 'review' | 'user';

export interface MemoryQuery {
  category?: MemoryCategory;
  tags?: string[];
  related_object_id?: GSPLObjectId;
  min_confidence?: ConfidenceLevel;
  source?: MemorySource;
  text_search?: string;
  sort_by?: 'relevance' | 'recency' | 'usefulness';
  limit?: number;
}

export interface IMemoryEngine {
  readonly engine_name: string;
  store(memory: Omit<EngineeringMemory, 'memory_id' | 'retrieval_count' | 'usefulness_score' | 'created_at' | 'last_updated_at'>): EngineeringMemory;
  query(query: MemoryQuery): EngineeringMemory[];
  getMemory(memoryId: string): EngineeringMemory | undefined;
  markUseful(memoryId: string, increment?: number): boolean;
  getLessonsLearned(category?: MemoryCategory): EngineeringMemory[];
  getPatterns(): EngineeringMemory[];
  getArchitecturalKnowledge(): EngineeringMemory[];
  getRecent(count?: number): EngineeringMemory[];
  getTopUseful(count?: number): EngineeringMemory[];
  findSimilar(memoryId: string, limit?: number): EngineeringMemory[];
  getStats(): Record<string, unknown>;
}

export class MemoryEngine implements IMemoryEngine {
  readonly engine_name = 'memory';
  private memories: EngineeringMemory[] = [];
  private index: Map<string, Set<number>> = new Map(); // tag/word → memory indices

  constructor(private worldModel: WorldModelEngine) {}

  store(memory: Omit<EngineeringMemory, 'memory_id' | 'retrieval_count' | 'usefulness_score' | 'created_at' | 'last_updated_at'>): EngineeringMemory {
    const now = new Date().toISOString();
    const m: EngineeringMemory = {
      memory_id: `mem_${generateUUID()}`,
      retrieval_count: 0,
      usefulness_score: 0,
      created_at: now,
      last_updated_at: now,
      ...memory,
    };
    this.memories.push(m);
    const idx = this.memories.length - 1;
    // Index
    for (const tag of m.tags) this.addToIndex(tag.toLowerCase(), idx);
    for (const word of m.title.toLowerCase().split(/\s+/)) this.addToIndex(word, idx);
    for (const word of m.content.toLowerCase().split(/\s+/).slice(0, 50)) this.addToIndex(word, idx);
    // Sync to World Model
    for (const objId of m.related_object_ids) {
      const obj = this.worldModel.getObject(objId);
      if (obj) {
        obj.learning_history.push(`Memory stored: ${m.title}`);
        obj.knowledge_links.push(m.memory_id);
      }
    }
    return m;
  }

  query(query: MemoryQuery): EngineeringMemory[] {
    let results = [...this.memories];
    if (query.category) results = results.filter(m => m.category === query.category);
    if (query.tags && query.tags.length) results = results.filter(m => query.tags!.some(t => m.tags.includes(t)));
    if (query.related_object_id) results = results.filter(m => m.related_object_ids.includes(query.related_object_id!));
    if (query.min_confidence !== undefined) results = results.filter(m => m.confidence >= query.min_confidence!);
    if (query.source) results = results.filter(m => m.source === query.source);
    if (query.text_search) {
      const terms = query.text_search.toLowerCase().split(/\s+/);
      results = results.filter(m => {
        const searchable = `${m.title} ${m.content} ${m.tags.join(' ')}`.toLowerCase();
        return terms.every(t => searchable.includes(t));
      });
    }
    // Sort
    if (query.sort_by === 'recency') results.sort((a, b) => b.created_at.localeCompare(a.created_at));
    else if (query.sort_by === 'usefulness') results.sort((a, b) => b.usefulness_score - a.usefulness_score);
    else results.sort((a, b) => {
      // Relevance: tag match count + content score
      const aScore = query.tags ? query.tags.filter(t => a.tags.includes(t)).length : 0;
      const bScore = query.tags ? query.tags.filter(t => b.tags.includes(t)).length : 0;
      return bScore - aScore;
    });
    if (query.limit) results = results.slice(0, query.limit);
    // Increment retrieval counts
    for (const m of results) {
      m.retrieval_count++;
      m.last_retrieved_at = new Date().toISOString();
    }
    return results;
  }

  getMemory(memoryId: string): EngineeringMemory | undefined {
    const m = this.memories.find(mm => mm.memory_id === memoryId);
    if (m) {
      m.retrieval_count++;
      m.last_retrieved_at = new Date().toISOString();
    }
    return m;
  }

  markUseful(memoryId: string, increment: number = 1): boolean {
    const m = this.memories.find(mm => mm.memory_id === memoryId);
    if (!m) return false;
    m.usefulness_score += increment;
    m.last_updated_at = new Date().toISOString();
    return true;
  }

  getLessonsLearned(category?: MemoryCategory): EngineeringMemory[] {
    return this.memories.filter(m =>
      (!category || m.category === category) &&
      (m.category === 'lesson_learned' || m.category === 'failure' || m.category === 'gotcha')
    );
  }

  getPatterns(): EngineeringMemory[] {
    return this.memories.filter(m => m.category === 'pattern' || m.category === 'anti_pattern' || m.category === 'best_practice');
  }

  getArchitecturalKnowledge(): EngineeringMemory[] {
    return this.memories.filter(m => m.category === 'architectural_reasoning' || m.category === 'design_decision');
  }

  getRecent(count: number = 10): EngineeringMemory[] {
    return [...this.memories].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, count);
  }

  getTopUseful(count: number = 10): EngineeringMemory[] {
    return [...this.memories].sort((a, b) => b.usefulness_score - a.usefulness_score).slice(0, count);
  }

  getStats() {
    const byCategory: Record<string, number> = {};
    const bySource: Record<string, number> = {};
    for (const m of this.memories) {
      byCategory[m.category] = (byCategory[m.category] ?? 0) + 1;
      bySource[m.source] = (bySource[m.source] ?? 0) + 1;
    }
    return {
      total_memories: this.memories.length,
      total_retrievals: this.memories.reduce((s, m) => s + m.retrieval_count, 0),
      avg_usefulness: this.memories.length > 0
        ? Math.round(this.memories.reduce((s, m) => s + m.usefulness_score, 0) / this.memories.length * 10) / 10 : 0,
      by_category: byCategory,
      by_source: bySource,
      index_size: this.index.size,
    };
  }

  findSimilar(memoryId: string, limit: number = 5): EngineeringMemory[] {
    const m = this.memories.find(mm => mm.memory_id === memoryId);
    if (!m) return [];
    return this.memories
      .filter(mm => mm.memory_id !== memoryId)
      .map(mm => ({
        memory: mm,
        score: mm.tags.filter(t => m.tags.includes(t)).length +
          (mm.category === m.category ? 2 : 0) +
          (mm.source === m.source ? 1 : 0),
      }))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(r => r.memory);
  }

  private addToIndex(key: string, idx: number): void {
    const set = this.index.get(key) ?? new Set();
    set.add(idx);
    this.index.set(key, set);
  }
}
