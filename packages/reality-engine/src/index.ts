/**
 * GSPL REALITY ENGINE
 * ====================
 * Sits between the real world (filesystem, git, browser, terminal, IDE, etc.)
 * and the GSPL World Model. This is not a passive adapter — it is an active
 * synchronization engine that observes, normalizes, validates, resolves conflicts,
 * and streams events between reality and the model.
 *
 * Reality → Observation → Normalization → Validation → Conflict Resolution → Event Stream → World Model
 */

import {
  DEFAULT_REALITY_CONFIG, REALITY_SOURCES,
  type RealityEngineConfig, type RealityEngineState,
  type RealitySource, type ObservationEvent,
  type NormalizedObservation, type ConflictRecord,
  type SyncOperation, type GSPLObjectId,
} from '@genesis/core-types';
import type { WorldModelEngine } from '@genesis/world-model';

export interface IRealityEngine {
  readonly engine_name: string;
  readonly state: RealityEngineState;
  start(): void;
  stop(): void;
  observe(event: ObservationEvent): void;
  observeBatch(events: ObservationEvent[]): void;
  normalize(event: ObservationEvent): NormalizedObservation;
  validate(normalized: NormalizedObservation): { valid: boolean; errors: string[] };
  detectConflicts(normalized: NormalizedObservation): ConflictRecord[];
  resolveConflict(conflict: ConflictRecord, resolution: ConflictRecord['resolution_strategy']): void;
  enableSource(source: RealitySource): void;
  disableSource(source: RealitySource): void;
  getSourceStatus(): Record<string, { connected: boolean; last_seen: string }>;
  getPendingConflicts(): ConflictRecord[];
  clearConflicts(): void;
}

// Cycle 16: monotonic counters replace Date.now()/Math.random() for deterministic IDs
let _normCounter = 0;
let _conflictCounter = 0;

export class RealityEngine implements IRealityEngine {
  readonly engine_name = 'realityEngine';
  readonly state: RealityEngineState;
  private config: RealityEngineConfig;
  private worldModel: WorldModelEngine;
  private eventQueue: ObservationEvent[] = [];
  private conflictQueue: ConflictRecord[] = [];
  private syncTimer?: ReturnType<typeof setInterval>;
  private sourceWatchers: Map<RealitySource, unknown> = new Map();

  constructor(worldModel: WorldModelEngine, config: Partial<RealityEngineConfig> = {}) {
    this.worldModel = worldModel;
    this.config = { ...DEFAULT_REALITY_CONFIG, ...config };
    this.state = {
      config: this.config,
      is_running: false,
      pending_events: 0,
      pending_conflicts: 0,
      total_observations: 0,
      total_syncs: 0,
      total_conflicts: 0,
      source_states: {},
    };
  }

  // ── Lifecycle ──

  start(): void {
    if (this.state.is_running) return;
    this.state.is_running = true;

    // Initialize source states
    for (const source of this.config.enabled_sources) {
      this.state.source_states[source] = {
        connected: false,
        last_seen: new Date().toISOString(),
      };
    }

    // Start the sync loop
    this.syncTimer = setInterval(() => {
      this.processSyncCycle();
    }, this.config.sync_interval_ms);

    console.log(`[RealityEngine] Started with ${this.config.enabled_sources.length} sources`);
  }

  stop(): void {
    this.state.is_running = false;
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = undefined;
    }
    console.log('[RealityEngine] Stopped');
  }

  // ── Observation ──

  /** Observe an external event and queue it for processing */
  observe(event: ObservationEvent): void {
    if (this.eventQueue.length >= this.config.max_event_queue_size) {
      console.warn('[RealityEngine] Event queue full, dropping oldest event');
      this.eventQueue.shift();
    }
    this.eventQueue.push(event);
    this.state.pending_events = this.eventQueue.length;
    this.state.total_observations++;

    // Update source state
    const sourceState = this.state.source_states[event.source];
    if (sourceState) {
      sourceState.last_seen = event.timestamp;
    }
  }

  /** Observe multiple events at once */
  observeBatch(events: ObservationEvent[]): void {
    for (const event of events) {
      this.observe(event);
    }
  }

  // ── Normalization ──

  /** Normalize a raw observation into a GSPL-compatible representation */
  normalize(event: ObservationEvent): NormalizedObservation {
    const warnings: string[] = [];
    const transformations: string[] = [];

    // Source-specific normalization
    let normalizedData: Record<string, unknown> = {};
    let normalizedType = 'unknown';

    switch (event.source) {
      case 'filesystem':
        normalizedType = this.normalizeFilesystemEvent(event, normalizedData => {
          normalizedData = normalizedData;
        });
        transformations.push('filesystem→gsp-object');
        break;
      case 'git':
        normalizedType = 'commit';
        transformations.push('git→gsp-object');
        break;
      case 'github':
        normalizedType = 'github_event';
        transformations.push('github→gsp-object');
        break;
      case 'browser':
        normalizedType = 'browser_event';
        transformations.push('browser→gsp-object');
        break;
      case 'terminal':
        normalizedType = 'terminal_output';
        transformations.push('terminal→gsp-object');
        break;
      default:
        warnings.push(`Unknown source: ${event.source}`);
    }

    return {
      normalization_id: `norm_${++_normCounter}`,
      source_event_id: event.event_id,
      source: event.source,
      normalized_type: normalizedType,
      normalized_data: event.payload as Record<string, unknown> ?? normalizedData,
      confidence: 0.8,
      transformations,
      warnings,
      timestamp: new Date().toISOString(),
    };
  }

  private normalizeFilesystemEvent(
    event: ObservationEvent,
    _setData: (data: Record<string, unknown>) => void,
  ): string {
    // Normalize filesystem events (file create/modify/delete) into GSPL objects
    switch (event.event_type) {
      case 'file_created': return 'file';
      case 'file_modified': return 'file';
      case 'file_deleted': return 'file';
      case 'directory_created': return 'directory';
      default: return 'filesystem_event';
    }
  }

  // ── Validation ──

  /** Validate a normalized observation before applying to the World Model */
  validate(normalized: NormalizedObservation): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!normalized.normalized_type) errors.push('Missing normalized type');
    if (!normalized.source_event_id) errors.push('Missing source event ID');
    if (normalized.confidence < 0 || normalized.confidence > 1) {
      errors.push('Confidence out of range (0-1)');
    }

    // Source-specific validation
    if (normalized.source === 'filesystem' && !normalized.normalized_data) {
      errors.push('Filesystem events require payload data');
    }

    return { valid: errors.length === 0, errors };
  }

  // ── Conflict Resolution ──

  /** Detect and resolve conflicts between reality and the World Model */
  detectConflicts(normalized: NormalizedObservation): ConflictRecord[] {
    if (!normalized.target_object_id) return [];

    const existing = this.worldModel.getObject(normalized.target_object_id);
    if (!existing) return [];

    const conflicts: ConflictRecord[] = [];

    // Check if the normalized data conflicts with existing object
    for (const [key, value] of Object.entries(normalized.normalized_data)) {
      const existingValue = (existing as any)[key];
      if (JSON.stringify(existingValue) !== JSON.stringify(value)) {
        conflicts.push({
          conflict_id: `conflict_${++_conflictCounter}_${key}`,
          object_id: normalized.target_object_id,
          source_version: JSON.stringify(value),
          target_version: JSON.stringify(existingValue),
          conflicting_fields: [key],
          resolution_strategy: this.config.conflict_resolution === 'auto' ? 'source_wins' : 'manual',
          detected_at: new Date().toISOString(),
        });
      }
    }

    return conflicts;
  }

  /** Resolve a conflict */
  resolveConflict(conflict: ConflictRecord, resolution: ConflictRecord['resolution_strategy']): void {
    conflict.resolution_strategy = resolution;
    conflict.resolved_by = 'reality-engine';
    conflict.resolution_timestamp = new Date().toISOString();
    this.state.total_conflicts++;

    // Apply resolution
    if (resolution === 'source_wins') {
      const obj = this.worldModel.getObject(conflict.object_id);
      if (obj) {
        this.worldModel.markDirty(conflict.object_id);
      }
    }
  }

  // ── Synchronization ──

  /** Process the sync cycle: observe → normalize → validate → resolve → apply */
  private processSyncCycle(): void {
    if (this.eventQueue.length === 0) return;

    const batch = this.eventQueue.splice(0, this.config.batch_size);
    this.state.pending_events = this.eventQueue.length;

    for (const event of batch) {
      try {
        // Step 1: Normalize
        const normalized = this.normalize(event);

        // Step 2: Val
        // Step 2: Validate
        const validation = this.validate(normalized);
        if (!validation.valid) {
          this.worldModel.logSync('validate', 'unknown' as GSPLObjectId, 'error', validation.errors.join('; '));
          continue;
        }
        // Step 3: Conflict detection
        const conflicts = this.detectConflicts(normalized);
        if (conflicts.length > 0) {
          this.conflictQueue.push(...conflicts);
          this.state.pending_conflicts = this.conflictQueue.length;
          if (this.config.conflict_resolution === 'auto') {
            for (const c of conflicts) this.resolveConflict(c, 'source_wins');
          }
        }
        // Step 4: Apply
        if (this.conflictQueue.filter(c => c.resolution_strategy === 'manual' || c.resolution_strategy === 'defer').length === 0) {
          this.applyToWorldModel(normalized);
        }
        this.state.total_syncs++;
        this.state.last_sync_at = new Date().toISOString();
      } catch (err) {
        this.worldModel.logSync('error', 'unknown' as GSPLObjectId, 'error', err instanceof Error ? err.message : String(err));
      }
    }
  }

  private applyToWorldModel(normalized: NormalizedObservation): void {
    if (!normalized.target_object_id) return;
    const existing = this.worldModel.getObject(normalized.target_object_id);
    if (existing) {
      void this.worldModel.updateObject(normalized.target_object_id, {
        sync_state: 'synced' as any,
      } as any);
    }
    this.worldModel.logSync('apply', normalized.target_object_id, 'success', 'Applied ' + normalized.normalized_type);
  }

  enableSource(source: RealitySource): void {
    if (this.config.enabled_sources.includes(source)) return;
    this.config.enabled_sources.push(source);
    this.state.source_states[source] = { connected: false, last_seen: new Date().toISOString() };
  }

  disableSource(source: RealitySource): void {
    this.config.enabled_sources = this.config.enabled_sources.filter(s => s !== source);
    delete this.state.source_states[source];
  }

  getSourceStatus(): Record<string, { connected: boolean; last_seen: string }> {
    return { ...this.state.source_states };
  }

  getPendingConflicts(): ConflictRecord[] {
    return [...this.conflictQueue.filter(c => c.resolution_strategy === 'manual' || c.resolution_strategy === 'defer')];
  }

  clearConflicts(): void { this.conflictQueue = []; this.state.pending_conflicts = 0; }
}
