/** GSPL Core Type Definitions */

export type GSPLObjectId = string & { readonly __brand: 'GSPLObjectId' };

export type GSPLObjectType =
  | 'project' | 'repository' | 'module' | 'architecture'
  | 'knowledge' | 'decision' | 'pattern' | 'concept'
  | 'plan' | 'task' | 'milestone' | 'goal'
  | 'execution' | 'validation' | 'observation'
  | 'memory' | 'reflection' | 'benchmark'
  | 'research' | 'hypothesis' | 'experiment'
  | 'class' | 'function' | 'interface' | 'enum' | 'type'
  | 'file' | 'directory' | 'dependency' | 'constraint'
  | 'requirement' | 'feature' | 'bug' | 'issue'
  | 'pull_request' | 'commit' | 'release' | 'branch'
  | 'intent' | 'capability' | 'model' | 'route'
  | 'plugin' | 'extension' | 'tool' | 'skill'
  | 'perception' | 'understanding' | 'simulation'
  | 'user' | 'role' | 'permission' | 'policy'
  | 'secret' | 'audit_log' | 'sandbox'
  | 'deployment' | 'service' | 'database' | 'cache'
  | 'queue' | 'storage' | 'network'
  | 'image' | 'audio' | 'video' | 'document' | 'diagram'
  | 'dom_tree' | 'browser_tab' | 'terminal_session'
  | 'world_model' | 'reality_snapshot' | 'synchronization'
  | 'cognitive_state' | 'runtime_config' | 'system';

export type WorldModelDomain =
  | 'projects' | 'repositories' | 'architecture' | 'knowledge'
  | 'planning' | 'execution' | 'memory' | 'research'
  | 'business' | 'security' | 'infrastructure' | 'models'
  | 'users' | 'capabilities' | 'plugins' | 'browser'
  | 'desktop' | 'documentation' | 'testing' | 'deployment';

export type LifecycleState =
  | 'conceptual' | 'draft' | 'proposed' | 'approved'
  | 'in_progress' | 'implemented' | 'validated'
  | 'deprecated' | 'archived' | 'deleted';

export type ValidationStatus =
  | 'unvalidated' | 'validating' | 'passed' | 'failed'
  | 'partial' | 'waived' | 'blocked';

export type SyncState =
  | 'synced' | 'dirty' | 'syncing' | 'conflict'
  | 'stale' | 'orphaned' | 'error';

export type ConfidenceLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type SecurityClassification =
  | 'public' | 'internal' | 'confidential' | 'restricted' | 'secret';

export type DeletionPolicy =
  | 'permanent' | 'soft_delete' | 'archive' | 'retain_for_audit' | 'cascade';
