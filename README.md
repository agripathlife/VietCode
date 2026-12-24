# VietCode PWA

Trình soạn thảo mã nguồn bằng tiếng Việt có dấu chạy hoàn toàn trên trình duyệt (zero-server, local-first), cho phép tự động chuyển mã sang **JavaScript**, **HTML/JS** và **Python**, xem trước trực tiếp (Live Preview), soi mã đích song song và lưu toàn bộ dự án trong trình duyệt bằng IndexedDB.

## Kiến trúc & tính năng chính

- **Bộ chuyển mã (Transpiler) tách bạch (`src/transpiler/`)**:
  - Có **Lexer/Tokenizer riêng** (`lexer.ts`), không dùng regex replace thô lên toàn file nên không dịch nhầm từ khóa bên trong chuỗi (`"..."`, `'...'`, `` `...` ``, `"""..."""`, `f"..."`) hay comment (`//`, `/* */`, `#`).
  - Từ điển ánh xạ tách riêng thành file JSON (`src/transpiler/dictionaries/vi.json`), dễ bổ sung hoặc chỉnh sửa mà không cần đụng vào lõi.
  - Hỗ trợ 2 chế độ đặt tên biến tiếng Việt:
    - **Không dấu** (mặc định): tự chuyển `tổng_tiền → tong_tien`, xử lý chuẩn cả chữ `đ`/`Đ` và tổ hợp dấu NFD/NFC.
    - **Giữ Unicode**: giữ nguyên định danh tiếng Việt có dấu.
  - Bảo toàn số dòng 1-1 giữa mã tiếng Việt và mã đích để bấm vào dòng lỗi trong Terminal sẽ nhảy đúng tới dòng cần sửa.
- **Trình soạn thảo offline (`src/editor/`)**:
  - Dùng `@monaco-editor/react` + `monaco-editor` đóng gói worker nội bộ bằng Vite (**không phụ thuộc CDN ngoài**).
  - Đăng ký ngôn ngữ tùy chỉnh `vnlang` với Monarch Tokenizer tô màu cú pháp và gợi ý autocomplete từ điển tiếng Việt có dấu.
- **Lưu trữ local-first (`src/storage/khoDuAn.ts`)**:
  - Tự lưu cây thư mục ảo & nội dung file vào **IndexedDB** (`idb-keyval`).
  - Hỗ trợ **Xuất / Nhập file `.zip`** (`jszip`).
- **Thực thi 100% client-side (`src/runtime/`)**:
  - **HTML/JS & JavaScript**: chạy trong `<iframe sandbox="allow-scripts">` qua `srcDoc`, ghi đè `console.log`/`warn`/`error` và `window.onerror` gửi về Terminal qua `postMessage`.
  - **Python**: lazy-load **Pyodide** (WebAssembly) từ CDN khi người dùng chọn chạy Python lần đầu, chuyển hướng `stdout`/`stderr` về Terminal.

## Chạy cục bộ & Kiểm thử

```bash
npm install
npm run dev
```

Chạy kiểm thử đơn vị cho Lexer, Transpiler và bộ tạo `srcDoc`:

```bash
npx --yes tsx --test src/transpiler/transpiler.test.ts src/runtime/runtime.test.ts
```

## Build & Deploy lên GitHub Pages

File `vite.config.ts` đã cấu hình sẵn `base: './'` và `vite-plugin-pwa`, kèm sẵn workflow tự động tại `.github/workflows/deploy-pages.yml`.

Để bật tự động xuất bản mỗi khi đẩy code lên nhánh `main`:

1. Vào **Settings → Pages** của repository trên GitHub.
2. Tại mục **Build and deployment → Source**, chọn **GitHub Actions**.
3. Push lên nhánh `main` (hoặc vào tab **Actions → Triển khai VietCode PWA lên GitHub Pages → Run workflow** để chạy thủ công).

Chạy build kiểm tra ở máy cục bộ:

```bash
npm run lint
npm run build
```

Workflow sẽ tự kiểm tra TypeScript (`npm run lint`), build ra thư mục `dist/`, thêm `.nojekyll` và triển khai thẳng lên GitHub Pages (không cần tạo nhánh `gh-pages` thủ công).

## Lưu ý thực tế về chế độ Offline

- Giao diện IDE, Monaco Editor, Transpiler JS/HTML, IndexedDB và xuất/nhập ZIP đều hoạt động **100% ngoại tuyến** sau lần truy cập đầu tiên nhờ Service Worker của PWA.
- Riêng **Python (Pyodide)** là gói WebAssembly nặng (~15–20MB) được tải lazy từ CDN khi bấm chạy lần đầu để giữ ứng dụng mở đầu luôn nhẹ. Vì vậy lần chạy Python đầu tiên cần có mạng.
