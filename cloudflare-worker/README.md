# Cloudflare Worker CORS Relay cho VietCode PWA

Đây là relay mini **1 tệp duy nhất** (`worker.js`), không cần cài thêm thư viện npm, giúp tính năng **Nhập URL** của VietCode PWA hoạt động **1 chạm** với cả những trang web bị trình duyệt chặn CORS.

## Tính năng an toàn có sẵn

- Chỉ chấp nhận `GET`, `HEAD`, `OPTIONS`.
- Chặn URL có tài khoản/mật khẩu, chặn giao thức ngoài `http://` và `https://`.
- Chống SSRF: chặn `localhost`, IP mạng nội bộ (`10.x`, `172.16-31.x`, `192.168.x`), link-local/metadata (`169.254.x`), `::1`, IP dạng số nguyên/hex, và **kiểm tra lại trên từng bước redirect** (tối đa 5 bước).
- Chỉ cho phép nội dung văn bản web (`HTML`, `CSS`, `JS`, `SVG`, `JSON`, `text/*`), giới hạn tối đa **1 MB**.
- Không chuyển tiếp cookie hay token từ trình duyệt sang trang đích.

## Cách triển khai (khoảng 1 phút)

### Cách 1: Dán trực tiếp trên Cloudflare Dashboard (không cần CLI)
1. Đăng nhập [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Create Worker**.
2. Đặt tên (vd: `vietcode-cors-relay`) → bấm **Deploy**.
3. Bấm **Edit code**, xóa code mẫu và dán toàn bộ nội dung `cloudflare-worker/worker.js` → bấm **Deploy**.
4. Vào **Settings → Variables and Secrets**, thêm biến `ALLOWED_ORIGINS` (vd: `https://ten-github-cua-ban.github.io,http://localhost:3000`) để chỉ cho phép app của bạn gọi vào.
5. Sao chép URL Worker nhận được (vd: `https://vietcode-cors-relay.ten-tai-khoan.workers.dev`).

### Cách 2: Dùng Wrangler CLI
```bash
cd cloudflare-worker
npx wrangler login
npx wrangler deploy
```

## Tích hợp vào `VITE_CORS_PROXY_URL`

Mẫu URL cần gắn là:

```text
https://vietcode-cors-relay.<ten-tai-khoan>.workers.dev/?url={url}
```

- **Chạy local:** Tạo file `.env.local` ở thư mục gốc dự án và thêm dòng:
  ```env
  VITE_CORS_PROXY_URL="https://vietcode-cors-relay.<ten-tai-khoan>.workers.dev/?url={url}"
  ```
- **Deploy GitHub Pages:** Vào repo GitHub → **Settings → Secrets and variables → Actions → Variables → New repository variable**:
  - Name: `VITE_CORS_PROXY_URL`
  - Value: `https://vietcode-cors-relay.<ten-tai-khoan>.workers.dev/?url={url}`
  - Sau đó push lại (hoặc chạy lại workflow GitHub Pages). File `.github/workflows/deploy-pages.yml` đã được nối sẵn biến này.
- **Dùng nhanh không cần build lại:** Trong hộp thoại **Nhập URL → Cấu hình CORS Proxy**, dán thẳng URL Worker đó vào (app tự lưu trên `localStorage`).
