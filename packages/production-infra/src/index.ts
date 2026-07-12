/**
 * GSPL PRODUCTION INFRASTRUCTURE — BACKGROUND WORKERS & RESOURCE MGMT
 * ====================================================================
 * Background workers, job scheduling, caching, concurrency control,
 * resource management, graceful degradation, and recovery.
 */
import { generateUUID } from '@genesis/core-types';

export interface BackgroundJob {
  job_id: string;
  name: string;
  type: JobType;
  status: JobStatus;
  priority: number;
  schedule?: JobSchedule;
  handler: () => Promise<void>;
  retry_policy: RetryPolicy;
  timeout_ms: number;
  run_count: number;
  max_runs?: number;
  last_run_at?: string;
  last_error?: string;
  created_at: string;
}

export type JobType = 'scheduled' | 'reactive' | 'on_demand' | 'startup' | 'shutdown' | 'health_check';
export type JobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'paused' | 'cancelled';

export interface JobSchedule {
  interval_ms: number;
  cron?: string; // cron expression for more complex scheduling
  start_at?: string;
  end_at?: string;
  max_executions?: number;
}

export interface RetryPolicy {
  max_retries: number;
  backoff: 'fixed' | 'exponential' | 'linear';
  initial_delay_ms: number;
  max_delay_ms: number;
  retry_on: string[]; // Error types to retry on
}

export interface CacheEntry<T = unknown> {
  key: string;
  value: T;
  ttl_ms: number;
  created_at: string;
  expires_at: string;
  access_count: number;
  last_accessed_at: string;
}

export interface Worker {
  worker_id: string;
  name: string;
  status: 'idle' | 'busy' | 'stopped';
  current_job?: string;
  jobs_completed: number;
  jobs_failed: number;
  started_at: string;
}

// ─── PRODUCTION INFRASTRUCTURE ENGINE ──────────────────────────────────

export interface IProductionInfraEngine {
  readonly engine_name: string;
  scheduleJob(job: Omit<BackgroundJob, 'job_id' | 'status' | 'run_count' | 'created_at'>): string;
  executeJob(jobId: string): Promise<boolean>;
  cacheSet<T>(key: string, value: T, ttlMs?: number): void;
  cacheGet<T>(key: string): T | null;
  start(): void;
  stop(): Promise<void>;
  getHealth(): { healthy: boolean; issues: string[] };
  getStats(): Record<string, unknown>;
}

export class ProductionInfraEngine implements IProductionInfraEngine {
  readonly engine_name = 'productionInfra';
  private jobs = new Map<string, BackgroundJob>();
  private workers = new Map<string, Worker>();
  private cache = new Map<string, CacheEntry>();
  private timers = new Map<string, ReturnType<typeof setInterval>>();
  private running = false;

  // ── Job Scheduling ──

  scheduleJob(job: Omit<BackgroundJob, 'job_id' | 'status' | 'run_count' | 'created_at'>): string {
    const now = new Date().toISOString();
    const full: BackgroundJob = {
      job_id: `job_${generateUUID()}`,
      status: 'pending',
      run_count: 0,
      created_at: now,
      ...job,
    };
    this.jobs.set(full.job_id, full);

    if (full.schedule && this.running) {
      this.startJobTimer(full);
    }
    return full.job_id;
  }

  private startJobTimer(job: BackgroundJob): void {
    if (!job.schedule) return;
    const timer = setInterval(async () => {
      if (job.status === 'paused' || job.status === 'cancelled') return;
      if (job.max_runs && job.run_count >= job.max_runs) { clearInterval(timer); return; }
      await this.executeJob(job.job_id);
    }, job.schedule.interval_ms);
    this.timers.set(job.job_id, timer);
  }

  async executeJob(jobId: string): Promise<boolean> {
    const job = this.jobs.get(jobId);
    if (!job || job.status === 'running') return false;
    job.status = 'running';
    let retries = 0;

    while (retries <= job.retry_policy.max_retries) {
      try {
        const timeout = new Promise<void>((_, reject) => setTimeout(() => reject(new Error('Timeout')), job.timeout_ms));
        await Promise.race([job.handler(), timeout]);
        job.status = 'completed';
        job.run_count++;
        job.last_run_at = new Date().toISOString();
        return true;
      } catch (err) {
        retries++;
        job.last_error = err instanceof Error ? err.message : String(err);
        if (retries > job.retry_policy.max_retries) {
          job.status = 'failed';
          return false;
        }
        const delay = job.retry_policy.backoff === 'exponential'
          ? Math.min(job.retry_policy.initial_delay_ms * Math.pow(2, retries - 1), job.retry_policy.max_delay_ms)
          : job.retry_policy.backoff === 'linear'
            ? Math.min(job.retry_policy.initial_delay_ms * retries, job.retry_policy.max_delay_ms)
            : job.retry_policy.initial_delay_ms;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    return false;
  }

  pauseJob(jobId: string): boolean { const j = this.jobs.get(jobId); if (!j) return false; j.status = 'paused'; return true; }
  resumeJob(jobId: string): boolean { const j = this.jobs.get(jobId); if (!j || j.status !== 'paused') return false; j.status = 'pending'; return true; }
  cancelJob(jobId: string): boolean {
    const j = this.jobs.get(jobId); if (!j) return false;
    j.status = 'cancelled';
    const t = this.timers.get(jobId); if (t) { clearInterval(t); this.timers.delete(jobId); }
    return true;
  }

  // ── Worker Management ──

  createWorker(name: string): string {
    const wid = `worker_${generateUUID()}`;
    this.workers.set(wid, { worker_id: wid, name, status: 'idle', jobs_completed: 0, jobs_failed: 0, started_at: new Date().toISOString() });
    return wid;
  }

  // ── Caching ──

  cacheSet<T>(key: string, value: T, ttlMs: number = 300000): void {
    const now = new Date();
    this.cache.set(key, { key, value, ttl_ms: ttlMs, created_at: now.toISOString(), expires_at: new Date(now.getTime() + ttlMs).toISOString(), access_count: 0, last_accessed_at: now.toISOString() });
  }

  cacheGet<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (new Date(entry.expires_at) < new Date()) { this.cache.delete(key); return null; }
    entry.access_count++;
    entry.last_accessed_at = new Date().toISOString();
    return entry.value as T;
  }

  cacheDelete(key: string): boolean { return this.cache.delete(key); }
  cacheClear(): void { this.cache.clear(); }
  cacheKeys(): string[] { return Array.from(this.cache.keys()); }
  cacheSize(): number { return this.cache.size; }

  // ── Lifecycle ──

  start(): void {
    this.running = true;
    for (const job of this.jobs.values()) {
      if (job.type === 'startup') this.executeJob(job.job_id);
      if (job.schedule) this.startJobTimer(job);
    }
  }

  async stop(): Promise<void> {
    this.running = false;
    for (const timer of this.timers.values()) clearInterval(timer);
    for (const job of this.jobs.values()) {
      if (job.type === 'shutdown') await this.executeJob(job.job_id);
    }
  }

  // ── Health ──

  getHealth(): { healthy: boolean; issues: string[] } {
    const issues: string[] = [];
    const failedJobs = Array.from(this.jobs.values()).filter(j => j.status === 'failed');
    if (failedJobs.length > 0) issues.push(`${failedJobs.length} jobs failed`);
    const stalledJobs = Array.from(this.jobs.values()).filter(j => j.status === 'running' && j.last_run_at && (Date.now() - new Date(j.last_run_at).getTime()) > j.timeout_ms * 2);
    if (stalledJobs.length > 0) issues.push(`${stalledJobs.length} jobs stalled`);
    return { healthy: issues.length === 0, issues };
  }

  getStats() {
    const byStatus: Record<string, number> = {};
    const byType: Record<string, number> = {};
    for (const j of this.jobs.values()) { byStatus[j.status] = (byStatus[j.status] ?? 0) + 1; byType[j.type] = (byType[j.type] ?? 0) + 1; }
    return {
      total_jobs: this.jobs.size, total_workers: this.workers.size,
      cache_entries: this.cache.size, by_job_status: byStatus, by_job_type: byType,
      health: this.getHealth(),
    };
  }
}
