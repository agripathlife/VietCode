import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { kiemTraUrlDich, laDiaChiCam } from './worker.js';

test('laDiaChiCam chặn đúng localhost, IP nội bộ, metadata, IP số nguyên và IPv6 ánh xạ', () => {
  assert.equal(laDiaChiCam('localhost'), true);
  assert.equal(laDiaChiCam('127.0.0.1'), true);
  assert.equal(laDiaChiCam('10.0.0.5'), true);
  assert.equal(laDiaChiCam('172.16.0.1'), true);
  assert.equal(laDiaChiCam('192.168.1.10'), true);
  assert.equal(laDiaChiCam('169.254.169.254'), true);
  assert.equal(laDiaChiCam('[::1]'), true);
  assert.equal(laDiaChiCam('[::ffff:7f00:1]'), true);
  assert.equal(laDiaChiCam('2130706433'), true);
  assert.equal(laDiaChiCam('0x7f000001'), true);
  assert.equal(laDiaChiCam('service.local'), true);

  assert.equal(laDiaChiCam('example.com'), false);
  assert.equal(laDiaChiCam('93.184.216.34'), false);
});

test('kiemTraUrlDich chỉ cho phép http/https công khai và không chứa credentials', () => {
  assert.equal(kiemTraUrlDich('https://example.com/index.html').ok, true);
  assert.equal(kiemTraUrlDich('http://example.com').ok, true);
  assert.equal(kiemTraUrlDich('file:///etc/passwd').ok, false);
  assert.equal(kiemTraUrlDich('javascript:alert(1)').ok, false);
  assert.equal(kiemTraUrlDich('https://user:pass@example.com').ok, false);
  assert.equal(kiemTraUrlDich('http://127.0.0.1:8080/secret').ok, false);
  assert.equal(kiemTraUrlDich('http://[::ffff:127.0.0.1]/').ok, false);
});

test('worker trả health JSON, hỗ trợ OPTIONS và chặn method/origin/SSRF không hợp lệ', async () => {
  const healthRes = await worker.fetch(new Request('https://relay.test/'), {
    ALLOWED_ORIGINS: 'https://vietcode.github.io',
  });
  // Request không có Origin header bị từ chối khi ALLOWED_ORIGINS giới hạn
  assert.equal(healthRes.status, 403);

  const okHealthRes = await worker.fetch(
    new Request('https://relay.test/', { headers: { Origin: 'https://vietcode.github.io' } }),
    { ALLOWED_ORIGINS: 'https://vietcode.github.io' }
  );
  assert.equal(okHealthRes.status, 200);
  assert.equal(okHealthRes.headers.get('Access-Control-Allow-Origin'), 'https://vietcode.github.io');
  assert.equal(okHealthRes.headers.get('Vary'), 'Origin');

  const optRes = await worker.fetch(
    new Request('https://relay.test/', {
      method: 'OPTIONS',
      headers: { Origin: 'https://vietcode.github.io' },
    }),
    { ALLOWED_ORIGINS: 'https://vietcode.github.io' }
  );
  assert.equal(optRes.status, 204);

  const postRes = await worker.fetch(
    new Request('https://relay.test/?url=https://example.com', { method: 'POST' }),
    { ALLOWED_ORIGINS: '*' }
  );
  assert.equal(postRes.status, 405);

  const ssrfRes = await worker.fetch(
    new Request('https://relay.test/?url=http://169.254.169.254/latest/meta-data/'),
    { ALLOWED_ORIGINS: '*' }
  );
  assert.equal(ssrfRes.status, 400);
});
