import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chuanHoaDuongDan,
  ghepTepWebCucBo,
  giaiQuyetDuongDanTuongDoi,
  laDuongDanCucBo,
} from './ghepDuAnWeb';
import type { ProjectFile } from '../types';

function taoTep(
  id: string,
  folder: string,
  name: string,
  content: string,
  origin: ProjectFile['origin'] = 'universal'
): ProjectFile {
  return {
    id,
    folder,
    name,
    content,
    origin,
    targetLang: name.endsWith('.html') ? 'html' : 'javascript',
    updatedAt: 0,
  };
}

test('chuanHoaDuongDan và giaiQuyetDuongDanTuongDoi xử lý ./, ../, query string và backslash', () => {
  assert.equal(chuanHoaDuongDan('./css/main.css?v=2#top'), 'css/main.css');
  assert.equal(giaiQuyetDuongDanTuongDoi('pages', '../styles/app.css'), 'styles/app.css');
  assert.equal(giaiQuyetDuongDanTuongDoi('web/src', './js/index.js'), 'web/src/js/index.js');
  assert.equal(giaiQuyetDuongDanTuongDoi('web/src', '/root.css'), 'root.css');
  assert.equal(laDuongDanCucBo('https://example.com/a.css'), false);
  assert.equal(laDuongDanCucBo('//cdn.example.com/a.js'), false);
  assert.equal(laDuongDanCucBo('./style.css'), true);
});

test('ghepTepWebCucBo tự inline CSS và JS cục bộ cùng thư mục hoặc thư mục cha', () => {
  const indexFile = taoTep(
    'f1',
    'demo',
    'index.html',
    [
      '<!doctype html>',
      '<html>',
      '<head>',
      '  <link rel="stylesheet" href="./style.css" />',
      '  <link rel="stylesheet" href="https://example.com/remote.css" />',
      '</head>',
      '<body>',
      '  <h1>Xin chào</h1>',
      '  <script src="../shared/app.js"></script>',
      '</body>',
      '</html>',
    ].join('\n')
  );
  const cssFile = taoTep('f2', 'demo', 'style.css', 'body {\n  background: #0f172a;\n  color: #fff;\n}');
  const jsFile = taoTep('f3', 'shared', 'app.js', '// comment dòng\nconsole.log("Từ app.js");');

  const res = ghepTepWebCucBo(indexFile.content, indexFile, [indexFile, cssFile, jsFile]);

  assert.deepEqual(res.inlinedCss, ['demo/style.css']);
  assert.deepEqual(res.inlinedJs, ['shared/app.js']);
  assert.deepEqual(res.missingRefs, []);
  assert.ok(res.html.includes('<style data-vc-src="demo/style.css">body { background: #0f172a; color: #fff; }</style>'));
  assert.ok(res.html.includes('<script data-vc-src="shared/app.js">\n// comment dòng\nconsole.log("Từ app.js");\n</script>'));
  assert.ok(res.html.includes('https://example.com/remote.css'));
});

test('ghepTepWebCucBo báo danh sách tệp thiếu và tránh phá thẻ </script> / </style>', () => {
  const htmlFile = taoTep(
    'f1',
    '',
    'index.html',
    '<head><link rel="stylesheet" href="a.css"><link rel="stylesheet" href="missing.css"></head><script src="b.js"></script>'
  );
  const cssFile = taoTep('f2', '', 'a.css', 'body::after { content: "</style>"; }');
  const jsFile = taoTep('f3', '', 'b.js', 'const s = "</script>";');

  const res = ghepTepWebCucBo(htmlFile.content, htmlFile, [htmlFile, cssFile, jsFile]);

  assert.deepEqual(res.missingRefs, ['missing.css']);
  assert.ok(res.html.includes('<\\/style>'));
  assert.ok(res.html.includes('<\\/script>'));
});

test('ghepTepWebCucBo tự chuyển mã tệp CSS/JS tiếng Việt (.vn)', () => {
  const htmlFile = taoTep('h', '', 'index.html', '<head><link rel="stylesheet" href="dep.css.vn"></head><script src="chay.js.vn"></script>');
  const cssVn = taoTep('c', '', 'dep.css.vn', 'nội_dung_web { nền: #112233; }', 'vn');
  const jsVn = taoTep('j', '', 'chay.js.vn', 'in_ra("Chạy từ file JS tiếng Việt");', 'vn');

  const res = ghepTepWebCucBo(htmlFile.content, htmlFile, [htmlFile, cssVn, jsVn]);

  assert.ok(res.html.includes('background: #112233'));
  assert.ok(res.html.includes('console.log("Chạy từ file JS tiếng Việt")'));
});

test('ghepTepWebCucBo tự inline ảnh .svg cục bộ thành data URI', () => {
  const htmlFile = taoTep('h', 'web', 'index.html', '<body><img src="./assets/logo.svg" alt="logo" /></body>');
  const svgFile = taoTep('s', 'web/assets', 'logo.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>');

  const res = ghepTepWebCucBo(htmlFile.content, htmlFile, [htmlFile, svgFile]);
  assert.ok(res.html.includes('src="data:image/svg+xml;charset=utf-8,'));
  assert.ok(res.html.includes('alt="logo"'));
});
