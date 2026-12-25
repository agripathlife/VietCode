import test from 'node:test';
import assert from 'node:assert/strict';
import {
  URL_CAU_NOI_LOCAL_MAC_DINH,
  chuanHoaProxyTemplate,
  chuanHoaUrlTrongCss,
  chuanHoaUrlWebsite,
  laDiaChiNoiBo,
  laProxyNoiBo,
  laTaiNguyenHmr,
  lamSachOverlayHmrVaCsp,
  lamSachTenTep,
  phanTichVaChuanHoaHtmlTuUrl,
  taoDuAnTuHtml,
  taoTenThuMucTuUrl,
  taoUrlQuaProxy,
} from './nhapTuUrl';

test('chuanHoaUrlWebsite chỉ chấp nhận http/https và chặn scheme nguy hiểm', () => {
  assert.equal(chuanHoaUrlWebsite('example.com')?.toString(), 'https://example.com/');
  assert.equal(
    chuanHoaUrlWebsite('https://vietcode.vn/demo/index.html')?.pathname,
    '/demo/index.html'
  );
  assert.equal(chuanHoaUrlWebsite('javascript:alert(1)'), null);
  assert.equal(chuanHoaUrlWebsite('data:text/html,<h1>x</h1>'), null);
  assert.equal(chuanHoaUrlWebsite('file:///etc/passwd'), null);
  assert.equal(chuanHoaUrlWebsite(''), null);
});

test('taoUrlQuaProxy hỗ trợ {url}, nối đuôi và chặn chuyển tiếp URL nội bộ sang proxy ngoài', () => {
  assert.equal(
    taoUrlQuaProxy('https://example.com/a?b=1', 'https://proxy.demo/?url={url}'),
    'https://proxy.demo/?url=https%3A%2F%2Fexample.com%2Fa%3Fb%3D1'
  );
  assert.equal(
    taoUrlQuaProxy('https://example.com/', 'https://proxy.demo/raw?url='),
    'https://proxy.demo/raw?url=https%3A%2F%2Fexample.com%2F'
  );
  assert.equal(taoUrlQuaProxy('http://localhost:3000', 'https://proxy.demo/?url={url}'), null);
  assert.equal(taoUrlQuaProxy('http://127.0.0.1:8080', 'https://proxy.demo/?url={url}'), null);
  assert.equal(laProxyNoiBo(URL_CAU_NOI_LOCAL_MAC_DINH), true);
  assert.equal(laProxyNoiBo('https://proxy.demo/?url={url}'), false);
  assert.equal(
    taoUrlQuaProxy('http://localhost:5173/', URL_CAU_NOI_LOCAL_MAC_DINH),
    'http://127.0.0.1:4321/?url=http%3A%2F%2Flocalhost%3A5173%2F'
  );
  assert.equal(laDiaChiNoiBo(new URL('http://192.168.1.5')), true);
  assert.equal(chuanHoaProxyTemplate('javascript:foo('), null);
});

test('phanTichVaChuanHoaHtmlTuUrl tách tài nguyên cùng nguồn và chuẩn hóa đường dẫn tương đối', () => {
  const html = [
    '<!doctype html>',
    '<html>',
    '<head>',
    '<title>Trang thử nghiệm</title>',
    '<link rel="stylesheet" href="./css/style.css?v=2">',
    '<link rel="stylesheet" href="https://cdn.other.com/lib.css">',
    '</head>',
    '<body>',
    '<img src="/images/logo.svg" alt="Logo">',
    '<img src="../media/photo.png" alt="Ảnh">',
    '<a href="/gioi-thieu">Giới thiệu</a>',
    '<script src="js/app.js"></script>',
    '</body>',
    '</html>',
  ].join('\n');

  const res = phanTichVaChuanHoaHtmlTuUrl(html, 'https://example.com/app/index.html');
  assert.equal(res.title, 'Trang thử nghiệm');
  assert.equal(res.taiNguyenCanTai.length, 3);
  assert.equal(res.taiNguyenCanTai[0].absoluteUrl, 'https://example.com/app/css/style.css?v=2');
  assert.equal(res.taiNguyenCanTai[0].localRelativePath, 'assets/style.css');
  assert.equal(res.taiNguyenCanTai[1].localRelativePath, 'assets/app.js');
  assert.equal(res.taiNguyenCanTai[2].localRelativePath, 'assets/logo.svg');

  assert.deepEqual(res.taiNguyenNgoaiNguon, ['https://cdn.other.com/lib.css']);
  assert.deepEqual(res.taiNguyenAnhGoc, ['https://example.com/media/photo.png']);
  assert.ok(res.htmlDaChuanHoa.includes('href="assets/style.css"'));
  assert.ok(res.htmlDaChuanHoa.includes('src="assets/logo.svg"'));
  assert.ok(res.htmlDaChuanHoa.includes('src="assets/app.js"'));
  assert.ok(res.htmlDaChuanHoa.includes('src="https://example.com/media/photo.png"'));
  assert.ok(res.htmlDaChuanHoa.includes('href="https://example.com/gioi-thieu"'));
});

test('lamSachTenTep và chuanHoaUrlTrongCss xử lý an toàn path traversal và url()', () => {
  assert.equal(lamSachTenTep('../../etc/passwd', 'mac_dinh.txt'), 'passwd');
  assert.equal(lamSachTenTep('...hidden', 'mac_dinh.txt'), 'hidden');
  assert.equal(taoTenThuMucTuUrl(new URL('https://www.Example.COM/page')), 'web_example_com');

  const css = 'body{background:url(../img/bg.png);} .icon{background-image:url(data:image/svg+xml,abc);}';
  const normalized = chuanHoaUrlTrongCss(css, 'https://example.com/assets/style.css');
  assert.ok(normalized.includes('url(https://example.com/img/bg.png)'));
  assert.ok(normalized.includes('url(data:image/svg+xml,abc)'));
});

test('taoDuAnTuHtml chế độ Dán HTML giữ nguyên liên kết gốc và tạo ProjectFile universal HTML', async () => {
  const html = '<!doctype html><html><head><link rel="stylesheet" href="/app.css"></head><body><h1>Xin chào</h1></body></html>';
  const result = await taoDuAnTuHtml(html, {
    sourceUrl: 'https://demo.vn/home',
    fetchAssets: false,
  });

  assert.equal(result.ok, true);
  assert.equal(result.folderName, 'web_demo_vn');
  assert.equal(result.entryFileName, 'index.html');
  assert.equal(result.files.length, 1);
  assert.equal(result.files[0].origin, 'universal');
  assert.equal(result.files[0].universalLang, 'html');
  assert.ok(result.files[0].content.includes('href="https://demo.vn/app.css"'));
  assert.ok(result.files[0].content.includes('[VietCode Nhập URL]'));
});

test('laTaiNguyenHmr nhận diện đúng tài nguyên Vite/Webpack/React Refresh và bỏ qua mã thường', () => {
  assert.equal(laTaiNguyenHmr('/@vite/client'), true);
  assert.equal(laTaiNguyenHmr('https://dev.example.com/@react-refresh'), true);
  assert.equal(laTaiNguyenHmr('/static/js/main.123.hot-update.js'), true);
  assert.equal(laTaiNguyenHmr('/node_modules/.vite/deps/react.js'), true);
  assert.equal(laTaiNguyenHmr('/assets/app.js'), false);
  assert.equal(laTaiNguyenHmr('/css/style.css'), false);
});

test('lamSachOverlayHmrVaCsp gỡ overlay HMR, div lồng nhau, meta CSP nhưng giữ nguyên nội dung thật', () => {
  const dirtyHtml = [
    '<!doctype html>',
    '<html><head>',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'">',
    '<script type="module" src="/@vite/client"></script>',
    '<script type="module">import RefreshRuntime from "/@react-refresh"; window.__vite_plugin_react_preamble_installed__ = true;</script>',
    '<link rel="modulepreload" href="/@id/virtual:pwa-register">',
    '<style id="vite-error-overlay-style">vite-error-overlay { position: fixed; }</style>',
    '<link rel="stylesheet" href="./style.css">',
    '</head><body>',
    '<vite-error-overlay><div>Lỗi giả Vite</div></vite-error-overlay>',
    '<div id="webpack-dev-server-client-overlay"><div class="inner"><span>Lỗi Webpack</span></div></div>',
    '<div id="app"><h1>Trang sạch hoàn toàn!</h1><button id="btn">Bấm</button></div>',
    '<script src="./app.js"></script>',
    '</body></html>',
  ].join('\n');

  const cleaned = lamSachOverlayHmrVaCsp(dirtyHtml);
  assert.ok(cleaned.removedCount >= 6);
  assert.ok(!cleaned.html.includes('Content-Security-Policy'));
  assert.ok(!cleaned.html.includes('/@vite/client'));
  assert.ok(!cleaned.html.includes('RefreshRuntime'));
  assert.ok(!cleaned.html.includes('/@id/virtual:pwa-register'));
  assert.ok(!cleaned.html.includes('vite-error-overlay'));
  assert.ok(!cleaned.html.includes('webpack-dev-server-client-overlay'));
  assert.ok(!cleaned.html.includes('Lỗi Webpack'));

  // Giữ nguyên phần nội dung và tài nguyên thật của trang
  assert.ok(cleaned.html.includes('<link rel="stylesheet" href="./style.css">'));
  assert.ok(cleaned.html.includes('<div id="app"><h1>Trang sạch hoàn toàn!</h1><button id="btn">Bấm</button></div>'));
  assert.ok(cleaned.html.includes('<script src="./app.js"></script>'));
});

test('taoDuAnTuHtml tự động gỡ overlay HMR & meta CSP và báo cáo removedOverlays', async () => {
  const dirtyHtml = [
    '<!doctype html>',
    '<html><head>',
    '<meta http-equiv="Content-Security-Policy" content="script-src \'self\'">',
    '<script type="module">if (import.meta.hot) { import.meta.hot.accept(); }</script>',
    '<link rel="stylesheet" href="./style.css">',
    '</head><body>',
    '<nextjs-portal>Overlay Next.js</nextjs-portal>',
    '<h1>Xin chào VietCode</h1>',
    '</body></html>',
  ].join('\n');

  const result = await taoDuAnTuHtml(dirtyHtml, {
    sourceUrl: 'https://hmr-demo.test/',
    fetchAssets: false,
  });

  assert.equal(result.ok, true);
  assert.ok(result.removedOverlays.includes('meta CSP'));
  assert.ok(result.removedOverlays.includes('<nextjs-portal>'));
  assert.ok(result.summary.includes('đã gỡ'));
  assert.ok(!result.files[0].content.includes('import.meta.hot'));
  assert.ok(!result.files[0].content.includes('Overlay Next.js'));
  assert.ok(!result.files[0].content.includes('</nextjs-portal>'));
  assert.ok(result.files[0].content.includes('<h1>Xin chào VietCode</h1>'));
});

