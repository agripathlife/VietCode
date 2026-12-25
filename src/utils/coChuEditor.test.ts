import assert from 'node:assert/strict';
import test from 'node:test';
import { CO_CHU_MAC_DINH, CO_CHU_MAX, CO_CHU_MIN, chuanHoaCoChu, tinhCaoDong } from './coChuEditor';

test('chuanHoaCoChu giới hạn đúng trong [10, 28] và fallback về mặc định 14', () => {
  assert.equal(chuanHoaCoChu(undefined), CO_CHU_MAC_DINH);
  assert.equal(chuanHoaCoChu('abc'), CO_CHU_MAC_DINH);
  assert.equal(chuanHoaCoChu(6), CO_CHU_MIN);
  assert.equal(chuanHoaCoChu(40), CO_CHU_MAX);
  assert.equal(chuanHoaCoChu('18.4'), 18);
});

test('tinhCaoDong co giãn tỷ lệ để không cắt dấu tiếng Việt', () => {
  assert.ok(tinhCaoDong(14) >= 22);
  assert.ok(tinhCaoDong(24) > tinhCaoDong(14));
  assert.ok(tinhCaoDong(10) >= 16);
});
