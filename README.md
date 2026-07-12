# Genesis GSPL AI Agent

The **GSPL Cognitive Engineering Operating System** — a 52-package TypeScript monorepo implementing a fully autonomous AI agent with a 7-stage cognitive cycle, multi-agent collaboration, formal Seed Expansion Calculus runtime, and a GSPL-native compiler pipeline.

---

## Overview

Genesis is a complete AI agent system built on the **Generative Seed Programming Language (GSPL)** paradigm. It combines:

- **Cognitive Agent Loop** — OBSERVE → REASON → PLAN → ACT → VERIFY → REFLECT → LEARN
- **Seed Expansion Calculus (SEC)** — formal rewriting system with invariant-gated transitions
- **GSPL Compiler** — parse → IR → SEC lowering → execution
- **Multi-Agent Organization** — 12 specialized agents with task negotiation and consensus reasoning
- **Tool Ecosystem** — pluggable capabilities with health checking
- **Continual Learning** — pattern discovery, heuristic evolution, experience replay

| Metric | Count |
|--------|-------|
| **Packages** | 52 |
| **Tests** | 938 (100% passing) |
| **Test files** | 42 |
| **TypeScript lines** | ~55,000 |
| **Node.js** | >= 20.0.0 |

---

## Quick Start

```bash
# Clone
git clone https://github.com/11vatedTech/genesis_GSPL_AI-agent.git
cd genesis_GSPL_AI-agent

# Install
pnpm install

# Build
pnpm build

# Run tests
pnpm test

# Check types
pnpm typecheck
```

---

## Architecture

### Core Cognitive Subsystem

| Package | Role |
|---------|------|
| `agent-loop` | **7-stage cognitive cycle** — the central nervous system |
| `cognitive-kernel` | Working memory, episodic memory, attention management |
| `cognitive-graph` | Typed knowledge graph with search and traversal |
| `cognitive-runtime` | Cognitive state management and execution context |

### GSPL Compiler & SEC Runtime

| Package | Role |
|---------|------|
| `gspl-compiler` | GSPL -> IR -> SEC Configuration lowering |
| `gspl-reasoning` | 12 reasoning primitives (alternative generation, counterfactuals, etc.) |
| `gspl-representation` | Universal serialization, diffing, merging, versioning, branching |
| `runtime-core` | Seed Expansion Calculus: activation, expansion, evolution, parallel rules |
| `dpo-engine` | Double-Pushout graph rewriting for SEC expansion phase |

### Reasoning & Planning

| Package | Role |
|---------|------|
| `reasoning-engine` | Hypothesis generation, evidence evaluation |
| `planning-engine` | Hierarchical task decomposition |
| `decision-engine` | ADR-style decision records with alternative evaluation |
| `meta-cognition` | Quality dimensions, self-critique, improvement goals |

### Execution & Tools

| Package | Role |
|---------|------|
| `engineering-executor` | Session management and pipeline execution |
| `workflow-engine` | State machine for engineering workflows |
| `tool-ecosystem` | Capability registry with health checking |
| `model-router` | Multi-model inference routing (local/Ollama first strategy) |

### Multi-Agent System

| Package | Role |
|---------|------|
| `multi-agent` | 12 specialized agents + coordinator + task negotiation + consensus |
| `event-sourcing` | Pub/sub event system with correlation IDs |
| `observability` | Logging, metrics, invariant violation tracking |

### Learning & Memory

| Package | Role |
|---------|------|
| `memory-engine` | Long-term engineering memory with query/retrieval |
| `continual-learning` | Experience replay, heuristic evolution, rule induction |
| `world-model-evolution` | Pattern discovery, abstraction generation |

### Security & Safety

| Package | Role |
|---------|------|
| `security-engine` | Permissions, audit logging, STRIDE threat modeling, vulnerability scanning |
| `validation-pipeline` | Compilation + test + lint validation cascade |

### Infrastructure

| Package | Role |
|---------|------|
| `cli` | 20+ CLI commands for interactive use |
| `gspl-agent` | Top-level orchestrator wiring 50+ engines |
| `core-types` | Shared types, UUID generation, utilities |

### Complete Package List (52)

```
agent-loop            architecture-engine   autonomous-execution
autonomous-goals      capability-engine      cli
cognitive-graph       cognitive-kernel       cognitive-runtime
continual-learning    core-types             decision-engine
dpo-engine            engineering-executor   engineering-physics
engineering-workspace event-sourcing         execution-history
genesis-v1            git-integration        graph-engine
gspl-agent            gspl-compiler          gspl-reasoning
gspl-representation   knowledge-graph        memory-engine
meta-cognition        model-router           multi-agent
multimodal-engine     observability          ollama-provider
persistence           planning-engine        plugin-host
production-infra      reality-engine         reasoning-engine
repository-intelligence research-engine      runtime-core
security-engine       simulation-engine      static-analysis
task-graph            tool-ecosystem         validation-pipeline
workflow-engine       workspace              world-model
world-model-evolution
```

---

## CLI Commands

```bash
genesis <command> [options]
```

### Project Management
| Command | Description |
|---------|-------------|
| `init --scaffold` | Initialize project + create sample `genesis.gspl` |
| `new <name>` | Init + scaffold + compile + SEC run in one step |
| `status`, `s` | Full health report across all engines |

### GSPL Pipeline
| Command | Description |
|---------|-------------|
| `compile -f <file>.gspl` | Compile GSPL source to IR |
| `sec run -f <file>.gspl` | Run SEC maximal steps |
| `sec trace -f <file>.gspl` | Show transition trace |
| `sec lower -f <file>.gspl` | Show SEC Configuration |
| `check -f <file>.gspl` | Type-check GSPL source |
| `fmt -f <file>.gspl` | Format GSPL source |
| `tokenize` | Tokenize GSPL source |

### Agent Operations
| Command | Description |
|---------|-------------|
| `agent run <objective>` | Single 7-stage cognitive cycle |
| `agent run --continuous --max N` | Multi-iteration autonomous loop |
| `agent stats` | Agent loop statistics |
| `agent dashboard` | Agent loop dashboard |
| `dashboard`, `db` | Executive dashboard |

### Multi-Agent
| Command | Description |
|---------|-------------|
| `agents`, `ag` | Multi-agent organization view |

---

## Development

### Prerequisites
- **Node.js** >= 20.0.0
- **pnpm** (workspace manager)
- **Ollama** (optional — for local model inference; not required for tests)

### Setup
```bash
pnpm install          # Install all workspace dependencies
pnpm build            # TypeScript compilation across all packages
```

### Running Tests

```bash
# Full suite (938 tests)
pnpm test

# Specific cycles
npx vitest run tests/cycle17-agent-e2e.test.ts
npx vitest run tests/cycle21-error-resilience.test.ts

# Watch mode
pnpm test:watch
```

### Type Checking
```bash
pnpm typecheck        # Full project
tsc -b packages/agent-loop --force  # Single package
```

---

## Test Architecture

Tests are organized cyclically (cycles 4-23) and in phases (2-20), each building on previous layers:

```
Phase Tests:  phase2 (engines) -> phase4 (quality) -> phase15-20 (compiler/SEC)
Cycle Tests:  cycle4 (SEC) -> cycle6 (codegen) -> ... -> cycle23 (representation + security + CLI)
```

### Key Test Files
| Test | Coverage |
|------|----------|
| `cycle17-agent-e2e.test.ts` | Core 7-stage agent loop with all 17 dependencies |
| `cycle20-e2e-scenario.test.ts` | Full REST API scenario: GSPL -> SEC -> Agent -> Multi-Agent |
| `cycle20-concurrent-agents.test.ts` | 10 agents x 10 iterations = 100 concurrent operations |
| `cycle21-error-resilience.test.ts` | 25 tests: failure recovery, graceful degradation, error propagation |
| `cycle22-real-io.test.ts` | Real file system operations: write, compile, lower, run |
| `cycle23-gspl-representation.test.ts` | Serialization, diffing, merging, versioning |
| `cycle23-security-engine.test.ts` | Permissions, STRIDE modeling, vulnerability scanning |

---

## GSPL Language

GSPL (Generative Seed Programming Language) uses seeds, genes, and invariants:

```gspl
seed AutonomousEngineer {
  capability: CodeGenerator,
  goal: ArchitectureDesig
