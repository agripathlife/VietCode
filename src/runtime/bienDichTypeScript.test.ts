import assert from 'node:assert/strict';
import test from 'node:test';
import { bienDichTypeScriptSangJs } from './bienDichTypeScript';
import { taoSrcDocJavaScript } from './taoSrcDoc';

test('bienDichTypeScriptSangJs chuyển đổi sạch interface, type, enum, satisfies, readonly và export', () => {
  const tsCode = [
    'export interface HocVien {',
    '  readonly id: number;',
    '  ten: string;',
    '}',
    'export type Loai = "chinh_quy" | "tu_do";',
    'export enum VaiTro {',
    '  Admin = "admin",',
    '  Student = "student",',
    '}',
    'export const hv = { id: 1, ten: "Minh" } satisfies HocVien;',
    'export function chao(x: HocVien): string {',
    '  return `Chào ${x.ten} (${VaiTro.Student})`;',
    '}',
    'console.log(chao(hv));',
  ].join('\n');

  const result = bienDichTypeScriptSangJs(tsCode);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.code.includes('interface '), false);
  assert.equal(result.code.includes('satisfies '), false);
  assert.equal(result.code.includes('readonly '), false);
  assert.ok(result.code.includes('VaiTro'));
  assert.ok(result.code.includes('console.log(chao('));

  // Kiểm tra chạy được thật với shim exports/module trong ngữ cảnh cô lập
  const exportsObj: Record<string, unknown> = {};
  const logs: string[] = [];
  const fn = new Function(
    'exports',
    'module',
    'console',
    result.code
  );
  fn(exportsObj, { exports: exportsObj }, { log: (...args: unknown[]) => logs.push(args.join(' ')) });
  assert.equal(logs[0], 'Chào Minh (student)');
});

test('bienDichTypeScriptSangJs hỗ trợ JSX cho tệp .tsx', () => {
  const tsxCode = [
    'interface Props { title: string }',
    'const React = { createElement: (tag: string, props: unknown, ...children: unknown[]) => ({ tag, props, children }) };',
    'const el = <div title="demo">Xin chào</div>;',
    'console.log(el.tag);',
  ].join('\n');

  const result = bienDichTypeScriptSangJs(tsxCode, { jsx: true });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.ok(result.code.includes('React.createElement'));
  }
});

test('bienDichTypeScriptSangJs bắt lỗi cú pháp và trả về số dòng chính xác', () => {
  const badTs = ['const a: number = 1;', 'const b: string = ;', 'console.log(a, b);'].join('\n');
  const result = bienDichTypeScriptSangJs(badTs);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.message.includes('Lỗi biên dịch TypeScript'));
    assert.equal(result.line, 2);
  }
});

test('taoSrcDocJavaScript với isTypeScript chèn tiêu đề TypeScript và shim exports/module/require', () => {
  const html = taoSrcDocJavaScript('exports.x = 42;', 'run-ts-1', { isTypeScript: true });
  assert.ok(html.includes('Đã chạy mã TypeScript'));
  assert.ok(html.includes('var exports = {};'));
  assert.ok(html.includes('var module = { exports: exports };'));
  assert.ok(html.includes('Sandbox trình duyệt chưa hỗ trợ import module ngoài'));
});
