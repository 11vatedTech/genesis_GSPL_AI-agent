/**
 * GSPL MODULE SYSTEM — Phase 17 (IR-BASED LINKING)
 * =================================================
 * Each .gspl file compiles to its own IR. Per-file IRs are then
 * merged into a project-level IR with proper namespacing and
 * cross-module import/export linking.
 */

import * as fs from 'fs';
import * as path from 'path';
import { generateUUID } from '@genesis/core-types';
import { GsplParser } from './parser';
import {
  GsplCompilerEngine,
  type GsplIR,
  type IRModule,
  type IRSymbol,
  type IRType,
  type GraphData,
  type CompilerDiagnostic,
} from './index';
import type { Program } from './ast';
import type { GsplParseError } from './parser';

// ═══════════════ TYPES ═══════════════

export interface ResolvedModule {
  absolutePath: string;
  source: string;
  program: Program;
  dependencies: string[]; // absolute paths of imports
  compiledIR: GsplIR | null;
}

export interface ProjectCompilation {
  projectRoot: string;
  entryFile: string;
  modules: Map<string, ResolvedModule>;
  order: string[]; // relative paths in topological order
  ir: GsplIR | null; // merged project IR
  errors: (GsplParseError | CompilerDiagnostic)[];
  warnings: CompilerDiagnostic[];
  graphData: GraphData;
}

// ═══════════════ MODULE RESOLVER ═══════════════

export class GsplModuleResolver {
  private parser = new GsplParser();
  private engine = new GsplCompilerEngine();
  private moduleCache = new Map<string, ResolvedModule>();
  private visited = new Set<string>();
  private perFileErrors = new Map<string, (GsplParseError | CompilerDiagnostic)[]>();

  /** Resolve a .gspl file and all its imports, returning per-file IRs (not merged) */
  resolve(filePath: string, projectRoot?: string): ProjectCompilation {
    const root = projectRoot ?? path.dirname(filePath);
    const absolute = path.resolve(filePath);

    this.moduleCache.clear();
    this.visited.clear();
    this.perFileErrors.clear();

    // Phase 1: Recursive resolution + per-file compilation
    this.resolveRecursive(absolute, root);

    const order = this.topologicalSort();
    const errors: (GsplParseError | CompilerDiagnostic)[] = [];
    const warnings: CompilerDiagnostic[] = [];
    const allNodes: GraphData['nodes'] = [];
    const allEdges: GraphData['edges'] = [];

    // Collect per-file errors and diagnostics
    for (const modPath of order) {
      const mod = this.moduleCache.get(modPath);
      if (!mod) continue;
      const relPath = path.relative(root, modPath);
      allNodes.push({ id: relPath, label: path.basename(modPath), kind: 'module' });

      // Collect per-file compile errors
      const pfErrors = this.perFileErrors.get(modPath);
      if (pfErrors) errors.push(...pfErrors);

      if (mod.compiledIR) {
        warnings.push(...mod.compiledIR.diagnostics);
      }

      for (const depPath of mod.dependencies) {
        allEdges.push({ from: relPath, to: path.relative(root, depPath), label: 'imports' });
      }
    }

    // Phase 2: Merge per-file IRs into project IR with cross-module linking
    const mergedIR = this.mergeIRs(order, root);

    return {
      projectRoot: root, entryFile: absolute,
      modules: new Map(this.moduleCache),
      order: order.map(p => path.relative(root, p)),
      ir: mergedIR, errors, warnings,
      graphData: { nodes: allNodes, edges: allEdges },
    };
  }

  /** Resolve + merge IRs (alias for resolve with IR merging always on) */
  compileProject(filePath: string, projectRoot?: string): ProjectCompilation {
    return this.resolve(filePath, projectRoot);
  }

  // ═══════════════ RECURSIVE RESOLUTION ═══════════════

  private resolveRecursive(filePath: string, projectRoot: string): void {
    const absolute = path.resolve(filePath);
    if (this.visited.has(absolute)) return;
    this.visited.add(absolute);

    if (!fs.existsSync(absolute)) {
      console.error(`Module not found: ${absolute}`);
      return;
    }

    const source = fs.readFileSync(absolute, 'utf-8');
    const relPath = path.relative(projectRoot, absolute);

    // Parse
    const { program, errors: parseErrors } = this.parser.parse(source, absolute);

    // Compile to IR (per-file)
    const compileResult = this.engine.compileSource(source, relPath);
    const compiledIR = compileResult.ir;

    // Collect parse + compile errors (preserving original types)
    const allErrors: (GsplParseError | CompilerDiagnostic)[] = [
      ...parseErrors,
      ...compileResult.errors,
    ];

    if (parseErrors.length > 0) {
      console.error(`Parse errors in ${relPath}:`);
      for (const e of parseErrors) console.error(`  ${e.message}`);
    }

    const deps = this.extractImportPaths(program, absolute, projectRoot);

    this.moduleCache.set(absolute, {
      absolutePath: absolute,
      source,
      program,
      dependencies: deps,
      compiledIR,
    });

    // Store errors on a side map for collection later
    this.perFileErrors.set(absolute, allErrors);

    // Recurse into dependencies
    for (const depPath of deps) {
      this.resolveRecursive(depPath, projectRoot);
    }
  }

  private extractImportPaths(program: Program, currentFile: string, projectRoot: string): string[] {
    const paths: string[] = [];
    for (const imp of program.imports) {
      const mp = imp.modulePath;
      if (mp.startsWith('.')) {
        let r = path.resolve(path.dirname(currentFile), mp);
        if (!r.endsWith('.gspl')) r += '.gspl';
        if (fs.existsSync(r)) paths.push(r);
      } else if (mp.startsWith('@')) {
        // Package import: look in packages/*/
        const pkgParts = mp.replace('@', '').split('/');
        const pkgDir = path.resolve(projectRoot, 'packages', pkgParts[0]!);
        if (fs.existsSync(pkgDir)) {
          const idxFile = path.join(pkgDir, 'index.gspl');
          if (fs.existsSync(idxFile)) paths.push(idxFile);
        }
      }
    }
    return paths;
  }

  // ═══════════════ IR MERGING ═══════════════

  private mergeIRs(order: string[], projectRoot: string): GsplIR | null {
    if (order.length === 0) return null;

    // Build namespace + module ID maps
    const namespaceMap = new Map<string, string>();
    const moduleIdMap = new Map<string, string>();
    for (const modPath of order) {
      const rel = path.relative(projectRoot, modPath);
      namespaceMap.set(modPath, rel.replace(/\.gspl$/, '').replace(/[\\/]/g, '/') + '/');
      moduleIdMap.set(modPath, `mod_${generateUUID()}`);
    }

    // Build per-provider symbol name → namespaced-name lookup
    // Key: provider abs path, Value: Map<originalName, namespacedName>
    const providerExports = new Map<string, Map<string, string>>();
    for (const modPath of order) {
      const mod = this.moduleCache.get(modPath);
      if (!mod?.compiledIR) continue;
      const nsPrefix = namespaceMap.get(modPath) ?? '';
      const exports = new Map<string, string>();
      for (const sym of Object.values(mod.compiledIR.globalSymbols)) {
        exports.set(sym.name, nsPrefix ? `${nsPrefix}${sym.name}` : sym.name);
      }
      providerExports.set(modPath, exports);
    }

    const mergedIR: GsplIR = {
      ir_id: `ir_${generateUUID()}`,
      source_file: 'project.gspl',
      version: 1,
      modules: [],
      globalSymbols: {},
      diagnostics: [],
      compiled_at: new Date().toISOString(),
    };

    // Process each module in topological order
    for (const modPath of order) {
      const mod = this.moduleCache.get(modPath);
      if (!mod?.compiledIR) continue;

      const relPath = path.relative(projectRoot, modPath);
      const nsPrefix = namespaceMap.get(modPath) ?? '';
      const moduleId = moduleIdMap.get(modPath)!;
      const ownExports = providerExports.get(modPath);

      // Build cross-module resolution map for THIS consumer:
      // only from its actual import dependencies
      const depNameMap = new Map<string, string>();
      for (const depPath of mod.dependencies) {
        const depExports = providerExports.get(depPath);
        if (depExports) {
          for (const [orig, ns] of depExports) depNameMap.set(orig, ns);
        }
      }

      const irModule: IRModule = {
        module_id: moduleId,
        name: relPath,
        declarations: [],
        imports: mod.dependencies.map(d => path.relative(projectRoot, d)),
        exports: [],
      };

      // Copy and namespace symbols with cross-module reference resolution
      for (const [symId, sym] of Object.entries(mod.compiledIR.globalSymbols)) {
        // Resolve cross-module type reference: remap only if this symbol's
        // type name matches a dependency's export AND is not a local symbol
        let resolvedName = sym.type.name;
        const depName = depNameMap.get(sym.type.name);
        const isLocal = ownExports?.has(sym.type.name);
        if (depName && !isLocal) {
          resolvedName = depName;
        }

        const namespaced: IRSymbol = {
          ...JSON.parse(JSON.stringify(sym)),
          symbol_id: `${moduleId}_${symId}`,
          name: nsPrefix ? `${nsPrefix}${sym.name}` : sym.name,
          type: { ...sym.type, name: resolvedName },
          modifiers: [...sym.modifiers, `module:${relPath}`],
          children: sym.children.map(cid => `${moduleId}_${cid}`),
        };

        mergedIR.globalSymbols[namespaced.symbol_id] = namespaced;
        irModule.declarations.push(namespaced.symbol_id);
        irModule.exports.push(namespaced.symbol_id);
      }

      mergedIR.modules.push(irModule);
    }

    return mergedIR;
  }

  // ═══════════════ TOPOLOGICAL SORT ═══════════════

  private topologicalSort(): string[] {
    const sorted: string[] = [];
    const temp = new Set<string>();
    const perm = new Set<string>();

    const visit = (node: string): void => {
      if (perm.has(node)) return;
      if (temp.has(node)) return; // circular dep, skip
      temp.add(node);
      const mod = this.moduleCache.get(node);
      if (mod) {
        for (const dep of mod.dependencies) visit(dep);
      }
      temp.delete(node);
      perm.add(node);
      sorted.unshift(node);
    };

    for (const n of this.moduleCache.keys()) visit(n);
    return sorted;
  }

  getModuleCount(): number { return this.moduleCache.size; }
  getModuleCache(): Map<string, ResolvedModule> { return new Map(this.moduleCache); }
}

// ═══════════════ FILE WATCHER ═══════════════

export interface WatchEvent { type: 'added' | 'changed' | 'removed'; filePath: string; timestamp: number; }
export type WatchCallback = (event: WatchEvent) => void;

export class GsplFileWatcher {
  private watchers = new Map<string, fs.FSWatcher>();
  private callbacks: WatchCallback[] = [];

  watch(dirPath: string): void {
    const absolute = path.resolve(dirPath);
    if (this.watchers.has(absolute) || !fs.existsSync(absolute)) return;
    const w = fs.watch(absolute, { recursive: true }, (et, fn) => {
      if (!fn || !fn.endsWith('.gspl')) return;
      const fp = path.join(absolute, fn);
      const event: WatchEvent = {
        type: et === 'rename' && !fs.existsSync(fp) ? 'removed' : et === 'rename' ? 'added' : 'changed',
        filePath: fp,
        timestamp: Date.now(),
      };
      for (const cb of this.callbacks) cb(event);
    });
    this.watchers.set(absolute, w);
  }

  unwatch(dirPath: string): void {
    const w = this.watchers.get(path.resolve(dirPath));
    if (w) { w.close(); this.watchers.delete(path.resolve(dirPath)); }
  }

  close(): void {
    for (const w of this.watchers.values()) w.close();
    this.watchers.clear();
  }

  onChange(cb: WatchCallback): void { this.callbacks.push(cb); }
  removeCallback(cb: WatchCallback): void { this.callbacks = this.callbacks.filter(c => c !== cb); }
}

// ═══════════════ LIVE RECOMPILER ═══════════════

export interface LiveRecompileOptions {
  projectRoot: string;
  entryFile: string;
  debounceMs?: number;
  onCompile?: (r: ProjectCompilation) => void;
  onError?: (e: Error) => void;
}

export class GsplLiveRecompiler {
  private watcher = new GsplFileWatcher();
  private resolver = new GsplModuleResolver();
  private options: Required<LiveRecompileOptions>;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private running = false;

  constructor(options: LiveRecompileOptions) {
    this.options = { debounceMs: 300, onCompile: () => {}, onError: () => {}, ...options };
  }

  start(): void {
    this.running = true;
    this.watcher.watch(this.options.projectRoot);
    this.watcher.onChange(() => {
      if (!this.running) return;
      if (this.debounceTimer) clearTimeout(this.debounceTimer);
      this.debounceTimer = setTimeout(() => this.recompile(), this.options.debounceMs);
    });
    this.recompile();
    console.error(`Watching ${this.options.projectRoot} — recompiling on .gspl changes`);
  }

  stop(): void {
    this.running = false;
    this.watcher.close();
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
  }

  isRunning(): boolean { return this.running; }

  private recompile(): void {
    try {
      const r = this.resolver.compileProject(this.options.entryFile, this.options.projectRoot);
      this.options.onCompile(r);
    } catch (e) {
      this.options.onError(e instanceof Error ? e : new Error(String(e)));
    }
  }
}
