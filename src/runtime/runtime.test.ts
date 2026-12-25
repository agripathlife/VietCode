import test from 'node:test';
import assert from 'node:assert/strict';
import { tachSoDongLoiPython, taoSrcDocHtml, taoSrcDocJavaScript } from './taoSrcDoc';

test('taoSrcDocJavaScript tính đúng offset dòng cho mã người dùng', () => {
  const userCode = 'const x = 1;\nconsole.log(x);\nthrow new Error("boom");';
  const html = taoSrcDocJavaScript(userCode, 'run-1');
  const lines = html.split('\n');

  const userFirstLineIndex = lines.findIndex((l) => l === 'const x = 1;');
  assert.ok(userFirstLineIndex > 0);
  // Line 1-based trong srcDoc = userFirstLineIndex + 1, nên offset phải đúng bằng userFirstLineIndex
  assert.ok(html.includes(`var LINE_OFFSET = ${userFirstLineIndex};`));
  assert.ok(html.includes(`__raw - ${userFirstLineIndex}`));
});

test('taoSrcDocHtml chèn bridge cùng dòng thẻ <head> để giữ nguyên số dòng HTML', () => {
  const htmlInput = ['<!doctype html>', '<html>', '<head>', '<title>Test</title>', '</head>', '<body></body>', '</html>'].join('\n');
  const output = taoSrcDocHtml(htmlInput, 'run-2');

  assert.equal(output.split('\n').length, htmlInput.split('\n').length);
  assert.ok(output.includes('vietcode-sandbox'));
});

test('tachSoDongLoiPython trích xuất đúng dòng lỗi cuối cùng trong traceback', () => {
  const tb = `Traceback (most recent call last):\n  File "<exec>", line 14, in <module>\n  File "<exec>", line 6, in tinh_tong\nZeroDivisionError: division by zero`;
  assert.equal(tachSoDongLoiPython(tb), 6);
  assert.equal(tachSoDongLoiPython('SyntaxError without exec frame'), undefined);
});

test('taoSrcDocJavaScript và taoSrcDocHtml nhúng bộ giới hạn chống spam postMessage an toàn 1 dòng', () => {
  const htmlOut = taoSrcDocHtml('<!doctype html><html><head></head><body></body></html>', 'run-3');
  assert.ok(htmlOut.includes('MAX_TOTAL = 250'));
  assert.ok(htmlOut.includes('MAX_PER_WINDOW = 60'));
  assert.equal(htmlOut.split('\n').length, 1);

  const jsOut = taoSrcDocJavaScript('for (let i = 0; i < 1000; i++) console.log(i);', 'run-4');
  assert.ok(jsOut.includes('__vcLines.length < 250'));
  assert.ok(jsOut.includes('Đã chặn thêm log sau'));
});

test('taoSrcDocHtml nhúng VC_CLICK_LINE cho Alt+Click nhảy dòng mà vẫn giữ nguyên số dòng', () => {
  const htmlOut = taoSrcDocHtml('<!doctype html>\n<html>\n<head></head>\n<body></body>\n</html>', 'run-5');
  assert.equal(htmlOut.split('\n').length, 5);
  assert.ok(htmlOut.includes('VC_CLICK_LINE'));
  assert.ok(htmlOut.includes('Alt+Click'));
});

test('taoSrcDocHtml hỗ trợ outlineAll (Soi tất cả) trên cùng 1 dòng mà không lệch số dòng', () => {
  const input = '<!doctype html>\n<html>\n<head></head>\n<body><div class="hop">Xin chào</div></body>\n</html>';
  const htmlOut = taoSrcDocHtml(input, 'run-6', { outlineAll: true });
  assert.equal(htmlOut.split('\n').length, 5);
  assert.ok(htmlOut.includes('VC_SET_OUTLINE_ALL'));
  assert.ok(htmlOut.includes('var outlineAll=true;'));
  assert.ok(htmlOut.includes('data-vc-outline-style'));
  assert.ok(htmlOut.includes('data-vc-xray-label'));
});
