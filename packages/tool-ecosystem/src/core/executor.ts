/**
 * GSPL TOOL ECOSYSTEM — EXECUTOR WRAPPER
 * =======================================
 */

import type { ToolResult, ToolContext, ITool } from './interfaces.js';

export async function executeTool<TInput, TOutput>(
  tool: ITool<TInput, TOutput>,
  input: TInput,
  ctx: ToolContext,
): Promise<ToolResult<TOutput>> {
  const startAt = Date.now();
  let success = false;
  let errorMessage: string | undefined;

  try {
    const result = await withOptionalTimeout(tool.execute(input, ctx), ctx.timeoutMs);
    success = result.success;
    if (!success) errorMessage = result.error?.message ?? 'Tool execution failed';
    return result;
  } catch (err) {
    success = false;
    errorMessage = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: { code: 'EXECUTION_CRASH', message: errorMessage },
    };
  } finally {
    const durationMs = Date.now() - startAt;
    ctx.registry.record(ctx.tool_id, success, errorMessage, durationMs);
  }
}

export function executionError(code: string, message: string, details?: Record<string, unknown>) {
  return { success: false as const, error: { code, message, details } };
}

export function executionSuccess<TOutput>(data: TOutput): ToolResult<TOutput> {
  return { success: true as const, data };
}

async function withOptionalTimeout<T>(promise: Promise<T>, timeoutMs?: number): Promise<T> {
  if (!timeoutMs || timeoutMs <= 0) return promise;
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error(`Tool execution timed out after ${timeoutMs}ms`)), timeoutMs),
  );
  return Promise.race([promise, timeout]);
}
