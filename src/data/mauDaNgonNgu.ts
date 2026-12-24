import type { ProjectFile } from '../types';

/**
 * Bộ tệp mẫu đa ngôn ngữ (Rust, C, C++, TypeScript) để trải nghiệm ngay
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
      targetLang: 'javascript',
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
`,
    },
  ];
}
