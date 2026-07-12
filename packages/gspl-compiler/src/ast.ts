/**
 * GSPL AST - Abstract Syntax Tree Node Types
 * ===========================================
 * Phase 15: Complete GSPL Language - AST definition
 */

export interface SourceLocation { file: string; line: number; column: number; offset: number; }
export interface SourceRange { start: SourceLocation; end: SourceLocation; }

export interface ASTNode { kind: string; range: SourceRange; parent?: ASTNode; }

export type ASTNodeKind =
  | 'Program' | 'DefineDeclaration' | 'EntityDeclaration' | 'RelationshipDeclaration'
  | 'ConstraintDeclaration' | 'GoalDeclaration' | 'WorkflowDeclaration'
  | 'CapabilityDeclaration' | 'PluginDeclaration' | 'TypeExpression'
  | 'PrimitiveType' | 'EnumType' | 'ArrayType' | 'MapType' | 'ReferenceType'
  | 'PropertyDefinition' | 'LiteralExpression' | 'Identifier'
  | 'BinaryExpression' | 'UnaryExpression' | 'CallExpression' | 'ListExpression'
  | 'BlockExpression' | 'IfExpression' | 'ImportDeclaration' | 'Comment' | 'WorkflowStep'
  | 'SeedDeclaration' | 'GeneDeclaration' | 'InvariantDeclaration'
  | 'BreedDeclaration' | 'MutateDeclaration' | 'EvolveDeclaration'
  | 'ComposeDeclaration' | 'ExpandDeclaration' | 'Annotation' | 'GeneReference';

export interface Program extends ASTNode {
  kind: 'Program';
  declarations: Declaration[];
  imports: ImportDeclaration[];
  comments: Comment[];
}

export type Declaration =
  | DefineDeclaration | EntityDeclaration | RelationshipDeclaration
  | ConstraintDeclaration | GoalDeclaration | WorkflowDeclaration
  | CapabilityDeclaration | PluginDeclaration
  | SeedDeclaration | GeneDeclaration | InvariantDeclaration
  | BreedDeclaration | MutateDeclaration | EvolveDeclaration
  | ComposeDeclaration | ExpandDeclaration;

export interface DefineDeclaration extends ASTNode {
  kind: 'DefineDeclaration';
  name: Identifier;
  category: 'entity' | 'relationship' | 'constraint' | 'goal' | 'workflow' | 'capability' | 'plugin';
  properties: PropertyDefinition[];
  body?: BlockExpression;
}

export interface EntityDeclaration extends ASTNode {
  kind: 'EntityDeclaration';
  name: Identifier;
  superType?: Identifier;
  properties: PropertyDefinition[];
  constraints: ConstraintDeclaration[];
  documentation?: string;
}

export interface RelationshipDeclaration extends ASTNode {
  kind: 'RelationshipDeclaration';
  name: Identifier;
  from: TypeExpression;
  to: TypeExpression;
  properties: PropertyDefinition[];
  constraints: ConstraintDeclaration[];
  cardinality?: 'one-to-one' | 'one-to-many' | 'many-to-one' | 'many-to-many';
}

export interface ConstraintDeclaration extends ASTNode {
  kind: 'ConstraintDeclaration';
  name: Identifier;
  check: Expression;
  severity: 'error' | 'warning' | 'info';
  message?: string;
}

export interface GoalDeclaration extends ASTNode {
  kind: 'GoalDeclaration';
  name: Identifier;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  dependencies: Identifier[];
  subGoals: GoalDeclaration[];
  completionCriteria: string[];
  estimatedEffort: number;
}

export interface WorkflowDeclaration extends ASTNode {
  kind: 'WorkflowDeclaration';
  name: Identifier;
  steps: WorkflowStep[];
  onFailure?: Identifier;
  onSuccess?: Identifier;
  timeout?: number;
  parallel: boolean;
}

export interface WorkflowStep extends ASTNode {
  kind: 'WorkflowStep';
  name: Identifier;
  action: Identifier | CallExpression;
  dependsOn: Identifier[];
  retryPolicy?: { maxRetries: number; backoff: number };
  condition?: Expression;
}

export interface CapabilityDeclaration extends ASTNode {
  kind: 'CapabilityDeclaration';
  name: Identifier;
  inputs: PropertyDefinition[];
  outputs: PropertyDefinition[];
  requirements: Identifier[];
  permissions: string[];
  models: string[];
  costEstimate: number;
  latencyEstimateMs: number;
}

export interface PluginDeclaration extends ASTNode {
  kind: 'PluginDeclaration';
  name: Identifier;
  version: string;
  author: string;
  entryPoint: string;
  dependencies: Record<string, string>;
  hooks: Identifier[];
  capabilities: Identifier[];
}

export type TypeExpression = PrimitiveType | EnumType | ArrayType | MapType | ReferenceType;

export interface PrimitiveType extends ASTNode {
  kind: 'PrimitiveType';
  typeName: 'string' | 'number' | 'boolean' | 'any' | 'void' | 'null';
  nullable: boolean;
}

export interface EnumType extends ASTNode { kind: 'EnumType'; values: string[]; }
export interface ArrayType extends ASTNode { kind: 'ArrayType'; elementType: TypeExpression; }
export interface MapType extends ASTNode { kind: 'MapType'; keyType: TypeExpression; valueType: TypeExpression; }
export interface ReferenceType extends ASTNode { kind: 'ReferenceType'; targetName: Identifier; genericArgs?: TypeExpression[]; }

export interface PropertyDefinition extends ASTNode {
  kind: 'PropertyDefinition';
  name: Identifier;
  type: TypeExpression;
  defaultValue?: Expression;
  required: boolean;
  documentation?: string;
  annotations: Annotation[];
}

export interface Annotation { name: string; arguments: Expression[]; }

export type Expression = LiteralExpression | Identifier | BinaryExpression | UnaryExpression | CallExpression | ListExpression | IfExpression;

export interface LiteralExpression extends ASTNode {
  kind: 'LiteralExpression';
  value: string | number | boolean | null;
  literalType: 'string' | 'number' | 'boolean' | 'null';
}

export interface Identifier extends ASTNode { kind: 'Identifier'; name: string; resolved?: ASTNode; }

export interface BinaryExpression extends ASTNode {
  kind: 'BinaryExpression';
  operator: BinaryOperator;
  left: Expression;
  right: Expression;
}

export type BinaryOperator = '+' | '-' | '*' | '/' | '%' | '==' | '!=' | '<' | '>' | '<=' | '>=' | '&&' | '||' | 'in' | 'contains' | 'matches';

export interface UnaryExpression extends ASTNode { kind: 'UnaryExpression'; operator: UnaryOperator; operand: Expression; }
export type UnaryOperator = '!' | '-' | 'not' | 'exists' | 'cyclic';

export interface CallExpression extends ASTNode { kind: 'CallExpression'; callee: Identifier; arguments: Expression[]; }
export interface ListExpression extends ASTNode { kind: 'ListExpression'; elements: Expression[]; }

export interface IfExpression extends ASTNode { kind: 'IfExpression'; condition: Expression; thenBranch: Expression; elseBranch?: Expression; }
export interface BlockExpression extends ASTNode { kind: 'BlockExpression'; statements: ASTNode[]; }

export interface ImportDeclaration extends ASTNode { kind: 'ImportDeclaration'; modulePath: string; importedNames: Identifier[]; alias?: Identifier; }
export interface Comment extends ASTNode { kind: 'Comment'; text: string; isBlock: boolean; }

// ═══════════════ SEED & GENE LANGUAGE CONSTRUCTS (Phase A) ═══════════════

export type GeneType =
  | 'intent' | 'constraint' | 'knowledge' | 'architecture'
  | 'capability' | 'quality' | 'security' | 'deployment'
  | 'learning' | 'evolution' | 'verification' | 'research'
  | 'simulation' | 'memory' | 'interaction' | 'dependency' | 'lineage';

export interface SeedDeclaration extends ASTNode {
  kind: 'SeedDeclaration';
  name: Identifier;
  genes: GeneReference[];
  reasoning?: SeedReasoning;
  requirements?: SeedRequirements;
  architecture?: SeedArchitecture;
  expansion?: SeedExpansion;
  meta?: SeedMeta;
}

export interface GeneReference {
  name: string;
  geneType: GeneType;
  ref?: Identifier;
  kind: 'GeneReference';
}

export interface SeedReasoning {
  problemStatement: string;
  whoItServes: string[];
  designPrinciples: string[];
  alternatives: string[];
}

export interface SeedRequirements {
  functional: string[];
  nonfunctional: string[];
  constraints: string[];
}

export interface SeedArchitecture {
  style: string;
  subsystems: string[];
  interfaces: string[];
}

export interface SeedExpansion {
  strategy: string;
  phases: string[];
  checkpoints: string[];
  estimatedEffort: number;
}

export interface SeedMeta {
  confidence: number;
  completeness: number;
  tags: string[];
  immutableFields: string[];
}

export interface GeneDeclaration extends ASTNode {
  kind: 'GeneDeclaration';
  geneType: GeneType;
  name: Identifier;
  properties: PropertyDefinition[];
  invariants: InvariantDeclaration[];
  dependencies: Identifier[];
  confidence?: number;
  provenance?: string;
  annotations: Annotation[];
}

export interface InvariantDeclaration extends ASTNode {
  kind: 'InvariantDeclaration';
  name: Identifier;
  check: Expression;
  severity: 'error' | 'warning' | 'info';
  message?: string;
}

export interface BreedDeclaration extends ASTNode {
  kind: 'BreedDeclaration';
  left: Identifier;
  right: Identifier;
  selecting?: Identifier[];
}

export interface MutateDeclaration extends ASTNode {
  kind: 'MutateDeclaration';
  target: Identifier;
  properties: PropertyDefinition[];
}

export interface EvolveDeclaration extends ASTNode {
  kind: 'EvolveDeclaration';
  target: Identifier;
  generations: number;
}

export interface ComposeDeclaration extends ASTNode {
  kind: 'ComposeDeclaration';
  left: Identifier;
  right: Identifier;
}

export interface ExpandDeclaration extends ASTNode {
  kind: 'ExpandDeclaration';
  target: Identifier;
  targetDomain: string;
}

// Utilities
export function loc(file: string, line: number, column: number, offset: number): SourceLocation { return { file, line, column, offset }; }
export function range(start: SourceLocation, end: SourceLocation): SourceRange { return { start, end }; }
export function dummyRange(): SourceRange { const d = loc('', 0, 0, 0); return range(d, d); }
export function id(name: string): Identifier { return { kind: 'Identifier', name, range: dummyRange() }; }

export function walkAST(node: ASTNode, visitor: (node: ASTNode, depth: number) => void, depth = 0): void {
  visitor(node, depth);
  const children = getChildren(node);
  for (const child of children) walkAST(child, visitor, depth + 1);
}

export function getChildren(node: ASTNode): ASTNode[] {
  const result: ASTNode[] = [];
  for (const [key, value] of Object.entries(node)) {
    if (key === 'parent' || key === 'kind' || key === 'range' || key === 'resolved') continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item === 'object' && 'kind' in item) result.push(item as ASTNode);
      }
    } else if (value && typeof value === 'object' && 'kind' in value) {
      result.push(value as ASTNode);
    }
  }
  return result;
}
