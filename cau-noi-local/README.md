# Cầu nối localhost cho VietCode PWA

Dịch vụ siêu nhẹ chạy ngay trên máy tính của bạn (`http://127.0.0.1:4321`) để **tải trang web bị chặn CORS trực tiếp**, hoàn toàn **không phụ thuộc proxy bên ngoài** hay tài khoản đám mây.

- Không cần cài thêm thư viện npm (chỉ dùng Node.js built-in).
- Chỉ mở cổng trên `127.0.0.1` (máy khác trong mạng LAN không truy cập được).
- Hỗ trợ header **Private Network Access** để Chrome/Edge chạy VietCode bản HTTPS (GitHub Pages) gọi được về máy bạn.
- Chặn `origin` lạ, chặn địa chỉ metadata (`169.254.169.254`), kiểm tra lại mọi bước chuyển hướng (redirect), giới hạn 1 MB và chỉ nhận định dạng văn bản web.

## Cách chạy (1 lệnh)

```bash
npm run bridge
```

Hoặc chạy với tùy chọn mở rộng:

```bash
# Cho phép trang GitHub Pages của bạn gọi về cầu nối localhost:
node cau-noi-local/cau-noi.mjs --origin=https://ten-cua-ban.github.io

# Cho phép nhập thêm các dev server đang chạy trên localhost của bạn (vd: http://localhost:5173):
node cau-noi-local/cau-noi.mjs --allow-local

# Đổi cổng khác (nếu 4321 đang bận):
node cau-noi-local/cau-noi.mjs --port=4567
```

## Cách dùng trong VietCode PWA

1. Mở biểu tượng **Nhập URL** (hình quả địa cầu) trong **TỆP DỰ ÁN**.
2. Bấm **Dùng Cầu nối local** (hoặc nhập `http://127.0.0.1:4321/?url={url}` vào mục Cấu hình Cầu nối / CORS Proxy).
3. Nhập địa chỉ web bất kỳ và bấm **Nhập & Chạy** — mã được tải qua máy bạn, tự gỡ overlay HMR/dev & meta CSP, mở sang **Tiếng Việt** và chạy **Live Preview** ngay.

> **Lưu ý trên Chrome/Edge:** lần đầu tiên khi trang HTTPS (như GitHub Pages) gọi về `127.0.0.1`, trình duyệt có thể hỏi quyền truy cập mạng nội bộ — chỉ cần chọn **Cho phép (Allow)** một lần.
