/**
 * GSPL WORLD MODEL EVOLUTION — AUTOMATIC KNOWLEDGE GROWTH (STAGE 7)
 * ==================================================================
 * The World Model should evolve automatically. This engine handles:
 *
 * Discovery:
 *   - New patterns from completed engineering sessions
 *   - New abstractions from recurring structures
 *   - Recurring architecture patterns across projects
 *   - Common workflows that succeed vs. fail
 *   - Engineering heuristics from outcome analysis
 *   - Cross-project knowledge synthesis
 *   - Organization knowledge from team patterns
 *
 * Evolution:
 *   - Generate new knowledge automatically from evidence
 *   - Connect related concepts through graph traversal
 *   - Retire obsolete knowledge based on new evidence
 *   - Score confidence through Bayesian updating
 *   - Merge redundant knowledge nodes
 *   - Extract principles from multiple observations
 *   - Generate engineering wisdom from aggregated experience
 */

import { generateUUID } from '@genesis/core-types';
import type { WorldModelEngine, IWorldModelEngine } from '@genesis/world-model';
import type { MemoryEngine, EngineeringMemory } from '@genesis/memory-engine';

// ═══════════════ EVOLUTION TYPES ═══════════════

export interface PatternDiscovery {
  discovery_id: string;
  pattern_name: string;
  pattern_type: 'architecture' | 'workflow' | 'refactoring' | 'testing' | 'deployment' | 'debugging' | 'code_organization' | 'dependency_management' | 'error_handling' | 'performance';
  description: string;
  evidence: PatternEvidence[];
  frequency: number; // How many times observed
  confidence: number; // Bayesian confidence
  supporting_sessions: string[];
  contradicting_sessions: string[];
  abstraction_level: 'concrete' | 'pattern' | 'principle' | 'heuristic';
  domain: string;
  prerequisites: string[];
  applicability: string[];
  discovered_at: string;
  updated_at: string;
}

export interface PatternEvidence {
  session_id: string;
  outcome: 'success' | 'partial_success' | 'failure';
  context: Record<string, unknown>;
  notes: string;
  timestamp: string;
}

export interface AbstractionDiscovery {
  abstraction_id: string;
  name: string;
  description: string;
  source_patterns: string[]; // discovery_ids that led to this abstraction
  level: number; // 0 = concrete, 1 = pattern, 2 = principle, 3 = meta-principle
  confidence: number;
  examples: string[];
  counterexamples: string[];
  formalized: boolean;
  created_at: string;
}

export interface KnowledgeEvolutionEvent {
  event_id: string;
  event_type: 'discovery' | 'connection' | 'retirement' | 'confidence_update' | 'merge' | 'abstraction';
  description: string;
  affected_nodes: string[];
  before_state?: Record<string, unknown>;
  after_state?: Record<string, unknown>;
  confidence_delta?: number;
  timestamp: string;
  session_id?: string;
}

export interface EvolutionStats {
  discoveries_made: number;
  connections_created: number;
  nodes_retired: number;
  concepts_abstracted: number;
  confidence_updates: number;
  merges_performed: number;
  total_evolution_events: number;
  average_pattern_confidence: number;
  total_patterns: number;
  total_abstractions: number;
}

export interface EvolutionConfig {
  min_evidence_for_discovery: number;
  min_confidence_for_promotion: number;
  max_confidence_loss_for_retention: number;
  auto_connect_similar: boolean;
  auto_retire_stale: boolean;
  abstraction_threshold: number;
  min_observations_for_heuristic: number;
  max_evolution_events_per_session: number;
}

export const DEFAULT_EVOLUTION_CONFIG: EvolutionConfig = {
  min_evidence_for_discovery: 2,
  min_confidence_for_promotion: 0.7,
  max_confidence_loss_for_retention: 0.15,
  auto_connect_similar: true,
  auto_retire_stale: false,
  abstraction_threshold: 3,
  min_observations_for_heuristic: 5,
  max_evolution_events_per_session: 20,
};

// ═══════════════ WORLD MODEL EVOLUTION ENGINE ═══════════════

export interface IWorldModelEvolution {
  readonly engine_name: string;

  configure(config: Partial<EvolutionConfig>): void;

  // Pattern Discovery
  discoverPatterns(sessionMemories: EngineeringMemory[]): PatternDiscovery[];
  getPatterns(patternType?: PatternDiscovery['pattern_type']): PatternDiscovery[];
  getPatternById(id: string): PatternDiscovery | undefined;

  // Abstraction
  generateAbstractions(): AbstractionDiscovery[];
  promoteToPrinciple(patternId: string): AbstractionDiscovery | null;
  formalizeAbstraction(abstractionId: string): boolean;

  // Knowledge Evolution
  connectRelatedKnowledge(): number;
  retireObsoleteKnowledge(): string[];
  updateConfidence(nodeId: string, observedOutcome: 'success' | 'failure'): number;
  mergeRedundantNodes(): number;
  extractPrinciplesFromSession(sessionMemories: EngineeringMemory[]): string[];

  // Evolution events
  getEvolutionHistory(limit?: number): KnowledgeEvolutionEvent[];

  // Stats
  getStats(): EvolutionStats;
}

export class WorldModelEvolutionEngine implements IWorldModelEvolution {
  readonly engine_name = 'worldModelEvolution';
  private config: EvolutionConfig = { ...DEFAULT_EVOLUTION_CONFIG };
  private patterns: PatternDiscovery[] = [];
  private abstractions: AbstractionDiscovery[] = [];
  private evolutionEvents: KnowledgeEvolutionEvent[] = [];

  constructor(
    private worldModel: IWorldModelEngine,
    private memoryEngine: MemoryEngine
  ) {}

  configure(config: Partial<EvolutionConfig>): void {
    Object.assign(this.config, config);
  }

  // ── PATTERN DISCOVERY ──

  discoverPatterns(sessionMemories: EngineeringMemory[]): PatternDiscovery[] {
    const discovered: PatternDiscovery[] = [];

    // Analyze memories for recurring patterns
    const categoryGroups = this.groupByCategory(sessionMemories);

    for (const [category, memories] of categoryGroups) {
      if (memories.length >= this.config.min_evidence_for_discovery) {
        const pattern = this.extractPattern(category, memories);
        if (pattern) {
          // Check if this pattern already exists
          const existing = this.patterns.find(p => p.pattern_name === pattern.pattern_name);
          if (existing) {
            existing.evidence.push(...pattern.evidence);
            existing.frequency += pattern.frequency;
            existing.updated_at = new Date().toISOString();
            this.updatePatternConfidence(existing);
            this.recordEvolutionEvent({
              event_type: 'confidence_update',
              description: `Updated pattern "${existing.pattern_name}" with new evidence`,
              affected_nodes: [existing.discovery_id],
              confidence_delta: existing.confidence,
            });
          } else {
            this.patterns.push(pattern);
            discovered.push(pattern);
            this.recordEvolutionEvent({
              event_type: 'discovery',
              description: `Discovered new pattern: "${pattern.pattern_name}"`,
              affected_nodes: [pattern.discovery_id],
              after_state: { pattern_name: pattern.pattern_name, confidence: pattern.confidence },
            });
          }
        }
      }
    }

    // Cross-category connections
    if (this.config.auto_connect_similar) {
      const connected = this.connectRelatedKnowledge();
      if (connected > 0) {
        this.recordEvolutionEvent({
          event_type: 'connection',
          description: `Created ${connected} cross-category connections`,
          affected_nodes: [],
        });
      }
    }

    return discovered;
  }

  getPatterns(patternType?: PatternDiscovery['pattern_type']): PatternDiscovery[] {
    if (!patternType) return [...this.patterns];
    return this.patterns.filter(p => p.pattern_type === patternType);
  }

  getPatternById(id: string): PatternDiscovery | undefined {
    return this.patterns.find(p => p.discovery_id === id);
  }

  // ── ABSTRACTION ──

  generateAbstractions(): AbstractionDiscovery[] {
    const newAbstractions: AbstractionDiscovery[] = [];

    // Cluster patterns by domain and look for higher-level principles
    const domainGroups = new Map<string, PatternDiscovery[]>();
    for (const p of this.patterns) {
      const patterns = domainGroups.get(p.domain) ?? [];
      patterns.push(p);
      domainGroups.set(p.domain, patterns);
    }

    for (const [domain, domainPatterns] of domainGroups) {
      if (domainPatterns.length >= this.config.abstraction_threshold) {
        const existing = this.abstractions.find(a =>
          a.source_patterns.some(sp => domainPatterns.find(dp => dp.discovery_id === sp))
        );
        if (!existing) {
          const abstraction = this.createAbstraction(domain, domainPatterns);
          this.abstractions.push(abstraction);
          newAbstractions.push(abstraction);
          this.recordEvolutionEvent({
            event_type: 'abstraction',
            description: `Generated abstraction "${abstraction.name}" for domain "${domain}"`,
            affected_nodes: abstraction.source_patterns,
            after_state: { abstraction_name: abstraction.name, level: abstraction.level },
          });
        }
      }
    }

    return newAbstractions;
  }

  promoteToPrinciple(patternId: string): AbstractionDiscovery | null {
    const pattern = this.getPatternById(patternId);
    if (!pattern) return null;
    if (pattern.confidence < this.config.min_confidence_for_promotion) return null;

    const principle = this.createAbstraction(pattern.domain, [pattern], 2);
    this.abstractions.push(principle);

    this.recordEvolutionEvent({
      event_type: 'abstraction',
      description: `Promoted pattern "${pattern.pattern_name}" to principle`,
      affected_nodes: [patternId, principle.abstraction_id],
    });

    return principle;
  }

  formalizeAbstraction(abstractionId: string): boolean {
    const abstraction = this.abstractions.find(a => a.abstraction_id === abstractionId);
    if (!abstraction) return false;
    abstraction.formalized = true;
    return true;
  }

  // ── KNOWLEDGE EVOLUTION ──

  connectRelatedKnowledge(): number {
    let connections = 0;

    for (let i = 0; i < this.patterns.length; i++) {
      for (let j = i + 1; j < this.patterns.length; j++) {
        const a = this.patterns[i]!;
        const b = this.patterns[j]!;

        // Compute similarity
        const tagOverlap = a.applicability.filter(t => b.applicability.includes(t)).length;
        const domainMatch = a.domain === b.domain ? 3 : 0;
        const typeMatch = a.pattern_type === b.pattern_type ? 2 : 0;

        if (tagOverlap + domainMatch + typeMatch >= 3) {
          // They're related! Add cross-references between patterns
          if (!a.supporting_sessions.some(s => b.supporting_sessions.includes(s))) {
            // Link the patterns by sharing evidence context
            a.prerequisites.push(b.discovery_id);
            b.prerequisites.push(a.discovery_id);
            connections++;
            this.recordEvolutionEvent({
              event_type: 'connection',
              description: `Connected pattern "${a.pattern_name}" ↔ "${b.pattern_name}"`,
              affected_nodes: [a.discovery_id, b.discovery_id],
            });
          }
        }
      }
    }

    return connections;
  }

  retireObsoleteKnowledge(): string[] {
    const retired: string[] = [];
    const now = new Date();

    for (const pattern of this.patterns) {
      const age = now.getTime() - new Date(pattern.updated_at).getTime();
      const ageDays = age / (1000 * 60 * 60 * 24);

      // Retire if: very old (> 90 days), very low confidence, and no recent evidence
      if (ageDays > 90 && pattern.confidence < 0.2 && pattern.evidence.length <= 1) {
        retired.push(pattern.discovery_id);
        this.recordEvolutionEvent({
          event_type: 'retirement',
          description: `Retired obsolete pattern "${pattern.pattern_name}" (age: ${Math.round(ageDays)}d, confidence: ${(pattern.confidence * 100).toFixed(0)}%)`,
          affected_nodes: [pattern.discovery_id],
          before_state: { pattern_name: pattern.pattern_name, confidence: pattern.confidence },
        });
      }
    }

    this.patterns = this.patterns.filter(p => !retired.includes(p.discovery_id));
    return retired;
  }

  updateConfidence(nodeId: string, observedOutcome: 'success' | 'failure'): number {
    const pattern = this.getPatternById(nodeId);
    if (!pattern) return 0;

    // Bayesian confidence update
    const prior = pattern.confidence;
    const likelihoodSuccess = 0.8; // P(observation | pattern is good)
    const likelihoodFailure = 0.2; // P(observation | pattern is bad)

    let posterior: number;
    if (observedOutcome === 'success') {
      posterior = (prior * likelihoodSuccess) / (prior * likelihoodSuccess + (1 - prior) * likelihoodFailure);
    } else {
      posterior = (prior * (1 - likelihoodSuccess)) / (prior * (1 - likelihoodSuccess) + (1 - prior) * (1 - likelihoodFailure));
    }

    const newConfidence = Math.max(0.01, Math.min(0.99, posterior));
    const delta = newConfidence - prior;

    pattern.confidence = newConfidence;
    pattern.updated_at = new Date().toISOString();

    if (observedOutcome === 'success') {
      pattern.supporting_sessions.push(nodeId);
    } else {
      pattern.contradicting_sessions.push(nodeId);
    }

    this.recordEvolutionEvent({
      event_type: 'confidence_update',
      description: `Pattern "${pattern.pattern_name}" confidence updated: ${(prior * 100).toFixed(0)}% → ${(newConfidence * 100).toFixed(0)}% (${observedOutcome})`,
      affected_nodes: [nodeId],
      confidence_delta: delta,
    });

    return newConfidence;
  }

  mergeRedundantNodes(): number {
    let merges = 0;
    const merged = new Set<string>();

    for (let i = 0; i < this.patterns.length; i++) {
      if (merged.has(this.patterns[i]!.discovery_id)) continue;
      for (let j = i + 1; j < this.patterns.length; j++) {
        if (merged.has(this.patterns[j]!.discovery_id)) continue;
        const a = this.patterns[i]!;
        const b = this.patterns[j]!;

        // Merge if very similar
        const nameSimilar = this.jaccardSimilarity(
          a.pattern_name.toLowerCase().split(/\s+/),
          b.pattern_name.toLowerCase().split(/\s+/)
        );
        const descSimilar = this.jaccardSimilarity(
          a.description.toLowerCase().split(/\s+/),
          b.description.toLowerCase().split(/\s+/)
        );

        if (nameSimilar > 0.6 || (nameSimilar > 0.4 && descSimilar > 0.5 && a.pattern_type === b.pattern_type)) {
          // Merge b into a
          a.evidence.push(...b.evidence);
          a.supporting_sessions.push(...b.supporting_sessions);
          a.contradicting_sessions.push(...b.contradicting_sessions);
          a.frequency += b.frequency;
          this.updatePatternConfidence(a);
          a.updated_at = new Date().toISOString();
          merged.add(b.discovery_id);
          merges++;

          this.recordEvolutionEvent({
            event_type: 'merge',
            description: `Merged "${b.pattern_name}" into "${a.pattern_name}"`,
            affected_nodes: [a.discovery_id, b.discovery_id],
          });
        }
      }
    }

    this.patterns = this.patterns.filter(p => !merged.has(p.discovery_id));
    return merges;
  }

  extractPrinciplesFromSession(sessionMemories: EngineeringMemory[]): string[] {
    const principles: string[] = [];

    const successes = sessionMemories.filter(m => m.category === 'success' || m.category === 'lesson_learned');
    const failures = sessionMemories.filter(m => m.category === 'failure' || m.category === 'anti_pattern');

    // Extract principles from successes
    for (const success of successes) {
      const words = success.content.split(/\s+/);
      if (words.length > 10) {
        // Look for imperative statements, patterns like "always", "never", "should"
        const principle = `From success: ${success.title} → ${success.content.slice(0, 200)}`;
        principles.push(principle);

        // Store in memory
        this.memoryEngine.store({
          category: 'best_practice',
          title: `Principle: ${success.title}`,
          content: success.content,
          tags: ['principle', 'extracted', ...success.tags],
          related_object_ids: success.related_object_ids,
          confidence: success.confidence,
          source: 'reflection',
          evidence: [success.memory_id],
          applicability: success.applicability,
          priority: 'medium',
          metadata: { extracted_from: success.memory_id },
        });
      }
    }

    // Extract anti-patterns from failures
    for (const failure of failures) {
      const principle = `From failure: ${failure.title} → AVOID: ${failure.content.slice(0, 200)}`;
      principles.push(principle);

      this.memoryEngine.store({
        category: 'anti_pattern',
        title: `Anti-pattern: ${failure.title}`,
        content: failure.content,
        tags: ['anti-pattern', 'extracted', ...failure.tags],
        related_object_ids: failure.related_object_ids,
        confidence: failure.confidence,
        source: 'reflection',
        evidence: [failure.memory_id],
        applicability: failure.applicability,
        priority: 'high',
        metadata: { extracted_from: failure.memory_id },
      });
    }

    return principles;
  }

  // ── EVENTS ──

  getEvolutionHistory(limit: number = 50): KnowledgeEvolutionEvent[] {
    return this.evolutionEvents.slice(-limit).reverse();
  }

  // ── STATS ──

  getStats(): EvolutionStats {
    const avgConf = this.patterns.length > 0
      ? this.patterns.reduce((s, p) => s + p.confidence, 0) / this.patterns.length
      : 0;

    return {
      discoveries_made: this.evolutionEvents.filter(e => e.event_type === 'discovery').length,
      connections_created: this.evolutionEvents.filter(e => e.event_type === 'connection').length,
      nodes_retired: this.evolutionEvents.filter(e => e.event_type === 'retirement').length,
      concepts_abstracted: this.evolutionEvents.filter(e => e.event_type === 'abstraction').length,
      confidence_updates: this.evolutionEvents.filter(e => e.event_type === 'confidence_update').length,
      merges_performed: this.evolutionEvents.filter(e => e.event_type === 'merge').length,
      total_evolution_events: this.evolutionEvents.length,
      average_pattern_confidence: Math.round(avgConf * 1000) / 1000,
      total_patterns: this.patterns.length,
      total_abstractions: this.abstractions.length,
    };
  }

  // ── PRIVATE HELPERS ──

  private groupByCategory(memories: EngineeringMemory[]): Map<EngineeringMemory['category'], EngineeringMemory[]> {
    const groups = new Map<EngineeringMemory['category'], EngineeringMemory[]>();
    for (const m of memories) {
      const group = groups.get(m.category) ?? [];
      group.push(m);
      groups.set(m.category, group);
    }
    return groups;
  }

  private extractPattern(category: EngineeringMemory['category'], memories: EngineeringMemory[]): PatternDiscovery | null {
    if (memories.length === 0) return null;

    // Map memory categories to pattern types
    const categoryToType: Partial<Record<EngineeringMemory['category'], PatternDiscovery['pattern_type']>> = {
      architectural_reasoning: 'architecture',
      pattern: 'code_organization',
      anti_pattern: 'error_handling',
      benchmark: 'performance',
      refactoring: 'refactoring',
      performance_insight: 'performance',
      best_practice: 'code_organization',
      workaround: 'debugging',
    };

    const patternType = categoryToType[category] ?? 'code_organization';

    // Extract common themes from memory titles
    const titles = memories.map(m => m.title);
    const commonWords = this.extractCommonWords(titles);
    const patternName = commonWords.length > 0
      ? `${category.replace(/_/g, ' ')}: ${commonWords.slice(0, 3).join(' ')}`
      : `${category.replace(/_/g, ' ')} pattern`;

    const evidence: PatternEvidence[] = memories.map(m => ({
      session_id: m.memory_id,
      outcome: m.category === 'failure' || m.category === 'anti_pattern' ? 'failure' : 'success',
      context: { tags: m.tags, confidence: m.confidence },
      notes: m.content.slice(0, 300),
      timestamp: m.created_at,
    }));

    const successCount = evidence.filter(e => e.outcome === 'success').length;
    const initialConfidence = 0.3 + (successCount / Math.max(evidence.length, 1)) * 0.4;

    return {
      discovery_id: `patt_${generateUUID()}`,
      pattern_name: patternName,
      pattern_type: patternType,
      description: memories[0]?.content.slice(0, 500) ?? '',
      evidence,
      frequency: memories.length,
      confidence: Math.min(0.9, initialConfidence),
      supporting_sessions: evidence.filter(e => e.outcome === 'success').map(e => e.session_id),
      contradicting_sessions: evidence.filter(e => e.outcome === 'failure').map(e => e.session_id),
      abstraction_level: memories.length >= this.config.min_observations_for_heuristic ? 'heuristic' : 'pattern',
      domain: this.deriveDomain(memories),
      prerequisites: [],
      applicability: memories.flatMap(m => m.tags),
      discovered_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }

  private extractCommonWords(strings: string[]): string[] {
    const wordFreq = new Map<string, number>();
    const stopWords = new Set(['the', 'a', 'an', 'in', 'on', 'of', 'to', 'for', 'and', 'or', 'is', 'are', 'was', 'with', 'from']);

    for (const s of strings) {
      const seen = new Set<string>();
      for (const word of s.toLowerCase().split(/\s+/)) {
        if (word.length > 3 && !stopWords.has(word) && !seen.has(word)) {
          wordFreq.set(word, (wordFreq.get(word) ?? 0) + 1);
          seen.add(word);
        }
      }
    }

    return Array.from(wordFreq.entries())
      .filter(([_, count]) => count >= 2)
      .sort(([_, a], [__, b]) => b - a)
      .map(([word]) => word)
      .slice(0, 10);
  }

  private createAbstraction(domain: string, patterns: PatternDiscovery[], level: number = 1): AbstractionDiscovery {
    const patternNames = patterns.map(p => p.pattern_name).join(', ');
    const avgConf = patterns.reduce((s, p) => s + p.confidence, 0) / patterns.length;

    return {
      abstraction_id: `abs_${generateUUID()}`,
      name: `${domain} abstraction: ${patterns.length} patterns`,
      description: `Abstraction derived from patterns: ${patternNames}`,
      source_patterns: patterns.map(p => p.discovery_id),
      level,
      confidence: avgConf,
      examples: patterns.flatMap(p => p.evidence.filter(e => e.outcome === 'success').map(e => e.notes.slice(0, 100))),
      counterexamples: patterns.flatMap(p => p.evidence.filter(e => e.outcome === 'failure').map(e => e.notes.slice(0, 100))),
      formalized: false,
      created_at: new Date().toISOString(),
    };
  }

  private updatePatternConfidence(pattern: PatternDiscovery): void {
    const total = pattern.evidence.length;
    if (total === 0) return;

    const successes = pattern.evidence.filter(e => e.outcome === 'success').length;
    // Bayesian with Beta(1,1) prior
    pattern.confidence = (successes + 1) / (total + 2);
  }

  private recordEvolutionEvent(event: Omit<KnowledgeEvolutionEvent, 'event_id' | 'timestamp'>): void {
    this.evolutionEvents.push({
      event_id: `evol_${generateUUID()}`,
      timestamp: new Date().toISOString(),
      ...event,
    });
  }

  private deriveDomain(memories: EngineeringMemory[]): string {
    const domainMap: Record<string, string> = {
      architectural_reasoning: 'architecture',
      design_decision: 'architecture',
      pattern: 'code_organization',
      anti_pattern: 'code_organization',
      benchmark: 'performance',
      refactoring: 'refactoring',
      performance_insight: 'performance',
      best_practice: 'engineering',
      security_knowledge: 'security',
      gotcha: 'debugging',
      optimization: 'performance',
      workaround: 'debugging',
      failure: 'engineering',
      success: 'engineering',
      lesson_learned: 'engineering',
      research_finding: 'research',
    };
    const categories = new Set(memories.map(m => domainMap[m.category] ?? 'engineering'));
    return Array.from(categories).sort().join('/') || 'engineering';
  }

  private jaccardSimilarity(a: string[], b: string[]): number {
    const setA = new Set(a);
    const setB = new Set(b);
    let intersection = 0;
    for (const item of setA) if (setB.has(item)) intersection++;
    const union = setA.size + setB.size - intersection;
    return union > 0 ? intersection / union : 0;
  }
}
