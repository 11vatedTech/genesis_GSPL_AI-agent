/**
 * GSPL PARSER - Recursive Descent Parser
 * ======================================
 * Phase 15: Complete GSPL Language
 */

import {
  type Program, type Declaration, type Expression,
  type TypeExpression, type PropertyDefinition,
  type EntityDeclaration, type RelationshipDeclaration,
  type ConstraintDeclaration, type GoalDeclaration,
  type WorkflowDeclaration, type CapabilityDeclaration,
  type PluginDeclaration, type DefineDeclaration,
  type WorkflowStep, type ImportDeclaration,
  type Identifier, type LiteralExpression,
  type BinaryExpression, type UnaryExpression,
  type CallExpression, type ListExpression,
  type PrimitiveType, type EnumType, type ArrayType, type MapType, type ReferenceType,
  type BlockExpression, type IfExpression,
  type ASTNode, type BinaryOperator, type UnaryOperator,
  type SeedDeclaration, type GeneDeclaration, type InvariantDeclaration,
  type BreedDeclaration, type MutateDeclaration, type EvolveDeclaration,
  type ComposeDeclaration, type ExpandDeclaration,
  type GeneType, type GeneReference,
  type SeedReasoning, type SeedRequirements, type SeedArchitecture,
  type SeedExpansion, type SeedMeta,
  type Annotation,
  loc, range, dummyRange, type SourceLocation, type SourceRange,
} from './ast';

import { GsplLexer, type Token, type TokenKind } from './lexer';

export interface GsplParseError {
  message: string;
  location: SourceRange;
}

export class GsplParser {
  private lexer!: GsplLexer;
  private errors: GsplParseError[] = [];
  private file = '<input>';

  parse(source: string, file = '<input>'): { program: Program; errors: GsplParseError[] } {
    this.file = file;
    this.lexer = new GsplLexer(source, file);
    this.lexer.tokenize();
    this.errors = [];

    const program = this.parseProgram();
    return { program, errors: this.errors };
  }

  /** Helper: parse comma-separated items in brackets */
  private parseBracketList<T>(parser: () => T): T[] {
    const items: T[] = [];
    this.expect('LBRACKET');
    while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
      items.push(parser());
      if (this.peek().kind === 'COMMA') this.advance();
      else break;
    }
    this.expect('RBRACKET');
    return items;
  }

  // ═══════════════ PROGRAM ═══════════════

  private parseProgram(): Program {
    const start = this.currentLocation();
    const declarations: Declaration[] = [];
    const imports: ImportDeclaration[] = [];

    while (this.peek().kind !== 'EOF') {
      const tok = this.peek();
      if (tok.kind === 'KW_IMPORT') {
        imports.push(this.parseImport());
      } else if (tok.kind === 'KW_SEED') {
        declarations.push(this.parseSeed());
      } else if (tok.kind === 'KW_GENE') {
        declarations.push(this.parseGene());
      } else if (tok.kind === 'KW_INVARIANT') {
        declarations.push(this.parseInvariant());
      } else if (tok.kind === 'KW_BREED') {
        declarations.push(this.parseBreed());
      } else if (tok.kind === 'KW_MUTATE') {
        declarations.push(this.parseMutate());
      } else if (tok.kind === 'KW_EVOLVE') {
        declarations.push(this.parseEvolve());
      } else if (tok.kind === 'KW_COMPOSE') {
        declarations.push(this.parseCompose());
      } else if (tok.kind === 'KW_EXPAND') {
        declarations.push(this.parseExpand());
      } else if (tok.kind === 'KW_DEFINE') {
        declarations.push(this.parseDefine());
      } else if (tok.kind === 'KW_ENTITY') {
        declarations.push(this.parseEntity());
      } else if (tok.kind === 'KW_RELATIONSHIP') {
        declarations.push(this.parseRelationship());
      } else if (tok.kind === 'KW_CONSTRAINT') {
        declarations.push(this.parseConstraint());
      } else if (tok.kind === 'KW_GOAL') {
        declarations.push(this.parseGoal());
      } else if (tok.kind === 'KW_WORKFLOW') {
        declarations.push(this.parseWorkflow());
      } else if (tok.kind === 'KW_CAPABILITY') {
        declarations.push(this.parseCapability());
      } else if (tok.kind === 'KW_PLUGIN') {
        declarations.push(this.parsePlugin());
      } else if (tok.kind === 'SEMICOLON') {
        this.advance();
      } else {
        this.error(`Unexpected token: ${tok.text}`, tok);
        this.advance();
      }
    }

    const end = this.currentLocation();
    return {
      kind: 'Program',
      range: range(start, end),
      declarations,
      imports,
      comments: [],
    };
  }

  // ═══════════════ SEED DECLARATION ═══════════════

  private parseSeed(): SeedDeclaration {
    const start = this.currentLocation();
    this.expect('KW_SEED');
    const name = this.parseIdentifier();
    this.expect('LBRACE');
    const genes: GeneReference[] = [];
    let reasoning: SeedReasoning | undefined;
    let requirements: SeedRequirements | undefined;
    let architecture: SeedArchitecture | undefined;
    let expansion: SeedExpansion | undefined;
    let meta: SeedMeta | undefined;      // Sub-block identifiers that must be matched BEFORE the gene-type branch,
      // because they would otherwise be mis-parsed as geneType identifiers.
      const seedSubBlocks = new Set(['reasoning', 'requirements', 'architecture', 'expansion', 'meta']);

    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();

      if (tok.kind === 'KW_EXPANSION') {
        this.advance();
        expansion = this.parseSeedExpansion();
        if (this.peek().kind === 'COMMA') this.advance();
      }
      else if (tok.kind === 'IDENTIFIER' && seedSubBlocks.has(tok.text)) {
        const idText = tok.text;
        this.advance();
        if (idText === 'reasoning') reasoning = this.parseSeedReasoning();
        else if (idText === 'requirements') requirements = this.parseSeedRequirements();
        else if (idText === 'architecture') architecture = this.parseSeedArchitecture();
        else if (idText === 'meta') meta = this.parseSeedMeta();
        if (this.peek().kind === 'COMMA') this.advance();
      }
      // Gene references — `geneType: GeneName`
      else if (tok.kind === 'IDENTIFIER' || this.isGeneTypeKeyword(tok.kind)) {
        const geneType = this.parseGeneType();
        this.expect('COLON');
        const geneName = this.parseIdentifier();
        genes.push({ name: geneName.name, geneType, ref: geneName, kind: 'GeneReference' });
        if (this.peek().kind === 'COMMA') this.advance();
      }
      else {
        this.advance();
      }
    }
    this.expect('RBRACE');

    return {
      kind: 'SeedDeclaration',
      range: range(start, this.currentLocation()),
      name, genes, reasoning, requirements, architecture, expansion, meta,
    };
  }

  private parseSeedReasoning(): SeedReasoning {
    this.expect('LBRACE');
    let problemStatement = '';
    const whoItServes: string[] = [];
    const designPrinciples: string[] = [];
    const alternatives: string[] = [];
    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();
      if (tok.kind === 'IDENTIFIER') {
        const id = this.parseIdentifier();
        this.expect('COLON');
        if (id.name === 'problem_statement') {
          if (this.peek().kind === 'STRING_LITERAL') problemStatement = String(this.advance().value ?? '');
        } else if (id.name === 'who_it_serves') {
          this.expect('LBRACKET');
          while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
            if (this.peek().kind === 'STRING_LITERAL') whoItServes.push(String(this.advance().value ?? ''));
            if (this.peek().kind === 'COMMA') this.advance(); else break;
          }
          this.expect('RBRACKET');
        } else if (id.name === 'design_principles') {
          this.expect('LBRACKET');
          while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
            if (this.peek().kind === 'STRING_LITERAL') designPrinciples.push(String(this.advance().value ?? ''));
            if (this.peek().kind === 'COMMA') this.advance(); else break;
          }
          this.expect('RBRACKET');
        } else if (id.name === 'alternatives') {
          this.expect('LBRACKET');
          while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
            if (this.peek().kind === 'STRING_LITERAL') alternatives.push(String(this.advance().value ?? ''));
            if (this.peek().kind === 'COMMA') this.advance(); else break;
          }
          this.expect('RBRACKET');
        } else {
          this.parseExpression(); // skip unknown
        }
      } else { this.advance(); }
      if (this.peek().kind === 'COMMA') this.advance();
    }
    this.expect('RBRACE');
    return { problemStatement, whoItServes, designPrinciples, alternatives };
  }

  private parseSeedRequirements(): SeedRequirements {
    this.expect('LBRACE');
    const functional: string[] = [];
    const nonfunctional: string[] = [];
    const constraints: string[] = [];
    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();
      if (tok.kind === 'IDENTIFIER') {
        const id = this.parseIdentifier();
        this.expect('COLON');
        if (id.name === 'functional') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'STRING_LITERAL') functional.push(String(this.advance().value ?? ''));
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        } else if (id.name === 'nonfunctional') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'STRING_LITERAL') nonfunctional.push(String(this.advance().value ?? ''));
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        } else if (id.name === 'constraints') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'STRING_LITERAL') constraints.push(String(this.advance().value ?? ''));
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        }
      } else { this.advance(); }
      if (this.peek().kind === 'COMMA') this.advance();
    }
    this.expect('RBRACE');
    return { functional, nonfunctional, constraints };
  }

  private parseSeedArchitecture(): SeedArchitecture {
    this.expect('LBRACE');
    let style = '';
    const subsystems: string[] = [];
    const interfaces: string[] = [];
    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();
      if (tok.kind === 'IDENTIFIER') {
        const id = this.parseIdentifier();
        this.expect('COLON');
        if (id.name === 'style') {
          if (this.peek().kind === 'STRING_LITERAL') style = String(this.advance().value ?? '');
        } else if (id.name === 'subsystems') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'STRING_LITERAL') subsystems.push(String(this.advance().value ?? ''));
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        } else if (id.name === 'interfaces') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'STRING_LITERAL') interfaces.push(String(this.advance().value ?? ''));
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        }
      } else { this.advance(); }
      if (this.peek().kind === 'COMMA') this.advance();
    }
    this.expect('RBRACE');
    return { style, subsystems, interfaces };
  }

  private parseSeedExpansion(): SeedExpansion {
    this.expect('LBRACE');
    let strategy = '';
    const phases: string[] = [];
    const checkpoints: string[] = [];
    let estimatedEffort = 0;
    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();
      // The keys `strategy`, `phases`, `checkpoints` may tokenize as KW_STRATEGY/
      // KW_PHASES/KW_CHECKPOINTS (lexer reserved) rather than IDENTIFIER, so
      // accept either form.
      if (tok.kind === 'IDENTIFIER' || tok.kind === 'KW_STRATEGY' || tok.kind === 'KW_PHASES' || tok.kind === 'KW_CHECKPOINTS') {
        const idName = this.advance().text;
        this.expect('COLON');
        if (idName === 'strategy') {
          if (this.peek().kind === 'STRING_LITERAL') strategy = String(this.advance().value ?? '');
        } else if (idName === 'phases') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'STRING_LITERAL') phases.push(String(this.advance().value ?? ''));
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        } else if (idName === 'checkpoints') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'STRING_LITERAL') checkpoints.push(String(this.advance().value ?? ''));
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        } else if (idName === 'estimated_effort') {
          if (this.peek().kind === 'NUMBER_LITERAL') estimatedEffort = Number(this.advance().value ?? 0);
        }
      } else { this.advance(); }
      if (this.peek().kind === 'COMMA') this.advance();
    }
    this.expect('RBRACE');
    return { strategy, phases, checkpoints, estimatedEffort };
  }

  private parseSeedMeta(): SeedMeta {
    this.expect('LBRACE');
    let confidence = 5;
    let completeness = 0;
    const tags: string[] = [];
    const immutableFields: string[] = [];
    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();
      if (tok.kind === 'IDENTIFIER') {
        const id = this.parseIdentifier();
        this.expect('COLON');
        if (id.name === 'confidence') {
          if (this.peek().kind === 'NUMBER_LITERAL') confidence = Number(this.advance().value ?? 5);
        } else if (id.name === 'completeness') {
          if (this.peek().kind === 'NUMBER_LITERAL') completeness = Number(this.advance().value ?? 0);
        } else if (id.name === 'tags') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'STRING_LITERAL') tags.push(String(this.advance().value ?? ''));
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        } else if (id.name === 'immutable_fields') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'STRING_LITERAL') immutableFields.push(String(this.advance().value ?? ''));
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        }
      } else { this.advance(); }
      if (this.peek().kind === 'COMMA') this.advance();
    }
    this.expect('RBRACE');
    return { confidence, completeness, tags, immutableFields };
  }

  // ═══════════════ GENE DECLARATION ═══════════════

  private parseGene(): GeneDeclaration {
    const start = this.currentLocation();
    this.expect('KW_GENE');
    const geneType = this.parseGeneType();
    const name = this.parseIdentifier();
    this.expect('LBRACE');
    const properties: PropertyDefinition[] = [];
    const invariants: InvariantDeclaration[] = [];
    const dependencies: Identifier[] = [];
    const annotations: Annotation[] = [];
    let confidence: number | undefined;
    let provenance: string | undefined;

    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();

      // @confidence(N) or @source("...") annotations
      if (tok.kind === 'AT') {
        annotations.push(this.parseAnnotation());
      }
      // Invariant inline
      else if (tok.kind === 'KW_INVARIANT') {
        invariants.push(this.parseInvariant());
        if (this.peek().kind === 'COMMA') this.advance();
      }
      // Dependencies keyword (tokenizes as KW_DEPENDENCIES, not IDENTIFIER).
      else if (tok.kind === 'KW_DEPENDENCIES') {
        this.advance();
        this.expect('COLON');
        if (this.peek().kind === 'LBRACKET') {
          this.advance();
          while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
            if (this.peek().kind === 'IDENTIFIER') dependencies.push(this.parseIdentifier());
            if (this.peek().kind === 'COMMA') this.advance(); else break;
          }
          this.expect('RBRACKET');
        }
        if (this.peek().kind === 'COMMA') this.advance();
      }
      // Properties
      else if (tok.kind === 'IDENTIFIER') {
        const idName = tok.text;
        // Check for annotation-style identifiers after @ has been consumed (legacy support)
        if (idName === 'confidence' && this.peek(1).kind === 'COLON') {
          this.advance();
          this.expect('COLON');
          if (this.peek().kind === 'NUMBER_LITERAL') confidence = Number(this.advance().value ?? 5);
          else this.parseExpression();
        } else if (idName === 'provenance' && this.peek(1).kind === 'COLON') {
          this.advance();
          this.expect('COLON');
          if (this.peek().kind === 'STRING_LITERAL') provenance = String(this.advance().value ?? '');
        } else {
          properties.push(this.parseProperty());
        }
        if (this.peek().kind === 'COMMA') this.advance();
      }
      else {
        this.advance();
      }
    }
    this.expect('RBRACE');

    return {
      kind: 'GeneDeclaration',
      range: range(start, this.currentLocation()),
      geneType, name, properties, invariants, dependencies, confidence, provenance, annotations,
    };
  }

  private parseAnnotation(): Annotation {
    this.expect('AT');
    const name = this.parseIdentifier().name;
    const args: Expression[] = [];
    if (this.peek().kind === 'LPAREN') {
      this.advance();
      while (this.peek().kind !== 'RPAREN' && this.peek().kind !== 'EOF') {
        args.push(this.parseExpression());
        if (this.peek().kind === 'COMMA') this.advance(); else break;
      }
      this.expect('RPAREN');
    }
    return { name, arguments: args };
  }

  private isGeneTypeKeyword(kind: TokenKind): boolean {
    const geneTypeKinds: TokenKind[] = [
      'KW_CONSTRAINT', 'KW_CAPABILITY', 'KW_WORKFLOW', 'KW_GOAL',
    ];
    return geneTypeKinds.includes(kind);
  }

  private parseGeneType(): GeneType {
    const tok = this.peek();
    const kind = tok.kind;
    const text = tok.text;

    if (kind === 'IDENTIFIER') {
      const validTypes: GeneType[] = [
        'intent', 'constraint', 'knowledge', 'architecture',
        'capability', 'quality', 'security', 'deployment',
        'learning', 'evolution', 'verification', 'research',
        'simulation', 'memory', 'interaction', 'dependency', 'lineage',
      ];
      if (validTypes.includes(text as GeneType)) {
        this.advance();
        return text as GeneType;
      }
    }

    const kwToGeneType: Record<string, GeneType> = {
      'KW_CONSTRAINT': 'constraint',
      'KW_CAPABILITY': 'capability',
      'KW_GOAL': 'intent',
      'KW_WORKFLOW': 'architecture',
    };

    if (kind in kwToGeneType) {
      this.advance();
      return kwToGeneType[kind]!;
    }

    this.advance();
    if (text && text.length > 0) {
      return text as GeneType;
    }
    return 'intent';
  }

  // ═══════════════ INVARIANT DECLARATION (top-level + inline) ═══════════

  /**
   * Parse a constraint-like declaration: either a ConstraintDeclaration
   * (static compile-time check) or InvariantDeclaration (runtime property
   * checked across configurations). Both share the same concrete syntax.
   */
  private parseAssertionLike(isInvariant: boolean): ConstraintDeclaration | InvariantDeclaration {
    const start = this.currentLocation();
    this.expect(isInvariant ? 'KW_INVARIANT' : 'KW_CONSTRAINT');
    const name = this.parseIdentifier();
    this.expect('LBRACE');
    let check: Expression = { kind: 'LiteralExpression', range: dummyRange(), value: true, literalType: 'boolean' };
    let severity: 'error' | 'warning' | 'info' = 'error';
    let message: string | undefined;

    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();
      if (tok.kind === 'KW_CHECK') {
        this.advance();
        this.expect('COLON');
        check = this.parseExpression();
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (tok.kind === 'KW_SEVERITY') {
        this.advance();
        this.expect('COLON');
        const sev = this.advance();
        if (sev.kind === 'KW_ERROR') severity = 'error';
        else if (sev.kind === 'KW_WARNING') severity = 'warning';
        else if (sev.kind === 'KW_INFO') severity = 'info';
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (tok.kind === 'KW_MESSAGE') {
        this.advance();
        this.expect('COLON');
        if (this.peek().kind === 'STRING_LITERAL') {
          message = String(this.advance().value ?? '');
        }
        if (this.peek().kind === 'COMMA') this.advance();
      } else {
        this.advance();
      }
    }
    this.expect('RBRACE');

    return {
      kind: isInvariant ? 'InvariantDeclaration' : 'ConstraintDeclaration',
      range: range(start, this.currentLocation()),
      name, check, severity, message,
    };
  }

  /**
   * Parse a standalone invariant declaration. Internally identical in shape
   * to a constraint; semantically distinct at the IR layer (runtime property
   * checked across configurations, not a static correctness check).
   * Delegates to the shared assertion-like helper.
   */
  private parseInvariant(): InvariantDeclaration {
    return this.parseAssertionLike(true) as InvariantDeclaration;
  }

  // ═══════════════ BREED DECLARATION ═══════════════

  private parseBreed(): BreedDeclaration {
    const start = this.currentLocation();
    this.expect('KW_BREED');
    const left = this.parseIdentifier();
    this.expect('KW_WITH');
    const right = this.parseIdentifier();
    let selecting: Identifier[] | undefined;
    if (this.peek().kind === 'KW_SELECTING') {
      this.advance();
      selecting = this.parseBracketList(() => this.parseIdentifier());
    }
    return {
      kind: 'BreedDeclaration',
      range: range(start, this.currentLocation()),
      left, right, selecting,
    };
  }

  // ═══════════════ MUTATE DECLARATION ═══════════════

  private parseMutate(): MutateDeclaration {
    const start = this.currentLocation();
    this.expect('KW_MUTATE');
    const target = this.parseIdentifier();
    this.expect('LBRACE');
    const properties: PropertyDefinition[] = [];
    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      if (this.peek().kind === 'IDENTIFIER') {
        properties.push(this.parseProperty());
        if (this.peek().kind === 'COMMA') this.advance();
      } else {
        this.advance();
      }
    }
    this.expect('RBRACE');
    return {
      kind: 'MutateDeclaration',
      range: range(start, this.currentLocation()),
      target, properties,
    };
  }

  // ═══════════════ EVOLVE DECLARATION ═══════════════

  private parseEvolve(): EvolveDeclaration {
    const start = this.currentLocation();
    this.expect('KW_EVOLVE');
    const target = this.parseIdentifier();
    this.expect('KW_OVER');
    let generations = 10;
    if (this.peek().kind === 'NUMBER_LITERAL') {
      generations = Number(this.advance().value ?? 10);
    }
    if (this.peek().kind === 'KW_GENERATIONS') this.advance();
    return {
      kind: 'EvolveDeclaration',
      range: range(start, this.currentLocation()),
      target, generations,
    };
  }

  // ═══════════════ COMPOSE DECLARATION ═══════════════

  private parseCompose(): ComposeDeclaration {
    const start = this.currentLocation();
    this.expect('KW_COMPOSE');
    const left = this.parseIdentifier();
    if (this.peek().kind === 'PLUS') this.advance();
    const right = this.parseIdentifier();
    return {
      kind: 'ComposeDeclaration',
      range: range(start, this.currentLocation()),
      left, right,
    };
  }

  // ═══════════════ EXPAND DECLARATION ═══════════════

  private parseExpand(): ExpandDeclaration {
    const start = this.currentLocation();
    this.expect('KW_EXPAND');
    const target = this.parseIdentifier();
    let targetDomain = 'Software';
    if (this.peek().kind === 'KW_IN' || this.peek().kind === 'IDENTIFIER') {
      if (this.peek().kind === 'KW_IN') this.advance();
      if (this.peek().kind === 'IDENTIFIER') {
        targetDomain = this.parseIdentifier().name;
      }
    }
    return {
      kind: 'ExpandDeclaration',
      range: range(start, this.currentLocation()),
      target, targetDomain,
    };
  }

  // ═══════════════ DEFINE DECLARATION ═══════════════

  private parseDefine(): DefineDeclaration {
    const start = this.currentLocation();
    this.expect('KW_DEFINE');
    const cat = this.advance();
    const category = (cat.kind === 'KW_ENTITY' ? 'entity' :
      cat.kind === 'KW_RELATIONSHIP' ? 'relationship' :
      cat.kind === 'KW_CONSTRAINT' ? 'constraint' :
      cat.kind === 'KW_GOAL' ? 'goal' :
      cat.kind === 'KW_WORKFLOW' ? 'workflow' :
      cat.kind === 'KW_CAPABILITY' ? 'capability' :
      cat.kind === 'KW_PLUGIN' ? 'plugin' : 'entity') as DefineDeclaration['category'];
    const name = this.parseIdentifier();
    const properties: PropertyDefinition[] = [];

    if (this.peek().kind === 'LBRACE') {
      this.advance();
      while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
        if (this.peek().kind === 'IDENTIFIER') {
          properties.push(this.parseProperty());
          if (this.peek().kind === 'COMMA') this.advance();
        } else {
          this.advance();
        }
      }
      this.expect('RBRACE');
    }

    return {
      kind: 'DefineDeclaration',
      range: range(start, this.currentLocation()),
      name, category, properties,
    };
  }

  // ═══════════════ ENTITY DECLARATION ═══════════════

  private parseEntity(): EntityDeclaration {
    const start = this.currentLocation();
    this.expect('KW_ENTITY');
    const name = this.parseIdentifier();
    let superType: Identifier | undefined;
    if (this.peek().kind === 'COLON') {
      this.advance();
      superType = this.parseIdentifier();
    }
    this.expect('LBRACE');
    const properties: PropertyDefinition[] = [];
    const constraints: ConstraintDeclaration[] = [];

    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      if (this.peek().kind === 'KW_CONSTRAINT') {
        constraints.push(this.parseConstraint());
      } else if (this.peek().kind === 'IDENTIFIER') {
        properties.push(this.parseProperty());
        if (this.peek().kind === 'COMMA') this.advance();
      } else {
        this.advance();
      }
    }
    this.expect('RBRACE');

    return {
      kind: 'EntityDeclaration',
      range: range(start, this.currentLocation()),
      name, superType, properties, constraints,
    };
  }

  // ═══════════════ RELATIONSHIP DECLARATION ═══════════════

  private parseRelationship(): RelationshipDeclaration {
    const start = this.currentLocation();
    this.expect('KW_RELATIONSHIP');
    const name = this.parseIdentifier();
    this.expect('LBRACE');
    const properties: PropertyDefinition[] = [];
    const constraints: ConstraintDeclaration[] = [];
    let from: TypeExpression = { kind: 'ReferenceType', range: dummyRange(), targetName: { kind: 'Identifier', name: 'unknown', range: dummyRange() } };
    let to: TypeExpression = { kind: 'ReferenceType', range: dummyRange(), targetName: { kind: 'Identifier', name: 'unknown', range: dummyRange() } };

    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      if (this.peek().kind === 'KW_FROM') {
        this.advance();
        this.expect('COLON');
        from = this.parseTypeExpression();
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (this.peek().kind === 'KW_AS') {
        this.advance();
        this.expect('COLON');
        to = this.parseTypeExpression();
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (this.peek().kind === 'IDENTIFIER') {
        properties.push(this.parseProperty());
        if (this.peek().kind === 'COMMA') this.advance();
      } else {
        this.advance();
      }
    }
    this.expect('RBRACE');

    return {
      kind: 'RelationshipDeclaration',
      range: range(start, this.currentLocation()),
      name, from, to, properties, constraints,
    };
  }

  // ═══════════════ CONSTRAINT DECLARATION ═══════════════

  private parseConstraint(): ConstraintDeclaration {
    return this.parseAssertionLike(false) as ConstraintDeclaration;
  }

  // ═══════════════ GOAL DECLARATION ═══════════════

  private parseGoal(): GoalDeclaration {
    const start = this.currentLocation();
    this.expect('KW_GOAL');
    const name = this.parseIdentifier();
    this.expect('LBRACE');
    let description = '';
    let priority: GoalDeclaration['priority'] = 'medium';
    const dependencies: Identifier[] = [];
    const subGoals: GoalDeclaration[] = [];
    const completionCriteria: string[] = [];
    let estimatedEffort = 0;

    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();
      if (tok.kind === 'KW_DESCRIPTION') {
        this.advance();
        this.expect('COLON');
        if (this.peek().kind === 'STRING_LITERAL') {
          description = String(this.advance().value ?? '');
        }
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (tok.kind === 'KW_PRIORITY') {
        this.advance();
        this.expect('COLON');
        const pr = this.advance();
        if (pr.kind === 'KW_LOW') priority = 'low';
        else if (pr.kind === 'KW_MEDIUM') priority = 'medium';
        else if (pr.kind === 'KW_HIGH') priority = 'high';
        else if (pr.kind === 'KW_CRITICAL') priority = 'critical';
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (tok.kind === 'KW_DEPENDENCIES') {
        this.advance();
        this.expect('COLON');
        this.expect('LBRACKET');
        while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
          if (this.peek().kind === 'IDENTIFIER') {
            dependencies.push(this.parseIdentifier());
          }
          if (this.peek().kind === 'COMMA') this.advance();
          else break;
        }
        this.expect('RBRACKET');
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (tok.kind === 'KW_SUB_GOALS') {
        this.advance();
        this.expect('COLON');
        this.expect('LBRACKET');
        while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
          if (this.peek().kind === 'KW_GOAL') {
            subGoals.push(this.parseGoal());
          }
          if (this.peek().kind === 'COMMA') this.advance();
          else break;
        }
        this.expect('RBRACKET');
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (tok.kind === 'IDENTIFIER') {
        // Could be completion_criteria, estimated_effort, etc.
        const id = this.parseIdentifier();
        this.expect('COLON');
        if (id.name === 'completion_criteria') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'STRING_LITERAL') {
                completionCriteria.push(String(this.advance().value ?? ''));
              }
              if (this.peek().kind === 'COMMA') this.advance();
              else break;
            }
            this.expect('RBRACKET');
          }
        } else if (id.name === 'estimated_effort') {
          if (this.peek().kind === 'NUMBER_LITERAL') {
            estimatedEffort = Number(this.advance().value ?? 0);
          }
        } else {
          this.parseExpression();
        }
        if (this.peek().kind === 'COMMA') this.advance();
      } else {
        this.advance();
      }
    }
    this.expect('RBRACE');

    return {
      kind: 'GoalDeclaration',
      range: range(start, this.currentLocation()),
      name, description, priority, dependencies, subGoals, completionCriteria, estimatedEffort,
    };
  }

  // ═══════════════ WORKFLOW DECLARATION ═══════════════

  private parseWorkflow(): WorkflowDeclaration {
    const start = this.currentLocation();
    this.expect('KW_WORKFLOW');
    const name = this.parseIdentifier();
    this.expect('LBRACE');
    const steps: WorkflowStep[] = [];
    let onFailure: Identifier | undefined;
    let onSuccess: Identifier | undefined;
    let timeout: number | undefined;
    let parallel = false;

    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();
      if (tok.kind === 'KW_STEPS') {
        this.advance();
        this.expect('COLON');
        this.expect('LBRACKET');
        while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
          if (this.peek().kind === 'LBRACE') {
            steps.push(this.parseWorkflowStep());
          }
          if (this.peek().kind === 'COMMA') this.advance();
          else break;
        }
        this.expect('RBRACKET');
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (tok.kind === 'KW_ON_FAILURE') {
        this.advance();
        this.expect('COLON');
        onFailure = this.parseIdentifier();
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (tok.kind === 'KW_ON_SUCCESS') {
        this.advance();
        this.expect('COLON');
        onSuccess = this.parseIdentifier();
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (tok.kind === 'KW_TIMEOUT') {
        this.advance();
        this.expect('COLON');
        if (this.peek().kind === 'NUMBER_LITERAL') {
          timeout = Number(this.advance().value ?? 0);
        }
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (tok.kind === 'KW_PARALLEL') {
        this.advance();
        this.expect('COLON');
        if (this.peek().kind === 'KW_TRUE') { parallel = true; this.advance(); }
        else if (this.peek().kind === 'KW_FALSE') { parallel = false; this.advance(); }
        if (this.peek().kind === 'COMMA') this.advance();
      } else {
        this.advance();
      }
    }
    this.expect('RBRACE');

    return {
      kind: 'WorkflowDeclaration',
      range: range(start, this.currentLocation()),
      name, steps, onFailure, onSuccess, timeout, parallel,
    };
  }

  private parseWorkflowStep(): WorkflowStep {
    const start = this.currentLocation();
    this.expect('LBRACE');
    let stepName: Identifier = { kind: 'Identifier', name: 'unknown', range: dummyRange() };
    let action: Identifier | CallExpression = { kind: 'Identifier', name: 'unknown', range: dummyRange() };
    const dependsOn: Identifier[] = [];
    let retryPolicy: { maxRetries: number; backoff: number } | undefined;
    let condition: Expression | undefined;

    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();
      if (tok.kind === 'IDENTIFIER') {
        const id = this.parseIdentifier();
        this.expect('COLON');
        if (id.name === 'name') {
          stepName = this.parseIdentifier();
        } else if (id.name === 'action') {
          if (this.peek().kind === 'IDENTIFIER' && this.peek(1).kind === 'LPAREN') {
            action = this.parseExpression() as CallExpression;
          } else {
            action = this.parseIdentifier();
          }
        } else if (id.name === 'depends_on') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'IDENTIFIER') dependsOn.push(this.parseIdentifier());
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        } else if (id.name === 'condition') {
          condition = this.parseExpression();
        }
        if (this.peek().kind === 'COMMA') this.advance();
      } else if (tok.kind === 'KW_REQUIRED') {
        this.advance();
        this.expect('COLON');
        this.expect('LBRACE');
        let maxRetries = 3; let backoff = 1000;
        while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
          const tok2 = this.peek();
          if (tok2.kind === 'IDENTIFIER') {
            const id = this.parseIdentifier();
            this.expect('COLON');
            if (id.name === 'max_retries' && this.peek().kind === 'NUMBER_LITERAL') {
              maxRetries = Number(this.advance().value ?? 3);
            } else if (id.name === 'backoff' && this.peek().kind === 'NUMBER_LITERAL') {
              backoff = Number(this.advance().value ?? 1000);
            } else { this.advance(); }
          } else { this.advance(); }
          if (this.peek().kind === 'COMMA') this.advance();
        }
        this.expect('RBRACE');
        retryPolicy = { maxRetries, backoff };
        if (this.peek().kind === 'COMMA') this.advance();
      } else {
        this.advance();
      }
    }
    this.expect('RBRACE');

    return {
      kind: 'WorkflowStep',
      range: range(start, this.currentLocation()),
      name: stepName, action, dependsOn, retryPolicy, condition,
    };
  }

  // ═══════════════ CAPABILITY DECLARATION ═══════════════

  private parseCapability(): CapabilityDeclaration {
    const start = this.currentLocation();
    this.expect('KW_CAPABILITY');
    const name = this.parseIdentifier();
    this.expect('LBRACE');
    const inputs: PropertyDefinition[] = [];
    const outputs: PropertyDefinition[] = [];
    const requirements: Identifier[] = [];
    const permissions: string[] = [];
    const models: string[] = [];
    let costEstimate = 0;
    let latencyEstimateMs = 0;

    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();
      if (tok.kind === 'IDENTIFIER') {
        const id = this.parseIdentifier();
        this.expect('COLON');
        if (id.name === 'inputs') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'IDENTIFIER') {
                inputs.push(this.parseProperty());
              }
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        } else if (id.name === 'outputs') {
          if (this.peek().kind === 'LBRACKET') {
            this.advance();
            while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
              if (this.peek().kind === 'IDENTIFIER') {
                outputs.push(this.parseProperty());
              }
              if (this.peek().kind === 'COMMA') this.advance(); else break;
            }
            this.expect('RBRACKET');
          }
        } else if (id.name === 'requirements') {
          this.expect('LBRACKET');
          while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
            if (this.peek().kind === 'IDENTIFIER') requirements.push(this.parseIdentifier());
            if (this.peek().kind === 'COMMA') this.advance(); else break;
          }
          this.expect('RBRACKET');
        } else if (id.name === 'permissions') {
          this.expect('LBRACKET');
          while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
            if (this.peek().kind === 'STRING_LITERAL') {
              permissions.push(String(this.advance().value ?? ''));
            } else { this.advance(); }
            if (this.peek().kind === 'COMMA') this.advance(); else break;
          }
          this.expect('RBRACKET');
        } else if (id.name === 'models') {
          this.expect('LBRACKET');
          while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
            if (this.peek().kind === 'STRING_LITERAL') {
              models.push(String(this.advance().value ?? ''));
            } else { this.advance(); }
            if (this.peek().kind === 'COMMA') this.advance(); else break;
          }
          this.expect('RBRACKET');
        } else if (id.name === 'cost_estimate' && this.peek().kind === 'NUMBER_LITERAL') {
          costEstimate = Number(this.advance().value ?? 0);
        } else if (id.name === 'latency_estimate_ms' && this.peek().kind === 'NUMBER_LITERAL') {
          latencyEstimateMs = Number(this.advance().value ?? 0);
        } else {
          this.parseExpression();
        }
        if (this.peek().kind === 'COMMA') this.advance();
      } else {
        this.advance();
      }
    }
    this.expect('RBRACE');

    return {
      kind: 'CapabilityDeclaration',
      range: range(start, this.currentLocation()),
      name, inputs, outputs, requirements, permissions, models, costEstimate, latencyEstimateMs,
    };
  }

  // ═══════════════ PLUGIN DECLARATION ═══════════════

  private parsePlugin(): PluginDeclaration {
    const start = this.currentLocation();
    this.expect('KW_PLUGIN');
    const name = this.parseIdentifier();
    this.expect('LBRACE');
    let version = '0.1.0';
    let author = '';
    let entryPoint = '';
    const dependencies: Record<string, string> = {};
    const hooks: Identifier[] = [];
    const capabilities: Identifier[] = [];

    while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
      const tok = this.peek();
      if (tok.kind === 'IDENTIFIER') {
        const id = this.parseIdentifier();
        this.expect('COLON');
        if (id.name === 'version') {
          if (this.peek().kind === 'STRING_LITERAL') version = String(this.advance().value ?? '0.1.0');
        } else if (id.name === 'author') {
          if (this.peek().kind === 'STRING_LITERAL') author = String(this.advance().value ?? '');
        } else if (id.name === 'entry_point') {
          if (this.peek().kind === 'STRING_LITERAL') entryPoint = String(this.advance().value ?? '');
        } else if (id.name === 'dependencies') {
          this.expect('LBRACE');
          while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
            if (this.peek().kind === 'IDENTIFIER') {
              const depName = this.parseIdentifier().name;
              this.expect('COLON');
              if (this.peek().kind === 'STRING_LITERAL') {
                dependencies[depName] = String(this.advance().value ?? '');
              }
            } else { this.advance(); }
            if (this.peek().kind === 'COMMA') this.advance();
          }
          this.expect('RBRACE');
        } else if (id.name === 'hooks') {
          this.expect('LBRACKET');
          while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
            if (this.peek().kind === 'IDENTIFIER') hooks.push(this.parseIdentifier());
            if (this.peek().kind === 'COMMA') this.advance(); else break;
          }
          this.expect('RBRACKET');
        } else if (id.name === 'capabilities') {
          this.expect('LBRACKET');
          while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
            if (this.peek().kind === 'IDENTIFIER') capabilities.push(this.parseIdentifier());
            if (this.peek().kind === 'COMMA') this.advance(); else break;
          }
          this.expect('RBRACKET');
        }
        if (this.peek().kind === 'COMMA') this.advance();
      } else {
        this.advance();
      }
    }
    this.expect('RBRACE');

    return {
      kind: 'PluginDeclaration',
      range: range(start, this.currentLocation()),
      name, version, author, entryPoint, dependencies, hooks, capabilities,
    };
  }

  // ═══════════════ IMPORT DECLARATION ═══════════════

  private parseImport(): ImportDeclaration {
    const start = this.currentLocation();
    this.expect('KW_IMPORT');
    const importedNames: Identifier[] = [];
    if (this.peek().kind === 'LBRACE') {
      this.advance();
      while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
        if (this.peek().kind === 'IDENTIFIER') importedNames.push(this.parseIdentifier());
        if (this.peek().kind === 'COMMA') this.advance(); else break;
      }
      this.expect('RBRACE');
    } else if (this.peek().kind === 'IDENTIFIER') {
      importedNames.push(this.parseIdentifier());
    }
    this.expect('KW_FROM');
    let modulePath = '';
    if (this.peek().kind === 'STRING_LITERAL') {
      modulePath = String(this.advance().value ?? '');
    }
    let alias: Identifier | undefined;
    if (this.peek().kind === 'KW_AS') {
      this.advance();
      alias = this.parseIdentifier();
    }
    return {
      kind: 'ImportDeclaration',
      range: range(start, this.currentLocation()),
      modulePath, importedNames, alias,
    };
  }

  // ═══════════════ PROPERTY DEFINITION ═══════════════

  private parseProperty(): PropertyDefinition {
    const start = this.currentLocation();
    const name = this.parseIdentifier();
    this.expect('COLON');
    let type: TypeExpression;
    let required = true;  // properties are required by default
    let defaultValue: Expression | undefined;

    if (this.peek().kind === 'KW_REQUIRED') {
      this.advance();
      required = true;
      type = this.parseTypeExpression();
    } else if (this.peek().kind === 'KW_OPTIONAL') {
      this.advance();
      required = false;
      type = this.parseTypeExpression();
    } else {
      type = this.parseTypeExpression();
    }

    if (this.peek().kind === 'EQUALS') {
      this.advance();
      defaultValue = this.parseExpression();
    }

    return {
      kind: 'PropertyDefinition',
      range: range(start, this.currentLocation()),
      name, type, defaultValue, required, annotations: [],
    };
  }

  // ═══════════════ TYPE EXPRESSIONS ═══════════════

  private parseTypeExpression(): TypeExpression {
    const start = this.currentLocation();
    const tok = this.peek();

    // Primitive types
    if (tok.kind === 'KW_STRING') { this.advance(); return { kind: 'PrimitiveType', range: range(start, this.currentLocation()), typeName: 'string', nullable: false }; }
    if (tok.kind === 'KW_NUMBER') { this.advance(); return { kind: 'PrimitiveType', range: range(start, this.currentLocation()), typeName: 'number', nullable: false }; }
    if (tok.kind === 'KW_BOOLEAN') { this.advance(); return { kind: 'PrimitiveType', range: range(start, this.currentLocation()), typeName: 'boolean', nullable: false }; }
    if (tok.kind === 'KW_ANY') { this.advance(); return { kind: 'PrimitiveType', range: range(start, this.currentLocation()), typeName: 'any', nullable: false }; }
    if (tok.kind === 'KW_VOID') { this.advance(); return { kind: 'PrimitiveType', range: range(start, this.currentLocation()), typeName: 'void', nullable: false }; }
    if (tok.kind === 'KW_NULL') { this.advance(); return { kind: 'PrimitiveType', range: range(start, this.currentLocation()), typeName: 'null', nullable: true }; }

    // Enum
    if (tok.kind === 'KW_ENUM') {
      this.advance();
      const values: string[] = [];
      this.expect('LBRACE');
      while (this.peek().kind !== 'RBRACE' && this.peek().kind !== 'EOF') {
        if (this.peek().kind === 'IDENTIFIER') values.push(this.advance().text);
        if (this.peek().kind === 'COMMA') this.advance(); else break;
      }
      this.expect('RBRACE');
      return { kind: 'EnumType', range: range(start, this.currentLocation()), values };
    }

    // Array type
    if (tok.kind === 'LBRACKET') {
      this.advance();
      const elementType = this.parseTypeExpression();
      this.expect('RBRACKET');
      return { kind: 'ArrayType', range: range(start, this.currentLocation()), elementType };
    }

    // Map type: map<K, V>
    if (tok.kind === 'KW_MAP') {
      this.advance();
      this.expect('LT');
      const keyType = this.parseTypeExpression();
      if (this.peek().kind === 'COMMA') this.advance();
      const valueType = this.parseTypeExpression();
      this.expect('GT');
      return { kind: 'MapType', range: range(start, this.currentLocation()), keyType, valueType };
    }

    // Reference type (possibly with generics)
    if (tok.kind === 'IDENTIFIER') {
      const targetName = this.parseIdentifier();
      let genericArgs: TypeExpression[] | undefined;
      if (this.peek().kind === 'LT') {
        this.advance();
        genericArgs = [];
        while (this.peek().kind !== 'GT' && this.peek().kind !== 'EOF') {
          genericArgs.push(this.parseTypeExpression());
          if (this.peek().kind === 'COMMA') this.advance(); else break;
        }
        if (this.peek().kind === 'GT') this.advance();
      }
      return { kind: 'ReferenceType', range: range(start, this.currentLocation()), targetName, genericArgs };
    }

    // Fallback (should not be reached since KW_NULL is handled above)
    this.error(`Expected type, got: ${tok.kind}`, tok);
    return { kind: 'PrimitiveType', range: range(start, this.currentLocation()), typeName: 'any', nullable: false };
  }

  // ═══════════════ EXPRESSIONS (precedence climbing) ═══════════════

  private parseExpression(): Expression {
    return this.parseBinary(0);
  }

  private parseBinary(minPrec: number): Expression {
    let left = this.parseUnary();
    while (true) {
      const op = this.peek();
      const prec = this.getPrecedence(op.kind);
      if (prec < minPrec) break;
      this.advance();
      const right = this.parseBinary(prec + 1);
      left = {
        kind: 'BinaryExpression',
        range: range(left.range.start, right.range.end),
        operator: this.tokenToBinaryOp(op.kind),
        left,
        right,
      } as BinaryExpression;
    }
    return left;
  }

  private parseUnary(): Expression {
    const start = this.currentLocation();
    const tok = this.peek();
    if (tok.kind === 'BANG' || tok.kind === 'MINUS' || tok.kind === 'KW_NOT' || tok.kind === 'KW_EXISTS' || tok.kind === 'KW_CYCLIC') {
      this.advance();
      const operand = this.parseUnary();
      const opMap: Record<string, UnaryOperator> = { 'BANG': '!', 'MINUS': '-', 'KW_NOT': 'not', 'KW_EXISTS': 'exists', 'KW_CYCLIC': 'cyclic' };
      return {
        kind: 'UnaryExpression',
        range: range(start, operand.range.end),
        operator: opMap[tok.kind] ?? 'not',
        operand,
      };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): Expression {
    const start = this.currentLocation();
    const tok = this.peek();

    if (tok.kind === 'KW_TRUE') { this.advance(); return { kind: 'LiteralExpression', range: range(start, this.currentLocation()), value: true, literalType: 'boolean' }; }
    if (tok.kind === 'KW_FALSE') { this.advance(); return { kind: 'LiteralExpression', range: range(start, this.currentLocation()), value: false, literalType: 'boolean' }; }
    if (tok.kind === 'KW_NULL') { this.advance(); return { kind: 'LiteralExpression', range: range(start, this.currentLocation()), value: null, literalType: 'null' }; }
    if (tok.kind === 'STRING_LITERAL') {
      const val = this.advance().value ?? '';
      return { kind: 'LiteralExpression', range: range(start, this.currentLocation()), value: String(val), literalType: 'string' };
    }
    if (tok.kind === 'NUMBER_LITERAL') {
      const val = this.advance().value ?? 0;
      return { kind: 'LiteralExpression', range: range(start, this.currentLocation()), value: Number(val), literalType: 'number' };
    }
    if (tok.kind === 'IDENTIFIER') {
      const id = this.parseIdentifier();
      if (this.peek().kind === 'LPAREN') {
        this.advance();
        const args: Expression[] = [];
        while (this.peek().kind !== 'RPAREN' && this.peek().kind !== 'EOF') {
          args.push(this.parseExpression());
          if (this.peek().kind === 'COMMA') this.advance(); else break;
        }
        this.expect('RPAREN');
        return { kind: 'CallExpression', range: range(start, this.currentLocation()), callee: id, arguments: args };
      }
      return id;
    }
    if (tok.kind === 'LPAREN') {
      this.advance();
      const expr = this.parseExpression();
      this.expect('RPAREN');
      return expr;
    }
    if (tok.kind === 'LBRACKET') {
      this.advance();
      const elements: Expression[] = [];
      while (this.peek().kind !== 'RBRACKET' && this.peek().kind !== 'EOF') {
        elements.push(this.parseExpression());
        if (this.peek().kind === 'COMMA') this.advance(); else break;
      }
      this.expect('RBRACKET');
      return { kind: 'ListExpression', range: range(start, this.currentLocation()), elements };
    }
    if (tok.kind === 'KW_IF') {
      this.advance();
      this.expect('LPAREN');
      const condition = this.parseExpression();
      this.expect('RPAREN');
      const thenBranch = this.parseExpression();
      let elseBranch: Expression | undefined;
      if (this.peek().kind === 'KW_ELSE') {
        this.advance();
        elseBranch = this.parseExpression();
      }
      return { kind: 'IfExpression', range: range(start, this.currentLocation()), condition, thenBranch, elseBranch };
    }

    this.error(`Expected expression, got: ${tok.kind}`, tok);
    return { kind: 'LiteralExpression', range: range(start, this.currentLocation()), value: null, literalType: 'null' };
  }

  // ═══════════════ PRECEDENCE ═══════════════

  private getPrecedence(kind: TokenKind): number {
    switch (kind) {
      case 'PIPE_PIPE': return 1;
      case 'AND_AND': return 2;
      case 'EQ_EQ': case 'NOT_EQ': return 3;
      case 'LT': case 'GT': case 'LT_EQ': case 'GT_EQ': case 'KW_IN': case 'KW_CONTAINS': case 'KW_MATCHES': return 4;
      case 'PLUS': case 'MINUS': return 5;
      case 'STAR': case 'SLASH': case 'PERCENT': return 6;
      default: return -1;
    }
  }

  private tokenToBinaryOp(kind: TokenKind): BinaryOperator {
    switch (kind) {
      case 'PLUS': return '+';
      case 'MINUS': return '-';
      case 'STAR': return '*';
      case 'SLASH': return '/';
      case 'PERCENT': return '%';
      case 'EQ_EQ': return '==';
      case 'NOT_EQ': return '!=';
      case 'LT': return '<';
      case 'GT': return '>';
      case 'LT_EQ': return '<=';
      case 'GT_EQ': return '>=';
      case 'AND_AND': return '&&';
      case 'PIPE_PIPE': return '||';
      case 'KW_IN': return 'in';
      case 'KW_CONTAINS': return 'contains';
      case 'KW_MATCHES': return 'matches';
      default: return '==';
    }
  }

  // ═══════════════ HELPERS ═══════════════

  private parseIdentifier(): Identifier {
    const start = this.currentLocation();
    const tok = this.advance();
    if (tok.kind !== 'IDENTIFIER') {
      this.error(`Expected identifier, got ${tok.kind}`, tok);
    }
    return { kind: 'Identifier', name: tok.text, range: range(start, tok.location) };
  }

  private peek(offset = 0): Token {
    return this.lexer.peek(offset);
  }

  private advance(): Token {
    return this.lexer.next();
  }

  private expect(kind: TokenKind): Token {
    const tok = this.peek();
    if (tok.kind !== kind) {
      this.error(`Expected ${kind}, got ${tok.kind}`, tok);
    }
    return this.advance();
  }

  private currentLocation(): SourceLocation {
    const tok = this.peek();
    return tok.location;
  }

  private error(message: string, tok?: Token): void {
    const loc = tok ? tok.location : this.currentLocation();
    this.errors.push({
      message,
      location: range(loc, loc),
    });
  }
}
