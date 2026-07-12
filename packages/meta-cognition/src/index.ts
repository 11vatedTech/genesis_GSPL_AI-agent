/**
 * GSPL META COGNITION ENGINE — SELF-OBSERVING INTELLIGENCE (STAGE 5)
 * ===================================================================
 * The MetaCognition Engine observes the agent itself. It measures quality
 * across 9 dimensions, detects weakness, generates improvement goals,
 * schedules learning, triggers research, and requests human review.
 *
 * Quality Dimensions:
 *   1. Reasoning Quality — hypothesis formation, evidence gathering, logic
 *   2. Planning Quality — task decomposition, dependency management, estimation
 *   3. Architecture Quality — modularity, coupling, cohesion, scalability
 *   4. Implementation Quality — correctness, style, performance, test coverage
 *   5. Verification Quality — test thoroughness, edge case coverage, regression
 *   6. Research Completeness — source breadth, source quality, recency
 *   7. Hallucination Probability — unsupported claims, invented APIs, phantom params
 *   8. Decision Confidence — evidence backing, alternative consideration
 *   9. Reflection Quality — learning extraction, principle formation, pattern recognition
 *
 * When weaknesses appear:
 *   → Create improvement goals
 *   → Schedule learning tasks
 *   → Trigger targeted research
 *   → Request human review for high-risk items
 *   → Update future workflows based on findings
 *
 * Genesis should improve its own engineering process.
 */

import { generateUUID } from '@genesis/core-types';

// ═══════════════ QUALITY DIMENSIONS ═══════════════

export type QualityDimension =
  | 'reasoning' | 'planning' | 'architecture'
  | 'implementation' | 'verification' | 'research'
  | 'hallucination' | 'decision_confidence' | 'reflection';

export const ALL_QUALITY_DIMENSIONS: QualityDimension[] = [
  'reasoning', 'planning', 'architecture', 'implementation',
  'verification', 'research', 'hallucination', 'decision_confidence', 'reflection',
];

export interface DimensionScore {
  dimension: QualityDimension;
  score: number; // 0-100
  confidence: number; // 0-1 how confident we are in this score
  trend: 'improving' | 'stable' | 'declining';
  previous_score?: number;
  threshold: { warning: number; critical: number };
  observations: string[];
  last_evaluated: string;
}

export interface QualitySnapshot {
  snapshot_id: string;
  session_id: string;
  timestamp: string;
  dimensions: Record<QualityDimension, DimensionScore>;
  overall_score: number; // Weighted average
  overall_confidence: number;
  weaknesses: WeaknessReport[];
  strengths: StrengthReport[];
  recommendations: ImprovementGoal[];
  metadata: Record<string, unknown>;
}

export interface WeaknessReport {
  dimension: QualityDimension;
  severity: 'minor' | 'moderate' | 'major' | 'critical';
  description: string;
  evidence: string[];
  impact: string;
  suggested_action: 'improve_goal' | 'schedule_learning' | 'trigger_research' | 'human_review' | 'workflow_update';
}

export interface StrengthReport {
  dimension: QualityDimension;
  description: string;
  evidence: string[];
  reusable_pattern?: string;
}

export interface ImprovementGoal {
  goal_id: string;
  dimension: QualityDimension;
  description: string;
  target_score: number;
  current_score: number;
  actions: ImprovementAction[];
  priority: 'low' | 'medium' | 'high' | 'critical';
  deadline?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'abandoned';
  created_at: string;
  completed_at?: string;
}

export interface ImprovementAction {
  action_id: string;
  type: 'learn' | 'research' | 'practice' | 'review' | 'update_workflow' | 'update_threshold';
  description: string;
  expected_impact: number; // 0-100
  effort: 'low' | 'medium' | 'high';
  status: 'pending' | 'in_progress' | 'completed';
  assigned_to?: string;
}

export interface MetaCognitionConfig {
  evaluation_frequency: number; // How often to evaluate (every N sessions)
  warning_threshold: number; // Score below which to warn
  critical_threshold: number; // Score below which to escalate
  auto_create_goals: boolean;
  auto_trigger_research: boolean;
  human_review_threshold: number; // Severity at which to request human review
  learning_budget_ms: number; // Max time to spend on learning
  max_open_goals: number;
}

export const DEFAULT_META_CONFIG: MetaCognitionConfig = {
  evaluation_frequency: 1,
  warning_threshold: 60,
  critical_threshold: 35,
  auto_create_goals: true,
  auto_trigger_research: false,
  human_review_threshold: 2, // major severity triggers human review
  learning_budget_ms: 300000,
  max_open_goals: 10,
};

// ═══════════════ EVALUATION TYPES ═══════════════

export interface EvaluationInput {
  session_id: string;
  reasoning_metrics?: Record<string, unknown>;
  planning_metrics?: Record<string, unknown>;
  architecture_metrics?: Record<string, unknown>;
  implementation_metrics?: Record<string, unknown>;
  verification_metrics?: Record<string, unknown>;
  research_metrics?: Record<string, unknown>;
  hallucination_indicators?: HallucinationIndicator[];
  decision_records?: DecisionQualityRecord[];
  reflection_quality?: Record<string, unknown>;
}

export interface HallucinationIndicator {
  claim: string;
  claim_type: 'invented_api' | 'nonexistent_param' | 'phantom_library' | 'wrong_version' | 'false_capability' | 'unsupported_syntax';
  severity: 'minor' | 'moderate' | 'major' | 'critical';
  detected_by: 'compilation' | 'test' | 'review' | 'manual';
  resolved: boolean;
}

export interface DecisionQualityRecord {
  decision_id: string;
  description: string;
  alternatives_considered: number;
  evidence_count: number;
  outcome_correct?: boolean;
  regret_level?: 'none' | 'low' | 'medium' | 'high';
}

export interface MetaCognitionStats {
  total_evaluations: number;
  overall_trend: 'improving' | 'stable' | 'declining';
  average_scores: Record<QualityDimension, number>;
  total_weaknesses: number;
  total_strengths: number;
  open_goals: number;
  completed_goals: number;
  learning_sessions_triggered: number;
  human_reviews_requested: number;
  workflow_updates: number;
}

// ═══════════════ META COGNITION ENGINE ═══════════════

export interface IMetaCognition {
  readonly engine_name: string;

  configure(config: Partial<MetaCognitionConfig>): void;
  evaluate(input: EvaluationInput): QualitySnapshot;
  getLatestSnapshot(): QualitySnapshot | undefined;
  getHistory(dimension?: QualityDimension, limit?: number): QualitySnapshot[];

  // Weakness & Strength
  getWeaknesses(minSeverity?: string): WeaknessReport[];
  getStrengths(): StrengthReport[];

  // Improvement goals
  createGoal(dimension: QualityDimension, description: string, targetScore: number): ImprovementGoal;
  getOpenGoals(): ImprovementGoal[];
  completeGoal(goalId: string, actualImprovement: number): boolean;
  abandonGoal(goalId: string, reason: string): boolean;

  // Trend analysis
  getDimensionTrend(dimension: QualityDimension, snapshots?: number): 'improving' | 'stable' | 'declining';
  getOverallHealth(): { score: number; status: 'healthy' | 'warning' | 'critical'; openIssues: number };

  // Recommendations
  getRecommendations(): ImprovementGoal[];
  shouldRequestHumanReview(): boolean;
  getLearningSchedule(): ImprovementAction[];

  getStats(): MetaCognitionStats;
}

export class MetaCognitionEngine implements IMetaCognition {
  readonly engine_name = 'metaCognition';
  private config: MetaCognitionConfig = { ...DEFAULT_META_CONFIG };
  private snapshots: QualitySnapshot[] = [];
  private goals: ImprovementGoal[] = [];
  private sessionCount = 0;

  configure(config: Partial<MetaCognitionConfig>): void {
    Object.assign(this.config, config);
  }

  evaluate(input: EvaluationInput): QualitySnapshot {
    this.sessionCount++;
    const dims = {} as Record<QualityDimension, DimensionScore>;

    // Evaluate each dimension
    dims.reasoning = this.evaluateReasoning(input);
    dims.planning = this.evaluatePlanning(input);
    dims.architecture = this.evaluateArchitecture(input);
    dims.implementation = this.evaluateImplementation(input);
    dims.verification = this.evaluateVerification(input);
    dims.research = this.evaluateResearch(input);
    dims.hallucination = this.evaluateHallucination(input);
    dims.decision_confidence = this.evaluateDecisions(input);
    dims.reflection = this.evaluateReflection(input);

    // Compute overall
    const weights: Record<QualityDimension, number> = {
      reasoning: 0.15, planning: 0.12, architecture: 0.12,
      implementation: 0.15, verification: 0.12, research: 0.08,
      hallucination: 0.10, decision_confidence: 0.10, reflection: 0.06,
    };

    let overall = 0;
    let totalConf = 0;
    for (const dim of ALL_QUALITY_DIMENSIONS) {
      const w = weights[dim]!;
      overall += dims[dim].score * w;
      totalConf += dims[dim].confidence * w;
    }

    const weaknesses = this.detectWeaknesses(dims);
    const strengths = this.detectStrengths(dims);
    const recommendations = this.generateRecommendations(weaknesses, dims);

    const snapshot: QualitySnapshot = {
      snapshot_id: `mc_${generateUUID()}`,
      session_id: input.session_id,
      timestamp: new Date().toISOString(),
      dimensions: dims,
      overall_score: Math.round(overall),
      overall_confidence: Math.round(totalConf * 100) / 100,
      weaknesses,
      strengths,
      recommendations,
      metadata: { session_count: this.sessionCount },
    };

    this.snapshots.push(snapshot);

    // Auto-create goals
    if (this.config.auto_create_goals && recommendations.length > 0) {
      for (const rec of recommendations.slice(0, 3)) {
        if (this.goals.filter(g => g.status === 'pending' || g.status === 'in_progress').length < this.config.max_open_goals) {
          this.goals.push(rec);
        }
      }
    }

    return snapshot;
  }

  getLatestSnapshot(): QualitySnapshot | undefined {
    return this.snapshots[this.snapshots.length - 1];
  }

  getHistory(dimension?: QualityDimension, limit: number = 20): QualitySnapshot[] {
    let results = [...this.snapshots];
    if (dimension) {
      results = results.filter(s => s.dimensions[dimension] !== undefined);
    }
    return results.slice(-limit).reverse();
  }

  getWeaknesses(minSeverity: string = 'minor'): WeaknessReport[] {
    const last = this.getLatestSnapshot();
    if (!last) return [];
    const severities = ['minor', 'moderate', 'major', 'critical'];
    const minIdx = severities.indexOf(minSeverity);
    return last.weaknesses.filter(w => severities.indexOf(w.severity) >= minIdx);
  }

  getStrengths(): StrengthReport[] {
    const last = this.getLatestSnapshot();
    return last?.strengths ?? [];
  }

  createGoal(dimension: QualityDimension, description: string, targetScore: number): ImprovementGoal {
    const last = this.getLatestSnapshot();
    const current = last?.dimensions[dimension]?.score ?? 50;

    const goal: ImprovementGoal = {
      goal_id: `goal_${generateUUID()}`,
      dimension,
      description,
      target_score: targetScore,
      current_score: current,
      actions: [],
      priority: targetScore - current > 30 ? 'critical' : targetScore - current > 15 ? 'high' : 'medium',
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    this.goals.push(goal);
    return goal;
  }

  getOpenGoals(): ImprovementGoal[] {
    return this.goals.filter(g => g.status === 'pending' || g.status === 'in_progress');
  }

  completeGoal(goalId: string, actualImprovement: number): boolean {
    const goal = this.goals.find(g => g.goal_id === goalId);
    if (!goal) return false;
    goal.status = 'completed';
    goal.completed_at = new Date().toISOString();
    goal.current_score = Math.min(100, goal.current_score + actualImprovement);
    return true;
  }

  abandonGoal(goalId: string, reason: string): boolean {
    const goal = this.goals.find(g => g.goal_id === goalId);
    if (!goal) return false;
    goal.status = 'abandoned';
    return true;
  }

  getDimensionTrend(dimension: QualityDimension, lookback: number = 10): 'improving' | 'stable' | 'declining' {
    const recent = this.snapshots.slice(-lookback);
    if (recent.length < 2) return 'stable';
    const first = recent[0]!.dimensions[dimension]?.score ?? 50;
    const last = recent[recent.length - 1]!.dimensions[dimension]?.score ?? 50;
    if (last > first + 5) return 'improving';
    if (last < first - 5) return 'declining';
    return 'stable';
  }

  getOverallHealth(): { score: number; status: 'healthy' | 'warning' | 'critical'; openIssues: number } {
    const last = this.getLatestSnapshot();
    const score = last?.overall_score ?? 50;
    const openIssues = this.getOpenGoals().length;
    const status = score >= this.config.warning_threshold ? 'healthy'
      : score >= this.config.critical_threshold ? 'warning'
      : 'critical';
    return { score, status, openIssues };
  }

  getRecommendations(): ImprovementGoal[] {
    const last = this.getLatestSnapshot();
    return last?.recommendations ?? [];
  }

  shouldRequestHumanReview(): boolean {
    const criticals = this.getWeaknesses('critical');
    const majors = this.getWeaknesses('major');
    return criticals.length > 0 || majors.length >= 3;
  }

  getLearningSchedule(): ImprovementAction[] {
    const openGoals = this.getOpenGoals();
    return openGoals
      .flatMap(g => g.actions.filter(a => a.status === 'pending'))
      .sort((a, b) => {
        const effortRank = { low: 0, medium: 1, high: 2 } as Record<string, number>;
        return (effortRank[a.effort] ?? 1) - (effortRank[b.effort] ?? 1);
      })
      .slice(0, 5);
  }

  getStats(): MetaCognitionStats {
    const avgScores = {} as Record<QualityDimension, number>;
    for (const dim of ALL_QUALITY_DIMENSIONS) {
      const scores = this.snapshots.map(s => s.dimensions[dim]?.score ?? 0);
      avgScores[dim] = scores.length > 0
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : 0;
    }

    return {
      total_evaluations: this.snapshots.length,
      overall_trend: this.getDimensionTrend('reasoning'),
      average_scores: avgScores,
      total_weaknesses: this.snapshots.reduce((s, snap) => s + snap.weaknesses.length, 0),
      total_strengths: this.snapshots.reduce((s, snap) => s + snap.strengths.length, 0),
      open_goals: this.goals.filter(g => g.status === 'pending' || g.status === 'in_progress').length,
      completed_goals: this.goals.filter(g => g.status === 'completed').length,
      learning_sessions_triggered: this.goals.reduce((s, g) => s + g.actions.filter(a => a.type === 'learn').length, 0),
      human_reviews_requested: this.goals.reduce((s, g) => s + g.actions.filter(a => a.type === 'review').length, 0),
      workflow_updates: this.goals.reduce((s, g) => s + g.actions.filter(a => a.type === 'update_workflow').length, 0),
    };
  }

  // ── PRIVATE EVALUATION LOGIC ──

  private evaluateReasoning(input: EvaluationInput): DimensionScore {
    const metrics = input.reasoning_metrics ?? {};
    let score = 50;
    const observations: string[] = [];

    const hypCount = (metrics.hypothesis_count as number) ?? 0;
    const evidencePerHyp = (metrics.avg_evidence_per_hypothesis as number) ?? 0;
    const altCount = (metrics.alternatives_considered as number) ?? 0;

    if (hypCount >= 3) { score += 10; observations.push('Multiple hypotheses formed'); }
    else { score -= 10; observations.push('Insufficient hypotheses'); }

    if (evidencePerHyp >= 2) { score += 15; observations.push('Strong evidence gathering'); }
    else if (evidencePerHyp >= 1) { score += 5; }
    else { score -= 15; observations.push('Weak evidence support'); }

    if (altCount >= 2) { score += 10; observations.push('Alternatives explored'); }
    else { score -= 5; observations.push('Alternatives not fully explored'); }

    return this.finalizeDimension('reasoning', score, observations);
  }

  private evaluatePlanning(input: EvaluationInput): DimensionScore {
    const metrics = input.planning_metrics ?? {};
    let score = 50;
    const observations: string[] = [];

    const taskCount = (metrics.task_count as number) ?? 0;
    const depsManaged = (metrics.dependencies_managed as number) ?? 0;
    const estimationAccuracy = (metrics.estimation_accuracy as number) ?? 0.5;

    if (taskCount >= 3) { score += 10; observations.push('Tasks decomposed adequately'); }
    else { score -= 10; observations.push('Insufficient task decomposition'); }

    if (depsManaged > 0) { score += 5; }
    score += Math.round(estimationAccuracy * 20 - 10);

    return this.finalizeDimension('planning', score, observations);
  }

  private evaluateArchitecture(input: EvaluationInput): DimensionScore {
    const metrics = input.architecture_metrics ?? {};
    let score = 50;
    const observations: string[] = [];

    const components = (metrics.component_count as number) ?? 0;
    const coupling = (metrics.avg_coupling as number) ?? 0;

    if (components >= 1) { score += 10; observations.push('Architecture well-structured'); }
    if (coupling < 3) { score += 10; } else if (coupling > 8) { score -= 15; observations.push('High coupling detected'); }

    return this.finalizeDimension('architecture', score, observations);
  }

  private evaluateImplementation(input: EvaluationInput): DimensionScore {
    const metrics = input.implementation_metrics ?? {};
    let score = 50;
    const observations: string[] = [];

    const testCoverage = (metrics.test_coverage as number) ?? 0;
    const typeErrors = (metrics.type_errors as number) ?? 0;
    const lintIssues = (metrics.lint_issues as number) ?? 0;

    if (testCoverage > 80) { score += 15; }
    else if (testCoverage > 50) { score += 5; }
    else { score -= 10; observations.push('Low test coverage'); }

    if (typeErrors === 0) { score += 10; }
    else { score -= typeErrors * 5; observations.push(`${typeErrors} type errors found`); }

    if (lintIssues === 0) { score += 5; }
    else { score -= Math.min(lintIssues * 2, 20); }

    return this.finalizeDimension('implementation', score, observations);
  }

  private evaluateVerification(input: EvaluationInput): DimensionScore {
    const metrics = input.verification_metrics ?? {};
    let score = 50;
    const observations: string[] = [];

    const testsPassed = (metrics.tests_passed as number) ?? 0;
    const testsTotal = (metrics.tests_total as number) ?? 0;
    const edgeCases = (metrics.edge_cases_tested as number) ?? 0;

    if (testsTotal > 0) {
      const passRate = testsPassed / testsTotal;
      score += Math.round(passRate * 30 - 15);
      if (passRate < 0.8) observations.push('Test pass rate below 80%');
    } else {
      score -= 20; observations.push('No tests executed');
    }

    if (edgeCases >= 3) { score += 10; observations.push('Edge cases covered'); }
    else { score -= 5; observations.push('Edge cases not covered'); }

    return this.finalizeDimension('verification', score, observations);
  }

  private evaluateResearch(input: EvaluationInput): DimensionScore {
    const metrics = input.research_metrics ?? {};
    let score = 50;
    const observations: string[] = [];

    const sources = (metrics.source_count as number) ?? 0;
    const officialDocs = (metrics.official_docs_consulted as number) ?? 0;

    if (sources >= 3) { score += 15; observations.push('Multiple sources consulted'); }
    else if (sources >= 1) { score += 5; }
    else { score -= 20; observations.push('No external research performed'); }

    if (officialDocs > 0) { score += 10; observations.push('Official documentation consulted'); }

    return this.finalizeDimension('research', score, observations);
  }

  private evaluateHallucination(input: EvaluationInput): DimensionScore {
    const indicators = input.hallucination_indicators ?? [];
    let score = 100;
    const observations: string[] = [];

    if (indicators.length === 0) {
      observations.push('No hallucinations detected');
    } else {
      for (const ind of indicators) {
        if (ind.resolved) {
          score -= ind.severity === 'critical' ? 10 : ind.severity === 'major' ? 5 : 2;
          observations.push(`Resolved: ${ind.claim}`);
        } else {
          score -= ind.severity === 'critical' ? 30 : ind.severity === 'major' ? 15 : 8;
          observations.push(`Unresolved hallucination: ${ind.claim}`);
        }
      }
    }

    return this.finalizeDimension('hallucination', score, observations);
  }

  private evaluateDecisions(input: EvaluationInput): DimensionScore {
    const records = input.decision_records ?? [];
    let score = 50;
    const observations: string[] = [];

    if (records.length === 0) {
      observations.push('No decision records');
      return this.finalizeDimension('decision_confidence', score, observations);
    }

    let altBonus = 0;
    let evidenceBonus = 0;
    let outcomePenalty = 0;
    let correctCount = 0;

    for (const rec of records) {
      if (rec.alternatives_considered >= 2) altBonus += 5;
      if (rec.evidence_count >= 3) evidenceBonus += 5;
      if (rec.outcome_correct === false) outcomePenalty += 10;
      if (rec.outcome_correct === true) correctCount++;
      if (rec.regret_level === 'high') outcomePenalty += 5;
    }

    score += altBonus + evidenceBonus - outcomePenalty;
    if (records.length > 0) {
      const correctRate = correctCount / records.length;
      score += Math.round(correctRate * 15);
    }

    observations.push(`Decisions: ${records.length} total, ${correctCount} correct`);

    return this.finalizeDimension('decision_confidence', score, observations);
  }

  private evaluateReflection(input: EvaluationInput): DimensionScore {
    const metrics = input.reflection_quality ?? {};
    let score = 50;
    const observations: string[] = [];

    const lessons = (metrics.lessons_extracted as number) ?? 0;
    const patterns = (metrics.patterns_recognized as number) ?? 0;
    const principles = (metrics.principles_formed as number) ?? 0;

    if (lessons >= 2) { score += 15; observations.push('Lessons extracted from session'); }
    else { score -= 10; observations.push('Few lessons extracted'); }

    if (patterns > 0) { score += 10; observations.push('Patterns recognized'); }
    if (principles > 0) { score += 10; observations.push('Principles formed'); }

    return this.finalizeDimension('reflection', score, observations);
  }

  private finalizeDimension(dimension: QualityDimension, score: number, observations: string[]): DimensionScore {
    const clamped = Math.max(0, Math.min(100, score));
    const prev = this.getLatestSnapshot()?.dimensions[dimension];
    const prevScore = prev?.score;
    const trend: 'improving' | 'stable' | 'declining' = prevScore !== undefined
      ? (clamped > prevScore + 3 ? 'improving' : clamped < prevScore - 3 ? 'declining' : 'stable')
      : 'stable';

    return {
      dimension,
      score: clamped,
      confidence: Math.min(1.0, 0.7 + (observations.length * 0.05)), // More observations = more confidence, capped at 1.0
      trend,
      previous_score: prevScore,
      threshold: { warning: this.config.warning_threshold, critical: this.config.critical_threshold },
      observations,
      last_evaluated: new Date().toISOString(),
    };
  }

  private detectWeaknesses(dims: Record<QualityDimension, DimensionScore>): WeaknessReport[] {
    const weaknesses: WeaknessReport[] = [];
    for (const dim of ALL_QUALITY_DIMENSIONS) {
      const score = dims[dim].score;
      if (score < this.config.critical_threshold) {
        weaknesses.push({
          dimension: dim,
          severity: 'critical',
          description: `${dim} score critically low at ${score}/100`,
          evidence: dims[dim].observations.slice(0, 3),
          impact: `${dim} quality severely impacts engineering outcomes`,
          suggested_action: 'human_review',
        });
      } else if (score < this.config.warning_threshold) {
        weaknesses.push({
          dimension: dim,
          severity: score < this.config.warning_threshold - 10 ? 'major' : 'moderate',
          description: `${dim} score below threshold at ${score}/100`,
          evidence: dims[dim].observations.slice(0, 3),
          impact: `${dim} quality needs improvement`,
          suggested_action: 'improve_goal',
        });
      }
    }
    return weaknesses;
  }

  private detectStrengths(dims: Record<QualityDimension, DimensionScore>): StrengthReport[] {
    return ALL_QUALITY_DIMENSIONS
      .filter(dim => dims[dim].score >= 80)
      .map(dim => ({
        dimension: dim,
        description: `${dim} performing strongly at ${dims[dim].score}/100`,
        evidence: dims[dim].observations.slice(0, 3),
        reusable_pattern: `Strong ${dim} practices observed`,
      }));
  }

  private generateRecommendations(weaknesses: WeaknessReport[], dims: Record<QualityDimension, DimensionScore>): ImprovementGoal[] {
    return weaknesses.slice(0, 5).map((w, i) => {
      const currentScore = dims[w.dimension].score;
      const target = Math.min(100, currentScore + 20);
      const actions: ImprovementAction[] = [];

      if (w.suggested_action === 'human_review') {
        actions.push({
          action_id: `act_${generateUUID()}`,
          type: 'review',
          description: `Human review needed for ${w.dimension}`,
          expected_impact: 30,
          effort: 'high',
          status: 'pending',
        });
      } else {
        actions.push({
          action_id: `act_${generateUUID()}`,
          type: 'learn',
          description: `Improve ${w.dimension} through targeted practice`,
          expected_impact: 15,
          effort: 'medium',
          status: 'pending',
        });
      }

      return {
        goal_id: `goal_${generateUUID()}`,
        dimension: w.dimension,
        description: w.description,
        target_score: target,
        current_score: currentScore,
        actions,
        priority: w.severity === 'critical' ? 'critical' : w.severity === 'major' ? 'high' : 'medium',
        status: 'pending',
        created_at: new Date().toISOString(),
      };
    });
  }
}
