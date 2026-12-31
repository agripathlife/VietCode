import type { ProjectFile } from '../types';
import { taoDuAnMau } from './mauDuAn';
import { taoMauDaNgonNgu } from './mauDaNgonNgu';
import { taoMauGoiHocTap } from './mauGoiHocTap';
import { taoMauPythonMoRong } from './mauPythonMoRong';

export type SampleGroupId =
  | 'co_ban'
  | 'da_ngon_ngu'
  | 'web_nhieu_tep'
  | 'goi_hoc_tap'
  | 'python_thuc_hanh';

export interface SampleGroup {
  id: SampleGroupId;
  title: string;
  description: string;
  badge: string;
  files: ProjectFile[];
}

/**
 * Danh mục tập trung duy nhất cho toàn bộ tệp mẫu của VNCODE.
 * Tái sử dụng trực tiếp các hàm tạo mẫu gốc để giữ tương thích 100% với unit test.
 */
export function taoDanhMucMau(): SampleGroup[] {
  const coBan = taoDuAnMau();
  const daNgonNgu = taoMauDaNgonNgu();
  const goiMoRong = taoMauGoiHocTap();
  const pythonMoRong = taoMauPythonMoRong();

  const webNhieuTep = goiMoRong.filter((f) => f.folder === 'web_nhieu_tep');
  const goiHocTap = goiMoRong.filter((f) => f.folder !== 'web_nhieu_tep');

  return [
    {
      id: 'co_ban',
      title: 'Cơ bản tiếng Việt (.vn)',
      description: '3 tệp khởi đầu viết trực tiếp bằng tiếng Việt có dấu (JS, Python, HTML/CSS).',
      badge: `${coBan.length} tệp`,
      files: coBan,
    },
    {
      id: 'da_ngon_ngu',
      title: 'Đa ngôn ngữ gốc',
      description: 'Bộ mẫu chuyển đổi 2 chiều cho Rust, C, C++, TS, SQL, Go, Shell và Kotlin.',
      badge: `${daNgonNgu.length} ngôn ngữ`,
      files: daNgonNgu,
    },
    {
      id: 'web_nhieu_tep',
      title: 'Web nhiều tệp kiểu VS Code',
      description: 'Dự án mẫu tách riêng index.html, style.css và app.js liên kết trực tiếp trong thư mục.',
      badge: `${webNhieuTep.length} tệp`,
      files: webNhieuTep,
    },
    {
      id: 'goi_hoc_tap',
      title: 'Gói học tập (Đồ họa · Âm thanh · Biểu đồ · Game · 3D)',
      description: 'Đàn piano Tone.js, bóng nảy TS, sóng p5.js, synth Tone.js, biểu đồ Chart.js, game Kaplay 2D và mô hình 3D Three.js chạy offline.',
      badge: `${goiHocTap.length} tệp`,
      files: goiHocTap,
    },
    {
      id: 'python_thuc_hanh',
      title: 'Python thực hành (Stdlib · Bút rùa SVG · Biểu đồ)',
      description: '3 mẫu Python 0 KB tải thêm: thống kê thư viện chuẩn, hoa văn ve_hinh.Rua và biểu đồ cột/đường SVG an toàn.',
      badge: `${pythonMoRong.length} tệp`,
      files: pythonMoRong,
    },
  ];
}

/**
 * Phẳng hóa toàn bộ danh sách tệp mẫu từ mọi nhóm để kiểm tra và nạp hàng loạt.
 */
export function taoToanBoTepMau(): ProjectFile[] {
  return taoDanhMucMau().flatMap((group) => group.files);
}

/**
 * Chuẩn hóa khóa đường dẫn (folder/name) không phân biệt hoa thường để đối chiếu tệp trùng.
 */
export function chuanHoaKhoaTepMau(file: Pick<ProjectFile, 'folder' | 'name'>): string {
  const folder = (file.folder ?? '').trim().replace(/^\/+|\/+$/g, '');
  const name = file.name.trim();
  return `${folder}/${name}`.toLowerCase();
}
