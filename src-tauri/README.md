# VietCode Desktop (`src-tauri/`)

Lớp đóng gói Tauri v2 cô lập cho VietCode, giúp chạy **Terminal cục bộ thật (PTY)** và mở/lưu thư mục trực tiếp trên máy tính mà **không** làm ảnh hưởng bản web tĩnh / PWA / GitHub Pages (`npm run build`).

## Thành phần chính

- `src/lib.rs`: Các lệnh Rust (`fs_open_directory`, `fs_scan_directory`, `fs_read_file`, `fs_write_file`, `pty_open`, `pty_write`, `pty_resize`, `pty_close`) kèm kiểm soát đường dẫn chặt trong thư mục người dùng đã chọn và tự dọn tiến trình con khi đóng ứng dụng.
- `capabilities/default.json`: Chỉ cấp quyền tối thiểu (`core:default`, `dialog:allow-open`).
- `tauri.conf.json`: Trỏ `frontendDist` tới `../dist` của Vite hiện tại.

## Yêu cầu môi trường máy cá nhân

- Rust & Cargo (`rustup`)
- Node.js & npm
- Phụ thuộc hệ thống Tauri v2 tương ứng OS (WebView2 trên Windows, Xcode Command Line Tools trên macOS, `libwebkit2gtk-4.1-dev` trên Linux Debian/Ubuntu).

## Tạo đủ bộ icon `.ico` / `.icns` (tùy chọn trước khi đóng gói release)

```bash
npx tauri icon public/pwa-512x512.png
```
