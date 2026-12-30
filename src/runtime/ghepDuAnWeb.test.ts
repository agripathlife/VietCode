import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chuanHoaDuongDan,
  ghepTepWebCucBo,
  giaiQuyetDuongDanTuongDoi,
  laDuongDanCucBo,
  timTepHtmlChu,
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

test('ghepTepWebCucBo hỗ trợ CSS @import đệ quy, chống vòng lặp và SVG url() trong CSS', () => {
  const htmlFile = taoTep('h', 'site', 'index.html', '<head><link rel="stylesheet" href="./main.css"></head>');
  const mainCss = taoTep(
    'c1',
    'site',
    'main.css',
    '@import "./base.css"; .icon { background-image: url("./star.svg"); }'
  );
  const baseCss = taoTep('c2', 'site', 'base.css', '@import "./main.css"; body { margin: 0; }');
  const svgFile = taoTep('s', 'site', 'star.svg', '<svg xmlns="http://www.w3.org/2000/svg"></svg>');

  const res = ghepTepWebCucBo(htmlFile.content, htmlFile, [htmlFile, mainCss, baseCss, svgFile]);
  assert.deepEqual(res.inlinedCss, ['site/main.css', 'site/base.css']);
  assert.ok(res.html.includes('body { margin: 0; }'));
  assert.ok(res.html.includes('url("data:image/svg+xml;charset=utf-8,'));
  assert.deepEqual(res.missingRefs, []);
});

test('ghepTepWebCucBo biên dịch <script src="./app.ts"> và gom detectedPacks từ JS/TS liên kết', () => {
  const htmlFile = taoTep('h', 'app', 'index.html', '<body><script src="./main.ts"></script></body>');
  const tsFile = taoTep(
    't',
    'app',
    'main.ts',
    '// @pack: canvas_audio\nconst count: number = 3;\nplayNote("C5");\nconsole.log(count);'
  );

  const res = ghepTepWebCucBo(htmlFile.content, htmlFile, [htmlFile, tsFile]);
  assert.deepEqual(res.inlinedJs, ['app/main.ts']);
  assert.deepEqual(res.detectedPacks, ['canvas_audio']);
  assert.ok(res.html.includes('const count = 3;'));
  assert.ok(!res.html.includes('const count: number'));
});

test('timTepHtmlChu tìm đúng index.html khi đang sửa CSS/JS/TS cùng dự án', () => {
  const indexHtml = taoTep(
    'h1',
    'web_nhieu_tep',
    'index.html',
    '<head><link rel="stylesheet" href="./style.css"></head><body><script src="./app.js"></script></body>'
  );
  const styleCss = taoTep('c1', 'web_nhieu_tep', 'style.css', 'body { color: white; }');
  const appJs = taoTep('j1', 'web_nhieu_tep', 'app.js', 'console.log("ok");');
  const standaloneTs = taoTep('t1', 'goi_hoc_tap', 'bong_nay.ts', '// @pack: canvas_audio');
  const all = [indexHtml, styleCss, appJs, standaloneTs];

  assert.equal(timTepHtmlChu(styleCss, all)?.id, 'h1');
  assert.equal(timTepHtmlChu(appJs, all)?.id, 'h1');
  assert.equal(timTepHtmlChu(indexHtml, all), undefined);
  assert.equal(timTepHtmlChu(standaloneTs, all), undefined);
});

