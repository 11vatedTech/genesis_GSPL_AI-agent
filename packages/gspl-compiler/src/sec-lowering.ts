/**
 * SEC LOWERING BRIDGE — GSPL IR → SEC Runtime Configuration
 * ===========================================================
 * Converts a compiled GsplIR into a SEC runtime Configuration<IRSymbol, void, GsplSECContext>
 * so that GSPL programs can drive seed expansion and gene evolution through the
 * Production Seed Expansion Calculus runtime.
 *
 * Mapping:
 *   entity       → graph node       (Configuration.graph.nodes)
 *   relationship → graph edge       (Configuration.graph.edges)
 *   goal         → IntentGene       (Configuration.genes)
 *   seed         → IntentGene       (initial expansion seed)
 *   gene         → EvolutionGene    (runtime-evolvable gene)
 *   constraint   → ConstraintGene   (invariant-bearing gene)
 *   capability   → CapabilityGene   (tool-capable gene)
 *   workflow     → ArchitectureGene (step-sequenced gene)
 */

import { type GsplIR, type IRSymbol, type IRSymbolKind } from './index';

import {
  type Configuration,
  type Gene,
  type GeneState,
  type GeneTypeName,
  type PhysicalState,
  type ExpansionRule,
  defaultPhysicalState,
  emptyConfiguration,
} from '../../runtime-core/src/sec-runtime';

// ═══════════════ TYPE MAPPING ═══════════════

/** Map GSPL IRSymbolKind to SEC GeneTypeName */
function mapKindToGeneType(kind: IRSymbolKind): GeneTypeName {
  switch (kind) {
    case 'goal':         return 'IntentGene';
    case 'seed':         return 'IntentGene';
    case 'gene':         return 'EvolutionGene';
    case 'constraint':   return 'ConstraintGene';
    case 'capability':   return 'CapabilityGene';
    case 'workflow':     return 'ArchitectureGene';
    case 'invariant':    return 'ConstraintGene';
    case 'plugin':       return 'CapabilityGene';
    default:             return 'KnowledgeGene';
  }
}

/** Convert priority modifier string to numeric priority (1-10) */
function priorityToNumber(modifiers: string[]): number {
  const prioMod = modifiers.find(m => m.startsWith('priority:'));
  if (!prioMod) return 5;
  const prioStr = prioMod.replace('priority:', '');
  switch (prioStr) {
    case 'critical': return 10;
    case 'high':     return 8;
    case 'medium':   return 5;
    case 'low':      return 3;
    default:         return 5;
  }
}

/** Extract dependency count from modifiers */
function depCount(modifiers: string[]): number {
  const depsMod = modifiers.find(m => m.startsWith('deps:'));
  return depsMod ? parseInt(depsMod.replace('deps:', ''), 10) : 0;
}

// ═══════════════ GENE FACTORY ═══════════════

/** Create a SEC Gene from an IRSymbol */
function symbolToGene(sym: IRSymbol, ir: GsplIR): Gene {
  const geneType = mapKindToGeneType(sym.kind);
  const priority = priorityToNumber(sym.modifiers);
  const deps = depCount(sym.modifiers);

  // Build expansion rules from the symbol's children
  const rules: ExpansionRule[] = [];
  const childIds = sym.children.filter(cid => cid && cid.length > 0);

  if (childIds.length > 0 || deps > 0) {
    // Use entity symbol IDs from the IR for pattern nodes, not the gene's own ID
    const entityIds = Object.values(ir.globalSymbols)
      .filter(s => s.kind === 'entity')
      .map(s => s.symbol_id)
      .slice(0, Math.max(1, deps));
    rules.push({
      rule_id: `${sym.symbol_id}_expand`,
      pattern: { node_ids: entityIds.length > 0 ? entityIds : childIds.slice(0, 5) },
      replacement: { node_ids: childIds.slice(0, 5) },
      applicability: (omega: PhysicalState) =>
        omega.energy_remaining > 5 && omega.cognitive_load < 50,
      priority,
    });
  }

  // Goals with dependencies get activation conditions
  const activationCond = (omega: PhysicalState): boolean => {
    if (sym.kind === 'goal' || sym.kind === 'seed') {
      return omega.energy_remaining > 10 && omega.confidence > 0.2;
    }
    return omega.confidence > 0.3 && omega.energy_remaining > 5;
  };

  return {
    id: sym.symbol_id,
    gene_type: geneType,
    state: 'dormant' as GeneState,
    activation_cond: activationCond,
    expansion_rules: rules,
    priority,
  };
}

// ═══════════════ RELATIONSHIP ENDPOINT EXTRACTION ═══════════════

function extractEndpoints(
  sym: IRSymbol,
  ir: GsplIR,
): { from: string; to: string } | null {
  // Try property children 'from' and 'to' (or 'as')
  let from = '';
  let to = '';
  for (const cid of sym.children) {
    const child = ir.globalSymbols[cid];
    if (!child) continue;
    if (child.name === 'from') from = child.type.name;
    else if (child.name === 'to' || child.name === 'as') to = child.type.name;
  }
  if (from && to) return { from, to };

  // Fall back: infer from underscore-named relationship pattern
  const entityNames = new Set(
    Object.values(ir.globalSymbols)
      .filter(s => s.kind === 'entity')
      .map(s => s.name),
  );
  const parts = sym.name.split('_');
  if (parts.length >= 2) {
    const first = parts.find(p => entityNames.has(p));
    const last = [...parts].reverse().find(p => entityNames.has(p));
    if (first && last && first !== last) return { from: first, to: last };
  }

  return null;
}

// ═══════════════ CONTEXT TYPE ═══════════════

export interface GsplSECContext {
  source_file: string;
  ir_id: string;
  compiled_at: string;
  entity_count: number;
  goal_count: number;
  gene_count: number;
}

// ═══════════════ MAIN LOWERING FUNCTION ═══════════════

/**
 * Lower a compiled GsplIR into a SEC runtime Configuration.
 *
 * The returned Configuration is immediately usable with SECRuntime,
 * ProductionSECRuntime, runMaximalStep, and the full SEC transition
 * system (E-ACTIVATE, E-DEACTIVATE, E-EXPAND, E-EVOLVE, E-PARALLEL).
 */
export function lowerToSEC(ir: GsplIR): Configuration<IRSymbol, void, GsplSECContext> {
  const config = emptyConfiguration<GsplSECContext>({
    source_file: ir.source_file,
    ir_id: ir.ir_id,
    compiled_at: ir.compiled_at,
    entity_count: 0,
    goal_count: 0,
    gene_count: 0,
  }) as unknown as Configuration<IRSymbol, void, GsplSECContext>;

  let entityCount = 0;
  let goalCount = 0;
  let geneCount = 0;

  for (const sym of Object.values(ir.globalSymbols)) {
    switch (sym.kind) {
      case 'entity': {
        config.graph.nodes.set(sym.symbol_id, sym);
        entityCount++;
        break;
      }
      case 'relationship': {
        const endpoints = extractEndpoints(sym, ir);
        if (endpoints) {
          config.graph.edges.set(sym.symbol_id, {
            source: endpoints.from,
            target: endpoints.to,
            label: sym.name,
            extra: undefined as void,
          });
        }
        break;
      }
      case 'goal':
      case 'seed':
      case 'gene':
      case 'constraint':
      case 'capability':
      case 'workflow':
      case 'invariant':
      case 'plugin': {
        const gene = symbolToGene(sym, ir);
        config.genes.set(sym.symbol_id, gene);
        if (sym.kind === 'goal') goalCount++;
        else geneCount++;
        break;
      }
      // Properties and other children are NOT top-level genes/nodes;
      // they're already linked via parent.children in the IR.
    }
  }

  // Seed physical state from IR metadata
  config.omega = {
    ...defaultPhysicalState(),
    knowledge_complexity: entityCount * 2 + goalCount * 5 + geneCount * 3,
    implementation_complexity: entityCount + geneCount,
    confidence: ir.diagnostics.length === 0 ? 0.9 : 0.5,
  };
  config.xi.entity_count = entityCount;
  config.xi.goal_count = goalCount;
  config.xi.gene_count = geneCount;

  return config;
}

/**
 * Convenience: compile GSPL source and lower to SEC Configuration in one call.
 * Returns null if compilation fails.
 */
export function compileAndLower(
  source: string,
  file: string,
  compileFn: (src: string, file: string) => { ir: GsplIR | null; errors: unknown[] },
): Configuration<IRSymbol, void, GsplSECContext> | null {
  const result = compileFn(source, file);
  if (!result.ir || result.errors.length > 0) return null;
  return lowerToSEC(result.ir);
}
