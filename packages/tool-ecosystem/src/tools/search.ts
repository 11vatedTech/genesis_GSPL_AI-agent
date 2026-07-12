/**
 * GSPL SEARCH TOOL — local grep/file search via Node.js fs pattern matching.
 */
import { promises as fs } from 'node:fs';
import { resolve, relative, extname, join } from 'node:path';
import type { ITool, ToolContext, ToolResult } from '../core/interfaces.js';
import { executionError, executionSuccess } from '../core/executor.js';
import type { ToolCapability } from '../index.js';

export interface SearchInput { pattern: string; regex?: boolean; fileExtensions?: string[]; maxResults?: number; subDirectory?: string; caseInsensitive?: boolean; }
export interface SearchMatch { filePath: string; lineNumber: number; line: string; column: number; }
export interface SearchOutput { pattern: string; regex: boolean; filesScanned: number; matchCount: number; matches: SearchMatch[]; }

const EXCLUDED_DIRS = new Set(['node_modules', '.git', 'dist', '.next', 'build', '__pycache__', '.venv', 'coverage']);
const BIN_EXTS = new Set(['.jpg','.jpeg','.png','.gif','.ico','.svg','.woff','.woff2','.ttf','.eot','.mp3','.mp4','.zip','.tar','.gz','.pdf','.exe','.dll','.so','.dylib']);

function escapeRegex(s: string): string { return s.replace(/[.*+?^{}()|[\]\\]/g, '\\$&'); }

export class SearchTool implements ITool<SearchInput, SearchOutput> {
  readonly definition: Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> = {
    name: 'search', category: 'search', version: '0.2.0',
    permissions: ['read'], metadata: { adapter: 'search' },
  };

  async execute(input: SearchInput, ctx: ToolContext): Promise<ToolResult<SearchOutput>> {
    if (!input.pattern) return executionError('EMPTY_PATTERN', 'Search pattern must not be empty');
    try {
      const root = ctx.workspaceRoot ? resolve(ctx.workspaceRoot) : process.cwd();
      const searchDir = input.subDirectory ? resolve(root, input.subDirectory) : root;
      if (relative(root, searchDir).startsWith('..')) return executionError('TRAVERSAL_DENIED', `Subdirectory outside workspace`);

      const flags = input.caseInsensitive ? 'gi' : 'g';
      let matcher: (line: string) => number;
      try {
        const re = input.regex ? new RegExp(input.pattern, flags) : new RegExp(escapeRegex(input.pattern), flags);
        matcher = (l) => { const m = re.exec(l); re.lastIndex = 0; return m ? m.index : -1; };
      } catch {
        matcher = (l) => (input.caseInsensitive ? l.toLowerCase() : l).indexOf(input.caseInsensitive ? input.pattern.toLowerCase() : input.pattern);
      }

      const matches: SearchMatch[] = []; const scanned = { count: 0 }; const max = input.maxResults ?? 50;
      await this.walk(searchDir, input.fileExtensions ?? [], matcher, matches, scanned, max, root);
      return executionSuccess({ pattern: input.pattern, regex: input.regex ?? false, filesScanned: scanned.count, matchCount: matches.length, matches });
    } catch (e) { return executionError('SEARCH_ERROR', String(e)); }
  }

  private async walk(dir: string, exts: string[], m: (l: string) => number, matches: SearchMatch[], scanned: { count: number }, max: number, root: string): Promise<void> {
    if (matches.length >= max) return;
    let entries; try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (matches.length >= max) break;
      const p = join(dir, e.name);
      if (e.isDirectory()) { if (!EXCLUDED_DIRS.has(e.name)) await this.walk(p, exts, m, matches, scanned, max, root); }
      else if (e.isFile()) {
        const ext = extname(e.name).toLowerCase();
        if (BIN_EXTS.has(ext)) continue;
        if (exts.length > 0 && !exts.includes(ext)) continue;
        try {
          const s = await fs.stat(p); if (s.size > 1024 * 1024) continue;
          const c = await fs.readFile(p, 'utf-8');
          const lines = c.split('\n');
          for (let i = 0; i < lines.length && matches.length < max; i++) {
            const col = m(lines[i]!); if (col >= 0) matches.push({ filePath: relative(root, p), lineNumber: i + 1, line: lines[i]!.slice(0, 200), column: col });
          }
          scanned.count++;
        } catch { /* skip */ }
      }
    }
  }
}

export function createSearchTool(): ITool<SearchInput, SearchOutput> { return new SearchTool(); }

/** Backward-compatible factory returning a plain definition object for ToolRegistry registration. */
export function createSearchToolDef(): Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> {
  return { name: 'search', category: 'search', version: '0.2.0', permissions: ['read'], metadata: { adapter: 'search' } };
}
