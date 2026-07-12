/**
 * GSPL NATIVE REASONING ENGINE — REASONING OVER GSPL OBJECTS (STAGE 8)
 * ======================================================================
 * Reason directly over GSPL Objects. Not prompts. Not text. Not source code.
 *
 * Implements 12 reasoning primitives:
 *   1. Constraint Solving — check satisfiability of constraints on GSPL objects
 *   2. Graph Reasoning — reason over relationships in the cognitive graph
 *   3. Dependency Reasoning — analyze, optimize, and resolve dependencies
 *   4. Causal Reasoning — determine cause-effect relationships
 *   5. Architectural Reasoning — evaluate architectural properties
 *   6. Goal Reasoning — decompose goals, plan execution, track progress
 *   7. Tradeoff Reasoning — multi-criteria decision analysis
 *   8. Resource Reasoning — optimal resource allocation under constraints
 *   9. Temporal Reasoning — reason about ordering, deadlines, and schedules
 *   10. Multi-step Planning — chain reasoning steps for complex problems
 *   11. Counterfactual Reasoning — what-if analysis and alternative evaluation
 *   12. Alternative Generation — generate and evaluate alternative approaches
 *
 * The LLM becomes one reasoning component, NOT the reasoning system.
 */

import { generateUUID } from '@genesis/core-types';

// ═══════════════ CORE TYPES ═══════════════

export interface Constraint {
  constraint_id: string;
  name: string;
  expression: string; // Human-readable constraint
  type: 'hard' | 'soft' | 'temporal' | 'resource' | 'dependency' | 'architectural';
  satisfied: boolean;
  weight: number; // For soft constraints
  dependencies: string[]; // Other constraint IDs
  metadata: Record<string, unknown>;
}

export interface ConstraintSystem {
  system_id: string;
  constraints: Constraint[];
  variables: Record<string, ConstraintVariable>;
  solutions: ConstraintSolution[];
}

export interface ConstraintVariable {
  name: string;
  domain: string[];
  value?: string;
  type: 'categorical' | 'numerical' | 'boolean' | 'set';
}

export interface ConstraintSolution {
  solution_id: string;
  assignments: Record<string, string>;
  satisfied_constraints: number;
  violated_constraints: string[];
  score: number;
  optimal: boolean;
}

export interface GraphReasoningResult {
  central_nodes: string[];
  bottlenecks: string[];
  clusters: Array<{ name: string; members: string[]; cohesion: number }>;
  paths: Array<{ from: string; to: string; path: string[]; distance: number }>;
  critical_nodes: string[];
  graph_summary: string;
}

export interface DependencyNode {
  node_id: string;
  name: string;
  type: 'module' | 'class' | 'function' | 'package' | 'service' | 'data';
  dependencies: string[];
  dependents: string[];
  version?: string;
  is_optional: boolean;
  metadata: Record<string, unknown>;
}

export interface DependencyAnalysis {
  circular_deps: string[][];
  unused_deps: string[];
  missing_deps: string[];
  transitive_deps: Map<string, string[]>;
  dependency_depth: Map<string, number>;
  fan_out: Map<string, number>;
  fan_in: Map<string, number>;
  stability: Map<string, number>;
  abstractness: Map<string, number>;
  distance_from_main_sequence: Map<string, number>;
}

export interface CausalChain {
  chain_id: string;
  events: CausalEvent[];
  confidence: number;
  strength: 'weak' | 'moderate' | 'strong' | 'definitive';
  evidence: string[];
  alternative_chains: string[];
}

export interface CausalEvent {
  event_id: string;
  description: string;
  type: 'cause' | 'effect' | 'intermediate' | 'root_cause';
  timestamp?: string;
  confidence: number;
  evidence: string[];
}

export interface ArchitecturalProperty {
  property_id: string;
  name: string;
  value: number;
  rating: 'poor' | 'fair' | 'good' | 'excellent';
  target?: number;
  recommendations: string[];
}

export interface ArchitectureEvaluation {
  properties: ArchitecturalProperty[];
  overall_quality: number;
  risks: ArchitectureRisk[];
  strengths: string[];
  weaknesses: string[];
  fitness_scores: Record<string, number>;
}

export interface ArchitectureRisk {
  risk_id: string;
  description: string;
  probability: number;
  impact: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  mitigation: string;
  affected_components: string[];
}

export interface Goal {
  goal_id: string;
  name: string;
  description: string;
  type: 'functional' | 'quality' | 'constraint' | 'learning';
  parent_goal?: string;
  sub_goals: string[];
  priority: number;
  status: 'pending' | 'in_progress' | 'blocked' | 'completed' | 'abandoned';
  dependencies: string[];
  estimated_effort: number;
  actual_effort?: number;
  deadline?: string;
  completion_criteria: string[];
}

export interface GoalDecomposition {
  root_goal: Goal;
  all_goals: Map<string, Goal>;
  execution_order: string[];
  critical_path: string[];
  estimated_completion: number;
  risk_score: number;
}

export interface Tradeoff {
  tradeoff_id: string;
  name: string;
  options: TradeoffOption[];
  criteria: TradeoffCriterion[];
  weights: Record<string, number>;
  best_option?: string;
  sensitivity: Record<string, number>;
}

export interface TradeoffOption {
  option_id: string;
  name: string;
  scores: Record<string, number>;
  weighted_score: number;
  rank: number;
}

export interface TradeoffCriterion {
  criterion_id: string;
  name: string;
  description: string;
  type: 'maximize' | 'minimize';
}

export interface ResourceAllocation {
  resource_id: string;
  name: string;
  type: 'compute' | 'memory' | 'storage' | 'bandwidth' | 'time' | 'budget' | 'personnel';
  capacity: number;
  allocated: number;
  available: number;
  allocations: ResourceAssignment[];
}

export interface ResourceAssignment {
  assignment_id: string;
  consumer_id: string;
  amount: number;
  priority: number;
  deadline?: string;
  preemptible: boolean;
}

export interface TemporalConstraint {
  event_id: string;
  name: string;
  earliest_start?: string;
  latest_finish?: string;
  duration?: number;
  depends_on: string[];
  leads_to: string[];
  slack?: number;
}

export interface TemporalSchedule {
  schedule_id: string;
  events: Map<string, TemporalConstraint>;
  start_date: string;
  end_date: string;
  critical_path: string[];
  total_slack: number;
  feasible: boolean;
}

export interface Plan {
  plan_id: string;
  goal: string;
  steps: PlanStep[];
  estimated_steps: number;
  completed_steps: number;
  confidence: number;
}

export interface PlanStep {
  step_id: string;
  description: string;
  prerequisites: string[];
  estimated_duration: number;
  status: 'pending' | 'ready' | 'in_progress' | 'completed' | 'failed';
  assigned_resources: string[];
  fallback?: string;
}

export interface Counterfactual {
  counterfactual_id: string;
  scenario: string;
  what_if: string;
  expected_outcome: string;
  confidence: number;
  probability: number;
  evidence: string[];
  recommendation: string;
}

export interface Alternative {
  alternative_id: string;
  name: string;
  description: string;
  approach: string;
  pros: string[];
  cons: string[];
  feasibility: number;
  effort: 'low' | 'medium' | 'high' | 'extreme';
  risk: number;
  alignment_score: number;
  selected: boolean;
}

// ═══════════════ GSPL REASONING ENGINE ═══════════════

export interface IGsplReasoning {
  readonly engine_name: string;

  // 1. Constraint Solving
  solveConstraints(system: ConstraintSystem): ConstraintSolution[];
  checkSatisfiability(constraints: Constraint[]): { satisfiable: boolean; conflicts: string[][] };
  relaxConstraints(constraints: Constraint[], maxViolations: number): Constraint[];

  // 2. Graph Reasoning
  reasonAboutGraph(nodes: DependencyNode[]): GraphReasoningResult;
  findCriticalPath(nodes: DependencyNode[]): string[];
  identifyBottlenecks(nodes: DependencyNode[]): string[];

  // 3. Dependency Reasoning
  analyzeDependencies(nodes: DependencyNode[]): DependencyAnalysis;
  findCircularDependencies(nodes: DependencyNode[]): string[][];
  optimizeDependencies(nodes: DependencyNode[]): { removals: string[]; additions: string[] };

  // 4. Causal Reasoning
  traceCausalChain(events: CausalEvent[]): CausalChain;
  findRootCause(events: CausalEvent[]): CausalEvent | null;
  generateCausalHypotheses(observedEffects: CausalEvent[], possibleCauses: CausalEvent[]): CausalChain[];

  // 5. Architectural Reasoning
  evaluateArchitecture(properties: ArchitecturalProperty[]): ArchitectureEvaluation;
  assessModularity(dependencies: DependencyNode[]): number;
  detectArchitecturalRisks(evaluation: ArchitectureEvaluation): ArchitectureRisk[];

  // 6. Goal Reasoning
  decomposeGoal(goal: Goal, allGoals: Goal[]): GoalDecomposition;
  findGoalConflicts(goals: Goal[]): Array<{ goal_a: string; goal_b: string; conflict: string }>;
  optimizeGoalOrder(goals: Goal[]): string[];

  // 7. Tradeoff Reasoning
  evaluateTradeoffs(tradeoff: Tradeoff): Tradeoff;
  multiCriteriaDecision(options: TradeoffOption[], criteria: TradeoffCriterion[], weights: Record<string, number>): TradeoffOption[];
  sensitivityAnalysis(tradeoff: Tradeoff, parameter: string, range: [number, number]): Record<string, number>;

  // 8. Resource Reasoning
  allocateResources(resources: ResourceAllocation[], demands: ResourceAssignment[]): ResourceAllocation[];
  findResourceConflicts(allocations: ResourceAllocation[]): Array<{ resource: string; overcommitted: number }>;
  optimizeResourceUtilization(allocations: ResourceAllocation[]): ResourceAllocation[];

  // 9. Temporal Reasoning
  scheduleEvents(events: TemporalConstraint[]): TemporalSchedule;
  detectTemporalConflicts(schedule: TemporalSchedule): TemporalConstraint[];
  optimizeSchedule(schedule: TemporalSchedule): TemporalSchedule;

  // 10. Multi-step Planning
  createPlan(goal: string, steps: PlanStep[]): Plan;
  findBlockers(plan: Plan): PlanStep[];
  suggestNextSteps(plan: Plan, maxSteps?: number): PlanStep[];

  // 11. Counterfactual Reasoning
  generateCounterfactuals(baseScenario: string, alternatives: string[]): Counterfactual[];
  evaluateCounterfactual(scenario: Counterfactual): Counterfactual;
  recommendFromCounterfactuals(counterfactuals: Counterfactual[]): Counterfactual | null;

  // 12. Alternative Generation
  generateAlternatives(problem: string, constraints: string[]): Alternative[];
  rankAlternatives(alternatives: Alternative[], criteria: Record<string, number>): Alternative[];
  selectBestAlternative(alternatives: Alternative[]): Alternative | null;

  getStats(): Record<string, unknown>;
}

export class GsplReasoningEngine implements IGsplReasoning {
  readonly engine_name = 'gsplReasoning';

  // ═══════════════ 1. CONSTRAINT SOLVING ═══════════════

  solveConstraints(system: ConstraintSystem): ConstraintSolution[] {
    const solutions: ConstraintSolution[] = [];
    const variables = Object.keys(system.variables);

    if (variables.length === 0) {
      return [{ solution_id: `sol_${generateUUID()}`, assignments: {}, satisfied_constraints: 0, violated_constraints: [], score: 1, optimal: true }];
    }

    // Brute-force search over variable domains (limited to reasonable size)
    const domainSizes = variables.map(v => system.variables[v]!.domain.length);
    const totalCombinations = domainSizes.reduce((a, b) => a * b, 1);
    const maxCombinations = 10000;

    if (totalCombinations <= maxCombinations) {
      const domains = variables.map(v => system.variables[v]!.domain);
      const indices = new Array(variables.length).fill(0);
      let bestScore = -Infinity;
      let bestSolution: ConstraintSolution | null = null;

      let done = false;
      while (!done) {
        const assignments: Record<string, string> = {};
        for (let i = 0; i < variables.length; i++) {
          assignments[variables[i]!] = domains[i]![indices[i]!]!;
        }

        const result = this.evaluateAssignments(system.constraints, assignments);
        const solution: ConstraintSolution = {
          solution_id: `sol_${generateUUID()}`,
          assignments,
          satisfied_constraints: result.satisfied,
          violated_constraints: result.violated,
          score: result.satisfied - result.violated.length * 0.5,
          optimal: false,
        };

        if (solution.score > bestScore) {
          bestScore = solution.score;
          bestSolution = solution;
        }
        solutions.push(solution);

        // Increment indices (odometer-style counter)
        let carry = 1;
        for (let i = variables.length - 1; i >= 0 && carry > 0; i--) {
          indices[i] = (indices[i] ?? 0) + carry;
          if ((indices[i] ?? 0) >= domainSizes[i]!) {
            indices[i] = 0;
            carry = 1;
          } else {
            carry = 0;
          }
        }
        if (carry === 1 && indices.every(v => v === 0)) done = true;
      }

      if (bestSolution) bestSolution.optimal = true;
      return solutions.sort((a, b) => b.score - a.score).slice(0, 20);
    }

    // Too many combinations; use greedy constructive approach
    return this.constructGreedySolutions(system);
  }

  checkSatisfiability(constraints: Constraint[]): { satisfiable: boolean; conflicts: string[][] } {
    const conflicts: string[][] = [];
    const hardConstraints = constraints.filter(c => c.type === 'hard');

    // Check for direct contradictions (simplified)
    for (let i = 0; i < hardConstraints.length; i++) {
      for (let j = i + 1; j < hardConstraints.length; j++) {
        if (hardConstraints[i]!.dependencies.includes(hardConstraints[j]!.constraint_id) &&
            hardConstraints[j]!.dependencies.includes(hardConstraints[i]!.constraint_id)) {
          conflicts.push([hardConstraints[i]!.constraint_id, hardConstraints[j]!.constraint_id]);
        }
      }
    }

    return { satisfiable: conflicts.length === 0, conflicts };
  }

  relaxConstraints(constraints: Constraint[], maxViolations: number): Constraint[] {
    const sorted = [...constraints].sort((a, b) => {
      if (a.type === 'hard' && b.type !== 'hard') return -1;
      if (a.type !== 'hard' && b.type === 'hard') return 1;
      return a.weight - b.weight;
    });

    // Keep hard constraints, relax soft ones starting from lowest weight
    return sorted.map((c, i) => {
      if (c.type === 'soft' && i >= (sorted.length - maxViolations)) {
        return { ...c, weight: c.weight * 0.5 };
      }
      return c;
    });
  }

  // ═══════════════ 2. GRAPH REASONING ═══════════════

  reasonAboutGraph(nodes: DependencyNode[]): GraphReasoningResult {
    const nodeMap = new Map(nodes.map(n => [n.node_id, n]));

    // Central nodes (high degree)
    const central = nodes.map(n => ({
      id: n.node_id,
      degree: n.dependencies.length + n.dependents.length,
    })).sort((a, b) => b.degree - a.degree).slice(0, 5);

    // Bottlenecks (nodes with many dependents but few dependencies)
    const bottlenecks = nodes
      .filter(n => n.dependents.length > 3 && n.dependencies.length <= 2)
      .map(n => n.node_id);

    // Clusters (simplified community detection)
    const clusters = this.detectClusters(nodes);

    // Critical nodes (removing them would disconnect the graph)
    const critical = this.findArticulationPoints(nodes);

    return {
      central_nodes: central.map(c => c.id),
      bottlenecks,
      clusters: clusters.map(c => ({ name: `cluster_${c.id}`, members: c.members, cohesion: c.cohesion })),
      paths: [],
      critical_nodes: critical,
      graph_summary: `${nodes.length} nodes, ${nodes.reduce((s, n) => s + n.dependencies.length, 0)} edges, ${clusters.length} clusters`,
    };
  }

  findCriticalPath(nodes: DependencyNode[]): string[] {
    // Topological sort + longest path for critical path
    const inDegree = new Map<string, number>();
    const adj = new Map<string, string[]>();

    for (const n of nodes) {
      inDegree.set(n.node_id, n.dependencies.length);
      for (const dep of n.dependencies) {
        const list = adj.get(dep) ?? [];
        list.push(n.node_id);
        adj.set(dep, list);
      }
    }

    // Kahn's algorithm for topological sort
    const queue: string[] = [];
    for (const n of nodes) {
      if ((inDegree.get(n.node_id) ?? 0) === 0) queue.push(n.node_id);
    }

    const dist = new Map<string, number>();
    const prev = new Map<string, string>();
    for (const n of nodes) dist.set(n.node_id, 0);

    while (queue.length > 0) {
      const u = queue.shift()!;
      for (const v of (adj.get(u) ?? [])) {
        const newDist = (dist.get(u) ?? 0) + 1;
        if (newDist > (dist.get(v) ?? 0)) {
          dist.set(v, newDist);
          prev.set(v, u);
        }
        const newInDeg = (inDegree.get(v) ?? 1) - 1;
        inDegree.set(v, newInDeg);
        if (newInDeg === 0) queue.push(v);
      }
    }

    // Find furthest node
    let maxDist = 0;
    let furthest = nodes[0]?.node_id ?? '';
    for (const n of nodes) {
      if ((dist.get(n.node_id) ?? 0) > maxDist) {
        maxDist = dist.get(n.node_id) ?? 0;
        furthest = n.node_id;
      }
    }

    // Reconstruct path
    const path: string[] = [];
    let curr: string | undefined = furthest;
    while (curr) {
      path.unshift(curr);
      curr = prev.get(curr);
    }

    return path;
  }

  identifyBottlenecks(nodes: DependencyNode[]): string[] {
    return nodes
      .filter(n => n.dependents.length >= 3 && n.dependencies.length <= 1)
      .map(n => n.node_id);
  }

  // ═══════════════ 3. DEPENDENCY REASONING ═══════════════

  analyzeDependencies(nodes: DependencyNode[]): DependencyAnalysis {
    const circular = this.findCircularDependencies(nodes);
    const nodeMap = new Map(nodes.map(n => [n.node_id, n]));

    // Transitive dependencies
    const transitive = new Map<string, string[]>();
    for (const node of nodes) {
      const visited = new Set<string>();
      const queue = [...node.dependencies];
      while (queue.length > 0) {
        const curr = queue.shift()!;
        if (visited.has(curr)) continue;
        visited.add(curr);
        const depNode = nodeMap.get(curr);
        if (depNode) queue.push(...depNode.dependencies.filter(d => !visited.has(d)));
      }
      node.dependencies.forEach(d => visited.delete(d));
      transitive.set(node.node_id, Array.from(visited));
    }

    // Depth
    const depth = new Map<string, number>();
    for (const node of nodes) {
      depth.set(node.node_id, this.computeDepth(node, nodes, new Set()));
    }

    // Fan-out, fan-in
    const fanOut = new Map<string, number>();
    const fanIn = new Map<string, number>();
    for (const n of nodes) {
      fanOut.set(n.node_id, transitive.get(n.node_id)?.length ?? 0);
      fanIn.set(n.node_id, nodes.filter(other => other.dependencies.includes(n.node_id)).length);
    }

    // Stability and abstractness (Martin metrics)
    const stability = new Map<string, number>();
    const abstractness = new Map<string, number>();
    const distFromMain = new Map<string, number>();
    for (const n of nodes) {
      const ce = fanOut.get(n.node_id) ?? 0;
      const ca = fanIn.get(n.node_id) ?? 0;
      const total = ce + ca;
      const s = total > 0 ? ce / total : 0;
      stability.set(n.node_id, Math.round(s * 100) / 100);
      abstractness.set(n.node_id, 0.5); // Would need code analysis
      distFromMain.set(n.node_id, Math.abs(s + 0.5 - 1));
    }

    return {
      circular_deps: circular,
      unused_deps: [],
      missing_deps: [],
      transitive_deps: transitive,
      dependency_depth: depth,
      fan_out: fanOut,
      fan_in: fanIn,
      stability,
      abstractness,
      distance_from_main_sequence: distFromMain,
    };
  }

  findCircularDependencies(nodes: DependencyNode[]): string[][] {
    const cycles: string[][] = [];
    const WHITE = 0, GRAY = 1, BLACK = 2;
    const color = new Map<string, number>();
    const parent = new Map<string, string>();

    for (const n of nodes) color.set(n.node_id, WHITE);

    const dfs = (u: string): void => {
      color.set(u, GRAY);
      const node = nodes.find(n => n.node_id === u);
      if (!node) return;
      for (const v of node.dependencies) {
        if (color.get(v) === GRAY) {
          const cycle: string[] = [v];
          let curr = u;
          while (curr !== v) {
            cycle.push(curr);
            curr = parent.get(curr) ?? '';
            if (!curr || cycle.length > nodes.length) break;
          }
          cycle.push(v);
          cycles.push(cycle);
        } else if (color.get(v) === WHITE) {
          parent.set(v, u);
          dfs(v);
        }
      }
      color.set(u, BLACK);
    };

    for (const n of nodes) {
      if (color.get(n.node_id) === WHITE) dfs(n.node_id);
    }

    return cycles;
  }

  optimizeDependencies(nodes: DependencyNode[]): { removals: string[]; additions: string[] } {
    const removals: string[] = [];
    const additions: string[] = [];
    const nodeMap = new Map(nodes.map(n => [n.node_id, n]));

    for (const node of nodes) {
      // Suggest removing unused transitive dependencies
      const directDeps = new Set(node.dependencies);
      for (const dep of node.dependencies) {
        // If dep is already reachable through another dependency, it's redundant
        for (const otherDep of node.dependencies) {
          if (otherDep === dep) continue;
          const transitiveDeps = this.getAllTransitiveDeps(otherDep, nodeMap, new Set());
          if (transitiveDeps.has(dep)) {
            removals.push(`${node.node_id}→${dep} (transitive via ${otherDep})`);
            break;
          }
        }
      }
    }

    return { removals, additions };
  }

  // ═══════════════ 4. CAUSAL REASONING ═══════════════

  traceCausalChain(events: CausalEvent[]): CausalChain {
    const causes = events.filter(e => e.type === 'cause' || e.type === 'root_cause');
    const effects = events.filter(e => e.type === 'effect');

    const confidence = events.length > 0
      ? events.reduce((s, e) => s + e.confidence, 0) / events.length
      : 0.5;

    return {
      chain_id: `cc_${generateUUID()}`,
      events,
      confidence,
      strength: confidence > 0.8 ? 'strong' : confidence > 0.5 ? 'moderate' : 'weak',
      evidence: events.flatMap(e => e.evidence),
      alternative_chains: [],
    };
  }

  findRootCause(events: CausalEvent[]): CausalEvent | null {
    const rootCauses = events.filter(e => e.type === 'root_cause');
    if (rootCauses.length > 0) return rootCauses[0]!;

    // Heuristic: the cause with most outgoing evidence and fewest incoming
    const causes = events.filter(e => e.type === 'cause');
    if (causes.length === 0) return null;

    return causes.sort((a, b) =>
      (b.confidence + b.evidence.length * 0.2) - (a.confidence + a.evidence.length * 0.2)
    )[0]!;
  }

  generateCausalHypotheses(observedEffects: CausalEvent[], possibleCauses: CausalEvent[]): CausalChain[] {
    const chains: CausalChain[] = [];

    for (const cause of possibleCauses) {
      const fullChain = [cause, ...observedEffects];
      chains.push({
        chain_id: `ch_${generateUUID()}`,
        events: fullChain,
        confidence: (cause.confidence + observedEffects.reduce((s, e) => s + e.confidence, 0)) / (observedEffects.length + 1),
        strength: 'moderate',
        evidence: cause.evidence,
        alternative_chains: [],
      });
    }

    return chains.sort((a, b) => b.confidence - a.confidence);
  }

  // ═══════════════ 5. ARCHITECTURAL REASONING ═══════════════

  evaluateArchitecture(properties: ArchitecturalProperty[]): ArchitectureEvaluation {
    const overallRating = properties.reduce((s, p) => {
      const ratingScore = { poor: 25, fair: 50, good: 75, excellent: 100 } as Record<string, number>;
      return s + (ratingScore[p.rating] ?? 50);
    }, 0) / (properties.length || 1);

    const risks = this.detectArchitecturalRisks({ properties, overall_quality: overallRating, risks: [], strengths: [], weaknesses: [], fitness_scores: {} });

    return {
      properties,
      overall_quality: Math.round(overallRating),
      risks,
      strengths: properties.filter(p => p.rating === 'good' || p.rating === 'excellent').map(p => p.name),
      weaknesses: properties.filter(p => p.rating === 'poor' || p.rating === 'fair').map(p => `Low ${p.name}: ${p.rating}`),
      fitness_scores: {},
    };
  }

  assessModularity(dependencies: DependencyNode[]): number {
    if (dependencies.length === 0) return 1;

    // Internal vs external dependencies ratio
    let internalDeps = 0;
    let externalDeps = 0;
    const nodeIds = new Set(dependencies.map(n => n.node_id));

    for (const node of dependencies) {
      for (const dep of node.dependencies) {
        if (nodeIds.has(dep)) internalDeps++;
        else externalDeps++;
      }
    }

    const total = internalDeps + externalDeps;
    return total > 0 ? internalDeps / total : 0.5;
  }

  detectArchitecturalRisks(evaluation: ArchitectureEvaluation): ArchitectureRisk[] {
    const risks: ArchitectureRisk[] = [];

    for (const prop of evaluation.properties) {
      if (prop.rating === 'poor') {
        risks.push({
          risk_id: `risk_${generateUUID()}`,
          description: `Poor ${prop.name} (${prop.value})`,
          probability: 0.7,
          impact: 0.8,
          severity: 'critical',
          mitigation: prop.recommendations[0] ?? 'Improve architectural property',
          affected_components: [],
        });
      } else if (prop.rating === 'fair') {
        risks.push({
          risk_id: `risk_${generateUUID()}`,
          description: `Fair ${prop.name} (${prop.value})`,
          probability: 0.4,
          impact: 0.5,
          severity: 'medium',
          mitigation: prop.recommendations[0] ?? 'Monitor and improve',
          affected_components: [],
        });
      }
    }

    return risks;
  }

  // ═══════════════ 6. GOAL REASONING ═══════════════

  decomposeGoal(goal: Goal, allGoals: Goal[]): GoalDecomposition {
    const goalMap = new Map(allGoals.map(g => [g.goal_id, g]));
    const allCollected = new Map<string, Goal>();

    const collect = (g: Goal) => {
      allCollected.set(g.goal_id, g);
      for (const subId of g.sub_goals) {
        const sub = goalMap.get(subId);
        if (sub && !allCollected.has(subId)) collect(sub);
      }
    };
    collect(goal);

    // Compute execution order (topological sort by dependencies)
    const order = this.topologicalSortGoals(Array.from(allCollected.values()));

    // Critical path: longest chain through goal tree
    const criticalPath = this.findCriticalGoalPath(goal, goalMap);

    const totalEffort = Array.from(allCollected.values()).reduce((s, g) => s + g.estimated_effort, 0);
    const blocked = Array.from(allCollected.values()).filter(g => g.status === 'blocked').length;

    return {
      root_goal: goal,
      all_goals: allCollected,
      execution_order: order,
      critical_path: criticalPath,
      estimated_completion: totalEffort,
      risk_score: blocked / Math.max(allCollected.size, 1),
    };
  }

  findGoalConflicts(goals: Goal[]): Array<{ goal_a: string; goal_b: string; conflict: string }> {
    const conflicts: Array<{ goal_a: string; goal_b: string; conflict: string }> = [];

    for (let i = 0; i < goals.length; i++) {
      for (let j = i + 1; j < goals.length; j++) {
        const a = goals[i]!;
        const b = goals[j]!;

        // Resource conflict
        if (a.estimated_effort + b.estimated_effort > 100) {
          conflicts.push({ goal_a: a.goal_id, goal_b: b.goal_id, conflict: 'Resource contention' });
        }
        // Circular dependency
        if (a.dependencies.includes(b.goal_id) && b.dependencies.includes(a.goal_id)) {
          conflicts.push({ goal_a: a.goal_id, goal_b: b.goal_id, conflict: 'Circular dependency' });
        }
      }
    }

    return conflicts;
  }

  optimizeGoalOrder(goals: Goal[]): string[] {
    return this.topologicalSortGoals(goals);
  }

  // ═══════════════ 7. TRADEOFF REASONING ═══════════════

  evaluateTradeoffs(tradeoff: Tradeoff): Tradeoff {
    const ranked = this.multiCriteriaDecision(tradeoff.options, tradeoff.criteria, tradeoff.weights);
    return { ...tradeoff, options: ranked, best_option: ranked[0]?.option_id };
  }

  multiCriteriaDecision(options: TradeoffOption[], criteria: TradeoffCriterion[], weights: Record<string, number>): TradeoffOption[] {
    // Create new objects to avoid mutating inputs
    const scored = options.map(opt => {
      let weightedScore = 0;
      for (const crit of criteria) {
        const score = opt.scores[crit.criterion_id] ?? 0;
        const weight = weights[crit.criterion_id] ?? 0;
        weightedScore += score * weight;
      }
      return { ...opt, weighted_score: Math.round(weightedScore * 100) / 100 };
    });

    return scored.sort((a, b) => b.weighted_score - a.weighted_score).map((opt, i) => ({ ...opt, rank: i + 1 }));
  }

  sensitivityAnalysis(tradeoff: Tradeoff, parameter: string, range: [number, number]): Record<string, number> {
    const results: Record<string, number> = {};
    const [min, max] = range;
    const steps = 10;

    for (let i = 0; i <= steps; i++) {
      const value = min + (max - min) * (i / steps);
      const modifiedWeights = { ...tradeoff.weights, [parameter]: value };
      const ranked = this.multiCriteriaDecision(tradeoff.options, tradeoff.criteria, modifiedWeights);
      ranked.forEach(opt => {
        results[`${opt.option_id}_w${value.toFixed(1)}`] = opt.weighted_score;
      });
    }

    return results;
  }

  // ═══════════════ 8. RESOURCE REASONING ═══════════════

  allocateResources(resources: ResourceAllocation[], demands: ResourceAssignment[]): ResourceAllocation[] {
    const result = resources.map(r => ({ ...r, allocations: [...r.allocations] }));

    const sorted = [...demands].sort((a, b) => b.priority - a.priority);

    for (const demand of sorted) {
      const resource = result.find(r => r.type === 'compute' || r.available >= demand.amount);
      if (resource && resource.available >= demand.amount) {
        resource.allocations.push(demand);
        resource.allocated += demand.amount;
        resource.available -= demand.amount;
      }
    }

    return result;
  }

  findResourceConflicts(allocations: ResourceAllocation[]): Array<{ resource: string; overcommitted: number }> {
    return allocations
      .filter(r => r.allocated > r.capacity)
      .map(r => ({ resource: r.name, overcommitted: r.allocated - r.capacity }));
  }

  optimizeResourceUtilization(allocations: ResourceAllocation[]): ResourceAllocation[] {
    return allocations.map(r => {
      if (r.allocated > r.capacity) {
        // Remove lowest priority allocations first
        const sorted = [...r.allocations].sort((a, b) => a.priority - b.priority);
        let total = r.allocated;
        const kept: ResourceAssignment[] = [];
        for (const a of sorted) {
          if (total <= r.capacity) break;
          if (a.preemptible) {
            total -= a.amount;
          } else {
            kept.push(a);
          }
        }
        return { ...r, allocations: kept, allocated: kept.reduce((s, a) => s + a.amount, 0), available: r.capacity - kept.reduce((s, a) => s + a.amount, 0) };
      }
      return r;
    });
  }

  // ═══════════════ 9. TEMPORAL REASONING ═══════════════

  scheduleEvents(events: TemporalConstraint[]): TemporalSchedule {
    const eventMap = new Map(events.map(e => [e.event_id, { ...e }]));

    // Forward pass: compute earliest start
    const sorted = this.topologicalSortEvents(events);
    const now = new Date();
    let currentTime = now.getTime();

    for (const eventId of sorted) {
      const event = eventMap.get(eventId);
      if (!event) continue;

      let earliest = currentTime;
      for (const depId of event.depends_on) {
        const dep = eventMap.get(depId);
        if (dep?.earliest_start) {
          const depEnd = new Date(dep.earliest_start).getTime() + (dep.duration ?? 0);
          if (depEnd > earliest) earliest = depEnd;
        }
      }
      event.earliest_start = new Date(earliest).toISOString();
      if (event.duration) {
        currentTime = earliest + event.duration;
      }
    }

    // Critical path
    const endTimes = sorted.map(id => {
      const e = eventMap.get(id);
      return e ? new Date(e.earliest_start!).getTime() + (e.duration ?? 0) : 0;
    });
    const maxEnd = Math.max(...endTimes, now.getTime());

    const criticalPath = sorted.filter(id => {
      const e = eventMap.get(id);
      return e && new Date(e.earliest_start!).getTime() + (e.duration ?? 0) >= maxEnd;
    });

    return {
      schedule_id: `sched_${generateUUID()}`,
      events: eventMap,
      start_date: now.toISOString(),
      end_date: new Date(maxEnd).toISOString(),
      critical_path: criticalPath,
      total_slack: 0,
      feasible: true,
    };
  }

  detectTemporalConflicts(schedule: TemporalSchedule): TemporalConstraint[] {
    const conflicts: TemporalConstraint[] = [];
    const events = Array.from(schedule.events.entries());

    for (let i = 0; i < events.length; i++) {
      for (let j = i + 1; j < events.length; j++) {
        const a = events[i]![1];
        const b = events[j]![1];
        if (a.earliest_start && b.earliest_start) {
          const aStart = new Date(a.earliest_start).getTime();
          const aEnd = aStart + (a.duration ?? 0);
          const bStart = new Date(b.earliest_start).getTime();
          const bEnd = bStart + (b.duration ?? 0);
          if ((aStart < bEnd && aEnd > bStart) && !a.depends_on.includes(b.event_id) && !b.depends_on.includes(a.event_id)) {
            conflicts.push(a, b);
          }
        }
      }
    }

    return conflicts;
  }

  optimizeSchedule(schedule: TemporalSchedule): TemporalSchedule {
    const conflicts = this.detectTemporalConflicts(schedule);
    if (conflicts.length === 0) return schedule;

    // Simple optimization: serialize conflicting events
    const conflictIds = new Set(conflicts.map(c => c.event_id));
    const events = Array.from(schedule.events.values());
    let offset = 0;
    for (const event of events) {
      if (conflictIds.has(event.event_id)) {
        if (event.earliest_start) {
          event.earliest_start = new Date(
            new Date(event.earliest_start).getTime() + offset
          ).toISOString();
          offset += event.duration ?? 60000;
        }
      }
    }

    return schedule;
  }

  // ═══════════════ 10. MULTI-STEP PLANNING ═══════════════

  createPlan(goal: string, steps: PlanStep[]): Plan {
    return {
      plan_id: `plan_${generateUUID()}`,
      goal,
      steps,
      estimated_steps: steps.length,
      completed_steps: steps.filter(s => s.status === 'completed').length,
      confidence: 0.8,
    };
  }

  findBlockers(plan: Plan): PlanStep[] {
    return plan.steps.filter(s =>
      s.status === 'ready' || s.status === 'in_progress'
    ).filter(s =>
      s.prerequisites.some(prereq =>
        !plan.steps.find(ps => ps.step_id === prereq && ps.status === 'completed')
      )
    );
  }

  suggestNextSteps(plan: Plan, maxSteps: number = 3): PlanStep[] {
    return plan.steps
      .filter(s => s.status === 'pending')
      .filter(s => s.prerequisites.every(prereq =>
        plan.steps.find(ps => ps.step_id === prereq && ps.status === 'completed')
      ))
      .slice(0, maxSteps);
  }

  // ═══════════════ 11. COUNTERFACTUAL REASONING ═══════════════

  generateCounterfactuals(baseScenario: string, alternatives: string[]): Counterfactual[] {
    return alternatives.map(alt => ({
      counterfactual_id: `cf_${generateUUID()}`,
      scenario: baseScenario,
      what_if: alt,
      expected_outcome: `If ${alt}, then the outcome would differ from baseline`,
      confidence: 0.5,
      probability: 1 / (alternatives.length + 1),
      evidence: [],
      recommendation: `Consider ${alt} as an alternative`,
    }));
  }

  evaluateCounterfactual(scenario: Counterfactual): Counterfactual {
    // Heuristic evaluation based on feasibility and evidence
    const feasibility = scenario.probability > 0.3 ? 0.7 : 0.3;
    const evidenceStrength = scenario.evidence.length > 0 ? 0.8 : 0.4;
    return {
      ...scenario,
      confidence: (feasibility + evidenceStrength) / 2,
    };
  }

  recommendFromCounterfactuals(counterfactuals: Counterfactual[]): Counterfactual | null {
    if (counterfactuals.length === 0) return null;
    return counterfactuals.sort((a, b) => b.confidence - a.confidence)[0]!;
  }

  // ═══════════════ 12. ALTERNATIVE GENERATION ═══════════════

  generateAlternatives(problem: string, constraints: string[]): Alternative[] {
    // Generate structured alternatives based on patterns
    const templates: Array<Omit<Alternative, 'alternative_id' | 'pros' | 'cons' | 'selected'>> = [
      { name: 'Minimal approach', description: `Minimal solution to ${problem}`, approach: 'Minimal implementation', feasibility: 0.9, effort: 'low', risk: 0.2, alignment_score: 0.7 },
      { name: 'Standard approach', description: `Standard solution to ${problem}`, approach: 'Industry-standard implementation', feasibility: 0.8, effort: 'medium', risk: 0.3, alignment_score: 0.8 },
      { name: 'Comprehensive approach', description: `Comprehensive solution to ${problem}`, approach: 'Full-featured implementation', feasibility: 0.6, effort: 'high', risk: 0.5, alignment_score: 0.9 },
      { name: 'Innovative approach', description: `Innovative solution to ${problem}`, approach: 'Novel implementation approach', feasibility: 0.4, effort: 'high', risk: 0.6, alignment_score: 0.8 },
    ];

    return templates.map(t => ({
      alternative_id: `alt_${generateUUID()}`,
      ...t,
      pros: [t.approach, `Feasibility: ${(t.feasibility * 100).toFixed(0)}%`],
      cons: constraints.slice(0, 3),
      selected: false,
    }));
  }

  rankAlternatives(alternatives: Alternative[], criteria: Record<string, number>): Alternative[] {
    const scored = alternatives.map(alt => {
      let score = 0;
      score += alt.feasibility * (criteria.feasibility ?? 1);
      score += (1 - alt.risk) * (criteria.risk_weight ?? 1);
      score += alt.alignment_score * (criteria.alignment ?? 1);
      const effortScore = { low: 1, medium: 0.7, high: 0.4, extreme: 0.2 } as Record<string, number>;
      score += (effortScore[alt.effort] ?? 0.5) * (criteria.effort ?? 1);
      return { ...alt, alignment_score: score };
    });

    return scored.sort((a, b) => b.alignment_score - a.alignment_score);
  }

  selectBestAlternative(alternatives: Alternative[]): Alternative | null {
    if (alternatives.length === 0) return null;
    const ranked = this.rankAlternatives(alternatives, { feasibility: 1, risk_weight: 1, alignment: 1, effort: 1 });
    ranked[0]!.selected = true;
    return ranked[0]!;
  }

  // ═══════════════ STATS ═══════════════

  getStats(): Record<string, unknown> {
    return {
      engine: 'gsplReasoning',
      capabilities: 12,
      primitives: [
        'constraint_solving', 'graph_reasoning', 'dependency_reasoning',
        'causal_reasoning', 'architectural_reasoning', 'goal_reasoning',
        'tradeoff_reasoning', 'resource_reasoning', 'temporal_reasoning',
        'multi_step_planning', 'counterfactual_reasoning', 'alternative_generation',
      ],
    };
  }

  // ═══════════════ PRIVATE HELPERS ═══════════════

  private evaluateAssignments(constraints: Constraint[], assignments: Record<string, string>): { satisfied: number; violated: string[] } {
    let satisfied = 0;
    const violated: string[] = [];

    for (const c of constraints) {
      // Check dependencies are assigned, and if expression provided, check basic conditions
      const depsSatisfied = c.dependencies.every(d => assignments[d] !== undefined);
      const exprSatisfied = c.expression ? this.checkBasicExpression(c.expression, assignments) : true;
      if (depsSatisfied && exprSatisfied) {
        satisfied++;
      } else {
        violated.push(c.constraint_id);
      }
    }

    return { satisfied, violated };
  }

  private checkBasicExpression(expr: string, assignments: Record<string, string>): boolean {
    try {
      // Support basic expressions like "x != y", "x == value", "x > value"
      const resolved = expr.replace(/\b([a-zA-Z_]\w*)\b/g, (match, name) =>
        assignments[name] !== undefined ? JSON.stringify(assignments[name]) : match
      );
      // Only evaluate very simple/safe expressions
      if (/^[\w\s'":,.!=<>*/+\-()[\]{}]+$/.test(resolved)) {
        // eslint-disable-next-line no-eval
        const result = Function(`"use strict"; return (${resolved})`)();
        return Boolean(result);
      }
      return true; // Complex expressions default to satisfied
    } catch {
      return true; // Parse errors default to satisfied
    }
  }

  private constructGreedySolutions(system: ConstraintSystem): ConstraintSolution[] {
    const variables = Object.keys(system.variables);
    const assignments: Record<string, string> = {};

    for (const v of variables) {
      const domain = system.variables[v]!.domain;
      assignments[v] = domain[0] ?? 'default';
    }

    const result = this.evaluateAssignments(system.constraints, assignments);
    return [{
      solution_id: `sol_${generateUUID()}`,
      assignments,
      satisfied_constraints: result.satisfied,
      violated_constraints: result.violated,
      score: result.satisfied,
      optimal: false,
    }];
  }

  private detectClusters(nodes: DependencyNode[]): Array<{ id: string; members: string[]; cohesion: number }> {
    const clusters: Array<{ id: string; members: string[]; cohesion: number }> = [];
    const visited = new Set<string>();
    const nodeMap = new Map(nodes.map(n => [n.node_id, n]));

    for (const node of nodes) {
      if (visited.has(node.node_id)) continue;
      const cluster: string[] = [];
      const queue = [node.node_id];

      while (queue.length > 0) {
        const curr = queue.shift()!;
        if (visited.has(curr)) continue;
        visited.add(curr);
        cluster.push(curr);
        const n = nodeMap.get(curr);
        if (n) {
          for (const dep of [...n.dependencies, ...n.dependents]) {
            if (!visited.has(dep)) queue.push(dep);
          }
        }
      }

      if (cluster.length > 0) {
        // Compute cohesion
        let internalEdges = 0;
        for (const id of cluster) {
          const n = nodeMap.get(id);
          if (n) {
            for (const dep of n.dependencies) {
              if (cluster.includes(dep)) internalEdges++;
            }
          }
        }
        const maxEdges = cluster.length * (cluster.length - 1);
        const cohesion = maxEdges > 0 ? internalEdges / maxEdges : 0;
        clusters.push({ id: `cluster_${clusters.length}`, members: cluster, cohesion });
      }
    }

    return clusters;
  }

  private findArticulationPoints(nodes: DependencyNode[]): string[] {
    const articulationPoints: string[] = [];
    const nodeMap = new Map(nodes.map(n => [n.node_id, n]));

    for (const node of nodes) {
      if (node.dependents.length <= 1) continue;

      // Check if removing this node disconnects the graph
      const visited = new Set<string>();
      const startNode = nodes.find(n => n.node_id !== node.node_id);
      if (!startNode) continue;

      const queue = [startNode.node_id];
      while (queue.length > 0) {
        const curr = queue.shift()!;
        if (visited.has(curr) || curr === node.node_id) continue;
        visited.add(curr);
        const n = nodeMap.get(curr);
        if (n) {
          for (const dep of n.dependencies) {
            if (!visited.has(dep) && dep !== node.node_id) queue.push(dep);
          }
          for (const dep of n.dependents) {
            if (!visited.has(dep) && dep !== node.node_id) queue.push(dep);
          }
        }
      }

      if (visited.size < nodes.length - 1) {
        articulationPoints.push(node.node_id);
      }
    }

    return articulationPoints;
  }

  private computeDepth(node: DependencyNode, allNodes: DependencyNode[], visited: Set<string>): number {
    if (visited.has(node.node_id)) return 0;
    visited.add(node.node_id);

    let maxDepth = 0;
    for (const depId of node.dependencies) {
      const dep = allNodes.find(n => n.node_id === depId);
      if (dep) {
        maxDepth = Math.max(maxDepth, this.computeDepth(dep, allNodes, visited) + 1);
      }
    }

    return maxDepth;
  }

  private getAllTransitiveDeps(nodeId: string, nodeMap: Map<string, DependencyNode>, visited: Set<string>): Set<string> {
    if (visited.has(nodeId)) return visited;
    visited.add(nodeId);
    const node = nodeMap.get(nodeId);
    if (node) {
      for (const dep of node.dependencies) {
        this.getAllTransitiveDeps(dep, nodeMap, visited);
      }
    }
    return visited;
  }

  private topologicalSortGoals(goals: Goal[]): string[] {
    const goalMap = new Map(goals.map(g => [g.goal_id, g]));
    const inDegree = new Map<string, number>();
    const adj = new Map<string, string[]>();

    for (const g of goals) {
      if (!inDegree.has(g.goal_id)) inDegree.set(g.goal_id, 0);
      for (const dep of g.dependencies) {
        if (goalMap.has(dep)) {
          inDegree.set(g.goal_id, (inDegree.get(g.goal_id) ?? 0) + 1);
          const list = adj.get(dep) ?? [];
          list.push(g.goal_id);
          adj.set(dep, list);
        }
      }
    }

    const queue: string[] = [];
    for (const g of goals) {
      if ((inDegree.get(g.goal_id) ?? 0) === 0) queue.push(g.goal_id);
    }

    const result: string[] = [];
    while (queue.length > 0) {
      const u = queue.shift()!;
      result.push(u);
      for (const v of (adj.get(u) ?? [])) {
        const deg = (inDegree.get(v) ?? 1) - 1;
        inDegree.set(v, deg);
        if (deg === 0) queue.push(v);
      }
    }

    return result;
  }

  private findCriticalGoalPath(goal: Goal, goalMap: Map<string, Goal>): string[] {
    if (goal.sub_goals.length === 0) return [goal.goal_id];

    let longestPath: string[] = [goal.goal_id];
    for (const subId of goal.sub_goals) {
      const sub = goalMap.get(subId);
      if (sub) {
        const subPath = this.findCriticalGoalPath(sub, goalMap);
        if (subPath.length > longestPath.length - 1) {
          longestPath = [goal.goal_id, ...subPath];
        }
      }
    }

    return longestPath;
  }

  private topologicalSortEvents(events: TemporalConstraint[]): string[] {
    const eventIds = new Set(events.map(e => e.event_id));
    const inDegree = new Map<string, number>();

    for (const e of events) {
      if (!inDegree.has(e.event_id)) inDegree.set(e.event_id, 0);
      for (const dep of e.depends_on) {
        if (eventIds.has(dep)) {
          inDegree.set(e.event_id, (inDegree.get(e.event_id) ?? 0) + 1);
        }
      }
    }

    const queue: string[] = [];
    for (const e of events) {
      if ((inDegree.get(e.event_id) ?? 0) === 0) queue.push(e.event_id);
    }

    const result: string[] = [];
    while (queue.length > 0) {
      const u = queue.shift()!;
      result.push(u);
      for (const e of events) {
        if (e.depends_on.includes(u)) {
          const deg = (inDegree.get(e.event_id) ?? 1) - 1;
          inDegree.set(e.event_id, deg);
          if (deg === 0 && !result.includes(e.event_id)) queue.push(e.event_id);
        }
      }
    }

    return result;
  }
}
