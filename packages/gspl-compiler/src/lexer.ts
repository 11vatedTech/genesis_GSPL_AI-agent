import { loc, type SourceLocation } from './ast';

export type TokenKind =
  | 'KW_DEFINE' | 'KW_ENTITY' | 'KW_RELATIONSHIP' | 'KW_CONSTRAINT'
  | 'KW_GOAL' | 'KW_WORKFLOW' | 'KW_CAPABILITY' | 'KW_PLUGIN'
  | 'KW_IMPORT' | 'KW_FROM' | 'KW_AS'
  | 'KW_IF' | 'KW_ELSE' | 'KW_IN' | 'KW_CONTAINS' | 'KW_MATCHES'
  | 'KW_NOT' | 'KW_EXISTS' | 'KW_CYCLIC'
  | 'KW_STRING' | 'KW_NUMBER' | 'KW_BOOLEAN' | 'KW_ANY' | 'KW_VOID' | 'KW_NULL' | 'KW_ENUM' | 'KW_MAP'
  | 'KW_TRUE' | 'KW_FALSE'
  | 'KW_HIGH' | 'KW_MEDIUM' | 'KW_LOW' | 'KW_CRITICAL'
  | 'KW_ERROR' | 'KW_WARNING' | 'KW_INFO'
  | 'KW_REQUIRED' | 'KW_OPTIONAL'
  | 'KW_STEPS' | 'KW_ON_FAILURE' | 'KW_ON_SUCCESS' | 'KW_TIMEOUT' | 'KW_PARALLEL'
  | 'KW_DESCRIPTION' | 'KW_PRIORITY' | 'KW_DEPENDENCIES' | 'KW_SUB_GOALS'
  | 'KW_CHECK' | 'KW_SEVERITY' | 'KW_MESSAGE'
  // Seed/Gene language constructs (Phase A)
  | 'KW_SEED' | 'KW_GENE' | 'KW_BREED' | 'KW_MUTATE' | 'KW_EVOLVE'
  | 'KW_COMPOSE' | 'KW_INVARIANT' | 'KW_EXPAND'
  | 'KW_SELECTING' | 'KW_OVER' | 'KW_GENERATIONS' | 'KW_WITH'
  | 'KW_EXPANSION' | 'KW_STRATEGY' | 'KW_PHASES' | 'KW_CHECKPOINTS'
  // Other
  | 'IDENTIFIER' | 'STRING_LITERAL' | 'NUMBER_LITERAL'
  | 'LBRACE' | 'RBRACE' | 'LPAREN' | 'RPAREN' | 'LBRACKET' | 'RBRACKET'
  | 'COLON' | 'SEMICOLON' | 'COMMA' | 'DOT' | 'ARROW'
  | 'EQUALS' | 'PLUS' | 'MINUS' | 'STAR' | 'SLASH' | 'PERCENT'
  | 'EQ_EQ' | 'NOT_EQ' | 'LT' | 'GT' | 'LT_EQ' | 'GT_EQ'
  | 'AND_AND' | 'PIPE_PIPE' | 'BANG' | 'AT'
  | 'EOF' | 'COMMENT' | 'UNKNOWN';

export interface Token {
  kind: TokenKind;
  text: string;
  location: SourceLocation;
  value?: string | number | boolean;
}

const KEYWORDS: Record<string, TokenKind> = {
  'define': 'KW_DEFINE', 'entity': 'KW_ENTITY', 'relationship': 'KW_RELATIONSHIP',
  'constraint': 'KW_CONSTRAINT', 'goal': 'KW_GOAL', 'workflow': 'KW_WORKFLOW',
  'capability': 'KW_CAPABILITY', 'plugin': 'KW_PLUGIN',
  'import': 'KW_IMPORT', 'from': 'KW_FROM', 'as': 'KW_AS',
  'if': 'KW_IF', 'else': 'KW_ELSE', 'in': 'KW_IN', 'contains': 'KW_CONTAINS', 'matches': 'KW_MATCHES',
  'not': 'KW_NOT', 'exists': 'KW_EXISTS', 'cyclic': 'KW_CYCLIC',
  'string': 'KW_STRING', 'number': 'KW_NUMBER', 'boolean': 'KW_BOOLEAN',
  'any': 'KW_ANY', 'void': 'KW_VOID', 'null': 'KW_NULL', 'enum': 'KW_ENUM',
  'map': 'KW_MAP',
  'true': 'KW_TRUE', 'false': 'KW_FALSE',
  'high': 'KW_HIGH', 'medium': 'KW_MEDIUM', 'low': 'KW_LOW', 'critical': 'KW_CRITICAL',
  'error': 'KW_ERROR', 'warning': 'KW_WARNING', 'info': 'KW_INFO',
  'required': 'KW_REQUIRED', 'optional': 'KW_OPTIONAL',
  'steps': 'KW_STEPS', 'on_failure': 'KW_ON_FAILURE', 'on_success': 'KW_ON_SUCCESS',
  'timeout': 'KW_TIMEOUT', 'parallel': 'KW_PARALLEL',
  'description': 'KW_DESCRIPTION', 'priority': 'KW_PRIORITY',
  'dependencies': 'KW_DEPENDENCIES', 'sub_goals': 'KW_SUB_GOALS',
  'check': 'KW_CHECK', 'severity': 'KW_SEVERITY', 'message': 'KW_MESSAGE',
  // Seed/Gene language constructs (Phase A)
  'seed': 'KW_SEED', 'gene': 'KW_GENE',
  'breed': 'KW_BREED', 'mutate': 'KW_MUTATE', 'evolve': 'KW_EVOLVE',
  'compose': 'KW_COMPOSE', 'invariant': 'KW_INVARIANT', 'expand': 'KW_EXPAND',
  'selecting': 'KW_SELECTING', 'over': 'KW_OVER', 'generations': 'KW_GENERATIONS',
  'with': 'KW_WITH',
  'expansion': 'KW_EXPANSION', 'strategy': 'KW_STRATEGY',
  'phases': 'KW_PHASES', 'checkpoints': 'KW_CHECKPOINTS',
};

export class GsplLexer {
  private source: string;
  private file: string;
  private pos = 0;
  private line = 1;
  private column = 1;
  private tokens: Token[] = [];
  private current = 0;

  constructor(source: string, file = '<input>') {
    this.source = source;
    this.file = file;
  }

  tokenize(): Token[] {
    this.tokens = [];
    this.pos = 0; this.line = 1; this.column = 1; this.current = 0;
    while (this.pos < this.source.length) {
      this.skipWhitespaceAndComments();
      if (this.pos >= this.source.length) break;
      const token = this.nextToken();
      if (token) this.tokens.push(token);
    }
    this.tokens.push(this.makeToken('EOF', ''));
    return this.tokens;
  }

  next(): Token {
    if (this.tokens.length === 0) this.tokenize();
    return this.current >= this.tokens.length ? this.tokens[this.tokens.length - 1]! : this.tokens[this.current++]!;
  }

  peek(offset = 0): Token {
    if (this.tokens.length === 0) this.tokenize();
    const idx = this.current + offset;
    return idx >= this.tokens.length ? this.tokens[this.tokens.length - 1]! : this.tokens[idx]!;
  }

  getFile(): string { return this.file; }

  private skipWhitespaceAndComments(): void {
    while (this.pos < this.source.length) {
      const ch = this.source[this.pos]!;
      if (ch === ' ' || ch === '\t' || ch === '\r') { this.advance(); }
      else if (ch === '\n') { this.advance(); this.line++; this.column = 1; }
      else if (ch === '/' && this.peekChar(1) === '/') {
        while (this.pos < this.source.length && this.source[this.pos] !== '\n') this.advance();
      }
      else if (ch === '/' && this.peekChar(1) === '*') {
        this.advance(); this.advance();
        while (this.pos < this.source.length && !(this.source[this.pos] === '*' && this.peekChar(1) === '/')) {
          if (this.source[this.pos] === '\n') { this.line++; this.column = 1; }
          this.advance();
        }
        this.advance(); this.advance();
      }
      else break;
    }
  }

  private nextToken(): Token | null {
    const ch = this.source[this.pos]!;
    if (ch === '"' || ch === "'") return this.readString(ch);
    if (this.isDigit(ch)) return this.readNumber();
    if (this.isAlpha(ch) || ch === '_') return this.readIdentifier();
    return this.readOperator();
  }

  private readString(quote: string): Token {
    const start = this.currentLocation();
    let text = '';
    this.advance();
    while (this.pos < this.source.length && this.source[this.pos] !== quote) {
      if (this.source[this.pos] === '\\') { this.advance(); }
      text += this.advance();
    }
    if (this.pos < this.source.length) this.advance();
    return this.makeToken('STRING_LITERAL', text, start, text);
  }

  private readNumber(): Token {
    const start = this.currentLocation();
    let text = '';
    while (this.pos < this.source.length && this.isDigit(this.source[this.pos]!)) text += this.advance();
    if (this.pos < this.source.length && this.source[this.pos] === '.') {
      text += this.advance();
      while (this.pos < this.source.length && this.isDigit(this.source[this.pos]!)) text += this.advance();
    }
    return this.makeToken('NUMBER_LITERAL', text, start, parseFloat(text));
  }

  private readIdentifier(): Token {
    const start = this.currentLocation();
    let text = '';
    while (this.pos < this.source.length && this.isAlphaNumeric(this.source[this.pos]!)) text += this.advance();
    const kw = KEYWORDS[text];
    return kw ? this.makeToken(kw, text, start, text) : this.makeToken('IDENTIFIER', text, start, text);
  }

  private readOperator(): Token {
    const start = this.currentLocation();
    const ch = this.advance();
    switch (ch) {
      case '{': return this.makeToken('LBRACE', ch, start);
      case '}': return this.makeToken('RBRACE', ch, start);
      case '(': return this.makeToken('LPAREN', ch, start);
      case ')': return this.makeToken('RPAREN', ch, start);
      case '[': return this.makeToken('LBRACKET', ch, start);
      case ']': return this.makeToken('RBRACKET', ch, start);
      case ':': return this.makeToken('COLON', ch, start);
      case ';': return this.makeToken('SEMICOLON', ch, start);
      case ',': return this.makeToken('COMMA', ch, start);
      case '.': return this.makeToken('DOT', ch, start);
      case '=':
        if (this.peekChar(0) === '=') { this.advance(); return this.makeToken('EQ_EQ', '==', start); }
        if (this.peekChar(0) === '>') { this.advance(); return this.makeToken('ARROW', '=>', start); }
        return this.makeToken('EQUALS', ch, start);
      case '+': return this.makeToken('PLUS', ch, start);
      case '-': return this.makeToken('MINUS', ch, start);
      case '*': return this.makeToken('STAR', ch, start);
      case '/': return this.makeToken('SLASH', ch, start);
      case '%': return this.makeToken('PERCENT', ch, start);
      case '!':
        if (this.peekChar(0) === '=') { this.advance(); return this.makeToken('NOT_EQ', '!=', start); }
        return this.makeToken('BANG', ch, start);
      case '<':
        if (this.peekChar(0) === '=') { this.advance(); return this.makeToken('LT_EQ', '<=', start); }
        return this.makeToken('LT', ch, start);
      case '>':
        if (this.peekChar(0) === '=') { this.advance(); return this.makeToken('GT_EQ', '>=', start); }
        return this.makeToken('GT', ch, start);
      case '&':
        if (this.peekChar(0) === '&') { this.advance(); return this.makeToken('AND_AND', '&&', start); }
        return this.makeToken('UNKNOWN', ch, start);
      case '|':
        if (this.peekChar(0) === '|') { this.advance(); return this.makeToken('PIPE_PIPE', '||', start); }
        return this.makeToken('UNKNOWN', ch, start);
      case '@': return this.makeToken('AT', ch, start);
      default: return this.makeToken('UNKNOWN', ch, start);
    }
  }

  private peekChar(offset: number): string | undefined { return this.source[this.pos + offset]; }
  private advance(): string { this.column++; return this.source[this.pos++]!; }
  private currentLocation(): SourceLocation { return loc(this.file, this.line, this.column, this.pos); }
  private isDigit(ch: string): boolean { return ch >= '0' && ch <= '9'; }
  private isAlpha(ch: string): boolean { return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z'); }
  private isAlphaNumeric(ch: string): boolean { return this.isAlpha(ch) || this.isDigit(ch) || ch === '_'; }
  private makeToken(kind: TokenKind, text: string, location?: SourceLocation, value?: unknown): Token {
    return { kind, text, location: location ?? this.currentLocation(), value: value as string | number | boolean | undefined };
  }
}
