/**
 * GSPL GIT TOOL — status, log, add, commit, raw commands via child_process.
 */
import { exec, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import type { ITool, ToolContext, ToolResult } from '../core/interfaces.js';
import { executionSuccess, executionError } from '../core/executor.js';
import type { ToolCapability } from '../index.js';

const execAsync = promisify(exec);

export type GitAction = 'status' | 'log' | 'add' | 'commit' | 'diff' | 'branch' | 'raw';
export interface GitInput { action: GitAction; args?: string; maxCount?: number; }
export interface GitOutput { action: GitAction; output: string; stderr?: string; exitCode: number; }

export class GitTool implements ITool<GitInput, GitOutput> {
  readonly definition: Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> = {
    name: 'git', category: 'git', version: '0.2.0',
    permissions: ['read', 'write', 'execute'], metadata: { adapter: 'git' },
  };

  async execute(input: GitInput, ctx: ToolContext): Promise<ToolResult<GitOutput>> {
    try {
      const cwd = ctx.workspaceRoot ?? process.cwd();
      const cmd = this.buildCommand(input);

      // For commit, pipe the message via stdin (avoids shell escaping issues)
      if (input.action === 'commit') {
        return this.executeWithStdin(cmd, input.args ?? 'GSPL agent commit', cwd, ctx.timeoutMs ?? 30000);
      }

      const r = await execAsync(cmd, { cwd, maxBuffer: 10 * 1024 * 1024, timeout: ctx.timeoutMs ?? 30000 });
      return executionSuccess({ action: input.action, output: r.stdout.trim(), stderr: r.stderr?.trim() || undefined, exitCode: 0 });
    } catch (err: unknown) {
      const g = err as NodeJS.ErrnoException & { stdout?: string; stderr?: string; code?: number };
      return executionSuccess({ action: input.action, output: g.stdout?.trim() ?? '', stderr: g.stderr?.trim() ?? (g.message ?? 'Git failed'), exitCode: g.code ?? 1 });
    }
  }

  /** Execute a git command with stdin piped (for commit messages). */
  private executeWithStdin(command: string, stdinData: string, cwd: string, timeoutMs: number): Promise<ToolResult<GitOutput>> {
    return new Promise((resolve) => {
      const child = spawn(command, [], { cwd, shell: true, timeout: timeoutMs, stdio: ['pipe', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (d: Buffer) => { stdout += d.toString(); });
      child.stderr.on('data', (d: Buffer) => { stderr += d.toString(); });

      child.on('error', (err) => {
        resolve(executionError('GIT_SPAWN_ERROR', err.message));
      });

      child.on('close', (code) => {
        resolve(executionSuccess({
          action: 'commit',
          output: stdout.trim(),
          stderr: stderr.trim() || undefined,
          exitCode: code ?? 0,
        }));
      });

      child.stdin.write(stdinData);
      child.stdin.end();
    });
  }

  private buildCommand(i: GitInput): string {
    switch (i.action) {
      case 'status': return `git status ${i.args ?? '--porcelain'}`;
      case 'log': return `git log --oneline -${i.maxCount ?? 20} ${i.args ?? ''}`;
      case 'add': return `git add ${i.args ?? '.'}`;      case 'commit':
        return `git commit -F -`;
      case 'diff': return `git diff ${i.args ?? ''}`;
      case 'branch': return `git branch ${i.args ?? '--all'}`;
      case 'raw': return `git ${i.args ?? 'status'}`;
      default: return `git ${i.args ?? 'status'}`;
    }
  }
}

export function createGitTool(): ITool<GitInput, GitOutput> { return new GitTool(); }

/** Backward-compatible factory returning a plain definition object for ToolRegistry registration. */
export function createGitToolDef(): Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> {
  return { name: 'git', category: 'git', version: '0.2.0', permissions: ['read', 'write', 'execute'], metadata: { adapter: 'git' } };
}
