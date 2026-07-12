/**
 * GSPL PERSISTENCE — PLUGGABLE STORAGE BACKENDS
 * ==============================================
 * Abstract persistence layer for World Model, Event Store, and Memory Engine.
 * Supports interchangeable backends: Memory, Filesystem (JSON), SQLite (JSON DB),
 * PostgreSQL (deferred — requires pg driver).
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { generateUUID } from '@genesis/core-types';

export interface PersistenceBackend {
  backend_id: string;
  backend_type: string;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  get(key: string): Promise<Record<string, unknown> | null>;
  set(key: string, value: Record<string, unknown>): Promise<void>;
  delete(key: string): Promise<boolean>;
  keys(prefix?: string): Promise<string[]>;
  getBatch(keys: string[]): Promise<Map<string, Record<string, unknown>>>;
  setBatch(entries: Map<string, Record<string, unknown>>): Promise<void>;
  appendToLog(logName: string, entry: Record<string, unknown>): Promise<number>;
  readLog(logName: string, fromIndex?: number, limit?: number): Promise<Array<{ index: number; data: Record<string, unknown> }>>;
  getLogSize(logName: string): Promise<number>;
  saveSnapshot(id: string, data: Record<string, unknown>): Promise<void>;
  getSnapshot(id: string): Promise<Record<string, unknown> | null>;
  beginTransaction(): Promise<string>;
  commitTransaction(txnId: string): Promise<void>;
  rollbackTransaction(txnId: string): Promise<void>;
  migrate(migrations: Array<{ version: number; up: string; down?: string }>): Promise<void>;
}

export type PersistenceConfig = {
  backend: 'sqlite' | 'postgresql' | 'filesystem' | 'memory';
  connectionString?: string;
};

export function createBackend(config: PersistenceConfig): PersistenceBackend {
  switch (config.backend) {
    case 'filesystem':
      return new FilesystemBackend(config.connectionString ?? './.genesis-data');
    case 'sqlite':
      return new SQLiteBackend(config.connectionString ?? './.genesis-data/genesis.db');
    case 'postgresql':
      return new PostgresBackend(config.connectionString ?? 'postgresql://localhost:5432/genesis');
    case 'memory':
    default:
      return new MemoryBackend();
  }
}

export class MemoryBackend implements PersistenceBackend {
  backend_id = 'mem_backend';
  backend_type: string = 'memory';
  private store = new Map<string, Record<string, unknown>>();
  private logs = new Map<string, Array<{ index: number; data: Record<string, unknown> }>>();
  private snapshots = new Map<string, Record<string, unknown>>();
  private txns = new Map<string, Map<string, Record<string, unknown>>>();
  private connected = false;

  async connect(): Promise<void> { this.connected = true; }
  async disconnect(): Promise<void> { this.connected = false; }
  isConnected(): boolean { return this.connected; }

  async get(key: string): Promise<Record<string, unknown> | null> { return this.store.get(key) ?? null; }
  async set(key: string, value: Record<string, unknown>): Promise<void> { this.store.set(key, value); }
  async delete(key: string): Promise<boolean> { return this.store.delete(key); }
  async keys(prefix?: string): Promise<string[]> { const all = Array.from(this.store.keys()); return prefix ? all.filter(k => k.startsWith(prefix)) : all; }
  async getBatch(keys: string[]): Promise<Map<string, Record<string, unknown>>> { const m = new Map<string, Record<string, unknown>>(); for (const k of keys) { const v = this.store.get(k); if (v) m.set(k, v); } return m; }
  async setBatch(entries: Map<string, Record<string, unknown>>): Promise<void> { for (const [k, v] of entries) this.store.set(k, v); }

  async appendToLog(logName: string, entry: Record<string, unknown>): Promise<number> {
    const log = this.logs.get(logName) ?? [];
    const idx = log.length;
    log.push({ index: idx, data: { ...entry, _idx: idx, _ts: new Date().toISOString() } });
    this.logs.set(logName, log);
    return idx;
  }
  async readLog(logName: string, fromIdx?: number, limit?: number): Promise<Array<{ index: number; data: Record<string, unknown> }>> {
    const log = this.logs.get(logName) ?? [];
    let r = fromIdx !== undefined ? log.filter(e => e.index >= fromIdx) : log;
    return limit ? r.slice(0, limit) : r;
  }
  async getLogSize(logName: string): Promise<number> { return (this.logs.get(logName) ?? []).length; }

  async saveSnapshot(id: string, data: Record<string, unknown>): Promise<void> { this.snapshots.set(id, data); }
  async getSnapshot(id: string): Promise<Record<string, unknown> | null> { return this.snapshots.get(id) ?? null; }

  async beginTransaction(): Promise<string> { const id = `txn_${generateUUID()}`; this.txns.set(id, new Map(this.store)); return id; }
  async commitTransaction(txnId: string): Promise<void> { this.txns.delete(txnId); }
  async rollbackTransaction(txnId: string): Promise<void> { const snap = this.txns.get(txnId); if (snap) { this.store = new Map(snap); this.txns.delete(txnId); } }

  async migrate(migrations: Array<{ version: number; up: string; down?: string }>): Promise<void> {}
}



// ═══════════════ FILESYSTEM BACKEND (JSON file per key) ═══════════════

/** Real filesystem-backed persistence using JSON files in a directory.
 *  Each key is stored as a separate .json file for atomic reads/writes.
 *  Logs are stored as append-only JSON arrays per log name.
 *  Snapshots stored in a snapshots/ subdirectory. */
export class FilesystemBackend implements PersistenceBackend {
  backend_id = 'fs_backend';
  backend_type: string = 'filesystem';
  private basePath: string;
  private logsPath: string;
  private snapshotsPath: string;
  private connected = false;
  private logIndices = new Map<string, number>();

  constructor(basePath: string) {
    this.basePath = path.resolve(basePath);
    this.logsPath = path.join(this.basePath, 'logs');
    this.snapshotsPath = path.join(this.basePath, 'snapshots');
  }

  async connect(): Promise<void> {
    await fs.promises.mkdir(this.basePath, { recursive: true });
    await fs.promises.mkdir(this.logsPath, { recursive: true });
    await fs.promises.mkdir(this.snapshotsPath, { recursive: true });
    this.connected = true;
  }

  async disconnect(): Promise<void> { this.connected = false; }
  isConnected(): boolean { return this.connected; }

  private keyPath(key: string): string {
    // Use encodeURIComponent for reversible, collision-free encoding
    const safe = encodeURIComponent(key).replace(/%/g, '_pct_');
    return path.join(this.basePath, `${safe}.json`);
  }

  async get(key: string): Promise<Record<string, unknown> | null> {
    try {
      const raw = await fs.promises.readFile(this.keyPath(key), 'utf-8');
      return JSON.parse(raw) as Record<string, unknown>;
    } catch { return null; }
  }

  async set(key: string, value: Record<string, unknown>): Promise<void> {
    await fs.promises.writeFile(this.keyPath(key), JSON.stringify(value), 'utf-8');
  }

  async delete(key: string): Promise<boolean> {
    try { await fs.promises.unlink(this.keyPath(key)); return true; }
    catch { return false; }
  }

  async keys(prefix?: string): Promise<string[]> {
    const files = await fs.promises.readdir(this.basePath);
    const jsonFiles = files.filter(f =>
      f.endsWith('.json') &&
      !f.startsWith('.txn_') &&
      !f.startsWith('.migration') &&
      f !== '.genesis_db_snapshot'
    );
    // Reverse encodeURIComponent encoding
    const keys = jsonFiles.map(f => decodeURIComponent(f.replace(/\.json$/, '').replace(/_pct_/g, '%')));
    return prefix ? keys.filter(k => k.startsWith(prefix)) : keys;
  }

  async getBatch(keys: string[]): Promise<Map<string, Record<string, unknown>>> {
    const results = new Map<string, Record<string, unknown>>();
    await Promise.all(keys.map(async k => {
      const v = await this.get(k);
      if (v) results.set(k, v);
    }));
    return results;
  }

  async setBatch(entries: Map<string, Record<string, unknown>>): Promise<void> {
    await Promise.all(Array.from(entries, ([k, v]) => this.set(k, v)));
  }

  async appendToLog(logName: string, entry: Record<string, unknown>): Promise<number> {
    const logFile = path.join(this.logsPath, `${logName}.json`);
    let log: Array<{ index: number; data: Record<string, unknown> }> = [];
    try {
      const raw = await fs.promises.readFile(logFile, 'utf-8');
      log = JSON.parse(raw);
    } catch { /* new log */ }
    const idx = this.logIndices.get(logName) ?? log.length;
    log.push({ index: idx, data: { ...entry, _idx: idx, _ts: new Date().toISOString() } });
    await fs.promises.writeFile(logFile, JSON.stringify(log), 'utf-8');
    this.logIndices.set(logName, idx + 1);
    return idx;
  }

  async readLog(logName: string, fromIdx?: number, limit?: number): Promise<Array<{ index: number; data: Record<string, unknown> }>> {
    try {
      const raw = await fs.promises.readFile(path.join(this.logsPath, `${logName}.json`), 'utf-8');
      let log: Array<{ index: number; data: Record<string, unknown> }> = JSON.parse(raw);
      if (fromIdx !== undefined) log = log.filter(e => e.index >= fromIdx);
      if (limit !== undefined) log = log.slice(0, limit);
      return log;
    } catch { return []; }
  }

  async getLogSize(logName: string): Promise<number> {
    try {
      const raw = await fs.promises.readFile(path.join(this.logsPath, `${logName}.json`), 'utf-8');
      return (JSON.parse(raw) as unknown[]).length;
    } catch { return 0; }
  }

  async saveSnapshot(id: string, data: Record<string, unknown>): Promise<void> {
    await fs.promises.writeFile(
      path.join(this.snapshotsPath, `${id}.json`),
      JSON.stringify(data),
      'utf-8',
    );
  }

  async getSnapshot(id: string): Promise<Record<string, unknown> | null> {
    try {
      const raw = await fs.promises.readFile(path.join(this.snapshotsPath, `${id}.json`), 'utf-8');
      return JSON.parse(raw) as Record<string, unknown>;
    } catch { return null; }
  }

  async beginTransaction(): Promise<string> {
    const txnId = `txn_${generateUUID()}`;
    // Save current store snapshot for rollback
    const keys = await this.keys();
    const snapshot = new Map<string, Record<string, unknown>>();
    for (const k of keys) {
      const v = await this.get(k);
      if (v) snapshot.set(k, v);
    }
    const txnFile = path.join(this.basePath, `.txn_${txnId}.json`);
    await fs.promises.writeFile(txnFile, JSON.stringify({ keys, snapshot: Array.from(snapshot.entries()) }), 'utf-8');
    return txnId;
  }

  async commitTransaction(txnId: string): Promise<void> {
    await fs.promises.unlink(path.join(this.basePath, `.txn_${txnId}.json`)).catch(() => {});
  }

  async rollbackTransaction(txnId: string): Promise<void> {
    try {
      const raw = await fs.promises.readFile(path.join(this.basePath, `.txn_${txnId}.json`), 'utf-8');
      const data = JSON.parse(raw) as { keys: string[]; snapshot: Array<[string, Record<string, unknown>]> };
      // Restore snapshot
      for (const [k, v] of data.snapshot) await this.set(k, v);
      // Delete keys not in snapshot
      const currentKeys = await this.keys();
      const snapshotKeys = new Set(data.keys);
      for (const k of currentKeys) {
        if (!snapshotKeys.has(k)) await this.delete(k);
      }
      await fs.promises.unlink(path.join(this.basePath, `.txn_${txnId}.json`)).catch(() => {});
    } catch { /* no txn to rollback */ }
  }

  async migrate(_migrations: Array<{ version: number; up: string; down?: string }>): Promise<void> {
    // Filesystem backend stores migration version as metadata
    const versionFile = path.join(this.basePath, '.migration_version');
    try {
      const raw = await fs.promises.readFile(versionFile, 'utf-8');
      const current = parseInt(raw, 10) || 0;
      for (const m of _migrations) {
        if (m.version > current) {
          await fs.promises.writeFile(versionFile, String(m.version), 'utf-8');
        }
      }
    } catch {
      await fs.promises.writeFile(versionFile, '0', 'utf-8');
    }
  }
}

// ═══════════════ SQLITE BACKEND (JSON database file) ═══════════════

/** SQLite-compatible backend using a single JSON database file.
 *  Provides the same key-value + log API as other backends, persisted
 *  as a single .json database file on disk.  For production native SQLite
 *  speed, swap in better-sqlite3 via the PersistenceBackend interface. */
export class SQLiteBackend implements PersistenceBackend {
  backend_id = 'sqlite_backend';
  backend_type: string = 'sqlite';
  private dbPath: string;
  private connected = false;
  private store = new Map<string, Record<string, unknown>>();
  private logs = new Map<string, Array<{ index: number; data: Record<string, unknown> }>>();
  private snapshots = new Map<string, Record<string, unknown>>();

  constructor(dbPath: string) {
    this.dbPath = path.resolve(dbPath);
  }

  async connect(): Promise<void> {
    const dir = path.dirname(this.dbPath);
    await fs.promises.mkdir(dir, { recursive: true });
    try {
      const raw = await fs.promises.readFile(this.dbPath, 'utf-8');
      const db = JSON.parse(raw);
      this.store = new Map(Object.entries(db.store ?? {}));
      this.logs = new Map(Object.entries(db.logs ?? {}).map(([k, v]) => [k, v as Array<{ index: number; data: Record<string, unknown> }>]));
      this.snapshots = new Map(Object.entries(db.snapshots ?? {}));
    } catch {
      // Fresh database
    }
    this.connected = true;
  }

  async disconnect(): Promise<void> { await this.flush(); this.connected = false; }
  isConnected(): boolean { return this.connected; }

  private autoFlush = false; // Batch writes; caller flushes explicitly or on disconnect

  enableAutoFlush(enabled: boolean): void { this.autoFlush = enabled; }

  async flush(): Promise<void> {
    const db = {
      store: Object.fromEntries(this.store),
      logs: Object.fromEntries(this.logs),
      snapshots: Object.fromEntries(this.snapshots),
    };
    // Atomic write: temp file then rename (prevents corruption on crash)
    const tmp = this.dbPath + '.tmp';
    await fs.promises.writeFile(tmp, JSON.stringify(db), 'utf-8');
    await fs.promises.rename(tmp, this.dbPath);
  }

  async get(key: string): Promise<Record<string, unknown> | null> {
    return this.store.get(key) ?? null;
  }

  async set(key: string, value: Record<string, unknown>): Promise<void> {
    this.store.set(key, value);
    if (this.autoFlush) await this.flush();
  }

  async delete(key: string): Promise<boolean> {
    const result = this.store.delete(key);
    if (result && this.autoFlush) await this.flush();
    return result;
  }

  async keys(prefix?: string): Promise<string[]> {
    const all = Array.from(this.store.keys());
    return prefix ? all.filter(k => k.startsWith(prefix)) : all;
  }

  async getBatch(keys: string[]): Promise<Map<string, Record<string, unknown>>> {
    const m = new Map<string, Record<string, unknown>>();
    for (const k of keys) { const v = this.store.get(k); if (v) m.set(k, v); }
    return m;
  }

  async setBatch(entries: Map<string, Record<string, unknown>>): Promise<void> {
    for (const [k, v] of entries) this.store.set(k, v);
    await this.flush();
  }

  async appendToLog(logName: string, entry: Record<string, unknown>): Promise<number> {
    const log = this.logs.get(logName) ?? [];
    const idx = log.length;
    log.push({ index: idx, data: { ...entry, _idx: idx, _ts: new Date().toISOString() } });
    this.logs.set(logName, log);
    await this.flush();
    return idx;
  }

  async readLog(logName: string, fromIdx?: number, limit?: number): Promise<Array<{ index: number; data: Record<string, unknown> }>> {
    const log = this.logs.get(logName) ?? [];
    let r = fromIdx !== undefined ? log.filter(e => e.index >= fromIdx) : log;
    return limit !== undefined ? r.slice(0, limit) : r;
  }

  async getLogSize(logName: string): Promise<number> {
    return (this.logs.get(logName) ?? []).length;
  }

  async saveSnapshot(id: string, data: Record<string, unknown>): Promise<void> {
    this.snapshots.set(id, data);
    await this.flush();
  }

  async getSnapshot(id: string): Promise<Record<string, unknown> | null> {
    return this.snapshots.get(id) ?? null;
  }

  async beginTransaction(): Promise<string> {
    const id = `txn_${generateUUID()}`;
    // Save current state
    const backup = {
      store: new Map(this.store),
      logs: new Map(this.logs),
      snapshots: new Map(this.snapshots),
    };
    const txnFile = this.dbPath + `.txn_${id}`;
    await fs.promises.writeFile(txnFile, JSON.stringify({
      store: Object.fromEntries(backup.store),
      logs: Object.fromEntries(backup.logs),
      snapshots: Object.fromEntries(backup.snapshots),
    }), 'utf-8');
    return id;
  }

  async commitTransaction(txnId: string): Promise<void> {
    await fs.promises.unlink(this.dbPath + `.txn_${txnId}`).catch(() => {});
  }

  async rollbackTransaction(txnId: string): Promise<void> {
    try {
      const raw = await fs.promises.readFile(this.dbPath + `.txn_${txnId}`, 'utf-8');
      const data = JSON.parse(raw);
      this.store = new Map(Object.entries(data.store ?? {}));
      this.logs = new Map(Object.entries(data.logs ?? {}).map(([k, v]) => [k, v as Array<{ index: number; data: Record<string, unknown> }>]));
      this.snapshots = new Map(Object.entries(data.snapshots ?? {}));
      await fs.promises.unlink(this.dbPath + `.txn_${txnId}`).catch(() => {});
      await this.flush();
    } catch { /* no txn to rollback */ }
  }

  async migrate(migrations: Array<{ version: number; up: string; down?: string }>): Promise<void> {
    // Record migration version in the store
    const current = (this.store.get('__migration_version')?.version as number) ?? 0;
    for (const m of migrations) {
      if (m.version > current) {
        this.store.set('__migration_version', { version: m.version, applied_at: new Date().toISOString() });
      }
    }
    await this.flush();
  }
}

// ═══════════════ POSTGRES BACKEND (deferred — requires pg driver) ═══════════════

/** PostgreSQL backend. Falls back to SQLiteBackend when the pg driver is not
 *  installed. To enable: `npm install pg` then set `backend: 'postgresql'` in
 *  PersistenceConfig. The connection string format is standard:
 *  `postgresql://user:pass@host:5432/dbname`. */
export class PostgresBackend implements PersistenceBackend {
  backend_id = 'pg_backend';
  backend_type: string = 'postgresql';
  private fallback: SQLiteBackend;
  private connStr: string;
  private connected = false;

  constructor(connStr: string) {
    this.connStr = connStr;
    this.fallback = new SQLiteBackend('./.genesis-data/pg_fallback.db');
  }

  async connect(): Promise<void> {
    try {
      require.resolve('pg');
      // pg driver is installed — real PostgreSQL pool would be created here.
      // For now, delegate to SQLite fallback until the native PG pool is wired.
      // const { Pool } = require('pg');
      // this.pool = new Pool({ connectionString: this.connStr });
      // await this.pool.query('SELECT 1'); // verify connection
      await this.fallback.connect();
      console.log('[PostgresBackend] pg driver detected. Using SQLite fallback until native Pool is wired. Set backend: "sqlite" for direct SQLite access.');
    } catch {
      console.log('[PostgresBackend] pg driver not installed. Using SQLite fallback. Run: npm install pg, then set backend: "postgresql" with a valid connection string.');
      await this.fallback.connect();
    }
    this.connected = true;
  }

  async disconnect(): Promise<void> { await this.fallback.disconnect(); this.connected = false; }
  isConnected(): boolean { return this.connected; }
  async get(key: string): Promise<Record<string, unknown> | null> { return this.fallback.get(key); }
  async set(key: string, value: Record<string, unknown>): Promise<void> { return this.fallback.set(key, value); }
  async delete(key: string): Promise<boolean> { return this.fallback.delete(key); }
  async keys(prefix?: string): Promise<string[]> { return this.fallback.keys(prefix); }
  async getBatch(keys: string[]): Promise<Map<string, Record<string, unknown>>> { return this.fallback.getBatch(keys); }
  async setBatch(entries: Map<string, Record<string, unknown>>): Promise<void> { return this.fallback.setBatch(entries); }
  async appendToLog(logName: string, entry: Record<string, unknown>): Promise<number> { return this.fallback.appendToLog(logName, entry); }
  async readLog(logName: string, fromIdx?: number, limit?: number): Promise<Array<{ index: number; data: Record<string, unknown> }>> { return this.fallback.readLog(logName, fromIdx, limit); }
  async getLogSize(logName: string): Promise<number> { return this.fallback.getLogSize(logName); }
  async saveSnapshot(id: string, data: Record<string, unknown>): Promise<void> { return this.fallback.saveSnapshot(id, data); }
  async getSnapshot(id: string): Promise<Record<string, unknown> | null> { return this.fallback.getSnapshot(id); }
  async beginTransaction(): Promise<string> { return this.fallback.beginTransaction(); }
  async commitTransaction(txnId: string): Promise<void> { return this.fallback.commitTransaction(txnId); }
  async rollbackTransaction(txnId: string): Promise<void> { return this.fallback.rollbackTransaction(txnId); }
  async migrate(migrations: Array<{ version: number; up: string; down?: string }>): Promise<void> { return this.fallback.migrate(migrations); }
}
