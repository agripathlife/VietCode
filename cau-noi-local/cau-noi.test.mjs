import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  chonOriginHopLe,
  kiemTraUrlDich,
  laDiaChiMetadata,
  laDiaChiNoiBo,
  taoCauNoiServer,
} from './cau-noi.mjs';

test('laDiaChiMetadata và laDiaChiNoiBo chặn đúng địa chỉ nguy hiểm và nội bộ', () => {
  assert.equal(laDiaChiMetadata('169.254.169.254'), true);
  assert.equal(laDiaChiMetadata('metadata.google.internal'), true);
  assert.equal(laDiaChiMetadata('127.0.0.1'), false);

  assert.equal(laDiaChiNoiBo('localhost'), true);
  assert.equal(laDiaChiNoiBo('127.0.0.1'), true);
  assert.equal(laDiaChiNoiBo('192.168.1.5'), true);
  assert.equal(laDiaChiNoiBo('[::ffff:7f00:1]'), true);
  assert.equal(laDiaChiNoiBo('example.com'), false);
});

test('kiemTraUrlDich mặc định chặn localhost, cho phép khi allowLocal=true nhưng luôn chặn metadata', () => {
  assert.equal(kiemTraUrlDich('https://example.com').ok, true);
  assert.equal(kiemTraUrlDich('http://127.0.0.1:5173').ok, false);
  assert.equal(kiemTraUrlDich('http://127.0.0.1:5173', { allowLocal: true }).ok, true);
  assert.equal(kiemTraUrlDich('http://169.254.169.254/latest', { allowLocal: true }).ok, false);
  assert.equal(kiemTraUrlDich('file:///etc/passwd', { allowLocal: true }).ok, false);
});

test('chonOriginHopLe cho phép localhost/127.0.0.1 và origin cấu hình, chặn origin lạ', () => {
  assert.equal(chonOriginHopLe('http://localhost:3000', []), 'http://localhost:3000');
  assert.equal(chonOriginHopLe('http://127.0.0.1:4173', []), 'http://127.0.0.1:4173');
  assert.equal(chonOriginHopLe('https://evil.example', []), null);
  assert.equal(
    chonOriginHopLe('https://ban.github.io', ['https://ban.github.io']),
    'https://ban.github.io'
  );
});

test('taoCauNoiServer phục vụ /health, OPTIONS PNA, chặn origin lạ và tải HTML thật khi bật allowLocal', async () => {
  // Dựng 1 server đích mini trên 127.0.0.1 để kiểm thử end-to-end mà không cần Internet
  const targetServer = http.createServer((_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><html><body><h1>Tu cau noi local</h1></body></html>');
  });
  await new Promise((resolve) => targetServer.listen(0, '127.0.0.1', resolve));
  const targetAddr = targetServer.address();
  const targetUrl = `http://127.0.0.1:${targetAddr.port}/`;

  const bridgeSafe = taoCauNoiServer({
    allowLocal: false,
    allowedOrigins: ['https://ban.github.io'],
  });
  await new Promise((resolve) => bridgeSafe.listen(0, '127.0.0.1', resolve));
  const bridgeSafePort = bridgeSafe.address().port;

  const bridgeLocal = taoCauNoiServer({ allowLocal: true, allowedOrigins: [] });
  await new Promise((resolve) => bridgeLocal.listen(0, '127.0.0.1', resolve));
  const bridgeLocalPort = bridgeLocal.address().port;

  try {
    // 1) /health
    const healthRes = await fetch(`http://127.0.0.1:${bridgeSafePort}/health`, {
      headers: { Origin: 'https://ban.github.io' },
    });
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.allowLocal, false);

    // 2) Preflight Private Network Access
    const optRes = await fetch(`http://127.0.0.1:${bridgeSafePort}/?url=https://example.com`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://ban.github.io',
        'Access-Control-Request-Private-Network': 'true',
      },
    });
    assert.equal(optRes.status, 204);
    assert.equal(optRes.headers.get('access-control-allow-private-network'), 'true');

    // 3) Chặn origin không được phép
    const forbiddenRes = await fetch(`http://127.0.0.1:${bridgeSafePort}/health`, {
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(forbiddenRes.status, 403);

    // 4) Mặc định chặn target localhost
    const blockedLocalRes = await fetch(
      `http://127.0.0.1:${bridgeSafePort}/?url=${encodeURIComponent(targetUrl)}`,
      { headers: { Origin: 'http://localhost:3000' } }
    );
    assert.equal(blockedLocalRes.status, 400);

    // 5) Khi bật --allow-local thì tải thành công và gắn header CORS
    const okRes = await fetch(
      `http://127.0.0.1:${bridgeLocalPort}/?url=${encodeURIComponent(targetUrl)}`,
      { headers: { Origin: 'http://localhost:3000' } }
    );
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get('access-control-allow-origin'), 'http://localhost:3000');
    const html = await okRes.text();
    assert.ok(html.includes('Tu cau noi local'));
  } finally {
    await Promise.all([
      new Promise((r) => targetServer.close(r)),
      new Promise((r) => bridgeSafe.close(r)),
      new Promise((r) => bridgeLocal.close(r)),
    ]);
  }
});
