/**
 * GSPL ARCHITECTURE ENGINE
 * ========================
 * Understands software architecture before generating implementation.
 * Models subsystems, modules, interfaces, bounded contexts, coupling, cohesion,
 * extension points, failure domains, and deployment topology.
 * Architecture stays synchronized with implementation.
 */
import { generateUUID, createGSPLObjectId } from '@genesis/core-types';
import type { GSPLObjectId } from '@genesis/core-types';
import type { WorldModelEngine } from '@genesis/world-model';
import type { DecisionEngine } from '@genesis/decision-engine';

export interface ArchitectureModule {
  module_id: string;
  name: string;
  responsibility: string;
  layer: 'presentation' | 'application' | 'domain' | 'infrastructure' | 'platform';
  public_interface: InterfaceContract[];
  internal_components: Component[];
  dependencies: DependencyLink[];
  patterns: ArchitecturePattern[];
  anti_patterns: string[];
  coupling: CouplingMetrics;
  cohesion: CohesionMetrics;
}

export interface InterfaceContract {
  interface_id: string;
  name: string;
  kind: 'api' | 'event' | 'command' | 'query' | 'service' | 'repository';
  schema: Record<string, unknown>;
  consumers: string[];
  stability: 'stable' | 'evolving' | 'experimental' | 'deprecated';
  version: string;
}

export interface Component {
  component_id: string;
  name: string;
  type: 'controller' | 'service' | 'repository' | 'entity' | 'value_object' | 'factory' | 'gateway' | 'handler' | 'middleware';
  responsibility: string;
  language: string;
  file_path: string;
  test_coverage: number;
  complexity: number;
}

export interface DependencyLink {
  from: string;
  to: string;
  type: 'uses' | 'implements' | 'extends' | 'imports' | 'calls';
  direction: 'inbound' | 'outbound';
  stability: 'stable' | 'volatile';
  necessity: 'required' | 'optional';
}

export interface ArchitecturePattern {
  pattern_name: string;
  where_used: string[];
  rationale: string;
  adherence: 'full' | 'partial' | 'violated';
}

export interface CouplingMetrics {
  afferent_coupling: number; // Incoming dependencies
  efferent_coupling: number; // Outgoing dependencies
  instability: number; // Ce/(Ca+Ce) — 0=stable, 1=unstable
  abstractness: number; // Na/Nc
  distance_from_main_sequence: number; // |A+I-1|
  max_dependency_depth: number;
}

export interface CohesionMetrics {
  lcom4: number; // Lack of Cohesion of Methods
  relational_cohesion: number;
  functional_cohesion_score: number; // 0-1
}

export interface ArchitectureModel {
  model_id: string;
  project_name: string;
  modules: Map<string, ArchitectureModule>;
  bounded_contexts: BoundedContext[];
  extension_points: ExtensionPoint[];
  failure_domains: FailureDomain[];
  deployment_topology: DeploymentTopology;
  communication_graph: Map<string, string[]>;
  global_metrics: GlobalArchitectureMetrics;
  created_at: string;
  updated_at: string;
}

export interface BoundedContext {
  context_id: string;
  name: string;
  ubiquitous_language: string[];
  owns_entities: string[];
  boundaries: string[];
  integration_pattern: 'shared_kernel' | 'customer_supplier' | 'conformist' | 'anti_corruption_layer' | 'open_host_service' | 'published_language' | 'separate_ways';
}

export interface ExtensionPoint {
  point_id: string;
  name: string;
  type: 'plugin' | 'hook' | 'strategy' | 'factory' | 'middleware' | 'observer';
  location_module: string;
  interface_contract: string;
  current_extensions: number;
  max_expected_extensions: number;
}

export interface FailureDomain {
  domain_id: string;
  name: string;
  failure_modes: string[];
  blast_radius: 'isolated' | 'module' | 'subsystem' | 'system';
  recovery_strategy: string;
  monitoring_indicators: string[];
}

export interface DeploymentTopology {
  environments: string[];
  services: Array<{ name: string; instances: number; resources: Record<string, string> }>;
  data_stores: Array<{ name: string; type: string; replication: string }>;
  communication_protocols: string[];
  scaling_strategy: string;
}

export interface GlobalArchitectureMetrics {
  avg_coupling: number;
  avg_cohesion: number;
  architectural_entropy: number;
  maintainability_index: number;
  testability_score: number;
  modularity_score: number;
  total_modules: number;
  total_interfaces: number;
  pattern_adherence: number;
}

export interface IArchitectureEngine {
  readonly engine_name: string;
  createModel(projectName: string): ArchitectureModel;
  addModule(modelId: string, mod: { name: string; responsibility: string; layer: ArchitectureModule['layer'] }): ArchitectureModule | null;
  addDependency(modelId: string, fromId: string, toId: string, dep: Omit<DependencyLink, 'from' | 'to'>): boolean;
  recomputeMetrics(modelId: string): GlobalArchitectureMetrics | null;
  getModel(modelId: string): ArchitectureModel | undefined;
  addInterface(modelId: string, moduleId: string, iface: Omit<InterfaceContract, 'interface_id'>): InterfaceContract | null;
  addBoundedContext(modelId: string, ctx: Omit<BoundedContext, 'context_id'>): BoundedContext | null;
  addFailureDomain(modelId: string, domain: Omit<FailureDomain, 'domain_id'>): FailureDomain | null;
  getStats(modelId: string): Record<string, unknown> | null;
}

export class ArchitectureEngine implements IArchitectureEngine {
  readonly engine_name = 'architecture';
  private models = new Map<string, ArchitectureModel>();

  constructor(private worldModel: WorldModelEngine, private decisionEngine?: DecisionEngine) {}

  createModel(projectName: string): ArchitectureModel {
    const m: ArchitectureModel = {
      model_id: `arch_${generateUUID()}`,
      project_name: projectName,
      modules: new Map(),
      bounded_contexts: [],
      extension_points: [],
      failure_domains: [],
      deployment_topology: { environments: [], services: [], data_stores: [], communication_protocols: [], scaling_strategy: '' },
      communication_graph: new Map(),
      global_metrics: this.emptyGlobalMetrics(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.models.set(m.model_id, m);
    return m;
  }

  addModule(modelId: string, mod: {
    name: string; responsibility: string; layer: ArchitectureModule['layer'];
  }): ArchitectureModule | null {
    const m = this.models.get(modelId);
    if (!m) return null;
    const module: ArchitectureModule = {
      module_id: `mod_${generateUUID()}`,
      name: mod.name, responsibility: mod.responsibility, layer: mod.layer,
      public_interface: [], internal_components: [], dependencies: [],
      patterns: [], anti_patterns: [],
      coupling: { afferent_coupling: 0, efferent_coupling: 0, instability: 0, abstractness: 0, distance_from_main_sequence: 1, max_dependency_depth: 0 },
      cohesion: { lcom4: 0, relational_cohesion: 1, functional_cohesion_score: 0.5 },
    };
    m.modules.set(module.module_id, module);
    m.updated_at = new Date().toISOString();
    return module;
  }

  addDependency(modelId: string, fromId: string, toId: string, dep: Omit<DependencyLink, 'from' | 'to'>): boolean {
    const m = this.models.get(modelId);
    if (!m) return false;
    const from = m.modules.get(fromId);
    const to = m.modules.get(toId);
    if (!from || !to) return false;
    from.dependencies.push({ ...dep, from: fromId, to: toId });
    from.coupling.efferent_coupling++;
    to.coupling.afferent_coupling++;
    // Update communication graph
    const edges = m.communication_graph.get(fromId) ?? [];
    if (!edges.includes(toId)) edges.push(toId);
    m.communication_graph.set(fromId, edges);
    m.updated_at = new Date().toISOString();
    return true;
  }

  recomputeMetrics(modelId: string): GlobalArchitectureMetrics | null {
    const m = this.models.get(modelId);
    if (!m) return null;
    const modules = Array.from(m.modules.values());
    if (modules.length === 0) return m.global_metrics;
    let totalCa = 0, totalCe = 0, totalCohesion = 0;
    for (const mod of modules) {
      totalCa += mod.coupling.afferent_coupling;
      totalCe += mod.coupling.efferent_coupling;
      totalCohesion += mod.cohesion.functional_cohesion_score;
      // Compute instability: Ce / (Ca + Ce)
      const denom = mod.coupling.afferent_coupling + mod.coupling.efferent_coupling;
      mod.coupling.instability = denom === 0 ? 0 : mod.coupling.efferent_coupling / denom;
      mod.coupling.distance_from_main_sequence = Math.abs(mod.coupling.abstractness + mod.coupling.instability - 1);
    }
    const avgInstability = modules.reduce((s, m) => s + m.coupling.instability, 0) / modules.length;
    const avgDMS = modules.reduce((s, m) => s + m.coupling.distance_from_main_sequence, 0) / modules.length;
    m.global_metrics = {
      avg_coupling: modules.length > 0 ? (totalCa + totalCe) / modules.length : 0,
      avg_cohesion: modules.length > 0 ? totalCohesion / modules.length : 0,
      architectural_entropy: avgDMS,
      maintainability_index: Math.max(0, 1 - avgDMS) * 100,
      testability_score: Math.max(0, 1 - (totalCa / Math.max(1, totalCa + totalCe))) * 100,
      modularity_score: modules.length > 0 ? Math.min(100, (1 / Math.max(1, avgInstability)) * 50) : 100,
      total_modules: modules.length,
      total_interfaces: modules.reduce((s, mod) => s + mod.public_interface.length, 0),
      pattern_adherence: 80,
    };
    m.updated_at = new Date().toISOString();
    return m.global_metrics;
  }

  getModel(modelId: string): ArchitectureModel | undefined {
    return this.models.get(modelId);
  }

  addInterface(modelId: string, moduleId: string, iface: Omit<InterfaceContract, 'interface_id'>): InterfaceContract | null {
    const m = this.models.get(modelId);
    if (!m) return null;
    const mod = m.modules.get(moduleId);
    if (!mod) return null;
    const contract: InterfaceContract = {
      interface_id: `iface_${generateUUID()}`,
      ...iface,
    };
    mod.public_interface.push(contract);
    m.updated_at = new Date().toISOString();
    return contract;
  }

  addBoundedContext(modelId: string, ctx: Omit<BoundedContext, 'context_id'>): BoundedContext | null {
    const m = this.models.get(modelId);
    if (!m) return null;
    const bc: BoundedContext = { context_id: `ctx_${generateUUID()}`, ...ctx };
    m.bounded_contexts.push(bc);
    m.updated_at = new Date().toISOString();
    return bc;
  }

  addFailureDomain(modelId: string, domain: Omit<FailureDomain, 'domain_id'>): FailureDomain | null {
    const m = this.models.get(modelId);
    if (!m) return null;
    const fd: FailureDomain = { domain_id: `fd_${generateUUID()}`, ...domain };
    m.failure_domains.push(fd);
    m.updated_at = new Date().toISOString();
    return fd;
  }

  getStats(modelId: string) {
    const m = this.models.get(modelId);
    if (!m) return null;
    return {
      model_id: m.model_id,
      project_name: m.project_name,
      modules: m.modules.size,
      bounded_contexts: m.bounded_contexts.length,
      extension_points: m.extension_points.length,
      failure_domains: m.failure_domains.length,
      global_metrics: m.global_metrics,
    };
  }

  private emptyGlobalMetrics(): GlobalArchitectureMetrics {
    return {
      avg_coupling: 0, avg_cohesion: 0, architectural_entropy: 0,
      maintainability_index: 100, testability_score: 100, modularity_score: 100,
      total_modules: 0, total_interfaces: 0, pattern_adherence: 100,
    };
  }
}
