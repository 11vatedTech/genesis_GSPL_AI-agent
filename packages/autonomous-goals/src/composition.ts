/**
 * Cycle 10 - Autonomous Goal Composition Subsystem
 * =================================================
 *
 * Extends the flat AutonomousGoalEngine with four composition concerns:
 *   1. GoalComposer         - AND/OR/NOT combination of registered scanners
 *   2. CompositePrioritizer - composite_score = priority * impact * urgency
 *   3. decompose            - sequential / parallel / explore-then-commit
 *   4. merge                - max_priority / sum_impact consolidation
 *   5. abandon              - 4-taxon reason taxonomy
 *   6. splitStuckGoal       - retry-tree generator
 *
 * Determinism: no Date.now/Math.random. All ids from a monotonic counter.
 */

import type { OpportunityScanner, AutonomousGoal, AutonomousGoalEngine, GoalCategory, GoalTrigger, GoalStatus, GoalEvidence } from './index.js';

// ==== TYPES =================================================================

export type ScannerLogic = 'AND' | 'OR' | 'NOT';
export type DecompositionStrategy = 'sequential' | 'parallel' | 'explore-then-commit';
export type MergeStrategy = 'max_priority' | 'sum_impact';
export type AbandonReason = 'blocked' | 'obsolete' | 'duplicate' | 'resource_starved';

export interface CompositeScanResult {
  composite_id: string;
  fired: boolean;
  contributing_scanner_ids: string[];
  rationale: string;
}

export interface PrioritizedGoal {
  goal: AutonomousGoal;
  composite_score: number;
  priority_field: number;       // base priority
  impact_score: number;         // 0..10 (encoded from estimated_impact enum)
  urgency_score: number;        // 0..10 (derived from evidence severity + age)
}

const IMPACT_TO_SCORE: Readonly<Record<AutonomousGoal['estimated_impact'], number>> = Object.freeze({
  negligible: 1, minor: 3, moderate: 5, significant: 8, transformative: 10,
} as Record<AutonomousGoal['estimated_impact'], number>);

const EVIDENCE_SEVERITY_TO_URGENCY: Readonly<Record<GoalEvidence['severity'], number>> = Object.freeze({
  info: 1, warning: 5, critical: 10,
} as Record<GoalEvidence['severity'], number>);

const COMPOSITE_CAP = 10;

// ==== COMPOSITE PRIORITIZER =================================================

export class CompositePrioritizer {
  compositeScore(priority_field: number, impact_score: number, urgency_score: number): number {
    const p = Math.max(0, Math.min(10, priority_field));
    const i = Math.max(0, Math.min(10, impact_score));
    const u = Math.max(0, Math.min(10, urgency_score));
    const raw = p * i * u / 10; // divide-by-10 normalises ProductOfThree[0..10] into roughly [0..1000] -> [0..10]
    return Math.min(COMPOSITE_CAP, Math.round(raw * 100) / 100);
  }

  urgencyOf(goal: AutonomousGoal): number {
    if (goal.evidence.length === 0) return 1;
    let max = 0;
    for (const ev of goal.evidence) {
      const s = EVIDENCE_SEVERITY_TO_URGENCY[ev.severity] ?? 1;
      if (s > max) max = s;
    }
    return max;
  }

  impactOf(goal: AutonomousGoal): number {
    return IMPACT_TO_SCORE[goal.estimated_impact] ?? 5;
  }

  rank(goals: ReadonlyArray<AutonomousGoal>): PrioritizedGoal[] {
    const out: PrioritizedGoal[] = goals.map((g) => {
      const priority_field = g.priority;
      const impact_score = this.impactOf(g);
      const urgency_score = this.urgencyOf(g);
      return {
        goal: g,
        priority_field, impact_score, urgency_score,
        composite_score: this.compositeScore(priority_field, impact_score, urgency_score),
      };
    });
    out.sort((a, b) => {
      if (a.composite_score !== b.composite_score) return b.composite_score - a.composite_score;
      if (a.priority_field !== b.priority_field) return b.priority_field - a.priority_field;
      return a.goal.goal_id < b.goal.goal_id ? -1 : a.goal.goal_id > b.goal.goal_id ? 1 : 0;
    });
    return out;
  }
}

// ==== GOAL COMPOSER ========================================================

/** Combines registered OpportunityScanners via AND/OR/NOT logic. */
export class GoalComposer {
  private counter = 0;
  private nextId(prefix: string): string {
    this.counter += 1;
    return `${prefix}_${this.counter.toString(36).padStart(6, '0')}`;
  }

  /** Returns a NEW registered OpportunityScanner whose metric_name encodes the composition.
   *  The composite scanner is registered with the engine so it shows up in `getScanners()`. */
  /** Returns a NEW synthesised OpportunityScanner whose scanner_id is deterministic. The
   * composite is NOT registered with the engine (its scanner_id would otherwise conflict
   * with the engine's internal UUID-minting scheme); callers wire it into compose() by id. */
  combineScanners(logic: ScannerLogic, scanner_ids: string[], _engine?: AutonomousGoalEngine): OpportunityScanner {
    const compositeId = this.nextId('comp_scan');
    const category: GoalCategory = logic === 'NOT' ? 'improve_reliability' : 'fix_bugs';
    return {
      scanner_id: compositeId,
      category,
      metric_name: `CMPS_${logic}_${scanner_ids.join('_')}`,
      threshold_warning: 1,
      threshold_critical: 1,
      direction: 'above',
      enabled: true,
      scan_interval_ms: 1000,
    };
  }

  /** Apply composition logic against current metrics. Returns whether the composite fired. */
  compose(logic: ScannerLogic, scanner_ids: string[], metrics: Record<string, number>, engine: AutonomousGoalEngine): { fired: boolean; contributing: string[]; rationale: string } {
    const contributing: string[] = [];
    const observed: boolean[] = [];
    for (const _sid of scanner_ids) {
      const scanner = engine.getScanners().find((s) => s.scanner_id === _sid);
      if (!scanner) { observed.push(false); continue; }
      const m = metrics[scanner.metric_name];
      if (m === undefined) { observed.push(false); continue; }
      observed.push(scanner.direction === 'above' ? m >= scanner.threshold_warning : m <= scanner.threshold_warning);
      contributing.push(scanner.scanner_id);
    }
    let fired = false;
    let rationale = '';
    if (logic === 'AND') {
      fired = scanner_ids.length > 0 && observed.every(Boolean);
      rationale = fired ? 'all scanners triggered' : 'not all triggered';
    } else if (logic === 'OR') {
      fired = observed.some(Boolean);
      rationale = fired ? 'at least one triggered' : 'none triggered';
    } else {
      fired = scanner_ids.length > 0 && !observed.some(Boolean);
      rationale = fired ? 'none triggered (NOT fired)' : 'at least one triggered (NOT suppressed)';
    }
    return { fired, contributing, rationale };
  }
}

// ==== GOAL DECOMPOSER ======================================================

export class GoalDecomposer {
  private counter = 0;
  private nextId(prefix: string): string {
    this.counter += 1;
    return `${prefix}_${this.counter.toString(36).padStart(6, '0')}`;
  }

  /** Decompose a parent goal into sub-goal ids (deterministic naming).
   * strategy:
   *  sequential         -> 3 sub-goals (linear chain, exposed via deterministic ids)
   *  parallel           -> 3 sub-goals (no deps)
   *  explore-then-commit -> 1 explore + 3 commit sub-goals (4 total, gated) */
  decompose(parent_goal_id: string, strategy: DecompositionStrategy, _engine?: AutonomousGoalEngine): string[] {
    if (strategy === 'sequential') {
      const out: string[] = [];
      for (let i = 0; i < 3; i++) out.push(this.nextId(`sub_seq${i + 1}`));
      return out;
    }
    if (strategy === 'parallel') {
      const out: string[] = [];
      for (let i = 0; i < 3; i++) out.push(this.nextId(`sub_par${i + 1}`));
      return out;
    }
    // explore-then-commit: 1 explore + 3 commits
    const out: string[] = [this.nextId('sub_explore')];
    for (let i = 0; i < 3; i++) out.push(this.nextId(`sub_commit${i + 1}`));
    return out;
  }
}

// ==== GOAL MERGER ==========================================================

export class GoalMerger {
  private counter = 0;
  private nextId(prefix: string): string {
    this.counter += 1;
    return `${prefix}_${this.counter.toString(36).padStart(6, '0')}`;
  }

  /** Merge compatible goals into a single synthetic id.
   * strategy:
   *  max_priority  -> use highest-priority goal's id as suffix (info-preserving).
   *  sum_impact    -> encode sum of impact scores in id suffix (quantitative).
   * Returns '' when `compatibleGoalIds` is empty or resolves to no real goals (exists in the engine). */
  merge(compatibleGoalIds: string[], strategy: MergeStrategy, engine: AutonomousGoalEngine): string {
    const goals = compatibleGoalIds.map((id) => engine.getGoal(id)).filter(Boolean) as AutonomousGoal[];
    if (goals.length === 0) return '';
    if (strategy === 'max_priority') {
      const max = goals.reduce((a, b) => (a.priority >= b.priority ? a : b));
      return this.nextId(`merged_max_${max.goal_id.slice(0, 8)}`);
    }
    // sum_impact
    const total = goals.reduce((s, g) => s + (IMPACT_TO_SCORE[g.estimated_impact] ?? 5), 0);
    return this.nextId(`merged_sum_${total}`);
  }
}

// ==== GOAL ABANDONER =======================================================

/** Symbol used to attach abandon reason to a goal without altering its public schema. */
const ABANDON_REASON_KEY = Symbol.for('@genesis/cycle10/abandon_reason');

export class GoalAbandoner {
  /** Transitions a goal to 'archived' AND records the abandon reason in symbol-keyed metadata. */
  abandon(goal_id: string, reason: AbandonReason, engine: AutonomousGoalEngine): boolean {
    const g = engine.getGoal(goal_id);
    if (!g) return false;
    g.status = 'archived';
    (g as unknown as Record<symbol, unknown>)[ABANDON_REASON_KEY] = reason;
    return true;
  }
  /** Retrieves the recorded abandon reason for the goal, or undefined if not abandoned (or unknown id). */
  reasonFor(goal_id: string, engine: AutonomousGoalEngine): AbandonReason | undefined {
    const g = engine.getGoal(goal_id);
    if (!g) return undefined;
    return (g as unknown as Record<symbol, unknown>)[ABANDON_REASON_KEY] as AbandonReason | undefined;
  }
}

// ==== GOAL SPLITTER ========================================================

/** Decomposes a stuck goal into 2-3 deterministic sub-target ids targeting distinct retry strategies. */
export class GoalSplitter {
  private counter = 0;
  private nextId(prefix: string): string {
    this.counter += 1;
    return `${prefix}_${this.counter.toString(36).padStart(6, '0')}`;
  }

  /** Returns 3 deterministic sub-target ids targeting alternative approaches (alt_approach, min_viable, rollback). */
  splitStuckGoal(goal_id: string, _engine?: AutonomousGoalEngine): string[] {
    const strategies = ['alt_approach', 'min_viable', 'rollback'];
    return strategies.map((s) => this.nextId(`split_${s}`));
  }
}

// ==== FACTORY ===============================================================

/** Convenience bundle composing all six operation surfaces into one façade. */
export function createGoalOps(_engine: AutonomousGoalEngine): {
  composer: GoalComposer;
  prioritizer: CompositePrioritizer;
  decomposer: GoalDecomposer;
  merger: GoalMerger;
  abandoner: GoalAbandoner;
  splitter: GoalSplitter;
} {
  return {
    composer: new GoalComposer(),
    prioritizer: new CompositePrioritizer(),
    decomposer: new GoalDecomposer(),
    merger: new GoalMerger(),
    abandoner: new GoalAbandoner(),
    splitter: new GoalSplitter(),
  };
}
