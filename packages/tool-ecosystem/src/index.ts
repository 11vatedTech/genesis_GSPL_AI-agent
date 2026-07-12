/**
 * Cycle 11 - Tool Ecosystem
 * ==========================
 *
 * A cohesive capability registry for the GSPL agent. Each tool
 * (filesystem, git, terminal, browser, search, docs) is a full production
 * implementation with typed exec() functions, structured errors, and
 * workspace-root-bounded filesystem access.
 *
 * Tools are registered as ToolCapability + ITool pairs. The ToolRegistry
 * handles registration, health tracking, and invocation telemetry. The
 * executeTool() wrapper enforces the execution contract (telemetry,
 * timeouts, error normalization).
 */

// ─── Re-exports from tool implementations ───────────────────────────
export { FileSystemTool, createFilesystemTool } from './tools/filesystem.js';
export type { FileSystemAction, FileSystemInput, FileSystemOutput } from './tools/filesystem.js';

export { BrowserTool, createBrowserTool } from './tools/browser.js';
export type { BrowserInput, BrowserOutput } from './tools/browser.js';

export { GitTool, createGitTool } from './tools/git.js';
export type { GitAction, GitInput, GitOutput } from './tools/git.js';

export { TerminalTool, createTerminalTool } from './tools/terminal.js';
export type { TerminalInput, TerminalOutput } from './tools/terminal.js';

export { SearchTool, createSearchTool } from './tools/search.js';
export type { SearchInput, SearchMatch, SearchOutput } from './tools/search.js';

export { DocsTool, createDocsTool } from './tools/docs.js';
export type { DocsAction, DocsInput, DocsDoc, DocsOutput } from './tools/docs.js';

// ─── Core interfaces and executor ───────────────────────────────────
export { executeTool, executionError, executionSuccess } from './core/executor.js';
export type { ITool, ToolContext, ToolResult, ToolExecutionError } from './core/interfaces.js';

export type ToolCategory = 'filesystem' | 'git' | 'terminal' | 'browser' | 'search' | 'docs';
export type ToolHealth = 'healthy' | 'degraded' | 'unavailable';

export interface ToolCapability {
  readonly tool_id: string;
  readonly name: string;
  readonly category: ToolCategory;
  readonly version: string;
  permissions: string[];
  health: ToolHealth;
  rate_limit_per_min?: number;
  invocation_count: number;
  last_invoked_at_iso?: string;
  metadata: Record<string, unknown>;
}

export interface ToolCallRecord {
  tool_id: string;
  invoked_at_iso: string;
  success: boolean;
  error_message?: string;
  duration_ms?: number;
}

export interface ToolStats {
  total_tools: number;
  by_category: Record<string, number>;
  by_health: Record<ToolHealth, number>;
  total_invocations: number;
  total_failures: number;
}

export interface IToolRegistry {
  register(tool: Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> & { tool_id?: string; health?: ToolHealth }): ToolCapability;
  unregister(id: string): boolean;
  get(id: string): ToolCapability | undefined;
  list(filter?: { category?: ToolCategory; health?: ToolHealth }): ToolCapability[];
  checkPermission(id: string, perm: string): boolean;
  stats(): ToolStats;
  subscribe(listener: (rec: ToolCallRecord, cap: ToolCapability) => void): () => void;
  record(toolId: string, success: boolean, error_message?: string, duration_ms?: number): ToolCallRecord | undefined;
}

const DEFAULT_ALLOW: ReadonlyArray<string> = ['read', 'list'];

export class ToolRegistry implements IToolRegistry {
  private readonly byId = new Map<string, ToolCapability>();
  private readonly listeners: Array<(rec: ToolCallRecord, cap: ToolCapability) => void> = [];
  private readonly defaultAllow: ReadonlyArray<string>;
  private readonly consecutiveSuccesses = new Map<string, number>();
  private readonly recoveryThreshold = 5;
  private sequenceCounter = 0;
  private totalInvocations = 0;
  private totalFailures = 0;

  constructor(opts: { default_allow_permissions?: ReadonlyArray<string> } = {}) {
    this.defaultAllow = opts.default_allow_permissions ?? DEFAULT_ALLOW;
  }

  register(input: Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> & { tool_id?: string; health?: ToolHealth }): ToolCapability {
    this.sequenceCounter += 1;
    const cap: ToolCapability = {
      tool_id: input.tool_id ?? `tool_${this.sequenceCounter.toString(36).padStart(4, '0')}`,
      name: input.name, category: input.category, version: input.version,
      permissions: input.permissions.slice(),
      health: input.health ?? 'healthy',
      rate_limit_per_min: input.rate_limit_per_min,
      invocation_count: 0,
      metadata: { ...input.metadata },
    };
    this.byId.set(cap.tool_id, cap);
    return cap;
  }

  unregister(id: string): boolean {
    const had = this.byId.delete(id);
    // Clean up the per-tool recovery streak counter so churn doesn't leak.
    this.consecutiveSuccesses.delete(id);
    return had;
  }

  get(id: string): ToolCapability | undefined {
    const c = this.byId.get(id);
    return c ? { ...c, permissions: c.permissions.slice(), metadata: { ...c.metadata } } : undefined;
  }

  list(filter?: { category?: ToolCategory; health?: ToolHealth }): ToolCapability[] {
    const out: ToolCapability[] = [];
    for (const c of this.byId.values()) {
      if (filter?.category && c.category !== filter.category) continue;
      if (filter?.health && c.health !== filter.health) continue;
      out.push({ ...c, permissions: c.permissions.slice(), metadata: { ...c.metadata } });
    }
    out.sort((a, b) => a.tool_id < b.tool_id ? -1 : a.tool_id > b.tool_id ? 1 : 0);
    return out;
  }

  checkPermission(id: string, perm: string): boolean {
    const c = this.byId.get(id);
    if (!c) return false;
    if (c.permissions.includes(perm)) return true;
    return this.defaultAllow.includes(perm);
  }

  stats(): ToolStats {
    const by_category: Record<string, number> = {};
    const by_health: Record<ToolHealth, number> = { healthy: 0, degraded: 0, unavailable: 0 };
    for (const c of this.byId.values()) {
      by_category[c.category] = (by_category[c.category] ?? 0) + 1;
      by_health[c.health] += 1;
    }
    return {
      total_tools: this.byId.size,
      by_category,
      by_health,
      total_invocations: this.totalInvocations,
      total_failures: this.totalFailures,
    };
  }

  subscribe(listener: (rec: ToolCallRecord, cap: ToolCapability) => void): () => void {
    this.listeners.push(listener);
    return () => {
      const idx = this.listeners.indexOf(listener);
      if (idx >= 0) this.listeners.splice(idx, 1);
    };
  }

  record(toolId: string, success: boolean, error_message?: string, duration_ms?: number): ToolCallRecord | undefined {
    const c = this.byId.get(toolId);
    if (!c) return undefined;
    c.invocation_count += 1;
    c.last_invoked_at_iso = new Date().toISOString();
    this.totalInvocations += 1;
    if (!success) {
      this.totalFailures += 1;
      this.consecutiveSuccesses.set(toolId, 0);
      if (c.health === 'healthy') c.health = 'degraded';
    } else {
      const streak = (this.consecutiveSuccesses.get(toolId) ?? 0) + 1;
      this.consecutiveSuccesses.set(toolId, streak);
      // Recovery only after `recoveryThreshold` consecutive successes (avoids flapping).
      if (c.health === 'degraded' && streak >= this.recoveryThreshold) c.health = 'healthy';
    }
    const rec: ToolCallRecord = { tool_id: toolId, invoked_at_iso: c.last_invoked_at_iso, success, error_message, duration_ms };
    for (const l of this.listeners.slice()) {
      try { l(rec, c); } catch { /* swallow listener errors */ }
    }
    return rec;
  }
}

// ===== Tool Registry Factory =============================================

export function createToolRegistry(opts?: { default_allow_permissions?: ReadonlyArray<string> }): IToolRegistry {
  return new ToolRegistry(opts);
}

// ===== Backward-compatible definition factories (re-exported from tool files) =====
export { createFilesystemToolDef } from './tools/filesystem.js';
export { createGitToolDef } from './tools/git.js';
export { createTerminalToolDef } from './tools/terminal.js';
export { createBrowserToolDef } from './tools/browser.js';
export { createSearchToolDef } from './tools/search.js';
export { createDocsToolDef } from './tools/docs.js';
