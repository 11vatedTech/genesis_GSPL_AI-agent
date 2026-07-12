/**
 * @genesis/graph-engine
 * =====================
 * Typed Property Graph data structure with pattern matching and indexing.
 * Foundation for the GSPL DPO Rewrite Engine.
 *
 * Public API:
 *   TypedPropertyGraph : core immutable graph structure
 *   findMatches        : subgraph isomorphism (VF2-inspired backtracking)
 *   toJSON / fromJSON  : JSON serialization / loading
 */

export * from './types';
export * from './graph';
export * from './pattern';
