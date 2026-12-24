import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAU_HINH_BO_CUC_MAC_DINH,
  capNhatBadgeChuaDoc,
  chuanHoaCauHinhBoCuc,
  chuoiNhanBadge,
  dinhDangDungLuong,
  taoBadgeRong,
  xacDinhNhomBoCuc,
} from './boCuc';

test('xacDinhNhomBoCuc phân loại chính xác chế độ web và cli', () => {
  assert.equal(xacDinhNhomBoCuc('html'), 'web');
  assert.equal(xacDinhNhomBoCuc('javascript'), 'cli');
  assert.equal(xacDinhNhomBoCuc('python'), 'cli');
  assert.equal(xacDinhNhomBoCuc('rust'), 'cli');
  assert.equal(xacDinhNhomBoCuc('c'), 'cli');
  assert.equal(xacDinhNhomBoCuc('cpp'), 'cli');

  // Ưu tiên universalLang khi là tệp phổ quát
  assert.equal(xacDinhNhomBoCuc('javascript', 'css'), 'web');
  assert.equal(xacDinhNhomBoCuc('javascript', 'html'), 'web');
  assert.equal(xacDinhNhomBoCuc('html', 'typescript'), 'cli');
  assert.equal(xacDinhNhomBoCuc('html', 'python'), 'cli');
  assert.equal(xacDinhNhomBoCuc('html', 'rust'), 'cli');
});

test('capNhatBadgeChuaDoc chỉ tăng khi Terminal đang ẩn/thu gọn', () => {
  let badge = taoBadgeRong();
  badge = capNhatBadgeChuaDoc(badge, 'log', true);
  assert.deepEqual(badge, { total: 0, errors: 0, warns: 0 });

  badge = capNhatBadgeChuaDoc(badge, 'log', false);
  badge = capNhatBadgeChuaDoc(badge, 'warn', false);
  badge = capNhatBadgeChuaDoc(badge, 'error', false);
  assert.deepEqual(badge, { total: 3, errors: 1, warns: 1 });
  assert.equal(chuoiNhanBadge(badge), '1 lỗi');

  assert.equal(chuoiNhanBadge({ total: 2, errors: 0, warns: 0 }), '2 log mới');
  assert.equal(chuoiNhanBadge({ total: 2, errors: 0, warns: 2 }), '2 cảnh báo');
  assert.equal(chuoiNhanBadge(taoBadgeRong()), '');
});

test('chuanHoaCauHinhBoCuc giới hạn giá trị hợp lệ và fallback an toàn', () => {
  assert.deepEqual(chuanHoaCauHinhBoCuc(null), CAU_HINH_BO_CUC_MAC_DINH);
  assert.deepEqual(
    chuanHoaCauHinhBoCuc({
      sidebarWidth: 999,
      webRightRatio: 0.1,
      cliRightRatio: 0.9,
      terminalHeight: -50,
    }),
    {
      sidebarWidth: 440,
      webRightRatio: 0.25,
      cliRightRatio: 0.7,
      terminalHeight: 110,
    }
  );
  assert.equal(dinhDangDungLuong(0), '0 B');
  assert.equal(dinhDangDungLuong(2048), '2.0 KB');
  assert.equal(dinhDangDungLuong(5 * 1024 * 1024), '5.0 MB');
  assert.equal(dinhDangDungLuong(undefined), 'Không rõ');
});
