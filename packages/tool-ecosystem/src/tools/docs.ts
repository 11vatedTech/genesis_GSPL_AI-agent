/**
 * GSPL DOCS TOOL — read/write/search documentation files in .docs directory.
 */
import { promises as fs } from 'node:fs';
import { join, resolve, relative, extname } from 'node:path';
import type { ITool, ToolContext, ToolResult } from '../core/interfaces.js';
import { executionError, executionSuccess } from '../core/executor.js';
import type { ToolCapability } from '../index.js';

export type DocsAction = 'list' | 'read' | 'write' | 'search';
export interface DocsInput { action: DocsAction; path?: string; content?: string; query?: string; }
export interface DocsDoc { path: string; sizeBytes: number; modifiedAt: string; }
export interface DocsOutput { action: DocsAction; documents?: DocsDoc[]; content?: string; bytesWritten?: number; matches?: Array<{ path: string; snippet: string }>; }

const DOCS_DIR = '.docs';

export class DocsTool implements ITool<DocsInput, DocsOutput> {
  readonly definition: Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> = {
    name: 'docs', category: 'docs', version: '0.2.0',
    permissions: ['read', 'write'], metadata: { adapter: 'docs', docs_dir: DOCS_DIR },
  };

  async execute(input: DocsInput, ctx: ToolContext): Promise<ToolResult<DocsOutput>> {
    const root = ctx.workspaceRoot ? resolve(ctx.workspaceRoot) : process.cwd();
    const docsDir = join(root, DOCS_DIR);
    switch (input.action) {
      case 'list': return this.list(docsDir);
      case 'read': return this.read(docsDir, input.path);
      case 'write': return this.write(docsDir, input.path, input.content);
      case 'search': return this.search(docsDir, input.query);
      default: return executionError('INVALID_ACTION', `Unknown docs action: ${input.action}`);
    }
  }

  private async list(d: string): Promise<ToolResult<DocsOutput>> {
    try { await fs.mkdir(d, { recursive: true }); const docs = await this.collect(d, d); return executionSuccess({ action: 'list', documents: docs }); }
    catch (e) { return executionError('LIST_ERROR', String(e)); }
  }
  private async read(d: string, p?: string): Promise<ToolResult<DocsOutput>> {
    if (!p) return executionError('MISSING_PATH', 'Path required for read');
    try { const c = await fs.readFile(this.resolvePath(d, p), 'utf-8'); return executionSuccess({ action: 'read', content: c }); }
    catch (e) { return executionError('READ_ERROR', String(e)); }
  }
  private async write(d: string, p?: string, c?: string): Promise<ToolResult<DocsOutput>> {
    if (!p) return executionError('MISSING_PATH', 'Path required for write');
    if (c === undefined) return executionError('MISSING_CONTENT', 'Content required');
    try { const fp = this.resolvePath(d, p); await fs.mkdir(join(fp, '..'), { recursive: true }); await fs.writeFile(fp, c, 'utf-8'); return executionSuccess({ action: 'write', bytesWritten: Buffer.byteLength(c) }); }
    catch (e) { return executionError('WRITE_ERROR', String(e)); }
  }
  private async search(d: string, q?: string): Promise<ToolResult<DocsOutput>> {
    if (!q) return executionError('MISSING_QUERY', 'Query required');
    try {
      await fs.mkdir(d, { recursive: true }); const all = await this.collect(d, d); const matches: Array<{ path: string; snippet: string }> = [];
      const ql = q.toLowerCase();
      for (const doc of all) {
        if (matches.length >= 20) break;
        try { const c = await fs.readFile(join(d, doc.path), 'utf-8'); const i = c.toLowerCase().indexOf(ql);
          if (i >= 0) { const s = Math.max(0, i - 40); matches.push({ path: doc.path, snippet: c.slice(s, i + q.length + 40).replace(/\n/g, ' ') }); }
        } catch { /* skip */ }
      }
      return executionSuccess({ action: 'search', matches });
    } catch (e) { return executionError('SEARCH_ERROR', String(e)); }
  }

  private resolvePath(d: string, p: string): string { const r = resolve(d, p); if (relative(d, r).startsWith('..')) throw new Error(`Docs traversal denied: ${p}`); return r; }

  private async collect(d: string, root: string): Promise<DocsDoc[]> {
    const r: DocsDoc[] = [];
    try {
      const entries = await fs.readdir(d, { withFileTypes: true });
      for (const e of entries) {
        const fp = join(d, e.name);
        if (e.isDirectory()) r.push(...await this.collect(fp, root));
        else if (e.isFile() && (extname(e.name) === '.md' || extname(e.name) === '.txt')) {
          try { const s = await fs.stat(fp); r.push({ path: relative(root, fp), sizeBytes: s.size, modifiedAt: s.mtime.toISOString() }); } catch { /* skip */ }
        }
      }
    } catch { /* skip */ }
    return r.sort((a, b) => a.path.localeCompare(b.path));
  }
}

export function createDocsTool(): ITool<DocsInput, DocsOutput> { return new DocsTool(); }

/** Backward-compatible factory returning a plain definition object for ToolRegistry registration. */
export function createDocsToolDef(): Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> {
  return { name: 'docs', category: 'docs', version: '0.2.0', permissions: ['read', 'write'], metadata: { adapter: 'docs', docs_dir: '.docs' } };
}
