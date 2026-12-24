/**
 * Định nghĩa cây cú pháp trung gian (AST) gọn nhẹ cho tập lệnh tiếng Việt phổ quát.
 * Cho phép viết 1 lần bằng tiếng Việt có dấu và sinh mã tương thích sang Python, Rust, C, C++.
 */

export type Stmt =
  | VarDeclStmt
  | FnDeclStmt
  | ClassDeclStmt
  | ReturnStmt
  | IfStmt
  | ForOfStmt
  | ForRangeStmt
  | ForCStmt
  | WhileStmt
  | TryCatchStmt
  | ThrowStmt
  | BreakStmt
  | ContinueStmt
  | ExprStmt
  | RawStmt;

export interface VarDeclStmt {
  kind: 'var';
  mutable: boolean;
  name: string;
  init: Expr;
  line: number;
}

export interface FnDeclStmt {
  kind: 'fn';
  name: string;
  params: string[];
  body: Stmt[];
  line: number;
}

export interface ClassMethod {
  name: string; // 'constructor' nếu là khởi_tạo
  params: string[];
  body: Stmt[];
  line: number;
}

export interface ClassDeclStmt {
  kind: 'class';
  name: string;
  methods: ClassMethod[];
  line: number;
}

export interface ReturnStmt {
  kind: 'return';
  value: Expr | null;
  line: number;
}

export interface IfBranch {
  test: Expr;
  body: Stmt[];
}

export interface IfStmt {
  kind: 'if';
  branches: IfBranch[];
  elseBody: Stmt[] | null;
  line: number;
}

export interface ForOfStmt {
  kind: 'for_of';
  itemName: string;
  iterable: Expr;
  body: Stmt[];
  line: number;
}

export interface ForRangeStmt {
  kind: 'for_range';
  itemName: string;
  start: Expr;
  end: Expr;
  body: Stmt[];
  line: number;
}

export interface ForCStmt {
  kind: 'for_c';
  initVar: string;
  initExpr: Expr;
  test: Expr;
  step: Expr;
  body: Stmt[];
  line: number;
}

export interface WhileStmt {
  kind: 'while';
  test: Expr;
  body: Stmt[];
  line: number;
}

export interface TryCatchStmt {
  kind: 'try';
  tryBody: Stmt[];
  errName: string;
  catchBody: Stmt[];
  line: number;
}

export interface ThrowStmt {
  kind: 'throw';
  value: Expr;
  line: number;
}

export interface BreakStmt {
  kind: 'break';
  line: number;
}

export interface ContinueStmt {
  kind: 'continue';
  line: number;
}

export interface ExprStmt {
  kind: 'expr';
  expr: Expr;
  line: number;
}

export interface RawStmt {
  kind: 'raw';
  text: string;
  line: number;
}

export type Expr =
  | NumberExpr
  | StringExpr
  | BoolExpr
  | NullExpr
  | IdentExpr
  | ThisExpr
  | ArrayExpr
  | TemplateExpr
  | MemberExpr
  | IndexExpr
  | CallExpr
  | NewExpr
  | UnaryExpr
  | UpdateExpr
  | BinaryExpr
  | AssignExpr;

export interface NumberExpr {
  kind: 'number';
  raw: string;
}

export interface StringExpr {
  kind: 'string';
  value: string; // đã giải escape cơ bản
  raw: string;   // nguyên bản kèm dấu nháy
}

export interface BoolExpr {
  kind: 'bool';
  value: boolean;
}

export interface NullExpr {
  kind: 'null';
}

export interface IdentExpr {
  kind: 'ident';
  name: string;
}

export interface ThisExpr {
  kind: 'this';
}

export interface ArrayExpr {
  kind: 'array';
  elements: Expr[];
}

export type TemplatePart =
  | { type: 'text'; value: string }
  | { type: 'expr'; expr: Expr };

export interface TemplateExpr {
  kind: 'template';
  parts: TemplatePart[];
}

export interface MemberExpr {
  kind: 'member';
  object: Expr;
  property: string;
}

export interface IndexExpr {
  kind: 'index';
  object: Expr;
  index: Expr;
}

export interface CallExpr {
  kind: 'call';
  callee: Expr;
  args: Expr[];
}

export interface NewExpr {
  kind: 'new';
  className: string;
  args: Expr[];
}

export interface UnaryExpr {
  kind: 'unary';
  op: '-' | '+' | '!';
  operand: Expr;
}

export interface UpdateExpr {
  kind: 'update';
  op: '++' | '--';
  target: Expr;
  prefix: boolean;
}

export interface BinaryExpr {
  kind: 'binary';
  op: string; // +, -, *, /, %, **, ==, ===, !=, !==, <, <=, >, >=, &&, ||
  left: Expr;
  right: Expr;
}

export interface AssignExpr {
  kind: 'assign';
  op: '=' | '+=' | '-=' | '*=' | '/=';
  left: Expr;
  right: Expr;
}

export interface ParseResult {
  body: Stmt[];
  warnings: string[];
  style: 'brace' | 'indent';
}
