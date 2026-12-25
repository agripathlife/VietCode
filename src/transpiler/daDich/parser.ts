import { tokenize } from '../lexer';
import type { Token } from '../types';
import type {
  ClassMethod,
  Expr,
  IfBranch,
  ParseResult,
  Stmt,
  TemplatePart,
} from './ast';

type PKind =
  | 'ident'
  | 'number'
  | 'string'
  | 'tstart'
  | 'tmid'
  | 'tend'
  | 'punct'
  | 'op'
  | 'newline'
  | 'indent'
  | 'dedent'
  | 'eof';

interface PToken {
  kind: PKind;
  value: string;
  line: number;
}

const MULTI_OPS = ['===', '!==', '==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/=', '++', '--', '**'];

/**
 * Phát hiện kiểu cú pháp khối lệnh: ngoặc nhọn ({ ... }) như JS/C/Rust
 * hay thụt lề (: + khoảng trắng) như Python.
 */
export function phatHienKieuKhoiLenh(source: string): 'brace' | 'indent' {
  const tokens = tokenize(source, 'javascript');
  let bracePairs = 0;
  let hasBraceKeyword = false;
  let hasColonBlock = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (t.type === 'comment' || t.type === 'string' || t.type === 'template_start' || t.type === 'template_middle' || t.type === 'template_end') {
      continue;
    }
    if (t.type === 'identifier') {
      const w = t.value.normalize('NFC');
      if (
        w === 'hàm' ||
        w === 'nếu' ||
        w === 'cho' ||
        w === 'khi' ||
        w === 'lớp' ||
        w === 'thử' ||
        w === 'hằng' ||
        w === 'biến' ||
        w === 'khai_báo' ||
        w === 'function' ||
        w === 'def'
      ) {
        hasBraceKeyword = true;
      }
    }
    if (t.value === '{' || t.value === '}') {
      bracePairs += 1;
    }
    if (t.value === ':') {
      // Kiểm tra nếu ngay sau ':' là xuống dòng
      let j = i + 1;
      while (j < tokens.length && (tokens[j].type === 'whitespace' || tokens[j].type === 'comment')) {
        j += 1;
      }
      if (j < tokens.length && tokens[j].type === 'newline') {
        hasColonBlock = true;
      }
    }
  }

  if (hasBraceKeyword && bracePairs >= 2) return 'brace';
  if (hasColonBlock && bracePairs === 0) return 'indent';
  return bracePairs >= 2 ? 'brace' : 'indent';
}

function unquoteString(raw: string): string {
  let s = raw;
  // Bỏ tiền tố Python như f, r, b, u
  while (s.length > 0 && 'frbuFRBU'.includes(s[0]) && s[1] && (s[1] === '"' || s[1] === "'" || 'frbuFRBU'.includes(s[1]))) {
    s = s.slice(1);
  }
  if (s.startsWith('"""') && s.endsWith('"""') && s.length >= 6) {
    s = s.slice(3, -3);
  } else if (s.startsWith("'''") && s.endsWith("'''") && s.length >= 6) {
    s = s.slice(3, -3);
  } else if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1);
  }
  return s
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '\r')
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/\\\\/g, '\\');
}

function stripTemplateWrapper(value: string, kind: 'tstart' | 'tmid' | 'tend'): string {
  let s = value;
  if (kind === 'tstart') {
    if (s.startsWith('f"') || s.startsWith("f'") || s.startsWith('F"') || s.startsWith("F'")) {
      s = s.slice(2);
    } else if (s.startsWith('`')) {
      s = s.slice(1);
    }
    if (s.endsWith('${')) s = s.slice(0, -2);
    else if (s.endsWith('{')) s = s.slice(0, -1);
  } else if (kind === 'tmid') {
    if (s.endsWith('${')) s = s.slice(0, -2);
    else if (s.endsWith('{')) s = s.slice(0, -1);
  } else {
    if (s.endsWith('`') || s.endsWith('"') || s.endsWith("'")) {
      s = s.slice(0, -1);
    }
  }
  return s
    .replace(/\\`/g, '`')
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t');
}

function buildPTokens(source: string, style: 'brace' | 'indent'): PToken[] {
  const raw: Token[] = tokenize(source, style === 'indent' ? 'python' : 'javascript');
  const out: PToken[] = [];

  if (style === 'indent') {
    const indentStack: number[] = [0];
    let atLineStart = true;
    let currentIndent = 0;

    let idx = 0;
    while (idx < raw.length) {
      const t = raw[idx];

      if (t.type === 'newline') {
        if (!atLineStart) {
          out.push({ kind: 'newline', value: '\n', line: t.line });
        }
        atLineStart = true;
        currentIndent = 0;
        idx += 1;
        continue;
      }

      if (t.type === 'whitespace') {
        if (atLineStart) {
          for (const ch of t.value) {
            currentIndent += ch === '\t' ? 4 : 1;
          }
        }
        idx += 1;
        continue;
      }

      if (t.type === 'comment') {
        idx += 1;
        continue;
      }

      if (atLineStart) {
        atLineStart = false;
        const top = indentStack[indentStack.length - 1];
        if (currentIndent > top) {
          indentStack.push(currentIndent);
          out.push({ kind: 'indent', value: '', line: t.line });
        } else {
          while (indentStack.length > 1 && currentIndent < indentStack[indentStack.length - 1]) {
            indentStack.pop();
            out.push({ kind: 'dedent', value: '', line: t.line });
          }
        }
      }

      idx = pushOneRawToken(raw, idx, out);
    }

    if (out.length > 0 && out[out.length - 1].kind !== 'newline') {
      out.push({ kind: 'newline', value: '\n', line: raw[raw.length - 1]?.line ?? 1 });
    }
    while (indentStack.length > 1) {
      indentStack.pop();
      out.push({ kind: 'dedent', value: '', line: raw[raw.length - 1]?.line ?? 1 });
    }
  } else {
    let idx = 0;
    while (idx < raw.length) {
      const t = raw[idx];
      if (t.type === 'whitespace' || t.type === 'comment' || t.type === 'newline') {
        idx += 1;
        continue;
      }
      idx = pushOneRawToken(raw, idx, out);
    }
  }

  out.push({ kind: 'eof', value: '', line: raw[raw.length - 1]?.line ?? 1 });
  return out;
}

function pushOneRawToken(raw: Token[], idx: number, out: PToken[]): number {
  const t = raw[idx];
  if (t.type === 'identifier') {
    out.push({ kind: 'ident', value: t.value.normalize('NFC'), line: t.line });
    return idx + 1;
  }
  if (t.type === 'number') {
    out.push({ kind: 'number', value: t.value, line: t.line });
    return idx + 1;
  }
  if (t.type === 'string') {
    out.push({ kind: 'string', value: t.value, line: t.line });
    return idx + 1;
  }
  if (t.type === 'template_start') {
    out.push({ kind: 'tstart', value: t.value, line: t.line });
    return idx + 1;
  }
  if (t.type === 'template_middle') {
    out.push({ kind: 'tmid', value: t.value, line: t.line });
    return idx + 1;
  }
  if (t.type === 'template_end') {
    out.push({ kind: 'tend', value: t.value, line: t.line });
    return idx + 1;
  }
  if (t.type === 'punctuation') {
    out.push({ kind: 'punct', value: t.value, line: t.line });
    return idx + 1;
  }
  // Gộp toán tử nhiều ký tự liền nhau
  if (t.type === 'operator') {
    const c1 = t.value;
    const c2 = raw[idx + 1]?.type === 'operator' ? raw[idx + 1].value : '';
    const c3 = raw[idx + 2]?.type === 'operator' ? raw[idx + 2].value : '';
    if (c2 && c3 && MULTI_OPS.includes(c1 + c2 + c3)) {
      out.push({ kind: 'op', value: c1 + c2 + c3, line: t.line });
      return idx + 3;
    }
    if (c2 && MULTI_OPS.includes(c1 + c2)) {
      out.push({ kind: 'op', value: c1 + c2, line: t.line });
      return idx + 2;
    }
    out.push({ kind: 'op', value: c1, line: t.line });
    return idx + 1;
  }
  return idx + 1;
}

class Parser {
  private pos = 0;
  public warnings: string[] = [];

  constructor(
    private readonly tokens: PToken[],
    public readonly style: 'brace' | 'indent'
  ) {}

  private peek(offset = 0): PToken {
    return this.tokens[this.pos + offset] ?? this.tokens[this.tokens.length - 1];
  }

  private advance(): PToken {
    const t = this.peek();
    if (this.pos < this.tokens.length - 1) this.pos += 1;
    return t;
  }

  private match(kind: PKind, value?: string): boolean {
    const t = this.peek();
    if (t.kind === kind && (value === undefined || t.value === value)) {
      this.advance();
      return true;
    }
    return false;
  }

  private isIdent(value: string, offset = 0): boolean {
    const t = this.peek(offset);
    return t.kind === 'ident' && t.value === value;
  }

  private skipNewlines() {
    while (this.peek().kind === 'newline' || (this.style === 'brace' && this.peek().value === ';')) {
      this.advance();
    }
  }

  private eatStmtEnd() {
    if (this.style === 'brace') {
      while (this.peek().kind === 'punct' && this.peek().value === ';') {
        this.advance();
      }
    } else {
      while (this.peek().kind === 'newline' || (this.peek().kind === 'punct' && this.peek().value === ';')) {
        this.advance();
      }
    }
  }

  private warn(line: number, msg: string) {
    this.warnings.push(`Dòng ${line}: ${msg}`);
  }

  public parseProgram(): Stmt[] {
    const body: Stmt[] = [];
    this.skipNewlines();
    while (this.peek().kind !== 'eof') {
      const stmt = this.parseStatement();
      if (stmt) body.push(stmt);
      this.skipNewlines();
    }
    return body;
  }

  private parseBlock(): Stmt[] {
    const body: Stmt[] = [];
    if (this.style === 'brace') {
      if (!this.match('punct', '{')) {
        const single = this.parseStatement();
        if (single) body.push(single);
        return body;
      }
      this.skipNewlines();
      while (this.peek().kind !== 'eof' && !(this.peek().kind === 'punct' && this.peek().value === '}')) {
        const stmt = this.parseStatement();
        if (stmt) body.push(stmt);
        this.skipNewlines();
      }
      this.match('punct', '}');
      return body;
    }

    // Indent style (Python)
    this.match('punct', ':');
    while (this.peek().kind === 'newline') this.advance();
    if (!this.match('indent')) {
      // Câu lệnh trên cùng dòng sau dấu :
      const single = this.parseStatement();
      if (single) body.push(single);
      return body;
    }
    while (this.peek().kind !== 'eof' && this.peek().kind !== 'dedent') {
      this.skipNewlines();
      if (this.peek().kind === 'dedent' || this.peek().kind === 'eof') break;
      const stmt = this.parseStatement();
      if (stmt) body.push(stmt);
      this.skipNewlines();
    }
    this.match('dedent');
    return body;
  }

  private parseStatement(): Stmt | null {
    this.skipNewlines();
    const t = this.peek();
    if (t.kind === 'eof' || (this.style === 'indent' && t.kind === 'dedent')) return null;

    if (t.kind === 'ident') {
      const w = t.value;
      if (w === 'hằng' || w === 'const') return this.parseVarDecl(false);
      if (w === 'biến' || w === 'khai_báo' || w === 'let' || w === 'var') return this.parseVarDecl(true);
      if (w === 'hàm' || w === 'function' || w === 'def') return this.parseFnDecl();
      if (w === 'lớp' || w === 'class') return this.parseClassDecl();
      if (w === 'trả_về' || w === 'return') return this.parseReturn();
      if (w === 'nếu' || w === 'if') return this.parseIf();
      if (w === 'cho' || w === 'for') return this.parseFor();
      if (w === 'khi' || w === 'while') return this.parseWhile();
      if (w === 'thử' || w === 'try') return this.parseTry();
      if (w === 'ném_lỗi' || w === 'throw' || w === 'raise') return this.parseThrow();
      if (w === 'dừng' || w === 'break') {
        this.advance();
        this.eatStmtEnd();
        return { kind: 'break', line: t.line };
      }
      if (w === 'tiếp_tục' || w === 'continue') {
        this.advance();
        this.eatStmtEnd();
        return { kind: 'continue', line: t.line };
      }
    }

    const expr = this.parseExpr();
    this.eatStmtEnd();
    return { kind: 'expr', expr, line: t.line };
  }

  private parseVarDecl(mutable: boolean): Stmt {
    const start = this.advance();
    const nameTok = this.advance();
    const name = nameTok.value || 'bien';
    let init: Expr = { kind: 'null' };
    if (this.match('op', '=')) {
      init = this.parseExpr();
    }
    this.eatStmtEnd();
    return { kind: 'var', mutable, name, init, line: start.line };
  }

  private parseParams(): string[] {
    const params: string[] = [];
    if (!this.match('punct', '(')) return params;
    while (this.peek().kind !== 'eof' && !(this.peek().kind === 'punct' && this.peek().value === ')')) {
      const p = this.advance();
      if (p.kind === 'ident') params.push(p.value);
      if (!this.match('punct', ',')) break;
    }
    this.match('punct', ')');
    return params;
  }

  private parseFnDecl(): Stmt {
    const start = this.advance();
    const name = this.advance().value || 'ham';
    const params = this.parseParams();
    const body = this.parseBlock();
    return { kind: 'fn', name, params, body, line: start.line };
  }

  private parseClassDecl(): Stmt {
    const start = this.advance();
    const name = this.advance().value || 'Lop';
    const methods: ClassMethod[] = [];

    if (this.style === 'brace') {
      if (this.match('punct', '{')) {
        this.skipNewlines();
        while (this.peek().kind !== 'eof' && !(this.peek().kind === 'punct' && this.peek().value === '}')) {
          const mTok = this.peek();
          if (mTok.kind === 'ident' && (mTok.value === 'hàm' || mTok.value === 'def' || mTok.value === 'function')) {
            this.advance();
          }
          const rawName = this.advance().value;
          const mName =
            rawName === 'khởi_tạo' || rawName === 'constructor' || rawName === '__init__'
              ? 'constructor'
              : rawName;
          const params = this.parseParams();
          const body = this.parseBlock();
          methods.push({ name: mName, params, body, line: mTok.line });
          this.skipNewlines();
        }
        this.match('punct', '}');
      }
    } else {
      this.match('punct', ':');
      while (this.peek().kind === 'newline') this.advance();
      if (this.match('indent')) {
        while (this.peek().kind !== 'eof' && this.peek().kind !== 'dedent') {
          this.skipNewlines();
          if (this.peek().kind === 'dedent' || this.peek().kind === 'eof') break;
          const mTok = this.peek();
          if (mTok.kind === 'ident' && (mTok.value === 'hàm' || mTok.value === 'def')) {
            this.advance();
            const rawName = this.advance().value;
            const mName =
              rawName === 'khởi_tạo' || rawName === '__init__' || rawName === 'constructor'
                ? 'constructor'
                : rawName;
            const params = this.parseParams().filter((p) => p !== 'self' && p !== 'chính_nó');
            const body = this.parseBlock();
            methods.push({ name: mName, params, body, line: mTok.line });
          } else {
            this.advance();
          }
          this.skipNewlines();
        }
        this.match('dedent');
      }
    }

    return { kind: 'class', name, methods, line: start.line };
  }

  private parseReturn(): Stmt {
    const start = this.advance();
    if (
      this.peek().kind === 'eof' ||
      this.peek().kind === 'newline' ||
      (this.peek().kind === 'punct' && (this.peek().value === ';' || this.peek().value === '}'))
    ) {
      this.eatStmtEnd();
      return { kind: 'return', value: null, line: start.line };
    }
    const value = this.parseExpr();
    this.eatStmtEnd();
    return { kind: 'return', value, line: start.line };
  }

  private parseCondition(): Expr {
    if (this.style === 'brace' && this.match('punct', '(')) {
      const expr = this.parseExpr();
      this.match('punct', ')');
      return expr;
    }
    return this.parseExpr();
  }

  private parseIf(): Stmt {
    const start = this.advance();
    const branches: IfBranch[] = [];
    const test = this.parseCondition();
    const body = this.parseBlock();
    branches.push({ test, body });

    let elseBody: Stmt[] | null = null;
    while (true) {
      this.skipNewlines();
      if (this.isIdent('ngược_nếu') || this.isIdent('elif')) {
        this.advance();
        const eTest = this.parseCondition();
        const eBody = this.parseBlock();
        branches.push({ test: eTest, body: eBody });
        continue;
      }
      if (this.isIdent('ngược_lại') || this.isIdent('else')) {
        this.advance();
        if (this.isIdent('nếu') || this.isIdent('if')) {
          this.advance();
          const eTest = this.parseCondition();
          const eBody = this.parseBlock();
          branches.push({ test: eTest, body: eBody });
          continue;
        }
        elseBody = this.parseBlock();
      }
      break;
    }

    return { kind: 'if', branches, elseBody, line: start.line };
  }

  private parseFor(): Stmt {
    const start = this.advance();
    const hasParen = this.match('punct', '(');

    // Bỏ qua biến/khai_báo/hằng/let/var nếu có
    if (
      this.isIdent('biến') ||
      this.isIdent('khai_báo') ||
      this.isIdent('biến_cũ') ||
      this.isIdent('hằng') ||
      this.isIdent('let') ||
      this.isIdent('var') ||
      this.isIdent('const')
    ) {
      this.advance();
    }

    const itemName = this.advance().value || 'x';

    // Dạng for-of / for-in: cho (biến diem trong/thuộc_giá_trị mang_diem) hoặc cho x trong khoảng(a, b):
    if (
      this.isIdent('trong') ||
      this.isIdent('thuộc_giá_trị') ||
      this.isIdent('trong_khóa') ||
      this.isIdent('of') ||
      this.isIdent('in')
    ) {
      this.advance();
      const iterable = this.parseExpr();
      if (hasParen) this.match('punct', ')');
      const body = this.parseBlock();

      // Nhận diện riêng khoảng(a, b) / range(a, b)
      if (
        iterable.kind === 'call' &&
        iterable.callee.kind === 'ident' &&
        (iterable.callee.name === 'khoảng' || iterable.callee.name === 'range')
      ) {
        const startExpr = iterable.args.length >= 2 ? iterable.args[0] : { kind: 'number' as const, raw: '0' };
        const endExpr = iterable.args.length >= 2 ? iterable.args[1] : (iterable.args[0] ?? { kind: 'number' as const, raw: '0' });
        return { kind: 'for_range', itemName, start: startExpr, end: endExpr, body, line: start.line };
      }

      return { kind: 'for_of', itemName, iterable, body, line: start.line };
    }

    // Dạng for kiểu C: cho (biến i = 0; i < n; i++)
    if (this.match('op', '=')) {
      const initExpr = this.parseExpr();
      this.match('punct', ';');
      const test = this.parseExpr();
      this.match('punct', ';');
      const step = this.parseExpr();
      if (hasParen) this.match('punct', ')');
      const body = this.parseBlock();
      return { kind: 'for_c', initVar: itemName, initExpr, test, step, body, line: start.line };
    }

    // Dự phòng nếu cú pháp vòng lặp quá đặc thù
    this.warn(start.line, 'Không phân tích trọn vẹn vòng lặp cho/for này; giữ dạng ghi chú để tránh lỗi.');
    while (this.peek().kind !== 'eof' && this.peek().value !== '{' && this.peek().kind !== 'newline') {
      this.advance();
    }
    const body = this.parseBlock();
    return { kind: 'for_of', itemName, iterable: { kind: 'array', elements: [] }, body, line: start.line };
  }

  private parseWhile(): Stmt {
    const start = this.advance();
    const test = this.parseCondition();
    const body = this.parseBlock();
    return { kind: 'while', test, body, line: start.line };
  }

  private parseTry(): Stmt {
    const start = this.advance();
    const tryBody = this.parseBlock();
    let errName = 'loi';
    let catchBody: Stmt[] = [];
    this.skipNewlines();
    if (this.isIdent('bắt_lỗi') || this.isIdent('catch') || this.isIdent('except')) {
      this.advance();
      if (this.match('punct', '(')) {
        errName = this.advance().value || 'loi';
        this.match('punct', ')');
      } else if (this.isIdent('như') || this.isIdent('as')) {
        this.advance();
        errName = this.advance().value || 'loi';
      } else if (this.peek().kind === 'ident') {
        this.advance(); // bỏ qua tên lớp lỗi (vd: Exception)
        if (this.isIdent('như') || this.isIdent('as')) {
          this.advance();
          errName = this.advance().value || 'loi';
        }
      }
      catchBody = this.parseBlock();
    }
    return { kind: 'try', tryBody, errName, catchBody, line: start.line };
  }

  private parseThrow(): Stmt {
    const start = this.advance();
    const value = this.parseExpr();
    this.eatStmtEnd();
    return { kind: 'throw', value, line: start.line };
  }

  private parseExpr(): Expr {
    return this.parseAssign();
  }

  private parseAssign(): Expr {
    const left = this.parseOr();
    const t = this.peek();
    if (
      t.kind === 'op' &&
      (t.value === '=' || t.value === '+=' || t.value === '-=' || t.value === '*=' || t.value === '/=')
    ) {
      this.advance();
      const right = this.parseAssign();
      return { kind: 'assign', op: t.value, left, right };
    }
    return left;
  }

  private parseOr(): Expr {
    let left = this.parseAnd();
    while ((this.peek().kind === 'op' && this.peek().value === '||') || this.isIdent('hoặc') || this.isIdent('or')) {
      this.advance();
      const right = this.parseAnd();
      left = { kind: 'binary', op: '||', left, right };
    }
    return left;
  }

  private parseAnd(): Expr {
    let left = this.parseEquality();
    while ((this.peek().kind === 'op' && this.peek().value === '&&') || this.isIdent('và') || this.isIdent('and')) {
      this.advance();
      const right = this.parseEquality();
      left = { kind: 'binary', op: '&&', left, right };
    }
    return left;
  }

  private parseEquality(): Expr {
    let left = this.parseComparison();
    while (
      this.peek().kind === 'op' &&
      (this.peek().value === '==' ||
        this.peek().value === '===' ||
        this.peek().value === '!=' ||
        this.peek().value === '!==')
    ) {
      const op = this.advance().value;
      const right = this.parseComparison();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseComparison(): Expr {
    let left = this.parseAdd();
    while (
      this.peek().kind === 'op' &&
      (this.peek().value === '<' ||
        this.peek().value === '<=' ||
        this.peek().value === '>' ||
        this.peek().value === '>=')
    ) {
      const op = this.advance().value;
      const right = this.parseAdd();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseAdd(): Expr {
    let left = this.parseMul();
    while (this.peek().kind === 'op' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.advance().value;
      const right = this.parseMul();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseMul(): Expr {
    let left = this.parsePow();
    while (
      this.peek().kind === 'op' &&
      (this.peek().value === '*' || this.peek().value === '/' || this.peek().value === '%')
    ) {
      const op = this.advance().value;
      const right = this.parsePow();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parsePow(): Expr {
    let left = this.parseUnary();
    while (this.peek().kind === 'op' && this.peek().value === '**') {
      this.advance();
      const right = this.parseUnary();
      left = { kind: 'binary', op: '**', left, right };
    }
    return left;
  }

  private parseUnary(): Expr {
    const t = this.peek();
    if (t.kind === 'op' && (t.value === '-' || t.value === '+' || t.value === '!')) {
      this.advance();
      return { kind: 'unary', op: t.value, operand: this.parseUnary() };
    }
    if (t.kind === 'op' && (t.value === '++' || t.value === '--')) {
      this.advance();
      return { kind: 'update', op: t.value, target: this.parseUnary(), prefix: true };
    }
    if (this.isIdent('không') || this.isIdent('not')) {
      this.advance();
      return { kind: 'unary', op: '!', operand: this.parseUnary() };
    }
    if (this.isIdent('mới') || this.isIdent('new')) {
      this.advance();
      const className = this.advance().value || 'Object';
      const args: Expr[] = [];
      if (this.match('punct', '(')) {
        while (this.peek().kind !== 'eof' && !(this.peek().kind === 'punct' && this.peek().value === ')')) {
          args.push(this.parseExpr());
          if (!this.match('punct', ',')) break;
        }
        this.match('punct', ')');
      }
      return { kind: 'new', className, args };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): Expr {
    let expr = this.parsePrimary();
    while (true) {
      if (this.match('punct', '.')) {
        const prop = this.advance().value;
        expr = { kind: 'member', object: expr, property: prop };
        continue;
      }
      if (this.match('punct', '[')) {
        const index = this.parseExpr();
        this.match('punct', ']');
        expr = { kind: 'index', object: expr, index };
        continue;
      }
      if (this.match('punct', '(')) {
        const args: Expr[] = [];
        while (this.peek().kind !== 'eof' && !(this.peek().kind === 'punct' && this.peek().value === ')')) {
          args.push(this.parseExpr());
          if (!this.match('punct', ',')) break;
        }
        this.match('punct', ')');
        expr = { kind: 'call', callee: expr, args };
        continue;
      }
      if (this.peek().kind === 'op' && (this.peek().value === '++' || this.peek().value === '--')) {
        const op = this.advance().value as '++' | '--';
        expr = { kind: 'update', op, target: expr, prefix: false };
        continue;
      }
      break;
    }
    return expr;
  }

  private parsePrimary(): Expr {
    const t = this.peek();

    if (t.kind === 'number') {
      this.advance();
      return { kind: 'number', raw: t.value };
    }

    if (t.kind === 'string') {
      this.advance();
      return { kind: 'string', value: unquoteString(t.value), raw: t.value };
    }

    if (t.kind === 'tstart') {
      return this.parseTemplate();
    }

    if (t.kind === 'punct' && t.value === '(') {
      this.advance();
      const inner = this.parseExpr();
      this.match('punct', ')');
      return inner;
    }

    if (t.kind === 'punct' && t.value === '[') {
      this.advance();
      const elements: Expr[] = [];
      while (this.peek().kind !== 'eof' && !(this.peek().kind === 'punct' && this.peek().value === ']')) {
        elements.push(this.parseExpr());
        if (!this.match('punct', ',')) break;
      }
      this.match('punct', ']');
      return { kind: 'array', elements };
    }

    if (t.kind === 'ident') {
      this.advance();
      const w = t.value;
      if (w === 'đúng' || w === 'true' || w === 'True') return { kind: 'bool', value: true };
      if (w === 'sai' || w === 'false' || w === 'False') return { kind: 'bool', value: false };
      if (w === 'trống' || w === 'rỗng' || w === 'null' || w === 'None') return { kind: 'null' };
      if (w === 'chính_nó' || w === 'this' || w === 'self') return { kind: 'this' };
      return { kind: 'ident', name: w };
    }

    // Ký tự lạ chưa hỗ trợ: ghi cảnh báo trung thực thay vì treo vòng lặp
    this.warn(t.line, `Gặp ký hiệu ngoài tập lệnh phổ quát: "${t.value || t.kind}".`);
    this.advance();
    return { kind: 'null' };
  }

  private parseTemplate(): Expr {
    const parts: TemplatePart[] = [];
    const start = this.advance();
    const startText = stripTemplateWrapper(start.value, 'tstart');
    if (startText) parts.push({ type: 'text', value: startText });

    while (this.peek().kind !== 'eof') {
      const expr = this.parseExpr();
      parts.push({ type: 'expr', expr });
      this.match('punct', '}');

      const next = this.peek();
      if (next.kind === 'tmid') {
        this.advance();
        const midText = stripTemplateWrapper(next.value, 'tmid');
        if (midText) parts.push({ type: 'text', value: midText });
        continue;
      }
      if (next.kind === 'tend') {
        this.advance();
        const endText = stripTemplateWrapper(next.value, 'tend');
        if (endText) parts.push({ type: 'text', value: endText });
        break;
      }
      break;
    }

    return { kind: 'template', parts };
  }
}

export function parseVietnameseCore(source: string): ParseResult {
  const style = phatHienKieuKhoiLenh(source);
  const tokens = buildPTokens(source, style);
  const parser = new Parser(tokens, style);
  const body = parser.parseProgram();
  return {
    body,
    warnings: parser.warnings,
    style,
  };
}
