import { chuanHoaTenTiengViet, coDauTiengViet } from '../chuanHoaTen';
import type { IdentifierMode } from '../../types';
import type { ClassDeclStmt, CallExpr, Expr, FnDeclStmt, Stmt } from './ast';

export interface EmitOutput {
  code: string;
  replacedCount: number;
  normalizedCount: number;
  warnings: string[];
}

function escapeDouble(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

function isPrintCall(expr: CallExpr): boolean {
  if (expr.callee.kind === 'ident') {
    const n = expr.callee.name;
    return n === 'in_ra' || n === 'print' || n === 'in_dòng';
  }
  if (
    expr.callee.kind === 'member' &&
    expr.callee.object.kind === 'ident' &&
    expr.callee.object.name === 'console' &&
    expr.callee.property === 'log'
  ) {
    return true;
  }
  return false;
}

function isErrorPrintCall(expr: CallExpr): boolean {
  if (expr.callee.kind === 'ident') {
    return expr.callee.name === 'báo_lỗi' || expr.callee.name === 'cảnh_báo';
  }
  if (
    expr.callee.kind === 'member' &&
    expr.callee.object.kind === 'ident' &&
    expr.callee.object.name === 'console' &&
    (expr.callee.property === 'error' || expr.callee.property === 'warn')
  ) {
    return true;
  }
  return false;
}

function makeNameHelper(mode: IdentifierMode) {
  let normalized = 0;
  const format = (raw: string): string => {
    if (mode === 'khong_dau' && coDauTiengViet(raw)) {
      normalized += 1;
      return chuanHoaTenTiengViet(raw);
    }
    return raw;
  };
  return { format, getCount: () => normalized };
}

function suyLuanKieuSoBo(
  expr: Expr,
  target: 'rust' | 'c' | 'cpp',
  env: Map<string, 'int' | 'float' | 'bool' | 'string' | 'array-float' | 'array-int' | 'array-str' | 'obj'>
): 'int' | 'float' | 'bool' | 'string' | 'array-float' | 'array-int' | 'array-str' | 'obj' {
  void target;
  if (expr.kind === 'number') {
    return expr.raw.includes('.') || expr.raw.includes('e') ? 'float' : 'int';
  }
  if (expr.kind === 'string' || expr.kind === 'template') return 'string';
  if (expr.kind === 'bool') return 'bool';
  if (expr.kind === 'ident') return env.get(expr.name) ?? 'float';
  if (expr.kind === 'new') return 'obj';
  if (expr.kind === 'array') {
    if (expr.elements.some((el) => el.kind === 'string')) return 'array-str';
    if (expr.elements.some((el) => el.kind === 'number' && el.raw.includes('.'))) return 'array-float';
    return 'array-int';
  }
  if (expr.kind === 'binary') {
    if (['==', '===', '!=', '!==', '<', '<=', '>', '>=', '&&', '||'].includes(expr.op)) return 'bool';
    if (expr.op === '/') return 'float';
    const l = suyLuanKieuSoBo(expr.left, target, env);
    const r = suyLuanKieuSoBo(expr.right, target, env);
    if (l === 'float' || r === 'float') return 'float';
    if (l === 'string' || r === 'string') return 'string';
    return 'int';
  }
  if (expr.kind === 'call') {
    if (expr.callee.kind === 'member' && expr.callee.property === 'toFixed') return 'string';
    return 'float';
  }
  return 'float';
}

/* =========================================================================
 * 1. PYTHON 3 EMITTER (chạy thật 100% trong Pyodide!)
 * ========================================================================= */
export function emitPythonFromAst(
  stmts: Stmt[],
  identifierMode: IdentifierMode,
  initialWarnings: string[] = []
): EmitOutput {
  const names = makeNameHelper(identifierMode);
  const warnings = [...initialWarnings];
  let replaced = 0;

  const fmtOp = (op: string): string => {
    if (op === '===') return '==';
    if (op === '!==') return '!=';
    if (op === '&&') return 'and';
    if (op === '||') return 'or';
    return op;
  };

  const emitExpr = (e: Expr): string => {
    switch (e.kind) {
      case 'number':
        return e.raw;
      case 'string':
        return `"${escapeDouble(e.value)}"`;
      case 'bool':
        replaced += 1;
        return e.value ? 'True' : 'False';
      case 'null':
        replaced += 1;
        return 'None';
      case 'ident':
        return names.format(e.name);
      case 'this':
        replaced += 1;
        return 'self';
      case 'array':
        return `[${e.elements.map(emitExpr).join(', ')}]`;
      case 'template': {
        const inner = e.parts
          .map((p) => {
            if (p.type === 'text') {
              return escapeDouble(p.value).replace(/\{/g, '{{').replace(/\}/g, '}}');
            }
            // Hỗ trợ trực tiếp x.toFixed(n) -> f"{x:.nf}"
            if (
              p.expr.kind === 'call' &&
              p.expr.callee.kind === 'member' &&
              p.expr.callee.property === 'toFixed' &&
              p.expr.args[0]?.kind === 'number'
            ) {
              return `{${emitExpr(p.expr.callee.object)}:.${p.expr.args[0].raw}f}`;
            }
            return `{${emitExpr(p.expr)}}`;
          })
          .join('');
        return `f"${inner}"`;
      }
      case 'member': {
        if (e.property === 'length' || e.property === 'độ_dài') {
          replaced += 1;
          return `len(${emitExpr(e.object)})`;
        }
        if (e.property === 'message') {
          return `str(${emitExpr(e.object)})`;
        }
        return `${emitExpr(e.object)}.${names.format(e.property)}`;
      }
      case 'index':
        return `${emitExpr(e.object)}[${emitExpr(e.index)}]`;
      case 'call': {
        if (isPrintCall(e)) {
          replaced += 1;
          return `print(${e.args.map(emitExpr).join(', ')})`;
        }
        if (isErrorPrintCall(e)) {
          replaced += 1;
          return `print("[LỖI]", ${e.args.map(emitExpr).join(', ')})`;
        }
        if (e.callee.kind === 'ident') {
          const pyBuiltins: Record<string, string> = {
            khoảng: 'range',
            tổng: 'sum',
            lớn_nhất: 'max',
            nhỏ_nhất: 'min',
            độ_dài: 'len',
            số_nguyên: 'int',
            số_thực: 'float',
            chuỗi: 'str',
          };
          const mapped = pyBuiltins[e.callee.name];
          if (mapped) {
            replaced += 1;
            return `${mapped}(${e.args.map(emitExpr).join(', ')})`;
          }
        }
        if (e.callee.kind === 'member' && e.callee.property === 'toFixed') {
          const digits = e.args[0]?.kind === 'number' ? e.args[0].raw : '2';
          return `f"{${emitExpr(e.callee.object)}:.${digits}f}"`;
        }
        if (e.callee.kind === 'member' && e.callee.property === 'push') {
          return `${emitExpr(e.callee.object)}.append(${e.args.map(emitExpr).join(', ')})`;
        }
        return `${emitExpr(e.callee)}(${e.args.map(emitExpr).join(', ')})`;
      }
      case 'new': {
        replaced += 1;
        if (e.className === 'Error' || e.className === 'Lỗi') {
          return `Exception(${e.args.map(emitExpr).join(', ')})`;
        }
        return `${names.format(e.className)}(${e.args.map(emitExpr).join(', ')})`;
      }
      case 'unary':
        if (e.op === '!') return `not (${emitExpr(e.operand)})`;
        return `${e.op}${emitExpr(e.operand)}`;
      case 'update':
        return `${emitExpr(e.target)} ${e.op === '++' ? '+=' : '-='} 1`;
      case 'binary':
        return `${emitExpr(e.left)} ${fmtOp(e.op)} ${emitExpr(e.right)}`;
      case 'assign':
        return `${emitExpr(e.left)} ${e.op} ${emitExpr(e.right)}`;
    }
  };

  const emitBlock = (body: Stmt[], indent: string): string[] => {
    if (body.length === 0) return [`${indent}pass`];
    const lines: string[] = [];
    for (const s of body) {
      lines.push(...emitStmt(s, indent));
    }
    return lines;
  };

  const emitStmt = (s: Stmt, indent: string): string[] => {
    switch (s.kind) {
      case 'var':
        replaced += 1;
        return [`${indent}${names.format(s.name)} = ${emitExpr(s.init)}`];
      case 'fn': {
        replaced += 1;
        const params = s.params.map((p) => names.format(p)).join(', ');
        return [`${indent}def ${names.format(s.name)}(${params}):`, ...emitBlock(s.body, `${indent}    `)];
      }
      case 'class': {
        replaced += 1;
        const out: string[] = [`${indent}class ${names.format(s.name)}:`];
        if (s.methods.length === 0) {
          out.push(`${indent}    pass`);
        } else {
          for (const m of s.methods) {
            const mName = m.name === 'constructor' ? '__init__' : names.format(m.name);
            const params = ['self', ...m.params.map((p) => names.format(p))].join(', ');
            out.push(`${indent}    def ${mName}(${params}):`);
            out.push(...emitBlock(m.body, `${indent}        `));
          }
        }
        return out;
      }
      case 'return':
        replaced += 1;
        return [`${indent}${s.value ? `return ${emitExpr(s.value)}` : 'return'}`];
      case 'if': {
        replaced += 1;
        const out: string[] = [];
        s.branches.forEach((b, idx) => {
          out.push(`${indent}${idx === 0 ? 'if' : 'elif'} ${emitExpr(b.test)}:`);
          out.push(...emitBlock(b.body, `${indent}    `));
        });
        if (s.elseBody) {
          out.push(`${indent}else:`);
          out.push(...emitBlock(s.elseBody, `${indent}    `));
        }
        return out;
      }
      case 'for_of':
        replaced += 1;
        return [
          `${indent}for ${names.format(s.itemName)} in ${emitExpr(s.iterable)}:`,
          ...emitBlock(s.body, `${indent}    `),
        ];
      case 'for_range':
        replaced += 1;
        return [
          `${indent}for ${names.format(s.itemName)} in range(${emitExpr(s.start)}, ${emitExpr(s.end)}):`,
          ...emitBlock(s.body, `${indent}    `),
        ];
      case 'for_c': {
        replaced += 1;
        const stepLine = `${indent}    ${emitExpr(s.step)}`;
        return [
          `${indent}${names.format(s.initVar)} = ${emitExpr(s.initExpr)}`,
          `${indent}while ${emitExpr(s.test)}:`,
          ...emitBlock(s.body, `${indent}    `),
          stepLine,
        ];
      }
      case 'while':
        replaced += 1;
        return [`${indent}while ${emitExpr(s.test)}:`, ...emitBlock(s.body, `${indent}    `)];
      case 'try':
        replaced += 1;
        return [
          `${indent}try:`,
          ...emitBlock(s.tryBody, `${indent}    `),
          `${indent}except Exception as ${names.format(s.errName)}:`,
          ...emitBlock(s.catchBody, `${indent}    `),
        ];
      case 'throw':
        replaced += 1;
        return [`${indent}raise ${emitExpr(s.value)}`];
      case 'break':
        replaced += 1;
        return [`${indent}break`];
      case 'continue':
        replaced += 1;
        return [`${indent}continue`];
      case 'expr':
        return [`${indent}${emitExpr(s.expr)}`];
      case 'raw':
        return [`${indent}# ${s.text}`];
    }
  };

  const lines: string[] = ['# Tự động chuyển từ Tiếng Việt → Python 3 (VietCode PWA)', ''];
  for (const s of stmts) {
    lines.push(...emitStmt(s, ''));
  }
  return {
    code: lines.join('\n') + '\n',
    replacedCount: replaced,
    normalizedCount: names.getCount(),
    warnings,
  };
}

/* =========================================================================
 * 2. JAVASCRIPT EMITTER (khi chuyển file kiểu Python thụt lề sang JS!)
 * ========================================================================= */
export function emitJavaScriptFromAst(
  stmts: Stmt[],
  identifierMode: IdentifierMode,
  initialWarnings: string[] = []
): EmitOutput {
  const names = makeNameHelper(identifierMode);
  let replaced = 0;

  const emitExpr = (e: Expr): string => {
    switch (e.kind) {
      case 'number':
        return e.raw;
      case 'string':
        return `"${escapeDouble(e.value)}"`;
      case 'bool':
        replaced += 1;
        return e.value ? 'true' : 'false';
      case 'null':
        replaced += 1;
        return 'null';
      case 'ident':
        if (e.name === 'số_nguyên') return 'Math.trunc';
        if (e.name === 'số_thực') return 'Number';
        if (e.name === 'chuỗi') return 'String';
        if (e.name === 'lớn_nhất') return 'Math.max';
        if (e.name === 'nhỏ_nhất') return 'Math.min';
        return names.format(e.name);
      case 'this':
        replaced += 1;
        return 'this';
      case 'array':
        return `[${e.elements.map(emitExpr).join(', ')}]`;
      case 'template':
        return '`' + e.parts.map((p) => (p.type === 'text' ? p.value.replace(/`/g, '\\`') : `\${${emitExpr(p.expr)}}`)).join('') + '`';
      case 'member':
        if (e.property === 'độ_dài') return `${emitExpr(e.object)}.length`;
        return `${emitExpr(e.object)}.${names.format(e.property)}`;
      case 'index':
        return `${emitExpr(e.object)}[${emitExpr(e.index)}]`;
      case 'call':
        if (isPrintCall(e)) {
          replaced += 1;
          return `console.log(${e.args.map(emitExpr).join(', ')})`;
        }
        if (isErrorPrintCall(e)) {
          replaced += 1;
          return `console.error(${e.args.map(emitExpr).join(', ')})`;
        }
        if (e.callee.kind === 'ident' && e.callee.name === 'tổng' && e.args.length === 1) {
          return `${emitExpr(e.args[0])}.reduce((a, b) => a + b, 0)`;
        }
        if (e.callee.kind === 'ident' && (e.callee.name === 'lớn_nhất' || e.callee.name === 'nhỏ_nhất') && e.args.length === 1) {
          const fn = e.callee.name === 'lớn_nhất' ? 'Math.max' : 'Math.min';
          return `${fn}(...${emitExpr(e.args[0])})`;
        }
        return `${emitExpr(e.callee)}(${e.args.map(emitExpr).join(', ')})`;
      case 'new':
        return `new ${names.format(e.className)}(${e.args.map(emitExpr).join(', ')})`;
      case 'unary':
        return e.operand.kind === 'binary'
          ? `${e.op}(${emitExpr(e.operand)})`
          : `${e.op}${emitExpr(e.operand)}`;
      case 'update':
        return e.prefix ? `${e.op}${emitExpr(e.target)}` : `${emitExpr(e.target)}${e.op}`;
      case 'binary':
        return `${emitExpr(e.left)} ${e.op} ${emitExpr(e.right)}`;
      case 'assign':
        return `${emitExpr(e.left)} ${e.op} ${emitExpr(e.right)}`;
    }
  };

  const emitStmt = (s: Stmt, indent: string): string[] => {
    switch (s.kind) {
      case 'var':
        replaced += 1;
        return [`${indent}${s.mutable ? 'let' : 'const'} ${names.format(s.name)} = ${emitExpr(s.init)};`];
      case 'fn':
        replaced += 1;
        return [
          `${indent}function ${names.format(s.name)}(${s.params.map(names.format).join(', ')}) {`,
          ...s.body.flatMap((b) => emitStmt(b, `${indent}  `)),
          `${indent}}`,
        ];
      case 'class':
        replaced += 1;
        return [
          `${indent}class ${names.format(s.name)} {`,
          ...s.methods.flatMap((m) => [
            `${indent}  ${m.name === 'constructor' ? 'constructor' : names.format(m.name)}(${m.params.map(names.format).join(', ')}) {`,
            ...m.body.flatMap((b) => emitStmt(b, `${indent}    `)),
            `${indent}  }`,
          ]),
          `${indent}}`,
        ];
      case 'return':
        replaced += 1;
        return [`${indent}${s.value ? `return ${emitExpr(s.value)};` : 'return;'}`];
      case 'if': {
        replaced += 1;
        const lines: string[] = [];
        s.branches.forEach((b, idx) => {
          lines.push(`${indent}${idx === 0 ? 'if' : '} else if'} (${emitExpr(b.test)}) {`);
          lines.push(...b.body.flatMap((st) => emitStmt(st, `${indent}  `)));
        });
        if (s.elseBody) {
          lines.push(`${indent}} else {`);
          lines.push(...s.elseBody.flatMap((st) => emitStmt(st, `${indent}  `)));
        }
        lines.push(`${indent}}`);
        return lines;
      }
      case 'for_of':
        replaced += 1;
        return [
          `${indent}for (const ${names.format(s.itemName)} of ${emitExpr(s.iterable)}) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}  `)),
          `${indent}}`,
        ];
      case 'for_range': {
        replaced += 1;
        const iv = names.format(s.itemName);
        return [
          `${indent}for (let ${iv} = ${emitExpr(s.start)}; ${iv} < ${emitExpr(s.end)}; ${iv}++) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}  `)),
          `${indent}}`,
        ];
      }
      case 'for_c':
        replaced += 1;
        return [
          `${indent}for (let ${names.format(s.initVar)} = ${emitExpr(s.initExpr)}; ${emitExpr(s.test)}; ${emitExpr(s.step)}) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}  `)),
          `${indent}}`,
        ];
      case 'while':
        replaced += 1;
        return [
          `${indent}while (${emitExpr(s.test)}) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}  `)),
          `${indent}}`,
        ];
      case 'try':
        replaced += 1;
        return [
          `${indent}try {`,
          ...s.tryBody.flatMap((st) => emitStmt(st, `${indent}  `)),
          `${indent}} catch (${names.format(s.errName)}) {`,
          ...s.catchBody.flatMap((st) => emitStmt(st, `${indent}  `)),
          `${indent}}`,
        ];
      case 'throw':
        replaced += 1;
        return [`${indent}throw ${emitExpr(s.value)};`];
      case 'break':
        return [`${indent}break;`];
      case 'continue':
        return [`${indent}continue;`];
      case 'expr':
        return [`${indent}${emitExpr(s.expr)};`];
      case 'raw':
        return [`${indent}// ${s.text}`];
    }
  };

  const lines: string[] = ['// Tự động chuyển từ Tiếng Việt → JavaScript (VietCode PWA)', ''];
  for (const s of stmts) lines.push(...emitStmt(s, ''));
  return { code: lines.join('\n') + '\n', replacedCount: replaced, normalizedCount: names.getCount(), warnings: [...initialWarnings] };
}

/* =========================================================================
 * 3. RUST EMITTER (mã Rust sạch, rõ ràng, biên dịch được với rustc cho tập con phổ quát)
 * ========================================================================= */
export function emitRustFromAst(
  stmts: Stmt[],
  identifierMode: IdentifierMode,
  initialWarnings: string[] = []
): EmitOutput {
  const names = makeNameHelper(identifierMode);
  const warnings = [...initialWarnings];
  const env = new Map<string, 'int' | 'float' | 'bool' | 'string' | 'array-float' | 'array-int' | 'array-str' | 'obj'>();
  let replaced = 0;

  const fmtOp = (op: string): string => (op === '===' ? '==' : op === '!==' ? '!=' : op);

  const emitExpr = (e: Expr): string => {
    switch (e.kind) {
      case 'number':
        return e.raw;
      case 'string':
        return `"${escapeDouble(e.value)}"`;
      case 'bool':
        replaced += 1;
        return e.value ? 'true' : 'false';
      case 'null':
        replaced += 1;
        return 'None';
      case 'ident':
        return names.format(e.name);
      case 'this':
        replaced += 1;
        return 'self';
      case 'array':
        return `vec![${e.elements.map((el) => (el.kind === 'number' && !el.raw.includes('.') && e.elements.some((x) => x.kind === 'number' && x.raw.includes('.')) ? `${el.raw}.0` : emitExpr(el))).join(', ')}]`;
      case 'template': {
        let fmt = '';
        const args: string[] = [];
        for (const p of e.parts) {
          if (p.type === 'text') {
            fmt += escapeDouble(p.value).replace(/\{/g, '{{').replace(/\}/g, '}}');
          } else if (
            p.expr.kind === 'call' &&
            p.expr.callee.kind === 'member' &&
            p.expr.callee.property === 'toFixed' &&
            p.expr.args[0]?.kind === 'number'
          ) {
            fmt += `{:.${p.expr.args[0].raw}}`;
            args.push(emitExpr(p.expr.callee.object));
          } else {
            fmt += '{}';
            args.push(emitExpr(p.expr));
          }
        }
        return args.length > 0 ? `format!("${fmt}", ${args.join(', ')})` : `"${fmt}".to_string()`;
      }
      case 'member':
        if (e.property === 'length' || e.property === 'độ_dài') return `(${emitExpr(e.object)}.len() as f64)`;
        return `${emitExpr(e.object)}.${names.format(e.property)}`;
      case 'index':
        return `${emitExpr(e.object)}[${emitExpr(e.index)} as usize]`;
      case 'call': {
        if (isPrintCall(e) || isErrorPrintCall(e)) {
          replaced += 1;
          const macro = isErrorPrintCall(e) ? 'eprintln!' : 'println!';
          if (e.args.length === 1 && e.args[0].kind === 'template') {
            const tpl = e.args[0];
            let fmt = '';
            const fargs: string[] = [];
            for (const p of tpl.parts) {
              if (p.type === 'text') {
                fmt += escapeDouble(p.value).replace(/\{/g, '{{').replace(/\}/g, '}}');
              } else if (
                p.expr.kind === 'call' &&
                p.expr.callee.kind === 'member' &&
                p.expr.callee.property === 'toFixed' &&
                p.expr.args[0]?.kind === 'number'
              ) {
                fmt += `{:.${p.expr.args[0].raw}}`;
                fargs.push(emitExpr(p.expr.callee.object));
              } else {
                fmt += '{}';
                fargs.push(emitExpr(p.expr));
              }
            }
            return fargs.length > 0 ? `${macro}("${fmt}", ${fargs.join(', ')})` : `${macro}("${fmt}")`;
          }
          if (e.args.length === 1 && e.args[0].kind === 'string') {
            return `${macro}("${escapeDouble(e.args[0].value)}")`;
          }
          const ph = e.args.map(() => '{}').join(' ');
          return `${macro}("${ph}", ${e.args.map(emitExpr).join(', ')})`;
        }
        if (e.callee.kind === 'ident' && e.callee.name === 'số_nguyên' && e.args[0]) {
          return `(${emitExpr(e.args[0])} as i64)`;
        }
        if (e.callee.kind === 'member' && e.callee.property === 'toFixed') {
          const digits = e.args[0]?.kind === 'number' ? e.args[0].raw : '2';
          return `format!("{:.${digits}}", ${emitExpr(e.callee.object)})`;
        }
        const rawArgs = e.args.map((a) => {
          if (a.kind === 'ident' && (env.get(a.name) === 'array-float' || env.get(a.name) === 'array-int')) {
            return `&${names.format(a.name)}`;
          }
          return emitExpr(a);
        });
        return `${emitExpr(e.callee)}(${rawArgs.join(', ')})`;
      }
      case 'new':
        replaced += 1;
        if (e.className === 'Error' || e.className === 'Lỗi') {
          return `String::from(${e.args.map(emitExpr).join(', ')})`;
        }
        return `${names.format(e.className)}::new(${e.args.map(emitExpr).join(', ')})`;
      case 'unary':
        return e.operand.kind === 'binary'
          ? `${e.op}(${emitExpr(e.operand)})`
          : `${e.op}${emitExpr(e.operand)}`;
      case 'update':
        return `${emitExpr(e.target)} ${e.op === '++' ? '+=' : '-='} 1`;
      case 'binary': {
        const lType = suyLuanKieuSoBo(e.left, 'rust', env);
        const rType = suyLuanKieuSoBo(e.right, 'rust', env);
        const isFloatCmp =
          ['==', '===', '!=', '!==', '<', '<=', '>', '>='].includes(e.op) &&
          (lType === 'float' || rType === 'float');
        const fmtSide = (side: Expr): string =>
          isFloatCmp && side.kind === 'number' && !side.raw.includes('.')
            ? `${side.raw}.0`
            : emitExpr(side);
        return `${fmtSide(e.left)} ${fmtOp(e.op)} ${fmtSide(e.right)}`;
      }
      case 'assign':
        return `${emitExpr(e.left)} ${e.op} ${emitExpr(e.right)}`;
    }
  };

  const emitFn = (fn: FnDeclStmt): string[] => {
    replaced += 1;
    const params = fn.params.map((p) => {
      const pn = names.format(p);
      const lower = pn.toLowerCase();
      if (lower.includes('mang') || lower.includes('danh_sach') || lower.includes('arr')) {
        return `${pn}: &[f64]`;
      }
      return `${pn}: f64`;
    });
    const hasRet = fn.body.some((st) => JSON.stringify(st).includes('"kind":"return"'));
    const retType = hasRet ? ' -> f64' : '';
    return [
      `fn ${names.format(fn.name)}(${params.join(', ')})${retType} {`,
      ...fn.body.flatMap((st) => emitStmt(st, '    ')),
      '}',
      '',
    ];
  };

  const emitClass = (cls: ClassDeclStmt): string[] => {
    replaced += 1;
    const cName = names.format(cls.name);
    const ctor = cls.methods.find((m) => m.name === 'constructor');
    const fields = ctor ? ctor.params.map((p) => names.format(p)) : [];
    const out: string[] = [`struct ${cName} {`];
    for (const f of fields) {
      out.push(`    ${f}: ${f.includes('nam') || f.includes('khoa') || f.includes('tuoi') ? 'i64' : 'String'},`);
    }
    out.push('}', `impl ${cName} {`);
    if (ctor) {
      const cParams = fields.map((f) => `${f}: ${f.includes('nam') || f.includes('khoa') || f.includes('tuoi') ? 'i64' : '&str'}`);
      out.push(`    fn new(${cParams.join(', ')}) -> Self {`);
      const fieldInits = fields.map((f) => (f.includes('nam') || f.includes('khoa') || f.includes('tuoi') ? f : `${f}: ${f}.to_string()`));
      out.push(`        Self { ${fieldInits.join(', ')} }`);
      out.push('    }');
    }
    for (const m of cls.methods) {
      if (m.name === 'constructor') continue;
      out.push(`    fn ${names.format(m.name)}(&self) -> String {`);
      out.push(...m.body.flatMap((st) => emitStmt(st, '        ')));
      out.push('    }');
    }
    out.push('}', '');
    return out;
  };

  const emitStmt = (s: Stmt, indent: string): string[] => {
    switch (s.kind) {
      case 'var': {
        replaced += 1;
        const vName = names.format(s.name);
        const inferred = suyLuanKieuSoBo(s.init, 'rust', env);
        env.set(s.name, inferred);
        const mutKw = s.mutable ? 'mut ' : '';
        const initStr =
          s.init.kind === 'number' && !s.init.raw.includes('.') && (vName.includes('tong') || vName.includes('diem'))
            ? `${s.init.raw}.0`
            : emitExpr(s.init);
        return [`${indent}let ${mutKw}${vName} = ${initStr};`];
      }
      case 'return':
        replaced += 1;
        return [`${indent}${s.value ? `return ${emitExpr(s.value)};` : 'return;'}`];
      case 'if': {
        replaced += 1;
        const lines: string[] = [];
        s.branches.forEach((b, idx) => {
          lines.push(`${indent}${idx === 0 ? 'if' : '} else if'} ${emitExpr(b.test)} {`);
          lines.push(...b.body.flatMap((st) => emitStmt(st, `${indent}    `)));
        });
        if (s.elseBody) {
          lines.push(`${indent}} else {`);
          lines.push(...s.elseBody.flatMap((st) => emitStmt(st, `${indent}    `)));
        }
        lines.push(`${indent}}`);
        return lines;
      }
      case 'for_of':
        replaced += 1;
        return [
          `${indent}for &${names.format(s.itemName)} in ${emitExpr(s.iterable)}.iter() {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      case 'for_range':
        replaced += 1;
        return [
          `${indent}for ${names.format(s.itemName)} in (${emitExpr(s.start)})..(${emitExpr(s.end)}) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      case 'for_c':
        replaced += 1;
        return [
          `${indent}let mut ${names.format(s.initVar)} = ${emitExpr(s.initExpr)};`,
          `${indent}while ${emitExpr(s.test)} {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}    ${emitExpr(s.step)};`,
          `${indent}}`,
        ];
      case 'while':
        replaced += 1;
        return [
          `${indent}while ${emitExpr(s.test)} {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      case 'try':
        warnings.push(`Dòng ${s.line}: Rust dùng Result/match thay cho try/catch — đã chuyển sang khối ghi chú minh họa.`);
        return [
          `${indent}// Gợi ý Rust: xử lý lỗi bằng Result<T, E> và match`,
          `${indent}{`,
          ...s.tryBody.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      case 'throw':
        return [`${indent}panic!("{}", ${emitExpr(s.value)});`];
      case 'break':
        return [`${indent}break;`];
      case 'continue':
        return [`${indent}continue;`];
      case 'expr':
        return [`${indent}${emitExpr(s.expr)};`];
      case 'raw':
        return [`${indent}// ${s.text}`];
      case 'fn':
      case 'class':
        return [];
    }
  };

  const fns = stmts.filter((s): s is FnDeclStmt => s.kind === 'fn');
  const classes = stmts.filter((s): s is ClassDeclStmt => s.kind === 'class');
  const topLevel = stmts.filter((s) => s.kind !== 'fn' && s.kind !== 'class');

  const out: string[] = [
    '// Tự động chuyển từ Tiếng Việt → Rust (VietCode PWA)',
    '// Lưu ý: kiểm tra kiểu dữ liệu khi chạy bằng `rustc` với dự án phức tạp.',
    '',
  ];
  for (const c of classes) out.push(...emitClass(c));
  for (const f of fns) out.push(...emitFn(f));
  out.push('fn main() {');
  for (const s of topLevel) out.push(...emitStmt(s, '    '));
  out.push('}');

  return { code: out.join('\n') + '\n', replacedCount: replaced, normalizedCount: names.getCount(), warnings };
}

/* =========================================================================
 * 4. C++17 EMITTER (g++ -std=c++17)
 * ========================================================================= */
export function emitCppFromAst(
  stmts: Stmt[],
  identifierMode: IdentifierMode,
  initialWarnings: string[] = []
): EmitOutput {
  const names = makeNameHelper(identifierMode);
  const warnings = [...initialWarnings];
  const env = new Map<string, 'int' | 'float' | 'bool' | 'string' | 'array-float' | 'array-int' | 'array-str' | 'obj'>();
  let replaced = 0;

  const fmtOp = (op: string): string => (op === '===' ? '==' : op === '!==' ? '!=' : op);

  const emitExpr = (e: Expr): string => {
    switch (e.kind) {
      case 'number':
        return e.raw;
      case 'string':
        return `std::string("${escapeDouble(e.value)}")`;
      case 'bool':
        replaced += 1;
        return e.value ? 'true' : 'false';
      case 'null':
        replaced += 1;
        return 'nullptr';
      case 'ident':
        return names.format(e.name);
      case 'this':
        replaced += 1;
        return 'this';
      case 'array':
        return `{${e.elements.map(emitExpr).join(', ')}}`;
      case 'template': {
        const parts = e.parts.map((p) =>
          p.type === 'text' ? `"${escapeDouble(p.value)}"` : emitExpr(p.expr)
        );
        return parts.join(' << ');
      }
      case 'member':
        if (e.property === 'length' || e.property === 'độ_dài') return `${emitExpr(e.object)}.size()`;
        if (e.property === 'message') return `${emitExpr(e.object)}.what()`;
        if (e.object.kind === 'this') return `this->${names.format(e.property)}`;
        return `${emitExpr(e.object)}.${names.format(e.property)}`;
      case 'index':
        return `${emitExpr(e.object)}[${emitExpr(e.index)}]`;
      case 'call': {
        if (isPrintCall(e) || isErrorPrintCall(e)) {
          replaced += 1;
          const stream = isErrorPrintCall(e) ? 'std::cerr' : 'std::cout';
          const items = e.args.map((a) => {
            if (a.kind === 'string') return `"${escapeDouble(a.value)}"`;
            return emitExpr(a);
          });
          return `${stream} << ${items.join(' << " " << ')} << std::endl`;
        }
        if (e.callee.kind === 'member' && e.callee.property === 'toFixed') {
          return emitExpr(e.callee.object);
        }
        return `${emitExpr(e.callee)}(${e.args.map(emitExpr).join(', ')})`;
      }
      case 'new':
        replaced += 1;
        if (e.className === 'Error' || e.className === 'Lỗi') {
          return `std::runtime_error(${e.args.map(emitExpr).join(', ')})`;
        }
        return `${names.format(e.className)}(${e.args.map(emitExpr).join(', ')})`;
      case 'unary':
        return e.operand.kind === 'binary'
          ? `${e.op}(${emitExpr(e.operand)})`
          : `${e.op}${emitExpr(e.operand)}`;
      case 'update':
        return e.prefix ? `${e.op}${emitExpr(e.target)}` : `${emitExpr(e.target)}${e.op}`;
      case 'binary':
        return `${emitExpr(e.left)} ${fmtOp(e.op)} ${emitExpr(e.right)}`;
      case 'assign':
        return `${emitExpr(e.left)} ${e.op} ${emitExpr(e.right)}`;
    }
  };

  const emitFn = (fn: FnDeclStmt): string[] => {
    replaced += 1;
    const params = fn.params.map((p) => {
      const pn = names.format(p);
      if (pn.toLowerCase().includes('mang') || pn.toLowerCase().includes('danh_sach')) {
        return `const std::vector<double>& ${pn}`;
      }
      return `double ${pn}`;
    });
    return [
      `double ${names.format(fn.name)}(${params.join(', ')}) {`,
      ...fn.body.flatMap((st) => emitStmt(st, '    ')),
      '}',
      '',
    ];
  };

  const emitClass = (cls: ClassDeclStmt): string[] => {
    replaced += 1;
    const cName = names.format(cls.name);
    const ctor = cls.methods.find((m) => m.name === 'constructor');
    const fields = ctor ? ctor.params.map((p) => names.format(p)) : [];
    const out: string[] = [`class ${cName} {`, 'public:'];
    for (const f of fields) {
      out.push(`    ${f.includes('nam') || f.includes('khoa') || f.includes('tuoi') ? 'int' : 'std::string'} ${f};`);
    }
    if (ctor) {
      const cParams = fields.map((f) => `${f.includes('nam') || f.includes('khoa') || f.includes('tuoi') ? 'int' : 'std::string'} ${f}`);
      out.push(`    ${cName}(${cParams.join(', ')}) : ${fields.map((f) => `${f}(${f})`).join(', ')} {}`);
    }
    for (const m of cls.methods) {
      if (m.name === 'constructor') continue;
      out.push(`    std::string ${names.format(m.name)}() {`);
      out.push(...m.body.flatMap((st) => emitStmt(st, '        ')));
      out.push('    }');
    }
    out.push('};', '');
    return out;
  };

  const emitStmt = (s: Stmt, indent: string): string[] => {
    switch (s.kind) {
      case 'var': {
        replaced += 1;
        const vName = names.format(s.name);
        const inferred = suyLuanKieuSoBo(s.init, 'cpp', env);
        env.set(s.name, inferred);
        if (inferred === 'array-float' || inferred === 'array-int') {
          return [`${indent}std::vector<double> ${vName} = ${emitExpr(s.init)};`];
        }
        if (inferred === 'string') {
          return [`${indent}std::string ${vName} = ${emitExpr(s.init)};`];
        }
        const kw = s.mutable ? 'auto' : 'const auto';
        return [`${indent}${kw} ${vName} = ${emitExpr(s.init)};`];
      }
      case 'return':
        replaced += 1;
        if (!s.value) return [`${indent}return;`];
        if (s.value.kind === 'template') {
          return [
            `${indent}{ std::ostringstream _oss; _oss << ${emitExpr(s.value)}; return _oss.str(); }`,
          ];
        }
        return [`${indent}return ${emitExpr(s.value)};`];
      case 'if': {
        replaced += 1;
        const lines: string[] = [];
        s.branches.forEach((b, idx) => {
          lines.push(`${indent}${idx === 0 ? 'if' : '} else if'} (${emitExpr(b.test)}) {`);
          lines.push(...b.body.flatMap((st) => emitStmt(st, `${indent}    `)));
        });
        if (s.elseBody) {
          lines.push(`${indent}} else {`);
          lines.push(...s.elseBody.flatMap((st) => emitStmt(st, `${indent}    `)));
        }
        lines.push(`${indent}}`);
        return lines;
      }
      case 'for_of':
        replaced += 1;
        return [
          `${indent}for (const auto& ${names.format(s.itemName)} : ${emitExpr(s.iterable)}) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      case 'for_range': {
        replaced += 1;
        const iv = names.format(s.itemName);
        return [
          `${indent}for (int ${iv} = ${emitExpr(s.start)}; ${iv} < ${emitExpr(s.end)}; ${iv}++) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      }
      case 'for_c':
        replaced += 1;
        return [
          `${indent}for (int ${names.format(s.initVar)} = ${emitExpr(s.initExpr)}; ${emitExpr(s.test)}; ${emitExpr(s.step)}) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      case 'while':
        replaced += 1;
        return [
          `${indent}while (${emitExpr(s.test)}) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      case 'try':
        replaced += 1;
        return [
          `${indent}try {`,
          ...s.tryBody.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}} catch (const std::exception& ${names.format(s.errName)}) {`,
          ...s.catchBody.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      case 'throw':
        return [`${indent}throw ${emitExpr(s.value)};`];
      case 'break':
        return [`${indent}break;`];
      case 'continue':
        return [`${indent}continue;`];
      case 'expr':
        return [`${indent}${emitExpr(s.expr)};`];
      case 'raw':
        return [`${indent}// ${s.text}`];
      case 'fn':
      case 'class':
        return [];
    }
  };

  const fns = stmts.filter((s): s is FnDeclStmt => s.kind === 'fn');
  const classes = stmts.filter((s): s is ClassDeclStmt => s.kind === 'class');
  const topLevel = stmts.filter((s) => s.kind !== 'fn' && s.kind !== 'class');

  const out: string[] = [
    '// Tự động chuyển từ Tiếng Việt → C++17 (VietCode PWA)',
    '#include <iostream>',
    '#include <sstream>',
    '#include <stdexcept>',
    '#include <string>',
    '#include <vector>',
    '',
  ];
  for (const c of classes) out.push(...emitClass(c));
  for (const f of fns) out.push(...emitFn(f));
  out.push('int main() {');
  for (const s of topLevel) out.push(...emitStmt(s, '    '));
  out.push('    return 0;', '}');

  return { code: out.join('\n') + '\n', replacedCount: replaced, normalizedCount: names.getCount(), warnings };
}

/* =========================================================================
 * 5. C99 EMITTER (gcc -std=c99)
 * ========================================================================= */
export function emitCFromAst(
  stmts: Stmt[],
  identifierMode: IdentifierMode,
  initialWarnings: string[] = []
): EmitOutput {
  const names = makeNameHelper(identifierMode);
  const warnings = [...initialWarnings];
  const env = new Map<string, 'int' | 'float' | 'bool' | 'string' | 'array-float' | 'array-int' | 'array-str' | 'obj'>();
  const arrayLenMap = new Map<string, string>();
  let replaced = 0;

  const fmtOp = (op: string): string => (op === '===' ? '==' : op === '!==' ? '!=' : op);

  const emitExpr = (e: Expr): string => {
    switch (e.kind) {
      case 'number':
        return e.raw;
      case 'string':
        return `"${escapeDouble(e.value)}"`;
      case 'bool':
        replaced += 1;
        return e.value ? 'true' : 'false';
      case 'null':
        replaced += 1;
        return 'NULL';
      case 'ident':
        return names.format(e.name);
      case 'this':
        return 'self';
      case 'array':
        return `{${e.elements.map(emitExpr).join(', ')}}`;
      case 'template':
        return `"${e.parts.map((p) => (p.type === 'text' ? escapeDouble(p.value) : '%g')).join('')}"`;
      case 'member':
        if (e.property === 'length' || e.property === 'độ_dài') {
          if (e.object.kind === 'ident') {
            return arrayLenMap.get(e.object.name) ?? `${names.format(e.object.name)}_len`;
          }
          return '0';
        }
        return `${emitExpr(e.object)}.${names.format(e.property)}`;
      case 'index':
        return `${emitExpr(e.object)}[${emitExpr(e.index)}]`;
      case 'call': {
        if (isPrintCall(e) || isErrorPrintCall(e)) {
          replaced += 1;
          if (e.args.length === 1 && e.args[0].kind === 'template') {
            const tpl = e.args[0];
            let fmt = '';
            const fargs: string[] = [];
            for (const p of tpl.parts) {
              if (p.type === 'text') {
                fmt += escapeDouble(p.value).replace(/%/g, '%%');
              } else if (
                p.expr.kind === 'call' &&
                p.expr.callee.kind === 'member' &&
                p.expr.callee.property === 'toFixed' &&
                p.expr.args[0]?.kind === 'number'
              ) {
                fmt += `%.${p.expr.args[0].raw}f`;
                fargs.push(emitExpr(p.expr.callee.object));
              } else {
                const ty = suyLuanKieuSoBo(p.expr, 'c', env);
                fmt += ty === 'string' ? '%s' : ty === 'int' ? '%d' : '%.2f';
                fargs.push(emitExpr(p.expr));
              }
            }
            return fargs.length > 0 ? `printf("${fmt}\\n", ${fargs.join(', ')})` : `printf("${fmt}\\n")`;
          }
          if (e.args.length === 1) {
            const a = e.args[0];
            const ty = suyLuanKieuSoBo(a, 'c', env);
            if (a.kind === 'string') return `printf("${escapeDouble(a.value)}\\n")`;
            const spec = ty === 'string' ? '%s' : ty === 'int' ? '%d' : '%.2f';
            return `printf("${spec}\\n", ${emitExpr(a)})`;
          }
          return `printf("${e.args.map(() => '%s').join(' ')}\\n", ${e.args.map(emitExpr).join(', ')})`;
        }
        const args = e.args.flatMap((a) => {
          if (a.kind === 'ident' && (env.get(a.name) === 'array-float' || env.get(a.name) === 'array-int')) {
            return [names.format(a.name), arrayLenMap.get(a.name) ?? `${names.format(a.name)}_len`];
          }
          return [emitExpr(a)];
        });
        return `${emitExpr(e.callee)}(${args.join(', ')})`;
      }
      case 'new':
        return `${names.format(e.className)}(${e.args.map(emitExpr).join(', ')})`;
      case 'unary':
        return e.operand.kind === 'binary'
          ? `${e.op}(${emitExpr(e.operand)})`
          : `${e.op}${emitExpr(e.operand)}`;
      case 'update':
        return e.prefix ? `${e.op}${emitExpr(e.target)}` : `${emitExpr(e.target)}${e.op}`;
      case 'binary':
        return `${emitExpr(e.left)} ${fmtOp(e.op)} ${emitExpr(e.right)}`;
      case 'assign':
        return `${emitExpr(e.left)} ${e.op} ${emitExpr(e.right)}`;
    }
  };

  const emitFn = (fn: FnDeclStmt): string[] => {
    replaced += 1;
    const params: string[] = [];
    for (const p of fn.params) {
      const pn = names.format(p);
      if (pn.toLowerCase().includes('mang') || pn.toLowerCase().includes('danh_sach')) {
        params.push(`const double ${pn}[]`, `int ${pn}_len`);
        arrayLenMap.set(p, `${pn}_len`);
      } else {
        params.push(`double ${pn}`);
      }
    }
    return [
      `double ${names.format(fn.name)}(${params.length > 0 ? params.join(', ') : 'void'}) {`,
      ...fn.body.flatMap((st) => emitStmt(st, '    ')),
      '}',
      '',
    ];
  };

  const emitStmt = (s: Stmt, indent: string): string[] => {
    switch (s.kind) {
      case 'var': {
        replaced += 1;
        const vName = names.format(s.name);
        const inferred = suyLuanKieuSoBo(s.init, 'c', env);
        env.set(s.name, inferred);
        if ((inferred === 'array-float' || inferred === 'array-int') && s.init.kind === 'array') {
          const lenName = `${vName}_len`;
          arrayLenMap.set(s.name, lenName);
          return [
            `${indent}double ${vName}[] = ${emitExpr(s.init)};`,
            `${indent}int ${lenName} = ${s.init.elements.length};`,
          ];
        }
        if (inferred === 'string') return [`${indent}const char* ${vName} = ${emitExpr(s.init)};`];
        if (inferred === 'bool') return [`${indent}bool ${vName} = ${emitExpr(s.init)};`];
        return [`${indent}double ${vName} = ${emitExpr(s.init)};`];
      }
      case 'return':
        replaced += 1;
        return [`${indent}${s.value ? `return ${emitExpr(s.value)};` : 'return;'}`];
      case 'if': {
        replaced += 1;
        const lines: string[] = [];
        s.branches.forEach((b, idx) => {
          lines.push(`${indent}${idx === 0 ? 'if' : '} else if'} (${emitExpr(b.test)}) {`);
          lines.push(...b.body.flatMap((st) => emitStmt(st, `${indent}    `)));
        });
        if (s.elseBody) {
          lines.push(`${indent}} else {`);
          lines.push(...s.elseBody.flatMap((st) => emitStmt(st, `${indent}    `)));
        }
        lines.push(`${indent}}`);
        return lines;
      }
      case 'for_of': {
        replaced += 1;
        const arrName = s.iterable.kind === 'ident' ? names.format(s.iterable.name) : 'arr';
        const lenExpr = s.iterable.kind === 'ident' ? (arrayLenMap.get(s.iterable.name) ?? `${arrName}_len`) : '0';
        const item = names.format(s.itemName);
        return [
          `${indent}for (int _i = 0; _i < ${lenExpr}; _i++) {`,
          `${indent}    double ${item} = ${arrName}[_i];`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      }
      case 'for_range': {
        replaced += 1;
        const iv = names.format(s.itemName);
        return [
          `${indent}for (int ${iv} = ${emitExpr(s.start)}; ${iv} < ${emitExpr(s.end)}; ${iv}++) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      }
      case 'for_c':
        replaced += 1;
        return [
          `${indent}for (int ${names.format(s.initVar)} = ${emitExpr(s.initExpr)}; ${emitExpr(s.test)}; ${emitExpr(s.step)}) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      case 'while':
        replaced += 1;
        return [
          `${indent}while (${emitExpr(s.test)}) {`,
          ...s.body.flatMap((st) => emitStmt(st, `${indent}    `)),
          `${indent}}`,
        ];
      case 'try':
        warnings.push(`Dòng ${s.line}: Ngôn ngữ C không có try/catch sẵn — hãy kiểm tra mã lỗi trả về.`);
        return [`${indent}/* C không hỗ trợ try/catch: dùng mã trả về (return code) để xử lý lỗi */`];
      case 'throw':
        warnings.push(`Dòng ${s.line}: C không hỗ trợ ném_lỗi/throw — đã chuyển sang fprintf(stderr, ...).`);
        return [`${indent}fprintf(stderr, "Lỗi runtime\\n");`];
      case 'break':
        return [`${indent}break;`];
      case 'continue':
        return [`${indent}continue;`];
      case 'expr':
        return [`${indent}${emitExpr(s.expr)};`];
      case 'raw':
        return [`${indent}/* ${s.text} */`];
      case 'class':
        warnings.push(`Dòng ${s.line}: Ngôn ngữ C không có lớp (class) — hãy dùng struct kết hợp hàm rời.`);
        return [`/* Lớp ${names.format(s.name)} cần tách thành struct + hàm rời trong C */`];
      case 'fn':
        return [];
    }
  };

  const fns = stmts.filter((s): s is FnDeclStmt => s.kind === 'fn');
  const classes = stmts.filter((s) => s.kind === 'class');
  const topLevel = stmts.filter((s) => s.kind !== 'fn' && s.kind !== 'class');

  const out: string[] = [
    '// Tự động chuyển từ Tiếng Việt → C99 (VietCode PWA)',
    '#include <stdio.h>',
    '#include <stdbool.h>',
    '',
  ];
  for (const c of classes) out.push(...emitStmt(c, ''), '');
  for (const f of fns) out.push(...emitFn(f));
  out.push('int main(void) {');
  for (const s of topLevel) out.push(...emitStmt(s, '    '));
  out.push('    return 0;', '}');

  return { code: out.join('\n') + '\n', replacedCount: replaced, normalizedCount: names.getCount(), warnings };
}
