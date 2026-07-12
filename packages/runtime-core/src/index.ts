/**
 * GSPL RUNTIME CORE — COMPOSITION & LIFECYCLE INFRASTRUCTURE
 * ============================================================
 * The composition root for Project Genesis. Provides:
 * - Engine descriptor & registration
 * - Lifecycle management (init → start → stop → dispose)
 * - Health monitoring & graceful degradation
 * - Builder pattern for runtime construction
 * - Dependency resolution & validation
 */

import { generateUUID } from '@genesis/core-types';

// ═══════════════ SEC RUNTIME RE-EXPORTS ═══════════════
// Downstream packages (CLI, engineering-executor, gspl-compiler) need clean
// barrel imports for the Seed Expansion Calculus runtime.
export {
  // Core configuration + gene types
  type GeneState,
  type Gene,
  type ExpansionRule,
  type PhysicalState,
  type Configuration,
  type EdgePayload,
  type GeneGraph,
  type Match,
  type TransitionKind,
  type TransitionStep,
  type SECError,
  type TraceSummary,
  type InvariantHostHandle,
  NullInvariantHost,
  makeObservabilityHost,
  defaultPhysicalState,
  emptyConfiguration,
  // Transition system
  type ExpansionResult,
  activateGene,
  deactivateGene,
  expandGene,
  type GeneMutation,
  evolveGene,
  parallelExpand,
  // Runtime
  SECRuntime,
  type SECRuntimeOptions,
  // Maximal step
  type MaximalStepResult,
  type MaximalStepOptions,
  runMaximalStep,
  isTerminalConfiguration,
  // Utilities
  cloneConfig,
  sortGenesByPriority,
  // Production
  ProductionSECRuntime,
  // Gene lifecycle
  isLegalGeneTransition,
  killGene,
} from './sec-runtime';

// ═══════════════ ENGINE LIFECYCLE ═══════════════

/** State machine for every engine in the runtime */
export type EngineState =
  | 'unregistered'
  | 'registered'
  | 'initializing'
  | 'initialized'
  | 'starting'
  | 'running'
  | 'pausing'
  | 'paused'
  | 'resuming'
  | 'stopping'
  | 'stopped'
  | 'disposing'
  | 'disposed'
  | 'failed';

/** Health status for an engine */
export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

/** Priority for startup/shutdown ordering. Higher starts first, stops last. */
export type EnginePriority = 'critical' | 'high' | 'medium' | 'low' | 'background';

/** Status indicators collected during health checks */
export interface HealthReport {
  engine_name: string;
  status: HealthStatus;
  state: EngineState;
  uptime_ms: number;
  metrics: Record<string, number>;
  issues: string[];
  checked_at: string;
}

/** Diagnostics collected from an engine */
export interface DiagnosticsReport {
  engine_name: string;
  state: EngineState;
  memory_usage_bytes?: number;
  error_count: number;
  last_error?: string;
  last_transition_at: string;
  custom_metrics: Record<string, unknown>;
}

// ═══════════════ ENGINE LIFECYCLE INTERFACE ═══════════════

/**
 * Every engine in the Genesis runtime must implement this lifecycle interface.
 * The runtime manages engines through these standardized hooks.
 */
export interface EngineLifecycle {
  readonly engine_name: string;

  /** Called once at registration. Validate configuration, no side effects. */
  init?(): Promise<void>;

  /** Called during runtime bootstrap. Start background services. */
  start?(): Promise<void>;

  /** Called during runtime shutdown. Stop background services. */
  stop?(): Promise<void>;

  /** Called when runtime is fully shutting down. Release all resources. */
  dispose?(): Promise<void>;

  /** Called periodically. Returns current health status. */
  health?(): HealthReport;

  /** Called for detailed diagnostics. */
  diagnostics?(): DiagnosticsReport;

  /** Called when an engine enters degraded state. */
  onDegraded?(reason: string): void;

  /** Called when an engine recovers from degraded state. */
  onRecovered?(): void;
}

// ═══════════════ ENGINE DESCRIPTOR ═══════════════

/**
 * Describes an engine to the registry.
 * Engines declare their dependencies, priority, and configuration schema.
 */
export interface EngineDescriptor {
  /** Unique name for this engine */
  name: string;

  /** The engine instance */
  instance: EngineLifecycle;

  /** Engine names this engine REQUIRES to function */
  required_dependencies: string[];

  /** Engine names this engine OPTIONALLY uses */
  optional_dependencies: string[];

  /** Startup priority. Higher starts first. */
  startup_priority: EnginePriority;

  /** Shutdown priority. Higher stops last (reverse of startup). */
  shutdown_priority: EnginePriority;

  /** Configuration schema (JSON Schema compatible) */
  config_schema?: Record<string, unknown>;

  /** Whether this engine is required for runtime health */
  critical: boolean;
}

/** Priority ordering values */
const PRIORITY_ORDER: Record<EnginePriority, number> = {
  critical: 5,
  high: 4,
  medium: 3,
  low: 2,
  background: 1,
};

// ═══════════════ ENGINE REGISTRY ═══════════════

/**
 * Centralized registry responsible for engine discovery, dependency
 * graph construction, startup ordering, and health reporting.
 */
export class EngineRegistry {
  private engines = new Map<string, EngineDescriptor>();
  private states = new Map<string, EngineState>();
  private healthReports = new Map<string, HealthReport>();

  /** Register an engine with the runtime */
  register(descriptor: EngineDescriptor): void {
    if (this.engines.has(descriptor.name)) {
      throw new Error(`Engine "${descriptor.name}" is already registered`);
    }
    this.engines.set(descriptor.name, descriptor);
    this.states.set(descriptor.name, 'registered');
  }

  /** Get a registered engine */
  get(name: string): EngineDescriptor | undefined {
    return this.engines.get(name);
  }

  /** Check if an engine is registered */
  has(name: string): boolean {
    return this.engines.has(name);
  }

  /** Get all registered engines */
  getAll(): EngineDescriptor[] {
    return Array.from(this.engines.values());
  }

  /** Get engine state */
  getState(name: string): EngineState {
    return this.states.get(name) ?? 'unregistered';
  }

  /** Set engine state */
  setState(name: string, state: EngineState): void {
    this.states.set(name, state);
  }

  /** Update health report */
  setHealth(name: string, report: HealthReport): void {
    this.healthReports.set(name, report);
  }

  /** Get all health reports */
  getAllHealth(): Map<string, HealthReport> {
    return new Map(this.healthReports);
  }

  /**
   * Compute startup order via topological sort.
   * Required dependencies must start before their dependents.
   */
  computeStartupOrder(): EngineDescriptor[] {
    const all = this.getAll();
    const order: EngineDescriptor[] = [];
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const visit = (name: string): void => {
      if (visited.has(name)) return;
      if (visiting.has(name)) {
        throw new Error(`Circular dependency detected involving "${name}"`);
      }
      visiting.add(name);
      const engine = this.engines.get(name);
      if (engine) {
        for (const dep of engine.required_dependencies) {
          if (this.engines.has(dep)) visit(dep);
        }
      }
      visiting.delete(name);
      visited.add(name);
      if (engine) order.push(engine);
    };

    for (const name of this.engines.keys()) {
      if (!visited.has(name)) visit(name);
    }

    // Sort by priority within topological constraints
    order.sort((a, b) => {
      const aHasB = this.hasPath(a.name, b.name);
      const bHasA = this.hasPath(b.name, a.name);
      if (aHasB && !bHasA) return 1;
      if (bHasA && !aHasB) return -1;
      return PRIORITY_ORDER[b.startup_priority] - PRIORITY_ORDER[a.startup_priority];
    });

    return order;
  }

  /** Compute shutdown order (reverse of startup) */
  computeShutdownOrder(): EngineDescriptor[] {
    return this.computeStartupOrder().reverse();
  }

  /** Validate that all required dependencies are registered */
  validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    for (const [, engine] of this.engines) {
      for (const dep of engine.required_dependencies) {
        if (!this.engines.has(dep)) {
          errors.push(`Engine "${engine.name}" requires "${dep}" which is not registered`);
        }
      }
    }
    return { valid: errors.length === 0, errors };
  }

  /** Check if there's a dependency path from 'from' to 'to' */
  private hasPath(from: string, to: string): boolean {
    const visited = new Set<string>();
    const stack = [from];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (cur === to) return true;
      if (visited.has(cur)) continue;
      visited.add(cur);
      const engine = this.engines.get(cur);
      if (engine) {
        for (const dep of engine.required_dependencies) stack.push(dep);
      }
    }
    return false;
  }

  /** Get a dependency graph for visualization */
  getDependencyGraph(): { nodes: string[]; edges: Array<{ from: string; to: string }> } {
    const nodes = Array.from(this.engines.keys());
    const edges: Array<{ from: string; to: string }> = [];
    for (const [, engine] of this.engines) {
      for (const dep of engine.required_dependencies) {
        edges.push({ from: engine.name, to: dep });
      }
    }
    return { nodes, edges };
  }

  /** Generate a capability map from all registered engines */
  getCapabilityMap(): Record<string, string[]> {
    const map: Record<string, string[]> = {};
    for (const [, engine] of this.engines) {
      map[engine.name] = [
        ...engine.required_dependencies,
        ...engine.optional_dependencies,
      ];
    }
    return map;
  }

  /** Get a summary of the registry */
  getSummary() {
    const byState: Record<string, number> = {};
    for (const [, state] of this.states) {
      byState[state] = (byState[state] ?? 0) + 1;
    }
    const byPriority: Record<string, number> = {};
    for (const [, engine] of this.engines) {
      byPriority[engine.startup_priority] = (byPriority[engine.startup_priority] ?? 0) + 1;
    }
    return {
      total_engines: this.engines.size,
      states: byState,
      priorities: byPriority,
      validation: this.validate(),
    };
  }
}

// ═══════════════ LIFECYCLE MANAGER ═══════════════

/**
 * Manages the runtime lifecycle: bootstrap → run → shutdown.
 * Coordinates engine initialization, startup, and shutdown in correct order.
 */
export class LifecycleManager {
  private registry: EngineRegistry;
  private bootstrapping = false;
  private shuttingDown = false;
  private startTime = 0;

  constructor(registry: EngineRegistry) {
    this.registry = registry;
  }

  /** Full bootstrap sequence: init all engines in dependency order */
  async bootstrap(): Promise<{ success: boolean; failures: string[]; duration_ms: number }> {
    if (this.bootstrapping) throw new Error('Runtime is already bootstrapping');
    this.bootstrapping = true;
    this.startTime = Date.now();
    const failures: string[] = [];
    const order = this.registry.computeStartupOrder();

    // Phase 1: Initialize all engines
    for (const engine of order) {
      try {
        this.registry.setState(engine.name, 'initializing');
        if (engine.instance.init) {
          await engine.instance.init();
        }
        this.registry.setState(engine.name, 'initialized');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failures.push(`${engine.name}: init failed — ${msg}`);
        this.registry.setState(engine.name, 'failed');
        if (engine.critical) {
          this.bootstrapping = false;
          return { success: false, failures, duration_ms: Date.now() - this.startTime };
        }
      }
    }

    // Phase 2: Start all engines
    for (const engine of order) {
      if (this.registry.getState(engine.name) === 'failed') continue;
      try {
        this.registry.setState(engine.name, 'starting');
        if (engine.instance.start) {
          await engine.instance.start();
        }
        this.registry.setState(engine.name, 'running');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failures.push(`${engine.name}: start failed — ${msg}`);
        this.registry.setState(engine.name, 'failed');
        if (engine.critical) {
          this.bootstrapping = false;
          return { success: false, failures, duration_ms: Date.now() - this.startTime };
        }
      }
    }

    this.bootstrapping = false;
    return { success: failures.length === 0, failures, duration_ms: Date.now() - this.startTime };
  }

  /** Full shutdown sequence: stop all engines in reverse dependency order */
  async shutdown(): Promise<{ success: boolean; failures: string[]; duration_ms: number }> {
    if (this.shuttingDown) throw new Error('Runtime is already shutting down');
    this.shuttingDown = true;
    const startTime = Date.now();
    const failures: string[] = [];
    const order = this.registry.computeShutdownOrder();

    // Phase 1: Stop all engines
    for (const engine of order) {
      const state = this.registry.getState(engine.name);
      if (state === 'failed' || state === 'stopped' || state === 'disposed') continue;
      try {
        this.registry.setState(engine.name, 'stopping');
        if (engine.instance.stop) {
          await engine.instance.stop();
        }
        this.registry.setState(engine.name, 'stopped');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failures.push(`${engine.name}: stop failed — ${msg}`);
      }
    }

    // Phase 2: Dispose all engines
    for (const engine of order.reverse()) {
      try {
        this.registry.setState(engine.name, 'disposing');
        if (engine.instance.dispose) {
          await engine.instance.dispose();
        }
        this.registry.setState(engine.name, 'disposed');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failures.push(`${engine.name}: dispose failed — ${msg}`);
      }
    }

    this.shuttingDown = false;
    return { success: failures.length === 0, failures, duration_ms: Date.now() - startTime };
  }

  /** Collect health reports from all running engines */
  async collectHealth(): Promise<HealthReport[]> {
    const reports: HealthReport[] = [];
    for (const engine of this.registry.getAll()) {
      if (this.registry.getState(engine.name) !== 'running') continue;
      try {
        if (engine.instance.health) {
          reports.push(engine.instance.health());
        }
      } catch {
        reports.push({
          engine_name: engine.name,
          status: 'unhealthy',
          state: this.registry.getState(engine.name),
          uptime_ms: Date.now() - this.startTime,
          metrics: {},
          issues: ['health check threw an error'],
          checked_at: new Date().toISOString(),
        });
      }
    }
    return reports;
  }

  get uptimeMs(): number {
    return Date.now() - this.startTime;
  }
}

// ═══════════════ HEALTH MONITOR ═══════════════

/**
 * Continuously monitors engine health and triggers degradation/recovery.
 * Supports graceful degradation — one failed engine won't crash the runtime.
 */
export class HealthMonitor {
  private registry: EngineRegistry;
  private lifecycleManager: LifecycleManager;
  private intervalTimer?: ReturnType<typeof setInterval>;
  private degraded = new Set<string>();
  private healthHistory: HealthReport[] = [];

  constructor(registry: EngineRegistry, lifecycleManager: LifecycleManager) {
    this.registry = registry;
    this.lifecycleManager = lifecycleManager;
  }

  /** Start periodic health checks */
  start(intervalMs: number = 30000): void {
    this.intervalTimer = setInterval(() => {
      this.runHealthCheck();
    }, intervalMs);
  }

  /** Stop periodic health checks */
  stop(): void {
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
      this.intervalTimer = undefined;
    }
  }

  /** Run a manual health check */
  async runHealthCheck(): Promise<HealthReport[]> {
    const reports = await this.lifecycleManager.collectHealth();
    for (const report of reports) {
      this.registry.setHealth(report.engine_name, report);
      this.healthHistory.push(report);
    }

    // Check for degradation/recovery
    for (const report of reports) {
      const engine = this.registry.get(report.engine_name);
      if (!engine) continue;

      if (report.status === 'unhealthy' && !this.degraded.has(report.engine_name)) {
        this.degraded.add(report.engine_name);
        engine.instance.onDegraded?.(report.issues.join('; '));
      } else if (report.status === 'healthy' && this.degraded.has(report.engine_name)) {
        this.degraded.delete(report.engine_name);
        engine.instance.onRecovered?.();
      }
    }

    // Keep only last 1000 health records
    if (this.healthHistory.length > 1000) {
      this.healthHistory = this.healthHistory.slice(-500);
    }

    return reports;
  }

  /** Check if any critical engine is unhealthy */
  isRuntimeHealthy(): boolean {
    for (const engine of this.registry.getAll()) {
      if (engine.critical && this.degraded.has(engine.name)) {
        return false;
      }
    }
    return true;
  }

  /** Get degraded engine names */
  getDegraded(): string[] {
    return Array.from(this.degraded);
  }

  /** Get health history */
  getHistory(limit?: number): HealthReport[] {
    return limit ? this.healthHistory.slice(-limit) : [...this.healthHistory];
  }
}

// ═══════════════ RUNTIME CONFIG ═══════════════

export interface RuntimeConfig {
  runtime_id: string;
  local_only: boolean;
  max_concurrent_executions: number;
  execution_timeout_ms: number;
  snapshot_interval_ms: number;
  physics_snapshot_interval_ms: number;
  health_check_interval_ms: number;
  enable_recursive: boolean;
  max_recursion_depth: number;
  feature_flags: Record<string, boolean>;
  environment: string;
}

export const DEFAULT_RUNTIME_CONFIG: RuntimeConfig = {
  runtime_id: 'genesis-runtime',
  local_only: true,
  max_concurrent_executions: 4,
  execution_timeout_ms: 600000,
  snapshot_interval_ms: 60000,
  physics_snapshot_interval_ms: 300000,
  health_check_interval_ms: 30000,
  enable_recursive: true,
  max_recursion_depth: 5,
  feature_flags: {},
  environment: 'development',
};

// ═══════════════ GENESIS BUILDER ═══════════════

/**
 * GenesisBuilder composes the runtime from registered engines.
 * It replaces the monolithic GSPLRuntime constructor with declarative composition.
 *
 * Usage:
 *   const runtime = new GenesisBuilder()
 *     .withConfig(config)
 *     .register(worldModel, { required: [], priority: 'critical' })
 *     .register(decisions, { required: ['worldModel'], priority: 'high' })
 *     ...
 *     .build();
 */
export class GenesisBuilder {
  private registry = new EngineRegistry();
  private config: RuntimeConfig = { ...DEFAULT_RUNTIME_CONFIG };
  private _observability?: EngineLifecycle;

  /** Set runtime configuration */
  withConfig(config: Partial<RuntimeConfig>): this {
    this.config = { ...this.config, ...config };
    return this;
  }

  /** Get the runtime config */
  getConfig(): RuntimeConfig {
    return { ...this.config };
  }

  /** Register an engine with dependency and priority info */
  register(
    engine: EngineLifecycle,
    options: {
      required?: string[];
      optional?: string[];
      startupPriority?: EnginePriority;
      shutdownPriority?: EnginePriority;
      critical?: boolean;
      configSchema?: Record<string, unknown>;
    } = {},
  ): this {
    this.registry.register({
      name: engine.engine_name,
      instance: engine,
      required_dependencies: options.required ?? [],
      optional_dependencies: options.optional ?? [],
      startup_priority: options.startupPriority ?? 'medium',
      shutdown_priority: options.shutdownPriority ?? 'medium',
      critical: options.critical ?? false,
      config_schema: options.configSchema,
    });
    return this;
  }

  /** Validate the registry before building */
  validate(): { valid: boolean; errors: string[] } {
    return this.registry.validate();
  }

  /** Build the runtime environment */
  build(): GenesisRuntimeEnvironment {
    const errors = this.registry.validate();
    if (!errors.valid) {
      throw new Error(`Invalid engine configuration: ${errors.errors.join('; ')}`);
    }
    return new GenesisRuntimeEnvironment(this.registry, this.config);
  }

  /** Get the internal registry (for testing/diagnostics) */
  getRegistry(): EngineRegistry {
    return this.registry;
  }
}

// ═══════════════ GENESIS RUNTIME ENVIRONMENT ═══════════════

/**
 * The built runtime environment.
 * Provides lifecycle management, health monitoring, and engine access.
 * This is the NEW entry point for runtime consumers.
 */
export class GenesisRuntimeEnvironment {
  readonly registry: EngineRegistry;
  readonly lifecycle: LifecycleManager;
  readonly health: HealthMonitor;
  readonly config: RuntimeConfig;

  constructor(registry: EngineRegistry, config: RuntimeConfig) {
    this.registry = registry;
    this.config = config;
    this.lifecycle = new LifecycleManager(registry);
    this.health = new HealthMonitor(registry, this.lifecycle);
  }

  /** Get a registered engine by name */
  get<T extends EngineLifecycle>(name: string): T | undefined {
    return this.registry.get(name)?.instance as T | undefined;
  }

  /** Bootstrap all engines */
  async start(): Promise<{ success: boolean; failures: string[]; duration_ms: number }> {
    const result = await this.lifecycle.bootstrap();
    if (result.success) {
      this.health.start(this.config.health_check_interval_ms);
    }
    return result;
  }

  /** Shutdown all engines */
  async stop(): Promise<{ success: boolean; failures: string[]; duration_ms: number }> {
    this.health.stop();
    return this.lifecycle.shutdown();
  }

  /** Check if runtime is healthy */
  get isHealthy(): boolean {
    return this.health.isRuntimeHealthy();
  }
}
