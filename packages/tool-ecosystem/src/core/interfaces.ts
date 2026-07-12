/**
 * GSPL TOOL ECOSYSTEM — CORE INTERFACES
 * =====================================
 *
 * Defines the typed execution contract for all GSPL tools. Every tool
 * implements ITool<TInput, TOutput> and is executed through the executor
 * wrapper which handles telemetry, health tracking, and error normalization.
 */

import type { ToolCapability, IToolRegistry } from '../index.js';

export interface ToolResult<TOutput> {
  success: boolean;
  data?: TOutput;
  error?: ToolExecutionError;
}

export interface ToolExecutionError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ToolContext {
  registry: IToolRegistry;
  tool_id: string;
  workspaceRoot?: string;
  timeoutMs?: number;
}

export interface ITool<TInput, TOutput> {
  readonly definition: Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'>;
  execute(input: TInput, ctx: ToolContext): Promise<ToolResult<TOutput>>;
}
