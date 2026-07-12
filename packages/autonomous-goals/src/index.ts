/**
 * GSPL AUTONOMOUS GOAL MANAGEMENT — PROACTIVE ENGINEERING INTELLIGENCE
 * =====================================================================
 * Identifies engineering opportunities without waiting for user prompts:
 * Reducing complexity, improving docs, increasing coverage, reducing debt,
 * updating deps, improving security, optimizing performance, modernizing.
 * All autonomous goals remain reviewable and configurable by the user.
 */
import { generateUUID } from '@genesis/core-types';

export interface AutonomousGoal {
  goal_id: string;
  title: string;
  category: GoalCategory;
  description: string;
  trigger: GoalTrigger;
  priority: number; // 0-10
  status: GoalStatus;
  evidence: GoalEvidence[];
  estimated_effort: 'trivial' | 'low' | 'medium' | 'high' | 'extreme';
  estimated_impact: 'negligible' | 'minor' | 'moderate' | 'significant' | 'transformative';
  requires_approval: boolean;
  approved_by?: string;
  approved_at?: string;
  auto_execute: boolean;
  recurrence?: GoalRecurrence;
  linked_plan_id?: string;
  outcome?: GoalOutcome;
  created_at: string;
  updated_at: string;
}

export type GoalCategory =
  | 'reduce_complexity' | 'improve_documentation' | 'increase_test_coverage'
  | 'reduce_technical_debt' | 'update_dependencies' | 'improve_security'
  | 'optimize_performance' | 'modernize_architecture' | 'fix_bugs'
  | 'improve_developer_experience' | 'reduce_costs' | 'improve_reliability';

export type GoalStatus = 'proposed' | 'approved' | 'rejected' | 'in_progress' | 'completed' | 'archived';

export type GoalTrigger =
  | 'engineering_physics_threshold' | 'scheduled_scan' | 'event_driven'
  | 'dependency_update_available' | 'security_advisory' | 'benchmark_regression'
  | 'complexity_spike' | 'coverage_drop' | 'manual_review';

export interface GoalEvidence {
  evidence_id: string;
  description: string;
  metric_name?: string;
  current_value: number;
  threshold_value: number;
  direction: 'above_threshold' | 'below_threshold' | 'trending_worse' | 'trending_better';
  severity: 'info' | 'warning' | 'critical';
  recorded_at: string;
}

export interface GoalRecurrence {
  interval: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'on_change';
  last_run?: string;
  next_run?: string;
  max_executions?: number;
  execution_count: number;
}

export interface GoalOutcome {
  accepted: boolean;
  results: string[];
  metrics_improved: Record<string, { before: number; after: number }>;
  lessons: string[];
  completed_at: string;
}

export interface OpportunityScanner {
  scanner_id: string;
  category: GoalCategory;
  metric_name: string;
  threshold_warning: number;
  threshold_critical: number;
  direction: 'above' | 'below';
  enabled: boolean;
  scan_interval_ms: number;
  last_scan_at?: string;
}

// ─── AUTONOMOUS GOAL ENGINE ──────────────────────────────────────────────

export interface IAutonomousGoalEngine {
  readonly engine_name: string;
  registerScanner(scanner: Omit<OpportunityScanner, 'scanner_id'>): OpportunityScanner;
  scan(metrics: Record<string, number>): AutonomousGoal[];
  createGoal(params: { title: string; category: GoalCategory; description: string; trigger: GoalTrigger; priority?: number; evidence?: GoalEvidence[]; estimated_effort?: AutonomousGoal['estimated_effort']; estimated_impact?: AutonomousGoal['estimated_impact']; requires_approval?: boolean; auto_execute?: boolean }): AutonomousGoal;
  approve(goalId: string, approvedBy?: string): boolean;
  reject(goalId: string, reason?: string): boolean;
  startExecution(goalId: string): boolean;
  complete(goalId: string, outcome: GoalOutcome): boolean;
  getPendingApproval(): AutonomousGoal[];
  getReadyForExecution(): AutonomousGoal[];
  getByCategory(category: GoalCategory): AutonomousGoal[];
  getByPriority(minPriority: number): AutonomousGoal[];
  getByStatus(status: GoalStatus): AutonomousGoal[];
  getStats(): Record<string, unknown>;
}

export class AutonomousGoalEngine implements IAutonomousGoalEngine {
  readonly engine_name = 'autonomousGoals';
  private goals = new Map<string, AutonomousGoal>();
  private scanners = new Map<string, OpportunityScanner>();
  private autoApproveEnabled = false;

  // ── Scanner Configuration ──

  registerScanner(scanner: Omit<OpportunityScanner, 'scanner_id'>): OpportunityScanner {
    const s: OpportunityScanner = {
      scanner_id: `scan_${generateUUID()}`,
      ...scanner,
    };
    this.scanners.set(s.scanner_id, s);
    return s;
  }

  /** Scan engineering physics metrics and generate goals when thresholds are breached */
  scan(metrics: Record<string, number>): AutonomousGoal[] {
    const generated: AutonomousGoal[] = [];
    for (const scanner of this.scanners.values()) {
      if (!scanner.enabled) continue;
      const value = metrics[scanner.metric_name];
      if (value === undefined) continue;

      const thresholdBreached = scanner.direction === 'above'
        ? value >= scanner.threshold_warning
        : value <= scanner.threshold_warning;

      const isCritical = scanner.direction === 'above'
        ? value >= scanner.threshold_critical
        : value <= scanner.threshold_critical;

      if (thresholdBreached) {
        const existing = this.findActiveGoalForCategory(scanner.category);
        if (existing) continue; // Don't duplicate

        const goal = this.createGoal({
          title: `${scanner.category.replace(/_/g, ' ')}: ${scanner.metric_name} at ${value}`,
          category: scanner.category,
          description: `${scanner.metric_name} is ${value} (${scanner.direction} threshold of ${scanner.threshold_warning})`,
          trigger: 'engineering_physics_threshold',
          priority: isCritical ? 9 : 6,
          evidence: [{
            evidence_id: `ev_${generateUUID()}`,
            description: `${scanner.metric_name} breached threshold`,
            metric_name: scanner.metric_name,
            current_value: value,
            threshold_value: scanner.threshold_warning,
            direction: scanner.direction === 'above' ? 'above_threshold' : 'below_threshold',
            severity: isCritical ? 'critical' : 'warning',
            recorded_at: new Date().toISOString(),
          }],
          auto_execute: this.autoApproveEnabled && !isCritical, // Never auto-execute critical issues
        });
        generated.push(goal);
      }
      scanner.last_scan_at = new Date().toISOString();
    }
    return generated;
  }

  // ── Goal Management ──

  createGoal(params: {
    title: string; category: GoalCategory; description: string;
    trigger: GoalTrigger; priority?: number;
    evidence?: GoalEvidence[]; estimated_effort?: AutonomousGoal['estimated_effort'];
    estimated_impact?: AutonomousGoal['estimated_impact'];
    requires_approval?: boolean; auto_execute?: boolean;
  }): AutonomousGoal {
    const now = new Date().toISOString();
    const goal: AutonomousGoal = {
      goal_id: `autogoal_${generateUUID()}`,
      title: params.title,
      category: params.category,
      description: params.description,
      trigger: params.trigger,
      priority: params.priority ?? 5,
      status: params.auto_execute ? 'approved' : 'proposed',
      evidence: params.evidence ?? [],
      estimated_effort: params.estimated_effort ?? 'medium',
      estimated_impact: params.estimated_impact ?? 'moderate',
      requires_approval: params.requires_approval ?? true,
      auto_execute: params.auto_execute ?? false,
      created_at: now, updated_at: now,
    };
    this.goals.set(goal.goal_id, goal);
    return goal;
  }

  approve(goalId: string, approvedBy: string = 'system'): boolean {
    const g = this.goals.get(goalId);
    if (!g || g.status !== 'proposed') return false;
    g.status = 'approved';
    g.approved_by = approvedBy;
    g.approved_at = new Date().toISOString();
    g.updated_at = new Date().toISOString();
    return true;
  }

  reject(goalId: string, reason?: string): boolean {
    const g = this.goals.get(goalId);
    if (!g || g.status !== 'proposed') return false;
    g.status = 'rejected';
    g.updated_at = new Date().toISOString();
    return true;
  }

  startExecution(goalId: string): boolean {
    const g = this.goals.get(goalId);
    if (!g || g.status !== 'approved') return false;
    g.status = 'in_progress';
    g.updated_at = new Date().toISOString();
    return true;
  }

  complete(goalId: string, outcome: GoalOutcome): boolean {
    const g = this.goals.get(goalId);
    if (!g) return false;
    g.status = 'completed';
    g.outcome = outcome;
    g.updated_at = new Date().toISOString();
    return true;
  }

  archive(goalId: string): boolean {
    const g = this.goals.get(goalId);
    if (!g) return false;
    g.status = 'archived';
    g.updated_at = new Date().toISOString();
    return true;
  }

  // ── Queries ──

  getPendingApproval(): AutonomousGoal[] {
    return Array.from(this.goals.values()).filter(g => g.status === 'proposed' && g.requires_approval);
  }

  getReadyForExecution(): AutonomousGoal[] {
    return Array.from(this.goals.values()).filter(g => g.status === 'approved');
  }

  getByCategory(category: GoalCategory): AutonomousGoal[] {
    return Array.from(this.goals.values()).filter(g => g.category === category);
  }

  getByPriority(minPriority: number): AutonomousGoal[] {
    return Array.from(this.goals.values()).filter(g => g.priority >= minPriority);
  }

  getByStatus(status: GoalStatus): AutonomousGoal[] {
    return Array.from(this.goals.values()).filter(g => g.status === status);
  }

  getByTrigger(trigger: GoalTrigger): AutonomousGoal[] {
    return Array.from(this.goals.values()).filter(g => g.trigger === trigger);
  }

  getGoal(goalId: string): AutonomousGoal | undefined {
    return this.goals.get(goalId);
  }

  getScanners(): OpportunityScanner[] {
    return Array.from(this.scanners.values());
  }

  enableAutoApprove(): void {
    this.autoApproveEnabled = true;
  }

  disableAutoApprove(): void {
    this.autoApproveEnabled = false;
  }

  private findActiveGoalForCategory(category: GoalCategory): AutonomousGoal | undefined {
    return Array.from(this.goals.values()).find(
      g => g.category === category && (g.status === 'proposed' || g.status === 'approved' || g.status === 'in_progress')
    );
  }

  getStats() {
    const byStatus: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    for (const g of this.goals.values()) {
      byStatus[g.status] = (byStatus[g.status] ?? 0) + 1;
      byCategory[g.category] = (byCategory[g.category] ?? 0) + 1;
    }
    return {
      total_goals: this.goals.size,
      total_scanners: this.scanners.size,
      auto_approve_enabled: this.autoApproveEnabled,
      by_status: byStatus,
      by_category: byCategory,
    };
  }
}

// Cycle 10 - Autonomous Goal Composition subsystem.
export {
  CompositePrioritizer,
  GoalComposer,
  GoalDecomposer,
  GoalMerger,
  GoalAbandoner,
  GoalSplitter,
  createGoalOps,
} from './composition.js';
export type {
  CompositeScanResult,
  PrioritizedGoal,
  ScannerLogic,
  DecompositionStrategy,
  MergeStrategy,
  AbandonReason,
} from './composition.js';
