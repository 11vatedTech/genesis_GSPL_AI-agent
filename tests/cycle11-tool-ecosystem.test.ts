import { describe, it, expect } from 'vitest';
import {
  ToolRegistry,
  createToolRegistry,
  createFilesystemToolDef,
  createGitToolDef,
  createTerminalToolDef,
  createBrowserToolDef,
  createSearchToolDef,
  createDocsToolDef,
} from '../packages/tool-ecosystem/src/index.js';
import type { ToolCapability } from '../packages/tool-ecosystem/src/index.js';

describe('Cycle 11 - ToolRegistry core', () => {
  it('a) register assigns deterministic id and persists in list', () => {
    const r = createToolRegistry();
    const fs = r.register({ ...createFilesystemToolDef(), tool_id: 'fs-1' });
    expect(fs.tool_id).toBe('fs-1');
    expect(r.list()).toHaveLength(1);
  });

  it('b) unregister removes the tool (idempotent)', () => {
    const r = createToolRegistry();
    r.register({ ...createFilesystemToolDef(), tool_id: 'fs-1' });
    expect(r.unregister('fs-1')).toBe(true);
    expect(r.unregister('fs-1')).toBe(false);
    expect(r.list()).toHaveLength(0);
  });

  it('c) checkPermission("read") true for any tool via default-allow', () => {
    const r = createToolRegistry();
    r.register({ ...createBrowserToolDef(), tool_id: 'br' });
    expect(r.checkPermission('br', 'read')).toBe(true);
    expect(r.checkPermission('br', 'list')).toBe(true);
  });

  it('d) checkPermission("write") true only if the tool declares it', () => {
    const r = createToolRegistry();
    r.register({ ...createBrowserToolDef(), tool_id: 'br' });
    r.register({ ...createFilesystemToolDef(), tool_id: 'fs' });
    expect(r.checkPermission('br', 'write')).toBe(false);
    expect(r.checkPermission('fs', 'write')).toBe(true);
  });

  it('e) record increments invocations; failure flips health to degraded', () => {
    const r = createToolRegistry();
    r.register({ ...createFilesystemToolDef(), tool_id: 'fs' });
    expect(r.get('fs')?.health).toBe('healthy');
    r.record('fs', false, 'EACCES');
    const after = r.get('fs');
    expect(after?.invocation_count).toBe(1);
    expect(after?.health).toBe('degraded');
    expect(r.stats().total_failures).toBe(1);
  });

  it('f) stats aggregates by category and health', () => {
    const r = createToolRegistry();
    r.register({ ...createFilesystemToolDef(), tool_id: 'a' });
    r.register({ ...createTerminalToolDef(), tool_id: 'b' });
    r.record('a', false);
    const s = r.stats();
    expect(s.total_tools).toBe(2);
    expect(s.by_category['filesystem']).toBe(1);
    expect(s.by_category['terminal']).toBe(1);
    expect(s.by_health.degraded).toBe(1);
    expect(s.by_health.healthy).toBe(1);
    expect(s.total_invocations).toBe(1);
  });

  it('g) subscribe + unsubscribe lifecycle', () => {
    const r = createToolRegistry();
    let count = 0;
    const off = r.subscribe(() => { count += 1; });
    r.register({ ...createFilesystemToolDef(), tool_id: 'a' });
    r.record('a', true);
    expect(count).toBe(1);
    off();
    r.record('a', true);
    expect(count).toBe(1);
  });

  it('h) six default factories return distinct categories', () => {
    const cats = new Set<string>();
    cats.add(createFilesystemToolDef().category);
    cats.add(createGitToolDef().category);
    cats.add(createTerminalToolDef().category);
    cats.add(createBrowserToolDef().category);
    cats.add(createSearchToolDef().category);
    cats.add(createDocsToolDef().category);
    expect(cats.size).toBe(6);
  });

  it('i) record() on unknown tool returns undefined and does not throw', () => {
    const r = createToolRegistry();
    expect(r.record('does-not-exist', true)).toBeUndefined();
    expect(r.stats().total_invocations).toBe(0);
  });

  it('j) recovery requires >= 5 consecutive successes (degraded does not flap)', () => {
    const r = createToolRegistry();
    r.register({ ...createTerminalToolDef(), tool_id: 't' });
    // Make it degraded first.
    r.record('t', false, 'boom');
    expect(r.get('t')?.health).toBe('degraded');
    // Mixed-in failure should reset the streak counter.
    r.record('t', true);
    r.record('t', false, 'boom2');
    r.record('t', true);
    r.record('t', true);
    r.record('t', true);
    // Still degraded because we never hit 5 consecutive successes.
    expect(r.get('t')?.health).toBe('degraded');
    // Now 5 in a row.
    r.record('t', true);
    r.record('t', true);
    r.record('t', true);
    r.record('t', true);
    r.record('t', true);
    expect(r.get('t')?.health).toBe('healthy');
  });

  it('k) listener exceptions do not break record()', () => {
    const r = createToolRegistry();
    r.register({ ...createFilesystemToolDef(), tool_id: 'fs' });
    r.subscribe(() => { throw new Error('listener-bomb'); });
    expect(() => r.record('fs', true)).not.toThrow();
    expect(r.get('fs')?.invocation_count).toBe(1);
  });

  it('l) unregister() clears per-tool streak counter (no leak under churn)', () => {
    const r = createToolRegistry();
    for (let i = 0; i < 1000; i++) {
      const id = `cycle_${i}`;
      r.register({ ...createBrowserToolDef(), tool_id: id });
      r.record(id, true);
      r.unregister(id);
    }
    expect(r.list()).toHaveLength(0);
    expect(r.stats().total_invocations).toBe(1000);
  });
});
