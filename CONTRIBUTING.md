# Hướng dẫn đóng góp cho VietCode

Cảm ơn bạn đã quan tâm tới **VietCode** — dự án mã nguồn mở phục vụ học tập! Mọi đóng góp từ sửa lỗi nhỏ, bổ sung từ điển tiếng Việt dễ hiểu hơn cho tới thêm ngôn ngữ mới đều rất được chào đón.

## Cách đóng góp nhanh

1. **Fork** repository và tạo nhánh mới từ `main`.
2. Cài đặt và chạy kiểm tra trước khi sửa:
   ```bash
   npm install
   npm run lint
   npm test
   ```
3. Giữ thay đổi gọn gàng, đúng phạm vi từng vấn đề và ưu tiên:
   - Tên biến/hàm trong mã dùng tiếng Việt không dấu; chú thích và tài liệu dùng tiếng Việt có dấu.
   - Dữ liệu từ điển tách bạch trong JSON (`src/transpiler/dictionaries/` và `src/transpiler/universal/profiles/`).
   - **Không làm hỏng bản web tĩnh / PWA / GitHub Pages** (`npm run build` luôn chạy độc lập không cần Rust/Tauri).
4. Khi sửa từ điển hoặc thêm ngôn ngữ phổ quát mới:
   - Đảm bảo ánh xạ **song ánh 1–1** (không trùng `orig`, không trùng `vi`).
   - Điền đủ trường `note` giải thích ngắn gọn bằng tiếng Việt.
   - Chạy `npm test` để xác minh tự động round-trip 2 chiều.
5. Gửi **Pull Request** kèm mô tả ngắn gọn bạn đã sửa gì và cách kiểm tra.

## Nguyên tắc bảo mật & quyền riêng tư

- Không commit tệp `.env`, API key, token cá nhân hoặc dữ liệu nhạy cảm.
- Mọi tính năng mới cần tôn trọng kiến trúc **local-first** (không tự ý gửi mã nguồn người dùng lên máy chủ ngoài).
