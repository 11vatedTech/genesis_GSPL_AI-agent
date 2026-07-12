/**
 * GSPL EVENT SOURCING — CENTRAL EVENT BUS FOR PROJECT GENESIS
 * ============================================================
 * Phase III: Extended from append-only event log into the central nervous
 * system of the entire cognitive operating system. Every engine publishes
 * events here. Every state transition is observable.
 *
 * Supports: append-only log, replay, snapshots, transactions,
 * pub/sub, causation tracking, correlation IDs, and time travel.
 */
import { generateUUID } from '@genesis/core-types';
import type { GSPLObjectId } from '@genesis/core-types';
import type { WorldModelEngine } from '@genesis/world-model';

// ─── DOMAIN EVENTS ───────────────────────────────────────────────────────

export interface DomainEvent {
  event_id: string;
  aggregate_id: string;
  aggregate_type: string;
  event_type: RuntimeEventType;
  event_version: number;
  payload: Record<string, unknown>;
  metadata: EventMetadata;
  timestamp: string;
}

export interface EventMetadata {
  causation_id?: string;
  correlation_id?: string;
  user_id?: string;
  source: string;
  checksum?: string;
  tags: string[];
  layer?: string; // Cognitive layer that produced this event
}

/** All known runtime event types — extensible via string */
export type RuntimeEventType =
  // World Model
  | 'object:added' | 'object:updated' | 'object:deleted' | 'object:archived'
  | 'relationship:added' | 'relationship:removed'
  // Reality
  | 'reality:observed' | 'reality:normalized' | 'reality:synced'
  | 'reality:conflict_detected' | 'reality:conflict_resolved'
  // Decision
  | 'decision:created' | 'decision:evaluated' | 'decision:committed'
  | 'decision:validated' | 'decision:reviewed' | 'decision:superseded'
  // Planning
  | 'plan:created' | 'plan:decomposed' | 'plan:task_updated'
  | 'plan:replanned' | 'plan:milestone_reached'
  // Architecture
  | 'architecture:model_created' | 'architecture:module_added'
  | 'architecture:dependency_added' | 'architecture:metrics_computed'
  // Execution
  | 'execution:started' | 'execution:completed' | 'execution:failed'
  | 'execution:knowledge_applied'
  // Validation
  | 'validation:passed' | 'validation:failed' | 'validation:warning'
  // Reflection
  | 'reflection:generated' | 'reflection:stored'
  // Learning
  | 'learning:pattern_detected' | 'learning:memory_stored'
  | 'learning:lesson_extracted'
  // Optimization
  | 'optimization:opportunity_detected' | 'optimization:applied'
  // Physics
  | 'physics:snapshot_taken' | 'physics:threshold_breached'
  | 'physics:trend_detected'
  // Repository
  | 'repository:indexed' | 'repository:synced' | 'repository:analyzed'
  // Capability
  | 'capability:registered' | 'capability:invoked' | 'capability:completed'
  | 'workflow:created' | 'workflow:validated' | 'workflow:executed'
  // Cognitive Loop
  | 'cognitive:loop_started' | 'cognitive:loop_completed'
  | 'cognitive:layer_started' | 'cognitive:layer_completed'
  | 'cognitive:layer_failed'
  // System
  | 'system:bootstrap' | 'system:shutdown' | 'system:error'
  | 'system:health_check'
;

export interface EventStream {
  stream_id: string;
  aggregate_id: string;
  events: DomainEvent[];
  current_version: number;
  created_at: string;
  updated_at: string;
}

export interface Snapshot {
  snapshot_id: string;
  aggregate_id: string;
  version: number;
  state: Record<string, unknown>;
  event_count: number;
  created_at: string;
}

export interface Transaction {
  transaction_id: string;
  events: DomainEvent[];
  status: 'pending' | 'committed' | 'rolled_back';
  started_at: string;
  committed_at?: string;
  rolled_back_at?: string;
  isolation_level: 'read_committed' | 'repeatable_read' | 'serializable';
}

export type EventHandler = (event: DomainEvent) => void | Promise<void>;

export interface Subscription {
  subscription_id: string;
  event_type: RuntimeEventType | '*';
  handler: EventHandler;
  filter?: (event: DomainEvent) => boolean;
}

// ─── CENTRAL EVENT BUS ────────────────────────────────────────────────────

export interface IEventSourcingEngine {
  readonly engine_name: string;
  publish(event: Omit<DomainEvent, 'event_id' | 'timestamp'>): DomainEvent;
  publishBatch(events: Array<Omit<DomainEvent, 'event_id' | 'timestamp'>>): DomainEvent[];
  subscribe(eventType: RuntimeEventType | '*', handler: EventHandler, filter?: (event: DomainEvent) => boolean): string;
  unsubscribe(subscriptionId: string): boolean;
  on(eventType: string, handler: (event: DomainEvent) => void): string;
  replayEvents(aggregateId: string): Record<string, unknown>;
  replayToVersion(aggregateId: string, version: number): Record<string, unknown>;
  replayAll(): Record<string, Record<string, unknown>>;
  createSnapshot(aggregateId: string): Snapshot;
  replayFromSnapshot(aggregateId: string): Record<string, unknown>;
  beginTransaction(): Transaction;
  commitTransaction(txnId: string): boolean;
  rollbackTransaction(txnId: string): boolean;
  getStream(aggregateId: string): EventStream | undefined;
  getEventsByAggregate(aggregateId: string): DomainEvent[];
  getEventsByType(eventType: string): DomainEvent[];
  getEventsByCorrelation(correlationId: string): DomainEvent[];
  getEventsByLayer(layer: string): DomainEvent[];
  getAuditTrail(limit?: number): DomainEvent[];
  getCausalChain(eventId: string): DomainEvent[];
  getStats(): Record<string, unknown>;
}

export class EventSourcingEngine implements IEventSourcingEngine {
  readonly engine_name = 'events';
  private eventStore: DomainEvent[] = [];
  private streams = new Map<string, EventStream>();
  private snapshots = new Map<string, Snapshot[]>();
  private transactions = new Map<string, Transaction>();
  private subscriptions: Subscription[] = [];
  private causationChain: string[] = [];

  constructor(private worldModel: WorldModelEngine) {}

  // ── Events (Publish) ──

  /** Publish an event to the central bus */
  publish(event: Omit<DomainEvent, 'event_id' | 'timestamp'>): DomainEvent {
    const full: DomainEvent = {
      ...event,
      event_id: `event_${generateUUID()}`,
      timestamp: new Date().toISOString(),
      metadata: {
        ...event.metadata,
        causation_id: this.causationChain[this.causationChain.length - 1],
      },
    };

    this.eventStore.push(full);
    this.causationChain.push(full.event_id);
    if (this.causationChain.length > 1000) this.causationChain = this.causationChain.slice(-500);

    // Update stream
    let stream = this.streams.get(event.aggregate_id);
    if (!stream) {
      stream = {
        stream_id: `stream_${generateUUID()}`,
        aggregate_id: event.aggregate_id,
        events: [],
        current_version: 0,
        created_at: full.timestamp,
        updated_at: full.timestamp,
      };
      this.streams.set(event.aggregate_id, stream);
    }
    stream.events.push(full);
    stream.current_version = event.event_version > stream.current_version ? event.event_version : stream.current_version + 1;
    stream.updated_at = full.timestamp;

    // Dispatch to subscribers (fire and forget for async)
    this.dispatch(full);

    return full;
  }

  /** Publish multiple events as a transaction */
  publishBatch(events: Array<Omit<DomainEvent, 'event_id' | 'timestamp'>>): DomainEvent[] {
    const published: DomainEvent[] = [];
    const txn = this.beginTransaction();
    try {
      for (const e of events) published.push(this.publish(e));
      this.commitTransaction(txn.transaction_id);
    } catch (err) {
      this.rollbackTransaction(txn.transaction_id);
      throw err;
    }
    return published;
  }

  // ── Subscribe ──

  /** Subscribe to a specific event type. Use '*' for all events. */
  subscribe(
    eventType: RuntimeEventType | '*',
    handler: EventHandler,
    filter?: (event: DomainEvent) => boolean,
  ): string {
    const subId = `sub_${generateUUID()}`;
    this.subscriptions.push({
      subscription_id: subId,
      event_type: eventType,
      handler,
      filter,
    });
    return subId;
  }

  /** Unsubscribe by subscription ID */
  unsubscribe(subscriptionId: string): boolean {
    const idx = this.subscriptions.findIndex(s => s.subscription_id === subscriptionId);
    if (idx === -1) return false;
    this.subscriptions.splice(idx, 1);
    return true;
  }

  /** Legacy API — same as subscribe, returns subscription ID for unsubscription */
  on(eventType: string, handler: (event: DomainEvent) => void): string {
    return this.subscribe(eventType as RuntimeEventType, handler);
  }

  private dispatch(event: DomainEvent): void {
    for (const sub of this.subscriptions) {
      if (sub.event_type !== '*' && sub.event_type !== event.event_type) continue;
      if (sub.filter && !sub.filter(event)) continue;
      try {
        const result = sub.handler(event);
        if (result instanceof Promise) {
          result.catch(() => { /* async handler errors are non-fatal */ });
        }
      } catch { /* Sync handler errors don't break the bus */ }
    }
  }

  // ── Replay ──

  replayEvents(aggregateId: string): Record<string, unknown> {
    const stream = this.streams.get(aggregateId);
    if (!stream) return {};
    const state: Record<string, unknown> = {};
    for (const event of stream.events) Object.assign(state, event.payload);
    return state;
  }

  replayToVersion(aggregateId: string, version: number): Record<string, unknown> {
    const stream = this.streams.get(aggregateId);
    if (!stream) return {};
    const state: Record<string, unknown> = {};
    for (const event of stream.events) {
      if (event.event_version > version) break;
      Object.assign(state, event.payload);
    }
    return state;
  }

  replayAll(): Record<string, Record<string, unknown>> {
    const states: Record<string, Record<string, unknown>> = {};
    for (const event of this.eventStore) {
      (states[event.aggregate_id] ??= {});
      Object.assign(states[event.aggregate_id]!, event.payload);
    }
    return states;
  }

  // ── Snapshots ──
  createSnapshot(aggregateId: string): Snapshot {
    const stream = this.streams.get(aggregateId);
    const state = this.replayEvents(aggregateId);
    const s: Snapshot = { snapshot_id: `snap_${generateUUID()}`, aggregate_id: aggregateId, version: stream?.current_version ?? 0, state, event_count: stream?.events.length ?? 0, created_at: new Date().toISOString() };
    (this.snapshots.get(aggregateId) ?? (this.snapshots.set(aggregateId, []), this.snapshots.get(aggregateId)))!.push(s);
    return s;
  }

  replayFromSnapshot(aggregateId: string): Record<string, unknown> {
    const snaps = this.snapshots.get(aggregateId); const stream = this.streams.get(aggregateId);
    if (!stream) return {};
    let state: Record<string, unknown> = {}; let startVersion = 0;
    if (snaps?.length) { const ls = snaps[snaps.length - 1]!; state = { ...ls.state }; startVersion = ls.version; }
    for (const event of stream.events) { if (event.event_version <= startVersion) continue; Object.assign(state, event.payload); }
    return state;
  }

  // ── Transactions ──
  beginTransaction(): Transaction {
    const txn: Transaction = { transaction_id: `txn_${generateUUID()}`, events: [], status: 'pending', started_at: new Date().toISOString(), isolation_level: 'serializable' };
    this.transactions.set(txn.transaction_id, txn); return txn;
  }
  commitTransaction(txnId: string): boolean {
    const txn = this.transactions.get(txnId); if (!txn || txn.status !== 'pending') return false;
    txn.status = 'committed'; txn.committed_at = new Date().toISOString(); return true;
  }
  rollbackTransaction(txnId: string): boolean {
    const txn = this.transactions.get(txnId); if (!txn || txn.status !== 'pending') return false;
    txn.status = 'rolled_back'; txn.rolled_back_at = new Date().toISOString();
    const eventIds = new Set(txn.events.map(e => e.event_id));
    this.eventStore = this.eventStore.filter(e => !eventIds.has(e.event_id));
    // Also clean up streams
    for (const [aggId, stream] of this.streams) {
      stream.events = stream.events.filter(e => !eventIds.has(e.event_id));
      if (stream.events.length === 0) this.streams.delete(aggId);
    }
    return true;
  }

  // ── Queries ──
  getStream(aggregateId: string): EventStream | undefined { return this.streams.get(aggregateId); }
  getEventsByAggregate(aggregateId: string): DomainEvent[] { return this.eventStore.filter(e => e.aggregate_id === aggregateId); }
  getEventsByType(eventType: string): DomainEvent[] { return this.eventStore.filter(e => e.event_type === eventType); }
  getEventsByCorrelation(correlationId: string): DomainEvent[] { return this.eventStore.filter(e => e.metadata.correlation_id === correlationId); }
  getEventsByLayer(layer: string): DomainEvent[] { return this.eventStore.filter(e => e.metadata.layer === layer); }
  getAuditTrail(limit?: number): DomainEvent[] { const e = [...this.eventStore]; return limit ? e.slice(-limit) : e; }

  getCausalChain(eventId: string): DomainEvent[] {
    const chain: DomainEvent[] = []; let cid: string | undefined = eventId;
    while (cid) { const e = this.eventStore.find(ev => ev.event_id === cid); if (!e) break; chain.push(e); cid = e.metadata.causation_id; }
    return chain.reverse();
  }

  getStats() {
    const bt: Record<string, number> = {}; const bl: Record<string, number> = {};
    for (const e of this.eventStore) { bt[e.event_type] = (bt[e.event_type] ?? 0) + 1; if (e.metadata.layer) bl[e.metadata.layer] = (bl[e.metadata.layer] ?? 0) + 1; }
    return { total_events: this.eventStore.length, total_streams: this.streams.size, total_subscriptions: this.subscriptions.length, total_snapshots: Array.from(this.snapshots.values()).reduce((s, ss) => s + ss.length, 0), by_event_type: bt, by_layer: bl };
  }
}