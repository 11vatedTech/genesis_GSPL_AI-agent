/**
 * GSPL DECISION ENGINE — ENGINEERING DECISIONS AS FIRST-CLASS OBJECTS
 * ===================================================================
 *
 * Every engineering decision becomes a first-class GSPL object with full
 * lifecycle management: proposal → evaluation → commitment → outcome → review.
 *
 * Architecture Decision Records (ADRs) are generated automatically from every
 * significant decision. Decisions form a traversable graph linked to the objects
 * they affect.
 *
 * GSPL-004: Everything is explainable.
 * GSPL-009: Everything learns.
 */
import type { GSPLObjectId, DecisionRecord, ConfidenceLevel } from '@genesis/core-types';
import type { WorldModelEngine } from '@genesis/world-model';

// ─── DECISION LIFECYCLE ──────────────────────────────────────────────────

export type DecisionPhase =
  | 'identified'     // Problem recognized
  | 'analyzed'       // Context gathered, alternatives explored
  | 'evaluating'     // Tradeoffs being assessed
  | 'decided'        // Choice made, rationale documented
  | 'committed'      // Decision applied to the system
  | 'validated'      // Outcomes measured against predictions
  | 'reviewed'       // Post-hoc review completed, lessons extracted
  | 'superseded';    // Replaced by a better decision

export type DecisionCategory =
  | 'architecture' | 'technology' | 'design_pattern'
  | 'performance' | 'security' | 'testing'
  | 'deployment' | 'dependency' | 'api_design'
  | 'data_model' | 'refactoring' | 'process';

export interface DecisionObject {
  decision_id: string;
  title: string;
  category: DecisionCategory;
  phase: DecisionPhase;
  problem_statement: string;
  goal: string;
  context: string[];
  constraints: string[];
  alternatives: Alternative[];
  chosen_alternative_index: number;
  evidence: string[];
  tradeoffs: string[];
  risk_assessment: RiskAssessment;
  confidence: ConfidenceLevel;
  affected_object_ids: GSPLObjectId[];
  related_decision_ids: string[];
  committed_at?: string;
  committed_by?: string;
  expected_outcomes: string[];
  actual_outcomes: OutcomeRecord[];
  lessons_learned: string[];
  review_schedule?: string;
  superseded_by?: string;
  adr_path?: string;
  created_at: string;
  updated_at: string;
}

export interface Alternative {
  name: string;
  description: string;
  pros: string[];
  cons: string[];
  estimated_effort: 'low' | 'medium' | 'high' | 'extreme';
  estimated_risk: 'low' | 'medium' | 'high' | 'critical';
  compatibility_score: number; // 0-1
  rejected_reason?: string;
}

export interface RiskAssessment {
  overall_risk: 'low' | 'medium' | 'high' | 'critical';
  risks: RiskItem[];
  mitigation_strategy: string;
  fallback_plan: string;
}

export interface RiskItem {
  description: string;
  probability: number; // 0-1
  impact: 'low' | 'medium' | 'high' | 'critical';
  mitigation: string;
  trigger: string;
}

export interface OutcomeRecord {
  measured_at: string;
  outcome: string;
  matches_expectation: boolean;
  evidence: string;
  metric_delta?: Record<string, number>;
}

// ─── ARCHITECTURE DECISION RECORD (ADR) ────────────────────────────────────

export interface ADR {
  adr_number: number;
  title: string;
  status: 'proposed' | 'accepted' | 'deprecated' | 'superseded';
  context: string;
  decision: string;
  consequences: {
    positive: string[];
    negative: string[];
    risks: string[];
  };
  alternatives: Array<{
    name: string;
    why_rejected: string;
  }>;
  related_adrs: number[];
  created_at: string;
  superseded_by_adr?: number;
}

// ─── DECISION ENGINE ──────────────────────────────────────────────────────

export interface IDecisionEngine {
  readonly engine_name: string;
  createDecision(params: { title: string; category: DecisionCategory; problem: string; goal: string; context?: string[]; constraints?: string[]; affected_object_ids?: GSPLObjectId[] }): DecisionObject;
  addAlternative(decisionId: string, alt: Omit<Alternative, 'compatibility_score' | 'rejected_reason'> & { compatibility_score?: number }): boolean;
  evaluateAlternatives(decisionId: string): { index: number; name: string; score: number }[] | null;
  commitDecision(decisionId: string, chosenIndex: number, params: { evidence: string[]; tradeoffs: string[]; expected_outcomes: string[]; risk_assessment: RiskAssessment; confidence: ConfidenceLevel; committed_by: string }): DecisionObject | null;
  recordOutcome(decisionId: string, outcome: OutcomeRecord): boolean;
  reviewDecision(decisionId: string, lessons: string[]): boolean;
  supersedeDecision(oldDecisionId: string, newDecisionId: string): boolean;
  renderADR(adrNumber: number): string | null;
  renderADRIndex(): string;
  linkDecisions(sourceId: string, targetId: string): void;
  getRelatedDecisions(decisionId: string): DecisionObject[];
  getDecisionsForObject(objectId: GSPLObjectId): DecisionObject[];
  getDecisionsByCategory(category: DecisionCategory): DecisionObject[];
  getDecisionsNeedingReview(): DecisionObject[];
  getDecision(id: string): DecisionObject | undefined;
  getAllDecisions(): DecisionObject[];
  getDecisionCount(): number;
  getADRCount(): number;
  getAllLessons(): Array<{ decision_id: string; title: string; lesson: string }>;
}

export class DecisionEngine implements IDecisionEngine {
  readonly engine_name = 'decisions';
  private decisions: Map<string, DecisionObject> = new Map();
  private adrs: Map<number, ADR> = new Map();
  private decisionGraph: Map<string, Set<string>> = new Map(); // adjacency list
  private adrCounter = 0;

  constructor(private worldModel: WorldModelEngine) {}

  // ── Decision Lifecycle ──

  /** Create a new decision object — the system should call this before any
   *  significant engineering action. */
  createDecision(params: {
    title: string;
    category: DecisionCategory;
    problem: string;
    goal: string;
    context?: string[];
    constraints?: string[];
    affected_object_ids?: GSPLObjectId[];
  }): DecisionObject {
    const now = new Date().toISOString();
    const decision: DecisionObject = {
      decision_id: `decision_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      title: params.title,
      category: params.category,
      phase: 'identified',
      problem_statement: params.problem,
      goal: params.goal,
      context: params.context ?? [],
      constraints: params.constraints ?? [],
      alternatives: [],
      chosen_alternative_index: -1,
      evidence: [],
      tradeoffs: [],
      risk_assessment: {
        overall_risk: 'medium',
        risks: [],
        mitigation_strategy: '',
        fallback_plan: '',
      },
      confidence: 3,
      affected_object_ids: params.affected_object_ids ?? [],
      related_decision_ids: [],
      expected_outcomes: [],
      actual_outcomes: [],
      lessons_learned: [],
      created_at: now,
      updated_at: now,
    };
    this.decisions.set(decision.decision_id, decision);
    this.syncToWorldModel(decision);
    return decision;
  }

  /** Add an alternative to evaluate */
  addAlternative(decisionId: string, alt: Omit<Alternative, 'compatibility_score' | 'rejected_reason'> & { compatibility_score?: number }): boolean {
    const d = this.decisions.get(decisionId);
    if (!d) return false;
    d.alternatives.push({
      ...alt,
      compatibility_score: alt.compatibility_score ?? 0.5,
    });
    d.phase = 'analyzed';
    d.updated_at = new Date().toISOString();
    return true;
  }

  /** Evaluate all alternatives and score them */
  evaluateAlternatives(decisionId: string): { index: number; name: string; score: number }[] | null {
    const d = this.decisions.get(decisionId);
    if (!d || d.alternatives.length === 0) return null;

    const scored = d.alternatives.map((alt, i) => {
      const riskScore = alt.estimated_risk === 'low' ? 1 : alt.estimated_risk === 'medium' ? 0.6 : alt.estimated_risk === 'high' ? 0.3 : 0.1;
      const effortScore = alt.estimated_effort === 'low' ? 1 : alt.estimated_effort === 'medium' ? 0.7 : alt.estimated_effort === 'high' ? 0.4 : 0.2;
      const score = (alt.compatibility_score * 0.4) + (riskScore * 0.35) + (effortScore * 0.25);
      return { index: i, name: alt.name, score: Math.round(score * 100) / 100 };
    });
    scored.sort((a, b) => b.score - a.score);
    d.phase = 'evaluating';
    d.updated_at = new Date().toISOString();
    return scored;
  }

  /** Commit to a chosen alternative */
  commitDecision(
    decisionId: string,
    chosenIndex: number,
    params: {
      evidence: string[];
      tradeoffs: string[];
      expected_outcomes: string[];
      risk_assessment: RiskAssessment;
      confidence: ConfidenceLevel;
      committed_by: string;
    },
  ): DecisionObject | null {
    const d = this.decisions.get(decisionId);
    if (!d || chosenIndex >= d.alternatives.length) return null;

    d.chosen_alternative_index = chosenIndex;
    d.evidence = params.evidence;
    d.tradeoffs = params.tradeoffs;
    d.expected_outcomes = params.expected_outcomes;
    d.risk_assessment = params.risk_assessment;
    d.confidence = params.confidence;
    d.phase = 'decided';
    d.committed_at = new Date().toISOString();
    d.committed_by = params.committed_by;
    d.updated_at = new Date().toISOString();

    // Mark rejected alternatives
    d.alternatives.forEach((alt, i) => {
      if (i !== chosenIndex) {
        alt.rejected_reason = `Alternative not chosen. Selected: ${d.alternatives[chosenIndex]?.name ?? 'unknown'}`;
      }
    });

    // Generate ADR
    this.generateADR(d);

    // Sync to World Model
    this.syncDecisionToWorldModel(d);

    return d;
  }

  /** Record an outcome of a committed decision */
  recordOutcome(decisionId: string, outcome: OutcomeRecord): boolean {
    const d = this.decisions.get(decisionId);
    if (!d) return false;
    d.actual_outcomes.push(outcome);
    d.phase = 'validated';
    d.updated_at = new Date().toISOString();

    // Extract lessons
    if (outcome.matches_expectation) {
      d.lessons_learned.push(`Confirmed: ${outcome.outcome}`);
    } else {
      d.lessons_learned.push(`Deviation: ${outcome.outcome}. Expected ${d.expected_outcomes.join('; ')}`);
    }
    return true;
  }

  /** Complete a post-hoc review */
  reviewDecision(decisionId: string, lessons: string[]): boolean {
    const d = this.decisions.get(decisionId);
    if (!d) return false;
    d.lessons_learned.push(...lessons);
    d.phase = 'reviewed';
    d.updated_at = new Date().toISOString();
    return true;
  }

  /** Supersede this decision with a newer/better one */
  supersedeDecision(oldDecisionId: string, newDecisionId: string): boolean {
    const old = this.decisions.get(oldDecisionId);
    const newD = this.decisions.get(newDecisionId);
    if (!old || !newD) return false;
    old.phase = 'superseded';
    old.superseded_by = newDecisionId;
    old.updated_at = new Date().toISOString();
    newD.related_decision_ids.push(oldDecisionId);
    return true;
  }

  // ── ADR Generation ──

  private generateADR(decision: DecisionObject): ADR {
    this.adrCounter++;
    const alt = decision.alternatives[decision.chosen_alternative_index];
    const adr: ADR = {
      adr_number: this.adrCounter,
      title: `ADR-${String(this.adrCounter).padStart(4, '0')}: ${decision.title}`,
      status: 'accepted',
      context: `${decision.problem_statement}\n\nGoal: ${decision.goal}\nContext: ${decision.context.join('; ')}`,
      decision: `We will ${alt?.description ?? decision.evidence.join('. ')}`,
      consequences: {
        positive: decision.expected_outcomes.filter(o => !o.toLowerCase().includes('risk')),
        negative: decision.tradeoffs,
        risks: decision.risk_assessment.risks.map(r => `${r.description} (P:${Math.round(r.probability * 100)}%, I:${r.impact})`),
      },
      alternatives: decision.alternatives
        .filter((_, i) => i !== decision.chosen_alternative_index)
        .map(a => ({ name: a.name, why_rejected: a.rejected_reason ?? 'Evaluated and not selected' })),
      related_adrs: [],
      created_at: new Date().toISOString(),
    };
    this.adrs.set(adr.adr_number, adr);

    // Store the ADR path reference
    decision.adr_path = `adrs/ADR-${String(this.adrCounter).padStart(4, '0')}.md`;

    return adr;
  }

  /** Render an ADR to Markdown */
  renderADR(adrNumber: number): string | null {
    const adr = this.adrs.get(adrNumber);
    if (!adr) return null;

    let md = `# ${adr.title}\n\n`;
    md += `**Status:** ${adr.status}  \n`;
    md += `**Date:** ${adr.created_at}  \n\n`;
    md += `## Context\n\n${adr.context}\n\n`;
    md += `## Decision\n\n${adr.decision}\n\n`;
    md += `## Consequences\n\n`;
    md += `### Positive\n${adr.consequences.positive.map(p => `- ${p}`).join('\n')}\n\n`;
    md += `### Negative / Tradeoffs\n${adr.consequences.negative.map(n => `- ${n}`).join('\n')}\n\n`;
    md += `### Risks\n${adr.consequences.risks.map(r => `- ${r}`).join('\n')}\n\n`;
    md += `## Alternatives Considered\n${adr.alternatives.map(a => `- **${a.name}**: ${a.why_rejected}`).join('\n')}\n\n`;
    if (adr.superseded_by_adr) {
      md += `> ⚠️ Superseded by ADR-${String(adr.superseded_by_adr).padStart(4, '0')}\n`;
    }
    return md;
  }

  /** Render all ADRs as an index */
  renderADRIndex(): string {
    let md = '# Architecture Decision Records\n\n';
    for (const [num, adr] of this.adrs) {
      md += `- [ADR-${String(num).padStart(4, '0')}](${num}) — ${adr.title} — *${adr.status}*\n`;
    }
    return md;
  }

  // ── Decision Graph ──

  /** Link two decisions (e.g., one depends on another) */
  linkDecisions(sourceId: string, targetId: string): void {
    const neighbors = this.decisionGraph.get(sourceId) ?? new Set();
    neighbors.add(targetId);
    this.decisionGraph.set(sourceId, neighbors);

    const source = this.decisions.get(sourceId);
    if (source && !source.related_decision_ids.includes(targetId)) {
      source.related_decision_ids.push(targetId);
    }
  }

  /** Get all decisions related to this one */
  getRelatedDecisions(decisionId: string): DecisionObject[] {
    const neighbors = this.decisionGraph.get(decisionId);
    if (!neighbors) return [];
    return Array.from(neighbors)
      .map(id => this.decisions.get(id))
      .filter((d): d is DecisionObject => d !== undefined);
  }

  /** Get all decisions affecting a given GSPL object */
  getDecisionsForObject(objectId: GSPLObjectId): DecisionObject[] {
    const results: DecisionObject[] = [];
    for (const d of this.decisions.values()) {
      if (d.affected_object_ids.includes(objectId)) results.push(d);
    }
    return results;
  }

  /** Get all decisions by category */
  getDecisionsByCategory(category: DecisionCategory): DecisionObject[] {
    return Array.from(this.decisions.values()).filter(d => d.category === category);
  }

  /** Get pending review decisions */
  getDecisionsNeedingReview(): DecisionObject[] {
    const now = new Date();
    return Array.from(this.decisions.values()).filter(d => {
      if (!d.review_schedule) return false;
      if (d.phase === 'superseded') return false;
      try {
        return new Date(d.review_schedule) <= now && d.phase !== 'reviewed';
      } catch { return false; }
    });
  }

  // ── Sync to World Model ──

  private syncToWorldModel(decision: DecisionObject): void {
    // Record the decision as a GSPL decision on all affected objects
    for (const objId of decision.affected_object_ids) {
      const decisionRecord: DecisionRecord = {
        decision_id: decision.decision_id,
        problem: decision.problem_statement,
        goal: decision.goal,
        context: decision.context.join('; '),
        alternatives: decision.alternatives.map(a => ({
          name: a.name,
          description: a.description,
          pros: a.pros,
          cons: a.cons,
          rejected_reason: a.rejected_reason,
        })),
        chosen_solution: decision.alternatives[decision.chosen_alternative_index]?.description ?? 'Not yet chosen',
        evidence: decision.evidence,
        tradeoffs: decision.tradeoffs,
        risk_assessment: `Overall: ${decision.risk_assessment.overall_risk}`,
        expected_outcomes: decision.expected_outcomes,
        confidence: decision.confidence,
        decided_at: decision.committed_at ?? decision.created_at,
        decided_by: decision.committed_by ?? 'system',
      };
      this.worldModel.recordDecision(objId, decisionRecord);
    }
  }

  private syncDecisionToWorldModel(decision: DecisionObject): void {
    this.syncToWorldModel(decision);
  }

  // ── Queries ──

  getDecision(id: string): DecisionObject | undefined {
    return this.decisions.get(id);
  }

  getAllDecisions(): DecisionObject[] {
    return Array.from(this.decisions.values());
  }

  getDecisionCount(): number {
    return this.decisions.size;
  }

  getADRCount(): number {
    return this.adrs.size;
  }

  /** Collect all lessons learned across all decisions */
  getAllLessons(): Array<{ decision_id: string; title: string; lesson: string }> {
    const lessons: Array<{ decision_id: string; title: string; lesson: string }> = [];
    for (const d of this.decisions.values()) {
      for (const lesson of d.lessons_learned) {
        lessons.push({ decision_id: d.decision_id, title: d.title, lesson });
      }
    }
    return lessons;
  }
}
