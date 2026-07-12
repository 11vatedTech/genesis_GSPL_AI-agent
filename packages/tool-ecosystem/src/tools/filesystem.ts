/**
 * GSPL FILESYSTEM TOOL — read, write, list operations bounded to workspace root.
 */
import { promises as fs } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { ITool, ToolContext, ToolResult } from '../core/interfaces.js';
import { executionError, executionSuccess } from '../core/executor.js';
import type { ToolCapability } from '../index.js';

export type FileSystemAction = 'read' | 'write' | 'list' | 'exists';
export interface FileSystemInput { action: FileSystemAction; path: string; content?: string; }
export interface FileSystemOutput {
  action: FileSystemAction; content?: string; bytesWritten?: number;
  files?: Array<{ name: string; isDirectory: boolean; sizeBytes: number; modifiedAt: string }>;
  exists?: boolean;
}

export class FileSystemTool implements ITool<FileSystemInput, FileSystemOutput> {
  readonly definition: Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> = {
    name: 'filesystem', category: 'filesystem', version: '0.2.0',
    permissions: ['read', 'write', 'list'], metadata: { adapter: 'filesystem' },
  };

  async execute(input: FileSystemInput, ctx: ToolContext): Promise<ToolResult<FileSystemOutput>> {
    const resolved = this.resolvePath(input.path, ctx);
    switch (input.action) {
      case 'read': return this.readFile(resolved);
      case 'write': return this.writeFile(resolved, input.content ?? '');
      case 'list': return this.listDir(resolved);
      case 'exists': return this.checkExists(resolved);
      default: return executionError('INVALID_ACTION', `Unknown filesystem action: ${input.action}`);
    }
  }

  private resolvePath(inputPath: string, ctx: ToolContext): string {
    const root = ctx.workspaceRoot ? resolve(ctx.workspaceRoot) : process.cwd();
    const resolved = resolve(root, inputPath);
    if (relative(root, resolved).startsWith('..')) {
      throw new Error(`Path traversal denied: ${inputPath}`);
    }
    return resolved;
  }

  private async readFile(p: string): Promise<ToolResult<FileSystemOutput>> {
    try { const c = await fs.readFile(p, 'utf-8'); return executionSuccess({ action: 'read', content: c }); }
    catch (e) { return executionError('READ_ERROR', String(e)); }
  }
  private async writeFile(p: string, content: string): Promise<ToolResult<FileSystemOutput>> {
    try { await fs.writeFile(p, content, 'utf-8'); return executionSuccess({ action: 'write', bytesWritten: Buffer.byteLength(content) }); }
    catch (e) { return executionError('WRITE_ERROR', String(e)); }
  }
  private async listDir(p: string): Promise<ToolResult<FileSystemOutput>> {
    try {
      const entries = await fs.readdir(p, { withFileTypes: true });
      const files = await Promise.all(entries.map(async e => {
        try { const s = await fs.stat(join(p, e.name)); return { name: e.name, isDirectory: e.isDirectory(), sizeBytes: s.size, modifiedAt: s.mtime.toISOString() }; }
        catch { return { name: e.name, isDirectory: e.isDirectory(), sizeBytes: 0, modifiedAt: new Date(0).toISOString() }; }
      }));
      return executionSuccess({ action: 'list', files });
    } catch (e) { return executionError('LIST_ERROR', String(e)); }
  }
  private async checkExists(p: string): Promise<ToolResult<FileSystemOutput>> {
    try { await fs.access(p); return executionSuccess({ action: 'exists', exists: true }); }
    catch { return executionSuccess({ action: 'exists', exists: false }); }
  }
}

export function createFilesystemTool(): ITool<FileSystemInput, FileSystemOutput> { return new FileSystemTool(); }

/** Backward-compatible factory returning a plain definition object for ToolRegistry registration. */
export function createFilesystemToolDef(): Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> {
  return { name: 'filesystem', category: 'filesystem', version: '0.2.0', permissions: ['read', 'write', 'list'], metadata: { adapter: 'filesystem' } };
}
