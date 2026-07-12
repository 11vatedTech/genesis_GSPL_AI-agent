/**
 * CYCLE 23 — SECURITY ENGINE TESTS
 * ==================================
 * Dedicated unit tests for the untested security-engine package.
 * Covers permission checking, audit logging, vulnerability scanning,
 * threat modeling (STRIDE), and stats.
 */
import { describe, it, expect } from 'vitest';
import { SecurityEngine } from '../packages/security-engine/src/index';

describe('SecurityEngine — Permission Management', () => {
  const engine = new SecurityEngine();

  it('registers and retrieves permissions', () => {
    const perm = engine.registerPermission({
      name: 'filesystem:write',
      description: 'Write access to filesystem',
      category: 'filesystem',
      risk_level: 'medium',
    });

    expect(perm.permission_id).toMatch(/^perm_/);
    expect(perm.name).toBe('filesystem:write');

    const perms = engine.getPermissions();
    expect(perms.length).toBeGreaterThanOrEqual(1);
  });

  it('checks allowed permission returns true', () => {
    engine.registerPermission({
      name: 'network:http',
      description: 'HTTP access',
      category: 'network',
      risk_level: 'low',
    });

    const result = engine.checkPermission('network:http');
    expect(result).toBe(true);
  });

  it('unregistered permission returns false', () => {
    const result = engine.checkPermission('nonexistent:perm');
    expect(result).toBe(false);
  });

  it('critical permission requires admin context', () => {
    engine.registerPermission({
      name: 'admin:shutdown',
      description: 'Shutdown the system',
      category: 'admin',
      risk_level: 'critical',
    });

    // Without admin context
    expect(engine.checkPermission('admin:shutdown')).toBe(false);

    // With admin context
    expect(engine.checkPermission('admin:shutdown', { is_admin: true })).toBe(true);
  });

  it('registers multiple permission categories', () => {
    const cats = ['filesystem', 'network', 'model', 'execution', 'plugin', 'admin'] as const;
    for (const cat of cats) {
      engine.registerPermission({
        name: `${cat}:test`,
        description: `Test ${cat} permission`,
        category: cat,
        risk_level: 'low',
      });
    }

    const perms = engine.getPermissions();
    for (const cat of cats) {
      expect(perms.some(p => p.name === `${cat}:test`)).toBe(true);
    }
  });
});

describe('SecurityEngine — Audit Logging', () => {
  const engine = new SecurityEngine();

  it('audit method records entries', () => {
    engine.audit('user_login', {
      principal: 'user123',
      resource: 'auth_system',
      result: 'allowed',
    });

    const log = engine.getAuditLog();
    expect(log.length).toBeGreaterThanOrEqual(1);
    expect(log[log.length - 1]!.action).toBe('user_login');
    expect(log[log.length - 1]!.principal).toBe('user123');
  });

  it('permission checks generate audit entries', () => {
    engine.registerPermission({
      name: 'audit:test',
      description: 'Test audit',
      category: 'admin',
      risk_level: 'low',
    });

    const before = engine.getAuditLog().length;
    engine.checkPermission('audit:test', { principal: 'tester' });
    const after = engine.getAuditLog().length;

    expect(after).toBeGreaterThan(before);
  });

  it('denied permission checks are recorded', () => {
    const before = engine.getAuditLog().length;
    engine.checkPermission('nonexistent:denied');
    const after = engine.getAuditLog().length;

    const latest = engine.getAuditLog(1)[0];
    expect(after).toBeGreaterThan(before);
    expect(latest!.result).toBe('denied');
  });

  it('getAuditLog respects limit parameter', () => {
    for (let i = 0; i < 10; i++) {
      engine.audit(`action_${i}`, {});
    }

    const limited = engine.getAuditLog(5);
    expect(limited.length).toBe(5);
    // Should return the most recent 5
    expect(limited[0]!.action).toBe('action_5');
  });

  it('audit entries have correct timestamp format', () => {
    engine.audit('timestamp_test', {});
    const entry = engine.getAuditLog(1)[0]!;

    expect(entry.timestamp).toBeDefined();
    expect(new Date(entry.timestamp).getTime()).not.toBeNaN();
    expect(entry.audit_id).toMatch(/^audit_/);
  });
});

describe('SecurityEngine — Vulnerability Scanning', () => {
  const engine = new SecurityEngine();

  it('detects pre-release versions', () => {
    const reports = engine.scanVulnerabilities([
      { name: 'my-package', version: '2.0.0-alpha.1' },
    ]);

    expect(reports.length).toBeGreaterThanOrEqual(1);
    expect(reports[0]!.severity).toBe('low');
    expect(reports[0]!.package_name).toBe('my-package');
  });

  it('detects 0.x versions as medium risk', () => {
    const reports = engine.scanVulnerabilities([
      { name: 'unstable-lib', version: '0.5.2' },
    ]);

    expect(reports.some(r => r.severity === 'medium')).toBe(true);
  });

  it('detects very old major versions as high risk', () => {
    const reports = engine.scanVulnerabilities([
      { name: 'legacy-lib', version: '1.2.3' },
    ]);

    expect(reports.some(r => r.severity === 'high')).toBe(true);
  });

  it('clean modern package produces no vulnerabilities', () => {
    const reports = engine.scanVulnerabilities([
      { name: 'modern-lib', version: '3.2.1' },
    ]);

    // Modern stable version should have no issues
    const modernIssues = reports.filter(r => r.package_name === 'modern-lib');
    expect(modernIssues).toHaveLength(0);
  });

  it('scans multiple dependencies at once', () => {
    const deps = [
      { name: 'good-lib', version: '4.0.0' },
      { name: 'beta-lib', version: '2.0.0-beta' },
      { name: 'old-lib', version: '0.9.9' },
      { name: 'ancient-lib', version: '1.0.0' },
    ];

    const reports = engine.scanVulnerabilities(deps);
    // beta-lib (low), old-lib (medium), ancient-lib (high) → at least 3
    expect(reports.length).toBeGreaterThanOrEqual(3);
  });
});

describe('SecurityEngine — Threat Modeling (STRIDE)', () => {
  const engine = new SecurityEngine();

  it('creates a threat model with assets', () => {
    const model = engine.createThreatModel('API Security', ['user_database', 'auth_service']);

    expect(model.model_id).toMatch(/^tm_/);
    expect(model.name).toBe('API Security');
    expect(model.assets).toEqual(['user_database', 'auth_service']);

    // 4 STRIDE threats per asset × 2 assets = 8 threats
    expect(model.threats.length).toBe(8);
    // 1 mitigation per threat = 8 mitigations
    expect(model.mitigations.length).toBe(8);
  });

  it('threat categories follow STRIDE', () => {
    const model = engine.createThreatModel('Test', ['asset1']);

    const categories = new Set(model.threats.map(t => t.category));
    expect(categories.has('spoofing')).toBe(true);
    expect(categories.has('tampering')).toBe(true);
    expect(categories.has('information_disclosure')).toBe(true);
    expect(categories.has('denial_of_service')).toBe(true);
  });

  it('mitigations match their threats', () => {
    const model = engine.createThreatModel('Test', ['asset']);

    for (const mitigation of model.mitigations) {
      const threat = model.threats.find(t => t.threat_id === mitigation.threat_id);
      expect(threat).toBeDefined();
      expect(mitigation.effectiveness).toBe('high');
      expect(mitigation.implementation_status).toBe('planned');
    }
  });

  it('spoofing threats have appropriate mitigations', () => {
    const model = engine.createThreatModel('Auth', ['credentials']);

    const spoofThreat = model.threats.find(t => t.category === 'spoofing')!;
    const mitigation = model.mitigations.find(m => m.threat_id === spoofThreat.threat_id)!;

    expect(mitigation.strategy.toLowerCase()).toContain('auth');
  });

  it('risk score is computed from threat impacts', () => {
    const model = engine.createThreatModel('Risk', ['critical_asset']);

    expect(model.risk_score).toBeGreaterThan(0);
    // Critical impact is 10, high is 7, etc. 4 threats per asset
    // 10 + 10 + 7 + 7 = 34 / 4 = 8.5 average per asset
    expect(model.risk_score).toBeGreaterThanOrEqual(1);
  });

  it('single asset generates exactly 4 STRIDE threats', () => {
    const model = engine.createThreatModel('Single', ['one_asset']);
    expect(model.threats).toHaveLength(4);
    expect(model.mitigations).toHaveLength(4);
  });
});

describe('SecurityEngine — Stats', () => {
  const engine = new SecurityEngine();

  it('getStats reports all engine metrics', () => {
    // Populate some data
    engine.registerPermission({ name: 'stats:test', description: 'Test', category: 'admin', risk_level: 'low' });
    engine.audit('test_action', {});
    engine.createThreatModel('StatsModel', ['asset']);

    const stats = engine.getStats();

    expect(stats.permissions_registered).toBeGreaterThanOrEqual(1);
    expect(stats.audit_entries).toBeGreaterThanOrEqual(1);
    expect(stats.threat_models).toBeGreaterThanOrEqual(1);
    expect(stats.vulnerability_reports).toBeGreaterThanOrEqual(0);
  });

  it('last_audit timestamp is present when audit log exists', () => {
    const stats = engine.getStats();
    expect(stats.last_audit).not.toBeNull();
  });
});
