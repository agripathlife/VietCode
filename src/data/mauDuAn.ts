import type { ProjectFile } from '../types';

/**
 * Dữ liệu mẫu khởi tạo sẵn khi người dùng mở ứng dụng lần đầu.
 * Cả 3 file đều dùng tiếng Việt có dấu để minh họa ngay sức mạnh chuyển mã.
 */
export function taoDuAnMau(): ProjectFile[] {
  const now = Date.now();
  return [
    {
      id: 'mau-chinh-vn',
      name: 'chinh.vn',
      folder: '',
      targetLang: 'javascript',
      updatedAt: now,
      content: `// Ví dụ JavaScript viết bằng tiếng Việt có dấu
// Nhấn Ctrl+Enter (hoặc nút Chạy) để xem kết quả ở Terminal!

hằng lời_chào = "Xin chào từ VietCode PWA!";
biến tổng_điểm = 0;
hằng danh_sách_điểm = [8, 9.5, 7, 10, 8.5];

hàm tính_trung_bình(mảng_điểm) {
  khai_báo tổng = 0;
  cho (biến điểm trong mảng_điểm) {
    tổng += điểm;
  }
  trả_về tổng / mảng_điểm.length;
}

in_ra(lời_chào);
in_ra("Các từ khóa trong chuỗi như hàm, nếu, ngược_lại sẽ KHÔNG bị dịch nhầm.");

biến trung_bình = tính_trung_bình(danh_sách_điểm);
in_ra(\`Điểm trung bình: \${trung_bình.toFixed(2)}\`);

nếu (trung_bình >= 8) {
  in_ra("Xếp loại: Giỏi — tuyệt vời ông mặt trời!");
} ngược_lại {
  in_ra("Xếp loại: Khá — cố thêm chút nữa nhé!");
}

// Thử nghiệm lớp (OOP) và xử lý lỗi
lớp SinhViên {
  khởi_tạo(tên, khóa) {
    chính_nó.tên = tên;
    chính_nó.khóa = khóa;
  }

  giới_thiệu() {
    trả_về \`Tôi là \${chính_nó.tên}, sinh viên khóa \${chính_nó.khóa}\`;
  }
}

hằng bạn_mới = mới SinhViên("Minh", 2026);
in_ra(bạn_mới.giới_thiệu());

biến có_lỗi = sai;
nếu (có_lỗi) {
  thử {
    ném_lỗi mới Error("Lỗi thử nghiệm");
  } bắt_lỗi (lỗi) {
    báo_lỗi("Đã bắt được:", lỗi.message);
  }
}
`,
    },
    {
      id: 'mau-python-vn',
      name: 'tinh_toan.py.vn',
      folder: '',
      targetLang: 'python',
      updatedAt: now - 1000,
      content: `# Ví dụ Python viết bằng tiếng Việt có dấu
# Chuyển mã tự động giữ nguyên số dòng 1-1 và không đụng tới chuỗi/comment

hàm tính_giai_thừa(n):
    nếu n < 0:
        trả_về trống
    ngược_nếu n == 0 hoặc n == 1:
        trả_về 1
    ngược_lại:
        kết_quả = 1
        cho số trong khoảng(2, n + 1):
            kết_quả *= số
        trả_về kết_quả

hàm kiểm_tra_số_nguyên_tố(số):
    nếu số < 2:
        trả_về sai
    cho ước trong khoảng(2, số_nguyên(số ** 0.5) + 1):
        nếu số % ước == 0:
            trả_về sai
    trả_về đúng

danh_sách = [3, 5, 7, 10, 13]
in_ra("=== Tính toán bằng Python tiếng Việt ===")
# Comment này chứa từ khóa hàm, nếu, ngược_lại nhưng không hề bị dịch!

cho x trong danh_sách:
    gt = tính_giai_thừa(x)
    là_nguyên_tố = kiểm_tra_số_nguyên_tố(x)
    nếu là_nguyên_tố và không (x == 2):
        in_ra(f"Số {x}: giai thừa = {gt} (số nguyên tố lẻ)")
    ngược_lại:
        in_ra(f"Số {x}: giai thừa = {gt} (không phải số nguyên tố lẻ)")

tổng_cộng = tổng(danh_sách)
in_ra(f"Tổng danh sách: {tổng_cộng}, lớn nhất: {lớn_nhất(danh_sách)}")
`,
    },
    {
      id: 'mau-html-vn',
      name: 'giao_dien.html.vn',
      folder: '',
      targetLang: 'html',
      updatedAt: now - 2000,
      content: `<!tài_liệu trang_web>
<trang_web ngôn_ngữ="vi">
<đầu_trang>
  <siêu_dữ_liệu bảng_mã="UTF-8" />
  <tiêu_đề>Ứng dụng đếm bước bằng tiếng Việt</tiêu_đề>
  <định_dạng>
    * { cách_tính_khung: tính_cả_viền; }
    nội_dung_web {
      lề_ngoài: 0;
      cao_tối_thiểu: 100vh;
      phông_chữ: system-ui, -apple-system, sans-serif;
      nền: #0f172a;
      màu_chữ: #f8fafc;
      hiển_thị: linh_hoạt;
      căn_dọc: giữa;
      căn_ngang: giữa;
      đệm_trong: 24px;
    }
    .hop {
      chiều_rộng: 100%;
      rộng_tối_đa: 380px;
      nền: #1e293b;
      viền: 1px nét_liền #334155;
      bo_góc: 14px;
      đệm_trong: 28px;
      căn_chữ: giữa;
    }
    tiêu_đề_1 {
      lề_ngoài: 0 0 6px;
      cỡ_chữ: 20px;
      độ_đậm: 600;
    }
    đoạn_văn {
      lề_ngoài: 0 0 20px;
      cỡ_chữ: 14px;
      màu_chữ: #94a3b8;
    }
    .so {
      cỡ_chữ: 56px;
      độ_đậm: 700;
      kiểu_chữ_số: số_đều_cột;
      màu_chữ: #38bdf8;
      lề_ngoài: 12px 0 24px;
    }
    .nhom-nut {
      hiển_thị: linh_hoạt;
      khoảng_cách: 10px;
      căn_ngang: giữa;
    }
    nút {
      viền: không;
      bo_góc: 8px;
      đệm_trong: 10px 18px;
      cỡ_chữ: 14px;
      độ_đậm: 600;
      con_trỏ: bàn_tay;
      chuyển_cảnh: biến_đổi 0.12s mượt, độ_mờ 0.15s mượt;
    }
    nút:khi_nhấn { biến_đổi: scale(0.96); }
    .nut-chinh { nền: #10b981; màu_chữ: #022c22; }
    .nut-phu { nền: #334155; màu_chữ: #f8fafc; }
    #ghi-chu {
      lề_trên: 18px;
      cỡ_chữ: 13px;
      màu_chữ: #cbd5e1;
      cao_tối_thiểu: 20px;
    }
  </định_dạng>
</đầu_trang>
<nội_dung_web>
  <khối lớp="hop">
    <tiêu_đề_1>Bộ đếm VietCode</tiêu_đề_1>
    <đoạn_văn>Toàn bộ HTML, CSS và JavaScript đều viết bằng tiếng Việt có dấu dễ đọc ngay!</đoạn_văn>
    <khối mã="hien-thi" lớp="so">0</khối>
    <khối lớp="nhom-nut">
      <nút lớp="nut-phu" khi_bấm="giảm_đi()">Giảm -1</nút>
      <nút lớp="nut-phu" khi_bấm="đặt_lại()">Đặt lại</nút>
      <nút lớp="nut-chinh" khi_bấm="tăng_lên()">Tăng +1</nút>
    </khối>
    <khối mã="ghi-chu">Bấm nút để thử tương tác trực tiếp!</khối>
  </khối>

  <mã_lệnh>
    // JavaScript viết bằng tiếng Việt có dấu
    biến bộ_đếm = 0;

    hàm cập_nhật_giao_diện(thông_điệp) {
      hằng ô_số = chọn_phần_tử("#hien-thi");
      hằng ô_ghi_chú = chọn_phần_tử("#ghi-chu");
      ô_số.textContent = bộ_đếm;
      ô_ghi_chú.textContent = thông_điệp;
      in_ra(\`Bộ đếm hiện tại: \${bộ_đếm} — \${thông_điệp}\`);
    }

    hàm tăng_lên() {
      bộ_đếm += 1;
      nếu (bộ_đếm === 5) {
        cập_nhật_giao_diện("Chạm mốc 5 rồi, quá đỉnh!");
      } ngược_lại {
        cập_nhật_giao_diện("Đã tăng thêm 1.");
      }
    }

    hàm giảm_đi() {
      bộ_đếm -= 1;
      cập_nhật_giao_diện("Đã giảm đi 1.");
    }

    hàm đặt_lại() {
      bộ_đếm = 0;
      cập_nhật_giao_diện("Đã đưa về 0.");
    }

    in_ra("Trang giao_dien.html.vn tiếng Việt đã sẵn sàng!");
  </mã_lệnh>
</nội_dung_web>
</trang_web>
`,
    },
  ];
}
