/**
 * Phase IV P13: Expanded Observability — Dashboards, Evolution Visualization
 */

export interface MetricSnapshot {
  timestamp: string;
  metrics: Record<string, number>;
  labels: Record<string, string>;
}

export interface EvolutionRecord {
  record_id: string;
  entity_type: 'world_model' | 'architecture' | 'memory' | 'decision' | 'plan' | 'knowledge';
  entity_id: string;
  action: 'created' | 'updated' | 'deleted' | 'completed' | 'reviewed';
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  timestamp: string;
}

export interface Dashboard {
  dashboard_id: string;
  name: string;
  panels: Panel[];
  refresh_interval_ms: number;
  created_at: string;
}

export interface Panel {
  panel_id: string;
  title: string;
  type: 'metric' | 'timeline' | 'table' | 'chart' | 'evolution' | 'heatmap';
  query: PanelQuery;
  position: { x: number; y: number; w: number; h: number };
}

export interface PanelQuery {
  source: 'logs' | 'spans' | 'timelines' | 'evolution' | 'metrics' | 'physics';
  filter?: Record<string, unknown>;
  group_by?: string;
  time_range_ms?: number;
  limit?: number;
}

export class ObservabilityDashboards {
  private dashboards = new Map<string, Dashboard>();
  private evolutionLog: EvolutionRecord[] = [];
  private metricSeries: MetricSnapshot[] = [];

  // ── Dashboards ──

  createDashboard(name: string): Dashboard {
    const d: Dashboard = { dashboard_id: `dash_${Date.now()}`, name, panels: [], refresh_interval_ms: 5000, created_at: new Date().toISOString() };
    this.dashboards.set(d.dashboard_id, d);
    return d;
  }

  addPanel(dashboardId: string, panel: Omit<Panel, 'panel_id'>): Panel | null {
    const d = this.dashboards.get(dashboardId); if (!d) return null;
    const p: Panel = { panel_id: `panel_${Date.now()}`, ...panel };
    d.panels.push(p); return p;
  }

  getDashboard(id: string): Dashboard | undefined { return this.dashboards.get(id); }

  // ── Evolution Tracking ──

  recordEvolution(record: Omit<EvolutionRecord, 'record_id'>): EvolutionRecord {
    const r: EvolutionRecord = { record_id: `evol_${Date.now()}`, ...record };
    this.evolutionLog.push(r);
    return r;
  }

  getEvolution(entityType?: string, entityId?: string, limit?: number): EvolutionRecord[] {
    let results = [...this.evolutionLog];
    if (entityType) results = results.filter(r => r.entity_type === entityType);
    if (entityId) results = results.filter(r => r.entity_id === entityId);
    return limit ? results.slice(-limit) : results;
  }

  renderEvolutionTimeline(entityType?: string, limit?: number): string {
    const records = this.getEvolution(entityType, undefined, limit).reverse();
    if (!records.length) return 'No evolution records';
    let r = `\n══ Evolution Timeline${entityType ? `: ${entityType}` : ''} ══\n`;
    for (const rec of records.slice(0, 50)) {
      const ts = rec.timestamp.slice(0, 19).replace('T', ' ');
      r += `  ${ts} [${rec.entity_type}] ${rec.action} → ${rec.entity_id}\n`;
    }
    return r;
  }

  // ── Metrics ──

  recordMetric(metrics: Record<string, number>, labels?: Record<string, string>): void {
    this.metricSeries.push({ timestamp: new Date().toISOString(), metrics, labels: labels ?? {} });
    if (this.metricSeries.length > 10000) this.metricSeries = this.metricSeries.slice(-5000);
  }

  getMetricHistory(metricName: string, limit?: number): Array<{ timestamp: string; value: number }> {
    return this.metricSeries.filter(m => metricName in m.metrics).slice(limit ? -limit : undefined).map(m => ({ timestamp: m.timestamp, value: m.metrics[metricName]! }));
  }

  renderMetricTrend(metricName: string, limit: number = 20): string {
    const history = this.getMetricHistory(metricName, limit);
    if (!history.length) return `No data for ${metricName}`;
    let r = `\n── ${metricName} Trend (last ${history.length}) ──\n`;
    const values = history.map(h => h.value);
    const min = Math.min(...values); const max = Math.max(...values);
    for (const h of history) {
      const barLen = max > min ? Math.round(((h.value - min) / (max - min)) * 40) : 20;
      r += `  ${h.timestamp.slice(11, 19)} ${'█'.repeat(barLen)} ${h.value}\n`;
    }
    return r;
  }

  // ── Error Analysis ──

  errorSummary(errors: Array<{ message: string; source: string; timestamp: string }>): string {
    const bySource: Record<string, number> = {};
    const byMessage: Record<string, number> = {};
    for (const e of errors) {
      bySource[e.source] = (bySource[e.source] ?? 0) + 1;
      byMessage[e.message.slice(0, 60)] = (byMessage[e.message.slice(0, 60)] ?? 0) + 1;
    }
    let r = `\n══ Error Summary (${errors.length} errors) ══\n`;
    r += `\n── By Source ──\n`;
    for (const [src, count] of Object.entries(bySource).sort((a, b) => b[1] - a[1]).slice(0, 5)) r += `  ${src}: ${count}\n`;
    r += `\n── Top Errors ──\n`;
    for (const [msg, count] of Object.entries(byMessage).sort((a, b) => b[1] - a[1]).slice(0, 5)) r += `  ×${count}: ${msg}...\n`;
    return r;
  }

  getStats() {
    return {
      dashboards: this.dashboards.size,
      evolution_records: this.evolutionLog.length,
      metric_snapshots: this.metricSeries.length,
      panels: Array.from(this.dashboards.values()).reduce((s, d) => s + d.panels.length, 0),
    };
  }
}
