/**
 * GSPL REALITY ENGINE TYPES
 * ==========================
 * The Reality Engine sits between the real world and the World Model.
 * It observes, normalizes, validates, and synchronizes changes from
 * external systems (filesystem, git, browser, terminal, etc.).
 */

import type { GSPLObjectId } from './gspl-object.js';

export const REALITY_SOURCES = [
  'filesystem', 'git', 'github', 'browser',
  'terminal', 'ide', 'database', 'cloud',
  'operating_system', 'document', 'image',
  'audio', 'video', 'network',
] as const;

export type RealitySource = typeof REALITY_SOURCES[number];

export interface ObservationEvent {
  event_id: string;
  source: RealitySource;
  event_type: string;
  timestamp: string;
  payload: unknown;
  source_path?: string;
  metadata?: Record<string, unknown>;
}

export interface NormalizedObservation {
  normalization_id: string;
  source_event_id: string;
  source: RealitySource;
  normalized_type: string;
  target_object_id?: GSPLObjectId;
  normalized_data: Record<string, unknown>;
  confidence: number; // 0-1
  transformations: string[];
  warnings: string[];
  timestamp: string;
}

export interface ConflictRecord {
  conflict_id: string;
  object_id: GSPLObjectId;
  source_version: string;
  target_version: string;
  conflicting_fields: string[];
  resolution_strategy: 'source_wins' | 'target_wins' | 'merge' | 'manual' | 'defer';
  resolved_by?: string;
  resolution_timestamp?: string;
  resolution_notes?: string;
  detected_at: string;
}

export interface SyncOperation {
  operation_id: string;
  operation_type: 'create' | 'update' | 'delete' | 'merge';
  object_id: GSPLObjectId;
  source: RealitySource;
  changes: Record<string, unknown>;
  status: 'pending' | 'validating' | 'applying' | 'applied' | 'failed' | 'rolled_back';
  started_at: string;
  completed_at?: string;
  error?: string;
}

export interface RealityEngineConfig {
  enabled_sources: RealitySource[];
  sync_interval_ms: number;
  batch_size: number;
  conflict_resolution: 'auto' | 'manual' | 'source_wins' | 'model_wins';
  watch_paths: string[];
  ignore_patterns: string[];
  max_event_queue_size: number;
}

export interface RealityEngineState {
  config: RealityEngineConfig;
  is_running: boolean;
  last_observation_at?: string;
  last_sync_at?: string;
  pending_events: number;
  pending_conflicts: number;
  total_observations: number;
  total_syncs: number;
  total_conflicts: number;
  source_states: Record<string, {
    connected: boolean;
    last_seen: string;
    error?: string;
  }>;
}

export const DEFAULT_REALITY_CONFIG: RealityEngineConfig = {
  enabled_sources: ['filesystem', 'git'],
  sync_interval_ms: 5000,
  batch_size: 100,
  conflict_resolution: 'auto',
  watch_paths: [],
  ignore_patterns: ['node_modules/**', '.git/**', 'dist/**', '*.log'],
  max_event_queue_size: 10000,
};
