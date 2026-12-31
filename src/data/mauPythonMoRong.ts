import type { ProjectFile } from '../types';

/**
 * Bộ 3 tệp mẫu Python thực hành (0 KB tải thêm):
 * - thong_ke_stdlib.py: khoe thư viện chuẩn (math, random, statistics, collections, json) + tooltip tiếng Việt
 * - hoa_van_rua.py: bút vẽ Rua kiểu Turtle xuất thẳng SVG khai báo trong khung Xem
 * - bieu_do_python.py: vẽ biểu đồ cột & biểu đồ đường bằng mô-đun ve_hinh (không cần matplotlib)
 */
export function taoMauPythonMoRong(): ProjectFile[] {
  const now = Date.now();
  return [
    {
      id: `py-ext-stdlib-${now}`,
      name: 'thong_ke_stdlib.py',
      folder: 'python_thuc_hanh',
      targetLang: 'python',
      universalLang: 'python',
      origin: 'universal',
      updatedAt: now,
      content: `# Python thực hành P1: Thư viện chuẩn (0 KB tải thêm)
# Di chuột vào math, sqrt, random, Counter, statistics, json, append, items... để xem tooltip tiếng Việt!
import json
import math
import random
import statistics
from collections import Counter

random.seed(42)

# Sinh 12 điểm kiểm tra mô phỏng
diem_so = []
for _ in range(12):
    diem = round(random.uniform(5.5, 9.8), 1)
    diem_so.append(diem)

diem_sap_xep = sorted(diem_so, reverse=True)
trung_binh = round(statistics.mean(diem_so), 2)
trung_vi = round(statistics.median(diem_so), 2)
do_lech = round(statistics.stdev(diem_so), 2)

# Đếm tần suất xếp loại bằng Counter
xep_loai = []
for d in diem_so:
    if d >= 8.5:
        xep_loai.append("Giỏi")
    elif d >= 7.0:
        xep_loai.append("Khá")
    else:
        xep_loai.append("Cần luyện thêm")

thong_ke = Counter(xep_loai)

print("=== BÁO CÁO ĐIỂM BẰNG THƯ VIỆN CHUẨN PYTHON ===")
print("Danh sách giảm dần:", diem_sap_xep)
print(f"Trung bình: {trung_binh} | Trung vị: {trung_vi} | Độ lệch chuẩn: {do_lech}")
print(f"Căn bậc 2 của trung bình: {round(math.sqrt(trung_binh), 3)}")

for loai, so_luong in thong_ke.most_common():
    print(f"  - {loai}: {so_luong} bạn")

ket_qua = {
    "so_mau": len(diem_so),
    "trung_binh": trung_binh,
    "trung_vi": trung_vi,
    "phan_bo": dict(thong_ke),
}
print("\\nDữ liệu JSON:")
print(json.dumps(ket_qua, ensure_ascii=False, indent=2))
`,
    },
    {
      id: `py-ext-rua-${now + 1}`,
      name: 'hoa_van_rua.py',
      folder: 'python_thuc_hanh',
      targetLang: 'python',
      universalLang: 'python',
      origin: 'universal',
      updatedAt: now - 1000,
      content: `# Python thực hành P2: Hoa văn xoắn ốc bằng bút Rùa SVG (0 KB tải thêm)
# Bấm Chạy để xem hình vẽ vector mượt ngay trong khung Xem (Preview)!
import ve_hinh

ve_hinh.tao_khung(480, 340, "#0b1120", "Hoa văn xoắn ốc · ve_hinh.Rua")
ve_hinh.ve_chu(240, 28, "Hoa văn xoắn ốc bằng Python (SVG 0 KB)", "#e2e8f0", 14, "middle", True)

bang_mau = ["#38bdf8", "#818cf8", "#c084fc", "#f472b6", "#fb923c", "#34d399"]
rua = ve_hinh.Rua(240, 182, bang_mau[0], 2.1, -90)

for buoc in range(1, 96):
    rua.mau_but(bang_mau[buoc % len(bang_mau)])
    rua.tien(buoc * 2.15)
    rua.quay_phai(61)

# Chấm tâm phát sáng nhẹ
ve_hinh.ve_hinh_tron(240, 182, 5, "#f8fafc", "#38bdf8", 2)
rua.hoan_tat()

print("Đã vẽ xong hoa văn 95 nét bằng ve_hinh.Rua!")
`,
    },
    {
      id: `py-ext-chart-${now + 2}`,
      name: 'bieu_do_python.py',
      folder: 'python_thuc_hanh',
      targetLang: 'python',
      universalLang: 'python',
      origin: 'universal',
      updatedAt: now - 2000,
      content: `# Python thực hành P2: Vẽ biểu đồ trực tiếp không cần matplotlib (0 KB)
# Đổi KIEU_BIEU_DO sang "duong" để chuyển nhanh từ biểu đồ cột sang biểu đồ đường!
import statistics
import ve_hinh

KIEU_BIEU_DO = "cot"  # "cot" hoặc "duong"

ngay = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
gio_hoc = [1.5, 2.0, 1.0, 2.5, 3.0, 4.0, 2.8]
mau_cot = ["#38bdf8", "#60a5fa", "#818cf8", "#a78bfa", "#c084fc", "#f472b6", "#34d399"]

if KIEU_BIEU_DO == "duong":
    ve_hinh.ve_duong_bieu_do(
        ngay,
        gio_hoc,
        tieu_de="Giờ luyện Python trong tuần",
        mau="#34d399",
        nen="#0b1120",
        don_vi="h",
    )
else:
    ve_hinh.ve_cot(
        ngay,
        gio_hoc,
        tieu_de="Giờ luyện Python trong tuần",
        mau=mau_cot,
        nen="#0b1120",
        don_vi="h",
    )

tong = round(sum(gio_hoc), 1)
tb = round(statistics.mean(gio_hoc), 2)
print(f"Tổng cộng: {tong} giờ | Trung bình: {tb} giờ/ngày")
print("Mẹo: đổi KIEU_BIEU_DO = 'duong' rồi bấm Chạy lại để xem biểu đồ đường!")
`,
    },
  ];
}
