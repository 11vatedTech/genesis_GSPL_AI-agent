/**
 * GSPL EXECUTION HISTORY — REPLAYABLE SESSIONS (PHASE 10)
 * ==========================================================
 * Every engineering session becomes replayable.
 *
 * Capabilities:
 *   - Timeline replay
 *   - Decision replay
 *   - Reasoning replay
 *   - Workflow replay
 *   - Artifact replay
 *   - Session comparison
 *   - Improvement tracking
 *   - Knowledge evolution
 *   - Engineering analytics
 */

import { generateUUID } from '@genesis/core-types';
import type { DomainEvent, EventSourcingEngine } from '@genesis/event-sourcing';

// ═══════════════ REPLAY TYPES ═══════════════

export interface SessionRecord {
  record_id: string;
  session_id: string;
  objective: string;
  status: string;
  started_at: string;
  completed_at?: string;
  duration_ms: number;
  stages: StageRecord[];
  decisions: DecisionRecord[];
  events: DomainEvent[];
  artifacts: ArtifactRecord[];
  metrics: Record<string, unknown>;
  confidence: number;
  quality_score?: number;
  tags: string[];
}

export interface StageRecord {
  stage: string;
  status: 'started' | 'completed' | 'failed' | 'skipped';
  started_at: string;
  completed_at?: string;
  duration_ms?: number;
  model_used?: string;
  tokens_used?: number;
  output_summary: string;
}

export interface DecisionRecord {
  decision_id: string;
  stage: string;
  question: string;
  answer: string;
  reasoning: string;
  confidence: number;
  alternatives: string[];
  timestamp: string;
}

export interface ArtifactRecord {
  artifact_id: string;
  stage: string;
  type: string;
  format: string;
  size_bytes: number;
  created_at: string;
  summary: string;
}

export interface SessionComparison {
  comparison_id: string;
  session_a: string;
  session_b: string;
  metrics: {
    duration_delta_ms: number;
    confidence_a: number;
    confidence_b: number;
    stages_a: number;
    stages_b: number;
    decisions_a: number;
    decisions_b: number;
  };
  improvements: string[];
  regressions: string[];
  recommendation: string;
}

export interface ImprovementTrend {
  metric: string;
  values: Array<{ session_id: string; value: number; timestamp: string }>;
  trend: 'improving' | 'declining' | 'stable';
  delta_percent: number;
}

export interface EngineeringAnalytics {
  total_sessions: number;
  total_duration_ms: number;
  avg_duration_ms: number;
  avg_confidence: number;
  success_rate: number;
  most_used_model: string;
  top_tags: Array<{ tag: string; count: number }>;
  trends: ImprovementTrend[];
}

// ═══════════════ EXECUTION HISTORY ENGINE ═══════════════

export class ExecutionHistoryEngine {
  private records = new Map<string, SessionRecord>();

  constructor(private events: EventSourcingEngine) {}

  recordSession(session: {
    session_id: string;
    objective: string;
    status: string;
    started_at: string;
    completed_at?: string;
    duration_ms: number;
    stages: Array<{
      stage: string;
      status: 'started' | 'completed' | 'failed' | 'skipped';
      started_at: string;
      completed_at?: string;
      duration_ms?: number;
      model_used?: string;
      tokens_used?: number;
      output_summary: string;
    }>;
    decisions: Array<{
      decision_id: string; stage: string; question: string; answer: string;
      reasoning: string; confidence: number; alternatives: string[]; timestamp: string;
    }>;
    artifacts: Array<{
      artifact_id: string; stage: string; type: string; format: string;
      size_bytes: number; created_at: string; summary: string;
    }>;
    metrics: Record<string, unknown>;
    confidence: number;
    quality_score?: number;
    tags?: string[];
  }): SessionRecord {
    const sessionEvents = this.events.getEventsByAggregate(session.session_id);

    const record: SessionRecord = {
      record_id: `rec_${generateUUID()}`,
      session_id: session.session_id,
      objective: session.objective,
      status: session.status,
      started_at: session.started_at,
      completed_at: session.completed_at,
      duration_ms: session.duration_ms,
      stages: session.stages,
      decisions: session.decisions,
      events: sessionEvents,
      artifacts: session.artifacts,
      metrics: session.metrics,
      confidence: session.confidence,
      quality_score: session.quality_score,
      tags: session.tags ?? [],
    };
    this.records.set(record.record_id, record);
    return record;
  }

  getRecord(recordId: string): SessionRecord | undefined {
    return this.records.get(recordId);
  }

  getAllRecords(): SessionRecord[] {
    return Array.from(this.records.values())
      .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime());
  }

  // ═══════════════ REPLAY ═══════════════

  replayTimeline(recordId: string): string {
    const record = this.records.get(recordId);
    if (!record) return 'Record not found';

    let r = `\n== Timeline Replay: ${record.objective.slice(0, 80)} ==\n`;
    r += `Status: ${record.status} | Duration: ${record.duration_ms}ms | Confidence: ${record.confidence}/10\n\n`;

    for (const stage of record.stages) {
      const ts = new Date(stage.started_at).toISOString().slice(11, 19);
      const icon = stage.status === 'completed' ? 'OK' : stage.status === 'failed' ? 'FAIL' : stage.status === 'skipped' ? 'SKIP' : '...';
      r += `  [${ts}] ${icon} ${stage.stage}`;
      if (stage.duration_ms) r += ` (${stage.duration_ms}ms)`;
      if (stage.model_used) r += ` [${stage.model_used}]`;
      r += `\n    ${stage.output_summary.slice(0, 120)}\n`;
    }
    return r;
  }

  replayDecisions(recordId: string): string {
    const record = this.records.get(recordId);
    if (!record) return 'Record not found';
    if (record.decisions.length === 0) return 'No decisions recorded';

    let r = `\n== Decision Replay: ${record.objective.slice(0, 80)} ==\n`;
    r += `${record.decisions.length} decisions\n\n`;

    for (const d of record.decisions) {
      r += `-- Decision [${d.stage}] --\n`;
      r += `Q: ${d.question.slice(0, 200)}\n`;
      r += `A: ${d.answer.slice(0, 300)}\n`;
      r += `Confidence: ${(d.confidence * 100).toFixed(0)}%\n\n`;
    }
    return r;
  }

  replayReasoning(recordId: string): string {
    const record = this.records.get(recordId);
    if (!record) return 'Record not found';

    const reasoningEvents = record.events.filter(e =>
      e.event_type === 'cognitive:layer_completed' && e.metadata.layer === 'reasoning',
    );
    if (reasoningEvents.length === 0) return 'No reasoning events found';

    let r = `\n== Reasoning Replay: ${record.objective.slice(0, 80)} ==\n`;
    r += `${reasoningEvents.length} reasoning steps\n\n`;
    for (const event of reasoningEvents) {
      const ts = new Date(event.timestamp).toISOString().slice(11, 19);
      r += `  [${ts}] ${JSON.stringify(event.payload).slice(0, 200)}\n`;
    }
    return r;
  }

  replayArtifacts(recordId: string): string {
    const record = this.records.get(recordId);
    if (!record) return 'Record not found';
    if (record.artifacts.length === 0) return 'No artifacts';

    let r = `\n== Artifact Replay: ${record.objective.slice(0, 80)} ==\n`;
    r += `${record.artifacts.length} artifacts\n\n`;
    for (const art of record.artifacts) {
      r += `  [${art.stage}] ${art.type} (${art.format}, ${art.size_bytes}B)\n`;
    }
    return r;
  }

  replayWorkflow(recordId: string): string {
    const record = this.records.get(recordId);
    if (!record) return 'Record not found';

    const wfEvents = record.events.filter(e =>
      e.event_type === 'workflow:created' || e.event_type === 'workflow:executed' ||
      e.event_type === 'workflow:validated',
    );
    if (wfEvents.length === 0) return 'No workflow events';

    let r = `\n== Workflow Replay: ${record.objective.slice(0, 80)} ==\n`;
    r += `${wfEvents.length} workflow events\n\n`;
    for (const event of wfEvents) {
      const ts = new Date(event.timestamp).toISOString().slice(11, 19);
      r += `  [${ts}] ${event.event_type}: ${JSON.stringify(event.payload).slice(0, 150)}\n`;
    }
    return r;
  }

  // ═══════════════ COMPARISON & ANALYTICS ═══════════════

  compareSessions(recordIdA: string, recordIdB: string): SessionComparison | null {
    const a = this.records.get(recordIdA);
    const b = this.records.get(recordIdB);
    if (!a || !b) return null;

    const comparison: SessionComparison = {
      comparison_id: `cmp_${generateUUID()}`,
      session_a: recordIdA, session_b: recordIdB,
      metrics: {
        duration_delta_ms: a.duration_ms - b.duration_ms,
        confidence_a: a.confidence, confidence_b: b.confidence,
        stages_a: a.stages.length, stages_b: b.stages.length,
        decisions_a: a.decisions.length, decisions_b: b.decisions.length,
      },
      improvements: [], regressions: [], recommendation: '',
    };

    if (b.confidence > a.confidence) {
      comparison.improvements.push(`Confidence improved: ${a.confidence} -> ${b.confidence}`);
    }
    if (b.confidence < a.confidence) {
      comparison.regressions.push(`Confidence declined: ${a.confidence} -> ${b.confidence}`);
    }

    if (comparison.improvements.length === 0 && comparison.regressions.length === 0) {
      comparison.recommendation = 'Sessions perform similarly.';
    } else if (comparison.regressions.length === 0) {
      comparison.recommendation = 'Session B shows improvement over Session A.';
    } else {
      comparison.recommendation = 'Mixed results — review specific changes.';
    }

    return comparison;
  }

  renderComparison(recordIdA: string, recordIdB: string): string {
    const c = this.compareSessions(recordIdA, recordIdB);
    if (!c) return 'Comparison unavailable';
    const a = this.records.get(recordIdA)!;
    const b = this.records.get(recordIdB)!;

    let r = `\n== Session Comparison ==\n`;
    r += `A: ${a.objective.slice(0, 60)} (${a.confidence}/10)\n`;
    r += `B: ${b.objective.slice(0, 60)} (${b.confidence}/10)\n\n`;
    r += `Duration delta: ${c.metrics.duration_delta_ms}ms\n`;
    if (c.improvements.length) {
      r += `Improvements:\n` + c.improvements.map(i => `  + ${i}`).join('\n') + '\n';
    }
    if (c.regressions.length) {
      r += `Regressions:\n` + c.regressions.map(rg => `  - ${rg}`).join('\n') + '\n';
    }
    r += `Recommendation: ${c.recommendation}\n`;
    return r;
  }

  computeTrends(): ImprovementTrend[] {
    const records = this.getAllRecords();
    if (records.length < 2) return [];

    const values = records.map(r => ({ session_id: r.session_id, value: r.confidence, timestamp: r.started_at }));
    const firstVal = values[0]!.value;
    const lastVal = values[values.length - 1]!.value;
    const delta = lastVal - firstVal;
    const deltaPct = firstVal > 0 ? (delta / firstVal) * 100 : 0;

    return [{
      metric: 'confidence',
      values,
      trend: deltaPct > 5 ? 'improving' : deltaPct < -5 ? 'declining' : 'stable',
      delta_percent: Math.round(deltaPct * 10) / 10,
    }];
  }

  getAnalytics(): EngineeringAnalytics {
    const records = this.getAllRecords();
    const successful = records.filter(r => r.status === 'completed');
    const totalDuration = records.reduce((s, r) => s + r.duration_ms, 0);
    const avgConf = records.length > 0
      ? records.reduce((s, r) => s + r.confidence, 0) / records.length : 0;

    const modelCounts = new Map<string, number>();
    for (const record of records) {
      for (const stage of record.stages) {
        if (stage.model_used) modelCounts.set(stage.model_used, (modelCounts.get(stage.model_used) ?? 0) + 1);
      }
    }
    let mostUsed = 'unknown';
    let maxCount = 0;
    for (const [model, count] of modelCounts) {
      if (count > maxCount) { maxCount = count; mostUsed = model; }
    }

    return {
      total_sessions: records.length,
      total_duration_ms: totalDuration,
      avg_duration_ms: records.length > 0 ? Math.round(totalDuration / records.length) : 0,
      avg_confidence: Math.round(avgConf * 10) / 10,
      success_rate: records.length > 0 ? Math.round((successful.length / records.length) * 100) : 0,
      most_used_model: mostUsed,
      top_tags: [],
      trends: this.computeTrends(),
    };
  }

  renderAnalytics(): string {
    const a = this.getAnalytics();
    let r = `\n== Engineering Analytics ==\n`;
    r += `Sessions: ${a.total_sessions} | Success Rate: ${a.success_rate}%\n`;
    r += `Avg Duration: ${a.avg_duration_ms}ms | Avg Confidence: ${a.avg_confidence}/10\n`;
    r += `Most Used Model: ${a.most_used_model}\n`;
    return r;
  }

  getStats(): Record<string, unknown> {
    return { total_records: this.records.size, analytics: this.getAnalytics() };
  }
}
