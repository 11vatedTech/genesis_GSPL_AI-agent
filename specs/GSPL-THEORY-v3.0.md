# GSPL v3.0 — THE THEORY OF GENERATIVE SEEDS
## A Formal Computational Model for Generative Seed Programming

**Author:** Kahlil Stephens / 11vatedTech LLC
**Status:** Canonical Theoretical Foundation
**Version:** 3.0
**Date:** July 9, 2026

---

> *"A programming language requires a formal computational model. Not just a pipeline."*

---

# PART 0 — THE COMPUTATIONAL MODEL: SEED EXPANSION CALCULUS (SEC)

## 0.1 Why Every Language Needs One

| Language | Computational Model |
|----------|-------------------|
| C | Von Neumann Machine Model |
| SQL | Relational Algebra |
| Prolog | Horn Clause Resolution |
| Haskell | Typed Lambda Calculus |
| Rust | Affine Type System + Ownership |
| LLVM | Static Single Assignment (SSA) |
| TensorFlow | Dataflow Computational Graph |
| Erlang | Actor Model |
| Pi-calculus languages | Process Calculus |

**GSPL's computational model is the Seed Expansion Calculus (SEC).**

## 0.2 Named: Seed Expansion Calculus (SEC)

SEC is a **graph rewriting system with cellular automaton semantics operating over an evolvable gene substrate, mediated by chemical abstract machine reaction rules.**

In plain language: Seeds are programs. The runtime executes them by repeatedly applying expansion rules to an evolving graph. Genes are the state machines that control which rules fire. The result is morphogenesis — a seed growing into a complete engineered system through deterministic expansion.

## 0.3 The Three Formal Substrates

SEC synthesizes three independent formal systems:

### Substrate A: Cellular Automaton Morphospace
The Seed exists on a **discrete morphospace** — an n-dimensional lattice where each cell holds a Gene state. Local update rules (expansion rules) are applied uniformly across all cells. The global structure emerges from local interactions.

Formally: M = (L, S, φ) where:
- L is an infinite n-dimensional integer lattice
- S is a finite set of cell states (Gene activation states)
- φ: S^N → S is the local update rule (neighborhood → next state)

**Key insight:** Just as Neural Cellular Automata (Mordvintsev 2020) can grow a lizard from a single seed cell, SEC can grow a software system from a single Seed.

### Substrate B: Graph Rewriting System (L-System Generalization)
The Seed is the **axiom**. Expansion rules are **production rules**. Each rule matches a subgraph pattern and replaces it with an expanded subgraph.

Formally: G = (V, E, L, R) where:
- V is a set of vertices (engineering entities: subsystems, interfaces, capabilities)
- E ⊆ V × V × Label is a set of labeled edges (relationships)
- L: V → Type is a vertex labeling function
- R is a set of production rules of the form (pattern → replacement, condition, confidence)

**Key insight:** L-systems grow plants from a single axiom. SEC grows software systems from a single Seed.

### Substrate C: Chemical Abstract Machine (CHAM) Reaction Semantics
Expansion is parallel. Multiple rules can fire simultaneously on different parts of the graph. The runtime is a "chemical soup" where reactions (expansions) occur whenever activation conditions are met.

Formally: C = (M, R, T) where:
- M is a multiset of molecules (active graph nodes)
- R is a set of reaction rules (node → products when conditions hold)
- T is a membrane hierarchy (subsystems as nested compartments)

**Key insight:** CHAMs model biology (gene regulatory networks). SEC models engineering as a controlled biochemical process.

## 0.4 SEC Operational Semantics

A Seed execution is defined as a configuration:

```
Config = (G, A, E, P, t)
```

Where:
- **G** = (V, E, L) — the current expansion graph (what has been generated so far)
- **A** = {g₁, g₂, ..., g₁₇} — the active Gene state machines (what rules are available)
- **E** = {φ₁, φ₂, ..., φₙ} — the environment (external knowledge, constraints, context)
- **P** = (p₁, p₂, ..., pₙ) — the physical state (complexity, entropy, coupling, risk, confidence, cost)
- **t** ∈ ℕ — the current generation (time step)

### One Expansion Step:

```
(Gₜ, Aₜ, E, Pₜ, t) → (Gₜ₊₁, Aₜ₊₁, E, Pₜ₊₁, t+1)
```

This transition occurs by:

1. **Gene Activation:** Each Gene gᵢ evaluates its activation condition against (Gₜ, E, Pₜ)
   - gᵢ.activate(Gₜ, E, Pₜ) → {true, false}

2. **Rule Selection:** For each activated Gene, expansion rules are selected
   - rules = {r ∈ gᵢ.rules | r.condition(Gₜ, E, Pₜ)}

3. **Pattern Matching:** Each rule's pattern is matched against Gₜ
   - matches = {m: pattern → subgraph of Gₜ | match(pattern, Gₜ)}

4. **Graph Rewriting:** Matched patterns are replaced by rule expansions
   - Gₜ₊₁ = Gₜ[matches → replacements]
   - This is a double-pushout (DPO) graph transformation

5. **Physical Update:** Seed Physics are recalculated
   - Pₜ₊₁ = physics(Gₜ₊₁, Pₜ, t)

6. **Gene Evolution:** Genes may mutate based on expansion results
   - Aₜ₊₁ = evolve(Aₜ, Gₜ₊₁, Pₜ₊₁)

### Termination:

Expansion terminates when:
- ∀g ∈ A: g.activate(G, E, P) = false (no genes are active)
- OR confidence ≥ target AND completeness ≥ target
- OR expansion cost exceeds budget

### Determinism:

SEC is deterministic: ∀(G₀, A₀, E): the entire expansion trace is uniquely determined.
- Gene activation functions are pure
- Rule conditions are pure
- Pattern matching is deterministic
- Graph rewriting (DPO) is deterministic
- Physics functions are pure
- PRNG is xoshiro256**

## 0.5 Why SEC ≠ Existing Models

SEC is NOT:
- Lambda calculus applied to planning (it's not functional)
- A workflow engine (it's not sequential)
- A planner (it doesn't search; it expands)
- A genetic algorithm (genes don't compete; they cooperate to control expansion)
- A cellular automaton alone (it has graph structure, not just lattice)
- A graph grammar alone (it has gene-controlled activation, not just pattern matching)

SEC IS:
- A **gene-regulated graph rewriting system with cellular automaton physics**

This is genuinely novel. Nobody has formalized a computational model where:
1. Programs are evolving graphs (not text)
2. Execution is morphogenesis (not instruction sequencing)
3. Genes control which rules fire (not a program counter)
4. Physics constrains what's possible (not just types)
5. Time is generational (not just versions)

---

# PART 1 — THE EXECUTION GRAPH (CIR AS EXECUTABLE STATE)

## 1.1 CIR Is Not a Document — It's an Executable Graph

In v2.0, CIR was a layered document. In v3.0, CIR becomes **the Execution Graph** — the substrate on which SEC operates.

Every CIR node is:
- **Executable** — has an expand() method that produces successor nodes
- **Dependent** — has edges to nodes it depends on
- **Confident** — has a confidence score [0,1]
- **Provenanced** — traces back to its origin
- **Evolvable** — can mutate independently of other nodes
- **Scheduled** — has an activation condition determining when it fires

## 1.2 CIR Node Structure (Formal)

```
CIRNode {
  id: UUID,                           // Globally unique
  type: NodeType,                     // intent | semantic | goal | constraint |
                                      // knowledge | research | reasoning | architecture
                                      // simulation | tradeoff | risk | verification
                                      // seed_component | artifact
  
  // EXECUTABLE STATE
  state: NodeState,                   // dormant | active | expanding | stable | evolving | dead
  activation: ActivationCondition,    // When does this node fire?
  expansion_rules: ExpansionRule[],   // How does this node expand?
  
  // DEPENDENCIES
  inputs: Edge[],                     // Incoming edges (dependencies)
  outputs: Edge[],                    // Outgoing edges (dependents)
  required_confidence: number,        // Min confidence in inputs before activation
  
  // CONFIDENCE
  confidence: number,                 // [0, 1] — how certain we are about this node
  confidence_function: () → number,   // How confidence is computed from inputs
  
  // PROVENANCE
  provenance: ProvenanceChain,        // Cryptographic chain of derivations
  source: SourceRef,                  // Original source 
(NL fragment, research finding, etc.)
  
  // PHYSICS
  complexity: number,                 // Kolmogorov-inspired complexity measure
  coupling: Map<NodeId, number>,      // Coupling strength to other nodes
  energy: number,                     // Expansion energy consumed/required
  
  // EVOLUTION
  generation: number,                 // Which generation created this node
  fitness: number,                    // Fitness score [0, 1]
  mutation_history: Mutation[],       // History of mutations
  invariants: Invariant[],            // Must-never-violate rules
}
```

## 1.3 CIR as a Multi-Layer Execution Graph

The CIR is a **layered hypergraph** where each layer has its own expansion rules:

```
Layer 0:  INTENT GRAPH     — Nodes: intents, visions
Layer 1:  SEMANTIC GRAPH   — Nodes: concepts, entities
Layer 2:  GOAL GRAPH       — Nodes: goals, criteria
Layer 3:  CONTEXT GRAPH    — Nodes: knowledge_refs, artifacts
Layer 4:  KNOWLEDGE GRAPH  — Nodes: facts, claims
Layer 5:  RESEARCH GRAPH   — Nodes: questions, findings
Layer 6:  REASONING GRAPH  — Nodes: hypotheses, arguments
Layer 7:  ARCHITECTURE GRAPH — Nodes: subsystems, interfaces
Layer 8:  SIMULATION GRAPH — Nodes: scenarios, results
Layer 9:  TRADEOFF GRAPH   — Nodes: options, criteria
Layer 10: RISK GRAPH       — Nodes: risks, mitigations
Layer 11: VERIFICATION GRAPH — Nodes: invariants, checks
Layer 12: SEED GRAPH       — Nodes: seed_components
Layer 13: ARTIFACT GRAPH   — Nodes: code, config, docs
```

---

# PART 2 — EXECUTABLE GENES (STATE MACHINES, NOT RECORDS)

In v2.0, genes were typed records. In v3.0, genes are executable state machines.

```
Gene {
  id: UUID, type: GeneType, allele: AlleleVariant,
  state: GeneState,   // dormant|active|expressing|mutating|suppressed|dead
  lifecycle: GeneLifecycle,
  inputs: Signal[], outputs: Signal[],
  activation_condition: () => boolean,
  expansion_rules: ExpansionRule[], rule_priority: number,
  depends_on: GeneId[], regulates: GeneId[], inhibits: GeneId[],
  fitness_function: (Seed) => number, fitness: number, selection_pressure: number,
  mutation_rate: number, mutation_operators: MutationOp[],
  dominance: Dominance,  // dominant|recessive|co_dominant
  parent_genes: GeneId[], crossover_point: number,
  on_activate/on_express/on_mutate/on_suppress/on_die: lifecycle callbacks,
  generation_born/died: number, expression_count/mutation_count: number,
  complexity_contribution: number, energy_consumption: number,
}
```

Gene expression follows a Gene Regulatory Network (GRN) model — genes activate/inhibit each other through signals, like biological gene networks.

**Genetic Operators (Formal):**
- **Mutation** mu: Gene -> Gene — POINT_MUTATION, INSERTION, DELETION, DUPLICATION, INVERSION. Post-condition: all invariants hold.
- **Crossover** chi: Gene x Gene -> Gene — Dominance determines expression. Co-dominant blends. Recessive alleles carried hidden.
- **Selection** sigma: Population -> Population — Fitness-proportionate with pressure. Stochastic universal sampling.

---

# PART 3 — SEED PHYSICS (8 IMMUTABLE LAWS)

Just as physics constrains organisms, Seed Physics constrains expansion:

```
Law 1: CONSERVATION OF INTENT
  For all t: intent(G_t) implies intent(G_0)
  Intent can be refined but never contradicted.

Law 2: COMPLEXITY MONOTONICITY  
  For all t: complexity(G_{t+1}) >= complexity(G_t)
  Like entropy, complexity only increases.

Law 3: COUPLING BOUND
  For all t: max_coupling(G_t) <= coupling_limit(Seed)
  Prevents runaway coupling.

Law 4: CONFIDENCE CONSERVATION
  confidence(child) <= min(confidence(parents))
  Confidence flows down, not up.

Law 5: EXPANSION ENERGY BUDGET
  For all t: sum(energy_consumed at t) <= energy_budget(Seed, t)
  Finite energy, finite expansion.

Law 6: PROVENANCE MONOTONICITY
  For all n: provenance(n) superset of provenance(dependencies(n))
  Provenance grows monotonically.

Law 7: RISK BOUND
  For all t: sum(risk(G_t)) <= risk_tolerance(Seed)
  Risk halted when threshold exceeded.

Law 8: COGNITIVE LOAD LIMIT
  For all t: cognitive_load(G_t) <= cognitive_budget(Seed)
  Active nodes bounded by reasoning capacity.
```

Physical State Vector: P_t = {complexity, entropy, coupling, confidence, energy_consumed, energy_remaining, risk, cognitive_load, generation, fitness, knowledge_density}

---

# PART 4 — SEED GENETICS (BEYOND CATEGORIES)

**Dominance Model:** DOMINANT (always expresses), RECESSIVE (only if no dominant), CO-DOMINANT (blend), INCOMPLETE DOMINANCE, EPISTATIC (masks another gene).

**Fitness Landscape:** F(s): Seed -> R+. Weights: intent_coherence + constraint_satisfaction + knowledge_completeness + architecture_elegance - complexity - coupling - risk + confidence + expandability.

**Speciation:** Seeds diverge into species that cannot interbreed. Criterion: fitness difference > threshold OR gene_compatibility < threshold OR domain disjoint.

**Evolutionary Pressures:** CONSTRAINT_PRESSURE, COMPLEXITY_PRESSURE (Occam), NOVELTY_PRESSURE, CONFIDENCE_PRESSURE, EFFICIENCY_PRESSURE.

---

# PART 5 — TIME: GENERATIONS, NOT VERSIONS

```
Seed(g=0) -> expand -> learn -> Seed(g=1) -> expand -> learn -> Seed(g=2) -> ...

Timeline:
g=0:     Born (from CIR)
g=1:     First expansion
sg=2-5:   Rapid mutation (exploration)
g=6-20:  Stabilization (exploitation)
g=21-50: Refinement
g=51-100: Maturation
g=101+:  Long-term evolution
g=death: Retired, knowledge absorbed
```

Generational diff: genes_added, genes_removed, genes_mutated, fitness_delta, complexity_delta, confidence_delta, structural_changes, knowledge_gained, lineage_divergence.

---

# PART 6 — SEED ECOLOGY

Seeds form an ecosystem with interactions: COMPETITION, SYMBIOSIS, PARASITISM, PREDATION, COMMENSALISM, MUTUALISM.

Lifecycle: SPAWN -> GROW -> COMPETE -> REPRODUCE -> AGE -> DIE -> DECOMPOSE (knowledge -> organizational memory).

Gene Pool: Shared across all Seeds. Tracks allele frequencies, fitness distributions, common ancestors, extinct alleles, emerging alleles.

---

# PART 7 — HIGHER-ORDER SEEDS

Seeds that expand into other Seeds:

```
NL -> Seed A: "Build game engine"
  -> Expansion -> Seed B: "Rendering", Seed C: "Physics", Seed D: "Audio", Seed E: "Networking"
  -> Each expands independently -> Implementation
```

Higher-order expansion rule: when subsystem complexity > threshold AND seed confidence >= 7 AND subsystem is independent -> spawn child Seed.

Bottom-up composition: Seed "Database" + Seed "API" + Seed "Frontend" -> Seed "Full Stack App".

---

# PART 8 — MULTI-STAGE COMPILER IR PIPELINE

Like LLVM, but for Seeds. 19 independently optimizable stages:

```
STAGE 0:  NL -> INTENT IR
STAGE 1:  Intent IR -> SEMANTIC IR
STAGE 2:  Semantic IR -> GOAL IR
STAGE 3:  Goal IR -> CONTEXT IR
STAGE 4:  Context IR -> KNOWLEDGE IR
STAGE 5:  Knowledge IR -> RESEARCH IR
STAGE 6:  Research IR -> EVIDENCE IR
STAGE 7:  Evidence IR -> REASONING IR
STAGE 8:  Reasoning IR -> ARCHITECTURE IR
STAGE 9:  Architecture IR -> SIMULATION IR
STAGE 10: Simulation IR -> TRADEOFF IR
STAGE 11: Tradeoff IR -> RISK IR
STAGE 12: Risk IR -> VERIFICATION IR
STAGE 13: Verification IR -> CIR (Complete)
STAGE 14: CIR -> SEED IR
STAGE 15: SEED IR -> OPTIMIZED SEED IR (dead gene elim, gene merging, confidence propagation)
STAGE 16: Optimized Seed IR -> EXPANSION IR
STAGE 17: Expansion IR -> ARTIFACT IR
STAGE 18: Artifact IR -> IMPLEMENTATION
```

Each IR stage is an independently optimizable compiler pass.

---

# PART 9 — THE SEED OPERATING SYSTEM

Genesis is a SeedOS — an OS whose processes are Seeds and whose scheduler is evolution.

**Kernel:** SCHEDULER (which Seeds expand now?), MEMORY MANAGER (knowledge persistence), PROCESS MANAGER (lifecycle), I/O MANAGER (human interaction), FILE SYSTEM (seed storage), NETWORK (seed communication), SECURITY (provenance verification).

**Services:** EXPANSION SERVICE (SEC engine), EVOLUTION SERVICE (genetic operators), RESEARCH SERVICE, SIMULATION SERVICE, VERIFICATION SERVICE, LEARNING SERVICE, MEMORY SERVICE, ECOLOGY SERVICE.

**Shell:** genesis seed create/evolve/breed/expand/list/diff

---

#
# PART 10 — UNIVERSAL APPLICABILITY

The same Seed, different expansion targets. The Seed encodes engineering intent, not implementation specifics.

```
Seed "Real-time multiplayer system" can expand into:
  -> SOFTWARE: Unreal Engine game server + client
  -> HARDWARE: Custom networking FPGA configuration
  -> ROBOTICS: Multi-robot coordination system
  -> GAME_WORLD: Procedurally generated multiplayer world
  -> SCIENTIFIC: Distributed sensor network experiment
  -> MANUFACTURING: Factory floor coordination system
  -> ORGANIZATIONAL: Team coordination workflow
  -> AI_MODEL: Multi-agent reinforcement learning environment
  -> KNOWLEDGE_BASE: Interactive multiplayer architecture guide
```

The expansion target determines which genes express and which rules fire. Same Seed, different organisms — just as identical DNA encodes different cell types.

---

# PART 11 — MATHEMATICAL INVARIANTS (THEOREMS OF SEC)

**Theorem 1 (Termination):** SEC always terminates for finite energy budgets.
*Proof:* Each expansion step consumes epsilon > 0 energy. Total energy is finite. Steps bounded by floor(E_0/epsilon).

**Theorem 2 (Confluence):** If two expansion rules apply to disjoint subgraphs, application order does not affect the final graph.
*Proof:* Double-pushout (DPO) graph rewriting is confluent for non-overlapping matches.

**Theorem 3 (Provenance Integrity):** For all nodes n, provenance(n) is a valid Merkle chain from n to the root.
*Proof:* Each node's provenance = hash(parent provenance + node data). By induction on the DAG, this forms a valid cryptographic chain.

**Theorem 4 (Confidence Monotonicity down DAG):** confidence(n) <= min{confidence(m) | m in ancestors(n)}.
*Proof:* By construction of confidence_function. A node's confidence is computed from its inputs and cannot exceed the minimum input confidence.

**Theorem 5 (Invariant Preservation):** If all genes satisfy their invariants at generation t, and mutation/expansion preserves invariants, then all genes satisfy invariants at generation t+1.
*Proof:* By the invariant-checking post-condition applied to every mutation and expansion rule.

---

# PART 12 — FORMAL DEFINITIONS SUMMARY

```
SEC ::= (M, G, C) where:
  M = (L, S, phi)     — Cellular Automaton Morphospace
  G = (V, E, L, R)    — Graph Rewriting System (axiom + production rules)
  C = (Mol, React, T) — Chemical Abstract Machine (molecules + reactions + membranes)

Seed ::= (G_0, A, P_0, t_0)
  G_0: initial expansion graph (from CIR)
  A: set of Gene state machines
  P_0: initial physical state vector
  t_0: generation 0

Gene ::= (id, type, state, activation, expression, fitness, mutation, dominance, lifecycle, history)
  A state machine controlling which expansion rules fire.

CIR ::= (nodes, edges, layers)
  An executable hypergraph where nodes are expansion programs.

Expansion ::= (G_t, A_t, E, P_t, t) -> (G_{t+1}, A_{t+1}, E, P_{t+1}, t+1)
  The fundamental computational step: one graph rewriting transition.

Physics ::= P_t = (complexity, entropy, coupling, confidence, energy, risk, load, generation, fitness, density)
  The physical state constraining what expansions are valid.

Evolution ::= (mutation, crossover, selection, speciation, pressure)
  Genetic operators driving multi-generational Seed improvement.

SeedOS ::= (scheduler, memory, processes, I/O, filesystem, network, security)
  An operating system whose processes are Seeds and whose scheduler is evolution.
```

---

# PART 13 — RELATIONSHIP TO EXISTING PARADIGMS

| Paradigm | GSPL/SEC Relationship |
|----------|----------------------|
| Lambda Calculus | SEC subsumes functional composition via pure gene activation functions |
| Cellular Automata | SEC incorporates CA as its spatial substrate (morphospace) |
| Graph Rewriting | SEC uses DPO graph rewriting as its primary execution mechanism |
| Chemical Computing | SEC uses CHAM reaction rules for parallel gene expression |
| Genetic Algorithms | SEC extends GA with dominance, speciation, and generational time |
| L-Systems | SEC generalizes L-systems from strings/plants to engineering systems |
| Actor Model | Each Gene is an actor; signals are messages; expression is behavior |
| Category Theory | Genes form a category; composition = gene fusion; natural transformation = evolution |
| Process Calculus | Gene regulatory network is a process calculus; signals are channels |
| Compiler IR | Multi-stage IR pipeline mirrors LLVM architecture applied to cognition |
| Membrane Computing | CHAM membranes = subsystem compartments; hierarchical expansion |

**GSPL/SEC synthesizes all of these into a single paradigm: gene-regulated morphogenetic computation.**

---

# PART 14 — COMPARISON TO v2.0

| Aspect | v2.0 | v3.0 |
|--------|------|------|
| Computational Model | None (pipeline description) | SEC (GRS + CA + CHAM) |
| CIR | Document graph | Executable graph with expansion rules |
| Genes | Typed records | State machines with behavior and lifecycle |
| Execution | Pipeline stages | SEC expansion transitions |
| Physics | None | 8 immutable laws constraining expansion |
| Genetics | Informal evolution rules | Formal operators + dominance + speciation |
| Time | Versions | Generations (evolutionary time) |
| Ecology | None | Multi-seed ecosystem with gene pool |
| Higher-Order | None | Seeds that expand into Seeds |
| Compiler | 2-stage (NL->CIR->Seed) | 19-stage IR pipeline (LLVM-like) |
| Runtime | Autonomous engineering platform | SeedOS: scheduler, memory, processes |
| Applicability | Software engineering only | Universal: any engineered system |
| Theorems | None | 5 proved theorems (termination, confluence, etc.) |

---

# PART 15 — FROM THEORY TO IMPLEMENTATION

## What This Means for the 47 Packages

The v2.0 specification identified 47 reusable packages. v3.0 provides the mathematical foundation they should implement:

- gspl-runtime -> SEC execution engine (graph rewriting + gene expression + physics)
- gspl-compiler -> Multi-stage IR pipeline (19 compiler passes)
- gspl-representation -> CIR graph, Seed, and Gene serialization
- cognitive-runtime -> SeedOS kernel (scheduler, memory manager, process manager)
- All pipeline engines -> IR transformation passes (one engine per stage)

## Implementation Order (Recommended)

1. SEC Core — Graph rewriting engine, Gene state machine runtime, Physics calculator
2. CIR Execution Graph — Executable nodes, activation conditions, expansion rules
3. Multi-Stage IR — Each IR stage as an independent compiler pass
4. Seed Genetics — Mutation, crossover, selection, speciation, dominance
5. Seed Ecology — Multi-seed interaction, gene pool, ecosystem management
6. SeedOS — Scheduler, memory, processes, shell, I/O, security
7. Higher-Order Seeds — Seed -> expansion -> sub-Seeds
8. Universal Targets — Expansion target system for different output types

---

# APPENDIX A — GLOSSARY OF FORMAL TERMS

| Term | Symbol | Definition |
|------|--------|------------|
| Seed Expansion Calculus | SEC | The computational model: graph rewriting + cellular automaton + chemical abstract machine |
| Morphospace | M | n-dimensional lattice where expansion occurs |
| Production Rule | r in R | pattern -> replacement graph transformation |
| Double-Pushout | DPO | Standard algebraic graph rewriting formalism |
| Gene State Machine | GSM | Gene as executable state machine with lifecycle |
| Gene Regulatory Network | GRN | Network of gene activation and inhibition signals |
| Physical State Vector | P | Measurable properties constraining which expansions are valid |
| Fitness Landscape | F(s) | n-dimensional surface representing seed fitness |
| Generational Time | t | Evolutionary time step (not version number) |
| Expansion Trace | tau | Complete deterministic sequence of expansion steps |
| SeedOS | SOS | Operating system whose processes are Seeds |
| Higher-Order Seed | HOS | A Seed whose expansion produces other Seeds |
| Seed Ecology | — | The ecosystem of interacting Seeds within an organization |
| Gene Pool | — | Shared repository of genes across all Seeds |
| Specia
