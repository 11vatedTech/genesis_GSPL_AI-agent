/**
 * GSPL WORLD MODEL DOMAIN DEFINITIONS
 * =====================================
 * The World Model contains interconnected domains. Every GSPL object belongs
 * to exactly one primary domain. Domains are the top-level organizational
 * structure of the World Model.
 */

import type { GSPLObject, GSPLObjectId } from './gspl-object.js';

export const WORLD_DOMAINS = [
  'projects', 'repositories', 'architecture', 'knowledge',
  'planning', 'execution', 'memory', 'research',
  'business', 'security', 'infrastructure', 'models',
  'users', 'capabilities', 'plugins', 'browser',
  'desktop', 'documentation', 'testing', 'deployment',
] as const;

export type WorldModelDomainName = typeof WORLD_DOMAINS[number];

export const WORLD_DOMAIN_COUNT = WORLD_DOMAINS.length; // 20

export interface WorldModel {
  model_id: GSPLObjectId;
  version: string;
  created_at: string;
  updated_at: string;
  total_objects: number;
  total_relationships: number;
  domains: Record<string, {
    object_count: number;
    last_synced: string;
    health: 'healthy' | 'degraded' | 'stale' | 'error';
  }>;
  objects: Map<GSPLObjectId, GSPLObject>;
  relationship_index: Map<GSPLObjectId, GSPLObjectId[]>;
  sync_log: Array<{
    timestamp: string;
    operation: string;
    object_id: GSPLObjectId;
    status: 'success' | 'conflict' | 'error';
    details: string;
  }>;
}

export function createWorldModel(id: GSPLObjectId): WorldModel {
  const now = new Date().toISOString();
  const domains: WorldModel['domains'] = {};
  for (const d of WORLD_DOMAINS) {
    domains[d] = { object_count: 0, last_synced: now, health: 'healthy' };
  }
  return {
    model_id: id,
    version: '0.1.0',
    created_at: now,
    updated_at: now,
    total_objects: 0,
    total_relationships: 0,
    domains,
    objects: new Map(),
    relationship_index: new Map(),
    sync_log: [],
  };
}
