/**
 * GSPL UNIFIED OBJECT — THE ATOMIC DATA STRUCTURE OF PROJECT GENESIS
 * ====================================================================
 * Every entity in the GSPL Cognitive Engineering Operating System extends
 * this single conceptual base. GSPL-002: Everything is represented as GSPL objects.
 */

import type {
  GSPLObjectId, GSPLObjectType, WorldModelDomain,
  LifecycleState, ValidationStatus, SyncState,
  ConfidenceLevel, SecurityClassification, DeletionPolicy,
} from './types.js';

export type {
  GSPLObjectId, GSPLObjectType, WorldModelDomain,
  LifecycleState, ValidationStatus, SyncState,
  ConfidenceLevel, SecurityClassification, DeletionPolicy,
};

export interface PerformanceMetrics {
  latency_ms?: number;
  throughput?: number;
  memory_bytes?: number;
  cpu_percent?: number;
  measured_at: string;
}

export interface QualityMetrics {
  test_coverage_percent?: number;
  bug_density?: number;
  technical_debt_ratio?: number;
  documentation_completeness?: number;
  code_health_score?: number;
  measured_at: string;
}

export interface ArchitecturalMetrics {
  coupling_score?: number;
  cohesion_score?: number;
  instability?: number;
  abstractness?: number;
  distance_from_main_sequence?: number;
  cyclomatic_complexity?: number;
  dependency_depth?: number;
  measured_at: string;
}

export interface GSPLRelationship {
  relationship_id: string;
  relationship_type: string;
  target_id: GSPLObjectId;
  target_type: GSPLObjectType;
  strength?: number;
  bidirectional: boolean;
  metadata?: Record<string, unknown>;
  created_at: string;
  modified_at: string;
}

export interface GSPLDependency {
  dependency_id: string;
  target_id: GSPLObjectId;
  dependency_type: 'requires' | 'recommends' | 'optional' | 'conflicts' | 'replaces';
  version_constraint?: string;
  rationale: string;
  criticality: 'critical' | 'high' | 'medium' | 'low';
  created_at: string;
}

export interface GSPLConstraint {
  constraint_id: string;
  constraint_type: string;
  expression: string;
  severity: 'error' | 'warning' | 'info';
  rationale: string;
  enforced: boolean;
  created_at: string;
}

export interface VersionRecord {
  version_id: string;
  version_number: string;
  timestamp: string;
  author: string;
  change_description: string;
  diff_hash?: string;
  parent_version_id?: string;
  tags: string[];
}

export interface DecisionRecord {
  decision_id: string;
  problem: string;
  goal: string;
  context: string;
  alternatives: Array<{
    name: string;
    description: string;
    pros: string[];
    cons: string[];
    rejected_reason?: string;
  }>;
  chosen_solution: string;
  evidence: string[];
  tradeoffs: string[];
  risk_assessment: string;
  expected_outcomes: string[];
  actual_outcomes?: string[];
  confidence: ConfidenceLevel;
  reviewed_at?: string;
  lesson_learned?: string;
  decided_at: string;
  decided_by: string;
}

export interface EvolutionTarget {
  target_id?: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  estimated_effort?: string;
  dependencies: string[];
}

/**
 * GSPLObject — Every entity in Project Genesis extends this base.
 * This is the atomic unit of GSPL cognition.
 */
export interface GSPLObject {
  id: GSPLObjectId;
  name: string;
  type: GSPLObjectType;
  domain: WorldModelDomain;
  description: string;
  intent: string;
  purpose: string;
  state: LifecycleState;
  validation_status: ValidationStatus;
  sync_state: SyncState;
  classification: SecurityClassification;
  confidence: ConfidenceLevel;
  relationships: GSPLRelationship[];
  dependencies: GSPLDependency[];
  constraints: GSPLConstraint[];
  capabilities: string[];
  performance_history: PerformanceMetrics[];
  quality_history: QualityMetrics[];
  architectural_metrics: ArchitecturalMetrics[];
  version_history: VersionRecord[];
  decision_history: DecisionRecord[];
  execution_history: string[];
  reflection_history: string[];
  learning_history: string[];
  knowledge_links: string[];
  metadata: Record<string, unknown>;
  ownership: string;
  tags: string[];
  created_at: string;
  modified_at: string;
  deletion_policy: DeletionPolicy;
  evolution_targets: EvolutionTarget[];
  executable?: unknown;
}

export function createGSPLObject(
  overrides: Partial<GSPLObject> & {
    id: GSPLObjectId;
    name: string;
    type: GSPLObjectType;
    domain: WorldModelDomain;
  },
): GSPLObject {
  const now = new Date().toISOString();
  return {
    id: overrides.id,
    name: overrides.name,
    type: overrides.type,
    domain: overrides.domain,
    description: overrides.description ?? '',
    intent: overrides.intent ?? '',
    purpose: overrides.purpose ?? '',
    state: overrides.state ?? 'draft',
    validation_status: overrides.validation_status ?? 'unvalidated',
    sync_state: overrides.sync_state ?? 'synced',
    classification: overrides.classification ?? 'internal',
    confidence: overrides.confidence ?? 5,
    relationships: overrides.relationships ?? [],
    dependencies: overrides.dependencies ?? [],
    constraints: overrides.constraints ?? [],
    capabilities: overrides.capabilities ?? [],
    performance_history: overrides.performance_history ?? [],
    quality_history: overrides.quality_history ?? [],
    architectural_metrics: overrides.architectural_metrics ?? [],
    version_history: overrides.version_history ?? [{
      version_id: 'v1',
      version_number: '1.0.0',
      timestamp: now,
      author: 'system',
      change_description: 'Initial creation',
      tags: ['genesis'],
    }],
    decision_history: overrides.decision_history ?? [],
    execution_history: overrides.execution_history ?? [],
    reflection_history: overrides.reflection_history ?? [],
    learning_history: overrides.learning_history ?? [],
    knowledge_links: overrides.knowledge_links ?? [],
    metadata: overrides.metadata ?? {},
    ownership: overrides.ownership ?? '11vatedTech',
    tags: overrides.tags ?? [],
    created_at: overrides.created_at ?? now,
    modified_at: overrides.modified_at ?? now,
    deletion_policy: overrides.deletion_policy ?? 'soft_delete',
    evolution_targets: overrides.evolution_targets ?? [],
    executable: overrides.executable,
  };
}

export function isGSPLObject(value: unknown): value is GSPLObject {
  if (typeof value !== 'object' || value === null) return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.type === 'string' &&
    typeof obj.domain === 'string' &&
    typeof obj.state === 'string' &&
    typeof obj.confidence === 'number' &&
    Array.isArray(obj.relationships) &&
    Array.isArray(obj.version_history)
  );
}

export interface GSPLValidationError {
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

export function validateGSPLObject(obj: GSPLObject): GSPLValidationError[] {
  const errors: GSPLValidationError[] = [];
  if (!obj.id) errors.push({ field: 'id', message: 'ID is required', severity: 'error' });
  if (!obj.name) errors.push({ field: 'name', message: 'Name is required', severity: 'error' });
  if (!obj.type) errors.push({ field: 'type', message: 'Type is required', severity: 'error' });
  if (!obj.domain) errors.push({ field: 'domain', message: 'Domain is required', severity: 'error' });
  if (obj.confidence < 0 || obj.confidence > 10) {
    errors.push({ field: 'confidence', message: 'Confidence must be 0-10', severity: 'error' });
  }
  if (obj.version_history.length === 0) {
    errors.push({ field: 'version_history', message: 'Version history must not be empty', severity: 'error' });
  }
  return errors;
}
