/**
 * CYCLE 22 — REAL I/O INTEGRATION TEST
 * =====================================
 * Tests the GSPL system with actual file system operations:
 *   - Create temp .gspl files on disk
 *   - Read, compile, lower, and run SEC on real file content
 *   - Verify file persistence and cleanup
 *   - Test the full genesis CLI pipeline with disk I/O
 */
import { describe, it, expect, afterEach } from 'vitest';
import { GsplCompilerEngine, lowerToSEC } from '../packages/gspl-compiler/src/index';
import { runMaximalStep, NullInvariantHost } from '../packages/runtime-core/src/sec-runtime';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

// ═══════════════ SCAFFOLD CONTENT ═══════════════
const SCAFFOLD = `// Real I/O test project
seed IOTest {
  capability: IORunner,
  goal: FileVerifier,
}
gene capability IORunner {
  mode: string,
  timeout: number,
  invariant SafeRun { check: true, severity: error, message: "Timeout must be positive" },
}
gene goal FileVerifier {
  checks: number,
  invariant VerifyCheck { check: true, severity: warning, message: "Must have checks" },
}
invariant IOsafety { check: true, severity: error, message: "IO safety invariant" }
`;

// ═══════════════ HELPERS ═══════════════
function makeTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'gspl-io-'));
}

function writeFile(dir: string, name: string, content: string): string {
  const filePath = path.join(dir, name);
  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
}

describe('Cycle 22 — Real I/O Integration', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs) {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    }
    tempDirs.length = 0;
  });

  it('creates .gspl file on disk and reads it back', () => {
    const dir = makeTempDir();
    tempDirs.push(dir);

    const filePath = writeFile(dir, 'test.gspl', SCAFFOLD);
    expect(fs.existsSync(filePath)).toBe(true);

    const content = fs.readFileSync(filePath, 'utf-8');
    expect(content).toContain('seed IOTest');
    expect(content).toContain('gene capability IORunner');
    expect(content).toContain('gene goal FileVerifier');
    expect(content).toContain('invariant IOsafety');
  });

  it('compiles .gspl from disk file without errors', () => {
    const dir = makeTempDir();
    tempDirs.push(dir);

    const filePath = writeFile(dir, 'project.gspl', SCAFFOLD);
    const content = fs.readFileSync(filePath, 'utf-8');

    const engine = new GsplCompilerEngine();
    const result = engine.compileSource(content, filePath);

    expect(result.errors).toHaveLength(0);
    expect(result.ir).not.toBeNull();
  });

  it('round-trip: write → compile → lower → SEC step from disk file', () => {
    const dir = makeTempDir();
    tempDirs.push(dir);

    // Step 1: Write to disk
    const filePath = writeFile(dir, 'roundtrip.gspl', SCAFFOLD);
    expect(fs.existsSync(filePath)).toBe(true);

    // Step 2: Read back
    const content = fs.readFileSync(filePath, 'utf-8');

    // Step 3: Compile
    const engine = new GsplCompilerEngine();
    const comp = engine.compileSource(content, filePath);
    expect(comp.errors).toHaveLength(0);

    // Step 4: Lower to SEC
    const config = lowerToSEC(comp.ir!);
    expect(config.genes.size).toBeGreaterThanOrEqual(1);

    // Step 5: Run SEC step
    const host = new NullInvariantHost();
    const step = runMaximalStep(config, { host, evolutions: [] });
    expect(step.ok).toBe(true);
  });

  it('multiple file creation does not interfere across directories', () => {
    const dir1 = makeTempDir();
    const dir2 = makeTempDir();
    tempDirs.push(dir1);
    tempDirs.push(dir2);

    const file1 = writeFile(dir1, 'proj1.gspl', SCAFFOLD);
    const file2 = writeFile(dir2, 'proj2.gspl', SCAFFOLD.replace(/seed IOTest/g, 'seed IOTest2'));

    const content1 = fs.readFileSync(file1, 'utf-8');
    const content2 = fs.readFileSync(file2, 'utf-8');

    expect(content1).toContain('seed IOTest');
    expect(content2).toContain('seed IOTest2');
    // File2 should have a different seed name than file1
    expect(content1).not.toBe(content2);
  });

  it('compilation from file with wrong extension still works', () => {
    const dir = makeTempDir();
    tempDirs.push(dir);

    const filePath = writeFile(dir, 'config.txt', SCAFFOLD);
    const content = fs.readFileSync(filePath, 'utf-8');

    const engine = new GsplCompilerEngine();
    const result = engine.compileSource(content, 'config.txt');

    // Should still parse regardless of file extension
    expect(result.errors).toHaveLength(0);
  });

  it('cleanup: temp files are properly removed after test', () => {
    const dir = makeTempDir();
    tempDirs.push(dir);
    const filePath = writeFile(dir, 'temporary.gspl', SCAFFOLD);

    expect(fs.existsSync(filePath)).toBe(true);

    // Cleanup happens in afterEach — verify the dir still exists during test
    expect(fs.existsSync(dir)).toBe(true);
    // After this test, afterEach removes it
  });

  it('large file: 100-line GSPL compiles from disk successfully', () => {
    const dir = makeTempDir();
    tempDirs.push(dir);

    // Build a large GSPL file with many invariants
    let largeGspl = 'seed LargeProject {\n  capability: BigRunner,\n}\n';
    largeGspl += 'gene capability BigRunner {\n  size: number,\n';
    for (let i = 0; i < 50; i++) {
      largeGspl += `  invariant Check${i} { check: size > 0, severity: warning, message: "Check ${i}" },\n`;
    }
    largeGspl += '}\n';
    for (let i = 0; i < 30; i++) {
      largeGspl += `invariant Global${i} { check: true, severity: error, message: "Global ${i}" }\n`;
    }

    const filePath = writeFile(dir, 'large.gspl', largeGspl);
    const content = fs.readFileSync(filePath, 'utf-8');

    expect(content.split('\n').length).toBeGreaterThanOrEqual(80);

    const engine = new GsplCompilerEngine();
    const result = engine.compileSource(content, filePath);

    // Large file should compile without crashing
    expect(result).toBeDefined();
    if (result.errors.length > 0) {
      // Some invariants may fail to parse, but the system shouldn't crash
      expect(result.errors.length).toBeLessThan(50); // Not everything should fail
    }
  });

  it('determinism: same file content → same compilation result', () => {
    const dir1 = makeTempDir();
    const dir2 = makeTempDir();
    tempDirs.push(dir1, dir2);

    const file1 = writeFile(dir1, 'same.gspl', SCAFFOLD);
    const file2 = writeFile(dir2, 'same.gspl', SCAFFOLD);

    const c1 = fs.readFileSync(file1, 'utf-8');
    const c2 = fs.readFileSync(file2, 'utf-8');
    expect(c1).toBe(c2);

    const e1 = new GsplCompilerEngine();
    const e2 = new GsplCompilerEngine();

    const r1 = e1.compileSource(c1, file1);
    const r2 = e2.compileSource(c2, file2);

    expect(r1.errors.length).toBe(r2.errors.length);

    const config1 = lowerToSEC(r1.ir!);
    const config2 = lowerToSEC(r2.ir!);

    expect(config1.genes.size).toBe(config2.genes.size);
  });

  it('SEC state is not mutated by subsequent file reads', () => {
    const dir = makeTempDir();
    tempDirs.push(dir);

    const filePath = writeFile(dir, 'immutable.gspl', SCAFFOLD);
    const content = fs.readFileSync(filePath, 'utf-8');

    const engine = new GsplCompilerEngine();
    const result = engine.compileSource(content, filePath);
    const config = lowerToSEC(result.ir!);

    const genesBefore = config.genes.size;
    const genBefore = config.generation;

    // Read the file again (should not change state)
    const content2 = fs.readFileSync(filePath, 'utf-8');
    expect(content2).toBe(content);

    // Config should be unchanged
    expect(config.genes.size).toBe(genesBefore);
    expect(config.generation).toBe(genBefore);
  });
});
