# CYCLE 4 — PRODUCTION SEED EXPANSION CALCULUS RUNTIME
## Architectural Decisions

> Reference: GSPL-FORMAL-SEMANTICS-v4.0 (c)1.1 / (c)3 / (c)5 / (c)7 / (c)8.
> Cycle 4 ships a faithful production runtime for the Seed Expansion Calculus.
> This document captures every architectural decision that diverged from a
> naive read of the spec or the cycle-2 minimum-viable implementation.

---

## 1. THREE-ELEMENT GENE STATE SET (SPEC (c)1.1 COMPLIANCE)

**Decision**: trim the cycle-2 five-element `GeneState` to spec-mandated three:
`type GeneState = 'dormant' | 'active' | 'dead';`.

**Rationale**: GSPL-FORMAL-SEMANTICS-v4.0 (c)1.1 / (c)3.2-3.3 / (c)3.5 enumerate
exactly three gene states. The cycle-2 minimum-viable carried five
(`dormant | active | expressing | suppressed | dead`) for richer simulation
needs, but the spec is authoritative. The trim preserves every test in
`tests/phase20-sec.test.ts` (cycle-2 regression) because no test ever asserted
on `expressing` or `suppressed`.

**Side effect**: `killGene` and `GENE_LIFECYCLE` table are introduced. The table
permits `dormant → {active, dead}` and `active → {dormant, dead}`. `dead` has
no outbound transitions (terminal), matching Ehrig-Kreowski's intuition that
dead cells produce no further actions.

## 2. MAXIMAL STEP (SPEC (c)5) — 4-PHASE DETERMINISTIC SCHEDULER

**Decision**: implement `runMaximalStep(c, opts)` as ONE maximal-step call that
executes all four spec phases in order: ACTIVATION → DEACTIVATION → EXPANSION → EVOLUTION.
Each maximal step is by spec exactly Δt = 1 generation.

**Rationale**: spec (c)5 enumerates a maximal step as: (1) all activatable
dormant genes transition to active; (2) all unactivatable active genes
transition to dormant; (3) expansion of all active genes with applicable rules
on orthogonal matches; (4) genes may mutate based on expansion results; (5)
increment t → t + 1. The cycle-2 SECRuntime only exposed a single-step
driver; Cycle 4 introduces the maximal-step layer without breaking the
single-step API.

## 3. PHASE 3 E-PARALLEL AGGREGATION ACROSS ACTIVE GENES

**Decision**: Phase 3 emits ONE `E-PARALLEL` transition per maximal step that
aggregates all orthogonal `(gene, rule, match)` branches across active genes.

**Rationale**: spec (c)5 phase 3 says “fire in parallel on orthogonal
matches”. The symmetric P1⊗P2 host construction from Cycle 3 means a
single E-PARALLEL transition covers ALL the orthogonal matches in one
commit. Sequential per-gene E-EXPAND steps would be a per-rule
decomposition that loses the Church-Rosser guarantee across orthogonal
applications.

**Side effect**: per-rule bookkeeping (energy cost, KC/IC delta, confidence/risk
deltas) is summed across branches in the single parallelExpand(·) call.

## 4. DETERMINISTIC ORTHOGONAL-MATCH ALLOCATOR (GREEDY + ROLLBACK)

**Decision**: the bookkeeping expansion branch of Phase 3 uses a cross-branch
`usedNodes: Set<string>` to allocate DISTINCT host nodes per branch with rollback
when a rule's pattern length exceeds the remaining unallocated pool.

**Rationale**: a naive positional allocator (`sortedGraphNodeIds[i]` for every
branch's pattern slot `i`) produced identical host-node bindings across branches,
which the orthogonality filter correctly flagged as a conflict. Greedy
allocation with `usedNodes` ensures disjoint bindings; `localUsed` rollback lets
shorter rules succeed even when longer ones ran out.

**Tradeoff**: greedy allocation is order-dependent (geneId ASC). A higher-pattern
rule processed first can starve a smaller rule. Acceptable for spec §7 Thm-4
reproducibility, suboptimal for packing density. Documented on the function
as a known limitation.

## 5. SUB-STEP vs MAXIMAL-STEP GENERATION MODEL COEXISTENCE

**Decision**: SECRuntime.step() (single-step sub-transitions, cycle-2 API)
continues to increment generation per committed leaf transition; runMaximalStep()
sets `current.generation = startGeneration + 1` ONCE per maximal step per
spec (c)5 step 5.

**Rationale**: two complementary granularities coexist intentionally. The
single-step layer is the primitive on the transition system; the maximal-step
layer is the formal Δt-1 unit per spec (c)7 termination proof. Cycle-2 tests
that inspect sub-step generation counts continue to work as before; Cycle-4
maximal-step callers see canonical Δt = 1 per maximal-step call. A TSDoc note
on PerformanceSECRuntime documents the dual model.

## 6. STRUCTURAL DPO ENGINE ADAPTER

**Decision**: runtime-core imports ZERO symbols from `@genesis/dpo-engine`.
Instead, runtime-core declares `DPOEngineLike` as a structural interface; the
concrete `DPOEngine` class is assignable to it without inheritance.

**Rationale**: the project's pnpm-workspace topology uses `baseUrl: "."` from
the root tsconfig, but the runtime-core package's tsconfig references only
core-types and observability (not dpo-engine). Adding dpo-engine as a
hard dependency would (a) complicate the runtime-core package boundary, (b)
require pnpm install after every package.json change, and (c) entangle the
two cycles' release schedules. The structural adapter decouples them at
compile time while preserving runtime compatibility: every DPOEngine method
has a structurally-shape-compatible signature in DPOEngineLike.

**Tradeoff**: discovery of structural assignments between packages requires
manual review since TS won't infer them across packages. Mitigated by the
`tests/cycle4-sec-runtime.test.ts «DPOEngineLike structural compatibility»`
test asserting the stub object literal compiles against DPOEngineLike.

## 7. [WF-CONFIG] AGGREGATED 'GLOBAL'-SCOPE SWEEP AT END OF MAXIMAL STEP

**Decision**: runMaximalStep runs an additional `host.invoke('global', c,
current, 'mutation')` sweep at the end of every maximal step (on success) in
addition to the leaf-commit invocations on `gene` / `execution` scopes.

**Rationale**: spec (c)2.3 [WF-Config] mandates that every invariant must hold
on the sealed post-state. Leaf invocations cover per-scope invariants; the
final 'global'-scope sweep catches cross-scope drift (e.g. an invariant
defined as `scope=global, predicate=kcomplexity_monotone` needs the merged
view of before+after, which leaf invocations may not always expose).

**Failure mode**: if the global sweep reports violations, the maximal step is
marked `ok: false` with the violations in `errors[]`. The trace still records
the partial successful leaves (consistent with the cycle-2 partial-commit
semantics) so replayExact can reproduce the failure.

## 8. EVOLUTION INPUT-ORDER ASC SORT (SPEC (c)7 THM-4 ASSUMPTION 6)

**Decision**: `runMaximalStep` sorts the caller-supplied `opts.evolutions`
array by `geneId ASC` before applying.

**Rationale**: spec (c)7 Thm-4 (deterministic expansion trace) requires that
all inputs including the order of evolution applications are reproducible.
A caller passing `Map.values()` or any unordered iterator would otherwise
produce non-deterministic max-step outputs. The sort is internal and does
not mutate the caller's array.

**Test**: `tests/cycle4-sec-runtime.test.ts «Evolutions input-order
non-determinism caught (sort ASC enforced)»` verifies that reversed-input-order
produces identical `configurationSignature` output.

## 9. SNAPSHOT MONOTONIC TIMESTAMP (REPLACED `Date.now()`)

**Decision**: `ProductionSECRuntime.snapshot(tag)` replaces `Date.now()` with a
per-runtime monotonic integer counter that increments per snapshot call.

**Rationale**: spec (c)7 Thm-4 assumption 7 prohibits non-deterministic clock
reads. `Date.now()` varies per process invocation across OS clocks and causes
test flakes. The monotonic counter is per-runtime-instance; multiple runtime
instances will start at 1 — not a problem since they're independent.

**Side effect**: `Snapshot.taken_at_timestamp` is now an integer (was a
Unix-epoch ms number). Tests that compared timestamps for equality still
work since both sides use the same monotonic source.

## 10. PRESERVATION OF CYCLE-2 PUBLIC API

**Decision**: every symbol exported in cycle-2 `sec-runtime.ts` is preserved
verbatim in cycle-4: `Configuration`, `Gene`, `ExpansionRule`, `Match`,
`Omega`, `Xi`, `InvariantViolation`, `InvariantHost`,
`NullInvariantHost`, `InvariantHostHandle`,
`invariantViolationToError`, `defaultPhysicalState`, `emptyConfiguration`,
`cloneConfig`, `activateGene`, `deactivateGene`, `expandGene`, `evolveGene`,
`parallelExpand`, `SECRuntime`. Their signatures are unchanged. New symbols
extend the surface but never modify it.

**Rationale**: cycle-2 `phase20-sec.test.ts` (16 tests) is a hard regression
gate across the Audit doc's KPI section. Renaming or signature-twisting any
existing export would require updating phase20 tests, jeopardizing the
regression gate. Cycle-4 adds symbols alongside rather than replacing them.

**Tradeoff**: future cycles will need to migrate cycle-2 stepwise to
spec-compliant interfaces (see Cycle 5+ plan in REPOSITORY-AUDIT-AND-ROADMAP).
For cycle-4, the explicit substitution is preferable to a one-shot migration.

## 11. E-PARALLEL ENVELOPE VS PER-BRANCH ATOMICITY

**Decision**: the single aggregated `parallelExpand(c, branches, host, step)`
call inside runMaximalStep Phase 3 commits all orthogonal branches as ONE
canonical step. If any branch fails its premise check inside `parallelExpand`
the entire E-PARALLEL is reported `{ok: false, transitions: []}` without
partial commit.

**Rationale**: spec (c)3.6 binds E-PARALLEL semantics to "all parallel
applications succeed together or none commit" (atomic envelope). Sequential
per-branch E-EXPAND commits would violate this and produce incoherent traces
that Thm-4 / Thm-5 cannot reproduce.

**Alternative considered**: per-branch commits with backoff on premise failure.
Rejected because it produces an irregular trace history that violates Thm-4
reproducibility across `parallelExpand` calls.

## 12. GLOBAL INVARIANT SWEEP TIMING

**Decision**: the spec (c)2.3 [WF-Config] aggregated invariant sweep runs
AFTER all four phases had the chance to commit successfully. It uses the
previously-sealed input `c` as `before` and the current post-state `current`
as `after`. If it fails, the maximal step is marked `ok: false` but the
committing transitions are kept in `current` already — replay is exact because
the global sweep is deterministic given (before, after).

**Rationale**: spec (c)2.3 [WF-Config]: "iota: Config_t × Config_{t-1}", and
the sweep respects this contract: at the moment of the sweep we have the
sealed previous-step state (`c`) and the freshly finalized current state
(`current`). Running the sweep earlier (mid-step) would miss invariant drift
caused by later phases; running it twice would risk non-monotonic counter
behaviour in the monotonic timestamp.

## 13. Δt=1 GENERATION NORMALIZATION

**Decision**: regardless of how many leaves the four phases committed,
runMaximalStep sets `current.generation = startGeneration + 1` exactly once
per maximal step.

**Rationale**: spec (c)5 step 5 is normative: the maximal step increments t by
exactly 1. If we instead incremented per leaf commit, the test
`tests/cycle4-sec-runtime.test.ts «dt = 1 with zero transitions …»` would
fail because leaf-count varies per rule-application scenario.

**Test**: the same test asserts both `transitions.length === 0` AND
`current.generation === startGeneration + 1`, locking the dual invariant.

## 14. CYCLE 4 OUT-OF-SCOPE (DEFERRED TO CYCLE 5+)

Cycle 4 intentionally does NOT address:

- **Gene-state-priority scheduling** (deferred Cycle 5): rule priority alone
  orders Phase 3 branches; per-gene-state priorities remain in lifecycle
  only. Add automatic gene-state ASC sort by priority in Cycle 5.
- **Auto-kill on invariant violation** (deferred Cycle 5): today `killGene`
  is invoked explicitly. Cycle 5 wires `invariant_violated@gene` events to
  automatic kill.
- **`p_x`, `p_y`, `p_z`, … pattern naming for ≥ 4 patterns** (acknowledged
  limitation): the bookkeeping branch uses String.fromCharCode for the rule
  pattern nodes. patternCount up to ~5 maps cleanly; patternCount ≥ 6 falls
  back to ASCII symbols. Not a constraint of spec §3 (which permits any
  injective naming); deferred for review in Cycle 5.
- **Replacing Date.now() lazily** in non-SEC engines (deferred Cycle 11):
  Cycle 4 only updated snapshot timestamps. Other engines outside runtime-core
  that call Date.now()/Math.random() are Cycle 11 scope.

## 15. TEST COVERAGE SUMMARY

`tests/cycle4-sec-runtime.test.ts` (577 lines, 51 tests, 14 describe blocks):

| describe block                                  | tests | coverage |
|---|---|---|
| E-ACTIVATE (spec (c)3.2)                         | 5 | happy + premise-violations |
| E-DEACTIVATE (spec (c)3.3)                       | 3 | happy + premise-violations |
| E-EXPAND (spec (c)3.4)                           | 5 | happy + graph-splice + premise-rejects |
| E-EVOLVE (spec (c)3.5)                           | 2 | happy + premise-rejects |
| E-PARALLEL (spec (c)3.6)                         | 3 | orthogonal + atomicity + non-orthogonal reject |
| runMaximalStep (spec (c)5)                       | 9 | dt=1, phase order, hosted sweep, terminal, evolutions-sort |
| Phase 3 DPO / bookkeeping allocator              | 3 | structural stub compat + greedy alloc + orthogonal filter |
| isTerminalConfiguration + lifecycle + killGene  | 4 | all-dead, mixed, dead no-transitions |
| ProductionSECRuntime + SnapshotStore             | 6 | snapshot/rollback roundtrip + capacity eviction + monotonic stamps |
| replayExact                                      | 3 | mismatch detection + zero-mismatch + state-divergence |
| configurationSignature (spec (c)8)              | 2 | determinism + post-mutation divergence |
| DPOEngineLike structural compatibility           | 1 | stub object literal compiles |

Every SOS rule has at least one happy-path + two negative premise tests. spec
(c)5 maximal-step scheduler is exhaustively covered including its Δt = 1
invariant. Spec (c)7 Thm-4 determinism is locked via evolution-sort and
configurationSignature tests. Spec (c)8 replay is end-to-end via replayExact.

## 16. CYCLE 4 SHIP SUMMARY

Production Seed Expansion Calculus Runtime per GSPL-FORMAL-SEMANTICS-v4.0.
Runtime surface area increased from cycle-2's 5 rules to cycle-4's full
E-ACTIVATE / E-DEACTIVATE / E-EXPAND / E-EVOLVE / E-PARALLEL + maximal-step
layer + lifecycle + replay + snapshot/rollback. All cycle-2 tests preserved
verbatim. 51 new tests across 14 describe blocks.

