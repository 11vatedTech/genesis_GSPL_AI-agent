/**
 * GSPL BROWSER TOOL — fetch URLs via Node.js http/https, return plain text.
 */
import { get } from 'node:http';
import { get as getHttps } from 'node:https';
import type { IncomingMessage } from 'node:http';
import type { ITool, ToolContext, ToolResult } from '../core/interfaces.js';
import { executionError, executionSuccess } from '../core/executor.js';
import type { ToolCapability } from '../index.js';

export interface BrowserInput { url: string; maxSizeBytes?: number; }
export interface BrowserOutput { url: string; statusCode: number; contentType?: string; text: string; contentLength: number; }

export class BrowserTool implements ITool<BrowserInput, BrowserOutput> {
  readonly definition: Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> = {
    name: 'browser', category: 'browser', version: '0.2.0',
    permissions: ['read'], metadata: { adapter: 'browser' },
  };

  async execute(input: BrowserInput, ctx: ToolContext): Promise<ToolResult<BrowserOutput>> {
    if (!input.url) return executionError('INVALID_URL', 'URL must not be empty');
    const isHttps = input.url.startsWith('https://');
    if (!input.url.startsWith('http://') && !isHttps) return executionError('INVALID_URL', `URL scheme not supported: ${input.url}`);
    const max = input.maxSizeBytes ?? 1024 * 1024;
    const fetcher = isHttps ? getHttps : get;
    const timeoutMs = ctx.timeoutMs ?? 15000;

    return new Promise(resolve => {
      const req = fetcher(input.url, { timeout: timeoutMs }, (res: IncomingMessage) => {
        const chunks: Buffer[] = []; let len = 0;
        res.on('data', (c: Buffer) => { len += c.length; if (len > max) { req.destroy(); resolve(executionError('SIZE_EXCEEDED', `Response exceeds ${max} bytes`)); return; } chunks.push(c); });
        res.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf-8');
          const sc = res.statusCode ?? 0;
          if (sc >= 400) { resolve(executionError('HTTP_ERROR', `HTTP ${sc}`, { url: input.url })); return; }
          resolve(executionSuccess({ url: input.url, statusCode: sc, contentType: res.headers['content-type'], text: stripHtml(body), contentLength: len }));
        });
        res.on('error', (e: Error) => resolve(executionError('FETCH_ERROR', e.message)));
      });
      req.on('error', (e: NodeJS.ErrnoException) => resolve(executionError('FETCH_ERROR', e.message)));
      req.on('timeout', () => { req.destroy(); resolve(executionError('TIMEOUT', `Request timed out after ${timeoutMs}ms`)); });
      req.end();
    });
  }
}

function stripHtml(h: string): string {
  return h.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\n\s*\n\s*\n/g, '\n\n').trim();
}

export function createBrowserTool(): ITool<BrowserInput, BrowserOutput> { return new BrowserTool(); }

/** Backward-compatible factory returning a plain definition object for ToolRegistry registration. */
export function createBrowserToolDef(): Omit<ToolCapability, 'tool_id' | 'invocation_count' | 'health'> {
  return { name: 'browser', category: 'browser', version: '0.2.0', permissions: ['read'], metadata: { adapter: 'browser' } };
}
