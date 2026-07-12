/**
 * GSPL TERMINAL TOOL — execute shell commands via child_process with timeout.
 */
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { ITool, ToolContext, ToolResult } from '../core/interfaces.js';
import { executionError, executionSuccess } from '../core/executor.js';
import type { ToolCapability } from '../index.js';

const execAsync = promisify(exec);

export interface TerminalInput { command: string; cwd?: string; env?: Record<string, string>; }
export interface TerminalOutput { stdout: string; stderr: string; exitCode: number; timedOut?: boolean; }

export class TerminalTool implements ITool<TerminalInput, TerminalOutput> {
  readonly definition: Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> = {
    name: 'terminal', category: 'terminal', version: '0.2.0',
    permissions: ['execute'], metadata: { adapter: 'terminal' },
  };

  async execute(input: TerminalInput, ctx: ToolContext): Promise<ToolResult<TerminalOutput>> {
    if (!input.command?.trim()) return executionError('EMPTY_COMMAND', 'Terminal command must not be empty');
    try {
      const cwd = input.cwd ?? ctx.workspaceRoot ?? process.cwd();
      const timeoutMs = ctx.timeoutMs ?? 30000;
      const env = { ...process.env, ...input.env };
      const r = await execAsync(input.command, { cwd, env, maxBuffer: 10 * 1024 * 1024, timeout: timeoutMs, shell: process.platform === 'win32' ? 'cmd.exe' : '/bin/bash' });
      return executionSuccess({ stdout: r.stdout.trim(), stderr: r.stderr?.trim() ?? '', exitCode: 0 });
    } catch (err: unknown) {
      const g = err as NodeJS.ErrnoException & { stdout?: string; stderr?: string; code?: number; killed?: boolean };
      if (g.killed && (g.message?.includes('ETIMEDOUT') || g.message?.includes('killed')))
        return executionError('TIMEOUT', `Terminal command timed out after ${ctx.timeoutMs ?? 30000}ms`);
      return executionSuccess({ stdout: g.stdout?.trim() ?? '', stderr: g.stderr?.trim() ?? (g.message ?? 'Command failed'), exitCode: g.code ?? 1, timedOut: false });
    }
  }
}

export function createTerminalTool(): ITool<TerminalInput, TerminalOutput> { return new TerminalTool(); }

/** Backward-compatible factory returning a plain definition object for ToolRegistry registration. */
export function createTerminalToolDef(): Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> {
  return { name: 'terminal', category: 'terminal', version: '0.2.0', permissions: ['execute'], metadata: { adapter: 'terminal' } };
}
