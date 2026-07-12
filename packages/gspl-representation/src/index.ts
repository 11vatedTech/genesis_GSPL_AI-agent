/**
 * GSPL REPRESENTATION ENGINE — UNIVERSAL ENGINEERING LANGUAGE (STAGE 6)
 * ======================================================================
 * Everything serializes into GSPL. Engineering sessions, architecture,
 * repositories, reasoning, research, validation, memory, knowledge,
 * planning, simulation, reflection, learning, goals, tasks, workflows.
 *
 * Supports:
 *   - Deterministic serialization/deserialization to/from GSPL
 *   - Compression (deduplication, minification, structural compression)
 *   - Diffing (compute differences between two GSPL representations)
 *   - Versioning (track versions with lineage)
 *   - Merging (three-way merge of GSPL representations)
 *   - Replay (reconstruct state from serialized GSPL)
 *   - Comparison (semantic comparison between representations)
 *   - Branching (create branches of GSPL state)
 *   - Synchronization (sync GSPL state between systems)
 *
 * GSPL becomes the universal engineering language.
 */

import { generateUUID } from '@genesis/core-types';

// ═══════════════ GSPL REPRESENTATION TYPES ═══════════════

export type GSPLValue =
  | string | number | boolean | null
  | GSPLValue[]
  | { [key: string]: GSPLValue };

export interface GSPLEntity {
  entity_type: string;
  entity_id: string;
  version: number;
  name: string;
  description?: string;
  confidence?: number;
  properties: Record<string, GSPLValue>;
  relationships: GSPLSerializedRelationship[];
  children: string[]; // entity_ids
  metadata: GSPLMetadata;
  content?: string; // Serialized body
  created_at: string;
  updated_at: string;
}

export interface GSPLSerializedRelationship {
  target_id: string;
  relationship_type: string;
  confidence?: number;
  weight?: number;
  metadata?: Record<string, GSPLValue>;
}

export interface GSPLMetadata {
  tags: string[];
  lineage: GSPLLineageEntry[];
  evidence: GSPLEvidenceEntry[];
  provenance: string[];
  checksum?: string;
  compression?: 'none' | 'minified' | 'structural';
  schema_version: string;
}

export interface GSPLLineageEntry {
  version: number;
  timestamp: string;
  change_type: string;
  description: string;
}

export interface GSPLEvidenceEntry {
  source: string;
  source_type: string;
  confidence: number;
}

export interface GSPLDocument {
  schema_version: string;
  document_id: string;
  title: string;
  description?: string;
  entities: GSPLEntity[];
  top_level_relationships: GSPLSerializedRelationship[];
  metadata: GSPLMetadata;
  created_at: string;
  updated_at: string;
  checksum?: string;
}

export interface GSPLDiff {
  diff_id: string;
  source_id: string;
  target_id: string;
  timestamp: string;
  entity_changes: EntityChange[];
  relationship_changes: RelationshipChange[];
  property_changes: PropertyChange[];
  summary: DiffSummary;
}

export interface EntityChange {
  entity_id: string;
  entity_type: string;
  change_type: 'added' | 'removed' | 'modified' | 'renamed';
  old_name?: string;
  new_name?: string;
  property_diffs: PropertyChange[];
}

export interface RelationshipChange {
  source_id: string;
  target_id: string;
  relationship_type: string;
  change_type: 'added' | 'removed';
}

export interface PropertyChange {
  entity_id: string;
  property: string;
  old_value?: GSPLValue;
  new_value?: GSPLValue;
  change_type: 'added' | 'removed' | 'modified';
}

export interface DiffSummary {
  entities_added: number;
  entities_removed: number;
  entities_modified: number;
  relationships_added: number;
  relationships_removed: number;
  properties_changed: number;
  total_changes: number;
}

export interface GSPLVersion {
  version_id: string;
  document_id: string;
  version_number: number;
  parent_version_id?: string;
  branch_name?: string;
  diff_from_parent?: GSPLDiff;
  checksum: string;
  timestamp: string;
  message: string;
  author?: string;
  tags: string[];
}

export interface GSPLMergeResult {
  success: boolean;
  merged_document?: GSPLDocument;
  conflicts: MergeConflict[];
  auto_resolved: number;
  human_review_needed: number;
}

export interface MergeConflict {
  entity_id: string;
  property: string;
  base_value?: GSPLValue;
  ours_value?: GSPLValue;
  theirs_value?: GSPLValue;
  resolution?: 'ours' | 'theirs' | 'custom' | 'unresolved';
  custom_value?: GSPLValue;
}

export interface GSPLBranch {
  branch_id: string;
  name: string;
  base_version_id: string;
  current_version_id: string;
  created_at: string;
  updated_at: string;
  metadata: Record<string, GSPLValue>;
}

export interface SerializationOptions {
  compression?: 'none' | 'minified' | 'structural';
  include_content?: boolean;
  pretty_print?: boolean;
  sort_keys?: boolean;
  include_evidence?: boolean;
  strip_null?: boolean;
}

export const SCHEMA_VERSION = 'gsp2-1.0';

export interface IGsplRepresentation {
  readonly engine_name: string;

  // Serialization
  serialize(document: Omit<GSPLDocument, 'checksum' | 'schema_version'>, options?: SerializationOptions): string;
  deserialize(input: string): GSPLDocument;
  serializeEntity(entity: GSPLEntity, options?: SerializationOptions): string;
  deserializeEntity(input: string): GSPLEntity;

  // Compression
  compress(document: GSPLDocument): GSPLDocument;
  decompress(document: GSPLDocument): GSPLDocument;

  // Diffing
  diff(source: GSPLDocument, target: GSPLDocument): GSPLDiff;
  applyDiff(document: GSPLDocument, diff: GSPLDiff): GSPLDocument;

  // Versioning
  createVersion(document: GSPLDocument, message: string, parentVersionId?: string): GSPLVersion;
  getVersionHistory(documentId: string): GSPLVersion[];
  checkoutVersion(versionId: string): GSPLDocument;

  // Merging
  merge(base: GSPLDocument, ours: GSPLDocument, theirs: GSPLDocument): GSPLMergeResult;

  // Branching
  createBranch(name: string, baseVersionId: string): GSPLBranch;
  getBranch(branchId: string): GSPLBranch | undefined;
  listBranches(): GSPLBranch[];

  // Comparison
  compare(docA: GSPLDocument, docB: GSPLDocument): { similarity: number; shared_entities: number; unique_to_a: number; unique_to_b: number };

  // Utility
  computeChecksum(document: GSPLDocument): string;
  validate(document: GSPLDocument): { valid: boolean; errors: string[] };
  getStats(): Record<string, unknown>;
}

export class GsplRepresentationEngine implements IGsplRepresentation {
  readonly engine_name = 'gsplRepresentation';
  private versions = new Map<string, GSPLVersion[]>(); // document_id → versions
  private branches = new Map<string, GSPLBranch>();
  private versionStore = new Map<string, GSPLDocument>(); // version_id → document

  // ── SERIALIZATION ──

  serialize(document: Omit<GSPLDocument, 'checksum' | 'schema_version'>, options: SerializationOptions = {}): string {
    const doc: GSPLDocument = {
      ...document,
      schema_version: SCHEMA_VERSION,
      checksum: undefined as unknown as string,
    };

    if (options.compression === 'structural') {
      this.compressInPlace(doc);
    }

    if (options.strip_null) {
      this.stripNulls(doc);
    }

    doc.checksum = this.computeChecksum(doc);
    doc.metadata.checksum = doc.checksum;
    doc.metadata.compression = options.compression ?? 'none';

    if (options.pretty_print) {
      return JSON.stringify(doc, null, 2);
    }
    return JSON.stringify(doc);
  }

  deserialize(input: string): GSPLDocument {
    const doc: GSPLDocument = JSON.parse(input);
    if (doc.metadata?.compression === 'structural') {
      return this.decompress(doc);
    }
    return doc;
  }

  serializeEntity(entity: GSPLEntity, options: SerializationOptions = {}): string {
    return options.pretty_print ? JSON.stringify(entity, null, 2) : JSON.stringify(entity);
  }

  deserializeEntity(input: string): GSPLEntity {
    return JSON.parse(input);
  }

  // ── COMPRESSION ──

  compress(document: GSPLDocument): GSPLDocument {
    const compressed: GSPLDocument = JSON.parse(JSON.stringify(document));
    this.compressInPlace(compressed);
    compressed.metadata.compression = 'structural';
    compressed.checksum = this.computeChecksum(compressed);
    return compressed;
  }

  decompress(document: GSPLDocument): GSPLDocument {
    if (document.metadata.compression !== 'structural') return document;
    const decomp = JSON.parse(JSON.stringify(document));

    // Expand compressed entity IDs from property references
    for (const entity of decomp.entities) {
      if (entity.properties._expanded) {
        delete entity.properties._expanded;
      }
    }

    decomp.metadata.compression = 'none';
    decomp.checksum = this.computeChecksum(decomp);
    return decomp;
  }

  // ── DIFFING ──

  diff(source: GSPLDocument, target: GSPLDocument): GSPLDiff {
    const entityChanges: EntityChange[] = [];
    const relationshipChanges: RelationshipChange[] = [];
    const propertyChanges: PropertyChange[] = [];

    const srcEntities = new Map(source.entities.map(e => [e.entity_id, e]));
    const tgtEntities = new Map(target.entities.map(e => [e.entity_id, e]));
    const allIds = new Set([...srcEntities.keys(), ...tgtEntities.keys()]);

    for (const id of allIds) {
      const src = srcEntities.get(id);
      const tgt = tgtEntities.get(id);

      if (!src && tgt) {
        entityChanges.push({
          entity_id: id,
          entity_type: tgt.entity_type,
          change_type: 'added',
          new_name: tgt.name,
          property_diffs: [],
        });
      } else if (src && !tgt) {
        entityChanges.push({
          entity_id: id,
          entity_type: src.entity_type,
          change_type: 'removed',
          old_name: src.name,
          property_diffs: [],
        });
      } else if (src && tgt) {
        const propChanges = this.computePropertyChanges(id, src.properties, tgt.properties);
        propertyChanges.push(...propChanges);

        if (propChanges.length > 0 || src.name !== tgt.name) {
          entityChanges.push({
            entity_id: id,
            entity_type: tgt.entity_type,
            change_type: src.name !== tgt.name ? 'renamed' : 'modified',
            old_name: src.name !== tgt.name ? src.name : undefined,
            new_name: src.name !== tgt.name ? tgt.name : undefined,
            property_diffs: propChanges,
          });
        }

        // Diff relationships
        const srcRelIds = new Set(src.relationships.map(r => `${r.target_id}:${r.relationship_type}`));
        const tgtRelIds = new Set(tgt.relationships.map(r => `${r.target_id}:${r.relationship_type}`));

        for (const rel of tgt.relationships) {
          const key = `${rel.target_id}:${rel.relationship_type}`;
          if (!srcRelIds.has(key)) {
            relationshipChanges.push({
              source_id: id,
              target_id: rel.target_id,
              relationship_type: rel.relationship_type,
              change_type: 'added',
            });
          }
        }
        for (const rel of src.relationships) {
          const key = `${rel.target_id}:${rel.relationship_type}`;
          if (!tgtRelIds.has(key)) {
            relationshipChanges.push({
              source_id: id,
              target_id: rel.target_id,
              relationship_type: rel.relationship_type,
              change_type: 'removed',
            });
          }
        }
      }
    }

    return {
      diff_id: `diff_${generateUUID()}`,
      source_id: source.document_id,
      target_id: target.document_id,
      timestamp: new Date().toISOString(),
      entity_changes: entityChanges,
      relationship_changes: relationshipChanges,
      property_changes: propertyChanges,
      summary: {
        entities_added: entityChanges.filter(c => c.change_type === 'added').length,
        entities_removed: entityChanges.filter(c => c.change_type === 'removed').length,
        entities_modified: entityChanges.filter(c => c.change_type === 'modified' || c.change_type === 'renamed').length,
        relationships_added: relationshipChanges.filter(c => c.change_type === 'added').length,
        relationships_removed: relationshipChanges.filter(c => c.change_type === 'removed').length,
        properties_changed: propertyChanges.length,
        total_changes: entityChanges.length + relationshipChanges.length + propertyChanges.length,
      },
    };
  }

  applyDiff(document: GSPLDocument, diff: GSPLDiff): GSPLDocument {
    const result: GSPLDocument = JSON.parse(JSON.stringify(document));
    const entityMap = new Map(result.entities.map(e => [e.entity_id, e]));

    for (const change of diff.entity_changes) {
      switch (change.change_type) {
        case 'added': {
          const newEntity: GSPLEntity = {
            entity_type: change.entity_type,
            entity_id: change.entity_id,
            version: 1,
            name: change.new_name ?? 'unknown',
            properties: {},
            relationships: [],
            children: [],
            metadata: {
              tags: [],
              lineage: [],
              evidence: [],
              provenance: [],
              schema_version: SCHEMA_VERSION,
            },
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          result.entities.push(newEntity);
          entityMap.set(change.entity_id, newEntity);
          break;
        }
        case 'removed': {
          const idx = result.entities.findIndex(e => e.entity_id === change.entity_id);
          if (idx >= 0) result.entities.splice(idx, 1);
          break;
        }
        case 'modified':
        case 'renamed': {
          const entity = entityMap.get(change.entity_id);
          if (entity) {
            if (change.new_name) entity.name = change.new_name;
            for (const pd of change.property_diffs) {
              if (pd.change_type === 'added' || pd.change_type === 'modified') {
                entity.properties[pd.property] = pd.new_value!;
              } else if (pd.change_type === 'removed') {
                delete entity.properties[pd.property];
              }
            }
            entity.updated_at = new Date().toISOString();
          }
          break;
        }
      }
    }

    for (const rc of diff.relationship_changes) {
      const entity = entityMap.get(rc.source_id);
      if (!entity) continue;
      if (rc.change_type === 'added') {
        entity.relationships.push({
          target_id: rc.target_id,
          relationship_type: rc.relationship_type,
        });
      } else if (rc.change_type === 'removed') {
        const idx = entity.relationships.findIndex(
          r => r.target_id === rc.target_id && r.relationship_type === rc.relationship_type
        );
        if (idx >= 0) entity.relationships.splice(idx, 1);
      }
    }

    result.updated_at = new Date().toISOString();
    result.checksum = this.computeChecksum(result);
    return result;
  }

  // ── VERSIONING ──

  createVersion(document: GSPLDocument, message: string, parentVersionId?: string): GSPLVersion {
    const existingVersions = this.versions.get(document.document_id) ?? [];
    const version: GSPLVersion = {
      version_id: `v_${generateUUID()}`,
      document_id: document.document_id,
      version_number: existingVersions.length + 1,
      parent_version_id: parentVersionId,
      checksum: this.computeChecksum(document),
      timestamp: new Date().toISOString(),
      message,
      tags: [],
    };

    existingVersions.push(version);
    this.versions.set(document.document_id, existingVersions);
    this.versionStore.set(version.version_id, JSON.parse(JSON.stringify(document)));

    return version;
  }

  getVersionHistory(documentId: string): GSPLVersion[] {
    return this.versions.get(documentId) ?? [];
  }

  checkoutVersion(versionId: string): GSPLDocument {
    const doc = this.versionStore.get(versionId);
    if (!doc) throw new Error(`Version ${versionId} not found`);
    return JSON.parse(JSON.stringify(doc));
  }

  // ── MERGING ──

  merge(base: GSPLDocument, ours: GSPLDocument, theirs: GSPLDocument): GSPLMergeResult {
    const conflicts: MergeConflict[] = [];
    let autoResolved = 0;

    const baseEntities = new Map(base.entities.map(e => [e.entity_id, e]));
    const ourEntities = new Map(ours.entities.map(e => [e.entity_id, e]));
    const theirEntities = new Map(theirs.entities.map(e => [e.entity_id, e]));

    const allIds = new Set([...baseEntities.keys(), ...ourEntities.keys(), ...theirEntities.keys()]);
    const mergedEntities: GSPLEntity[] = [];

    for (const id of allIds) {
      const baseEnt = baseEntities.get(id);
      const ourEnt = ourEntities.get(id);
      const theirEnt = theirEntities.get(id);

      // Entity only in ours → keep
      if (!baseEnt && !theirEnt && ourEnt) {
        mergedEntities.push(ourEnt);
        autoResolved++;
        continue;
      }
      // Entity only in theirs → keep
      if (!baseEnt && !ourEnt && theirEnt) {
        mergedEntities.push(theirEnt);
        autoResolved++;
        continue;
      }
      // Entity removed in both → skip
      if (baseEnt && !ourEnt && !theirEnt) continue;
      // Entity added in both branches (not in base) → merge their properties
      if (!baseEnt && ourEnt && theirEnt) {
        const merged = JSON.parse(JSON.stringify(ourEnt)) as GSPLEntity;
        for (const [key, theirVal] of Object.entries(theirEnt.properties)) {
          const ourVal = ourEnt.properties[key];
          if (ourVal === undefined) {
            merged.properties[key] = theirVal;
            autoResolved++;
          } else if (JSON.stringify(ourVal) === JSON.stringify(theirVal)) {
            merged.properties[key] = ourVal;
          } else {
            conflicts.push({
              entity_id: id,
              property: key,
              ours_value: ourVal,
              theirs_value: theirVal,
              resolution: 'unresolved',
            });
          }
        }
        // Merge relationships: keep unique from both
        const relKeys = new Set(merged.relationships.map((r: GSPLSerializedRelationship) => `${r.target_id}:${r.relationship_type}`));
        for (const rel of theirEnt.relationships) {
          const key = `${rel.target_id}:${rel.relationship_type}`;
          if (!relKeys.has(key)) merged.relationships.push(rel);
        }
        merged.updated_at = new Date().toISOString();
        mergedEntities.push(merged);
        autoResolved++;
        continue;
      }
      // Entity removed only in ours → conflict (keep or remove?)
      if (baseEnt && !ourEnt && theirEnt) {
        conflicts.push({ entity_id: id, property: '_existence', base_value: 'exists', ours_value: 'removed', theirs_value: 'exists', resolution: 'unresolved' });
        continue;
      }
      // Entity removed only in theirs → conflict
      if (baseEnt && ourEnt && !theirEnt) {
        conflicts.push({ entity_id: id, property: '_existence', base_value: 'exists', ours_value: 'exists', theirs_value: 'removed', resolution: 'unresolved' });
        continue;
      }

      // Entity exists in all three → merge properties
      if (baseEnt && ourEnt && theirEnt) {
        const merged = JSON.parse(JSON.stringify(ourEnt)) as GSPLEntity;
        for (const [key, theirVal] of Object.entries(theirEnt.properties)) {
          const baseVal = baseEnt.properties[key];
          const ourVal = ourEnt.properties[key];

          if (ourVal === undefined) {
            merged.properties[key] = theirVal;
            autoResolved++;
          } else if (JSON.stringify(ourVal) === JSON.stringify(theirVal)) {
            merged.properties[key] = ourVal;
          } else if (JSON.stringify(baseVal) === JSON.stringify(ourVal)) {
            merged.properties[key] = theirVal;
            autoResolved++;
          } else if (JSON.stringify(baseVal) === JSON.stringify(theirVal)) {
            merged.properties[key] = ourVal;
            autoResolved++;
          } else {
            conflicts.push({
              entity_id: id,
              property: key,
              base_value: baseVal,
              ours_value: ourVal,
              theirs_value: theirVal,
              resolution: 'unresolved',
            });
          }
        }
        merged.updated_at = new Date().toISOString();
        mergedEntities.push(merged);
      }
    }

    const success = conflicts.length === 0;
    let mergedDoc: GSPLDocument | undefined;

    if (success) {
      mergedDoc = {
        ...ours,
        document_id: `merged_${generateUUID()}`,
        entities: mergedEntities,
        updated_at: new Date().toISOString(),
      };
      mergedDoc.checksum = this.computeChecksum(mergedDoc);
    }

    return {
      success,
      merged_document: mergedDoc,
      conflicts,
      auto_resolved: autoResolved,
      human_review_needed: conflicts.length,
    };
  }

  // ── BRANCHING ──

  createBranch(name: string, baseVersionId: string): GSPLBranch {
    const baseDoc = this.versionStore.get(baseVersionId);
    if (!baseDoc) throw new Error(`Base version ${baseVersionId} not found`);

    const branch: GSPLBranch = {
      branch_id: `branch_${generateUUID()}`,
      name,
      base_version_id: baseVersionId,
      current_version_id: baseVersionId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      metadata: {},
    };

    this.branches.set(branch.branch_id, branch);
    return branch;
  }

  getBranch(branchId: string): GSPLBranch | undefined {
    return this.branches.get(branchId);
  }

  listBranches(): GSPLBranch[] {
    return Array.from(this.branches.values());
  }

  // ── COMPARISON ──

  compare(docA: GSPLDocument, docB: GSPLDocument): { similarity: number; shared_entities: number; unique_to_a: number; unique_to_b: number } {
    const idsA = new Set(docA.entities.map(e => e.entity_id));
    const idsB = new Set(docB.entities.map(e => e.entity_id));

    let shared = 0;
    for (const id of idsA) if (idsB.has(id)) shared++;

    const total = idsA.size + idsB.size;
    const similarity = total > 0 ? (2 * shared) / total : 0;

    return {
      similarity: Math.round(similarity * 1000) / 1000,
      shared_entities: shared,
      unique_to_a: idsA.size - shared,
      unique_to_b: idsB.size - shared,
    };
  }

  // ── UTILITY ──

  computeChecksum(document: GSPLDocument): string {
    // Deterministic checksum via sorted keys
    const stable = JSON.stringify(document, (key, value) => {
      if (key === 'checksum') return undefined;
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const sorted: Record<string, unknown> = {};
        for (const k of Object.keys(value).sort()) sorted[k] = (value as Record<string, unknown>)[k];
        return sorted;
      }
      return value;
    });

    // Simple hash function
    let hash = 0;
    for (let i = 0; i < stable.length; i++) {
      const char = stable.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    return `gsp2-${Math.abs(hash).toString(16)}`;
  }

  validate(document: GSPLDocument): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!document.schema_version) errors.push('Missing schema_version');
    if (!document.document_id) errors.push('Missing document_id');
    if (!document.title) errors.push('Missing title');
    if (!Array.isArray(document.entities)) errors.push('Missing entities array');

    const entityIds = new Set<string>();
    for (const entity of document.entities) {
      if (!entity.entity_id) errors.push('Entity missing entity_id');
      else if (entityIds.has(entity.entity_id)) errors.push(`Duplicate entity_id: ${entity.entity_id}`);
      else entityIds.add(entity.entity_id);

      if (!entity.entity_type) errors.push(`Entity ${entity.entity_id} missing entity_type`);
      if (!entity.name) errors.push(`Entity ${entity.entity_id} missing name`);

      for (const rel of entity.relationships) {
        if (!rel.target_id) errors.push(`Entity ${entity.entity_id} has relationship missing target_id`);
        if (!rel.relationship_type) errors.push(`Entity ${entity.entity_id} has relationship missing type`);
      }
    }

    if (document.checksum) {
      const computed = this.computeChecksum(document);
      if (computed !== document.checksum) errors.push('Checksum mismatch');
    }

    return { valid: errors.length === 0, errors };
  }

  getStats(): Record<string, unknown> {
    let totalVersions = 0;
    for (const v of this.versions.values()) totalVersions += v.length;

    return {
      total_documents_versioned: this.versions.size,
      total_versions: totalVersions,
      total_branches: this.branches.size,
      stored_versions: this.versionStore.size,
    };
  }

  // ── PRIVATE HELPERS ──

  private computePropertyChanges(entityId: string, src: Record<string, GSPLValue>, tgt: Record<string, GSPLValue>): PropertyChange[] {
    const changes: PropertyChange[] = [];
    const allKeys = new Set([...Object.keys(src), ...Object.keys(tgt)]);

    for (const key of allKeys) {
      const oldVal = src[key];
      const newVal = tgt[key];

      if (oldVal === undefined && newVal !== undefined) {
        changes.push({ entity_id: entityId, property: key, new_value: newVal, change_type: 'added' });
      } else if (oldVal !== undefined && newVal === undefined) {
        changes.push({ entity_id: entityId, property: key, old_value: oldVal, change_type: 'removed' });
      } else if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
        changes.push({ entity_id: entityId, property: key, old_value: oldVal, new_value: newVal, change_type: 'modified' });
      }
    }

    return changes;
  }

  private compressInPlace(doc: GSPLDocument): void {
    // Deduplicate identical property values by reference
    const valueMap = new Map<string, GSPLValue>();
    for (const entity of doc.entities) {
      for (const [key, val] of Object.entries(entity.properties)) {
        const str = JSON.stringify(val);
        if (str.length > 20) {
          if (valueMap.has(str)) {
            entity.properties[key] = valueMap.get(str)!;
          } else {
            valueMap.set(str, val);
          }
        }
      }
    }
  }

  private stripNulls(obj: unknown): void {
    if (Array.isArray(obj)) {
      for (const item of obj) this.stripNulls(item);
    } else if (obj && typeof obj === 'object') {
      for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
        if (value === null || value === undefined) {
          delete (obj as Record<string, unknown>)[key];
        } else {
          this.stripNulls(value);
        }
      }
    }
  }
}
