/**
 * GSPL REASONING ENGINE — STRUCTURED ENGINEERING REASONING
 * ==========================================================
 * Observation → Hypothesis → Evidence → Constraints → Simulation →
 * Confidence Scoring → Recommendation → Validation → Learning → Knowledge Update.
 * Reasoning outputs become GSPL objects. Tracks confidence and evidence.
 */
import { generateUUID } from '@genesis/core-types';

export type ReasoningCategory = 'architecture' | 'technology_selection' | 'performance' | 'security' | 'reliability' | 'maintainability' | 'scalability' | 'cost' | 'compatibility' | 'migration';
export type HypothesisStatus = 'proposed' | 'under_investigation' | 'supported' | 'refuted' | 'uncertain' | 'superseded';
export type EvidenceStrength = 'weak' | 'moderate' | 'strong' | 'definitive';

export interface Hypothesis {
  hypothesis_id: string; statement: string; category: ReasoningCategory; status: HypothesisStatus;
  confidence: number; supporting_evidence: EvidenceItem[]; contradicting_evidence: EvidenceItem[];
  constraints: ConstraintCheck[]; simulations: SimulationCheck[]; recommendations: Recommendation[];
  alternatives: Hypothesis[]; revision_history: HypothesisRevision[];
  parent_id?: string; outcome?: HypothesisOutcome;
  created_at: string; updated_at: string;
}
export interface EvidenceItem {
  evidence_id: string; type: 'benchmark'|'documentation'|'experiment'|'expert_opinion'|'static_analysis'|'test_result'|'production_metric'|'research_paper'|'case_study'|'security_advisory';
  description: string; source: string; strength: EvidenceStrength; url?: string; data?: Record<string, unknown>; collected_at: string;
}
export interface ConstraintCheck { constraint: string; satisfied: boolean; impact: 'blocker'|'major'|'minor'|'none'; notes: string; }
export interface SimulationCheck { simulation_id: string; scenario: string; predicted_outcome: string; risk_level: 'low'|'medium'|'high'|'critical'; confidence: number; assumptions: string[]; }
export interface Recommendation { recommendation_id: string; action: string; rationale: string; confidence: number; risk: 'low'|'medium'|'high'|'critical'; effort_estimate: 'trivial'|'low'|'medium'|'high'|'extreme'; prerequisites: string[]; expected_outcomes: string[]; rollback_strategy: string; }
export interface HypothesisRevision { version: number; change_description: string; previous_confidence: number; new_confidence: number; revised_at: string; trigger: string; }
export interface HypothesisOutcome { accepted: boolean; actual_results: string[]; lessons_learned: string[]; recorded_at: string; }
export interface ReasoningSession { session_id: string; topic: string; goal: string; hypotheses: Hypothesis[]; phase: ReasoningPhase; started_at: string; completed_at?: string; metadata: Record<string, unknown>; }
export type ReasoningPhase = 'observing' | 'hypothesizing' | 'investigating' | 'evaluating' | 'recommending' | 'concluded';

export interface IReasoningEngine {
  readonly engine_name: string;
  startSession(topic: string, goal: string): ReasoningSession;
  proposeHypothesis(sessionId: string, statement: string, category: ReasoningCategory, confidence?: number): Hypothesis | null;
  addAlternativeHypothesis(hypothesisId: string, statement: string, category: ReasoningCategory): Hypothesis | null;
  addEvidence(hypothesisId: string, evidence: Omit<EvidenceItem, 'evidence_id'|'collected_at'>): boolean;
  addContradictingEvidence(hypothesisId: string, evidence: Omit<EvidenceItem, 'evidence_id'|'collected_at'>): boolean;
  generateRecommendation(hypothesisId: string, action: string, effort: Recommendation['effort_estimate']): Recommendation | null;
  recordOutcome(hypothesisId: string, accepted: boolean, results: string[], lessons: string[]): boolean;
  getTopRecommendations(sessionId: string, limit?: number): Recommendation[];
  getHypothesesByConfidence(sessionId: string): Hypothesis[];
  renderSession(sessionId: string): string;
  resumeHypothesis(hypothesisId: string): Hypothesis | undefined;
  getStats(): Record<string, unknown>;
}

export class ReasoningEngine implements IReasoningEngine {
  readonly engine_name = 'reasoning';
  private sessions = new Map<string, ReasoningSession>();

  startSession(topic: string, goal: string): ReasoningSession {
    const s: ReasoningSession = { session_id: `reason_${generateUUID()}`, topic, goal, hypotheses: [], phase: 'observing', started_at: new Date().toISOString(), metadata: {} };
    this.sessions.set(s.session_id, s); return s;
  }

  proposeHypothesis(sessionId: string, statement: string, category: ReasoningCategory, confidence: number = 0.5): Hypothesis | null {
    const s = this.sessions.get(sessionId); if (!s) return null;
    const now = new Date().toISOString();
    const h: Hypothesis = { hypothesis_id: `hyp_${generateUUID()}`, statement, category, status: 'proposed', confidence, supporting_evidence: [], contradicting_evidence: [], constraints: [], simulations: [], recommendations: [], alternatives: [], revision_history: [], created_at: now, updated_at: now };
    s.hypotheses.push(h); s.phase = 'hypothesizing'; return h;
  }

  addAlternativeHypothesis(hypothesisId: string, statement: string, category: ReasoningCategory): Hypothesis | null {
    const hyp = this.findHypothesis(hypothesisId); if (!hyp) return null;
    const now = new Date().toISOString();
    const alt: Hypothesis = { hypothesis_id: `hyp_${generateUUID()}`, statement, category, status: 'proposed', confidence: 0.3, supporting_evidence: [], contradicting_evidence: [], constraints: [], simulations: [], recommendations: [], alternatives: [], revision_history: [], created_at: now, updated_at: now };
    hyp.alternatives.push(alt); return alt;
  }

  addEvidence(hypothesisId: string, evidence: Omit<EvidenceItem, 'evidence_id'|'collected_at'>): boolean {
    const h = this.findHypothesis(hypothesisId); if (!h) return false;
    h.supporting_evidence.push({ evidence_id: `ev_${generateUUID()}`, collected_at: new Date().toISOString(), ...evidence });
    h.status = 'under_investigation'; this.recalc(h); return true;
  }

  addContradictingEvidence(hypothesisId: string, evidence: Omit<EvidenceItem, 'evidence_id'|'collected_at'>): boolean {
    const h = this.findHypothesis(hypothesisId); if (!h) return false;
    h.contradicting_evidence.push({ evidence_id: `ev_${generateUUID()}`, collected_at: new Date().toISOString(), ...evidence });
    this.recalc(h); return true;
  }

  checkConstraint(hypothesisId: string, constraint: string, satisfied: boolean, impact: ConstraintCheck['impact']): boolean {
    const h = this.findHypothesis(hypothesisId); if (!h) return false;
    h.constraints.push({ constraint, satisfied, impact, notes: '' }); return true;
  }

  generateRecommendation(hypothesisId: string, action: string, effort: Recommendation['effort_estimate']): Recommendation | null {
    const h = this.findHypothesis(hypothesisId); if (!h) return null;
    const r: Recommendation = { recommendation_id: `rec_${generateUUID()}`, action, rationale: `Hypothesis: ${h.statement} (${(h.confidence*100).toFixed(0)}%)`, confidence: h.confidence, risk: h.confidence > 0.7 ? 'low' : h.confidence > 0.4 ? 'medium' : 'high', effort_estimate: effort, prerequisites: [], expected_outcomes: [action], rollback_strategy: 'Revert and reassess' };
    h.recommendations.push(r); return r;
  }

  recordOutcome(hypothesisId: string, accepted: boolean, results: string[], lessons: string[]): boolean {
    const h = this.findHypothesis(hypothesisId); if (!h) return false;
    h.outcome = { accepted, actual_results: results, lessons_learned: lessons, recorded_at: new Date().toISOString() }; return true;
  }

  findHypothesis(id: string): Hypothesis | undefined {
    for (const s of this.sessions.values()) { const f = s.hypotheses.find(h => h.hypothesis_id === id); if (f) return f; }
    return undefined;
  }

  getTopRecommendations(sessionId: string, limit: number = 5): Recommendation[] {
    const s = this.sessions.get(sessionId);
    return s ? s.hypotheses.flatMap(h => h.recommendations).sort((a, b) => b.confidence - a.confidence).slice(0, limit) : [];
  }

  getHypothesesByConfidence(sessionId: string): Hypothesis[] {
    const s = this.sessions.get(sessionId);
    return s ? [...s.hypotheses].sort((a, b) => b.confidence - a.confidence) : [];
  }

  renderSession(sessionId: string): string {
    const s = this.sessions.get(sessionId); if (!s) return 'Not found';
    let r = `\n══ Reasoning: ${s.topic} ══\nGoal: ${s.goal} | Phase: ${s.phase}\n\n`;
    for (const h of this.getHypothesesByConfidence(sessionId)) {
      const conf = (h.confidence * 100).toFixed(0);
      r += `  ${h.status === 'supported' ? '✓' : h.status === 'refuted' ? '✗' : '?'} ${h.statement} (${conf}%) [${h.category}]\n    Evidence: +${h.supporting_evidence.length}/-${h.contradicting_evidence.length} | Constraints: ${h.constraints.length} | Recs: ${h.recommendations.length}\n`;
    }
    return r;
  }

  getStats() {
    let totalHyps = 0; for (const s of this.sessions.values()) totalHyps += s.hypotheses.length;
    return { total_sessions: this.sessions.size, total_hypotheses: totalHyps };
  }

  private recalc(h: Hypothesis): void {
    const old = h.confidence;
    let score = 0.5;
    const supW = h.supporting_evidence.reduce((s, e) => {
      const w = e.strength === 'definitive' ? 1.0 : e.strength === 'strong' ? 0.8 : e.strength === 'moderate' ? 0.5 : 0.3;
      return s + w;
    }, 0);
    const conW = h.contradicting_evidence.reduce((s, e) => {
      const w = e.strength === 'definitive' ? -1.0 : e.strength === 'strong' ? -0.8 : e.strength === 'moderate' ? -0.5 : -0.3;
      return s + w;
    }, 0);
    const constraintPenalty = h.constraints.filter(c => !c.satisfied).reduce((s, c) => {
      return s + (c.impact === 'blocker' ? 0.3 : c.impact === 'major' ? 0.15 : 0.05);
    }, 0);
    score += supW * 0.1 + conW * 0.1 - constraintPenalty;
    h.confidence = Math.max(0, Math.min(1, score));
    if (h.confidence >= 0.8) h.status = 'supported';
    else if (h.confidence <= 0.2) h.status = 'refuted';
    else if (Math.abs(h.confidence - 0.5) < 0.15) h.status = 'uncertain';
    h.revision_history.push({
      version: h.revision_history.length + 1,
      change_description: `Confidence ${old.toFixed(2)} → ${h.confidence.toFixed(2)}`,
      previous_confidence: old,
      new_confidence: h.confidence,
      revised_at: new Date().toISOString(),
      trigger: 'evidence_update',
    });
    h.updated_at = new Date().toISOString();
  }

  getSession(sessionId: string): ReasoningSession | undefined {
    return this.sessions.get(sessionId);
  }

  concludeSession(sessionId: string): boolean {
    const s = this.sessions.get(sessionId);
    if (!s) return false;
    s.phase = 'concluded';
    s.completed_at = new Date().toISOString();
    return true;
  }

  resumeHypothesis(hypothesisId: string): Hypothesis | undefined {
    return this.findHypothesis(hypothesisId);
  }
}
