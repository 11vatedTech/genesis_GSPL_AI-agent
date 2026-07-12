/**
 * GSPL RESEARCH ENGINE — LITERATURE, EVALUATION, EXPERIMENT
 * ===========================================================
 * Supports literature review, architecture comparisons, technology evaluations,
 * benchmark collection, experiment management, and research summaries.
 * Results become structured knowledge in the World Model.
 * Clearly distinguishes sourced information from generated hypotheses.
 */
import { generateUUID } from '@genesis/core-types';

export interface ResearchTask {
  task_id: string;
  topic: string;
  research_type: ResearchType;
  status: ResearchStatus;
  queries: ResearchQuery[];
  findings: ResearchFinding[];
  experiments: Experiment[];
  summary?: string;
  confidence: number;
  assigned_to?: string;
  created_at: string;
  completed_at?: string;
  metadata: Record<string, unknown>;
}

export type ResearchType = 'literature_review' | 'technology_evaluation'
  | 'architecture_comparison' | 'benchmark_collection'
  | 'security_analysis' | 'market_research' | 'feasibility_study';

export type ResearchStatus = 'queued' | 'in_progress' | 'awaiting_review' | 'complete' | 'archived';

export interface ResearchQuery {
  query_id: string;
  question: string;
  sources: ResearchSource[];
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'pending' | 'answered' | 'unanswerable';
  answer?: string;
  evidence: string[];
}

export type ResearchSource = 'documentation' | 'github' | 'academic_papers'
  | 'benchmark_suites' | 'security_advisories' | 'community_forums'
  | 'vendor_docs' | 'standards_bodies' | 'internal_knowledge';

export interface ResearchFinding {
  finding_id: string;
  statement: string;
  category: FindingCategory;
  confidence: number;
  source_type: 'sourced' | 'inferred' | 'hypothesized' | 'benchmark';
  source_references: SourceReference[];
  related_queries: string[];
  evidence_strength: 'weak' | 'moderate' | 'strong' | 'definitive';
  contradictions: string[];
  implications: string[];
  recorded_at: string;
}

export type FindingCategory = 'performance' | 'security' | 'compatibility'
  | 'maintainability' | 'community_health' | 'cost' | 'scalability'
  | 'documentation_quality' | 'ecosystem_maturity' | 'migration_complexity';

export interface SourceReference {
  title: string;
  url?: string;
  author?: string;
  publication_date?: string;
  excerpt: string;
  relevance: number; // 0-1
  verified: boolean;
}

export interface Experiment {
  experiment_id: string;
  name: string;
  hypothesis: string;
  methodology: string;
  status: 'planned' | 'running' | 'completed' | 'failed';
  metrics: Record<string, number>;
  results: ExperimentResult[];
  started_at: string;
  completed_at?: string;
}

export interface ExperimentResult {
  metric: string;
  observed_value: number;
  expected_value?: number;
  deviation_percent?: number;
  conclusion: 'supports_hypothesis' | 'refutes_hypothesis' | 'inconclusive';
  notes: string;
}

export interface ResearchReport {
  report_id: string;
  task_id: string;
  title: string;
  executive_summary: string;
  key_findings: ResearchFinding[];
  comparisons: ComparisonTable[];
  recommendations: string[];
  confidence: number;
  limitations: string[];
  future_work: string[];
  generated_at: string;
}

export interface ComparisonTable {
  title: string;
  criteria: string[];
  alternatives: Array<{
    name: string;
    scores: Record<string, number>; // criterion → score
    notes: string;
  }>;
  winner?: string;
}

// ─── RESEARCH ENGINE ─────────────────────────────────────────────────────

export interface IResearchEngine {
  readonly engine_name: string;
  createTask(topic: string, researchType: ResearchType, queries: string[]): ResearchTask;
  startTask(taskId: string): boolean;
  recordFinding(taskId: string, finding: Omit<ResearchFinding, 'finding_id' | 'recorded_at'>): ResearchFinding | null;
  createExperiment(taskId: string, name: string, hypothesis: string, methodology: string): Experiment | null;
  recordExperimentResult(taskId: string, experimentId: string, result: ExperimentResult): boolean;
  generateReport(taskId: string): ResearchReport | null;
  getTask(taskId: string): ResearchTask | undefined;
  getStats(): Record<string, unknown>;
}

export class ResearchEngine implements IResearchEngine {
  readonly engine_name = 'research';
  private tasks = new Map<string, ResearchTask>();
  private reports = new Map<string, ResearchReport>();

  // ── Task Management ──

  createTask(topic: string, researchType: ResearchType, queries: string[]): ResearchTask {
    const task: ResearchTask = {
      task_id: `research_${generateUUID()}`,
      topic, research_type: researchType, status: 'queued',
      queries: queries.map(q => ({ query_id: `q_${generateUUID()}`, question: q, sources: ['documentation'], priority: 'medium', status: 'pending', evidence: [] })),
      findings: [], experiments: [],
      confidence: 0.5,
      created_at: new Date().toISOString(),
      metadata: {},
    };
    this.tasks.set(task.task_id, task);
    return task;
  }

  startTask(taskId: string): boolean {
    const t = this.tasks.get(taskId);
    if (!t || t.status !== 'queued') return false;
    t.status = 'in_progress';
    return true;
  }

  // ── Findings ──

  recordFinding(taskId: string, finding: Omit<ResearchFinding, 'finding_id' | 'recorded_at'>): ResearchFinding | null {
    const t = this.tasks.get(taskId);
    if (!t) return null;
    const full: ResearchFinding = {
      finding_id: `find_${generateUUID()}`,
      recorded_at: new Date().toISOString(),
      ...finding,
    };
    t.findings.push(full);
    // Mark related queries as answered
    for (const qid of full.related_queries) {
      const q = t.queries.find(qq => qq.query_id === qid);
      if (q) { q.status = 'answered'; q.answer = full.statement; q.evidence.push(...full.source_references.map(s => s.title)); }
    }
    // Recalculate task confidence
    t.confidence = t.findings.length > 0
      ? t.findings.reduce((s, f) => s + f.evidence_strength === 'definitive' ? 1 : f.evidence_strength === 'strong' ? 0.8 : f.evidence_strength === 'moderate' ? 0.5 : 0.3, 0) / t.findings.length
      : 0.5;
    return full;
  }

  answerQuery(taskId: string, queryId: string, answer: string, evidence: string[]): boolean {
    const t = this.tasks.get(taskId);
    if (!t) return false;
    const q = t.queries.find(qq => qq.query_id === queryId);
    if (!q) return false;
    q.answer = answer;
    q.evidence = evidence;
    q.status = 'answered';
    return true;
  }

  // ── Experiments ──

  createExperiment(taskId: string, name: string, hypothesis: string, methodology: string): Experiment | null {
    const t = this.tasks.get(taskId);
    if (!t) return null;
    const exp: Experiment = {
      experiment_id: `exp_${generateUUID()}`,
      name, hypothesis, methodology,
      status: 'planned', metrics: {}, results: [],
      started_at: new Date().toISOString(),
    };
    t.experiments.push(exp);
    return exp;
  }

  recordExperimentResult(taskId: string, experimentId: string, result: ExperimentResult): boolean {
    const t = this.tasks.get(taskId);
    if (!t) return false;
    const exp = t.experiments.find(e => e.experiment_id === experimentId);
    if (!exp) return false;
    exp.results.push(result);
    exp.status = 'completed';
    exp.completed_at = new Date().toISOString();
    return true;
  }

  // ── Comparison ──

  createComparison(taskId: string, title: string, criteria: string[], alternatives: Array<{ name: string; scores: Record<string, number>; notes: string }>): ComparisonTable | null {
    const t = this.tasks.get(taskId);
    if (!t) return null;
    const comparison: ComparisonTable = { title, criteria, alternatives };
    // Pick winner: highest total score
    if (alternatives.length > 0) {
      const scored = alternatives.map(a => ({ name: a.name, total: Object.values(a.scores).reduce((s, v) => s + v, 0) }));
      scored.sort((a, b) => b.total - a.total);
      comparison.winner = scored[0]?.name;
    }
    return comparison;
  }

  // ── Reports ──

  generateReport(taskId: string): ResearchReport | null {
    const t = this.tasks.get(taskId);
    if (!t) return null;
    const answered = t.queries.filter(q => q.status === 'answered').length;
    const keyFindings = t.findings.filter(f => f.evidence_strength === 'strong' || f.evidence_strength === 'definitive').slice(0, 5);
    const recommendations = t.findings
      .filter(f => f.implications.length > 0)
      .flatMap(f => f.implications);
    const report: ResearchReport = {
      report_id: `report_${generateUUID()}`,
      task_id: taskId,
      title: t.topic,
      executive_summary: `Research on ${t.topic} completed. ${answered}/${t.queries.length} queries answered. ${t.findings.length} findings, ${t.experiments.length} experiments, ${keyFindings.length} key findings.`,
      key_findings: keyFindings,
      comparisons: [],
      recommendations: [...new Set(recommendations)],
      confidence: t.confidence,
      limitations: ['Findings depend on source quality', 'Limited to available data sources'],
      future_work: t.queries.filter(q => q.status !== 'answered').map(q => q.question),
      generated_at: new Date().toISOString(),
    };
    this.reports.set(report.report_id, report);
    t.status = 'complete';
    t.summary = report.executive_summary;
    t.completed_at = new Date().toISOString();
    return report;
  }

  getTask(taskId: string): ResearchTask | undefined {
    return this.tasks.get(taskId);
  }

  getReport(reportId: string): ResearchReport | undefined {
    return this.reports.get(reportId);
  }

  getAllTasks(): ResearchTask[] {
    return Array.from(this.tasks.values());
  }

  getStats() {
    const byType: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    for (const t of this.tasks.values()) {
      byType[t.research_type] = (byType[t.research_type] ?? 0) + 1;
      byStatus[t.status] = (byStatus[t.status] ?? 0) + 1;
    }
    return {
      total_tasks: this.tasks.size,
      total_reports: this.reports.size,
      by_type: byType,
      by_status: byStatus,
    };
  }

  renderReport(reportId: string): string {
    const report = this.reports.get(reportId);
    if (!report) return 'Report not found';
    let r = `\n══ Research Report: ${report.title} ══\n`;
    r += `\n${report.executive_summary}\n`;
    r += `Confidence: ${(report.confidence * 100).toFixed(0)}%\n`;
    if (report.key_findings.length > 0) {
      r += `\n── Key Findings (${report.key_findings.length}) ──\n`;
      for (const f of report.key_findings) {
        r += `  ${f.statement} [${f.evidence_strength}]\n`;
      }
    }
    if (report.recommendations.length > 0) {
      r += `\n── Recommendations ──\n`;
      for (const rec of report.recommendations) r += `  • ${rec}\n`;
    }
    return r;
  }
}
