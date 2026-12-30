import type { ProjectFile } from '../types';

/**
 * Bộ tệp mẫu đa ngôn ngữ (Rust, C, C++, TypeScript, SQL, Go, Shell, Kotlin) để trải nghiệm ngay
 * lớp ngôn ngữ tiếng Việt phổ quát 2 chiều ngay cả khi ngoại tuyến.
 */
export function taoMauDaNgonNgu(): ProjectFile[] {
  const now = Date.now();
  return [
    {
      id: `uni-rust-${now}`,
      name: 'xin_chao.rs',
      folder: 'da_ngon_ngu',
      targetLang: 'javascript',
      universalLang: 'rust',
      origin: 'universal',
      updatedAt: now,
      content: `// Ví dụ Rust — bật công tắc "Tiếng Việt" / "Mã gốc" trên thanh công cụ để soi 2 chiều!
pub struct SinhVien {
    pub ten: String,
    pub diem: f64,
}

impl SinhVien {
    pub fn moi(ten: &str, diem: f64) -> Self {
        Self {
            ten: ten.to_string(),
            diem,
        }
    }

    pub fn xep_loai(&self) -> &'static str {
        if self.diem >= 8.0 {
            return "Giỏi";
        } else if self.diem >= 6.5 {
            return "Khá";
        } else {
            return "Cần cố gắng";
        }
    }
}

fn kiem_tra_ket_qua(diem: f64) -> Result<f64, &'static str> {
    if diem < 0.0 {
        return Err("Điểm không được âm");
    }
    Ok(diem)
}

fn main() {
    let sv = SinhVien::moi("Minh", 8.8);
    let mut danh_sach: Vec<i32> = Vec::new();
    for i in 1..=3 {
        danh_sach.push(i * 10);
    }

    match kiem_tra_ket_qua(sv.diem) {
        Ok(gia_tri) => {
            println!("{} đạt {} điểm ({})", sv.ten, gia_tri, sv.xep_loai());
        }
        Err(loi) => {
            panic!("Có lỗi xảy ra: {}", loi);
        }
    }
}
`,
    },
    {
      id: `uni-c-${now}`,
      name: 'tinh_toan.c',
      folder: 'da_ngon_ngu',
      targetLang: 'javascript',
      universalLang: 'c',
      origin: 'universal',
      updatedAt: now - 100,
      content: `#include <stdio.h>
#define SO_PHAN_TU 5

struct KetQua {
    int tong;
    float trung_binh;
};

struct KetQua tinh_thong_ke(const int mang[], int n) {
    struct KetQua kq;
    kq.tong = 0;
    for (int i = 0; i < n; i++) {
        if (mang[i] < 0) {
            continue;
        }
        kq.tong += mang[i];
    }
    kq.trung_binh = (float)kq.tong / n;
    return kq;
}

int main(void) {
    int diem[SO_PHAN_TU] = {7, 8, 9, 10, 8};
    struct KetQua kq = tinh_thong_ke(diem, SO_PHAN_TU);
    printf("Tổng = %d, Trung bình = %.2f\\n", kq.tong, kq.trung_binh);
    return 0;
}
`,
    },
    {
      id: `uni-cpp-${now}`,
      name: 'quan_ly_sach.cpp',
      folder: 'da_ngon_ngu',
      targetLang: 'javascript',
      universalLang: 'cpp',
      origin: 'universal',
      updatedAt: now - 200,
      content: `#include <iostream>
#include <vector>
#include <string>
using namespace std;

class Sach {
public:
    string ten;
    int trang;

    Sach(string t, int tr) : ten(t), trang(tr) {}

    void hien_thi() const {
        cout << "- " << this->ten << " (" << this->trang << " trang)" << endl;
    }
};

template <typename T>
T lon_hon(T a, T b) {
    return (a > b) ? a : b;
}

int main() {
    vector<Sach> ke_sach = {
        Sach("Lập trình Rust", 320),
        Sach("Cấu trúc dữ liệu", 450)
    };

    for (const auto& s : ke_sach) {
        s.hien_thi();
    }
    cout << "Số trang lớn nhất: " << lon_hon(320, 450) << endl;
    return 0;
}
`,
    },
    {
      id: `uni-ts-${now}`,
      name: 'dinh_dang.ts',
      folder: 'da_ngon_ngu',
      targetLang: 'typescript',
      universalLang: 'typescript',
      origin: 'universal',
      updatedAt: now - 300,
      content: `export interface NguoiDung {
  readonly id: number;
  ten: string;
  type: "hoc_vien" | "quan_tri";
}

export function chaoHoi(nd: NguoiDung | null): string {
  if (nd === null) {
    return "Xin chào khách!";
  }
  return \`Xin chào \${nd.ten} (vai trò: \${nd.type})\`;
}

export const danhSach: NguoiDung[] = [
  { id: 1, ten: "An", type: "hoc_vien" },
  { id: 2, ten: "Bình", type: "quan_tri" },
];

console.log(chaoHoi(danhSach[0]));
`,
    },
    {
      id: `uni-sql-${now}`,
      name: 'truy_van_hoc_vien.sql',
      folder: 'da_ngon_ngu',
      targetLang: 'javascript',
      universalLang: 'sql',
      origin: 'universal',
      updatedAt: now - 400,
      content: `-- Ví dụ SQL — bật công tắc "Tiếng Việt" / "Mã gốc" để soi 2 chiều!
/* Tạo bảng học viên và thống kê điểm trung bình theo lớp */
CREATE TABLE hoc_vien (
    id INT PRIMARY KEY,
    ten VARCHAR(100) UNIQUE,
    lop VARCHAR(20) DEFAULT '12A1',
    diem DECIMAL(4, 2)
);

INSERT INTO hoc_vien (id, ten, lop, diem)
VALUES
    (1, 'Minh', '12A1', 9.2),
    (2, 'Lan', '12A1', 8.5),
    (3, 'Huy', '12A2', 7.8);

SELECT
    lop,
    COUNT(id) AS so_luong,
    AVG(diem) AS diem_tb
FROM hoc_vien
WHERE diem IS NOT NULL AND diem >= 7.0
GROUP BY lop
ORDER BY diem_tb DESC
LIMIT 5;
`,
    },
    {
      id: `uni-go-${now}`,
      name: 'song_song.go',
      folder: 'da_ngon_ngu',
      targetLang: 'javascript',
      universalLang: 'go',
      origin: 'universal',
      updatedAt: now - 500,
      content: `// Ví dụ Go — thử rê chuột vào từ khóa để xem chú thích tiếng Việt!
package main

import "fmt"

type ThongDiep struct {
    NguoiGui string
    NoiDung  string
}

func guiTin(kenh chan ThongDiep, ds []string) {
    defer close(kenh)
    for _, ten := range ds {
        tin := ThongDiep{
            NguoiGui: ten,
            NoiDung:  "Xin chào từ goroutine!",
        }
        kenh <- tin
    }
}

func main() {
    kenh := make(chan ThongDiep)
    ds := []string{"An", "Bình", "Chi"}
    mau := \`func var return trong chuỗi raw không bị dịch\`

    go guiTin(kenh, ds)

    for tin := range kenh {
        fmt.Printf("%s: %s\\n", tin.NguoiGui, tin.NoiDung)
    }

    switch len(ds) {
    case 0:
        fmt.Println("Danh sách trống")
    default:
        fmt.Println("Ghi chú:", mau)
    }
}
`,
    },
    {
      id: `uni-sh-${now}`,
      name: 'trien_khai.sh',
      folder: 'da_ngon_ngu',
      targetLang: 'javascript',
      universalLang: 'shell',
      origin: 'universal',
      updatedAt: now - 600,
      content: `#!/usr/bin/env bash
# Ví dụ Shell/Bash — shebang (#!), comment (#) và biến $VAR luôn được giữ nguyên!
set -euo pipefail

readonly THU_MUC_RA="ban_dung"
export MOI_TRUONG="san_xuat"

function in_tieu_de() {
  local noi_dung="$1"
  echo "=== $noi_dung ($MOI_TRUONG) ==="
}

in_tieu_de "Bắt đầu kiểm tra dự án"

if [ ! -d "$THU_MUC_RA" ]; then
  mkdir -p "$THU_MUC_RA"
  echo "Đã tạo thư mục: $THU_MUC_RA"
else
  echo "Thư mục đã tồn tại: $THU_MUC_RA"
fi

for buoc in kiem_thu dong_goi hoan_tat; do
  echo "- Đang chạy bước: $buoc"
done

exit 0
`,
    },
    {
      id: `uni-kt-${now}`,
      name: 'chia_se.kt',
      folder: 'da_ngon_ngu',
      targetLang: 'javascript',
      universalLang: 'kotlin',
      origin: 'universal',
      updatedAt: now - 700,
      content: `// Ví dụ Kotlin Multiplatform (commonMain) — rê chuột vào từ khóa để xem chú thích!
package vn.vncode.kmp

expect fun tenNenTang(): String

actual fun tenNenTang(): String {
    return "Android / iOS / Desktop"
}

data class HocVien(val ten: String, val diem: Double)

sealed class KetQuaTai {
    data class ThanhCong(val duLieu: HocVien) : KetQuaTai()
    data class ThatBai(val thongDiep: String) : KetQuaTai()
}

object BoXuLy {
    suspend fun taiDuLieu(hopLe: Boolean): KetQuaTai {
        val ghiChu = """
            Chuỗi raw 3 nháy: fun val var expect actual giữ nguyên 100%
        """
        if (!hopLe) {
            return KetQuaTai.ThatBai(ghiChu)
        }
        return KetQuaTai.ThanhCong(HocVien("Minh", 9.5))
    }
}

fun xuLyKetQua(kq: KetQuaTai): Unit {
    when (kq) {
        is KetQuaTai.ThanhCong -> println("Chào \${kq.duLieu.ten} trên \${tenNenTang()}")
        is KetQuaTai.ThatBai -> println("Lỗi: \${kq.thongDiep}")
    }
}
`,
    },
  ];
}
