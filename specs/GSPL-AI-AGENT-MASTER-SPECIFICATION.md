# GSPL AI Agent — Master Specification

**Version:** 1.0.0  
**Date:** July 10, 2026  
**License:** GSPL Open Specification License (GSPL-OSL-1.0)  
**Status:** Canonical — supersedes all prior planning documents for the AI agent intelligence layer  

---

## Document Purpose

This document is the **single source of truth** for the GSPL AI Assistant. It consolidates:

- 7 reference repositories of GSPL research and development
- 231 research briefs producing 1,064+ inventions
- 11 Architecture Decision Records (ADRs)
- The project-genesis codebase (51 packages, ~26K LOC, 14 shipped cycles)
- State-of-the-art AI agent architecture research (2024-2026)

Every architectural decision in this document is grounded in either:
1. A formal ADR (cited by number), or
2. A research brief (cited by number), or
3. A shipped codebase artifact (cited by package name), or
4. Published academic literature (cited by author/year)

---

# PART I — VISION & COMPUTATIONAL PARADIGM

## 1.1 What GSPL Is

GSPL (Generative Seed Programming Language) is a **deterministic generative computing substrate** where programs are *seeds* — typed, signed, lineage-tracked genetic blueprints that grow into artifacts through deterministic developmental pipelines.

GSPL is simultaneously:

1. **A Computational Paradigm** — programs are seeds; execution is seed expansion through the Seed Expansion Calculus (SEC)
2. **An Operating Substrate** — an OS for generative computing with a deterministic kernel, algebraic effects, and typed memory hierarchy
3. **A Sovereignty Platform** — every artifact is cryptographically signed, lineage-tracked, and federation-verifiable
4. **A World Model** — formally: `M(s, a) = E_σ(a)(s)`, a known-and-extensible world model with closed-form transition functions
5. **A Creative Evolution Engine** — a 7-algorithm evolution stack with category-theoretic cross-domain composition

## 1.2 The Three Formal Substrates

The SEC synthesizes three formal computational models:

### Cellular Automaton Morphospace
- Discrete lattice structure with local update rules
- Global structure emerges from local interactions
- Each gene occupies a lattice position; update rules are gene-type-specific
- Provides the spatial substrate for seed growth

### Graph Rewriting (Double-Pushout / DPO)
- Seeds are typed attributed graphs
- Expansion = application of DPO production rules
- The DPO engine finds matches, computes pushout complements, and applies transformations
- Formally: given a rule `L ← K → R`, find match `m: L → G`, compute pushout complement, apply to get `G'`
- 5 theorems proven: Progress, Preservation, Termination, Determinism, Confluence

### Chemical Abstract Machine (CHAM)
- Parallel reaction semantics — multiple gene expansions can occur simultaneously
- Membrane hierarchy — subsystems are enclosed in membranes that control interaction
- Solutions (molecules in membranes) react according to reaction rules
- Provides the concurrency model for multi-gene seed expansion

## 1.3 The 4-Layer Architecture

```
Layer 4: SeedOS
    │  Scheduler, memory manager, process manager, I/O, shell
    │  Federation protocol, marketplace, governance
    ▼
Layer 3: Seed Ecology
    │  Multi-seed interaction, competition, symbiosis
    │  Gene pools, speciation, 7-algorithm evolution stack
    │  Cross-domain functor composition
    ▼
Layer 2: Seed Runtime
    │  Graph databases, DPO rewrite engines, gene schedulers
    │  Deterministic RNG (xoshiro256**), algebraic effect runtime
    │  SEC execution engine
    ▼
Layer 1: SEC Language Specification
    │  Abstract syntax, HM type system with refinements
    │  Algebraic effects (8 types), SOS inference rules
    │  5 theorems: Progress, Preservation, Termination, Determinism, Confluence
```

## 1.4 The 15-Stage Cognitive Pipeline

```
Natural Language
    │
    ▼  [Stage 0: Live Context Capture]
    │  Capture codebase state, user prompt, session history
    │  Produce typed LiveContextRecord with hashed fields
    ▼  [Stage 1: Intent Resolution]
    │  IntentOracle (LLM) resolves natural language → typed IntentEnvelope
    │  Adjective normalization, intent taxonomy classification
    │  Raw prompt NEVER reaches CodeSmith — only sanitized envelope
    ▼  [Stage 2: Code Generation]
    │  CodeSmith (fine-tuned, zero tool access) produces GSPL code
    │  Purity contract: no side effects, no sovereignty gene mutation
    │  Constrained decoding with xgrammar grammar enforcement
    ▼  [Stage 3: Deterministic Growth]
    │  SEC engine expands the seed through DPO rewrite rules
    │  RNG seed = SHA-256("gspl.stage3:" || intent_id)
    │  Gene scheduler manages expansion priority and auto-kill
    ▼  [Stage 4: Validation]
    │  Validator (deterministic) checks structural invariants
    │  3-class critic cascade: rule-based → learned → preference
    │  Early-out filtering for cost optimization
    ▼  [Stage 5: Evolution & Composition]
    │  Evolver (deterministic) runs MAP-Elites or selected algorithm
    │  Composer (LLM, suggest-only) proposes cross-domain functors
    │  Refinement loop: post-evolution polish with critic-driven gradient
    ▼  [Stage 6: Archive & Sign]
    │  MemoryArchivist (deterministic) records to episodic memory
    │  SovereignSigner (deterministic, RFC 6979) signs the artifact
    │  Lineage edges recorded; C2PA manifest embedded
    ▼
Signed Artifact (.gseed)
```

## 1.5 The 7-Axis Discipline

Every artifact in the GSPL ecosystem must satisfy all seven axes:

| Axis | Definition | Enforcement |
|------|-----------|-------------|
| **Signed** | ECDSA P-256 with RFC 6979 deterministic nonces | SovereignSigner at Stage 6; kernel rejects unsigned seeds |
| **Typed** | Hindley-Milner with refinement types, effect rows | Type checker at compile time; runtime checks at kernel boundary |
| **Lineage-tracked** | DAG of parent edges with full derivation history | Lineage module in seed system; validator checks closure |
| **Graph-structured** | Content-addressed nodes in federated knowledge graph | Knowledge graph protocol; every claim cites graph nodes |
| **Confidence-bearing** | Three-part: α·R_neural + β·R_symbolic + γ·R_graph | Composed confidence type on every artifact; downgrade semantics |
| **Rollback-able** | Trajectory rollback to any signed state | Snapshot store + signed state chain; one-click rollback in Studio |
| **Differentiable** | Action adapter over hidden states, contrastive learning | InfoNCE loss over signed tool-call outcome classes (INV-577) |

---

# PART II — COMPUTATIONAL SUBSTRATE

## 2.1 The Deterministic Kernel (ADR-001)

The kernel is Layer 0 — the foundation everything else stands on. It provides:

- **Deterministic RNG**: `xoshiro256**` + `splitmix64` (ADR-003)
  - Seed-splitting: `split(seed) → (seed', subseed)` for parallel deterministic streams
  - Box-Muller transform for Gaussian sampling
  - All higher layers derive randomness from the kernel RNG — no `Math.random`, no `Date.now`

- **Deterministic JSON Canonicalization**: JCS (RFC 8785) (ADR-002)
  - UTF-16 sort rule for key ordering
  - No trailing whitespace, no insignificant digits
  - Hash domain is the *uncompressed* canonical payload (Brief 005 — zstd is not bit-stable)

- **Deterministic Hash**: SHA-256 over canonical bytes
  - RFC 7638 thumbprint for compact identifiers
  - Content-addressing: seed ID = SHA-256(JCS(seed))

- **Deterministic Clock**: Logical time, not walltime
  - Lamport-style logical clocks
  - Tick increments on each kernel operation

- **Algebraic Effect System** (ADR-005): 8 effect types
  - `Read`, `Write`, `Random`, `Time`, `Network`, `GPU`, `Log`, `Sign`
  - Every effectful operation must be declared in function type signature
  - Effect handlers at call site enable replay, mocking, time-travel debugging
  - GPU-targetable: `@gpu` functions must be effect-free (only Random + GPU allowed)

### Determinism Guarantees
- Two machines running the same GSPL program with the same seed produce bit-identical artifacts. Always. Forever.
- Bug reproduction is trivial: ship the seed.
- Federation is possible: nodes verify each other's work.
- The codebase is testable to a degree most software cannot reach.

### What's Forbidden
- `HashMap` iteration order (use sorted iteration)
- OS-level RNG, walltime, GPU non-determinism
- Floating-point operations whose order depends on thread scheduling
- Any external library that uses non-deterministic primitives internally

## 2.2 The SEC Runtime

The Seed Expansion Calculus is the formal execution model. Key components (shipped in project-genesis):

### Core Types
```typescript
interface Configuration<N, E> {
  graph: Graph<N, E>;        // typed attributed graph
  schedule: GeneSchedule;    // priority-ordered gene expansion queue
  rng_state: Uint8Array;     // xoshiro256** state (32 bytes)
  step: number;              // logical time tick
  invariants: Invariant[];   // operational invariants to check
}

interface Transition<N, E> {
  rule: DPORule<N, E>;       // DPO production rule
  match: Match<N, E>;        // match morphism into current graph
  effects: Effect[];         // declared side effects
}

interface ApplyResult<N, E> {
  config: Configuration<N, E>;  // resulting configuration
  trace: TraceEntry[];           // expansion trace for replay
  invariant_violations: Violation[];  // any broken invariants
}
```

### The 5 Theorems (proven in GSPL-FORMAL-SEMANTICS-v4.0.md)
1. **Progress**: If the schedule is non-empty and no invariant is violated, a transition exists
2. **Preservation**: If all invariants hold before a transition and the transition is well-typed, all invariants hold after
3. **Termination**: The SEC terminates when the schedule is empty (no infinite expansion)
4. **Determinism**: For any configuration and transition, the result is uniquely determined (same seed → same output)
5. **Confluence**: If two different transition sequences are possible, they converge to the same normal form

### Production Features (shipped in Cycle 4)
- `runMaximalStep(config)`: runs all ready transitions in one step
- `replayExact(config, transitions, apply)`: deterministic replay from a configuration
- `SnapshotStore`: checkpoint/rollback to any signed state
- `ProductionSECRuntime`: production-grade runtime with invariant checking, gene scheduling, and snapshot management
- `configurationSignature(config)`: deterministic hash for replay verification

## 2.3 DPO Engine (Shipped in Cycle 3)

The Double-Pushout graph rewriting engine:

```
Given: Rule L ← K → R, Graph G, Match m: L → G
Step 1: Find all matches of L in G
Step 2: For each match, compute pushout complement (K → G → D)
Step 3: Compute pushout (K → R → G')
Result: G' is the rewritten graph
```

Key operations:
- `findMatching(pattern, graph)`: find all matches of a pattern graph in a host graph
- `pushout(rule, match, graph)`: apply a DPO rule at a match
- `criticalPairs(rules)`: detect conflicts between rewrite rules (for confluence checking)
- Identification of dangling edges, conflict detection, overlap analysis

## 2.4 The 17 Gene Types (Brief 013, spec/02-gene-system.md)

The gene type system is GSPL's identity. If two engines disagree on what a gene means, every cross-domain composition breaks.

| # | Gene | Domain | Mutation | Crossover | Distance | Validation |
|---|------|--------|----------|-----------|----------|------------|
| 1 | ScalarGene | ℝ | Gaussian σ scaled to range | BLX-α, SBX | Absolute/normalized | Within [lo, hi] |
| 2 | IntGene | ℤ | ±k step or geometric | Midpoint or one-of | Absolute | Within [lo, hi] |
| 3 | BoolGene | {0,1} | Bit flip with prob p | Uniform | Hamming | None |
| 4 | CategoricalGene | finite set | Resample, swap-to-neighbor | One-of | 0/1 or learned | Member of set |
| 5 | ColorGene | OKLab L,a,b | Per-channel Gaussian | Channel-wise mean | ΔE OKLab | In gamut after sRGB |
| 6 | VectorGene<N> | ℝⁿ | Component Gaussian | Component-wise BLX | L2 or cosine | Norm/sum constraint |
| 7 | CurveGene | spline/Bézier | Control-point jitter + repair | Knot-aware blend | Hausdorff | Monotonicity if required |
| 8 | GraphGene | DAG/tree | Node add/remove/relabel | Subtree swap | Graph edit distance | Acyclic, typed |
| 9 | GridGene | N-D grid | Cell mutation, WFC repair | Region crossover | Hamming/Wang-tile | Adjacency rules |
| 10 | SequenceGene | ordered list | Insert/delete/swap/transpose | PMX, OX | Edit distance | Length ∈ [min,max] |
| 11 | PolygonGene | 2D/3D polygon | Vertex jitter, edge split/collapse | Vertex-wise blend | Polygon Hausdorff | Manifold, non-self-intersecting |
| 12 | WaveGene | audio/signal | Amplitude/phase jitter | Spectral mix | Spectral L2/PESQ | Sample-rate normalized |
| 13 | TextGene | constrained string | Token replace, n-gram swap | Cut-and-stitch | Levenshtein | Grammar/vocab valid |
| 14 | AffineGene | SE(3) | Rotation jitter (axis-angle) | SLERP + lerp | Rotation angle + L2 | Orthonormal rotation |
| 15 | DistributionGene | parameterized PDF | Parameter Gaussian | Wasserstein interp | Wasserstein/KL | Parameters admissible |
| 16 | MaterialGene | PBR | Per-channel mutation | Channel mix | Perceptual L2 | Energy-conserving |
| 17 | BehaviorGene | FSM/BT | State add/remove, transition rewire | Subtree swap | Tree edit distance | Reachability, no deadlocks |

### Gene Operators (mandatory per type)
Every gene type ships with:
1. **Mutation operator** — naive mutation ∘ repair
2. **Crossover operator** — type-specific recombination
3. **Distance metric** — satisfies metric axioms (or documented as pseudo-metric)
4. **Validation invariant** — checked at load time, pre-mutation, pre-export
5. **Repair operator** — takes a possibly-invalid gene, returns nearest valid gene under the type's distance metric
6. **Stable serialization** — binary (MessagePack) + JSON canonical (JCS)

### Reserved Gene Type IDs
- IDs 18-31 reserved for future types (Brief 020 proposes the next 5)

## 2.5 The UniversalSeed Schema (Brief 014)

Every artifact in GSPL is grown from a UniversalSeed. The schema enforces 19 invariants:

### Structural Shape
```
UniversalSeed = {
  version: SemVer,           // schema version
  domain: DomainID,          // one of the domain identifiers
  genes: GeneMap,            // ordered, named map of genes
  composition: DAG,          // gene reference graph (no cycles)
  metadata: SeedMetadata,    // author, time, lineage, label
  signature: Uint8Array[64]  // ECDSA r||s over JCS(rest)
}
```

### The 19 Invariants
**Structural (1-8):**
1. Top-level shape with exactly the 6 fields
2. Version is SemVer matching a known schema version
3. Domain is one of the recognized domain identifiers
4. Genes is an ordered named map; names are unique, snake_case, ≤64 chars
5. Each gene has type (one of 17), value, range (where applicable), optional tags
6. Composition is a DAG of gene references (no cycles)
7. Metadata carries author key, creation time, lineage parent IDs (0, 1, or 2), optional label
8. Signature is 64-byte r||s ECDSA over JCS canonical form

**Type (9-12):**
9. Every gene's value matches its type's value space
10. Every gene passes its type's validation operator
11. Every composition gene reference resolves to an existing gene
12. Every cross-domain reference carries a coercion tag from the typed coercion table

**Lineage (13-14):**
13. Lineage parent IDs reference existing seeds (or carry canonical hashes)
14. If parents present, composition must be derivable from a breeding operator over parents

**Proof (15-16):**
15. Signature verifies against author public key in metadata
16. Canonical content hash matches any C2PA assertion reference

**Resource (17-19):**
17. Total gene count ≤ per-domain budget (e.g., 1024 for sprite, 16384 for fullgame)
18. No gene's value blob exceeds per-type byte budget
19. Total seed size ≤ 1 MiB uncompressed at v1

### Validation Protocol
- Validation is **deterministic and side-effect-free**
- Returns either `Valid` or `Invalid(reason, invariant_id, gene_path)`
- Invoked at three points: load, pre-mutation, pre-export — same code, three calls
- A **normative validator conformance suite** ships with ≥200 valid seeds and ≥500 invalid seeds

## 2.6 The Core Schema (Brief 016)

Cross-domain composition factors through a small shared schema:

```
Core = {
  valence: ScalarGene,        // emotional valence [-1, 1]
  energy: ScalarGene,         // energy level [0, 1]
  complexity: ScalarGene,     // structural complexity [0, 1]
  palette: ColorGene[3],      // primary, secondary, accent colors
  tempo: ScalarGene,          // pacing/tempo [0, 1]
  density: ScalarGene,        // information density [0, 1]
  structure: GraphGene,       // structural skeleton
  theme: TextGene             // thematic identifier
}
```

Every engine ships two functors: `to_core: Engine → Core` and `from_core: Core → Engine`. Cross-domain composition uses these as the only bridge, reducing N² translators to 2N.

---

# PART III — EVOLUTION STACK

## 3.1 The 7-Algorithm Layered Stack (Brief 035)

```
                          [GA Primitives]
                                │
                                ▼
                        ┌─────────────────┐
                        │   MAP-Elites    │ ← BC from AURORA when applicable
                        └────────┬────────┘
                                 │
                ┌────────────────┼────────────────┐
                ▼                ▼                ▼
          [CMA-ES per cell]  [Novelty]       [DQD when diff'able]
                │                │                │
                └────────────────┼────────────────┘
                                 ▼
                        [POET when engine
                         supports environments]
```

### Layer 0: Genetic Algorithm (GA) — Substrate
- Base mechanism: population, selection, crossover, mutation, generations
- Every other algorithm uses GA primitives
- Per-gene-type operators from the 17-type catalog
- **Use**: Default for engines with well-defined, convex-ish fitness

### Layer 1: MAP-Elites (ME) — Quality + Diversity (ADR-007)
- Grid over behavior-characterization (BC) space, each cell holds best seed
- Default algorithm — produces a *gallery* of varied results, not a single optimum
- 3-dim 16-bin grid (4,096 cells) at v1
- Surrogate-assisted (mandatory — 50K evaluation seeding budget)
- Checkpointable and resumable
- **Use**: Default for creative engines where novelty matters more than convergence

### Layer 2: CMA-ES — Local Refinement
- Covariance Matrix Adaptation Evolution Strategy
- Excellent at finding local optimum within a single MAP-Elites cell
- Per-cell state, slow but precise
- **Use**: Cell-refiner on top of MAP-Elites

### Layer 3: Novelty Search — Exploration Without Fitness
- Fitness = average distance from K nearest neighbors in novelty archive
- Archive is bounded (10K entries), oldest-lowest evictions
- Default α=0.3 (mostly fitness, some novelty)
- **Use**: Bootstrapping when no critic exists; complement for hard-to-characterize engines

### Layer 4: AURORA — Learned Behavior Characterization
- Autoencoder trained on rendered outputs → bottleneck = BC space
- Encoder version is part of archive metadata (re-projection on upgrades)
- Hybrid mode: 1-2 human-chosen BC dims + AURORA fills the rest
- Small encoders (≤1M params), on-device training
- **Use**: Music, Geometry3D, ALife, Procedural (where hand-engineered BCs are hard)

### Layer 5: DQD — Differentiable Quality-Diversity (Brief 037)
- MAP-Elites where per-cell improvement is gradient-driven
- CMA-MAE as default variant (better for noisy fitness)
- Applicable when both fitness AND BC are differentiable w.r.t. continuous gene values
- Hybrid stack: DQD on continuous genes, plain MAP-Elites on discrete genes, alternating
- 5× cost per evaluation but 10-100× faster convergence
- **Use**: Engines with learned differentiable critics (Sprite, Music, Visual2D-vector)

### Layer 6: POET — Open-Ended Coevolution (Brief 038)
- Population of (environment, agent) pairs co-evolving
- Environment mutated to be more challenging, agent to better solve it
- Transfer mechanism: agents from one pair tested in other environments
- Bounded: 32 active pairs (v1), 128 (v2)
- Hard step budget per session, checkpoint resume
- Surrogate-assisted environment pre-screening (mandatory)
- **Use**: ALife, Ecosystem, FullGame at long-running evolution scales

### Per-Engine Presets

| Engine Family | Default Stack | Notes |
|---|---|---|
| Humanoid (Char/Sprite/Anim) | GA + ME (3 BCs) + CMA-ES | Critics are mostly perceptual |
| Sound (Music/Audio) | GA + ME + AURORA | Hard to hand-engineer BCs |
| Interactive (Narr/Game/Full) | GA + ME + Novelty | Critics include playability |
| Visual (V2D/Proc/Geo3D) | GA + ME + DQD | Differentiable with learned critic |
| Simulation (Phys/Eco/ALife) | GA + ME + POET | Open-ended is the point |
| UI | GA + ME | Constraint-heavy, simple is fine |

## 3.2 The 3-Class Critic Suite (Brief 040)

### Class 1: Rule-Based Critics
- Cheap, deterministic, interpretable
- Encode hard constraints and well-known quality heuristics
- Pure functions of the seed/IR, output ∈ [0,1]
- ≥4 critics per engine at v1
- Examples: silhouette readability, palette harmony, key consistency, contrast compliance

### Class 2: Learned Critics
- Small models (≤50M params) trained on labeled data
- CNN/transformer/MLP per engine
- Training data: public exemplars + user accept/reject signals + synthetic preference pairs
- v1: pre-trained, no updates; v1.5: monthly retraining; v2: continual learning
- Capture the "looks/sounds/feels good" signal rules can't

### Class 3: Preference-Based Critics (RLHF-style)
- Bradley-Terry model trained on user pairwise preferences
- Per-user (part of self-improvement loop) + global (anonymized, opt-in)
- Signals from studio's "compare two candidates" UI + implicit accept/reject pairs
- Most personalized, most expensive

### The Early-Out Cascade
```
Generation N candidates
    │
    ▼
Rule-based critics (cheap, run on ALL candidates)
    │
    ▼
Top-K survive (e.g., top 50%)
    │
    ▼
Learned critics (moderate cost)
    │
    ▼
Top-K' survive (e.g., top 25%)
    │
    ▼
Preference critics (most personalized)
    │
    ▼
Final ranking → next generation parents
```

### Critic Ensemble Weighting
- Default: 30% rules, 50% learned, 20% preference
- Per-user adaptation via Brief 034's critic ensemble
- Novelty is part of the rule-based critic — ensemble cannot zero-out novelty

## 3.3 Cross-Domain Composition via Functors (ADR-008, Brief 016)

### The Category of Seeds
- **Objects**: domain-typed seed schemas (each domain is an object)
- **Morphisms**: typed coercions `Seed_A → Seed_B` that are total, deterministic, commute with mutation
- **Identity**: trivial identity coercion per schema
- **Composition**: morphisms compose associatively

### The 6 Functor Laws
1. **Determinism** — same input → same output, every time
2. **Hash consistency** — `hash(F(a)) == hash(F(a))` for all `a`
3. **Lineage propagation** — `F(a).lineage` includes `a` as parent edge
4. **Identity** — for some functors, `F(F(a)) == F(a)` (idempotent)
5. **Associativity** — `(F ∘ G)(a) == F(G(a))`
6. **No information fabrication** — `F(a)` derives only from facts in `a` plus functor constants

### The Factor-Through-Core Trick
- Define a small Core schema (8 genes) that every domain extends
- Cross-domain bridges factor through Core: `Sprite → Core → Music`
- Reduces 676 potential pairwise bridges to 52 (26 to Core + 26 from Core)
- Every PR adding a new functor ships a property-based test verifying all 6 laws

### Composition Chain Limits
- Max path length: 5 hops at v1 (bounds output degradation)
- Composition path recorded in lineage metadata for replay verification
- A composed seed is a first-class seed — own ID, hash, signature, lineage row

## 3.4 Population Health (Brief 039)

### Three Mechanisms

**Speciation**: Partition population into sub-populations that compete within themselves
- Species distance: FIM-weighted Mahalanobis (or naive L2 over Core projections in cold start)
- Dynamic threshold: adjusts to keep species count in target band (5-15)
- On by default in plain GA mode, off in MAP-Elites mode (cells already partition)

**Niching**: Reward diversity within a species via crowding penalty
- `effective_fitness = raw_fitness / (1 + α * neighbor_density)`
- On by default in plain GA mode, off in MAP-Elites mode

**Health Monitoring**: 5 metrics tracked every generation
1. Diversity index (entropy of species occupancy)
2. Novelty rate (fraction of new candidates added to novelty archive)
3. Cell coverage (fraction of MAP-Elites cells filled)
4. Mean fitness gain per generation
5. Genetic diversity (mean pairwise distance in genotype space)

### Six Interventions (when health degrades)
1. Mutation rate boost (increase σ on stuck dimensions per FIM)
2. Species fragmentation (lower threshold to spawn more species)
3. Random restart of worst species
4. Catastrophe injection (introduce highly novel seeds from archive)
5. BC re-projection (re-train AURORA encoder on current population)
6. Algorithm switch (e.g., MAP-Elites → Novelty when diversity is low)

- Cooldowns between interventions to prevent thrashing
- Every intervention logged with human-readable reason in session timeline

---

# PART IV — INTELLIGENCE LAYER

## 4.1 The GSPL Agent (ADR-012)

### Trust Boundaries
- **Raw prompt never reaches CodeSmith** — only sanitized IntentEnvelope crosses Stage 1→2
- **Tool access bounded per sub-agent** — only Researcher can invoke web_search, browse_page, fetch_data
- **Air-gap mode is default** — `GSPL_AIR_GAP=1` assumed unless explicitly disabled
- **Sovereignty gene is immutable** — CodeSmith's purity contract rejects any emission that mutates it

### The 8 Sub-Agents

| Sub-Agent | Backend | Tool Access | Role |
|-----------|---------|-------------|------|
| IntentOracle | LLM (pluggable) | None | Resolve NL → typed IntentEnvelope |
| Researcher | LLM | web_search, browse_page, fetch_data, multimodal_analyze | Gather external context |
| CodeSmith | Fine-tuned | **Zero** | Produce GSPL code from IntentEnvelope |
| Validator | Deterministic | None | Check structural invariants, run critics |
| Evolver | Deterministic | evolution_run | Run evolution algorithms |
| Composer | LLM | None (suggest-only) | Propose cross-domain functors |
| MemoryArchivist | Deterministic | seed_inventory_query | Record to episodic memory |
| SovereignSigner | Deterministic (RFC 6979) | None | Sign artifacts with ECDSA P-256 |

### Determinism Points
- Stage 3 RNG seed: `SHA-256("gspl.stage3:" || intent_id)`
- Stage 6 signing: ECDSA-P256 with RFC 6979 deterministic nonces
- Bootstrap loop RNG: `SHA-256("gspl.bootstrap:" || manifest_version || cycle_index)`
- Fine-tune recipe: `seed = 0` for optimizer and data loader

## 4.2 The 5-Layer Reasoning Kernel (Brief 126)

```
┌─────────────────────────────────────────────────────────────┐
│                   REASONING KERNEL                           │
│                                                             │
│  Layer 1: NAMESPACE ROUTER (200M params, daily retrain)    │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Classifies request into:                           │   │
│  │  • 17 namespaces (image, sprite, character, sim,    │   │
│  │    code, math, science, lifestyle, lineage, etc.)   │   │
│  │  • 5 planner strategies (ReAct, ToT, LATS,          │   │
│  │    Reflexion, Self-Refine)                          │   │
│  │  Confidence score gates multi-namespace ensemble    │   │
│  │  Cold-start: 12-25k labeled triples from seed       │   │
│  │  armory + composition graph + federation snapshots  │   │
│  │  Augmented to ~50k with paraphrase + const-pairs    │   │
│  │  Base: DeBERTa-v3-base or ModernBERT-base           │   │
│  │  Metrics: ECE ≤ 0.05, macro-F1 ≥ 0.85              │   │
│  └──────────────────────┬──────────────────────────────┘   │
│                         ▼                                   │
│  Layer 2: BACKBONE (Qwen3-14B-Thinking or BYO-model)      │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Hybrid attention + SSM (Jamba/Griffin class)       │   │
│  │  MLA KV compression                                 │   │
│  │  32K context floor, 128K ceiling                    │   │
│  │  Retrieval from knowledge graph = primary grounding │   │
│  │  Long context = ceiling for reasoning over set      │   │
│  └──────────────────────┬──────────────────────────────┘   │
│                         ▼                                   │
│  Layer 3: PLANNER (strategy-specific)                      │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  ReAct:     Simple tasks, single trajectory         │   │
│  │  ToT:       Branching tasks, tree search            │   │
│  │  LATS:      Verifiable tasks, MCTS + value function │   │
│  │  Reflexion: Iterative refinement with self-critique │   │
│  │  Self-Refine: Polish pass on completed work         │   │
│  │                                                      │   │
│  │  LATS Value Function (INV-558):                     │   │
│  │    V(s) = α·V_symbolic(s) + (1-α)·V_learned(s)     │   │
│  │    α auto-derived from gseed schema's verifier      │   │
│  │    annotation fraction                              │   │
│  │    Symbolic: Lean, SymPy, ChemPy, graph-walk        │   │
│  │    Learned: 60M-param regression head, monthly train│   │
│  │    Cold start: zero-shot reward shaping             │   │
│  │    Memoization across sibling branches (INV-559)    │   │
│  └──────────────────────┬──────────────────────────────┘   │
│                         ▼                                   │
│  Layer 4: EXECUTOR (4-layer action space, Brief 128)       │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Primitive:  read_file, write_file, run_command,    │   │
│  │              search, glob, list_directory            │   │
│  │  Substrate:  seed_inventory_query, evolution_run,   │   │
│  │              compose, world_model.simulate (v0.5)   │   │
│  │  Meta:       self_fine_tune_trigger, deep_research  │   │
│  │  External:   web_search, browse_page, fetch_data,   │   │
│  │              multimodal_analyze                      │   │
│  │                                                      │   │
│  │  All tool calls signed as tool-call:// gseeds       │   │
│  │  xgrammar grammar enforcement (Brief 142)           │   │
│  │  Constitutional fence enforced at every step        │   │
│  └──────────────────────┬──────────────────────────────┘   │
│                         ▼                                   │
│  Layer 5: VERIFIER (3-class critic cascade)                │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Rule-based (cheap, all candidates)                  │   │
│  │  → Learned (moderate, top-K survivors)               │   │
│  │  → Preference-based (personalized, final ranking)    │   │
│  │                                                      │   │
│  │  Grounding floor: every claim cites knowledge graph │   │
│  │  Anti-hallucination test suite (Brief 097)          │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Test-Time Compute Scaling (Brief 109)
- Reasoning is a **generation distribution problem** — LLMs already contain high-quality reasoning paths; the problem is elicitation
- Verifiable-reward RL (GRPO-style) on substrate-native tasks is the load-bearing training step
- The knowledge graph IS a process reward model — every step citing an ungrounded fact is a per-step penalty with no labeling cost
- Adaptive reasoning budget keyed to query namespace (heavy for code/math, light for creative, none for retrieval)
- Task-conditional search intensity (MCTS for verifiable, single-shot Reflexion for creative, graph walk for retrieval)
- Open traces by default — hidden reasoning steps cannot be audited against the knowledge graph
- Reasoning traces are signed gseeds (`reasoning-trace://` namespace) — reusable, auditable, forkable

### Search Intensity by Namespace

| Namespace Type | Strategy | Search | Reasoning Budget |
|---|---|---|---|
| Code, Math, Physics, Chemistry | LATS | MCTS with rStar-style branching | Heavy |
| Character, Sprite, Image, Music | Reflexion | Single-shot with self-critique | Light |
| Lifestyle, Culture, Psychology | Self-Refine | No search, wide sampling temp | Light |
| Lineage, Federation, Meta | ReAct | Graph walk only | None |
| Retrieval | ReAct | Direct graph walk | None |

## 4.3 The 4-Tier Memory (Brief 127)

```
Tier 1: SENSORY MEMORY
┌─────────────────────────────────────────────────────┐
│  Embedding representations of raw inputs             │
│  Text, image, code → vector embeddings               │
│  Maps to: in-context learning representations        │
│  Duration: seconds                                    │
└──────────────────────┬──────────────────────────────┘
                       ▼
Tier 2: WORKING MEMORY (32K context floor)
┌─────────────────────────────────────────────────────┐
│  Current session state, active reasoning traces      │
│  In-context learning within the context window       │
│                                                       │
│  Sleep-Cycle Compaction (INV-568):                   │
│  Three triggers:                                     │
│    1. Fill-based: fire at 75% of context window     │
│    2. Time-based: fallback at 30 min active session │
│    3. Event-based: on signed-off gseed               │
│  Compression ratio:                                  │
│    8:1 default (routine sessions)                    │
│    4:1 for code/math/research (namespace-aware)      │
│  Incremental: compact oldest 1/3, preserve newest   │
│    2/3 verbatim (avoids telephone-game degradation) │
│  Latency ceiling: ≤5 seconds at floor hardware      │
│  Each compaction = signed episodic-compaction://     │
│    gseed with parent edge to source turns            │
│  Quality monitor (INV-569):                          │
│    10 probe questions checked post-compaction        │
│    >10% accuracy drop → next-pass backoff to 4:1    │
└──────────────────────┬──────────────────────────────┘
                       ▼
Tier 3: EPISODIC MEMORY
┌─────────────────────────────────────────────────────┐
│  Signed event log of all interactions                │
│  Every validated reasoning trace = signed gseed      │
│  Reuse is automatic graph query, not cache hashing   │
│  Causal event store (shipped in Cycle 9)             │
│  Temporal memory with contradiction reconciliation  │
└──────────────────────┬──────────────────────────────┘
                       ▼
Tier 4: SEMANTIC MEMORY
┌─────────────────────────────────────────────────────┐
│  Compacted knowledge from episodic memory            │
│  Sleep-cycle compaction produces signed gseeds       │
│  Belief store with confidence scores (Cycle 9)       │
│  Long-term, unlimited storage capacity               │
└─────────────────────────────────────────────────────┘
```

### Memory Architecture Mappings (from Lilian Weng's agent survey)
- **Sensory memory** → embedding representations for raw inputs
- **Short-term memory** → in-context learning (finite context window)
- **Long-term memory** → external vector store with fast retrieval (MIPS)
  - Explicit/declarative: episodic (events) + semantic (facts/concepts)
  - Implicit/procedural: skills and routines performed automatically

### Long-Context Architecture (Brief 111)
- **Default kernel**: Hybrid attention + SSM (Jamba/Griffin class) with MLA KV compression
- **Primary grounding path**: Retrieval from substrate knowledge graph (context is assembled, not forced into a 1M window)
- **Long-context ceiling**: 128K shipping default; 32K at floor (hardware budget)
- **v2 research**: Titans-class test-time memory where the memory IS the graph
- **Substrate-native benchmark**: "Grounded multi-hop" benchmark built from the knowledge graph
- Retrieval is the floor, long context is the ceiling, and both are needed

## 4.4 The Self-Improvement Loop (Briefs 129, 143, 144)

### The 5 Free Training Signals (Brief 129)
1. **Signed tool calls** — every `tool-call://` gseed carries outcome label
2. **Graph-verified reasoning traces** — every step audited against knowledge graph
3. **Constitutional-violation events** — every fence breach is labeled training data
4. **Creator accept/reject signals** — exemplar feedback loop (Brief 031)
5. **Federation cross-peer replay results** — verifiable across independent operators

### The Cadence

```
DAILY:
  Router classifier retrain (6-12 min on RTX 4090 at fp16)
  Promotion gate: ECE ≤ 0.05 AND macro-F1 ≥ 0.85
  Auto-rollback if gate fails
  Lineage label wins over router prediction (self-correcting)

WEEKLY:
  LoRA DPO update (preference optimization)
  Action adapter contrastive loss (INV-577):
    pos = accepted tool calls
    neg = rolled-back / fence-violated tool calls
    InfoNCE contrastive loss over action embeddings
    Require ≥7 days × ≥50 calls × ≥80% acceptance to fire
  Promotion gate: Spearman ρ ≥ 0.7 AND zero new fence violations

MONTHLY:
  Verifier training (60M-param regression head)
  Reranker distillation (from Qwen3-Reranker-7B to ModernBERT-base)
  Centroid retraining
  Probe-set re-sampling from recent month's interactions

QUARTERLY:
  Council retrospective (Brief 107)
  Multi-judge constitutional benchmark
  JEPA dataset snapshot (dataset://gspl/jepa-pairs/v<n>)

CONTINUOUS:
  Drift detector (INV-579):
    Per-promotion: gate check on held-out 20% slice
    Continuous: hourly on creator-local probe set (~50 examples)
    Auto-rollback to last promoted version on failure
    Two rollbacks in 24h → freeze → council review (INV-581)
```

### The Differentiable Action Layer (INV-577, Brief 143)

```
┌──────────────────────────────────────────────────────────────┐
│              DIFFERENTIABLE ACTION LEARNING                   │
│                                                              │
│  Signed tool call → outcome label                             │
│  ┌────────────────────────────────────────────────┐          │
│  │  outcome = accepted | none | rolled_back |      │          │
│  │           fence_violated                         │          │
│  └──────────────────┬─────────────────────────────┘          │
│                     ▼                                        │
│  Action adapter f_θ: ℝ^d → ℝ^64                              │
│  (creator-local LoRA, 4th tier in composition)               │
│                     ▼                                        │
│  Contrastive (InfoNCE) loss:                                 │
│    pos = accepted tool call embeddings                       │
│    neg = rolled-back / fence-violated embeddings             │
│    Pull pos together, push neg away                          │
│                     ▼                                        │
│  Weekly DPO update:                                           │
│    if len(triples) < 50: skip                                │
│    if acceptance_ratio < 0.8: skip                            │
│    loss = contrastive_loss(adapter(pos.h), adapter(neg.h))   │
│    new_adapter = train(loss, lr=1e-5, epochs=3)              │
│    if spearman(new, holdout) ≥ 0.7                           │
│       and fence_violations(new, holdout) == 0:               │
│      sign_and_promote(new_adapter)                            │
│    else: rollback()                                           │
│                     ▼                                        │
│  Federation (INV-578):                                        │
│    Publish k≥10 anonymized centroid aggregates only          │
│    Creator-local adapter NEVER leaves without consent         │
│                                                              │
│  v0.1: collection-only (adapter at identity, data flowing)   │
│  v0.2: creator-private learning enabled                       │
│  v0.4: becomes default per Brief 131 release arc             │
└──────────────────────────────────────────────────────────────┘
```

### The LoRA Composition (4-tier)
```
Tier 1: BASE — shipped with the platform, updated quarterly
Tier 2: NAMESPACE — per-namespace adapters, updated monthly
Tier 3: CREATOR — per-creator adapters (action layer), updated weekly
Tier 4: TASK — per-session/task adapters, updated per-session
```

## 4.5 The Agent Loop (Cycle 12 — To Be Built)

```
┌─────────────────────────────────────────────────────────────┐
│                    GSPL AGENT LOOP                           │
│                                                             │
│  ┌─────────┐    ┌──────────┐    ┌─────────┐    ┌─────────┐ │
│  │ OBSERVE │───▶│ REASON   │───▶│ PLAN    │───▶│ ACT     │ │
│  │         │    │          │    │         │    │         │ │
│  │ Capture  │    │ 5-layer  │    │ 5 strat │    │ 4-layer │ │
│  │ live     │    │ reasoning│    │ planners│    │ tools   │ │
│  │ context  │    │ kernel   │    │          │    │         │ │
│  └─────────┘    └──────────┘    └─────────┘    └────┬────┘ │
│       ▲                                            │       │
│       │              ┌─────────┐                   │       │
│       │              │ VERIFY  │◀──────────────────┘       │
│       │              │         │                           │
│       │              │ 3-class │                           │
│       │              │ critics │                           │
│       │              └────┬────┘                           │
│       │                   │                                │
│       │              ┌────▼────┐                           │
│       │              │ REFLECT │                           │
│       │              │         │                           │
│       │              │ episodic│                           │
│       │              │ memory  │                           │
│       │              └────┬────┘                           │
│       │                   │                                │
│       │              ┌────▼────┐                           │
│       └──────────────│ LEARN   │                           │
│                      │         │                           │
│                      │ heuristic│                          │
│                      │ evolution│                          │
│                      └─────────┘                           │
└─────────────────────────────────────────────────────────────┘
```

### Stage Definitions

**OBSERVE**: Capture live context → typed LiveContextRecord
- Codebase state (file tree, recent changes, git status)
- User prompt (raw text, never passed to CodeSmith directly)
- Session history (from episodic memory)
- Active goals (from autonomous goal engine)

**REASON**: 5-layer reasoning kernel processes the context
- Router classifies namespace + strategy
- Backbone generates reasoning trace (open, auditable)
- Every step audited against knowledge graph (grounding floor)
- Constitutional fence enforced at every step

**PLAN**: Strategy-specific planner decomposes the task
- ReAct: Thought → Action → Observation loop (simple tasks)
- ToT: Tree of thoughts with BFS/DFS (branching tasks)
- LATS: MCTS with composed value function (verifiable tasks)
- Reflexion: Trial → Reflection → Retry (iterative refinement)
- Self-Refine: Generate → Critique → Refine (polish pass)

**ACT**: Execute planned actions through the 4-layer tool space
- All tool calls signed as `tool-call://` gseeds
- xgrammar grammar enforcement on outputs
- Air-gap mode short-circuits network tools

**VERIFY**: 3-class critic cascade validates results
- Rule-based critics (cheap, all candidates)
- Learned critics (moderate, top-K survivors)
- Preference-based critics (personalized, final ranking)
- Grounding floor check: every claim cites knowledge graph

**REFLECT**: Record to episodic memory + analyze outcome
- Sign reasoning trace as `reasoning-trace://` gseed
- Update episodic memory with event + outcome
- Check for grounding floor violations
- Check for constitutional fence violations

**LEARN**: Update heuristics, induce rules, form abstractions
- Heuristic evolution: update decision weights from outcomes
- Rule induction: discover patterns from repeated interactions
- Abstraction formation: generalize from specific instances
- Experience replay: rehearse successful trajectories

### Integration with Existing Project-Genesis Packages

| Agent Loop Stage | Existing Package(s) | What's Needed |
|---|---|---|
| OBSERVE | engineering-workspace, git-integration | LiveContextRecord type, context capture logic |
| REASON | cognitive-kernel, gspl-reasoning, reasoning-engine | 5-layer kernel wiring, router, backbone integration |
| PLAN | planning-engine, decision-engine | 5 planner strategy implementations |
| ACT | tool-ecosystem, engineering-executor | 4-layer action space, tool-call signing |
| VERIFY | validation-pipeline, security-engine | 3-class critic cascade, grounding floor |
| REFLECT | execution-history, memory-engine, meta-cognition | Episodic recording, reflection logic |
| LEARN | meta-cognition, world-model-evolution, autonomous-goals | Heuristic evolution, rule induction, abstraction formation |

## 4.6 Continual Learning (Cycle 13 — To Be Built)

### Experience Replay
- Rehearse successful trajectories from episodic memory
- Select high-quality past interactions and replay them
- Reinforce successful decision patterns
- Prevent catastrophic forgetting of rare but important cases
- Integration: `EpisodicMemory` (Cycle 8) + `ExecutionHistory` (shipped)

### Heuristic Evolution
- Update decision heuristics based on outcome feedback
- Track which heuristics led to accepted vs. rolled-back outcomes
- Evolve heuristic weights using a simple evolutionary strategy
- Per-creator heuristic profiles (part of the 4-tier LoRA composition)
- Integration: `MetaCognition` (shipped) + `AutonomousGoalEngine` (Cycle 10)

### Rule Induction
- Discover patterns from repeated interactions
- If pattern X consistently leads to outcome Y, induce a rule
- Rules are typed, signed gseeds in the `learned-rule://` namespace
- Rules can be reviewed, overridden, or federated
- Integration: `GsplReasoningEngine` (shipped) + `CognitiveGraph` (shipped)

### Abstraction Formation
- Generalize from specific instances to abstract patterns
- When the same structure appears in N≥3 distinct interactions, form an abstraction
- Abstractions are typed schemas that can be instantiated in new contexts
- Integration: `CognitiveGraph` (shipped) + `WorldModelEvolutionEngine` (shipped)

### Self-Improvement Cadence Integration
- **Daily**: Update heuristic weights from yesterday's outcomes
- **Weekly**: Induce new rules from the week's patterns
- **Monthly**: Form new abstractions from the month's repeated structures
- **Quarterly**: Review and prune learned rules/abstractions via council

---

# PART V — SOVEREIGNTY & FEDERATION

## 5.1 The Sovereignty Stack

### Signing (ADR-004)
- **Algorithm**: ECDSA P-256 with RFC 6979 deterministic nonces
- **Key format**: 32-byte private key, 64-byte public key (uncompressed)
- **Signature**: 64-byte r||s concatenation
- **Hash**: SHA-256 over JCS-canonicalized payload (uncompressed)
- **Library**: `p256` crate (Rust) or equivalent
- **No randomized ECDSA** — RFC 6979 ensures deterministic signatures

### Lineage Tracking
- Every seed has 0, 1, or 2 parent seeds (sexual reproduction = 2 parents)
- Lineage is a DAG (no cycles, enforced by validator)
- Lineage edges carry the operator that produced the child (mutation, crossover, composition, refinement)
- Lineage closure is verifiable: walk the DAG to any ancestor and replay
- Royalty propagation: if a derivative seed is sold, royalties flow up the lineage tree

### Content Addressing
- Seed ID = SHA-256(JCS(seed_without_signature))
- Two seeds with identical content have identical IDs (deduplication)
- Federation: nodes verify each other's work by recomputing the hash

### C2PA Provenance (ADR-011)
- C2PA manifests embedded in all exported artifacts
- Every signed export carries a content credential asserting author identity, creation tool, lineage, and signature
- C2PA fallback plan documented for library maturity issues

### Watermarking
- **Image**: DCT mid-frequency band, BCH encoding, sync template
- **Audio**: audiowmark via subprocess (GPLv3, not linked)
- Watermarks are probabilistic provenance signals, not guarantees
- Robustness envelope honestly documented

## 5.2 Federation Protocol (Brief 043, 100)

### Peer Protocol
- Nodes subscribe to each other's seed feeds
- Seed exchange: request by hash, verify by recomputation
- Federation graph: ~250K nodes at v0.1 initial
- Founder is the only seeded peer at launch; first external peer onboards within 30 days

### Federation-Wide Adapter Review (Brief 147)
- Cross-peer local re-run of adapters
- Two independent operators running the same recipe against the same data mix converge on byte-identical eval metrics
- Enables decentralized adapter federation

### Federation Economics (Brief 044, 106)
- Free tier: no paywalls, no rate limits, 100% free forever
- Paid tier 1 ($15/month): higher compute budgets, longer context
- Tiers 2/3 defer to v0.2-v0.3
- Marketplace: list seeds, sell seeds, royalty distribution across lineage tree

## 5.3 The .gseed Binary Format (ADR-009)

- **Core**: MessagePack serialization
- **Compression**: zstd (NOT proof-bearing — hash is over uncompressed payload)
- **Structure**: header + gene sections + metadata + signature
- **Versioning**: SemVer in header; migration support between versions
- **Size limit**: ≤1 MiB uncompressed at v1

---

# PART VI — WORLD MODEL FORMALIZATION (Brief 148)

## 6.1 The Formal Definition

**State space S**: The set of all valid signed gseeds, typed by HM-with-refinements. Infinite but type-stratified — finitely many types, infinitely many instances per type.

**Action space A**: The modifier-surface DSL + tool catalog. ~25-30 primitive + meta + external tools at v0.1, extensible at federation-review boundaries.

**Transition function M**: `M(s, a) = E_σ(a)(s)` — the deterministic evaluation of (gseed × modifier) → new gseed, defined by the engine implementations. M is a known function, computable in closed form, not learned.

**Reward function R**: `R(s) = α·R_neural(s) + β·R_symbolic(s) + γ·R_graph(s)` — composed of three components:
- R_neural: learned quality signal (from learned critics)
- R_symbolic: computed from formal verifiers (Lean, SymPy, ChemPy)
- R_graph: computed from knowledge graph grounding

R is partially known (symbolic + graph) and partially learned (neural). The partially-known piece is the safety guarantee.

## 6.2 GSPL vs. Learned World Models

| Property | GSPL World Model | Learned World Models (DreamerV3, Genie) |
|---|---|---|
| Transition function | Symbolic, provably correct by construction | Neural, approximately correct |
| Planning depth | 100+ steps without compounding error | ~10 steps before error compounds |
| State space | Typed, type-stratified, known schema per state | Unstructured embeddings |
| Branch pruning | Prune impossible branches before searching (type-level) | Must evaluate to determine feasibility |
| Reward | Partially symbolic (safety guarantee) + partially learned | Purely learned (no safety guarantee) |
| Differentiability | Differentiable at action embedding layer (policy over known world) | Differentiable dynamics (can gradient through world) |

## 6.3 The `world_model.simulate` Primitive (INV-589, v0.5)

```typescript
interface WorldModelSimulation {
  start_state: SignedGseed;
  action_sequence: ModifierAction[];
  result: {
    state_sequence: SignedGseed[];     // deterministic trajectory
    confidence: ComposedConfidence;    // α·neural + β·symbolic + γ·graph
    branch_pruning: PruningReport;     // which branches were pruned and why
  };
}
```

This makes the substrate's world-modeling capability accessible as a primitive tool any planner can call — for branch pruning, counterfactual reasoning, and planning without committing to execution. Like a chess engine thinking 30 moves ahead without making any of them.

---

# PART VII — INVENTIONS CATALOG

## 7.1 Consolidated Key Inventions

### Intelligence Layer Inventions

| INV # | Name | Brief | Description |
|-------|------|-------|-------------|
| INV-484 | Namespace Router Classifier | 126 | 200M-param classifier routing to 17 namespaces × 5 strategies |
| INV-526 | Differentiable Action Learning | 128 | Action adapter learning from signed tool-call outcomes |
| INV-541 | Symbolic Verifiers as LATS Value Functions | 130 | Lean/SymPy/ChemPy as tree-search value functions (GSPL moat) |
| INV-556 | Lineage-Derived Strategy Labels | 132 | Auto-derive planner strategy labels from gseed operator chains |
| INV-557 | Constitution-Violating-Then-Correcting Pairs | 132 | Self-supervised meta-namespace training augmentation |
| INV-558 | Composed Neural-Symbolic Value Function | 133 | α auto-derived from gseed schema verifier annotations |
| INV-559 | Verifier Memoization Across LATS Branches | 133 | Cache (verifier, partial-state-hash) → result |
| INV-568 | Three-Trigger Composed Compaction | 138 | Fill/time/event triggers with namespace-aware ratio defaults |
| INV-569 | Probe-Set Quality Monitor | 138 | 10 session-internal questions gating compaction backoff |
| INV-577 | Contrastive Action Learning Over Signed Outcomes | 143 | InfoNCE over accepted/rolled-back/fence-violated tool calls |
| INV-578 | k-Anonymity Action Centroid Federation | 143 | Share learned tool-use patterns without leaking workflows |
| INV-579 | Two-Channel Drift Detection | 144 | Per-promotion + continuous hourly regression detection |
| INV-580 | Creator-Local Probe Set for Drift | 144 | Drift measured against creator's actual usage |
| INV-581 | Freeze-After-Two-Rollbacks | 144 | Persistently regressing artifacts frozen, escalated to council |
| INV-582 | Zero-Cost JEPA Pair Collection | 146 | Every lineage edge is a JEPA training pair (free corpus) |
| INV-583 | Three-Source JEPA Pairs | 146 | Lineage + cross-modal + cross-namespace unified embedding |
| INV-588 | Formal Substrate-as-World-Model | 148 | Closed-form M, partial-symbolic R, typed-stratified S |
| INV-589 | `world_model.simulate` Primitive | 148 | Branch pruning + counterfactual planning by any planner |

### Evolution Stack Inventions

| INV # | Name | Brief | Description |
|-------|------|-------|-------------|
| INV-041 | GSPL-Native Evolution Operators | 041 | Per-gene-type mutation/crossover/distance/validation suite |
| INV-028 | Cross-Engine Emergent Compositions | 028 | Functor-based cross-domain composition discoveries |
| INV-034 | Self-Improving Agent Loop | 034 | Critic ensemble with per-user adaptation |
| INV-047 | ZK Proof of Authorship | 047 | Zero-knowledge proofs for anonymous publication |
| INV-052 | Lineage-Aware Time Machine | 052 | Time-travel debugging through lineage DAG |

### Substrate Inventions

| INV # | Name | Brief | Description |
|-------|------|-------|-------------|
| INV-001 | Deterministic Kernel | ADR-001 | xoshiro256** + JCS + SHA-256 + logical clock + algebraic effects |
| INV-005 | GSPL as Pure Functional Language | ADR-005 | Algebraic effects, 8 effect types, GPU-targetable |
| INV-007 | MAP-Elites Default | ADR-007 | Gallery of varied results, not single optimum |
| INV-008 | Functor Composition | ADR-008 | 6-law cross-domain composition, factor through Core |
| INV-012 | Full-Capacity Self-Bootstrapping Agent | ADR-012 | Single agent/ directory = complete runnable contract |

**Total inventions across all rounds: 1,064+ (INV-001 to INV-1064)**

---

# PART VIII — BUILD ROADMAP & v0.1 SCOPE

## 8.1 The 6-Layer Build Order (roadmap/build-order.md)

```
L0: Kernel (RNG, JCS, SHA-256, ECDSA, effects)
    ↓  Phase 1, weeks 1-3
L0a: Seed System + Sovereignty (UniversalSeed, 17 genes, signing, lineage)
    ↓  Phase 1, weeks 4-7
L1: GSPL Language (lexer, parser, HM type checker, effect checker, IR, codegen)
    ↓  Phase 2, months 3-4
L2: Domain Engines (6 engines: Sprite, Texture, Sculpt, Music, Particles, Animation)
    ↓  Phase 3, months 5-7
L3: Evolution + Composition (GA, MAP-Elites, Novelty, CMA-ES, functors)
    ↓  Phase 3, month 7 (parallel with last engine)
L4: Intelligence (GSPL Agent: 6 stages, 8 sub-agents, 4-layer memory, templates)
    ↓  Phase 4, months 8-10
L5: Studio (React IDE: seed gallery, agent chat, evolution panel, export)
    ↓  Phase 4, month 10 (parallel with agent polish)
L6: Marketplace + Federation (Stripe Connect, royalty distribution, peer protocol)
    ↓  Phase 5, months 11-12
LAUNCH
```

**Total timeline: 12 months from cold start to v1.0 with one engineer.**

Each phase is shippable — if development pauses at any boundary, what exists is a complete product.

## 8.2 Project-Genesis Current State

### Shipped Cycles (all green, all regression suites passing)

| Cycle | Deliverable | Key Classes | Status |
|-------|-------------|-------------|--------|
| 1 | Operational Invariant Engine | InvariantEngine, InvariantContext | ✅ |
| 2 | Minimum-viable SEC runtime | SECRuntime, Configuration, Transition | ✅ |
| 3 | DPO completeness | DPOEngine, findMatching, pushout, criticalPairs | ✅ |
| 4 | Production SEC Runtime | ProductionSECRuntime, runMaximalStep, replayExact, SnapshotStore | ✅ |
| 5 | Gene-state-priority scheduler | GeneScheduler, auto-kill | ✅ |
| 7 | Phase 18 regression repair | — | ✅ |
| 8 | Cognitive Kernel | WorkingMemory, EpisodicMemory, ExecutiveController, SECKernelBridge, CognitiveKernel | ✅ |
| 9 | World-Model Causality | CausalEventStore, BeliefStore, ContradictionReconciler, TemporalMemory | ✅ |
| 10 | Autonomous Goal Deepening | CompositePrioritizer, GoalComposer, GoalDecomposer, GoalMerger, GoalAbandoner, GoalSplitter | ✅ |
| 11 | Tool Ecosystem | ToolRegistry, ToolExecutor, 20+ tools | ✅ |
| 14 | Multi-Agent Orchestration | TopicBus, ContractRegistry, ContractNegotiator, ABExperiment, MultiAgentCoordinator | ✅ |

### Remaining Cycles

| Cycle | Deliverable | Priority | Status |
|-------|-------------|----------|--------|
| 12 | SE Agent Loop | CRITICAL | NOT BUILT |
| 13 | Continual Learning | HIGH | NOT BUILT |
| 15 | Regression Repair | MEDIUM | NOT BUILT |

### 51-Package Monorepo (project-genesis)

**Core Types & Runtime:**
- `core-types` — shared TypeScript interfaces and types
- `runtime-core` — SEC runtime, DPO engine, gene scheduler
- `event-sourcing` — event log infrastructure
- `validation-pipeline` — artifact validation

**Cognitive Architecture:**
- `cognitive-kernel` — WorkingMemory, EpisodicMemory, ExecutiveController
- `cognitive-graph` — typed graph engine for knowledge representation
- `cognitive-runtime` — runtime binding for cognitive architecture
- `meta-cognition` — self-monitoring and meta-reasoning
- `memory-engine` — memory management and retrieval
- `execution-history` — signed event log of all interactions

**Engines:**
- `gspl-reasoning` — GSPL-specific reasoning engine
- `reasoning-engine` — general-purpose reasoning
- `planning-engine` — task decomposition and planning
- `decision-engine` — decision making under uncertainty
- `architecture-engine` — software architecture reasoning
- `research-engine` — research and information gathering
- `capability-engine` — capability assessment
- `world-model` — world model representation
- `world-model-evolution` — world model update and evolution
- `reality-engine` — reality grounding and verification

**Autonomous Execution:**
- `autonomous-goals` — goal generation, decomposition, prioritization
- `autonomous-execution` — autonomous task execution
- `engineering-executor` — engineering task execution
- `engineering-workspace` — workspace management
- `engineering-physics` — physics simulation

**Multi-Agent:**
- `multi-agent` — multi-agent coordination, contracts, A/B testing, topics
- `task-graph` — task dependency graph

**Tools & Integration:**
- `tool-ecosystem` — tool registry and execution
- `model-router` — LLM model routing
- `git-integration` — git operations
- `repository-intelligence` — codebase analysis and understanding
- `security-engine` — security analysis and enforcement
- `production-infra` — production infrastructure

**Genesis:**
- `genesis-v1` — v1 genesis engine (the full pipeline)
- `cli` — command-line interface

## 8.3 v0.1 Scope (Brief 149)

### v0.1 IN-SCOPE (42 features)

**Substrate (1-8):**
1. Deterministic GPU + CPU kernels (WGSL portable subset, CPU fallback)
2. gseed format v1 (content-addressed, JCS, signed, zstd)
3. Modifier-surface DSL (read/write/modify/compose/diff)
4. Lineage tracking (parent edges, rollback to any ancestor)
5. HM-with-refinements type system (strict mode)
6. Three engines: image, sprite, character
7. Local-first storage with optional cloud sync
8. C2PA provenance + watermark on every signed export

**Content (9-14):**
9. Foundation kernel with 13 non-patchable constitutional commitments
10. 1,000-seed canonical armory
11. Federated knowledge graph at ~250K nodes
12. Universal anything-to-gseed pipeline (image + text)
13. Visual phenomena coverage atlas
14. Character canon at full v0.1 coverage

**Operations (15-21):**
15. Studio IDE with composition graph viewer
16. First-ten-minutes onboarding
17. Launch criteria gates (1K creator capacity)
18. Creator economics tier 1 (free + $15/month)
19. Governance council (5 founding members)
20. Telemetry + observability (privacy-preserving)
21. Grounding floor + anti-hallucination test suite

**Intelligence (22-42):**
22. Five-layer reasoning kernel (Qwen3-14B-Thinking backbone)
23. Vision tower (Qwen2.5-VL-3B)
24. Router classifier (cold-start + daily retrain)
25. Cross-encoder reranker
26. Five planner strategies (ReAct, ToT, LATS, Reflexion, Self-Refine)
27. Four-layer action space with signed tool calls
28. Four-tier memory with sleep-cycle compaction
29. Three-part composed confidence type
30. Constitutional fence at every generation step
31. Multi-signal stop condition
32. Trajectory rollback to any signed state
33. Daily cadence (router, reranker, classifier updates)
34. Weekly cadence (LoRA DPO, eval battery)
35. Monthly cadence (verifier training, reranker distillation)
36. Quarterly cadence (council retrospective, constitutional benchmark)
37. Continuous drift detector with auto-rollback
38. Differentiable action learning at collection-only
39. Procedural promotion threshold with creator-consent
40. Federation-shared adapter review
41. Canonical eval battery (per-PR, weekly, monthly)
42. Deep Research workflow as v0.1 plugin

### v0.1 OUT-OF-SCOPE (17 explicit cuts)
- Audio engine → v0.2
- Video engine → v0.2
- Multi-agent topologies (CrewAI/AutoGen) → v0.3
- Differentiable action learning enabled → v0.2
- JEPA predictive embeddings → v0.4
- World model simulate primitive → v0.5
- Long-context (128K+) default → v0.2
- A22B backbone as default → v0.2+
- Federation peer pool > 1 → post-launch
- Creator tiers 2 and 3 → v0.2-v0.3
- Mobile clients → v0.2+
- Real-time multiplayer → v0.2+
- All sim-family engines → v0.2
- Vehicles, built-world, lifestyle full coverage → v0.2
- Hand-drawn/cartoon/retro engine variants → deferred
- AMD ROCm / Intel Arc first-class support → v0.2
- Self-improving language for core kernel itself → v0.2+

---

# APPENDICES

## Appendix A: ADR Index

| # | Title | Status | Layer |
|---|-------|--------|-------|
| 001 | Adopt a deterministic kernel as the foundation | Accepted | L0 |
| 002 | Use JCS (RFC 8785) for JSON canonicalization | Accepted | L0 |
| 003 | Use xoshiro256** + splitmix64 for the kernel RNG | Accepted | L0 |
| 004 | Use ECDSA P-256 with RFC 6979 for sovereignty signing | Accepted | L0 |
| 005 | Make GSPL a pure functional language with algebraic effects | Accepted | L2 |
| 006 | Use a staged-pipeline domain engine pattern | Accepted | L2 |
| 007 | Make MAP-Elites the default evolution algorithm | Accepted | L3 |
| 008 | Use functors for cross-domain composition | Accepted | L5 |
| 009 | Use a custom .gseed binary format with MessagePack core | Accepted | L0a |
| 010 | Build the backend on Fastify + PostgreSQL + pgvector | Accepted | L6 |
| 011 | Embed C2PA manifests in all exported artifacts | Accepted | L0a |
| 012 | Full-capacity sovereign self-bootstrapping agent | Accepted | L4 |

## Appendix B: Namespace Taxonomy (17 top-level)

1. Chemistry
2. Physics
3. Materials
4. Biology
5. Mathematics
6. Music
7. Linguistics
8. Culture
9. Built-World
10. Lifestyle
11. Psychology
12. Character
13. Image
14. Sprite
15. Simulation
16. Code
17. Lineage

(Meta is implicit — the meta-namespace handles constitutional, governance, and self-improvement queries)

## Appendix C: Research Brief Index (Key Briefs)

### Foundational (Round 1)
- 001-012: Kernel, seed system, determinism, gene types, evolution, agent reliability

### Agent Architecture (Round 3)
- 029: GSPL agent architecture
- 030: Eight sub-agents
- 031: Memory and exemplar feedback
- 034: Self-improving agent (INV)
- 035: Evolution stack synthesis
- 040: Refinement loop with critics + RL

### Intelligence Deep-Dive (Round 6)
- 109: Test-time compute scaling (o1, R1, QwQ)
- 111: Long-context architectures
- 114: Neurosymbolic and world models
- 115: Planning frameworks compared
- 116: Memory architectures
- 117: Tool use and action space
- 118: Multi-agent orchestration
- 119: Self-improvement loops
- 120: RAG evolution
- 121: Claude Code architecture teardown
- 125: Copilot/Devin/SWE-Agent/Augment teardown

### GSPL Intelligence (Round 6)
- 126: GSPL reasoning kernel
- 127: GSPL memory and context
- 128: GSPL tool use and modifier surface
- 129: GSPL self-improvement loop
- 130: GSPL neurosymbolic binding
- 131: GSPL differentiable reasoning substrate

### Calibration (Round 6.5)
- 132: Router classifier training data
- 133: LATS value function (handcrafted vs learned)
- 136: Deep research workflow recipe
- 137: Multi-modal backbone selection
- 138: Compaction cadence calibration
- 139: Procedural promotion threshold tuning
- 143: Differentiable action learning recipe
- 144: Drift detector threshold calibration
- 146: JEPA predictive embedding dataset
- 148: World model formalization
- 149: v0.1 scope finalization

### Game Design Surface (Round 7)
- 152-231: Full game-design surface across 8 tiers (80 briefs, ~488 inventions)

**Total: 231 research briefs, 1,064+ inventions, 12 ADRs**

## Appendix D: Web Research Summary

### State-of-the-Art Agent Architecture (2024-2026)

**Agent Loop Patterns:**
- **ReAct** (Yao et al. 2023): Thought → Action → Observation loop. Integrates reasoning and acting.
- **Tree of Thoughts** (Yao et al. 2023): Decomposes into thought steps, generates multiple thoughts per step, BFS/DFS search with evaluation.
- **LATS** (Zhou et al. 2024): Language Agent Tree Search — unifies reasoning, acting, and planning with MCTS.
- **Reflexion** (Shinn & Labash 2023): Dynamic memory + self-reflection. After each action, compute heuristic, optionally reset environment.
- **Self-Refine**: Generate → Critique → Refine iterative loop.

**Memory Systems (Lilian Weng's survey):**
- Short-term: in-context learning (finite context window)
- Long-term: external vector store with MIPS (LSH, ANNOY, HNSW, FAISS, ScaNN)
- Human memory mapping: sensory → short-term → long-term (episodic + semantic + procedural)

**Multi-Agent Patterns:**
- AutoGen: multi-turn conversation between agents
- CrewAI: role-based agent crews
- LangGraph: graph-based agent workflows
- OpenAI Swarm: lightweight agent handoffs

**Tool Use Evolution:**
- MRKL: modular reasoning, knowledge, and language (neuro-symbolic)
- Toolformer: self-supervised tool use learning
- HuggingGPT: LLM as task planner for model selection
- MCP (Model Context Protocol): open standard for connecting AI to external systems ("USB-C port for AI applications")

**Coding Agent Architecture (Claude Code):**
- Agentic coding with MCP integration
- CLAUDE.md for persistent instructions + auto memory
- Skills for repeatable workflows
- Hooks for shell command execution before/after actions
- Background agents for parallel sessions
- Agent SDK for custom agent building
- Composable Unix philosophy: pipe, script, automate with CLI

**Test-Time Compute (2024-2026):**
- o1/o3: SFT on reasoning traces + RL with verifiable rewards
- DeepSeek-R1: GRPO (Group Relative Policy Optimization) on verifiable rewards, no SFT needed
- Key insight: reasoning is a generation distribution problem — LLMs already contain high-quality paths; problem is elicitation
- Process vs outcome reward models: PRMs beat ORMs with per-step labels, but outcome + GRPO can match PRM without labeling cost
- Budget forcing: cap thinking budget, then answer; adaptive budgeting for harder queries
- rStar-Math: PRM + MCTS hybrid on 7B model matches o1-preview on AIME

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0.0 | July 10, 2026 | GSPL Project | Initial comprehensive specification consolidating 7 reference repos, 231 research briefs, 12 ADRs, and the project-genesis codebase |

---

*This document is the canonical reference for the GSPL AI Assistant. All subsequent development should cite this document as the architectural authority.*
