/**
 * GSPL SIMULATION ENGINE — PREDICTIVE IMPACT ANALYSIS
 * =====================================================
 * Before recommending significant engineering changes, simulate:
 * Architecture impact, dependency impact, performance, deployment,
 * rollback, and risk. Produces comparison reports between alternatives.
 */
import { generateUUID } from '@genesis/core-types';

export interface SimulationScenario {
  scenario_id: string;
  name: string;
  description: string;
  domain: SimulationDomain;
  baseline_state: Record<string, unknown>;
  proposed_changes: ProposedChange[];
  model_runs: ModelRun[];
  risk_assessment: RiskAssessment;
  recommendations: string[];
  status: 'draft' | 'running' | 'completed' | 'failed';
  created_at: string;
  completed_at?: string;
}

export type SimulationDomain = 'architecture' | 'dependencies' | 'performance'
  | 'deployment' | 'security' | 'scaling' | 'cost' | 'migration';

export interface ProposedChange {
  change_id: string;
  description: string;
  target: string; // module, dependency, etc.
  change_type: 'add' | 'remove' | 'upgrade' | 'downgrade' | 'refactor' | 'replace' | 'reconfigure';
  estimated_effort: 'trivial' | 'low' | 'medium' | 'high' | 'extreme';
  blast_radius: 'isolated' | 'local' | 'module' | 'subsystem' | 'system';
  affected_modules: string[];
  affected_dependencies: string[];
  rollback_complexity: 'trivial' | 'easy' | 'moderate' | 'difficult' | 'impossible';
}

export interface ModelRun {
  run_id: string;
  model_type: SimulationDomain;
  parameters: Record<string, unknown>;
  predicted_outcomes: PredictedOutcome[];
  confidence: number;
  assumptions: string[];
  started_at: string;
  duration_ms?: number;
}

export interface PredictedOutcome {
  outcome_id: string;
  metric: string;
  baseline_value: number;
  predicted_value: number;
  delta_percent: number;
  direction: 'improving' | 'degrading' | 'neutral';
  impact: 'negligible' | 'minor' | 'moderate' | 'significant' | 'severe';
  confidence: number;
  notes: string;
}

export interface RiskAssessment {
  overall_risk: 'low' | 'medium' | 'high' | 'critical';
  risks: SimulatedRisk[];
  mitigation_strategies: string[];
  contingency_plans: string[];
  rollback_feasibility: 'easy' | 'moderate' | 'difficult' | 'impossible';
  estimated_downtime_minutes: number;
}

export interface SimulatedRisk {
  risk_id: string;
  description: string;
  probability: number;
  impact: 'low' | 'medium' | 'high' | 'critical';
  affected_components: string[];
  detection_method: string;
  mitigation: string;
  trigger_conditions: string[];
}

export interface ComparisonReport {
  report_id: string;
  title: string;
  scenarios: SimulationScenario[];
  criteria: string[];
  scores: Map<string, Map<string, number>>; // scenario_id → criterion → score
  winner_id?: string;
  recommendation: string;
  generated_at: string;
}

// ─── SIMULATION ENGINE ──────────────────────────────────────────────────

export interface ISimulationEngine {
  readonly engine_name: string;
  createScenario(name: string, description: string, domain: SimulationDomain, baseline: Record<string, unknown>, changes: Omit<ProposedChange, 'change_id'>[]): SimulationScenario;
  runModel(scenarioId: string, domain: SimulationDomain, params: Record<string, unknown>): ModelRun | null;
  predictOutcomes(scenarioId: string): PredictedOutcome[];
  compareScenarios(scenarioIds: string[], criteria: string[]): ComparisonReport | null;
  getScenario(scenarioId: string): SimulationScenario | undefined;
  getStats(): Record<string, unknown>;
}

export class SimulationEngine implements ISimulationEngine {
  readonly engine_name = 'simulation';
  private scenarios = new Map<string, SimulationScenario>();
  private reports = new Map<string, ComparisonReport>();

  createScenario(name: string, description: string, domain: SimulationDomain, baseline: Record<string, unknown>, changes: Omit<ProposedChange, 'change_id'>[]): SimulationScenario {
    const s: SimulationScenario = {
      scenario_id: `sim_${generateUUID()}`,
      name, description, domain,
      baseline_state: baseline,
      proposed_changes: changes.map(c => ({ change_id: `chg_${generateUUID()}`, ...c })),
      model_runs: [],
      risk_assessment: { overall_risk: 'medium', risks: [], mitigation_strategies: [], contingency_plans: [], rollback_feasibility: 'moderate', estimated_downtime_minutes: 0 },
      recommendations: [],
      status: 'draft',
      created_at: new Date().toISOString(),
    };
    this.scenarios.set(s.scenario_id, s);
    return s;
  }

  // ── Model Runs ──

  runModel(scenarioId: string, domain: SimulationDomain, params: Record<string, unknown>): ModelRun | null {
    const s = this.scenarios.get(scenarioId);
    if (!s) return null;
    const startTime = Date.now();
    const run: ModelRun = {
      run_id: `run_${generateUUID()}`,
      model_type: domain,
      parameters: params,
      predicted_outcomes: this.computePredictions(s, domain),
      confidence: 0.7,
      assumptions: ['Model accuracy depends on available metrics', 'Predictions assume no external interference'],
      started_at: new Date().toISOString(),
      duration_ms: Date.now() - startTime,
    };
    s.model_runs.push(run);
    s.status = 'completed';
    s.completed_at = new Date().toISOString();

    // Generate risk assessment from predictions
    this.assessRisks(s, run);

    return run;
  }

  private computePredictions(scenario: SimulationScenario, domain: SimulationDomain): PredictedOutcome[] {
    const outcomes: PredictedOutcome[] = [];
    const changes = scenario.proposed_changes;

    switch (domain) {
      case 'architecture':
        outcomes.push({ outcome_id: `out_${generateUUID()}`, metric: 'coupling_index', baseline_value: 5, predicted_value: changes.length > 0 ? 5 + changes.length * 0.5 : 5, delta_percent: changes.length * 10, direction: 'degrading', impact: changes.length > 3 ? 'significant' : 'minor', confidence: 0.7, notes: 'Each change may increase coupling' });
        outcomes.push({ outcome_id: `out_${generateUUID()}`, metric: 'cohesion_index', baseline_value: 0.7, predicted_value: Math.max(0.3, 0.7 - changes.length * 0.1), delta_percent: -changes.length * 14, direction: 'degrading', impact: changes.length > 2 ? 'moderate' : 'minor', confidence: 0.65, notes: 'Architecture changes may temporarily reduce cohesion' });
        break;
      case 'dependencies':
        outcomes.push({ outcome_id: `out_${generateUUID()}`, metric: 'dependency_count', baseline_value: 10, predicted_value: 10 + changes.filter(c => c.change_type === 'add').length, delta_percent: changes.filter(c => c.change_type === 'add').length * 10, direction: 'degrading', impact: 'minor', confidence: 0.8, notes: 'Adding dependencies increases graph complexity' });
        break;
      case 'performance':
        outcomes.push({ outcome_id: `out_${generateUUID()}`, metric: 'latency_ms', baseline_value: 50, predicted_value: 50 + changes.length * 5, delta_percent: changes.length * 10, direction: 'degrading', impact: changes.length > 5 ? 'moderate' : 'minor', confidence: 0.6, notes: 'Changes may impact runtime performance' });
        break;
      case 'deployment':
        outcomes.push({ outcome_id: `out_${generateUUID()}`, metric: 'deployment_time_minutes', baseline_value: 5, predicted_value: 5 + changes.length * 2, delta_percent: changes.length * 40, direction: 'degrading', impact: changes.length > 3 ? 'significant' : 'moderate', confidence: 0.75, notes: 'More changes increase deployment complexity' });
        break;
      default:
        outcomes.push({ outcome_id: `out_${generateUUID()}`, metric: `${domain}_health`, baseline_value: 100, predicted_value: 100 - changes.length * 5, delta_percent: -changes.length * 5, direction: 'degrading', impact: 'minor', confidence: 0.5, notes: 'Generic domain simulation' });
    }
    return outcomes;
  }

  private assessRisks(scenario: SimulationScenario, run: ModelRun): void {
    const risks: SimulatedRisk[] = [];
    for (const outcome of run.predicted_outcomes) {
      if (outcome.impact === 'significant' || outcome.impact === 'severe') {
        risks.push({
          risk_id: `risk_${generateUUID()}`,
          description: `${outcome.metric} predicted to ${outcome.direction} by ${outcome.delta_percent}%`,
          probability: outcome.confidence,
          impact: outcome.impact === 'severe' ? 'critical' : 'high',
          affected_components: scenario.proposed_changes.flatMap(c => c.affected_modules),
          detection_method: `Monitor ${outcome.metric}`,
          mitigation: `Pre-implementation validation of ${outcome.metric}`,
          trigger_conditions: [`${outcome.metric} exceeds expected threshold`],
        });
      }
    }
    scenario.risk_assessment.risks = risks;
    const severityScores = risks.map(r => r.impact === 'critical' ? 4 : r.impact === 'high' ? 3 : r.impact === 'medium' ? 2 : 1);
    const avgSeverity = severityScores.length > 0 ? severityScores.reduce((s, v) => s + v, 0) / severityScores.length : 1;
    scenario.risk_assessment.overall_risk = avgSeverity >= 3.5 ? 'critical' : avgSeverity >= 2.5 ? 'high' : avgSeverity >= 1.5 ? 'medium' : 'low';
    scenario.risk_assessment.mitigation_strategies = risks.length > 0
      ? risks.map(r => r.mitigation)
      : ['Standard monitoring of baseline performance metrics prior to deployment.'];
    scenario.risk_assessment.contingency_plans = risks.map(r => `If ${r.description}, then ${r.mitigation}`);
    scenario.risk_assessment.rollback_feasibility = scenario.proposed_changes.some(c => c.rollback_complexity === 'impossible' || c.rollback_complexity === 'difficult')
      ? 'difficult' : 'moderate';
    scenario.risk_assessment.estimated_downtime_minutes = scenario.proposed_changes.length * 5;
  }

  getScenario(scenarioId: string): SimulationScenario | undefined {
    return this.scenarios.get(scenarioId);
  }

  predictOutcomes(scenarioId: string): PredictedOutcome[] {
    const s = this.scenarios.get(scenarioId);
    return s?.model_runs.flatMap(r => r.predicted_outcomes) ?? [];
  }

  compareScenarios(scenarioIds: string[], criteria: string[]): ComparisonReport | null {
    const scenarios = scenarioIds.map(id => this.scenarios.get(id)).filter((s): s is SimulationScenario => s !== undefined);
    if (scenarios.length < 2) return null;
    const scores = new Map<string, Map<string, number>>();
    for (const s of scenarios) {
      const sScores = new Map<string, number>();
      for (const c of criteria) {
        const outcomes = s.model_runs.flatMap(r => r.predicted_outcomes);
        const relevantOutcome = outcomes.find(o => o.metric === c);
        sScores.set(c, relevantOutcome ? (relevantOutcome.direction === 'improving' ? 80 : relevantOutcome.direction === 'neutral' ? 50 : 20) : 50);
      }
      scores.set(s.scenario_id, sScores);
    }
    let bestId = scenarios[0]!.scenario_id;
    let bestTotal = 0;
    for (const [id, sScores] of scores) {
      const total = Array.from(sScores.values()).reduce((s, v) => s + v, 0);
      if (total > bestTotal) { bestTotal = total; bestId = id; }
    }
    return {
      report_id: `cmp_${generateUUID()}`,
      title: `Comparison: ${scenarios.map(s => s.name).join(' vs ')}`,
      scenarios,
      criteria,
      scores,
      winner_id: bestId,
      recommendation: `Recommended: ${this.scenarios.get(bestId)?.name ?? bestId}`,
      generated_at: new Date().toISOString(),
    };
  }

  getStats() {
    return {
      total_scenarios: this.scenarios.size,
      total_reports: this.reports.size,
      by_domain: (() => {
        const d: Record<string, number> = {};
        for (const s of this.scenarios.values()) d[s.domain] = (d[s.domain] ?? 0) + 1;
        return d;
      })(),
    };
  }
}
