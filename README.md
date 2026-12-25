# VietCode

**VietCode** là không gian lập trình bằng **tiếng Việt có dấu** chạy theo kiến trúc **local-first, offline-first** — dùng ngay trên trình duyệt dưới dạng **Web/PWA tĩnh** (GitHub Pages, không cần máy chủ riêng) và có thêm lớp đóng gói **Desktop Tauri v2** tích hợp **Terminal cục bộ thật (PTY)**.

> **Mã nguồn mở & Ghi nhận:** Đây là dự án **mã nguồn mở hoàn toàn**, được tạo ra bằng **Google AI** kết hợp **ý tưởng cá nhân** nhằm mục đích **học tập**, thực hành và giúp việc đọc/viết mã nguồn trở nên gần gũi hơn với người Việt.

---

## Tính năng chính hiện tại

### 1. Giao diện IDE gọn gàng & tự thích ứng
- Header 2 tầng gọn nhẹ kèm menu tác vụ `⋯`, thanh icon trái thu gọn (`Tệp`, `Tìm kiếm`, `Từ điển`) và thanh ký hiệu nhanh trên thiết bị nhỏ.
- Bố cục Split View tự đổi theo ngôn ngữ:
  - Chế độ **Web** (`HTML/CSS/JS`): ưu tiên **Soạn thảo + Live Preview** (Terminal thu gọn và nháy badge khi có log mới).
  - Chế độ **CLI** (`Python`/`JS`/`Rust`/`C`/`C++`/`SQL`/`Go`/`Shell`/`Kotlin`): mở song song **Soạn thảo + Terminal**.
- Phím tắt nhanh: `Ctrl+Enter` / `F5` (chạy), `Ctrl+P` (mở nhanh tệp không phân biệt dấu), `Ctrl+Shift+F` (tìm toàn dự án), `Ctrl+S` (lưu trực tiếp ra thư mục cục bộ khi đang gắn).

### 2. Chuyển mã & ánh xạ song ánh 2 chiều (`src/transpiler/`)
- Tách riêng hoàn toàn dữ liệu từ điển (JSON) khỏi giao diện và bộ phân tích từ vựng (`lexer.ts`).
- **Từ điển HTML/CSS (`web_vi.json`) — 401 mục**: 93 thẻ HTML, 74 thuộc tính HTML, 117 thuộc tính CSS, 93 giá trị CSS, 24 lớp/phần tử giả CSS.
- **Từ điển JS/Python (`vi.json` bản `1.1.0`)**: JavaScript 61 mục (có giữ alias tương thích ngược), Python 47 mục.
- **9 profile ngôn ngữ phổ quát song ánh 1–1 (`src/transpiler/universal/profiles/`)** kèm ghi chú giải thích khi di chuột (hover):

| Ngôn ngữ | Tệp profile | Số từ khóa |
| --- | --- | ---: |
| Web (JS / TS / HTML / CSS) | `web.json` | 52 |
| Python | `python.json` | 47 |
| Rust | `rust.json` | 69 |
| C | `c.json` | 61 |
| C++ | `cpp.json` | 76 |
| SQL | `sql.json` | 62 |
| Go | `go.json` | 52 |
| Shell / Bash | `shell.json` | 45 |
| Kotlin / KMP | `kotlin.json` | 62 |

- Hỗ trợ 2 chế độ định danh (`Không dấu` / `Giữ Unicode`), nhận diện tệp **Arduino (`.ino`, `.pde`)** theo chuẩn **C++** (giữ nguyên tên hàm phần cứng như `pinMode`, `digitalWrite`, `delay`, `Serial.begin`, `setup()`, `loop()`) và **8 tệp mẫu đa ngôn ngữ ngoại tuyến** (`src/data/mauDaNgonNgu.ts`: Rust, C, C++, TypeScript, SQL, Go, Shell, Kotlin).

### 3. Chạy thử, Live Preview & Soi mã 2 chiều (`src/runtime/`)
- **HTML/CSS/JS**: chạy trong `<iframe sandbox="allow-scripts">`, tự ghép CSS/JS và `.svg` cục bộ từ dự án, chặn tràn log `postMessage`.
- **Soi khi hover & `Alt+Click` nhảy dòng**: gắn `data-vc-line` trước khi ghép tệp phụ để giữ đúng số dòng, vẽ khung `<thẻ> · d.N` khi di chuột, làm sáng dòng tương ứng trong Monaco Editor.
- **Python (Pyodide Web Worker)**: chạy tách luồng qua `pyodideWorker.ts`, tải lười từ jsDelivr (`v0.26.4`) và cache offline bằng Service Worker; nút **Dừng** gọi `worker.terminate()` để ngắt ngay cả vòng lặp vô hạn.
- Với các ngôn ngữ biên dịch/ngoài trình duyệt (`Rust`, `C`, `C++`, `Go`, `SQL`, `Shell`, `Kotlin`), VietCode hiển thị gợi ý lệnh chạy chuẩn (`cargo run`, `rustc`, `python`, `node`, `go run`, `./gradlew`...) để chạy trên máy cá nhân hoặc trực tiếp trong **Terminal thật** của bản Desktop Tauri v2.

### 4. Làm việc với thư mục thật & nhiều nguồn dự án
- **Thư mục cục bộ trực tiếp** (`src/hooks/useLocalWorkspace.ts`, `src/storage/thuMucCucBo.ts` + File System Access API trên web / native FS trên Tauri):
  - Quét đệ quy, tôn trọng **`.gitignore` cơ bản** ở thư mục gốc và tự bỏ qua `node_modules`, `.git`, `dist`, `build`, `.next`, `target`, `__pycache__`, rác hệ thống, tệp nhị phân và tệp > 2 MB (giới hạn 500 tệp).
  - Sửa và bấm **Lưu ra thư mục** (hoặc `Ctrl+S` / **Lưu hết**) sẽ tự chuyển ngược về **mã gốc chuẩn** trước khi ghi xuống đĩa; thao tác **Đổi tên / Xóa tệp** cũng đồng bộ trực tiếp xuống ổ đĩa khi đang gắn thư mục; hiển thị chấm vàng báo tệp chưa lưu, nút **Đồng bộ** có cảnh báo khi còn thay đổi chưa lưu, và **Ngắt kết nối** về chế độ IndexedDB thuần.
  - Trên trình duyệt chưa hỗ trợ `showDirectoryPicker()` (ví dụ Safari/Firefox), có thông báo rõ ràng và giữ nguyên fallback **Tải tệp / ZIP**.
- **Nhập repo GitHub công khai**: quét cả repo, lọc đường dẫn, tải song song theo đợt và chống trùng tệp (**Ghi đè** / **Bỏ qua** / **Tạo bản sao**).
- **Nhập website từ URL / HTML**: tự gỡ overlay HMR và meta CSP gây kẹt khung xem trước; có sẵn tùy chọn chạy cầu nối cục bộ (`cau-noi-local/`) hoặc proxy nhỏ (`cloudflare-worker/`).
- **Lưu trữ IndexedDB v2 & Xuất ZIP**: tự lưu tăng dần theo chữ ký FNV-1a, có nút **Dọn sạch dự án** và **Xuất ZIP** (giữ nguyên mã gốc cho tệp phổ quát).

### 5. Kiến trúc tách lớp Web/PWA & Desktop Tauri v2 (`src/platform/`, `src-tauri/`)
- **`src/platform/`** cung cấp interface chung (`isDesktop`, `openDirectory`, `readFile`, `writeFile`, `syncDirectory`, `supportsPty`, `spawnPty`, `writePty`, `resizePty`, `closePty`):
  - `webAdapter` (mặc định): giữ nguyên 100% luồng Web/PWA/IndexedDB/File System Access/GitHub Pages.
  - `tauriAdapter`: chỉ kích hoạt khi có runtime Tauri v2 (`window.__TAURI_INTERNALS__`), import động `@tauri-apps/api` để không làm lỗi hoặc nặng bản web tĩnh.
- **`src-tauri/`** cô lập hoàn toàn, trỏ `frontendDist` vào `../dist` của Vite:
  - Dùng Rust `portable-pty` kết hợp tab **Terminal thật** (`@xterm/xterm` + `FitAddon`, lazy-load, copy/paste, resize, `Ctrl+C`, giải mã UTF-8 an toàn cho tiếng Việt, tự dọn tiến trình con khi thoát app).
  - Kiểm soát đường dẫn chặt trong thư mục người dùng đã chọn qua hộp thoại hệ thống (chặn `..`, tiền tố ổ đĩa, symlink thoát ra ngoài) và cấp quyền tối thiểu trong `capabilities/default.json`.

---

## Cấu trúc thư mục chính

```text
src/
├── components/           # Giao diện IDE, Explorer, Từ điển, Preview, TerminalPanel, XtermPtyPane
├── data/                 # Dự án mẫu và 8 tệp mẫu đa ngôn ngữ ngoại tuyến
├── editor/               # Cấu hình Monaco, kiểm tra cú pháp, hover từ điển
├── github/               # Quét & tải repo GitHub công khai
├── platform/             # Lớp trừu tượng Web Adapter / Tauri v2 Adapter + PTY
├── runtime/              # Sandbox HTML/JS, soi hover, Pyodide Web Worker
├── storage/              # IndexedDB v2, ZIP, File System Access API (thuMucCucBo.ts)
├── transpiler/           # Lexer, từ điển JSON (vi.json, web_vi.json) & 9 profile phổ quát
├── url/                  # Nhập website từ URL / HTML và làm sạch HMR/CSP
└── utils/                # Bố cục, cỡ chữ, lọc log Terminal, tìm kiếm toàn dự án
src-tauri/                # Đóng gói Tauri v2 cô lập (Rust + portable-pty)
cau-noi-local/            # Cầu nối localhost tùy chọn để nạp trang web từ máy
cloudflare-worker/        # Proxy mini tùy chọn cho nhập URL khi triển khai tĩnh
docs/                     # Tài liệu định hướng ngôn ngữ phổ quát
```

---

## Chạy cục bộ & Kiểm thử (Web / PWA)

```bash
npm install
npm run dev
```

Kiểm tra kiểu TypeScript, bộ kiểm thử đơn vị (hiện có **99/99 test**) và build bản web tĩnh:

```bash
npm run lint
npm test
npm run build
```

---

## Chạy & đóng gói bản Desktop (Tauri v2 + PTY thật)

Yêu cầu máy cá nhân đã cài **Rust/Cargo (`rustup`)** và phụ thuộc hệ thống của Tauri v2 (xem thêm `src-tauri/README.md`).

```bash
npm install
npm run tauri:dev
npm run tauri:build
```

> Lưu ý: Tùy chọn **tạo đủ bộ icon `.ico` / `.icns`** trước khi build bản phát hành: `npx tauri icon public/pwa-512x512.png`. Bản `npm run tauri:build` và `cargo check` cần chạy trên máy có Rust/Cargo (môi trường preview trên đám mây chỉ xác minh TypeScript, unit test và `vite build`).

---

## Deploy bản Web/PWA lên GitHub Pages

File `vite.config.ts` đã cấu hình sẵn `base: './'` và `vite-plugin-pwa`, kèm workflow tự động tại `.github/workflows/deploy-pages.yml`:

1. Vào **Settings → Pages** của repository trên GitHub.
2. Tại **Build and deployment → Source**, chọn **GitHub Actions**.
3. Push lên nhánh `main` (hoặc chạy thủ công trong tab **Actions → Triển khai VietCode PWA lên GitHub Pages → Run workflow**).

Workflow sẽ tự chạy `npm run lint`, `npm test`, `npm run build`, tạo `dist/.nojekyll` và xuất bản thẳng lên GitHub Pages.

---

## Giấy phép & Đóng góp

Dự án được phát hành theo giấy phép [MIT](./LICENSE) — **mã nguồn mở hoàn toàn** để phục vụ học tập, thử nghiệm và tham khảo cộng đồng. Xem hướng dẫn đóng góp ngắn gọn tại [CONTRIBUTING.md](./CONTRIBUTING.md).

*Được xây dựng bằng **Google AI** + ý tưởng cá nhân phục vụ học tập.*
