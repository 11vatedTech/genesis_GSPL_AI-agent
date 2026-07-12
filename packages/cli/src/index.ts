/**
 * GSPL CLI — GENESIS V1 COMMAND LINE INTERFACE (PHASE 13 HARDENED)
 * =================================================================
 * Production CLI for the Cognitive Engineering OS. Now uses the full
 * GSPLAgent (50+ engines) instead of the old GSPLRuntime (24 engines).
 *
 * Commands:
 *   status, s         — Full health report across all engines
 *   workspace, ws     — Manage engineering workspaces
 *   analyze <repo>    — Deep repository analysis
 *   knowledge, k      — Knowledge graph search
 *   sim [domain]      — Simulation
 *   goals, g          — Autonomous goal detection
 *   dashboard, db     — Executive dashboard
 *   health, h         — Health check + self-test + engineering physics
 *   metrics <name>    — Metric trends
 *   evolution [type]  — Evolution timeline
 *   agents, ag        — Multi-agent organization
 *   agent, al         — Run the 7-stage cognitive agent loop
 *   v1                — Genesis V1 continuous operations
 *   plugin, p         — Plugin management
 *   init, setup       — Initialize Genesis project
 *   help              — This help
 */
import { createGSPLAgent, type GSPLAgent } from '@genesis/gspl-agent';
import { GsplCompilerEngine, lowerToSEC } from '@genesis/gspl-compiler';
import { runMaximalStep, NullInvariantHost } from '@genesis/runtime-core';
import type { TraceSummary } from '@genesis/runtime-core';
import * as fs from 'fs';

let agent: GSPLAgent;

/** Read GSPL source from --file/-f flag or from remaining args */
function getSource(args: string[]): string | null {
  const fileIdx = args.findIndex(a => a === '--file' || a === '-f');
  if (fileIdx !== -1 && args[fileIdx + 1]) {
    const path = args[fileIdx + 1]!;
    if (!fs.existsSync(path)) {
      console.error(`File not found: ${path}`);
      return null;
    }
    return fs.readFileSync(path, 'utf-8');
  }
  // Also check if first arg after command is a .gspl file
  for (let i = 0; i < args.length; i++) {
    if (args[i]!.endsWith('.gspl') && fs.existsSync(args[i]!)) {
      return fs.readFileSync(args[i]!, 'utf-8');
    }
  }
  return args.join(' ').trim() || null;
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] ?? 'help';
  if (command === 'help' || command === '--help' || command === '-h') { showHelp(); return; }

  try {
    agent = await createGSPLAgent({ autonomous: false });
    switch (command) {
      // ── Status ──
      case 'status': case 's': {
        console.log(JSON.stringify(agent.getStats(), null, 2));
        break;
      }

      // ── Workspace ──
      case 'workspace': case 'ws': {
        const sub = args[1];
        if (sub === 'create' || sub === 'new') {
          const name = args[2] ?? 'default';
          const ws = agent.createWorkspace({
            repo_url: '.', repo_name: name, repo_path: '.',
            main_branch: 'main', language: 'typescript',
          });
          console.log(`Workspace created: ${ws.workspace_id}`);
        } else if (sub === 'list') {
          const stats = agent.getWorkspaceStats();
          console.log(`Workspaces: ${stats.total_workspaces}, Active: ${stats.active_sessions}, Completed: ${stats.completed_sessions}`);
        } else if (sub === 'render' && args[2]) {
          console.log(agent.renderWorkspace(args[2]));
        } else {
          const stats = agent.getWorkspaceStats();
          console.log(`Workspaces: ${stats.total_workspaces} | Active sessions: ${stats.active_sessions}`);
        }
        break;
      }

      // ── Analyze ──
      case 'analyze': case 'a': {
        const repo = args[1];
        if (!repo) { console.log('Usage: genesis analyze <repo-name> [repo-url]'); break; }
        const url = args[2] ?? `https://github.com/example/${repo}`;
        const report = await agent.analyzeRepository(repo, url, [{
          name: repo, path: '.', exports: [], imports: [],
          responsibility: 'Entry point', consumers: [], providers: [],
          cohesion_estimate: 0.7, coupling_estimate: 0.3,
          symbols: [{ name: 'main', kind: 'function' }],
        }]);
        console.log(report);
        break;
      }

      // ── Knowledge ──
      case 'knowledge': case 'k': {
        if (args[1] === 'search' && args[2]) {
          const ctx = agent.getSharedContext();
          console.log(`Shared Context: ${ctx.memories} memories, ${ctx.artifacts} artifacts`);
        } else {
          const stats = agent.getStats();
          console.log(`Knowledge: ${(stats.runtime as Record<string, unknown>).cognitive_graph ?? 'N/A'}`);
        }
        break;
      }

      // ── Goals ──
      case 'goals': case 'g': {
        const queue = agent.getQueue();
        console.log(`Goal Queue: ${queue.length} goals`);
        for (const g of queue.slice(0, 10)) {
          console.log(`  [${g.status}] ${g.title} (priority: ${g.priority})`);
        }
        break;
      }

      // ── Dashboard ──
      case 'dashboard': case 'db': {
        console.log(agent.renderDashboard());
        break;
      }

      // ── Health ──
      case 'health': case 'h': {
        const stats = agent.getStats();
        const state = agent.getState();
        console.log(`\n══ Genesis V1 Health Report ══`);
        console.log(`Status: ${state.status} | Sessions: ${state.completed_sessions}`);
        console.log(`Uptime: ${Math.round(state.uptime_ms / 1000)}s | Inferences: ${state.total_inferences}`);
        console.log(`Memories: ${state.total_memories}`);

        const rt = stats.runtime as Record<string, unknown>;
        const es = rt?.events as Record<string, unknown> ?? {};
        console.log(`Events: ${es.total_events ?? 'N/A'}`);

        const gv1 = rt?.genesis_v1 as Record<string, unknown> ?? {};
        console.log(`Genesis V1: ${JSON.stringify(gv1).slice(0, 200)}`);
        break;
      }

      // ── Agents ──
      case 'agents': case 'ag': {
        console.log(agent.renderOrganization());
        break;
      }

      // ── Agent Loop ──
      case 'agent': case 'al': {
        const sub = args[1];
        if (sub === 'run') {
          const objective = args.slice(2).join(' ');
          if (!objective) { console.log('Usage: genesis agent run <objective> [--max N] [--continuous]'); break; }
          const maxIdx = args.indexOf('--max');
          const maxIter = maxIdx !== -1 ? parseInt(args[maxIdx + 1] ?? '3', 10) : 3;
          const continuous = args.includes('--continuous');

          if (continuous) {
            console.log(`Running agent loop continuously for "${objective}" (max ${maxIter})...`);
            const results = await agent.runAgentLoopContinuous(objective, maxIter);
            for (const it of results) {
              const status = it.status === 'completed' ? 'OK' : 'FAIL';
              console.log(`  #${it.sequence} ${status} conf=${it.metrics.overall_confidence} stages=${Object.keys(it.metrics.stage_durations_ticks).join(',') || 'none'}`);
            }
          } else {
            console.log(`Running agent loop iteration for "${objective}"...`);
            const result = await agent.runAgentLoop(objective);
            console.log(`Iteration #${result.sequence}: ${result.status} — confidence=${result.metrics.overall_confidence}`);
            if (result.reasoning) {
              console.log(`  Reason: ${result.reasoning.primitives_used.length} primitives, ${result.reasoning.hypotheses.length} hypotheses`);
            }
            if (result.plan) {
              console.log(`  Plan: ${result.plan.steps.length} steps, risk=${result.plan.risk_level}`);
            }
            if (result.action) {
              console.log(`  Action: ${result.action.success ? 'success' : 'failed'}, ${result.action.artifacts.length} artifacts`);
            }
            if (result.verification) {
              console.log(`  Verify: ${result.verification.overall_score}/100 (${result.verification.passed ? 'PASS' : 'FAIL'})`);
            }
            if (result.reflection) {
              console.log(`  Reflect: ${result.reflection.episodes_recorded} episodes, ${result.reflection.lessons.length} lessons`);
            }
            if (result.learning) {
              console.log(`  Learn: ${result.learning.patterns_discovered} patterns, ${result.learning.improvement_goals_created} goals`);
            }
          }
        } else if (sub === 'stats') {
          const stats = agent.getAgentLoopStats();
          console.log(`Agent Loop: ${stats.completed_iterations} completed, ${stats.failed_iterations} failed`);
          console.log(`  Inferences: ${stats.total_inferences} | Tool calls: ${stats.total_tool_calls}`);
          console.log(`  Memories: ${stats.total_memories_stored} | Patterns: ${stats.total_patterns_discovered}`);
          console.log(`  Avg confidence: ${stats.avg_confidence} | Consecutive failures: ${stats.consecutive_failures}`);
        } else if (sub === 'dashboard') {
          console.log(agent.renderAgentLoopDashboard());
        } else {
          console.log('Usage: genesis agent [run <objective>|stats|dashboard]');
          console.log('  run <objective>     Run a single 7-stage cognitive cycle');
          console.log('    --max N           Max iterations (continuous mode, default 3)');
          console.log('    --continuous      Run continuously up to --max iterations');
          console.log('  stats               Show agent loop statistics');
          console.log('  dashboard           Render agent loop dashboard');
        }
        break;
      }

      // ── Genesis V1 ──
      case 'v1': {
        const sub = args[1];
        if (sub === 'start') {
          agent.startContinuousOperation();
          console.log('Continuous operation started');
        } else if (sub === 'stop') {
          agent.stopContinuousOperation();
          console.log('Continuous operation stopped');
        } else if (sub === 'health') {
          console.log(JSON.stringify(agent.getOperationHealth(), null, 2));
        } else if (sub === 'learning') {
          console.log(JSON.stringify(agent.deriveOrganizationalLearning(), null, 2));
        } else if (sub === 'backlog') {
          const items = agent.refreshBacklog();
          console.log(`Backlog: ${items.length} items`);
          for (const item of items.slice(0, 10)) {
            console.log(`  [${item.priority}] ${item.title} — ${item.source}`);
          }
        } else if (sub === 'dashboard') {
          console.log(agent.renderDashboard());
        } else {
          console.log('Usage: genesis v1 [start|stop|health|learning|backlog|dashboard]');
        }
        break;
      }

      // ── Init ──
      case 'init': case 'setup': {
        const scaffold = args.includes('--scaffold') || args.includes('-s');
        console.log('Initializing Genesis V1...');
        const ws = agent.createWorkspace({
          repo_url: '.', repo_name: 'genesis-project', repo_path: '.',
          main_branch: 'main', language: 'typescript',
        });
        console.log(`Workspace: ${ws.workspace_id}`);

        if (scaffold) {
          const scaffoldPath = args.includes('--output') || args.includes('-o')
            ? (args[args.indexOf('--output') !== -1 ? args.indexOf('--output') + 1 : args.indexOf('-o') + 1] ?? 'genesis.gspl')
            : 'genesis.gspl';

          if (fs.existsSync(scaffoldPath)) {
            console.log(`File already exists: ${scaffoldPath} — skipping scaffold`);
            console.log(`Tip: Delete or rename the existing file first, or use --output <path>`);
          } else {
          const scaffoldContent = `// Genesis GSPL Agent — Sample Seed + Gene + Invariant
// ========================================================

seed AutonomousEngineer {
  capability: CodeGenerator,
  goal: ArchitectureDesigner,
}

gene capability CodeGenerator {
  language: string,
  target: string,
  dependencies: [ModelRouter, ValidationPipeline],
  invariant SafeGeneration {
    check: true,
    severity: error,
    message: "Generator must produce safe output"
  },
}

gene goal ArchitectureDesigner {
  patterns: [string],
  max_depth: number,
  auto_approve: boolean,
  invariant DesignReview {
    check: max_depth > 0,
    severity: warning,
    message: "Design depth must be positive"
  },
}

invariant GlobalSafety {
  check: true,
  severity: error,
  message: "Global safety invariant — always active"
}
`;
          fs.writeFileSync(scaffoldPath, scaffoldContent, 'utf-8');
          console.log(`Scaffold created: ${scaffoldPath}`);
          console.log('  seed  — AutonomousEngineer');
          console.log('  gene  — CodeGenerator (capability) + SafeGeneration invariant');
          console.log('  gene  — ArchitectureDesigner (goal) + DesignReview invariant');
          console.log('  invariant — GlobalSafety (error severity)');
          console.log('');
          console.log('Next: genesis compile genesis.gspl');
          console.log('      genesis sec run --file genesis.gspl');
          }
        } else {
          console.log(`Ready: ${ws.workspace_id}. Run "genesis status"`);
          console.log('Tip: Use --scaffold to create a sample genesis.gspl file');
        }
        break;
      }

      // ── New (one-step: init + scaffold + compile + SEC run) ──
      case 'new': case 'n': {
        const projectName = args[1] ?? 'genesis-project';
        console.log(`Creating project: ${projectName}`);

        // 1. Init workspace
        const ws = agent.createWorkspace({
          repo_url: '.', repo_name: projectName, repo_path: '.',
          main_branch: 'main', language: 'typescript',
        });
        console.log(`Workspace: ${ws.workspace_id}`);

        // 2. Scaffold
        const scaffoldPath = args.includes('--output') || args.includes('-o')
          ? (args[args.indexOf('--output') !== -1 ? args.indexOf('--output') + 1 : args.indexOf('-o') + 1] ?? `${projectName}.gspl`)
          : `${projectName}.gspl`;

        if (fs.existsSync(scaffoldPath)) {
          console.log(`File already exists: ${scaffoldPath} — aborting`);
          console.log(`Tip: Delete or rename the existing file first, or use --output <path>`);
          break;
        }

        const scaffoldContent = `// Genesis GSPL Agent — ${projectName}
// ========================================================

seed AutonomousEngineer {
  capability: CodeGenerator,
  goal: ArchitectureDesigner,
}

gene capability CodeGenerator {
  language: string,
  target: string,
  dependencies: [ModelRouter, ValidationPipeline],
  invariant SafeGeneration {
    check: true,
    severity: error,
    message: "Generator must produce safe output"
  },
}

gene goal ArchitectureDesigner {
  patterns: [string],
  max_depth: number,
  auto_approve: boolean,
  invariant DesignReview {
    check: max_depth > 0,
    severity: warning,
    message: "Design depth must be positive"
  },
}

invariant GlobalSafety {
  check: true,
  severity: error,
  message: "Global safety invariant — always active"
}
`;
        fs.writeFileSync(scaffoldPath, scaffoldContent, 'utf-8');
        console.log(`Scaffold: ${scaffoldPath}`);

        // 3. Compile
        const engine = new GsplCompilerEngine();
        const compResult = engine.compileSource(scaffoldContent, scaffoldPath);

        if (compResult.errors.length > 0) {
          console.error(`Compilation FAILED: ${compResult.errors.length} error(s)`);
          for (const e of compResult.errors) {
            console.error(`  ${(e as { message: string }).message}`);
          }
          console.log(`Scaffold file created but has errors: ${scaffoldPath}`);
          break;
        }
        console.log(`Compile: OK (${Object.keys(compResult.ir!.globalSymbols).length} symbols)`);

        // 4. Lower to SEC
        if (!compResult.ir) {
          console.error('Compilation produced no IR — aborting SEC run');
          break;
        }
        const config = lowerToSEC(compResult.ir);
        console.log(`SEC: ${config.genes.size} genes, ${config.graph.nodes.size} nodes`);

        // 5. Run one maximal step
        const host = new NullInvariantHost();
        const step = runMaximalStep(config, { host, evolutions: [] });

        if (!step.ok) {
          console.error(`SEC step FAILED: ${step.errors.map((e: { reason: string }) => e.reason).join(', ')}`);
          break;
        }

        const geneStates = [...step.configuration.genes.values()]
          .map(g => `${g.gene_type}:${g.state}`).join(', ');
        console.log(`Step 1: OK — gen=${step.configuration.generation} — ${geneStates || 'no genes'}`);
        console.log(step.terminal ? 'Terminal reached.' : `Ready for more steps. Try: genesis sec run --file ${scaffoldPath}`);
        break;
      }

      // ── Engineer ──
      case 'engineer': case 'e': {
        const objective = args.slice(1).join(' ');
        if (!objective) { console.log('Usage: genesis engineer <objective>'); break; }
        console.log(`Engineering: "${objective}"`);
        const session = await agent.engineer(objective);
        console.log(`Session: ${session.session_id} — Status: ${session.status}`);
        break;
      }

      // ── GSPL Compiler ──
      case 'compile': case 'c': {
        const src = getSource(args.slice(1));
        if (!src) { console.log('Usage: genesis compile <gspl-source> | --file <path> | file.gspl'); break; }
        const result = agent.compileGspl(src);
        if (result.errors.length > 0) {
          console.log('Parse errors:');
          for (const e of result.errors) console.log(`  ${(e as { message: string }).message}`);
        } else {
          console.log(JSON.stringify(result.ir, null, 2));
          console.log(`\nWarnings: ${result.warnings.length}`);
        }
        break;
      }

      // ── SEC Runtime ──
      case 'sec': {
        const sub = args[1];
        const src = getSource(args.slice(2));
        if (!src) { console.log('Usage: genesis sec [run|trace|lower] --file <path> | file.gspl'); break; }

        const engine = new GsplCompilerEngine();
        const compResult = engine.compileSource(src);

        if (compResult.errors.length > 0 || !compResult.ir) {
          console.log('Compilation failed:');
          for (const e of compResult.errors) console.log(`  ${(e as { message: string }).message}`);
          break;
        }

        const config = lowerToSEC(compResult.ir);
        const host = new NullInvariantHost();

        if (sub === 'run') {
          const maxSteps = parseInt(args[2] ?? '10', 10) || 10;
          console.log(`Running ${maxSteps} maximal steps...`);
          let current = config;
          let totalSteps = 0;

          for (let i = 0; i < maxSteps; i++) {
            const result = runMaximalStep(current, { host, evolutions: [] });
            totalSteps++;
            if (!result.ok) {
              console.log(`Step ${i + 1}: FAILED — ${result.errors.map((e: { reason: string }) => e.reason).join(', ')}`);
              break;
            }
            const geneStates = [...result.configuration.genes.values()]
              .map(g => `${g.gene_type}:${g.state}`).join(', ');
            console.log(`Step ${i + 1}: OK — gen=${result.configuration.generation} — ${geneStates || 'no genes'}`);
            if (result.terminal) {
              console.log(`Terminal after ${i + 1} steps`);
              break;
            }
            current = result.configuration;
          }
          console.log(`Done: ${totalSteps} steps`);
        } else if (sub === 'trace') {
          console.log(`Running maximal step for trace...`);
          const result = runMaximalStep(config, { host, evolutions: [] });
          const transitions = result.transitions;
          console.log(`\nTrace (${transitions.length} transitions):`);
          for (const t of transitions) {
            console.log(`  ${t.rule.padEnd(15)} ${t.iteration}  gen=${t.after.generation}  energy=${t.after.omega.energy_remaining.toFixed(1)}`);
          }
          const genes = [...result.configuration.genes.values()];
          console.log(`\nGenes (${genes.length}):`);
          for (const g of genes) {
            console.log(`  ${g.id.slice(0, 12)}... ${g.gene_type.padEnd(20)} ${g.state.padEnd(10)} prio=${g.priority}`);
          }
          console.log(`\nConfig: entities=${config.graph.nodes.size} edges=${config.graph.edges.size} genes=${config.genes.size} terminal=${result.terminal}`);
        } else if (sub === 'lower') {
          console.log(JSON.stringify({
            nodes: config.graph.nodes.size,
            edges: config.graph.edges.size,
            genes: config.genes.size,
            gene_types: [...config.genes.values()].map(g => g.gene_type),
            omega: config.omega,
            xi: config.xi,
          }, null, 2));
        } else {
          console.log('Usage: genesis sec [run|trace|lower] --file <path> | file.gspl');
        }
        break;
      }

      case 'check': {
        const src = getSource(args.slice(1));
        if (!src) { console.log('Usage: genesis check --file <path> | file.gspl | <gspl-source>'); break; }
        const result = agent.compileGspl(src);
        if (result.errors.length === 0) {
          console.log('OK — No errors');
        } else {
          for (const e of result.errors) console.log(`ERROR: ${(e as { message: string }).message}`);
        }
        for (const w of result.warnings) console.log(`WARN: ${w.message}`);
        break;
      }

      case 'fmt': case 'format': {
        const src = getSource(args.slice(1));
        if (!src) { console.log('Usage: genesis fmt --file <path> | file.gspl | <gspl-source>'); break; }
        console.log(agent.formatGspl(src));
        break;
      }

      case 'doc': case 'docs': {
        const src = getSource(args.slice(1));
        if (!src) { console.log('Usage: genesis doc --file <path> | file.gspl | <gspl-source>'); break; }
        console.log(agent.generateGsplDocs(src));
        break;
      }

      case 'graph': case 'gv': {
        const src = getSource(args.slice(1));
        if (!src) { console.log('Usage: genesis graph --file <path> | file.gspl | <gspl-source>'); break; }
        console.log(JSON.stringify(agent.generateGsplGraph(src), null, 2));
        break;
      }

      case 'tokenize': case 'tok': {
        const src = getSource(args.slice(1));
        if (!src) { console.log('Usage: genesis tokenize --file <path> | file.gspl | <gspl-source>'); break; }
        const tokens = agent.tokenizeGspl(src);
        for (const t of (tokens as { kind: string; text: string }[])) {
          console.log(`  ${t.kind.padEnd(18)} ${t.text}`);
        }
        break;
      }

      case 'roundtrip': case 'rt': {
        const src = getSource(args.slice(1));
        if (!src) { console.log('Usage: genesis roundtrip --file <path> | file.gspl | <gspl-source>'); break; }
        const rt = agent.roundTripGspl(src) as { source: string; formatted: string; identical: boolean; reparseErrors: { message: string }[] };
        console.log(`Original:  ${rt.source}`);
        console.log(`Formatted: ${rt.formatted}`);
        console.log(`Identical: ${rt.identical}`);
        if (rt.reparseErrors.length > 0) {
          console.log(`Reparse errors: ${rt.reparseErrors.length}`);
          for (const e of rt.reparseErrors) console.log(`  ${e.message}`);
        }
        break;
      }

      default: console.log(`Unknown: ${command}`); showHelp();
    }
    await agent.shutdown();
  } catch (e) { console.error('Error:', e instanceof Error ? e.message : String(e)); process.exit(1); }
}

function showHelp() {
  console.log(`
GENESIS V1 — Cognitive Engineering OS

  genesis <command> [options]

  status, s         Full health report
  workspace, ws     Manage engineering workspaces
    create <name>   Create workspace
    list            List workspaces
    render <id>     Render workspace
  analyze <repo>    Deep repository analysis
  goals, g          Goal queue
  dashboard, db     Executive dashboard (V1.10)
  health, h         Health + stats
  agents, ag        Multi-agent organization (12 agents)
  agent, al         Run 7-stage cognitive agent loop (STAGE 16)
    run <objective>   Run a single cognitive cycle
    start           Start continuous operation
    stop            Stop continuous operation
    health          Operation health
    learning        Organizational learning
    backlog         Autonomous backlog
    dashboard       Executive dashboard
  engineer <obj>    Run autonomous engineering pipeline
  init, setup       Initialize project (--scaffold creates genesis.gspl)
  new, n            Init + scaffold + compile + SEC run in one workflow
    <name>          Project name (default: genesis-project)
  compile, c        Compile GSPL source (--file path | file.gspl | inline)
  check             Type-check GSPL source (--file path | file.gspl | inline)
  fmt, format       Format GSPL source (--file path | file.gspl | inline)
  doc, docs         Generate GSPL docs (--file path | file.gspl | inline)
  graph, gv         Export GSPL graph (--file path | file.gspl | inline)
  tokenize,tok      Tokenize GSPL source (--file path | file.gspl | inline)
  roundtrip,rt      Parse → format → reparse (--file path | file.gspl | inline)
  help              This help
`);
}

main().catch(console.error);
