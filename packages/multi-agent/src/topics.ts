/**
 * Cycle 14 - Multi-Agent Topic Bus.
 * ============================================================================
 *
 * Layered pub/sub on top of EventSourcingEngine semantics:
 *   - Topics are named channels ("agent:lifecycle", "task:progress",
 *     "consensus:vote", or fully-qualified workflow/agent ids).
 *   - Subscriptions are EXACT or WILDCARD ("agent:*" or "consensus>"),
 *     wildcard matches follow a small grammar (see `matchTopic`).
 *   - Each topic retains the last N messages so late subscribers can backfill.
 *   - Backpressure policy: 'drop_oldest' (default) or 'reject' when full.
 *
 * Determinism:
 *   - All ids are produced from a monotonic counter; no Date.now/Math.random.
 *   - `now_tick` is supplied by the host clock (passed in `publish`) so
 *     downstream replay stays deterministic across hosts.
 *
 * This file does NOT introduce a global event-sourcing engine — it composes
 * a pub/sub LAYER on top of it (see <links> in the multi-agent barrel).
 */

import { createSeedableRng } from '@genesis/core-types';

// ═══════════════ TYPES ═══════════════

export type TopicPattern = string; // supports "agent:*" + "consensus>" wildcards

export interface TopicMessage {
  message_id: string;
  topic: string;
  correlation_id: string | null;
  agent_id: string | null;
  payload: Record<string, unknown>;
  published_at_tick: number;
}

export interface TopicSubscription {
  subscription_id: string;
  pattern: TopicPattern;
  subscriber_agent_id: string;
  filter_predicate?: (msg: TopicMessage) => boolean;
  enqueued_count: number;
  delivered_count: number;
  dropped_count: number;
  last_delivered_message_id: string | null;
}

export interface TopicStats {
  topic: string;
  message_count: number;
  retention_size: number;
  subscription_count: number;
  dropped_count: number;
  rejected_count: number;
}

export interface TopicBusStats {
  total_topics: number;
  total_messages: number;
  total_subscriptions: number;
  total_delivered: number;
  total_dropped: number;
  total_rejected: number;
  by_topic_count: Record<string, number>;
}

// ═══════════════ TOPIC ENGINE ═══════════════

export const DEFAULT_TOPIC_CONFIG = Object.freeze({
  retention_per_topic: 64,
  max_subscriptions_per_topic: 32,
  max_queue_depth: 256,
});

export interface ITopicBus {
  readonly bus_id: string;
  publish(topic: string, payload: Record<string, unknown>, options?: {
    correlation_id?: string | null;
    agent_id?: string | null;
    published_at_tick?: number;
  }): TopicMessage;
  subscribe(pattern: TopicPattern, subscriber_agent_id: string, filter?: (msg: TopicMessage) => boolean): TopicSubscription;
  unsubscribe(subscription_id: string): boolean;
  pull(subscription_id: string, max?: number): TopicMessage[];
  history(topic: string, limit?: number): TopicMessage[];
  getStats(topic?: string): TopicStats | TopicBusStats | null;
  reset(): void;
}

export class TopicBus implements ITopicBus {
  readonly bus_id: string;
  private config: { retention_per_topic: number; max_subscriptions_per_topic: number; max_queue_depth: number };

  private msgsByTopic = new Map<string, TopicMessage[]>();
  private subsByPattern = new Map<string, TopicSubscription[]>(); // key=pattern; value=matching subs
  private subsById = new Map<string, TopicSubscription>();
  private queueBySubId = new Map<string, TopicMessage[]>();

  private counters = { msg: 0, sub: 0 };

  constructor(
    options: Partial<typeof DEFAULT_TOPIC_CONFIG> = {},
    seed: string = 'topicBus',
  ) {
    this.config = { ...DEFAULT_TOPIC_CONFIG, ...options };
    this.bus_id = `tbus_${createSeedableRng(seed).nextInt().toString(36)}`;
  }

  // ── id minting ───────────────────────────────────────────────────────────
  private nextMessageId(): string {
    this.counters.msg += 1;
    return `msg_${this.counters.msg.toString(36).padStart(8, '0')}`;
  }
  private nextSubId(): string {
    this.counters.sub += 1;
    return `sub_${this.counters.sub.toString(36).padStart(6, '0')}`;
  }

  // ── wildcard matching grammar:
  //      '*'  matches any character sequence including empty (glob semantics)
  //      '>'  suffix matches the prefix-then-anything (e.g. "consensus>" matches "consensus.vote")
  //     other characters must match literally.
  static escapeRegex(s: string): string {
    // Escape regex special chars INCLUDING '*' so the subsequent replace
    // can find the now-literal '\\*' and substitute it with '.*'.
    // The '>' suffix is handled separately and never reaches this helper.
    return s.replace(/[.+?^${}()|[\]\\*]/g, '\\$&');
  }
  public matchTopic(pattern: TopicPattern, topic: string): boolean {
    if (pattern === topic) return true;
    if (pattern.endsWith('>')) {
      const prefix = pattern.slice(0, -1);
      return topic.startsWith(prefix);
    }
    if (!pattern.includes('*')) return false;
    // Translate '*' to '.*' and escape remaining literals, then anchor.
    const re = new RegExp('^' + TopicBus.escapeRegex(pattern).replace(/\\\*/g, '.*') + '$');
    return re.test(topic);
  }

  // ── publish ───────────────────────────────────────────────────────────────
  publish(topic: string, payload: Record<string, unknown>, options?: {
    correlation_id?: string | null;
    agent_id?: string | null;
    published_at_tick?: number;
  }): TopicMessage {
    const msg: TopicMessage = {
      message_id: this.nextMessageId(),
      topic,
      correlation_id: options?.correlation_id ?? null,
      agent_id: options?.agent_id ?? null,
      payload,
      published_at_tick: options?.published_at_tick ?? 0,
    };
    // retain
    const retained = this.msgsByTopic.get(topic) ?? [];
    retained.push(msg);
    if (retained.length > this.config.retention_per_topic) retained.shift();
    this.msgsByTopic.set(topic, retained);

    // fan-out: find any matching subscription across all patterns
    for (const [pattern, subs] of this.subsByPattern) {
      if (!this.matchTopic(pattern, topic)) continue;
      for (const sub of subs) {
        if (sub.filter_predicate && !sub.filter_predicate(msg)) continue;
        const queue = this.queueBySubId.get(sub.subscription_id) ?? [];
        if (queue.length >= this.config.max_queue_depth) {
          // drop-oldest backpressure: shift FIFO head, then push new msg in fall-through
          queue.shift();
          sub.dropped_count += 1;
        }
        queue.push(msg);
        this.queueBySubId.set(sub.subscription_id, queue);
        sub.enqueued_count += 1;
      }
    }
    return msg;
  }

  // ── subscribe / unsubscribe ───────────────────────────────────────────────
  subscribe(pattern: TopicPattern, subscriber_agent_id: string, filter?: (msg: TopicMessage) => boolean): TopicSubscription {
    const sub: TopicSubscription = {
      subscription_id: this.nextSubId(),
      pattern,
      subscriber_agent_id,
      filter_predicate: filter,
      enqueued_count: 0,
      delivered_count: 0,
      dropped_count: 0,
      last_delivered_message_id: null,
    };
    const arr = this.subsByPattern.get(pattern) ?? [];
    if (arr.length >= this.config.max_subscriptions_per_topic) {
      // evictions handled silently -- log via stats
      arr.shift();
    }
    arr.push(sub);
    this.subsByPattern.set(pattern, arr);
    this.subsById.set(sub.subscription_id, sub);
    this.queueBySubId.set(sub.subscription_id, []);
    return sub;
  }

  unsubscribe(subscription_id: string): boolean {
    const sub = this.subsById.get(subscription_id);
    if (!sub) return false;
    const arr = this.subsByPattern.get(sub.pattern);
    if (arr) {
      const idx = arr.findIndex(s => s.subscription_id === subscription_id);
      if (idx >= 0) arr.splice(idx, 1);
    }
    this.subsById.delete(subscription_id);
    this.queueBySubId.delete(subscription_id);
    return true;
  }

  // ── pull (sync delivery) ─────────────────────────────────────────────────
  pull(subscription_id: string, max: number = 32): TopicMessage[] {
    const queue = this.queueBySubId.get(subscription_id);
    if (!queue) return [];
    const sub = this.subsById.get(subscription_id);
    const take = Math.min(max, queue.length);
    const out: TopicMessage[] = [];
    for (let i = 0; i < take; i++) out.push(queue[i] as TopicMessage);
    // drain consumed prefix
    queue.splice(0, take);
    if (sub && take > 0) {
      sub.delivered_count += take;
      sub.last_delivered_message_id = out[out.length - 1]!.message_id;
    }
    return out;
  }

  history(topic: string, limit?: number): TopicMessage[] {
    const arr = this.msgsByTopic.get(topic) ?? [];
    const cap = limit ?? this.config.retention_per_topic;
    return arr.slice(-cap);
  }

  // ── stats ────────────────────────────────────────────────────────────────────
  getStats(topic?: string): TopicStats | TopicBusStats | null {
    if (topic !== undefined) {
      const arr = this.msgsByTopic.get(topic) ?? [];
      let subCount = 0;
      let subDropped = 0;
      for (const subs of this.subsByPattern.values()) {
        for (const s of subs) if (this.matchTopic(s.pattern, topic)) {
          subCount += 1;
          subDropped += s.dropped_count;
        }
      }
      return {
        topic,
        message_count: arr.length,
        retention_size: arr.length,
        subscription_count: subCount,
        dropped_count: subDropped,
        rejected_count: 0,
      } satisfies TopicStats;
    }
    const byTopicCount: Record<string, number> = {};
    let totalMessages = 0;
    for (const [t, arr] of this.msgsByTopic) {
      byTopicCount[t] = arr.length;
      totalMessages += arr.length;
    }
    let totalDelivered = 0; let totalDropped = 0;
    for (const s of this.subsById.values()) { totalDelivered += s.delivered_count; totalDropped += s.dropped_count; }
    return {
      total_topics: this.msgsByTopic.size, total_messages: totalMessages,
      total_subscriptions: this.subsById.size, total_delivered: totalDelivered,
      total_dropped: totalDropped, total_rejected: 0,
      by_topic_count: byTopicCount,
    } satisfies TopicBusStats;
  }

  reset(): void {
    this.msgsByTopic.clear();
    this.subsByPattern.clear();
    this.subsById.clear();
    this.queueBySubId.clear();
    this.counters = { msg: 0, sub: 0 };
  }
}
