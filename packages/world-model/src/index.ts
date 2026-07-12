/**
 * GSPL WORLD MODEL — THE SINGLE SOURCE OF TRUTH
 * ===============================================
 *
 * The World Model is the permanent cognitive memory of the entire platform.
 * It is NOT a database. NOT a vector store. NOT a document collection.
 * It is a living engineering reality — every object, relationship, decision,
 * dependency, architecture, project, task, and validation lives here.
 *
 * GSPL-001: The GSPL World Model is the source of truth. Never the LLM.
 * GSPL-002: Everything is represented as GSPL objects.
 * GSPL-009: Everything learns.
 * GSPL-010: Everything evolves.
 */

import {
  createGSPLObject, createWorldModel, isGSPLObject, validateGSPLObject,
  type GSPLObject, type GSPLObjectId, type GSPLObjectType,
  type WorldModelDomain, type WorldModel, type GSPLRelationship,
  type DecisionRecord, type SyncState, type LifecycleState,
  type ValidationStatus, type GSPLValidationError,
} from '@genesis/core-types';

// ─── WORLD MODEL ENGINE INTERFACE ──────────────────────────────────────────

export interface IWorldModelEngine {
  readonly engine_name: string;
  readonly model: WorldModel;
  addObject(obj: GSPLObject): { success: true; object: GSPLObject } | { success: false; errors: GSPLValidationError[] };
  getObject(id: GSPLObjectId): GSPLObject | undefined;
  updateObject(id: GSPLObjectId, updates: Partial<GSPLObject>): { success: boolean; object?: GSPLObject; error?: string };
  deleteObject(id: GSPLObjectId): boolean;
  addRelationship(sourceId: GSPLObjectId, relationship: GSPLRelationship): boolean;
  query(options: { type?: GSPLObjectType; domain?: WorldModelDomain; state?: LifecycleState; limit?: number }): GSPLObject[];
  getRelatedObjects(id: GSPLObjectId): GSPLObject[];
  getObjectGraph(id: GSPLObjectId, maxDepth?: number): Map<GSPLObjectId, GSPLObject>;
  markDirty(id: GSPLObjectId): boolean;
  markSynced(id: GSPLObjectId): boolean;
  logSync(operation: string, objectId: GSPLObjectId, status: 'success' | 'conflict' | 'error', details: string): void;
  computeEngineeringPhysics(): Record<string, number>;
  recordDecision(objectId: GSPLObjectId, decision: DecisionRecord): boolean;
  on(event: string, listener: (event: string, data: unknown) => void): void;
  readonly stats: { total_objects: number; total_relationships: number; domain_breakdown: Array<{ domain: string; object_count: number; health: 'healthy' | 'degraded' | 'stale' | 'error' }>; last_updated: string; pending_syncs: number };
}

// ─── WORLD MODEL ENGINE ────────────────────────────────────────────────────

export class WorldModelEngine implements IWorldModelEngine {
  readonly engine_name = 'worldModel';
  readonly model: WorldModel;
  private listeners: Map<string, Array<(event: string, data: unknown) => void>> = new Map();

  constructor(id: GSPLObjectId) {
    this.model = createWorldModel(id);
  }

  // ── CRUD Operations ──

  /** Insert an object into the World Model. Returns the object if successful, or validation errors. */
  addObject(obj: GSPLObject): { success: true; object: GSPLObject } | { success: false; errors: GSPLValidationError[] } {
    const errors = validateGSPLObject(obj);
    if (errors.length > 0) return { success: false, errors };

    this.model.objects.set(obj.id, obj);
    this.model.total_objects++;

    // Update domain counts
    const domain = this.model.domains[obj.domain];
    if (domain) {
      domain.object_count++;
      domain.last_synced = new Date().toISOString();
    }

    this.model.updated_at = new Date().toISOString();
    this.emit('object:added', { id: obj.id, type: obj.type, domain: obj.domain });
    return { success: true, object: obj };
  }

  /** Get an object by ID */
  getObject(id: GSPLObjectId): GSPLObject | undefined {
    return this.model.objects.get(id);
  }

  /** Update an existing object */
  updateObject(id: GSPLObjectId, updates: Partial<GSPLObject>): { success: boolean; object?: GSPLObject; error?: string } {
    const existing = this.model.objects.get(id);
    if (!existing) return { success: false, error: `Object ${id} not found` };

    const updated: GSPLObject = {
      ...existing,
      ...updates,
      id: existing.id, // Immutable
      type: updates.type ?? existing.type,
      domain: updates.domain ?? existing.domain,
      modified_at: new Date().toISOString(),
    };

    const errors = validateGSPLObject(updated);
    if (errors.length > 0) return { success: false, error: errors.map(e => e.message).join('; ') };

    this.model.objects.set(id, updated);
    this.model.updated_at = new Date().toISOString();
    this.emit('object:updated', { id, type: updated.type });
    return { success: true, object: updated };
  }

  /** Soft-delete an object (archives it) */
  deleteObject(id: GSPLObjectId): boolean {
    const obj = this.model.objects.get(id);
    if (!obj) return false;

    obj.state = 'archived';
    obj.modified_at = new Date().toISOString();
    this.model.objects.set(id, obj);
    this.model.total_objects--;

    const domain = this.model.domains[obj.domain];
    if (domain) domain.object_count--;

    this.emit('object:deleted', { id });
    return true;
  }

  // ── Relationships ──

  /** Add a relationship between two objects */
  addRelationship(
    sourceId: GSPLObjectId,
    relationship: GSPLRelationship,
  ): boolean {
    const source = this.model.objects.get(sourceId);
    if (!source) return false;

    source.relationships.push(relationship);
    source.modified_at = new Date().toISOString();
    this.model.total_relationships++;

    // Update relationship index
    const existing = this.model.relationship_index.get(sourceId) ?? [];
    existing.push(relationship.target_id);
    this.model.relationship_index.set(sourceId, existing);

    this.emit('relationship:added', { sourceId, targetId: relationship.target_id, type: relationship.relationship_type });
    return true;
  }

  /** Query objects by type and domain */
  query(options: {
    type?: GSPLObjectType;
    domain?: WorldModelDomain;
    state?: LifecycleState;
    limit?: number;
  }): GSPLObject[] {
    let results: GSPLObject[] = [];
    for (const obj of this.model.objects.values()) {
      if (options.type && obj.type !== options.type) continue;
      if (options.domain && obj.domain !== options.domain) continue;
      if (options.state && obj.state !== options.state) continue;
      results.push(obj);
      if (options.limit && results.length >= options.limit) break;
    }
    return results;
  }

  /** Get all objects related to a given object */
  getRelatedObjects(id: GSPLObjectId): GSPLObject[] {
    const obj = this.model.objects.get(id);
    if (!obj) return [];

    return obj.relationships
      .map(r => this.model.objects.get(r.target_id))
      .filter((o): o is GSPLObject => o !== undefined);
  }

  /** Get the full object graph starting from an object (BFS up to depth) */
  getObjectGraph(id: GSPLObjectId, maxDepth: number = 3): Map<GSPLObjectId, GSPLObject> {
    const visited = new Map<GSPLObjectId, GSPLObject>();
    const queue: Array<{ id: GSPLObjectId; depth: number }> = [{ id, depth: 0 }];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current.id) || current.depth > maxDepth) continue;

      const obj = this.model.objects.get(current.id);
      if (!obj) continue;

      visited.set(current.id, obj);
      for (const rel of obj.relationships) {
        if (!visited.has(rel.target_id)) {
          queue.push({ id: rel.target_id, depth: current.depth + 1 });
        }
      }
    }

    return visited;
  }

  // ── Sync Operations ──

  /** Mark an object as needing sync */
  markDirty(id: GSPLObjectId): boolean {
    const obj = this.model.objects.get(id);
    if (!obj) return false;
    obj.sync_state = 'dirty';
    obj.modified_at = new Date().toISOString();
    return true;
  }

  /** Mark an object as synced */
  markSynced(id: GSPLObjectId): boolean {
    const obj = this.model.objects.get(id);
    if (!obj) return false;
    obj.sync_state = 'synced';
    return true;
  }

  /** Log a sync operation */
  logSync(operation: string, objectId: GSPLObjectId, status: 'success' | 'conflict' | 'error', details: string): void {
    this.model.sync_log.push({
      timestamp: new Date().toISOString(),
      operation,
      object_id: objectId,
      status,
      details,
    });
    // Keep only last 1000 sync logs
    if (this.model.sync_log.length > 1000) {
      this.model.sync_log = this.model.sync_log.slice(-1000);
    }
  }

  // ── Engineering Physics ──

  /** Compute the "engineering physics" metrics for the model */
  computeEngineeringPhysics(): Record<string, number> {
    let totalCoupling = 0;
    let totalComplexity = 0;
    let dirtyCount = 0;
    let staleCount = 0;
    let objCount = 0;

    for (const obj of this.model.objects.values()) {
      if (obj.state === 'archived') continue;
      objCount++;
      totalCoupling += obj.relationships.length;
      if (obj.sync_state === 'dirty') dirtyCount++;
      if (obj.sync_state === 'stale') staleCount++;
    }

    return {
      total_objects: objCount,
      avg_coupling: objCount > 0 ? totalCoupling / objCount : 0,
      dirty_ratio: objCount > 0 ? dirtyCount / objCount : 0,
      stale_ratio: objCount > 0 ? staleCount / objCount : 0,
      total_relationships: this.model.total_relationships,
      domain_count: Object.values(this.model.domains).filter(d => d.object_count > 0).length,
    };
  }

  // ── Decisions ──

  /** Record a decision in the World Model */
  recordDecision(objectId: GSPLObjectId, decision: DecisionRecord): boolean {
    const obj = this.model.objects.get(objectId);
    if (!obj) return false;
    obj.decision_history.push(decision);
    obj.modified_at = new Date().toISOString();
    this.emit('decision:recorded', { objectId, decisionId: decision.decision_id });
    return true;
  }

  // ── Events ──
  on(event: string, listener: (event: string, data: unknown) => void): void {
    const listeners = this.listeners.get(event) ?? [];
    listeners.push(listener);
    this.listeners.set(event, listeners);
  }

  private emit(event: string, data: unknown): void {
    const listeners = this.listeners.get(event) ?? [];
    for (const listener of listeners) {
      try { listener(event, data); } catch {}
    }
  }

  get stats() {
    return {
      total_objects: this.model.total_objects,
      total_relationships: this.model.total_relationships,
      domain_breakdown: Object.entries(this.model.domains).map(([name, d]) => ({
        domain: name, object_count: d.object_count, health: d.health,
      })),
      last_updated: this.model.updated_at,
      pending_syncs: this.model.sync_log.filter(l => l.status === 'conflict').length,
    };
  }
}

export function createProjectObject(id: GSPLObjectId, name: string, overrides: Partial<GSPLObject> = {}): GSPLObject {
  return createGSPLObject({ id, name, type: 'project', domain: 'projects', ...overrides });
}

export function createRepositoryObject(id: GSPLObjectId, name: string, overrides: Partial<GSPLObject> = {}): GSPLObject {
  return createGSPLObject({ id, name, type: 'repository', domain: 'repositories', ...overrides });
}

export function createDecisionObject(id: GSPLObjectId, name: string, decision: DecisionRecord, overrides: Partial<GSPLObject> = {}): GSPLObject {
  return createGSPLObject({ id, name, type: 'decision', domain: 'knowledge', decision_history: [decision], ...overrides });
}

// Cycle 9 - World-Model Causality subsystem.
export {
  CausalityEngine,
  CausalEventStore,
  BeliefStore,
  ContradictionReconciler,
  TemporalMemory,
  DEFAULT_CAUSALITY_CONFIG,
  createCausalityEngine,
} from './causality.js';
export type {
  CausalEvent,
  CausalEventKind,
  CausalityConfig,
  CausalityStats,
  CausalityListener,
  Belief,
  BeliefSource,
  ContradictionReport,
  ICausalityEngine,
  ReconciliationResult,
  ReconciliationStrategy,
  RecordEventInput,
  TemporalSnapshot,
  UpsertBeliefInput,
} from './causality.js';

