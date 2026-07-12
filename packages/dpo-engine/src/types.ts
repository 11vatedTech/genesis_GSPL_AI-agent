/**
 * DPO ENGINE - Core Types
 * ========================
 * Double-Pushout rewriting rule shape and supporting types.
 * Definition: rho = (P <-l- K -r-> R)
 * Each rule has:
 *   - pattern graph P
 *   - interface graph K (preserved elements)
 *   - replacement graph R
 *   - injective morphisms l: K -> P, r: K -> R
 *   - numeric priority omega for tie-breaking
 *   - applicability predicate kappa: (host, omega) -> Bool
 */
import type { TypedPropertyGraph, Morphism } from '../../graph-engine/src/index';

export interface DPORule {
  readonly id: string;
  readonly P: TypedPropertyGraph;
  readonly K: TypedPropertyGraph;
  readonly R: TypedPropertyGraph;
  readonly l: Morphism;        // K -> P (injective, inclusion of preserved subgraph in pattern)
  readonly r: Morphism;        // K -> R (injective, inclusion of preserved subgraph in replacement)
  readonly priority: number;
  readonly applicability?: (host: TypedPropertyGraph) => boolean;
}

export interface MatchCandidate {
  rule: DPORule;
  match: Morphism;             // P -> host
}

export interface RewriteTraceStep {
  ruleId: string;
  match: Morphism;
  graph: TypedPropertyGraph;
}
