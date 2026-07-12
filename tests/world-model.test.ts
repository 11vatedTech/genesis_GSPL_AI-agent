import { describe, it, expect, beforeEach } from 'vitest';
import { WorldModelEngine, createProjectObject, createRepositoryObject } from '../packages/world-model/src/index.js';
import { createGSPLObject, validateGSPLObject } from '../packages/core-types/src/gspl-object.js';

describe('WorldModelEngine', () => {
  let worldModel: WorldModelEngine;

  beforeEach(() => {
    worldModel = new WorldModelEngine('wm_test_1' as any);
  });

  it('should initialize with 20 empty domains', () => {
    expect(worldModel.model.total_objects).toBe(0);
    expect(Object.keys(worldModel.model.domains).length).toBe(20);
  });

  it('should add and retrieve objects', () => {
    const project = createProjectObject('proj_1' as any, 'TestProject');
    const result = worldModel.addObject(project);
    expect(result.success).toBe(true);
    if (result.success) {
      const retrieved = worldModel.getObject('proj_1' as any);
      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe('TestProject');
      expect(retrieved?.type).toBe('project');
      expect(retrieved?.domain).toBe('projects');
    }
  });

  it('should reject invalid objects', () => {
    const invalid = createGSPLObject({ id: '' as any, name: '', type: 'project', domain: 'projects' });
    const result = worldModel.addObject(invalid);
    expect(result.success).toBe(false);
  });

  it('should update objects', () => {
    const project = createProjectObject('proj_2' as any, 'Original');
    worldModel.addObject(project);
    const result = worldModel.updateObject('proj_2' as any, { name: 'Updated' } as any);
    expect(result.success).toBe(true);
    if (result.object) {
      expect(result.object.name).toBe('Updated');
    }
  });

  it('should soft-delete objects', () => {
    const project = createProjectObject('proj_3' as any, 'ToDelete');
    worldModel.addObject(project);
    const deleted = worldModel.deleteObject('proj_3' as any);
    expect(deleted).toBe(true);
    const obj = worldModel.getObject('proj_3' as any);
    expect(obj?.state).toBe('archived');
  });

  it('should add and track relationships', () => {
    const proj = createProjectObject('proj_r1' as any, 'Parent');
    const repo = createRepositoryObject('repo_r1' as any, 'Child');
    worldModel.addObject(proj);
    worldModel.addObject(repo);

    const added = worldModel.addRelationship('proj_r1' as any, {
      relationship_id: 'rel_1',
      relationship_type: 'contains',
      target_id: 'repo_r1' as any,
      target_type: 'repository',
      bidirectional: true,
      created_at: new Date().toISOString(),
      modified_at: new Date().toISOString(),
    });
    expect(added).toBe(true);
    expect(worldModel.model.total_relationships).toBe(1);

    const related = worldModel.getRelatedObjects('proj_r1' as any);
    expect(related.length).toBe(1);
    expect(related[0]?.name).toBe('Child');
  });

  it('should query objects by type and domain', () => {
    worldModel.addObject(createProjectObject('p1' as any, 'P1'));
    worldModel.addObject(createProjectObject('p2' as any, 'P2'));
    worldModel.addObject(createRepositoryObject('r1' as any, 'R1'));

    const projects = worldModel.query({ type: 'project', domain: 'projects' });
    expect(projects.length).toBe(2);

    const repos = worldModel.query({ type: 'repository', domain: 'repositories' });
    expect(repos.length).toBe(1);
  });

  it('should compute engineering physics', () => {
    worldModel.addObject(createProjectObject('p_p1' as any, 'P1'));
    worldModel.addObject(createRepositoryObject('p_r1' as any, 'R1'));

    const physics = worldModel.computeEngineeringPhysics();
    expect(physics.total_objects).toBe(2);
    expect(physics.domain_count).toBeGreaterThan(0);
  });

  it('should track stats', () => {
    worldModel.addObject(createProjectObject('s1' as any, 'S1'));
    const stats = worldModel.stats;
    expect(stats.total_objects).toBe(1);
    expect(stats.domain_breakdown.length).toBe(20);
  });
});

describe('GSPL Object Validation', () => {
  it('should validate a correct GSPL object', () => {
    const obj = createProjectObject('v1' as any, 'Valid');
    const errors = validateGSPLObject(obj);
    expect(errors.filter(e => e.severity === 'error').length).toBe(0);
  });

  it('should reject object with empty ID', () => {
    const obj = createGSPLObject({ id: '' as any, name: 'test', type: 'project', domain: 'projects' });
    const errors = validateGSPLObject(obj);
    expect(errors.some(e => e.field === 'id')).toBe(true);
  });

  it('should reject confidence out of range', () => {
    const obj = createGSPLObject({ id: 'conf_1' as any, name: 'test', type: 'project', domain: 'projects', confidence: 15 as any });
    const errors = validateGSPLObject(obj);
    expect(errors.some(e => e.field === 'confidence')).toBe(true);
  });
});
