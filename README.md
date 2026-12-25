# VietCode PWA

Trình soạn thảo mã nguồn bằng tiếng Việt có dấu chạy hoàn toàn trên trình duyệt (zero-server, local-first), cho phép chuyển mã sang **JavaScript**, **HTML/CSS/JS**, **Python**, **Rust**, **C**, **C++**, xem trước trực tiếp (Live Preview), soi mã 2 chiều và lưu toàn bộ dự án trong trình duyệt bằng IndexedDB.

## Kiến trúc & tính năng chính

- **Giao diện IDE gọn gàng & tự thích ứng**:
  - Header 2 tầng gọn nhẹ kèm menu tác vụ `⋯`, thanh icon trái thu gọn (`Tệp`, `Tìm kiếm`, `Từ điển`) và thanh ký hiệu nhanh chỉ hiện trên thiết bị nhỏ.
  - Bố cục Split View tự đổi theo ngôn ngữ: chế độ Web (`HTML/JS`) ưu tiên **Soạn thảo + Live Preview** (Terminal thu gọn nháy badge khi có log mới); chế độ CLI (`Python`/`JS`/`Rust`/`C`/`C++`) mở song song **Soạn thảo + Terminal** để dễ đọc traceback dài.
  - Hỗ trợ **Mở nhanh tệp (`Ctrl+P`)** không phân biệt dấu/gạch dưới và **Tìm kiếm toàn dự án (`Ctrl+Shift+F`)**.
- **Soi mã khi hover & Alt+Click nhảy dòng**:
  - Tự gắn `data-vc-line` khi ghép HTML Live Preview (trước bước ghép tệp cục bộ để giữ chuẩn số dòng), vẽ khung overlay + nhãn `<thẻ> · d.N` khi di chuột, làm sáng dòng mã tương ứng trong Monaco Editor và hỗ trợ **`Alt+Click`** để nhảy thẳng con trỏ tới dòng cần sửa.
- **Mở repo GitHub không giới hạn & chống trùng tệp**:
  - Quét và nạp **cả repo GitHub công khai** (không giới hạn 25 hay 120 tệp), lọc đường dẫn nhanh, chọn cả repo 1 chạm, tải song song theo đợt 6 kết nối có thanh tiến độ và nút **Hủy tải**.
  - Khi nhập lại repo GitHub, ZIP hoặc tệp lẻ bị trùng đường dẫn, hộp thoại cho phép chọn **Ghi đè**, **Bỏ qua** hoặc **Tạo bản sao**.
- **Bộ chuyển mã tách bạch (`src/transpiler/`)**:
  - Có Lexer/Tokenizer riêng (`lexer.ts`), từ điển tách riêng dạng JSON (`dictionaries/`), hỗ trợ 2 chế độ định danh (`Không dấu` / `Giữ Unicode`) và ánh xạ 2 chiều **Tiếng Việt ↔ Mã gốc** cho 8 ngôn ngữ.
- **Thực thi 100% client-side (`src/runtime/`)**:
  - **HTML/CSS/JS**: chạy trong `<iframe sandbox="allow-scripts">`, tự ghép CSS/JS và ảnh `.svg` cục bộ từ IndexedDB, bảo vệ chống tràn log `postMessage`.
  - **Python (Pyodide Web Worker)**: chạy trong Web Worker riêng (`pyodideWorker.ts`), lazy-load từ jsDelivr và tự cache offline qua Service Worker — nút **Dừng** gọi `worker.terminate()` để ngắt ngay cả vòng lặp vô hạn `while True:`.
- **Lưu trữ & PWA tối ưu offline (`src/storage/khoDuAn.ts`, `vite.config.ts`)**:
  - IndexedDB v2 lưu tăng dần theo từng tệp với chữ ký FNV-1a kèm metadata (`universalLang`, `githubMeta`), kiểm tra dung lượng bền vững và xuất/nhập `.zip`.
  - Workbox chỉ precache lõi ứng dụng; các worker ngôn ngữ nặng của Monaco (`ts`/`css`/`html`/`json`) được tải lười và cache `CacheFirst` khi dùng tới để giảm mạnh dung lượng tải lần đầu.

## Chạy cục bộ & Kiểm thử

```bash
npm install
npm run dev
```

Chạy kiểm tra kiểu TypeScript và toàn bộ bộ kiểm thử đơn vị:

```bash
npm run lint
npm test
```

## Build & Deploy lên GitHub Pages

File `vite.config.ts` đã cấu hình sẵn `base: './'` và `vite-plugin-pwa`, kèm sẵn workflow tự động tại `.github/workflows/deploy-pages.yml`.

Để bật tự động xuất bản mỗi khi đẩy code lên nhánh `main`:

1. Vào **Settings → Pages** của repository trên GitHub.
2. Tại mục **Build and deployment → Source**, chọn **GitHub Actions**.
3. Push lên nhánh `main` (hoặc vào tab **Actions → Triển khai VietCode PWA lên GitHub Pages → Run workflow** để chạy thủ công).

Workflow sẽ tự chạy `npm run lint`, `npm test`, `npm run build`, tạo `dist/.nojekyll` và xuất bản thẳng lên GitHub Pages (không cần tạo nhánh `gh-pages` thủ công).
