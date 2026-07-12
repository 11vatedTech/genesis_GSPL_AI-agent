# CYCLE 8 — COGNITIVE KERNEL FOUNDATION

> **Ship status**: ACCEPTED (Cycle 8 complete).
> **Deliverables**:
> - `packages/cognitive-kernel/package.json`  — workspace package + 6 engine dependency edges
> - `packages/cognitive-kernel/tsconfig.json` — composite build config
> - `packages/cognitive-kernel/src/index.ts` — facade (~705 lines): `WorkingMemory` + `EpisodicMemory` + `ExecutiveController` + `SECKernelBridge` + `CognitiveKernel`
> - `tests/cycle8-cognitive-kernel.test.ts`  — 46 tests across 6 describe blocks (WorkingMemory ×10, EpisodicMemory ×7, ExecutiveController ×5, SECKernelBridge ×6, CognitiveKernel facade ×16, Integration ×2)
> - `specs/CYCLE-8-COGNITIVE-KERNEL.md`     — this document

---

## 1. VISION-COMPLETION CONTEXT

The post-Cycle-5 audit revealed that the intelligence layer (cognitive-graph, meta-cognition, workflow-engine, autonomous-execution, memory-engine, world-model) is **already production-quality** at the package level (~5,000 LOC of fully-implemented engine code). The remaining architectural gap was **wiring**: a single coherent facade that exposed a unified Working / Episodic / Procedural memory + Executive Control surface that the SEC runtime could drive.

Cycle 8 closes that gap.

## 2. DESIGN PRINCIPLES

1. **Determinism first.**  Wall-clock sources (`Date.now()`, `performance.now()`) are forbidden inside the kernel.  Every observable event increments `kernel.clock` (a strict monotonic counter).  Test-file `determinism` tests verify byte-identical re-runs.
2. **Optional dependency injection.**  Every cognition engine is optional in the `CognitiveKernelDeps` schema.  A bare `createCognitiveKernel()` is fully functional; engines only enhance.
3. **Structural typing for runtime adapter.**  The SEC bridge is duck-typed on `{ transitions(): ReadonlyArray<{...}>, summary()?: {...} }` — **no static import of `@genesis/runtime-core`** — so the kernel is buildable independently of the runtime.
4. **Single coherent facade.**  Consumers call `kernel.focus()`, `kernel.recordEpisode()`, `kernel.arbitrate()`, `kernel.bridgeTo(runtime)` — no need to know which subsystem owns what.
5. **Defensive zero-fill on missing subsystems.**  `evaluateSelf()` returns `undefined` when meta-cognition not wired; `trackGeneAsNode()` returns `undefined` when graph not wired.  Bypasses instead of throws.

## 3. SUBSYSTEM MODEL

### 3.1 WorkingMemory

Volatile scratchpad of in-progress reasoning items, ranked by attention score.
- Operations: `focus(node_id, source, metadata)`, `defocus(node_id, by)`, `top(k)`, `get(node_id)`, `has(node_id)`, `tick()`.
- Capacity LRU eviction; `attention_floor` hard-eviction; `attention_decay` per-tick score multiplier.
- Deterministic tiebreak: `(attention DESC, insertion_tick ASC, node_id ASC)`.
- Sources: `'user' | 'sec' | 'workflow' | 'goal' | 'reflection'` — provenance-tagged.

### 3.2 EpisodicMemory

Append-only log of past episodes (SEC transitions, workflow stage advances, goal lifecycle, reflections, arbitration outcomes, session boundaries).
- Operations: `record(input)`, `query({ kind, kinds, gene_id, workflow_id, goal_id, related_object_id, limit, reverse })`, `get(id)`, `size()`, `snapshot()`.
- Capacity LRU eviction (`Array.shift()` on overflow).
- Deterministic query ordering: `(at_tick ASC, episode_id ASC)` with explicit `reverse=true|false` default.
- Histogram: `by_kind` populated incrementally on `record`.  **Note**: `by_kind` is an **approximate** observed count maintained in-memory; on LRU eviction the per-kind counter is decremented but can drift.  Use `snapshot.by_kind` for diagnostics; for accurate counts, query the full episode array via `record()`.

### 3.3 ExecutiveController

Attention-budget manager + priority arbitrator.
- Operations: `arbitrate(candidates, topK)`, `setAggregateLoad(load)`, `getAggregateLoad()`, `snapshot()`.
- Ranking: `(priority DESC → confidence DESC → age ASC → slot_id ASC)`.
- `priority='defer'` candidates are dropped iff aggregate load >= load_ceiling.
- Ceiling-crossings counter (`load_ceiling_crossings`) increments on each `setAggregateLoad(load > ceiling)`.

### 3.4 SECKernelBridge (duck-typed SEC runtime adapter)

Adapts any SEC runtime to the kernel via structural shape:
```
interface SECLikeRuntime {
  transitions(): ReadonlyArray<{
    rule: 'E-ACTIVATE' | 'E-DEACTIVATE' | 'E-EXPAND' | 'E-EVOLVE' | 'E-PARALLEL';
    before: unknown; after: unknown; rule_id?: string; iteration: number;
  }>;
  configuration?(): unknown;
  summary?(): { steps?: number; ...; energy_consumed?: number; ... };
}
```
- `attachTo(runtime)` + `observeNow()` — tail-sweeps only NEW transitions (`lastProcessedTraceLength` watermark).
- `feedTransition(step)` — single-step feed for non-SEC sources (tests, plugin-host).
- Default options: `reflect_into_working_memory=true, meta_evaluate_on_energy_trigger=false`.
- Optional meta-cognition self-eval fires on energy-delta threshold (`meta_cognition_energy_trigger=25` default).

### 3.5 CognitiveKernel facade

Single coherent API composing all subsystems:
- `enterSession(goal?)` / `exitSession(summary?)` — hard boundaries; emits SESSION_ENTER/SESSION_EXIT; resets WM
- `focus / defocus / top` / `recallEpisodes` — working + episodic memory access
- `recordEpisode(input)` — pass-through to episodic + optional auto-reflect meta-eval
- `tick()` — advance clock + apply attention decay
- `arbitrate(candidates, topK)` — executive decision + ARBITRATION episode
- `bridgeTo(runtime)` / `getBridge()` / `detachBridge()` — SEC runtime adapter lifecycle
- `recordWorkflowStage({ instance, stage, outcome })` — workflow integration
- `recordGoalLifecycle(goal, kind)` — goal lifecycle integration
- `trackGeneAsNode(gene_id, opts?)` — cognitive-graph integration helper
- `evaluateSelf(input)` — meta-cognition self-evaluation helper
- `getStats()` / `renderDashboard()` — diagnostic snapshot + one-screen dashboard

## 4. DEPENDENCY-INJECTION SCHEMA

```
interface CognitiveKernelDependencies {
  cognitive_graph?:       CognitiveGraphEngine;
  meta_cognition?:        MetaCognitionEngine;
  workflow_engine?:       WorkflowEngine;
  memory_engine?:         MemoryEngine;
  autonomous_execution?:  AutonomousExecutionEngine;
  bridge_options?:        Partial<SECKernelBridgeObserveOptions>;
}
```

Every field optional.  Bare `createCognitiveKernel()` yields a fully functional kernel with no engine augmentations.

## 5. CONFIGURATION

```
DEFAULT_KERNEL_CONFIG = {
  working_memory_capacity: 32,
  episodic_memory_capacity: 256,
  attention_decay: 0.92,
  focus_engagement_bonus: 0.25,
  attention_floor: 0.05,
  attention_load_ceiling: 8,
  meta_cognition_min_ticks_between_evaluations: 5,
  meta_cognition_energy_trigger: 25,
  per_phase_attention_units: 0.1,
  auto_reflect: true,
}
```

All values overridable via `createCognitiveKernel(deps, { ...config })`.  Cap rounding (positive integer) prevents typo-induced OOM.

## 6. DETERMINISM GUARANTEES

- **No wall-clock reads.**  `_clock` is a strict monotonic counter on observable events.
- **No `Math.random()`** anywhere; only `Math.round` for digit-truncation.
- **Episode iteration uses insertion order** with explicit `reverse` flag (no implicit sort).
- **LRU eviction pops oldest insertion first**, then lex-tiebreak on `node_id` for stable test fixtures.
- **Arbitrator tiebreak is fully deterministic**: priorities, confidences, ages, then `slot_id` ASCII.
- **All Maps with iteration**: defense-in-depth against Map ordering hazards via stable iteration-then-sort.

## 7. INTEGRATION POINTS

| Engine                  | Integration                                                                                  |
|-------------------------|----------------------------------------------------------------------------------------------|
| `cognitive-graph`       | `trackGeneAsNode()` adds node tagged `gene:{id}`; bridge-feeding uses graph nodes as WM keys  |
| `meta-cognition`        | Auto-reflect on `REFLECTION`/`GOAL_FAILED`; bridge energy-trigger fires optional self-eval   |
| `workflow-engine`       | `recordWorkflowStage()` records workflow transitions as episodes with `workflow_id`           |
| `autonomous-execution`  | `recordGoalLifecycle()` records goal events as episodes with `goal_id`                        |
| `memory-engine`         | RESERVED — Cycle 14 (long-ter
