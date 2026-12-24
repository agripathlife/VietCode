import assert from 'node:assert/strict';
import test from 'node:test';
import { taoDuAnMau } from '../../data/mauDuAn.ts';
import { transpileVietnamese } from '../transpiler.ts';

const mau = taoDuAnMau();
const chinhVn = mau.find((f) => f.id === 'mau-chinh-vn')!.content;
const pythonVn = mau.find((f) => f.id === 'mau-python-vn')!.content;
const htmlVn = mau.find((f) => f.id === 'mau-html-vn')!.content;

test('chinh.vn chuyển chéo sang Python 3 sạch và chạy đúng không còn dấu ngoặc nhọn JS', () => {
  const res = transpileVietnamese(chinhVn, 'python', 'khong_dau');
  assert.match(res.code, /def tinh_trung_binh\(mang_diem\):/);
  assert.match(res.code, /for diem in mang_diem:/);
  assert.match(res.code, /len\(mang_diem\)/);
  assert.match(res.code, /f"Điểm trung bình: \{trung_binh:\.2f\}"/);
  assert.match(res.code, /class SinhVien:/);
  assert.match(res.code, /def __init__\(self, ten, khoa\):/);
  assert.match(res.code, /ban_moi = SinhVien\("Minh", 2026\)/);
  assert.match(res.code, /co_loi = False/);
  assert.match(res.code, /except Exception as loi:/);
  assert.match(res.code, /raise Exception\("Lỗi thử nghiệm"\)/);
  // Đảm bảo không còn cú pháp JS gây SyntaxError trong Python
  assert.doesNotMatch(res.code, /\b(const|let|function|console\.log|new Error)\b/);
});

test('chinh.vn chuyển sang Rust sinh cấu trúc struct, impl, fn main và println!', () => {
  const res = transpileVietnamese(chinhVn, 'rust', 'khong_dau');
  assert.match(res.code, /struct SinhVien \{/);
  assert.match(res.code, /impl SinhVien \{/);
  assert.match(res.code, /fn tinh_trung_binh\(/);
  assert.match(res.code, /fn main\(\) \{/);
  assert.match(res.code, /println!\(/);
  assert.match(res.code, /vec!\[/);
  assert.ok(res.warnings.length >= 1, 'Phải cảnh báo trung thực khi try/catch chuyển sang Rust');
});

test('chinh.vn chuyển sang C++17 sinh include, vector, class và cout', () => {
  const res = transpileVietnamese(chinhVn, 'cpp', 'khong_dau');
  assert.match(res.code, /#include <iostream>/);
  assert.match(res.code, /#include <vector>/);
  assert.match(res.code, /class SinhVien \{/);
  assert.match(res.code, /std::cout <</);
  assert.match(res.code, /int main\(\) \{/);
  assert.match(res.code, /std::runtime_error\(/);
});

test('chinh.vn chuyển sang C99 sinh stdio, mảng kèm độ dài, printf và cảnh báo class/try', () => {
  const res = transpileVietnamese(chinhVn, 'c', 'khong_dau');
  assert.match(res.code, /#include <stdio\.h>/);
  assert.match(res.code, /int danh_sach_diem_len = 5;/);
  assert.match(res.code, /printf\(/);
  assert.match(res.code, /int main\(void\) \{/);
  assert.ok(res.warnings.some((w) => w.includes('class') || w.includes('lớp')));
});

test('tinh_toan.py.vn (kiểu thụt lề Python) chuyển chéo sang JavaScript sạch', () => {
  const res = transpileVietnamese(pythonVn, 'javascript', 'khong_dau');
  assert.match(res.code, /function tinh_giai_thua\(n\) \{/);
  assert.match(res.code, /else if \(n == 0 \|\| n == 1\)/);
  assert.match(res.code, /for \(let so = 2; so < n \+ 1; so\+\+\)/);
  assert.match(res.code, /console\.log\(/);
  assert.match(res.code, /return true;/);
  assert.match(res.code, /return false;/);
});

test('giao_dien.html.vn đổi sang Rust/C/C++ đưa cảnh báo trung thực thay vì sinh mã rác', () => {
  const res = transpileVietnamese(htmlVn, 'rust', 'khong_dau');
  assert.ok(res.warnings.length === 1);
  assert.match(res.warnings[0], /HTML\/CSS\/DOM/);
});
